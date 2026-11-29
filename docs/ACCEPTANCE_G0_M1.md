# JIANGHU ENGINE — G0 / M1 Acceptance Test Plan

**Specification version:** v0.1.0 · **Status:** DESIGN / NOT EXECUTED · **Date:** 2026-11-23

**Rule:** PASS requires observed evidence; source code presence or green upstream CI does **not** satisfy a local acceptance test. A skipped P0 test blocks PASS. Every test records environment/version, seed, branch, timestamp, expected, actual, evidence hash, tester and result (`PASS | FAIL | BLOCKED | NOT_RUN`).

## Gate policies

- **G0-P0:** all 15 P0 cases must pass in contract/fault harness; platform-e2e cases must additionally pass on actual TauriTavern Android and Windows. P1 browser SillyTavern parity must be tracked separately (TT-only PASS is possible).
- **M1-P0:** all M1 P0 cases must pass, all G0 P0 remain green. Headless 50-turn trace and 10,000-command stress must produce replayable artifacts. An LLM-generated 50-turn campaign is a **M2** test and cannot be claimed completed here.
- **Evidence standard:** store actual stdout/JSONL with toolchain version and SHA-256; capture screenshots for host/UI cases. CI and real-device results must be separate.

## Execution matrix

### G0 — 17 cases

#### G0-T01 · [P0] Install/activate extension

- **Layer:** `platform-e2e`
- **Given:** TauriTavern 2.4.0 Android+Windows, clean profile
- **When:** Install ZIP/git frontend extension, reload twice
- **Then (PASS):** Manifest loads; one settings panel; no duplicate listeners; no missing resource 404
- **Evidence:** Video/screenshot, console log, manifest hash
- **Status:** NOT_RUN

#### G0-T02 · [P0] Capability probe

- **Layer:** `contract`
- **Given:** TT host with chat API, ST mock without TT globals
- **When:** Call probe, change platform/capabilities
- **Then (PASS):** TT uses supported chat handle; ST uses metadata fallback; missing optional features do not crash
- **Evidence:** Probe JSON, adapter test log
- **Status:** NOT_RUN

#### G0-T03 · [P0] Chat isolation

- **Layer:** `contract`
- **Given:** Chats A and B with same character; save distinct campaign values
- **When:** A=Qi80, B=Qi20, switch A→B→A and reload
- **Then (PASS):** A stays 80; B stays 20; no cross-chat metadata, event or HUD bleed
- **Evidence:** Dump namespaces and hashes
- **Status:** NOT_RUN

#### G0-T04 · [P0] TT per-chat persistence

- **Layer:** `platform-e2e`
- **Given:** 256 KB generated JSON data in a Tauri chat store
- **When:** setJson, read back, exit/relaunch, read again
- **Then (PASS):** Byte-identical canonical JSON and checksum; no manual copying into transcript
- **Evidence:** Tauri store log, readback hash
- **Status:** NOT_RUN

#### G0-T05 · [P0] ST metadata persistence

- **Layer:** `contract`
- **Given:** ST browser adapter and namespaced chatMetadata
- **When:** saveMetadata, switch chat, hard refresh, re-open
- **Then (PASS):** Namespaced envelope retained, unrelated chat metadata unchanged
- **Evidence:** Before/after JSON snapshot
- **Status:** NOT_RUN

#### G0-T06 · [P0] Mid-commit crash recovery

- **Layer:** `fault-injection`
- **Given:** head=revision N; inject fail after writing commit N+1, before head
- **When:** Simulated restart/read
- **Then (PASS):** Recovered revision N; unpointed N+1 ignored; never half-applied
- **Evidence:** Injected fault log and recovered hash
- **Status:** NOT_RUN

#### G0-T07 · [P0] Corrupt head/record

- **Layer:** `fault-injection`
- **Given:** Damage checksum or remove referenced commit
- **When:** Load campaign
- **Then (PASS):** Read-only recovery/error; never replace damaged state with empty defaults or overwrite source
- **Evidence:** Error code, corrupted fixture and unchanged bytes
- **Status:** NOT_RUN

