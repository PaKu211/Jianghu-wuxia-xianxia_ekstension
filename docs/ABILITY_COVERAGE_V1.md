# Ability catalog and executable components v1

> **Historical coverage snapshot:** The 32 new + 17 legacy (49 total) counts below describe this document's original v1 release, not the current catalog. Current audit totals are 123 bounded + 17 legacy components and 492 unsupported effects out of 632 source abilities; see the [Gate 1 report](GATE1_VERIFIED_FOUNDATION_2026-12-08.md). All adaptations remain bounded and partial.

## What changed

`ability-catalog.js` validates and compiles the structured prerequisites of all
632 source abilities and all 307 structured bonus entries across 311 source
items. Metadata is immutable and compiled lazily once per name. Merely importing
the kernel does not materialize the large lazy trait registry or 943 duplicate
metadata records.

The new opt-in commands `ABILITY_EFFECTS_ENABLE` and `ABILITY_EXECUTE` provide
32 additional **bounded executable components**. The historical 17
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
policy `jianghu-ability-components-v1`, source hash, enable receipt, use count,
latest cast receipt, and at most five active slots (`ward`, `resistance`, `bind`,
`silence`, `weaken`). It never grows a duplicate cast journal. A newer effect in
the same slot replaces the previous slot after paying its validated cost.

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
their cost totals and cooldown boundaries exercised. Additional tests cover
32 actual reducer components, wrong targets, nonlocal targets, ownership,
insufficient resources, altered gates, missing dice, miss costs, realm gaps,
layer consumption, exact expiry, status duration, no-op recovery, death cleanup,
immutable UI and lazy imports. Prerequisite stress fixtures are deliberately
synthetic; they do not prove that every ability can already be acquired through
a normal campaign. Kernel/repository replay, integration UI, and real host
acceptance are separate gates.

`tests/ability-catalog-integration.test.js` uses a real, command-earned learned
ability fixture for cost, cooldown, idempotence, semantic replay, both save
formats and a pre-enable fork. `tests/gm-v3.test.js` additionally verifies the
review pipeline, including the same historical RNG slot across schema versions,
stale or altered review rejection, aborted model output, and bounded current
options. Full First Lesson, paid curriculum and expedition/chapter actions pass
through the new reviewed schema in that suite. Module activation remains an
explicit manual action; model proposals cannot activate it.

Two semantic traps are kept explicit: Beast Healing Pill cannot be inferred as
human healing from its Vitality bonus, and Meditation Cushion cannot be inferred
as a consumable from its Willpower bonus. The catalog compiler does neither.
