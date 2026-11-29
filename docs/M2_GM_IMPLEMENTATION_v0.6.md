# Jianghu Engine — M2 Guarded GM Handoff (v0.6.0-alpha.7)

## Scope and status

This iteration implements a **guarded, opt-in GM action handoff**, not a self-running autonomous AI Game Master. The installed extension does **not** secretly invoke any model API and does **not** automatically turn chat text into saved game state.

The core path is:

1. Player enters a **complete, explicit** command (English/Indonesian), or pastes structured JSON generated through their own model.
2. Parser permits a fixed set of action types and exact payload keys; any ambiguity, unknown key, or privileged command is rejected before a dice roll.
3. Kernel validates the authoritative **branch / campaign / revision / item / location / rule** invariants.
4. Kernel runs **dry-run** with exactly the same RNG function as commit, computing a preview receipt and post-state hash. Dry-run has no persistence side effect.
5. Player explicitly reviews and confirms; **current host chat identity** is rechecked; committed state hash is checked before execution.
6. Repository commits atomically at a revision and handles duplicate/concurrent command writes using its existing queue and index.
7. The panel shows an **event-backed narrator handoff**. The player can copy it into chat to narrate exactly that committed event without asking the model to adjudicate it.

## New files

- `src/ai/gm-orchestrator.js`: strict schema, bounded optional one-call model adapter (caller-provided; never invoked automatically), anchored local interpreter, dry-run, approval, event-backed narration handoff.
- `tests/gm-orchestrator.test.js`: sixteen acceptance/regression tests covering injection, schema strictness, deterministic receipts, roll consistency, race, revision conflict, denial, and event authority.
- `src/index.js` and `src/ui/style.css`: mobile-friendly review form, pending state handling, confirm/cancel/copy, fail-closed chat-switch checks.
- `scripts/smoke_extension_inline.py`: tests the complete frontend in a mock SillyTavern host at 390px and 1280px, including a malicious proposal and a cross-chat confirmation attempt.

## Contract: model proposal

```json
{"version":1,"action":{"kind":"PURCHASE","payload":{"itemId":"training_herb","quantity":1}},"explanation":"Player explicitly buys one herb"}
```

Only these actions are supported: `WAIT`, `MEDITATE`, `BREAKTHROUGH`, `ATTACK`, `PURCHASE`, `USE_ITEM`, `MOVE_AREA`. `ADMIN_GRANT`, arbitrary mutation, additional fields, alternate actors, autonomous NPC instructions, and descriptive-only events are rejected. The extension never trusts `commandId`, `expectedRevision`, `origin`, or `actorId` from the proposal — it builds them internally.

Because no universal SillyTavern/TauriTavern **pre-generation raw model invocation contract** has been validated across actual host versions, automatic AI prepass is intentionally **not connected**. An injected `model(prompt,{signal})` function can be used in a future integration adapter after actual host verification; the module permits one model call and returns only a proposal.

## No additional API calls or uncontrolled context growth

- Explicit command interpretation uses deterministic local pattern matches: **zero API calls**.
- JSON intake is local: **zero API calls**.
- The optional prepass adapter performs **exactly one call when invoked by an authorized caller**, and does not retry.
- Prompt construction includes only bounded: currently authored location/area, nearby target IDs, technique IDs, item IDs, and a 480-character player command. It excludes private lore (`hiddenInfo`) and all full-world catalog entries.
- The narrator handoff includes current committed outcome, d20 roll if applicable, and basic PC state. It is not a new source of game mechanics.

These are architectural API-call counts; **no measured billable token savings** are claimed because no paid model API benchmarking was performed.

## Security, rollback and correctness

- Changing host chat between review and confirmation cancels the action.
- A stale revision/hash cancels the action.
- Double confirmation cannot commit the same proposal twice; the first commit advances revision, invalidating the second.
- Dry-run and commit share the exact `commandId`, seed and revision; RNG receipts and outcome hashes must match. The `commandId` is derived ONLY from campaign/branch/authoritative revision/actor/GM slot, never from proposal text or a caller-controlled source reference. **Repeated previews in the same turn have the same d20**, preventing preview-reroll farming.
- The previous immutable event journal and manual branch fork remain available. **Automatic chat swipe/edit/regeneration reconciliation is not implemented**. It requires stable host message/branch IDs and a transactional mapping; guessing from displayed message indices would risk duplicating or corrupting state.
- Browser tests are a source-bundle/mock-host integration test, **not a certified real Android/Windows TauriTavern runtime**.

## How to use M2 prototype

Open Jianghu Engine → Create or load campaign → **GM Action Review**. Enter e.g. `meditasi`, `wait 2 ticks`, `serang Training Disciple pakai basic sword`, or paste an exact JSON proposal from the model. Click **Review proposal (dry-run)**, inspect the actual state changes, then **Confirm & commit** or **Discard**. After a successful commit, use **Copy result for narrator**. The “Show compact GM prompt” button gives a bounded instruction block for an external model; it does not send a request itself.

## Verification commands

```sh
npm run verify
python3 scripts/smoke_extension_inline.py
python3 scripts/smoke_atlas_browser.py
```

Report the actual PASS counts and exact log files from each execution; do not infer TauriTavern device results from local Chromium.

## Remaining priorities (next milestones)

1. Verify host-compatible, cancelable LLM prepass with actual TauriTavern device/installation, and introduce a user-controlled API-call budget and timeout.
2. Bind a confirmed event to the correct message/branch anchor to reconcile swipe/edit/regenerate safely; no silent auto-commit.
3. Implement deterministic autonomous NPC and faction scheduler using authored world schema; do not let an LLM mutate NPC state arbitrarily.
4. Extend ruleset through authored 13 cultivation stages and combat stage-gap doctrine after independent specification/audit.
