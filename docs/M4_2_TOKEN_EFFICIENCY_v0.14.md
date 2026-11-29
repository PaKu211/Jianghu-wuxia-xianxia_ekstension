# M4.2 — Ultra/Lean/Balanced Demand-Gated Narrator Context

## Source and trust boundary
- Source: `worldpack/New World.json` unchanged; public text can only come from the `context-index.json` allowlisted categories. Never query `hiddenInfo` or GM PRIVATE.
- The deterministic engine remains the single authority for state, dice, economy, NPC positions, social response decisions and event journal.
- The narrator context is **read-only** and does not call any model. It does not execute commands or modify repositories.
- Existing host `generate_interceptor` is guarded by opt-in, revision/chat verification and source-proof check. Model-driven GM command proposal remains separate and requires review/confirm.

## Profiles
| Profile | Policy | Ceiling defaults |
|---|---|---|
| Ultra (default selection) | Intro/movement and explicit research load lore; routine turns omit repeated geography and optional money/stock; history only for explicit recall requests | 180 estimated units |
| Lean | Same demand-gated lore with up to 3 excerpts and fuller economy; social and memory still gated | 240 estimated units |
| Balanced | Preserve v0.13 ambient/lore assembly for compatibility, including local/region anchoring | 360 estimated units |

The interceptor itself is OFF until the user enables it. Context ceilings are UTF-8 byte proxies (`ceil(bytes/3)`). They are not provider tokenizer counts. Essential state and committed outcome never silently disappear: impossible budgets return `overBudget` and a `minimumBudget` signal. Scene descriptions use source excerpts, not invented roads, actions or NPC consent.

## Verified optimizations
1. `shouldRetrieveLore` avoids loading the large public index for repetitive mechanical turns and ordinary small talk; it activates for opening, location arrival and explicit source-lookup/scene intents.
2. `shouldRecallMemories` bypasses episodic storage/history IPC unless the player asks to remember earlier events. Balanced remains backward-compatible.
3. `compactBase` carries the minimum necessary PC state plus economy/inventory only when those facts are relevant (or at scene initialization).
4. `shortReceipt` carries the latest committed engine resolution as past history; it does not authorize redoing it.
5. `requestGMProposal` first attempts exact **whole-string** Indonesian/English command parsing. It produces zero model requests for complete recognized commands; ambiguous prose cannot be guessed into a commit.
6. Profile selection and ceiling controls are exposed in the actual extension UI. Ultra is preselected; the user may opt into Balanced when comprehensive ambient detail is preferred.

## Measurements
`docs/M4_2_PROMPT_BENCHMARK.json` includes full 12-scenario row data, comparing **the same engine state, query, public index and 240-unit ceiling** for v0.13 legacy vs new Ultra. Aggregate **8,505 bytes → 4,954 bytes (−41.75%)**. WAIT **714 → 261 bytes (−63.45%)**. Opening scene **711 → 689 bytes**, because location and region are deliberately preserved. This is not a controlled output-quality test, actual tokenizer measurement or measured reduction in API bills. Nor is this a measurement of the entire SillyTavern prompt history.

## Hard-test evidence
- `npm run verify`: 342/342 Node.js tests; 10,000 command deterministic replay; worldpack, living index and faction index validation.
- `tests/m4-token-efficiency.test.js`: 27 edge cases including privacy, stale event, budget overflow, location travel, Unicode, replay context, direct GM parser bypass, ambiguity, and abort handling.
- `tests/m4-token-fuzz.test.js`: 420 deterministic adversarial string/budget trials, checking state invariants, authorized receipts, byte guards and delimiter defenses.
- `scripts/smoke_m4_token_inline.py`: source-extension integration (not a static HTML mock), running with mock SillyTavern host in actual headless Chromium at viewport 390px and 1280px. Tests configuration, Ultra/Legacy compatibility, prompt interception and absence of page JS exceptions.
- Legacy Chromium regression tests: atlas, full host GM/rewind, NPC routines, faction economy, social and NPC intelligence. Legacy tests that require all optional ambient cues explicitly select Balanced, rather than turning Ultra into a fake compatibility mode.
- Original world JSON: SHA-256 `c5990bafbc0f76fedc5594219d5c7dbe612f011f4d07cecb6d9e16b45b6e0072` for original upload and worldpack copy.

## Hard limits / next work
- No actual billable-token or model-specific tokenizer measurement (tokenizer not installed). UTF-8 proxy is intentionally not marketed as an API-token ratio.
- No real TauriTavern/WebView Android or Windows acceptance test; mock host only. No executed Lightpanda binary.
- No automatic AI GM calls from chat generation; GM Review continues to be opt-in and source-bound.
- No automatic long-history semantic summarizer or unverified state-delta prompt that assumes an LLM remembers unseen turns.
- Test output generation quality with real API/model and measure provider input tokens when access/consent is available; then tune thresholds against a no-regression story-quality corpus.
