# Jianghu × Multihog — Full Assimilation Plan

**Status:** Draft — planning only; no source code copied or merged
**Revision:** 1
**Target workspace:** `/home/smiley/projek/Jianghu-Multihog` (created empty; source repos untouched)
**Plan location:** Jianghu `plans/jianghu-multihog-full-assimilation.md`
**Candidate runtime/base:** Jianghu Engine, subject to the gates below

## Goal

Build one integrated RPG extension in a new workspace that assimilates the user-visible capability set of SillyTavern-MultihogDnDFramework into Jianghu while retaining Jianghu's event/replay kernel as the sole authority for campaign mechanics, and preserving campaign history, Creator Tools, player agency, host compatibility, and legally approved source provenance.

“Full assimilation” means implemented player-observable parity for every capability judged legally and technically compatible. A deferred compatible capability blocks completion; a genuinely incompatible capability needs an owner-approved equivalent or explicit omission. The inventory must be complete, but an exception list alone is not full assimilation. This does **not** mean blindly concatenating two source trees or keeping two independent campaign-state engines.

## Scope

**In scope**
- Multihog tracker/state memo, RNG, Lorebook Agent, World Progression, Map Evolution, modular game systems/wizards, campaign cartridges/import-export, character/card workflows, UI/mobile/visualization and provider integrations, inventoried and integrated as appropriate.
- A fresh combined workspace, with the original Jianghu and Multihog repositories retained as untouched source/history.
- Migration, host integration, test coverage, licensing/provenance and rollback gates.

**Out of scope for this plan**
- Implementing or moving source code now.
- Rewriting either original repository's history, overwriting the current dirty worktree, or modifying a live campaign.
- Treating narrative, a model-generated memo, a SillyTavern tracker snapshot, or an imported file as canonical gameplay state without explicit, validated Jianghu commands.

## Discovered context

### Repositories and local state
- Jianghu: `/home/smiley/projek/Jianghu-wuxia-xianxia_ekstension`, `main`, HEAD `a58f64f5fce29a498496a0199b0aeedfb5108d49`, remote `https://github.com/PaKu211/Jianghu-wuxia-xianxia_ekstension.git`; version `0.60.13-alpha.1`. Its worktree already has user changes in `src/core/command-contracts.js`, `src/core/kernel.js`, `src/index.js`, `src/source-systems/character-creation.js`, `src/source-systems/extended-character-creation.js`, `src/ui/character-creation.js`, `src/world/context.js` and tests; new `src/source-systems/character-profile.js`; untracked `.codegraph/`. Preserve all of this; do not reset or stage it as part of this project.
- Multihog: `/home/smiley/projek/SillyTavern-MultihogDnDFramework`, `main`, HEAD `6008f35934209cdb4bb3d8a0d56119a2870ae21c`, remote `https://github.com/MultihogAurelius/SillyTavern-MultihogDnDFramework`; its `.codegraph/` is also untracked. Preserve it.
- New target directory `/home/smiley/projek/Jianghu-Multihog` currently exists and is empty. No repo initialization, cloning, copying, or source changes have been made there.

### Architecture and constraints
- Jianghu dispatches validated commands through `CampaignRepository.dispatch` (`src/core/repository.js:274-312`); forks validate ancestor history (`:314-330`) and replay/audit is part of the repository boundary (`:337-392`). Kernel validation/application/replay is in `src/core/kernel.js:174-240, 332, 594-625`. GM proposals are staged against state and revalidated before dispatch (`src/ai/gm-orchestrator.js:19-41, 47-64`). Creator operations have separate gates and persisted provenance (`src/creator/creator-tools.js:67-75`; `src/ui/creator-tools.js:184+`). Host persistence is isolated through `src/host/adapters.js:66-84, 97-119, 131-216`; prompt publication has a dedicated slot API (`src/host/prompt.js:1-18`).
- Multihog is a SillyTavern extension (`manifest.json:1-19`, version `2026.11.2`) with generation/chat lifecycle hooks. It has state-memo extraction, per-chat snapshots and branching, RNG, LLM/router, Lorebook Agent, World Progression, Map Evolution and extensive UI. Main paths include `narrative-hooks.js:1-12`, `src/state/defaults.js:415+ and 1549-1571`, `src/state/chat-persistence.js:469-617`, `src/features/chat/branch-campaign.js:24-28, 95-150`, `llm-client.js:834-945, 1049-1205`, `router.js`, `map-updater.js:431`, and `map-evolution.js:761, 919, 957`.
- Directly enabling narrative extraction as a state writer conflicts with Jianghu's explicit-authority rule. LLM calls that write lorebook/world data, parallel state snapshots, chat branches, scheduler watermarks and RNG must be mapped to explicit ownership, review, command, replay and recovery contracts.
- Multihog root `LICENSE` is GPL version 3; its `README.md:140-144` says GPL-3.0-or-later and copyright `(c) 2026 MultihogAurelius`; `manifest.json:5-6` gives a different author label. Jianghu has no tracked root `LICENSE`/`COPYING`/`NOTICE` and `package.json` is `private: true` with no `license` field. This is a provenance/license **gate**, not a legal conclusion: no code may be copied or distributed until the rights, intended distribution license and obligations are reviewed by the owner/legal adviser.
- Jianghu supports Node >=20; CI uses Node 22, installs TypeScript 5.8.3, then runs `npm run verify` (`.github/workflows/tests.yml:1-13`). `npm run verify` includes typecheck, broad regression/stress/index audits. Full `npm test` timed out locally after 985 tests and `tsc` is absent; focused 67 tests passed. Multihog declares `npm test`=`vitest run` and Vitest `^3.2.4`, no build script or runtime dependency, and no host-version range; its tests have not run (`vitest` unavailable). GitHub CLI exists but is unauthenticated, so this plan assumes local branches/PR-ready commits, not automated GitHub operations.

## Non-negotiable integration rules

1. Jianghu's journal/replay state is the only canonical campaign-mechanics authority. No second writable “memo truth.”
2. Narrative extraction and LLM-generated world/lore changes are proposals. Any mechanical effect requires player approval, fresh-state validation, and a Jianghu command/event; replay never re-calls a model or repeats unjournaled external writes.
3. Map/chat/branch imports must bind explicitly to campaign, branch, chat and schema version. Ambiguous ownership fails closed; active history is never silently overwritten.
4. Preserve Jianghu Creator Tools and distinguish creative edits from earned in-world actions. Keep existing campaign formats and branches readable.
5. The original repositories and current dirty/untracked files remain untouched. No license/provenance assumption is treated as approval.

## Acceptance criteria

- **AC-001 — Capability completeness:** Every capability advertised by Multihog's README and present in source is listed in a parity matrix with source, Jianghu target, status, licensing provenance, verification and explicit implemented/duplicate/deferred/incompatible outcome. Nothing disappears silently.
- **AC-007 — Full assimilation completion:** No legally/technically compatible capability remains deferred at final acceptance. A duplicate counts only when an equivalent Jianghu capability is demonstrated; an incompatible item requires an owner-approved replacement or explicit omission and does not count as parity by itself.
- **AC-002 — State integrity:** For every imported feature that changes mechanics, only an approved, validated Jianghu command changes canonical state. Replaying and forking reproduce the same result without model calls or duplicated side effects; rejected/stale proposals leave state unchanged.
- **AC-003 — Migration safety:** Import/export has a dry-run/preview, schema and source identity, verified backup and tested restore. It creates a new campaign or an explicitly chosen branch; it never overwrites a live campaign implicitly and never leaks state between chats/branches.
- **AC-004 — Feature parity and host support:** Each accepted matrix item has focused unit/integration/UI evidence; the integrated extension passes Jianghu's verification and relevant Multihog regression tests in a clean workspace. SillyTavern and TauriTavern host acceptance is demonstrated separately where supported; no host acceptance is inferred from mocks.
- **AC-005 — Legal/provenance gate:** A written owner-approved distribution/licensing decision and source-attribution inventory exist before code import, redistribution, packaging or release. No legal conclusion is inferred from `private: true`.
- **AC-006 — Rollback:** Each PR can be reverted without altering original repositories or losing accepted campaign data; migration has a demonstrated restore path.

## Execution plan

`P0` is a no-code go/no-go gate. `P1`–`P12` are the initial PR-sized roadmap; `P13` is a release gate, not a feature PR. Dependencies: `P0 → P1 → P2`; `P2 → P3, P5, P6, P8, P9, P10, P11, P12`; `P3 → P4`; `P6 → P7, P11, P12`. Lorebook, world and map lanes may run in parallel after P2 only with isolated files/worktrees. The P1 parity matrix owns the backlog: remaining mobile, visualization, provider, or additional content-format capabilities become their own narrow PRs and block P13 until completed; they must not be bundled into a broad catch-all PR.

### P0 — Provenance, workspace and source-baseline gate (no PR)
**Context brief:** The original repositories are separate `main` checkouts; Jianghu has user-owned dirty changes. Multihog declares GPL-3.0-or-later while Jianghu has no declared root license. The new sibling `/home/smiley/projek/Jianghu-Multihog` is empty.

**Selected baseline:** Initialize the target from the recorded clean Jianghu commit `a58f64f5fce29a498496a0199b0aeedfb5108d49`; do **not** copy the current dirty Jianghu worktree into the target implicitly. Keep every existing source edit and untracked file intact in the original checkout. If a current user change is wanted in the target, capture it separately and transfer it only as an explicitly reviewed patch after the target baseline; exclude `.codegraph/` from any transfer.

**Tasks:** Record both source SHAs, full status, tracked diffs and untracked paths without staging/resetting; owner/legal review rights, attribution, intended distribution and license compatibility before any Multihog code transfer; choose a history-preserving import layout/strategy; confirm supported hosts and versions.

**Verification:** `git status --short`, `git rev-parse HEAD`, and a non-mutating diff/untracked inventory in both originals; verify the target has the selected clean baseline; owner-approved license/provenance decision and host matrix.

**Exit:** Written go/no-go on code import, baseline and distribution obligations. **Rollback:** discard only the new target; never reset either original.

### P1 — Capability parity matrix (PR 1)
**Context brief:** Multihog includes substantially more than a tracker; feature labels do not prove semantic equivalence.

**Scope:** Inventory every README/source capability—state memo/tracker, extraction, RNG, lorebook/agents, world/map simulation, game-system wizard, cartridges/import-export, chat/branching, character/card flows, provider switching, visualization/mobile and UI. For each row record exact source, observable behavior, Jianghu equivalent/gap, data owner, license provenance, host, user consent, dependencies, acceptance test and PR-sized implementation slice.

**Acceptance:** No feature is omitted from the matrix; duplicates require a demonstrated Jianghu equivalent; deferred compatible work is tracked as a blocker, not completion. **Rollback:** docs-only revert.

### P2 — Jianghu command/proposal and host adapter contract (PR 2)
**Context brief:** Jianghu already has guarded dispatch, proposal revalidation, replay, branch and host boundaries; Multihog calls models and external lore/world APIs directly.

**Scope:** Specify one shared feature-to-Jianghu adapter: command schemas, permissions, revision/hash freshness, idempotency, evidence/source references, projection-only metadata, host I/O receipts and replay rules. Model calls stay outside deterministic replay; any state change follows explicit approval → fresh validation → `CampaignRepository.dispatch`.

**Acceptance:** Contract tests prove valid/invalid/stale proposals, no mutation before approval, replay/fork stability and fenced host-write failures. **Rollback:** remove adapter without changing existing command semantics.

### P3 — Read-only tracker/context projection (PR 3)
**Context brief:** Establish visible tracker value without creating a second writable memo.

**Scope:** Render one bounded tracker/context surface from committed Jianghu state (one character and current location/status); no narrative extraction, import, or external writes in this PR. Integrate a minimal keyboard-accessible control/read view through the existing host/prompt boundary.

**Acceptance:** Repeated projection is deterministic and non-mutating; prompt/token budgets and accessibility checks pass. **Rollback:** disable the projection; existing prompt remains unchanged.

### P4 — Narrative extraction as a reviewable proposal (PR 4; depends on P3)
**Context brief:** Multihog's extractor infers memo/resource changes from narrative, which cannot become canonical automatically.

**Scope:** Support one explicitly selected fact/proposal type only; show source text/evidence and a diff against the current projection. Approval revalidates against current revision and dispatches a Jianghu command; reject, stale state, malformed output or ambiguity changes nothing.

**Acceptance:** Tests cover approve/reject/stale/malformed/forged evidence and replay; extraction never writes memo, inventory or other state directly. **Rollback:** turn off proposal generation.

### P5 — Deterministic RNG/roll queue slice (PR 5)
**Context brief:** Multihog supplies RNG and tool-based rolls; outcomes must be recorded rather than re-generated in replay.

**Scope:** Integrate one selected roll/check type through Jianghu's seed/command/revision model. Add additional roll families only as separate slices from P1.

**Acceptance:** Same command and seed give same outcome; accepted roll is journaled once; replay never draws again; rejected roll has no state effect. **Rollback:** disable the adapter and retain Jianghu rolls.

### P6 — Shared versioned campaign bundle/import contract (PR 6)
**Context brief:** Migration and cartridges need one owner for schema, validation and recovery.

**Scope:** Define and implement the sole versioned bundle reader/writer and preview/dry-run for one bounded Multihog chat snapshot into a **new Jianghu campaign only**. Validate size/schema/source identity, deduplicate, produce verified backup/restore. This PR owns the shared serialization/import contract; later cartridge and character/card formats must extend/use it, not add parallel importers.

**Acceptance:** Round-trip, malformed/oversized/duplicate, interrupted import and restore tests; synthetic fixtures only; no active campaign writes. **Rollback:** disable the importer and restore the pre-import backup.

### P7 — Chat and branch identity binding (PR 7; depends on P6)
**Context brief:** Multihog partitions state by chat and branches transcript plus extension state; Jianghu owns campaign/branch ancestry.

**Scope:** Map one host chat/branch lifecycle to the P6 bundle and Jianghu campaign/branch IDs. This is identity/lifecycle glue only—no second import/export implementation and no new state schema.

**Acceptance:** Chat switch, branch, rename/delete and restart tests prove correct binding, no cross-chat leakage and no silent source-branch mutation. **Rollback:** disable the host event binding; P6 format remains unchanged.

### P8 — Lorebook Agent proposal slice (PR 8; depends on P2)
**Context brief:** Multihog's Lorebook Agent may write host lore directly.

**Scope:** Generate one bounded lore-entry proposal; player reviews a diff; accepted external write uses the host adapter with an idempotency receipt and backup. It does not directly grant mechanical state.

**Acceptance:** Cancel/reject is side-effect free; accepted writes are auditable/idempotent; replay does not call the model or repeat writes. **Rollback:** disable writer and restore verified lore snapshot.

### P9 — World Progression proposal slice (PR 9; depends on P2)
**Context brief:** World Progression is a distinct behavior from lore editing and map evolution.

**Scope:** Generate one bounded, single-location report/proposal using current committed evidence; no autonomous quest resolution, faction mutation or cross-location schedule in this PR.

**Acceptance:** Report cites its source state; player rejection leaves state/lore untouched; approved state effects pass P2 and replay tests. **Rollback:** disable report generation.

### P10 — Map Evolution proposal slice (PR 10; depends on P2)
**Context brief:** Map evolution has its own per-site queues, threads and timers; it must not be bundled with P9.

**Scope:** Evolve one selected site from committed, branch-local evidence into a preview; write no map/lore changes until explicit approval through the shared adapter.

**Acceptance:** One-site fixtures prove idempotence, branch isolation, rejection safety and replay without model calls. **Rollback:** disable evolution and restore the site's verified snapshot.

### P11 — Declarative game-system wizard slice (PR 11; depends on P2 and P6)
**Context brief:** Multihog supports customizable systems and cartridges; generated executable code is not an acceptable data format.

**Scope:** Wizard for one selected custom system schema plus one sample cartridge using P6's bundle contract. No arbitrary code execution, no second importer, and no multi-system catalog in this PR.

**Acceptance:** Schema/version/size failures, round-trip, provenance and permission cases pass; existing Jianghu Creator Tools semantics remain intact. **Rollback:** disable the new schema reader and keep prior formats readable.

### P12 — Character/card import through Creator Tools (PR 12; depends on P2 and P6)
**Context brief:** Character/card import is separate from custom rule authoring and may contain untrusted text/state.

**Scope:** Support one inventoried card format as a preview/draft in Creator Tools. Only the player's explicit confirmation can create/rename a character through guarded Jianghu commands; do not import into an active campaign silently.

**Acceptance:** Malformed/untrusted fields are rejected or escaped; no state changes before confirmation; origin/provenance is retained; replay and rollback pass. **Rollback:** disable this reader without affecting Jianghu character creation.

### P13 — Final parity, host acceptance and release gate (not a feature PR)
**Context brief:** Initial slices do not prove full assimilation; remaining compatible matrix rows may require additional narrow PRs.

**Tasks:** Complete all compatible matrix rows, including any remaining provider connectors, mobile/visualization surfaces and UI affordances, using separate one-capability PRs rather than broad bundles. Verify both SillyTavern and TauriTavern natively where supported; document any owner-approved replacement for a genuinely incompatible item; prepare attribution and any required licensing materials.

**Verification:** Clean checkout: Jianghu `npm ci`, then install its CI-only compiler with `npm install --no-save typescript@5.8.3`, then `npm run verify`; relevant `npm run verify:browser` and native host suites; Multihog `npm ci && npm test` or the preserved equivalent; import/restore and branch tests; license/provenance scan; independent release review. CI currently uses Node 22 and TypeScript 5.8.3.

