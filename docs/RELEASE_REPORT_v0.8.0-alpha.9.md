# Release verification — Jianghu Engine v0.8.0-alpha.9

## Implemented

- Committed, source-bound GM chat history reconciliation and non-destructive branch restore.
- Chat message hashed checkpoints (up to 24 protected messages), optional first assistant reply sealing, Tauri backend window comparison with unknown-state protection.
- Branch-safe UI; stale narrator-context injection suppression; explicit timeline sync; guard before manual/GM commit; export-only list of earlier branch saves.
- Existing gameplay, atlas, authored public NPC/faction world pulse, privacy filters, and offline GM review preserved.

## Tests run locally

- `npm run verify`: **PASS**, Node.js typecheck + **167/167 tests** + deterministic stress 10,000 commands (0 failures) + reproducible world-lore/geography/public NPC index checks.
- `python3 scripts/smoke_atlas_browser.py`: **PASS, 23/23 checks** using a Chromium inline atlas fixture.
- `python3 scripts/smoke_extension_inline.py`: **PASS** on **390px and 1280px** mock SillyTavern host using the actual bundled extension modules. Includes committed GM action → changed assistant swipe → blocked stale prompt injection → branch fork to previous revision → resumed gameplay.
- Packaging archives: deterministic ZIP names/contents and CRC integrity are verified by `scripts/package_release.py`; checksums recorded separately.

## Explicitly NOT verified / NOT implemented

- Actual TauriTavern 2.x Android or Windows in-app compatibility: **NOT RUN**.
- Lightpanda actual binary/CDP smoke: **NOT RUN**. Existing Playwright/Chromium tests do not replace this.
- All chat lifecycle events and first-swipe sampling on real hosts: **NOT VERIFIED**; sync on refresh/focus and explicit button is implemented.
- Automatic LLM-assisted GM prepass: **NOT IMPLEMENTED**. Current GM remains local or accepts user-pasted model JSON, then always requires confirmation.
- Source-grounded NPC scheduler/travel/faction politics, a complete 13-realm cultivation ladder, and exact route graph across regions: **NOT IMPLEMENTED**.
- Native ST backend plugin or Node extension server: none required; Windows/mobile host adapters are frontend-only.

See [M3.1 design](M3_1_CHAT_RECONCILIATION_v0.8.md) for operational safety and limits.
