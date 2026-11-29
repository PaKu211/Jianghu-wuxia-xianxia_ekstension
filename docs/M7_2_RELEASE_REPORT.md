# M7.2 release gate — main engine 0.17.0-alpha.20

**PASS for limited local alpha, not stable.**

- Baseline source: M7.1 release ZIP. New World.json SHA-256 unchanged (`c5990bafbc0f76fedc5594219d5c7dbe612f011f4d07cecb6d9e16b45b6e0072`).
- Full Node suite: 433/433, including 22 new skill-practice tests.
- TypeScript project check: PASS (existing checkJs:false; not strict JS typecheck).
- Mixed M7.2 stress: 403 commits, 300 practice sessions, 100 WAITs, tick 2500, replay/import/fork PASS. This is not the generic 10,000 WAIT stress; that gate was run in M7.1 and not repeated for M7.2.
- Legacy compatibility: 4 actual M7.1-generated bundle cases (both source-state versions x both archive formats), unchanged imported state/hash; explicit practice upgrades to v3 and replays.
- Chromium mock-host: 390 and 1280 pixels, attach, attribute allocation, redemption, equip, tracking, observation, three Insight sessions, Spirit Sense cost/cooldown activation, replay PASS.
- Four original world/lore/geography/presence/faction generator checks: PASS.

## Not delivered / remaining gates

Three supported practice skills out of 89. XP amount and timing parameters come from source, while the local progression formula, practice eligibility and session duration are design choices. General training, resource cost/mentor/difficulty, character XP, new ability learning, complete ability effects, noncurrency inventory mapping/capacity, quest resolution, and native host acceptance remain open. Existing narrator context is unchanged. Hash-based replay is not authentication of a modified client. Source ZIP is owner-private. Public ZIP filters raw world/private lore and tests. No claim of native TauriTavern verification or production readiness.
