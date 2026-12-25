# Ability catalog and executable components v1

> **Historical coverage snapshot:** The 32 new + 17 legacy (49 total) counts below describe this document's original v1 release, not the current catalog. Current audit totals are 168 bounded + 17 legacy components and 447 unsupported effects out of 632 source abilities; v49 adds a bounded Mirror Image Defense ward and v50 adds a Qi-classified Soul Ward Ritual ward. See the [Gate 1 report](GATE1_VERIFIED_FOUNDATION_2026-12-08.md) for the older Gate 1 baseline. All adaptations remain bounded and partial.

## What changed

`ability-catalog.js` validates and compiles the structured prerequisites of all
632 source abilities and all 307 structured bonus entries across 311 source
items. Metadata is immutable and compiled lazily once per name. Merely importing
the kernel does not materialize the large lazy trait registry or 943 duplicate
metadata records.

The opt-in commands `ABILITY_EFFECTS_ENABLE` and `ABILITY_EXECUTE` provide 32
additional **bounded executable components**; `ABILITY_EFFECTS_UPGRADE`
explicitly migrates an existing ledger between supported policies. The historical 17
`COMBAT_CAST` mappings retain their historical effect table; new RPG/defense
hooks apply only when their optional ledgers are enabled. Old events retain their
historical behavior. This
therefore provides 49 mapped ability names, with 583 remaining explicit
unsupported effects. It does not implement all 632 source descriptions.

Every mapped name retains source requirements, resource costs and cooldown.
Activation checks actual learned ability ownership and canonical player state.
Enemy actions require realm combat enforcement and a deterministic d20 result;
ordinary upward defeat remains blocked. Source `bonus` becomes an impact term
only for the explicit strike mappings. There is no fallback that turns arbitrary
abilities, crafting, diplomacy, or world-changing prose into generic damage.

The exact source SHA-256 remains
`c5990bafbc0f76fedc5594219d5c7dbe612f011f4d07cecb6d9e16b45b6e0072`.

## New component families

| Family | Names | Executed behavior |
|---|---|---|
| Recovery | Bruise-Fading Breath; Marrow-Deep Recovery Pulse; Undying Marrow Recovery; Divine Qi - Healing Radiance | Capped HP restoration, with meridian restoration for Healing Radiance; no resurrection |
| Layered wards | Wind Barrier; Blade Qi Armor; Formation Armor; Earthen Fortress; Golden Bell Shield; Thickened Blood Ward; Iron Bell Stance; Eight Trigram Barrier; Root Fortress | Hit-only absorption; finite lifetime and layer count. Iron Bell halves one hit. Thickened Blood Ward refuses renewal while active |
| Resistance | Defensive Qi Circulation; Iron Body Stance; Iron Skin Refinement; Forge-Iron Guard Stance; Metal Qi - Body of Ten Thousand Blades | Bounded incoming damage reduction; rooted stances block movement |
| Restraint | Root Binding; Binding Chain Snare; Wood Qi - Rooting Grasp | Local target movement restraint; Root Binding additionally drains a bounded 2 Qi per elapsed active tick |
| Qi suppression | Soul Chain Bind; Sealing Formation Bind | Target cannot use Qi techniques; Sealing Formation also blocks Qi recovery |
| Strikes | Bone-Cracking Fist; Silver-Boned Palm Strike; Ringing Fist; Legend's Fist; Fist Art - Iron Bone Breaker; Deep Sea Fist - Pressure Crusher; Fist Art - Celestial Hammer Strike; Lightning Qi - Nine Heavens Judgment Bolt; Fist Art - Meridian Seal Strike | Selected direct impacts, bounded armor penetration; Pressure Crusher adds brief attack suppression and Meridian Seal adds a temporary Qi-use seal |

The table in the runtime carries a `scope` and nonempty `limits` for every
component. Quantities, duration, and layer counts are local immutable v1 balance
unless explicitly supplied by the structured source. Body anatomy, permanent
injuries, hunger, terrain destruction, unmodeled group effects and other omitted
clauses are disclosed. These mappings are not presented as complete upstream
runtime equivalence. Most recovery outcomes use one logical action tick; the
original prose's hours or days are not a wall-clock simulation.

## State and replay contract

The optional `abilityEffects` ledger has format `jianghu-ability-effects-v1`,
a versioned policy, source hash, enable receipt, use count, latest cast receipt,
and at most five active slots (`ward`, `resistance`, `bind`, `silence`,
`weaken`). It never grows a duplicate cast journal. A newer effect in the same
slot replaces the previous slot after paying its validated cost.

### Versioned recovery and bonded-companion abilities

Historical `ABILITY_EFFECTS_ENABLE` events without a policy field resolve to
`jianghu-ability-components-v1`. That policy retains prior HP-only behavior for
Qi Pulse Heal and the local HP-only, any-living-target adaptation of Qi Transfer
to Companion. New manual UI opt-ins explicitly select
`jianghu-ability-components-v50`. An existing v1-v49 ledger can explicitly
upgrade directly to any later supported policy through v50. The manual-only
`ABILITY_EFFECTS_UPGRADE` command is journaled, advances revision but not
gameplay time, and never rewrites earlier events or cast outcomes.
Reviewed/model actions cannot enable or upgrade the policy.
V49 inherits the v1-v48 mappings unchanged and adds only Mirror Image Defense
below; previously described behavior continues under v49 without changing
historical replay.
V50 inherits the v1-v49 mappings unchanged and adds only Soul Ward Ritual;
previously described behavior continues under v50 without changing historical
replay.

