# Jianghu Engine 0.58.3-alpha.1 — reviewed authored quest triggers

Development alpha for SillyTavern/TauriTavern. Back up campaign and extension directory; install MAIN_EXTENSION with manifest.json directly inside jianghu-engine. Source and complete release are owner-only (private authored world). Optional public lorebooks are unchanged. Native host and live provider acceptance were not performed.

## Play

Open Creator Tools → World Director → Enable authored quest triggers. This is a separate branch-local manual opt-in from dynamic opportunities and authored openings. It does not advance time, alter assets or replay earlier visits. New offers use committed time-advancing player gameplay endpoints; no offscreen or mid-journey sampling. Calm/living player gate; no new unsolicited offers in Lotus Hearth. Pause stops new offers, not accepted preparation; known offers may still be manually accepted. Dismissed/abandoned offers stay closed for this branch; no deadline, no penalty or reward. Restore/fork before dismissal to choose differently. Creator edits, cheats and agent Off/Review/Auto remain available. New lifecycle controls are manual only; reviewed GM2 contact and GM3 survey actions can supply ordinary evidence.

| Source quest | Authored trigger | Mechanical preparation (engine adaptation) |
|---|---|---|
| Tournament Champion Road | Heavenly Tournament Grounds | Meet Arena Champion Ryu; survey Grand Arena |
| Spirit Grain Blight | Everspring Gardens, tick >= 3 | Meet Farmer Soo-Jin; survey Garden of Ages |
| Jade Throne Imperial Exam | Heavenly Market City | Survey Main Bazaar and Merchant Row |
| Alliance Conspiracy - The Whisper in the Tavern | Cloud Recess Tavern | Survey the tavern; meet Beggar King Ryeon in Heavenly Market City |
| The Tea That Remembers | Jade River Basin region | Survey Rice Paddy Terraces |
| The Thirteenth Petal | Mount Hua Range region | Survey Valley of Falling Petals |

Enable world expeditions separately for field surveys and travel. A location may require walking to its entry area before departure. For contacts use the actual local NPC schedule. Receipts must occur after acceptance, may be acquired in any order, and count once per objective. Simple locations without areas use the world expedition survey action. Regional/local surveys with areas can also use the older regional expedition feature when supported. The journal distinguishes offered, accepted, prepared, dismissed and abandoned. `prepared` means only that the listed engine preparation actions occurred; it never sets source quest status or objective-complete, reveals secrets, wins combat, diagnoses blight, changes a seal, gives resources or pays a reward. The source's private arc text is not distributed in the new catalog. This version interprets six direct `quest-init` effects as optional offers, not as a source `onCompleteEffects` executor. It preserves the existing three authored event openings and shares the closed condition evaluator with those openings without changing their catalog identity or historical output.

## Contracts and limitations

Supported condition forms: party-location equals public location, party-region equals public region, game-tick greaterThanOrEqual nonnegative safe integer. All conditions are AND; empty, sparse, unknown, wrong operators/types and extra fields reject. Only reviewed, non-recurring quest-init/set effects in this catalog. No user supplied rule injection, arbitrary source scripts, regex, story text execution, resource/reputation or quest completion effects. Catalog compile checks pinned original source SHA-256 and exact reviewed mappings. A bounded ledger has at most six records, at most ten preparation receipts across them, no generated asset and no new AI call. Historical contact evidence is verified through semantic replay, not current NPC memory alone. Branch ledger, commands, snapshots, and replay patches are validated by the kernel. Save format IDs V1/V2 remain unchanged; restore backup before activation to downgrade. Offscreen events, full 91 authored narrative arcs, 61 completion-effect sets and the broader trigger inventory remain future work.

## Reproduce

Node >=20, TypeScript 5.8.3, Python 3, Playwright Chromium for offline browser fixture. Run from source root (requires original private world JSON for compile/packaging):

```sh
npm ci
npm run verify:trigger-quests:catalog
npm run test:trigger-quests
npm run test:trigger-quests:browser
npm run test:trigger-quests:stress
JIANGHU_BASELINE_0582=/path/to/0.58.2/jianghu-engine npm run verify:trigger-quests:upgrade
npm run typecheck
node --test --test-concurrency=4 tests/*.test.js
python3 scripts/package_main_release.py /path/to/output
```

See raw evidence and final gate status for the tests actually run and their scope. Offline browser uses real Node repository actions with controlled fixtures, not native hosts.
