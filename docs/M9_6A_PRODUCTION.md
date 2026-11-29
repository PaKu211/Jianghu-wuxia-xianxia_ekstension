# M9.6A — Gathering, alchemy and funded NPC production

Baseline: v0.33.0-alpha.37; new v0.34.0-alpha.38. Local pilot; no native certification. All additions are opt-in and manual, no changes to source JSON or original ruleset. A plain branch has identical replay wire encoding.

## Source anchors and local policy
- `locations["Amber Brew Village"].areas["Spring Path"]`: medicinal herbs growing along the banks, some wild. `itemTypes["Spirit Herb Bundle"]`: wild herbs supplying alchemists and healers. `skills.Alchemy`: refining herbs into pills, cauldron setup; starting item Alchemy Cauldron. `itemTypes["Healing Qi Pill"]`: Vitality +5.
- `npcs["Noh Su-Ah"]`: public alchemist, sells her own pills at Spirit Herb Market / Main Market. All recipe quantities, timing, Qi costs, prices and capacity below are local policy, not exact upstream mechanics. No private source text in runtime.
- `PRODUCTION_ENABLE` requires source attachment, living world, starter ruleset and verified area map. Permanent branch opt-in, no resource grant or time cost.
- `HERB_GATHER`: Spring Path only, 5 Qi, 4 ticks, 16 ticks cooldown from completion, +1 herb. `PILL_CRAFT`: same location, learned Alchemy level 1 from actual training, owned equipped Alchemy Cauldron, 1 herb + 10 Qi + 8 ticks -> 1 Healing Qi Pill.
- `HERB_SELL`: meet and discuss trade with local Noh Su-Ah, 1 herb -> 3 SS. Reserve begins at zero and is funded only by post-activation retail receipts and produced-pill payments; procurement cannot exceed reserve. Eight-tick sale cooldown; max 8 total outstanding purchased herbs and unsold refined pills.
- NPC settles up to one pending herb into one pill at each crossed 8-tick boundary when WORK in Main Market. Newly sold material is eligible on subsequent actions only. No network/AI/wall-clock. `PRODUCED_PILL_BUY`: local, trade discussed, stock available, cost 12 SS; separate stock, existing retail ledger untouched. Remote production is not included in player receipt or visible stock panel while outside the market/merchant absent.

## Invariants and acceptance
`productionEconomy` stores aggregate counts (cap 1,000,000 per activity), activation tick, last harvest/sale, total produced/bought; material balance reconstructed from source grants + harvest - player crafting - sale; pill balance reconstructed from source grants + retail + player crafting + produced purchases - consumption. Merchant pending = sold - produced, stock = produced - bought, reserve = post-activation retail payments + 12*bought - 3*sold. Nonnegative counts, bounded stock and strict prerequisites. Events semantically replayed; no changes to older save hash without opt-in. No new automatic item reward. Offline checkpoints are structurally checked, not authenticated.

Focused acceptance tests M96-01..12 cover authority, cooldown, Qi, skill/tool, material ownership, payment and inventory, actual schedule production, long/split wait, stock and insufficient money, tampered event rejection, rollback/export/fork/retry, predecessor receipts exclusion, off-screen production without receipt leak, and existing consumption. M96 mixed stress and alpha.37 import scripts included. Chromium smoke uses mock host (not native). 

## Explicit limitations
One local harvest location, one recipe, one vendor. Prices fixed; no market-wide wealth or faction treasury, no NPC budget before activation, no general production chains, gathering depletion, alchemy failure, tool durability, NPC combat, or AI GM actions for new mechanics. Merchant source retail remains capped at 256 records with restock; no compaction. NPC work consumes purchased herbs, not all projected WORK events. Need separate M9.6B faction and wider economy design. Existing native host/provider gates still open. 