Under v2 through v50, Qi Pulse Heal restores up to 5 HP and 5 Qi to one living actor
in the same local area. Both values are local caps derived from the source
bonus 5; the source does not specify recovery quantities. Recovery cannot
exceed the target's maxima. An active effect that seals Qi recovery suppresses
only its Qi component; HP recovery remains available. The local target rule
does not implement ally/faction/bond selection, and this remains a bounded
adaptation, not full source ability parity.

Under v1, v2, v5, and v6, Qi Transfer to Companion retains its prior HP-only
local adaptation without validating a beast bond. Under v3, v4, and v7 through v50,
it can target only the
living custom persistent-party member named by the completed voluntary Beast
Hall bond receipt, and that companion must be in the same local area. The
source's 30 Qi cost and 3-tick cooldown remain; the companion receives at most
6 HP and 6 Qi. These are local caps derived from source bonus 6, not source
recovery amounts. The full cost remains paid to represent the described
dissipative transfer; there is no donor Qi refund. A recovery seal blocks only
the companion's Qi component. Arbitrary beasts, NPCs, allies or bonded actors
outside the persistent party are not eligible. This remains a bounded local
adaptation, not complete bond or source-runtime parity.

Under v1, v2, v3, v5, and v6, Beast Bond Shared Vitality retains its prior
one-way HP-only local adaptation with any living local recipient. Under v4 and
v7 through v50 it can
target only the living custom persistent-party member named by the completed
voluntary Beast Hall bond receipt, in the same local area. The source's
30-Vitality cost and 10-tick cooldown remain; the engine maps that cost to the
tamer's HP and cannot spend the last HP. The companion restores at most 12 HP,
a local cap derived from bonus 12 because the source provides no amount. Only
one-way tamer-to-companion transfer is modeled; reciprocal beast-to-tamer
transfer and a separate Vitality stat remain unsupported. This is a bounded
adaptation, not complete source ability parity.

Under v1, v2, v3, v4, and v6, Beast Bond Strike retains its prior single local
strike and does not validate a beast bond. Under v5 and v7 through v50 it requires the
actual
completed voluntary Beast Hall bond, its living custom persistent-party member,
and same-area presence before the ordinary strike can resolve against a
different local target. The source's Beast Taming 3 requirement, bonus 3, and
6-tick cooldown are retained; the source declares no resource cost. The local
combat resolver still produces only one ordinary tamer strike. A separate beast
actor/action, bond-strength scaling, independent attack roll, and guaranteed
combined damage remain unsupported. This is a limited action/eligibility
adaptation, not full synchronized-combat parity.

Beast Grooming Meditation remains unsupported under v1 through v5. Under v6
through v50 it
requires the actual completed voluntary Beast Hall bond and its living custom
persistent-party member in the same local area. One cast restores at most 2 Qi
to the tamer and at most 2 Qi to the companion, capped independently at each
actor's maximum; 2 is a local per-actor cap derived from source bonus 2 because
the source specifies no amount. The source's Beast Taming 2 requirement and
5-tick cooldown remain, with no resource cost. A recovery seal on either actor
blocks only that actor's Qi component. Grooming/meditation time and persistent
bond deepening are not modeled; this is not full source ability parity.

