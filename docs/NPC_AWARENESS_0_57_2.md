# 0.57.2 — Social intelligence & environmental awareness

Opt-in `NPC_AWARENESS_ENABLE` (manual UI, outside combat, living PC, existing social intelligence). No tick, item, currency or relationship grant. Branch activation is permanent, manual goal modes still override personality risk.

- Auto cautious NPCs avoid local hostile combat and direct unresolved hostility at any realm gap. Industrious avoids an equal-or-higher realm; ambitious avoids a gap of at least two realms. Realm is an abstract visible/sensed power proxy, not an aura concealment model. No automatic attack, retreat, travel or knowledge of remote fights. Closing combat tick is still exposure. Reconciliation or leaving the area can remove the direct risk; manual goals bypass the personality policy.
- Only successful same-tick peer harvests associated with a quota miss after ordinary eligibility/custody gates are recorded. No attribution for a quota already consumed earlier by unseen workers. A receipt identifies one contemporaneous holder, not a malicious actor. 512 bounded records; recording stops at capacity.
- Seller ranking is `2 * capped trade familiarity + 2 for reciprocal exchange - capped directional same-tick contention` (familiarity capped at 8, contention at 4); stable previous rotating order breaks ties. No new eligibility, item, currency, or price path. Real funded transactions remain authoritative.
- Player-facing cooperation requires two directions of witnessed exchange and currently local living participants. Only witnessed local contention receipts are projected. Offscreen facts may affect participating NPCs but are not projected as player knowledge. Abstract same-area observation, not line of sight.
- Not a generalized belief graph, loyalty/affection system, canon NPC expansion or world-hazard simulation. No new reward. Creator edit/cheat paths retain prior permissions.

Tests: `npm run test:npc-awareness`, `npm run test:npc-awareness:browser`, `npm run test:npc-awareness:stress`. Differential: set `JIANGHU_BASELINE_0571` to an extracted 0.57.1-alpha.1 source root and run `npm run verify:npc-awareness:upgrade`.
