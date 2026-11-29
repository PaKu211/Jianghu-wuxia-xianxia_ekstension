# G10.3D — Lightweight increment

Baseline 0.37.8-alpha.49. No save format or gameplay feature removal. Native certification and complete strict type safety remain open.

## Changes
- Import validates every event, receipt, index identity and state before any write. Stage only physical rows, their expected hashes and compact index metadata, not reconstructed logical rows. Preserve authoritative head publication order and retry behavior. The pre-write hash also catches adapters that mutate supplied physical records. Snapshot captured from the caller is still independent.
- Atlas images off by default (local and remote); authored geography, labels and route sketch retained. Optional artwork switch still available. No permanent settings migration.
- Public lore lookup: typed, public-only, stable candidate ordering; tokenize once per query instead of building a regex per title term. Preserve public matching semantics.
- Strict boundary contracts now include reviewed-action provenance, map layout, route planner, training ledger and lore lookup. Additional annotations in rulesets, kernel, preflight and context. No project-wide diagnostic suppression. Remaining dynamically typed physical record handling is an explicit existing boundary; no complete state/payload migration claimed.
- Ruleset lookup rejects inherited keys. Training ledger validates plain record and integer fields before deriving progress.

## Verification
`npm test`, `npm run typecheck`, `npm run typecheck:full` (expected outstanding diagnostics), `python3 scripts/smoke_light_atlas.py`. For an isolated memory benchmark, create a synthetic integrated campaign using `JH_AUDIT_ROUNDS=20 JH_AUDIT_EXPORT_V2=/tmp/light-save.json npm run audit:gameplay`, then `node --expose-gc scripts/benchmark_light_import.mjs /tmp/light-save.json [SOURCE_ROOT]`. Measure retained JS heap at first storage write after GC, not native RAM. Compare identical input in separate Node processes. Preserve all hashes. Existing save import cap remains 64 MiB.
