# M8.2D1 — Versioned opt-in realm combat and earned practice

Version 0.26.0-alpha.30, predecessor 0.25.0-alpha.29. Scope: first advanced combat submilestone; native acceptance HOLD.

## Source authority and local mechanics

`worldpack/New World.json` (SHA-256 c5990bafbc0f76fedc5594219d5c7dbe612f011f4d07cecb6d9e16b45b6e0072), `aiInstructions.generateStory["Realm Power Hierarchy"]`, defines thirteen ordered realms and says upward victories need at least two extraordinary conditions. `generateNPCIntents["Realm Supremacy Behavior"]` describes the narrative distinction across realm gaps. Those texts specify qualitative rules, not the numeric formula below. No NPC intent changes are included. All modifiers and caps below are local Jianghu balancing decisions; they are not the upstream combat algorithm.

## Opt-in and state

`COMBAT_POWER_ENABLE` is an empty-payload, `manual-ui`, pc_001-only action. Requires living player, `murim-starter`, source profile v4 (character progression), all mechanical actors with recognized realm IDs. Active legacy bind must expire first. It adds exactly `sourcePower={format:"jianghu-combat-power-v1",sourceHash:SOURCE_SHA256}`. No time, dice, base stat, currency, XP or inventory changes. Cannot toggle off; fork to before activation if desired. Old histories do not add this field, change event encoding, or modify ruleset hashes. New events (including activation and unrelated actions afterward) carry canonical combatCommand and re-execute during replay; removing the marker or forging damage cannot pass a rehashed event. Unsigned standalone checkpoint prehistory is not cryptographically authenticated.

## Resolution

- Compare index of actual actor `realmId` in immutable 13-name order. `gap = attacker index - target index`. Substages and character level are not used: NPC substages are not recorded in the mechanical actor model. Only local existing combat actors are affected, not all 348 authored NPCs.
- For `ATTACK`, `COMBAT_EQUIPPED_ATTACK`, and offensive `COMBAT_CAST`, add `clamp(2*gap,-8,+8)` to legacy hit score; use integer comparison. Ordinary/equipped sword uses earned Sword Art; offensive casts use earned Qi Circulation. Only player practice is modeled, not NPC skill leveling. `floor(earnedLevel/10)` capped at 4 adds hit; `floor(earnedLevel/5)` capped at 6 adds damage. No trait/equipment-derived practice level; existing equipment damage bonus remains separate on equipped action.
- On successful strike, add `clamp(4*gap,-24,+24)` plus earned damage bonus to legacy pre-floor damage. Equal or stronger attacker retains a 1-damage floor; one realm weaker can deal nonnegative chip damage, but cannot lower HP below one. At least two realms weaker: zero penetration. Upward meridian damage and bind are blocked. No extraordinary-condition bypass is implemented. This is a conservative local approximation, not the entire narrative rule or a general victory/duel mechanic.
- Existing resistance then Ward ordering retained for incoming attacks. Zero penetration does not consume Ward; HP floor applied after mitigation. Existing cost/cooldown/dice consumption remains even if hit fails or cannot penetrate. Self-heals, Ward and resistance are not scaled. No changes to legacy RNG or resource costs. Scope tightened to same area for ordinary ATTACK after opt-in. No passive aura, damage type, elemental weakness, armor destruction, rank-based resource scaling, new abilities, ascension or combat AI.
- Legacy rules are unchanged until explicit opt-in. The existing GM whitelist remains unchanged (ordinary reviewed ATTACK uses new rules on opted-in branch; no AI authority to enable). No extra model calls.

## UI and validation

Combat panel displays activation status and local mechanical target realm gap; HUD and bounded narrator projection report active hierarchy, no contradictory no-scaling statement. UI is still a mock-tested frontend. No native provider testing. Source package contains private lore; extension excludes it.

Tests M82D1-01..13 cover source rule/order, opt-in, actual breakthrough, both attack directions, weaker floor, two-gap zero, miss/Qi, real earned practice and equipment, learned casts and bind, Ward, schema/scope, tamper, HUD/narrator, storage/fork/export and capped high-realm advantages. Target realm and HP edits in some isolated test fixtures intentionally model higher opponents not currently attainable via the authored NPC actor pipeline. Ability points for fixture earned through actual training. Mixed stress uses real repository commands and forked sparring without artificial actor edits. Predecessor upgrades use exact old ZIP.
