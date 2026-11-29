# M8.2B release candidate — 0.24.0-alpha.28

Finite source purchase pilot; implementation, source-level checks and migration complete. Native host/provider gate remains HOLD.

- Predecessor source archive SHA-256 matches the supplied alpha.27 manifest.
- Regression: 570/570 passed, including 10 focused new cases. TypeScript project check passed (checkJs:false).
- Generic stress: 10,000 commits, 0 failures, replay hash `b31e68b1642162cfcf52882a99d78f3ba85fdf389cb1cfc4f3ed97a26db5075b`, identical to prior baseline.
- New mixed stress: 576 attempts, 284 commits, 292 expected denials, 23 idempotent retries; 36 purchase commits, 66 units purchased, 19 consumptions. Six repositories, both export formats, fork isolation and replay verified.
- M8.2A mixed stress and M7.3 mixed stress passed. Other previous stress and archive verification are recorded in the external verification log.
- Six alpha.27 migration cases (3 histories x 2 export formats), prior hashes retained, continued successfully.
- Chromium mock: new shop at 390 and 1280 px, previous pill and sword at both sizes; all six passed.
- All four world generators passed; original world SHA-256 unchanged. No AI, host, lore or ruleset modifications.

Scope: one authored pill merchant, three locally priced listings, finite branch stock, no restock, selling, crafting, loot, weapon acquisition, cross-location travel, quest rewards or new cultivation rules. New opt-in saves not guaranteed readable by earlier versions. Unsigned standalone checkpoints provide structural integrity, not authenticated transaction history. Do not claim native host, network or real AI provider certification. Final archive regression and privacy checks are reported separately with the release artifacts.
