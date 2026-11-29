# Jianghu Engine main M7.1 — Release Verification

**Version:** `0.16.0-alpha.19` — main engine alpha, not legacy Source Systems companion.  
**Date:** 2026-11-24.  
**Decision:** Local alpha PASS; production/native host NOT approved.

## Verified M7.1 functionality

- Real `CampaignRepository` commits for one-time allocation of six source starting attributes (base 8, 28 points, max 16), based on the supplied source JSON.
- Atomic one-way 1:1 `Spirit Stones` conversion from the source inventory into the existing canonical starter wallet, with source inventory debit and an exact lifetime redeemed quantity invariant.
- v1 and v2 source subtree coexist; main campaign save schema is unchanged; old v1 saves require no forced migration. Existing command/event histories remain replayable.
- Trait and equipped source item modifiers influence source-ability **prerequisites** for v2 states, not legacy combat/HP/XP.
- A noncanonical command payload is rejected at the `CampaignRepository` fingerprinting boundary without publication.

## Local test gates

| Gate | Actual result | Notes |
|---|---|---|
| Node test suite | **411/411 PASS** | Prior 387 plus 24 M7.1 tests |
| M7.1 focused tests | **24/24 PASS** | v1/v2 import, fork, allocator, currency debit/credit, race conditions, forged state |
| TypeScript checkJs project | **PASS** | `npm run typecheck` |
| Replay and 10K-command stress | **PASS, failures 0** | 10K baseline commands; stress hash `b31e68b1642162cfcf52882a99d78f3ba85fdf389cb1cfc4f3ed97a26db5075b` |
| Chromium mock host | **PASS at 390 and 1280 px** | Attribute assignment, currency transfer, equip, quest notes, replay; **not a native host test** |
| Public world generator check | **PASS** | `build_lorebook`, geography, living index, faction index with `--check` |
| Source SHA-256 matches original | **PASS** | `c5990bafbc0f76fedc5594219d5c7dbe612f011f4d07cecb6d9e16b45b6e0072` |

**Known environment warning:** Chromium smoke produces a Playwright `TargetClosedError` for an already-closing host callback during teardown in some runs. Both viewport scenarios completed with assertions passing. This is not treated as native-host acceptance.

## Not verified / not implemented

- Native SillyTavern/TauriTavern and actual IndexedDB cross-tab persistence; no official host write authority verification.
- Source skill XP/training progression, complete merging of 311 source item definitions into legacy inventory capacity/economy, full effects of 632 abilities.
- Authoritative completion/rewards for 188 quests, live quest trigger execution, story adjudication, automatic AI GM lifecycle, provider token usage and narration quality.
- Crypto host authority: `origin='manual-ui'` is only a local label, not remote proof.

**User installation note:** Back up existing saves and extension folder; public extension ZIP excludes full world and private lore, while owner-only full source ZIP includes them.
