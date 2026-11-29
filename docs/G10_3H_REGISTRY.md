# G10.3H — public registry lazy materialization

Baseline: 0.37.12-alpha.53. Candidate: 0.37.13-alpha.54.

- `gameModes`, `premadeCharacters`, `traitCategories`, and `traits` are lazy synchronous getters; the first access replaces the getter with an enumerable writable property. No network requests, no async reducer dependencies, no data removals. The generated counts no longer enumerate the deferred sections. All other sections remain eager.
- Public registry schema is annotated from the actual generated projection, including two character-level requirements without `variable`. Progression now has typed state/profile boundaries. No runtime dependency or save-schema change.
- Source catalog search stops after the requested number of matches and returns detached clones in historical order. Zero limit returns an empty list. World catalog top-K is unchanged.
- Full canonical registry SHA-256 must remain `fa22572d3d2fec7aae6b455e8be483e107768dd540c33de407ec135b3afd9d68` and the public source hash remains unchanged.
- Benchmarks: `node --expose-gc scripts/benchmark_registry.mjs [source-root]` in independent processes. Incremental heap measures imported kernel and source registry, not browser/native total RSS. Full materialization retains almost the same heap as baseline; the first lazy access has a cost. The generated JS file still downloads as a whole. Lazy getters are not ordinary data descriptors until accessed; mutation of the registry is not a supported gameplay operation.
- Acceptance: focused tests, full regression, type gate including three new negative cases, Chromium source profile attach with real trait and skill, short integrated campaign, world generators and ZIP integrity. Whole-project strict and native gate remain open.
