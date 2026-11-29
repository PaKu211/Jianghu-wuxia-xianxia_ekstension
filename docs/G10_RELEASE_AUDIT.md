# G10 release audit — scope and acceptance

Baseline: 0.37.0-alpha.41. Candidate: 0.37.1-alpha.42. No gameplay-state schema change. This is a release-tooling and verification increment, not stable certification.

## Confirmed findings and remediation
- G10-F01 (high, fixed): `scripts/package_main_release.py` in alpha.41 still hardcoded alpha.40 and INSTALL_M9_7.txt. New builder derives and compares manifest, package and runtime versions; requires exactly one matching install note; names checksums and manifests using the version.
- G10-F02 (high, fixed): legacy `scripts/package_release.py` used an obsolete version and collected all lorebooks, including GM PRIVATE. The legacy entry now delegates to the current privacy-filtered builder. G10-01 exercises both actual builders and compares byte-identical archives, checks CRC, runtime version, private source separation, and two public lorebooks.
- G10-F03 (medium, fixed): writing into the source tree risks including prior output. The builder rejects output directories inside the source and excludes ZIP/cache/dependency artifacts. G10-02 tests version mismatch and invalid destination.
- G10-F04 (open): finite retail ledger has a hard cap of 256 transactions even with restock; `production.js` reconstructs reserve from the same transaction history. Compaction requires a versioned state contract plus replay and conservation tests, not silent truncation.
- G10-F05 (open): `tsconfig.json` uses checkJs=false. The project check is not complete JavaScript static type verification.
- G10-F06 (open): native host/provider acceptance; mock Chromium cannot establish native storage, generation, isolation or performance behavior.
- G10-F07 (open): broad RPG coverage remains partial: 58/89 trainable skills, 13/632 mapped combat effects, 1/188 mechanically verified quests, 4/701 timed trigger mappings; narrative attestation is not quest execution. One market/production/treasury pilot. No claim of complete canon.
- G10-F08 (open): long relationship browser smoke historically timed out. Kernel and GM tests are not a substitute for completing UI acceptance.

## Acceptance
Rerun baseline and candidate regressions, verify actual ZIP contents and hashes, measure a bounded WAIT-only save benchmark, run selected historical mixed stresses and browser tests. Record results and any timeout separately in the external report. Native G11 stays HOLD until real SillyTavern and TauriTavern with active model provider are verified. Full historical coverage and sustained active-world performance are not implied by passing this gate subset.
