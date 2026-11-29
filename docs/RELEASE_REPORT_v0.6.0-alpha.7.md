# Jianghu Engine — Release Verification Report

**Build:** `0.6.0-alpha.7`  
**Date:** 2026-11-23  
**Focus:** M2 guarded AI GM handoff, explicit player actions, strict proposal parsing, deterministic preview/approval, and anti-reroll integrity.

## Implemented changes

- `src/ai/gm-orchestrator.js` supplies `parseGMJSON`, `parseExplicitPlayerAction`, `stageGMProposal`, `approveGMProposal`, a caller-owned model prepass adapter, compact GM prepass instructions, and an authoritative narrator handoff.
- The UI provides an opt-in GM review panel; user confirmation is mandatory. Chat switching and stale revisions fail closed, invalid JSON and privileged `ADMIN_GRANT` are denied. Copying a verified result to the narrator is optional, not automatic.
- Discovered and fixed a **dry-run RNG farming** flaw: commandId for GM actions is bound to campaign + branch + revision + actor + fixed GM slot; editing proposal text or clicking Review repeatedly cannot produce a different d20 on that revision.
- Preserved v0.5 source-faithful world atlas, three realm map art from official website (online by default), no invented overland roads, public-lore privacy filters, 10,000-command deterministic stress fixture, and per-chat state repository.

## Results (run against local source)

| Verification | Result | Evidence |
|---|---|---|
| Node typecheck | PASS | `npm run verify` |
| Node test runner | **112 / 112 PASS** | `JIANGHU_ENGINE_VERIFY_0.6.0-alpha.7.log` |
| GM-specific assertions | **16 / 16 PASS** | `tests/gm-orchestrator.test.js` |
| Deterministic stress workload | **10,000 commands, 0 errors** | `docs/STRESS_RESULT.json` |
| Authored worldbook and geography reproducibility | PASS | `npm run verify` |
| Atlas Chromium interactions | **23 / 23 PASS** | `JIANGHU_ENGINE_CHROMIUM_ATLAS_0.6.0-alpha.7.log` |
| Mock-host full frontend (390px) | PASS | `JIANGHU_ENGINE_MOCK_HOST_0.6.0-alpha.7.log` |
| Mock-host full frontend (1280px) | PASS | `JIANGHU_ENGINE_MOCK_HOST_0.6.0-alpha.7.log` |
| Changing chat after review denies GM commit | PASS | `scripts/smoke_extension_inline.py` |
| Malicious proposal `ADMIN_GRANT` denied | PASS | `scripts/smoke_extension_inline.py` |
| GM preview reroll abuse | PASS regression test | `GM-T16` |
| Actual TauriTavern Android/Windows and actual SillyTavern production runtime | **NOT RUN** | Real devices/hosts unavailable |
| Lightpanda binary CDP execution | **NOT RUN** | Browser backend not installed in execution environment |
| Automatic in-chat AI GM calls | **NOT IMPLEMENTED** | No host model prepass hooked up; user consent and API contracts pending |
| Automatic swipe/edit/regenerate branch reconciliation | **NOT IMPLEMENTED** | Manual branch fork remains available |

**Privacy:** the shipped runtime does not include GM-private lorebook data. Exported GM private lorebook remains separate and must not be loaded in player-visible prompts.

**Images:** official map URLs are used on demand; image bytes are not bundled or recompressed in this release. Any savings in billable model tokens have **not** been measured; strict GM proposal parsing and local review use zero additional API requests.

**GitHub:** this release exists in the local repository and Git bundle only. No new GitHub repository was created and no push is claimed.

## Manual verification

Install the `JIANGHU_ENGINE_EXTENSION_0.6.0-alpha.7.zip` folder in the host's third-party extension directory. Launch Jianghu Engine; create a campaign; expand **GM Action Review**. Enter `wait 2 ticks` and click **Review proposal**: no saved revision should change. Inspect changes and click **Confirm & commit**: one revision should increment and a narrator handoff should appear. Try the `ADMIN_GRANT` JSON example from the test: the extension must refuse it. Try clicking Review repeatedly on `breakthrough` in the same revision: the d20 must not change. Ensure the latest source-world lorebook is imported separately if needed.