Policies v7 through v50 expose the union of these bounded components for new
opt-ins and explicit upgrades. The v5 and v6 policy snapshots retain their previously
recorded fallback behavior for Qi Transfer to Companion, Beast Bond Shared
Vitality, and Beast Bond Strike; v7 through v50 do not rewrite those older policy
outcomes. This preserves replay for v1-v48 ledgers while making the supported
component set available together under v7, with v8 adding the single-strike
Sword Intent component, v9 adding Qi-filtered Formation Shield, and v10 adding
elemental-only Elemental Harmony, v11 adding bounded Corrupted Qi Drain, and
v12 adding the nonlethal Mercy Art strike, v13 adding a lightning/Qi-filtered
Tribulation Shield ward, v14 adding a fire/ice-filtered Frost and Flame Ward, and
v15 adding a one-hit Phantom Trace ward, v16 adding local non-damaging
Abyssal Grasp restraint, v17 adding local Vine Binding Field restraint, v18
adding local Chain Art - Binding Realm restraint, v19 adding a local Heavenly
Seal Formation Qi-technique seal, v20 adding one local Rune of Ignition fire
strike, v21 adding one normally rolled Ghost Face strike, v22 adding one
bounded fire-aspected Qi strike, v23 adding one normal local Fate Whip strike,
v24 adding one normal local Dream Walking Qi strike, v25 adding one bounded
local Spear Art - Skyfall strike, v26 adding a one-hit Water Flow Deflection
self ward, v27 adding one Qi-filtered Hundred Meridian Shield ward, and v28
adding a one-hit rooted Shaolin Mountain Does Not Move ward, v29 adding one
normally rolled local Qi blade strike for Wind Dao - Severing Calm, v30 adding
one normally rolled local Qi sword strike for God-Cleaving Sword Intent, v31
adding a one-hit self ward for Blade Catch, v32 adding one local physical
Shield-Spear Combination strike with a brief stagger, and v33 adding one local
lightning Axe Art - Thundersplit strike with a brief stagger, and v34 adding
one local physical Hammer Art - Thunder Quake Slam strike, and v35 adding one
local Qi fist strike for Fist Art - Qi Shockwave Punch, and v36 adding one
local physical spear thrust for Whirlpool Spear - Vortex Pull Thrust, and v37
adding one local Qi-classified hammer impact for Hammer Art - Earthsplitter
Geyser, and v38 adding one local lightning-classified strike for Thunder Dash,
and v39 adding a one-tick rooted stance for Thousand Pound Gravity Stance,
v40 adding one local physical saber arc for Saber Art - Cleaving Horizon,
v41 adding one bounded self Qi recovery for Qi Vein Tap, and v42 adding one
bounded self HP and meridian recovery for Spring Recovery Soak, and v43 adding
one self ward that halves a single Qi-classified hit for Bell-Frame Resonance,
and v44 adding one local ground-transmitted Qi axe strike with a brief stagger
for Axe Art - Earthquake Cleave, and v45 adding one local Void Qi palm strike
with bounded armor pierce for Void Qi - Hungry Palm, and v46 adding one bounded
self ward for Mercy Art - Karmic Shield, v47 adding Victory Qi Absorption, v48
adding Vitality Conversion, v49 adding Mirror Image Defense, and v50 adding
Soul Ward Ritual.

Pressure Point Strike remains unsupported under v1 through v6. Under v7 through v50 it
uses the existing local single-target Qi-technique seal: after a successful,
normally rolled pressure-point attempt, that target cannot use Qi-costing
techniques for 3 ticks. Three ticks is a local bound based on the source's
"several exchanges"; the source provides no exact duration. The source's
Fist Technique 8 and comprehension 8 requirements, 15 Qi cost, and 3-tick
cooldown remain. This maps only the meridian-seal outcome; limb paralysis,
Qi deviation, direct HP damage, lasting injury, and anatomical body-region
state are unsupported. This is not full source ability parity.

Sword Intent - Realm of One Cut remains unsupported under v1 through v7. Under
v8 through v50 it uses one normally rolled local strike, preserving Sword Art 22,
comprehension 16, the 60 Qi cost, source bonus 16, and 20-tick cooldown. Time
dilation and the description's guaranteed-lethality claim are not modeled;
ordinary hit, damage, and realm-protection rules remain authoritative. Physical
damage classification is a local runtime choice because the source does not
specify a damage type. This is one bounded strike component, not guaranteed
assassination or complete source ability parity.

Formation Shield remains unsupported under v1 through v8. Under v9 through v50 it creates a
self-only, one-hit ward that absorbs up to 7 non-physical, Qi-classified damage
within a four-tick window. The source's Formation Mastery 8 requirement, 20 Qi
cost, and 4-tick cooldown remain. Seven absorption is a local cap derived from
source bonus 7; the source gives no amount. The four-tick lifetime is also a
local bound; the source gives no duration. Physical attacks pass through and do
not consume the layer. No resonance adaptation based on previously blocked
techniques, formation placement, or ally protection is modeled. This is a
bounded ward component, not full source ability parity.

Elemental Harmony remains unsupported under v1 through v9. Under v10 through v50 it creates
a self-only one-hit ward that absorbs up to 8 fire, ice, or lightning damage
within a four-tick window. The source's Qi Circulation 18 and comprehension 14
requirements, 40 Qi cost, and 10-tick cooldown remain. Eight absorption is a
local cap derived from source bonus 8; the source gives no amount. The four-tick
lifetime is a local bound; the source says "temporarily" but provides no
duration. Physical and untyped Qi damage pass through without consuming the
ward. Qi-type harmonization and environmental adaptation remain unsupported.
This is a bounded elemental ward, not full source ability parity.

Corrupted Qi Drain remains unsupported under v1 through v10. Under v11 through v50 it
resolves as one normally rolled physical contact strike. After a successful hit
that deals HP damage, it transfers up to 3 Qi from the target to the caster,
bounded by the target's current Qi and the caster's available capacity. The
source's Qi Circulation 3 and Corrupted Qi Cultivation 2 skill requirements,
spirit 2 attribute requirement, bonus 3, and 6-tick cooldown remain; the source
declares no resource cost. Three Qi is a local per-hit cap derived from the
source bonus because the source specifies no transfer amount. Misses and
zero-damage hits transfer nothing. Tainted Qi processing, personality shifts,
and public demonic reputation are not modeled. This is a bounded contact-strike
and Qi-transfer adaptation, not full source ability parity.

