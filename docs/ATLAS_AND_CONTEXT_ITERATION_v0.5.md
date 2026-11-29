# Jianghu Engine v0.5.0-alpha.6 — Atlas, Journey Sketch, Lore Retrieval

**Status:** implemented alpha; local tests verified. No real-device acceptance certification.
**World source:** user-supplied `New World.json` (original unchanged). 48 authored regions / 354 locations / 346 initially public locations, with three 16-region realms. Source lore and secrets are separate from mechanics.

## New interactive features

- Journey Sketch in the atlas: click any known location, choose **Start road here**, then choose **Set destination** at another known location. The UI draws a dashed straight-line reference based on source coordinates. It never commits travel, asserts a road, fabricates time/cost, or crosses realms automatically. **Clear sketch** removes the overlay.
- Native search `<datalist>` contains only 346 initially public locations; selecting a known place navigates to its realm and location. Eight unknown locations remain excluded.
- Directional pan controls and a remote artwork checkbox. When disabled, the atlas uses locally bundled artwork (if any) or lightweight generated SVG terrain; network image URLs are not inserted into the map by that mode.
- Remote maps use the **original site** `https://thesealedheavens.pages.dev/img/rgn/{slug}.webp` (already WebP), and location shots use `/img/loc/{slug}.webp` only when a location is explicitly opened. The extension ZIP **does not bundle image bytes or claim to recompress the originals**. Individual slugs that cannot load fall back gracefully.

## Public lore context improvements

- A cached per-worldpack inverted index replaces 1,900+ per-turn title scans. The lookup is deterministic and only indexes `regions`, `locations`, `factions`, `npcs`, `worldLore`, `abilities`, and `itemTypes` categories. It never indexes `GM PRIVATE` lorebooks.
- Current location, then current region, precede query matches. Only the relevant excerpts, up to a conservative byte budget, are injected. Overlong source descriptions are excerpted rather than discarded.
- Field separators, newlines, and chat-role-like tokens in imported actor names are stripped before interpolation into the prompt. Quoted source text remains reference *data*, not engine directives.
- The latest official engine event is included as **history only** when its branch/revision match the current state. It is explicitly marked as already committed; it does not request repeat narration.
- The budget is estimated as `ceil(UTF8 bytes / 3)`, **not a model tokenizer or a billable token measurement**. The default remains 240 proxy units. No additional AI request is made for lore matching.

## Local benchmark

`npm run benchmark:lore` runs an identical 400-query mix against v0.4.2-style linear search and the new indexed search and writes `docs/LORE_LOOKUP_BENCHMARK_v0.5.json`. A measured run on the test environment:

- Old 400-lookups: **1353.55 ms**
- Indexed 400-lookups: **12.17 ms**
- Ratio: **111.2×** for this *specific local Node benchmark*, **not** 158× fewer LLM tokens or 158× end-to-end game speed.
- 50 query samples produced **0 ordering/selection mismatches**. Timings fluctuate across runs; this is an illustration of local lookup efficiency, not a fixed speed guarantee.
- 240-unit prompt cap: **237 proxy units**, including public excerpts from Amber Brew Village and Everspring Basin. This is a content-density gain, not an API cost reduction claim.

## Tests & regression

- `npm run verify` — type-check + Node tests + stress + reproducible world exports/index checking.
- `python3 scripts/smoke_atlas_browser.py` — Chromium 390 px map fixture, 23 interactions, SVG node-count stability.
- `python3 scripts/smoke_extension_inline.py` — browser with actual ESM source modules transpiled in-memory for a **mock SillyTavern host**, at 390 px and 1280 px. Verifies campaign creation, storage, real commands, public prompt injection and duplicate-interceptor guard. The inline harness substitutes Node-backed SHA-256 because the sandbox does not grant WebCrypto.subtle on `about:blank`; this is **not** the real host.
- `scripts/smoke_atlas_lightpanda.py` remains available with CDP runner; Lightpanda binary is **not installed here**. `smoke_extension_host.py` can be used in external environments where loopback navigation is permitted; this sandbox blocks loopback/file navigation.

## Important limitations

- **No automatic chat swipe/delete rollback** yet; manual branch fork/replay only.
- **No AI GM action interpretation** or autonomous world simulation yet. Manual combat/cultivation foundation only.
- **No verified original artwork compression ratio**: original image binaries could not be fetched from inside this sandbox, and online source images already use WebP. All runtime image fetching currently depends on connectivity and host WebView access.
- No real TauriTavern Android or Windows instance available for install, persistence, image loading, performance, or UI validation. **G0/M1 remain NOT PASS for full device acceptance**.
- No new GitHub repository is created by this build. Local source ZIP and Git bundle are generated separately.
