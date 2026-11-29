# Public-world expeditions V2

## Implemented scope

The new **Public-world navigator** makes every initially known source location reachable from the other public locations in its current world realm. It is an explicit opt-in system alongside the existing 25-location Regional Expeditions V1. It does not rewrite V1 itineraries, durations, receipts, or historical saves.

| World realm | Public locations | Locations with mapped areas | Simple locations without areas | Itinerary links |
|---|---:|---:|---:|---:|
| Mortal Realm | 141 | 87 | 54 | 257 |
| Earth Realm | 102 | 48 | 54 | 187 |
| Heaven Realm | 103 | 53 | 50 | 188 |
| **Total** | **346** | **188** | **158** | **632** |

The source contains 354 locations. The eight locations that are not initially known are excluded from this network, its destination controls and exported map metadata. No command in this module discovers one.

These are **engine itinerary rules based on the source map**. The source has coordinates, region membership and directed paths within locations, but has no structured graph of roads between locations. The implementation therefore does not claim that its itinerary links are canonical roads, that map knowledge confers faction admission, or that traveling resolves a story objective.

## Geometry and frozen network

The source uses region-local location coordinates. Combining those small offsets directly across different regions produces incorrect distances. V2 uses the source's 100-unit region scale:

```text
mapX = region.x × 100 + location.x
mapY = positiveModulo(region.y, 4) × 100 + location.y
```

Each world realm is processed separately. The compiler takes the union of each location's three nearest neighbors, using squared integer distance and a stable name tie-break. It then adds the shortest remaining links needed to connect components, using a minimum spanning procedure. Only two supplementary links are needed across the three maps; no cross-realm edge is produced.

An edge costs `8 + 2 × ceil(map distance)` logical ticks, with no fare or Qi cost. Integer arithmetic determines the distance ceiling. Current edges cost at most 168 ticks. These numbers are local gameplay policy, not source-authored road distances or travel durations. Other enabled systems can react to elapsed time under their own rules.

The 346 endpoint records and 632 links are compiled into frozen modules. Runtime imports do not repeat the pairwise distance calculation or minimum spanning algorithm. A network SHA-256 binds the locations, entry areas, links and all numerical terms. Changing any of these rules requires a new policy/version.

## Arrival areas and simple locations

Every mapped endpoint has a reviewed arrival/departure area that exists in the source. Entrances, approaches, docks, markets, courtyards and similar exterior or common areas are preferred where available. This is an explicit engine arrival choice: the source itself does not supply an entry-area field. It is not a new membership, invitation, audience or access receipt.

All 188 public area graphs are strongly connected. After arrival, `MOVE_AREA` continues to follow the original directed source paths. A traveler must reach the selected departure area before leaving through V2.

The remaining 158 public locations have no authored subareas. Their endpoint uses `entryArea: null`; arrival removes `actor.areaId`. Surveys store `area: null`, and departure requires no fabricated gate, plaza or room. The UI displays **Whole location · no authored subareas**. This permits additional character starts at simple locations to leave through the public navigator without inventing geography.

## Cross-realm boundaries

The location's world realm controls the itinerary network. The character's cultivation rank and their geographical realm are separate facts. Raising cultivation to Earth Immortal or beyond does not move a character to the Earth Realm.

The public realm descriptions discuss mortal ascent through the Trial of Ascension at the Gorge of Rebirth, exceptional admissions, transcendence and regulated descent. Boundary Waystation additionally describes suppressed corridors for mortal visitors, but supplies no paired destination or structured admission rule. Boundary Temple is an observation station, not an authored counterpart to that waystation. Trial Gateway calls for a personalized trial based on foundation, dao heart and karmic weight; The Tribulation Gate channels one phase of that trial. The Shattered Gate is explicitly a ruined portal.

Those descriptions do not provide executable crossing receipts or complete mechanical conditions. Connecting similarly named gates or nearby region coordinates would invent a transition. This module exposes the admission boundary as guidance and returns `WORLD_EXPEDITION_REALM_CROSSING_UNSUPPORTED` for every cross-realm travel request.

The same-realm networks are complete for a character whose starting checkpoint is already in that realm. The module creates no portal, trial completion, invitation or descent command. The test fixtures that begin directly in higher realms test movement there; they are not evidence of an earned mortal ascent.

## Commands and state

- `WORLD_EXPEDITION_ENABLE {}` activates the current public realm network. It is manual-only, uses zero ticks and grants no resources.
- `WORLD_EXPEDITION_TRAVEL {toLocation}` traverses exactly one adjacent itinerary edge. It checks current position, departure area, realm, health, movement restraints and bounded counters. A distant destination must be reached through the planner's successive edges.
- `WORLD_EXPEDITION_SURVEY {}` records a four-tick public observation. The same location/area requires an eight-tick interval after its previous survey completion. It creates no loot, XP, secret or authored story resolution.

Travel and survey may also be committed through the explicit reviewed V3 command contract. Extra payload fields, caller-supplied arrival areas, costs, durations, raw model authority and forged apply gates are rejected.