Mercy Art - Compassionate Strike remains unsupported under v1 through v11.
Under v12 through v50 it resolves as one normally rolled physical strike that cannot reduce
the target below 1 HP. The source's Mercy Art 3 requirement, bonus 2, 1-tick
cooldown, and no resource cost remain. The HP floor is enforced by the existing
strike resolver; stabilization, bleeding prevention, a minimum-damage
calculation, and injury treatment remain unsupported. This is a bounded
nonlethal strike, not full source ability parity.

Tribulation Shield remains unsupported under v1 through v12. Under v13 through v50 it creates
a self-only, one-hit ward that absorbs up to 12 lightning or Qi-classified damage
within a four-tick window. Source Qi Circulation 18, endurance 14, 45 Qi cost,
and 12-tick cooldown remain. Twelve absorption is a local cap derived from source
bonus 12; the source gives no amount. The ward duration is also a local bound
because the source specifies none. The runtime cannot distinguish divine Qi from
other Qi-classified damage, so any Qi-classified hit may consume the ward.
Tribulation breakthrough rules and post-survival advancement are not modeled.
This is a bounded self ward, not full source ability parity.

Frost and Flame Ward remains unsupported under v1 through v13. Under v14 through v50 it creates
a self-only, one-hit ward that absorbs up to 23 fire or ice damage within a
four-tick window. The source's Body Tempering 76 and endurance 25 requirements,
64 Qi cost, and 6-tick cooldown remain. Twenty-three absorption is a local cap
derived from source bonus 23; the source gives no amount. The four-tick lifetime
is a local bound because the source gives no duration. Physical and poison damage
pass through without consuming the ward. Ambient heat/cold protection and any
environmental exposure state are not modeled. This is a bounded typed self ward,
not full source ability parity.

Phantom Trace remains unsupported under v1 through v14. Under v15 through v50 it creates a
self-only one-hit ward that absorbs up to 7 damage within a one-tick window.
The source's Movement Art 5 and agility 10 requirements, 15 Qi cost, bonus 7,
and 5-tick cooldown remain. Seven absorption and one tick are local bounds based
on the source bonus and next-hit resolution. The adaptation does not spawn an
afterimage, reposition the character, or resolve a blind-side follow-up strike.
This retains only the bounded protective component, not the source
movement/offense or full ability parity.

Abyssal Grasp remains unsupported under v1 through v15. Under v16 through v50 it restrains
one living target already in the same local area for two ticks, without HP damage
or Qi drain. The source's Shadow Qi Cultivation 16 and Soul Cultivation 12
requirements, 40 Qi cost, and 8-tick cooldown remain; source bonus 10 is retained
as catalog metadata but does not become invented damage. Two ticks is a local
duration because the source gives none. Dimensional reach, barrier/formation
bypass, crushing damage, and forced dragging are not modeled. This is bounded
local restraint, not full source ability parity.

Vine Binding Field remains unsupported under v1 through v16. Under v17 through v50 it
restrains one living target already in the same local area for three ticks,
without HP damage or Qi drain. The source's Spirit Farming 12 and Wood Qi
Cultivation 10 requirements, 25 Qi cost, bonus 7, and 5-tick cooldown remain.
Three ticks is a local duration because the source gives none. Wide-area capture,
multiple targets, Qi drain, and soil enrichment are not modeled. This is bounded
local restraint, not full source ability parity.

Chain Art - Binding Realm remains unsupported under v1 through v17. Under v18 through v50 it
restrains one living target already in the same local area for three ticks,
without HP damage or Qi drain. The source's Chain Fighting 18 and Qi Circulation
14 requirements, 50 Qi cost, bonus 13, and 12-tick cooldown remain. Three ticks
is a local duration because the source gives none. Area-wide chains, additional
targets, chain strikes, Qi drain, and ally pass-through are not modeled. This is
bounded local restraint, not full source ability parity.

Heavenly Seal Formation remains unsupported under v1 through v18. Under v19 through v50 it
seals one local target's Qi-costing techniques for three ticks. The source's
Formation Mastery 10 requirement, 50 Qi cost, bonus 10, and 15-tick cooldown
remain. Three ticks is a local duration because the source gives none. The
existing seal does not block Qi recovery; area-wide formation deployment,
multiple targets, and a break-free action are not modeled. This is bounded
single-target Qi suppression, not full source ability parity.

Rune of Ignition remains unsupported under v1 through v19. Under v20 through v50 it
resolves as one normally rolled, local fire-aspected strike against one target.
The source's Rune Carving 8 requirement, 20 Qi cost, bonus 7, and 3-tick
cooldown remain. This does not deploy a trap, wait for a step trigger, scale with
invested Qi, or create an area blast. This is a bounded fire strike, not full
source ability parity.

Ghost Face True Assassination remains unsupported under v1 through v20. Under
v21 through v50 it resolves one normally rolled physical strike against one local target.
The source's Stealth 4 and 35 and Movement Art 3 requirements, bonus 6, no-cost
status, and 12-tick cooldown remain. Invisibility, stealth approach, guaranteed
lethality, and the narrative hundred-contract/secret-ritual acquisition gate are
not modeled. This is a bounded strike, not full assassination ability parity.

