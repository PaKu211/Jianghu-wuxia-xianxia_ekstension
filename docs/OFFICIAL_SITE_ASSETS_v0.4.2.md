# Official The Sealed Heavens art integration — v0.4.2-alpha.5

Live website: https://thesealedheavens.pages.dev/#/map

## Verified URLs and design
- Region art URL pattern: `https://thesealedheavens.pages.dev/img/rgn/{slug}.webp`.
- Directly inspected examples: `/img/rgn/central-plains.webp`, `/img/rgn/azure-pinnacle-range.webp`, `/img/rgn/everspring-basin.webp`, `/img/rgn/jade-river-basin.webp`.
- Location art pattern: `/img/loc/{slug}.webp`, verified example `/img/loc/jade-river-crossing.webp`.
- Live inspection reported 800x800 pixel region images. These are already WebP assets, and should not be re-encoded without a measurable size benefit.

## Runtime implementation
- `official-site-assets.js` resolves official-site artwork URLs **only for public names** found in the existing public image manifest.
- The map prefers a locally bundled optimized asset; otherwise it requests the official site's WebP artwork for each of the 16 tiles in the selected realm.
- A location shot is requested only on explicit selection.
- If remote images are unavailable, the existing SVG terrain fallback remains visible.
- This is **remote lazy loading**, not a local bundled image optimization. The release ZIP does not include the original image bytes; the user must have internet connectivity and the host must permit image loads.
- No URL for undiscovered locations is emitted by this module. Other undiscovered state must continue to be gated separately.

## Remaining limitations
- The runtime still has no locally cached copies of the 48 original images. No truthful before/after byte-size compression benchmark on original artwork can be reported.
- Not every individual region/location slug has been verified through an independent HTTP image response; invalid slugs fall back to generated terrain.
- Real TauriTavern Android image network permissions and performance are not verified.
- Website artwork is third-party hosted; check reuse/distribution permissions before redistributing local copies.

## Release update
- The public `worldpack/image-assets.json` now includes the 48 exact Codex region image URLs, listed in `worldpack/codex-region-urls.json` (full inventory). The map uses `regionImageUrl()` with an HTTPS host/path allowlist and local-image preference.
- Chromium smoke and Node verification were run on the updated build. Browser smoke fixture uses a local test manifest; it does not verify remote image downloads.
