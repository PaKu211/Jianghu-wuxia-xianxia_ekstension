# M7.3 — Character progression and ability learning

## Canon and local design
Pinned `worldpack/New World.json` has skillSettings baseXPFromSkillUpgrade=75, charXPPerSkillLevel=5; progressionSettings startingCharacterLevelUpRequirement=400, extraRequiredXPPerCharacterLevel=200, maxCharacterLevel=200, abilityPointEveryLevels=2, abilityPointsPerGrant=1, attributePointEveryLevels=3, attributePointsPerGrant=2, maxAttributeValue=100, traitPickEveryLevels=10, traitPicksPerGrant=1. These are source constants, not a recovered original runtime.

Local formula: each earned base skill upgrade to level n yields 75+5n XP. Sum across training ledgers, never bonuses. Character begins at level 1. Cumulative requirement for level L is 400(L-1)+100(L-1)(L-2). Earned ability points=floor(L/2), earned attribute points=2 floor(L/3). Pending trait picks=floor(L/10), informational only. With the 3 trainable skills at level 100, maximum reachable character XP is 98,250 and level 30, although formula caps at 200. No discovery or quest XP is issued yet.

## Actions and save contract
`SOURCE_ENABLE_PROGRESSION {}` requires completed starting attribute allocation. Existing source v1-v3 are read unchanged; opt-in preserves verified existing training and credits its derived XP. No separate XP writes. Format v4 adds `progression.attributeIncreases` and allows an empty training ledger at enable. `SOURCE_LEARN_ABILITY {name}` spends one derived ability point, requires permanent skill/trait/attribute/character level prerequisites (no equipment modifiers); only Qi/no-resource techniques are eligible. Learning does not consume Qi. `SOURCE_INCREASE_ATTRIBUTE {attribute}` spends one derived point, maximum 100 base (including starting allocation). Activation still checks effective stats including equipment, current Qi and cooldown. No legacy attack/defense modifier or combat effect is granted. No new skill learning or trait picks.

For v4 source events the event payload carries `sourceCommand`, and replay re-executes the reducer and compares complete event hashes. Non-source events cannot change v4 source state. Historical v1-v3 encoding unchanged. This does not authenticate unsigned offline saves or fork genesis; local users can edit files/code and older events and fork bases retain preexisting integrity semantics. No multiplayer/server anti-cheat guarantee.

## Required release gates going forward
1. Reproduce prior baseline from original source ZIP before edits.
2. Run full regression, typecheck, world generator checks; add negative/edge cases for new rules.
3. Run 10,000 generic commits and deterministic replay, plus fixed-seed mixed scenarios exercising current features, expected denials, idempotence, export/restore, fork and replay. Test concurrency and interrupted publication independently.
4. Verify migrations from actual previous source, preserving old state hashes. Check browser mock at mobile and desktop. Report native host tests as NOT RUN unless actually exercised.
5. Build candidate ZIP only after source gates pass; rerun core gates on extracted final ZIP, verify checksums, inspect privacy and imports. Do not claim release PASS if a required gate fails; report environment limitations explicitly.

Commands: `npm run verify` includes generic + mixed stress, typecheck, full tests and generators. CI calls verify. `npm run verify:browser` requires Python Playwright with `/usr/bin/chromium`. `node scripts/verify_m73_upgrade.mjs /path/to/extracted-M7.2/jianghu-engine` requires actual old source. `python3 scripts/package_main_release.py /path/to/output` packages deterministic archives. Native TauriTavern testing must be done separately.
