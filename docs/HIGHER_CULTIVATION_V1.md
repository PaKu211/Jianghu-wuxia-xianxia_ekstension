# Higher cultivation v1

## Playable scope

This opt-in policy continues a verified legacy cultivation campaign from **Dao
Seeking (Peak)** through all four substages of six higher realms:

| Higher step | Realm | Substages |
|---:|---|---|
| 0 | Dao Seeking | Peak, the existing endpoint |
| 1–4 | Earth Immortal | Early, Mid, Late, Peak |
| 5–8 | Celestial Foundation | Early, Mid, Late, Peak |
| 9–12 | Saint Transformation | Early, Mid, Late, Peak |
| 13–16 | Heaven Immortal | Early, Mid, Late, Peak |
| 17–20 | Ascendant | Early, Mid, Late, Peak |
| 21–24 | True Immortal | Early, Mid, Late, Peak |

The realm names, order, `unlockedBy` chain, and effective realm trait modifiers
come from the pinned world source. The admission thresholds, costs, four-stage
layout, fees, dice threshold, and injury formula below are **explicit local
balance rules**. The source does not provide this complete numeric transition
algorithm.

Higher cultivation does not execute narrative tribulations, resolve plot quests,
open new geographical realms, create Dao powers, grant artifacts, or announce a
campaign victory. Reaching True Immortal Peak completes this numeric ladder;
source-specific endgame conclusions remain separate authored mechanics.

## Adoption and compatibility

`HIGHER_CULTIVATION_ENABLE`, with exact payload `{}`, requires the player,
manual origin, the original source progression v4, RPG progression v1, and the
existing `sourceCultivation.step === 19`. The player must already be alive at
Dao Seeking. Activation consumes no time and grants no resources or realm.

The new ledger uses format `jianghu-higher-cultivation-v1` and policy
`jianghu-higher-cultivation-policy-v1`. The legacy cultivation ledger remains at
step 19. Its historical start/last-advance clocks are retained. The original
character receipt, selected traits, inventory, and skill grants are unchanged.
The effective RPG trait projection supplies the current realm's authored
attribute, skill and resource modifiers.

Without the new ledger, historical cultivation stops at its previous endpoint.
The kernel must assert the new ledger when permitting a higher realm past that
old realm lock, include it in owned event patches, and replay the command
semantically. A bare actor realm edit is not sufficient provenance.

## Advancement policy

`HIGHER_CULTIVATION_ADVANCE` also has exact payload `{}`. It accepts manual play
or a properly reviewed GM V3 action. The kernel supplies the deterministic die
for major breakthroughs. Minor substages use no die and succeed when all
prerequisites are satisfied.

Let `s` be the current higher step, from 0 through 23, and `t = floor(s / 4)`.
The next step is a major realm breakthrough exactly when `s % 4 === 0`.

| Requirement or cost | Major realm breakthrough | Minor substage |
|---|---:|---:|
| Current Qi required | 100 | 80 |
| Cultivation progress required | 100 | 100 |
| Meridian integrity required | 90 | 70 |
| Qi spent | 80 | 40 |
| Willpower spent | 30 | 10 |
| Spirit Stones spent | `100 × (t + 1)` | 0 |
| Logical time | 1 tick | 1 tick |
| Success | d20 ≥ 12 | Guaranteed after valid preview |

Earned **Qi Circulation** must be at least
`22 + 8 × floor(s / 4) + (s % 4)`. Earned **Meditation** must be at least
`10 + 3 × floor(s / 4)`. Temporary equipment or starting trait skill bonuses do
not substitute for earned practice in these admission thresholds. The shared
training projection includes the original and additional curriculum ledgers.

The first higher breakthrough therefore needs Qi Circulation 22 and Meditation
10. The final minor step needs Qi Circulation 65 and Meditation 25. A current Qi
capacity below the admission threshold does not bypass it.

Success advances one step and resets cultivation progress to zero. A successful
major realm transition updates effective realm capacities and then uses the RPG
settlement's one-time HP/Qi/Willpower refill. Minor advancement does not refill.

