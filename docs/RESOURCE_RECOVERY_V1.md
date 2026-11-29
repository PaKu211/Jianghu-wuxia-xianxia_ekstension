# Source resource recovery v1

## Scope and source rules

`resource-recovery.js` is an explicit optional policy layered on the RPG ledger.
Campaigns without `resourceRecovery` retain their previous HP/Qi behavior. The
new module affects the player character only. Willpower remains entirely owned
by `rpg-progression.js`, so settlement never recharges it twice.

The independent raw-source tests verify these numeric settings directly against
`worldpack/New World.json` → `resourceSettings`:

| Resource | Ordinary recovery per elapsed tick | True-rest multiplier | Owner |
|---|---:|---:|---|
| Vitality / HP | 1 | 2 | Resource recovery |
| Qi | 10 | 3 | Resource recovery |
| Willpower | 4 | 2 | RPG progression |

The source also explicitly permits consuming one Spirit Stone for 30 Qi and
provides victory ranges of 10–15 HP and 20–30 Qi. This policy selects the lower
endpoints, 10 HP and 20 Qi, without an additional random roll. A source currency
stone is spent from the existing wallet. The action does not fabricate an item
catalog entry or convert unrelated inventory into money.

Full sleep restores HP, Qi and Willpower. The fixed duration of 16 logical ticks
and the ten existing safe-rest shelters are explicit local playability policy.
They are not a claim that the source supplies a universal sixteen-turn sleep
duration. Meridian damage, poison, anatomy and soul-after-death mechanics are
outside this resource recovery contract.

## Commands

All three payloads are exactly `{}`. The new module does not change legacy
`REST_RECOVER` or any legacy consumable reducer.

| Command | Admission | Time and effect |
|---|---|---|
| `RESOURCE_RECOVERY_ENABLE` | Manual player action; RPG already enabled; living character | Zero ticks. Adds the ledger with no immediate refill |
| `RESOURCE_CONSUME_STONE` | Explicit manual or reviewed V3 action; one wallet stone; missing Qi; no recovery seal | One tick. Spends one stone and restores up to 30 Qi, followed by ordinary elapsed recovery |
| `RESOURCE_FULL_REST` | Explicit manual or reviewed V3 action; mapped shelter; living character; no ongoing bind/burn/frost/silence; at least one missing resource | Sixteen ticks. HP/Qi finish at their eligible caps; RPG settles Willpower once |

Costs are validated and paid before elapsed recovery. With this policy enabled,
a one-tick Qi technique may show a small or zero net Qi loss if ordinary
recharge offsets its validated source cost. A Spirit Stone can similarly add
30 Qi plus up to 10 from the elapsed action tick, capped by available capacity.
Neither behavior bypasses the initial cost/ownership/cooldown gate.

`WAIT` uses ordinary rates. `REST_RECOVER` and `RESOURCE_FULL_REST` use the rest
multipliers. A label such as “deep focus” or an AI description cannot activate a
rest multiplier, spend a stone, or enable the module.

## Timing and protections

The kernel settlement order is:

1. Apply typed status damage.
2. Settle resource recovery.
3. Settle RPG capacities, Willpower, seclusion deviation and major breakthroughs.
4. Clean up ability effects, then legacy combat expiry and journey evidence.

This order prevents a dead character from healing back to life. A seclusion
deviation occurs after ordinary recovery and cannot be healed by replaying the
same settlement. Ability cleanup follows the RPG phase so death from deviation
also clears temporary wards and restraints.

Elapsed HP/Qi recovery uses the smaller of the old and current capacities. If an
awakening creates a Qi pool from an old maximum of zero, its preceding sixteen
ticks cannot retroactively fill that pool. The awakening's explicitly granted
20 Qi remains intact. Increasing a capacity also does not remove a legitimate
resource grant already produced by the action.

A Qi recovery seal blocks exactly the logical ticks it covers, including its
expiry tick. `resourceQiRecoveryTicks` merges at most two old/new intervals, so
an already expired or replaced status cannot retroactively grant recovery for
its blocked interval. Saturated arithmetic handles large waits in constant
work, without loops proportional to elapsed time or unchecked multiplication.

## Verified second wind

A second wind requires a PC `ATTACK`, `COMBAT_CAST`,
`COMBAT_EQUIPPED_ATTACK`, or `ABILITY_EXECUTE` whose explicit target was alive
before the action and dead after it. A surviving PC receives up to 10 HP and
20 Qi; active Qi suppression still blocks the Qi portion. The receipt is
recorded even if a cap makes the actual gain zero.

Safe training spars, model claims of victory, waiting, unrelated status damage,
self-targeting, NPC actions and attempts to attack an already dead actor do not
earn this reward. No new experience, inventory, currency or quest completion is
granted. The ledger keeps a count and one latest victory receipt; semantic
replay proves the transition without an ever-growing second combat journal.

## Ledger and integration

The ledger format is `jianghu-resource-recovery-v1`, with policy
`jianghu-resource-policy-v1` and the pinned source SHA-256. It includes enable
and last-settlement revision/tick, counters for rest/stone/victory, cumulative
HP/Qi recovery, and one latest receipt for each explicit operation. The number
of ledger fields stays constant. It never stores lore or source prompts.

Exports are `RESOURCE_RECOVERY_KINDS`, `RESOURCE_RECOVERY_TERMS`,
`RESOURCE_RECOVERY_SHELTERS`, `previewResourceRecovery`,
`applyResourceRecovery`, `advanceResourceRecovery`, `assertResourceRecovery`,
`resourceRecoveryConflict`, `resourceQiRecoveryTicks` and
`resourceRecoveryView`. The settler returns an optional `'; …'` summary suffix.
The view is read-only and exposes only checked current options, public shelter
labels, rates and resource counters.

The kernel owns the optional ledger patch path and re-executes these events
through semantic replay. Identical settlement receipts are inert. Enabling the
module requires manual provenance; reviewed schema V3 admits only the two
explicit use actions. Full-rest and stone phrases are added after historical
local-parser patterns, preserving legacy precedence.

## Acceptance evidence

`tests/resource-recovery-v1.test.js` checks independent source rates, opt-in
preservation, cost atomicity, rest multipliers, capped healing, no resurrection,
seal interval overlap and expiry, old-capacity accounting, exact second-wind
conditions, duplicate settlement, huge waits and forged ledger rejection. Its
isolated deficit/status probes are synthetic and are not represented as earned
campaign history.

`tests/resource-recovery-integration.test.js` uses real command-built campaigns:
reviewed stone/full-rest, a lethal combat transition, duplicate dispatch,
rejected provenance, modified event detection, both save formats, replay and a
pre-enable fork. The RPG integration suite separately tests an actual mortal
awakening with recovery enabled to verify that the new Qi capacity is not
retroactively refilled. Native host and physical-device acceptance remain
separate release gates.
