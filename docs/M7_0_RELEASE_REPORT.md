# M7.0 Main-Kernel Integration — Local Release Gate

**Artifact:** `JIANGHU_ENGINE_MAIN_EXTENSION_0.15.0-alpha.18.zip`  
**Source:** `JIANGHU_ENGINE_MAIN_SOURCE_0.15.0-alpha.18.zip`  
**Date:** 2026-11-24

## Result

**PASS — first partial canonical integration / alpha only.** The uploaded actual main source `JIANGHU_ENGINE_SOURCE_0.14.1-alpha.17(2).zip` was opened, ZIP CRC verified, extracted safely for analysis, and tested unchanged (361 tests). M6.5 source tests passed unchanged (462 tests). A new source-catalog module and eight manual-only `SOURCE_*` commands were integrated into the **original** `CampaignRepository` and kernel replay path.

## Evidence

| Gate | Result | Evidence |
|---|---|---|
| Main v0.14.1 baseline | PASS | 361/361 Node |
| M6.5 baseline | PASS | 462/462 Node |
| New M7.0 tests | PASS | 26/26 (including 94 source-start commit+replay checks) |
| Full updated main regression | PASS | 387/387 Node |
| TypeScript checkJs | PASS | `npm run typecheck` |
| Existing Chromium mock-host 390px / 1280px | PASS | campaign, atlas, GM gate, rewind, prompt |
| New M7.0 Chromium mock-host 390px / 1280px | PASS | story attach, equip, quest note, replay |
| 10,000-command legacy main stress | PASS | `M1-T25`; zero failures, replay hash `b31e68b1642162cfcf52882a99d78f3ba85fdf389cb1cfc4f3ed97a26db5075b` |
| World source identity | PASS | `c5990bafbc0f76fedc5594219d5c7dbe612f011f4d07cecb6d9e16b45b6e0072` |
| GM-private data exclusion in installable extension | CHECKED | Source data packaged as filtered public registry; raw JSON and private lore are not bundled |
| Native TauriTavern/SillyTavern | NOT RUN | Mock host is not device acceptance |
| Fully executed 632 ability effects | NOT IMPLEMENTED | Prerequisite/cost/cooldown subset only |
| Official quest completion/rewards | NOT IMPLEMENTED | Player-only notes |
| Companion M6.5 save migration | NOT IMPLEMENTED | Separate reference format, no untrusted migration |
| Cross-tab true IndexedDB persistence | NOT RUN | Not covered by mock-host smoke |
| True model token usage | NOT MEASURED | Existing byte proxy only |

## Correctness boundaries

- `SOURCE_ATTACH` is opt-in and only at main campaign revision 0. Old save hashes and formats are unchanged when no source data is selected.
- Source item types occupy `state.sourceSystems.inventory`; their item names and bonuses are not automatically convertible into original shop inventory, stats, and economy.
- Ability usage checks against canonical actor Qi. Non-Qi resource costs are rejected unless mapped; no spell/damage effect.
- Quest observations and tracking never complete quests; model GM whitelist unchanged.
- Native device acceptance, source progression, lore consistency for selected starting realms/locations, and full gameplay coverage remain outstanding.

**Not a production/stable release.**
