# World journeys V1: evidence chapters and regional expeditions

> **Historical chapter snapshot:** The eight-chapter list and limits below describe the initial V1 journal. The current opt-in Journey catalog has 15 chapters (6 preparation-only and 9 bounded receipt-backed); it preserves the same single-state/replay authority and does not establish full source-story parity. See the [Gate 1 report](GATE1_VERIFIED_FOUNDATION_2026-12-08.md) and canonical [handoff](../plans/jianghu-sealed-heaven-handoff.md).

## Scope

This addition makes exploration and a journal of eight playable chapters available through explicit player activation. It preserves the behavior of a campaign that does not enable either feature. All numerical terms in this document are Jianghu gameplay policy, not a claim about formulas or roads authored in `New World.json`.

Regional Expeditions V1 remains the 25-location policy documented here. The separate [Public-world Expeditions V2](WORLD_EXPEDITIONS_V2.md) adds all 346 initially known locations in three independent realm networks, including simple locations without areas. Enabling V2 does not rewrite V1 routes or old receipts.

The journal has **two verified mechanical outcomes** and **six preparation chapters** tied to public source quest identities. The preparation chapters do not resolve the corresponding authored stories. Finishing a study exercise does not produce a wine, harvest a crop, forge a blade, win an examination, or settle the auction conspiracy.

This boundary follows the source's actual data shape: all 129 quest triggers include a freeform `story` condition; 140 quest completion conditions are `story` and 48 depend on narrative-event completion. The 91 narrative event beat descriptions are strings. This module does not execute prose or treat a matching sentence as proof. It instead watches the existing kernel's committed actions and state changes.

## Journey chapters

| Chapter ID | Public source quest | Ordered mechanical evidence | Scope |
|---|---|---|---|
| `academy-first-lesson` | The First Lesson | Finish the existing First Lesson after accepting the chapter | Verified existing chapter |
| `foundation-breakthrough` | Breakthrough - Foundation Establishment | Successfully change from Qi Condensation to Foundation Establishment through `BREAKTHROUGH` | Verified realm outcome |
| `brewing-preparation` | Spirit Brewing - The First Ferment | Meet/approach Brew Sister Yoon; survey the Brew House; practice Spirit Brewing twice | Preparation; fermentation is unresolved |
| `farming-preparation` | Spirit Farming - The First Harvest | Meet/approach Grain Master Bo-Ri; survey Main Field; practice Spirit Farming twice | Preparation; planting and harvest are unresolved |
| `forge-preparation` | Crafting - The First Blade | Meet/approach Forge Master Yun; survey Main Forge; practice Blacksmithing twice | Preparation; no blade is created |
| `alchemy-apprenticeship` | The Master Alchemist's Trial | Gather two Spirit Herb Bundles; craft one Healing Qi Pill using the existing local recipe | Preparation; the authored trial pill is not produced |
| `merchant-fieldwork` | The Merchant's Gambit | Survey Merchant Row; practice Commerce twice; survey Underground Auction | Preparation; no trade or political outcome is inferred |
| `imperial-study` | The Imperial Examination | Practice Imperial Law twice; practice Bureaucracy twice; survey Vermilion Square | Preparation; no exam result or rank is awarded |

Training uses the existing learning and training system. A character must know the specified skill and satisfy that system's ordinary requirements. The alchemy chapter requires living-world production, Alchemy practice level 1, an equipped Alchemy Cauldron, the existing gathering/crafting locations, and enough Qi. The journal does not bypass any prerequisite.

### Commands and progression

- `JOURNEY_QUESTS_ENABLE {}` activates the journal with no resource grant or tick cost.
- `JOURNEY_QUEST_ACCEPT {questId}` accepts a chapter in its required location; this consumes one tick. The academy chapter additionally requires the White Jade Initiate source start. The foundation chapter requires Qi Condensation.
- Existing actions, including `MEET_NPC`, `SOCIAL_APPROACH`, training, production, breakthrough and First Lesson, produce evidence. `EXPEDITION_SURVEY` supplies the survey evidence.
- `JOURNEY_QUEST_CLAIM {questId}` files one completion receipt, consuming one tick. It grants no additional items, currency, traits or XP.

Only actions committed **after acceptance**, in the documented objective order, count. Training before meeting a teacher or before surveying the required site does not retroactively satisfy a later objective. An objective requiring two sessions requires two distinct committed training actions. A failed breakthrough, an observation note, an AI narration, or a player-attested story resolution does not satisfy the verified outcome.