The ledger is absent until an explicit enable command. Enable consumes no game
time and grants no resources, skills, items or traits. Successful execution
advances one tick, pays resources through the RPG resource adapter and updates
the same source `lastUsed` cooldown record used by historical actions. Unknown
effects fail without spending resources. Self-only actions reject target fields;
targeted actions require a living actor in the same verified local area.

Qi costs use actor Qi; Vitality uses actor HP and cannot spend the last HP;
Willpower requires the RPG ledger. No resource is silently substituted for Qi.
The ability module does not run ordinary RPG recharge. Root Binding's explicit
drain is calculated from the overlap between old and new logical tick ranges,
bounded by its expiry, so a long WAIT cannot multiply or restart the status.

An incoming hit at the exact expiry tick may still use the defense; settlement
then removes it. A miss does not consume a ward. Temporary components clear on
PC/target death. Old snapshots without this ledger remain unchanged.

## Integration API

The kernel must include `ABILITY_KINDS`, own the `abilityEffects` patch path and
include this ledger in semantic replay. `assertAbilityEffects(state)` validates
it. Dispatch uses:

```js
const gate = previewAbilityEffect(state, command);
const dice = abilityRequiresRoll(command.payload.name)
  ? await roll({seed:state.seed, branchId:state.branchId, commandId:command.commandId})
  : null;
summary = applyAbilityEffect(draft, command, gate, dice, rules);
```

`advanceAbilityEffects(before, draft)` runs once after the action, before final
state validation. It expires components and settles the spell-specific drain.
It does not call general resource recharge.

Additional hooks make status effects operational:

- `absorbAbilityDefense(draft, targetId, damage, impactTick, damageType)` runs for
  actual hits after armor/legacy wards and before the realm HP floor.
- `abilityMovementBlocked(state, actorId)` is checked for movement and travel.
- `abilityQiBlocked(state, actorId, recovery=false)` blocks Qi-costing actions;
  the `recovery=true` form blocks only an explicit recovery seal.
- `abilityCombatModifiers(state, actorId, targetId, impactTick)` supplies the
  temporary hit/defense adjustment for both new and existing attack paths.
- `abilityEffectOptions` and `abilityEffectsView` are read-only UI projections.

The module intentionally does not import `combat-effects.js`. Its historical
17-name list is pinned and independently checked against that module so existing
combat can import these hooks without a cyclic initialization dependency.

## Coverage and acceptance

Run `node scripts/audit_implementation_coverage.mjs --out coverage.json` for the
full per-entry matrix. The default stdout is a compact summary. Exit zero means
the source/runtime matrix agrees; it does **not** mean full semantic parity.
The matrix separates metadata, prerequisites, resources, executable component,
full source effects, equipment projection, legacy consumable handling, and
acquisition evidence. Every `fullSourceEffect` flag currently remains false.
No hidden lore or raw source prompts are emitted by this audit. A recursive
check rejects structured `hiddenInfo` fields in the public projections; that
check is not a proof that every spoiler implied by public names is absent.

`equipmentProjection` means the item has a valid equipment slot and its numeric
bonuses can be projected. For the 181 equippable entries, the 220 structured
bonuses are separated into prerequisite attribute/skill projection, optional RPG
resource-capacity bonuses, and optional RPG physical-damage/armor bonuses. The
87 bonus records on slotless items are not automatically executed. Acquisition,
the three explicitly mapped legacy consumables, and full item prose remain
separate dimensions.

`tests/ability-catalog-v1.test.js` compares every ability and item directly with
the raw source independently of the generated registry. All 632 abilities have
their cost totals and cooldown boundaries exercised. Qi Combustion remains
unsupported under v1 through v21. Under v22 through v50 it resolves
one normally rolled fire-aspected Qi strike against one local target. The source's
Fire Qi Cultivation 14 requirement, 40 Qi cost, bonus 12, and 10-tick cooldown
remain. Dynamic per-point Qi burn scaling, post-use reserve exhaustion, and a
guaranteed fight-ending hit are not modeled. This is a bounded fire strike, not
full source ability parity.

Fate Whip - Destined Strike remains unsupported under v1 through v22. Under v23
through v50 it resolves one normally rolled Qi-infused strike against one
already-local target.
The source's Whip Art 14 and spirit 10 requirements, 40 Qi cost, bonus 13, and
6-tick cooldown remain. Fate-line reach, obstacle bypass, and guaranteed accuracy
are not modeled. This is a bounded local strike, not full source ability parity.

Dream Walking - Dream Strike remains unsupported under v1 through v23. Under v24 through v50
it resolves one normally rolled Qi-disruption strike against one already-local
target. The source's Dream Walking 5 requirement, 3 Qi cost, bonus 4, and 3-tick
cooldown remain. Dream-space reach, Willpower damage, and mental status effects
are not modeled. This is a bounded local strike, not full source ability parity.

