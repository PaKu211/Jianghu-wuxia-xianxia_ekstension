# E2 — Public character-start mapping

This stage adds an explicit creation mapping for 23 of the world's 94 story starts: 17 Qi Condensation openings and six Uncultivated openings. Each has one exact authored location and area, public location knowledge, and a consistent beginner realm. The other 71 remain available in the source catalog for planning and legacy attachment. This is a bounded mechanical implementation, not certification that all narrative premises are simulated.

The world JSON and public registry remain unchanged. Source SHA-256: `c5990bafbc0f76fedc5594219d5c7dbe612f011f4d07cecb6d9e16b45b6e0072`.

## Supported openings

| Story start | Location | Area | Initial realm |
|---|---|---|---|
| A Field to Tend | Spirit Grain Farm | farmhouse | Uncultivated |
| A Place by the Stove | Spice Quarter | Noodle Row | Uncultivated |
| A Room for the Week | Wayfarer's Rest Inn | Common Room | Uncultivated |
| A Seat at the Table | Spice Quarter | Noodle Row | Qi Condensation |
| Alliance Logistics | Murim Alliance Headquarters | Main Hall | Qi Condensation |
| Awakening in Foreign Flesh | Everspring Gardens | Garden of Ages | Qi Condensation |
| Beast Heart Rising | Spirit Beast Sanctuary | Beast Meadow | Qi Condensation |
| Bowing to Your Own Tablet | Red River Junction | Market Street | Qi Condensation |
| Hearth and Home | Amber Brew Village | cottage | Qi Condensation |
| Iron Body Acolyte | Shaolin Temple | Training Courtyard | Qi Condensation |
| Letters for a Living | The Inkwell | Shop Floor | Uncultivated |
| Minding the Family Stall | Spirit Herb Market | Main Market | Qi Condensation |
| Pill Tower Apprentice | Celestial Pill Tower | Refinement Tower | Qi Condensation |
| Plum Blossom Disciple | Mount Hua Peak | Plum Grove | Qi Condensation |
| The Assessment Line | White Jade Academy | Lecture Hall | Qi Condensation |
| The Corrupted Harvest | Spirit Grain Farm | Main Field | Qi Condensation |
| The Flame Said Your Name | Eternal Forge Mountain | Main Forge | Qi Condensation |
| The Heir Who Cultivates | Jade Throne City | Imperial Palace | Qi Condensation |
| The Smith's Spare Hands | Black Anvil Roadhouse | Forge Floor | Uncultivated |
| Thirty Years East of the River | Cloud Bridge Pavilion | Main Hall | Qi Condensation |
| Turned Away at the Gate | White Jade Academy | Lecture Hall | Uncultivated |
| Wayfarer's Dawn | Wayfarer's Rest Inn | Common Room | Qi Condensation |
| White Jade Initiate | White Jade Academy | Lecture Hall | Qi Condensation |

## Choices and grants

Each Qi opening requires the Qi Condensation realm trait. The six mortal openings require the four traits explicitly prescribed by their public descriptions: Uncultivated, Broken Spirit Root, Uncultivated Born, and Mortal Frame. Their descriptions also instruct the player to leave Extraordinary Origin empty. These starts retain zero Qi; choosing an origin does not itself grant cultivation awakening.

Six Qi openings carry editable trait suggestions taken from explicit public setup guidance: Awakening in Foreign Flesh, Bowing to Your Own Tablet, Minding the Family Stall, The Flame Said Your Name, The Heir Who Cultivates, and Thirty Years East of the River. When the source presents alternatives, the preset chooses one valid starting option; the player can change it before confirmation. Suggestions are not additional compulsory traits.

Suggested skills are local conveniences for the current playable practice systems. They start without earned training sessions. Any starter equipment associated with a selected skill comes from the existing source item grants and must be visible in the creation preview. Three selected skills is an explicit local creation limit; the world source does not define an initial skill-selection cap. It does define the attribute allocation: base eight, 28 points to allocate, and a maximum of 16 before trait bonuses.

All 17 Qi Condensation defaults include Qi Circulation so the existing cultivation practice path remains available. Alliance Logistics therefore suggests Spirit Brewing, Spirit Cooking and Qi Circulation; its authored cartography compass remains in the story inventory, but the default does not additionally select Cartography or claim its extra tools. Players can change this choice after reviewing that selected skills currently remain fixed within a campaign.

