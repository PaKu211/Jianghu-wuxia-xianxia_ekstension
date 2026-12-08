# Gate 1 worktree change summary — 2026-12-08

This summary covers the scoped verification fixes and Gate 1 documentation committed as `6f9c301409d5a290c3915a6ae02b6f1744947585` and pushed to `origin/multihog-jianghu`. It is not a release note: no package was installed, published, or distributed, and the canonical source-world bytes were not edited.

## Verification/code changes

| Path | Change |
|---|---|
| `.gitattributes` | Add a scoped LF rule for the generated `src/world/world-expedition-network.js`, allowing compiler byte checks without broad repository normalization. The rule is part of the pushed commit. |
| `scripts/browser_executable.py` | Add a shared Chromium resolver: explicit `JH_CHROMIUM`, usable Playwright-managed browser, then platform-aware installed browser discovery; invalid explicit configuration fails closed. It also centralizes the evidence-output path. |
| `scripts/` and `tests/` Python browser runners | Migrate all 113 Playwright Chromium launch sites to the shared resolver and redirect 18 hard-coded `/mnt/data` screenshot paths to configurable evidence storage. |
| `tests/browser_executable.py`, `tests/test_browser_executable.py`, and `package.json` | Add the test import shim and 10 resolver regression tests; include them in `npm run verify`. |
| `src/ui/rpg-adventure.js` | Render the existing Fading Soil choice buttons; tighten quest-record and collection checks for TypeScript safety. |
| `src/world/fading-soil.js` | Add explicit state/response typing and fail-closed response choice validation; keep source mechanics and state authority unchanged. |
| `src/world/first-deployment.js` | Add explicit null/type validation for deployment records and player choices. |
| `src/world/journey-quests.js` | Type the evidence and previous state paths explicitly and safely handle absent meditation depth. |
| `tests/rpg-adventure-ui.py` | Return from the Journey cave destination to the simple public location before asserting simple-location semantics. |
| `scripts/build_inline_host_fixture.cjs` | Resolve TypeScript from the repository-local dependency rather than invoking `npm root -g`, making the fixture independent of a global TypeScript install. |
| `tests/browser-fixture.test.js` | Add a regression test for building the offline browser fixture with the pinned package dependency. |
| `scripts/audit_implementation_coverage.mjs` | Align the Creator-vocabulary audit with the reviewed allowlist while explicitly rejecting `CREATOR_CONFIG`. |
| `worldpack/New World.json` | Raw file is byte-identical to the baseline HEAD and its canonical SHA-256 is unchanged; no content edit is included. |

## Documentation changes

- Add a Gate 1 report, verification matrix, next-stage handoff, and change summary.
- Point README, canonical handoff, and roadmap addendum at current Gate 1 evidence and keep Gate 2 held.
- Label earlier Journey/ability coverage counts and G0/M1 report/ADR numbers as historical snapshots; do not rewrite their historical decisions or test results.
- Record Master Design V2 ADR identities/status separately from RFC-local ADR identifiers. Proposed V2 ADRs do not change runtime approval policy.

## Verification

See the [Gate 1 report](GATE1_VERIFIED_FOUNDATION_2026-12-08.md) and [matrix](GATE1_VERIFICATION_MATRIX_2026-12-08.md) for exact commands and evidence. `npm.cmd run verify` passed, including typecheck, the full Node suite (1,972/1,972), stress checks, generated-data checks, implementation audit, and the resolver tests. The configured `npm.cmd run verify:browser` chain passed all 21 task groups with installed Windows Chrome; this remains mock-host evidence. The offline fixture test passed 1/1. The rebuilt privacy-filtered release ZIPs passed CRC, entry-set, and byte-content readback checks. TauriTavern 2.4.0 is installed but untested; SillyTavern and real-provider acceptance remain unverified.

## Review cautions

- Keep the canonical source JSON raw bytes and source hash unchanged.
- The scoped candidate set is committed and pushed; preserve unrelated future work and continue staging explicit paths only.
- Browser screenshots and verification logs are in the approved local temp evidence directory, not the repository. The full configured browser-chain pass is mock-host evidence only; keep it separate from native host/provider acceptance. The GitHub push does not change the Gate 1 verdict or publish a release.
