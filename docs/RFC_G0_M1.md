# JIANGHU ENGINE — RFC-001: G0 & M1 Technical Specification

> **Historical status and ADR identity:** This RFC records its original G0/M1 proposal and acceptance framework. Its RFC-local ADR-001…ADR-009 labels are not the ADR-001…ADR-010 identifiers in the owner-ratified Master Design V2 register; do not map them by number or treat V2 proposals as runtime-policy changes. Current project status is recorded in the [Gate 1 report](GATE1_VERIFIED_FOUNDATION_2026-12-08.md).

**Status:** Proposed / implementation-ready, **not yet implemented**  
**Version:** 0.1.0 · 2026-11-23 · **Default:** Balanced RPG  
**Target:** TauriTavern-first; standard SillyTavern via adapter  
**Review gate:** G0 before M1; no milestone is PASS without evidence and test logs.

## 0. Decision summary

Jianghu Engine is a single modular frontend extension, not four independently writing trackers. It draws architectural lessons from Multihog (RPG/world progression), zTracker (modular state schemas), Doom (UI/per-swipe persistence), Game Manager (pre-verdict and combat), MWT (NPC knowledge), and MVU Helper (code-owned rules), but does **not** copy their source by default. Separate licenses must be reviewed before any code reuse.

**Invariant:** *AI proposes or narrates; the engine validates, computes, and commits.* M1 is fully usable with synthetic/manual commands **without an AI call**. AI action parsing, GM narration, world simulation, and relationship reasoning are later milestones, not hidden G0/M1 dependencies.

### Balanced RPG default
- `mode = "balanced"`, `genre = "murim"`, `ruleset = "murim-starter@1.0.0"`.
- Hard enforcement: currencies, inventory, Qi, HP, combat, breakthrough, ruleset prerequisites, no illicit reward.
- Soft narrative freedom: speaking, dialogue, and personal choices are not blocked by a forced quest.
- World simulation adapter initially *stubbed*, not falsely represented as live simulation. World tick input exists but AI director/faction scheduler follows in M3.
- All optional work is disabled or manual in G0/M1. API calls attributable to rules calculation: **zero**.
- Modes `story` and `hardcore` are config profiles for later; they **must not bypass data integrity** even when rules are relaxed.

## 1. Scope and non-goals

### G0 — compatibility & integration gate
Deliver installable manifest, extension shell and diagnostic UI, host capability probe, per-chat storage, lifecycle hooks, read-only prompt-context smoke test, backup and restoration, telemetry, fault injection, host test harness, plus reproducible CI. No autonomous game rules, no character editor, no NPC simulation.

### M1 — deterministic domain kernel gate
Deliver actor/ruleset schemas, normalized integer resources, command validation, seeded dice, combat exchange, basic cultivation + breakthrough, inventory/wallet, journal, idempotency, per-branch snapshots, rollback, replay, event hashes, import/export and a minimal manual command/debug UI. No AI is needed to run acceptance tests. Optional *read-only* state injection can be enabled only once G0 establishes safe interception semantics.

### Explicitly OUT of G0/M1
LLM action parser and narrator (M2); autonomous sects/NPС planning (M3); semantic embeddings/long-term memory (M4); maps, advanced alchemy, forging, complex multi-round combat, online multiplayer; cross-device two-writer synchronization; independent Node.js backend plugin; unconditional ability to preserve state if the host storage itself permanently fails.

## 2. Platform contract and compatibility baseline

- **P0 hosts:** TauriTavern v2.4.0 on Android and Windows, with its SillyTavern-compatible frontend.
- **P1:** SillyTavern 1.19.x in browser on a desktop host. P1 adapter cannot depend on Rust-only APIs.
- Frontend-only code: `manifest.json`, `index.js`, `style.css`, bundled ESM/TypeScript; no Node.js plugin or server-side execution.
- Official SillyTavern entry: `SillyTavern.getContext()`, event source, chat metadata and public `saveMetadata()` API; `generate_interceptor` where needed. Do not mutate the **actual** source chat objects while constructing a prompt.
- Tauri-specific entry: await `window.__TAURITAVERN__?.ready` and use `window.__TAURITAVERN__.api.chat.current.handle()` on every relevant chat change. Per-chat `handle.store.getJson/setJson/listKeys/deleteJson`; light metadata via `handle.metadata.get/setExtension`; optional `handle.history.tail/before`, `handle.locate.findLastMessage`, `handle.searchMessages`.
- TauriTavern `api.extension.store` is **global** and is not the same as the `api.chat` per-chat store. No global campaign state by accident.
- **Document inconsistency:** current `ExtensionDEV.md` describes a windowed `getContext().chat`, while `docs/API/Chat.md` and migration docs describe full ordered history with possible null slots. **Do not rely on either representation.** Address history with stable message anchors and host-backed paginated reads. G0 tests both full and sparse/windowed projections.
- Host must be **feature-detected**; Tauri frontend symbol exists does not imply every method exists.
- UI is mobile-safe; use host Layout ABI/`layout-kit.js` only when available and fall back to responsive CSS elsewhere.

