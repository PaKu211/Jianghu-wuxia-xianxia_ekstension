# Local authored work (0.59.9-alpha.1)

`QUEST_LOCAL_WORK` accepts only a reviewed task ID. It requires a prepared authored quest, safe player state, exact location/area, prerequisites and (where relevant) an acquainted, currently eligible NPC. Receipt and HP/time changes are atomic. A single optional ledger holds at most five immutable receipts; each includes task, fromTick, tick, revision, hpCost. No repeat rewards, remote facts, arbitrary effects, or AI authority. Historic contacts are validated against known acquaintance and schedules; replay validates scene and vitals at the original action. The ward inspection receipt is linked one-to-one to the first canonical objective `investigate_the_wards`. The second remains player-attested. Fort tasks do not issue objective receipts because there is no genuine authored dusk raid encounter implemented. The player may roleplay both objectives with explicit attestations. Ward story attestations can be retracted before starting/resuming mechanical work; completed mechanical evidence cannot be retracted. Fort preparation and roleplay are independent. Standard Creator Tools are not disabled.

| Task | Area | Cost |
|---|---|---|
| ward-consult | Shaolin Temple / Training Courtyard, Monk Jin-Tae | 4 ticks |
| ward-inspect | Shaolin Temple / Demon Pagoda exterior | 8 ticks |
| fort-brief | Ashen Frontier Fort / gate, Captain Yeo-Ra Shingun | 4 ticks |
| fort-drill | Ashen Frontier Fort / courtyard | 12 ticks, 3 HP |
| fort-gate-check | Ashen Frontier Fort / gate | 6 ticks |

All durations/exertion and receipt semantics are engine adaptations. Existing public location descriptions support an exterior ward and training yard; no hidden canonical facts are exposed. The drill is a local activity, not combat. No general hazards, raid, seal repair, corruption diagnosis, or independent NPC consent simulation was implemented. Catalog unchanged. Legacy snapshots have no ledger and the prior event encoding is unchanged. After new actions, downgrade requires a pre-action backup. Local work UI displays next actions when prepared; director suggestions appear after the first local work action, preserving prior projections before opting in.
