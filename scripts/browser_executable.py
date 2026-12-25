#!/usr/bin/env python3
"""Resolve and validate the Chromium executable used by browser test scripts."""

from __future__ import annotations

import os
import platform as platform_module
import shutil
import subprocess
import sys
import tempfile
from dataclasses import dataclass
from pathlib import Path, PurePosixPath, PureWindowsPath
from typing import Callable, Mapping


class BrowserExecutableError(RuntimeError):
    """Raised when no usable Chromium-compatible browser can be resolved."""


@dataclass(frozen=True)
class BrowserExecutable:
    path: str
    source: str


def is_usable_executable(path: str | os.PathLike[str]) -> bool:
    """Return whether *path* is a regular executable file on this platform."""
    candidate = Path(path).expanduser()
    try:
        if not candidate.is_file():
            return False
        return os.name == "nt" or os.access(candidate, os.X_OK)
    except OSError:
        return False


def _windows_candidates(environ: Mapping[str, str]) -> list[tuple[str, str]]:
    candidates: list[tuple[str, str]] = []
    roots = [
        environ.get("PROGRAMFILES"),
        environ.get("PROGRAMFILES(X86)"),
        environ.get("LOCALAPPDATA"),
    ]
    for root in roots:
        if not root:
            continue
        base = PureWindowsPath(root)
        candidates.extend(
            [
                (str(base / "Google/Chrome/Application/chrome.exe"), "Chrome installation"),
                (str(base / "Chromium/Application/chrome.exe"), "Chromium installation"),
                (str(base / "Microsoft/Edge/Application/msedge.exe"), "Edge installation"),
            ]
        )
    return candidates


def _macos_candidates(environ: Mapping[str, str]) -> list[tuple[str, str]]:
    roots = [PurePosixPath("/Applications")]
    home = environ.get("HOME")
    if home:
        roots.append(PurePosixPath(home) / "Applications")
    candidates: list[tuple[str, str]] = []
    for root in roots:
        candidates.extend(
            [
                (str(root / "Google Chrome.app/Contents/MacOS/Google Chrome"), "Chrome installation"),
                (str(root / "Chromium.app/Contents/MacOS/Chromium"), "Chromium installation"),
                (str(root / "Microsoft Edge.app/Contents/MacOS/Microsoft Edge"), "Edge installation"),
            ]
        )
    return candidates


def system_browser_candidates(
    *,
    platform: str | None = None,
    environ: Mapping[str, str] | None = None,
    which: Callable[[str], str | None] | None = None,
) -> list[tuple[str, str]]:
    """Return platform-aware PATH and conventional installation candidates."""
    current_platform = platform or sys.platform
    env = os.environ if environ is None else environ
    find_on_path = shutil.which if which is None else which
    if current_platform == "win32":
        names = ("chrome.exe", "chromium.exe", "msedge.exe", "chrome", "chromium")
    elif current_platform == "darwin":
        names = ("google-chrome", "chromium", "microsoft-edge")
    elif current_platform.startswith("linux"):
        names = (
            "chromium",
            "chromium-browser",
            "google-chrome",
            "google-chrome-stable",
            "microsoft-edge",
            "microsoft-edge-stable",
        )
    else:
        names = ()

    candidates: list[tuple[str, str]] = []
    for name in names:
        found = find_on_path(name)
        if found:
            candidates.append((found, f"PATH ({name})"))

    if current_platform == "win32":
        candidates.extend(_windows_candidates(env))
    elif current_platform == "darwin":
        candidates.extend(_macos_candidates(env))
    elif current_platform.startswith("linux"):
        candidates.extend(
            [
                ("/usr/bin/chromium", "standard Linux Chromium location"),
                ("/usr/bin/chromium-browser", "standard Linux Chromium location"),
                ("/usr/bin/google-chrome", "standard Linux Chrome location"),
                ("/usr/bin/google-chrome-stable", "standard Linux Chrome location"),
                ("/snap/bin/chromium", "Snap Chromium location"),
            ]
        )

    unique: list[tuple[str, str]] = []
    seen: set[str] = set()
    for path, source in candidates:
        key = os.path.normcase(os.path.expanduser(path))
        if key not in seen:
            seen.add(key)
            unique.append((path, source))
    return unique


def _absolute_path(path: str | os.PathLike[str]) -> str:
    return str(Path(path).expanduser().resolve(strict=False))