The ledger is `worldExploration`, format `jianghu-world-expeditions-v2`, policy `public-continuous-map-network-v1`. It records source/map/network hashes, origin and world realm, activation revision/tick, bounded trips and travel duration, the latest trip, visits and survey evidence. It has no effect until enabled.

Paid transit, walking, V1 expeditions and V2 expeditions retain independent receipts. The latest actual arrival controls current location, and equal arrival timestamps across independent movement receipts are invalid. The one-time character departure is unavailable after V2 travel has been used. Semantic replay covers the new ledger and commands, including rehashed event-tampering attempts.

V2 surveys can satisfy an accepted journey chapter's matching survey objective. The evidence identifies `WORLD_EXPEDITION_SURVEY` and must be supported by the V2 survey ledger. Historical V1 survey evidence continues to use its original ledger.

## Player controls

Open **Progression & journeys → Public-world navigator** and explicitly enable the system. The destination list contains only public locations in the current realm. Select a destination and, when present, a mapped goal area. Each click performs the next local movement or itinerary edge. The other-realm selector explains why crossing is unavailable and does not issue movement.

When V2 is enabled, the shared route helper also uses it for chapter objectives, awakening mentors, recovery shelters and public seclusion caves in the current realm. The older navigator remains available, and old campaigns that do not enable V2 keep their prior behavior.

The neighboring **Story mode guidance** selector exposes all 12 source game-mode profiles. These selections guide narration and intent; they apply no numeric difficulty, automatic loot, spawn or reward policy.

The public navigator also offers the separate **expanded public NPC network** activation. Its own module upgrades contact capacity and allows the existing scene controls to address public residents of simple locations. Enabling it preserves existing contacts and creates no acquaintance, friendship, reward or combat actor automatically.

## Earning funds within each realm

The separate **World work and wages** card provides repeatable paid work in each world realm. It requires public-world expeditions and the expanded NPC network, then its own explicit activation. This closes the funding path for Earth and Heaven characters without requiring an unsupported inter-realm crossing. NPC identities and locations come from the public source; the work requests, rates and receipts are versioned engine policy, not canonical employer promises or authored quest outcomes.

| World realm | Work issuer | Public location | Authored base area |
|---|---|---|---|
| Mortal Realm | Brew Sister Yoon | Amber Brew Village | Brew House |
| Earth Realm | Dockmaster Pil-Du | Stillwater Port | Reflection Dock |
| Heaven Realm | Godfall Merchant Chae | The Godfall Market | Market Floor |

Choose the request in the current realm, follow its route, and meet its issuer. The route targets the NPC's current simulated area. Acceptance, working and collection each require that the issuer has been met and is currently nearby. These are separate clicks; route planning and selecting a request do not accept it or pay wages.

Activation and acceptance take zero ticks and charge no fee. A 32-tick shift earns **4 Spirit Stones**; a 128-tick shift earns **16 Spirit Stones**. A shift consumes no Qi or materials but requires a living, mobile character. Earned wages remain pending until **Collect wages**, which takes zero ticks, credits the wallet once and closes the request. The payment button is disabled after collection. The player can accept another request to repeat the cycle. Ordinary waiting, travel, meetings and activation do not generate wages. Work grants no story completion, trust, loot or faction rights.

The work ledger stores aggregate work/collection counters, the current request and its pending payment, and the latest payment receipt. Semantic replay proves the individual wage transitions. See the World Work module and tests for its authority, chronology and numeric limits; the world travel ledger remains independent.

## Verification

```sh
node scripts/compile-world-expedition.mjs --check
node --test tests/world-exploration-v2.test.js
JH_CHROMIUM=/path/to/chromium python tests/rpg-adventure-ui.py
```

The compiler check independently reproduces the frozen nearest-neighbor/spanning graph and validates the endpoint set against public source geography. The Node suite validates every mapped entry area and source path, visits and surveys all 346 public locations across three independent realm starting fixtures, exercises all 158 simple arrivals, and checks mixed movement histories, costs, authority, cooldowns, hidden-target rejection, realm rejection, rollback, replay, import/export, forks and deduplication.

A separate integration case creates all 22 additional source openings without subareas through `CHARACTER_CREATE_V2`, plus representative higher-realm openings. It activates the public navigator, leaves each origin through a legal adjacent itinerary, and verifies replay from the original genesis. No character position is patched in that case. This proves source-start escape and same-realm movement, while leaving cross-realm ascent outside the implemented travel scope.

The Chromium smoke uses the complete extension with a mock host at 390px and 1280px. It checks public destination availability, a simple-location journey and return, null-area surveys, an NPC meeting at Cloud Recess Tavern, admission guidance, mode selection and replay alongside the other RPG controls. A fresh campaign also follows the work card's route, meets its issuer, completes both 32- and 128-tick shifts, verifies no automatic wallet credit, explicitly collects 20 earned stones across two receipts, verifies duplicate collection is disabled, and reloads/replays that history. This is separate from native-host, provider and physical-device acceptance.
