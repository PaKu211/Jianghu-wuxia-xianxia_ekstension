# RPG progression v1

## Scope and compatibility

`RPG_ENABLE` explicitly adopts `jianghu-rpg-progression-v1`, policy
`jianghu-rpg-policy-v1`. An existing campaign without that ledger retains its
previous resource, combat and cultivation semantics. Pure helpers return neutral
adjustments, do not change state, and do not add fields to a legacy save.

The ledger records the source hash, activation revision/tick, last settlement,
Willpower, Meditation Depth, progression trait choices, awakening preparation and
awakening, and the latest seclusion result. Original `selectedTraits`, starting
skills, inventory grants and `characterStart` remain historical receipts.
Effective traits replace the historical realm trait with the actor's current
realm and add earned progression traits. No starting grants are replayed.

RPG adoption is a balance change. It cannot be downgraded into an engine that
does not understand the new commands/ledger. It does not claim upstream runtime
parity or completion of all narrative powers in the world source.

## Authority: source data and local policy

The source's structured trait numbers, trait names, progression trait pool,
Willpower base values, seclusion cost ladder, and authored locations/NPC identity
are used directly. No `hiddenInfo` text is embedded in this module.

Some descriptive lore disagrees with structured trait resource values. For
example, the realm prose table gives much smaller Vitality bonuses than the
actual trait records. This implementation uses **structured trait resources**,
the same authoritative fields used by character creation. It does not mix both
tables. `attributeStatModifiers` in the source is empty; the combat formula below
is explicitly a local, versioned policy.

The source does not give a numerical awakening procedure or deterministic
seclusion success formula. This version provides bounded local procedures with
all requirements visible to the player. These mechanics do not assert that
Headmaster Liang canonically promises this service to every person in the lore.

## Public API and kernel integration

- `RPG_KINDS`: exact command allowlist.
- `previewRpgProgression(state, command)`: pure legality/cost preview.
- `applyRpgProgression(draft, command, gate, dice = null)`: re-previews the original
  draft and compares the full canonical gate before mutation. These actions use
  no roll; a supplied roll is rejected.
- `advanceRpgProgression(before, draft, command)`: once after a successful action,
  before final state assertion. Synchronizes capacities, settles interruptions,
  Willpower and seclusion, and records the next revision/tick.
- `assertRpgProgression(state)`: exact ledger shape, bounds, source identity,
  receipts, effective capacities, point expenditure and seclusion consistency.
- `rpgEffectiveTraits`, `rpgProfileAdjustment`, `rpgCombatModifiers`: pure owned
  projections. Add profile deltas once; do not alter actor attack/defense ratings.
- `rpgResourcePool`: `Qi` aliases actor Qi, `Vitality` aliases actor HP; `Willpower`
  exists only when RPG is enabled.
- `rpgSpendResources`: validates **all** requested costs before spending any. It
  never changes time or regenerates. Vitality costs must leave at least one HP.
- `rpgAwakeningValid`: verifies the receipt used by the original mortal lock.
- `rpgProgressionView`: owned UI projections, action readiness/reasons, trait
  options, mentor and cave locations. It does not mutate state.

The parent kernel must include `rpgProgression` in owned patches and enforce
semantic replay for all histories that use it. It must call the settlement
function before `assertState({...draft, revision: nextRevision})`. The settlement
receipt makes duplicate calls inert, including commands which consume no ticks.
`RPG_ENABLE` remains manual-player-only. Other module actions accept the exact
reviewed GM V3 provenance after the host's proposal/review/Confirm workflow.
V1/V2 proposals and malformed manual commands cannot acquire these permissions.

## Resources and realm capacities

The optional higher-cultivation policy uses this same capacity settlement. A
successful major `HIGHER_CULTIVATION_ADVANCE` refills the three resources only
when it actually changes realm and has a successful higher-cultivation receipt.
Minor steps and failed attempts do not refill. `RESOURCE_FULL_REST`, when the
separate resource-recovery ledger is enabled, restores Willpower to its current
capacity once; that module never also regenerates Willpower. Its HP/Qi recovery
must settle before RPG deviation, with final ability cleanup after RPG so a
lethal deviation cannot retain a living caster's active defenses.

With RPG enabled, capacities are derived from effective structured traits and
the `resource` bonuses on actually owned and equipped source items. Uncultivated
Qi remains zero even when equipment contains a Qi bonus. Equipping raises the
capacity without filling it; unequipping clamps only the excess current value.
For example Fractal Qi Chamber adds 20 Qi capacity and Memory Crystal adds 5
Willpower capacity. Merely owning an unequipped item adds neither.

