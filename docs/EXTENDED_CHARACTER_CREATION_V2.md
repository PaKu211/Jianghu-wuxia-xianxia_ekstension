# Extended character creation V2

## Contract and source scope

The new explicit `CHARACTER_CREATE_V2` command opens the remaining **71 authored starting situations**. The original **23** `CHARACTER_CREATE` presets and historical `SOURCE_ATTACH` keep their existing payloads and behavior. Together the two creation paths cover all **94** names in the pinned public registry.

Source SHA-256: `c5990bafbc0f76fedc5594219d5c7dbe612f011f4d07cecb6d9e16b45b6e0072`.

An opening commits the authored location, the selected compatible cultivation realm, exact source starting item and ability grants, the player-selected permitted traits and skills, an immutable origin receipt, and an explicit RPG genesis policy. It records the source's starting quest references and party associations. Those references do not claim that every referenced quest has a complete mechanical adapter or that a named companion has combat statistics.

The opening selection and numerical policy are visible before creation. All revisions after creation use ordinary commands, exact resource costs, deterministic dice where required, replay, and persistence.

## Inputs and immutable receipts

`planExtendedCharacterCreation(input)` accepts exactly:

`{ version: 2, storyStart, displayName, traits, skills, attributes, locationId, areaId, realmId }`.

- `realmId` must be one of the audited opening's `realmOptions` and must be its sole selected cultivation-realm trait.
- `areaId` is an exact authored area string, or **null** for a location without area definitions. Missing, empty and invented areas are rejected.
- Six attributes each start at 8, spend exactly 28 additional points, and cap at 16 during creation: total 76. This is the existing source allocation policy.
- At most three initial skills are selected under the explicit local creation policy. All source category caps, exclusions and duplicate restrictions still apply to traits.
- The manual player creates at revision 0 / tick 0. The resulting campaign is revision 1 / tick 0. AI proposals cannot create characters.

`characterStart` uses `jianghu-character-start-v2` with policy `jianghu-extended-creation-v1`. It includes source/index/map hashes, identity and original placement, selected origin realm, opening quest references, party associations, declared source level labels, earned starting level 1, and the initial-condition policy. `sourceSystems.originV2` holds the separately validated origin proof under `jianghu-source-starts-v2`.

The original trait selections and origin remain unchanged after travel, awakening or advancement. Each later state is checked against that origin and semantic replay proves the actual command history. An origin proof without its matching character receipt is invalid.

## Placement audit

| Added opening placement | Count | Creation behavior |
| --- | ---: | --- |
| One exact source area | 38 | Use that exact area. |
| Source omits area; location defines public areas | 11 | Require the player to choose one of the authored area names. |
| Source defines a simple location without areas | 22 | Require null and remove actor.areaId. |

All 71 added locations are authored and initially public. World expedition V2 provides movement from these mapped or simple locations. A cultivation realm never teleports the character to a different world realm.

The 11 explicit area choices are: Array Breaker; Fish and Fire; Fortune's Mouth; Hermit of the Spirit Depths; Moonrise Brew; Mortal Roots; Strings of the Forgotten; The Book of Nine Names; The Ghost Lantern; The Talisman That Screamed; The Ward and the Blade.

## Realm and level policy

The source's advertised cultivation bracket supplies the default realm unless explicit opening prose contradicts that bracket. Advanced openings start at **Early** within that realm as a declared local policy. Source level ranges remain metadata; they do not become fabricated skill sessions, earned XP, prior breakthroughs or spent resources. Earned character progression starts at level 1. The two added ordinary-person starts explicitly require level 1 in their source guidance and match that requirement.

| Opening exception | Audited decision |
| --- | --- |
| Imperial Vanguard | Uncultivated despite the Qi Condensation difficulty bracket: the actual opening describes a mortal soldier with no Qi. Imperial Service, Mortal Frame and Mortal Spirit Root are visible editable suggestions; the selected Imperial Service trait supplies its exact Formation Spear grant. |
| Siege Engineer | Uncultivated despite the Foundation difficulty bracket: the actual opening specifies a non-cultivator engineer. |
| Three Shadows at Dusk | Player chooses Earth Immortal, Celestial Foundation or Saint Transformation, matching the source guidance. The association with Dam Ho-Yeon is recorded; no missing HP, Qi or attack statistics are invented. |
| The Verdict Tree | Earth Immortal according to the source's actual opening guidance. |
| Ghost Market Business; The Whispering Pact | Core Formation is the supported minimum of the advertised Core Formation+ bracket. |
| An Ordinary Morning; The Ferryman's Helper | Uncultivated, Broken Spirit Root, Uncultivated Born and Mortal Frame are required; current and maximum Qi are zero. |

