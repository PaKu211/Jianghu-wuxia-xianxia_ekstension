# Persistent Custom Party & Tactical Profiles (0.50.1)

## Policy and compatibility

`npcCombat.roster` is absent in legacy saves. `NPC_PARTY_ENABLE {}` is manual only and requires the existing group module and no active encounter. No automatic migration, grants, moves, or recruitment. State policy `jianghu-npc-roster-v1`, enabled revision, members and profiles. Group mechanics, draw slots, source hash, reward entitlement identity and journal event format remain unchanged. Commands replay semantically using the same kernel; historical saves remain readable by the newer binary. Older binaries cannot replay new commands.

## Commands and gameplay

| Command | Authority | Payload / effects |
|---|---|---|
| NPC_PARTY_ENABLE | Manual | {} |
| NPC_PARTY_RECRUIT | Manual or reviewed V3 | {npcId}; local living met custom NPC; no unresolved grievance; capacity 4; binds actor if needed; zero ticks |
| NPC_PARTY_DISMISS | Manual or reviewed V3 | {npcId}; existing member; no active combat; zero ticks; remains at current anchor |
| CREATOR_NPC_PROFILE | Manual or authorized V4 | {npcId,realmId,abilities}; custom definition, not yet bound; up to 3 distinct supported technique names; explicit creator operation; no grants; freezes on first binding |

Recruitment does not grant loot, faction rank or new social facts. Dismissal does not erase wounds, cooldown, identity or combat history. Party members cannot be enemies; after opt-in a group companion must be a recruited living local member. A member still belongs to the roster if dead or stranded, and cannot fight until alive and local. `CREATOR_NPC_VITALS` can revive explicitly without automatically relocating them or resetting entitlement. On a committed player move, living co-present members move with the player and their Studio anchors follow; unsupported destinations, dead or remote members stay put. Roster movement uses the same verified location and area maps. Co-presence after a reunion allows following again; dismissal stays at the last anchor. Other members do not act in combat. Custom NPC activity estimates still use the prior Studio policy, not a fully simulated companion schedule.

The profile realm chooses the low end of its level band (mortal 3, then 11/26/41/56/71/86/101/116/131/146/161/181), using the existing NPC stats formula and weak tier. This is explicit custom creation, not earned breakthrough or canonical character editing. An unprofiled custom NPC remains mortal. Abilities are from the 17 source-pinned public components; costs must fit max Qi, Uncultivated may only have no Qi-costing abilities. Profiles can be revised until first binding (recruit or combat); no retroactive edits to a bound realm/loadout, to preserve cooldown, guard and reward receipts. Named techniques are bounded components, not the full lore effects or arbitrary Studio technique definitions.

Companion acts at the old slot 40, after player action and before enemies. Self-heal takes priority at <= half HP if sufficiently injured; guard when <= two-thirds HP and enemy realm is equal/higher; named attack from round 2 if not outmatched by >=2 realms; otherwise physical strike. Healing/guard target self. Qi block / empty Qi / meridian failure restrict techniques; immobilization prevents action. Named casts consume Qi and independent cooldown even on miss. Guard absorbs one next-tick hit via existing defense pipeline. Companion never performs an enemy yield or gets a first-kill entitlement. Enemy custom profiles use the same existing tactical resolver. Latest group round tracks companion action without overwriting last enemy reply. Kill settlement, loot claims and second wind retain 0.50 semantics.

## User and agent

Creator Tools > NPC Combat & Loot contains enable, recruit, dismiss, roster status, realm/technique selectors, explicit profile save. Use World Studio > Meet before recruitment. Select group companion as before (now filtered to recruited local members). `rekrut NAME` / `recruit NAME` and `dismiss NAME` / `keluarkan dari party NAME` are exact V3 shortcuts if unambiguous. V4 profiles require existing Off/Review/Auto permission; V3 remains review-only, no auto recruitment or model activation. Model output cannot set outcomes or earned rewards. Existing item/currency/vitals edits unchanged.

## Validation

`npm run test:npc-roster`; `npm run test:npc-roster:browser`; `npm run typecheck`; `JIANGHU_BASELINE_050=/path/to/0.50/jianghu-engine npm run verify:npc-roster:upgrade`; `node --test --test-concurrency=4 tests/*.test.js`. Browser offline is a DOM/Node repository bridge, not native host acceptance. No new dependency or world JSON edits.

## Limits

Custom-only roster, up to 4 members and 1 deployed companion, 2–3 hostile enemies. No authored recruitment, party wages, formation, permanent loadout edits after binding, group duel, summoned beasts, autonomous progression, loot splitting, party-targeted heal, or custom technique effects for NPCs. Native host/live provider not tested. Alpha.
