# Jianghu RPG implementation programme

Baseline: verified `0.40.0-rc.1`, source SHA-256 `7988bba31037322da3469c5a26bb6ba372beb7d32e6dd107cbfbbc7d54ea9618`.

The owner has authorized implementation, optimization, testing and independent review. Work proceeds through complete, reviewable mechanics. Source descriptions are design input, not executable scripts. A catalog entry is never counted as a complete effect solely because it can be displayed or selected.

## Integration gate for the next development release

1. Versioned RPG resources: Willpower, secluded meditation, earned traits, effective realm traits, attribute combat modifiers, realm resource capacities, and supervised mortal awakening.
2. Extended study and practice for the remaining trainable source skills. Luck remains innate because its source explicitly forbids training.
3. Explicit ability effects with authored names and prerequisite costs, separate from narrative-only descriptions; resource use and status effects participate in replay.
4. A quest journal with mechanical evidence and explicit preparation/chapter scope, and bounded expeditions over a versioned public geography policy.
5. A player-facing interface for every implemented action, current status, prerequisites and costs; reviewed AI actions use a versioned allowlist.
6. Preserve historical behavior until the player enables a new rules ledger. Old saves replay without injected upgrades. All new receipts are validated and reproduced during semantic replay.

## Acceptance and optimization

- Run the original 1,033 regression tests, strict TypeScript diagnostics, negative type cases and canonical deterministic stress.
- Add boundary, atomic rejection, duplicate, forged-event, persistence, import/export, fork and integrated campaign tests for each new ledger.
- Verify actual UI behavior at desktop and narrow browser sizes. Browser fixtures are not native host or physical-device certification.
- Measure representative dispatch/replay, startup and projection workloads; only retain optimizations with equivalent results.
- Build reproducible public extension and owner source packages. Audit public output against private source fields and record remaining unsupported narrative effects.

## Completion definition

Each mechanic needs an accepted command, a validated state transition, a readable UI, semantic replay coverage and documentation. Complete source-world parity additionally requires resolving the prose-only predicates/effects in the 188 quests, 632 abilities, 91 narrative events and mode instructions. A release must report those gaps explicitly rather than replace them with invented generic damage, arbitrary rewards or automatically true story predicates.

## Authorized creator extension — 0.42.0-alpha.1

The player explicitly requested flexible edits and cheats. This supersedes the older product restriction against player/agent grants for the new versioned Creator vocabulary. Historical ADMIN_GRANT and V1–V3 command behavior remain intact. Creator tools implement campaign-local items and equipment, inventory and currency edits, resource recovery/revival, and a player-controlled Off/Review/Auto agent setting. Each edit is a semantic event, not a hidden rewrite of origin or earned progression. The dedicated Auto request path reuses the same fresh-state transaction verifier; legacy Review buttons remain nonmutating.

The complete Creator feature is separately tested for real DOM use, native host persistence, overflow, forged events, import/fork/replay, cancellation and custom-label prompt escaping. This adds authoring flexibility without claiming complete implementation of all source prose.