**Exit:** AC-001–AC-007 pass; no compatible capability remains deferred; approved licensing decision and supported-host evidence exist. **Rollback:** disable integrated feature flags or revert the combined release; preserve original repos and pre-release campaign exports.

## Blocking decisions and assumptions

- **Assumption for this draft:** Jianghu remains the runtime/base and canonical state authority; `/home/smiley/projek/Jianghu-Multihog` is the new combined workspace (created as a sibling to avoid nesting one Git repo inside another). Its starting snapshot is the clean Jianghu HEAD recorded in P0; current dirty changes remain only in the original repo unless separately selected and reviewed. If you intended another base, location or inclusion of those changes, revise P0 before importing history.
- **Blocking before source transfer/release:** owner/legal decision on Multihog GPL-3.0-or-later provenance/obligations and the combined product's intended distribution license; Jianghu's current license status must be resolved.
- **Blocking before implementation:** confirm supported host set (SillyTavern and TauriTavern are assumed from the prior project goal) and approve the capability parity matrix.
- **Data safety:** no migration or write against a live campaign; use synthetic fixtures and an explicit backup/restore test.

## Current execution state

Planning research only. No source code copied, no repo history changed, no dependencies installed, and no tests run by the read-only reviewers. The new workspace folder is empty. Both original checkouts retain their existing worktree state. `gh auth status` reports not logged into a GitHub host; use local branches/PR-ready commits unless the owner configures it.

## Current Status Addendum

**Updated:** 2026-12-11

This addendum supersedes only the workspace and execution-state snapshot above. Preserve the original roadmap phases, assumptions, and release gates as historical planning context.

### Continued bounded development — 2026-12-10

