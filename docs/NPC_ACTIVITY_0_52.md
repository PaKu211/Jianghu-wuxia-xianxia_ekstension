# NPC livelihood and funded exchange — 0.52.0-alpha.1

## Enable and play

Back up your existing campaign and extension. In Creator Tools > NPC Combat & Loot, enable the existing combat, tactics, party, training and resources modules, then **Enable NPC livelihood**. The new ledger is optional and branch-local. Activation grants nothing and consumes no time. Existing campaigns continue exactly the previous reducer policy until they opt in.

Use a living, local, recruited custom NPC with a Qi-capable profile. Travel to Amber Brew Village / Spring Path using the actual connected areas (Hearth and Home starts at cottage; move through Market Square). Select the NPC and Assign gathering. The NPC can remain at the site after dismissal and work even when the player leaves. Living co-present party members instead follow valid player movement. Work never teleports an NPC to the plot. Pause gathering to release the NPC's existing training program; a paused or unassigned training program is not automatically started.

## Livelihood rules

- Shared **NPC** plot: two herb bundles per 32-tick absolute epoch, where a completion tick `t` belongs to `floor((t-1)/32)`. Player gathering retains its original separate plot/cooldown. No claim of shared player-NPC depletion.
- Each 16 eligible stationary ticks completes a work window. On success one Spirit Herb Bundle enters NPC personal custody; 5 Qi is consumed. HP must exceed 2, meridian integrity must be at least 70, and available Qi at least 5. A failed/blocked window earns nothing and spends no harvest Qi. Ordinary recovery remains active; no additional recovery pass is awarded.
- Simultaneous completion attempts are ordered by tick; ties use lexically ordered NPC IDs rotated by epoch. Deterministic, not a guarantee of equal allocation for all arrival patterns.
- Goal is a personal stock of 3 herb bundles (including gifts), after which the NPC rests. Returning or selling stock allows work to resume. Partial elapsed credit is retained across interruptions; at the 4096 lifetime earned-bundle cap credit is zero. Work assignment suspends practice even if stocked or away from the plot; pause it explicitly to permit practice again.
- No work on travel with the player, during combat engagement, while dead, during a Foundation attempt for that NPC, or while paused. Offscreen stationary workers may advance during player actions. No wall-clock simulation.
- Up to 64 custom activity records, 4096 earned bundles per worker, and existing personal custody limits. No automatic herb grants on enrollment, recruitment, death/revival, or time-free edits.

## Funded exchange

A local living recruited NPC with an activity record can trade while out of combat, even if work is paused or away from Spring Path. From the player's perspective:

- **Buy earned herbs**: 3 Spirit Stones per bundle. NPC must have the herb in custody, and cumulative sold units cannot exceed its cumulative harvest. Player pays from the actual wallet; the herb moves to player source inventory. Item units are fungible, not individually tagged. Ordinary free return remains available.
- **Sell recovery pills**: NPC pays from trade-earned balance; the player must actually own the selected pill. Healing Qi Pill 15 stones, Qi Recovery Pill 25, Spirit Gathering Pill 40. Same price mapping as the existing shop, not a claim that the authored NPCs sell these items. The player shop has separate stock and revenue. No merchant stock is minted or consumed in this exchange.
- Both directions accept integer quantities 1–1000, transfer no time, and preserve combined funded currency. NPC stones are a derived personal balance (3 × earned herbs sold minus actual pill costs), not a new generic wallet or a loot reward. They survive dismissal and death. No NPC-to-NPC payment, independent NPC merchant purchase, wallet withdrawal, or direct wallet override in this release.
- Player item/currency grants and explicit NPC vital edits remain available through existing Creator Tools; grants never count as earned harvest. Giving items is separate from paid exchange. Resource custody integrates returned harvested herbs into existing source reconstruction, including alchemy, consumption and explicit edits.

## Agent and data integrity

Manual-only `NPC_ACTIVITY_ENABLE {}`. Reviewed V3: `NPC_ACTIVITY_START {npcId}`, `NPC_ACTIVITY_PAUSE {npcId}`, `NPC_ACTIVITY_TRADE {npcId,direction,itemId,quantity}`. Direction must be `buy_herb` for Spirit Herb Bundle or `sell_pill` for a supported recovery pill. No model-supplied price, currency grant, or outcome. V4 free-edit actions are separate and unchanged. Local narrator context is bounded and does not invent unseen NPC events. The new activity/custody facts are journaled through the same kernel, semantic replay and repository as combat. Forks and duplicated commands preserve independent history and idempotence. No new dependency.

## Design scope

Spring Path, item identity, harvest Qi cost, herb sell price and pill price mappings reuse existing authored/public and engine data. The NPC plot quota, elapsed work interval, stock target, tie policy, lifetime cap, and exchange rules are new balancing policy, not lore mandates. Custom Qi-capable NPC only; no autonomous decision to enroll, independent travel, new professions, harvesting beyond Spring Path, canonical NPC economy, actual autonomous trading, faction competition, supply/demand price changes or higher cultivation. Development alpha; native SillyTavern/TauriTavern and live provider not certified.

## Verification commands

`npm run test:npc-activity`, `npm run test:npc-activity:browser` (Chromium plus actual Node repository bridge), `npm run test:npc-activity:stress`, `JIANGHU_BASELINE_0511=/path/to/extracted/jianghu-engine npm run verify:npc-activity:upgrade`, `npm run typecheck`, `node --test --test-concurrency=4 tests/*.test.js`. To reproduce packages: `python3 scripts/package_main_release.py /path/to/output`. Keep raw private world and source ZIP owner-only.
