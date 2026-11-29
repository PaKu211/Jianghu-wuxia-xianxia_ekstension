# Jianghu Engine v0.8.1-alpha.10 — Release Verification

**Scope:** branch-safe chat reconciliation hardening and crash resilience. Not the complete M3 Living World milestone.

## Evidence (local)

| Check | Result | Evidence |
|---|---|---|
| Static TypeScript check | PASS | `npm run verify` |
| Node tests | **177/177 PASS** | `JIANGHU_ENGINE_VERIFY_0.8.1-alpha.10.log` |
| Deterministic replay stress | **10,000 command / zero failures** | `docs/STRESS_RESULT.json` |
| Generated lorebook/geography/source-backed NPC indexes | PASS | `npm run verify`, check-only compilers |
| Chromium atlas interaction | **23/23 PASS** | `JIANGHU_ENGINE_CHROMIUM_ATLAS_0.8.1-alpha.10.log` |
| Full extension on mocked SillyTavern host | PASS @ **390px and 1280px** | `JIANGHU_ENGINE_MOCK_HOST_0.8.1-alpha.10.log` |
| Native TauriTavern Android/Windows | **NOT RUN** | No authorized device under test |
| Lightpanda binary/CDP | **NOT RUN** | Binary unavailable locally |
| Automatic AI prepass | **NOT IMPLEMENTED** | GM remains manually confirmed |
| Full autonomous NPC/faction scheduler | **NOT IMPLEMENTED** | Only public local presence pulses exist |
| Actual AI API token billing benchmark | **NOT RUN** | No live model invocations |

## Source integrity

No `worldpack/New World.json` edits, no changes to public/private worldbooks. The code compiles and tests without a Node plugin on the host; Node is used for local tests only.

## Changes

See [M3.1 Reliability Addendum](M3_1_RELIABILITY_v0.8.1.md). Earlier v0.8 report applies to the initial non-destructive branch rollback implementation. This is a patch release addressing history pagination, a crash window, and UI active-branch correctness.

## Known gate blockers

A real TauriTavern WebView lifecycle test is still required, especially simultaneous swipe/re-render events, native persistence visibility, content generation cancellation, and Android keyboard/pan behavior. `CHAT_MAX_HISTORY_PAGES=40` is a deliberate bound and can result in `unverifiable` status for very long sessions. The saved branch is never silently changed in that case.
