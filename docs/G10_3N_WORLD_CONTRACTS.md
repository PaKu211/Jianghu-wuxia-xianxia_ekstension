# G10.3N — Canonical events, quests and local contracts

Baseline alpha.59; candidate alpha.60. Narrow JSDoc contracts cover public timed events, Foundation quest, player-attested story outcomes and local jobs. Exact key checks retain the plain-object requirement. No new dependency, save format, event script evaluator, reward system or gameplay balance change.

Direct helper guard changes: contract apply verifies the gate against current command/state, including authored terms and tick, then calculates payment, earned and count before mutating. Quest accept checks current eligibility and revision/tick. Narrative apply rechecks supported kind, note and gate. Ambient enable checks current eligibility and refuses duplicate activation. Advance requires the corresponding draft ledger. These helpers are not an authentication interface; kernel/repository remain authoritative. Valid historical kernel commands retain output and hashes. No new performance claim; rechecking adds limited work for those actions.

Tests: five runtime negative cases; five negative compiler calls; differential schedules at boundaries up to MAX_SAFE_INTEGER, all 94 story starts with tracked/untracked views, three-seed local job projections, actual predecessor quest/narrative/job campaigns in V1/V2 and continuation; full final-archive regression and selected stress. Full strict and native gates remain open.
