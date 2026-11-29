# NPC personality policy — 0.57.0-alpha.1

An opt-in `NPC_GOAL_SET {npcId, mode, target:0}` request with `auto-ambitious`, `auto-industrious`, or `auto-cautious` asks the engine to select a concrete objective from existing enrolled tasks. It does not change the authored personality of canon NPCs. The existing local custom party member eligibility and V3 approval rules apply. V4 cannot use this action. No reward, item, work enrollment, movement, or advancement is granted by choosing an objective.

| Temperament | Level increment | HP floor % | Qi floor % (if applicable) | Meridian floor % |
|---|---:|---:|---:|---:|
| Ambitious | 3 | 25 | 10 | 70 |
| Industrious | 2 | 50 | 25 | 80 |
| Cautious | 1 | 75 | 50 | 90 |

Ambitious prioritizes enrolled training; industrious and cautious select balanced when both work and training are available. Work-only ambitious aims at one additional herb up to three; other temperaments aim at three. At the Foundation gate an active ambitious trainee may select level 26 as a blocked objective, but the existing material, Qi, condition and roll gates still apply. Existing training caps and explicit pauses remain authoritative. A dormant profile with no eligible objective adopts one when a committed change makes a task available, without credit for time before adoption. A completed concrete objective remains stable; explicitly ask for another selection. This prevents silent replacement of tracked story threads. Manual goal/rest/legacy removes the profile. The policy identifier is `jianghu-npc-personality-v1`.

During downtime, vital thresholds determine whether the NPC rests before work/training. Recovery uses the existing four-tick mechanism; decision scheduling observes recovery boundaries when needed. This is not a new combat policy, general threat assessment, psychology, unlimited progression or autonomous goal succession. Only local living NPC goal views expose temperament and risk reasons. No new story reward or inventory path is introduced. The existing story observation rule applies to selected concrete objectives and arcs.

## Reproduce

- `npm run test:npc-personality`
- `npm run test:npc-personality:browser`
- `npm run test:npc-personality:stress`
- `JIANGHU_BASELINE_0561=/path/to/0.56.1/jianghu-engine npm run verify:npc-personality:upgrade`
- `npm run typecheck` and `node --test --test-concurrency=4 tests/*.test.js`

Native host and live AI acceptance are separate gates; browser tests use an offline repository bridge.