The journal stores acceptance, bounded evidence and a single completion/claim receipt. It never changes `sourceSystems.tracked`, `canonicalQuest`, `firstLesson`, `narrativeAdjudication`, or the source narrative event state. Existing systems remain authoritative for their own effects.

## Regional expeditions

V1 includes **25 named entry points** and **55 undirected itinerary links**. Every endpoint is a source-known Mortal Realm location with a mapped entry area. The permitted locations comprise the 16 existing transit hubs, White Jade Academy, Eternal Forge Mountain, Imperial Bath House, Heavenly Tournament Grounds, Scarlet Dragon Arena, Pavilion of Contested Bets, Spirit Grain Farmlands, and the two seclusion locations below.

Three kinds of link are used:

1. **Existing hub itineraries:** a frozen copy of the 18 hub connections available in `0.40.0-rc.1`. Expedition time is three times the original paid-transit duration.
2. **Regional itineraries:** up to three nearest neighbors chosen for each endpoint, in the same region and realm, no farther than 40 source-map coordinate units. Links are bidirectional. Duration is `8 + 2 × ceil(coordinate distance)` ticks. These numbers define an expedition abstraction; they do not establish the physical length of a canon road. Distance ordering and the integer ceiling avoid a dependency on platform-specific transcendental rounding.
3. **Two configured border itineraries:** Spirit Herb Market ↔ Stillwind Seclusion Cave, and Moonveil Teahouse ↔ Jade Vein Seclusion. Each consumes 96 ticks. Both remain within the Mortal Realm. No other pair of regions is traversable simply because it exists in the atlas.

No journey requires a fare or Qi. Movement still requires the departure entry area, a living actor, and no active immobilization. Arrival is at the configured entry area; internal movement follows the unchanged directed paths from the source. The expedition feature does not reveal hidden geography, grant membership or audience rights, change NPC location data, or spawn enemies and loot.

### Verified itinerary examples

These totals cover expedition edges only; local `MOVE_AREA` actions add their ordinary time:

| Destination from Amber Brew Village | Itinerary | Expedition ticks |
|---|---|---:|
| White Jade Academy | Spirit Herb Market → Celestial Pill Tower → White Jade Academy | 92 |
| Stillwind Seclusion Cave | Spirit Herb Market → Stillwind Seclusion Cave | 132 |
| Jade Vein Seclusion | Spirit Herb Market → Cloud Bridge Pavilion → Moonveil Teahouse → Jade Vein Seclusion | 180 |
| Eternal Forge Mountain | Spirit Herb Market → Cloud Bridge Pavilion → Eternal Forge Mountain | 134 |

At Stillwind Seclusion Cave, follow the source area paths from `entrance` to `meditation-chamber`. At Jade Vein Seclusion, follow the source paths from `river-entrance` to `flowing-chamber`. The feature therefore supplies a real return route to the academy and real routes to cultivation sites without changing the historical one-time `CHARACTER_DEPART` rule.

### Commands and surveys

- `EXPEDITION_ENABLE {}` records the origin and activates the policy. It can be enabled at any mapped area of a supported location.
- `EXPEDITION_TRAVEL {toLocation}` traverses one available adjacent itinerary from the configured entry area. It does not accept arbitrary global destinations, caller-provided cost, duration, or arrival area.
- `EXPEDITION_SURVEY {}` records a four-tick field observation at the current mapped area. Repeating a survey in the same area requires an eight-tick interval after its previous completion. It grants no item, XP, secret, or story resolution.

The immutable graph is indexed once, by unordered endpoint pair and location. Action preview is a lookup over this bounded graph. `planExpedition(from,to)` is a read-only shortest-duration planner; it never moves an actor or bypasses a departure check.

## State and integration contracts

`journeyQuests` has format `jianghu-journey-quests-v1`, policy `committed-evidence-chapters-v1`, source/map hashes, activation revision/tick, and up to eight chapter records. Objective evidence is bounded by the fixed definitions; every evidence record contains objective ID, command kind, revision, and logical tick. Values must be safe integers and chronologically consistent. Current training, production, contacts, surveys and verified lesson records must support the retained evidence.

`exploration` has format `jianghu-local-expeditions-v1`, policy `public-entry-regional-network-v1`, source/map hashes, origin, bounded trip totals, one most-recent trip, visits and survey records. The aggregate travel/survey durations and action counts must fit inside the time and revision span since activation. The latest of paid transit, walking and expedition arrival controls the actor's location. Old trip receipts stay intact.

