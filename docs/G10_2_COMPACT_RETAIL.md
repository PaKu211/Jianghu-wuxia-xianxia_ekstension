# G10.2 — Compact retail ledger (alpha.43)

`SHOP_LEDGER_COMPACT` is an explicit manual-only, one-way branch migration after `SHOP_RESTOCK_ENABLE`. Zero logical ticks; no wallet, inventory, stock, restock epoch or price changes. Export a backup first. Prior events are not rewritten. Branches before the migration retain the old format and its 256 record limit.

`jianghu-source-acquisition-v2` stores source hash, lifetime purchase command count and purchased quantities for the three known items, last purchase tick and epoch, quantities in that epoch, and retail receipts after production activation. Stock is computed relative to the current epoch. Migration folds the validated v1 rows in chronological order. New purchases update aggregates, not a growing array. Production enabled later starts with zero qualifying revenue; old receipts are not retroactively credited. The journal still contains the full command evidence and deterministic semantic replay checks the aggregate patch. Snapshot shape validation is not a substitute for journal authentication.

Fixed-size aggregate work per purchase for the three-item registry; digit lengths grow logarithmically. Full save/journal growth, replay complexity, other inventory/counter limits and host storage limits remain. No claim of unlimited campaign size. No GM proposal for migration. Downgrade only by using a pre-migration export or fork.

Acceptance: manual gate, empty migration, migration at cap, stock and revenue parity, crossing restock boundaries, 600 purchases, tamper rejection, atomic storage failure/retry, both export formats, branch before migration, Chromium mock and regression suite.
