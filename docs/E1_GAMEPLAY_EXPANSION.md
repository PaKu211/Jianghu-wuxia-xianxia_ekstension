# E1 - Civilian exploration and sword techniques
Baseline: 0.37.33-alpha.74. Candidate: 0.38.0-alpha.75. Native acceptance remains open.

## Source-grounded gap review (not a full audit of all 107k lines)
- `worldpack/New World.json`: 354 authored locations, 632 abilities, 89 skills, 188 quests, 348 NPCs, 35 factions. `travel.js` originally exposed 7 local hubs/7 links. `combat-effects.js` originally exposed 13 effects, not 632. `training.js` admits 58 skills. These are different kinds of coverage, not a project completion percentage.
- `cultivation.js` caps its opt-in ladder at Dao Seeking Peak, starts at Foundation Establishment Early after starter breakthrough. No mechanically implemented Earth/Heaven ascension in that module. `source-rules.js`/`canonical-source.js` support planning and attaching source profiles but do not guarantee all 94 narrative starts play at their authored location. Quest lifecycle is limited; narrative attestations are not engine-verified completions. Public NPC schedules and relationship evidence are not a fully autonomous persistent society. Production and faction treasury are narrow pilots, not a global economy. Preserve privacy and do not run arbitrary authored trigger code.

## E1 decisions
Nine additional public, initially-known Mortal locations, with authored areas; 11 bidirectional local links. All fares 2–15 SS and times within legacy bounds. This is an explicit transit policy, NOT upstream geography or proof of access to every internal area. No automatic teleport to a nonadjacent destination, no free travel, no NPC teleport. Old exported `TRAVEL_HUBS` and `TRANSIT_LINKS` remain the frozen 7-entry legacy sets; runtime uses `CURRENT_*`. No additional save fields or event format changes. The read-only atlas route planner minimizes ticks, then fare; exact ties follow insertion order. Each leg requires normal review; estimates exclude extra movement, waiting and activities. Does not dispatch or reserve funds. No new native permissions or model calls.

| New hub | Entry |
|---|---|
| Hot Spring Pass | Pass Road |
| Spirit Beast Sanctuary | Beast Meadow |
| Black Anvil Roadhouse | Tavern Room |
| Celestial Pill Tower | Auction Hall |
| Moonveil Teahouse | Main Hall |
| Spice Quarter | Tea Square |
| Spirit Grain Farm | Main Field |
| The Inkwell | Shop Floor |
| Jade Throne City | Grain Market |

New combat mappings: Sword Qi Slash (5 bonus, 10 Qi, cooldown 2), Sword Art - Crescent Moon Slash (7,15,3), Plum Blossom First Form Morning Dew (6,20,3), Plum Blossom Second Form Wind Through Branches (8,25,4). Skill requirements 5/6/8/10 Sword Art respectively. Bonus and requirements read from registry; base damage, roll and realm policy remain local. These are only direct single-target components. No AoE, increased physical range, defense erosion, sect initiation, combo system, or weapon-specific animation. Require power mode AND actually owned compatible sword, even in the old power mode. Existing elemental blade gates unchanged. Cost-only `SOURCE_ACTIVATE_ABILITY` is still the historical no-effect command, not a substitute for cast. All old data, hashes, formulas and action schemas retained; new events require new engine for replay. No backward downgrade guarantee for new travel/casts.

## Verification plan
Eight focused E1 tests (including 256 planner pairs vs independent Floyd-Warshall, 22 link directions, actual NPC contact, both save formats, fork, denial and forged-event checks, all four sword casts and historical cost-only action). Two prior tests update the exact count assertion from 13 to 17 and assert new names; their other checks remain. Re-extract final source ZIP; whole regression, strict typecheck, targeted browser atlas and real extension mock, old alpha.74 migration. No native claim. First fixture run failed because observation payload should be `npc`, and training had not earned enough ability points; fixed fixture by training other selected skills, not mechanics.

## Next gameplay priorities (separate from G11)
1. Start-location and character premise fidelity; explicit selection/eligibility, no silent state relocation.
2. Expand actual combat actors and techniques, NPC opposition and training outside starter dummy; then support weapon families, status effects and terrain.
3. Cultivation: root/physique, seclusion and Dao bottlenecks, major realm transition prerequisites and ascension.
4. NPC and faction lifecycle, rumors/witness evidence, resource loops and mechanically verifiable quest conditions; avoid invented canon or arbitrary script execution.
5. Retest token budgets, long-campaign performance, native ST/TT and real provider on each gameplay milestone; preserve confirmation and private lore boundaries.