The attribute component of combat modifiers stays capped as described below.
Actual equipped `stat.damage` and `stat.armor` are added exactly once on top of
that component: Formation Spear contributes 2 physical damage; Imperial Scale
Armor contributes 30 armor; Qi-Reinforced Shield contributes 40 armor. Each
projected stat is checked as a nonnegative safe integer bounded to one billion.
The kernel must bypass its earlier small armor pilot when RPG is active so the
same armor is never counted twice. These explicit numeric fields do not imply
execution of the item's descriptive or narrative powers.

Base capacities are:

| Resource | Base | Additional rule |
|---|---:|---|
| Vitality / HP | 100 | At least 1 maximum HP |
| Qi | 100 | Maximum remains exactly 0 while Uncultivated |
| Willpower | 60 | Current value at activation is 40, capped to the maximum |

Resource totals are bounded to one billion. Current HP, Qi and Willpower are
clamped when a maximum becomes smaller; raising a maximum does not heal or refill
by itself. Reading a view, equipping an item, assigning an attribute or reloading
cannot repeatedly add realm bonuses or heal the actor.

Successful **major** `BREAKTHROUGH`/`CULTIVATION_ADVANCE` changes refill HP, Qi and
Willpower to their new capacities, following the resource instructions. A minor
substage transition or failed breakthrough does not refill. Realm changes also
change effective prerequisites; the original realm trait in the creation receipt
is retained for provenance.

Willpower recovers 4 per elapsed tick, or 8 during `REST_RECOVER`. Recovery uses
saturating arithmetic, so long waits do not iterate over each tick or overflow.
Dead actors do not recover. Generic passive HP/Qi recovery is **not** introduced
by this module; existing meditation, healing, consumables and recovery commands
retain their explicit effects. This avoids counting the existing rest award
twice. Resource names outside Qi, Vitality and Willpower remain rejected by the
spending helper.

## Attribute coupling

Effective attributes include allocation, earned increases, active trait bonuses
and structured equipped attribute bonuses. The local scale is
`floor((attribute - 8) / 4)`:

| Attribute | Combat projection | Limit |
|---|---|---:|
| Agility | Hit and defense | −6 to +6 each |
| Body | Physical damage | −10 to +10 |
| Spirit | Qi damage | −10 to +10 |
| Endurance | Armor mitigation | 0 to 8 |

Comprehension and Presence remain available in prerequisite/social profiles;
they are not assigned an invented direct damage effect. Actor base attack,
defense and armor fields are never rewritten. Existing realm-gap protections
still apply after these additive modifiers. Character level alone does not grant
maximum HP or Qi.

## Progression traits

`RPG_SELECT_TRAIT {name}` consumes one available trait pick. Picks earned equal
`floor(characterLevel / 10)` and picks spent equal the number of receipt entries.
Character XP/level includes both original and additional curriculum practice.
The 20 names in `RPG_TRAIT_POOL` match the source level-up pool. Choices cannot be
duplicated or already owned; exclusions, unlocks and category caps are checked.

Bonuses to attributes, skills and resource capacities are projected from the
actual structured trait. These entries have no initial item/ability grants;
`verifyRpgMappings` rejects drift that would add such grants. No skill XP is
generated from a trait bonus, so a trait cannot recursively award more trait
points. Choosing a resource trait expands its maximum without a refill.

## Mortal awakening: reachable first cultivation

All six original mortal starts have **Broken Spirit Root**. This version supports
that root; it does not require replacing it with a superior root. Mortal Spirit
Root and Withered Spirit Root are also supported when already legally present.
A character without a supported root is not silently granted one.

The local mentor path uses the existing public teacher **Headmaster Liang**, at
**White Jade Academy / Lecture Hall**. The player must meet him through the normal
meeting system and be co-located with his current scheduled position.

1. Learn and practice Qi Circulation and Meditation to earned level 1. The mortal
   remains at Qi/maxQi 0 during this preparation.
2. Use `RPG_AWAKEN_PREPARE`: pay **20 Spirit Stones**, spend **8 ticks**, require
   at least half maximum HP and meridian integrity **70**. This creates a mentor
   consultation receipt. It gives no Qi, item, free skill or replacement root.
3. Practice both disciplines to earned level 2, remain healthy and return to the
   mentor. `RPG_AWAKEN` requires **30 Willpower**, takes **16 ticks**, creates the
   first-breakthrough receipt, changes the current realm to Qi Condensation,
   imposes **10 meridian strain**, and provides at most **20 initial Qi**.

The normal clock subsequently recovers Willpower; the quoted 30 is the action's
cost before elapsed-time recovery. A Broken Spirit Root character has **95 max
Qi** under structured resource bonuses, not a perfect root. Original starting
items, skills, wallet grants and origin traits remain unchanged. Awakening is
one-shot; mentor/receipt/root/timing/training requirements are revalidated.
This first awakening uses a special conservative local resource policy and does
not grant the full refill of a later major cultivation breakthrough.

## Secluded meditation

