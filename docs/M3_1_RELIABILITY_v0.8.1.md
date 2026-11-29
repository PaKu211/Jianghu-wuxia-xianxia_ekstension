# Jianghu Engine — M3.1 Reliability Addendum

**Version:** v0.8.1-alpha.10 · **Default:** Balanced RPG · **Date:** 2026-11-24

## Source boundary

The world stays authoritative in `worldpack/New World.json`. This patch does not edit lore, location, region, NPC records, or game mechanics. The event journal remains authoritative for what actually committed. Chat proof only decides which historical branch should be used after a **verified** edit/swipe.

## Fix R1: Active branch after rewind

Some v0.8 UI flows committed correctly to the new rewind branch but read back `repo.read()` without a branch ID, returning `branch-main`. Now both manual and GM flows read the branch named by their committed command. Imported saves and new-campaign checks use the active reconciler branch. UI can export preserved branches without changing the active branch.

**Invariant:** after `branch-main@3` is invalidated by a chat swipe, the new branch `branch-rb-*` at revision 2 is authoritative; a new valid action must publish `branch-rb-*@3`, not reuse `branch-main@3`.

## Fix R2: Bounded TauriTavern old-message comparison

`compareChatCheckpoint` now reads a recent backend page, then traverses `handle.history.before(page,{limit:128})` until reaching absolute protected indices (limit: **40 pages**, approximately 5,120 historical messages of backend IO). All checkpoints in a single reconciliation share the same backend page cache, so up to 48 bindings do not re-read the same historical pages repeatedly. Only matching checkpoint messages and one optional new assistant reply enter the digest comparison; no plaintext is written to storage. When paging is unavailable, inconsistent, or the maximum scan is reached, the result is `unverifiable`; it never guesses a rewind.

This is a conservative availability improvement, not a claim of unlimited support for very long chats. Exact backend pagination behavior requires real TauriTavern device verification.

## Fix R3: Crash-recoverable proof binding

The GM flow now persists a `chat-reconcile/pending/v1` marker **before** applying its reviewed mechanical command when it was imported from the chat. The marker records only the chat ID, branch, expected revision, command ID, previous state hash, and bounded SHA-256 checkpoint.

On the next timeline synchronization:

1. No command committed: discard the marker; no mechanical effect occurred.
2. Exact reviewed command committed: verify prior revision, command origin/ID, and historical record integrity; establish proof binding; then delete marker.
3. Bound proof and chat already changed: create a new branch at the last proven valid revision. The old branch and data remain unchanged.
4. History unavailable: remain `unverifiable` and stop new guarded commits and read-only prompt injection.
5. Committed command differs from marker: raise `GM_BINDING_COMMIT_CONFLICT` without guessing or accepting a forged pairing.

The GM UI suppresses narrator handoff when proof binding fails, even if the mechanical action committed, to prevent unconfirmed state from being passed to narration. The next reconciliation can repair the marker when its conditions are met.

## Security and privacy invariants

- No hidden NPC/lore fields introduced by this patch.
- No plaintext chat transcript stored in binding markers.
- No LLM call introduced; no automated model execution or authority escalation.
- No rollback on mere appended messages or on missing history.
- Per-chat pointer, 48-binding cap, archived branches and historical revisions remain preserved.
- Mechanical replay and state-hash checks must remain deterministic.

## Regression tests

- `CR-T27`: TauriTavern page backward 500 messages and changed swipe detection.
- `CR-T28`: missing/inconsistent history page refuses speculative rewind.
- `CR-T29`: durable marker recovers a committed, unbound GM action after a simulated crash.
- `CR-T30`: uncommitted marker removed without changing state.
- `CR-T31`: different command in expected revision is not rebound as a reviewed GM action.
- `CR-T32`: storage pointer failure can recover from retained write-ahead intent.
- `CR-T33`: duplicate staging is refused while recovery is outstanding.
- `CR-T34`: modified historical event fails integrity checks.
- `CR-T35`: 40-page hard history scan limit returns `unverifiable` without a rewind.
- `CR-T36`: repeated GM bindings share exactly one TauriTavern history tail fetch per reconciliation pass.

Local commands:

```sh
npm run verify
python3 scripts/smoke_atlas_browser.py
python3 scripts/smoke_extension_inline.py
```

## Honest remaining limits

Automatic model invocation remains absent. The first assistant variant can only be sealed after it is observed. TauriTavern/WebView Android and Windows need real-device tests. This does not certify multi-window persistence atomicity: a storage adapter that lacks cross-window locks may still race. `SillyStorage` stores data under chat metadata and can become expensive in very large campaigns. `PULSE_INTERVAL=8` still represents low-stakes local presence hints, not autonomous travel or faction politics.
