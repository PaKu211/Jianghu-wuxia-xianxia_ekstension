# Jianghu Engine M3.3 — Source-Gated Faction Patronage & Economy v0.10.0-alpha.12

**Status:** locally implemented and contract-tested; NOT an accepted native TauriTavern release. **Scope:** bounded player-economic records and witnessed support toward authored factions. Full inter-faction diplomacy, tax/trade routes, prices across the world, autonomous NPC commerce, membership approvals and faction wars remain out of scope.

## Source authority and fidelity

- `worldpack/New World.json`: 35 authored public faction names/types; `itemSettings.currencyName` is **Spirit Stones**. Generated `src/world/faction-index.js` copies **only** public faction name/type and currency name. `scripts/build_faction_index.py --check` detects drift.
- `src/world/living-index.js`: 343 previously indexed public NPC identities, roles, affiliations and known locations; 33 source-authored region–faction presences. `src/world/npc-autonomy.js` determines same-area presence using the existing *simulated*, author-edge-validated local routines.
- **Not authored facts:** `support` points, 8-tick cooldown, thresholds (1–19 stones +1, 20–99 +2, ≥100 +3), 30-point cap, a shopping ledger, and the starter shop prices. They are explicit, replaceable **Jianghu Engine balance rules**, not facts sourced from the author.
- **Not modeled:** faction treasury, territorial control, hostility, alliances, NPC affection, membership, *Face* trait, invented travel network or external market prices.

## Player action: `GIFT_SPIRIT_STONES`

Command example (direct UI only; **not** accepted from model proposals):

```json
{
  "commandId": "gift_unique_01",
  "campaignId": "campaign_x",
  "branchId": "branch-main",
  "expectedRevision": 0,
  "actorId": "pc_001",
  "kind": "GIFT_SPIRIT_STONES",
  "payload": {"name": "Noh Su-Ah", "amount": 20},
  "origin": "manual-ui"
}
```

Preconditions: actor alive; identical campaign/branch/revision; signed-in game UI origin (`manual-ui`); source world map hash; exact payload keys; safe integer amount between 1–1000; player has sufficient `spirit_stones`; recipient is in **the same area** at the current logical tick. When a NPC has a known authored faction, another patronage gift to that faction is only accepted after eight game ticks. No pledge or shop quote triggers this command automatically. Unaffiliated recipients are permitted but produce **no** fabricated faction record.

Atomic effects on successful explicit gift: decrement player Spirit Stones by the exact amount, increment logical tick by 1, append a bounded, source-identified gift transaction, and (where applicable) update evidence of player support for the recipient's faction. `factionPatronage` is **NOT** NPC approval. Neither the narrator nor a model can add faction support through prose alone. Review/confirm and branch/revision protection from the existing kernel remain authoritative.

## Ledger and state contracts

`state.economyLedger`:

```json
{
  "version": 1,
  "indexHash": "<pinned SHA-256>",
  "spent": {"spirit_stones": 20, "copper": 0},
  "transactions": [
    {"kind": "GIFT_SPIRIT_STONES", "tick": 1, "currency": "spirit_stones", "amount": 20, "npc": "Noh Su-Ah", "faction": "Celestial Pill Tower"}
  ]
}
```

- Only the **12 most recent transactions** live in state; cumulative spending totals remain monotonic. Immutable event commits retain detailed state changes, so replay and export/import remain auditable. The ledger is a **receipt journal**, not a fictitious NPC/faction bank.
- `PURCHASE` records the actual executed shop price, item ID, quantity and currency from the kernel ruleset. No price or bonus is invented from a lorebook item's name. The sample Xianxia ruleset uses `copper`; no Spirit Stones are fabricated.
- `state.factionPatronage.records[faction]` records cumulative gifted stones, successful gift count, last gift tick and `support` up to 30. Only an authored/public faction can be keyed. Visible patronage is filtered to **current authored regional presence / co-located NPC affiliation**.
- Both fields are optional on old v0.9 saves. On the next successful commit they initialize with an index-hashed v1 structure. An invalid hash, unauthorized field, negative amount, fabricated faction or impossible future tick fails closed without changing state.

## Frontend and prompt behavior

A new **Spirit Stones & faction patronage** panel lists nearby public NPCs, takes an explicit donation amount and calls the manual kernel action. It displays total spend, last 4 transactions and locally relevant contributions. All unknown user-supplied names are rendered through text nodes or escaped strings rather than HTML.

The narrator's **optional** ambient context can mention the current region's recorded faction support, but never says a faction accepted membership, loved the PC, became an enemy, changed political control or upgraded the Face trait. No API call is required. The default optional ambient toggle remains OFF, so normal token spending does not increase.

## Verification, acceptance and limitations

- New automated tests: `tests/faction-economy.test.js` (FE-T01..FE-T30 plus FE-T18b), covering source hash, locality, duplicate command id, GM prohibition, insufficient wallet, negative amounts, transaction/cooldown arithmetic, 12-record cap, migration, export/import, replay, branch independence, privacy and context ceiling.
- Run `npm run verify`, `python3 scripts/smoke_faction_inline.py`, `python3 scripts/smoke_extension_inline.py`, `python3 scripts/smoke_atlas_browser.py`.
- The browser smoke uses the actual bundled JS in Chromium with a **mock SillyTavern host**. It is not certification for live TauriTavern Android or Windows, and does not prove installation, host stable-ID handling, storage durability after an OS crash, or Lightpanda support.
- The `GIFT_SPIRIT_STONES` label describes a committed simulated handover to a present NPC. An NPC's personal acceptance, emotional reaction or faction response is **not** inferred. For full NPC-agent economics, future work needs a negotiation/acceptance protocol, verified world/market inventories, and counterparty wallets.

## Next phase

M3.4 should distinguish **player social intentions** from **NPC accepted outcomes**, introduce a validated, event-sourced negotiation outcome and NPC/faction stance evidence, and only later model autonomous faction economics using data-backed assets and settlement routes. Keep all unproven faction reactions out of authoritative canon.
