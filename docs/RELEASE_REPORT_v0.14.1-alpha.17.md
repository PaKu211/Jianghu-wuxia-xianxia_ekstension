# Jianghu Engine v0.14.1-alpha.17 — Release gate

**Decision: PASS for local alpha / NOT approved as stable release.**

## Source and scope

- Based on `v0.14.0-alpha.16` without changing world lore or deterministic mechanics.
- New `src/ai/prompt-provenance.js` corrects bypass and deletion caused by untrusted delimiter strings.
- `src/core/prompt.js` uses explicit prompt ownership; `src/index.js` replaces only genuinely owned prompt entries and reads `.mes` as well as `.content` for last user input.
- `src/host/adapters.js` serializes `SillyStorage` metadata writes and refuses stale chat contexts.
- Adds 18 security / concurrency regression tests and full-source browser prompt security smoke.

## Verified gates

| Gate | Result |
|---|---|
| TypeScript checkJs project | PASS |
| Node tests | 361/361 PASS |
| New security and metadata tests | 18/19 PASS |
| 10,000-command stress + deterministic replay | PASS, 0 failed |
| Mock host UI, 390px / 1280px | PASS |
| Forged prompt marker (browser), 390px / 1280px | PASS |
| Atlas, NPC, faction, social, rumor, M4 token, save UI smoke | PASS |
| Unmodified `New World.json` SHA-256 | PASS |
| Native TauriTavern Android / actual SillyTavern host | NOT RUN |
| Actual provider token usage and narrative quality | NOT MEASURED |
| Lightpanda binary | NOT RUN |

No claim is made that the engine is secure against all prompt injection; source text from player/lore may still influence a probabilistic narrator, which cannot write the authoritative state.

## Maturity judgement

**Alpha, not production-mature.** Deterministic state, replay, branch rollback, source-lore gating, manual GM review and local NPC subsystems have meaningful automated test coverage. However, native host integration, full automatic AI GM lifecycle, real model-token accounting, adversarial narrator evaluation, save scalability on Android, and user recovery flows have not met acceptance criteria. See `docs/MATURITY_ASSESSMENT_v0.14.1.md`.
