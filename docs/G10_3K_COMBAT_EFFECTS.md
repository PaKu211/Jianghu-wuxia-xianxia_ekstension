# G10.3K — combat effects and source-rule contracts

Version 0.37.16-alpha.57. Based on alpha.56. No format migration or balance adjustment.

- `combat-effects.js`: discriminated union for mapped effects, V1/V2 timed ledger, typed state/command/verified gate/rules. Validate enemy cast roll (d20) and target before mutating draft; reject unknown abilities and missing source attachment. The kernel still performs all authoritative validation; this helper is not a standalone authorization boundary.
- `source-rules.js`: type registry access, starting plans, ability profiles, gate result, inventory and equipment projection. Unknown or malformed requirements fail closed. Keep defensive clone of catalog output and the historical character-level requirement with no variable.
- `ability-profile.js`: extract the existing prerequisite projection to a typed leaf module, with the old canonical-source export preserved. No memoization or additional runtime dependency.
- Add 5 runtime tests and 5 deliberately invalid TypeScript calls. Include three modules in strict boundary gate. Full strict compiler gate and native acceptance remain open.

Run `npm test`, `npm run typecheck`, `npm run typecheck:full`, `JH_AUDIT_ROUNDS=1 npm run audit:gameplay` and `npm run test:m75:stress`. Test the exact archive, not an edited source directory. Keep backups. No new RAM/CPU saving claimed.