Spear Art - Skyfall remains unsupported under v1 through v24. Under v25 through v50 it
resolves one normally rolled Qi spear strike against one already-local target.
The source's Spear Art 16 and body 14 requirements, 40 Qi cost, bonus 11, and
6-tick cooldown remain. The crater, clear-sky condition, and guaranteed-lethality
claim are not modeled. This is a bounded local strike, not full source ability
parity.

Water Flow Deflection remains unsupported under v1 through v25. Under v26 through v50 it
creates a self ward that absorbs up to 5 damage from one incoming hit for one
tick. The source's Water Qi Cultivation 10 and Movement Art 8 requirements,
15 Qi cost, bonus 5, and 2-tick cooldown remain. The existing ward resolver does
not guarantee deflection or evasion, does not filter to physical damage, and
does not check pre-strike intent. This is one bounded defensive component, not
full source ability parity.

Hundred Meridian Shield remains unsupported under v1 through v26. Under v27 through v50 it
creates a self ward that absorbs up to 12 Qi-classified damage from one hit for
one tick. The source's Qi Circulation 18 and endurance 14 requirements, 50 Qi
cost, bonus 12, and 10-tick cooldown remain. The existing resolver cannot
distinguish meridian-targeting techniques from other Qi-classified damage, and
does not model overlapping shields or complete meridian-network coverage. This
is one bounded defensive component, not full source ability parity.

Shaolin Mountain Does Not Move remains unsupported under v1 through v27. Under
v28 through v50 it roots the user for one tick and creates a self ward that
absorbs up to 22 damage from one incoming hit. The source's Fist Technique 20 and Earth Qi
Cultivation 15 requirements, 60 Qi cost, bonus 22, and 10-tick cooldown remain.
The amount is a local cap derived from the source bonus, and one tick is a local
duration bound because the source gives no exact values. Consuming the one-hit
ward also ends the rooted stance. Below-Earth-Realm immovability, knockdown
prevention, and invulnerability are not modeled. This is one bounded defensive
component, not full source ability parity.

Wind Dao - Severing Calm remains unsupported under v1 through v28. Under v29 it
resolves one normally rolled Qi blade strike against one already-local target.
The source's Wind Qi Cultivation 18 and comprehension 14 requirements, 45 Qi
cost, bonus 13, and 10-tick cooldown remain. Wind-specific damage is represented
as ordinary Qi-classified damage. The charge-up period, variable cutting strength
from waiting, and claim to cut through anything or bypass defenses are not
modeled. This is one bounded local strike, not full source ability parity.

God-Cleaving Sword Intent remains unsupported under v1 through v29. Under v30 it
resolves one normally rolled Qi sword strike against one already-local target.
The source's Sword Art 30 and spirit 20 requirements, 100 Qi cost, bonus 20,
and 25-tick cooldown remain. Realm-boundary or divine Qi severing,
god-manifestation damage, and the claim that the stroke cannot be blocked are
not modeled; ordinary strike rolls and mitigation rules still apply. This is
one bounded local strike, not full source ability parity.

Blade Catch remains unsupported under v1 through v30. Under v31 it installs a
one-tick self ward that absorbs up to 6 damage from one incoming hit. The
source's Fist Technique 8 and agility 10 requirements, 15 Qi cost, bonus 6,
and 2-tick cooldown remain. The ward cannot distinguish bladed weapons from
other attacks, so any damage type can consume it. Attacker momentum, a
counterattack, and weapon disarm are not modeled. The one-tick duration and
6-damage cap are local bounds. This is one bounded defensive component, not
full source ability parity.

Shield-Spear Combination remains unsupported under v1 through v31. Under v32 it
resolves one normally rolled physical strike against one already-local target
and applies a one-tick -2 hit penalty after a damaging hit. The source's
Formation Tactics 6 requirement, 8 Qi cost, bonus 5, and 6-tick cooldown remain.
One local strike stands in for the shield bash and spear thrust; two distinct
hits, formation synchronization, and multi-soldier resonance are not modeled.
The one-tick stagger and -2 hit penalty are local bounds. This is one bounded
local strike, not full source ability parity.


Axe Art - Thundersplit remains unsupported under v1 through v32. Under v33 it
resolves one normally rolled lightning strike against one already-local target
and applies a one-tick -2 hit penalty after a damaging hit. The source's Axe Art
5 and Lightning Qi Cultivation 1 requirements, bonus 4, and 3-tick cooldown
remain; the source declares no resource cost. The ground-generated discharge
line, path coverage, and multi-target stun are not modeled. The one-tick
stagger and -2 hit penalty are local bounds. This is one bounded local strike,
not full source ability parity.

Hammer Art - Thunder Quake Slam remains unsupported under v1 through v33. Under
v34 it resolves one normally rolled physical hammer strike against one
already-local target. The source's Hammer Art 14 and body 12 requirements,
40 Qi cost, bonus 14, and 7-tick cooldown remain. No earthquake, area knockdown,
ground-traveling shockwave, aerial-defense bypass, or region-wide sound effect
is modeled. This is one bounded local strike, not full source ability parity.