#### G0-T08 · [P0] Stale async after chat switch

- **Layer:** `contract`
- **Given:** Delayed store operation on A; B becomes current before resolve
- **When:** Allow A operation to complete
- **Then (PASS):** No write applied to B or current UI; token invalidates stale hydration
- **Evidence:** Controlled promise test, A/B state hashes
- **Status:** NOT_RUN

#### G0-T09 · [P0] Listener idempotence

- **Layer:** `contract`
- **Given:** Extension enabled then disabled/re-enabled five times
- **When:** Emit one CHAT_CHANGED and generation event
- **Then (PASS):** Each dispatch handled once; handlers removed on disable; no leaked overlay
- **Evidence:** Event counter and diagnostics
- **Status:** NOT_RUN

#### G0-T10 · [P0] Sparse/history payload

- **Layer:** `contract`
- **Given:** 5,001 message fixture, null holes and full-array variants
- **When:** Find ancestor anchor from history adapter
- **Then (PASS):** Identical resolved anchor and state in both variants; no O(N) DOM traversal
- **Evidence:** Harness traces (full and sparse)
- **Status:** NOT_RUN

#### G0-T11 · [P0] Prompt interceptor is read-only

- **Layer:** `contract`
- **Given:** Frozen source messages and a mock generation request
- **When:** Run interception twice and dry-run path
- **Then (PASS):** No mutation to frozen objects; one tagged context injection; no game commit; dry run side-effect free
- **Evidence:** Frozen object test, prompt diff
- **Status:** NOT_RUN

#### G0-T12 · [P0] No host backend dependency

- **Layer:** `contract`
- **Given:** No Node server plugins, offline device
- **When:** Launch extension, save/load and run diagnostics
- **Then (PASS):** All G0 functionality except intended external assets available; no /api/plugins dependency
- **Evidence:** Network trace and dependency tree
- **Status:** NOT_RUN

#### G0-T13 · [P0] Round-trip export/restore

- **Layer:** `contract`
- **Given:** Valid campaign with metadata+events+snapshot
- **When:** Export, remove local copy, import same bundle
- **Then (PASS):** Identical ruleset hash, state hash, branch refs; mismatched schema version rejected safely
- **Evidence:** Export archive, import trace
- **Status:** NOT_RUN

#### G0-T14 · [P0] Mobile viewport and keyboard

- **Layer:** `platform-e2e`
- **Given:** Android portrait/landscape, soft keyboard raised
- **When:** Open settings; scroll and trigger save
- **Then (PASS):** Controls remain reachable, no data loss, no UI forced behind keyboard; screen reader labels present
- **Evidence:** Screenshots and accessibility checklist
- **Status:** NOT_RUN

#### G0-T15 · [P1] Concurrent write guard

- **Layer:** `contract`
- **Given:** Two stale writers both see revision 5
- **When:** Both try commit expectedRevision=5 in same instance
- **Then (PASS):** Exactly one success; other REVISION_CONFLICT; no silent last-write-wins
- **Evidence:** Race harness trace
- **Status:** NOT_RUN

#### G0-T16 · [P1] Other extensions coexist

- **Layer:** `contract`
- **Given:** Another installed frontend tracker enabled
- **When:** Open Jianghu settings and generate read-only context
- **Then (PASS):** Warning for overlapping ownership; no auto-disable/setting edits; engine remains usable
- **Evidence:** Settings diff and screenshot
- **Status:** NOT_RUN

#### G0-T17 · [P0] Save failure integrity

- **Layer:** `fault-injection`
- **Given:** Host store.setJson or saveMetadata throws
- **When:** Attempt persist then reload
- **Then (PASS):** No success toast or in-memory authoritative commit; old head intact; write actions blocked until recover
- **Evidence:** Error trace, pre/post hashes
- **Status:** NOT_RUN

### M1 — 28 cases

#### M1-T01 · [P0] Pure state replay

