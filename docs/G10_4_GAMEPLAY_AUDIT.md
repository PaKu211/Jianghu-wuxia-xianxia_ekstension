# G10.4 Integrated gameplay audit

Scope: alpha.47 compared to alpha.46. Runtime change limited to read-only narrator context and relationship projections and version metadata. No state/event format changes.

- Current-branch TRAVEL_LOCATION is a scene transition for lore selection; stale events from another branch cannot trigger scene lookup.
- Compact context includes up to two (Ultra) or four (Lean) source inventory entries on relevant economy turns; prioritize item named in current event or query. Keep base inventory distinct. Drop optional source bag if requested budget would be exceeded. Essential state/receipt retains the previous explicit overBudget behavior. Balanced legacy projection is unchanged.
- `npm run audit:gameplay` executes a seeded local campaign with canon breakthrough, cultivation, combat, relationships, crafting, contract income, travel, market and treasury; real kernel + MemoryStorage, staged GM v2 actions, deliberate denials, duplicate retries, replay, V1/V2 export/import, fork. No admin grant. No LLM call. Select successful breakthrough RNG vector explicitly for repeatability, not gameplay success-rate measurement. `JH_AUDIT_ROUNDS=1` for a short probe; default 60.
- Report UTF-8 byte estimates, latency, RSS, logical ticks and JSON save sizes. Timing is local and not representative of native host; RSS includes benchmark process and storage copies. UTF-8 byte/3 is a proxy, not billed model tokens.
- Historical M9.5 browser smoke remains a separate gate; no native host or provider claim.

- Relationship read model bug found by the historical M9.5 browser flow: spreading appointment fields after current reliability overwrote the `trust` projection with the request-time snapshot. Separate `requestTrust` and `trust` in the view. No change to stored appointment fields, outcome calculations, or replay. New regression covers both KEPT and MISSED plus narrator context.
