# Jianghu Engine feature maturity — independent gate checklist

| Component | Current evidence | Gate to call it mature |
|---|---|---|
| Deterministic core | 10k stress and deterministic replay, unit tests | Cross-runtime reproducibility and realistic multi-branch long campaigns |
| World map and source lore | Chromium atlas, 48 source regions, catalog tests | Native Android asset caching, offline imagery and accessible navigation |
| Manual GM Review | Proposal guard, dry-run, confirm, safety/replay tests | Genuine host model I/O, cancel/regenerate while streaming, end-to-end security test |
| NPC routines & memory | Source-grounded local routines, receipts, simulator tests | Realistic scheduling and interactions across locations, without hidden lore leaks |
| Factions & economy | Ledger and evidence records; no invented fiefdom changes | Explicit, tested reputation/diplomacy rules and consented transactions |
| Prompt efficiency | 12 fixture byte benchmarks, Ultra default, adversarial local fuzz | Actual tokenizer measurement per provider, narratorial quality regression and real-play telemetry |
| Save/rollback | Checkpoint-delta and repair tests, host write locking | Native TauriTavern/SillyTavern crash testing and device-scale benchmarks |
| Privacy/security | Private lore categories excluded; provenance hardening | Host-specific injection/permission/security audit including adversarial sessions |
| Usability | Mock UI at 390/1280px | Native touch/device acceptance, localization, accessibility and error recovery |

**Risk priority**: P0 native host acceptance and integrity of runtime state; P1 automatic GM wiring + scene-quality evaluation; P1 device persistence performance and backup UX; P2 deeper NPC motivations, politics and economy after hardening core loops. Features should not be marked mature solely because their individual unit tests pass.
