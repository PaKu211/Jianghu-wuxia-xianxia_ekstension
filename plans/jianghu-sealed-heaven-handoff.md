# Jianghu × Sealed Heaven — Progress and Handoff

**Updated:** 2026-12-01
**Workspace:** `/root/projek/Jianghu-wuxia-xianxia_ekstension`
**Branch:** `multihog-jianghu` (local branch created from `main`)
**Remote:** `origin` → `https://github.com/PaKu211/Jianghu-wuxia-xianxia_ekstension.git`; remote branch `multihog-jianghu` was not present when checked.

## Goal and integration boundary

Make the user-supplied Sealed Heaven world playable through the existing Jianghu Engine, while continuing the Multihog–Jianghu integration. The current decision is **port/adapt gameplay into Jianghu; do not replace its runtime**. Jianghu's validated commands, event journal, repository, and deterministic replay remain the sole authority for gameplay state. A Multihog-style memo, model response, or source catalog never writes canonical state directly.

The supplied archive catalog is byte-identical to the target `worldpack/New World.json` (SHA-256 `c5990bafbc0f76fedc5594219d5c7dbe612f011f4d07cecb6d9e16b45b6e0072`), so a new importer is not needed. The existing White Jade first-lesson path is already playable; build on it rather than duplicating it. Source JS / inline trigger scripts are untrusted data and must never be evaluated or executed.

The original full-assimilation plan at `plans/jianghu-multihog-full-assimilation.md` is user-dirty and describes the superseded empty-sibling-workspace approach. **Do not overwrite it.** This handoff records the active in-place branch plan.

## Current implementation

`src/source-systems/ability-catalog.js` adds four bounded, registry-backed mappings:

- `Regeneration Technique`: restore up to 16 HP to self; no regeneration-over-time, vulnerability window, or Qi recovery.
- `Shield Art - Qi Barrier Projection`: self ward, one hit, up to 6 absorption, 2 ticks; no ally coverage/redirection.
- `Saber Art - Qi Sever Strike`: enemy Qi-technique silence for 3 ticks; no HP damage or suppression of ordinary physical actions.
- `Dagger Art - Shadow Pierce`: direct enemy strike, source bonus 7 and armor pierce 4; no extended reach, shadow injury, or meridian damage.

Source prerequisites, Qi cost, and cooldown still come from the source registry. The new ability suite in `tests/ability-catalog-v1.test.js` passes **21/21**. Coverage moved from 32 to 36 newly mapped abilities; 579 of 632 source abilities still have no bounded effect mapping.

## Verification evidence and known worktree blockers

- Current dirty-worktree `npm test`: **1,866/1,869 pass**. G103Q-01 and G103Q-04 fail in the dirty worktree; G10-01 fails because `.codegraph/codegraph.db` is 63,963,136 bytes, over the release packager's 15,000,000-byte limit (`FILE_TOO_LARGE: .codegraph/codegraph.db`).
- In a temporary clean `git archive HEAD`, the 5 G103Q and 2 G10 tests pass **7/7**. Clean-archive `npm run typecheck` also passes.
- To verify the feature independently of user-dirty files, created a temporary detached worktree at HEAD and overlaid only the two ability source/test files; full `npm test` passes **1,866/1,866**, duration `2,156,745.002781` ms. The temporary worktree was removed.
- Current dirty-worktree typecheck errors point to the untracked `src/source-systems/character-profile.js` and pre-existing modified `src/source-systems/extended-character-creation.js`; do not repair or stage them as part of this integration without explicit scope.
- The implementation-coverage audit also has a known baseline assertion mismatch: `Creator agent vocabulary must exclude permission changes` while the actual vocabulary includes `CREATOR_NPC_PROFILE` and `CREATOR_NPC_VITALS`.
- Full-test output is at `/tmp/pi-bash-89580baa9d635c06.log`. The current full run took about 36.5 minutes; avoid repeating it unless needed for a clean isolated release gate.

The worktree has other pre-existing user-dirty modifications and untracked files. Preserve them. Never use `git reset`, clean, or broad `git add`; inspect diffs and stage only explicit files owned by this task.

## Planned implementation sequence

1. **Provenance/publication gate:** the user explicitly confirmed at m03663 that they have distribution rights/authorization for the Sealed Heaven source and derived mappings, and that target-repo licensing is cleared. The user wants each reviewed increment pushed to `origin/multihog-jianghu`. Never force-push.
2. **Complete a parity matrix** for the actual Sealed Heaven data: 632 ability rows, story starts, quests/objectives, NPCs/factions, locations/regions, items/recipes, cultivation, travel/admission, and trigger/narrative definitions. Record implemented / mapped to existing system / unsupported / unsafe, with tests and owning engine boundary.
3. **Implement in small deterministic slices.** Extend existing source-system registries and command/event reducers. Prefer bounded effects and explicit omissions over arbitrary effect execution. Add a failing test first, then the smallest reducer/mapping, then replay/branch and integration evidence.
4. **Expand beyond abilities** through one end-to-end gameplay flow at a time (player-visible option → validated command → journaled event → deterministic replay). Do not duplicate the existing starter/tutorial or create a parallel state store.
5. **Verify each slice** with focused tests, typecheck, diff review, and relevant regression tests. Keep known baseline/worktree failures distinct from regressions caused by the slice.
6. **Update this handoff on every iteration.** After provenance is cleared and checks are acceptable, commit only the explicit task files and push to `origin/multihog-jianghu`; record commit/push result here. Preserve all unrelated dirty paths.

## Immediate handoff status

- This handoff accompanies the scoped four-ability change. Its commit must contain only this note plus `src/source-systems/ability-catalog.js` and `tests/ability-catalog-v1.test.js`; push the branch non-force immediately after commit.
- Verification task #64 is complete once this scoped commit is pushed: focused ability tests pass 21/21 and the clean isolated full suite passes 1,866/1,866. The shared dirty worktree still has three baseline-only failures; blocker-isolation task #65 is complete.
- User's standing request: continue the complete Sealed Heaven-to-engine implementation, refactor the engine only when a demonstrated contract gap requires it, update this handoff each iteration, and push scoped changes.
- Next immediate step after this commit: proceed to the next parity-matrix slice using existing deterministic engine seams, while keeping the known current-worktree failures and untouched user changes explicit.
