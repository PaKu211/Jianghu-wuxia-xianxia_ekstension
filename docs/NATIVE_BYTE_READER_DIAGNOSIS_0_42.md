# Native byte-reader diagnostic — 0.42.0-alpha.1

Investigation and independent mitigation review, 26 November 2026. Log times
below are UTC. This diagnostic is separate from the release's final native
acceptance results.

**Update after native attempt 2:** the error recurred and failed the strict
cold-preflight gate. The extension now checks an exact pinned chat summary
instead of opening and cancelling the native chat-payload stream. The targeted
source and Node tests described below pass. Final native verification remains
the responsibility of the release report; this note does not declare every
historical byte-reader occurrence resolved.

## Finding and confidence

The exact error originates in TauriTavern's native **resource-table lookup**,
before the payload reader runs. Its location is established from the host
source. A resource close racing with a queued read is a concrete possible
mechanism. The historical resource IDs do not have allocation, close, caller
or page-generation traces, so their actual lifecycle cause remains **unproven**.
The follow-up mitigation removes this resource lifecycle from Jianghu's
readiness path. It is not a diagnosis of every historical resource ID or an
error-free native certification.

The message is logged at **ERROR** level, despite occasionally being described
as a warning. Previous functional acceptance passed with occurrences in the
native logs; that demonstrates those checked operations succeeded, not that
every affected read was harmless or that all toast intervals were observed.

## Inspected sources

Host checkout: `/workspace/scratch/e32c79358ea8/native_hosts/TauriTavern`, commit
`fff9af0333be97697be2313981699ab0ce35c236`. Its working tree was clean before and
after inspection. Native acceptance metadata identifies TauriTavern 2.4.0 and
the official Linux AppImage. Inspection maps the available source to the
message; it does not supply a native stack trace or independently establish a
reproducible binary build.

Paths in this table are relative to that host checkout.

| Path and function | What the source establishes |
| --- | --- |
| `src-tauri/crates/tauritavern/src/presentation/commands/byte_reader_commands.rs` — `read_bytes` | `webview.resources_table().get::<ByteResource>(rid)` maps failure through `map_command_error("Failed to access byte reader")`. Only after successful lookup does it lock the reader and call `read`. A payload-read failure has the distinct context `Failed to read bytes`. |
| Same file — `close_page_byte_readers` | Enumerates registered `ByteResource` IDs and closes them. The comment explicitly notes that page reload cannot await JavaScript cancellation and that operations already holding their own `Arc` may finish. |
| `src-tauri/crates/tauritavern/src/app/host/mod.rs` — `on_page_load` | Calls `close_page_byte_readers` and `close_page_chat_resources` on `PageLoadEvent::Started`. |
| `src/tauri/main/services/files/readable-file-stream-service.js` — `createReadableResourceStream`, `createByteStream`, `closeOnce` | `ReadableStream.pull` issues `read_bytes`. Cancellation and EOF call `plugin:resources\|close`. The `closed` guard prevents new reads after JavaScript observes closure, but cannot withdraw a native invocation already submitted. |
| `src/tauri/main/services/invokes/invoke-service.js` — `invokeTransport` | Directly awaits `invoke`; this path does not itself serialize read and close commands through the separate safe-invoke broker. Native scheduling order was not instrumented. |
| `src/tauri/main/routes/chat-routes.js` — `openChatResponse` | `/api/chats/get` and the corresponding group route obtain `open_chat_payload_json` and wrap the resulting ID in `createByteStream`. |
| `src-tauri/crates/tauritavern/src/presentation/commands/chat_commands.rs` — `open_chat_payload_json` | Allocates a `ByteResource` for chat JSON, using 4 MiB read chunks. Chat backup download is another allocator. |
| `src-tauri/crates/tauritavern/src/presentation/commands/chat_swipe_commands.rs` — `open_cold_chat`, `open_cold_swipe_record` | Additional allocators share the same byte-reader command. |
| `src-tauri/crates/tauritavern/src/presentation/commands/extension_store_commands.rs` — `open_extension_store_entry`; `src/tauri/main/api/extension-store.js` — `openEntry` | Global extension-store reads also use `ByteResource`, with 512 KiB chunks. The error text alone cannot identify which allocator supplied the ID. |
| `src-tauri/crates/tauritavern/src/presentation/commands/helpers.rs` — `map_command_error`, `log_user_visible_error`; `src-tauri/crates/tauritavern/src/presentation/errors.rs` — `From<tauri::Error>` | Resource-access errors become internal command errors and are logged to the host's `user_error` target at ERROR level. |