The six Uncultivated presets default to three distinct skills drawn from Survival, Persuasion, Insight and Meditation. None grants items or money. Their default purses therefore remain the story's exact five to twelve Spirit Stones, without a magical profession tool appearing automatically. The player can explicitly select another skill and review its grants before creation.

Other defaults can legitimately add source skill or trait grants to the story inventory. In particular, selecting Commerce grants 200 Spirit Stones: the suggested Bowing to Your Own Tablet build starts with 225 total (25 from the story plus 200 from Commerce), and Minding the Family Stall starts with 230 (30 plus 200). Professional equipment grants are additive too: an Alchemy skill may add a second cauldron to a story that already supplies one. The preview displays the complete inventory and grant provenance; the engine does not silently deduplicate authored grants or claim the total came only from the story.

These presets set the actual cultivation realm but do not manufacture earned training history or ability points to match the numeric level ranges printed in story descriptions. Character level still follows the existing earned-skill progression. Cultivation realm and those earned character levels remain distinct mechanics in this release.

The source's categorized choices distinguish root, physique, background, profession and appearance. Appearance background does not prove a current world location or faction membership. There are 28 uncategorized source traits that include earned progression/milestone rewards; new creation must not treat those as free starting choices. The existing legacy attachment path retains its historical behavior for replay compatibility.

## Data inconsistencies retained for later work

All 94 starts specify one existing, initially known location. Sixty-one specify an area; 33 do not. Twenty-two starts point to locations without authored areas, so assigning one would require new authored data or a separate location-level movement design.

Nineteen starts describe a Mortal Realm opening but name a location whose region belongs to Earth Realm or Heaven Realm. The creation mapping does not silently move those locations or reinterpret their geography. In addition, Imperial Vanguard and Vermilion Magistrate carry Qi Condensation headings while explicitly describing non-cultivating mortal protagonists. Siege Engineer has the same conflict with a Foundation Establishment heading. These require separate editorial decisions.

Higher realm starts also require deliberate progression, resources and ability policies. Their `unlockedBy` requirements are not a license to grant arbitrary prior cultivation history. Nine of the 25 premade characters exceed or otherwise differ from the current starting attribute budget; this stage does not silently normalize them.

No runtime regular expression converts narrative descriptions into powers, identity constraints, currency or item grants. The explicit mapping is validated against the authored public location/area fields. Test assertions also check each supported location's real region and initial knowledge. The source is never modified to make a test pass.

## Narrative scope

Named starting quests and party NPCs remain source context unless the authoritative quest or NPC system has a legal transition for them. White Jade Initiate does not spawn a combat copy of Headmaster Liang. The ordinary training actor is not a substitute for an authored companion. Home generation, beast bonds, reincarnation memories, sect privileges, court titles and complex story arcs remain narrative premises unless a dedicated gameplay subsystem implements their effects.

The original map's area paths do not by themselves grant admission to sect interiors. Departure routes for characters who already begin there are a local convenience; they must not silently become universal reverse-entry rights. Route times and fares are local engine balancing values, not claims about authored roads.

For 22 presets outside Amber Brew Village, a new character can walk once from its designated departure area to Amber Brew Village / Market Square. This explicitly chosen action takes 32 logical ticks and costs no fare. It changes only the player's location and records the journey; it does not move companions or create money. The player must first reach the departure area through authored local paths. A prior paid transit trip or a completed walking departure disables it. This is an origin exit, not a recurring travel network, a teleport control, or a reverse entry permit. Hearth and Home already begins in Amber Brew Village and does not need this departure.

The destination connects to the local job system so a character without money or Qi can begin earning through a separate, confirmed job. Merely arriving does not pay a reward.

## Verification ownership

`tests/character-starts-e2.test.js` checks all 23 mappings against raw public source fields, validates suggested traits and trainable skills, checks the six mortal setups, verifies excluded conflict cases and ensures callers cannot mutate the public preset tables. Creation reducer, save replay and UI tests validate the actual state transitions separately. None of these local tests certifies native SillyTavern, TauriTavern, or a real model provider.
