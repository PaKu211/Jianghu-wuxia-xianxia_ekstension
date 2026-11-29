# Jianghu Engine 0.43.0-alpha.1 — Quest Studio

This implementation builds on the complete `0.42.0-alpha.1` development source. It does not rewrite Sealed Heaven world lore, claim source quests completed, or make model output authoritative.

## Play

In **Creator Tools → Quest Studio**, enter a slug ID, title, description, target, count, and optional reward. The editor supports one objective per draft; the player-authorized V4 JSON proposal supports up to three consecutive objectives. Save the definition, start it, then perform actual gameplay. A subsequent game command can progress **one objective unit** only. Claim after all objectives are complete; the Spirit Stones award is exact and once-only.

- `visit` — travel to a named public location via a valid travel command.
- `training` — perform a supported source skill training session, not simply add a skill through Creator Tools.
- `meeting` — meet an authored public NPC in the right location.
- `survey` — survey a public location via `WORLD_EXPEDITION_SURVEY`.

One quest has 1–3 objectives, each count 1–5; max 32 definitions per campaign. A reward is 0–10,000 Spirit Stones. These are intentionally **player-created, noncanonical rewards**. Original quests retain their own evidence and eligibility.

## AI proposals and safe authority

In the Creator panel, set agent to Review or Auto. An AI can propose only `CREATOR_QUEST_DEFINE`, not acceptance or claims. All suggestions run through the same exact schema, public-target checks, authoritative dry-run and event-replay systems. AI cannot self-enable permissions. Prompt user/quest text is untrusted and escaped in narrator context. An active quest appears in bounded **read-only** narrator data, never as free state authority.

Example JSON proposal:

```json
{"version":4,"action":{"kind":"CREATOR_QUEST_DEFINE","payload":{"questId":"practice-dao","title":"Practice the Dao","description":"Train with patience.","objectives":[{"type":"training","target":"Qi Circulation","count":2}],"rewardStones":7}}}
```

## Genuine live AI test (requires a real provider)

The source includes a reproducible runner for the host-compatible `generateRaw` model API. It sends requests to an actual OpenAI-compatible chat-completions endpoint, then checks the returned JSON proposal, an ordinary question, and a forbidden action. **No fake model, static reply or fixture counts as a real inferencing pass**.

```bash
export JIANGHU_AI_BASE_URL=http://127.0.0.1:8080/v1
export JIANGHU_AI_MODEL=qwen2.5-1.5b-instruct
# Optional only if provider requires authentication:
# export JIANGHU_AI_API_KEY=...
node scripts/live_ai_acceptance.mjs
```

For an HTTPS API, use its actual OpenAI-compatible base URL and model identifier. Do not publish API credentials in source, evidence, logs or chat. The runner prints provider calls, parse/stage results, model identity, mutation checks, and pass/fail per test. It deliberately **does not commit** any model proposal. Run actual SillyTavern/TauriTavern host acceptance separately; this is an adapter-level real-provider smoke, not an OS-host certification.

## QA scope and caveats

The clean baseline `0.42` states and V1/V2 save envelopes are identical when Quest Studio is not activated. Added state, objectives, receipts and payouts live in new opt-in campaign journal fields. Replay audits author action evidence. Tested browsers were a standalone Chromium DOM fixture without native host navigation; production host tests must be repeated before stable.

Model weights and a configured provider were not present in this build environment; the real-provider runner returned `LIVE_AI_PROVIDER_NOT_CONFIGURED` and did not run inference. Full Node regression was attempted but exceeded the environment timeout. Passing targeted QA is not a claim that all source RPG features have been implemented.