- At the user's explicit direction, implementation resumed while the native release gate remains blocked. The `Spirit Grain Blight` Journey chapter preserves `examine_the_blight` and `save_the_basin` but consumes only post-acceptance field-inspection and local-trial-verification receipts. It rejects retroactive resolution progress and player-attested substitutes; it verifies one local plot, not basin-wide recovery, and adds no reward.
- `node --test tests/journey-quests-v1.test.js` passed **13/13**; the downstream Journey/resolution/procedural-story/trigger/agriculture/kernel/repository command passed **121/121**. The generated quest audit reports J=16, 81 exact-title references, and 107 unmapped titles (188 quests / 391 objectives).
- Source/test/audit commit `345682a` was pushed to `origin/multihog-jianghu`; the canonical handoff records the slice and verification details.
- The `Beast Tide - The First Wave` Journey chapter now preserves `hold_the_palisades` and `carry_out_proof` through the existing held-outpost and `nq_bt_firstwave` report receipts. Pre-acceptance runs/story attestations are rejected; generic canonical attestation cannot substitute while the chapter is active. The bounded local defense/evacuation abstraction adds no authored reward and does not resolve the wider migration.
- Its downstream Journey/First Wave/canonical-progression/quest-resolution/procedural-story/trigger/agriculture/kernel/repository command passed **167/167**. `npm.cmd run typecheck:full` passed; boundary-contract and full-suite verification were not run. The rebuilt audit reports J=17, 81 exact-title references, and 107 unmapped titles (188 quests / 391 objectives).
- The `Beast Tide - The Cleansing` Journey chapter now binds `reach_the_vein` to the committed `CLEANSING_REACH` stamp and `cleanse_or_collapse` to the completed `nq_bt_cleansing` receipt. It accepts either the existing local heal path or consent-based local collapse path; pre-existing runs and dismissed plans are rejected, and filing adds no reward or global story resolution.
- The downstream Journey/Cleansing/Alpha/Corrupted Den/First Wave/canonical-progression/quest-resolution/procedural-story/trigger/agriculture/kernel/repository command passed **222/222**, including the dismissed-plan guard. `npm.cmd run typecheck:full` passed. Audit counts are J=18, 81 exact-title references, and 107 unmapped titles (188 quests / 391 objectives).
- The `Beast Tide - The Corrupted Den` Journey chapter preserves `follow_the_refugees` through the existing committed `nq_bt_den` report receipt after all three local clues and the mapped exit route. Prior runs, dismissed offers, and canonical story completion cannot be credited retroactively; filing adds no authored reward or Seal-repair claim.
- The downstream Journey/Cleansing/Alpha/Corrupted Den/First Wave/canonical-progression/quest-resolution/procedural-story/trigger/agriculture/kernel/repository command passed **225/225**. `npm.cmd run typecheck:full` and `node --check` on the four changed JavaScript files passed. The regenerated audit reports J=19, 81 exact-title references, and 107 unmapped titles (188 quests / 391 objectives).
- The `Beast Tide - The Alpha's Plea` Journey chapter preserves `hear_the_alpha` from the committed alpha communication and `choose_a_plan` from the completed `nq_bt_alpha` receipt after the Hall communication and explicit heal-or-destroy plan. Prior encounters, dismissed offers, and story-only outcomes cannot be credited retroactively; the active chapter rejects story-only substitution and grants no alliance, reward, or Cleansing completion.
- The downstream Journey/Cleansing/Alpha/Corrupted Den/First Wave/canonical-progression/quest-resolution/procedural-story/trigger/agriculture/kernel/repository command passed **228/228**, including both plan choices and the new anti-retroactive/story-only guards. `npm.cmd run typecheck:full` and `node --check` on the four changed JavaScript files passed. The regenerated audit reports J=20, 81 exact-title references, and 107 unmapped titles (188 quests / 391 objectives).
- The `Sect Initiation - Myeongryang Beast Hall` Journey chapter preserves `wander_the_forest` only from a post-acceptance voluntary-approach receipt and `meet_the_beast` only from the canonical completed `bonded` receipt. Acceptance is allowed when the event is merely offered; any progressed/dismissed event record and story-only substitute is rejected. Filing grants no authored reward, sect membership, or wider Beast Tide resolution.
- Focused canonical-progression/Journey tests passed **42/42**. The downstream Journey/Cleansing/Alpha/Corrupted Den/First Wave/canonical-progression/quest-resolution/procedural-story/trigger/agriculture/kernel/repository command passed **232/232**. `npm.cmd run typecheck:full`, changed-file `node --check`, and the regenerated audit passed; coverage is 188 quests / 391 objectives, J=21 (6 preparation-only, 15 bounded receipt-backed), 81 exact-title references, and 107 unmapped titles.
- The `Delve - Permafrost Ruins` Journey chapter preserves `explore_the_ruins`, `press_the_deep`, and `flee_the_thaw` through the existing expedition receipts: outer exploration, successful deeper entry, and actual alive travel to a mapped safe settlement before the deadline. Early/unsafe exits, failed/expired pushes, story-only attestations, and pre-existing expedition records do not count. No reward or full source-story parity is added.
- Focused Journey tests passed **20/20**. The downstream Journey/Permafrost/Beast Tide/Cleansing/quest-resolution/procedural-story/trigger/agriculture/kernel/repository command passed **252/252**, including replay, V1/V2 saves, forks, receipt forgery, early-exit, and retroactive/story-only rejection. `npm.cmd run typecheck:full`, changed-file `node --check`, and the regenerated audit passed; coverage is 188 quests / 391 objectives, J=22 (6 preparation-only, 16 bounded receipt-backed), 81 exact-title references, and 107 unmapped titles.
- Journey coverage for `The Demon Pagoda's Whisper` preserves only `investigate_the_wards` from the committed exterior ward inspection, and requires a post-acceptance consultation plus inspection receipt. It rejects prior local ward work and story-only attestation; `settle_the_master`, ward entry/breach, diagnosis, the master's fate, reward, and full source-story parity remain unsupported.
- Focused Journey tests passed **22/22**. The downstream Journey/Pagoda local-work/authored-expansion/Permafrost/Beast Tide/Cleansing/quest-resolution/procedural-story/trigger/agriculture/kernel/repository command passed **268/268**. Typecheck, changed-file syntax checks, diff check, and quest-audit regeneration passed; audit coverage is 188 quests / 391 objectives, J=23 (6 preparation-only, 17 bounded receipt-backed), 81 exact-title references, and 107 unmapped titles. Full-suite and boundary-contract checks were not run for this JS-only slice.
- Pagoda implementation and verification commit `63949e3` has been pushed to `origin/multihog-jianghu`.
- The new `The Master Alchemist's Trial` Tower chapter has the distinct ID `alchemy-tower-trial`; the prior `alchemy-apprenticeship` practice chapter remains unchanged. It preserves both Tower objective IDs through post-acceptance preparation and successful observed-refinement receipts. Preparation requires three post-acceptance gathers, Alchemy training, an owned/equipped cauldron, and both scheduled Tower observers. The source provides the three-attempt cap but not the recipe, costs, timing, or success check; the local four-tick preparation, one-herb/10-Qi eight-tick attempt, and seeded `draw + Alchemy level >= 20` rule are explicit local choices. Success is a receipt only—no pill item, Tower recognition, authored reward, or full source-story parity. Exhaustion is unresolved and does not restore spent resources.
- Focused Alchemy/Journey tests passed **27/27**. The downstream Alchemy/Journey/local-work/authored-expansion/Permafrost/Beast Tide/Cleansing/quest-resolution/procedural-story/trigger/agriculture/production/kernel/repository command passed **228/228**, including replay, semantic receipt forgery, retroactive ingredient rejection, observer absence, V1/V2 saves, and a pre-acceptance fork. `npm.cmd run typecheck:full`, changed-file syntax checks, and the regenerated audit passed; source coverage remains 188 quests / 391 objectives, J=23 unique source-quest titles across 24 Journey chapters (6 preparation-only, 18 bounded receipt-backed), 81 exact-title references, and 107 unmapped titles.
- Tournament Champion Road now has an opt-in preparation-only lead that records post-acceptance contact with Ryu and a Grand Arena survey. These are not evidence for source objectives `prepare_ryu` or `win_the_championship`; Ryu is not trained/equipped, the rival is not investigated, no bout or daughter's future is resolved, and no authored reward is granted.
- Focused Journey tests passed **23/23**; the downstream Alchemy/Journey/quest-resolution/local-work/authored-expansion/Permafrost/Beast Tide/Cleansing/canonical-progression/procedural-story/trigger/agriculture/production/kernel/repository command passed **267/267**. `npm.cmd run typecheck:full`, changed-file syntax checks, and quest-audit regeneration passed. Coverage is 188 quests / 391 objectives, J=24 unique source-quest titles across 25 Journey chapters (7 preparation-only, 18 bounded receipt-backed), 81 exact-title references, and 107 unmapped titles.
- The opt-in `foundation-breakthrough-preparation` chapter now preserves the source trigger's preparation-stage transition from the existing canonical quest receipt: only its first committed `BREAKTHROUGH` attempt after both canonical-quest and Journey acceptance counts. Acceptance after any prior canonical attempt is rejected; a first-try success counts as the preparation-stage receipt without verifying a site/preparation choice. The existing `foundation-breakthrough` outcome chapter retains its ID and records only the successful realm transition.
- Focused Journey/canonical-quest tests passed **35/35**; the downstream Alchemy/Journey/quest-resolution/local-work/authored-expansion/Permafrost/Beast Tide/Cleansing/canonical-progression/procedural-story/trigger/agriculture/production/kernel/repository command passed **270/270**. `npm.cmd run typecheck:full`, changed-file syntax checks, and audit regeneration passed. Coverage is 188 quests / 391 objectives, J=24 unique source-quest titles across 26 Journey chapters (8 preparation-only, 18 bounded receipt-backed), 81 exact-title references, and 107 unmapped titles.
- `farming-first-harvest` is a distinct opt-in bounded chapter; the `farming-preparation` ID remains unchanged. It preserves both `test_the_soil` and `plant_and_harvest` through a post-acceptance Bo-Ri soil-test receipt and an abstract local crop cycle. Ordered compost/water applications, Main Field planting/watering, a 48-tick tending threshold, and a 96-tick growth cycle are explicit local policies. No input/crop item, regional yield, or authored reward is added; this is not full source-story or farming-system parity.
- Focused First Harvest/Journey tests passed **29/29**. The downstream First Harvest/Alchemy/Journey/quest-resolution/local-work/authored-expansion/Permafrost/Beast Tide/Cleansing/procedural-story/trigger/agriculture/production/kernel/repository command passed **273/273**, including replay, semantic tamper rejection, V1/V2 export/import, atomic location/stage denials, and unchanged assets. `npm.cmd run typecheck:full`, changed-file syntax checks, and audit regeneration passed. Coverage is 188 quests / 391 objectives, J=24 unique source titles across 27 Journey chapters (8 preparation-only, 19 bounded receipt-backed), 81 exact-title references, and 107 unmapped titles.
- `brewing-first-ferment` now preserves both source objectives, `prepare_the_jar` and `finish_the_ferment`, through a post-acceptance Brew Sister Yoon contact, owned/equipped starter jar and owned grain sack, a local grain choice, two day-window tending receipts, a 72-tick cycle, bottling, and fresh post-bottle presentation. Grain selection, action timing, and cycle duration are local policy. No input is consumed, wine item/effect or disturbance simulation is added, or authored reward/full source-story parity claimed; existing `brewing-preparation` remains unchanged.
- Focused First Ferment tests passed **5/5**. The downstream First Ferment/First Harvest/Alchemy/Journey/quest-resolution/local-work/authored-expansion/Permafrost/Beast Tide/Cleansing/procedural-story/trigger/agriculture/production/kernel/repository command passed **278/278**, including replay, rehashed-event semantic tamper rejection, V1/V2 export/import, and unchanged assets. `npm.cmd run typecheck:full`, changed-file syntax checks, and audit regeneration passed. Coverage is 188 quests / 391 objectives, J=24 unique source titles across 28 Journey chapters (8 preparation-only, 20 bounded receipt-backed), 81 exact-title references, and 107 unmapped titles.
- `spirit-garden-soil-survey` adds an opt-in preparation-only chapter for `survey_the_plot`, requiring an equipped `Qi Soil Testing Kit` and a local committed survey in Everspring's Garden of Ages. Its four-tick local policy confirms only the source-stated depleted condition; it does not identify a specific missing nutrient or satisfy `grow_the_garden`. No garden growth, harvest, inventory/economy mutation, authored reward, or authored-story completion is claimed.
- The focused Spirit Garden test was first run RED before the mapping existed, then passed **3/3**. The First Ferment/First Harvest/Alchemy/Journey/quest-resolution/local-work/authored-expansion/Permafrost/Beast Tide/Cleansing/procedural-story/trigger/agriculture/production/kernel/repository/Spirit Garden downstream command passed **281/281**, including deterministic replay, semantic rehashed-event tamper rejection, V1/V2 export/import, and unchanged assets. `npm.cmd run typecheck:full`, syntax checks for all five changed JavaScript files, `git diff --check`, and quest-audit regeneration passed. Audit totals remain 188 quests / 391 objectives, J=25 unique source titles across 29 Journey chapters (9 preparation-only, 20 bounded receipt-backed), 81 exact-title references, and 107 unmapped titles.
- Full-suite and boundary-contract checks were not run for this JS-only slice. Current Journey coverage is **29 chapters** (9 preparation-only, 20 bounded receipt-backed). Gate 1 remains **NOT PASS** and Gate 2 remains held; SillyTavern/provider acceptance is separate.
- Gate 1 remains **NOT PASS** and Gate 2 remains held. This source development does not substitute for separate SillyTavern, live-provider, host/provider-switch, or real-model fault-lifecycle acceptance.
- The follow-up screen selected no new Journey chapter: `The Grain Discrepancy` has no warehouse-record/Ho Taek evidence in the abstract regional food-balance reducer; `Dao Interface Awakening` has no canonical interface receipt; Mount Hua's `seal-field` pilot does not resolve `The Failing Seal`; and existing survey/contact evidence does not identify or resolve `The River's Warning` anomaly. `Tournament Registration` has no Alliance registration, three-match sequence, recovery, or tournament-progress receipt; generic combat is not tournament evidence, and the public NPC catalog places Young Master Jin in Heavenly Market City rather than the Grounds. `The Imperial Examination` has no exam/result reducer for its five subjects and political outcomes; the existing `imperial-study` chapter is only Law/Bureaucracy practice and a city survey. These objectives remain unsupported rather than receiving title-only, invented-result, or attestation-backed mappings; the generated quest audit is unchanged.
- Candidate screen — no `Escort the Merchant Caravan` chapter selected: existing fixed local jobs and player travel do not provide source contract-term/route confirmation or a caravan delivery receipt. Cargo, hazardous-route choice, and caravan survival remain unsupported; the generated quest audit is unchanged.
- Next development action: screen another source quest against its exact objectives and committed reducer evidence; do not add a title-only or attestation-backed mapping.

### Continued bounded development — 2026-12-11

- Added `demon-lord-boundary-preparation`, an opt-in preparation-only chapter accepted at Demon Lord Ah-Ra's catalogued `Ice Fiend Fortress` location. It records only a fresh post-acceptance public-map travel receipt to `Boundary Waystation`, with a catalogued, directly linked origin; earlier visits do not count. This does not model the source confrontation, Burning Pantheon, pursuit/deadline, or a boundary crossing, and does not complete the authored story or grant rewards. `cross_the_boundary` remains unsupported.
- The first focused run was RED (**2/2** new cases failed before implementation). The focused mapping tests passed **3/3**, the Journey suite passed **28/28**, and the downstream Journey/quest-resolution/local-work/authored-expansion/Permafrost/Beast Tide/Cleansing/Alchemy/Ferment/Harvest/Spirit Garden/kernel/repository/world-expedition suite passed **294/294**. `npm.cmd run typecheck:full`, changed-file syntax checks, `git diff --check`, and audit regeneration passed.
- Audit totals: 188 quests / 391 objectives, J=26 unique source titles across 30 Journey chapters (10 preparation-only, 20 bounded receipt-backed), 82 exact-title references, and 106 unmapped titles. Full-suite and boundary-contract checks were not run for this JS-only slice. Gate 1 remains **NOT PASS** and Gate 2 remains held.
- Review follow-up rejects a forged origin that is not a catalogued location with a direct public-map link; the focused boundary tests passed **2/2**.

### Gate 1 native acceptance update — 2026-12-09

- Gate 1 remains **NOT PASS** and Gate 2 remains held. The exact release candidate passed Windows-native TauriTavern 2.4.0 acceptance in a copied portable workspace: **17/17** main gates, a separately run **2/2** group-chat supplement, and a provider-free **2/2** extension disable/re-enable subset. The latter verified UI/prompt cleanup without state mutation and one post-enable WAIT with replay verification; it did not request inference. The isolated profile bootstrap and source-install integrity checks passed; no installed-app profile was used or modified. Host SHA-256: `f346613b74d4f5f422a5f440dbc7f268bf5ded8f96049be5f2fab45febf7bfe9`; candidate ZIP SHA-256: `bc0f73c099a246e7e6282131cd7b2ff2d79d1004ce154bd6c98af2fd3731fde7`.
- During repeated process restarts the host offered Safe Mode; the harness selected **Start normally** and recorded the response. The isolated runtime now closes the main window, then posts `WM_QUIT` to the tray-resident UI thread and refuses restart if forced termination would be needed. Native process-restart and persisted-replay gates passed.
- A redundant full-run retry with `--group-supplement` stopped after six gates because its native Windows Save dialog did not create the expected export file. The group supplement was then run directly in the complete passing main-run workspace and passed; the dialog retry is recorded as automation flakiness, not hidden.
- Separate SillyTavern acceptance remains **NOT RUN** (SillyTavern was not found in inspected locations). Real-provider acceptance and the fault-lifecycle supplement remain **BLOCKED / NOT RUN** (no provider/model or `llama-server` assets were supplied). The N8 Tauri disable/re-enable subset passed, but host/provider switching was not tested. These gaps keep Gate 1 NOT PASS and Gate 2 held; mock-browser or TauriTavern evidence does not substitute for SillyTavern or real-provider acceptance.
- Exact commands, workspace paths, gate names, updated scoped acceptance matrix, retry limitation, and focused harness tests are in [`docs/GATE1_NATIVE_ACCEPTANCE_2026-12-09.md`](../docs/GATE1_NATIVE_ACCEPTANCE_2026-12-09.md). The 2026-12-08 Gate 1 report and matrix below retain their original dated local/mock evidence.
- Provider-free lifecycle script/result: `scripts/native_acceptance/accept_tauri_windows_extension_toggle.py` and `C:\Users\PC_4\AppData\Local\Temp\opencode\jianghu-tauri-windows-acceptance-34634a22ca61\evidence\provider-free-extension-toggle-script\results.json`. This validates only real-host disable/re-enable and single manual dispatch in TauriTavern; it is not the model-guarded fault-lifecycle test, does not verify provider switching, and was not run on SillyTavern.

### Gate 1 verification addendum — 2026-12-08

- Gate 1 — Verified Foundation is **NOT PASS**; Gate 2 is held. `npm.cmd run verify` passes (1,972/1,972 Node tests, typecheck, stress/generated-data checks, implementation audit, and resolver tests). The complete configured `npm.cmd run verify:browser` chain also passes under installed Windows Chrome (21 task groups, 53 `PASS` records), but is mock-host evidence only. A Windows TauriTavern 2.4.0 install is present but untested; SillyTavern was not found in inspected locations and `JH_NATIVE_HOSTS` is unset. Native candidate-installation and provider acceptance remain unverified.
- Baseline HEAD is `69e2d10eaec894ebb5ee8367c692ee3adb2b10e0`; package, manifest and `src/version.js` agree on `0.60.13-alpha.1`. The source JSON raw SHA-256 remains `c5990bafbc0f76fedc5594219d5c7dbe612f011f4d07cecb6d9e16b45b6e0072`, with `heroesVersion: 37` in JSON and `SOURCE_COUNTS.heroesVersion: null`.
- Current audit totals are 17 legacy plus 123 bounded ability components and 492 unsupported effects (632 source abilities); Journey has 15 chapters (6 preparation-only, 9 bounded receipt-backed), 81 exact source-title references and 107 unmapped titles. Partial mapping is not full source/story parity.
- The final local release builder verified all three versioned ZIPs, but none was installed or published. The complete configured browser chain passed with Windows Chrome as mock-host evidence; the detailed results and remaining native gaps are in the linked Gate 1 report and matrix.
- The rebuilt filtered extension artifact is `JIANGHU_ENGINE_MAIN_EXTENSION_0.60.13-alpha.1.zip`, SHA-256 `bc0f73c099a246e7e6282131cd7b2ff2d79d1004ce154bd6c98af2fd3731fde7`; it remains local and uninstalled. See the [Gate 1 report](../docs/GATE1_VERIFIED_FOUNDATION_2026-12-08.md), [verification matrix](../docs/GATE1_VERIFICATION_MATRIX_2026-12-08.md), and [next-stage handoff](../docs/NEXT_STAGE_HANDOFF_2026-12-08.md) for commands, environment, evidence, and remaining acceptance work. This dated snapshot supersedes conflicting earlier execution-state notes below; preserve their historical slice records.
- The verification/code and Gate 1 evidence were pushed to `origin/multihog-jianghu` in commit `6f9c301409d5a290c3915a6ae02b6f1744947585`. This source/evidence push does not publish the local ZIPs or change Gate 1: **NOT PASS**, Gate 2 held.

### Active integration target

- Work is proceeding in this existing repository on branch `multihog-jianghu`; the original proposal to build in `/home/smiley/projek/Jianghu-Multihog` is no longer the active target. Do not copy or merge into that proposed sibling workspace.
- Multihog remains the SillyTavern runtime. Selected Jianghu gameplay is being adapted into the existing Jianghu Engine; validated commands, event journal, repository, and deterministic replay remain the sole authority for gameplay state.
- The current status and next bounded work item live in [`jianghu-sealed-heaven-handoff.md`](jianghu-sealed-heaven-handoff.md). Fresh-session guidance lives in [`../AGENTS.md`](../AGENTS.md); `README.md` links both.
- The supplied world catalog matches `worldpack/New World.json` at SHA-256 `c5990bafbc0f76fedc5594219d5c7dbe612f011f4d07cecb6d9e16b45b6e0072`; no importer is needed. Parse world files as data and never execute source JavaScript or inline trigger scripts.
- Quest implementation includes twenty opt-in Journey chapters: six preparation-only and fourteen bounded verified chapters. Their evidence consumes existing receipts and does not imply full authored-story parity. Current counts and limits are summarized in the Gate 1 verification addendum above.
- Earlier Beast Tide focused-test and catalog-audit records below are historical slice evidence. The latest Gate 1 report supersedes older statements that Playwright or TypeScript were unavailable; it records the current worktree commands and their results.
- The Gate 1 acceptance task does not itself include further feature work. The user explicitly authorized bounded development on 2026-12-10; continue that work without changing the release gates. Gate 1 still requires separate native-host/provider verification, and no implementation slice authorizes Gate 2.

### Implemented status and evidence

- Ability catalog coverage: 123 bounded mappings +17 legacy /492 unsupported out of 632 source abilities. These are explicit bounded adaptations, not full source parity.
- Latest code delivery: bounded Tidal Wave, Thundercrack, and Zephyr strikes code `f087e62`.
- Flowing Water Cut source/test commit `d7456b8` and handoff/roadmap commit `641a2da` have been pushed to `origin/multihog-jianghu`. AC1-47 passed 47/47 and the focused RPG/catalog integration set passed 17/17. Full suite, TypeScript, native host, and live-provider gates remain unverified for this slice.
- Staff Art - Sweeping River source/test commit `42b3fc8` and handoff/roadmap commit `9decbfa` have been pushed to `origin/multihog-jianghu`. AC1-48 passed 48/48 and RPG/catalog integration passed 17/17. The mapping deliberately omits knockdown, forced movement, area sweep, and sustained pressure.
- Rune of Warding source/test commit `82226a6` and handoff/roadmap commit `f4814da` have been pushed to `origin/multihog-jianghu`. AC1-49 passed 49/49 and RPG/catalog integration passed 17/17. The self-ward adaptation explicitly omits source-surface placement and Qi-only filtering.
- Whip Art - Serpent Coil Bind source/test commit `120ddfd` and handoff/roadmap commit `f6e3f87` have been pushed to `origin/multihog-jianghu`. AC1-50 passed 50/50 and RPG/catalog integration passed 17/17. Only one-target movement restraint is modeled.
- Wind Severing Blade source/test commit `f77d205` and handoff/roadmap commit `8b83fd2` have been pushed to `origin/multihog-jianghu`. AC1-51 passed 51/51 and RPG/catalog integration passed 17/17. The one-tick seal blocks new Qi techniques but does not interrupt an action already resolving.
- Abyssal Chains of Torment code commit `6892c0b` and handoff/roadmap commit `7b76d1c` have been pushed to `origin/multihog-jianghu`. The mapping is one local movement bind (three-tick duration is local); source spiritual torment, realm scaling, soul binding, and Qi escape remain unsupported. AC1-52 passed 52/52 and RPG/catalog integration passed 17/17.
- Divine Qi - Wrathful Edict code commit `8495520` and handoff/roadmap commit `f8861c9` have been pushed to `origin/multihog-jianghu`. It maps to a normal one-target Qi strike using source gates/cost/cooldown; sealed-power attention is not simulated. AC1-53 passed 53/53 and RPG/catalog integration 17/17.
- Screening rejected Abyssal Grasp because dimensional reach through barriers and forced pull are unsupported. Plum Blossom First Form Morning Dew is already a legacy component and was not counted twice.
- Anti-Formation Disruption remains unsupported: its target is an enemy formation linchpin, but the ability resolver selects local living actors and has no formation target/effect. The Mount Hua response ledger is a fixed quest-specific array assessment/support path, not a general destructible enemy formation; actor damage would not reproduce array collapse.
- Blood Qi Regeneration code commit `86e611c` and handoff/roadmap commit `e0b2656` have been pushed to `origin/multihog-jianghu`. The mapping is a local capped immediate self-restore (9 HP, based on source bonus); ongoing regeneration, anatomical repair, blood-loss reversal, and source vulnerability are omitted. AC1-54 passed 54/54; RPG/catalog integration passed 17/17.
- Meridian Restoration Art code commit `47b370b` and handoff/roadmap commit `5aa5a51` have been pushed to `origin/multihog-jianghu`. It maps meridian-only recovery for one local living target, with a local 11-point cap based on source bonus. AC1-55 passed 55/55; RPG/catalog integration passed 17/17. This also fixes restore no-op validation so a cast is denied only when neither HP nor meridian can be restored.
- Iron Forearm Block code commit `021899d` and handoff/roadmap commit `788730d` have been pushed to `origin/multihog-jianghu`. It maps to a one-hit self ward with local cap 9 and duration 1. AC1-56 passed 56/56; RPG/catalog integration passed 17/17. No attack-type filtering, limb injury, or counterattack is simulated.
- Qi Pulse Heal, Victory Qi Absorption, and Spring Recovery Soak were screened but not mapped: they respectively require Qi restoration, an enemy-defeat trigger, and environmental location context not present in the bounded effect route.
- Iron Silk Weave code commit `6d74f5e` and handoff/roadmap commit `a46b056` have been pushed to `origin/multihog-jianghu`. It maps to repeated damage reduction (local cap 7 for 3 ticks); projectile deflection and cutting-specific filtering are not simulated. AC1-57 passed 57/57; RPG/catalog integration passed 17/17.
- Wudang Flowing Silk Guard code commit `f1fc5bb` and handoff/roadmap commit `da1d498` have been pushed to `origin/multihog-jianghu`. It maps one exchange of self-only damage reduction (local cap 12/duration 1); force redirection and attack-type filtering are omitted. AC1-58 passed 58/58; RPG/catalog integration passed 17/17.
- Demonic Soul Shield code commit `e4a229d` and handoff/roadmap commit `577cd51` have been pushed to `origin/multihog-jianghu`. It maps a self-only one-hit ward (local cap 10/duration 2). Reflection, spiritual-damage filtering, heart-demon scaling, and corruption are omitted. AC1-59 passed 59/59; RPG/catalog integration passed 17/17.
- Corrupted Healing Light code commit `aceb884` and handoff/roadmap commit `feae145` have been pushed to `origin/multihog-jianghu`. It maps the ally-healing core to the existing living-target restore effect (local cap 8 HP). Qi restoration, demonic corruption, and faction/ally validation are unsupported. AC1-60 passed 60/60; RPG/catalog integration passed 17/17.
- Demonic Body Hardening code commit `f7b2474` and handoff/roadmap commit `f7ec24b` have been pushed to `origin/multihog-jianghu`. It maps to self-only repeated hit reduction (local cap 10/duration 3); demonic meridian corruption and harder purification are omitted. AC1-61 passed 61/61; RPG/catalog integration passed 17/17.
- Phoenix Rebirth Flames code commit `330c7a7` and handoff/roadmap commit `62da861` have been pushed to `origin/multihog-jianghu`. It maps to immediate self HP restoration (local cap 14); ongoing tissue regeneration and stronger-flesh durability are unsupported. AC1-62 passed 62/62; RPG/catalog integration passed 17/17.
- Demonic Regeneration code commit `946cb4f` and handoff/roadmap commit `131119a` have been pushed to `origin/multihog-jianghu`. It maps to immediate capped self HP restoration (local cap 9); ongoing tissue regrowth and demonic taint are unsupported. AC1-63 passed 63/63; RPG/catalog integration passed 17/17.
- Staff Art - Spinning Wind Defense code commit `905a1f7` and handoff/roadmap commit `21d56e3` have been pushed to `origin/multihog-jianghu`. It maps to the existing self-resistance reducer for one tick (local cap 7). Force redirection, projectile deflection, and rhythm-break interruption are omitted. AC1-64 passed 64/64; RPG/catalog integration passed 17/17.
- Century Root Meditation code commit `3cfbe89` and handoff/roadmap commit `07344b1` have been pushed to `origin/multihog-jianghu`. It maps to immediate capped self HP restoration (local cap 22). Overnight timing, hunger, and anatomical repair are unsupported. AC1-65 passed 65/65; RPG/catalog integration passed 17/17.
- Regeneration Mastery code commit `8d9ee8d` and handoff/roadmap commit `5a8f850` have been pushed to `origin/multihog-jianghu`. It maps to immediate capped self HP restoration (local cap 12); poison recovery, tissue regrowth, and damage-proportional Qi cost are unsupported. AC1-66 passed 66/66; RPG/catalog integration passed 17/17.
- Sword Art - Golden Lotus Guard code commit `6f75c59` and handoff/roadmap commit `1df0fbd` have been pushed to `origin/multihog-jianghu`. It maps to a one-tick self-resistance component (local cap 12). Dome, reflection, and energy scattering are omitted. AC1-67 passed 67/67; RPG/catalog integration passed 17/17.
- Hundred Meridian Shield remains unsupported: it protects meridian integrity from specialized techniques, but current ward/resistance effects only mitigate HP hit damage, while combat meridian loss is applied separately.
- Plum Blossom Fourth Form Winter Endurance code commit `659f486` and handoff/roadmap commit `0c5f933` have been pushed to `origin/multihog-jianghu`. It maps to two ticks of self-resistance (local cap 14); parry/deflection, counterattack, and siege-morale semantics are omitted. AC1-68 passed 68/68; RPG/catalog integration passed 17/17.
- Formation Shield remains unsupported because Qi-only filtering and adaptive resistance based on previously blocked attacks are not represented by the current ward effect.
- Frost and Flame Ward remains unsupported: its scope is environmental heat/cold protection and it explicitly excludes blades and poison, while the existing resistance reducer only mitigates hits with no damage-type filtering or environmental-hazard channel. Reusing it would overgrant combat protection.
- Screening declined Shaolin Mountain Does Not Move (realm-based knockback immunity) and Shield Art - Wall of Resolve (stationary protection for allies behind the caster): neither core behavior is represented by the current bounded effect runtime.
- Soul Ward Ritual remains unsupported: its central protection targets soul/identity intrusions rather than damage the current ward runtime can absorb.
- Immovable Gate AC1-44 focused suite passed 44/44; RPG/catalog integration passed 17/17. The full suite and typecheck were not rerun for that slice. Historical full-suite verification timed out at test945/900s; the typecheck wrapper timed out at 900s across 54 serial `tsc` fixtures.
- Candidate screening remains bounded: Soul Ward Ritual's protection from soul intrusions and Formation Shield's adaptive Qi-only barrier remain unsupported; Demonic Regeneration was selected because its central self-healing effect maps to existing capped HP restoration, while persistent taint and lasting tissue effects remain unsupported.
- Frost and Flame Ward was screened and declined for now because its environmental hazard protection has no faithful runtime effect.
- Staff Art - Spinning Wind Defense was selected because its general self-protection maps to existing repeated hit reduction; the runtime cannot model redirected attacks or interruption when the spin breaks.
- Century Root Meditation was selected because its central healing effect maps to existing capped restoration; the overnight delay and appetite cost have no supported state effect.
- Regeneration Mastery was selected for its supported direct self-healing component; poison recovery and damage-scaled resource costs require mechanics the current effect route does not have.
- Sword Art - Golden Lotus Guard was selected because its broad self-defense maps to existing damage reduction; the authored reflection/dome behavior remains unsupported.
- Hundred Meridian Shield was declined because the effect runtime has no defensive reducer for meridian-integrity loss.
- Plum Blossom Fourth Form Winter Endurance was selected because the defensive core maps to existing self-resistance; its named parry arcs, counters, and morale effects have no current runtime representation.
- Ironwood Guard code commit `1cbea12` and handoff/roadmap commit `0a7bb4f` have been pushed to `origin/multihog-jianghu`. It maps puppet interposition to a one-hit self ward (local cap 3); puppet entity, interception movement, and higher-skill blade parry are omitted. AC1-69 passed 69/69; RPG/catalog integration passed 17/17.
- Ironwood Guard was selected because its single incoming-hit protection maps to the existing ward reducer; puppet movement, puppet durability, and skill-scaled parrying are not represented.
- Venom-Slowing Blood remains unsupported: the effect delays poison progression, but the typed combat runtime currently models only burn and frost statuses. Generic resistance or healing would not preserve the source's poison-specific timing behavior.
- Brew Warming Tonic remains unsupported: its selective six-turn ice/cold and Qi-suppression protection cannot be represented by generic hit resistance, which has no damage-type filter, frost prevention, environmental hazard channel, or Qi-suppression immunity.
- Dao Guardian Avatar code commit `e427051` and handoff/roadmap commit `a23b31c` have been pushed to `origin/multihog-jianghu`. It maps protective interception to a one-hit self ward (local cap 13, two-tick duration); autonomous avatar actions and counters are omitted. AC1-70 passed 70/70; RPG/catalog integration passed 17/17.
- Dao Guardian Avatar was selected because interception and shielding fit the existing ward; the runtime does not support a semi-autonomous guardian or its attacks.
- Face Art Unmoved Mountain Gaze remains unsupported: it prevents social provocation/loss of face, while the available resistance component only reduces incoming combat hit damage and there is no social-check defense state.
- Face Resonance Aura remains unsupported: it grants nearby allies Willpower recovery, while ability restoration supports only single-target HP/meridian and resource recovery does not provide an ability-driven Willpower/group aura effect. Targeting also lacks an ally/faction distinction.
- Emergency Qi Pill Synthesis code commit `007be02` and handoff/roadmap commit `244accb` have been pushed to `origin/multihog-jianghu`. It maps wound sealing to immediate self HP restore (local cap 7); pill creation and Qi restoration are omitted. AC1-71 passed 71/71; RPG/catalog integration passed 17/17.
- Emergency Qi Pill Synthesis was selected because its direct wound-sealing component fits bounded self-restoration; its Qi-recovery and inventory effects do not.
- Healing Harmony code commit `a0d22b2` and handoff/roadmap commit `dc1442f` have been pushed to `origin/multihog-jianghu`. It maps bounded single-patient HP/meridian restoration (local caps 7 each); ongoing healing, nearby group coverage, ally-only targeting, and heart-demon relief are omitted. AC1-72 passed 72/72; RPG/catalog integration passed 17/17.
- Healing Harmony was selected because its direct Vitality and meridian recovery fits the living-target restore effect; its sustained aura, party targeting, and spiritual symptom relief do not.
- Qi Pulse Heal code commit `4885abd` and handoff/roadmap commit `fb7cfc3` have been pushed to `origin/multihog-jianghu`. It maps the ally wound-healing component to single-target HP restore (local cap 5); Qi restoration and ally-only selection are omitted. AC1-73 passed 73/73; RPG/catalog integration passed 17/17.
- Qi Pulse Heal was selected because direct HP healing fits living-target restore; the engine cannot reproduce target Qi transfer or distinguish allies from other living actors.
- Qi Absorption Ward code commit `39d0b06` and handoff/roadmap commit `d361695` have been pushed to `origin/multihog-jianghu`. It maps one incoming hit to a self ward (local cap 7); Qi-only filtering, Qi conversion, and overload strain are omitted. AC1-74 passed 74/74; RPG/catalog integration passed 17/17.
- Qi Absorption Ward was selected because the self-protection portion fits the existing one-hit ward; its Qi-type selection and resource conversion are unsupported.
- Tribulation Shield remains unsupported: it protects selectively against tribulation lightning and divine-Qi attacks, while `absorbAbilityDefense` mitigates hits without filtering by `damageType`. A generic ward/resistance would overgrant defense.
- Spirit Tide Enhancement remains unsupported: its effect is shared Qi recovery and resistance to spiritual attacks for nearby allies; current ability restore is single-target HP/meridian, has no ally/group selection, and hit resistance cannot filter spiritual damage.
- Qi Mind Palace remains unsupported: it shelters its user from mental attacks, illusions, and mind-altering effects while preventing outside action; the runtime has no mental-effect channel or general action-block state. Movement bind and Qi silence do not represent this behavior, and a generic ward would absorb ordinary hits.
- Qi Transfer to Companion code commit `3bcebda` has been pushed to `origin/multihog-jianghu`. It maps one living target's wound-healing portion to immediate HP restore (local cap 6); no target Qi transfer or bonded-companion validation is modeled. AC1-75 passed 75/75; RPG/catalog integration passed 17/17.
- Qi Transfer to Companion was selected because closing wounds and restoring vitality fit the existing living-target restore. Qi transfer and bond-specific eligibility have no corresponding target/resource-state behavior.
- Qi Absorption Field remains unsupported: it continuously restores the caster's Qi by absorbing ambient energy and incoming enemy techniques. Existing timed ability advancement only drains Qi for a bound target, while ordinary passive/rest recovery has no ability-driven rate modifier or environmental/technique absorption state.
- Qi Restoration Circle remains unsupported: its placed formation continuously restores Qi to every actor standing inside until depleted or destroyed. The ability restore route selects one local target and changes only HP/meridian; timed ability settlement currently supports a bound-target Qi drain, not area recovery, formation membership, or a finite circle Qi pool.
- Qi Vein Tap remains unsupported: it accelerates self-Qi recovery only where spirit-vein/Qi density is high; no such location-state field exists, and current ability restore cannot change Qi or alter the fixed passive/rest recovery rate.
- Heart Demon Suppression remains unsupported: it suppresses a target's heart demons temporarily, but no such condition or backlash state exists. Typed status tracks burn/frost only; ability restore covers HP/meridian, and Willpower settlement is separate from mental-condition state.
- Purification Burst remains unsupported: it removes poison and corruption/demonic-Qi contamination from self and nearby allies, but no such state is represented; current typed ailments are burn/frost, and ability targets are single local actors rather than an affected group. Clearing unrelated statuses or restoring HP would misrepresent its core.
- Divine Qi - Transformation Resistance remains unsupported: it prevents involuntary divine-Qi transformation/identity erosion, but no transformation or identity state is represented in the actor/status schema; hit resistance does not cover this cultivation-state defense.
- Elemental Harmony remains unsupported: the source grants elemental-only resistance and temporary Qi-type affinity, but the hit reducer ignores `damageType`, and actor/combat schemas contain no elemental or Qi-affinity state. A generic resistance would overgrant mitigation against ordinary hits.
- Soul Mend remains unsupported: it repairs consciousness damage from spiritual attacks, heart-demon intrusion, and Qi deviation, but the actor/status schema has no soul-injury field and restore effects affect only HP/meridian. Willpower recovery does not represent consciousness damage, and the runtime lacks ally-only validation.
- Beast Grooming Meditation remains unsupported: it restores Qi to both cultivator and bonded beast while deepening their bond. Ability effects cannot restore Qi; opt-in passive Qi recovery settles the player only, and the runtime has no general bond-depth state or bond-targeted Qi recovery.
- Chain Art - Binding Serpent Wrap code commit `76801bd` has been pushed to `origin/multihog-jianghu`. It maps one local enemy's movement restraint and bounded Qi drain to the existing bind effect. Duration 3 and drain 2 Qi/tick are local choices because the source gives neither; constriction damage and strength/Qi-sever escape checks are omitted. AC1-77 passed 77/77; RPG/catalog integration passed 17/17.
- Dagger Art - Twin Fang Strike code commit `7422e75` has been pushed to `origin/multihog-jianghu`. It maps to one normally rolled local Qi strike with source bonus 9 and Dagger Art mastery. It does not model the second dagger, opposing-current resonance, internal injury, or meridian-specific susceptibility. AC1-78 passed 78/78; RPG/catalog integration passed 17/17.
- Axe Art - Timberfall Guillotine code commit `4456e71` maps its single arriving verdict to one normally resolved local physical axe strike using source bonus 32 and Axe Art mastery. Height/body-weight/Qi-conversion scaling, formation cleave, and terrain effects are omitted. AC1-79 passed as part of `node --test tests/ability-catalog-v1.test.js tests/ability-catalog-integration.test.js`, which passed 83/83 (79 catalog tests and 4 repository integration tests); coverage is 93 new / 522 unsupported. The full suite and typecheck were not run for this JS-only slice.
- Beast Bond Strike code commit `ad08265` maps the synchronized attack to one normally resolved local physical hit using source bonus 3 and Beast Taming mastery. It does not resolve an independent beast action or verify a bonded companion or bond strength. AC1-80 passed as part of `node --test tests/ability-catalog-v1.test.js tests/ability-catalog-integration.test.js`, which passed 84/84 (80 catalog tests and 4 repository integration tests); coverage is 94 new / 521 unsupported. The full suite and typecheck were not run for this JS-only slice.
- Beast Riding - Aerial Dodge code commit `e4dd41c` maps one incoming attack to a self-only one-hit ward capped at 2 damage for 1 tick (source bonus 2; Beast Riding 3; cooldown 1; no direct Qi cost). Mounted state, mount/Qi-sail validation, mount Qi expenditure, and guaranteed evasion/full deflection remain unsupported. AC1-81 passed as part of `node --test tests/ability-catalog-v1.test.js tests/ability-catalog-integration.test.js`, which passed 85/85 (81 catalog tests and 4 repository integration tests); coverage is 95 new / 520 unsupported. The full suite and typecheck were not run for this JS-only slice.
- Beast Riding - Spirit Charge code commit `9ac981e` maps the combined rider/mount impact to one normally resolved local Qi strike (source bonus 3, Beast Riding mastery, 2 Qi, cooldown 2). It does not validate mounted state or a mount, resolve a separate beast action, move on a charge, or scale for distance/momentum. AC1-82 passed as part of `node --test tests/ability-catalog-v1.test.js tests/ability-catalog-integration.test.js`, which passed 86/86 (82 catalog tests and 4 repository integration tests); coverage is 96 new / 519 unsupported. The full suite and typecheck were not run for this JS-only slice.
- Beast Bond Twin Shadow Hunt remains unsupported: it requires the tamer and bonded beast to attack from opposing vectors in a coordinated two-hit sequence, with each strike exploiting the opening created by the other. Ability execution selects one target and applies one hit; no second attacker, paired vector, combo-opening, or bond-growth state exists. A single strike would erase the core paired-action behavior.
- Beast Empathy Link remains unsupported: it opens an empathic channel to coordinate the tamer and bonded beast in combat. The runtime's hit modifier is installed only as a landed-strike follow-on, while standalone self components provide ward/resistance rather than attack coordination; there is no empathic-channel or bonded-beast state to validate or represent.
- Beast Fusion remains unsupported: it merges the tamer with a bonded beast into a temporary hybrid with combined attributes and beast abilities, while extended use causes physical breakdown. Actor state and ability effects have no transformation/hybrid channel, attribute projection, beast-ability access, or breakdown mechanic. A generic strike or ward would not preserve the source's central transformation.
- Beast Qi Empowerment remains unsupported: it temporarily raises a bonded beast's speed, strength, Qi capacity, and effective realm, with overuse potentially damaging its Qi circulation. Ability execution has no bonded-beast target/validation or temporary realm-change component, and actor/effect state has no speed/strength or Qi-circulation injury channel.
- Beast Riding - Meridian Bond remains unsupported: it establishes reciprocal Qi-reserve sharing and sensory input between rider and mount. Ability restore cannot change Qi, while strike Qi transfer is one-way from a hit enemy to the player; no mount/bond target or shared sensory-state channel exists.
- Beast Sense Link remains unsupported: it shares a bonded beast's sight, hearing, instincts, and silent coordination over five kilometers. Ability execution targets self or living actors in the same combat area; actor state has no bonded-beast/shared-perception channel, and effect kinds represent combat rather than sensory information. `SOURCE_RECORD_OBSERVATION` is unverified player-authored quest text, not validated beast perception or silent coordination.
- Beast Soul Manifestation remains unsupported: it projects a bonded beast as an independent Qi construct that shares damage and uses signature abilities at range, even when the physical beast is elsewhere (Beast Taming 20, spirit 15, 50 Qi, cooldown 10). Ability components only support one player-originated attack or bounded effects on existing actors; they do not create a spectral actor, schedule independent actions, share incoming damage, or execute beast signature abilities.
- Beast Sovereign Domain remains unsupported: its domain makes spirit and demonic beasts refuse hostile attacks, assist, or submit according to their type/stage (Beast Taming 30, Presence 20, 100 Qi, cooldown 25). Ability effects target self or one local living actor and lack area/domain scope; actor/NPC state and behavior have no general beast-type/sovereign-stage selectors or obedience/assistance effects. Bind/silence would not reproduce that selective behavior control.
- Beast Taming - Empathic Bond remains unsupported: it temporarily reveals a wild spirit beast's emotions and intentions without language (Beast Taming 3, bonus 2, cooldown 2, no direct Qi cost). Ability effects have no perception result. `localNPCIntents` is explicitly non-authoritative, requires a locally met scheduled NPC, and projects only routine/topic/public-presence possibilities, not actual beast emotions or intentions. This differs from the already-screened Beast Empathy Link combat-coordination channel.
- Beast Taming - Sovereign Call remains unsupported: it requires a Beast Taming 5 tamer to issue a capability-checked Qi command that spirit beasts below Sovereign stage must obey (2 Willpower, cooldown 4). Ability execution accepts a name and target ID, not an order; component effects affect one local actor and have no obedience, command-capability, beast-type, or Sovereign-stage validation. Bind/silence do not reproduce arbitrary compliant action.
- Beggar Sect Heaven's Eye remains unsupported: it promises faction, secret, and weakest-moment divination for any observed person, plus an inability to stop seeing the truth (Insight 3, Fate-Touched, bonus 4, cooldown 6). The ability effect schema has no information-query result; the public living index only carries known identity/location/faction fields, and NPC intelligence only reports public evidence or non-authoritative local intent hints. Unverified player notes cannot establish hidden facts, and no persistent compulsory-perception burden exists.
- Bell-Frame Resonance remains unsupported: it halves incoming Qi-technique damage while leaving physical blows at full force (Body Tempering 64, endurance 22, 55 Qi, bonus 20, cooldown 6). `absorbAbilityDefense` accepts `damageType` but ignores it: resistance subtracts a flat amount from every hit, while the ward's half-damage mode affects any hit and is single-use. The current effects cannot preserve both Qi-only filtering and the sustained defense.
- Bell-Toll Tempering Rite remains unsupported: it requires a nine-hour rite inside a rhythmically struck bronze bell, grants a Body Tempering rung, and causes a day of impaired hearing (Body Tempering 78, endurance 25, 66 Qi, bonus 24, cooldown 10). Ability execution has no training grant, elapsed-rite, bell/location, or hearing-status effect. Separate `SOURCE_TRAIN_EXTENDED` practice awards local XP over eight ticks per session, but does not execute the rite or represent its hearing consequence.
- Blacksmithing - Name-Giving Forge remains unsupported: it creates a bespoke weapon named and Qi-imbued for one bearer, resists all other hands, and resonates when drawn by its owner (Blacksmithing 40, spirit 14, bonus 40, cooldown 20). Ability execution has no item target or inventory mutation. Inventory is aggregate counts/equipped names; Creator custom items are definitions with slots/bonuses and quantities, not unique bearer-bound instances. The runtime cannot enforce exclusive handling or bearer resonance, so a generic weapon definition would omit the central identity/bond.
- Blacksmithing - Spirit Quench remains unsupported: it applies a guardian, duelist, or blood-quench temperament to qi-folded steel at the exact transformation moment (Blacksmithing 26, 40 Qi, bonus 26, cooldown 0). Ability payloads target actors, not item instances; item records do not track a folding/quench phase or mutable temperament. Creator custom-item definition creates a generic reusable template and quantity through a separate Creator action, not an ability that tempers an existing weapon. The local crafting pilot is pill-only, so it cannot model the quench.
- Blade Catch remains unsupported: its defining action is a reactive, Qi-timed catch of a bladed weapon that stops it and turns the attacker's momentum against them (Fist Technique 8, agility 10, 15 Qi, bonus 6, cooldown 2). `ATTACK` resolves its roll and damage as one command; ability effects have no reaction window, weapon target, disarm/stagger, or counteraction. A self ward only absorbs bounded damage from a future hit, cannot distinguish a blade, and neither guarantees the catch nor reverses momentum.
- Blight Reversal remains unsupported: its core reverses decay across an area by restoring diseased soil and withered plants and converting corrupt Qi to wood Qi (Spirit Farming 14, Herbalism 10, 30 Qi, bonus 8, cooldown 6). Ability effects target actors and have no area ecology, crop/soil instance, Qi-conversion, or corruption-status effect; typed status tracks only burn and frost. The separate `Spirit Grain Blight` “purify trial soil” choice is a multistep, site-specific quest intervention, and regional agriculture adopts a verified trial only as an abstract harvest-yield adjustment. Neither is an ability-driven area restoration, so a generic restore or strike would not preserve the source's defining transformation.
- Blood Alchemy - Combat Transfusion remains unsupported: it converts the caster's blood Qi into a short-lived stimulant that increases physical capability, speed, and pain tolerance, followed by a severe crash and cumulative meridian damage on repeated use (Blood Qi Cultivation 10, Alchemy 8, costs 2 Vitality and 15 Qi, bonus 7, cooldown 5). Ability effects can charge costs and resolve a one-off strike or self ward/resistance, but have no temporary self attack/speed/pain-suppression buff or post-use crash/cumulative meridian-cost state. Reusing the strike bonus would attack an enemy instead of stimulating the caster, while a ward would only mitigate incoming HP damage and omit the pain suppression and backlash.
- Blood Alchemy - Vitality Pill Synthesis remains unsupported: it creates a blood-Qi pill that restores Vitality and accelerates healing when consumed, while each dose carries taint and adds blood corruption for the consumer (Blood Qi Cultivation 12, Alchemy 10, 25 Qi, bonus 6, cooldown 6). `ABILITY_EXECUTE` resolves actor effects and cannot create an inventory item; the separate `PILL_CRAFT` pilot creates only ordinary `Healing Qi Pill`, and `SOURCE_CONSUMABLES` has no blood-pill effect or per-consumer corruption ledger. The catalog's `Blood Renewal Pill` is metadata with an Alchemy skill bonus, not a supported consumable (`consumableEffect` returns null). Immediate HP restore would heal the caster at synthesis time and omit the reusable pill, later consumption, and cumulative blood taint.
- Blood Art Crimson Petals code commit `9351ad6` maps one physical crystallized-blood sword strike and capped HP/Vitality transfer on actual damage (local cap 8 derived from source bonus). It retains the source Sword Art/Blood Qi Cultivation gates, 30 Qi cost, and cooldown 4; multi-petal volley, homing, and ranged targeting are omitted. The combined ability/catalog/repository/RPG command passed 100/100; coverage is 97 new / 518 unsupported. The full suite and typecheck were not run for this JS-only slice.
- Basic Formation Trap remains unsupported: its deployed trap should trigger only when stepped on, then bind, create minor illusions, or drain Qi. Ability execution immediately targets one selected actor; bind (including optional Qi drain) takes effect on cast, and `MOVE_AREA` has no trap entity or step-trigger event. There is no illusion status either. An immediate bind would omit the defining delayed, position-dependent activation.
- Blood Blade - Crimson Drain code commit `5805ff6` maps one local physical sword slash and bounded HP/Vitality transfer (local cap 11 derived from source bonus). It retains Sword Art/Blood Qi Cultivation gates, 35 Qi cost, and cooldown 5; wound targeting, extended blood threads, repeated slashes, and escalating next-slash damage are omitted. The combined focused catalog/repository/RPG command passed 101/101; coverage is 98 new / 517 unsupported. The full suite and typecheck were not run for this JS-only slice.
- Blood Curse Transmission remains unsupported: it requires an open wound and causes Qi corruption, technique weakening, gradual demonic cultivation conversion, and possible madness (Blood Qi Cultivation 16, Soul Cultivation 12, 40 Qi). Temporary combat `weaken` modifiers do not represent wound state, corruption, cultivation conversion, or madness; mapping only a penalty would lose the curse's central behavior.
- Blood Mirror Counter remains unsupported: it reacts to an incoming hit, reflects that attack to its source with damage scaled by pain, and adds blood-curse properties. `absorbAbilityDefense` gets no attacker/return target and only mitigates incoming damage; ability execution has no reaction window or reflected-damage/curse route.
- Blood Oath Resonance remains unsupported: it requires a genuine blood oath/life debt/blood bond, then grants both cultivators temporary attribute bonuses and shared condition awareness. Ability effects have no bond validation, paired-target duration, attribute modifier, or shared-perception channel.
- Blood Pact - Oath of Mutual Aid remains unsupported: it bonds willing parties to share Qi recovery until the bond is broken or completed. Timed ability advancement supports bounded target Qi drain but not shared recovery, consent, pair state, or bond lifecycle.
- Blood Pact - Vengeance Contract remains unsupported: an oath against a specific wrong should boost combat against its target while penalizing Qi until fulfillment. No wrong/oath/fulfillment state or target-specific self-buff/Qi penalty exists.
- Blood Pact Crafting - Binding of Equals remains unsupported: consensual pact terms, mutual breach consequences, and proximity strength bonuses have no pact or paired-buff ledger.
- Blood Pact Crafting - Debt Made Flesh remains unsupported: a unilateral debtor-creditor binding transfers strength and burns near betrayal, but no contract, strength-transfer, or proximity-triggered mark state exists.
- Blood Pact Enhancement remains unsupported: a Vitality sacrifice powers a scaled buff and increases the next pact's cost; the effect runtime has no self-stat buff, demonic-interest, or future-cost modifier.
- Blood Qi - Blood Oath Binding remains unsupported: a willing, long-distance oath with betrayal consequences has no participant-consent or oath-enforcement state.
- Blood Qi Eruption remains unsupported: its permanent Vitality loss, timed Body/Agility boost, and visible aging are not represented by the ability effects.
- Body Burst Overdrive remains unsupported: timed physical-attribute doubling followed by Qi exhaustion and injury has no matching buff/aftermath channel.
- Body Flicker remains unsupported: the source's combat blink/evade has no tactical position or attack-avoidance reaction; `MOVE_AREA` is authored area traversal, not combat teleportation.
- Bone Blade - Skeletal Extension remains unsupported: independent curved bone attacks and persistent growing wound fragments lack an actor/action or wound-status representation.
- Bow Art - Charged Piercing Ray remains unsupported: no held-draw timing/scaling, line-of-fire, multi-target piercing, or hundreds-of-meters range exists.
- Bow Art - Piercing Star Shot remains unsupported: the effect runtime cannot represent a woundless projectile piercing multiple targets in a line.
- Bow Art - Rain of a Thousand Arrows remains unsupported: area fragments and multi-target tracking/convergence exceed one-actor targeting.
- Bow Art - Spirit Tracking Arrow remains unsupported: no persistent projectile, obstacle/flee tracking, focus maintenance, or extended range exists.
- Bow Art - Starfall Judgment remains unsupported: delayed tracking, guaranteed impact, and area detonation are not modeled by ordinary strike rolls.
- Bow Art - Trinity Shot remains unsupported: one strike cannot represent three simultaneous targets, triple convergence, or linked damage.
- Bow Art - Void Arrow remains unsupported: no phased path, Qi-core target, defense-type filtering, or meridian injury is represented.
- Bow Art - Lightning Call Arrow code commit `32f0d87` maps one local arrow-delivered lightning strike (source bonus 7, Bow Art mastery, 20 Qi, cooldown 3). It omits arrow trajectory, launch delay, and area lightning. The combined focused catalog/repository/RPG command passed 102/102; coverage is 99 new / 516 unsupported. The full suite and typecheck were not run for this JS-only slice.
- Brew Comprehension Tea remains unsupported: it creates a drink with timed Insight/Comprehension/Divination boosts and possible hallucinations, but ability execution cannot create the beverage or apply temporary attributes/status.
- Brew Qi Recovery Wine remains unsupported: its item creation and sustained Qi/Vitality recovery for a willing drinker have no ability or consumable route; supported consumables are immediate and do not include wine.
- Bureaucracy - Regulatory Loophole remains unsupported: no legal-regulation, punishment, or restricted-access decision state supports identifying and exploiting a loophole.
- Bureaucracy - Seal of Nine Offices remains unsupported: there is no multi-office filing/queue state to fast-track an application or delay a rival's.
- Bureaucracy - The Buried Clause remains unsupported: no authoritative contract text, hidden-clause discovery, legal proceeding, or property-seizure state exists.
- Bureaucracy - Writ of Authority remains unsupported: no document instance or territory-scoped legal-authority state represents a temporary Qi-sealed writ.
- Calligraphy Art - Reality Script remains unsupported: no character/meaning input or small-area law state exists for a selected `Stop`/`Cut` script; single-target bind covers only one fragment.
- Calligraphy Art - Written Command remains unsupported: the cast cannot select a character's bind/push/pull meaning, and no force-movement effect exists.
- Calligraphy Manifest remains unsupported: its selectable `seal`/`shatter`/`calm` symbol has no cast-input field or persistent script state, and fixing it to bind would omit alternate meanings.
- Cartography - Qi Vein Survey remains unsupported: route topology does not record spirit-vein flow, density gradients, or formation boundaries, and survey count does not produce those readings.
- Cartography - Ten Thousand Li Memory remains unsupported: no persistent terrain memory or map-comparison/forgery/hidden-valley finding state exists.
- Cartography - The Map That Isn't There remains unsupported: runtime has no comparison across authored maps or validated inference from omitted regions.
- Cauldron Shockwave remains unsupported: it damages an area and disrupts all active techniques/constructs, but effects target one actor and cannot cancel area technique/formation state.
- Chain Art - Binding Realm remains unsupported: there is no domain membership, ally/enemy filtering, or area bind-and-drain state.
- Chain Art - Hurricane Anchor remains unsupported: area pull, debris, Qi-projectile interception, and multi-target shredding have no runtime path.
- Chain Art - Iron Vortex remains unsupported: radial multi-target/multi-angle shredding exceeds one-target strike resolution.
- Chain Art - Qi Link Saw code commit `31f6a60` maps one local Qi-projected chain strike with armor pierce 4 (local balance), source bonus 8, Chain Fighting mastery, 20 Qi, and cooldown 3. It omits Qi-barrier/structural destruction, adjustable reach, climbing, and anchor-swing movement. The combined focused catalog/repository/RPG command passed 103/103; coverage is 100 new / 515 unsupported. The full suite and typecheck were not run for this JS-only slice.
- Chain Whip Lash remains unsupported: its three-meter multi-enemy sweep, weapon/limb wraps, and follow-up openings have no area/disarm/combo state.
- Cloud Step remains unsupported: the source's air-walking and rooftop/cliff traversal require vertical movement, while `MOVE_AREA` only follows authored adjacency.
- Commerce - Black Market Contact remains unsupported: no validated black-market contact/network, restricted-good, or contact-dependent pricing state exists.
- Commerce - Market Analysis remains unsupported: ability execution has no market-intelligence result, and current stock/pricing data is not an ability-query output.
- Commerce - Spirit Stone Brokerage remains unsupported: the runtime has no exchange-rate/broker operation; directly granting a currency profit would bypass a validated trade.
- Corpse Construct - Bone Guardian remains unsupported: dead actors are not targetable corpse objects, and no independent actor/action or corpse-derived skill can be created.
- Corpse Construct - Flesh Wall remains unsupported: there is no corpse inventory, persistent regenerating structure, or area-obstacle state.
- Corpse Construct - Qi Bomb remains unsupported: no corpse target/entity, delayed detonation command, or area-corruption state exists.
- Corpse Harvest remains unsupported: dead actors cannot be targeted as corpses, and no soul-energy or realm-scaled cultivation-yield record exists.
- Corpse Qi Absorption remains unsupported: corpse harvesting, soul-energy conversion, and realm-scaled Qi grant are not modeled.
- Corpse Puppet Rise remains unsupported: the engine has no corpse entities, independent companion turns, or per-puppet Qi maintenance.
- Corpse Refining - Jade Preservation Rite remains unsupported: no corpse-body instance or decay/preservation clock is represented.
- Corpse Refining - Warrior Vessel Command remains unsupported: no corpse, independent actor action, retained-skill record, or real-time puppet-command channel exists.
- Corrupted Domain - Blight Field remains unsupported: no area domain, ambient-corruption field, construct destabilization, or cross-system effect-duration modifier exists.
- Corrupted Domain - Hell's Maw remains unsupported: toxic demonic terrain, area corruption-over-time, and user technique amplification have no state route.
- Corrupted Qi - Divine Absorption remains unsupported: no validated divine-Qi source/formation-crack context or identity-disorientation status exists.
- Corrupted Qi Drain remains unsupported: the existing hit Qi transfer requires HP damage, while the source drains by contact and adds emotional taint, processing, personality-shift, and public-alignment consequences.
- Corrupted Qi Injection remains unsupported: there is no corrupted-Qi condition, target technique buff, or meridian-backlash effect.
- Corrupted Qi Surge remains unsupported: no corruption-location field, temporary Qi/attack buff, or meridian-burn state exists.
- Corruption Purge remains unsupported: no corruption condition, willing-target input, or transferred caster burden exists.
- Crimson Blade Inheritance remains unsupported: its bloodline-gated spectral multi-hit lasts three beats and permanently reduces max Vitality, but the strike route has no spectral persistence or irreversible capacity cost.
- Culinary Art - Dish of Remembered Home remains unsupported: no history-specific meal, heart-demon, grievance, or social-composure state exists.
- Culinary Art - Qi-Restoring Feast remains unsupported: no food item/party table or overnight group Qi-restoration effect exists.
- Culinary Art Five Flavor Harmony remains unsupported: shared meal creation, group recovery, willing diners, and temporary hostility dissolution have no state route.
- Culinary Qi Infusion remains unsupported: no prepared-food target/infusion choice or custom-consumable effect can be created by ability execution.
- Curse Shatter remains unsupported: no owned curse ledger, remaining-potency timer, or curse-triggered damage route exists.
- Curse Weaving - Heart Demon Reveal remains unsupported: no heart-demon state, mental-content query, or visible manifestation result exists.
- Curse of Frailty remains unsupported: combat modifiers cannot lower target endurance or amplify damage received; no brittle-body curse state exists.
- Curse of Isolation remains unsupported: no actor-link/bond registry or selective disconnection effect exists for allies, formations, and soul bonds.
- Curse of Karmic Debt remains unsupported: no karma ledger or action-specific Qi-cost multiplier represents costs proportional to karmic weight.
- Curse of Reversal remains unsupported: ability resolution cannot invert healing, buffs, or Qi flow through a meridian-state effect.
- Curse of Weakness remains unsupported: fixed hit/defense modifiers do not model progressive attack weakening, rest-clearing, or retained inscription familiarity.
- Dagger Art - Heart Demon's Kiss remains unsupported: no soul-target or unresolved heart-demon state can drive its conditional triple damage.
- Dagger Art - Heartseeker Lunge code commit `9b66275` maps one local Qi-focused dagger strike with source bonus 15, Dagger Art mastery, Dagger Art 16/agility 12 requirements, 45 Qi, and cooldown 7. The five-meter dash, extended projection, and near-fatal outcome are omitted. The combined catalog/repository/RPG command passed 104/104; coverage is 101 new / 514 unsupported. The full suite and typecheck were not run for this JS-only slice.
- Dagger Art - Phantom Edge remains unsupported: one strike cannot represent up to five independent/converging Qi afterimages or the defense uncertainty they create.
- Dagger Art - Void Phase Strike remains unsupported: no phasing, obstruction/defense bypass, impossible-angle path, or post-strike vulnerability effect exists.
- Dagu Heartbeat Suppression remains unsupported: no area attack, meridian disruption, or beat-synchronized Qi-circulation-rate status exists.
- Dance Art - Hundred Sleeves Entrancement remains unsupported: no crowd attention, guard-routine, negotiation-pause, or target-fixation state exists.
- Dance Art - Sword-Dance Duality remains unsupported: combat effects cannot represent live-technique concealment, performance cover, or social-observer awareness.
- Dao Awakening Surge remains unsupported: temporary comprehension/Dao-aligned power and severe backlash have no attribute or aftermath effect channel.
- Dao Resonance Touch remains unsupported: no Dao-insight gate, reality-perception result, or lasting enlightenment state exists.
- Dao of Farming - Bountiful Domain remains unsupported: no ecology/domain, area-side selection, group recovery, or plant restraint is represented.
- Death's Tempering Art remains unsupported: it scales Qi and Willpower recovery by near-death experience, but ability restore only changes HP/meridian and there is no authoritative near-death or ability-driven Qi/Willpower recovery state.
- Demon Sovereign Transformation remains unsupported: no temporary transformation/realm-power scaling, Qi-type conversion, or identity-erosion state exists.
- Demonic Body Transformation remains unsupported: temporary form attributes, realm-selective aura, exhaustion, and eventual transformation lock have no effect channel.
- Demonic Covenant remains unsupported: the runtime has no battle-long demonic-technique amplifier or deferred blood payment.
- Demonic Domain of Despair remains unsupported: no area/side selection, despair status, Qi weakness, or realm-selective collapse effect exists.
- Demonic Flesh Forge remains unsupported: ability cast has no mutation choice and actor state cannot track or reverse anatomical changes.
- Demonic Possession Strike remains unsupported: there is no possession/control-loss path or tiered Qi-pain response.
- Demonic Qi - Fallen Star remains unsupported: one-target effects cannot model its wide corrupting explosion, terrain/vein damage, or lasting taint.
- Demonic Qi Blade - Corpse Sever remains unsupported: no persistent non-healing wound or purification-resistant soul/Qi injury state exists.
- Demonic Qi Devastation remains unsupported: area/entity-class targeting, terrain/formation destruction, realm-selective effects, and post-use vulnerability are absent.
- Demonic Qi Explosion remains unsupported: no area damage or target meridian-corruption state exists.
- Demonic Seal code commit `1eead99` maps its single-target Qi-circulation lock to the existing two-tick Qi-use silence (duration is local). The mapping retains source Sealing Art 15 / Corrupted Qi Cultivation 3, 40 Qi + 15 Willpower, bonus 10, and cooldown 15. It omits demonic corruption, self-damaging struggle, direct HP damage, and the blood-ink item. AC1-88 and the combined catalog/repository/RPG command passed 105/105; coverage is 102 new / 513 unsupported. Full suite and typecheck were not run for this JS-only slice.
- Demonic Shadow Step remains unsupported: authored area traversal is not combat shadow teleportation, stealth, or false tracking evidence.
- Demonic Tribute remains unsupported: there is no sacrifice-choice input, permanent memory/sense/lifespan ledger, or temporary power buff.
- Despair Aura Projection remains unsupported: RPG Willpower is player-owned; no area enemy morale/Willpower or escalating aura state exists.
- Diamond Body Transformation remains unsupported: hit resistance has no selective weapon/formation/tribulation filters or long exhaustion effect, and there is no transformation state.
- Diplomacy - Binding Accord remains unsupported: negotiation records do not represent multilateral treaty terms or breach enforcement.
- Diplomacy - Ceasefire Negotiation remains unsupported: no faction-war/ceasefire ledger or mutual party acceptance exists in the ability route.
- Diplomacy - Face Exchange remains unsupported: no canonical face balance or ability-driven price/information concession state exists.
- Diplomacy - Face Sacrifice remains unsupported: social/faction state has no face-loss or face-to-leverage conversion.
- Diplomacy - Formal Audience remains unsupported: local `SOCIAL_APPROACH` audience requests do not model an ability-driven faction-authority appointment or bypass.
- Diplomacy - Summit Arbitration remains unsupported: no faction-party arbitration, summit witness, or multilateral settlement state exists.
- Dispel Strike remains unsupported: effect slots have no dispel operation or generic target-buff/construct enumeration.
- Dissonant Strike remains unsupported: no disorientation or next-technique-specific penalty exists, and ability targeting is one actor rather than an area.
- Divination - Crack Reading remains unsupported: no validated Formation-crack target or authoritative divine-information result exists.
- Divination - Omen Reading remains unsupported: there is no omen query or validated forecast output; player-authored observations are not mechanic-verified omens.
- Divination - Thread of Consequence remains unsupported: no karma/intent ledger or validated consequence-forecast channel exists.
- Divine Corruption Purification remains unsupported: there are no corruption/heart-demon conditions, recipient-consent input, or divine-attention state.
- Divine Eye of Truth remains unsupported: no illusion/hidden-information query or temporary perception/identity-detachment status exists.
- Divine Qi - Avatar Channel remains unsupported: there is no temporary all-attribute buff or repeated-use transformation-risk ledger.
- Divine Qi - Borrowed Radiance remains unsupported: its temporary beyond-realm strike amplification and exhaustion have no self-buff/aftermath effect channel.
- Divine Qi - Formation Whisper remains unsupported: no generic formation target or validated formation-intelligence result exists.
- Divine Qi - Purification Pulse remains unsupported: there is no corruption/meridian-disruption condition or area cleanse.
- Divine Qi - Sealed Voice remains unsupported: there is no listener set, attention state, or forced social response.
- Divine Qi - Transcendent Perception remains unsupported: no authoritative perception/information-query result exists for Qi flows or Formation cracks.
- Divine Radiance Purge remains unsupported: no corruption/formation target, meridian injury, or divine-signature ledger exists.
- Dream Walking - Dream Architecture remains unsupported: no dream-space, participant, or environment-construction state exists.
- Dream Walking - Dream Strike remains unsupported: no dream/mental damage channel, and hostile actors do not have RPG Willpower.
- Dream Walking - Gate of Ivory and Horn remains unsupported: no sleeper graph, dream-gate, or ward-bypassing message state exists.
- Dream Walking - Lucid Entry remains unsupported: no target consent input or dream-session state exists.
- Dream Walking - Nightmare Probe remains unsupported: dream entry, information extraction, and heart-demon conditions are not represented.
- Dream Walking - Shared Dreamscape remains unsupported: no invitation, hosted dream-space, guest rules, or memory-access state exists.
- Dream Walking - Waking Nightmare remains unsupported: abilities cannot create independent actors or persistent obstacles.
- Drunken Star Step remains unsupported: no combat evade/reaction exists, and its genuine-drink mentor acquisition condition is not an ability requirement.
- Drunken Sword Stance remains unsupported: there is no self dodge/hit-avoidance modifier; generic resistance mitigates after a hit.
- Dual Blade Flurry remains unsupported: equipment cannot validate dual wielding and strike effects resolve one hit rather than simultaneous angled attacks.
- Dual Breakthrough Resonance remains unsupported: cultivation progression has no paired attempt or coupled success/failure outcome.
- Dual Cultivation Harmony remains unsupported: no partner consent/bond, shared recovery, or paired breakthrough state exists.
- Duel of Honor Stance remains unsupported: no witness/crowd state or temporary technique amplifier exists.
- Earth Dao - Continental Split remains unsupported: terrain has no fault/destruction state, area geometry, or terrain-removal reducer.
- Elemental Shift remains unsupported: actors have no active Qi alignment or damage-type vulnerability.
- Ember Skin Ritual remains unsupported: no environmental heat/pain channel or temporary visible-body state exists.
- Emergency Pill Synthesis remains unsupported: ability execution cannot create a material/grade-dependent inventory item; the fixed pill recipe is not mid-combat synthesis.
- Erhu Heartbreak Melody remains unsupported: NPCs have no Willpower/mental-defense field and ability effects do not sustain performance.
- Face Art Weight of Reputation remains unsupported: no canonical face score, actor-yield behavior, or ability-driven market concession exists.
- Fate Whip - Destined Strike remains unsupported: no fate path or guaranteed hit exists; local actor targeting retains a normal hit roll.
- Ferryman's Insight remains unsupported: no validated water/traveler divination result exists.
- Fertility Blessing remains unsupported: no plant-growth clock, site effect, or area/group healing state exists.
- Festival Qi Surge remains unsupported: no festival/crowd context or temporary power modifier exists.
- Fighting Withdrawal remains unsupported: no unit formation, tactical kill zone, or scripted withdrawal/counterattack state exists.
- Fire Dao - Scarlet Annihilation remains unsupported: a normal strike cannot reproduce matter/Qi annihilation, barrier bypass, or detonation.
- Fist Art - Delayed Qi Pulse remains unsupported: no delayed trigger command or stored per-target pulse exists.
- Fist Art - Eight Trigram Palm remains unsupported: one-hit combat has no multi-direction cage or chained-strike state.
- Fist Art - Qi Shockwave Punch remains unsupported: no radius/obstacle penetration, area damage, or recoil-injury state exists.
- Flying Blade Starfall remains unsupported: no projectile-return path, three-angle attack, or movement-linked sequence exists.
- Fog Bow - Veiled Mist Arrow remains unsupported: no visibility/sensing field or area target state exists.
- Forbidden Art Borrowed Decade remains unsupported: lifespan, visible age, temporary realm/power, and irreversible sacrifice are not actor state.
- Forbidden Art Grave Whisper Call remains unsupported: no corpse/echo actors, independent turns, or death-memory burden exists.
- Forbidden Art Meridian Mortgage remains unsupported: ability effects cannot grant Qi or record irreversible meridian-capacity loss.
- Forge Art Quenching Song remains unsupported: there is no mutable weapon instance or quench-phase state.
- Forge Enhancement remains unsupported: no targeted workpiece or persistent item-grade mutation exists.
- Formation Art Borrowed Mountain remains unsupported: no terrain-feature/formation-instance state exists.
- Formation Breaking Strike remains unsupported: actors are the only ability targets; no generic enemy formation or shifting node is represented.
- Formation Command Strike remains unsupported: no party/formation membership or next-attack buff state exists.
- Formation Consciousness remains unsupported: no persistent formation actor, autonomous adaptation, or alert channel exists.
- Formation Dao - Array Sovereign Throne remains unsupported: no formation construction or living-anchor state exists.
- Formation Mastery - Anchor Reinforcement remains unsupported: no formation-anchor stability/health state exists.
- Formation Mastery - Formation Read remains unsupported: no validated formation target/result path exists.
- Formation Sovereign Domain remains unsupported: there is no domain or spatial/temporal field state.
- Formation Tactics - Heaven-Locking Grand Formation remains unsupported: area boundary, anchors, reinforcement, and escape rules are absent.
- Formation Tactics - Six Directions Battle Array remains unsupported: no participant formation, terrain trap, or group combat modifiers exist.
- Fortune Favor remains unsupported: no duration-scoped luck modifier or cross-system chance state exists.
- Gambling - Double or Nothing remains unsupported: cast payloads have no wager and no validated ability-to-wallet gamble settlement exists.
- Gambling - Lucky Streak remains unsupported: no duration-scoped luck modifier or gambling outcome state exists.
- Gambling - Read the Table remains unsupported: no table/bluff state or Qi-shield query exists.
- Gambling Read remains unsupported: no validated bluff signal exists.
- Ghost Face True Assassination remains unsupported: no hundred-contract gate, invisibility, or guaranteed-lethality path exists.
- Ghost Step Traverse remains unsupported: authored route movement is not soul-dimension phasing or tactical teleportation.
- God-Cleaving Sword Intent remains unsupported: ordinary strikes retain hit, armor, ward, and realm checks rather than being unblockable boundary-cutting strokes.
- God-Shell Ascension remains unsupported: no temporary realm escalation, permanent meridian scarring, or deity-attention ledger exists.
- Grand Refinement Burst remains unsupported: no area cleanse/corruption or formation-destruction effect exists.
- Gravity Control Technique remains unsupported: actor state has no effective weight, jump, or gravity-field channel.
- Hammer Art - Earthsplitter Geyser remains unsupported: ability range is the same combat area and has no obstacle-bypassing path to a target fifty meters away.
- Hammer Art - Resonance Swing remains unsupported: there is no combo count, sequence continuity, or escalating strike state.
- Hammer Art - Thunder Quake Slam remains unsupported: no area knockdown, aerial filtering, or forced-movement state exists.
- Hammer Art - World Forger Strike remains unsupported: no construct/formation target or crater/elemental-terrain state exists.
- Heart Demon Amplification remains unsupported: no heart-demon/emotional state or NPC Willpower exists.
- Heart Demon Art - Puppet of Desire remains unsupported: no motive/desire state, action steering, or hostile Willpower exists.
- Heart Demon Art - Whispered Doubt remains unsupported: no persistent intrusive-thought or cross-system follow-up state exists.
- Heart Demon Confrontation remains unsupported: no inner-demon encounter, resolution choice, or soul/corruption result exists.
- Heart Demon Manifestation remains unsupported: no inner-combat entity, mental-space target, or trauma state exists.
- Heart Demon Rending Strike remains unsupported: no heart-demon/control-loss/ally-target behavior or permanent practitioner mark exists.
- Heart Demon Unleash remains unsupported: no independent actor/turn or indiscriminate target selection exists.
- Heaven and Earth Reversal remains unsupported: no area side selection, formation ownership, or technique-cost multiplier exists.
- Heavenly Dao Blessing remains unsupported: no temporary realm modifier or heavenly-debt ledger exists.
- Heavenly Eye Activation remains unsupported: no hidden-entity/perception query or identity-reveal channel exists.
- Heavenly Seal Formation remains unsupported: Qi silence targets one actor and there is no formation membership/area effect.
- Herbalism - Centennial Root Sense remains unsupported: no hidden-plant discovery or validated information result exists.
- Herbalism - Poison Garden Reading remains unsupported: no structured poison provenance or verified-lie query exists.
- Horizon Stride remains unsupported: travel uses authored routes; ability execution has no inter-region teleport.
- Horsemanship - Cavalry Charge remains unsupported: no mount/group charge movement or formation-breaking state exists.
- Horsemanship - Unmounted Grace remains unsupported: no combat evasion state exists; hit resistance is not avoidance.
- Hot Spring Neutrality remains unsupported: there is no area ceasefire or combat-action prohibition.
- Hundred Blade Barrage remains unsupported: one actor/one strike cannot model a multi-blade area barrage.
- Hundred Blow Tempering remains unsupported: ability execution cannot award Body Tempering progress or run a timed self-conditioning rite.
- Ice Dao - Absolute Zero Domain remains unsupported: no area membership, technique suspension, or domain-relative movement state exists.
- Ice Qi - Frostbind Lattice remains unsupported: full bind/silence do not represent graded movement and Qi-tempo slowing.
- Ice Qi - Winter's Court remains unsupported: no domain, area, temperature, sound, or graded action-tempo fields exist.
- Immortal Iron Body remains unsupported: no self-repair, near-invulnerability, or selective tribulation defense exists.
- Imperial Law - Precedent Citation remains unsupported: no authoritative legal proceeding, law, or court state exists.
- Imperial Law - Trial of the Vermilion Seal remains unsupported: no public trial, court case, or faction-verdict enforcement exists.
- Imperial Mandate Compulsion remains unsupported: no legal alignment, actor compliance/order, or property-seizure path exists.
- Indestructible Frame Stance remains unsupported: resistance has no realm-/weapon-selective immunity or Qi upkeep.
- Inner Tribulation Endurance remains unsupported: no phantom-tribulation process or future breakthrough-resistance modifier exists.
- Insight - Regressor Recognition remains unsupported: no validated regressor flag or evidence query exists.
- Insight - System Signature Detection remains unsupported: no System-signature data or item-target query exists.
- Intimidation - Killing Intent Focus remains unsupported: no fear, involuntary collapse, or respect status exists.
- Intimidation - Silence the Hall remains unsupported: no room-wide audience, forced pause, or social-negotiation control exists.
- Investigation - Hidden Pattern remains unsupported: no validated investigative-inference result channel exists.
- Investigation - Qi Forensics remains unsupported: no scene-residue target or verified forensic reconstruction exists.
- Investigation - Scene Reconstruction remains unsupported: no crime-scene evidence ledger or validated replay interpretation exists.
- Investigation - The Pattern Beneath Lies remains unsupported: no authoritative testimony comparison or hidden-truth inference state exists.
- Iron Will Stance remains unsupported: wards/resistance mitigate HP hits only; no mental/corruption protection channel exists.
- Karma Staff - Judgment Strike remains unsupported: no karma/moral target state can drive damage scaling or harmless nullification.
- Karmic Sight remains unsupported: no karma/relationship graph or authoritative divination result exists.
- Light Qi - Dawnmark Blessing remains unsupported: no ally-only targeting or covered fear/corruption/possession conditions exist.
- Light Qi - Radiant Bulwark remains unsupported: ward effects lack Qi/darkness filtering, area membership, and ongoing upkeep.
- Lightning Qi - Stormcall Conductor remains unsupported: no weather/location field or stored storm-charge state exists.
- Living Dao Step remains unsupported: no Dao-step state or technique-wide realm modifier exists.
- Divine Wrath Lightning code commit `057eb21` maps a local lightning strike (source bonus 12, Divine Qi Cultivation mastery, 50 Qi, cooldown 10); corruption/innocence judgment and divine attention are omitted.
- Earth Hammer - Seismic Crash code commit `057eb21` maps one local Qi impact (source bonus 12, Hammer Art mastery, 30 Qi, cooldown 5); knock-up, area ground disruption, and formation-anchor destruction are omitted.
- Explosive Body Detonation code commit `057eb21` maps one Qi-infused Fist Technique strike (source bonus 10, 40 Qi, cooldown 8); the five-meter shockwave and overuse injury are omitted.
- Hammer Art - Anvil Drop code commit `fb34103` maps one descending local Qi strike (source bonus 18, Hammer Art mastery, 55 Qi, cooldown 9); crater, upward force pillar, and airborne reach are omitted.
- Hammer Art - Mountain Shatter code commit `fb34103` maps one local ground-reinforced Qi impact (source bonus 10, Hammer Art mastery, 25 Qi, cooldown 5); shockwave, mining, terrain/vein change, and ground-dependent scaling are omitted.
- Lightning Dao - Thunder Emperor's Decree code commit `b938a0b` maps one normally resolved local lightning strike (source bonus 15, Lightning Qi Cultivation mastery, 55 Qi, cooldown 18); guaranteed heavenly response and tribulation punishment are omitted. AC1-94 and the combined catalog/repository/RPG command passed 111/111; coverage is 108 new / 507 unsupported. The full suite and typecheck were not run for this JS-only slice.
- Living Field Domain remains unsupported: its battlefield domain combines area entanglement/Qi drain with faster allied Qi/vitality recovery; no domain, area membership, or recovery-rate effect exists.
- Living Formation Fortress remains unsupported: a mobile formation-body combines offense, defense, and Qi upkeep; no transformation or maintained combined stance exists.
- Living Rune Construct remains unsupported: temporary independent sword/shield/scout constructs have no actor, autonomous turn, or construct-lifecycle route.
- Luck - Calamity Sidestep and Luck - Fortune's Nudge remain unsupported: narrative chance interventions have no validated luck modifier or world-outcome selection.
- Mandate Seal Suppression remains unsupported: it requires proximity to/carrying a seal and sustains an area technique-power debuff; neither the proximity gate, area filter, nor channel upkeep exists.
- Marrow Furnace Breath remains unsupported: no temporary body-technique buff or prolonged-use strain state exists.
- Marrow-Mortgage Rite remains unsupported: no lifespan ledger or ability-driven Body Tempering progression exists.
- Mercy Art - Compassionate Strike remains unsupported: a normal strike cannot guarantee minimum nonlethal damage or stabilize the target.
- Mercy Art - Karmic Shield remains unsupported: there is no intent/karma classifier or conditional incoming-hit filter.
- Mercy Art - Pain Absorption remains unsupported: no injury-Qi/pain state or physical-suffering transfer route exists.
- Meridian Fortification remains unsupported: no meridian-status defense exists; generic HP resistance would defend the wrong channel.
- Meridian Interrogation remains unsupported: no authoritative truth/deception signal or information-result channel exists.
- Meridian Tempering remains unsupported: the source requires an unstructured Dao Step insight and converts pain to meridian capacity, but actor state has neither pain nor meridian capacity growth.
- Metal Qi - Ringing Edge Resonance remains unsupported: inventory lacks mutable weapon instances for a persistent edge/parry/reputation effect.
- Mind Blade Severance remains unsupported: Qi silence blocks all Qi techniques, not one specifically selected technique.
- Mirror Image Defense remains unsupported: no decoy actors or attack-target redirection exist.
- Mist Shroud remains unsupported: no area vision, Qi-sensing, sound, or caster-specific visibility fields exist.
- Moon Dagger - Crescent Shadow Slash and Mountain Root Stance code commit `14a080b` are bounded adaptations. AC1-95/96 were RED before implementation and passed; the focused ability/catalog/repository/RPG command passed **114/114**. Coverage is 110 new / 505 unsupported. Moon Dagger is one normal local Qi strike (source bonus 12, Dagger Art, 30 Qi, cooldown 5), omitting the separate physical dagger, second angle, invisibility, and moonlight/darkness scaling. Mountain Root Stance blocks the user's voluntary movement through a locally bounded five-tick rooted state with zero damage reduction; forced displacement and knockdown prevention are not represented. The full suite and typecheck were not rerun for this JS-only slice.
- Overnight Wound Closure remains unsupported: immediate restore cannot preserve the source's overnight stillness or prohibition on mid-fight use.
- Movement Art Petal on the Stream remains unsupported: it evades hits, but the runtime has only post-hit damage mitigation and no dodge/reaction state.
- Movement Art Thousand Li Resolve remains unsupported: no full-day travel stamina, sleep-cycle, or post-run exhaustion state exists.
- Nano Machine Overclock remains unsupported: no 70% core-synchronization ledger, global cooldown override, System shutdown, or consciousness-fragmentation effect exists.
- Nine Rounds of the Forge remains unsupported: no nine-day staged tempering, interruption reset, or ability-driven skill progression exists.
- Ninefold Bell Toll remains unsupported: no nine-hit incoming survival trial or staged completion result exists.
- Ox-Bone Endurance March and Ox-Stone Carry remain unsupported: no burden/load capacity or travel-endurance checks exist.
- Pack Array Deployment and Pack Command Formation remain unsupported: no beast companion/bond graph, group targets, or mobile formation membership exists.
- Painting Art - Captured Moment and Painting Art - Landscape That Breathes remain unsupported: no mutable artwork item, stored memory, or persistent image/Dao behavior exists.
- Painting Soul Capture remains unsupported: no soul/attribute-debuff effect or item-targeted Qi binding exists.
- Parting Cup remains unsupported: no companion-bond ledger or departure-triggered permanent resolve progression exists.
- Phantom Trace remains unsupported: it combines positional misdirection, an independently intercepting decoy, and a blind-side strike; the runtime cannot represent the combined effect.
- Pill Fire Ninefold Refinement remains unsupported: no mutable pill batch, cauldron, hours-long interruption-sensitive process, or grade upgrade exists.
- Pill Throw Detonation code commit `8ab1706` maps one normal local Qi strike (source bonus 5, Alchemy mastery, 10 Qi, cooldown 2); blast radius, multi-target damage, pill-grade scaling, and inventory consumption are omitted. AC1-98 was RED before the mapping and passes; the focused catalog/repository/RPG command passed **115/115** (98 + 4 + 13). Coverage is 111 new / 504 unsupported; full suite and typecheck were not rerun for this JS-only slice.
- Pipa Barrage remains unsupported: it destroys Qi barriers/defensive formations by repeated resonance targeting, but no generic barrier/formation target or multi-note sequence exists.
- Plum Blossom Fifth Form Spring Returns remains unsupported: it needs force stored from earlier Winter Endurance deflections and a preceding-form state gate.
- Plum Blossom Final Form One Hundred Petals Fall and Plum Blossom Third Form Falling Petal remain unsupported: their independent multi-cut/petal hits cannot be represented by one strike.
- Poison Dagger - Venom Fang Strike, Poison Dao - Thousand Venoms Requiem, Poison Mist Cloud, and Poison Palm remain unsupported: there is no poison/Qi-corruption status, cultivation erosion, meridian inflammation, or persistent area miasma channel.
- Presence Suppression and Presence Suppression Field remain unsupported: no visibility/perception state or ally-wide presence field exists.
- Pressure Point Strike remains unsupported: no body-region targeting or meridian disable status exists.
- Puppet Craft - Combat String Mastery and Puppet Craft - Hundred-Puppet Theater remain unsupported: no autonomous puppet actors, independent actions, or concealment state exists.
- Qi Alchemy - Crisis Pill remains unsupported: ability execution cannot create an item or restore Qi; the fixed pill recipe does not model instant synthesis.
- Qi Alchemy - Divine Qi Extraction remains unsupported: no material extraction, temporary divine-Qi infusion, or formation-stability state exists.
- Qi Alchemy - Meridian Purification remains unsupported: divine/demonic meridian contamination is not represented.
- Qi Bloodline Ignition remains unsupported: no bloodline/form state or exhaustion modifier exists.
- Qi Body Surge remains unsupported: no temporary all-output/realm buff or meridian strain state exists.
- Qi Combustion remains unsupported: source damage scales with variable Qi sacrifice, while abilities use fixed costs and cannot validate a chosen Qi-to-force conversion.
- Qi Decoy remains unsupported: no false-signature perception bait or enemy target redirection exists.
- Qi Domain Expansion remains unsupported: no area membership, faction affiliation, technique-power debuff, or ally Qi-cost multiplier exists.
- Qi Purification Flame remains unsupported: there is no poison/corruption cleanse, formation destruction, or Qi-defense-specific interaction.
- Qi Sense Expansion remains unsupported: no distant perception-result channel or sustained Qi upkeep exists.
- Qi Siphon Field remains unsupported: no non-damaging area drain/transfer over a mixed ally/enemy group exists.
- Qi Soil Reading remains unsupported: no authoritative soil/root/contamination/underground-threat data exists.
- Qi Ink Binding code commit `223e07e` maps one local movement bind with 2 Qi drain per tick for a local three-tick duration (Formation Mastery 10, 25 Qi, source bonus 8, cooldown 5). AC1-99 was RED before implementation and passes; the focused catalog/repository/RPG command passed **116/116** (99 + 4 + 13). Coverage is 112 new / 503 unsupported. The duration/drain are local bounds; struggle scaling and multi-target chains are omitted. Full suite and typecheck were not rerun for this JS-only slice.
- Qi Purification Flame remains unsupported: poison/corruption cleanse, weak-formation destruction, and Qi-defense filtering have no corresponding condition or target route.
- Qi Sense Expansion remains unsupported: no distant perception result or ongoing Qi upkeep exists.
- Qi Siphon Field remains unsupported: no non-damaging area drain/transfer across all nearby allies and enemies exists.
- Qi Soil Reading remains unsupported: no authoritative soil/root/contamination/underground-threat data is available.
- Qi Weapon Infusion remains unsupported: no mutable weapon instance or persistent element-infusion lifecycle exists.
- Qi-Disrupting Jest remains unsupported: there is no next-technique cost modifier or mental/focus condition.
- Quick Fortification remains unsupported: no constructed wall/trench, material cost, or persistent cover state exists.
- Recovery Wine Brew remains unsupported: ability effects cannot create inventory or model sustained resource restoration.
- Resonance Cascade and Resonance Performance remain unsupported: there is no linked construct graph, audience response, or mental/emotional condition.
- Resonant Fortune remains unsupported: no authoritative divination/prediction result exists.
- Ribbon Calligraphy Dance remains unsupported: no persistent formation construction or selectable trap/deflect/enhance stance exists.
- Rune of Ignition remains unsupported: no triggerable surface/object trap or variable Qi-investment state exists.
- Runic Weapon Empowerment remains unsupported: inventory has no unique mutable weapon instance for a permanent multi-rune upgrade.
- Saber Art - Cleaving Horizon remains unsupported: a wide multi-opponent arc and burning trail cannot be represented by one local strike.
- Sacred Demon Art First Gate Hunger, Seventh Gate Sovereignty, and Third Gate Laughter remain unsupported: no deprivation scaling, external-law override, temporary power/stress aura, or escalating laughter state exists.
- Sacred Formation Override remains unsupported: no enemy formation ownership or Heaven-Sealing Formation deterioration state exists.
- Sealing Art - Crack Stabilization and Sealing Art - Layered Lock Formation remain unsupported: no seal/crack, keyed lock, or persistent time/blood/phrase gate state exists.
- Seduction - Distracting Presence, Seduction - Heart's Desire, and Seduction - Qi Charm remain unsupported: no concentration, formation-awareness, motive, receptiveness, or suspicion state exists.
- Sensory Art Listening Stone remains unsupported: no validated terrain-vibration/sound information result exists.
- Shadow Doppelganger, Shadow Escape, and Shadow Slip remain unsupported: no autonomous copy, attack-triggered evasion, or tactical shadow-teleport state exists.
- Shaolin Echoing Palm Sutra remains unsupported: no queued three-impact sequence or Qi cycle-point disruption exists.
- Shaolin Vajra Rebirth remains unsupported: no death-triggered one-use rebirth or permanent attribute loss exists.
- Sheng Harmonic Network remains unsupported: no group/ally graph or shared-damage reducer exists.
- Shield Art - Aegis of the Ten Thousand remains unsupported: wards are self-only and there is no rank-wide protection/morale state.
- Shield-Spear Combination remains unsupported: no staged shield-bash/spear hit, stagger, or formation follow-up exists.
- Siege Engineering - Counterweight Mastery and Siege Engineering - Wall-Breaker Doctrine remain unsupported: no validated siege-physics/structural-analysis result exists.
- Siege Volley remains unsupported: no siege engine, Qi-artillery ammunition, or structure target exists.
- Silence Bow - Muted Death Arrow code commit `619be9b` maps one normal local Qi strike (source bonus 10, Bow Art mastery, 30 Qi, cooldown 5); silent flight/impact and area hush are omitted. AC1-100 was RED before implementation and passes; the focused catalog/repository/RPG command passed **117/117** (100 + 4 + 13). Coverage is 113 new / 502 unsupported; full suite and typecheck were not rerun for this JS-only slice.
- Silver Marrow Cleansing Rite remains unsupported: no full-night mineral bath/body-tempering process, ingredient state, or week-long joint condition exists.
- Sinew Locking Grip remains unsupported: there is no grapple/grip target or pry/throw contest state.
- Smuggler's Instinct remains unsupported: there is no authoritative signal for being watched, followed, or ambushed.
- Soil Revival remains unsupported: no soil Qi-density state or delayed terrain restoration/destabilization reducer exists.
- Soul Contract - Binding Terms and Soul Contract - Penalty Extraction remain unsupported: no consent/contract/terms ledger or breach-triggered resource penalty exists.
- Soul Cultivation - Memory Reading remains unsupported: no item/location-bound soul-memory evidence exists.
- Soul Dao - Spirit Severing Strike remains unsupported: no nonlethal soul/body separation state exists.
- Soul Devour and Soul Devouring Maw remain unsupported: no soul-energy consumption, weakened-soul gate, area resource transfer, or self-consumption fallback exists.
- Soul Fragment Transfer remains unsupported: no puppet actor or soul-fragment strain state exists.
- Soul Imbuement remains unsupported: inventory has no mutable item instance or reactive awareness behavior.
- Soul Meld Synchronization remains unsupported: no tamer/beast bond consent, merged form, shared Qi, or joint exhaustion state exists.
- Soul Qi - Second Mind Partition and Soul Qi - Soulfire Lantern remain unsupported: there is no autonomous concurrent task or authoritative spirit/possession/soul perception result.
- Soul Qi - Spirit Flame Ignition remains unsupported: no spirit/possession actor class or selective damage channel exists.
- Soul Sever, Soul Sovereign Domain, Soul Strike, and Soul Whisper remain unsupported: no consciousness injury, mind-plane domain, mental bypass damage, or suggestion state exists.
- Soul Thread Puppetry remains unsupported: no puppet actor, independent turn, or soul/control transfer exists.
- Spear Art - Dragon God Descends remains unsupported: it homes, pierces barriers, and cannot be dodged, while normal strike resolution retains hit/defense checks.
- Spear Art - Earthen Ring Strike remains unsupported: no ground-spike radius, area hazard, or perimeter trigger exists.
- Spear Art - Dragon Lunge, Spear Art - Earthsplitter Thrust, and Spear Art - Meteor Fall code commit `dd7927e` map bounded local Qi strikes. AC1-101–103 were RED before implementation; the focused catalog/repository/RPG command passed **120/120** (103 + 4 + 13). Coverage is 116 new / 499 unsupported. Lunge omits ten-meter travel/line coverage; Earthsplitter omits shockwave, geyser, and terrain fracture; Meteor Fall omits wall penetration, crater, and wide shockwave. Source bonuses, requirements, costs, cooldowns, and Spear Art mastery are retained. Full suite and typecheck were not rerun for this JS-only slice.
- Spear Art - Phoenix Sweep remains unsupported: no 360-degree target set or persistent area fire-ember hazard exists.
- Spear Art - Skyfall remains unsupported: no open-sky gate, crater terrain effect, or guaranteed-kill route exists.
- Spear Art - Thousand Stab Barrage remains unsupported: no multi-thrust sequence or lingering internal damage exists.
- Spear Wall Formation remains unsupported: no three-ally minimum, party membership, group ward, or shared-damage reducer exists.
- Spirit Anchor remains unsupported: no possession/soul-displacement/consciousness attack channel exists.
- Spirit Architecture - Circulation Hall Design, Guardian Housing, and The Standing Teacher remain unsupported: no building geometry, construction ledger, resident spirit, or persistent structural effect exists.
- Spirit Beast Call and Spirit Beast Territory Claim remain unsupported: no summoning/arrival, territory ownership, or group-beast submission/buff state exists.
- Spirit Bloom remains unsupported: no crop-growth clock, plant barrier, ally-on-soil healing, or variable Qi cost exists.
- Spirit Brewing - Insight Wine and Tribulation Liquor remain unsupported: no brew item or comprehension/breakthrough resilience effect exists.
- Spirit Chef's Signature Dish and Spirit Feast remain unsupported: no meal creation, multi-turn preparation, duration buff, group Qi/Vitality recovery, or cultivation-buff channel exists.
- Spirit Fishing - Deepwater Calling, Patient Line, and The Unhooked Catch remain unsupported: no fishing session, water target, intention/patience, or catch/reward ledger exists.
- Spirit Grain Blessing and Spirit Grain Restoration remain unsupported: no grain item consumption/growth, temporary buff, or ability-driven Qi restore exists.
- Spirit Pill Synthesis remains unsupported: no Cauldron/catalyst validation, item creation, or soul-pill effect exists.
- Spirit Possession, Spirit Probe, and Spirit Sense remain unsupported: no body-control transfer or authoritative life/Qi/emotional perception result exists.
- Spirit Seed Barrage remains unsupported: no embedded seed, delayed growth, Qi/Vitality drain, or scaling-over-time effect exists.
- Staff Art - Dragon Tail Sweep remains unsupported: no three-meter area or multi-target wind-blade hit exists.
- Staff Art - Eight Trigram Array remains unsupported: no independent staff-construct actors or hits exist.
- Staff Art - Pillar of Heaven remains unsupported: no area pressure field combining movement restraint and Qi silence exists.
- Staff Art - Yin-Yang Spin remains unsupported: no multi-angle multi-hit sequence exists.
- Stone-Bearing Endurance remains unsupported: no burden capacity or movement-encumbrance check exists.
- Staff Art - Heaven Pillar Strike, Storm Spear - Lightning Lance, Sword Art - Heaven Splitting Strike, and Sword Flash Step code commit `9c61bbb` add bounded local attacks. AC1-104–107 were RED before implementation; the focused catalog/repository/RPG command passed **124/124** (107 + 4 + 13). Coverage is 120 new / 495 unsupported. Source bonuses, gates, costs, cooldowns, and mastery are retained; omitted: sky-reaching staff projection/defense penetration; lightning lance's area thunderclap/deafening/disorientation/arcs; Heaven Splitting's sky pillar/conditional meridian recoil; and Sword Flash Step's dash/initiative benefit. Full suite and typecheck were not rerun for these JS-only mappings.
- Story Made Real, Storytelling Art - Crowd Weaving, and Storytelling Art - The Name Made Larger remain unsupported: no validated arbitrary object creation, audience belief, or canonical face/reputation state exists.
- Suona War Cry remains unsupported: no ally group, fear immunity, or regional sound field exists.
- Survival - Divine Qi Avoidance, Survival - Qi Shelter, and Survival - Terrain Reading remain unsupported: no authoritative hazard/perception result or shelter entity exists.
- Sword Art - Seven Star Descent remains unsupported: no seven-hit sequence or final shockwave exists.
- Sword Domain of Petals remains unsupported: no area cutting domain, safe-caster membership, or step-triggered ground trap exists.
- Sword Intent - Realm of One Cut remains unsupported: normal combat keeps hit rolls and realm protection rather than guaranteed pre-awareness death/time dilation.
- Sword Intent Condensation remains unsupported: no persistent weaponless Qi blade exists.
- Sword Intent Release remains unsupported: no persistent area blade field or domain trap exists.
- Talisman Craft - Double-Layer Script remains unsupported: inventory has no unique mutable talisman or hidden trigger script.
- Talisman Craft - Instant Ward Deployment remains unsupported: its choices are deployable area structures, with no talisman-instance validation or area/structure state.
- Tea Ceremony - Calming Brew, Tea Ceremony Calm, and Tea Ceremony Heart-Settling Pour remain unsupported: no ceremony progress, group condition, Qi deviation, heart-demon, or honesty state exists.
- Terrain Reading - Ambush Sense and Terrain Reading - General's Ground remain unsupported: no validated terrain/ambush/tactical prediction result exists.
- Thorn Whip - Barb Lash remains unsupported: no embedded-thorn status, removal action, or localized Qi-suppression state exists.
- Thousand Li Voice and Thousand Pound Gravity Stance remain unsupported: no distance-aware sound delivery or forced-displacement immunity/ongoing Qi upkeep exists.
- Thousand Strings Unbound and Thousand-Link Storm remain unsupported: no independently acting puppets, multi-action controller, or area target set exists.
- Thousand-Pound Frame Carry remains unsupported: no burden/carry-capacity state exists.
- Thunder Chain Lightning and Thunder Dash remain unsupported: no multi-target chain selection or path hitbox/scorched trail exists.
- Time Hammer - Temporal Ripple Slam, Time Sense - Accelerated Reaction, and Time Sense - Temporal Warning remain unsupported: no temporal status, extra action, or forecast/reaction state exists.
- Torture Art - Pain Harvest remains unsupported: Qi transfer only follows landed damage, with no pain extraction/emotional residue channel.
- Training Clarity Meditation remains unsupported: no training-session or ability-driven curriculum-XP modifier exists.
- Tribulation Absorption remains unsupported: no tribulation event, hazardous absorption outcome, or permanent advancement route exists.
- Twin Soul Resonance remains unsupported: no consensual shared-sense/Qi link or severe-wound break state exists.
- Vajra's Last Mortgage remains unsupported: no lifespan debit or irreversible aging/body-advancement operation exists.
- Vine Binding Field remains unsupported: no area vegetation, multi-target bind/Qi drain, or soil-enrichment reducer exists.
- Vitality Conversion remains unsupported: no ability-driven Qi gain, lifespan, or conversion-injury state exists.
- Void Corruption Spread, Void Qi - Dimensional Anchor, Void Qi - Hollow Step, and Void Qi - Hungry Palm remain unsupported: no meridian corruption/conversion, dimensional weakpoint, invisibility/intangibility, or space-subtraction defense bypass exists.
- Void Qi - Severed Space Prison, Void Slash, and Void Step remain unsupported: no pocket-region containment, persistent Qi/foundation link, or nonlocal movement effect exists.
- Void Walking - Between Worlds, Void Walking - Dimensional Step, Void Walking - Doorway Between Breaths, and Void Walking - Fold-Step Ambush remain unsupported: no dual-plane interaction, teleport, persistent party portal, or positional teleport-strike route exists.
- Void Walking - Pocket Access remains unsupported: inventory has no personal dimensional storage/capacity.
- War Drum Heartbeat remains unsupported: no reaction/attack-speed, ability-driven Qi recovery, or heart-strain modifier exists.
- Water Dao - Tidal Devastation, Water Flow Deflection, and Water Walk Technique remain unsupported: no area displacement/Qi silence, reaction-timed force redirection, or water-surface traversal exists.
- Weighted Frame Drill remains unsupported: no equipment-bound season-long training or delayed body adaptation exists.
- Whip Art - Thousand Lash Domain and Whip Art - Void Rip Crack remain unsupported: no multi-direction area targeting or rift targets for armor/formations/techniques exist.
- Whirlpool Spear - Vortex Pull Thrust remains unsupported: no forced-displacement or pull-resistance contest exists.
- Will Breaker Pressure and Willpower Fortress remain unsupported: no mental/social pressure, honesty, or mental-intrusion condition exists.
- Wind Dao - Severing Calm remains unsupported: no charge-up or variable release-power state exists.
- Wind Qi - Gale Corridor, Wind Qi - Sky-Riding Zephyr Lord, and Wind Rider Gale remain unsupported: no persistent area wind modifier, projectile redirection, flight, or altitude state exists.
- Wind Rider Step remains unsupported: movement has no action-speed or distance-scaling component.
- Wine Qi Circulation remains unsupported: no alcohol condition or ability-driven Qi/speed buff exists.
- Wood Qi - Verdant Sanctuary remains unsupported: no constructed grove, area membership, environmental provisioning, or concealment state exists.
- World-Bearing Carry remains unsupported: no carried-weight state exists.
- Wudang Primordial Unity, Wudang Returning Wave, and Wudang Still Water Heart remain unsupported: no unlimited Qi exchange, reactive force counter, or mind-defense/precognition channel exists.
- Yin-Yang Reversal Strike and Yin-Yang Synchronization remain unsupported: no temporary elemental conversion or consensual shared-Qi state exists.
- Tidal Wave Slash, Whip Art - Thundercrack Lash, and Wind Blade - Zephyr Cut code commit `f087e62` maps one local Qi hit each. AC1-108–110 were RED before implementation; `node --test tests/ability-catalog-v1.test.js tests/ability-catalog-integration.test.js tests/rpg-core-integration.test.js` passed **127/127** (110 + 4 + 13). Coverage is 123 new / 492 unsupported. Omitted: water-proximity scaling/formation clearing; sonic boom/area disorientation/Qi-enabled armor bypass; extended reach/near-undodgeable accuracy/multiple cuts. Full suite and typecheck were not rerun for these JS-only mappings.
- Sorted screening is complete through the final registry entry, Yin-Yang Synchronization. Every unsupported ability effect is now individually named in the handoff screening ledger. Continue only with a different parity domain or after a demonstrated runtime capability gap is implemented.
- Battlefield Dirge remains unsupported: it applies an area debuff to enemy morale/Qi capacity and increases the Qi cost of their techniques, but the effect schema has no morale, hostile Qi-capacity, or technique-cost multiplier state, and an ability cast selects one actor rather than all enemies in range. Qi silence prevents technique use entirely instead of increasing costs. RPG Willpower is player-owned, not a hostile morale channel, so generic silence or Willpower loss would change the source behavior.
- Axe Art - Thundersplit remains unsupported: its source describes a ground-launched line discharge that stuns targets, while the ability resolver targets one local actor and typed status supports only burn/frost. Movement bind and Qi silence do not reproduce stun; a generic lightning HP strike would replace, not preserve, its core behavior.
- Alchemy Sovereign Transformation remains unsupported: its temporary living-cauldron/domain converts poison to medicine, incoming attacks to Qi, and wounds to power. The ability ledger has no transformation/domain state, poison channel, attack-to-resource conversion, or ability-driven Qi-refinement loop; generic restore or strike effects would not preserve its core behavior.
- Apex Beast Transformation remains unsupported: its temporary hybrid merge depends on a bonded beast and grants combined physical capability plus access to the beast's Qi. Canonical actors have no form or bonded-beast state, and ability effects cannot boost attributes, merge Qi pools, or shift realms; generic resistance/strike effects would not model the transformation or validate its prerequisite.
- Appraisal - Curse Disclosure remains unsupported: it reveals concealed item clauses, bound spirits, dormant curses, and ownership seals, but ability execution accepts actor targets, while the compiled item catalog contains only public metadata and structured bonuses with no concealed-property/curse ledger. Player-authored `SOURCE_RECORD_OBSERVATION` notes do not inspect or reveal item state and cannot serve as authoritative appraisal results.
- Appraisal - Provenance Reading remains unsupported: starting-item provenance exists only in a planning result, campaign inventory is name-to-count, and shop records cover purchases rather than item-instance custody (the compact ledger keeps aggregate counts). No record captures wear/Qi residue, forge/style history, gifts, resale, or taking items from the dead; quest-linked unverified notes have no item ID and ability casts cannot target items. Combining these sources would fabricate item history.
- Appraisal - True Grade Sight remains unsupported as an executable effect: known catalog items expose static `tier` metadata, but ability execution has no item-targeted query, inventory has no item instances, and material quality, Qi conductivity, and counterfeit-grade state are not structured. Reusing the metadata display is not an ability cast and cannot detect a falsified grade.
- Architecture - Flaw and Load Sight remains unsupported: area topology records named rooms and adjacency, not beams, load paths, wall thickness, renovations, or structural damage. `EXPEDITION_SURVEY` only records a location/area survey count and explicitly infers no secret or authored result; the ability resolver targets actors. There is no structural finding to return without inventing the source ability's deductions.
- Architecture - Fortress Doctrine remains unsupported: it describes persistent construction decisions for walls, killing corridors, manors, and siege camps, while runtime state has no construction ledger, structure target, materials/costs, defensive geometry, or fort-integrity reducer. The bounded `Frontier Siege` local-work flow records a formation drill and gate inspection but explicitly does not improve the actual fort; mapping it as that drill or a temporary actor ward would not deliver the source effect.
- Array War Deployment remains unsupported: the source deploys one battlefield formation to strengthen allies and weaken enemies inside its boundary. Ability effects resolve against self, one enemy, or one living target, combat-area matching requires exact location/area equality, and actors lack ally/enemy affiliation or formation-membership state. The existing Mount Hua array assessment and frontier drill are fixed quest receipts rather than reusable combat formations; a single-target effect or self ward would omit the defining area and opposing-side behavior.
- Artifact Crafting - Awakening Ritual remains unsupported: the source permanently awakens a particular tier-4 artifact into a semi-sentient item with service/refusal/memory behavior after days of Qi investment and naming rites. Item catalog entries expose static metadata and bonuses, source inventory stores aggregate item-name quantities rather than unique instances, and there is no artifact-awakening or sentience state; ability casts target actors. RPG's existing awakening ledger records a character's transition from Uncultivated to Qi Condensation, not item awakening. A generic ability cost or bonus cannot encode this persistent item transformation.
- Artifact Crafting - Spirit Socket Fitting remains unsupported: it permanently installs a spirit stone, beast core, or captured-Qi essence into one finished artifact and changes that item's nature, but catalog items are immutable metadata/bonuses, inventory is aggregated by item name, and runtime has no item-instance targeting, compatible socket/component state, or persistent item-upgrade ledger. Ability casts target actors. Creator-authored custom-item bonuses are not validated socket fitting and do not represent consuming a compatible component.
- Avatar of the Sealed remains unsupported: its deity speaks and acts through the user, divine power depends on connection strength, and each manifestation persistently strengthens the channel while weakening the seal. Runtime has no deity actor, possession/manifestation state, connection metric, or channel/seal ledger. `sourcePower` only enables realm-combat rules, and `Dao Guardian Avatar` is a one-hit protective ward rather than a deity manifestation. A generic strike/ward cannot preserve divine agency or the persistent consequences.
- Axe Art - Earthquake Cleave remains unsupported: its ground-transmitted horizontal sweep destabilizes footing and Qi rhythm for multiple targets across a wide area. Ability execution selects one actor; no area-membership, balance, or Qi-rhythm state exists. Single-target bind/silence are not equivalent to area footing disruption, while a direct HP strike would omit the defining control behavior.
- Banquet of the Ascendant Chef remains unsupported: it needs five-turn rare-ingredient meal preparation and bundles sustained buffs, accelerated Qi recovery, elemental resistance, and Willpower stabilization through a rest cycle. The only production recipe is an Alchemy Healing Qi Pill; consumables support three pills and no cooked meal. Existing full rest uses fixed HP/Qi recovery and RPG-owned Willpower settlement, with no meal-duration buff or elemental-filtered defense, so a rest or pill would not represent the dish.
- Beast Bond Shared Vitality code commit `2e68760` has been pushed to `origin/multihog-jianghu`. It maps tamer-to-recipient wound healing to one living-target HP restore (local cap 12) while paying its source 30 Vitality cost. Bond validation and reciprocal beast-to-tamer transfer are omitted. AC1-76 passed 76/76; RPG/catalog integration passed 17/17.
- Beast Bond Shared Vitality was selected because actor HP serves as Vitality and the existing restore effect can heal one local living target; the engine has no bond graph or reciprocal two-way transfer.
- The current Flowing Water Cut mapping is a bounded offensive slice; it does not change the prior defensive-candidate screening result or claim sustained defense erosion.

### Continuing gates and worktree care

- This feature-level progress does not resolve the original release gates for license/provenance or supported-host evidence. Keep those gates visible before any combined-product distribution or host-compatibility claim.
- Check `git status --short --branch` at each fresh session. The checkout may contain unrelated user modifications; preserve them and stage only the exact files owned by the current slice.
- After each bounded code slice, update the canonical handoff with code/test commit IDs, commands, results, limitations, and the next action; push code and handoff only after reviewing the staged diff.
- The original `gh auth status` observation above is historical. Git remote push capability must be checked through the current configured remote; do not infer current Git push access from that old CLI observation.
- **2026-12-03 — non-ability gameplay slice:** code commit `59d34c4` and handoff/roadmap commit `4e52dcf` are pushed. The code adds `The Secluded Path` as a ninth opt-in journey chapter. Source objective IDs are preserved; a validated post-acceptance cave entry and same-cave depth-3+ successful emergence supply the evidence, with no script execution or duplicate reward. Journey/RPG tests passed 40/40 and public-world tests other than WORLD-01 passed 10/10. The browser test is authored but could not run because Python Playwright is missing; `npm.cmd run typecheck` could not run because `tsc` is missing. A full world test invocation reported `WORLD_EXPEDITION_COMPILED_NETWORK_DRIFT` for WORLD-01, with the other ten tests passing; generated map data was not edited. Full-suite verification remains outstanding. See the canonical handoff for exact commands and next work.
- **2026-12-04 — Sealed Heaven quest audit:** `plans/jianghu-sealed-heaven-quest-audit.md` inventories 188 hidden quests and all 391 objective IDs from JSON-only source parsing. The crosswalk distinguishes real event/reducer evidence from opt-in preparation, player attestation, condition-type indexes, and questgiver leads: 80 source titles have an exact current reference and 108 do not. No new quest was selected because the screened candidates do not have faithful command-backed evidence for every source objective; in particular, `First Deployment` lacks its specific drill and deployment-event evidence. The audit generator is `scripts/build_sealed_heaven_quest_audit.mjs`. Focused quest/progression verification had 142 passing and two catalog-builder failures (`QR-01`, `TQ-01`) caused by expected LF byte hashes versus this Windows checkout's CRLF working copy; the normalized file matches the committed blob. Report, generator, and documentation commit `e5183e8` were pushed to `origin/multihog-jianghu`. See the handoff for exact counts, candidate exclusions, and remaining gates.
- **2026-12-04 — First Deployment bounded event:** an opt-in chapter now preserves `finish_the_drill` and `hold_or_break`, with named Jin drills, a command-backed local coordinated-beast/corruption deployment, a formation break, a consequential tactical choice, aftermath, judgment, and final path. Local rules are explicit and not claimed as source balance: four nonpersistent squad members, 2 HP to hold, then 4 HP / 2 casualties for orders or 8 HP / 1 casualty for independent action. Beasts are not targetable actors; no physical insignia, faction membership, or reward is created. Code commit `efa365e` and handoff/roadmap commit `537e509` are pushed. Focused journey tests passed 13/13 and the downstream reducer/RPG/repository command passed 74/74, including semantic replay, v1/v2 import, and fork coverage. The audit at that slice was 188/391 with J=10 and M=8, 80 exact title references, and 108 unmapped titles. Browser verification is blocked by missing Python Playwright; typecheck is blocked by missing `tsc`; full-suite verification was not run. See the canonical handoff for exact commands and limits.
- **2026-12-04 — Spirit Farming: The Fading Soil bounded chapter:** code/test commit `4e478dc` adds an eleventh opt-in journey chapter preserving `trace_the_soil` and `secure_a_response`. It requires a post-acceptance Grain Master Bo-Ri meeting, a Depleted Zone trace of the source-described 15% decade-long decline, an Irrigation Hub channel/formation study, then one committed sustainable-farming or direct-vein local policy choice. No basin-wide yields, soil recovery, vein/seal changes, or downstream famine outcome is simulated. The focused downstream command passed 77/77 and the reducer suite covers replay, repository verification, v1/v2 import, fork isolation, invalid/forged evidence, both responses, and unchanged assets. The generated audit asserts 188 quests / 391 objectives and reports J=11, 81 exact title references, and 107 unmapped titles. Python Playwright and `tsc` are unavailable; full-suite/native-host/live-provider checks were not run. Audit/generator and handoff/roadmap documentation updates accompany the code slice; see the canonical handoff for command details and limits.
