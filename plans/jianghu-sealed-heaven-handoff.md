# Jianghu × Sealed Heaven — Progress and Handoff

**Updated:** 2026-12-01
**Workspace:** `/root/projek/Jianghu-wuxia-xianxia_ekstension`
**Branch:** `multihog-jianghu` (local branch created from `main`)
**Remote:** `origin` → `https://github.com/PaKu211/Jianghu-wuxia-xianxia_ekstension.git`; `multihog-jianghu` tracks `origin/multihog-jianghu`.

## Goal and integration boundary

Make the user-supplied Sealed Heaven world playable through the existing Jianghu Engine, while continuing the Multihog–Jianghu integration. The current decision is **port/adapt gameplay into Jianghu; do not replace its runtime**. Jianghu's validated commands, event journal, repository, and deterministic replay remain the sole authority for gameplay state. A Multihog-style memo, model response, or source catalog never writes canonical state directly.

The supplied archive catalog is byte-identical to the target `worldpack/New World.json` (SHA-256 `c5990bafbc0f76fedc5594219d5c7dbe612f011f4d07cecb6d9e16b45b6e0072`), so a new importer is not needed. The existing White Jade first-lesson path is already playable; build on it rather than duplicating it. Source JS / inline trigger scripts are untrusted data and must never be evaluated or executed.

The original full-assimilation plan at `plans/jianghu-multihog-full-assimilation.md` is user-dirty and describes the superseded empty-sibling-workspace approach. **Do not overwrite it.** This handoff records the active in-place branch plan.

## Current implementation

`src/source-systems/ability-catalog.js` adds twelve bounded, registry-backed mappings:

- `Regeneration Technique`: restore up to 16 HP to self; no regeneration-over-time, vulnerability window, or Qi recovery.
- `Shield Art - Qi Barrier Projection`: self ward, one hit, up to 6 absorption, 2 ticks; no ally coverage/redirection.
- `Saber Art - Qi Sever Strike`: enemy Qi-technique silence for 3 ticks; no HP damage or suppression of ordinary physical actions.
- `Dagger Art - Shadow Pierce`: direct enemy strike, source bonus 7 and armor pierce 4; no extended reach, shadow injury, or meridian damage.
- `Abyss Blade - Qi Devour Slash`: enemy strike, source bonus 10 and Sword Art mastery; on actual HP damage, transfers up to 5 Qi from target to player. The source promises transfer but gives no amount, so 5 Qi/hit is an explicit local balance choice. Transfer is bounded by target current Qi and the player's `maxQi` headroom after source costs; miss and realm-protected zero-damage paths transfer nothing.
- `Harvest Strike`: enemy strike, source bonus 7 and Spirit Farming mastery; the source requires Spirit Farming 12, Qi Circulation 10, and costs 20 Qi. On actual HP damage, transfers up to 3 Qi from target to player. The source omits the transfer amount, so 3 Qi/hit is a local balance choice; no crop growth, yield, or terrain effects are modeled.
- `Meteor Hammer Crash`: single-target physical strike, source bonus 10 and Chain Fighting mastery; source requirements include Chain Fighting 14, body 12, Qi cost 35, and cooldown 5. This bounded mapping omits Qi-barrier bypass, shockwave, area damage, knockback, and extended chain reach.
- `Axe Art - Titan Split`: single-target overhead physical strike, source bonus 4 and Axe Art mastery; source requires Axe Art 3, costs 2 Qi, and has cooldown 3. The bounded mapping does not split formation barriers or Qi constructs and does not shake terrain.
- `Saber Art - Storm Rider Slash`: single-target physical strike, source bonus 3 and Saber Art mastery; source requires Saber Art 4 and Horsemanship 1, with cooldown 2 and no Qi cost. The bounded mapping does not model charge-distance movement or momentum scaling.
- `Qi Inscription Strike`: single-target Qi-damage strike, source bonus 2 and Talisman Craft mastery; source requires Talisman Craft 4, cooldown 6, and no Qi cost. Models the contact-activated inscription as one direct local hit. The source leaves the secondary spell payload unspecified, so no inscription placement, persistent mark, or separate spell effect is modeled.
- `Axe Art - Bone Crusher`: single-target Qi-damage axe strike, source bonus 4 and Axe Art mastery; source requires Axe Art 5, costs 3 Qi, and has cooldown 3. The mapping exposes the Qi-focused hit only; no fracture status, body-refinement-specific bonus, or Qi-defense bypass is modeled.
- `Saber Art - Wind Edge Draw`: single-target Qi-damage saber draw, source bonus 2 and Saber Art mastery; source requires Saber Art 3 and cooldown 1, with no Qi cost. The mapping models one local Qi hit; projectile deflection and attacks beyond the local combat area are omitted.

