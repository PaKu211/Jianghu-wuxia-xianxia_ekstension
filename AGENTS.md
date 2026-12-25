# Fresh-session agent entrypoint

This repository has no verified lifecycle hook that loads project instructions in every harness. Do not claim this file is automatically injected. In a new session, open it explicitly (the README links here) or follow the host's verified startup mechanism.

## Canonical project documents

- [`plans/jianghu-sealed-heaven-handoff.md`](plans/jianghu-sealed-heaven-handoff.md) — canonical current implementation status, verification evidence, blockers, and next bounded slice.
- [`plans/jianghu-multihog-full-assimilation.md`](plans/jianghu-multihog-full-assimilation.md) — broad roadmap. Read its **Current Status Addendum** before interpreting the original planning-only snapshot; preserve the historical roadmap and release gates.
- [`README.md`](README.md) — release history and navigation, not the live status ledger.

## Start each session

1. Run `git status --short --branch` before editing. Preserve every pre-existing modified or untracked path; never use blanket restore/reset or broad staging.
2. Read the handoff, then the roadmap's current-status addendum. Read other docs/source only as needed for the next slice.
3. Use CodeGraph before searching or changing source code. Markdown may not be indexed; use the file tools for documentation.
4. For a code slice, reproduce the behavior with a focused test first, then implement the smallest faithful change and run focused plus downstream integration checks. Record exact commands/results and limitations in the handoff.
5. Stage explicit paths you own. Do not stage unrelated user changes. Review `git diff --cached --check` and the staged file list before committing or pushing.

## Integration and data boundaries

- Multihog remains the SillyTavern runtime; adapt selected Jianghu gameplay into the existing Jianghu Engine rather than replacing its runtime.
- Validated commands, event journal, repository, and deterministic replay remain the sole gameplay-state authority. Model output, memos, and source catalogs never write canonical state directly.
- Treat supplied world files as data. Parse `worldpack/New World.json` as JSON only; never evaluate or execute source JavaScript or inline trigger scripts.
- Add an ability mapping only when its central behavior is faithfully supported by the existing effect runtime. State local balance choices and explicitly omit unsupported mechanics; do not imply full source parity.
- Update the canonical handoff after each delivered slice. Keep the roadmap's dated addendum current without deleting its historical plan, and push only reviewed, explicitly staged work.
