# NPC Tactics 0.48 — policy v1

## Enable and compatibility

`NPC_TACTICS_ENABLE {}` is a manual PC command only, after enabling NPC Combat and realm combat hierarchy, while no encounter is active. It is branch-local and one-way; no time or resources are granted. Unactivated 0.47 histories keep their old behavior and optional ledger absence. Histories containing the new command cannot downgrade to 0.47. The original world JSON is unchanged.

## Tactical selection

`build_npc_tactics_index.py` derives a public projection from the source-pinned 343 NPC roster, using a curated allowlist of 17 named abilities. 105 NPCs have 130 mapped assignments. The ability name, positive Qi requirement, cooldown, bonus, and assignment come from the raw source. Other authored requirements and complete prose effects are not interpreted; assignment establishes NPC competence in this limited component. Physical fallback is available to all bound combatants. Custom NPCs are currently mortal and lack a custom tactical loadout.

Decision order: an outmatched (at least two stages below), wounded (at most half HP) hostile NPC may yield. Immobilization blocks the reply before tactics. Qi-blocked NPCs, mortals, and NPCs with broken meridians fall back to physical strikes. A ready heal is chosen at <= half HP if its full amount can be used. At <= two thirds HP, same/lower realm NPCs may use a ready guard. Otherwise probe physically first; from round two choose ready attacks, favor lower cost on rounds two/three when healthy, otherwise the largest bonus. Attacks are chosen only within a gap of one stage below or better. Choices are deterministic (stable ordering). Cooldowns and Qi are charged on attempted named casts, even if a strike misses. Reply draw index 1 is unchanged. No automatic power-ups, extra actions, or loot roll from named techniques.

A named strike adds the source bonus to the existing strike base and selects physical/Qi modifier. Armor, hit and realm rules remain those of 0.47. Guard uses twice the bonus, one positive hit on the next tick only, after other defenses and before the realm HP floor; it is not protection against periodic hazards. Healing restores twice the bonus, capped by missing HP. These simplified formulas are explicit engine policy, not a full implementation of authored technique descriptions. Named abilities are not made available to PC by this policy.

## Recovery and consequences

Each elapsed global 4-tick boundary grants living bound NPCs 5% max HP (floor, min 1), 10% max Qi (floor, min 1, capped), and 2 meridian integrity, unless they were/are the opponent in an active encounter. Recovery is capped; no resurrection or realm changes. Time-free commands do not trigger recovery. The global-boundary rule is not per-NPC sleep tracking or injury treatment. Calculation is proportional to bound NPCs, not skipped tick count. It does not require a model or device clock.

Encounter settlement records duel/hostile counts, last outcome and stakes/revision, and first earned hostile kill (0/1) for each NPC after tactics enablement. Earlier 0.47 events are not retroactively converted into memory. Revival and subsequent kills do not reset loot entitlement or increment the first-kill count. Direct social approaches for audience/local guidance to an authored NPC with recorded hostile encounter are deferred; greeting and trade continue on prior rules. There is no automatic spread of private knowledge. Faction historical first-kill totals are a derived public-world summary, not a faction reaction, current death count, or automatic reputation change. No reconciliation path yet.

## Authority and limits

Existing V3 reviewed gameplay proposals and V4 Off/Review/Auto creative edits keep their permissions. Enablement is manual-only. Player retains explicit edits to items, currency, resources, NPC HP/Qi and revival under original constraints. They do not earn outcomes or claims. Single-player single-opponent encounter, no party/formation AI, no multi-target, no autonomous travel wars, no all-ability implementation. Narrator sees bounded committed action facts, never adjudicates outcomes.

## Reproduction

From this source root: `npm run test:npc-tactics`; `npm run verify:npc-tactics:index`; `npm run test:npc-tactics:browser` (Python Playwright + Chromium); `JIANGHU_BASELINE_047=/path/to/0.47/jianghu-engine npm run verify:npc-tactics:upgrade`. Full local regression: `node --test --test-concurrency=4 tests/*.test.js`; typecheck: `npm run typecheck`. Native host and live provider acceptance are separate gates.