def resolve_chromium_executable(
    *,
    managed_path: str | os.PathLike[str] | None = None,
    environ: Mapping[str, str] | None = None,
    platform: str | None = None,
    which: Callable[[str], str | None] | None = None,
    executable_validator: Callable[[str | os.PathLike[str]], bool] | None = None,
) -> BrowserExecutable:
    """Resolve in order: explicit JH_CHROMIUM, Playwright, then installed browsers.

    An invalid explicit override is an error rather than a silent fallback so a
    typo or stale configuration cannot unexpectedly select a different browser.
    """
    env = os.environ if environ is None else environ
    validate = is_usable_executable if executable_validator is None else executable_validator
    current_platform = platform or sys.platform

    if "JH_CHROMIUM" in env:
        configured = env["JH_CHROMIUM"]
        if not configured or not configured.strip():
            raise BrowserExecutableError(
                "JH_CHROMIUM is set but empty. Unset it or set it to a Chromium/Chrome/Edge executable path."
            )
        configured_path = Path(configured).expanduser()
        find_on_path = shutil.which if which is None else which
        if not configured_path.exists() and not configured_path.is_absolute():
            command_path = find_on_path(configured)
            if command_path:
                configured_path = Path(command_path)
        if not validate(configured_path):
            raise BrowserExecutableError(
                f"JH_CHROMIUM points to an unusable executable: {configured!r}. "
                "Set it to an existing browser executable or unset it to use managed/system discovery."
            )
        return BrowserExecutable(_absolute_path(configured_path), "JH_CHROMIUM")

    if managed_path:
        managed = Path(managed_path).expanduser()
        if validate(managed):
            return BrowserExecutable(_absolute_path(managed), "Playwright-managed Chromium")

    tried: list[str] = []
    for path, source in system_browser_candidates(
        platform=current_platform,
        environ=env,
        which=which,
    ):
        tried.append(path)
        candidate = Path(path).expanduser()
        if validate(candidate):
            return BrowserExecutable(_absolute_path(candidate), source)

    attempted = f" Checked: {', '.join(tried)}." if tried else ""
    raise BrowserExecutableError(
        "No usable Chromium-compatible browser was found."
        + attempted
        + " Install the Playwright-managed browser with `python3 -m playwright install chromium`, "
        "install Chrome/Chromium/Edge, or set JH_CHROMIUM to a full executable path."
    )


def launch_chromium(browser_type, *args, **options):
    """Launch a Playwright Chromium BrowserType with the shared executable policy."""
    # Older scripts passed per-file Linux defaults here. Ignore them so every
    # test uses the same explicit > managed > platform-discovery resolution.
    options.pop("executable_path", None)
    resolved = resolve_chromium_executable(
        managed_path=getattr(browser_type, "executable_path", None),
    )
    try:
        return browser_type.launch(
            *args,
            executable_path=resolved.path,
            **options,
        )
    except Exception as error:
        raise BrowserExecutableError(
            f"Resolved browser {resolved.path!r} ({resolved.source}) could not be launched. "
            "Check that it is a supported Chromium-based browser and that its runtime dependencies "
            f"are installed. Playwright reported: {error}"
        ) from error


def browser_artifact_path(filename: str) -> str:
    """Create and return a path for browser screenshots/evidence outside the repo."""
    configured = os.environ.get("JH_BROWSER_ARTIFACTS")
    directory = (
        Path(configured).expanduser()
        if configured
        else Path(tempfile.gettempdir()) / "jianghu-browser-artifacts"
    )
    directory.mkdir(parents=True, exist_ok=True)
    return str(directory / filename)


def _browser_version(executable: str) -> str:
    try:
        result = subprocess.run(
            [executable, "--version"],
            capture_output=True,
            text=True,
            timeout=15,
            check=False,
        )
    except (OSError, subprocess.TimeoutExpired) as error:
        raise BrowserExecutableError(
            f"Browser executable {executable!r} exists but could not report its version: {error}"
        ) from error
    version = (result.stdout or result.stderr).strip()
    if result.returncode != 0 or not version:
        raise BrowserExecutableError(
            f"Browser executable {executable!r} failed its --version check "
            f"(exit {result.returncode}): {version or '(no output)'}"
        )
    return version


def main() -> int:
    try:
        from playwright.sync_api import sync_playwright

        with sync_playwright() as playwright:
            resolved = resolve_chromium_executable(
                managed_path=playwright.chromium.executable_path,
            )
        print(f"Operating system: {platform_module.platform()}")
        print(f"Browser executable: {resolved.path}")
        print(f"Resolution source: {resolved.source}")
        print(f"Browser version: {_browser_version(resolved.path)}")
        print(f"Browser evidence directory: {Path(browser_artifact_path('probe')).parent}")
    except (BrowserExecutableError, ImportError) as error:
        print(f"Browser resolution failed: {error}", file=sys.stderr)
        return 2
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
