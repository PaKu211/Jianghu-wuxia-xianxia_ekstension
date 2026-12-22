# NPC group encounter foundation (0.50)

## Purpose and compatibility

`NPC_GROUP_ENABLE {}` is manual-only, one-way per branch, requires NPC combat and tactics and no active encounter. It adds `npcCombat.party` (`jianghu-npc-group-v1`, enabledRevision, encounter). No migration of old serialized states, ruleset or raw world JSON. Solo commands retain their original settlement, draw indexes and wire encoding. Old save formats V1 and V2 use the same semantic replay. New commands require this version or later. The group opt-in itself creates no NPC, grant or tick.

## Exact actions

| Action | Payload | Origin |
|---|---|---|
| NPC_GROUP_ENABLE | `{}` | manual-ui only |
| NPC_GROUP_BEGIN | `{npcId,secondId,thirdId,companionId}` | manual-ui or reviewed GM V3 |
| NPC_GROUP_FOCUS | `{targetId}` | manual-ui or reviewed GM V3 |

Use exact local managed IDs (`encnpc_a_NNN`, `encnpc_c_slug`); `secondId`, `thirdId`, and `companionId` can be `none`. The encounter has two or three distinct living opponents, or exactly one opponent when a distinct custom companion is present. A companion must have no unresolved hostility. All participants must be co-present at start. No free authored follower allegiance or teleport. Group stakes are hostile only, zero ticks at start. The first NPC is the initial focus; enemy IDs sort in ascending code-unit order for replies. Normal attacks and supported casts require focused target; switching focus is a committed zero-tick action, not a turn. `NPC_COMBAT_RETREAT` settles all pending enemies. `NPC_COMBAT_YIELD` accepts only the focused enemy under old surrender criteria. Existing restrictions on travel, long waits, and out-of-encounter attacks remain. V4 cannot initiate group actions. Explicit vital edits are still inactive-only for managed NPCs, and PC edits use existing permissions.

## Deterministic round

1. Player action and periodic status resolution occur in existing kernel. Settle all dead pending enemies in stable order; clear their target-bound statuses. If player survives and opponents remain, advance the group round once.
2. A living companion makes one physical strike against focus (or first remaining enemy if focus resolved). If blocked, records no roll/damage. No invented companion techniques. Realm hierarchy, shared armor, wards, and NPC guard apply.
3. Surviving unresolved enemies make one reply each, sorted by stable ID. Existing authored tactical selection applies, including Qi expenditure, cooldown, heal, guard, yield and fallback strike. Attack target: living party member with lowest HP fraction (tie goes to PC); tactical choice itself uses PC realm/round as legacy policy. Heal/guard/yield/blocked receipt targets acting NPC, not player. Guard is independent per enemy, one next-tick impact; switching focus cannot reset it. Global player status slots remain bounded singletons.
4. On player death, stop replies and settle remaining foes as defeat; on retreat, settle pending foes as retreat. When no pending foes remain, group status is victory, retreat or defeat. Surrender is not a kill. Dead companion persists, no reward for companion death. Combat participants do not receive downtime recovery while engaged; authored opponents cannot be met while engaged. Original local schedule resumes for eligible survivors once resolved.

Player RNG index 0 is unchanged. Sorted enemy slots use 10,18,26 for replies; group loot draws are the corresponding slot plus 2..5. Companion reply index 40. No shared rolls between actors or loot. `lastRound` holds bounded structured actions; journal and replay retain previous actions. `outcomes` holds each enemy's resolution within the latest group; older groups are in journal. Last solo-compatible outcome/reply fields remain available. Snapshot validation checks roster, scope, timing, outcomes, memory, receipt shape and guard consistency; semantic replay is needed for full historical proof.

## Economy, social and AI

A hostile enemy kill while the PC is alive can create exactly one existing NPC reward entitlement, with independently derived material/item/currency outcomes. This is the same identity ledger used for solo; subsequent revival does not reset it. Claim after entire encounter, at local drop location. Items are unique under existing reward pool rules; blocked claim can be retried after explicit inventory adjustment. No new inventory path or direct grant, no reward splitting to temporary companion, no XP level increase. Existing recovery may grant at most one second wind per command (first newly earned group kill in roster order), not per killed actor in a round. Memory and social ledger record each hostile settlement; no automatic faction witness or report. A killed companion does not become a hostile kill receipt. All state/event changes are committed through existing repository transaction and semantic replay.

Creator panel exposes opt-in, group configuration, focus, per-NPC state, last actions and old loot controls. GM V3 may propose begin/focus, with exact fields and review; local explicit `focus NAME` / `fokus NAME` maps to a unique remaining foe. Manual activation only; model cannot inject outcomes, rolls or rewards. Narrator context contains bounded local group facts. V4 item/currency/resource/ability/NPC edits keep old permissions.

## Scope and limitations

Hostile group only, at most 2 vs 3, including a 1-v-1 encounter only when a companion is present. Temporary custom companion with old mortal baseline stats and one physical reply; no permanent recruitment, trust progression, group movement, authored companion allegiance, formations, summons, initiative by speed, AoE, targetable allied healing, custom tactical loadout, or full 632 ability coverage. Generic group participation does not prove a canonical beast bond, authored hunt/tracking, or companion-trust progression. Deterministic order is a balance decision rather than world canon. No new dependency. No native host or live provider acceptance. See release report for actual verification.