**Authoritative references (checked 2026-11-23):**
- https://docs.sillytavern.app/for-contributors/writing-extensions/
- https://github.com/Darkatse/TauriTavern/blob/main/ExtensionDEV.md
- https://github.com/Darkatse/TauriTavern/blob/main/docs/API/Chat.md
- https://github.com/Darkatse/TauriTavern/blob/main/docs/API/Migration.md
- https://github.com/Darkatse/TauriTavern/blob/main/docs/CurrentState/ThirdPartyExtensions.md
- https://github.com/Darkatse/TauriTavern/discussions/217

## 3. G0 architecture

```text
JianghuExtension (single prompt writer + diagnostics)
  ├── HostAdapter
  │   ├── TauriHostAdapter (TT chat store + history + layout)
  │   ├── SillyTavernHostAdapter (chatMetadata + saveMetadata)
  │   └── HostProbe (capability matrix, no version-only assumptions)
  ├── LifecycleCoordinator (chatEpoch, cancel/stale response guard)
  ├── CampaignRepository (revisioned records + pointer)
  ├── TranscriptAnchorResolver (user/assistant message + swipe identity)
  ├── ContextRenderer (read-only, bounded, one injection location)
  ├── ImportExport (schema validation + checksum)
  ├── Diagnostics (capabilities, storage, timings, logs, test probe)
  └── [M1] GameKernel + RulesetRegistry + RNG + Journal
```

**Write ownership:** Only `CampaignRepository` may write canonical state. UI, trackers, narrator, NPC worker and other extensions are consumers. No duplicate sources of truth for HP/Qi/inventory/money.

### Storage & crash consistency

`namespace = "jianghu.engine.v1"`; scope is an immutable `campaignId` + host `chatStableId`; branch is an explicit `branchId`. Record format includes `schemaVersion`, ruleset hash, revision, previous commit hash, state, events after checkpoint, and checksum.

- Tauri: write immutable `commit/<branchId>/<revision>` record via `setJson`, read back and verify checksum, then replace small `head/<branchId>` pointer. **Never** assume atomic transactions across two host KV keys. A crash before pointer update leaves an uncommitted orphan; a crash after pointer update replays committed data. On opening, validate pointer and record, refuse corruption, and offer a recoverable previous head. Old committed revisions are retained according to bounded retention policy.
- Standard SillyTavern fallback: one namespaced JSON envelope under current `chatMetadata` + `await getContext().saveMetadata()`. Keep bounded records and checkpoints; large-history performance must be measured. A single metadata write cannot be assumed crash-atomic without host evidence. The adapter must expose durability limits honestly.
- **Single writer only** per campaign/chat instance. Use a local async queue + `expectedRevision` guards. Cross-device/multi-window concurrency not guaranteed in M1; block unsupported simultaneous edits rather than silently last-write-wins.
- Never store provider API keys in campaign JSON. No secret, full prompt, or character biography in diagnostics by default.

### Lifecycle

1. On activation, wait for host readiness, probe capabilities, register listeners **exactly once**, show a disabled/diagnostic state until ready.
2. `CHAT_CHANGED`: advance `chatEpoch`, cancel/ignore obsolete operations, resolve new chat ref and storage head, verify checksum, hydrate branch, update UI.
3. Message edit/delete/swipe/regeneration: resolve affected transcript anchors, invalidate related speculative work; if a committed turn was affected, fork/rewind at last unaffected checkpoint, never keep canceled rewards.
4. Prompt generation: assemble at most one small, tagged **read-only** state summary. It is not permitted to modify original chat message objects or commit rules as a side effect. Generation dry runs do not mutate anything.
5. Disable/reload: remove listeners and timers, close/flush only already confirmed commits, remove injected UI; no race may write old chat after switch.

