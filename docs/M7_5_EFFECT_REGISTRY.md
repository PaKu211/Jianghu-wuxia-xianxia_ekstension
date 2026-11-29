# M7.5 — Bounded ability effect registry

Version 0.20.0-alpha.23. Scope: main CampaignRepository, local alpha. Source facts come from the pinned `worldpack/New World.json`; numeric effect mapping is a Jianghu design choice. Data remains unchanged.

| Ability | Source Qi / cooldown | Local effect |
|---|---|---|
| Qi Ward | 10 / 5 | Legacy one-hit 12 damage barrier, five ticks |
| Qi Burst | 20 / 3 | Legacy d20 hit, +8 damage and up to 8 meridian loss |
| Qi Reinforcement | 10 / 3 | Flat 3 incoming ATTACK reduction for three ticks |
| Qi Healing Circulation | 20 / 5 | Instant self-only up to 16 HP and 8 meridian; no Qi refund |
| Ice Prison Bind | 30 / 4 | Same local d20 hit gate as Burst; target MOVE_AREA denied for four ticks; no damage |

An immutable registry maps exact ability names to effect kinds, target policies and bounded parameters. Inputs cannot supply magnitude, duration or effects. Source prerequisites and shared cooldowns are enforced. All cast effects cost Qi before resolution, even a miss; healing never revives. Unsupported techniques still have their historical cost/cooldown-only action, which never creates effects.

`sourceCombat` v1 remains unchanged for old Ward/Burst actions and during replay. The first new-effect cast upgrades to v2 (even a miss) and retains a live ward. v2 stores exactly `format`, `ward`, `reinforcement`, `bind`, with null or validated bounded time records. Bind additionally stores targetId. One record per effect kind; recast replaces, not additive. Reinforcement applies before Ward; a zero-damage hit cannot consume Ward. On the last tick the effect still applies to an impact, then expires in the commit. Dead caster clears all effects; dead bind target clears bind. Wait/training expiry is deterministic. No background tick or RNG outside event resolution. Movement denial does not consume time or resources. Bind does not prevent ATTACK or meditation. No elemental damage, cold tick, dispel, allies, autonomous NPC combat, NPC regeneration, breakthrough damage interaction, or equipment-derived physical armor is implied.

Medical Art is a fourth selectable practice skill using the existing 50 XP/8 tick schedule. This is a local abstraction of theoretical practice, not clinical training or the upstream algorithm. It must be selected at creation, with normal skill and character progression. Existing selected skills are not automatically changed.

All effects are kernel state, event patches and semantic replay, not AI narration. Existing v1 histories remain readable. v2 events re-execute commands under the same replay contract. Offline checkpoint integrity is structural, not authenticated proof of history. Narrator only receives bounded public effect summaries; no raw source or hidden lore. No extra AI calls.

Required gates: baseline, full regression, generic 10K commit stress, seeded M7.3/M7.4/M7.5 mixed stress, predecessor save compatibility, browser mock host, world hashes/generators, public ZIP audit. `npm run verify` includes new stress; `npm run verify:browser` includes old and new browser smokes. Native host acceptance remains separate.
