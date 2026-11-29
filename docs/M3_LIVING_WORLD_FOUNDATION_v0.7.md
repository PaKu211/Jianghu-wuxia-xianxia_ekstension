# Jianghu Engine — M2.5 / M3 Living World Foundation

**Release:** `0.7.0-alpha.8` | **Mode:** Balanced RPG | **Status:** tested locally, *not* full M3 gate

## Scope and source provenance

`worldpack/New World.json` is the authority for authored NPC identities, locations/areas, region–faction presence, and initial visibility. The original file is **not edited** (SHA-256 `c5990bafbc0f76fedc5594219d5c7dbe612f011f4d07cecb6d9e16b45b6e0072`).

`python3 scripts/build_living_index.py` creates a deterministic, **public-only** JavaScript index `src/world/living-index.js` (SHA-256 logical content hash `633b9755a73d5c8b3e42000e593046c42201113fb18af12264f50189fc59d755`). The index contains:

- **343 NPC** whose records are not explicitly secret and whose current locations are initially known. Invalid/missing current areas are stored as empty area, **not invented**.
- **33 region/faction presence pairs**, derived from initially known regions and initially known factions.
- No `hiddenInfo`, private identities, authored secret events, or new NPC/faction/overland route definitions.

These numbers differ from the PUBLIC lorebook counts. The world-index rules are stricter about source-backed **current location** and per-region faction **presence**.

## Deterministic world pulse

- The core clock advances *only* when a valid RPG command advances logicalTick; never based on host time or narrator prose.
- Every `8` ticks, `advanceWorldPulse()` selects **one** NPC presence in the player's current location or an authored faction presence for the region. There may be no pulse if no qualifying public presence exists.
- Selection uses a small deterministic 32-bit FNV-like non-cryptographic hash over campaign seed, branch, tick, and kind; **this does not affect combat RNG** and provides no secret randomness.
- The active `state.worldPulse` stores only the **latest one** bounded event to reduce save growth. All committed changes (including world pulse updates) persist through the existing append-only per-revision event journal and remain replayable.
- The `src/world/living-world.js` validation checks event identity, chronological tick, source region, authorized public NPC/area or faction, and rejects hidden extra keys.
- `src/core/kernel.js` creates each pulse within the **same authoritative action transaction**, with atomic `preview`/`apply` semantics, replay, export/import, and fork support. Existing v0.6 saves without `worldPulse` can add it on the next committed action.
- `worldPulse.indexHash` pins the used authored index. If the public index changes unexpectedly, new activity refuses to advance (`WORLD_INDEX_HASH_MISMATCH`) rather than silently rewriting campaign facts. A proper index-migration flow is future work.

**Important limitation:** NPC presence is a *low-stakes simulated ambient hint*, not a verified new canon event, autonomous travel, NPC level-up, combat, death, relationship update, stock market change, or political change. NPCs never teleport. All high-stakes progression remains out of scope.

## Read-only chat import (M2.5)

The GM review panel now has **Use latest player message**. This reads a bounded recent chat window through the verified host interface (`TauriTavern handle.history.tail({limit:24})` when available, `SillyTavern getContext().chat` fallback). It copies only the last explicit user message into the review textbox. No model API or side effect is triggered.

Before Review and again before Confirm, the panel checks a SHA-256 signature binding the chat ID and the last 24 read messages (including content, roles, and swipe identifiers). A changed/swiped/edited source rejects confirmation. Validation also rejects ambiguous free prose, privileged commands, changed campaigns, stale revisions, and changing host IDs. After any rejected anchor, the imported draft is discarded; the user may reimport or manually review.

This is **fail-closed approval gating**, **not** automatic state rollback for already-committed actions. It is not a complete model prepass integration. No host-specific generate pipeline was patched; the implementation is deliberately safe for unverified native devices.

## Token and performance discipline

- Base narrator prompt stays opt-in, bounded by conservative UTF-8 units (`240/360/600` presets).
- An additional **optional**, default-off checkbox injects only the most recent *local* source-backed ambient hint when it fits the same budget. No extra API call; no private lore.
- When off, no ambient hint is added to prompt tokens. When on, hints at a different area do not get reported to the player.
- Active world state is bounded to **one** pulse entry; event journal holds full history.
- JS index is static (approximately 30 KB uncompressed). No per-turn worldpack fetch or full 348-NPC scan is performed; local candidate pools are prepared on load.

## Verification performed

`npm run verify`: **141/141 Node tests PASS**, typecheck PASS, 10,000-command replay stress PASS, regenerated/public-index checks PASS.

`python3 scripts/smoke_atlas_browser.py`: **23/23 Chromium atlas checks PASS**.

`python3 scripts/smoke_extension_inline.py`: source-bundle UI with mock SillyTavern host **PASS at 390 and 1280 viewport widths**, including importing the last player message, rejecting swipe-modified source, legitimate wait commit, and rejected privileged JSON.

Stress run stored in `docs/STRESS_RESULT.json`: **10,000 commands, zero failures, 20,002 record/index keys, 14,429.5 ms, 118,226,944 bytes RSS** on this local environment. Compare with historical v0.6 stress snapshot: **12,179.6 ms and 112,271,360 bytes**. Thus v0.7 has **~5% additional RSS and higher CPU time** in this test due to the extra state and validation. This is NOT a claim of a speedup; the tradeoff is intentionally reported. No measured billable token savings are claimed.

## Open gates

1. Real TauriTavern (Android and Windows) persistence/IPC and touch behavior **NOT RUN**.
2. Lightpanda CDP executable **NOT AVAILABLE**; existing runner is supplied but not asserted PASS.
3. Chat generation model prepass automatic invocation **NOT IMPLEMENTED**; unverified native host API cannot be treated as a guarantee.
4. Automatic rollback/fork on already-committed swipe/edit/regenerate **NOT IMPLEMENTED**.
5. NPC private knowledge, autonomous travel on real routes, combat, survival, faction diplomacy/economy, seclusion progression and rumors with evidence flow **NOT IMPLEMENTED**.
6. Cross-device/concurrent-writer coordination and old-save index migration **NOT IMPLEMENTED**.

## Next milestone proposal

**M3A**: authored NPC identity registry with player-facing discovery gates, optional scheduled intents with reproducible movement **only on real graph edges**, faction rumor dissemination with observable provenance and delay, and offline actor persistence. Extend acceptance tests for atomic replay, no teleportation, no omniscience, dead-NPC invariants, and world index migration.
