# Jianghu Engine — M7.0 Main-Kernel Source Integration

**Date:** 2026-11-24  
**Based on:** actual user-supplied `JIANGHU_ENGINE_SOURCE_0.14.1-alpha.17(2).zip` and Source Systems `v0.16.0-alpha.16`  
**Release:** `0.15.0-alpha.18`, alpha only.

## Key outcome

For the first time, a subset of M5–M6 source-backed mechanics has been wired into **the actual Jianghu Engine `CampaignRepository`**, not an external reference repository. The existing `src/core/repository.js` implementation, delta checkpoint codec, replay, branch fork, v1/v2 save formats, and root state schema remain in place.

Opt-in `state.sourceSystems` is persisted as **one optional field of the canonical state**. `src/core/kernel.js` adds `sourceSystems` to the owned patch allowlist and accepts eight commands, dispatched by the original `CampaignRepository`. Source payloads are validated before commit. Events use the existing hash chain, `expectedRevision`, duplicate-command protection, two-phase head pointer, replay, export/import, and fork.

### Source-backed commands (manual UI only, player pc_001)

| Command | Canonical main-campaign behavior | Explicit exclusions |
|---|---|---|
| `SOURCE_ATTACH` | At revision 0, select one of 94 source story starts, optional trait/skill selection, verify grant provenance, and set namespaced starting catalog inventory. One revision committed. | No location teleport, realm overwrite, NPC creation or automatic quest acceptance. Not available retroactively on older campaigns. |
| `SOURCE_EQUIP`, `SOURCE_UNEQUIP` | Validate actual source catalog slot and ownership; record equipment in canonical state / event. | Does not apply derived bonuses to legacy `attackRating`, `defenseRating`, or other stats. Bonuses remain read-only projections. |
| `SOURCE_ACTIVATE_ABILITY` | Reject unlearned abilities; verify source prerequisites and cooldown; for mapped Qi requirement consume **main actor's authoritative Qi** and increment canonical game tick; record last use. | Only trait-granted learned abilities, no automatic learning, no made-up skill/attribute levels. Unsupported non-Qi resources fail. No combat/spell/status effects. Many abilities remain unavailable until source skill progression is implemented. |
| `SOURCE_TRACK_QUEST`, `SOURCE_UNTRACK_QUEST` | Track/untrack a public source-start quest in canonical state. | No quest acceptance by NPC/GM or objective progression. |
| `SOURCE_RECORD_OBSERVATION`, `SOURCE_RETRACT_OBSERVATION` | Store bounded player note/retraction in canonical event history. | No proof of story success, XP, loot, faction standing or rewards. |

### Data architecture

- Source catalog: 311 item types, 632 abilities, 89 skills, 709 traits, 94 story starts; the public registry is copied from verified M6.5 generator output. Public first-objective quest data is a filtered 62-quest index.
- The authoritative engine **legacy inventory** (`state.inventories.pc_001`) retains `murim-starter` shop item keys, currency and capacity constraints. `state.sourceSystems.inventory` retains names from the imported world catalog. They are in **the same canonical state and commit**, but are **not yet one fungible item model**. No implicit conversion of Spirit Stones / `spirit_stones`.
- The source story start does not override `state.actors.pc_001.realmId`, `locationId`, or `areaId`; legacy engine geography allows three authored default starts and the source file has 94 story backgrounds. Location reconciliation is a future explicit task.
- `state.sourceSystems` is an optional source-validated part of the same replayed state. Existing save `schemaVersion:1`, branch names, format v1/v2, and source-unattached histories remain unchanged.
- The public registry excludes `hiddenInfo` and narrative-only quest material. It does not contain the raw 6.2 MB `New World.json` file. The **full source ZIP** still includes the original JSON and GM-private lorebooks for the owner's local use, while the **installable extension ZIP deliberately omits them**.
- No side Source Systems storage, independent save, or separate quest event ledger is introduced. The prior standalone companion is **not automatically migrated**; M6.5 `UnifiedReferenceCampaign` backups must not be treated as canonical saves. Never import those into the main repository without a separately approved translator.

### Security and replay rules

- `SOURCE_*` commands require `actorId='pc_001'` and `origin='manual-ui'`. The model GM parser whitelist does not include any `SOURCE_*` action. Note that `origin` is an in-process label, **not a cryptographic host-attestation mechanism**; it should not be treated as a security barrier against a modified client.
- `SOURCE_ATTACH` is restricted to `revision=0` to prevent arbitrary future starting grants.
- `sourceSystems` has exact schema, SHA-256 world/catalog identity, source-derived inventory, learned ability list, bounded notes (48), and strict source-start quest allowlist; import/replay additionally verify every canonical event against the previous state.
- Patch codec stores the `sourceSystems` subtree as a single source-validated `set` patch. This avoids unsafe nested patch keys in free-text catalog names and keeps old patch ABI unchanged.
- Store mutations occur through the existing `CampaignRepository` command queue and staged immutable record / head publication.
- A player note or equipment selection **never mutates NPC, faction, XP, money, realm, location, or quest completion fields**.

### Local acceptance evidence

- Original **361/361** main-kernel tests passed on the unmodified source.
- Original **462/462** M6.5 companion tests passed independently.
- New 26 M7.0 main-kernel tests include all 94 source story-start previews, real commits, equipment, inventory anti-forgery, note bounds, legacy compatibility, duplicate/conflicting commands, host-origin labels, storage failure recovery, v1/v2 export-import, fork, 20-revision delta replay, and model GM whitelist.
- Regression: **387/387 Node tests** and TypeScript `checkJs` compilation passed.
- Existing mock-host Chromium smoke and dedicated M7 main-panel smoke both passed at 390px and 1280px, including source attach/equip/note/replay.
- Tests still required for stable release: *native* SillyTavern and TauriTavern installations, real cross-tab persistence, long campaigns with many distinct source actions, actual provider/token counts, and security audit for actual browser trust boundaries.

### Gates to next phase M7.1

1. Source progression: verified source skills/attributes to meet ability prerequisites, without arbitrary user-defined skill or attribute values.
2. Model of source items interoperable with the legacy inventory/economy without free loot or inconsistent capacities.
3. Canonical geography/realm reconciliation for 94 source story starts; do not silently teleport.
4. Strictly adjudicated quest objective transition and rewards, with a trusted host/proposal boundary and real evidence.
5. A separately audited M6.5 companion-to-main save migrator; current main v1/v2 save import should not accept reference bundles.
6. Native TauriTavern/SillyTavern device tests, persistence benchmarks, and optional source prompt budget integration.

**M7.0 decision:** first main-kernel integration implemented and locally testable; **partial feature coverage, alpha only**. Do NOT label all 632 ability effects or 188 quest resolutions as implemented.
