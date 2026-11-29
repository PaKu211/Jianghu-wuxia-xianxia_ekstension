# M7.5 release candidate v0.20.0-alpha.23

Main kernel alpha: 5 mapped combat abilities of 632; 4 practice skills of 89. See M7_5_EFFECT_REGISTRY.md for balancing decisions and versioning.

## Source-work gates
- Baseline predecessor: 481/481 Node tests.
- Focused predecessor tests: 46/46; M7.5 new: 22/22; total regression: 503/503.
- TypeScript syntax/project check passed (project `checkJs:false`, not full JS static analysis).
- Generic 10,000 commit stress: 0 failures; replay hash b31e68b1642162cfcf52882a99d78f3ba85fdf389cb1cfc4f3ed97a26db5075b.
- Mixed M7.3: 870 attempts, 643 commits, 227 expected denials, 14 idempotent retries.
- Mixed M7.4: 1,494 attempts, 995 commits, 499 expected denials, 12 retries.
- Mixed M7.5: 1,588 attempts, 1,037 commits, 551 expected denials, 10 retries. Six real repositories, both export formats verified, forks, replay. 39 resistance casts, 8 reduced hits, 12 healing casts (71 HP restored), 2 bind hits, 3 misses, 1 movement denial, 19 post-commit overlapping Ward/reinforcement states, 37 expiry/clear transitions. Initial fixture needed more legitimately earned ability points; adjusted training rather than injecting progression.
- Eight old-save cases created by unmodified M7.4 and upgraded in both export formats; old hashes retained; replay passes.
- New combat mock-host Chromium passed at 390/1280 px. World generators passed. Original world hash retained.

## Boundaries
No claims of native TauriTavern, true host storage, full upstream gameplay parity, all combat effect categories, ally AI, dispel/damage-type system, full inventory/quest integration, or performance on low-end physical devices. `COMBAT_CAST` is distinct from historical cost-only activation. Source zip includes private lore; public extension excludes it. The current release archive must pass separate validation; see the external verification log supplied with the release.
