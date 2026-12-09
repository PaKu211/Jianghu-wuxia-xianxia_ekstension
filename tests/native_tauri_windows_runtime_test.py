import json
import os
import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import MagicMock, patch


ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts" / "native_acceptance"))


@unittest.skipUnless(os.name == "nt", "Windows runtime shutdown is Windows-only")
class WindowsNativeRuntimeShutdownTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.env_patch = patch.dict(
            os.environ,
            {
                "JH_NATIVE_HOSTS": str(ROOT / "scratch"),
                "JH_TAURI_APP_ROOT": str(ROOT / "scratch" / "app"),
                "JH_TAURI_DATA_ROOT": str(ROOT / "scratch" / "app" / "data"),
                "JH_TAURI_PROFILE_DIR": str(
                    ROOT / "scratch" / "app" / "data" / "default-user"
                ),
                "WEBVIEW2_USER_DATA_FOLDER": str(ROOT / "scratch" / "webview2"),
                "JH_TAURI_WINDOWS_EXE_SHA256": "0" * 64,
            },
        )
        cls.env_patch.start()
        import native_tauri_windows_runtime

        cls.runtime_module = native_tauri_windows_runtime

    @classmethod
    def tearDownClass(cls):
        cls.env_patch.stop()

    def test_stop_app_posts_close_and_waits_without_forced_kill(self):
        runtime_module = self.runtime_module
        runtime = runtime_module.NativeTauri.__new__(runtime_module.NativeTauri)
        runtime.app = MagicMock()
        runtime.app.pid = 4172
        runtime.app.poll.return_value = None
        runtime.app.wait.return_value = 0
        runtime._app_window = MagicMock(return_value=932)
        user32 = MagicMock()
        user32.PostMessageW.return_value = 1

        with (
            patch.object(runtime_module, "_user32", user32),
            patch.object(runtime_module.subprocess, "run") as run,
        ):
            stopped_cleanly = runtime._stop_app()

        self.assertTrue(stopped_cleanly)
        user32.PostMessageW.assert_called_once_with(932, 0x0010, 0, 0)
        runtime.app.wait.assert_called_once()
        run.assert_not_called()

    def test_stop_app_quits_tray_resident_message_loop_after_window_close(self):
        runtime_module = self.runtime_module
        runtime = runtime_module.NativeTauri.__new__(runtime_module.NativeTauri)
        runtime.app = MagicMock()
        runtime.app.pid = 4172
        runtime.app.poll.return_value = None
        runtime.app.wait.side_effect = [
            __import__("subprocess").TimeoutExpired("tauritavern.exe", 5),
            0,
        ]
        runtime._app_window = MagicMock(return_value=932)
        user32 = MagicMock()
        user32.PostMessageW.return_value = 1
        user32.GetWindowThreadProcessId.return_value = 8932
        user32.PostThreadMessageW.return_value = 1

        with (
            patch.object(runtime_module, "_user32", user32),
            patch.object(runtime_module.subprocess, "run") as run,
        ):
            stopped_cleanly = runtime._stop_app()

        self.assertTrue(stopped_cleanly)
        user32.PostMessageW.assert_called_once_with(932, 0x0010, 0, 0)
        user32.GetWindowThreadProcessId.assert_called_once_with(932, None)
        user32.PostThreadMessageW.assert_called_once_with(8932, 0x0012, 0, 0)
        self.assertEqual(runtime.app.wait.call_count, 2)
        run.assert_not_called()

    def test_safe_mode_offer_starts_normally_and_is_recorded(self):
        runtime = self.runtime_module.NativeTauri.__new__(
            self.runtime_module.NativeTauri
        )
        runtime.ins = MagicMock()
        runtime.ins.eval.side_effect = [
            {
                "safeModeTitle": "Start in safe mode?",
                "normalActionAvailable": True,
                "promptVisible": True,
                "ready": False,
            },
            True,
            {
                "safeModeTitle": None,
                "normalActionAvailable": False,
                "promptVisible": False,
                "ready": True,
            },
        ]
        runtime.startup_prompt_events = []

        with tempfile.TemporaryDirectory() as output, patch.object(
            self.runtime_module.time, "monotonic", return_value=0
        ):
            runtime.out = Path(output)
            runtime._settle_startup_prompt()

            prompts = json.loads(
                (runtime.out / "startup-prompts.json").read_text(encoding="utf-8")
            )

        self.assertEqual(
            prompts,
            [{"prompt": "Start in safe mode?", "decision": "Start normally"}],
        )
        click_script = runtime.ins.eval.call_args_list[1].args[0]
        self.assertIn('button[name="normal"]', click_script)

    def test_unexpected_safe_mode_recovery_dialog_fails_closed(self):
        runtime = self.runtime_module.NativeTauri.__new__(
            self.runtime_module.NativeTauri
        )
        runtime.ins = MagicMock()
        runtime.ins.eval.return_value = {
            "safeModeTitle": "Started in safe mode",
            "normalActionAvailable": False,
            "promptVisible": True,
            "ready": False,
        }

        with (
            patch.object(self.runtime_module.time, "monotonic", return_value=0),
            self.assertRaisesRegex(RuntimeError, "unexpected startup/safe-mode dialog"),
        ):
            runtime._settle_startup_prompt()


if __name__ == "__main__":
    unittest.main()
