"""Make the shared scripts/browser_executable module importable from test scripts."""

from pathlib import Path
import sys

REPO_ROOT = Path(__file__).resolve().parents[1]
if str(REPO_ROOT) not in sys.path:
    sys.path.insert(0, str(REPO_ROOT))

from scripts.browser_executable import (  # noqa: E402
    BrowserExecutable,
    BrowserExecutableError,
    browser_artifact_path,
    is_usable_executable,
    launch_chromium,
    resolve_chromium_executable,
    system_browser_candidates,
)

__all__ = [
    "BrowserExecutable",
    "BrowserExecutableError",
    "browser_artifact_path",
    "is_usable_executable",
    "launch_chromium",
    "resolve_chromium_executable",
    "system_browser_candidates",
]
