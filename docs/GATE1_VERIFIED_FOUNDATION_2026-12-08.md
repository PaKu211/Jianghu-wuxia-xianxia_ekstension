# Gate 1 — Verified Foundation

**Evidence date:** 2026-12-08

**Candidate metadata:** `0.60.13-alpha.1`

**Branch / baseline:** `multihog-jianghu` / `69e2d10eaec894ebb5ee8367c692ee3adb2b10e0`
**Verdict: NOT PASS**

Gate 1 requires reproducible local verification **and** separate native SillyTavern (ST), TauriTavern (TT), and live-provider acceptance. Local checks do not compensate for missing native evidence. A Windows TauriTavern 2.4.0 installation was detected, but it was not used; SillyTavern was not found in the inspected local locations, and `JH_NATIVE_HOSTS` is unset. Gate 2 remains held.

## Executive result

The source identity is intact, the three release-version identifiers agree, and the complete `npm.cmd run verify` and configured `npm.cmd run verify:browser` sequences pass in this worktree. The browser chain used installed Windows Chrome and remains mock-host evidence only. A TauriTavern 2.4.0 Windows installation exists, but no candidate was installed and no native acceptance was run; SillyTavern was not found in the inspected locations. No live-provider acceptance was run. Native install/update, provider cycles, and native save/chat lifecycle scenarios remain **NOT RUN** and are not inferred from mocks.

## Baseline and source integrity

| Item | Observed value | Result |
|---|---|---|
| HEAD | `69e2d10eaec894ebb5ee8367c692ee3adb2b10e0` (`docs: record Beast Tide Rising Journey chapter`) | Pinned |
| Candidate Git delivery | Verification/code and Gate 1 notes committed as `6f9c301409d5a290c3915a6ae02b6f1744947585` and pushed to `origin/multihog-jianghu` | Pushed; not a release |
| `package.json` / `manifest.json` / `src/version.js` | `0.60.13-alpha.1` in all three | Match |
| Source JSON SHA-256 | `c5990bafbc0f76fedc5594219d5c7dbe612f011f4d07cecb6d9e16b45b6e0072` | Matches canonical value |
| Raw source bytes vs HEAD blob | Byte-identical; Git blob `97d36f4f11eb34cebb78701375b056b9fe7cc276` | Preserved |
| Source `heroesVersion` | JSON scalar `37`; registry `SOURCE_COUNTS.heroesVersion` is `null` | Kept distinct; no inferred field semantics |
| Installed toolchain | Node `v24.21.0`, npm `11.19.0`, Python `3.15.2`, TypeScript `5.8.3`, Playwright `1.62.0`, Chrome `158.0.8127.108` | Recorded |

The scoped LF rule for `src/world/world-expedition-network.js` allows generated-byte checks to run without changing the source JSON or broadening line-ending normalization. `git diff --` for the source JSON is clean; the worktree status can still reflect platform line-ending metadata.

## Current source coverage (not parity claims)

- Abilities: **632** source records, comprising **17** legacy components, **123** bounded mappings, and **492** unsupported effects.
- Quests: **188** records and **391** source objective records. Journey currently has **15** opt-in chapters: **6** preparation-only and **9** bounded, receipt-backed chapters.
- Journey-title audit: **81** exact title references and **107** unmapped titles.
- Public-world expedition audit: **346** public locations, of which **188** have mapped areas and **158** are simple whole-location arrivals; **632** itinerary links.

These figures distinguish catalog coverage, bounded executable components, and unresolved source semantics. They do not certify complete ability effects, authored story completion, or full source parity. Raw trigger/story scripts remain data and are not executed.

## Verification evidence