A failed major attempt keeps the current realm and progress but spends all
listed costs, loses 10 meridian integrity, and loses 10% of maximum HP, rounded
down with a minimum loss of one. This damage can be lethal. A dead actor remains
dead; no resurrection or new survival trait is invented. Ordinary WP recovery
belongs to RPG settlement: a surviving one-tick attempt ordinarily recovers four
WP after spending. The optional resource-recovery policy governs its own HP/Qi
recharge separately.

Active seclusion or legacy bound/typed encounters block this cultivation action.
The kernel's shared Qi-seal check also applies. Player-controlled context and
all source, state, resource and numeric gates are revalidated on dispatch.

## Receipts and tamper resistance

The ledger has fixed-size counters rather than an unbounded attempt history:

- Source identity, policy identity and enable revision/tick.
- Current step, total attempts, six major-attempt counters and total fees.
- The latest attempt's revision, tick, starting/ending step, result and die face.

Successful advancements equal the current step. The number of successful major
transitions is `ceil(step / 4)`. Completed tiers require at least one attempt;
future tiers cannot have attempts. Minor successes plus all recorded major
attempts must equal the total attempt count. Fees are independently derived from
the six tier counters, including failed attempts. No independently editable XP
or claimed success total is trusted. The policy caps attempts at one million.

The reducer recomputes and compares the complete preview gate before mutating
anything. Major dice must be integers from 1 through 20; supplying a die to a
minor action or enable command fails. Every mutation uses bounded, validated
resources and counters. Validation also checks that enable/attempt receipts
cannot predate required policies or exceed the committed clock/revision.

Structural checks establish consistency, not historical provenance on their
own. The kernel's deterministic semantic replay verifies the actual actions,
costs, dice, event hashes, and resulting patches. Altering a receipt and merely
rehashing an event does not make the fabricated history valid.

## API

- `HIGHER_CULTIVATION_KINDS`: the exact two-command allowlist.
- `assertHigherCultivation(state)`: structural state validation; absent ledger is
  neutral.
- `previewHigherCultivation(state, command)`: pure authoritative readiness and
  immutable-by-comparison cost gate.
- `applyHigherCultivation(draft, command, gate, dice = null)`: revalidation,
  spending, one-step resolution and receipt construction.
- `higherCultivationRequiresRoll(state, command)`: true only for the appropriate
  major advance.
- `higherCultivationStage(state)`: owned current realm/substage projection.
- `higherCultivationView(state)`: owned stage, next requirements, attempts, fees
  and action readiness for UI.
- `higherCultivationValid(state)`: boolean validation helper for legacy realm
  lock integration.
- `verifyHigherCultivationMappings()`: verifies the six-realm source chain.

The module does not import the legacy cultivation resolver at runtime, so the
old label/validator may consult it without a circular runtime dependency.

## Verification

The pure tests cover every transition, every major tier's failure and fee,
resource and skill boundaries, lethal injury, exact gates, unexpected dice,
provenance, counter/receipt corruption, serialization, view ownership, and
numeric overflow. Integration tests earn the required skill levels through
actual commands, progress from the historical Qi Condensation state through
legacy Dao Seeking Peak, and then reach all 24 higher steps. They exercise
storage failure/retry/deduplication, both export formats, replay, forks, and
rehashed forged events.

## Authored higher-realm origins (V2 admission)

The V1 path remains unchanged. CHARACTER_CREATE_V2 can initialize a separate jianghu-higher-cultivation-v2 origin ledger only for advertised Earth Immortal, Celestial Foundation, Saint Transformation or Heaven Immortal openings. Each starts at its Early anchor with zero post-origin attempts and fees, no last attempt, and no fabricated mortal cultivation history. Earlier tier attempt counters must remain zero; subsequent attempts use the same local V1 gameplay costs and deterministic rolls. The RPG opt-in and higher admission are both explicit genesis receipts at revision 1 / tick 0. Immutable origin validation and semantic replay prevent changing the original realm to erase costs. Mortal-origin V2 ledgers may instead progress legitimately to Dao Seeking Peak and enter the ordinary V1 higher ledger. See EXTENDED_CHARACTER_CREATION_V2.md for exact contracts and the complete 94-opening mapping.
