# Quest Resolution & Consequences — 0.58.4-alpha.1

The six quest-init pilots of 0.58.3 retain their catalog hash, preparation receipts and lifecycle. The new ledger is absent until the player explicitly records a resolution action. Old `prepared` rows remain preparation, not canonical completion. No migration or retroactive reward is executed.

## Player workflow

Enable authored quest triggers under Creator Tools → World Director. Discover and accept a quest, complete its ordinary preparation actions, select its row. The resolution section shows the current source objective; the next objective becomes visible after the first receipt. Confirm a story objective only if it has already occurred through roleplay; this is a manual journal attestation, not engine proof. You can retract the most recent attestation, then confirm another time; the command history preserves corrections. A retraction never reverses mechanical field work or its payment. All six reviewed quests have two objective IDs; no story condition is evaluated by the engine and no raw authored completion effect is executed. No new GM action schema or model call. Existing Creator/agent Off/Review/Auto remains available for ordinary edits, without creating resolution proof.

## Spirit Grain Blight local trial

After the contact and survey preparation, return to Garden of Ages in Everspring Gardens while Farmer Soo-Jin is present. Select **Inspect blight with farmer** instead of attesting the first story objective; this spends 4 ticks and records the source `examine_the_blight` objective as field inspection, with the source-aligned soil diagnosis. Choose one local test plot intervention (not an entire basin simulation):

| Choice | Cost | Work ticks | Verified crop |
|---|---:|---:|---|
| resistant | 4 Spirit Stones | 96 | resistant grain |
| purify | 12 usable Qi; requires cultivator | 64 | restored spirit grain |
| adapt | 2 Spirit Stones | 128 | adapted crop |

Choose explicitly; the actual wallet/Qi is debited atomically. The plot has no verified result before observation. Wait at least another 32 ticks after intervention; this can be spent elsewhere. Return to the same plot with the farmer present and choose Verify local plot (4 ticks). The local crop state persists in the trial ledger and the journal/context. Collect 8 Spirit Stones once with the farmer present; the one-time engine-issued local service grant is not deducted from a simulated NPC treasury and is not an authored quest reward. No inventory item is consumed. These numbers and simplified deterministic outcomes are engine policy `garden-trial-v1`, not canon. The larger `save_the_basin` story objective is still a player-attested resolution, never automatically verified from a local plot. No region production, price, faction, reputation, global resource or seal changes. All actions are optional, no deadline, no penalty for ignoring the quest. Story-only path never pays. To undo mechanical work use a prior branch/backup; a story confirmation can be retracted and a field trial can then be started if the first objective has not been mechanically recorded.

## State and replay

Six records max, two ordered objective receipts per record, at most one field trial with one intervention, one verification, one payment. Strict exact payload/ledger shape, catalog hash and policy, chronology, immutable receipt costs, unique commit revisions; semantic replay validates actual historical command effects. Missing farmer, combat/dangerous state, wrong location, insufficient funds/Qi, early observation, duplicate claim, arbitrary fields, unknown IDs, unreviewed/GM command origin and overflow reject atomically. Trial uses current same-area NPC schedule; this is endpoint eligibility, not a continuous witness simulation. Wallet edits after claim do not recreate a receipt or permit another payout. Save V1/V2 IDs unchanged; back up before activation and restore that backup to downgrade. Projections are advisory and bounded; player-known history is not NPC knowledge. No authored hidden story text emitted by the catalog compiler. Public objective IDs and neutral labels are intentionally shipped.

## Reproduction

Node >=20, TypeScript 5.8.3 (lockfile), Python 3, Playwright Chromium for offline UI. Source contains private world JSON; keep it owner-only. Run `npm run verify:quest-resolution:catalog`, `npm run test:quest-resolution`, `npm run test:quest-resolution:browser`, `npm run test:quest-resolution:stress`, `JIANGHU_BASELINE_0583=/path/to/0.58.3/jianghu-engine npm run verify:quest-resolution:upgrade`, `npm run typecheck`, `node --test --test-concurrency=4 tests/*.test.js`, and `python3 scripts/package_main_release.py /path/to/output`. Raw verification evidence defines actual test scope. No native host or live model/provider acceptance implied by browser fixture.
