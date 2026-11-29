# Jianghu Engine v0.11.0-alpha.13 — Release & Test Evidence

**Milestone:** M3.4 local social interaction and bounded evidence (not completed social AI). **Status:** local simulation alpha. **Default mode:** Balanced RPG.

## Implemented

1. Source-indexed public NPC interaction with `SOCIAL_APPROACH` (four typed topics); explicit prior meeting and current-area presence required, all other attempts rejected.
2. Deterministic, role-gated simulated response status (never NPC consent, real information disclosure, friendship or faction allegiance).
3. Event-sourced `socialEvidence` with strict source-hash validation, 16-row bounded history, bounded NPC contact count, 4-tick anti-spam cooldown, no model privilege.
4. Old v0.10 saves without `socialEvidence` initialize the new section on next successful action; replay/import/export and branch fork invariants are covered.
5. Mobile/desktop panel with per-chat guarded manual action and default-off, budgeted public ambient cue. No extra model requests.
6. Fixed the zero-limit local-social context bug; a requested limit of zero returns an empty list instead of full history.

## Locally executed checks

| Test command / environment | Status |
|---|---|
| `npm run verify` (TypeScript check, Node unit/contract, 10k stress, lore/area/NPC/faction index checks) | **PASS** |
| Contract / unit tests | **263/263 PASS** (31 M3.4 tests) |
| Stress: 10,000 commands / deterministic replay | **PASS** |
| `python3 scripts/smoke_social_inline.py` (Chromium, real transformed extension ESM, mock host) | **PASS: 390px and 1280px** |
| `python3 scripts/smoke_extension_inline.py` (mock host, campaign/GM/rollback) | **PASS: 390px and 1280px** |
| `python3 scripts/smoke_atlas_browser.py` (Chromium atlas) | **PASS** |
| Live TauriTavern Android/Windows host | **NOT RUN** |
| Lightpanda executable | **NOT RUN** |
| Automated LLM NPC dialogue and actual token billing | **NOT RUN** |

The single compound smoke-command exceeded its runtime limit after verification had already finished; individual smoke suites were rerun and are reported separately. **Do not infer native compatibility from Chromium mocks.**

## Known limitations and boundaries

- NPC response labels are not actual spoken dialogue. They represent an engine simulation of whether a conversation can progress. No NPC knowledge/secret is revealed, and no audience or trade is automatically agreed.
- Role and threshold policy is an initial design choice, not sourced as authored individual character preferences. Source `hiddenInfo` is never consulted.
- No automatic model calls, no NPC autonomous dialogue, no faction diplomatic event graph, no route-based merchant economy, and no change to the player's `Face` trait.
- Manual player-initiated actions are guarded by current chat/revision, but only previously bound chat-GM commits are eligible for source-proven automatic branch rewind. Native host acceptance is still pending.
- World images remain URL-backed (`https://thesealedheavens.pages.dev/img/rgn/*.webp`) rather than cached locally, unless provided separately.

## Package and integrity

- `JIANGHU_ENGINE_EXTENSION_0.11.0-alpha.13.zip`: compact third-party browser extension (no GM-private lorebook).
- `JIANGHU_ENGINE_SOURCE_0.11.0-alpha.13.zip`: complete code, test suite, docs, source `worldpack/New World.json`, and generated public indexes.
- `JIANGHU_ENGINE_LOREBOOKS_0.11.0-alpha.13.zip`: public and optional GM-private exports; **never import the GM-private book into shared player context**.
- `JIANGHU_ENGINE_GIT_HISTORY_0.11.0-alpha.13.bundle`: full local Git history; no GitHub repo is claimed to exist.
- SHA-256 file accompanies release. Original source world hash remains `c5990bafbc0f76fedc5594219d5c7dbe612f011f4d07cecb6d9e16b45b6e0072`.

**Next:** M3.5 can add a properly controlled NPC intent, witnessed counterparty acceptance (separate from player proposal), and bounded rumor/knowledge propagation without making every NPC omniscient. Beyond this, focus on M4 long-campaign save compaction and live TauriTavern acceptance.