- **Layer:** `unit`
- **Given:** Same state, seed, commands and branch
- **When:** Execute twice in independent runtimes
- **Then (PASS):** Byte-identical JCS state and ordered event hashes; zero use of Date.now/Math.random
- **Evidence:** Golden hashes, unit result
- **Status:** NOT_RUN

#### M1-T02 · [P0] Canonical JSON invariance

- **Layer:** `unit`
- **Given:** Semantically identical JSON with reordered object keys
- **When:** Hash state on both
- **Then (PASS):** Hashes match; arrays preserve order; unsafe numbers fail validation
- **Evidence:** Hasher vectors
- **Status:** NOT_RUN

#### M1-T03 · [P0] Invalid command atomic reject

- **Layer:** `unit`
- **Given:** Unknown command kind, negative quantities, invalid actor
- **When:** Call apply
- **Then (PASS):** Error INVALID_COMMAND/VALIDATION_FAILED; revision/hash unchanged; no events/dice
- **Evidence:** Before-after state and error codes
- **Status:** NOT_RUN

#### M1-T04 · [P0] Duplicate command idempotency

- **Layer:** `unit`
- **Given:** Previously committed same commandId with canonical payload
- **When:** Send duplicate 10 times
- **Then (PASS):** No new events, rolls, time advancement or spend; same receipt/revision returned
- **Evidence:** Event count and dice call count
- **Status:** NOT_RUN

#### M1-T05 · [P0] Conflicting identity

- **Layer:** `unit`
- **Given:** Already used commandId, different payload
- **When:** Send conflicting command
- **Then (PASS):** COMMAND_ID_CONFLICT; zero new events and unchanged state
- **Evidence:** Conflict trace
- **Status:** NOT_RUN

#### M1-T06 · [P0] Expected revision enforcement

- **Layer:** `unit`
- **Given:** Current revision=8
- **When:** Submit command with expectedRevision=7
- **Then (PASS):** REVISION_CONFLICT; unchanged state
- **Evidence:** Error and snapshot hash
- **Status:** NOT_RUN

#### M1-T07 · [P0] RNG fixed vector

- **Layer:** `unit`
- **Given:** Seed 0123456789abcdef0123456789abcdef; branch-main; cmd-attack-001
- **When:** Draw d20 indexes 0 and 1
- **Then (PASS):** Both faces=7; first digest e3e22fce...; no modulo-bias shortcut
- **Evidence:** Vector comparison
- **Status:** NOT_RUN

#### M1-T08 · [P0] Invalid breakthrough is free

- **Layer:** `unit`
- **Given:** Body Tempering actor Qi=79 or progress=99, other prereqs met
- **When:** BREAKTHROUGH
- **Then (PASS):** PRECONDITION_FAILED; Qi/pill/HP/realm/clock unchanged, no dice
- **Evidence:** State diff
- **Status:** NOT_RUN

#### M1-T09 · [P0] Successful breakthrough

- **Layer:** `unit`
- **Given:** Fixture breakthroughReady; cmd-breakthrough-001 => d20 15
- **When:** BREAKTHROUGH
- **Then (PASS):** Qi=40, spirit_pill=0, realm=qi_condensation, progress=0, hp=100, meridian=80; one atomic revision
- **Evidence:** Fixture assertion + event log
- **Status:** NOT_RUN

#### M1-T10 · [P0] Failed breakthrough consequence

- **Layer:** `unit`
- **Given:** Fixture breakthroughReady; cmd-breakthrough-002 => d20 9
- **When:** BREAKTHROUGH
- **Then (PASS):** Qi=40, spirit_pill=0, realm=body_tempering, progress=100, hp=85, meridian=70; one revision
- **Evidence:** Fixture assertion + event log
- **Status:** NOT_RUN

#### M1-T11 · [P0] Realm jump prohibited

- **Layer:** `unit`
- **Given:** Body Tempering character; target realm two steps ahead
- **When:** BREAKTHROUGH requested to forbidden target
- **Then (PASS):** REALM_TRANSITION_INVALID; no cost/no roll/no events
- **Evidence:** State diff
- **Status:** NOT_RUN