Fist Art - Qi Shockwave Punch remains unsupported under v1 through v34. Under
v35 it resolves one normally rolled Qi fist strike against one already-local
target. The source's Fist Technique 20 and body 14 requirements, 60 Qi cost,
bonus 16, and 8-tick cooldown remain. The spherical shockwave, multi-target
area, solid-object penetration, arm distortion, and meridian-recoil injury are
not modeled. This is one bounded local strike, not full source ability parity.

Whirlpool Spear - Vortex Pull Thrust remains unsupported under v1 through v35.
Under v36 it resolves one normally rolled physical spear thrust against one
already-local target. The source's Spear Art 10 requirement, 25 Qi cost, bonus
10, and 4-tick cooldown remain. Vacuum pull, forced movement, strength-based
escape, and area targeting are not modeled. This is one bounded local strike,
not full source ability parity.

Hammer Art - Earthsplitter Geyser remains unsupported under v1 through v36.
Under v37 it resolves one normally rolled Qi-classified hammer impact against
one already-local target. The source's Hammer Art 14 requirement, 35 Qi cost,
bonus 13, and 6-tick cooldown remain. Ground eruption, stone geyser, terrain
damage, the 50-meter range, and obstacle bypass are not modeled. This is one
bounded local impact, not full source ability parity.

Thunder Dash remains unsupported under v1 through v37. Under v38 it resolves
one normally rolled lightning-classified strike against one already-local
target. The source's Movement Art 14 and agility 10 requirements, 30 Qi cost,
bonus 9, and 4-tick cooldown remain. Lightning classification is a local
runtime choice; the source does not declare a damage type. Forward dash
movement, the straight-line path, and hits on multiple targets are not modeled.
This is one bounded local strike, not full source ability parity.

Thousand Pound Gravity Stance remains unsupported under v1 through v38. Under
v39 it roots the caster against voluntary movement for one tick. The source's
Fist Technique 12 and body 12 requirements, 35 Qi cost, bonus 9, and 6-tick
cooldown remain. The one-tick duration is a local bound because the source gives
no duration. Forced displacement, pushes, and knockdown immunity are not
modeled; neither is the source's ongoing Qi drain. This is a bounded rooted
stance, not full source ability parity.

Saber Art - Cleaving Horizon remains unsupported under v1 through v39. Under
v40 it resolves one normally rolled physical saber arc against one
already-local target. The source's Saber Art 2 requirement, no declared
resource cost, bonus 3, and 2-tick cooldown remain. Multi-target area coverage
and the Qi-discharge burning trail are not modeled. This is one bounded local
strike, not full source ability parity.

Qi Vein Tap remains unsupported under v1 through v40. Under v41 it restores up
to 7 Qi to the caster once. The source's Qi Circulation 12 requirement, 10 Qi
cost, bonus 7, and 5-tick cooldown remain. Seven Qi is a local recovery cap
derived from the source bonus because the source specifies no recovery amount;
the fixed cast cost remains even when recovery is blocked, so a successful
cast's net Qi change is at most -3 when the cap is available. Spirit-vein/Qi
density checks and effectively infinite or sustained ambient supply are not
modeled. A blocked or capped no-op restoration is rejected by the normal
restore gate before the 10 Qi cost is paid. This is one bounded restoration,
not full source ability parity.

Spring Recovery Soak remains unsupported under v1 through v41. Under v42 through v50 it
restores up to 3 HP and 3 meridian to the caster once. The source's Medical Art
2 requirement, no declared resource cost, bonus 3, and 8-tick cooldown remain.
The two recovery caps are local values derived from the source bonus because
the source gives no recovery amounts. The hot-spring location condition implied
by the name/description is not enforced, and drawing environmental Qi does not
refill the actor's Qi reserve. This is one bounded immediate self-restoration,
not full source ability parity.

Bell-Frame Resonance remains unsupported under v1 through v42. Under v43 through v50 it
installs a self ward that halves one incoming Qi-classified hit within two
ticks; physical damage passes through without consuming the ward. The source's
Body Tempering 64 and endurance 22 requirements, 55 Qi cost, bonus 20, and
6-tick cooldown remain. Two ticks and one hit are local bounds because the
source gives no duration or hit count. The runtime Qi-classified filter covers
non-physical damage types and cannot identify an individual technique, so
elemental or lightning damage may also consume the ward. This is bounded
mitigation, not full source ability parity.

Axe Art - Earthquake Cleave remains unsupported under v1 through v43. Under
v44 through v50 it resolves one normally rolled ground-transmitted Qi axe strike against
one already-local target and applies a one-tick -1 hit penalty after a damaging
hit. The source's Axe Art 4 requirement, bonus 3, and 2-tick cooldown remain;
the source declares no resource cost. Wide-area footing disruption, terrain
damage, and broader Qi-rhythm effects are not modeled. The one-tick stagger and
-1 hit penalty are local bounds. This is one bounded local strike, not full
source ability parity.

