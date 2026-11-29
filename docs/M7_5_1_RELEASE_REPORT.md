# M7.5.1 release candidate — v0.20.1-alpha.24

Disposition: LOCAL CONTRACT/REGRESSION PASS; native host acceptance HOLD. Not a production-certified release. Baseline: SHA-256 `4572bc85b3b6f86c65e5886e8436eab910c428f5f6cba4e936f070a89aeb6ae7` (M7.5 owner source). See `M7_5_1_HOST_HARDENING.md` for design, limits and native checklist.

## Verified locally (Node v22.16.0, Chromium mock)

- 521/521 Node tests; 18 new host contract cases, 503 predecessor cases retained (legacy metadata-only tests explicitly select their old in-memory semantics). 0 failures/skips. Latest exact source suite rerun after final lifecycle guard.
- TypeScript project/syntax check PASS (`checkJs:false`, not comprehensive JS type analysis).
- 10,000 deterministic commits, zero failures, replay hash `b31e68b1642162cfcf52882a99d78f3ba85fdf389cb1cfc4f3ed97a26db5075b`, identical to M7.5. Generic stress uses in-memory repository, not real host storage.
- Seeded mixed stress M7.3: 870 attempts / 643 commits / 227 expected denials / 14 retries; M7.4: 1494 / 995 / 499 / 12; M7.5: 1588 / 1037 / 551 / 10. All passed; no rule changes.
- Six save compatibility cases: v1/v2 from unmodified predecessor at genesis, 20-revision delta chain and active M7.5 combat effect state. Exact state hash, replay and continued WAIT hash match predecessor.
- Mock Chromium 390/1280 px: prompt provenance, normal vs quiet mode, generation cleanup, live scope filter, toggle, lifecycle disable/re-enable uniqueness; campaign creation/map/GM review/swipe rollback/archive; real fork import and M7.5 combat effects. Prompt smoke rerun on exact final lifecycle guard. Mock uses separate simulated persisted storage and fresh context wrappers; it does not run ST's real prompt compiler or TT IPC.
- All four world generators `--check` passed. All `src/core`, `src/source-systems`, `src/world`, `worldpack`, `lorebooks` files byte-identical to predecessor. World SHA `c5990bafbc0f76fedc5594219d5c7dbe612f011f4d07cecb6d9e16b45b6e0072` matches separate original upload.

## Remaining gate

H01–H08: contract/mock evidence only, native ST/TT and outgoing provider payload NOT RUN. H09 local version test PASS. H10 local tests/stress/world checks PASS; release archive validated separately. No native disk durability, cross-client concurrency, long-chat host IO performance, provider coverage or M8 model GM support certified. Strict ST readback may restrict unsupported host builds. Readback fetches entire chat file per physical write; optimize/benchmark before long real campaigns. Save uncertainty may represent a write that did reach disk; full host reload and inspect, never blind retry. Session-only injection opt-in unchanged.

Source ZIP includes private lore; only filtered extension and public lorebook archives are suitable for distribution.
