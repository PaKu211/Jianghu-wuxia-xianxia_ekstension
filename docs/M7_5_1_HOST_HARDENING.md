# M7.5.1 — Host integration hardening (0.20.1-alpha.24)

Baseline: exact M7.5 owner source 0.20.0-alpha.23. Scope: host layer only, no game-rule/save schema changes. Target: third-party SillyTavern/TauriTavern extension, not a standalone game. Default gameplay Balanced RPG, context profile Ultra; injection opt-in and session-only. M8 model bridge is not implemented.

## Decisions and contract

- Replace runtime provider-shaped messages with the host's named `setExtensionPrompt` slot `jianghu.engine.v1.narrator` (in-chat, depth 0, system role, world-info scan off). Never change stored chat or other prompt slots. The historical WeakSet helper remains for offline composition and original security tests. The host interceptor accepts the documented four arguments, and permits normal/swipe/continue/regenerate only; other modes skip. Clear on generation start/end/stop, chat change, message change, toggle, reload and disable. Consumption filter rejects stale epoch, record, host identity, uncertain storage, pending transaction or disabled extension. No extra AI requests. If the host event source was unavailable at activation or changes identity, prompt publication fails closed until re-enable/reload. Native final prompt formatting and placement still need inspection.
- ST production storage requires live `getContext` resolver, character avatar/group identity + chat filename + same metadata object, and verified readback. Serialize writes on metadata identity; read back persisted header using `/api/chats/get` or `/api/chats/group/get` after `saveMetadata`. Compare canonical full Jianghu namespace, not shared metadata reference or HTTP status alone. Header must be present; a missing/invalid/denied endpoint fails closed. This is acknowledgement from the host's read endpoint, not fsync or protection against another browser/client overwriting the file later. These are internal HTTP endpoints observed in the upstream ST release source, not a guaranteed stable extension API on all versions.
- Once a write was attempted, any ambiguous save outcome quarantines the namespace/identity for the current page session. No subsequent Jianghu reads/writes are allowed. Do not restore the old in-memory namespace blindly: the host may already have written the new record. A full page/WebView reload and inspection are required; the host may have persisted it after the error. Original chat metadata schema remains unchanged. Legacy in-memory unit tests explicitly opt into an unverified test seam; runtime never does.
- TT marker does not downgrade to ST when API/ready/handle is incomplete. Probe store get/set/delete/list and stable ID separately from history tail/paging. Re-resolve active handle identity around storage operations; readback via store API after writes/deletes; quarantine on ambiguous outcome for session. Native IPC/storage durability and exact handle behavior not verified. Missing history cannot silently treat an incomplete chat window as authoritative.
- Host lifecycle exports enable/disable and cleans owned prompt slot, registered subscriptions, launcher and panel when idle. Disable while mutation is in-flight suspends new operations and invalidates results; already started host IO cannot be cancelled. Host reload normally completes disable. Unsupported event emitters without removal are guarded by a per-registration live flag. Configuration is deliberately session-only; persisted settings/auto-resume not implemented. Panel initially must be opened to load campaign. If injection is enabled, chat switch reloads even with panel closed.
- Version synchronized between manifest/package and UI constant. Existing simulation, worldpack, source registry and event schema unchanged. No external reference code copied.

## Cost and residual risks

ST readback downloads the entire chat file for each physical repository write; a commit can involve record/index/head writes. This improves acknowledgement but adds host IO, potentially substantial for long campaigns or mobile. The generic 10K stress uses in-memory repository, not native ST; no host performance certification. Next optimization should consider a supported narrow metadata API or durable transactional host journal. Cross-tab writers and native disk crash/fsync are not certified. TT readback confirms store API value only. If native API is absent/incompatible, extension remains restricted; normal host roleplay should remain untouched. No claim of tested actual provider, group host, native Android/desktop or all ST builds.

## Native acceptance checklist (NOT RUN until actual host is available)

Use disposable chat, backup and record host version/build, platform, API type/model and exact result. Redact credentials and private chat. Run ST and TT independently. No native gate inferred from mock tests.

| Gate | Native procedure |
|---|---|
| H01 | Chat completion: create campaign, enable injection, send normal prompt; inspect actual outgoing messages. Exactly one Jianghu system-state block with correct HP/Qi; foreign content unchanged. |
| H02 | Text completion/instruct: repeat, inspect actual formatted prompt and context trimming; verify no raw `role/content` object, correct visible state. |
| H03 | Normal/swipe/continue, toggle off, impersonate/quiet/dry run, change chat, cancel generation; no stale block in next output; no transcript modifications. |
| H04 | Separate chats including same filename on different characters/groups; trigger a queued old write during switch, ensure current chat is unchanged. |
| H05 | Simulate host timeout, HTTP 200 with invalid header, disconnected storage and switch during save; no false success; full restart then inspect authoritative head and replay. |
| H06 | TT actual ready, stableId, getJson/setJson/deleteJson/listKeys, tail/before; missing history or method is restricted, not guessed. |
| H07 | Both hosts: create, commit, export, restart, import into empty chat, replay and compare canonical hash. Edit/swipe/delete protected chat turn and confirm old branch remains. |
| H08 | Disable/enable/reload repeatedly; one launcher and subscription set; no stale prompt, no global preset changes; disable while save running then inspect persisted head. |
| H09 | Confirm UI version 0.20.1-alpha.24, Balanced gameplay, Ultra context default. |
| H10 | Run local regression/stress, source hash and public ZIP audit; additionally benchmark real host storage on long chats. |

## Source verification references

Upstream ST release source inspected: https://raw.githubusercontent.com/SillyTavern/SillyTavern/release/public/scripts/st-context.js ; https://raw.githubusercontent.com/SillyTavern/SillyTavern/release/public/script.js (saveMetadata, saveChatConditional, getChat, setExtensionPrompt, generation interceptor path); https://raw.githubusercontent.com/SillyTavern/SillyTavern/release/public/scripts/group-chats.js (loadGroupChat); https://raw.githubusercontent.com/SillyTavern/SillyTavern/release/public/scripts/extensions.js (four-argument interceptor and exported hooks). These are inspected source snapshots, not tested native installation.