### Jianghu's relevant boundary before mitigation

In Jianghu, `src/host/adapters.js` uses `handle.store.getJson/setJson` for campaign
storage. The host's `src/tauri/main/api/chat.js` maps those methods to
`get_character_chat_store_json` / `set_character_chat_store_json` or the group
equivalents. Their native implementations return JSON directly. The filesystem
read in `src-tauri/crates/tt-adapter-storage-core/src/repositories/file_chat_repository/extension_store.rs`
uses `fs::read` and `serde_json::from_slice`; it does not allocate a `ByteResource`.

Before the follow-up mitigation, Jianghu's `src/host/tauri-readiness.js` **did** use the streamed chat
route. `waitForTauriChatReady` checks the beginning of the response through
`containsChatHeader`, then cancels the reader in `finally`. This bounds header
processing and closes the host resource without constructing the full chat.
A stream can prefetch another chunk before the header consumer cancels it.
Consequently, the extension/host cancellation interaction is a relevant
candidate. The error cannot responsibly be dismissed as unrelated to Jianghu.

## Lifecycle mechanism and limited reproduction

Two paths are consistent with the source:

1. A page-load callback closes a registered reader before a later queued
   `read_bytes` reaches its resource lookup.
2. A response consumer cancels after a header while a prefetched read is already
   submitted; the close reaches the native resource table before that read's
   lookup. A read which already obtained its `Arc` has a different lifetime and
   is not invalidated in the same way.

A read-only Node probe imported the **unmodified host stream implementation**
and **unmodified Jianghu `waitForTauriChatReady`**, replacing only IPC and fetch
with synthetic test doubles. The mock first read returned
`[{"chat_metadata":{}}]`; a later read deferred its simulated native lookup until
the mock close. Response delivery was varied by awaiting resolved promises.

| Extra response promise continuations | Observed call order | Probe outcome |
| --- | --- | --- |
| 0, 1, 2 | `read_bytes` → `close` | Readiness returned successfully; no second read. |
| 4, 8 | `read_bytes` → prefetched `read_bytes` → `close` → deferred lookup | Readiness returned successfully; the pending mock lookup found a closed resource and rejected. |

This establishes a reachable JavaScript cancellation/prefetch sequence and
shows how successful readiness can coexist with an error from a cancelled
read. **The simulated dispatch order was deliberately controlled.** It does
not prove that the native scheduler used that order for any historical ID,
does not reproduce the native log in a running host, and is not counted as a
new native acceptance gate.

The host's `tests/readable-file-stream-service.test.mjs` covers mocked chunking,
EOF, cleanup errors and cancellation during pending operations. Those tests do
not establish real Webview resource-table ordering during page load or IPC
dispatch. No native process was launched for this diagnostic.

## Log observations

Evidence paths in this section are relative to
`/workspace/scratch/ebe67f708cd5`.

The retained `verification/NATIVE_LOG_REVIEW_ALL_CANDIDATES.json` records
**eight historical occurrences**, including **four in the previous final
package's main/provider/fault runs**. Its explicit status is
`byteReaderResolved: false` and `finalPackageErrorFree: false`.

Selected previous final-package events:

| Log relative to `verification/native-final-fixed` | UTC timestamp | Resource ID |
| --- | --- | --- |
| `tauritavern/native-restart-1.log` | 12:07:50.621969 | 1164791681 |
| `tauritavern/native-restart-1.log` | 12:07:52.723493 | 2621600037 |
| `tauri-provider/native.log` | 12:10:26.728748 | 2713838312 |
| `tauri-fault-lifecycle/native.log` | 12:11:12.538009 | 4034499253 |

