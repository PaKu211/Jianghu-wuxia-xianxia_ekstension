# Persistent NPC goals (0.55.1)

Optional, branch-local extension of the combat ledger. Requires NPC livelihood (and its prerequisites), manual enable. Set via manual UI or reviewed V3 `NPC_GOAL_SET {npcId,mode,target}` for a living local recruited custom NPC; setting or resetting is a zero-tick command, no grant. Existing Creator edits and explicit gameplay approvals remain separate. Up to 64 goals, retained after dismissal/death and in export/import/forks.

| Mode | Target | Decision |
|---|---|---|
| balanced | level 3–40 | Enrolled gathering to 3 herbs if at plot, then enrolled training to level target; rest otherwise. |
| cultivate | level 3–40 | Enrolled training until target, rest otherwise. |
| gather | stock 1–3 | Enrolled gathering until stock target, rest otherwise. Stock goal reopens if inventory falls. |
| rest | 0 | Suspend both, normal downtime recovery. |
| legacy | 0 | Restore historical assignment priority; do not erase goal journal. |

Goals do not enroll a task, resume a paused task, move NPCs, pay for resources or bypass realm caps. Foundation advancement remains explicit and material-gated. Travel/death/engagement cannot earn work or practice. Timing is reevaluated at actual activity or peer-market boundaries; the old path remains when no non-legacy goals exist. One work or practice credit per eligible NPC tick. NPCs offscreen continue authorized work/training. Local narrator data marks goals, own encounter memory, and open authored faction reports scoped to a specific observer (eyewitness, player report, local relay); no hidden data or persistent belief graph. Report mediation and relay use previous rules. The player-facing journal remains separate.

Balance choices are engine policy, not canonical NPC personality. No autonomous new goal invention, autonomous Foundation attempt, high-realm material gathering, full long-term beliefs or emergent story arcs yet. Native host and live model not certified.

Iteration: read-only goal diagnostics distinguish completed targets, explicit rest, engagement and unmet prerequisites (missing/paused assignment, wrong plot, Foundation gate or lifetime cap). UI and GM use the same local recruitment eligibility as the reducer, and expose blockers without auto-enrolling or granting anything. No extra state or save format change.