Selected higher-realm traits may satisfy their source unlock chain through the narrow origin proof. Ancestor realm names are validation permissions only: their stat bonuses, items and abilities are never additionally granted. No structured ability prerequisite currently requires one of those ancestor realm traits, so the runtime ability profile still exposes the current effective realm only.

## Initial resources and conditions

Maximum Vitality is base 100 plus selected source Vitality modifiers, minimum 1. Maximum Qi is base 100 plus selected source Qi modifiers, minimum 0, and exactly 0 while Uncultivated. Maximum Willpower is base 60 plus selected source modifiers; initial Willpower is min(40, capacity). These are the existing versioned RPG capacities, initialized once at genesis.

The ordinary condition starts with full HP/Qi and meridian integrity 80. Several openings expressly describe injuries or an empty reserve. Their exact numerical translation is local creation policy:

| Condition | Authored openings | HP | Qi | Meridian |
| --- | --- | --- | --- | --- |
| Wounded | Broken Out of Bloodhollow | floor(maxHP / 2), at least 1 | floor(maxQi / 4) | 50 |
| Qi empty | Reborn in the Gorge | Full | 0 | 80 |
| Poisoned opening | Sworn Brother's Blade; The Poisoned Inheritance | Full | floor(maxQi / 2) | 50 |

The poisoned condition records and translates the initial impairment; it does not invent a recurring poison damage simulation, permanent toxin trait or automatic cure quest. Existing genuine recovery actions still apply. All 71 item grants use exact registry quantities and provenance from the story, selected traits and selected skills. Spirit Stones are transferred to the wallet exactly once. No tutorial pills, historical rewards, replacement roots or unselected extraordinary origins are added.

## Advanced origin cultivation

Foundation Establishment through Dao Seeking use `jianghu-mortal-cultivation-v2` with an immutable `startStep` of 0, 4, 8, 12 or 16 respectively. The current step starts at that anchor. There are no claimed past advances. Subsequent minor and major advances must satisfy the normal earned-practice/resource/item rules and record real elapsed ticks. At Dao Seeking Peak, the normal higher-cultivation opt-in can be entered.

Earth Immortal, Celestial Foundation, Saint Transformation and Heaven Immortal origins use `jianghu-higher-cultivation-v2` with `origin.startStep` 1, 5, 9 or 13. They start with zero attempts, zero fees, no last attempt and an all-zero six-tier attempt vector. No mortal cultivation ledger is fabricated. Later attempts follow the same documented higher-cultivation costs, skill gates, deterministic rolls, damage and resource restoration policy. Attempt counters and fee proofs count only activity after the origin anchor. Earlier tier entries must remain zero.

For example, an Earth Immortal origin performs three real minor advances to its Peak. A failed attempt to enter Celestial Foundation costs 80 Qi, 30 Willpower and 200 Spirit Stones, injures 10% maximum HP and 10 meridian, and leaves its step unchanged. This does not retroactively claim an Earth Immortal breakthrough fee before the campaign existed.

## Verification and implementation files

The creation suite commits and semantically replays every added opening and all 73 advertised realm choices, checks each of the 22 simple locations and all 11 area-choice mappings, exact grants, zero-Qi mortal conflicts, bounded injuries, prerequisite isolation, input/gate/receipt/event tampering, storage rollback and retry, both bundle formats, branch forks and unchanged legacy creation. Progression tests exercise actual earned training after every mortal origin tier and a higher origin's real minor advances plus failed/successful major attempts. Separate higher-cultivation tests cover the full 24-step continuation from the legacy path.

Public implementation: `extended-start-mapping.js`, `extended-starts.js`, `extended-character-creation.js`, `origin-cultivation.js`, and `higher-cultivation.js`. No private source prose or game-master instruction text is copied into these modules.

## Complete opening mapping

Areas marked **Choose** require an explicit selection; **Simple** means null. Quest and party columns are source reference counts, not a claim of mechanical quest or companion coverage.

