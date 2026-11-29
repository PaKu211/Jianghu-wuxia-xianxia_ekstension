# Reproducing native acceptance for 0.42.0-alpha.1

The installable extension is tested separately from the Node and mocked-host DOM
suites. The acceptance drivers import the delivered files from the actual host,
use the host's storage, and verify semantic replay after real process restarts.
They are development tools; no browser automation library, host application or
model is included in the extension ZIP.

The Creator extension adds two gates per host: a real DOM edit campaign with semantic replay, and persistence of its final hash after an actual host restart. The shared driver uses catalog/custom items, equipment, wallet edits, death/revive, agent Review/Auto/Off, and verifies that the old Review button stays a dry run. Its local commands do not need a model.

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
  --package "/absolute/path/to/JIANGHU_ENGINE_MAIN_EXTENSION_0.42.0-alpha.1.zip" \
  --output "/absolute/path/to/evidence/sillytavern" \
  --widths 390,1280 --local-model

python3 scripts/native_acceptance/accept_tauritavern.py \
  --extension "/absolute/path/to/extracted/jianghu-engine" \
  --package "/absolute/path/to/JIANGHU_ENGINE_MAIN_EXTENSION_0.42.0-alpha.1.zip" \
  --output "/absolute/path/to/evidence/tauritavern"

python3 scripts/native_acceptance/accept_tauri_provider.py \
  --package "/absolute/path/to/JIANGHU_ENGINE_MAIN_EXTENSION_0.42.0-alpha.1.zip" \
  --output "/absolute/path/to/evidence/tauri-provider"

python3 scripts/native_acceptance/accept_tauri_fault_lifecycle.py \
  --package "/absolute/path/to/JIANGHU_ENGINE_MAIN_EXTENSION_0.42.0-alpha.1.zip" \
  --output "/absolute/path/to/evidence/tauri-fault-lifecycle"

python3 scripts/native_acceptance/accept_tauri_group_readiness.py \
  --package "/absolute/path/to/JIANGHU_ENGINE_MAIN_EXTENSION_0.42.0-alpha.1.zip" \
  --output "/absolute/path/to/evidence/tauri-group-readiness"
```

Run the four Tauri phases sequentially. They share one test profile and the
inspector on port 9223. Local inference phases also share port 8128, so they must
not overlap with another provider run. The SillyTavern host uses port 8127.

The write-fault test changes permissions only on a newly created synthetic
campaign namespace, restores the permissions in a `finally` block, and requires
an unprivileged process. It verifies that an uncertain save does not publish a
new head, that UI Refresh remains fenced, and that a full native restart permits
a deliberate retry after permissions are restored. It does not simulate power
loss, disk exhaustion or every filesystem failure mode.

The group supplement creates a uniquely named synthetic group through the
official create/save/open APIs. It checks the persisted group metadata and empty
campaign namespace, then runs the delivered Creator controls and verifies the
same state hash after a full native restart. It uses the actual group store and
does not mock the group reference or supply a made-up stable identity to Jianghu.
The character form is deliberately initialized when its details open. The group
harness opens that form before requiring an enabled Create button. Its first
attempt waited in the opposite order and timed out on an otherwise ready empty
campaign; that failed attempt is retained separately. The corrected setup keeps
the same readiness assertions and does not change the delivered runtime.

The final five phases passed 62 gates: 17 main Tauri, four Tauri provider, three
Tauri fault/lifecycle, 36 SillyTavern and two group gates. The final native log
audit found zero byte-reader errors in 11 Tauri process logs. Known updater
network errors and the deliberately injected permission-denied save remain in
the evidence. The result does not attribute all historical resource errors.

## Readiness and evidence interpretation

The native host can emit `APP_READY` before its asynchronous last-chat load has
completed. The current harness also observes the real loader and waits for zero
active loader handles before navigation. It records these observations without
removing the strict backend-toast assertion. Readiness waits are harness timing
controls, not a patch or proof that a host resource race has been fixed.

The chat-import gate waits for the source label to start with **Imported player
message** and for the action field to contain the exact expected player text.
The old substring check for `bound to chat rollback` also matched **Manual input
· not bound to chat rollback.** It could click Review while the asynchronous
import was still pending. The initial 0.42 Tauri attempt stopped at this gate;
its failed evidence is retained. A separate instrumented diagnostic copy showed
a 76 ms import interval and confirmed the ambiguous initial label. That copy is
diagnostic evidence and is not attributed to the frozen extension package.

Both native drivers now recheck the exact import state immediately before one
Review click. They save a synchronous `reviewStartReceipts` record showing the
click event, cleared prior result and disabled Review button before awaiting the
proposal. A missing start fails the gate without retrying the click. This is a
harness correction; it did not require a runtime change. The state, replay,
rollback, restart and backend-toast assertions remain in force.

A later attempt stopped before import completion. A delayed-storage DOM fixture
reproduced a separate UI defect: Import and Review looked enabled while a
campaign reload was pending, but their handlers rejected the click. The runtime
now synchronizes those controls with current campaign readiness, including
reload start/end and late review/commit finalizers. It does not queue the click.
An ordinary successful reload also replaces the exact stale “Chat changed.
Checking campaign…” status; explicit error, action and rollback messages remain.

Before importing, both native drivers now wait for the Import control to be
enabled and verify the expected chat, campaign revision and latest player text.
They capture `importReadiness` and `importStartReceipts`, deliver exactly one
click, and still require the exact imported source label and text afterward.
The click receipt proves delivery; the subsequent exact-content check proves
completion. No failed click is retried. Failures also preserve a structured
`failure-state` JSON with button states, host loader state and the relevant DOM.
`tests/gm-readiness-ui.py` covers delayed reloads, stale AI/commit finalizers and
host generation using a controlled host fixture; it is not native acceptance.

Each successful native report binds the extension version, ZIP hash and the
hashes of delivered files. Keep failed attempts as well as successful ones.
Every Tauri process restart has a separate log. See
`NATIVE_BYTE_READER_DIAGNOSIS_0_42.md` and the accompanying release evidence for
the earlier attempts, the extension-side readiness mitigation and final results.

The final runtime uses `/api/chats/recent` with `max: 0`, metadata disabled and
one exact pinned target. It accepts only the matching filename and avatar/group,
limits the summary response to 16 KiB, and imposes a five-second logical deadline
per attempt. Groups also require valid persisted metadata from the official
handle. The probe never opens or cancels a native chat payload stream. A cold
host summary may still scan the chat file and update the host's derived summary
index; the extension does not rewrite chat content or invent its stable ID.

`run_with_cleanup.py` is an optional evidence wrapper. It records the runner's
exit status, newly remaining non-zombie processes and port closure in the same
process/network namespace as the test. Final release phases use this wrapper;
checking another shell's process namespace is not equivalent cleanup evidence.

The new DOM campaign uses real controls for skill study, an ability, recovery,
seclusion, local paid work, world travel, an NPC meeting and a mode. A second
campaign creates an advanced V2 origin at a location without subareas. Local
provider gates cover an exact WAIT proposal, discard, explicit confirmation,
cancel and narrator generation. They do not establish an accuracy rate for all
29 V3 actions or prove that the model chose every action in the RPG campaign.

Native Linux results, narrow browser layouts and automated long campaigns are
different evidence from physical Android/Windows/macOS devices, low-spec
hardware and campaigns played by humans.
