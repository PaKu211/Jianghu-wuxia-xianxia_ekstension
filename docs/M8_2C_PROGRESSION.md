# M8.2C — Expanded theoretical practice and opt-in mortal cultivation

Version 0.25.0-alpha.29. Baseline 0.24.0-alpha.28. The source JSON is unchanged (SHA-256 c5990bafbc0f76fedc5594219d5c7dbe612f011f4d07cecb6d9e16b45b6e0072). Native acceptance remains a separate hold.

## Source authority and local decisions

- `worldpack/New World.json`: 89 skills, authored names, `skillSettings.skillXPRewards.small=50`, `trainingCooldown=8`, initial requirement 60, +25 each level, maximum 100. Luck is explicitly innate in its description. Local interpretation: a theoretical session uses 50 XP and 8 logical ticks; no crafting, loot, equipment, combat action or other reward occurs. The source has skill types and difficulty bonuses, but those are not mapped into this session formula.
- The source's Breakthrough Scenes and Realm Power Hierarchy instructions distinguish cultivation stage from character level and identify Early/Mid/Late/Peak. They also describe additional catalysts, tier distinctions and consequences that are **not** reproduced by this pilot. Source realm names are preserved; all numerical cultivation gates below are Jianghu balancing, not upstream mechanics. Legacy first breakthrough remains unchanged. Cultivation stage does not imply a level or reputation title; realm-dependent stats, Dao, power gap, specialized catalysts, Half-Step, and ascension remain future work.

## Skill practice

The original `SOURCE_TRAIN_SKILL` command accepts the existing four names only. New `SOURCE_TRAIN_EXTENDED` requires `manual-ui`, actor pc_001, exact `{name}`, a v4 source profile (character progression enabled) and a skill selected at genesis. 24 names in immutable `EXTENDED_SKILLS`, each verified against the public source registry. The old v1-v3 ledger admits only the four original skills; v4 accepts the expanded set. Stored rows remain `{sessions,lastTick}`. XP, level, character XP, and earned points are derived using the existing functions. No new RNG, skill selection or resources. Ability prerequisites can use earned levels; no implicit learning or power. Save histories that do not use new commands retain exact event encoding.

## Cultivation

`CULTIVATION_BEGIN` is an explicit opt-in, empty payload, manual player action only. Requires murim-starter, v4 source profile, selected Qi Circulation and actor realm Foundation Establishment (normally achieved by the legacy breakthrough). Creates `sourceCultivation` with exact keys `format,sourceHash,step,startTick,lastAdvanceTick`; step 0 maps to Foundation Establishment Early. No time or resource grant.

`CULTIVATION_ADVANCE` accepts empty payload, requires living pc_001, active cultivation, earned (not equipment/trait) Qi Circulation level >= 2+current step, Qi >=80, progress 100, meridian >=70. Minor refinement costs 40 Qi, resets progress, advances one step and one tick, without dice. At Peak, major breakthrough also requires one existing starter `spirit_pill`, costs 60 Qi, consumes the pill regardless of d20 result. Face >=11 succeeds to next realm Early; otherwise HP loses 15, meridian loses 10, stage and progress stay unchanged, one tick elapses. No automatic stat scaling or reward. Five stages, 20 positions, 19 advances; Dao Seeking Peak caps the pilot. Trial of Ascension, realm travel, specialized catalyst acquisition, and recovery/economy depth are not provided. Existing MEDITATE remains unchanged. Only the new action creates cultivation records; old gameplay remains identical until opt-in.

State validator binds step to actual actor realm, selected/earned skill, valid tick boundaries, and pinned source hash. The journal stores canonical command evidence for all events after cultivation opt-in, re-executed by semantic replay, including unrelated actions. Forks isolate histories. Structural validation of unsigned standalone checkpoints is not cryptographic authentication of prehistory.

## UI / AI

The source controls list expanded selected skills only after progression activation. Cultivation panel displays stage, next step, requirements, current resources and cost; the kernel is authoritative. HUD and bounded narrator projection show current substage and clarify no stat scaling. GM reviewed whitelist unchanged; new actions are manual. No extra AI calls or new provider dependencies. Active host behavior remains mock-tested only.

## Acceptance

Focused Node tests M82C-01..12: exact source skill roster, opt-in and actor/payload authority, skill XP, cap, cultivation enable and resource gates, minor/major success/failure, forged replay, complete ladder/cap, repository rollback/export/replay, all 24 expanded skills. Complete ladder test uses explicit existing system-admin grants solely as fixture funds after the normal source currency is insufficient; not a player acquisition path. Mixed stress uses ordinary gameplay funds. Old alpha.28 exports in v1/v2, generic 10K stress, old mixed stress, Chromium mock 390/1280, world generators, package privacy and CRC. Native host/provider is not certified. See external actual verification log for outcomes.