Source prerequisites, Qi cost, and cooldown still come from the source registry. For the latest Wind Edge slice, `tests/ability-catalog-v1.test.js` passes **30/30** and the combined ability/RPG integration set passes **47/47**. Coverage is 44 newly mapped abilities; 571 of 632 source abilities still have no bounded effect mapping. `Basic Iron Fist` remains in the 17-name legacy combat set and must not be double-counted as a new component.

## Verification evidence and known worktree blockers

- Last dirty-worktree `npm test` before Harvest Strike: **1,866/1,869 pass**. G103Q-01 and G103Q-04 failed in the dirty worktree; G10-01 failed because `.codegraph/codegraph.db` is 63,963,136 bytes, over the release packager's 15,000,000-byte limit (`FILE_TOO_LARGE: .codegraph/codegraph.db`). No complete full-suite result exists after the Harvest Strike, Meteor Hammer, Axe, or Storm Rider slices.
- In an earlier temporary clean `git archive HEAD`, the 5 G103Q and 2 G10 tests passed **7/7**. Clean-archive `npm run typecheck` passed for that earlier state.
- For an earlier ability batch, a temporary detached worktree at HEAD with only the two ability source/test files overlaid passed full `npm test` **1,866/1,866**, duration `2,156,745.002781` ms. The temporary worktree was removed; this full-suite evidence predates Abyss Blade and Harvest Strike.
- Current dirty-worktree typecheck errors point to the untracked `src/source-systems/character-profile.js` and pre-existing modified `src/source-systems/extended-character-creation.js`; do not repair or stage them as part of this integration without explicit scope. For the Harvest Strike patch, clean-archive `tsc --noEmit -p tsconfig.json` and `tsc -p tsconfig.boundaries.json` both completed before the contract runner. The full `npm run typecheck` wrapper exceeded 900 seconds in `scripts/check_type_contracts.mjs` (54 sequential `spawnSync('tsc')` calls); its prefix reached the frontier-seal checks, and the remaining ten fixture checks were run separately and all passed. Report the wrapper as timed out, not as a single-command pass. A bare archive without dependencies failed with `sh: 1: tsc: not found`.
- For the Harvest Strike patch, `node --test tests/ability-catalog-v1.test.js tests/rpg-core-integration.test.js tests/ability-catalog-integration.test.js` passed **41/41** in `41476.784388` ms. For Meteor Hammer Crash, the focused ability suite passed **25/25** and the same ability/RPG integration set passed **42/42** in `24680.91142` ms. A clean-archive `npm test` reached test 945 and was killed at 900 seconds; it produced no final TAP summary, so the full suite is not verified for that batch. For Axe Art - Titan Split, the focused ability suite passes **26/26** and the same integration set passes **43/43** in `25310.171348` ms. The full suite was not rerun after Axe, and typecheck was not rerun for this JS-only mapping.
- For Saber Art - Storm Rider Slash, the focused ability suite passes **27/27** and the same integration set passes **44/44** in `23246.697261` ms. The full suite and typecheck were not rerun for this JS-only slice; the clean full-suite and typecheck wrapper remain timeout blockers.
- For Qi Inscription Strike, the focused ability suite passes **28/28** in `1522.822378` ms and the ability/RPG integration tests pass **17/17** in `23021.096392` ms. Full suite not rerun because the prior clean-archive attempt timed out after 900 seconds at test 945; no TypeScript changed. AC1-28 verifies Qi damage, no Qi expenditure, and the explicit omission of an unspecified spell payload.
- For Axe Art - Bone Crusher, the combined focused ability/RPG integration command passed **46/46** in `24799.131809` ms (29 catalog tests plus 17 RPG/ability integration tests). No full suite or typecheck rerun for this JS-only slice; the prior clean-archive full-suite attempt timed out at test 945 after 900 seconds.
- For Saber Art - Wind Edge Draw, AC1-30 passes and the combined ability/RPG integration set passed **47/47** in `25110.140691` ms. The full suite and typecheck were not rerun for this JS-only mapping.
- A temporary test expecting armor alone to cause 0 same-realm damage was invalid: same-realm `powerRawDamage` floors at 1; only realm gap ≤−2 produces zero. No gameplay defect; the invalid assertion was removed.
- The implementation-coverage audit also has a known baseline assertion mismatch: `Creator agent vocabulary must exclude permission changes` while the actual vocabulary includes `CREATOR_NPC_PROFILE` and `CREATOR_NPC_VITALS`.
- Earlier full-test output is at `/tmp/pi-bash-89580baa9d635c06.log`; that prior completed run took about 36.5 minutes. Avoid repeating the full suite unless needed for a clean isolated release gate.

