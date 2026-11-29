# M3.5 — NPC Public Intelligence, Local Intent Hints & Nonbinding Trade Offers

**Build:** `0.12.0-alpha.14` · **Default:** Balanced RPG · **Status:** local implementation and test milestone, not native-host acceptance.

## Authority and source of truth

- `worldpack/New World.json` remains unmodified (SHA-256: `c5990bafbc0f76fedc5594219d5c7dbe612f011f4d07cecb6d9e16b45b6e0072`). Public identities, roles, region/area locations and faction presence derive from its generated indexes. No hiddenInfo or unknown NPC enters the public-only M3.5 runtime.
- `worldPulse` is an **engine simulation** based on public authored presence, not a first-hand NPC observation or a new canonical historical event. A `SHARE_PUBLIC_REPORT` carries the complete original pulse record; it is an explicitly **unverified player report**. The receiving NPC's thoughts, beliefs, truthfulness, and actual dialogue remain **unknown**.
- `NEGOTIATE_TRADE` creates a **nonbinding player offer** compared with the starter ruleset `shop` price. This is not a merchant's spoken quote, acceptance, currency transfer, item exchange, membership, faction allegiance, or canonical market price. Those mechanics require a separate acceptance protocol.

## New commands and prerequisites

### `SHARE_PUBLIC_REPORT`

```json
{"commandId":"share_01","campaignId":"campaign_123","branchId":"branch-main","expectedRevision":2,"actorId":"pc_001","origin":"manual-ui","kind":"SHARE_PUBLIC_REPORT","payload":{"name":"Ferry Captain Yoon","pulseId":"pulse-32-f"}}
```

Prerequisites: source-verified public NPC; previously completed explicit `MEET_NPC`; current location + area matches current simulated NPC position; exactly one source-matched pulse from `localWorldPulse(state, 1)`; no prior sharing of the same pulse to the same NPC. Ineligible actions **do not consume time and produce zero events**. On success, the kernel advances one tick and writes `informationEvidence` atomically. GM JSON/prepass is not authorized to issue the command.

**Propagation:** after each successful tick-advancing command, if a report exists and two **previously met** NPCs are simultaneously co-located in the player's current area, at most **one** old report may be relayed. Sender must have had the report for at least **two ticks**, and recipient must not already hold it. This is labeled `SIMULATED_LOCAL_RELAY`, not proven NPC speech. It is *not* real-time communication across regions, works without LLM or network, and performs no loop proportional to a large time skip. An NPC out of local scope receives no report. The lack of a world-wide road graph deliberately prohibits cross-location broadcasts.

### `NEGOTIATE_TRADE`

```json
{"commandId":"offer_01","campaignId":"campaign_123","branchId":"branch-main","expectedRevision":4,"actorId":"pc_001","origin":"manual-ui","kind":"NEGOTIATE_TRADE","payload":{"name":"Noh Su-Ah","itemId":"training_herb","quantity":1,"offer":15}}
```

Prerequisites: public merchant/trader/alchemist/craftsman/caravan-master role, same currently simulated area, explicit prior meeting, last social response `trade → WILL_DISCUSS`, source-listed starter shop item priced in Spirit Stones, quantity 1–10, offered stones 1–3000 **and actually available** in the player's wallet, minimum four-tick cooldown per NPC. Success advances one tick and records `BELOW_REFERENCE` or `AT_OR_ABOVE_REFERENCE`; wallet, inventory, NPC emotions and faction state **do not change**. No automatic transaction is implied, and no dynamic NPC price is invented. The GM proposal whitelist excludes this command.

## Persistent state, efficiency & privacy

- `informationEvidence`: version 1; hashes of public index/map; at most **8 reports** with up to **12 recipients each**, and at most **24 recent transfer receipts**. Exact pulse fields and known public NPC names are validated, with stable chronological, tick-bound records. Older reports are pruned without altering immutable kernel events.
- `negotiationEvidence`: version 1; source-index hash; up to **64 contacts**, at most **12 recent offers**, with no more than **255 offers per contact**. Prices/status are revalidated against the current ruleset (which is already hash-pinned). Unknown keys, malformed records, fictitious prices and forged acceptance labels are rejected.
- Earlier save states without these optional sections are accepted, and they gain empty valid sections on the next **successful command of any kind**; a failed command remains atomic and makes no migration writes.
- `localNPCIntents(state, {limit})` returns at most four public-only hints: `MAY_DISCUSS_REPORTED_PRESENCE`, `OPEN_TO_PREVIOUS_TOPIC` or `CONTINUES_ROUTINE`. Hints have no autonomous character control. `localNewsEvidence` and `localTradeOffers` return bounded recent co-located hints.
- All UI strings use native text nodes (`textContent`, `Option`), not HTML interpolation. In the narrator, M3.5 hints are **disabled by default**, sanitized and inserted only when they fit the existing fixed UTF-8 byte/token proxy budget (240/360/600).

## Acceptance checks and limits

| Gate | Observable test |
|---|---|
| Source provenance | 18 new NI tests including original event matching, local visibility, privacy, replay and restricted propagation |
| Trading policy | 15 NG tests including meeting, trade discussion, role/funds, limits, cooldown, no wallet mutation and branch fork |
| Regression | 296/296 Node tests and 10,000-command stress through `npm run verify` |
| UI | Chromium inline source extension (mock host) 390px and 1280px, both independent M3.5 screens and earlier GM/social panels |
| Native TauriTavern | NOT RUN |
| Lightpanda executable/CDP | NOT RUN |
| Real LLM/token billing | NOT RUN |

**Future:** NPC fact/belief distinction with source-specific channels, explicit counterparty acceptance and contract settlement (not derived from player proposals), actual travel paths and news propagation between locations, longer-term NPC goal scheduling, and native host acceptance. The present system is deliberately a conservative, deterministic foundation.