#### M1-T12 · [P0] Combat misses but costs Qi

- **Layer:** `unit`
- **Given:** Attacker Qi=100, mastery=40, target HP=45; main seed gives d20=7
- **When:** ATTACK basic_sword
- **Then (PASS):** score=11<12; attacker Qi=90, target HP=45, one attempt recorded
- **Evidence:** Fixture assertion
- **Status:** NOT_RUN

#### M1-T13 · [P0] Combat hit exact damage

- **Layer:** `unit`
- **Given:** Same combat stats but branch-alt gives d20=18
- **When:** ATTACK basic_sword
- **Then (PASS):** score=22>=12; damage=11, target HP=34, attacker Qi=90
- **Evidence:** Fixture assertion
- **Status:** NOT_RUN

#### M1-T14 · [P0] Insufficient Qi combat reject

- **Layer:** `unit`
- **Given:** Attacker Qi=9, technique costs 10
- **When:** ATTACK
- **Then (PASS):** INSUFFICIENT_QI; no HP change, no die, no event
- **Evidence:** Dice counter=0
- **Status:** NOT_RUN

#### M1-T15 · [P0] Dead actor cannot act

- **Layer:** `unit`
- **Given:** Actor HP=0
- **When:** MEDITATE/ATTACK/BREAKTHROUGH
- **Then (PASS):** ACTOR_INCAPACITATED; no side effects
- **Evidence:** State diff
- **Status:** NOT_RUN

#### M1-T16 · [P0] Purchase exactness

- **Layer:** `unit`
- **Given:** Wallet copper=250; item price=100, qty=2, capacity allows
- **When:** PURCHASE from authorized catalog
- **Then (PASS):** Copper=50, item qty+2; single transaction
- **Evidence:** Fixture assertion
- **Status:** NOT_RUN

#### M1-T17 · [P0] Purchase insufficient funds or capacity

- **Layer:** `unit`
- **Given:** Wallet copper=250, buy 3x100 or full inventory
- **When:** PURCHASE
- **Then (PASS):** Transaction rejected, wallet and inventory unchanged
- **Evidence:** State diff
- **Status:** NOT_RUN

#### M1-T18 · [P0] Meditate caps values

- **Layer:** `unit`
- **Given:** Qi=95/max=100, progress=98
- **When:** MEDITATE
- **Then (PASS):** Qi=100, progress=100, logicalTick+1, no overflows
- **Evidence:** Fixture assertion
- **Status:** NOT_RUN

#### M1-T19 · [P0] Regenerate/swipe rollback

- **Layer:** `integration`
- **Given:** Attack and reward committed on swipe 0
- **When:** Switch to swipe 1 on the same assistant message
- **Then (PASS):** Fork to pre-action ancestor; reward and spent Qi removed in new branch; old branch preserved
- **Evidence:** Branches, event hashes, trace
- **Status:** NOT_RUN

#### M1-T20 · [P0] Edited/deleted parent invalidates descendants

- **Layer:** `integration`
- **Given:** Three accepted commands anchored in message chain
- **When:** Edit/delete earlier anchor
- **Then (PASS):** Descendant commands not active in new branch; orphan detected, no leakage
- **Evidence:** Replay log and branch diff
- **Status:** NOT_RUN

#### M1-T21 · [P0] Crash between rule and commit

- **Layer:** `fault-injection`
- **Given:** Pure apply succeeds; store setJson fails
- **When:** Reload campaign
- **Then (PASS):** No accepted revision or visible award; state equals last committed revision
- **Evidence:** Fault log, before-after hashes
- **Status:** NOT_RUN

#### M1-T22 · [P0] Tamper evidence

- **Layer:** `unit`
- **Given:** Modify a committed event payload without recomputing checksum
- **When:** Replay
- **Then (PASS):** INTEGRITY_ERROR; read-only recovery; does not silently adopt corrupted event
- **Evidence:** Tampered fixture and failed verification
- **Status:** NOT_RUN