The worktree has other pre-existing user-dirty modifications and untracked files. Preserve them. Never use `git reset`, clean, or broad `git add`; inspect diffs and stage only explicit files owned by this task.

## Planned implementation sequence

1. **Provenance/publication gate:** the user explicitly confirmed at m03663 that they have distribution rights/authorization for the Sealed Heaven source and derived mappings, and that target-repo licensing is cleared. The user wants each reviewed increment pushed to `origin/multihog-jianghu`. Never force-push.
2. **Complete a parity matrix** for the actual Sealed Heaven data: 632 ability rows, story starts, quests/objectives, NPCs/factions, locations/regions, items/recipes, cultivation, travel/admission, and trigger/narrative definitions. Record implemented / mapped to existing system / unsupported / unsafe, with tests and owning engine boundary.
3. **Implement in small deterministic slices.** Extend existing source-system registries and command/event reducers. Prefer bounded effects and explicit omissions over arbitrary effect execution. Add a failing test first, then the smallest reducer/mapping, then replay/branch and integration evidence.
4. **Expand beyond abilities** through one end-to-end gameplay flow at a time (player-visible option → validated command → journaled event → deterministic replay). Do not duplicate the existing starter/tutorial or create a parallel state store.
5. **Verify each slice** with focused tests, typecheck, diff review, and relevant regression tests. Keep known baseline/worktree failures distinct from regressions caused by the slice.
6. **Update this handoff on every iteration.** After provenance is cleared and checks are acceptable, commit only the explicit task files and push to `origin/multihog-jianghu`; record commit/push result here. Preserve all unrelated dirty paths.

## Immediate handoff status

- Initial four-ability code slice was committed as `025dddc` (`feat: add four bounded ability components`) and pushed to `origin/multihog-jianghu`; that commit contains only the ability source and test. Handoff-only update was committed separately as `a250ef2` (`docs: record ability slice delivery`) and pushed.
- Fifth ability slice code commit `ff425f3` (`feat: add capped Abyss Blade Qi transfer`) was pushed to `origin/multihog-jianghu`; handoff commit `fe61a2b` followed it.
- Sixth ability slice code commit `2f0d3a2` (`feat: add capped Harvest Strike Qi transfer`) and handoff commit `c905e3f` are pushed to `origin/multihog-jianghu`.
- Seventh ability slice code commit `29edca9` (`feat: add bounded Meteor Hammer Crash mapping`) and handoff commit `f99dc88` were pushed to `origin/multihog-jianghu`; the code commit contains exactly `src/source-systems/ability-catalog.js` and `tests/ability-catalog-v1.test.js`. AC1-25 and the 42-test integration set pass. The clean-archive full-suite attempt timed out after 900 seconds at test 945; do not report a full-suite pass.
- Eighth ability slice code commit `bb7fba8` (`feat: add bounded Axe Art Titan Split mapping`) was pushed to `origin/multihog-jianghu`; it contains only the ability registry and its test. AC1-26 and the 43-test integration set pass. This handoff revision records the Axe slice; the full suite and typecheck were not rerun for it.
- Ninth ability slice code commit `b1418db` (`feat: add bounded Storm Rider Slash mapping`) was pushed to `origin/multihog-jianghu`; AC1-27 and the 44-test integration set pass. This handoff revision records the Storm Rider slice; full-suite and typecheck were not rerun.
- Tenth ability slice code commit `7c421b0` (`feat: add bounded Qi Inscription Strike`) was pushed to `origin/multihog-jianghu`; AC1-28 and the ability/RPG integration set pass. This handoff revision records the Qi Inscription slice; full-suite and typecheck were not rerun.
- Eleventh ability slice code commit `6c9f5af` (`feat: add bounded Axe Art Bone Crusher`) was pushed to `origin/multihog-jianghu`; AC1-29 and the combined focused/integration set pass 46/46. This handoff revision records the Bone Crusher mapping; full-suite and typecheck were not rerun.
- Twelfth ability slice code commit `0849a4f` (`feat: add bounded Wind Edge Draw mapping`) was pushed to `origin/multihog-jianghu`; AC1-30 and the combined focused/integration set pass 47/47. This handoff update records the mapping; full-suite and typecheck were not rerun for this JS slice.
- The full Sealed Heaven parity map remains in progress under task #67: 17 legacy, 44 bounded new components, and 571/632 source effects unsupported. Existing deterministic quest, travel, cultivation, narrative, and replay seams remain authoritative; do not replace the engine or execute source scripts.
- User's standing request: continue the complete Sealed Heaven-to-engine implementation, refactor the engine only when a demonstrated contract gap requires it, update this handoff each iteration, and push scoped changes. Current worktree has unrelated dirty user files; preserve them.
