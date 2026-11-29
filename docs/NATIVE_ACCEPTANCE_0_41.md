# Reproducing native acceptance for 0.41.0-alpha.1

The installable extension is tested separately from the Node and mocked-host DOM
suites. The acceptance drivers import the delivered files from the actual host,
use the host's storage, and verify semantic replay after real process restarts.
They are development tools; no browser automation library, host application or
model is included in the extension ZIP.

## Recorded environment

- Node 24.22.3, TypeScript 5.8.3, Python 3.12.14.
- Playwright 1.62.0 and websocket-client 1.9.2; pinned Python requirements are in
  `scripts/native_acceptance/requirements.txt`.
- Chromium 158.0.8127.0 on Linux.
- SillyTavern 1.19.1 at commit
  `82b64a45c34facbc98ff4b9f33c067d3ccab6a17`.
- TauriTavern 2.4.0 official Linux AppImage, host source commit
  `fff9af0333be97697be2313981699ab0ce35c236`; actual WebKitGTK and Rust file store.
- Local Qwen2.5-1.5B-Instruct-Q5_K_M served by llama.cpp b12760. The provider
  report records the model file hash. No external provider credential is used.

## Host layout

Set `JH_NATIVE_HOSTS` to a disposable host installation directory containing:

```text
SillyTavern/
TauriTavern/
squashfs-root/AppRun
deps/usr/bin/Xvfb
deps/usr/bin/xdotool
local_model/llama/llama-b12760/llama-server
local_model/qwen2.5-1.5b-instruct-q5_k_m.gguf
```

The native helper also needs xauth, dbus-daemon and ImageMagick's `import` command.
Its AppImage uses portable mode. Tauri acceptance expects the disposable host
character **Jianghu Acceptance Host** in this test profile. These are harness
prerequisites, not player installation requirements.

Install the Python requirements in the interpreter used for the scripts. In the
recorded workspace websocket-client was already available in a separate
`python-tools` directory, supplied through `PYTHONPATH`.

## Commands

Run from the extracted source directory. Replace the quoted paths below with
the actual artifact and test-output paths; the extension directory must be
extracted from the exact ZIP named in `--package`.

```bash
export JH_NATIVE_HOSTS="/absolute/path/to/disposable/native_hosts"
export JH_CHROMIUM="/absolute/path/to/chromium"

python3 scripts/native_acceptance/accept_sillytavern.py \
  --extension "/absolute/path/to/extracted/jianghu-engine" \
  --package "/absolute/path/to/JIANGHU_ENGINE_MAIN_EXTENSION_0.41.0-alpha.1.zip" \
  --output "/absolute/path/to/evidence/sillytavern" \
  --widths 390,1280 --local-model

python3 scripts/native_acceptance/accept_tauritavern.py \
  --extension "/absolute/path/to/extracted/jianghu-engine" \
  --package "/absolute/path/to/JIANGHU_ENGINE_MAIN_EXTENSION_0.41.0-alpha.1.zip" \
  --output "/absolute/path/to/evidence/tauritavern"

python3 scripts/native_acceptance/accept_tauri_provider.py \
  --package "/absolute/path/to/JIANGHU_ENGINE_MAIN_EXTENSION_0.41.0-alpha.1.zip" \
  --output "/absolute/path/to/evidence/tauri-provider"

python3 scripts/native_acceptance/accept_tauri_fault_lifecycle.py \
  --package "/absolute/path/to/JIANGHU_ENGINE_MAIN_EXTENSION_0.41.0-alpha.1.zip" \
  --output "/absolute/path/to/evidence/tauri-fault-lifecycle"
```

Run the three Tauri phases sequentially. They share one test profile and the
inspector on port 9223. Local inference phases also share port 8128, so they must
not overlap with another provider run. The SillyTavern host uses port 8127.

The write-fault test changes permissions only on a newly created synthetic
campaign namespace, restores the permissions in a `finally` block, and requires
an unprivileged process. It verifies that an uncertain save does not publish a
new head, that UI Refresh remains fenced, and that a full native restart permits
a deliberate retry after permissions are restored. It does not simulate power
loss, disk exhaustion or every filesystem failure mode.

## Readiness and evidence interpretation

The native host can emit `APP_READY` before its asynchronous last-chat load has
completed. The current harness also observes the real loader and waits for zero
active loader handles before navigation. It records these observations without
removing the strict backend-toast assertion. Readiness waits are harness timing
controls, not a patch or proof that a host resource race has been fixed.

Each successful native report binds the extension version, ZIP hash and the
hashes of delivered files. Keep failed attempts as well as successful ones.
Every Tauri process restart has a separate log. See
`NATIVE_BYTE_READER_REVIEW.md` and the accompanying release evidence for the two
strict preflight failures and the later successful run.

The new DOM campaign uses real controls for skill study, an ability, recovery,
seclusion, local paid work, world travel, an NPC meeting and a mode. A second
campaign creates an advanced V2 origin at a location without subareas. Local
provider gates cover an exact WAIT proposal, discard, explicit confirmation,
cancel and narrator generation. They do not establish an accuracy rate for all
29 V3 actions or prove that the model chose every action in the RPG campaign.

Native Linux results, narrow browser layouts and automated long campaigns are
different evidence from physical Android/Windows/macOS devices, low-spec
hardware and campaigns played by humans.
