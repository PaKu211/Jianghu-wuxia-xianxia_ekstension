/** Audited public opening mappings. Source prose is never parsed into runtime rules.
 * Deliberate mortal overrides and minimum realm choices are documented per row. */
/** @typedef {{locationId:string,areaOptions:string[],realmOptions:string[],requiredTraits:string[],suggestedTraits:string[],suggestedSkills:string[],condition:string,declaredLevels:number[]|null,fixedLevel:number|null,note:string}} ExtendedStartRow */
/** @type {Readonly<Record<string,ExtendedStartRow>>} */
export const EXTENDED_START_ROWS=Object.freeze({
  "Alliance Enforcer": {
    "locationId": "Murim Alliance Headquarters",
    "areaOptions": [
      "courtyard"
    ],
    "realmOptions": [
      "Foundation Establishment"
    ],
    "requiredTraits": [],
    "suggestedTraits": [],
    "suggestedSkills": [
      "Qi Circulation",
      "Meditation",
      "Insight"
    ],
    "condition": "ordinary",
    "declaredLevels": [
      26,
      40
    ],
    "fixedLevel": null,
    "note": "The authored cultivation bracket supplies the origin realm; Early substage and earned progression level 1 are explicit local creation policy."
  },
  "An Ordinary Morning": {
    "locationId": "Grain Market Town",
    "areaOptions": [],
    "realmOptions": [
      "Uncultivated"
    ],
    "requiredTraits": [
      "Uncultivated",
      "Broken Spirit Root",
      "Uncultivated Born",
      "Mortal Frame"
    ],
    "suggestedTraits": [],
    "suggestedSkills": [
      "Commerce",
      "Survival",
      "Persuasion"
    ],
    "condition": "ordinary",
    "declaredLevels": [
      1,
      10
    ],
    "fixedLevel": 1,
    "note": "Advertised ordinary-person setup: level 1, zero Qi, Broken Spirit Root, Uncultivated Born and Mortal Frame."
  },
  "Array Breaker": {
    "locationId": "Boundary Temple",
    "areaOptions": [
      "Observation Altar",
      "Temple Hall"
    ],
    "realmOptions": [
      "Foundation Establishment"
    ],
    "requiredTraits": [],
    "suggestedTraits": [],
    "suggestedSkills": [
      "Formation Mastery",
      "Insight",
      "Qi Circulation"
    ],
    "condition": "ordinary",
    "declaredLevels": [
      26,
      40
    ],
    "fixedLevel": null,
    "note": "The authored cultivation bracket supplies the origin realm; Early substage and earned progression level 1 are explicit local creation policy."
  },
  "Beast King's Threshold": {
    "locationId": "Ridgeback Trail Hut",
    "areaOptions": [],
    "realmOptions": [
      "Qi Condensation"
    ],
    "requiredTraits": [],
    "suggestedTraits": [],
    "suggestedSkills": [
      "Qi Circulation",
      "Meditation",
      "Insight"
    ],
    "condition": "ordinary",
    "declaredLevels": [
      11,
      25
    ],
    "fixedLevel": null,
    "note": "The authored cultivation bracket supplies the origin realm; Early substage and earned progression level 1 are explicit local creation policy."
  },
  "Blood Pool Initiate": {
    "locationId": "Demonic Cult Sanctuary",
    "areaOptions": [
      "Blood Pool"
    ],
    "realmOptions": [
      "Foundation Establishment"
    ],
    "requiredTraits": [],
    "suggestedTraits": [],
    "suggestedSkills": [
      "Qi Circulation",
      "Meditation",
      "Insight"
    ],
    "condition": "ordinary",
    "declaredLevels": [
      26,
      40
    ],
    "fixedLevel": null,
    "note": "The authored cultivation bracket supplies the origin realm; Early substage and earned progression level 1 are explicit local creation policy."
  },
  "Broken Out of Bloodhollow": {
    "locationId": "Bloodhollow Escape Tunnels",
    "areaOptions": [
      "Junction Chamber"
    ],
    "realmOptions": [
      "Core Formation"
    ],
    "requiredTraits": [],
    "suggestedTraits": [],
    "suggestedSkills": [
      "Qi Circulation",
      "Meditation",
      "Insight"
    ],
    "condition": "wounded",
    "declaredLevels": [
      41,
      55
    ],
    "fixedLevel": null,
    "note": "The authored cultivation bracket supplies the origin realm; Early substage and earned progression level 1 are explicit local creation policy."
  },
  "Clan Head's War": {
    "locationId": "Jade Ancestor Manor",
    "areaOptions": [
      "Ancestral Shrine"
    ],
    "realmOptions": [
      "Spirit Severing"
    ],
    "requiredTraits": [],
    "suggestedTraits": [],
    "suggestedSkills": [
      "Qi Circulation",
      "Meditation",
      "Insight"
    ],
    "condition": "ordinary",
    "declaredLevels": [
      71,
      85
    ],
    "fixedLevel": null,
    "note": "The authored cultivation bracket supplies the origin realm; Early substage and earned progression level 1 are explicit local creation policy."
  },
  "Dark Horse": {
    "locationId": "Heavenly Tournament Grounds",
    "areaOptions": [
      "Competitor Halls"
    ],
    "realmOptions": [
      "Foundation Establishment"
    ],
    "requiredTraits": [],
    "suggestedTraits": [],
    "suggestedSkills": [
      "Qi Circulation",
      "Meditation",
      "Insight"
    ],
    "condition": "ordinary",
    "declaredLevels": [
      26,
      40
    ],
    "fixedLevel": null,
    "note": "The authored cultivation bracket supplies the origin realm; Early substage and earned progression level 1 are explicit local creation policy."
  },
  "Fish and Fire": {
    "locationId": "Amber Brew Village",
    "areaOptions": [
      "Brew House",
      "Market Square",
      "Spring Path",
      "cottage"
    ],
    "realmOptions": [
      "Foundation Establishment"
    ],
    "requiredTraits": [],
    "suggestedTraits": [],
    "suggestedSkills": [
      "Qi Circulation",
      "Meditation",
      "Insight"
    ],
    "condition": "ordinary",
    "declaredLevels": [
      26,
      40
    ],
    "fixedLevel": null,
    "note": "The authored cultivation bracket supplies the origin realm; Early substage and earned progression level 1 are explicit local creation policy."
  },
  "Fortune's Mouth": {
    "locationId": "Driftisle Market",
    "areaOptions": [
      "Containment Field",
      "Rift Market",
      "Void Dock"
    ],
    "realmOptions": [
      "Foundation Establishment"
    ],
    "requiredTraits": [],
    "suggestedTraits": [],
    "suggestedSkills": [
      "Qi Circulation",
      "Meditation",
      "Insight"
    ],
    "condition": "ordinary",
    "declaredLevels": [
      26,
      40
    ],
    "fixedLevel": null,
    "note": "The authored cultivation bracket supplies the origin realm; Early substage and earned progression level 1 are explicit local creation policy."
  },
  "Ghost Market Business": {
    "locationId": "Ghost City of Forgotten Names",
    "areaOptions": [
      "Memory Market"
    ],
    "realmOptions": [
      "Core Formation"
    ],
    "requiredTraits": [],
    "suggestedTraits": [],
    "suggestedSkills": [
      "Qi Circulation",
      "Meditation",
      "Insight"
    ],
    "condition": "ordinary",
    "declaredLevels": [
      41,
      55
    ],
    "fixedLevel": null,
    "note": "Core Formation is the minimum source bracket used for this curated origin."
  },
  "Heaven's Mandate, Twice Claimed": {
    "locationId": "Fracture Village",
    "areaOptions": [
      "Shattered Gate"
    ],
    "realmOptions": [
      "Nascent Soul"
    ],
    "requiredTraits": [],
    "suggestedTraits": [
      "Reincarnated Soul"
    ],
    "suggestedSkills": [
      "Qi Circulation",
      "Meditation",
      "Insight"
    ],
    "condition": "ordinary",
    "declaredLevels": [
      56,
      70
    ],
    "fixedLevel": null,
    "note": "The authored cultivation bracket supplies the origin realm; Early substage and earned progression level 1 are explicit local creation policy."
  },
  "Hermit of the Spirit Depths": {
    "locationId": "Spirit Beast Forest",
    "areaOptions": [
      "Ancient Den",
      "Canopy Rookery",
      "Eastern Approach",
      "Outpost Clearing"
    ],
    "realmOptions": [
      "Foundation Establishment"
    ],
    "requiredTraits": [],
    "suggestedTraits": [],
    "suggestedSkills": [
      "Qi Circulation",
      "Meditation",
      "Insight"
    ],
    "condition": "ordinary",
    "declaredLevels": [
      26,
      40
    ],
    "fixedLevel": null,
    "note": "The authored cultivation bracket supplies the origin realm; Early substage and earned progression level 1 are explicit local creation policy."
  },
  "Imperial Examination Candidate": {
    "locationId": "Jade Throne City",
    "areaOptions": [
      "Imperial Palace"
    ],
    "realmOptions": [
      "Foundation Establishment"
    ],
    "requiredTraits": [],
    "suggestedTraits": [],
    "suggestedSkills": [
      "Imperial Law",
      "Bureaucracy",
      "Meditation"
    ],
    "condition": "ordinary",
    "declaredLevels": [
      26,
      40
    ],
    "fixedLevel": null,
    "note": "The authored cultivation bracket supplies the origin realm; Early substage and earned progression level 1 are explicit local creation policy."
  },
  "Imperial Vanguard": {
    "locationId": "Jade Throne City",
    "areaOptions": [
      "Vanguard Barracks"
    ],
    "realmOptions": [
      "Uncultivated"
    ],
    "requiredTraits": [],
    "suggestedTraits": [
      "Imperial Service",
      "Mortal Frame",
      "Mortal Spirit Root"
    ],
    "suggestedSkills": [
      "Formation Tactics",
      "Survival",
      "Fist Technique"
    ],
    "condition": "ordinary",
    "declaredLevels": [
      11,
      25
    ],
    "fixedLevel": null,
    "note": "Explicit non-cultivator premise overrides the encounter-difficulty realm label."
  },
  "Ink and Paper Life": {
    "locationId": "Grain Market Town",
    "areaOptions": [],
    "realmOptions": [
      "Qi Condensation"
    ],
    "requiredTraits": [],
    "suggestedTraits": [],
    "suggestedSkills": [
      "Calligraphy Art",
      "Painting Art",
      "Qi Circulation"
    ],
    "condition": "ordinary",
    "declaredLevels": [
      11,
      25
    ],
    "fixedLevel": null,
    "note": "The authored cultivation bracket supplies the origin realm; Early substage and earned progression level 1 are explicit local creation policy."
  },
  "Jade Ancestor Manor": {
    "locationId": "Jade Ancestor Manor",
    "areaOptions": [
      "Grand Hall"
    ],
    "realmOptions": [
      "Foundation Establishment"
    ],
    "requiredTraits": [],
    "suggestedTraits": [],
    "suggestedSkills": [
      "Qi Circulation",
      "Meditation",
      "Insight"
    ],
    "condition": "ordinary",
    "declaredLevels": [
      26,
      40
    ],
    "fixedLevel": null,
    "note": "The authored cultivation bracket supplies the origin realm; Early substage and earned progression level 1 are explicit local creation policy."
  },
  "Last Meal for the Dying": {
    "locationId": "Cloud Recess Tavern",
    "areaOptions": [],
    "realmOptions": [
      "Foundation Establishment"
    ],
    "requiredTraits": [],
    "suggestedTraits": [],
    "suggestedSkills": [
      "Qi Circulation",
      "Meditation",
      "Insight"
    ],
    "condition": "ordinary",
    "declaredLevels": [
      26,
      40
    ],
    "fixedLevel": null,
    "note": "The authored cultivation bracket supplies the origin realm; Early substage and earned progression level 1 are explicit local creation policy."
  },
  "Last Plum Blossom": {
    "locationId": "Mount Hua Peak",
    "areaOptions": [
      "Summit Shrine"
    ],
    "realmOptions": [
      "Foundation Establishment"
    ],
    "requiredTraits": [],
    "suggestedTraits": [],
    "suggestedSkills": [
      "Qi Circulation",
      "Meditation",
      "Insight"
    ],
    "condition": "ordinary",
    "declaredLevels": [
      26,
      40
    ],
    "fixedLevel": null,
    "note": "The authored cultivation bracket supplies the origin realm; Early substage and earned progression level 1 are explicit local creation policy."
  },
  "Mandate Guardian": {
    "locationId": "Boundary Waystation",
    "areaOptions": [],
    "realmOptions": [
      "Qi Condensation"
    ],
    "requiredTraits": [],
    "suggestedTraits": [],
    "suggestedSkills": [
      "Qi Circulation",
      "Meditation",
      "Insight"
    ],
    "condition": "ordinary",
    "declaredLevels": [
      11,
      25
    ],
    "fixedLevel": null,
    "note": "The authored cultivation bracket supplies the origin realm; Early substage and earned progression level 1 are explicit local creation policy."
  },
  "Merchant Blood": {
    "locationId": "Heavenly Market City",
    "areaOptions": [
      "Merchant Row"
    ],
    "realmOptions": [
      "Foundation Establishment"
    ],
    "requiredTraits": [],
    "suggestedTraits": [],
    "suggestedSkills": [
      "Commerce",
      "Appraisal",
      "Qi Circulation"
    ],
    "condition": "ordinary",
    "declaredLevels": [
      26,
      40
    ],
    "fixedLevel": null,
    "note": "The authored cultivation bracket supplies the origin realm; Early substage and earned progression level 1 are explicit local creation policy."
  },
  "Moonrise Brew": {
    "locationId": "Amber Brew Village",
    "areaOptions": [
      "Brew House",
      "Market Square",
      "Spring Path",
      "cottage"
    ],
    "realmOptions": [
      "Foundation Establishment"
    ],
    "requiredTraits": [],
    "suggestedTraits": [],
    "suggestedSkills": [
      "Qi Circulation",
      "Meditation",
      "Insight"
    ],
    "condition": "ordinary",
    "declaredLevels": [
      26,
      40
    ],
    "fixedLevel": null,
    "note": "The authored cultivation bracket supplies the origin realm; Early substage and earned progression level 1 are explicit local creation policy."
  },
  "Mortal Roots": {
    "locationId": "Everspring Gardens",
    "areaOptions": [
      "Garden of Ages",
      "Refinement Pavilion",
      "Root Chamber"
    ],
    "realmOptions": [
      "Qi Condensation"
    ],
    "requiredTraits": [],
    "suggestedTraits": [],
    "suggestedSkills": [
      "Spirit Farming",
      "Herbalism",
      "Qi Circulation"
    ],
    "condition": "ordinary",
    "declaredLevels": [
      11,
      25
    ],
    "fixedLevel": null,
    "note": "The authored cultivation bracket supplies the origin realm; Early substage and earned progression level 1 are explicit local creation policy."
  },
  "Nano Machine Host": {
    "locationId": "Murim Alliance Headquarters",
    "areaOptions": [
      "Main Hall"
    ],
    "realmOptions": [
      "Foundation Establishment"
    ],
    "requiredTraits": [],
    "suggestedTraits": [],
    "suggestedSkills": [
      "Qi Circulation",
      "Meditation",
      "Insight"
    ],
    "condition": "ordinary",
    "declaredLevels": [
      26,
      40
    ],
    "fixedLevel": null,
    "note": "The authored cultivation bracket supplies the origin realm; Early substage and earned progression level 1 are explicit local creation policy."
  },
  "No Peace at the Driftisle": {
    "locationId": "Driftisle Market",
    "areaOptions": [
      "Rift Market"
    ],
    "realmOptions": [
      "Foundation Establishment"
    ],
    "requiredTraits": [],
    "suggestedTraits": [],
    "suggestedSkills": [
      "Qi Circulation",
      "Meditation",
      "Insight"
    ],
    "condition": "ordinary",
    "declaredLevels": [
      26,
      40
    ],
    "fixedLevel": null,
    "note": "The authored cultivation bracket supplies the origin realm; Early substage and earned progression level 1 are explicit local creation policy."
  },
  "One Question, Prepared": {
    "locationId": "The Toolrest",
    "areaOptions": [],
    "realmOptions": [
      "Heaven Immortal"
    ],
    "requiredTraits": [],
    "suggestedTraits": [],
    "suggestedSkills": [
      "Qi Circulation",
      "Meditation",
      "Insight"
    ],
    "condition": "ordinary",
    "declaredLevels": [
      146,
      160
    ],
    "fixedLevel": null,
    "note": "The authored cultivation bracket supplies the origin realm; Early substage and earned progression level 1 are explicit local creation policy."
  },
  "Qi Forge Smith": {
    "locationId": "Eternal Forge Mountain",
    "areaOptions": [
      "Main Forge"
    ],
    "realmOptions": [
      "Foundation Establishment"
    ],
    "requiredTraits": [],
    "suggestedTraits": [],
    "suggestedSkills": [
      "Blacksmithing",
      "Appraisal",
      "Qi Circulation"
    ],
    "condition": "ordinary",
    "declaredLevels": [
      26,
      40
    ],
    "fixedLevel": null,
    "note": "The authored cultivation bracket supplies the origin realm; Early substage and earned progression level 1 are explicit local creation policy."
  },
  "Reborn in the Gorge": {
    "locationId": "Gorge of Rebirth",
    "areaOptions": [],
    "realmOptions": [
      "Foundation Establishment"
    ],
    "requiredTraits": [],
    "suggestedTraits": [],
    "suggestedSkills": [
      "Qi Circulation",
      "Meditation",
      "Insight"
    ],
    "condition": "qi-empty",
    "declaredLevels": [
      26,
      40
    ],
    "fixedLevel": null,
    "note": "The authored cultivation bracket supplies the origin realm; Early substage and earned progression level 1 are explicit local creation policy."
  },
  "Ridgeback Life": {
    "locationId": "Ridgeback Trail Hut",
    "areaOptions": [],
    "realmOptions": [
      "Qi Condensation"
    ],
    "requiredTraits": [],
    "suggestedTraits": [],
    "suggestedSkills": [
      "Qi Circulation",
      "Meditation",
      "Insight"
    ],
    "condition": "ordinary",
    "declaredLevels": [
      11,
      25
    ],
    "fixedLevel": null,
    "note": "The authored cultivation bracket supplies the origin realm; Early substage and earned progression level 1 are explicit local creation policy."
  },
  "Rogue Cultivator": {
    "locationId": "Ruins of the First Sect",
    "areaOptions": [
      "Entrance Pillar"
    ],
    "realmOptions": [
      "Foundation Establishment"
    ],
    "requiredTraits": [],
    "suggestedTraits": [],
    "suggestedSkills": [
      "Qi Circulation",
      "Meditation",
      "Insight"
    ],
    "condition": "ordinary",
    "declaredLevels": [
      26,
      40
    ],
    "fixedLevel": null,
    "note": "The authored cultivation bracket supplies the origin realm; Early substage and earned progression level 1 are explicit local creation policy."
  },
  "Scion of the Crimson Blade": {
    "locationId": "Heavenly Market City",
    "areaOptions": [
      "Main Bazaar"
    ],
    "realmOptions": [
      "Foundation Establishment"
    ],
    "requiredTraits": [],
    "suggestedTraits": [],
    "suggestedSkills": [
      "Qi Circulation",
      "Meditation",
      "Insight"
    ],
    "condition": "ordinary",
    "declaredLevels": [
      26,
      40
    ],
    "fixedLevel": null,
    "note": "The authored cultivation bracket supplies the origin realm; Early substage and earned progression level 1 are explicit local creation policy."
  },
  "Siege Engineer": {
    "locationId": "Iron Gate Fortress",
    "areaOptions": [
      "Siege Works"
    ],
    "realmOptions": [
      "Uncultivated"
    ],
    "requiredTraits": [],
    "suggestedTraits": [
      "Mortal Frame",
      "Mortal Spirit Root"
    ],
    "suggestedSkills": [
      "Siege Engineering",
      "Architecture",
      "Formation Tactics"
    ],
    "condition": "ordinary",
    "declaredLevels": [
      26,
      40
    ],
    "fixedLevel": null,
    "note": "Explicit non-cultivator premise overrides the encounter-difficulty realm label."
  },
  "Spirit Grain Rebellion": {
    "locationId": "Spirit Grain Farmlands",
    "areaOptions": [
      "Imperial Tax Station"
    ],
    "realmOptions": [
      "Nascent Soul"
    ],
    "requiredTraits": [],
    "suggestedTraits": [],
    "suggestedSkills": [
      "Qi Circulation",
      "Meditation",
      "Insight"
    ],
    "condition": "ordinary",
    "declaredLevels": [
      56,
      70
    ],
    "fixedLevel": null,
    "note": "The authored cultivation bracket supplies the origin realm; Early substage and earned progression level 1 are explicit local creation policy."
  },
  "Spirit Grain Under Siege": {
    "locationId": "Grain Market Town",
    "areaOptions": [],
    "realmOptions": [
      "Foundation Establishment"
    ],
    "requiredTraits": [],
    "suggestedTraits": [],
    "suggestedSkills": [
      "Qi Circulation",
      "Meditation",
      "Insight"
    ],
    "condition": "ordinary",
    "declaredLevels": [
      26,
      40
    ],
    "fixedLevel": null,
    "note": "The authored cultivation bracket supplies the origin realm; Early substage and earned progression level 1 are explicit local creation policy."
  },
  "Spirit Vein Frontlines": {
    "locationId": "Blood Vein Mine",
    "areaOptions": [
      "Mine Entrance"
    ],
    "realmOptions": [
      "Foundation Establishment"
    ],
    "requiredTraits": [],
    "suggestedTraits": [],
    "suggestedSkills": [
      "Qi Circulation",
      "Meditation",
      "Insight"
    ],
    "condition": "ordinary",
    "declaredLevels": [
      26,
      40
    ],
    "fixedLevel": null,
    "note": "The authored cultivation bracket supplies the origin realm; Early substage and earned progression level 1 are explicit local creation policy."
  },
  "Stones That Remember": {
    "locationId": "Ruins of the First Sect",
    "areaOptions": [
      "Entrance Pillar"
    ],
    "realmOptions": [
      "Foundation Establishment"
    ],
    "requiredTraits": [],
    "suggestedTraits": [],
    "suggestedSkills": [
      "Architecture",
      "Insight",
      "Qi Circulation"
    ],
    "condition": "ordinary",
    "declaredLevels": [
      26,
      40
    ],
    "fixedLevel": null,
    "note": "The authored cultivation bracket supplies the origin realm; Early substage and earned progression level 1 are explicit local creation policy."
  },
  "Strings of the Forgotten": {
    "locationId": "Amber Brew Village",
    "areaOptions": [
      "Brew House",
      "Market Square",
      "Spring Path",
      "cottage"
    ],
    "realmOptions": [
      "Foundation Establishment"
    ],
    "requiredTraits": [],
    "suggestedTraits": [],
    "suggestedSkills": [
      "Qi Circulation",
      "Meditation",
      "Insight"
    ],
    "condition": "ordinary",
    "declaredLevels": [
      26,
      40
    ],
    "fixedLevel": null,
    "note": "The authored cultivation bracket supplies the origin realm; Early substage and earned progression level 1 are explicit local creation policy."
  },
  "Sworn Brother's Blade": {
    "locationId": "Bloodriver Hollow",
    "areaOptions": [
      "Flesh Gardens"
    ],
    "realmOptions": [
      "Foundation Establishment"
    ],
    "requiredTraits": [],
    "suggestedTraits": [],
    "suggestedSkills": [
      "Qi Circulation",
      "Meditation",
      "Insight"
    ],
    "condition": "poisoned",
    "declaredLevels": [
      26,
      40
    ],
    "fixedLevel": null,
    "note": "The authored cultivation bracket supplies the origin realm; Early substage and earned progression level 1 are explicit local creation policy."
  },
  "Tavern Brawl Aftermath": {
    "locationId": "Cloud Recess Tavern",
    "areaOptions": [],
    "realmOptions": [
      "Qi Condensation"
    ],
    "requiredTraits": [],
    "suggestedTraits": [],
    "suggestedSkills": [
      "Qi Circulation",
      "Meditation",
      "Insight"
    ],
    "condition": "ordinary",
    "declaredLevels": [
      11,
      25
    ],
    "fixedLevel": null,
    "note": "The authored cultivation bracket supplies the origin realm; Early substage and earned progression level 1 are explicit local creation policy."
  },
  "The Book of Nine Names": {
    "locationId": "Jade Throne City",
    "areaOptions": [
      "Grain Market",
      "Imperial Palace",
      "Vanguard Barracks",
      "Vermilion Square"
    ],
    "realmOptions": [
      "Foundation Establishment"
    ],
    "requiredTraits": [],
    "suggestedTraits": [],
    "suggestedSkills": [
      "Qi Circulation",
      "Meditation",
      "Insight"
    ],
    "condition": "ordinary",
    "declaredLevels": [
      26,
      40
    ],
    "fixedLevel": null,
    "note": "The authored cultivation bracket supplies the origin realm; Early substage and earned progression level 1 are explicit local creation policy."
  },
  "The Broken Token": {
    "locationId": "Pavilion of Contested Bets",
    "areaOptions": [
      "Private Room"
    ],
    "realmOptions": [
      "Foundation Establishment"
    ],
    "requiredTraits": [],
    "suggestedTraits": [],
    "suggestedSkills": [
      "Qi Circulation",
      "Meditation",
      "Insight"
    ],
    "condition": "ordinary",
    "declaredLevels": [
      26,
      40
    ],
    "fixedLevel": null,
    "note": "The authored cultivation bracket supplies the origin realm; Early substage and earned progression level 1 are explicit local creation policy."
  },
  "The Corrupted Disciple": {
    "locationId": "Fracture Village",
    "areaOptions": [
      "Reality Village"
    ],
    "realmOptions": [
      "Foundation Establishment"
    ],
    "requiredTraits": [],
    "suggestedTraits": [],
    "suggestedSkills": [
      "Qi Circulation",
      "Meditation",
      "Insight"
    ],
    "condition": "ordinary",
    "declaredLevels": [
      26,
      40
    ],
    "fixedLevel": null,
    "note": "The authored cultivation bracket supplies the origin realm; Early substage and earned progression level 1 are explicit local creation policy."
  },
  "The Deep Channel's Keeper": {
    "locationId": "Ghost Eel Bend",
    "areaOptions": [],
    "realmOptions": [
      "Foundation Establishment"
    ],
    "requiredTraits": [],
    "suggestedTraits": [],
    "suggestedSkills": [
      "Qi Circulation",
      "Meditation",
      "Insight"
    ],
    "condition": "ordinary",
    "declaredLevels": [
      26,
      40
    ],
    "fixedLevel": null,
    "note": "The authored cultivation bracket supplies the origin realm; Early substage and earned progression level 1 are explicit local creation policy."
  },
  "The Ferryman's Helper": {
    "locationId": "Jade River Crossing",
    "areaOptions": [],
    "realmOptions": [
      "Uncultivated"
    ],
    "requiredTraits": [
      "Uncultivated",
      "Broken Spirit Root",
      "Uncultivated Born",
      "Mortal Frame"
    ],
    "suggestedTraits": [],
    "suggestedSkills": [
      "Survival",
      "Commerce",
      "Terrain Reading"
    ],
    "condition": "ordinary",
    "declaredLevels": [
      1,
      10
    ],
    "fixedLevel": 1,
    "note": "Advertised ordinary-person setup: level 1, zero Qi, Broken Spirit Root, Uncultivated Born and Mortal Frame."
  },
  "The Folded Steppe": {
    "locationId": "The Folded Steppe",
    "areaOptions": [],
    "realmOptions": [
      "Dao Seeking"
    ],
    "requiredTraits": [],
    "suggestedTraits": [],
    "suggestedSkills": [
      "Qi Circulation",
      "Meditation",
      "Insight"
    ],
    "condition": "ordinary",
    "declaredLevels": [
      86,
      100
    ],
    "fixedLevel": null,
    "note": "The authored cultivation bracket supplies the origin realm; Early substage and earned progression level 1 are explicit local creation policy."
  },
  "The Ghost Lantern": {
    "locationId": "Amber Brew Village",
    "areaOptions": [
      "Brew House",
      "Market Square",
      "Spring Path",
      "cottage"
    ],
    "realmOptions": [
      "Foundation Establishment"
    ],
    "requiredTraits": [],
    "suggestedTraits": [],
    "suggestedSkills": [
      "Qi Circulation",
      "Meditation",
      "Insight"
    ],
    "condition": "ordinary",
    "declaredLevels": [
      26,
      40
    ],
    "fixedLevel": null,
    "note": "The authored cultivation bracket supplies the origin realm; Early substage and earned progression level 1 are explicit local creation policy."
  },
  "The Godbone Reliquary": {
    "locationId": "Godshollow Core",
    "areaOptions": [
      "Covenant Stones"
    ],
    "realmOptions": [
      "Spirit Severing"
    ],
    "requiredTraits": [],
    "suggestedTraits": [],
    "suggestedSkills": [
      "Qi Circulation",
      "Meditation",
      "Insight"
    ],
    "condition": "ordinary",
    "declaredLevels": [
      71,
      85
    ],
    "fixedLevel": null,
    "note": "The authored cultivation bracket supplies the origin realm; Early substage and earned progression level 1 are explicit local creation policy."
  },
  "The Grader's Eye": {
    "locationId": "Reverie Market",
    "areaOptions": [
      "Wonder Market"
    ],
    "realmOptions": [
      "Foundation Establishment"
    ],
    "requiredTraits": [],
    "suggestedTraits": [],
    "suggestedSkills": [
      "Appraisal",
      "Talisman Craft",
      "Qi Circulation"
    ],
    "condition": "ordinary",
    "declaredLevels": [
      26,
      40
    ],
    "fixedLevel": null,
    "note": "The authored cultivation bracket supplies the origin realm; Early substage and earned progression level 1 are explicit local creation policy."
  },
  "The Heavens Take Notice": {
    "locationId": "Dustwheel Town",
    "areaOptions": [],
    "realmOptions": [
      "Qi Condensation"
    ],
    "requiredTraits": [],
    "suggestedTraits": [
      "Heaven's Chosen",
      "Heavenly Spirit Root"
    ],
    "suggestedSkills": [
      "Qi Circulation",
      "Meditation",
      "Insight"
    ],
    "condition": "ordinary",
    "declaredLevels": [
      11,
      25
    ],
    "fixedLevel": null,
    "note": "The authored cultivation bracket supplies the origin realm; Early substage and earned progression level 1 are explicit local creation policy."
  },
  "The Ladle and the Debts": {
    "locationId": "Cloud Recess Tavern",
    "areaOptions": [],
    "realmOptions": [
      "Qi Condensation"
    ],
    "requiredTraits": [],
    "suggestedTraits": [],
    "suggestedSkills": [
      "Qi Circulation",
      "Meditation",
      "Insight"
    ],
    "condition": "ordinary",
    "declaredLevels": [
      11,
      25
    ],
    "fixedLevel": null,
    "note": "The authored cultivation bracket supplies the origin realm; Early substage and earned progression level 1 are explicit local creation policy."
  },
  "The Logistical Dao": {
    "locationId": "Murim Alliance Headquarters",
    "areaOptions": [
      "Main Hall"
    ],
    "realmOptions": [
      "Foundation Establishment"
    ],
    "requiredTraits": [],
    "suggestedTraits": [],
    "suggestedSkills": [
      "Commerce",
      "Bureaucracy",
      "Qi Circulation"
    ],
    "condition": "ordinary",
    "declaredLevels": [
      26,
      40
    ],
    "fixedLevel": null,
    "note": "The authored cultivation bracket supplies the origin realm; Early substage and earned progression level 1 are explicit local creation policy."
  },
  "The Name You Vowed to Kill": {
    "locationId": "Heavenly Market City",
    "areaOptions": [
      "teahouse"
    ],
    "realmOptions": [
      "Foundation Establishment"
    ],
    "requiredTraits": [],
    "suggestedTraits": [],
    "suggestedSkills": [
      "Qi Circulation",
      "Meditation",
      "Insight"
    ],
    "condition": "ordinary",
    "declaredLevels": [
      26,
      40
    ],
    "fixedLevel": null,
    "note": "The authored cultivation bracket supplies the origin realm; Early substage and earned progression level 1 are explicit local creation policy."
  },
  "The Poisoned Inheritance": {
    "locationId": "Mistveil Valley",
    "areaOptions": [],
    "realmOptions": [
      "Core Formation"
    ],
    "requiredTraits": [],
    "suggestedTraits": [],
    "suggestedSkills": [
      "Qi Circulation",
      "Meditation",
      "Insight"
    ],
    "condition": "poisoned",
    "declaredLevels": [
      41,
      55
    ],
    "fixedLevel": null,
    "note": "The authored cultivation bracket supplies the origin realm; Early substage and earned progression level 1 are explicit local creation policy."
  },
  "The Regressor's Burden": {
    "locationId": "Fracture Village",
    "areaOptions": [
      "Shattered Gate"
    ],
    "realmOptions": [
      "Foundation Establishment"
    ],
    "requiredTraits": [],
    "suggestedTraits": [
      "Regression Memory"
    ],
    "suggestedSkills": [
      "Qi Circulation",
      "Meditation",
      "Insight"
    ],
    "condition": "ordinary",
    "declaredLevels": [
      26,
      40
    ],
    "fixedLevel": null,
    "note": "The authored cultivation bracket supplies the origin realm; Early substage and earned progression level 1 are explicit local creation policy."
  },
  "The Saint-Slayer's Bounty": {
    "locationId": "Court of Ascendants",
    "areaOptions": [
      "Judgment Hall"
    ],
    "realmOptions": [
      "Spirit Severing"
    ],
    "requiredTraits": [],
    "suggestedTraits": [],
    "suggestedSkills": [
      "Qi Circulation",
      "Meditation",
      "Insight"
    ],
    "condition": "ordinary",
    "declaredLevels": [
      71,
      85
    ],
    "fixedLevel": null,
    "note": "The authored cultivation bracket supplies the origin realm; Early substage and earned progression level 1 are explicit local creation policy."
  },
  "The Song Between Lies": {
    "locationId": "Moonveil Teahouse",
    "areaOptions": [
      "Moonlit Courtyard"
    ],
    "realmOptions": [
      "Foundation Establishment"
    ],
    "requiredTraits": [],
    "suggestedTraits": [],
    "suggestedSkills": [
      "Music Art",
      "Insight",
      "Qi Circulation"
    ],
    "condition": "ordinary",
    "declaredLevels": [
      26,
      40
    ],
    "fixedLevel": null,
    "note": "The authored cultivation bracket supplies the origin realm; Early substage and earned progression level 1 are explicit local creation policy."
  },
  "The Talisman That Screamed": {
    "locationId": "Driftisle Market",
    "areaOptions": [
      "Containment Field",
      "Rift Market",
      "Void Dock"
    ],
    "realmOptions": [
      "Foundation Establishment"
    ],
    "requiredTraits": [],
    "suggestedTraits": [],
    "suggestedSkills": [
      "Qi Circulation",
      "Meditation",
      "Insight"
    ],
    "condition": "ordinary",
    "declaredLevels": [
      26,
      40
    ],
    "fixedLevel": null,
    "note": "The authored cultivation bracket supplies the origin realm; Early substage and earned progression level 1 are explicit local creation policy."
  },
  "The Tea Master's Silence": {
    "locationId": "Serenity Teahouse",
    "areaOptions": [],
    "realmOptions": [
      "Qi Condensation"
    ],
    "requiredTraits": [],
    "suggestedTraits": [],
    "suggestedSkills": [
      "Spirit Brewing",
      "Commerce",
      "Qi Circulation"
    ],
    "condition": "ordinary",
    "declaredLevels": [
      11,
      25
    ],
    "fixedLevel": null,
    "note": "The authored cultivation bracket supplies the origin realm; Early substage and earned progression level 1 are explicit local creation policy."
  },
  "The Thread Runs East": {
    "locationId": "Grain Market Town",
    "areaOptions": [],
    "realmOptions": [
      "Qi Condensation"
    ],
    "requiredTraits": [],
    "suggestedTraits": [],
    "suggestedSkills": [
      "Qi Circulation",
      "Meditation",
      "Insight"
    ],
    "condition": "ordinary",
    "declaredLevels": [
      11,
      25
    ],
    "fixedLevel": null,
    "note": "The authored cultivation bracket supplies the origin realm; Early substage and earned progression level 1 are explicit local creation policy."
  },
  "The Uncharted Way": {
    "locationId": "Shifting Pass Camp",
    "areaOptions": [],
    "realmOptions": [
      "Foundation Establishment"
    ],
    "requiredTraits": [],
    "suggestedTraits": [],
    "suggestedSkills": [
      "Cartography",
      "Terrain Reading",
      "Qi Circulation"
    ],
    "condition": "ordinary",
    "declaredLevels": [
      26,
      40
    ],
    "fixedLevel": null,
    "note": "The authored cultivation bracket supplies the origin realm; Early substage and earned progression level 1 are explicit local creation policy."
  },
  "The Verdict Tree": {
    "locationId": "The Named Orchard",
    "areaOptions": [],
    "realmOptions": [
      "Earth Immortal"
    ],
    "requiredTraits": [],
    "suggestedTraits": [],
    "suggestedSkills": [
      "Spirit Farming",
      "Meditation",
      "Qi Circulation"
    ],
    "condition": "ordinary",
    "declaredLevels": [
      101,
      145
    ],
    "fixedLevel": null,
    "note": "The source guidance explicitly identifies the inheritor as an Earth Immortal."
  },
  "The Ward and the Blade": {
    "locationId": "Heavenly Market City",
    "areaOptions": [
      "Main Bazaar",
      "Merchant Row",
      "Underground Auction",
      "teahouse"
    ],
    "realmOptions": [
      "Foundation Establishment"
    ],
    "requiredTraits": [],
    "suggestedTraits": [],
    "suggestedSkills": [
      "Qi Circulation",
      "Meditation",
      "Insight"
    ],
    "condition": "ordinary",
    "declaredLevels": [
      26,
      40
    ],
    "fixedLevel": null,
    "note": "The authored cultivation bracket supplies the origin realm; Early substage and earned progression level 1 are explicit local creation policy."
  },
  "The Weaving of Woes": {
    "locationId": "Ghost City of Forgotten Names",
    "areaOptions": [
      "Memory Market"
    ],
    "realmOptions": [
      "Foundation Establishment"
    ],
    "requiredTraits": [],
    "suggestedTraits": [],
    "suggestedSkills": [
      "Qi Circulation",
      "Meditation",
      "Insight"
    ],
    "condition": "ordinary",
    "declaredLevels": [
      26,
      40
    ],
    "fixedLevel": null,
    "note": "The authored cultivation bracket supplies the origin realm; Early substage and earned progression level 1 are explicit local creation policy."
  },
  "The Whispering Pact": {
    "locationId": "Godshollow Core",
    "areaOptions": [
      "Convergence Hall"
    ],
    "realmOptions": [
      "Core Formation"
    ],
    "requiredTraits": [],
    "suggestedTraits": [],
    "suggestedSkills": [
      "Qi Circulation",
      "Meditation",
      "Insight"
    ],
    "condition": "ordinary",
    "declaredLevels": [
      41,
      55
    ],
    "fixedLevel": null,
    "note": "Core Formation is the minimum source bracket used for this curated origin."
  },
  "The Young Master's Shadow": {
    "locationId": "Heavenly Tournament Grounds",
    "areaOptions": [
      "Competitor Halls"
    ],
    "realmOptions": [
      "Core Formation"
    ],
    "requiredTraits": [],
    "suggestedTraits": [],
    "suggestedSkills": [
      "Qi Circulation",
      "Meditation",
      "Insight"
    ],
    "condition": "ordinary",
    "declaredLevels": [
      41,
      55
    ],
    "fixedLevel": null,
    "note": "The authored cultivation bracket supplies the origin realm; Early substage and earned progression level 1 are explicit local creation policy."
  },
  "Three Shadows at Dusk": {
    "locationId": "The Seam-Light Shrine",
    "areaOptions": [],
    "realmOptions": [
      "Earth Immortal",
      "Celestial Foundation",
      "Saint Transformation"
    ],
    "requiredTraits": [],
    "suggestedTraits": [],
    "suggestedSkills": [
      "Qi Circulation",
      "Meditation",
      "Insight"
    ],
    "condition": "ordinary",
    "declaredLevels": [
      101,
      145
    ],
    "fixedLevel": null,
    "note": "The source admits Earth-realm cultivators; choose an Earth Immortal, Celestial Foundation or Saint Transformation origin."
  },
  "Valley of Silent Roots": {
    "locationId": "Mistveil Valley",
    "areaOptions": [],
    "realmOptions": [
      "Qi Condensation"
    ],
    "requiredTraits": [],
    "suggestedTraits": [],
    "suggestedSkills": [
      "Herbalism",
      "Alchemy",
      "Qi Circulation"
    ],
    "condition": "ordinary",
    "declaredLevels": [
      11,
      25
    ],
    "fixedLevel": null,
    "note": "The authored cultivation bracket supplies the origin realm; Early substage and earned progression level 1 are explicit local creation policy."
  },
  "Vault of the Crimson Patriarch": {
    "locationId": "Crimson Forge",
    "areaOptions": [
      "Crucible Pit"
    ],
    "realmOptions": [
      "Core Formation"
    ],
    "requiredTraits": [],
    "suggestedTraits": [],
    "suggestedSkills": [
      "Qi Circulation",
      "Meditation",
      "Insight"
    ],
    "condition": "ordinary",
    "declaredLevels": [
      41,
      55
    ],
    "fixedLevel": null,
    "note": "The authored cultivation bracket supplies the origin realm; Early substage and earned progression level 1 are explicit local creation policy."
  },
  "Venom and Mercy": {
    "locationId": "Phantom Orchid Valley Headquarters",
    "areaOptions": [
      "Alchemy Chamber"
    ],
    "realmOptions": [
      "Foundation Establishment"
    ],
    "requiredTraits": [],
    "suggestedTraits": [],
    "suggestedSkills": [
      "Poison Crafting",
      "Herbalism",
      "Qi Circulation"
    ],
    "condition": "ordinary",
    "declaredLevels": [
      26,
      40
    ],
    "fixedLevel": null,
    "note": "The authored cultivation bracket supplies the origin realm; Early substage and earned progression level 1 are explicit local creation policy."
  },
  "Vermilion Magistrate": {
    "locationId": "Jade Throne City",
    "areaOptions": [
      "Vermilion Square"
    ],
    "realmOptions": [
      "Qi Condensation"
    ],
    "requiredTraits": [],
    "suggestedTraits": [],
    "suggestedSkills": [
      "Imperial Law",
      "Bureaucracy",
      "Qi Circulation"
    ],
    "condition": "ordinary",
    "declaredLevels": [
      11,
      25
    ],
    "fixedLevel": null,
    "note": "The authored cultivation bracket supplies the origin realm; Early substage and earned progression level 1 are explicit local creation policy."
  },
  "Warlord's Feast": {
    "locationId": "Ashstorm War Camp",
    "areaOptions": [
      "Command Tent"
    ],
    "realmOptions": [
      "Nascent Soul"
    ],
    "requiredTraits": [],
    "suggestedTraits": [],
    "suggestedSkills": [
      "Qi Circulation",
      "Meditation",
      "Insight"
    ],
    "condition": "ordinary",
    "declaredLevels": [
      56,
      70
    ],
    "fixedLevel": null,
    "note": "The authored cultivation bracket supplies the origin realm; Early substage and earned progression level 1 are explicit local creation policy."
  }
});
