import os
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from browser_executable import (
    BrowserExecutableError,
    browser_artifact_path,
    is_usable_executable,
    resolve_chromium_executable,
    system_browser_candidates,
)


class BrowserExecutableTests(unittest.TestCase):
    def test_explicit_override_takes_priority_and_is_reported(self):
        resolved = resolve_chromium_executable(
            managed_path="managed-browser",
            environ={"JH_CHROMIUM": "configured-browser"},
            platform="linux",
            executable_validator=lambda path: str(path) == "configured-browser",
            which=lambda _name: None,
        )

        self.assertEqual(resolved.source, "JH_CHROMIUM")
        self.assertEqual(Path(resolved.path).name, "configured-browser")

    def test_invalid_override_fails_closed_instead_of_falling_back(self):
        with self.assertRaisesRegex(BrowserExecutableError, "JH_CHROMIUM"):
            resolve_chromium_executable(
                managed_path="valid-managed-browser",
                environ={"JH_CHROMIUM": "missing-browser"},
                platform="linux",
                executable_validator=lambda path: str(path) == "valid-managed-browser",
                which=lambda _name: None,
            )

    def test_empty_override_has_actionable_diagnostic(self):
        with self.assertRaisesRegex(BrowserExecutableError, "set it to a Chromium"):
            resolve_chromium_executable(
                environ={"JH_CHROMIUM": "  "},
                executable_validator=lambda _path: True,
            )

    def test_playwright_managed_browser_is_used_before_system_discovery(self):
        resolved = resolve_chromium_executable(
            managed_path="managed-browser",
            environ={},
            platform="linux",
            executable_validator=lambda path: str(path) == "managed-browser",
            which=lambda _name: "system/chrome",
        )

        self.assertEqual(resolved.source, "Playwright-managed Chromium")
        self.assertEqual(Path(resolved.path).name, "managed-browser")

    def test_system_discovery_falls_back_when_managed_browser_is_missing(self):
        resolved = resolve_chromium_executable(
            managed_path="missing/managed/chrome",
            environ={},
            platform="linux",
            which=lambda name: "/opt/google/chrome/chrome" if name == "google-chrome" else None,
            executable_validator=lambda path: str(path).replace("\\", "/")
            == "/opt/google/chrome/chrome",
        )

        self.assertEqual(resolved.source, "PATH (google-chrome)")
        self.assertEqual(Path(resolved.path).name, "chrome")

    def test_windows_installation_candidates_use_windows_paths(self):
        candidates = system_browser_candidates(
            platform="win32",
            environ={
                "PROGRAMFILES": r"C:\Program Files",
                "PROGRAMFILES(X86)": r"C:\Program Files (x86)",
                "LOCALAPPDATA": r"C:\Users\tester\AppData\Local",
            },
            which=lambda _name: None,
        )
        chrome = [path for path, _source in candidates if path.endswith(r"Google\Chrome\Application\chrome.exe")]

        self.assertTrue(chrome)
        self.assertIn(r"C:\Program Files\Google\Chrome\Application\chrome.exe", chrome)
        self.assertIn(
            r"C:\Users\tester\AppData\Local\Google\Chrome\Application\chrome.exe",
            chrome,
        )

    def test_macos_candidates_include_application_bundles(self):
        candidates = system_browser_candidates(
            platform="darwin",
            environ={"HOME": "/Users/tester"},
            which=lambda _name: None,
        )

        self.assertIn(
            ("/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", "Chrome installation"),
            candidates,
        )
        self.assertIn(
            ("/Users/tester/Applications/Chromium.app/Contents/MacOS/Chromium", "Chromium installation"),
            candidates,
        )

    def test_missing_browser_diagnostic_includes_install_and_override_actions(self):
        with self.assertRaises(BrowserExecutableError) as caught:
            resolve_chromium_executable(
                environ={},
                platform="unknown",
                which=lambda _name: None,
                executable_validator=lambda _path: False,
            )

        self.assertIn("python3 -m playwright install chromium", str(caught.exception))
        self.assertIn("JH_CHROMIUM", str(caught.exception))

    def test_candidate_must_be_a_file_and_executable(self):
        with tempfile.TemporaryDirectory() as temporary:
            directory = Path(temporary)
            self.assertFalse(is_usable_executable(directory))
            browser = directory / "browser"
            browser.write_text("not a browser", encoding="utf-8")
            if os.name != "nt":
                browser.chmod(0o644)
                self.assertFalse(is_usable_executable(browser))
                browser.chmod(0o755)
            self.assertTrue(is_usable_executable(browser))

    def test_browser_artifact_path_uses_configured_directory(self):
        with tempfile.TemporaryDirectory() as temporary:
            with patch.dict(os.environ, {"JH_BROWSER_ARTIFACTS": temporary}):
                result = Path(browser_artifact_path("smoke.png"))
                self.assertEqual(result, Path(temporary) / "smoke.png")
                self.assertTrue(result.parent.is_dir())


if __name__ == "__main__":
    unittest.main()
