# 0.52.1 — Autonomous peer economy and local eyewitnesses

Both policies are individually manual opt-ins; no migration or retroactive grant. Existing saves retain exact old events before activation. Use Creator Tools > NPC Combat & Loot > NPC livelihood to activate autonomous peer exchange; use Living NPC relationships to activate eyewitness reports. Back up the campaign before enabling. The two flags cannot currently be disabled once enabled in the branch; fork before activation to compare behavior.

## Peer economy

- `NPC_MARKET_ENABLE {}` requires a living player, existing livelihood, no active encounter, and manual-ui origin without GM schema. No time or resources granted. There is no agent outcome, price or grant command.
- All custom NPCs already enrolled in livelihood (including paused/dismissed workers) can participate. They must be alive and stationary, not engaged at either end of a command, not travelling with the player, and not making a Foundation attempt during that command. Both counterparties must share a real combat area; a verified whole-location area also works. A buyer needs a reserve when working, training or recovering from injury/depletion. A seller must own at least two copies of the pill, retaining one. Buyers hold at most one reserve in each of the healing and Qi recovery categories. Qi Recovery and Spirit Gathering are substitutes. Existing fixed shop prices: 15, 25, 40 stones respectively. These are engine choices, not immutable lore.
- Globally at most one unit of one pill is exchanged per 16-tick boundary. Stable sorted identity rotation determines priority. A record stores tick, buyer, seller, item, location, area. Cap 512 lifetime branch receipts; no compaction yet. No stock minted and no use of player wallet or inventory. The receiving custody and outgoing custody legs cancel in source reconstruction. Personal balance = historical player-funded herb income minus player pill purchases plus peer-sale receipts minus peer-purchase receipts. A later reviewed player/NPC trade uses this same balance.
- Recovery, training and work are processed up to each eligible boundary before trade, then resume. No retroactive credit; partitioning stationary waits does not duplicate transactions. Summary accumulates counts rather than repeating a full log per slice. If no eligible co-located pair with surplus exists, normal downtime is processed without slicing.
- Economy remains a seeded, local pilot. Initial wealth still comes from player-funded herb purchases, and initial pills from the existing player transfer/trade system. No merchant, wholesale stock, pricing model, autonomous travel, per-NPC opt-out, or autonomous resource production beyond the previous herb plot. Campaign owner can still use existing explicit Creator item/currency/vital edits. Peer trade itself is not a Creator grant.

## Local eyewitnesses

- `NPC_WITNESSES_ENABLE {}` requires existing social policy, living player, no active encounter, manual-ui origin and no GM schema. Not retroactive.
- When a genuine first hostile kill creates an entitlement, an available same-faction authored NPC among local scheduled presence (bounded 32) who is co-present both immediately before and at the killing tick may witness it. Select stable lowest ID, exclude victim, dead/engaged NPCs. No player contact prerequisite. The report's tick/revision/location match the kill receipt, with `witnessed:true`. Only one report per victim; old player reports remain unchanged.
- The selected witness immediately knows; after 8 ticks the existing location-wide local faction relay applies. No global propagation or automatic remote faction knowledge. Existing mediation requires a met witness, sufficient trust and elapsed time. Kill after revival and Creator edits cannot create a second first-kill report or loot entitlement. No separate reputation points, sanctions, revenge, inter-faction war or cross-location rumor graph.
- The UI identifies eyewitness vs player report. Narrator reads bounded local facts, not raw hidden data. V3 reviewed actions remain separate from V4 explicit edits. Feature toggles are not in either GM allowlist.

## Verification

`npm run test:npc-market`; `npm run test:npc-market:stress`; `npm run test:npc-market:browser` (offline Chromium / actual Node repository); `JIANGHU_BASELINE_052=/path/to/extracted/jianghu-engine npm run verify:npc-market:upgrade`; `npm run typecheck`; `node --test --test-concurrency=4 tests/*.test.js`.

No native host or live provider acceptance is implied by offline tests. See external release report/evidence for actual outcomes.