The final fault run's deliberate permission-denied save occurred later, at
12:11:14.484384. The byte-reader error therefore preceded that logged failed
save by approximately 1.946 seconds; it is not the permission-denied message
being mislabeled. These startup/chat-selection timings provide correlation,
not a resource-ID-to-caller trace.

At **2026-11-26 12:55:51 UTC**, the two then-existing files
`verification_042/native/tauritavern/native.log` and `native-restart-1.log`
contained **zero byte-reader occurrences**. They contained updater network
errors at 12:50:23.260743 and 12:50:41.389244. That run's results recorded seven
completed gates and a timeout waiting for the GM confirmation button to become
enabled. There is no byte-reader evidence tying that timeout to this issue.
These are a timestamped snapshot of an intermediate run, **not the final
0.42 native result**. That attempt was subsequently retained under
`verification_042/native/tauritavern-attempt-1`. Later acceptance logs must be
audited separately.

### Attempt 2: failure localized to panel opening

The frozen package with SHA-256
`55fdf77f01616599aac14e6faa935348507e024c71bd54becd180e08f938e269`
produced a new native error at **13:01:19.531651 UTC**, resource ID
**969202906**, in run `0e212c06`. Its retained evidence is:

- `verification_042/native/tauritavern-attempt-2/native.log`;
- `verification_042/native/tauritavern-attempt-2/results.json`;
- `verification_042/native/tauritavern-attempt-2/failure-console.json`;
- `verification_042/native/tauritavern-attempt-2.log`.

The gate `native_cold_preflight_no_error_toasts` failed on the actual visible
backend-error toast. This attempt completed **zero gates**. The error was not
ignored, reclassified as the unrelated updater failure, or removed from the
acceptance assertion.

The timing narrows the trigger:

| Observation | Evidence |
| --- | --- |
| After character selection, loader idle | The recorded toast list contains only the updater network error. |
| 13:01:19.163516 | WebKit console records `chatLoaded` for the selected existing chat. |
| Panel opening | The acceptance `setup` opens the Jianghu launcher, whose handler calls `reload` → `currentHost` → readiness; it then imports extension modules. |
| 13:01:19.531651 | Native resource lookup fails for ID 969202906. |
| Before creating the new chat | The recorded toast list already contains the byte-reader error. |
| Approximately 13:01:19.845710 onward | Console activity for new-chat creation begins; the generated chat name has timestamp 13:01:19.863. |

There was no process restart or requested page reload in this interval. The
new error therefore strengthens the readiness cancellation/prefetch explanation
for this occurrence. The resource's allocator and close operation were still
not logged, so the evidence is temporal localization, not a native stack trace
proving causation for that ID.

## Extension mitigation and independent review

Runtime changes are confined to `src/host/tauri-readiness.js` and the optional
metadata-read capability in `src/host/adapter-contracts.js`.

Readiness now requests the official **`/api/chats/recent`** route with `max: 0`,
`metadata: false`, and exactly one pinned target containing a canonical
`.jsonl` filename plus its avatar or group identifier. The host returns ordinary
JSON and does not allocate a `ByteResource` for this route. The extension reads
that response to EOF, applies a **16 KiB UTF-8 byte limit**, accepts at most one
row, and compares its full filename/avatar/group identity with the requested
target. A missing pin can produce an unrelated recent row; that row is not
proof of readiness and is rejected as a match.

The existing four bounded retry delays remain. Each probe has a five-second
logical deadline which covers fetch, body consumption and the group metadata
check. A late result cannot publish a positive readiness cache entry or reach
the subsequent `stableId` lookup. The cache is bound to the captured chat
reference, exact target, and current metadata-object identity. Missing or changed
avatar/group data after capture is treated as a chat-scope change.

For characters, the official `stableId()` remains authoritative. For groups,
whose native `stableId()` is just the group-chat identifier, an exact summary
match is followed by the official `handle.metadata.get()` call and a scope
recheck. This is necessary because an empty or whitespace-only file can produce
a default summary. The native metadata getter reads the header directly and
requires a `chat_metadata` object; it neither opens a byte-reader resource nor
rewrites the chat. No metadata lookup is attempted for a missing or mismatched
summary.

