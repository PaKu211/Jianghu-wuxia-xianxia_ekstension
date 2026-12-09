import hashlib
import json
import sys
import tempfile
import unittest
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts" / "native_acceptance"))

from tauri_windows_profile import (
    prepare_windows_profile,
    verify_windows_profile_source,
)


class WindowsTauriProfileTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.root = Path(self.temp.name)
        self.source = self.root / "installed"
        self.workspace = self.root / "scratch"
        self.source.mkdir()
        self.workspace.mkdir()
        (self.source / "tauritavern.exe").write_bytes(b"pinned-test-executable")
        for name in ("default", "frontend-templates"):
            directory = self.source / name
            directory.mkdir()
            (directory / "static.txt").write_text(name, encoding="utf-8")
        self.exe_hash = hashlib.sha256(
            (self.source / "tauritavern.exe").read_bytes()
        ).hexdigest()

    def tearDown(self):
        self.temp.cleanup()

    def test_copies_only_static_app_inputs_and_creates_isolated_roots(self):
        # User data/config in the source install must never be copied.
        (self.source / "data" / "default-user" / "chats").mkdir(parents=True)
        (self.source / "data" / "default-user" / "chats" / "private.jsonl").write_text(
            "private", encoding="utf-8"
        )
        (self.source / "logs").mkdir()
        (self.source / "logs" / "old.log").write_text("private", encoding="utf-8")
        (self.source / "tauritavern-runtime.json").write_text(
            json.dumps({"data_root": str(self.root / "outside")}), encoding="utf-8"
        )
        (self.source / "uninstall.exe").write_bytes(b"not-needed")

        profile = prepare_windows_profile(
            self.source, self.workspace, expected_exe_sha256=self.exe_hash
        )

        self.assertEqual(profile.exe_sha256, self.exe_hash)
        self.assertEqual(profile.app_root, self.workspace / "app")
        self.assertEqual(profile.data_root, self.workspace / "app" / "data")
        self.assertEqual(profile.webview_root, self.workspace / "webview2")
        self.assertEqual(
            (profile.app_root / "portable.flag").read_bytes(), b""
        )
        self.assertTrue((profile.app_root / "default" / "static.txt").is_file())
        self.assertTrue(
            (profile.app_root / "frontend-templates" / "static.txt").is_file()
        )
        self.assertFalse((profile.app_root / "data" / "default-user").exists())
        self.assertFalse((profile.app_root / "logs").exists())
        self.assertFalse((profile.app_root / "tauritavern-runtime.json").exists())
        self.assertFalse((profile.app_root / "uninstall.exe").exists())
        self.assertTrue(profile.webview_root.is_dir())
        self.assertEqual(list(profile.webview_root.iterdir()), [])

        manifest = json.loads(profile.manifest_path.read_text(encoding="utf-8"))
        self.assertEqual(manifest["exeSha256"], self.exe_hash)
        self.assertEqual(manifest["mode"], "portable")
        self.assertEqual(
            Path(manifest["dataRoot"]).resolve(), profile.data_root.resolve()
        )

    def test_rejects_wrong_executable_hash_before_creating_copy(self):
        with self.assertRaisesRegex(ValueError, "SHA-256"):
            prepare_windows_profile(
                self.source,
                self.workspace,
                expected_exe_sha256="0" * 64,
            )

        self.assertEqual(list(self.workspace.iterdir()), [])

    def test_refuses_nonempty_workspace_without_deleting_anything(self):
        sentinel = self.workspace / "keep.txt"
        sentinel.write_text("user data", encoding="utf-8")

        with self.assertRaisesRegex(ValueError, "empty"):
            prepare_windows_profile(
                self.source,
                self.workspace,
                expected_exe_sha256=self.exe_hash,
            )

        self.assertEqual(sentinel.read_text(encoding="utf-8"), "user data")

    def test_refuses_workspace_inside_installed_application(self):
        nested = self.source / "scratch"
        nested.mkdir()

        with self.assertRaisesRegex(ValueError, "outside"):
            prepare_windows_profile(
                self.source,
                nested,
                expected_exe_sha256=self.exe_hash,
            )

        self.assertEqual(sorted(p.name for p in self.source.iterdir()), [
            "default",
            "frontend-templates",
            "scratch",
            "tauritavern.exe",
        ])

    def test_refuses_reparse_or_symlinked_static_assets(self):
        link = self.source / "default" / "external"
        try:
            link.symlink_to(self.root, target_is_directory=True)
        except (OSError, NotImplementedError):
            self.skipTest("symlinks are unavailable for this Windows user")

        with self.assertRaisesRegex(ValueError, "link"):
            prepare_windows_profile(
                self.source,
                self.workspace,
                expected_exe_sha256=self.exe_hash,
            )

        self.assertEqual(list(self.workspace.iterdir()), [])

    def test_source_fingerprint_detects_changes_without_touching_the_install(self):
        profile = prepare_windows_profile(
            self.source, self.workspace, expected_exe_sha256=self.exe_hash
        )
        self.assertTrue(verify_windows_profile_source(profile))

        (self.source / "default" / "static.txt").write_text(
            "changed", encoding="utf-8"
        )
        self.assertFalse(verify_windows_profile_source(profile))


if __name__ == "__main__":
    unittest.main()
