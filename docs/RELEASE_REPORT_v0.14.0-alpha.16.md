# Jianghu Engine 0.14.0-alpha.16 — Independent Local Acceptance Report

## Final decision: PASS for **local alpha candidate only**

- Source: extracted user-provided `JIANGHU_ENGINE_SOURCE_0.13.0-alpha.15.zip` (validated ZIP CRC) with new M4.2 modifications. Historical sources remain in the Git bundle.
- `npm run typecheck`: PASS.
- `npm test`: 342 passed, 0 failed, 0 cancelled, 0 skipped. Includes 314 baseline tests + 28 new M4.2 tests (27 contracts and one seeded 420-input fuzz test). The existing GM model callback test is explicitly configured to test the non-fast-path legacy mode.
- `npm run test:stress`: 10,000/10,000 deterministic commands; 0 failures; replay hash `b31e68b1642162cfcf52882a99d78f3ba85fdf389cb1cfc4f3ed97a26db5075b`; 20,002 storage keys; approx 52.7s overall and 101.7 MB process RSS in the local test runtime. Performance measurements are environment-dependent.
- `npm run verify`: PASS, including source-lore/area/faction indexes.
- Chromium atlas: 23 checks PASS.
- Chromium mock-host M4.2 on 390px + 1280px: PASS (Ultra default, read-only interpolation, routine lore suppressed, Balanced opt-out behavior, zero page errors).
- Chromium full extension GM/rewind on 390px + 1280px: PASS. The existing browser harness logged harmless Playwright TargetClosed exceptions after closing the test page, but completed all assertions; this is not native host acceptance.
- Chromium NPC, faction, social, intelligence panel: PASS in mock-host viewports 390px and 1280px.
- Source `New World.json`: byte-identical SHA-256 matches original upload.
- Benchmark: exactly measured bytes for 12 controlled synthetic scenarios; side-by-side at 240 proxy units `8,505 → 4,954` (−41.75%); WAIT `714 → 261` (−63.45%). No actual model tokenizer or provider calls.
- Release ZIP CRC/entry integrity and SHA-256: packaged and verified after source commit.

## Findings fixed during review
1. Optional ambient tests assumed every hint appeared under the default profile. These are now explicit Balanced compatibility tests; Ultra uses relevance gating instead of silently reintroducing waste.
2. UI mock-host assertion referenced the former `Last committed` grammar. It now recognizes the read-only `Committed once` compact evidence format.
3. Broad prose initially triggered unnecessary lore retrieval. The final gate now requires scene or explicit information intent; generic chatter does not load the index.
4. Tiny ceilings initially risked being treated as permission to truncate important facts. The new projection returns `overBudget` and `minimumBudget` instead.
5. Explicit model-adapter commands previously invoked a model unnecessarily. The safe full-string parser now resolves them without a call; ambiguous prose still fails closed or consults an optional model once.

## Known non-gates
Native TauriTavern Android/Windows, Lightpanda binary, real model output quality and provider-billed token usage have NOT been verified. Repository GitHub push remains incomplete. The 12 fixture cases do not guarantee savings in all real-world campaigns. This release is **alpha**, not production/stable or independently audited by a third party.
