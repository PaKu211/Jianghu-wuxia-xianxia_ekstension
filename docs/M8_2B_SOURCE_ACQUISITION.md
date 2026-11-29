# M8.2B — Source item acquisition & economy: finite retail pilot

Baseline 0.23.0-alpha.27; candidate 0.24.0-alpha.28. This is a bounded purchase pilot, not a universal economy. Original source SHA-256 `c5990bafbc0f76fedc5594219d5c7dbe612f011f4d07cecb6d9e16b45b6e0072`. No dependency, external AI request, starter ruleset change, or world generation change.

## Source evidence vs local policy

The authored NPC Noh Su-Ah is an Alchemist in Spirit Herb Market / Main Market; public basicInfo explicitly says she sells her own pills. The three item names and their Qi/Vitality resource bonuses come from itemTypes. Currency is Spirit Stones, spirit tier value range 5–3000. No exact price, stock or seller-item list is authored for this pilot. Jianghu policy chooses the following finite inventory and integer prices within the source range. It does not simulate the lore's unusual side effects.

| Item | Unit price (Spirit Stones) | Lifetime branch stock | Recovery (existing M8.2A) |
|---|---:|---:|---|
| Healing Qi Pill | 15 | 6 | +5 HP capped |
| Qi Recovery Pill | 25 | 5 | +15 Qi capped |
| Spirit Gathering Pill | 40 | 4 | +20 Qi capped |

## Contract

`SOURCE_PURCHASE_ITEM` accepts exactly `{merchant, itemId, quantity}`. Only manual `pc_001`, alive, attached source, `murim-starter`, pinned map, same location/area, scheduled seller present, prior meeting and latest social topic trade / response WILL_DISCUSS, quantity integer 1–3, available stock and funds. A discussion merely opens this local fixed-price pilot, not acceptance of arbitrary negotiated price. No AI/GM tool access. Successful action debits existing wallet, adds exact quantity to source inventory, advances one tick and records the purchase. No RNG, credit, refund, faction favor, NPC wallet, XP, loot, or automatic stock refill. Source inventory is still separate from legacy inventory; no legacy capacity applies. Maximum 15 purchased units across three items per branch (excluding legitimate creation grants).

`sourceAcquisition={format:'jianghu-source-acquisition-v1',sourceHash,purchases:[{merchant,itemId,quantity,total,tick}]}` is absent before first purchase. Ledger bounded to 15 rows, exact keys, chronology, source hash, currency, per-item stock, unit total and historical scheduled merchant area at pre-action tick. Reconstruct source ownership from immutable creation plan, subtract redeemed currency, add acquired items, then subtract consumed pills. `combatCommand` existing semantic envelope is reused for all subsequent events (including noncombat), re-executing reducers on replay. No change to pre-opt-in event encoding. Hashes are integrity checks, not authenticated proof against forged standalone checkpoints. Future shop changes require explicit versioned migration; do not alter v1 constants in place. Existing negotiation evidence and starter shop remain unchanged. Source purchases are audited in their own bounded ledger rather than merged into legacy economyLedger.

## Acceptance and limitations

Focused tests M82B-01..10, full regression, generic 10K, seeded mixed stress, previous mixed stress, alpha.27 v1/v2 upgrade, Chromium mock mobile and desktop, typecheck (checkJs:false), world generators and public ZIP audit. No native host/provider acceptance. No sale, restock, dynamic prices, crafting, loot, weapon acquisition, cross-location travel or quest rewards. Only Spirit Herb Market start currently guarantees access to the pilot; no teleporting or changing authored story starts. NPC schedules, currency and acquisition are intentionally conservative. Full M8.2B economy remains incomplete beyond this retail slice.
