# Jianghu Engine 0.58.2-alpha.1 — authored events pilot

Development alpha for SillyTavern and TauriTavern. Back up the extension and campaign before installation. Extract MAIN_EXTENSION to the extension directory with manifest.json directly inside jianghu-engine; reload the host. Public lorebooks are optional and unchanged. MAIN_SOURCE and COMPLETE_RELEASE contain the private authored world; keep them owner-only. Native host and live model/provider acceptance were not performed.

## Play

Open Creator Tools → World Director → Enable authored events. Activation is branch-local, manual, and does not advance time or activate past scenes. Existing campaigns and dynamic opportunities are independent. The new feature does not grant money, items, relationship changes, quest progress, or NPC actions. Creator edits and existing Off/Review/Auto policies remain available; the five new controls are manual-only.

| Public opening | Location | Observation area | First eligible tick | Window (ticks) |
|---|---|---|---:|---:|
| Heaven's Wok | Spice Quarter | Festival Grounds | 250 | 48 |
| The Embassy of Claws | Spirit Beast Sanctuary | Beast Meadow | 600 | 64 |
| Still Water, Broken Sky | Pale Mirror Lake | Crystal Dock | 500 | 96 |

A successful time-advancing player gameplay command can start the local opening if eligible and the player is alive, not severely depleted or under the supported active combat/status restrictions. No new event is forced into the narrative. Travel to the observation area and choose Observe to record a firsthand opening. Observation costs one tick and must finish before the window expires. Dismiss ends the invitation without erasing its occurrence; ignoring an opening lets it expire. Each event opens at most once per branch. Pause stops new openings, not elapsed time, expiry, observations, or reading existing reports. Large time skips sample the committed endpoint, not every intermediate location. Thresholds and locations come from authored triggers; venue, windows, calm gate and observation cost are pilot engine design decisions.

World Clock has six atmospheric notches at ticks 150, 300, 500, 700, 900, 1200. It does not mechanically break the seals, change prices or start wars. Lotus Hearth suppresses the crisis hint in narrator context. Public news becomes available after the sum of travel ticks along the shortest eligible route of up to two existing expedition links, within a realm. No actual NPC courier is simulated. Read at the destination costs one tick, once per event and destination. A report is not a new firsthand observation. A read can occur even if the opening was dismissed or expired. Public projections and bounded narrator context do not include full source story beats or quest effects. No additional AI call.

Two Mortal Realm examples use real starts: A Seat at the Table and Beast Heart Rising. Pale Mirror Lake tests use a synthetic Earth Realm checkpoint; no complete ascension path was certified. Expedition travel must be enabled separately and satisfy its existing gates.

## Reproduce

Use Node >=20, pinned TypeScript dependencies, Python 3 and Playwright Chromium for the offline UI fixture. See evidence archive for commands, versions, exit codes and scope.

```sh
npm ci
npm run verify:authored-events:catalog
npm run test:authored-events
npm run test:authored-events:browser
npm run test:authored-events:stress
JIANGHU_BASELINE_0581=/path/to/0.58.1/jianghu-engine npm run verify:authored-events:upgrade
node --test --test-concurrency=4 tests/*.test.js
npm run typecheck
python3 scripts/package_main_release.py /path/to/output
```

The source must have the original private worldpack/New World.json for catalog verification and packaging. Save V1/V2 identifiers unchanged; restore a backup from before activation to downgrade. Runtime history is verified through semantic replay, not by structural snapshot validation alone. Offline Chromium uses actual Node repository operations, not native host APIs. Three public opening pilots out of 91 authored events, not full narrative arcs. No source scripts, authored completion effects, new quest resolution, autonomous remote event generation, NPC information diffusion or cross-realm news are implemented here.