Void Qi - Hungry Palm remains unsupported under v1 through v44. Under v45 it
resolves one normally rolled local Qi palm strike with up to 4 armor pierce. The
source's Void Qi Cultivation 18 requirement, 50 Qi cost, bonus 18, and 5-tick
cooldown remain. Four points of armor pierce are a local bound; no void phasing,
spatial subtraction, technique suppression, or Qi-barrier bypass is modeled.
Normal hit, realm, and remaining defense rules still apply, and misses pay the
source cost and cooldown. This is a bounded strike, not full source ability
parity.

Mercy Art - Karmic Shield remains unsupported under v1 through v45. Under v46 through v50
it installs a self-only ward that absorbs up to 3 damage from one hit within
one tick. The source's Mercy Art 5 requirement, no declared resource cost,
bonus 3, and 3-tick cooldown remain. The absorption cap, one-hit count, and
one-tick window are local bounds because the source gives no amount, hit count,
or duration. The runtime cannot test whether an attack intends unnecessary
suffering or whether an opponent has genuine cause, so any incoming damage may
consume the ward. Damage is absorbed rather than redirected; ally protection
and counterforce are unsupported. This is a bounded self ward, not full source
ability parity.

Victory Qi Absorption remains unsupported under v1 through v46. Under v47 through v50, a
fresh, validated NPC-combat kill permits one self cast, paying the source 10 Qi
cost and restoring up to 5 HP and 5 meridian. Both recovery caps are local
values derived from source bonus 5 because the source gives no exact amounts.
Yield, retreat, defeat, an active encounter, and stale or already-used kills do
not qualify. Residual battle-Qi extraction and cultivation advancement are not
modeled. This is one bounded post-victory recovery, not full source ability
parity.

Vitality Conversion remains unsupported under v1 through v47. Under v48 through v50, the
caster may use it only when the canonical Qi reserve is empty. The cast pays
the source 3 Vitality cost, which the existing RPG resource runtime maps to 3
current HP while preserving the final 1 HP, and restores up to 8 Qi. Eight Qi
is a local recovery cap derived from source bonus 8 because the source gives no
exact recovery amount; the declared 0 Qi requirement remains no Qi cost. The
empty-reserve condition follows the source's “when reserves run dry” clause.
RPG progression must be enabled to learn this non-Qi-resource ability; the
ability reducer maps Vitality to HP. Permanent lifespan
shortening and lasting body or meridian damage are not modeled, nor is
conversion from a nonempty reserve. This is a bounded exchange, not full source
ability parity.

Mirror Image Defense remains unsupported under v1 through v48. Under v49 and
later supported policies, it
installs a self-only ward that absorbs up to 6 damage from one hit for one tick.
Six absorption is a local cap derived from source bonus 6; the source gives no
capacity or duration. The source's Qi Circulation 14 and Movement Art 10
requirements, 30 Qi cost, and 6-tick cooldown remain. The ward is not an image:
attacker target-guessing, three separate constructs, and guaranteed evasion are
not modeled. Any incoming damage can consume the unfiltered ward, and damage
above the cap still reaches the actor. This is a bounded defensive component,
not full source ability parity.

Soul Ward Ritual remains unsupported under v1 through v49. Under v50, it
installs a self ward that absorbs up to 9 damage from one Qi-classified hit for
one tick. Nine absorption is a local cap derived from source bonus 9; the source
gives no ward capacity or duration. Its Soul Cultivation 14, Willpower 2, and
Qi 30 requirements/costs and 8-tick cooldown remain. Qi-classified damage is
only a proxy for spiritual attacks: mental attacks are not represented as a
distinct damage type, and any Qi-classified hit can consume the ward. This is a
bounded defensive component, not full source ability parity.

Additional tests cover 168 current bounded reducer components, wrong targets,
nonlocal targets, ownership,
insufficient resources, altered gates, missing dice, miss costs, realm gaps,
layer consumption, exact expiry, status duration, no-op recovery, death cleanup,
immutable UI and lazy imports. Prerequisite stress fixtures are deliberately
synthetic; they do not prove that every ability can already be acquired through
a normal campaign. Kernel/repository replay, integration UI, and real host
acceptance are separate gates.

`tests/ability-catalog-integration.test.js` uses a real, command-earned learned
ability fixture for cost, cooldown, idempotence, semantic replay, both save
formats and a pre-enable fork. The v47 integration case earns and learns Victory
Qi Absorption through canonical commands before testing its fresh-kill gate and
replay/save behavior. The v48 integration case explicitly enables RPG
progression for the Vitality resource mapping, then learns and casts Vitality
Conversion through canonical commands while checking the empty-Qi gate, replay
and save behavior. ACINT-28 and ACINT-29 check direct and cumulative v49/v50
policy upgrades, replay, repository verification, and both save formats.
`tests/gm-v3.test.js` additionally verifies the
review pipeline, including the same historical RNG slot across schema versions,
stale or altered review rejection, aborted model output, and bounded current
options. Full First Lesson, paid curriculum and expedition/chapter actions pass
through the new reviewed schema in that suite. Module activation remains an
explicit manual action; model proposals cannot activate it.

Two semantic traps are kept explicit: Beast Healing Pill cannot be inferred as
human healing from its Vitality bonus, and Meditation Cushion cannot be inferred
as a consumable from its Willpower bonus. The catalog compiler does neither.
