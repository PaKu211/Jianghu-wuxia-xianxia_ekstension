# Gate 1 verification matrix — 2026-12-08

Baseline: `69e2d10eaec894ebb5ee8367c692ee3adb2b10e0`; candidate worktree is dirty. Overall Gate 1 status is **NOT PASS**. `PASS` applies only to the row's stated scope. `BLOCKED / NOT RUN` is not a pass and is not evidence of a product failure.

## Local reproducibility and build evidence

| ID | Acceptance item | Status | Evidence / remaining scope |
|---|---|---|---|
| F1 | Pin repository baseline and candidate identity | **PASS (identity only)** | HEAD, branch, dirty status, three version identifiers and installed toolchain are recorded in the [report](GATE1_VERIFIED_FOUNDATION_2026-12-08.md). Dependency clean-install reproducibility was not separately tested. |
| F2 | Preserve canonical source hash and raw bytes | **PASS** | SHA-256 `c5990bafbc0f76fedc5594219d5c7dbe612f011f4d07cecb6d9e16b45b6e0072`; current `worldpack/New World.json` bytes equal the HEAD blob; `heroesVersion: 37` remains distinct from registry `null`. |
| F3 | Typecheck and boundary contracts | **PASS** | `npm.cmd run typecheck`; includes the boundary checks and negative contract fixtures. |
| F4 | Full automated unit/integration suite | **PASS** | `npm.cmd test`: 1,972 pass, 0 fail, 0 skipped. |
| F5 | Focused responsive browser harness | **PASS (mock host only)** | `python3 tests/rpg-adventure-ui.py` with `JH_CHROMIUM` set to installed Chrome; widths 390/1280, zero page errors/overflow. The initial default `/usr/bin/chromium` attempt failed because that path is absent on this Windows machine. |
| F6 | Offline browser fixture dependency resolution | **PASS** | `node --test tests/browser-fixture.test.js`: 1/1, package-local TypeScript resolution. |
| F7 | Full repo verification sequence | **PASS** | `npm.cmd run verify` exited 0: typecheck and negative contract fixtures, full Node suite (1,972/1,972), resolver tests (10/10), all configured stress sequences, generated-data/compiler checks, and implementation-coverage audit. Log: `C:\Users\PC_4\AppData\Local\Temp\opencode\jianghu-gate1-20261208\verify.log`. |
| F8 | Full configured browser smoke sequence | **PASS (mock-host only)** | With `JH_CHROMIUM` set to installed Windows Chrome and `JH_BROWSER_ARTIFACTS` set to the temp evidence directory, `npm.cmd run verify:browser` exited 0. All 21 configured task groups completed and the log contains 53 `PASS` records; responsive checks passed at 390/1280 px where configured. Full log: `C:\Users\PC_4\AppData\Local\Temp\opencode\jianghu-gate1-20261208\verify-browser.log`. This does not certify native hosts. |
| F9 | Generated source/catalog reproducibility | **PASS (focused checks)** | Worldpack, geography, living, faction, life-quest, quest-condition, authored-event, trigger-quest, quest-resolution, and public expedition compiler `--check` commands passed. The full `npm run verify` reruns most of these. |
| F10 | Release package build/checksum | **PASS (archive only)** | `python3 scripts/package_release.py C:\Users\PC_4\AppData\Local\Temp\opencode\jianghu-gate1-final-20261208` built the filtered extension, owner-source, and public-lorebook ZIPs; the builder verified CRCs, entry sets, and byte-for-byte contents. Extension SHA-256: `bc0f73c099a246e7e6282131cd7b2ff2d79d1004ce154bd6c98af2fd3731fde7`. |
| F11 | Install the built release artifact into native hosts | **NOT RUN** | The candidate was not installed. A Windows TauriTavern app is present, but no disposable profile was used; SillyTavern was not found in inspected locations. |
| F12 | Cross-platform browser resolver regression tests | **PASS — 10/10** | `npm.cmd run test:browser-resolver`; covers explicit override/fail-closed behavior, managed-browser priority, platform discovery, and evidence-path selection. Also included in `npm.cmd run verify`. |

## Native host and provider acceptance

Host inventory found a Windows TauriTavern executable at `%LOCALAPPDATA%\TauriTavern\tauritavern.exe`; its file metadata reports version 2.4.0 and its SHA-256 is `f346613b74d4f5f422a5f440dbc7f268bf5ded8f96049be5f2fab45febf7bfe9`. The app was not launched, modified, or used for acceptance. SillyTavern was not found in the inspected common Windows locations or WSL home search. `JH_NATIVE_HOSTS` is unset. The existing automated Tauri runner launches a disposable Linux AppImage under Xvfb; it is not a driver for the installed Windows app. No provider-backed acceptance was run. Run each applicable row **separately for ST and TT** and record host version/build, OS, extension artifact checksum, provider/model identifier (never secrets), sanitized logs, screenshots, and before/after save export hashes.

| ID | Required acceptance | ST | TT | Evidence required |
|---|---|---|---|---|
| N1 | Install/update exact candidate, reload, open launcher and resize | **BLOCKED / NOT RUN** | **NOT RUN** | Artifact/version match; no startup/console errors; usable UI |
| N2 | Create disposable campaign and enable a feature | **BLOCKED / NOT RUN** | **NOT RUN** | HUD follows committed state/revision; no source data loss |
| N3 | Configure a real provider and run preview/review → commit → narration | **BLOCKED / NOT RUN** | **NOT RUN** | Actual request/result; engine-approved commit only; no duplicate generation or state mutation by narration |
| N4 | Save, fully reload host, and restore/import | **BLOCKED / NOT RUN** | **NOT RUN** | Persistence and replay identity across process restart; export hashes |
| N5 | Switch between chats/scopes, including pending operation | **BLOCKED / NOT RUN** | **NOT RUN** | No leakage, stale success, cross-chat writes, or duplicate commit |
| N6 | Swipe/edit/delete/regenerate source chat messages | **BLOCKED / NOT RUN** | **NOT RUN** | Correct rollback/branch behavior; no duplicate action or lost save |
| N7 | Retry, provider failure, cancellation and post-commit narration | **BLOCKED / NOT RUN** | **NOT RUN** | Failure before commit preserves state; post-commit retry does not replay the transaction |
| N8 | Disable/re-enable extension and change active host/provider | **BLOCKED / NOT RUN** | **NOT RUN** | Listener/prompt cleanup; no duplicate event or unexpected provider call |

## Gate disposition

**NOT PASS. Gate 2 remains held.** F8 now passes as configured mock-browser evidence. F11 and N1–N8 still require candidate installation and separate real-host/provider evidence before Gate 1 acceptance. The detected TT installation does not substitute for a run, and no mock test may be relabeled as native evidence.
