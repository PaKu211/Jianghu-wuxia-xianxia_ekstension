# M9.3 — Local quest lifecycle and renewable economy

Baseline: alpha.34 source ZIP SHA-256 d7e93e782886cc29889a06811b3521144b65f3e50fb919975853195a59e6be11. New candidate alpha.35. This is a local pilot, not a stable release or full quest system.

## Scope

- `worldContracts` v1: optional bounded state, one active contract, fixed IDs, cumulative paid counts and exact earnings. `CONTRACT_ACCEPT`, `CONTRACT_FULFILL`, `CONTRACT_CLAIM`, `CONTRACT_ABANDON` are manual or GM v2 reviewed PC actions, never raw model actions. Existing 16 V2 kinds retained (now 20, plus 7 V1 kinds). Historic event encoding remains unchanged absent new actions/state.
- Requires Living World, murim-starter and exact public map hash. Issuer and recipient must be present by scheduled NPC query and have been met. Contract accept/claim/abandon take 1 tick; fulfill takes listed ticks and Qi. One active contract; cooldown 32 ticks after successful claim; abandonment pays nothing. Both jobs are reusable local rules, not authored canon. No NPC wallet simulation or transfer of an actual parcel object. Work advances time atomically; no per-tick NPC supervision.
- Market assistance: Ferry Captain Yoon; 8 work ticks, 10 Qi, 6 SS. Herb market courier: Ferry Captain Yoon to Noh Su-Ah and return, 1 delivery tick, 32 SS (12 SS net via direct round trip; no other expenses assumed). The two NPCs' existence and locations are sourced; invented work, wages, fares, durations are explicit local policy. Issuer/recipient availability follows original schedule. Accept requires meeting first, no need for familiarity threshold.
- Local job panel stages review, not an independent mutation path. Active job summary appears in narrator context. GM prompt exposes bounded available job IDs and permitted actions. Indonesian and English local commands are supported. No additional model request for explicit commands.
- `sourceShopRestock` v1 opt-in via `SHOP_RESTOCK_ENABLE` (manual only, source profile and Living World). Advances 1 tick, records activation time. 64-tick cycles calculated from logical tick; pre-activation purchases count in cycle zero. Per-item limits are the original 6/5/4 units; no carryover, no immediate reset, no free grant. Existing purchase rows reconstruct inventory with cycle based on pre-commit tick. Bounded history max 256 purchase records per branch, after which purchases fail closed (`SOURCE_SHOP_LEDGER_CAPACITY`). This is not NPC production simulation; no NPC resource cost or dynamic pricing. Existing no-opt-in behavior exactly preserved (15-unit lifetime cap).
- `worldContracts` and `sourceShopRestock` are included in semantic replay guard. Journal patches are re-executed using recorded command arguments. State checks are structural, not cryptographic authentication of an arbitrary imported checkpoint. Old builds are not guaranteed to open new saves; keep a backup or fork before enabling.
- Source quest inventory: 188 authored quests, 140 story-based conditions and 48 narrative-event completion conditions. Do NOT mark these complete from contract completion. No canonical objective/trigger execution or rewards in this release.

## Test commands

```
npm test
npm run typecheck
npm run test:stress
npm run test:m93:stress
npm run test:m93:chromium
node scripts/verify_m93_upgrade.mjs /path/to/alpha34/jianghu-engine
```

New tests cover prerequisite and location denial, work time/Qi, no premature or duplicate payment, cooldown, courier round trip without grants, reviewed proposal and narrator, abandonment, overflow, failure injection, idempotency, v1/v2 export/import, branch fork, forged patch rejection, restock boundary, original finite inventory, activation and storage failure, and 256 record cap. Cap fixture uses test-only increased funds. Stress combines jobs, transit, shopping, pill usage, review, and save integrity; no administrative funds. Browser tests use actual extension source with mocked host, not native certification.

## Native acceptance / remaining scope

Native acceptance protocol for alpha.34 remains applicable; add M9.3 test: create test chat in each real host, attach source first, enable Living World, meet Ferry Captain, confirm job then reload host before claim, verify exact reward and no duplicate claim after reload; courier to Noh Su-Ah and return, verify travel/stock; enable restock, verify old stock preserved until tick boundary and persisted after reload; switch chat during pending review, verify no cross-chat changes; exercise active real model, no extra calls for explicit commands. Collect host version, browser/device, provider type, log, branch/revision/hash, pass/fail. Do not use the only copy of a campaign. No real provider or native host certification from mocked tests.

Outstanding: source quest objectives and 91 narrative events / 701 trigger definitions; meaningful autonomous NPC decisions, relationships and faction consequences; broader economy, crafting and loot; source ability/item coverage; seamless chat workflow; real host + provider, mobile performance, long campaign persistence and release review. No 1.0 label until acceptance is agreed and verified.