### G0 capability flags

`chatStore`, `chatMetadata`, `historyPaged`, `findLastMessage`, `promptInterceptor`, `layoutSafeArea`, `saveMetadata`, `abortSignal`, `visibilityEvents`, `mobile`. Missing critical persistence capability => read-only diagnostic mode. Missing optional capability => documented fallback; not a crash.

## 4. M1 core domain contract

### State and numeric rules

State schema v1 contains:
- `campaignId`, `branchId`, `revision`, `rulesetId`, `rulesetVersion`, `rulesetHash`, `logicalTick`, `actors`, `wallets`, `inventories`, `eventHeadHash`, `schemaVersion`.
- Actor `{id, displayName, alive, hp, maxHp, qi, maxQi, meridianIntegrity, cultivationProgress, realmId, masteryByTechnique, attackRating, defenseRating, armorRating, locationId}`.
- Stable IDs independent of names/titles. Realm progression is data-driven, **not** encoded as a hardcoded enum in game logic.
- HP, Qi, meridian integrity (0–100), progress (0–100), money (minor units), and item quantities are **safe integers**, never floats. No `NaN`, `Infinity`, fractional count, negative quantity, or unchecked overflow. Calculations use checked arithmetic or explicitly bounded integers.
- No magic mutation from narration: game state changes only through valid `Command`s resolved into committed `Event`s.
- Wall-clock time is metadata only. Game time advances through accepted commands with `logicalTick` (nonnegative integer). Replay must not call `Date.now()` or `Math.random()` as part of rule results.

### Typed ports (conceptual TypeScript, executable API subject to G0 implementation)

```ts
export type CommandKind = 'WAIT' | 'MEDITATE' | 'ATTACK' | 'BREAKTHROUGH' | 'PURCHASE' | 'USE_ITEM' | 'ADMIN_GRANT';
export interface GameCommand {
  commandId: string; campaignId: string; branchId: string;
  expectedRevision: number; actorId: string;
  kind: CommandKind; payload: unknown;
  origin: 'manual-ui' | 'gm-proposal' | 'system-admin';
  anchor?: { messageIndex: number; swipeIndex: number; textHash: string };
}
export interface GameResult {
  ok: boolean; code: string; revision: number;
  events: GameEvent[]; receipt?: Readonly<Record<string, unknown>>;
  nextState: Readonly<GameState>; stateHash: string;
}
export interface RulesKernel {
  preview(state: Readonly<GameState>, command: GameCommand): GameResult;
  apply(state: Readonly<GameState>, command: GameCommand, dice: DiceSource): GameResult;
  replay(snapshot: GameState, committedEvents: readonly GameEvent[]): GameState;
}
export interface CampaignRepository {
  load(chatId: string, branchId: string): Promise<GameState>;
  commit(expectedRevision: number, result: GameResult): Promise<void>;
  fork(fromBranchId: string, fromRevision: number): Promise<string>;
  exportBundle(): Promise<Uint8Array>;
}
```

`preview()` must be **pure**, must not consume dice or change the persisted state, and may return `ROLL_REQUIRED`. `apply()` must be pure except for the injected DiceSource and must not write storage. Commit occurs only after rules success and persistence validation. No `eval`, `new Function`, remote code loading or arbitrary script execution in M1. Validate command kinds, shapes, lengths and allowed actor IDs at the boundary.

### Event sourcing and integrity

- Each accepted transaction records ordered immutable events with `eventId`, `commandId`, `sequence`, `branchId`, `turnIndex`, `payload`, `rollReceipt`, `prevHash`, `eventHash`. `eventHash = SHA-256(JCS(canonical event without eventHash))`; use RFC 8785 JSON canonicalization or exact compatible implementation, safe integer restriction.
- `stateHash = SHA-256(JCS(state excluding purely presentational metadata))`. State hashes are not encryption and do not prevent malicious local edits, but detect accidental tampering and replay drift.
- A rejected command emits zero domain events and leaves hash/revision unchanged. A duplicate identical `commandId` returns the stored result without mutation or additional dice; duplicate ID with different canonical payload fails `COMMAND_ID_CONFLICT`.
- Commit operation increments revision by one per accepted command; multiple domain events can share one transaction and commit atomically in one revision.
- Checkpoint every 50 accepted commands, preserve replayable segment; branch fork references immutable ancestor. On storage error, roll back visible projection to last committed head and show a failure, not an optimistic success.

