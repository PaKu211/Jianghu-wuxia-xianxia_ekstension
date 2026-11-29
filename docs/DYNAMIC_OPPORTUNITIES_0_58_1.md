# Dynamic World Events & Procedural Opportunities — 0.58.1 pilot

## Player experience

Open Creator Tools > World Director > Enable dynamic opportunities. This is a branch-local explicit opt-in, not a mandatory game mode. Activation and pause/resume cost no ticks or assets. At least 32 ticks after activation or the last root offer, a successful ordinary time-advancing commit at the same location can create one local offer. On a large time skip, the system samples the committed endpoint once, not an invented journey history. An offer remains optional for 96 ticks from creation (exclusive expiry). Ignore it, explicitly dismiss it, or accept and perform its actual objective. Pausing blocks new roots, new follow-ups and acceptance; existing accepted objectives can still complete and offers still expire. No retroactive credit. Unaccepted wage collection supersedes the redundant offer. The history shows the latest eight closed records; the ledger keeps at most 32 records by removing entire old closed chains.

Three objective templates are active:
- Meet an actually scheduled public NPC in the current area. Real MEET_NPC action records the existing meeting evidence.
- Visit an explicitly connected adjacent area. Real MOVE_AREA action advances the existing map clock. No automatic travel, discovery, threat or route safety claim.
- Collect an already-earned wage from an existing public employer. Bound to one exact work receipt; underlying work collection rules and wallets remain authoritative. No new pay, bonuses or rewards. A dismissed/expired wage offer cannot resurface merely because its history is evicted.

An accepted root completed through its real action may produce one different, eligible local follow-up at that endpoint; no branching beyond that one child. The child requires separate acceptance. IDs derive from commit revisions; chronology and parent linkage are validated. The engine avoids generating new offers during active combat, conflict, low vitality, low Qi or damaged meridians. This is a pacing heuristic, not a general safety guarantee. The system does not intercept normal action controls or change Creator Tools / Off / Review / Auto permissions. A GM reviewed existing valid action may complete an accepted objective; new opt-in/accept/dismiss/pause controls are manual only.

The World Director remains read-only when queried. Its optional lead can display the committed local opportunity and link an ordinary previewed action. The dedicated controls remain available even if the lead falls outside ranked suggestions. Bounded narrator context includes at most one local offer in ordinary prompts when budget permits, not command arguments, hidden world data or an NPC's promise. Offscreen remembered offers are not included in director/narrator context. The player can keep ordinary free roleplay and ignore offers entirely.

## Developer contract

Optional `worldOpportunities` V1 ledger; no save V1/V2 format-number change. Kernel owns the new patch path, validates every record and re-executes semantic replay for every opted-in event. The original source JSON, lorebooks, RPG rules, source registry and authored indexes are unchanged. No external dependency/model/RNG draw. Roots are sampled per commit and may differ if identical elapsed time is partitioned differently; identical command streams are deterministic, but wait partition invariance is not promised. Pending wages are identified by workRevision, not job name alone. History truncation is bounded and explicit; older history remains in committed events. A fork can independently accept/dismiss a copied offer; its next revisions remain branch-local.

## Reproduction

```sh
npm run test:opportunities
npm run test:opportunities:browser
npm run test:opportunities:stress
JIANGHU_BASELINE_0580=/path/to/0.58.0/jianghu-engine npm run verify:opportunities:upgrade
npm run typecheck
node --test --test-concurrency=4 tests/*.test.js
python3 scripts/package_main_release.py /path/to/output
```

The pilot does not implement autonomous cross-region crises, global causal networks, a full procedural quest/plot grammar, reward generation, AI event authoring or full mechanical evaluation of 91 authored narrative events / 701 trigger definitions / 188 quests. It deliberately reuses proven actions rather than claiming source-wide event coverage. Real ST/TT and live model quality remain separate gates.
