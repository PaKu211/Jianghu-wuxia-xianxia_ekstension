# Jianghu Engine — M3.1 Committed Chat Reconciliation (v0.8.0-alpha.9)

## Purpose and source boundaries

The existing v0.7 repository proved deterministic `CampaignRepository.fork` and safe **review-time** chat anchors, but a GM action already committed to revision 1+ stayed active after its source message was edited or an assistant swipe changed. This release closes that **specific** gap with a non-destructive, source-bound branch pointer. Source geography, public living-world index, and the author's `New World.json` are not modified; this is engine infrastructure, not a new canon rule.

## Architecture

`src/ai/chat-reconcile.js` adds `captureChatCheckpoint(host)`, `compareChatCheckpoint(host, checkpoint)`, and `ChatBranchReconciler`.

- **Capture:** persist `version`, per-chat ID, 0-based absolute start index and at most 24 SHA-256 message digests. Exact user/assistant messages are hashed, not stored as text. `role`, `mes/content`, `swipe_id`, `send_date`, and `name` enter the normalized proof. Use TT `handle.history.tail()` with a verified `startIndex`; use SillyTavern's ordered context chat for the fallback.
- **Bind:** only after a `gm-reviewed` action actually commits, and only when that action was imported from the chat using **Use latest player message**. The binding identifies the immutable source branch and revision. A single per-chat `chat-reconcile/v1` pointer stores active branch and a bounded list of bindings (48 maximum), plus a bounded preserved-branch export list.
- **Observe:** for a binding still in history, compare protected per-message digests by **absolute index**. Benign appends remain intact. The first newly appended assistant message is optionally hashed and sealed when it is seen. When old history is not accessible (for TT, backend comparison window is capped at 128 messages), the status is `unverifiable`, **not** `changed`.
- **Rewind:** when the earliest binding with a *proved* divergence is found, fork **from its original branch at revision-1**. Publish the new active-branch pointer only after the fork record was durably stored. Retain old branches unmodified, including replay and export capability. Expose these under **Export preserved branch** in the UI. Valid predecessor bindings survive, retaining original branch provenance for multiple subsequent divergence events.
- **Prompt firewall:** before system-context injection, `inspect()` performs a read-only proof check. If a protected message has changed or cannot be verified, the interceptor leaves the original prompt untouched. This prevents stale authoritative state from leaking into narration before user-triggered synchronization.
- **UI:** automatic reconciliation on opening/refresh/focus and optional host message events **only when available**. Explicit **Sync chat timeline** always remains available. Before mutation, the UI checks the guard; a confirmed rewind asks the player to inspect the restored state and retry their new action, rather than automatically applying it to a different branch.

### Source-of-truth priorities

1. Immutable kernel events and their state hashes for *what mechanically happened*.
2. Bound, observed chat history for *which historical event is still canon on the active narrative branch*.
3. Author's `New World.json` and public lore indexes for *world geography and author-written facts*.
4. AI model outputs have no write authority. GM remains manually confirmed; no automatic AI call was introduced.

## Acceptance cases

| Test group | Result | What it verifies |
|---|---|---|
| CR-T01–06 | PASS | Bounded digest proof, benign append, swipe/edit/delete, chat scope and unknown TT window |
| CR-T07–13 | PASS | Confirmed binding, non-destructive fork, idempotent sync, earliest invalid revision, assistant reply sealing |
| CR-T14–20 | PASS | Scope/privilege checks, corrupt pointer rejection, crash/publish safety, resumed manager and old-branch export |
| CR-T21–24 | PASS | 300-message SillyTavern window, TT absolute indices, nested ancestry rewinds, retry after binding storage failure |
| CR-T25–26 | PASS | Bounded archived branch export and successive rewind preservation |
| Mock-host E2E | PASS at 390px, 1280px | Confirm source-bound action, change existing assistant swipe, suppress stale narrator injection, sync to new branch, resume from pre-commit state; old branch preserved |

These tests execute against mock host APIs in a headless Chromium fixture. They do **not** establish full compatibility with a real TauriTavern WebView or its event timing.

## Known limitations / decisions not to silently gloss over

- Only actions approved from **Use latest player message** are auto-bound. UI manual commands, unrelated prose, or AI proposals pasted without chat provenance remain independent; do not infer a source link.
- The model-generated assistant reply can be protected only **after** it has been observed. If the first swipe takes place before any observation, its earlier variant cannot be recovered from the current transcript. No false claim of perfect automatic post-generation tracking.
- A source proof older than the TT history window returns `unverifiable`: no speculative rewind. For very long campaigns, manual exported checkpoint management and real backend indexed history lookup are future work.
- 48 bindings per active pointer, with explicit failure on overflow; no silent truncation. SillyTavern `chatMetadata` is less appropriate for very large campaigns than TauriTavern's per-chat store.
- If binding persistence fails **after** an action has committed, the UI reports a warning and advises save export; the mechanical commit is not silently undone. This preserves transactional truth.
- No automatic LLM request, autonomous NPC movement/economy, exact cross-region route, or full swipe lifecycle proof on real Android/Windows host is claimed.
- Old branches are intentionally retained; the application does not currently provide a branch-history browser or deletion controls.

## Reproduce

```sh
npm run verify
python3 scripts/smoke_atlas_browser.py
python3 scripts/smoke_extension_inline.py
python3 scripts/package_release.py
```