| Opening | Creation | Realm options | Location | Area policy | Source level label | Quest / party references |
| --- | --- | --- | --- | --- | --- | --- |
| A Field to Tend | Legacy V1 | Uncultivated | Spirit Grain Farm | farmhouse | Existing legacy policy | 0 / 0 |
| A Place by the Stove | Legacy V1 | Uncultivated | Spice Quarter | Noodle Row | Existing legacy policy | 0 / 0 |
| A Room for the Week | Legacy V1 | Uncultivated | Wayfarer's Rest Inn | Common Room | Existing legacy policy | 0 / 0 |
| A Seat at the Table | Legacy V1 | Qi Condensation | Spice Quarter | Noodle Row | Existing legacy policy | 1 / 0 |
| Alliance Enforcer | V2 | Foundation Establishment | Murim Alliance Headquarters | courtyard | 26–40 | 1 / 0 |
| Alliance Logistics | Legacy V1 | Qi Condensation | Murim Alliance Headquarters | Main Hall | Existing legacy policy | 1 / 0 |
| An Ordinary Morning | V2 | Uncultivated | Grain Market Town | Simple | 1–10 | 0 / 0 |
| Array Breaker | V2 | Foundation Establishment | Boundary Temple | Choose: Observation Altar / Temple Hall | 26–40 | 2 / 0 |
| Awakening in Foreign Flesh | Legacy V1 | Qi Condensation | Everspring Gardens | Garden of Ages | Existing legacy policy | 1 / 0 |
| Beast Heart Rising | Legacy V1 | Qi Condensation | Spirit Beast Sanctuary | Beast Meadow | Existing legacy policy | 1 / 0 |
| Beast King's Threshold | V2 | Qi Condensation | Ridgeback Trail Hut | Simple | 11–25 | 1 / 0 |
| Blood Pool Initiate | V2 | Foundation Establishment | Demonic Cult Sanctuary | Blood Pool | 26–40 | 1 / 0 |
| Bowing to Your Own Tablet | Legacy V1 | Qi Condensation | Red River Junction | Market Street | Existing legacy policy | 0 / 0 |
| Broken Out of Bloodhollow | V2 | Core Formation | Bloodhollow Escape Tunnels | Junction Chamber | 41–55 | 1 / 0 |
| Clan Head's War | V2 | Spirit Severing | Jade Ancestor Manor | Ancestral Shrine | 71–85 | 0 / 0 |
| Dark Horse | V2 | Foundation Establishment | Heavenly Tournament Grounds | Competitor Halls | 26–40 | 1 / 0 |
| Fish and Fire | V2 | Foundation Establishment | Amber Brew Village | Choose: Brew House / Market Square / Spring Path / cottage | 26–40 | 2 / 0 |
| Fortune's Mouth | V2 | Foundation Establishment | Driftisle Market | Choose: Containment Field / Rift Market / Void Dock | 26–40 | 1 / 0 |
| Ghost Market Business | V2 | Core Formation | Ghost City of Forgotten Names | Memory Market | 41–55 | 1 / 0 |
| Hearth and Home | Legacy V1 | Qi Condensation | Amber Brew Village | cottage | Existing legacy policy | 0 / 0 |
| Heaven's Mandate, Twice Claimed | V2 | Nascent Soul | Fracture Village | Shattered Gate | 56–70 | 1 / 0 |
| Hermit of the Spirit Depths | V2 | Foundation Establishment | Spirit Beast Forest | Choose: Ancient Den / Canopy Rookery / Eastern Approach / Outpost Clearing | 26–40 | 1 / 0 |
| Imperial Examination Candidate | V2 | Foundation Establishment | Jade Throne City | Imperial Palace | 26–40 | 1 / 0 |
| Imperial Vanguard | V2 | Uncultivated | Jade Throne City | Vanguard Barracks | 11–25 | 1 / 0 |
| Ink and Paper Life | V2 | Qi Condensation | Grain Market Town | Simple | 11–25 | 1 / 0 |
| Iron Body Acolyte | Legacy V1 | Qi Condensation | Shaolin Temple | Training Courtyard | Existing legacy policy | 1 / 0 |
| Jade Ancestor Manor | V2 | Foundation Establishment | Jade Ancestor Manor | Grand Hall | 26–40 | 1 / 0 |
| Last Meal for the Dying | V2 | Foundation Establishment | Cloud Recess Tavern | Simple | 26–40 | 1 / 0 |
| Last Plum Blossom | V2 | Foundation Establishment | Mount Hua Peak | Summit Shrine | 26–40 | 1 / 0 |
| Letters for a Living | Legacy V1 | Uncultivated | The Inkwell | Shop Floor | Existing legacy policy | 0 / 0 |
| Mandate Guardian | V2 | Qi Condensation | Boundary Waystation | Simple | 11–25 | 1 / 0 |
| Merchant Blood | V2 | Foundation Establishment | Heavenly Market City | Merchant Row | 26–40 | 2 / 0 |
| Minding the Family Stall | Legacy V1 | Qi Condensation | Spirit Herb Market | Main Market | Existing legacy policy | 0 / 0 |
| Moonrise Brew | V2 | Foundation Establishment | Amber Brew Village | Choose: Brew House / Market Square / Spring Path / cottage | 26–40 | 1 / 0 |
| Mortal Roots | V2 | Qi Condensation | Everspring Gardens | Choose: Garden of Ages / Refinement Pavilion / Root Chamber | 11–25 | 1 / 0 |
| Nano Machine Host | V2 | Foundation Establishment | Murim Alliance Headquarters | Main Hall | 26–40 | 1 / 0 |
| No Peace at the Driftisle | V2 | Foundation Establishment | Driftisle Market | Rift Market | 26–40 | 2 / 0 |
| One Question, Prepared | V2 | Heaven Immortal | The Toolrest | Simple | 146–160 | 1 / 0 |
| Pill Tower Apprentice | Legacy V1 | Qi Condensation | Celestial Pill Tower | Refinement Tower | Existing legacy policy | 2 / 0 |
| Plum Blossom Disciple | Legacy V1 | Qi Condensation | Mount Hua Peak | Plum Grove | Existing legacy policy | 1 / 0 |
| Qi Forge Smith | V2 | Foundation Establishment | Eternal Forge Mountain | Main Forge | 26–40 | 1 / 0 |
| Reborn in the Gorge | V2 | Foundation Establishment | Gorge of Rebirth | Simple | 26–40 | 1 / 0 |
| Ridgeback Life | V2 | Qi Condensation | Ridgeback Trail Hut | Simple | 11–25 | 1 / 0 |
| Rogue Cultivator | V2 | Foundation Establishment | Ruins of the First Sect | Entrance Pillar | 26–40 | 1 / 0 |
| Scion of the Crimson Blade | V2 | Foundation Establishment | Heavenly Market City | Main Bazaar | 26–40 | 1 / 0 |
| Siege Engineer | V2 | Uncultivated | Iron Gate Fortress | Siege Works | 26–40 | 1 / 0 |
| Spirit Grain Rebellion | V2 | Nascent Soul | Spirit Grain Farmlands | Imperial Tax Station | 56–70 | 1 / 0 |
| Spirit Grain Under Siege | V2 | Foundation Establishment | Grain Market Town | Simple | 26–40 | 1 / 0 |
| Spirit Vein Frontlines | V2 | Foundation Establishment | Blood Vein Mine | Mine Entrance | 26–40 | 1 / 0 |
| Stones That Remember | V2 | Foundation Establishment | Ruins of the First Sect | Entrance Pillar | 26–40 | 1 / 0 |
| Strings of the Forgotten | V2 | Foundation Establishment | Amber Brew Village | Choose: Brew House / Market Square / Spring Path / cottage | 26–40 | 1 / 0 |
| Sworn Brother's Blade | V2 | Foundation Establishment | Bloodriver Hollow | Flesh Gardens | 26–40 | 1 / 0 |
| Tavern Brawl Aftermath | V2 | Qi Condensation | Cloud Recess Tavern | Simple | 11–25 | 1 / 0 |
| The Assessment Line | Legacy V1 | Qi Condensation | White Jade Academy | Lecture Hall | Existing legacy policy | 0 / 0 |
| The Book of Nine Names | V2 | Foundation Establishment | Jade Throne City | Choose: Grain Market / Imperial Palace / Vanguard Barracks / Vermilion Square | 26–40 | 0 / 0 |
| The Broken Token | V2 | Foundation Establishment | Pavilion of Contested Bets | Private Room | 26–40 | 1 / 0 |
| The Corrupted Disciple | V2 | Foundation Establishment | Fracture Village | Reality Village | 26–40 | 1 / 0 |
| The Corrupted Harvest | Legacy V1 | Qi Condensation | Spirit Grain Farm | Main Field | Existing legacy policy | 1 / 0 |
| The Deep Channel's Keeper | V2 | Foundation Establishment | Ghost Eel Bend | Simple | 26–40 | 1 / 0 |
| The Ferryman's Helper | V2 | Uncultivated | Jade River Crossing | Simple | 1–10 | 0 / 0 |
| The Flame Said Your Name | Legacy V1 | Qi Condensation | Eternal Forge Mountain | Main Forge | Existing legacy policy | 0 / 0 |
| The Folded Steppe | V2 | Dao Seeking | The Folded Steppe | Simple | 86–100 | 1 / 0 |
| The Ghost Lantern | V2 | Foundation Establishment | Amber Brew Village | Choose: Brew House / Market Square / Spring Path / cottage | 26–40 | 1 / 0 |
| The Godbone Reliquary | V2 | Spirit Severing | Godshollow Core | Covenant Stones | 71–85 | 1 / 0 |
| The Grader's Eye | V2 | Foundation Establishment | Reverie Market | Wonder Market | 26–40 | 1 / 0 |
| The Heavens Take Notice | V2 | Qi Condensation | Dustwheel Town | Simple | 11–25 | 0 / 0 |
| The Heir Who Cultivates | Legacy V1 | Qi Condensation | Jade Throne City | Imperial Palace | Existing legacy policy | 0 / 0 |
| The Ladle and the Debts | V2 | Qi Condensation | Cloud Recess Tavern | Simple | 11–25 | 0 / 0 |
| The Logistical Dao | V2 | Foundation Establishment | Murim Alliance Headquarters | Main Hall | 26–40 | 1 / 0 |
| The Name You Vowed to Kill | V2 | Foundation Establishment | Heavenly Market City | teahouse | 26–40 | 1 / 0 |
| The Poisoned Inheritance | V2 | Core Formation | Mistveil Valley | Simple | 41–55 | 1 / 0 |
| The Regressor's Burden | V2 | Foundation Establishment | Fracture Village | Shattered Gate | 26–40 | 1 / 0 |
| The Saint-Slayer's Bounty | V2 | Spirit Severing | Court of Ascendants | Judgment Hall | 71–85 | 1 / 0 |
| The Smith's Spare Hands | Legacy V1 | Uncultivated | Black Anvil Roadhouse | Forge Floor | Existing legacy policy | 0 / 0 |
| The Song Between Lies | V2 | Foundation Establishment | Moonveil Teahouse | Moonlit Courtyard | 26–40 | 1 / 0 |
| The Talisman That Screamed | V2 | Foundation Establishment | Driftisle Market | Choose: Containment Field / Rift Market / Void Dock | 26–40 | 1 / 0 |
| The Tea Master's Silence | V2 | Qi Condensation | Serenity Teahouse | Simple | 11–25 | 1 / 0 |
| The Thread Runs East | V2 | Qi Condensation | Grain Market Town | Simple | 11–25 | 0 / 0 |
| The Uncharted Way | V2 | Foundation Establishment | Shifting Pass Camp | Simple | 26–40 | 1 / 0 |
| The Verdict Tree | V2 | Earth Immortal | The Named Orchard | Simple | 101–145 | 1 / 0 |
| The Ward and the Blade | V2 | Foundation Establishment | Heavenly Market City | Choose: Main Bazaar / Merchant Row / Underground Auction / teahouse | 26–40 | 1 / 0 |
| The Weaving of Woes | V2 | Foundation Establishment | Ghost City of Forgotten Names | Memory Market | 26–40 | 1 / 0 |
| The Whispering Pact | V2 | Core Formation | Godshollow Core | Convergence Hall | 41–55 | 1 / 0 |
| The Young Master's Shadow | V2 | Core Formation | Heavenly Tournament Grounds | Competitor Halls | 41–55 | 1 / 0 |
| Thirty Years East of the River | Legacy V1 | Qi Condensation | Cloud Bridge Pavilion | Main Hall | Existing legacy policy | 0 / 0 |
| Three Shadows at Dusk | V2 | Earth Immortal / Celestial Foundation / Saint Transformation | The Seam-Light Shrine | Simple | 101–145 | 1 / 1 |
| Turned Away at the Gate | Legacy V1 | Uncultivated | White Jade Academy | Lecture Hall | Existing legacy policy | 0 / 0 |
| Valley of Silent Roots | V2 | Qi Condensation | Mistveil Valley | Simple | 11–25 | 1 / 0 |
| Vault of the Crimson Patriarch | V2 | Core Formation | Crimson Forge | Crucible Pit | 41–55 | 1 / 0 |
| Venom and Mercy | V2 | Foundation Establishment | Phantom Orchid Valley Headquarters | Alchemy Chamber | 26–40 | 1 / 0 |
| Vermilion Magistrate | V2 | Qi Condensation | Jade Throne City | Vermilion Square | 11–25 | 1 / 0 |
| Warlord's Feast | V2 | Nascent Soul | Ashstorm War Camp | Command Tent | 56–70 | 1 / 0 |
| Wayfarer's Dawn | Legacy V1 | Qi Condensation | Wayfarer's Rest Inn | Common Room | Existing legacy policy | 0 / 0 |
| White Jade Initiate | Legacy V1 | Qi Condensation | White Jade Academy | Lecture Hall | Existing legacy policy | 1 / 1 |