| Area | Command / observation | Result |
|---|---|---|
| TypeScript and boundary contracts | `npm.cmd run typecheck` | **PASS** |
| Full Node test suite | `npm.cmd test` | **PASS — 1,972/1,972**, 0 failures; reported duration `348,499 ms` |
| Offline browser fixture | `node --test tests/browser-fixture.test.js` | **PASS — 1/1** |
| RPG Adventure mock-browser UI | `$env:JH_CHROMIUM='C:\Program Files\Google\Chrome\Application\chrome.exe'; python3 tests/rpg-adventure-ui.py` | **PASS** at widths 390 and 1280; 0 page errors and 0 overflow pixels |
| Worldpack/source-derived data | `python3 scripts/build_lorebook.py --check`; `python3 scripts/build_world_indexes.py --check`; living/faction/life-quest/quest-condition indexes; authored-event/trigger/quest-resolution catalogs; `node scripts/compile-world-expedition.mjs --check` | **PASS** in focused checks; complete list is in the [matrix](GATE1_VERIFICATION_MATRIX_2026-12-08.md) |
| Full repository verifier | `npm.cmd run verify` | **PASS — exit 0**; typecheck, 1,972-test suite, stress suites, generated-data checks, implementation audit, and browser resolver tests. Log: `C:\Users\PC_4\AppData\Local\Temp\opencode\jianghu-gate1-20261208\verify.log`. |
| Full configured browser verification chain | `$env:JH_CHROMIUM='C:\Program Files\Google\Chrome\Application\chrome.exe'; $env:JH_BROWSER_ARTIFACTS='C:\Users\PC_4\AppData\Local\Temp\opencode\jianghu-gate1-20261208\browser-evidence'; npm.cmd run verify:browser` | **PASS — exit 0**; 21 configured task groups and 53 `PASS` log records; responsive checks passed at 390/1280 px where configured. Log: `C:\Users\PC_4\AppData\Local\Temp\opencode\jianghu-gate1-20261208\verify-browser.log`. Mock-host evidence only. |
| Browser resolver regression tests | `npm.cmd run test:browser-resolver` | **PASS — 10/10**; also included in the full verifier |
| Native ST / TT install and lifecycle | Windows TauriTavern 2.4.0 executable observed at `%LOCALAPPDATA%\TauriTavern\tauritavern.exe` (SHA-256 `f346613b74d4f5f422a5f440dbc7f268bf5ded8f96049be5f2fab45febf7bfe9`); no SillyTavern found in inspected Windows paths or the WSL home search; `JH_NATIVE_HOSTS` unset. Neither host was exercised. | **NOT RUN** |
| Live provider | No provider-backed acceptance was run; no real campaign evidence was supplied | **BLOCKED / NOT RUN** |
| Release artifact construction | `python3 scripts/package_release.py C:\Users\PC_4\AppData\Local\Temp\opencode\jianghu-gate1-final-20261208` | **PASS — 3 ZIPs built and read-back/CRC/content-verified**; checksums below |
| Native installation of the built extension | The candidate ZIP was not installed. A TauriTavern app is present, but no disposable test profile was used; SillyTavern was not found in inspected locations. | **NOT RUN** |

The final local build output is `C:\Users\PC_4\AppData\Local\Temp\opencode\jianghu-gate1-final-20261208`. The privacy-filtered extension artifact is `JIANGHU_ENGINE_MAIN_EXTENSION_0.60.13-alpha.1.zip` (187 entries, 1,931,569 bytes; SHA-256 `bc0f73c099a246e7e6282131cd7b2ff2d79d1004ce154bd6c98af2fd3731fde7`). The public-lorebook archive has 2 entries, 593,731 bytes, SHA-256 `a26d9c441b452a2b93a4ca1bcee8ca7256555a4768bc33b644139b52a09109d5`. The owner-source archive and its checksum are recorded in the external release manifest in that output directory; its checksum is not repeated here because this report is included in that archive. The packager read back all three ZIPs and verified CRCs, entry sets, and contents. The source and evidence changes were pushed to GitHub, but nothing was installed, published, or distributed as a release.

The focused UI and full configured browser chain initially encountered Linux-default browser paths. The shared resolver now applies explicit `JH_CHROMIUM`, usable Playwright-managed Chromium, then platform-aware installed-browser discovery; an invalid explicit override fails closed. The full chain completed successfully with Windows Chrome. Its 21 task groups are browser/mock-host evidence, not native-host acceptance.

## Gate verdict and decision boundary

Gate 1 is **NOT PASS**: local verification and the configured browser chain pass, but separate ST and TT native acceptance, candidate installation, and real-provider cycles are not evidenced. The detected Windows TauriTavern installation was not tested, and mock Chromium is separate from native acceptance. Do not start Gate 2, alter AI approval policy, or generalize the engine based on the ratified vision alone.

Master Design V2's Enhanced & Beyond vision is ratified. Its ADR numbering is a separate register from the historical RFC-local identifiers in `docs/RFC_G0_M1.md`. V2 ADR-001 is ratified; ADR-002/004/005 preserve existing scope/invariants; ADR-003 records the ratified staged-scope implication. ADR-006 through ADR-010 remain proposed/working/long-term designs and do **not** change runtime policy. In particular, the current approval policy remains unchanged.

No commit, push, distribution, or publication was performed; the local candidate archives are not a release. The exact row-by-row acceptance criteria and evidence gaps are in the [verification matrix](GATE1_VERIFICATION_MATRIX_2026-12-08.md); actions needed to close the gate are in the [next-stage handoff](NEXT_STAGE_HANDOFF_2026-12-08.md).
