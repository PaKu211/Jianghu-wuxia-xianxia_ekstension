#!/usr/bin/env python3
"""Run native acceptance against an isolated copy of the supplied Windows host."""

from __future__ import annotations

import argparse
import hashlib
import json
import os
import pathlib
import shutil
import subprocess
import sys
import tempfile
import uuid
import zipfile
from pathlib import PurePosixPath

from tauri_windows_profile import (
    prepare_windows_profile,
    verify_windows_profile_source,
)


EXPECTED_HOST_SHA256 = (
    "f346613b74d4f5f422a5f440dbc7f268bf5ded8f96049be5f2fab45febf7bfe9"
)
EXPECTED_PACKAGE_SHA256 = (
    "bc0f73c099a246e7e6282131cd7b2ff2d79d1004ce154bd6c98af2fd3731fde7"
)
DEFAULT_PACKAGE = (
    pathlib.Path(os.environ.get("LOCALAPPDATA", pathlib.Path.home()))
    / "Temp"
    / "opencode"
    / "jianghu-gate1-final-20261208"
    / "JIANGHU_ENGINE_MAIN_EXTENSION_0.60.13-alpha.1.zip"
)


def file_sha256(path: pathlib.Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as stream:
        for chunk in iter(lambda: stream.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def extract_candidate(package: pathlib.Path, destination: pathlib.Path) -> pathlib.Path:
    """Extract only the known extension root and reject unsafe ZIP members."""
    extension_root = destination / "jianghu-engine"
    extension_root.mkdir(parents=True)
    seen = set()
    with zipfile.ZipFile(package) as archive:
        bad_member = archive.testzip()
        if bad_member is not None:
            raise ValueError(f"Candidate ZIP CRC check failed: {bad_member}")
        for member in archive.infolist():
            name = member.filename
            pure = PurePosixPath(name)
            if (
                pure.is_absolute()
                or not pure.parts
                or pure.parts[0] != "jianghu-engine"
                or any(part in ("", ".", "..") for part in pure.parts)
                or "\\" in name
                or ":" in name
            ):
                raise ValueError(f"Unsafe or unexpected candidate member: {name}")
            mode = member.external_attr >> 16
            if mode and (mode & 0o170000) == 0o120000:
                raise ValueError(f"Candidate ZIP contains a symbolic link: {name}")
            if name in seen:
                raise ValueError(f"Duplicate candidate ZIP member: {name}")
            seen.add(name)

            target = destination.joinpath(*pure.parts)
            if member.is_dir():
                target.mkdir(parents=True, exist_ok=True)
                continue
            target.parent.mkdir(parents=True, exist_ok=True)
            with archive.open(member, "r") as source, target.open("xb") as output:
                shutil.copyfileobj(source, output)

    if not (extension_root / "manifest.json").is_file():
        raise ValueError("Candidate ZIP does not contain the extension manifest")
    return extension_root


def run_phase(name, command, output: pathlib.Path, env: dict[str, str]) -> int:
    log_path = output / f"{name}.log"
    print(f"Running {name}: {' '.join(map(str, command))}", flush=True)
    with log_path.open("w", encoding="utf-8") as log:
        result = subprocess.run(
            command,
            cwd=pathlib.Path(__file__).resolve().parents[2],
            env=env,
            stdout=log,
            stderr=subprocess.STDOUT,
            check=False,
        )
    print(f"{name}: exit {result.returncode}; log {log_path}", flush=True)
    return result.returncode


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument(
        "--install-root",
        type=pathlib.Path,
        default=pathlib.Path(os.environ.get("LOCALAPPDATA", pathlib.Path.home()))
        / "TauriTavern",
    )
    parser.add_argument("--package", type=pathlib.Path, default=DEFAULT_PACKAGE)
    parser.add_argument("--expected-host-sha256", default=EXPECTED_HOST_SHA256)
    parser.add_argument("--expected-package-sha256", default=EXPECTED_PACKAGE_SHA256)
    parser.add_argument(
        "--expected-extension-version", default="0.60.13-alpha.1"
    )
    parser.add_argument("--temp-root", type=pathlib.Path)
    parser.add_argument("--workspace", type=pathlib.Path)
    parser.add_argument("--debug-port", type=int, default=9223)
    parser.add_argument("--group-supplement", action="store_true")
    parser.add_argument("--provider", action="store_true")
    args = parser.parse_args()

    if os.name != "nt":
        raise SystemExit("This harness must run on Windows.")
    install_root = args.install_root.resolve(strict=True)
    package = args.package.resolve(strict=True)
    expected_host = args.expected_host_sha256.strip().lower()
    expected_package = args.expected_package_sha256.strip().lower()
    observed_host = file_sha256(install_root / "tauritavern.exe")
    observed_package = file_sha256(package)
    if observed_host != expected_host:
        raise SystemExit(
            f"Installed executable SHA-256 mismatch: {observed_host}"
        )
    if observed_package != expected_package:
        raise SystemExit(f"Candidate package SHA-256 mismatch: {observed_package}")

    temp_root = args.temp_root
    if temp_root is None:
        temp_root = (
            pathlib.Path(os.environ.get("LOCALAPPDATA", pathlib.Path.home()))
            / "Temp"
            / "opencode"
        )
    temp_root = temp_root.resolve()
    temp_root.mkdir(parents=True, exist_ok=True)
    if args.workspace is None:
        workspace = temp_root / (
            "jianghu-tauri-windows-acceptance-" + uuid.uuid4().hex[:12]
        )
    else:
        workspace = args.workspace.absolute()
        if not workspace.resolve().is_relative_to(temp_root):
            raise SystemExit("The disposable workspace must be under --temp-root.")
    workspace.mkdir(parents=True, exist_ok=False)

    profile = prepare_windows_profile(
        install_root,
        workspace,
        expected_exe_sha256=expected_host,
    )
    unpack_root = workspace / "candidate"
    unpack_root.mkdir()
    extension = extract_candidate(package, unpack_root)
    manifest = json.loads((extension / "manifest.json").read_text(encoding="utf-8"))
    if manifest.get("version") != args.expected_extension_version:
        raise SystemExit(
            "Candidate extension version mismatch: "
            f"{manifest.get('version')!r}"
        )

    evidence = workspace / "evidence"
    evidence.mkdir()
    data_root = profile.data_root
    profile_dir = data_root / "default-user"
    env = os.environ.copy()
    env.update(
        {
            "JH_NATIVE_HOSTS": str(workspace),
            "JH_TAURI_APP_ROOT": str(profile.app_root),
            "JH_TAURI_DATA_ROOT": str(data_root),
            "JH_TAURI_PROFILE_DIR": str(profile_dir),
            "JH_TAURI_WINDOWS_EXE_SHA256": expected_host,
            "JH_TAURI_HOST_VERSION": "2.4.0",
            "JH_TAURI_RUNTIME_DESCRIPTION": (
                "Windows native TauriTavern 2.4.0; copied executable "
                f"SHA-256 {expected_host}; isolated portable data and WebView2 profile"
            ),
            "WEBVIEW2_USER_DATA_FOLDER": str(profile.webview_root),
            "JH_TAURI_DEBUG_PORT": str(args.debug_port),
            "JH_LOCAL_MODEL_ROOT": str(workspace / "local_model"),
        }
    )

    record = {
        "schema": "jianghu-tauritavern-windows-acceptance-run-v1",
        "hostVersion": "2.4.0",
        "hostCommit": None,
        "hostExecutableSha256": expected_host,
        "packageSha256": expected_package,
        "extensionVersion": manifest["version"],
        "sourceInstall": str(install_root),
        "sourceProfileCopied": False,
        "workspace": str(workspace),
        "runtimeMode": "portable",
        "effectiveDataRootExpected": str(data_root),
        "webview2UserDataFolder": str(profile.webview_root),
        "evidenceDirectory": str(evidence),
        "phases": {},
        "limitations": [
            "Windows ACL write-fault supplement is not implemented by the POSIX-only fault driver.",
            "SillyTavern acceptance is a separate required Gate 1 row.",
        ],
    }

    profile_manifest = json.loads(
        profile.manifest_path.read_text(encoding="utf-8")
    )
    profile_manifest.update(
        {
            "hostVersion": record["hostVersion"],
            "packageSha256": expected_package,
            "extensionVersion": manifest["version"],
            "candidateExtensionRoot": str(extension),
            "evidenceDirectory": str(evidence),
        }
    )
    profile.manifest_path.write_text(
        json.dumps(profile_manifest, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )

    repo_root = pathlib.Path(__file__).resolve().parents[2]
    bootstrap = run_phase(
        "profile-bootstrap",
        [
            sys.executable,
            str(repo_root / "scripts/native_acceptance/bootstrap_tauri_windows_profile.py"),
            "--output",
            str(evidence / "profile-bootstrap"),
        ],
        evidence,
        env,
    )
    record["phases"]["profile-bootstrap"] = {
        "exitCode": bootstrap,
        "status": "PASS" if bootstrap == 0 else "FAIL",
    }

    if bootstrap == 0:
        native = run_phase(
            "native",
            [
                sys.executable,
                str(repo_root / "scripts/native_acceptance/accept_tauritavern.py"),
                "--extension",
                str(extension),
                "--package",
                str(package),
                "--output",
                str(evidence / "native"),
            ],
            evidence,
            env,
        )
        record["phases"]["native"] = {
            "exitCode": native,
            "status": "PASS" if native == 0 else "FAIL",
        }
    else:
        record["phases"]["native"] = {
            "status": "NOT RUN",
            "reason": "Disposable profile bootstrap did not pass.",
        }
        native = bootstrap

    if native == 0 and args.group_supplement:
        group = run_phase(
            "group-readiness",
            [
                sys.executable,
                str(
                    repo_root
                    / "scripts/native_acceptance/accept_tauri_group_readiness.py"
                ),
                "--package",
                str(package),
                "--output",
                str(evidence / "group-readiness"),
            ],
            evidence,
            env,
        )
        record["phases"]["group-readiness"] = {
            "exitCode": group,
            "status": "PASS" if group == 0 else "FAIL",
        }
    elif args.group_supplement:
        record["phases"]["group-readiness"] = {
            "status": "NOT RUN",
            "reason": "The main native acceptance phase did not pass.",
        }

    if args.provider:
        model = workspace / "local_model" / "qwen2.5-1.5b-instruct-q5_k_m.gguf"
        server = workspace / "local_model" / "llama" / "llama-b12760" / "llama-server.exe"
        if not model.is_file() or not server.is_file():
            record["phases"]["provider"] = {
                "status": "BLOCKED / NOT RUN",
                "reason": "Windows local model and llama-server.exe were not supplied.",
            }
        elif native == 0:
            provider = run_phase(
                "provider",
                [
                    sys.executable,
                    str(repo_root / "scripts/native_acceptance/accept_tauri_provider.py"),
                    "--package",
                    str(package),
                    "--output",
                    str(evidence / "provider"),
                ],
                evidence,
                env,
            )
            record["phases"]["provider"] = {
                "exitCode": provider,
                "status": "PASS" if provider == 0 else "FAIL",
            }
        else:
            record["phases"]["provider"] = {
                "status": "NOT RUN",
                "reason": "The main native acceptance phase did not pass.",
            }
    else:
        record["phases"]["provider"] = {
            "status": "NOT RUN",
            "reason": "Provider phase was not requested.",
        }

    source_unchanged = verify_windows_profile_source(profile)
    record["sourceInstallUnchanged"] = source_unchanged
    if not source_unchanged:
        record["phases"]["source-integrity"] = {
            "status": "FAIL",
            "reason": "Original TauriTavern executable or static assets changed.",
        }
    else:
        record["phases"]["source-integrity"] = {"status": "PASS"}
    record_path = evidence / "run-results.json"
    record_path.write_text(
        json.dumps(record, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    print(f"Acceptance record: {record_path}", flush=True)
    return 0 if native == 0 and source_unchanged else 1


if __name__ == "__main__":
    raise SystemExit(main())