### Deterministic RNG contract (JH-RNG-v1)

- `campaignSeed`: exactly 32 lowercase hex characters; `branchId`, `commandId` restricted to `[A-Za-z0-9_-]+` (no pipe character).
- For draw index `d` and rejection attempt `a`, SHA-256 UTF-8 bytes of `jianghu-rng-v1|{campaignSeed}|{branchId}|{commandId}|{d}|{a}`.
- Take first **4 digest bytes as unsigned big-endian u32**. For die with `sides` in 2..1000, accept `u < floor(2^32/sides)*sides`; otherwise increment `a` and rehash. Face = `1 + (u % sides)`.
- Draw indices start at zero within each command; no draw on invalid prerequisites, `preview`, or duplicate dispatch. Store `sides`, `drawIndex`, `attempt`, face and SHA-256 digest in roll receipt.
- Identical seed/branch/command/draw => same result on all supported hosts. A new branch may generate a different roll. RNG is **gameplay reproducibility**, not cryptographic secret commitment or anti-cheat for hostile multiplayer.

### Balanced starter ruleset (`murim-starter@1.0.0`)

At M1 the generic realm/technique schema supports both Murim and Xianxia examples. The acceptance fixture uses a **sample Xianxia progression** even though new campaigns default to Murim: it proves the mechanics are data-driven.

**MEDITATE:** if actor alive, advance one tick, `qi = min(maxQi, qi + 10)`, `cultivationProgress = min(100, progress + 5)`. No free Qi if ruleset marks location as depleted (advanced world mechanics deferred).

**BREAKTHROUGH sample `body_tempering` → `qi_condensation`:** require Qi ≥80, cultivation progress ≥100, meridian integrity ≥70, and one `spirit_pill`. When any prerequisite fails: `PRECONDITION_FAILED`, nothing consumed. Valid attempt consumes 60 Qi and one pill, rolls d20, succeeds on face ≥11; success: realm becomes `qi_condensation`, progress resets to 0. Failed roll: realm unchanged, HP −15, meridian integrity −10, progress remains 100. All changes are one atomic transaction, resource bounds checked before applying.

**ATTACK sample `basic_sword`:** require actor alive, valid present target, enough Qi (10), and an available technique. Spend 10 Qi on a valid attempt. `score = attackRating + floor(mastery / 20) + d20 − target.defenseRating`; hit if `score >= 12`. On hit, `damage = max(1, baseDamage + floor(mastery / 10) − target.armorRating)` and target HP decreases to a minimum of zero. On miss, Qi still spent, no damage. Actor at HP 0 cannot act. Target dead is rejected unless ruleset explicitly supports an applicable action. No PvP or range systems in M1.

**PURCHASE:** price = positive integer in chosen currency minor units; require available balance and inventory capacity; debit currency and add exact quantity atomically; `balance` cannot go negative. No AI-proposed price accepted without an authorized catalog entry.

**WAIT / USE_ITEM:** bounded logical time and catalog-based effects, with exact integer resource deltas. **ADMIN_GRANT** is restricted to explicit developer/admin diagnostics and is always marked `source=system-admin`; never callable via user text or GM proposal.

## 5. Integration of the four inspirations, without conflicts

- **Multihog:** copy the idea of a world/RNG/rules pipeline, but do not let LLM mutate the authoritative state. World Progression is M3.
- **zTracker:** modular schema/view system and partial refresh; tracking proposals are never direct writes. Tracker widgets become projections from canonical state.
- **Game Manager:** pre-judgment + contest execution, but mandatory validation resolves outcomes before narrator receives an authoritative receipt in M2.
- **Doom:** character sheets, NPC portraits, scene presentation, per-swipe UX; no duplicate tracker writes, and NPC identity uses stable IDs.
- **MWT/MVU:** later integrations use read-only NPC knowledge and deterministic code-based rules respectively; no runtime dependency in G0/M1.

G0 must detect other active tracker extensions and display a **warning** about possible duplicate context. It does not uninstall/disable them or modify their settings without explicit user action.

## 6. Threats, failure modes and constraints

