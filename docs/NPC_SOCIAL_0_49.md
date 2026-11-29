# NPC social policy 0.49 — local conflict news v1

## Activation and authority

`NPC_SOCIAL_ENABLE {}` requires enabled NPC combat and tactics, a living PC, manual UI origin, and no active encounter. One-way, branch-local, time-free. No new field or behavior for prior unactivated histories. Earlier 0.48 hostile memories remain available; the enable tick is their conservative reconciliation cooldown baseline. Earlier 0.47 kills with earned reward receipts may be explicitly reported, but unrecorded 0.47 grievances are not invented. No raw world changes, new factions, or dependencies.

`NPC_RECONCILE {npcId}`, `NPC_CONFLICT_REPORT {npcId,witnessId}`, `NPC_CONFLICT_MEDIATE {npcId}` require the manual PC or reviewed V3 origin. V4 creative and auto paths do not accept these as edits. All three spend one tick, are atomic, and never modify XP, inventory, currency, combat memories, or loot entitlement. No social action during an active encounter. The established combat recovery, appointments and time advancement still apply normally to elapsed ticks.

## Direct relationship policy

The 0.48 tactical memory continues to record total hostile encounters and duels. Each new hostile settlement records the latest hostile revision and tick. `unresolved = max(0, hostile - reconciled)`. Reconciliation consumes one unresolved grievance, requires a living bound NPC currently present (authored schedule or custom definition location/area), and at least 8 ticks since activation, latest hostile settlement, or previous reconciliation. No fabricated meeting necessary for a first-hand opponent. A later hostile encounter adds a new grievance even after prior reconciliation. Revivals do not change history or permit another earned kill entitlement. Custom NPCs can reconcile but do not acquire authored faction membership.

An unresolved authored NPC grievance defers audience/local-guidance requests. After this opt-in, either direct grievance or known open faction conflict also blocks new appointment requests. Greeting and role-based trade remain available; existing pending/invited appointments remain governed by their original snapshot policy and are not retroactively cancelled. Ordinary familiarity and reliability remain independent, so removing a conflict barrier is not a guaranteed audience, friendship, allegiance or invitation. This version does not add positive duel respect, romance, or a new affection meter.

## Explicit report and local reputation

Only a first earned hostile kill with an existing reward receipt and source-authored valid faction membership can be reported. A different public authored member of that faction must be co-present, alive/available, and previously met. The victim need not be dead now: the receipt is historical and explicit revival does not erase it. A cheat-only death or duel cannot be reported. One report per victim per branch history; new command IDs, revival, mediation and duplicate dispatch do not create another report.

The reporting location and area, witness identity, tick and revision are recorded. The recipient knows at the end of the report action. The report becomes available to other same-faction NPCs in that **reporting location** at `reportedAt + 8`; this is a deterministic local chapter relay, not global reputation or an assertion of physical communication witnessed in lore. A different faction or remote chapter does not receive this information, and no unreported kill becomes public automatically. No invented witness, caravan route, faction war, retaliation, or secret disclosure. Reports can be made at a later location than the original kill if a valid faction member is met there.

A report remains historically recorded, and the local open-report count supplies social pressure while unmediated. Publication is derived from absolute logical time; no per-tick loops or extra events. Waiting in one chunk or many does not change its publication deadline. The relay is considered dispatched on report acceptance; later witness death does not cancel delivery. This policy does not simulate individual couriers or message interception.

## Mediation

After at least 16 ticks from publication, the original witness must be available in the reporting location and co-present. Player must have familiarity >=3 (existing Living World greeting/approach system) or appointment reliability >=2 (kept/missed appointments), and no unresolved direct grievance with the witness. Repeated `MEET_NPC` commands alone cannot satisfy the trust gate. Mediation records its own tick and revision, resolves only the selected report's open social pressure, and retains the full historical receipt. It cannot erase other reports, direct hostility with another NPC, faction historical casualties or loot. If witness dies or becomes inaccessible, that report cannot be mediated through an alternate witness yet. Multiple reports stack; each must be resolved independently.

## Save and prompt contracts

Optional `npcCombat.social` exact ledger fields are checked against tactic memory, authored faction identity, earned reward receipts, historical witness schedule and meeting evidence, time/revision bounds, and mediation pairing. Semantic event replay re-derives actions, including historical locality and eligibility. Export/import, duplicate dispatch and fork semantics use the existing repository. Snapshot assertions alone cannot establish a complete historical proof; use semantic replay. The bounded narrator receives up to three local grievance/open-report facts, under its existing byte budget, and is instructed not to treat them as canon allegiance or to spread unreported conflict. Creator UI displays local relationship and report status, cooldowns, eligible witnesses, and preview denial reasons; direct Indonesian/English commands and V3 prompt hints use exact stable IDs. No host or provider calls are required by the policy.

## Verification

`npm run test:npc-social`; `node scripts/audit_npc_social.mjs`; `npm run test:npc-social:browser` (Python Playwright + local Chromium); `JIANGHU_BASELINE_048=/path/to/extracted/0.48/jianghu-engine npm run verify:npc-social:upgrade`; `npm run typecheck`; `node --test --test-concurrency=4 tests/*.test.js`. The full historical `npm run verify` pipeline is distinct; consult release REPORT/EVIDENCE for actually executed gates. These timings are balancing defaults, not source-lore constants. No native host or live provider certification.
