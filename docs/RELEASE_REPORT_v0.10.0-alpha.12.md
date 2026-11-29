# Jianghu Engine v0.10.0-alpha.12 — Release / Acceptance Report

**Milestone:** M3.3, faction and economy **foundation**, NOT final autonomous faction-politics simulation.

## Implemented

1. Source-derived, deterministic public index of all **35** authored factions with their source `factionType`, and currency `Spirit Stones`. Generated via `scripts/build_faction_index.py` from the original `worldpack/New World.json`. No hidden faction content is included.
2. New player-only `GIFT_SPIRIT_STONES` command, requiring a public NPC in the current location **and area**, verified spendable balance, a human-initiated manual UI event, exact field schema, and an eight-tick faction cooldown. Independent NPC gifts do not imply fictitious faction membership.
3. Replayable, hash-chained economy ledger on purchases and gifts. Maximum **12** recent transactions retained in state, cumulative spent totals preserved; `spirit_stones`/`copper` supported for starter rulesets. No new NPC/faction bank accounts or marketplace prices were invented.
4. Source-authorized faction patronage: an engine-defined support record, not a Face trait, NPC friendship, sect membership, or faction approval. Public/locally relevant records only surface in UI and optional prompt context.
5. Backward compatibility for older v0.9 states without `economyLedger` and `factionPatronage`: both initialize on the **next successful command**, even WAIT, without changing existing wallet or patronage balances.
6. New faction UI panel, localized public NPC recipient chooser, amount validation, expense and patronage history. Default narrator ambient injection remains **off**. No additional AI/LLM requests.
7. Model GM JSON proposal whitelist explicitly remains unchanged: it cannot propose this money-transfer command.

## Local checks (executed)

| Test | Observed result |
|---|---|
| `npm run verify` — typechecking, unit/contract tests, 10,000-command stress, world/lore/index checks | **PASS** |
| Contract suite | **232/232 PASS** (includes 31 new FE tests) |
| 10,000 commands + replay | **PASS**, failures=0, state replay hash matched |
| `scripts/build_faction_index.py --check` | **PASS**, 35 public factions and pinned hash |
| `scripts/smoke_extension_inline.py` mock SillyTavern | **PASS**, viewports 390px and 1280px |
| `scripts/smoke_faction_inline.py` mock SillyTavern | **PASS**, viewports 390px and 1280px, no page errors |
| `scripts/smoke_atlas_browser.py` Chromium | **PASS**, 23 atlas checks |
| Source `New World.json` SHA-256 compared to user upload | **IDENTICAL** (`c5990bafbc0f76fedc5594219d5c7dbe612f011f4d07cecb6d9e16b45b6e0072`) |
| Native TauriTavern Windows/Android | **NOT RUN** |
| Lightpanda binary CDP | **NOT RUN**; runner is present from earlier milestone |
| Real AI API prepass/token billing | **NOT RUN**; M3.3 adds zero LLM calls |

## Known limitations / non-goals

- `FACTION_SUPPORT_CAP=30` and gift thresholds/cooldown are arbitrary, configurable **starter engine rules**, not the original author's values.
- The new command assumes the player has explicitly executed a handover to a locally present NPC when they click the Give button. It does **not** model an NPC's consent, negotiation, reaction, faction loyalty, or a real treasury balance.
- No faction wars, diplomacy, market stock, automatic NPC commerce, long-distance routing, source-authorized town prices, taxation, or autonomous influence gains yet. These require further mechanics and evidence to avoid hallucinating world history.
- The old GM model prepass remains **manual Review → Confirm**. Not integrated into native TauriTavern generation by this milestone.
- No real device acceptance; UI Chromium/host tests are mocked harnesses. Keep alpha label.

## Package

- Extension ZIP for TauriTavern/SillyTavern frontend third-party module installation.
- Source ZIP with unchanged source world JSON, tests, documentation, and tools.
- Lorebook ZIP with separate public/GM-private worldbooks (unchanged from v0.9).
- Git bundle for offline repository reconstruction and SHA-256 checksums.

Next: **M3.4** acceptance/negotiation events and witnessed NPC/faction reactions, followed by **M4** long-campaign performance and native device testing.
