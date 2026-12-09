# Gate 1 native acceptance update — 2026-12-09

**Overall verdict: NOT PASS. Gate 2 remains held.**

This dated addendum updates the 2026-12-08 Gate 1 report for Windows
TauriTavern evidence only. SillyTavern and real-provider acceptance remain
required and were not run.

## Isolated Windows TauriTavern run

The exact candidate extension ZIP was exercised in TauriTavern 2.4.0 on
Windows through a copied executable/static-asset tree, a `portable.flag`, and
isolated data, process-profile, and WebView2 roots. No installed-app profile
was copied or used. The source installation fingerprint passed unchanged.

| Identity / evidence | Value |
|---|---|
| Host executable SHA-256 | `f346613b74d4f5f422a5f440dbc7f268bf5ded8f96049be5f2fab45febf7bfe9` |
| Candidate ZIP SHA-256 | `bc0f73c099a246e7e6282131cd7b2ff2d79d1004ce154bd6c98af2fd3731fde7` |
| Extension version | `0.60.13-alpha.1` |
| Successful disposable workspace | `C:\Users\PC_4\AppData\Local\Temp\opencode\jianghu-tauri-windows-acceptance-34634a22ca61` |
| Native run ID | `c8a5ab67` |
| Native evidence | `...\evidence\native\results.json` |
| Run/source-integrity record | `...\evidence\run-results.json` |

Command:

```powershell
python3 scripts/native_acceptance/run_tauri_windows_acceptance.py
```

The profile bootstrap, native phase, and source-integrity phase all exited 0.
The native result has `hostMocked: false`, `pass: true`, and **17/17** passing
gates:

1. Cold preflight and no error toasts
2. Character creation, replay, and storage-key codec
3. Native layout at 800 px
4. Native layout at 1280 px
5. Review discard and explicit commit
6. Process-restart durability
7. Export/import and chat isolation
8. Edited bound turn forks verified history
9. 120 varied native commits and semantic replay
10. Long-campaign restart durability
11. First-lesson DOM arc and safe Dao input
12. RPG DOM campaign and semantic replay
13. RPG process-restart durability
14. V2 origin-world campaign and replay
15. Origin-world process-restart durability
16. Creator DOM edits, agent review, and replay
17. Creator process-restart durability

The host displayed its documented “Start in safe mode?” offer during rapid
test restarts. The harness explicitly selected **Start normally**; that
decision is recorded in `evidence\native\startup-prompts.json`. Restarts then
continued, with campaign state verified after process exit/relaunch. The
Windows runtime sends `WM_CLOSE`, then posts `WM_QUIT` to the owning UI thread
if the window only hides to the tray; it refuses a restart if it would need
forced termination. The passing restart gates therefore did not rely on
`taskkill /F`.

## Group-chat supplement

After the main native run passed, the group supplement was run in that same
isolated workspace:

```powershell
python3 scripts/native_acceptance/accept_tauri_group_readiness.py `
  --package "C:\Users\PC_4\AppData\Local\Temp\opencode\jianghu-gate1-final-20261208\JIANGHU_ENGINE_MAIN_EXTENSION_0.60.13-alpha.1.zip" `
  --output "C:\Users\PC_4\AppData\Local\Temp\opencode\jianghu-tauri-windows-acceptance-34634a22ca61\evidence\group-readiness"
```

The result (`evidence\group-readiness\results.json`, run ID
`a8ec968eeead`) has `hostMocked: false`, `pass: true`, and **2/2** passing
gates: persisted group metadata/readiness, and Creator edits with native
process-restart durability and semantic replay.

## Provider-free extension lifecycle probe

The exact installed candidate was also exercised in the same disposable
TauriTavern 2.4.0 copy. Evidence is under
`evidence\provider-free-extension-toggle-script\` in the workspace above
(run ID `e149817a`). The actual host extension manager disabled and re-enabled
the extension; no provider request was made and no inference was requested.

Command (with the disposable runtime paths supplied explicitly):

```powershell
$root = 'C:\Users\PC_4\AppData\Local\Temp\opencode\jianghu-tauri-windows-acceptance-34634a22ca61'
$env:JH_NATIVE_HOSTS = $root
$env:JH_TAURI_APP_ROOT = "$root\app"
$env:JH_TAURI_DATA_ROOT = "$root\app\data"
$env:JH_TAURI_PROFILE_DIR = "$root\app\data\default-user"
$env:JH_TAURI_WINDOWS_EXE_SHA256 = 'f346613b74d4f5f422a5f440dbc7f268bf5ded8f96049be5f2fab45febf7bfe9'
$env:JH_TAURI_HOST_VERSION = '2.4.0'
$env:WEBVIEW2_USER_DATA_FOLDER = "$root\webview2"
$env:JH_TAURI_DEBUG_PORT = '9223'
python3 scripts/native_acceptance/accept_tauri_windows_extension_toggle.py `
  --package "C:\Users\PC_4\AppData\Local\Temp\opencode\jianghu-gate1-final-20261208\JIANGHU_ENGINE_MAIN_EXTENSION_0.60.13-alpha.1.zip" `
  --output "$root\evidence\provider-free-extension-toggle-script"
