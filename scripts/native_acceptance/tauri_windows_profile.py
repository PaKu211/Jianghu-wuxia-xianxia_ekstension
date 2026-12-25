"""Prepare a disposable, portable copy of a Windows TauriTavern installation."""

from __future__ import annotations

import hashlib
import json
import os
import re
import shutil
import stat
from dataclasses import dataclass
from pathlib import Path


STATIC_APP_DIRECTORIES = ("default", "frontend-templates")
EXECUTABLE_NAME = "tauritavern.exe"
PROFILE_MANIFEST_NAME = "profile.json"


@dataclass(frozen=True)
class WindowsTauriProfile:
    source_install: Path
    workspace: Path
    app_root: Path
    exe: Path
    data_root: Path
    webview_root: Path
    exe_sha256: str
    static_asset_sha256: dict[str, str]
    manifest_path: Path


def _is_reparse_or_symlink(path: Path) -> bool:
    if path.is_symlink():
        return True
    try:
        attributes = path.stat(follow_symlinks=False).st_file_attributes
    except (AttributeError, OSError):
        return False
    return bool(attributes & getattr(stat, "FILE_ATTRIBUTE_REPARSE_POINT", 0x400))


def _validate_tree_has_no_links(root: Path) -> None:
    if _is_reparse_or_symlink(root):
        raise ValueError(f"Static application input cannot be a link: {root}")

    for directory, names, files in os.walk(root, followlinks=False):
        current = Path(directory)
        for name in names + files:
            path = current / name
            if _is_reparse_or_symlink(path):
                raise ValueError(f"Static application input contains a link: {path}")


def _sha256(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as stream:
        for chunk in iter(lambda: stream.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def _tree_sha256(root: Path) -> str:
    digest = hashlib.sha256()
    files = sorted(
        (path for path in root.rglob("*") if path.is_file()),
        key=lambda path: path.relative_to(root).as_posix(),
    )
    for path in files:
        relative = path.relative_to(root).as_posix().encode("utf-8")
        digest.update(len(relative).to_bytes(8, "big"))
        digest.update(relative)
        with path.open("rb") as stream:
            for chunk in iter(lambda: stream.read(1024 * 1024), b""):
                digest.update(chunk)
    return digest.hexdigest()


def prepare_windows_profile(
    source_install: str | os.PathLike[str],
    workspace: str | os.PathLike[str],
    *,
    expected_exe_sha256: str,
) -> WindowsTauriProfile:
    """Copy only the pinned executable and static assets into an empty workspace.

    The source's user data, logs, runtime-path configuration, portable marker,
    and uninstaller are deliberately not copied. The caller creates the
    workspace, making this function fail closed instead of replacing an
    existing destination.
    """
    expected = expected_exe_sha256.strip().lower()
    if not re.fullmatch(r"[0-9a-f]{64}", expected):
        raise ValueError("expected_exe_sha256 must be a 64-character SHA-256")

    source_candidate = Path(source_install).absolute()
    workspace_candidate = Path(workspace).absolute()
    if _is_reparse_or_symlink(source_candidate) or _is_reparse_or_symlink(
        workspace_candidate
    ):
        raise ValueError("Installed application and workspace roots cannot be links")
    source = source_candidate.resolve(strict=True)
    target_workspace = workspace_candidate.resolve(strict=True)
    if not source.is_dir():
        raise ValueError(f"Installed application root is not a directory: {source}")
    if not target_workspace.is_dir():
        raise ValueError(f"Disposable workspace is not a directory: {target_workspace}")
    if _is_reparse_or_symlink(source) or _is_reparse_or_symlink(target_workspace):
        raise ValueError("Installed application and workspace roots cannot be links")
    if (
        target_workspace == source
        or target_workspace.is_relative_to(source)
        or source.is_relative_to(target_workspace)
    ):
        raise ValueError("Disposable workspace must be outside the installed application")
    if any(target_workspace.iterdir()):
        raise ValueError("Disposable workspace must be empty; existing files are preserved")

    source_exe = source / EXECUTABLE_NAME
    if not source_exe.is_file() or _is_reparse_or_symlink(source_exe):
        raise ValueError(f"Pinned executable is missing or is a link: {source_exe}")
    actual = _sha256(source_exe)
    if actual != expected:
        raise ValueError(
            f"Executable SHA-256 mismatch: expected {expected}, observed {actual}"
        )

    static_inputs = []
    static_asset_sha256 = {}
    for name in STATIC_APP_DIRECTORIES:
        path = source / name
        if not path.is_dir():
            raise ValueError(f"Required static application directory is missing: {path}")
        _validate_tree_has_no_links(path)
        static_inputs.append((path, name))
        static_asset_sha256[name] = _tree_sha256(path)

    app_root = target_workspace / "app"
    app_root.mkdir()
    copied_exe = app_root / EXECUTABLE_NAME
    shutil.copy2(source_exe, copied_exe)
    if _sha256(copied_exe) != expected:
        raise ValueError("Copied executable failed its SHA-256 verification")
    for source_path, name in static_inputs:
        shutil.copytree(source_path, app_root / name, symlinks=False, copy_function=shutil.copy2)

    # TauriTavern's desktop portable mode resolves its app root beside the
    # executable and uses <app root>/data. Do not copy any source profile or
    # tauritavern-runtime.json that could redirect the test outside this root.
    (app_root / "portable.flag").write_bytes(b"")
    data_root = app_root / "data"
    data_root.mkdir()
    webview_root = target_workspace / "webview2"
    webview_root.mkdir()

    manifest_path = target_workspace / PROFILE_MANIFEST_NAME
    manifest = {
        "schema": "jianghu-tauritavern-windows-disposable-profile-v1",
        "sourceInstall": str(source),
        "sourceExe": str(source_exe),
        "exeSha256": expected,
        "staticAssetSha256": static_asset_sha256,
        "copiedExe": str(copied_exe),
        "mode": "portable",
        "appRoot": str(app_root),
        "portableMarker": str(app_root / "portable.flag"),
        "runtimeConfigCopied": False,
        "dataRoot": str(data_root),
        "webview2UserDataFolder": str(webview_root),
        "copiedStaticDirectories": list(STATIC_APP_DIRECTORIES),
        "profileDataCopied": False,
    }
    manifest_path.write_text(
        json.dumps(manifest, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )

    return WindowsTauriProfile(
        source_install=source,
        workspace=target_workspace,
        app_root=app_root,
        exe=copied_exe,
        data_root=data_root,
        webview_root=webview_root,
        exe_sha256=expected,
        static_asset_sha256=static_asset_sha256,
        manifest_path=manifest_path,
    )


def verify_windows_profile_source(profile: WindowsTauriProfile) -> bool:
    """Confirm the original install's executable and copied asset trees are unchanged."""
    source_exe = profile.source_install / EXECUTABLE_NAME
    if not source_exe.is_file() or _sha256(source_exe) != profile.exe_sha256:
        return False
    for name, expected in profile.static_asset_sha256.items():
        source_tree = profile.source_install / name
        if not source_tree.is_dir() or _tree_sha256(source_tree) != expected:
            return False
    return True