### Why draining the old payload stream was not selected

Draining a valid payload to EOF would remove the normal header-cancellation
race, but would transfer the whole chat through IPC on a cold readiness check.
It would also leave timeout and stale-scope cancellation to resolve. The actual
host's `src/tauri/main/interceptors.js` keeps a fetch signal attached after fetch
returns by piping the body through a `TransformStream`. A five-second abort
during a long drain could therefore cancel an already-prefetched native read.
The selected summary route avoids creating that native reader in the first
place, including for missing chats and deadline failures.

### Performance and mutation limits

The summary response is small: the host retains a preview of at most 400
Unicode characters plus a possible `...` prefix, alongside identity and size
fields. The extension's 16 KiB limit is a response guard, not a claim that all
host work is constant-time.

The Rust recent-summary implementation enumerates chat descriptors. When the
requested pin exists, `select_recent_descriptors` can skip ranking unrelated
chats. When it is missing, the fallback selection may consult cached dates or
read the last record of other chats. A cold selected summary scans the full
file to count record spans, using bounded buffers, and projects the header and
tail. It does not transfer the complete chat to Jianghu. Cached summaries avoid
that scan while the file signature remains unchanged.

The host may refresh and persist its **derived** `chat_summary_index_v2.json`
through `flush_summary_index_best_effort`. Directory initialization may also
occur inside the host's listing implementation. Consequently, this is a
read-only operation with respect to chat content, chat metadata and Jianghu
campaign data, not a promise of zero filesystem writes anywhere in the host.
No integrity regeneration or chat save was found in these query paths. Group
validation reads the persisted metadata header, which can be larger if other
extensions store substantial data there; it does not read the transcript.

### Independent evidence

The following results do not count as native acceptance gates:

- **6/6 actual-route source-probe cases passed.**
  `verification_042/readiness/actual-recent-route-probe.mjs` imports the
  unmodified host route and its actual normalization/response helpers. Its JSON
  and text outputs record the host commit, SHA-256 hashes, mocked backend and
  character-lookup scope. Present/missing character and group pins, absent group
  membership, and the empty-group-summary edge were exercised. The empty-group
  case establishes why further header validation is required; it is not an
  assertion that an empty group is ready.
- **6/6 independent readiness tests passed** in
  `tests/tauri-readiness-independent.test.js`: late fetch ignoring abort; late
  group metadata; a body cancellation that remains pending beyond the logical
  deadline and later releases its lock; a vanished bound avatar/group; exact
  16 KiB split-UTF-8 acceptance; and rejection at 16 KiB plus one byte even when
  JavaScript string length is smaller. No failing path reached `stableId`,
  wrote campaign data, or populated a late positive cache.
- The controlled before/after probe is retained as
  `verification_042/tauri-readiness-prefetch-probe.mjs` and `.json`. With the
  packaged previous readiness code and the unmodified host stream wrapper,
  four/eight extra promise continuations produce one simulated closed-resource
  lookup. With the new readiness code, all tested continuation counts use only
  `/api/chats/recent` and produce zero byte reads, closes or simulated lookup
  failures. Native IPC ordering is deliberately mocked; this is not historical
  resource-ID attribution.

## Residual risk and next diagnostic needed

The affected operation can lose its read or produce a native error notification.
The inspected evidence does not show corrupted Jianghu campaign state, but it
does not prove every possible affected read is irrelevant. State, replay and
restart checks remain necessary independently of log cleanliness.

To resolve attribution, a future separate diagnostic host build should record
the same resource ID at allocation, read submission/lookup and close, including
allocator kind, page generation, and close reason. It should exercise header
cancellation and page reload while a read is pending, preserving errors and
checking that no resource leaks. Existing production logs lack these events,
so stronger historical attribution cannot be recovered from them alone.

The initial diagnosis and independent source probes did not modify the host,
installed extension, host data, binaries, logging levels or native processes.
The subsequent extension mitigation, tests and this updated note are explicit
release changes. Final native acceptance must use the newly packaged bytes and
audit their complete logs while preserving the earlier failed attempts.