```

- Disable removed the launcher, panel, and owned narrator prompt slot without
  changing the campaign hash (`6542c526…d0143a`).
- Re-enable restored the panel and loaded the same revision-1 campaign. One
  manual WAIT committed exactly one revision and one tick (revision 2, tick 1;
  final hash `0e7d255c…45fbdda`), and host replay verification succeeded.
- The only observed host generation-start event was a dry-run preview; no model
  request remained in flight. Re-enable left read-only narrator injection off
  by default; preference persistence and prompt repopulation after re-enable
  were not part of this probe.

This is provider-independent disable/re-enable evidence for TauriTavern only.
It does **not** satisfy the fault-lifecycle supplement's real-model/server
guard, test provider switching, or establish SillyTavern compatibility.
Preliminary probe attempts stopped before completing the lifecycle checks;
their evidence remains alongside the final result, which is authoritative for
this limited scope.

## Updated native acceptance matrix

`PASS` is limited to the stated TauriTavern scope. It does not imply SillyTavern
or provider acceptance.

| ID | TauriTavern 2.4.0 (isolated Windows copy) | SillyTavern / remaining scope |
|---|---|---|
| F11 — install exact candidate | **PASS** — exact ZIP copied into the disposable portable profile; source install unchanged | **NOT RUN** — SillyTavern was not found |
| N1 — install/reload/launcher/resize | **PASS** — native launcher and 800/1280 px layouts | **NOT RUN** |
| N2 — disposable campaign and feature | **PASS** — character, campaign, RPG, Journey, and Creator flows | **NOT RUN** |
| N3 — real provider request and reviewed narration | **BLOCKED / NOT RUN** — no provider/model assets supplied | **BLOCKED / NOT RUN** |
| N4 — save/reload/restore/import | **PASS** — process restarts, export/import, and replay identity verified | **NOT RUN** |
| N5 — chat/scope isolation and pending review | **PASS** — chat isolation, review/discard, explicit commit, group scope | **NOT RUN** |
| N6 — swipe/edit/delete/regenerate source messages | **PARTIAL** — edit rollback/fork passed; swipe, delete, and regenerate were not exercised | **NOT RUN** |
| N7 — provider retry/failure/cancel and post-commit narration | **BLOCKED / NOT RUN** — provider lifecycle was not exercised | **BLOCKED / NOT RUN** |
| N8 — extension disable/re-enable and host/provider switch | **PARTIAL** — disable/re-enable and one local action passed provider-free; host/provider switching not run | **NOT RUN** |

No live-provider phase was requested. The required local model and
`llama-server.exe` were not supplied, so the fault-lifecycle supplement remains
**NOT RUN**. SillyTavern remains unavailable in the inspected locations.

## Retry limitation and verification

A redundant second invocation of
`run_tauri_windows_acceptance.py --group-supplement` bootstrapped successfully
but stopped after six native gates because the native Windows Save dialog did
not create its expected export file. Its group phase was therefore not run.
This does not replace or invalidate the separate complete passing main run and
group supplement above; it is recorded as a native Save-dialog automation
flakiness limitation.

Focused harness verification after the change:

```text
python3 tests/native_tauri_windows_profile_test.py
  6 passed, 1 skipped
python3 tests/native_tauri_windows_runtime_test.py
  4 passed
python3 -m py_compile scripts/native_acceptance/native_tauri_windows_runtime.py scripts/native_acceptance/run_tauri_windows_acceptance.py tests/native_tauri_windows_runtime_test.py tests/native_tauri_windows_profile_test.py
  passed
python3 -m py_compile scripts/native_acceptance/accept_tauri_windows_extension_toggle.py
  passed
```

The runtime tests cover the tray-resident message-loop shutdown, normal
Safe Mode prompt handling/evidence, and fail-closed behavior for an unexpected
Safe Mode recovery dialog.

## Gate disposition

Gate 1 remains **NOT PASS** because separate SillyTavern and real-provider
acceptance remain outstanding. Gate 2 stays held. Do not infer provider
behavior or SillyTavern compatibility from these native TauriTavern results or
from mock-browser evidence.
