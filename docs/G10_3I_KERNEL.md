# G10.3I — kernel command boundary and state patch

## Scope
- Keep the synchronous precheck order. Snapshot successful prechecked commands (canonical JSON) and states (JSON round trip) before the first asynchronous digest. Resolve against that captured input, never the mutable caller object.
- Core command contract covers 14 basic command kinds. This is a compile-time construction contract, not a replacement for gameplay prechecks or an exhaustive union for all source/world commands. Legacy state and subsystem interfaces remain dynamic.
- Actor and basic item/technique lookups require owned keys. Basic item and target IDs must be strings. Malformed commands with non-JSON fields are rejected before resolution.
- Patch calculation validates the complete JSON domain once, then walks sorted own keys, treating arrays and the three historical whole-ledger paths atomically. No wire schema change. No new dependencies.
- State/command snapshots are not a hostile JavaScript object sandbox. The repository remains responsible for authorization, storage and replay.

## Acceptance
1. Mutation after apply starts must not alter the result; replay equals original snapshot.
2. Inherited and non-string actor/item/target lookups fail.
3. Invalid JSON commands reject; typed core commands reject malformed payloads at compile time.
4. Patch output and ordering remain byte-equivalent across synthetic and mixed-gameplay checks.
5. Full regression, type gate, deterministic replay, and representative old save import.

Benchmark `node scripts/benchmark_g103i_patch.mjs /path/to/alpha54/jianghu-engine` uses 256 synthetic state pairs, five repetitions per sample, five alternating samples. It is not whole-application CPU/RAM certification.
