# M9.1/M9.2 — Reviewed RPG integration and bounded transit

Candidate 0.30.0-alpha.34, baseline 0.29.0-alpha.33. Preserve legacy command semantics, source world bytes and campaign formats. This is not a stable 1.0 or full source parity.

## M9.1 — GM v2
The legacy seven actions retain their schema. A separate exact-field schema provides 15 additional reviewed actions, plus transit in M9.2 (23 total). The trusted UI obtains explicit player approval; `gmSchema:2` is provenance, not authentication. No raw AI mutation, administrative grants, arbitrary pricing, mode activation or automatic generation. The candidate rederives the command and preview before dispatch; stale or altered review is rejected. Deterministic local commands bypass model calls. Host AI uses active connection with bounded public context, no additional API key. Latest-message review is explicit, not auto interception. Existing save formats and legacy replay remain supported.

## M9.2 — Public transit
Seven public Mortal Realm hubs with validated authored entry areas. Connections, fares and journey duration are local design policy, NOT canon roads or distances. Departure requires the hub's entry area and funds. Arrival updates only player location, area, logical clock and wallet; remote NPCs are not teleported. The optional journal records map binding, trips, cumulative fare and last arrival. Semantic replay checks travel. The Atlas and local command `pergi ke Spirit Herb Market` both use review/confirmation. No extra AI call for explicit supported routes. No cross-realm routes, encounters, fast travel to unknown areas, dynamic fares or autonomous NPC travel added.

| Link (both directions) | Ticks | Spirit Stones |
|---|---:|---:|
| Amber Brew Village / Spirit Herb Market |12|10|
| Amber Brew Village / Verdant Exchange |8|5|
| Spirit Herb Market / Heavenly Market City |16|15|
| Spirit Herb Market / Cloud Bridge Pavilion |8|5|
| Cloud Bridge Pavilion / Wayfarer's Rest Inn |12|10|
| Heavenly Market City / Lantern Night Market |4|2|
| Heavenly Market City / Wayfarer's Rest Inn |12|10|

## Verification
`npm test` (legacy + M91/M92); `npm run test:m92:stress`; `npm run test:m91:chromium`; `npm run test:m92:chromium`; `npm run verify` for historical stress and generators. Browser mocks are not native host evidence. Upgrade probe takes predecessor source directory as argument. Public package excludes raw source and private lore.

## Remaining stable release gates
Native ST/TT/provider and low-resource long campaigns require actual host/device. Gameplay backlog: NPC autonomous task completion and persistent consequences, relationship stages, faction politics, quest objective/reward/trigger execution, more travel routes and realms, crafting/loot/earning and equipment acquisition, cultivation power/level reconciliation, broader skill/ability/item mapping, divine attunement and exceptional victory. No automatic completion by changing version number.
