# G10.3B — Campaign state and event contracts (partial)

Baseline 0.37.3-alpha.44; candidate 0.37.4-alpha.45. No state schema or command registry change.

- `core/event-contracts.js` defines ActorState, InventoryState, CampaignStateCore (stable required fields only), GameCommand (envelope, dynamic payload), StatePatch (discriminated set/remove), RollReceipt, EventBody/GameEvent, and CommandResult. `initialState` is checked against the core shape with JSDoc satisfies. The full reducer still has dynamic extension fields, and CommandResult is not yet imposed on all repository/GM consumers.
- Kernel builds a typed EventBody and seals it with SHA-256 of its historical canonical serialization. Snapshot before asynchronous digest so caller mutation cannot invalidate event hash. Canonical JSON validation remains intact. No new fields, no changes in ordering of canonical keys or wire encoding.
- `core/state-patch.js` extracts historical sorted diff and owned path rules. Preserve array and three whole-feature replacement boundaries. Reject null patch entries explicitly; reject forbidden keys, missing parents, disallowed roots, malformed operations and paths. Patch result is unknown; the kernel's existing state/semantic validation is still mandatory. This is not a complete untrusted state schema or authentication of saves.
- Strict gate includes 8 runtime boundary modules and a positive compile-only fixture; six additional negative calls (11 total) must fail exactly at intended locations. Full project strict check remains an open gate. No suppressions introduced.

Acceptance: focused diff/hash/replay/mutation tests; baseline and final ZIP regression; compare active saves with alpha.44; generic WAIT stress; check package hashes and worldpack unchanged. Native host not certified by these tests.
