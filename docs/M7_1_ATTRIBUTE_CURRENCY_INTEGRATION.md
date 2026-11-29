# Jianghu Engine M7.1 — Attribute Creation & Currency Interoperability

**Release:** `0.16.0-alpha.19` (main Jianghu Engine alpha, not the old Source Systems companion).  
**Basis:** `JIANGHU_ENGINE_MAIN_SOURCE_0.15.0-alpha.18.zip`, `New World.json` SHA-256 `c5990bafbc0f76fedc5594219d5c7dbe612f011f4d07cecb6d9e16b45b6e0072`.

## Scope actually delivered

### A. One-time source character-creation attributes

Source `attributeSettings` defines six names (`body`, `agility`, `endurance`, `spirit`, `comprehension`, `presence`), default **8** each, **28** available starting points, and **16** maximum starting score. M7.1 adds `SOURCE_ASSIGN_ATTRIBUTES` carrying **all six base scores**. The command accepts only safe integers 8–16 with exactly 28 total allocated points above the six starting values.

- A valid allocation is committed as a canonical `CampaignRepository` command/event with source-state format v2.
- Each source profile can allocate **once**, including an old M7.0 profile that still has version v1 and previous valid actions; historical records are not rewritten.
- Trait attribute bonuses are added to chosen source base scores; owned, equipped item attribute/skill bonuses are included in **source ability prerequisite evaluation**. No bonuses are directly applied to legacy `attackRating`, `defenseRating`, HP, actual skill XP, or actor combat.
- No arbitrary user-provided XP or character level. Selected skills retain the old starting zero-level behavior until a verified training/progression economy exists.
- M7.0 source format v1 continues to validate and execute with its previous prerequisite behavior unless explicitly upgraded. Save root schema remains 1.

### B. One-way conversion of the authored source currency

The source `itemTypes['Spirit Stones']` has category `Currency` and `itemSettings.currencyName` is `Spirit Stones`. The starter kernel wallet has the distinct **key** `spirit_stones`. M7.1 adds manual `SOURCE_REDEEM_STONES {quantity}`, **only where that wallet key already exists**.

- The reducer **debits** `sourceSystems.inventory['Spirit Stones']` and **credits** `wallets.pc_001.spirit_stones` by the same positive safe integer, in **one event/commit**. Zero stock removes the inventory key.
- State format v2 adds `currencyRedeemed` cumulative count, and validator verifies remaining source currency exactly equals original starting grants minus this cumulative quantity.
- No conversion is performed during `SOURCE_ATTACH`, no new wallet currency is created in unsupported rulesets, and no quest, XP, combat, or actor stat changes occur.
- This is **one-way currency interoperability**, not full merging of the two inventory schemas or a full economy conversion. Other catalog items remain in the source namespace; equip ownership still validated against its original grants.

### C. Input hardening

`CampaignRepository.dispatch` now returns `INVALID_COMMAND_DATA` for a noncanonical command payload (NaN, fractional numbers, cyclic structures, etc.) before idempotency fingerprinting. It does not publish a new head on malformed input. Note that in-process `origin='manual-ui'` remains an **untrusted label**; modified clients can fabricate manual commands, and imported hash chains are not remote-authenticated story evidence.

## State schema compatibility

| Version | `format` | Added fields | Read/import | New actions |
|---|---|---|---|---|
| M7.0 | `jianghu-main-source-v1` | None | Yes, unchanged | Upgrades to v2 on first `SOURCE_ASSIGN_ATTRIBUTES` or `SOURCE_REDEEM_STONES` |
| M7.1 | `jianghu-main-source-v2` | `attributeAllocation: null \| exact 6-score object`, `currencyRedeemed: nonnegative int` | Yes | Allocation one time; redemption only against remaining stock |
| Source unattached | field absent | none | Yes | First attach still revision 0 only |

Older M7.0 event records and v1/v2 exported CampaignRepository bundles remain readable. The source-v2 upgrade occurs through a **normal new event**; **no database or save-file rewrite** is performed.

## Acceptance criteria and evidence

1. Read JSON source bytewise, verify known SHA-256, check attribute values and currency labels.
2. Reject allocation with duplicate/extra/missing attributes, nonintegers, out-of-range values, or sum different from 28; no transaction published.
3. Allow exactly one valid allocation on an attached profile; preserve the original actor and world geography.
4. Redeem only owned source Spirit Stones, enforce positive quantity and supported wallet key; debit and credit exactly one-for-one.
5. Reject insufficient source stock, simultaneous competing redemptions, and reused command IDs with changed payloads.
6. Validate source-state v1 **and** v2; detect edited inventory, credited ledger or attribute allocation after import/replay.
7. Verify old M7.0 save v1 and new v2 through fork, rollback, export/import (v1/v2 bundle formats), and cross-revision replay.
8. Verify main-kernel tests, TypeScript, source/world generator checks, mock-host UI at 390/1280 px, and 10K-command baseline stress independently.
9. Extension ZIP contains no raw world JSON, `hiddenInfo`, GM-private lorebook, or test fixtures. Source ZIP is owner-private and contains original world material.

## Still not delivered

- Source skill XP/training/level-up/adjudicated ability learning; effects for 632 abilities remain **unimplemented**. Attribute allocation and equipment modifiers only affect *requirements*, not actual combat effects.
- Canonical source-to-legacy mapping for **noncurrency** items, item weights or legacy inventory capacity.
- Story-start map/realm teleport reconciliation, 188 quest completion/reward reducer, authority attestation, LLM lifecycle, and companion save migration.
- Real native TauriTavern/SillyTavern device acceptance, cross-tab IndexedDB durability, actual provider token counts.

**Gate:** M7.1 is a main-engine alpha with limited source attribute/currency mechanics, not an end-to-end finished RPG.
