# Paid world work V1

World work supplies an explicit, renewable income route in each public realm.
This closes a progression dead end for zero-wallet origins in Earth and Heaven:
the historical paying jobs and herb sales are in the Mortal Realm, while public
world expeditions deliberately do not cross realms.

NPC names, home locations, and home areas below are authored public facts.
Employment, service labels, durations, and wages are versioned **local engine
policy**, not claims that a canonical NPC offered a quest or promised a reward.

| Job ID | Public issuer | Location / home area | Realm |
| --- | --- | --- | --- |
| `amber-brew-service` | Brew Sister Yoon | Amber Brew Village / Brew House | Mortal |
| `stillwater-dock-service` | Dockmaster Pil-Du | Stillwater Port / Reflection Dock | Earth |
| `godfall-market-service` | Godfall Merchant Chae | The Godfall Market / Market Floor | Heaven |

The current scheduled NPC area, rather than an invented fixed room, determines
co-presence. The UI exposes a route and meeting step separately from accepting
work. It does not grant familiarity or make an NPC travel to the player.

## Player actions

Enable world expeditions V2 and the public NPC network V2 first. Then explicitly
enable work. Activation has no reward and consumes zero ticks.

| Command | Payload | Time | Result |
| --- | --- | ---: | --- |
| `WORLD_WORK_ENABLE` | `{}` | 0 | Enables the local policy; manual player action only. |
| `WORLD_WORK_ACCEPT` | `{jobId}` | 0 | Opens one job after an actual local meeting. |
| `WORLD_WORK_SHIFT` | `{ticks:32}` | 32 | Completes work and records 4 stones pending. |
| `WORLD_WORK_SHIFT` | `{ticks:128}` | 128 | Completes work and records 16 stones pending. |
| `WORLD_WORK_COLLECT` | `{}` | 0 | Pays the pending amount exactly once and closes the job. |

Accept, shift, and collect each require a living player and the met issuer to
be currently co-present. Shift additionally rejects legacy immobilization and
expanded binding or rooted defenses. Work consumes no Qi, materials, or fee.
Only 32 or 128 ticks are accepted. A shift cannot run while a payment is pending.
Waiting, travelling, enabling a module, or accepting a job never pays wages.

The NPC may move according to the existing local routine after a long shift.
The player must find the issuer again before collecting. The elapsed world
clock still runs ordinary status, recovery, and RPG settlement. This module
does not heal, resurrect, suppress hazards, or pay a dead character. Pending pay
is distinct from wallet funds until collection succeeds.

Collection closes the job. The player can accept another legitimate shift and
repeat this sequence. There is one active job and one pending payment at most;
no automatic payroll, interest, quest completion, XP, relationship reward, or
faction membership is added.

## State contract and replay

`src/world/world-work.js` exports `WORLD_WORK_KINDS`, `WORLD_WORK_JOBS`,
`WORLD_WORK_FORMAT`, `WORLD_WORK_POLICY`, `WORLD_WORK_TERMS`,
`assertWorldWork`, `previewWorldWork`, `applyWorldWork`, `worldWorkView`,
`worldWorkHint`, and `verifyWorldWorkMappings`. Its exported JSDoc state types
are `WorldWorkState`, `WorldWorkLedger`, `WorldWorkGate`, `ActiveWorldWork`,
`WorkPending`, and `WorkCollection`.

The optional `worldWork` ledger uses format `jianghu-world-work-v1` and policy
`public-civic-shifts-v1`. It pins the raw source hash and the complete public
expedition network hash, and records enable revision/tick, accepted/shift/
collection counts, total worked ticks, total earned stones, total collected
stones, the current active job, and the last collection receipt. It retains no
growing work-history list. Counts are bounded at one million completed cycles.

Validation checks exact fields, all integer bounds, accepted → worked → collected
revision order, duration arithmetic, prior meeting time, payment amount,
world/NPC backing receipts, source identities, counter consistency, and elapsed
time. Wallet addition is checked for integer overflow before mutation. Apply
recomputes the preview gate; stale or changed durations and amounts are rejected
before any write.

Every event under this ledger uses semantic replay. Import therefore re-executes
the actual checked commands and rejects merely rehashed edits to pending pay,
wallet, receipts, or totals. Repository command identity prevents a duplicate
collection from paying twice. A failed storage publication remains retryable
without an additional wage grant.

## GM and UI

The three gameplay actions are in the exact GM V3 allowlist; activation remains
manual. Local anchored commands include `accept paid work JOB_ID`,
`work shift 32 ticks`, `work shift 128 ticks`, and `collect work pay`, with
Indonesian equivalents `terima kerja JOB_ID`, `kerja 32 giliran`,
`kerja 128 giliran`, and `ambil upah kerja`. Ambiguous or compound commands do
not auto-execute. Proposals retain the existing stage, explicit approval, stale
state check, fixed RNG slot, and bounded prompt behavior.

`worldWorkView` returns job routes and current co-presence, actual meeting status,
ready/reason options, pending pay, worked-shift counts, and totals. Its `earned`
and `collected` fields are amounts of Spirit Stones; `collections` counts payment
receipts. `worldWorkHint` describes only accepted work or unpaid earned wages.

## Focused verification

`tests/world-work-v1.test.js` exercises manual enable, public issuer mappings,
zero-time actions, both fixed durations, no time-only wages, same-area contact,
binding guards, death rejection, overflow, exact chronology, tampered gates,
strict GM parsing and reviewed commits, and forged replay events.

`tests/world-work-integration.test.js` independently creates **Array Breaker**
and **The Grader's Eye** with their real zero-stone starting grants, follows
legal same-realm routes, meets the issuer, earns 20 stones through 128- and
32-tick shifts, and purchases an absent skill. It also exercises repeated income
for an actual Earth Immortal opening, both save formats, replay, duplicate
dispatch, storage retry, and event tampering. No wallet or contact is patched
into those campaigns.

```sh
node --test tests/world-work-v1.test.js tests/world-work-integration.test.js tests/gm-v3.test.js
node scripts/audit_implementation_coverage.mjs
```
