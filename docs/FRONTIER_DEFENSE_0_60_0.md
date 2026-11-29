# Jianghu Engine 0.60.0-alpha.1 - Frontier Siege pilot

Development alpha; local encounter-backed objective, not a complete siege simulation. Existing campaign mechanics remain opt-in and player-led. Back up campaign and extension before upgrading.

## Player path

1. Enable World Expeditions, NPC Network, Expanded Authored Quests, Combat Power and NPC Combat (Creator Tools). Travel to Ashen Frontier Fort, accept Frontier Siege, meet Captain Yeo-Ra Shingun, survey War Room. Complete briefing, courtyard drill and gate inspection through World Director.
2. Select Frontier Siege in World Director and return to the gate when the dusk countdown is zero (ticks 72-79 of the 96-tick cycle). Select **Begin dusk defense**. This is a voluntary scenario; do not start unless prepared to fight. A calm, living player with more than half HP and no conflicting active encounter or story attestation is required. The historical captain briefing is required; an available bound captain cannot be dead or hostile. There is no automatic captain combat actor or allied unit.
3. Use Strike vanguard, existing combat controls, an earned surrender, or Retreat. Ordinary techniques and resource management are available subject to existing guards. The scenario has a deterministic combat proxy (Qi Condensation, level 11, 68 HP at spawn). No scenario-specific payout, loot orb, XP award or faction effects. Ordinary gameplay effects, if any, still follow existing rules. NPC tactics are optional; hostile replies can kill the character. Dusk start is once per branch; fork from a pre-attempt revision or restore a backup to retry.
4. Repelling the vanguard alone does not complete the objective. Remain at the gate until the first dawn, or use Stand watch until dawn. If combat lasts past dawn, the objective can only finish once the opponent is repelled. A time-advancing action while the living character remains at the gate counts toward the watch. Leaving, player death, another active encounter, or story attestation closes it without verified defense. This is a bounded location/time condition, not a simulation of continuous vigilance, waves, troops, or fatigue.
5. The first authored objective receives `frontier-defended` only after verified repulse and watch. The second objective (`resolve_the_seal_flaw`) remains open. The player can choose narrative resolution; no evidence of actual seal diagnosis, repair, concealment, reporting, or faction response is fabricated.

## Flexibility and safety of saves

Existing Creator Tools and reviewed actions remain supported. Explicit player resource/restore/item/currency/admin edits while the scenario fight is active mark `resourceEdited`; this is not a universal anti-cheat system or a claim that an unmarked character was never edited. No edit to the scenario opponent's vitals is allowed. Normal NPC edits and regular combat remain unchanged. Roleplay attestation remains distinct from mechanical evidence; retract a conflicting story-only first objective before starting. Use a backup when downgrading after using new actions. V1/V2 save and fork histories are preserved by the existing event stream, rather than migrating historical events.

## Technical outline

`QUEST_FRONTIER_BEGIN` (manual UI, empty payload) adds the scenario to the existing NPC combat ledger. The encounter uses the normal combat kernel, existing deterministic RNG and turn guards. `FrontierDefense` records a versioned policy, start, dawn, resource edit flag, combat result and watch result. The quest resolver cross-checks the receipt and semantic replay verifies it. The normal NPC reward and social-outcome writers are not called for the scenario. No additional AI request, no private world export, no arbitrary script execution.

The 96-tick cycle, dusk range, adversary, combat stats and local watch are engine adaptations, not new authored facts. The authored quest requires defending the fort at dusk, followed by a choice about the Mandate Seal; full raid, captain fighting at the wall, and actual seal consequences remain future work. See the release evidence for the actual scope of verification.
