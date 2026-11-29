# Release Verification — Jianghu Engine v0.7.0-alpha.8

**Contents:** M3 bounded authored world pulse, public NPC/faction source index, fail-closed read-only last-chat action import, optional bounded local narration hint, and a legacy-save-compatible worldPulse field.

## Verified result

- `npm run verify` — PASS typecheck, **141/141 Node tests**, full 10,000-command stress (0 failures, identical replay hashes), reproducible lorebook/geography/living-index generation checks.
- `scripts/smoke_atlas_browser.py` — **23/23 Chromium atlas checks PASS**.
- `scripts/smoke_extension_inline.py` — PASS in **390px + 1280px** mock-host Chromium. New acceptance: import user chat message without commit, fail closed if assistant swipe changed, and commit verified WAIT to emit world pulse.
- Original source world JSON hash preserved; file not rewritten.
- Runtime package includes only generated public presence index (`src/world/living-index.js`) and public atlas/context. Source package includes original JSON and separate private GM lorebook. No private lorebook gets shipped into runtime by default.

## Known limitations

**Actual TauriTavern device integration: NOT RUN.** **Lightpanda binary tests: NOT RUN.** **Autonomous AI GM: NOT IMPLEMENTED.** **Already-committed swipe rollback: NOT IMPLEMENTED.** **Full autonomous living-world behaviors: NOT IMPLEMENTED.**

The new world pulse is source-based ambient presence only; there is no invented travel, economy, or offscreen breakthrough. No claim of API token cost saving is made. Stress resource usage rises modestly versus v0.6 due to additional state, not an optimization in raw CPU speed.

See `docs/M3_LIVING_WORLD_FOUNDATION_v0.7.md` for detailed constraints and reproducible commands.
