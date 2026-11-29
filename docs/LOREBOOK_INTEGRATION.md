# New World world-info integration

## Provenance

User source: `1795442892435-New World.json`, retained as `worldpack/New World.json`. The compiler `scripts/build_lorebook.py` reads the JSON without modifying the source. Its current top-level field count is 51.

| Category | Authored source items | Public World Info | GM Private field |
|---|---:|---|---|
| worldLore | 204 | `text` | none |
| regions | 48 | `basicInfo`, `realm` | `hiddenInfo` |
| locations | 354 | `basicInfo`, `region` | `hiddenInfo` if present |
| factions | 35 | `basicInfo` | `hiddenInfo` |
| npcs | 348 | `basicInfo`, faction name | `hiddenInfo` |
| itemTypes | 311 | `description` | none |
| abilities | 632 | `description` | none |
| triggerDefinitions | 701 | **not exported as prose lore** | original JSON retained |
| storyStarts | 94 | **not exported automatically** | original JSON retained |

Export is deliberate: triggering a giant AI instructions or game-trigger database as ordinary lore would bloat prompts and could override campaign game rules. These categories remain available in the original reference JSON for M2/M3 implementation after explicit mapping and validation.

**GM private is a spoiler-bearing file.** It must not be imported into ordinary player prompts by default. A future access-controlled GM agent may access secrets via a dedicated filter if host permissions support it. Player search always uses `catalog.json` with public fields only.

## World canon vs game mechanics

The source specifies a thirteen-stage ladder: Uncultivated, Qi Condensation, Foundation Establishment, Core Formation, Nascent Soul, Spirit Severing, Dao Seeking, Earth Immortal, Celestial Foundation, Saint Transformation, Heaven Immortal, Ascendant, True Immortal. Balanced mode begins at Qi Condensation in the current training fixture. The implemented starter breakthrough progresses to Foundation Establishment.

**Sample Qi costs, dice success thresholds, starting resource values and shop prices are new prototype rules**, not verbatim canon from the world file. They are isolated in `src/core/rulesets.js` and explicitly marked as such. Do not treat them as verified formulas extracted from the JSON.

## Maintaining the world source

1. Replace the original JSON only with an approved new version, preserving provenance.
2. Run `python3 scripts/build_lorebook.py` to regenerate PUBLIC and PRIVATE books, catalog and manifest.
3. Run `npm test` and `python3 scripts/build_lorebook.py --check`.
4. Compare worldpack SHA, counts, and lorebook entry IDs before importing an updated worldbook. The compiler deterministically enumerates entries in source order; reorderings can change UIDs, so back up existing World Info before updating.