#### M1-T23 · [P0] Ruleset data-driven

- **Layer:** `unit`
- **Given:** murim-starter and sample-xianxia realm graph
- **When:** Initialize each; switch ruleset only in a new campaign
- **Then (PASS):** Same kernel API; distinct legal realm transitions; unsupported mid-campaign change rejected
- **Evidence:** Ruleset registry tests
- **Status:** NOT_RUN

#### M1-T24 · [P0] No LLM or network dependency

- **Layer:** `integration`
- **Given:** Offline browser and spies on fetch/provider calls
- **When:** Run 50 valid synthetic turns
- **Then (PASS):** Zero AI/provider calls; valid final state, stable replay hash
- **Evidence:** Network spy and 50-turn trace
- **Status:** NOT_RUN

#### M1-T25 · [P0] 10,000 command stress and replay

- **Layer:** `integration`
- **Given:** Seeded valid and invalid commands mixed
- **When:** Process, checkpoint each 50, save/replay in harness
- **Then (PASS):** No lost/double events; bounded working memory; hashes stable; runtime and memory measured (record, no universal device claim)
- **Evidence:** CI performance report and hashes
- **Status:** NOT_RUN

#### M1-T26 · [P0] Privilege and schema guard

- **Layer:** `security`
- **Given:** AI-origin proposal requests ADMIN_GRANT, or unknown fields
- **When:** Parse+dispatch
- **Then (PASS):** UNAUTHORIZED or VALIDATION_FAILED, no state change; operator-only command requires explicit authenticated UI context
- **Evidence:** Security tests and logs
- **Status:** NOT_RUN

#### M1-T27 · [P0] Tauri Android/Windows persistence

- **Layer:** `platform-e2e`
- **Given:** 50 accepted commands and 2 branches
- **When:** Exit/relaunch, switch chat and branch, export/import
- **Then (PASS):** Exact state and event hashes preserved; no stale UI state
- **Evidence:** Android/Windows test trace
- **Status:** NOT_RUN

#### M1-T28 · [P1] Overflow & malformed numeric guard

- **Layer:** `unit`
- **Given:** MAX_SAFE_INTEGER money, NaN, fractional qty, negative price
- **When:** Attempt purchase/reward/input parser
- **Then (PASS):** Rejected or bounded per schema, never overflow or silently round
- **Evidence:** Boundary property tests
- **Status:** NOT_RUN

## Golden vector implementation notes

See `GOLDEN_FIXTURES_v0.1.json` for concrete initial states, explicit command IDs, ruleset constants, expected value deltas, and JH-RNG-v1 SHA-256 digests. Reference vectors are arithmetic checks only: no extension code has been executed or passed yet. Use them in both TypeScript (Vitest) and Android/Windows host integration tests.

## Example test runner contract (pseudocode)

```ts
const before = freezeClone(fixture.initialState);
const result = kernel.apply(before, fixture.command, seededDice);
expect(result.ok).toBe(true);
expect(before).toEqual(fixture.initialState); // pure mutation boundary
expect(result.stateHash).toBe(sha256JCS(result.nextState));
expect(result.events.map(e => e.commandId)).toEqual([fixture.command.commandId]);
expect(result.nextState).toMatchObject(fixture.expectedStateProjection);
```

Use `fixture.expectedStateProjection` to assert targeted fields, and also assert **all unrelated fields unchanged** via deep diff. Run failure tests with a dice spy to prove invalid commands consume no rolls.

## Gate report template

```text
Gate: G0 | M1
Release / commit SHA:
Target host / OS / build:
Test runner / Node version:
Pass/Fail/Blocked/NotRun:
P0 blockers:
Golden vectors verified:
50-turn synthetic trace hash:
10,000 command replay hash:
Android test reference:
Windows test reference:
Known deviations / data-loss risk:
Reviewer / date:
Decision: PASS | CONDITIONAL | FAIL
```
