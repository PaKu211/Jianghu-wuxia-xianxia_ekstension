# G10.3J — Combat and cultivation boundary contracts

Four previously untyped gameplay modules now use structural JSDoc contracts for combat power, cultivation, typed status and source consumables. `core/realms.js` isolates the existing realm list; rulesets re-export the same list. `gameplay-contracts.js` defines narrow state projections and exact-key/integer helpers. No dependency or save field added; formulas, public world data and valid command semantics remain unchanged.

Runtime guards: own actor keys, required source profile for enabled combat power, discipline requires power state, absent major breakthrough roll rejects before mutation, missing source status ledger profile/unknown ability rejected, missing actor target returns false, missing source inventory rejects before consumable mutation. These are internal helper boundaries, not new public authorization paths. Kernel and repository remain authoritative.

Acceptance: focused gameplay tests, six negative compiler calls, full regression from packaged source, differential integrated campaign and import of predecessor save. Whole-project strict audit remains a separate open gate. No new performance claim: this increment prioritizes correctness and adds no runtime dependency.
