# Jianghu Engine v0.9.0-alpha.11 — Release & independent-status report

## Scope completed

**M3.2 LOCAL NPC AUTONOMY FOUNDATION, not full Living World automation.**

- Existing v0.8.1 kernel, atlas, lore, GM review, journal replay/branch safety retained.
- New `src/world/npc-autonomy.js`: 343 source-authored **public** NPC identities with valid public source locations; 105 eligible for simulated short local excursions based on role eligibility plus **reciprocal authored** area edges. Others stay at the authored base. No NPC crosses location boundaries; not a claim of canonical behavior.
- All schedule queries are deterministic functions of game seed, NPC identity and logical tick; no wall clock or model calls. A 32-tick cycle uses 0–15 at the authored base, 16–31 at a source-connected neighbor, with a single local excursion and return.
- `MEET_NPC` requires player manually choosing a *currently co-present*, initially public NPC; forbids model-originated actions; advances one game tick and writes an event recording a meeting only.
- Backwards-compatible optional `npcMemory`: 64 distinct NPC cap, 255 visit cap; first/last game tick, visit count; no chat excerpts, secret knowledge, romance, favors or relationship scores.
- Android-oriented panel uses safe DOM creation and a bounded 8-NPC list; optional prompt hint uses existing byte budget and remains disabled unless requested.
- Fixed UI issue: NPC action buttons rendered during pending GM commit were stranded disabled. Re-entrancy is now guarded at click/action boundaries rather than freezing freshly rendered buttons.

## Reproducible verification

| Command / evidence | Result | Caveat |
|---|---|---|
| `npm run verify` | **PASS: 201/201 Node tests** | Includes 24 M3.2 tests, TypeScript noEmit, 10,000 stress commands, world/lore generator drift checks |
| `npm run test:atlas:chromium` | **PASS: atlas browser suite** | Inline Chromium; not host WebView |
| `npm run test:host:mock` | **PASS: source extension mock host at 390 & 1280px** | Mock SillyTavern host, not actual installed ST |
| `npm run test:npc:chromium` | **PASS: NPC meeting → 16 tick → virtual visit → meeting → bounded prompt at 390 & 1280px** | Chromium mock host, not native TauriTavern |
| Source SHA-256 | **PASS** identical `worldpack/New World.json` and original uploaded JSON | `c5990bafbc0f76fedc5594219d5c7dbe612f011f4d07cecb6d9e16b45b6e0072` |
| Repository replay / branch import-export | **PASS** in automated tests | Native persistence adapters still require device testing |
| Lightpanda executable | **NOT RUN** | Executable unavailable / no successful binary test on this container |
| TauriTavern Android/Windows native | **NOT RUN** | Must be tested on device before stability claim |
| GitHub remote publish | **NOT DONE** | Existing GitHub connection lacks repository creation and browser login was not authenticated in earlier attempt |

## Source authority vs simulation

**Authoritative source**: `New World.json` region/location/area/NPC public names and **directed** authored area paths. **New game rules, not source facts**: 32 tick duty cycle; selected mobile role policy; existence of optional temporary NPC visits; manual meeting and its counters. These features never revise the original world JSON, create factions/roads, or leak `hiddenInfo` to the public narrator context. A private worldpack remains in the SOURCE package only; standard runtime uses generated public indices.

## Resource use

- NPC schedule is computed lazily on player current area; no per-NPC background timer and no model inference.
- No all-world NPC state table in campaign save: only bounded first-hand acquaintance summaries (64 names max) are journalled. Source indices are imported once.
- Prompt acquaintance hints are opt-in under existing conservative byte budget, not an extra model call or a promise of exact tokenizer usage.
- PNG/WebP image assets remain referenced from the source website with fallback per earlier release; no new remote art downloaded as part of M3.2.

## Open items

1. True NPC goals, directed inter-location travel, calendar and origin-preserving route resolution.
2. Faction politics, economy and reputation driven by authenticated, seen gameplay events.
3. Automatic LLM Game Master integration and per-host generation interception acceptance.
4. Full SillyTavern/TauriTavern device regression (swipe/edit, storage, crash recovery, long chats).
5. Native Lightpanda CDP run, GitHub repo creation/publication, and end-to-end long campaign profiling.

**Release classification**: alpha. No claim of production readiness.