1. **Host call races:** use `chatEpoch` and `AbortSignal` where supported; compare chat stable ID + branch + expected revision after every awaited call. Old responses must not commit on a new chat.
2. **Crash between writes:** immutable commit + validated head pointer recovery; never skip checksums or silently rewrite mismatched data.
3. **Prompt injection from lore/player:** treat generated commands as untrusted structured data; whitelist commands, schema, actor ownership, and quantities; no external code evaluation.
4. **Cross-platform save differences:** Tauri KV and ST chatMetadata have unequal durability and size limits. Expose this in diagnostics and benchmark both; do not claim portable atomicity without proof.
5. **Edit/swipe/deletion:** an anchor change invalidates descendants on that branch. Fork from the last valid ancestor before applying any new command. In ambiguous host ordering, enter read-only/reconciliation mode.
6. **API outage:** G0/M1 core computation does not depend on external API availability. An outage must not change state.
7. **Licenses:** clean-room implementation from behavior/specifications. Before importing external GPL/AGPL implementation, perform license audit and attribution plan.

## 7. Build system & repository contracts

- TypeScript strict, ESM, `noImplicitAny`, schema validation (e.g. Zod or equivalent), Vitest, Playwright smoke for desktop browser, Android manual E2E checklist (or device automation when available).
- Pure domain package has **zero dependency on DOM, Tauri, SillyTavern or network**; importable into Node test runner.
- Separate `src/host`, `src/core`, `src/rulesets`, `src/ui`, `tests/unit`, `tests/contract`, `tests/e2e`, `fixtures`, `docs`.
- CI gates: typecheck, lint, unit+property tests, corrupted-file tests, host contract harness, bundle size report, license check, then a platform smoke record. No test suite may be silently skipped.
- Generated outputs: installable ZIP, source ZIP, SHA-256 checksums, CI log, compatibility matrix, acceptance report showing test IDs and exact PASS/FAIL/SKIP.

## 8. Milestone acceptance

### G0 PASS conditions
- All G0-P0 tests in `JIANGHU_ENGINE_ACCEPTANCE_G0_M1_v0.1.md` pass on the TT host contract harness **and** TauriTavern Android+Windows smoke tests; no unsuppressed critical crash/data-loss issue.
- No Node.js plugin; manifest loads; host detection, chat isolation, save/reload, checksum recovery, safe preview injection, lifecycle/restart, disable/re-enable and incomplete history behavior verified.
- P1 SillyTavern browser adapter acceptance documented; if incomplete, G0 may be **TT-only PASS** but cannot be advertised as universal PASS.

### M1 PASS conditions
- G0 remains green, all M1-P0 acceptance tests pass with *replayable deterministic vectors*; at least 10,000 synthetic commands without lost/duplicate events, with documented CI runtime and memory.
- Replay produces identical canonical state and event hashes; wrong/corrupt data triggers hard stop; edit/swipe/retry does not duplicate rewards, time, or resources.
- Murim default campaign and Xianxia rule fixture both initialize from the same generic kernel; G0 Android+Windows data durability revalidated with manual commands.
- E2E **LLM gameplay 50-turn benchmark is not required for M1** because AI GM belongs to M2. A 50-turn *synthetic command* scenario is required instead.

## 9. ADRs and open questions for implementation

- ADR-001 ACCEPT: one authority for canonical state; all other trackers are projections.
- ADR-002 ACCEPT: browser-side TS kernel + host adapters, no external runtime.
- ADR-003 ACCEPT: per-chat isolated state; event journal + checkpoint + branch reference.
- ADR-004 ACCEPT: Balanced default, Murim ruleset initially; Xianxia fixture demonstrates extension.
- ADR-005 ACCEPT: no LLM calls in G0/M1; precommit action semantics specified now, integrated in M2.
- ADR-006 ACCEPT: `JH-RNG-v1` seeded SHA-256 d20 with stored proof, not model-generated dice.
- ADR-007 DEFER: exact engine↔narrator error recovery, model parser confidence and prompt budget to M2.
- ADR-008 DEFER: full world/sect simulation and NPC autonomous behavior to M3.
- ADR-009 OPEN FOR HOST TEST: TauriTavern chat array/history shape and per-chat store persistence during simulated process crash; tests decide adapter behavior.

**Implementation order:** G0 adapter shell → fake storage+host harness → Android/Windows compatibility proof → M1 schema+RNG+kernel → branch journal → rulesets → manual integration → fixture/replay/evidence → gate audit.
