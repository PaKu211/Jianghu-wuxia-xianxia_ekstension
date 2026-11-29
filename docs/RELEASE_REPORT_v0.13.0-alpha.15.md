# Jianghu Engine 0.13.0-alpha.15 — Release Verification

**Scope:** M4.1 checkpoint-delta saves, v2 export, guarded explicit legacy compaction, opt-in episodic recall. No changes to original world data, NPC canon, core rules or default Balanced RPG.

## Completed implementation

- Physical storage codec `jianghu-delta-v1`, `CHECKPOINT_INTERVAL=16`, full genesis and fork snapshots.
- Bounded historical revision reconstruction, with hash checks for event, state and logical record.
- Default compact `jianghu-campaign-v2` export and dual v1/v2 import, with complete pre-validation and head publication last.
- `CampaignRepository.compactHistory()` and manual UI Optimize history for older saved campaigns.
- Bounded, query-weighted `recallEvents()` + optional narrator history within existing budget. No default history query, API model calls, or access to private `hiddenInfo`.
- Smaller exported JSON via `JSON.stringify(wrapper)` rather than pretty-print indentation.

## Evidence

- Node.js suite: **314/314 PASS** including 18 new M4 tests.
- Deterministic stress: **10,000 successful WAIT commands, 0 failures**, replay hash `b31e68b1642162cfcf52882a99d78f3ba85fdf389cb1cfc4f3ed97a26db5075b` (`npm run verify` completed after the M4 UI and repository changes).
- Benchmark 320 actions: v1 1,329,887 bytes, v2 632,358 bytes, -52.45% JSON UTF-8 bytes, replay matched.
- Chromium mock-host: M4 optimize UI at widths 390 / 1280 both passed, head unchanged; original mock-host and atlas suites passed. Chromium mock-host displays occasional Playwright `TargetClosedError` cleanup warnings in an existing test harness; tests should not be described as native host certification.
- World indexes checked against the immutable source; source checksum: `c5990bafbc0f76fedc5594219d5c7dbe612f011f4d07cecb6d9e16b45b6e0072`.

## Limits / remaining gates

- Live TauriTavern Android/Windows, Lightpanda executable and real model calls remain **NOT RUN**.
- A JSON size reduction is **not** a measured reduction in provider-token usage. Optional history has an additional prompt cost only when enabled and still shares the fixed byte budget.
- SillyTavern fallback may still persist the whole chat metadata on every single per-key set. Native write throughput and memory behavior must be measured before marking long-campaign production readiness.
- No GitHub repository creation/push has occurred. Source and Git history are packaged locally.

## Next engineering milestone

M4.2: checkpoint resume performance on real hosts, optional archival batching for chatMetadata writes without losing atomicity, live measured token budget instrumentation, and an integration gate on TauriTavern Android. M5 (if approved): guarded automated GM orchestration and NPC decision/knowledge policy integration.
