# 0.54 System Integration & Stabilization

Development alpha. Upgrade from 0.53.0-alpha.1; no ruleset, feature ledger, event hash, or save schema migration. Original Sealed Heaven world source is unchanged. Back up saves and replace the old extension; do not load two versions concurrently. Keep the owner source private.

## Storage integrity

A compact delta is valid only at a non-checkpoint revision. Genesis/fork origin and multiples of 16 must be full snapshots. In 0.53 a checksum-valid bundle with a delta at revision 16 could pass import preflight, publish revision 17, and then fail on the first normal read. The new preflight and full-history audit share the checkpoint rule already enforced by random read. The reproduced invalid import now makes zero writes on staged and batch adapters. This is rejection, not automatic repair of an existing corrupt branch. Restore a known-good backup, preferably in a separate chat. Never bypass the error. Valid mixed full/delta V2 histories and legacy full V1 exports remain supported, including non-aligned fork origins.

Replay captures the entire caller-supplied event batch before its first asynchronous digest. Subsequent caller changes cannot alter which events are processed. A long direct multi-event call can retain more event data at once; repository streaming audits normally replay one event at a time. SHA-256 checks remain enabled. Non-batch import stages only rows preceding its final publication, avoiding two redundant writes and their verification reads. A historical read at the current head reuses its verified record but still checks its command index. Import does not hash the same reconstructed/full state again after its digest has been established. No cross-read record cache is added and storage integrity gates remain intact.

## Gameplay and AI

All opt-in features, Creator Off/Review/Auto, Adaptive/Wide review, explicit edits, and branch-local rewards retain their prior policy. No new RPG mechanics or balancing decisions. Long saves retain all events; V2 remains the recommended compact backup. Import/export limits remain 64 MiB, 8 million JSON nodes, 64 levels and 50,000 physical commits. A valid live history can outgrow the export budget; this version does not add automatic history pruning or authenticated snapshots. Fork is an explicit new branch, not a lossless replacement for the full original history.

## Reproduction

- `npm run test:stabilization` — checkpoint malformed imports (batch and staged), cold audit, replay input mutation, IO and fork compatibility.
- `npm run test:stabilization:stress` — two independent 512-commit histories by default; change count with `JH_STABILIZATION_COUNT` (64–2000). Conflicting and duplicate IDs, injected head-write failures, historical reads, both formats and fork.
- `JIANGHU_BASELINE_053=/path/to/extracted/jianghu-engine npm run verify:stabilization:upgrade` — old/new active campaign comparison. Controlled GM outputs, not actual model inference.
- `JIANGHU_BASELINE_053=/path/to/extracted/jianghu-engine node scripts/benchmark_stabilization.mjs` — exact storage operation counts on same 127-commit bundle, informational wall times.
- `npm run test:workshop:stress` — restored previously missing runner: 12 gathering/crafting/consume/quest cycles, no grant-based quest advancement, denial of duplicate quest reward, replay V1/V2.
- `node --test --test-concurrency=4 tests/*.test.js`; `npm run typecheck`; `python tests/gm-adaptive-ui.py` (offline Chromium).

## Limits

Local storage adapters and controlled browser/model fixtures do not establish actual SillyTavern/TauriTavern durability or live provider quality. The repository still assumes its documented adapter publication guarantees, and does not claim cross-process locking or recovery from a malicious adapter. No full historical npm verify pipeline claim. See release REPORT/EVIDENCE for actual outcomes.