Both modules reject unexpected payload fields and unreviewed model authority. Activation remains manual. Chapter acceptance/filing and expedition travel/survey additionally allow the explicit reviewed V3 contract; V2, raw model origins, and a manual command carrying `gmSchema` are rejected. Direct apply helpers re-run preview and compare the entire gate before mutation; caller-owned gates and command payloads are never stored by reference. The kernel must run the journey advancement hook after the authoritative action's state changes and before its final state assertion. It must opt all commands and states with these ledgers into semantic replay so a recomputed event hash does not make a forged chapter or expedition legitimate.

No ledger is implicitly added to old saves. Historical rules, command payloads and world data remain valid. Future changes to the graph or objective semantics require a new policy/version; the V1 input list is frozen rather than importing a mutable future transit graph.

## Player controls

Open **Progression & journeys** from the extension navigation. Five separate enable buttons at the top activate RPG progression, the additional skill curriculum, ability effects, journey chapters, and expeditions. The recovery and immortal cultivation cards each have their own explicit activation, subject to their prerequisites. Opening the panel and selecting an option never change game state. Each command shows its cost or a reason it is unavailable, and every click rechecks the authoritative kernel preview.

The expedition destination and area selectors show a complete itinerary and a button for its next movement edge. Traveling is still a sequence of explicit local movement and expedition actions. The cave and awakening controls use the same planner to reach the exact meditation chamber or mentor area. They do not teleport the character.

Each journey chapter displays its scope, ordered objective counts, acceptance or filing action, and a suggested next action. Preparing a chapter can therefore lead to an actual NPC meeting, area survey, skill lesson or practice session. The original **Your adventure** panel still handles the detailed First Lesson sequence. Production prerequisites stay visible: the practice-pill chapter requires an owned Alchemy Cauldron, which current acquisition rules supply through Alchemy chosen at character creation.

The other cards expose Willpower, trait choices, mortal awakening, seclusion depth, additional skill study/practice, ability learning and target selection. Unsupported components remain described as limits in the ability card. Recovery includes a mapped shelter selector, navigation, full rest and stone consumption. Immortal cultivation displays its current stage, exact next-stage thresholds and costs, and the HP/meridian consequences of a failed major breakthrough. It does not open before the existing mortal path reaches Dao Seeking Peak.

**World work and wages** adds an explicitly enabled funding path in each of the three world realms. After activating the public navigator and NPC network, choose the local request, follow the route, meet its issuer, accept, work 32 or 128 ticks, and collect the resulting 4 or 16 Spirit Stones. Each step is a separate command. Work creates a pending payment; only collection credits the wallet and closes the request. The UI displays the time, payout, zero up-front/Qi cost and local engine-policy scope, then disables duplicate collection. The old day-labor jobs and journey chapter receipts keep their existing rules. See [Public-world Expeditions V2](WORLD_EXPEDITIONS_V2.md#earning-funds-within-each-realm) for the three public issuers and realm coverage.

Controls lock during host generation or an in-flight action. Campaign and revision stamps prevent a stale control from dispatching into a newly selected chat; the controller never writes directly to a state object.

## Validation

Run:

```sh
node --test tests/exploration-v1.test.js tests/journey-quests-v1.test.js

# Uses an installed Chromium executable; JH_CHROMIUM can select its path.
python tests/rpg-adventure-ui.py
```

The tests cover exact source mappings, graph reachability, academy/cave round trips, local departure checks, mixed paid/walk/expedition histories, finite counters, cooldowns, ordered chapter evidence, all eight chapter flows, real gathering/crafting inputs, failed and successful breakthrough, First Lesson integration, once-only receipts, no duplicate rewards, forged-gate rollback, semantically forged events, save V1/V2, repository command deduplication, replay and forks before activation/acceptance.

The Node tests are kernel/repository tests. The Python smoke uses the full extension entry point, real DOM controls and a mock SillyTavern host in Chromium at 390px and 1280px. It exercises explicit activation, paid learning, an ordered preparation chapter, ability learning/use, stone consumption, full rest, the immortal-path admission gate, academy return, cave seclusion, surveys, host-generation locks, reload/replay, stale scope, double-click suppression, escaped character text and read-only rendering. This does not substitute for native host applications, real providers or physical devices. The UI smoke does not reach the high-level immortal substages; their mechanics require separate cultivation tests.
