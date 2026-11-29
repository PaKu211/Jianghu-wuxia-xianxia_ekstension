# G11 Native Acceptance Protocol — 0.40.0-rc.1

Status: NOT CERTIFIED. This is a readiness and evidence protocol, not a native test result.

## Installation and read-only preflight

1. Back up the extension directory, chat and both campaign save formats where feasible. Use a disposable character/chat. Disable duplicate copies of Jianghu. Install only the public extension directory, not the full source ZIP.
2. For ST, place `jianghu-engine` in `data/<user-handle>/extensions/` or the host's global third-party directory. On TT, use the data directory for the installed version; its extension guide describes `data/default-user/extensions/` and `data/extensions/third-party/`. Restart the host. In a browser, use a trusted secure origin (localhost or HTTPS) with Web Crypto; do not bypass certificate errors.
3. Open a disposable chat, click the 江 launcher > Settings > Run native preflight (read-only). Download preflight JSON. It contains only fixed status values, capability flags, version and a SHA-256 test-vector result. ST `METADATA_MATCH` compares the current namespace with the persisted chat header; TT `KEY_LIST_OK` checks a read-only key listing and stable chat scope, not durability. `secureContext` is an indicator, not a replacement for the crypto tests. `model` means generateRaw is callable, not that a provider works. Missing/failed checks must be investigated before using a valuable campaign. A read-only timeout discards the result; it cannot cancel a native call that does not support cancellation.
4. The report deliberately excludes IDs, chat text, store keys, names, URLs, headers, settings and secrets. Do not share full logs/screenshots without redacting personal material. Do not send API keys.
5. Preflight is explicitly **NOT_CERTIFIED**, even when every capability is true. Run actual tests below separately on each host. The ST disk check uses an existing read endpoint, which may read the entire current chat in memory, and makes no writes; run on a small disposable chat first.

## Documented API comparison (static, not execution)

- SillyTavern UI Extensions: https://docs.sillytavern.app/for-contributors/writing-extensions/ — getContext, chatMetadata/saveMetadata, generation helpers, hooks, extension folders. Current source uses getContext and chat identity checks; chat readback endpoint and timings require native verification.
- TauriTavern extension guide: https://github.com/Darkatse/TauriTavern/blob/main/ExtensionDEV.md — `__TAURITAVERN__.api.chat`, readiness including `__TAURITAVERN_MAIN_READY__`, per-chat store operations, windowed history. Alpha.49 handles the documented fallback readiness promise; exact runtime stableId/history/permissions remain to be verified.

## Mandatory native checks (separate record for each host)

| ID | Procedure in disposable chat | Pass criterion |
|---|---|---|
| N01 | Install, restart, open launcher, run preflight, inspect desktop/mobile panel | Correct version; supported crypto/API; no error; usable UI |
| N02 | New campaign, attach source profile at revision 0, enable progression/life as desired | State changes only through confirmed actions |
| N03 | Meet NPC, observe, train, request/keep appointment | NPC presence enforced; reliability and journal match |
| N04 | Export V1 and compact V2 (if enabled), fully quit/restart, verify replay; import backups into fresh disposable chats | Exact state and replay hashes preserved |
| N05 | Alternate chats A/B, same filename on two characters if ST; switch while import pending | No cross-chat state or wrong selection |
| N06 | On isolated test host simulate write failure; restart and recover; never do destructive fault injection on valuable data | No false commit; explicit uncertainty/recovery |
| N07 | Bind GM review to a player message; confirm once; retry; edit/swipe/delete that message | Duplicate denied; verified branch reconciliation or explicit safe refusal; preserved branch exportable |
| N08 | Enable narrator context; generate normal/swipe/continue; disable; inspect actual host prompt viewer if available | One owned prompt, no persisted chat mutation by injection, removed on disable |
| N09 | Configure provider in host; interpret natural language action via AI; discard, repeat and confirm; test cancel/invalid result where reproducible | No extra credentials; no unconfirmed mutation; correct committed state; provider actually invoked |
| N10 | Combat, cultivation, travel, merchant, gathering/crafting and contract loop with valid prerequisites | Resource costs and receipts match; expected denials leave state unchanged |
| N11 | 100+ varied actions on actual target device; export/restart/replay; observe latency/memory and usability | No lost state; no lockup; record measurements and failures |
| N12 | Disable/re-enable, restart, change provider; verify listener lifecycle and prompt cleanup | One launcher, no duplicated action/listeners, no unwanted model call |

Status per row: NOT_RUN / PASS / FAIL / BLOCKED. Record exact installed host version/build, OS, device, provider type (not credentials), date, release SHA, before/after revisions and evidence filenames. A capability check does not count as N01 by itself. No stable release claim until required native checks are executed, fixes retested and residual gameplay scope accepted separately.

## Startup lifecycle correction

Host context can be absent at initial DOM activation. The extension now retries event binding after a successful `currentHost()` reload, refreshes its displayed capabilities and detaches previous active listeners when the event bus/vocabulary changes. Repeated refreshes on an unchanged bus do not add listeners. Native event timing and lifecycle still require N07/N08/N12.

## E3 evidence interpretation

The external final release report and machine-readable results carry the actual execution statuses for SillyTavern1.19.1, TauriTavern2.4.0 and the local provider. Record the artifact SHA and platform with every run. Earlier historical notes in this source describe their original releases.

The E3 browser fixture runs390px/1280px using native WebCrypto at an intercepted isolated HTTPS origin. It remains a mock-host gate. Actual SillyTavern uses Chromium and real server persistence; actual TauriTavern uses its native Linux WebKit process and Rust store. Tauri desktop has an800px minimum window, so800px/1280px native results do not establish Android behavior.

A genuine model response can be well-formed but select the wrong action. Assert intended kind/payload before approving a provider acceptance case. Retain wrong-intent and malformed-schema results as observed model failures, with proof that discarded/rejected proposals did not change campaign state.

New E3 actions are manual player actions. Their UI guide, canonical replay, old-save import and full native persistence must be reported separately. A completed academy chapter is not evidence that every catalog quest or ability is executable.
