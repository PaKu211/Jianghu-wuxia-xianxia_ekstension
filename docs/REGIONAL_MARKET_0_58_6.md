# Jianghu Engine 0.58.6-alpha.1 — regional grain distribution

Development alpha; back up the campaign and extension before upgrading. Extract MAIN_EXTENSION so `manifest.json` is directly in the `jianghu-engine` folder in the host extension directory, reload the host. Source and complete release contain owner-only authored world data. Public lorebooks are optional and unchanged. Native host/provider acceptance has not been performed.

## Activation and gameplay

1. Use a source V4 Murim campaign; enable world expeditions, the public NPC network V2, and regional agriculture. In Creator Tools → World Director choose **Enable regional grain market**. The branch-level opt-in spends no time and grants no player cargo or money. It creates empty farm and market storage and a separate 24 Spirit Stone market working purse (new policy seed, not the NPC/faction purse).
2. Future Central Plains grain overflow that would otherwise spoil can become trade-only Market Grain Lots, one abstract food unit per lot, up to 12 farm lots. Existing food reserve, production, demand and Everspring are unchanged; previous spoilage cannot be recovered. With fresh agriculture and market activation at tick zero, the first overflow is after 49 full 96-tick cycles (4,704 active ticks). Normal gameplay advances the clock; this is not a real-time background process.
3. At Spirit Grain Farm, meet Grain Master Bo-Ri in the scheduled area. Set quantity 1–8. Either request free freight dispatch to Grain Market Town or buy farm lots for 2 stones each. Dispatch removes cargo from farm storage, reserves receiving capacity and takes 102 logical ticks through Spirit Grain Farmlands and Spirit Herb Market; only one shipment at a time. No delivery reward. Trade costs one tick and uses actual player funds; payment goes to a separate farm treasury ledger.
4. Travel normally to Grain Market Town and meet Grain Master Ho Taek. Buy or sell existing cargo only. Market capacity is 16 including reserved in-transit lots. Player cargo capacity is 24. The price at the start of an order applies to the whole order: market stock 0–2: ask 6/bid 4; 3–7: ask 5/bid 3; 8–16: ask 4/bid 2. A stale quote or revision is rejected. Buyback requires sufficient actual working cash. Market sales replenish the purse. No automatic purse refill, NPC funding transfer, or money grant.
5. Pause blocks new capture, dispatch and trades, but freight already sent still arrives. Resume does not backfill. Pausing agriculture stops new overflow but does not prevent trading existing goods. Existing Creator Tools, including item and money edits, are unchanged. Cargo is a separate trade-only ledger, not a normal item that can be consumed or freely edited through existing item cheats. Manual settlement only; AI may suggest actions but cannot settle new trades automatically. Hostile contacts, active combat, seclusion, training conflicts and immobilization block relevant actions.

## Scope and implementation

The route and NPC identities are reviewed from the original compiled world. Quantities, fixed route travel cost, capacities, working capital and quote curve are engine balancing, not authored item prices. Freight is a time-gated abstract shipment; no simulated caravan actors, escort, theft, wages or transport expenses. No interregional shipments, consumer demand for trade lots, use in recipes, or faction budgeting. Food overflow is conserved across spoilage and trade custody; market and farm money accounting are separate from other subsystems. Local view exposes local stock/prices and own cargo only, no distant private stock or market purse. Offscreen updates are O(1) per commit with a bounded ledger of totals. Long waits capture only up to available farm capacity; each explicit trade is atomic and uses semantic replay.

Save V1/V2 identifiers are unchanged. Do not downgrade an activated branch; restore a pre-activation backup. Test results and limitations are recorded in separate release evidence.

## Verification

Node >=20, pinned TypeScript 5.8.3, Python 3 and Playwright Chromium. From source root:

```sh
npm run test:regional-market
npm run test:regional-market:stress
JIANGHU_BASELINE_0585=/path/to/0.58.5/jianghu-engine npm run verify:regional-market:upgrade
npm run test:regional-market:browser
npm run typecheck
node --test --test-concurrency=4 tests/*.test.js
python3 scripts/package_main_release.py /path/to/output
```

The offline browser fixture uses a real Node repository with controlled host integration, not a native SillyTavern/TauriTavern or live provider acceptance test. A clean npm dependency install was not performed.
