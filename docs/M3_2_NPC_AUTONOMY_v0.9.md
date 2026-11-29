# Jianghu Engine — M3.2 NPC Autonomy Foundation (v0.9.0-alpha.11)

**Status:** Locally implemented and tested as a limited, source-grounded simulation overlay. **NOT** a real TauriTavern device certification, a full social agent scheduler, a travel planner between different locations, or an automated LLM GM.

## Source provenance

- Direct input: `worldpack/New World.json` (byte-for-byte preserved), converted using existing deterministic `scripts/build_living_index.py` and `scripts/build_world_indexes.py`.
- Public NPC records: 343 filtered authored entries with initially known locations and public region. Known location references in the source are preserved, not replaced.
- Authored area connections are **directed**. Out-and-back routine eligibility requires BOTH an authored edge `home -> other` and an authored edge `other -> home`. Never assume symmetric edges.
- The source does **not** contain a universally defined daily NPC timetable or a complete inter-location road network. The routine timings and candidate role allowlist below are NEW Jianghu Engine mechanics, **not author-created lore/canon**.

## Rules M3.2

1. An NPC's `homeArea`, `locationId`, role and faction are derived from public source data. Data with missing area has NO fabricated area.
2. An initial, deterministic rule policy permits local patrols for a conservative list of common mobile roles (merchant, trader, wanderer, disciple, craftsman, etc.) **only when a reversible area edge exists**. Elders, hidden masters, unique god fragments and unlisted roles remain stationary.
3. For eligible NPCs, a virtual position is computed from seed + public NPC name + 32-tick cycle, with O(1) random-access projection. The NPC is at the authored base for ticks `0..15` of a cycle, visits a source-valid adjacent area during ticks `16..31`, then returns to the base. All transitions use the documented source edges.
4. There are no cross-location moves, unseen roads, new factions, new NPCs, new items, power changes, teleports, rumors or AI calls. The scheduler never mutates canon or an NPC's role, stage or authored starting place.
5. `localScheduledNPCs` reveals only **currently co-present**, initially public NPCs in the player's exact current area, with a UI limit of eight rows. It does not reveal remote NPCs' current positions or hiddenInfo.
6. A new manual-only `MEET_NPC {name}` command records that the player encountered the selected nearby NPC. It consumes one abstract tick, persists an immutable event and updates `npcMemory`. It never implies NPC affection, favors, social status, consent, purchase, reward or mutual promises.
7. `npcMemory` is optional for pre-v0.9 saves, created on first meeting, and capped at **64 distinct NPCs**, **255 recorded visits per NPC**. Each record stores only `firstSeenTick`, `lastSeenTick`, `visits` (no transcript text, secrets, opinion, player profile or unbounded conversation memory).
8. Memory is hashed into the normal state/event chain and validated on import/replay. It is isolated between branches by immutable fork snapshots. A forged NPC, extra field, future tick or wrong index/map hash is rejected.
9. Only if `Include a recent local world pulse` is enabled, the narrator may receive a minimal **local, previously-met** name hint within the existing byte-based prompt limit. Default OFF, zero extra API requests.
10. `MEET_NPC` is not in the GM JSON whitelist and requires origin `manual-ui`. This is an explicit user act, never inferred from a narrative phrase.

## Files changed

- `src/world/npc-autonomy.js`: indexed deterministic scheduling, co-presence, strict memory schema/limits and minimal hints.
- `src/core/kernel.js`: `MEET_NPC` command, state validations, owned-path permission and immutable patch journaling.
- `src/world/context.js`: optional bounded acquaintance hint under existing context budget.
- `src/index.js` and `src/ui/style.css`: accessible mobile-friendly NPC list and action buttons, HTML-safe dynamic DOM.
- `tests/npc-autonomy.test.js`: 24 contract/regression/security cases.
- `scripts/smoke_npc_inline.py`: actual source-module browser integration at 390 and 1280 px (mock host).

## Known gaps, deliberately NOT claimed as implemented

- No irreversible NPC state or cross-region movement; those require an authored travel graph and provenance-aware event scheduler.
- No NPC goals, spontaneous interpersonal dialogue, heart/face scores, economics or faction power changes yet.
- The actual TauriTavern API, Android WebView and Lightpanda binary remain untested in this environment.
- Older `worldPulse` records are source-baseline presence hints, not proofs of live virtual NPC position. Runtime UI names simulated visits explicitly.
- Contact memory has a fixed limit; when full, adding a new NPC is rejected rather than silently deleting established encounters.
- Unknown/private NPCs and hiddenInfo remain excluded from public-runtime overlays. `worldpack/New World.json` and GM PRIVATE lorebook are intentionally in the **full source** archive; do not publish them to a public GitHub repo without inspecting release rights and spoiler/privacy implications.

## Acceptance / verification commands

```bash
npm run verify                   # TS typecheck; all Node tests; stress; immutable generator checks
npm run test:atlas:chromium      # mock atlas interaction checks (Chromium inline harness)
npm run test:host:mock           # actual extension modules on mock host, mobile + desktop
npm run test:npc:chromium        # live UI itinerary on mock host at 390 and 1280px
```

`npm run test:atlas:lightpanda` requires a separately installed Lightpanda executable; it has not passed here. Network-based local HTTP smoke was blocked by the execution environment and is not counted as a failure of the extension or as a successful host test.

## Follow-up M3.3 / M4

Expose source-backed NPC home and current *simulated* area in a searchable journal without compromising secret content; add authored schedule overrides where the source actually provides one; implement faction reputation and NPC memory events strictly from explicitly observed, audited actions; perform native host E2E acceptance. Avoid expanding the LLM token footprint by default.
