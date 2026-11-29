# G10.3C — Repository & storage contracts (0.37.5-alpha.46)

## Scope
- StorageAdapter returns unknown JSON; typed HeadRecord, CommandIndex, SaveEnvelope and receipt metadata. MemoryStorage now implements a typed boundary. Physical record feature state remains dynamic; repository has explicit transitional dynamic types rather than claiming full schema coverage.
- Snapshot import and command at call time, before waiting for serial queue. Canonical checksum still verifies captured bundle before staging. No new save fields, no historical hash changes.
- Validate metadata for import, publish, historical read, duplicate receipt and complete replay audit: event identity, state digest, receipt summary/dice/event, canonical fingerprint identity/scope and original payload when event records it. Reject extra receipt fields, inconsistent ancestry and duplicate historical command IDs. Old events without payload cannot prove full fingerprint semantics. Hashes are integrity checks, not signatures.
- Verify command index readback before publishing head; verify each staged import record before publishing. Audit all historical indexes, not only current head. On failure before head, staged orphan records may remain; retry can overwrite them. No automatic destructive cleanup.
- Shared SerialQueue per identical adapter object (WeakMap); does not synchronize separate host adapter instances, tabs, processes, or machines. Reads are not locked against cross-process writes. No durability claim for native host.

## Acceptance
9 focused runtime tests (forged V1/V2 receipts, rehashed fingerprint, index tamper, dropped writes, retry, shared adapter concurrency, snapshots, invalid envelopes, repeated command identity); five negative compiler fixtures. Preserve existing regression suite and old save hashes. Run package from isolated extraction. Native host and whole-project strict gate remain open.
