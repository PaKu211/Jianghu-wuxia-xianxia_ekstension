# M8.2D2 — Typed elemental damage and bounded status pilot

Version: 0.27.0-alpha.31. Baseline: exact 0.26.0-alpha.30. Native host/provider acceptance remains open. The original worldpack is immutable.

## Source evidence vs local policy

The authored descriptions of Flame Palm Strike (spiritual fire continues after impact), Flame Blade - Azure Lotus (lingering flame Qi), Ice Blade - Frozen Star Slash (frost propagates through meridians), and Ice Prison Bind (fire Qi melts the ice faster) motivate the pilot. The named abilities' skill requirements, Qi cost, cooldown and source identity are taken from the pinned public registry. The numerical damage additions, exact durations, settlement timing, direct hit resolution, area restriction and thaw behavior below are **local Jianghu balancing**, not upstream algorithms.

| Technique | Source requirement | Source Qi / cooldown | Local direct damage bonus | Local periodic status |
|---|---|---|---:|---|
| Flame Palm Strike | Fist Technique 8 | 20 / 2 | 6 fire | burn: 3 HP/tick, 3 ticks |
| Flame Blade - Azure Lotus | Sword Art 10 | 30 / 5 | 10 fire | burn: 3 HP/tick, 3 ticks |
| Ice Blade - Frozen Star Slash | Sword Art 10 | 30 / 5 | 10 ice | frost: 2 meridian/tick, 3 ticks |

## Contract

- Existing `COMBAT_CAST` is used, manual-ui/player only. New typed casts require `sourcePower` opt-in, exact name/target payload, learned ability, prerequisites, cooldown, Qi, local live target. Source ability cost-only activation remains distinct and cannot create a status. Existing seven effect mappings and old public list exports are preserved; the new supported list includes ten.
- Direct hit uses the existing d20 threshold and bounded realm modifiers; earned Fist Technique or Sword Art is used for these casts. Source cost is debited and cooldown recorded on both hit and miss. A positive penetrating hit at equal/higher realm may apply a status if the target survives. A positive fire hit at equal/higher realm clears the same target's Ice Prison Bind; no general dispel implied.
- Status state is optional `sourceStatuses` with exact version `jianghu-typed-status-v1`, two slots (`burn`, `frost`) and null/records of `ability`, `targetId`, `castTick`, `expiresAt`. No user-supplied effect magnitude, status type, tick or duration. One slot of each kind across the PC's targets; new successful status of same kind replaces its previous slot, including when source ability differs. Different slots coexist. Recast is action-first; replaced slot does not tick in that commit. Failed/missed cast cannot refresh the old slot; a surviving old slot settles normally with elapsed time.
- Settlement is action-first, then periodic damage for ticks strictly after castTick and before or equal to expiresAt, in chronological order, burn then frost at equal tick. At most six scheduled impacts per command irrespective of WAIT duration. Damage floors/clamps; dead targets clear both slots; death of caster, separation of location/area, higher target realm, or expiry clears the relevant slots. No periodic RNG, host call or background timer. Periodic effects do not use ATTACK barrier consumption. No resurrection, rewards, loot, XP or base stat changes. Direct skill action still precedes status settlement; this is not a continuously simulated timeline within a multi-tick action.
- Typed state and event receipt use the same campaign repository, exact validation and semantic replay. Old snapshots without typed state remain byte-identical on import. Structural validation does not authenticate arbitrary external checkpoints. New saves are not guaranteed to load in earlier software.
- UI combat panel and read-only HUD/narrator summaries expose active bounded effects and expiry. New effects do not require an additional model call.

## Limits

This is a local two-status, three-technique pilot, not a generic elemental affinity system. No innate resistance/weakness, poison, universal cleansing, cold Qi drain, area-of-effect petals, damage-type armor, new weapon prerequisite, NPC typed casting, or full source ability semantics. Blade abilities use source skill gates but do not yet enforce an actual equipped sword. Statuses end at area separation for local scope, unlike a potentially persistent spiritual burn in authored fiction. `Flame Blade` is single target only. No extraordinary conditions for upward defeat, no substage scaling or full character-level/realm reconciliation. Player confirmation/manual UI still required; GM whitelist unchanged. Native hosts and real providers remain untested.

## Acceptance

Run `npm test`, `npm run test:stress`, `npm run test:m82d2:stress`, predecessor save import verification against exact alpha.30 and `npm run test:m82d2:chromium`. Source and final ZIP regression, world generator checks, privacy/CRC/hash validation. See external release verification log for actually executed gates. No native acceptance claim.