`SECLUSION_ENTER` requires a living cultivator, Meditation access and earned
level 1, Willpower above 8, no existing burn/frost/bind conflict, and an authored
chamber in `RPG_SECLUSION_AREAS`:

| Location | Area |
|---|---|
| Stillwind Seclusion Cave | meditation-chamber |
| Jade Vein Seclusion | flowing-chamber |
| Celestial Stillness Cave | constellation-chamber |
| Frozen Mirror Cave | reflection-pool |
| Bone Silence Cave | silent-core |
| Dreamroot Seclusion | lucid-chamber |
| Whisper Root Cave | alchemy-alcove |
| Serpent Coiling Cave | foundation-hall |

Ordinary `MEDITATE` never increases Meditation Depth. Enter, advance, hold and
emerge each take one tick. The existing world/exploration module is responsible
for reaching the chamber; this module does not teleport players.

| Step reached | Willpower cost | Local Qi reward | Additional local effect |
|---|---:|---:|---|
| 1 | 0 | 5 | Enter session |
| 2 | 5 | 10 | +2 meridian, capped at 100 |
| 3 | 12 | 15 | Danger threshold active |
| 4 | 18 | 20 | Pressure drains 6 WP per tick |
| 5 | 25 | 25 | +20 cultivation progress, capped at 100 |

Costs and reserve rules come from source resource instructions; numerical Qi,
meridian and progress awards above are local policy. Advancing to step 5 requires
**more than 20 Willpower after paying 25**, before passive recovery.

The deterministic focus policy requires earned Meditation of at least
`nextDepth − 1`. Trying to descend without that focus **falters**: 8 Willpower is
spent, no depth or reward is gained. Preview reports `falter: true`; the UI should
show that outcome. This resolves the source's falter cost without inventing an
unreported probability or consuming additional RNG.

At depth 4, pressure 6 and ordinary recovery 4 combine into net −2 per tick. A
long WAIT calculates the first tick at which Willpower reaches 8. It then resolves
deviation and only recovers over the remainder of the wait; it cannot skip a
dangerous intermediate state. At depth 3+, reaching 8 or less immediately after
an action cost also causes deviation before passive recovery can conceal it.

Deviation resets depth, loses up to **20 Qi**, and deals **10% maximum HP**
(rounded down, minimum 1). This can kill an already wounded player; there is no
automatic resurrection. The damage values are local policy. `lastSeclusion`
records the maximum depth, result and actual exit tick.

`SECLUSION_EMERGE` resets depth and restores up to **10 Willpower**, followed by
ordinary recovery for its tick. Other actions or leaving the chamber interrupt
the session: depth resets and up to **10 Willpower** is lost. Standing near an
NPC or narrative wording does not spontaneously create an interruption. Only
committed actions/state changes do.

## Verification

`tests/rpg-progression-v1.test.js` exercises pure-module behavior, including:

- Legacy neutrality, opt-in, provenance and exact payloads.
- Gate forgery, integer overflow, atomic multi-resource expenditure.
- Settling once, zero-tick commands and very long bounded recovery.
- All 20 trait choices, duplicate/point rejection and no initial-grant duplication.
- Realm capacity deltas, successful major refill, no minor/refresh healing.
- Attribute modifiers, caps and unchanged actor ratings.
- Awakening for all six original mortal starts, malformed receipts, mentor,
  preparation, funds and health conditions.
- Five seclusion depths, deterministic falter, exact step-5 reserve boundary.
- Long-WAIT deviation versus repeated waits, lethal deviation and no revival.
- Interruption, invalid ledger/caps, serialization/continuation and pure views.
- Additional curriculum practice contributing to progression.

Kernel dispatch/replay, save import/export, native host and browser checks belong
to the integrated release gate. Passing these pure tests does not claim those
gates have run.

## Explicit V2 character genesis

CHARACTER_CREATE_V2 is an explicit RPG opt-in at revision 1 / tick 0. It alone may initialize the RPG ledger without a later RPG_ENABLE event, and only with a validated source-origin V2 receipt. Earned progression starts at level 1 and zero training; higher source realms contribute their own exact structured bonuses once. Legacy character creation and source attachment retain the prior opt-in timing. See EXTENDED_CHARACTER_CREATION_V2.md.

Zero-tick narrative/configuration commands GAME_MODE_SELECT, NPC_NETWORK_ENABLE, WORLD_EXPEDITION_ENABLE, WORLD_WORK_ENABLE, CURRICULUM_ENABLE, ABILITY_EFFECTS_ENABLE, JOURNEY_QUESTS_ENABLE, EXPEDITION_ENABLE and RESOURCE_RECOVERY_ENABLE preserve active meditation depth and Willpower. This exemption requires zero elapsed ticks. Physical and social actions such as equipping, accepting a work request, performing a shift or collecting wages still interrupt seclusion.
