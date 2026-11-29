# Jianghu Engine 0.3.0-alpha.2 — Geography + Token Efficiency

Implementation date: 2026-11-23  |  World source: `worldpack/New World.json` (author-provided)

## Features delivered

- **Author-faithful world map:** 48 source regions (16 Mortal, 16 Earth, 16 Heaven), 354 locations, 588 internal areas, and 830 valid **directed** area-path edges. Eight initially unknown locations are not shown by default.
- **Map UI:** SVG coordinates without third-party map tiles; realm filtering, zoom/fit, location name search, region/faction info, location descriptions, and source-coordinate proximity suggestions. Proximity is explicitly not claimed to be a road or travel duration.
- **World-pack hash pinning:** new saves record the SHA-256 of their authored area graph; changed maps fail closed for movement rather than silently changing routes. Legacy saves missing the hash remain readable but cannot move until safely migrated.
- **Authoritative area movement:** `MOVE_AREA` game command validates a *direct* edge from the authored source; one logical tick on success, zero mutation on failure; replay/event/hash/branch semantics preserved. `routeWithinLocation` previews shortest paths without assuming reciprocity. Inter-location journeys are **not** implemented because the source does not contain reliable route edges or travel-time metrics.
- **Canonical starting places:** new campaigns may select Amber Brew Village / Market Square (default), Spirit Herb Market / Main Market, or Azure Summit / Cloud Monastery, all present in the source. Legacy saves with `sect_courtyard` remain readable; they are not silently teleported.
- **Source-driven factions:** region and location detail panels show authored public faction affiliations. No secret faction or `hiddenInfo` fields are copied into player-facing indices.
- **Narrator context inspector:** user can preview exactly which read-only state and public lore would be injected, including conservative estimated budget usage; this makes prompt bloat visible before opting in.
- **Token-controlled narrator prompt:** concise engine-only state (player, realm, HP/Qi, location/area, limited items/currency) plus optional keyword-matched PUBLIC lore (current place and region get priority); no extra model/API calls. 240/360/600 **conservative UTF-8 bytes / 3** budget choices. This is a portable proxy, **not** an exact tokenizer or provider billing estimate.
- **Indexed retrieval:** optional `worldpack/context-index.json` is derived only from PUBLIC categories; reference lookup no longer needs to load the larger full catalog into a chat prompt. Map geography loads when the map is opened, and lore index loads only when searched or explicitly enabled for context.
- **Lifecycle fixes:** after async campaign creation/import, stale results from a previous chat are ignored; SillyTavern metadata delete attempts roll back the in-memory table if save fails. Prompt interceptor rechecks host and generation scope after awaiting storage or public-lore loading.

## Efficiency evidence

Fixture: default player plus training NPC with full HP/Qi, one item and one wallet. The v0.2 state projection generated **337 UTF-8 bytes**, compared with **275 bytes** for the v0.3 compact projection (**18.7% shorter** on that sample). The short projection uses approximately 92 conservative byte-proxy token units, versus 113 previously. Actual API token billing varies with model tokenizer, prompt templates, context cache behavior, and the scene.

Optional public lore is **opt-in** and bounded: `composeNarratorContext` never exceeds the selected byte-budget * 3 in regression cases. It does not forward private worldbook data, and it does not send raw user query text as trusted system instructions.

Release ZIP excludes the redundant 1.9k-entry exported lorebooks and the larger full catalog; import PUBLIC lorebooks separately from the lorebook ZIP. Raw source/worldpack is only in the source release.

## Validation run

- `npm test`: 74/74 local Node tests passed (50 host/core + 24 new map/context cases).
- `python3 scripts/build_world_indexes.py --check`: PASS, deterministic generated indexes.
- `python3 scripts/build_lorebook.py --check`: PASS, original public/GM lorebook generation unchanged.
- `npm run typecheck`: PASS, syntax/import shape only; JS check is disabled in tsconfig.
- `node tests/stress.mjs`: rerun separately for 10,000-command journal replay.
- Browser/WebView UI: **NOT VERIFIED**. Attempted Chromium headless smoke timed out due execution environment; `tests/browser-smoke.html` is included for manual browser smoke. Real TauriTavern Android/Windows smoke and extension install remain G0 blockers.

## Known limitations & next development

1. **No authoritative inter-location routes.** Never treat coordinate distances as walkable routes or invented times. Future feature requires authored road graph / travel contract.
2. **No automatic host swipe/edit/delete reconciliation.** Manual branch handling remains; do not claim the event stream is automatically rewound on regeneration.
3. **No AI GM action parsing**, NPC autonomy, combat scenery updates, or full thirteen-realm breakthroughs yet. These are M2+.
4. **Host storage backends** still require real installation tests, including long campaigns, concurrent clients and mobile memory use.
5. **API cost:** no new API calls are added in this version. Prompt context is optional. Double-injection with other tracker extensions can still occur if both are enabled.
6. Generated geo/context indices are **not** GM-private storage. Initially unknown sites are hidden in UI by default, but a determined user with source access can examine the files. Keep truly secret world data out of the player-facing extension distribution.

## Rebuild

```sh
python3 scripts/build_lorebook.py --check
python3 scripts/build_world_indexes.py --check
npm test
node tests/stress.mjs
npm run typecheck
python3 scripts/package_release.py
```

For authoring changes to the source world, rerun `python3 scripts/build_lorebook.py` then `python3 scripts/build_world_indexes.py`, review public/private separation and report changes in world-manifest source SHA-256. No source JSON is modified by these compilers.
