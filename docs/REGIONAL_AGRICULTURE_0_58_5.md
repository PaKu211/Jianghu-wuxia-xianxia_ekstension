# Autonomous Regional Agriculture — 0.58.5-alpha.1

## Scope and activation

Back up the campaign and extension. In a supported Sealed Heavens campaign, open Creator Tools > World Director and select **Enable regional agriculture**. The branch-local opt-in does not advance time, grant items, change existing merchant inventory or alter actor resources. The model advances independently of player location from committed logical time only. Pause freezes this subsystem (both production and demand, with partial active cycle preserved); resume does not catch up on paused time. No wall-clock progression, background process or new model request. Other world features continue normally. Control is manual; existing agent permissions and Creator item/currency edits remain unchanged. Native hosts and live AI provider acceptance are separate gates.

## Model policy `regional-food-v1`

The authored map places Everspring Gardens in Everspring Basin and Spirit Grain Farm and Grain Market Town in Central Plains. The author describes the former's failing qi-rich soil and the latter's distinct grain economy. No numerical production, inventory or price data is supplied for this model: all quantities below are **engine-defined abstract food units**, not literal grain sacks, Spirit Stones, NPC possessions, faction taxes or actual merchant inventories.

| Region | Initial stock | Storage cap | Production per cycle | Demand per cycle |
|---|---:|---:|---:|---:|
| Everspring Basin | 40 | 80 | 6 | 10 |
| Central Plains | 48 | 96 | 12 | 11 |

A cycle is 96 active logical ticks measured from activation. Each complete cycle adds the fixed yield to the pool, fulfills as much demand as available, then spoils any remaining excess above the storage capacity. Unmet demand is cumulative, not a debt to be subtracted from future harvests. No trade, physical shipments or spillover between regions. Food balance is separate from herbs, pills, NPC wallets, PC inventory and all earlier supply systems. Initial food is a scenario seed, not a grant to anyone.

Reserve at zero: severe shortage, indicative price index 180; reserve positive and at most one quarter of capacity: tight, index 140; at least three quarters: abundant, index 85; otherwise steady, index 100. These are dimensionless indices (100 = reference). They are not sale prices and do not modify actual merchant transactions. Demand and stock are deterministic, not population demographics or actual injuries. No NPC starvation/death or famine quest is automatically forced.

## Verified trial consequences

The Spirit Grain Blight local plot, introduced in 0.58.4, can seed one simulated regional adoption only after a verified mechanical observation. Inspection, intervention, a player-attested story objective, payment, or Creator grants alone are insufficient. Three policy yields: resistant grain 11 (+1 net), purification 13 (+3 net), adapted crop 10 (balanced). This is a deliberate simplification: adoption rate is assumed, not simulated via farmland area, NPC labor, transport or fiscal budgets. The new rate applies on the first whole active cycle starting at or after adoption; an already-started cycle retains the prior yield. If a verified receipt is already in an imported save, it is adopted at activation with no historical production. Verification during pause is adopted upon resume; pause does not invalidate the receipt. No repeat adoption, payout or canonical quest completion. Changing or retracting a story attestation does not rewrite mechanical results. No additional reward for recovery. The `save_the_basin` authored objective remains story-attested. The low-cost adapted crop stabilizes reserves, not necessarily restores depleted stock.

## State and safety

A fixed-size ledger stores policy, activation stamp, pause flag, active ticks, and at most one immutable adoption linked to the trial's verification stamp and active tick. Current balances are derived in constant time from at most two constant-rate intervals, never by an unbounded elapsed-tick loop. All numbers remain within the safe integer bound even at `Number.MAX_SAFE_INTEGER` active ticks (cycle length 96, maximum per-cycle rate 13). Conservation: initial stock + production = remaining stock + actual consumption + spoilage; cumulative demand = actual consumption + unmet demand. A newly started cycle never receives the improved yield retroactively.

Only the local public aggregate is projected at the three reviewed sites; remote stocks, private source text and unrelated locations do not enter this feature's narrator/Director data. Local aggregates are game-model estimates, not proof an NPC knows them. No real courier/report delivery or concealment simulation yet. The Director offers advisory information, not automatically executed actions. The ledger and controls are branch-local; Save V1/V2 identifiers remain unchanged. Restore a pre-activation backup to downgrade; do not downgrade an active branch. Semantic replay re-executes commands and rejects rehashed forged edits. The normal event log grows with commands; this feature adds no per-cycle history list.

## Reproduction

Node >=20, pinned TypeScript 5.8.3, Python 3, Playwright Chromium for offline browser. Use the extracted 0.58.4-alpha.1 source as differential baseline. Source and complete release contain private world data; public extension and lorebooks do not contain the raw author JSON.

```sh
npm run test:regional-agriculture
npm run test:regional-agriculture:browser
npm run test:regional-agriculture:stress
JIANGHU_BASELINE_0584=/path/to/0.58.4/jianghu-engine npm run verify:regional-agriculture:upgrade
npm run typecheck
node --test --test-concurrency=4 tests/*.test.js
python3 scripts/package_main_release.py /path/to/output
```

See release evidence for actual completed test scope. Native SillyTavern/TauriTavern and live-provider acceptance are not implied by Chromium fixture testing.
