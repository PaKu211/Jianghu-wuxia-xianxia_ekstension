# M4.3 — Prompt provenance and host persistence correctness

**Release:** `v0.14.1-alpha.17` | **Gameplay mode:** Balanced RPG | **Context default:** Ultra (opt-in injection remains OFF)  
**Scope:** security/reliability patch, not new autonomously acting NPC mechanics.

## Finding SEC-P0 — spoofed delimiter suppressed narrator state

Pre-patch `src/index.js` skipped injection whenever any incoming message contained the substring `[JIANGHU_STATE_READ_ONLY]`. A user could quote that marker, causing no authoritative state message to reach the model. Pre-patch `src/core/prompt.js` also removed any message with that substring, including legitimate user content and third-party system prompts. This violates both prompt correctness and preservation of host-provided text.

**Repair:** new `src/ai/prompt-provenance.js` tracks only Jianghu-created prompt objects with a module-private `WeakSet`. `discardOwnedNarratorContext` and `injectOwnedNarratorContext` only remove owned messages. The interceptor clears previous owned entries and synchronously replaces them after async safety checks, avoiding repeated injection on the same working array. A malicious user message, pasted external system prompt, or copied lookalike object is **never** accepted as an ownership proof. Legacy helper `appendContext` now preserves all non-owned content and does not mutate the original input array.

**Boundary:** WeakSet ownership is per loaded extension instance and object identity. Clones produced by a host do not inherit the mark; this is deliberate fail-safe behavior. Some host-side object cloning between interceptor calls can cause an extra state message rather than deletion of user/system text. Native host generation behavior still needs direct verification.

## Finding REL-P0 — metadata writes could race

Pre-patch `SillyStorage` wrote to an in-memory namespace and awaited `saveMetadata()`. A concurrent write could interleave with a pending save, and failure restoration of the earlier call could erase a later successful update.

**Repair:** queue metadata writes/deletes per shared `chatMetadata` object using a `WeakMap`. Reads/lists await pending writes. An instance binds to its original chat-ID and metadata object, and fails closed on chat switches; rollback of a failed save only mutates the original object.

**Boundary:** this does not turn SillyTavern `chatMetadata` into a transactional database and does not eliminate whole-metadata serialization overhead. A chat switch *inside* an external host `saveMetadata()` call cannot be made atomic by an extension alone; direct host tests are required.

## Tests executed

- `node --test tests/prompt-provenance.test.js tests/silly-storage-concurrency.test.js`: **19 PASS**.
- `npm run typecheck && npm test`: **361/361 PASS**.
- `JH_STRESS_COUNT=10000 node tests/stress.mjs`: **10,000/10,000 committed**, replay hash `b31e68b1642162cfcf52882a99d78f3ba85fdf389cb1cfc4f3ed97a26db5075b`, **0 failures**. Environment observation: 52.1s, ~100 MB RSS; not a guaranteed device budget.
- `python3 scripts/smoke_prompt_security.py`: **390px and 1280px PASS**, actual extension source via Chromium mock SillyTavern host. Cases: spoofed user/system markers, concurrent interceptor invocation, dedup, disabling injection, `.mes` user messages, no source message mutation.
- `python3 scripts/smoke_extension_inline.py`, `scripts/smoke_atlas_browser.py`, `scripts/smoke_npc_inline.py`, `scripts/smoke_faction_inline.py`, `scripts/smoke_social_inline.py`, `scripts/smoke_intelligence_inline.py`, `scripts/smoke_m4_token_inline.py`, `scripts/smoke_long_campaign_inline.py`: **PASS** on the respective local Chromium/mock fixtures.
- Worldpack `New World.json`: original SHA-256 `c5990bafbc0f76fedc5594219d5c7dbe612f011f4d07cecb6d9e16b45b6e0072` unchanged.

## Follow-up acceptance gates

1. Native TauriTavern Android and SillyTavern: verify actual `generate_interceptor` ordering, message cloning semantics, current chat resolution, swipe/edit callbacks, and persistence under intentional save failures.
2. Host metadata stress: benchmark 100, 1,000, 10,000 revisions and validate responsiveness and backup recovery in native host storage.
3. Measure **provider-specific** prompt and total conversation token usage, and narrative recall quality; bytes/3 remains an estimate only.
4. AI GM automatic proposals: implement genuine host generation API with strict JSON validation and consent/review, rather than treating manual GM Review as automatic.
