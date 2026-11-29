# M8.1 local release candidate — v0.22.0-alpha.26

Baseline alpha.25 SHA-256 bd5cab5600c77ae0c6b656ac66fd9854e5fd043480a99782ad2e881388704b23 matched predecessor manifest.

- Source regression: 547/547 tests, 10 new M8.1 tests; no failures/skips.
- Chromium mock: new M8.1 HUD/character/scene/AI review, M8.0 AI GM and previous extension rollback: each passed at 390 and 1280 px. Screenshots from mock, not native host. No real provider calls.
- Generic stress: 10,000 commits, zero failures, replay hash b31e68b1642162cfcf52882a99d78f3ba85fdf389cb1cfc4f3ed97a26db5075b.
- Actual predecessor compatibility: 6 cases (v1/v2 genesis, delta history and active combat); hashes and continuation matched.
- TypeScript project check (checkJs:false) and world generator checks passed. Protected directories src/core, src/world, src/source-systems, src/ai, src/host, worldpack and lorebooks byte-identical to alpha.25. World SHA-256 c5990bafbc0f76fedc5594219d5c7dbe612f011f4d07cecb6d9e16b45b6e0072 matches uploaded world.
- Release packager checks ZIP content/CRC and excludes raw world, private lorebooks, test files and hiddenInfo JSON keys from public extension. Final archive test results are in the external verification log (not asserted here in advance).

Limitations: M8.1 is local PASS; native SillyTavern/TauriTavern and real provider acceptance HOLD. No full mixed M7.3–M7.5 stress rerun; core unchanged, regression covers those suites. No NPC portrait binaries, new relationship simulation, new mechanics, auto-turn orchestration or native theme testing. See technical specification for exact UI boundaries.
