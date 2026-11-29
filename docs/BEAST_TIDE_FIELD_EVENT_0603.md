# Beast Tide Rising — 0.60.3-alpha.1

Development alpha; local field-event pilot. Requires explicit activation of the field-events catalog in Creator Tools. Older saves retain their previous catalog until activated.

## Source contract
`Beast Tide Rising`, objective `witness_the_wrongness`, completion event `nq_bt_rising`, quest-init trigger `qw_sect_beast_hall`. The source trigger includes multiple effects and negative event-completion guards for `nq_beasthall_wander` and `nq_bt_rising`. This adaptation projects only the tide offer and its local opening event, preserving the guard identities. The Beast Hall initiation event has no mechanical producer in this pilot and is not marked complete. No arbitrary source script execution. Original world, public map and lorebooks remain unchanged.

## Player flow
Travel to Spirit Beast Forest, activate the catalog explicitly, accept the offer, survey Eastern Approach, move to Outpost Clearing, then survey again. Both surveys must be after acceptance, valid engine actions, and respect the existing survey cooldown. At the outpost, choose to carry relief supplies (8 ticks, 2 HP) or clear a safe passage (12 ticks, 0 HP). Costs are engine balancing, not authored numbers. The actor must be alive and able to act, above half vitality, with adequate meridian integrity, without conflicting combat/status/seclusion/movement restrictions. This is an abstract local assistance action, not an item transfer or simulated beast rescue. No inventory, currency, relationship or beast bond grant; no global tide resolution or cause revelation.

The mechanical receipt binds the source event, accepted quest, ordered survey revisions, area, choice, tick and HP cost. A story-only attestation is reversible and never completes the mechanical event; retract it to take the mechanical route. Creator Tools resource edits and provider suggestions are not event evidence. Player can decline, leave, or choose ordinary roleplay. The existing Permafrost policy remains distinct and is not reimplemented.

## Verification
`node --test tests/beast-tide.test.js` (18 tests). `npm test` or the full Node test command used in the release evidence. `npm run typecheck`. Offline browser bridge: `python tests/beast-tide-ui.py` (requires local Chromium and Playwright). Baseline differential: `JIANGHU_BASELINE_0602=/absolute/path/to/old/jianghu-engine node scripts/verify_field_event_0602_upgrade.mjs`. Review the release evidence for actual outcomes and limitations; do not infer native host/provider readiness from local UI tests.
