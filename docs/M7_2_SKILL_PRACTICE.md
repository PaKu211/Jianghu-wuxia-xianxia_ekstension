# M7.2 — Source Skill Practice, Main Kernel

Release `0.17.0-alpha.20`, based on M7.1 `0.16.0-alpha.19`. World SHA-256 `c5990bafbc0f76fedc5594219d5c7dbe612f011f4d07cecb6d9e16b45b6e0072`.

## Source and policy boundary

Source `skillSettings` contains `skillXPRewards.small=50`, `startingXPToLevelUpSkill=60`, `additionalXPRequiredPerSkillLevel=25`, `maxSkillLevel=100`, `trainingCooldown=8`. Luck's authored description explicitly rules out training. The exact upstream training algorithm, session duration, and difficulty resolution are not specified. This release chooses a deliberately restricted local deterministic rule: selected Qi Circulation, Meditation and Insight can be practiced by explicit player action; one session advances eight logical ticks (using the source cooldown value as session duration) and awards up to 50 XP. These choices are not asserted as original Voyage engine rules. No resource consumption, random learning, difficulty check, NPC mentor, location restriction, character XP or attribute gain is implemented. The local rule is not a secure server-authorized adjudication mechanism.

For level L from 0 to 99, next level costs `60 + 25*L`. Cumulative level threshold `60*L + 25*L*(L-1)/2`. XP is `min(sessions*50, threshold(100))`; no remainder beyond cap. Level is derived by bounded binary search; there is no editable XP or level field. 50 XP gives level 0, 100 XP gives level 1, and 150 XP gives level 2 (5/110 toward next). Maximum-level practice is refused.

## Integration

`SOURCE_TRAIN_SKILL {name}` enters the existing main reducer and journal. The actor must be alive, `pc_001`, and the command must carry `manual-ui` origin. Origin is a local convention, not cryptographic host identity. No arbitrary XP/ticks or arbitrary skill names accepted. The state subtree upgrades explicitly from source-v1 or source-v2 to `jianghu-main-source-v3` with `training:{skill:{sessions,lastTick}}`; allocation/currency fields are preserved or initialized to v2 defaults. No old history rewrite. v3 uses the v2 attribute/equipment prerequisite semantics. The root save schema and legacy ruleset hash do not change. Both export formats remain readable. Ledger checks reject extra fields, impossible timing, overlapping completion ticks, unknown/unselected skills, exceeding max sessions and missing records. These structural checks and hash replay detect accidental corruption but do not authenticate deliberately rebuilt save histories.

Ability prerequisite calculation includes earned skill levels plus existing trait/equipment modifiers. The tested Spirit Sense example has an authored +3 Insight trait bonus and level-5 prerequisite; three sessions yield base 2. Activation still records cost/cooldown only; no revelation of enemies or narrative facts. Existing v1/v2 activations keep their old skill baseline. All three practice skills are independent of the legacy sword mastery and cultivation progress. Time progression enters the existing world pulse machinery, but practice itself does not mutate HP, Qi, legacy inventory or wallet.

## Inventory scope and remaining gates

Original source names do not give exact matches for the starter kernel's `training_herb` and `spirit_pill` item definitions. Do not guess conversions or weights. Noncurrency items remain in the separate canonical source namespace. Source item consumables, crafting, item capacity, expanded economy, character XP, learning abilities, 86 other skill execution rules, 188 quest progression and 632 ability effects remain open. No changes to quest authority, narrator context or native host storage. No native TauriTavern/SillyTavern acceptance or actual model-token measurement in this release.

## Verification

`node --test tests/source-main-m72.test.js` tests source pinning, all level thresholds, max level, denied payloads, wrong actor/origin, concurrency, duplicate IDs, v1/v2/v3 preservation, activation gating, rollback, both export formats, and impossible timing. `node scripts/stress_m72.mjs` runs 403 committed actions, including 300 practice sessions, then checks replay hash, exported/loaded save, and fork isolation. `python3 scripts/smoke_m72_source_ui.py` exercises the actual source modules in a mock SillyTavern host at 390/1280 px. This is not native-host persistence. TypeScript command is a JS project check with `checkJs:false`, not strict full JS typechecking. Run original `npm run verify` separately to reproduce the generic 10K WAIT stress.
