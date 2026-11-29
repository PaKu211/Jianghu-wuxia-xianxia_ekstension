# Authored map images and file-size optimization — v0.4.1-alpha.4

## Facts from `worldpack/New World.json`

- `regions[NAME].images.map.imageUrl`: **48** authored map PNG image **paths**.
- `locations[NAME].images.establishingShot.imageUrl`: **354** authored establishing-shot image **paths**, of which **346** are initially known.
- Example: `regions["Central Plains"].images.map.imageUrl` = `uploads/70917802/72920879-63bb-40c9-bec2-e2de7f1bd70b.png`.
- **Important**: These are *relative storage keys*; the exported JSON does **not** contain their HTTPS origin. Do not infer `https://thesealedheavens.pages.dev/` as the origin. Its root app may return HTML for a missing image URL.
- The original image bytes are **not embedded in the JSON**, so their actual dimensions and file-size savings cannot be known without downloading the image files.
- Crops in this JSON have `focus: {x:50,y:50}`, `zoom:100`, so default center crops preserve author choices.

## Implemented

1. `scripts/optimize_world_images.py` reads exactly the authored images; optional `--base-url` **requires verified HTTPS origin**; alternatively use local originals in `original-images/uploads/...`.
2. WebP optimization uses Pillow, preserves **pixel dimensions exactly** (no downscaling), does not flatten transparency, and keeps the smaller original bytes if WebP isn't beneficial. Outputs SHA-256 and per-asset size before/after.
3. `worldpack/image-assets.json` contains **48 region entries and 346 public location entries**. Hidden locations are not indexed; source paths alone are *not* treated as working HTTP URLs.
4. `src/ui/map.js` draws each locally bundled original region map image in its corresponding 4×4 tile, with lightweight decorative terrain as offline fallback; 16 images per selected realm, not all 48 at once.
5. An authored location shot is lazy-rendered *only* when that location is selected, limiting data/memory use.
6. The runtime ZIP packages only optimized image binaries actually present under `worldpack/images/`, never full `New World.json` or the GM secrets.

## To populate optimized images

Install Python Pillow if not already present: `python -m pip install Pillow`

**Option A: images already downloaded from the Voyage world**

Place each original under the same relative path as the JSON:

```text
jianghu-engine/original-images/uploads/70917802/72920879-63bb-40c9-bec2-e2de7f1bd70b.png
```

Then run:

```bash
python3 scripts/optimize_world_images.py --category regions --quality 82
python3 scripts/optimize_world_images.py --category all --quality 82
python3 scripts/package_release.py
```

**Option B: verified HTTPS asset base**

```bash
python3 scripts/optimize_world_images.py --category regions --base-url 'https://VERIFIED-IMAGE-HOST/PREFIX/' --quality 82
```

The prefix must be confirmed by a real `200 image/png` response for one JSON relative path. Do not use an assumed host; a web app's SPA fallback can return HTML with status 200 for missing image resources. Base URL is never hardcoded into the runtime extension.

The same native dimensions are verified after re-encoding. SVG tiles use an art image at 240 × 240 *atlas CSS/SVG units*, which is display sizing, **not a resized saved file**.

## Test evidence

- **85/85** Node tests pass including image-reference integrity and hidden-location privacy.
- **13/13** rendered Chromium atlas smoke assertions pass after updating the browser test fixture to provide the new image-manifest API.
- A deliberately **synthetic** 1520×980 PNG fixture compressed from 52,506 to 9,776 bytes (**81.38% smaller**), and re-opening the optimized asset verified unchanged 1520×980 dimensions. This benchmark **cannot predict savings on actual authored art**.
- Current runtime image manifest: **0 local original image binaries included**, because a verified remote origin or original image files have not been obtained. The compressed image pipeline and image-aware atlas code are complete, but **actual original images are not yet embedded**. The atlas remains usable through its fallback.
- TauriTavern Android real-device validation and Lightpanda engine execution are NOT RUN.
