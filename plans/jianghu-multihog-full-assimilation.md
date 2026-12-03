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

**Updated:** 2026-12-03

This addendum supersedes only the workspace and execution-state snapshot above. Preserve the original roadmap phases, assumptions, and release gates as historical planning context.

### Active integration target

- Work is proceeding in this existing repository on branch `multihog-jianghu`; the original proposal to build in `/home/smiley/projek/Jianghu-Multihog` is no longer the active target. Do not copy or merge into that proposed sibling workspace.
- Multihog remains the SillyTavern runtime. Selected Jianghu gameplay is being adapted into the existing Jianghu Engine; validated commands, event journal, repository, and deterministic replay remain the sole authority for gameplay state.
- The current status and next bounded work item live in [`jianghu-sealed-heaven-handoff.md`](jianghu-sealed-heaven-handoff.md). Fresh-session guidance lives in [`../AGENTS.md`](../AGENTS.md); `README.md` links both.
- The supplied world catalog matches `worldpack/New World.json` at SHA-256 `c5990bafbc0f76fedc5594219d5c7dbe612f011f4d07cecb6d9e16b45b6e0072`; no importer is needed. Parse world files as data and never execute source JavaScript or inline trigger scripts.

### Implemented status and evidence

- Ability catalog coverage: 96 bounded mappings +17 legacy /519 unsupported out of 632 source abilities. These are explicit bounded adaptations, not full source parity.
- Latest remote deliveries: Beast Riding - Spirit Charge `9ac981e`; Beast Riding - Aerial Dodge `e4dd41c`; Beast Bond Strike `ad08265`.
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
- Blight Reversal is the next sorted unmapped catalog candidate to screen against the runtime.
- Basic Formation Trap remains unsupported: its deployed trap should trigger only when stepped on, then bind, create minor illusions, or drain Qi. Ability execution immediately targets one selected actor; bind (including optional Qi drain) takes effect on cast, and `MOVE_AREA` has no trap entity or step-trigger event. There is no illusion status either. An immediate bind would omit the defining delayed, position-dependent activation.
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
