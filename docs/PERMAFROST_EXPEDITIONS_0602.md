# Permafrost Ruins and generalized quest resolution (0.60.2-alpha.1)

Development candidate based on verified 0.60.1-alpha.1 source. This is a bounded engine adaptation, not a full authored narrative interpreter or a claim that the ancient ruins' hidden history is known.

## Player path

1. Enable World Expeditions, expanded authored quests, then **Enable multi-objective expeditions** in World Director. NPC Network is recommended for other quests but not required for this one. Existing campaigns that do not opt in retain the prior trigger and resolution catalogs and behavior.
2. Travel to Permafrost Ruins through the public continuous map. A normal time-advancing player action offers `Delve - Permafrost Ruins` when calm; decline, pause offers, or leave freely. Accept and survey the whole location. Preparation is not an objective receipt.
3. Choose Explore outer ruins (8 ticks, 2 cold HP for realms below Nascent Soul). The outer clock starts on successful opening, with a 160-tick total limit. No new walkable room is invented.
4. Choose careful deeper entry (16 ticks, 3 cold HP) or bold entry (8 ticks, 9 cold HP). Deep clock is at most 96 ticks, and cannot extend the initial outer deadline. Cold exposure from ordinary elapsed actions is one HP per eight clock crossings outside, two HP per eight in deep phase; fixed phase-action costs replace exposure during that action. Nascent Soul and above take no cold damage. If an active NPC combat exists, ambient cold will not kill the actor outside the combat reducer, but real combat defeat still terminates the expedition. All costs/deadlines are declared balancing, not canon.
5. Travel by the existing direct map route to Grain Market Town (64 ticks) or Spirit Herb Market (52 ticks). These two settlements are the reviewed safe-return destinations for this adaptation, not blanket claims about local safety. Arrival at or before the deadline and alive is necessary. Arrival at Demonic Cult Sanctuary or Ice Fiend Fortress ends this run without escape completion; subsequent travel does not change that result. The third objective/event is credited only on successful actual world movement.
6. Early exit, abandonment, cold/other defeat, or expiry terminate the attempt without a success receipt. Expiry inside the ruin does not invent a physical barrier; ordinary travel remains possible if alive. No automatic restart, treasure, Spirit Stones, secret knowledge or reputation grant. The player can use a fork or continue the story after failure. Creator Tools remain available with their existing explicit audit trail. A creator resource edit is not mechanical proof of a quest outcome.

## Alternative roleplay path

After preparation, players can attest all three story objectives, in order, and retract confirmations in reverse order. This records narrative choices, not the authored escape event or a verified quest completion. To switch to the mechanical route, retract all story attestations first. Mechanical and story-only receipts cannot be mixed or silently upgraded. No agent can commit an expedition action without the normal explicit manual player command. No forced NPC intentions.

## Source contract

- Trigger: `qw_delve_permafrost`, party-location equals Permafrost Ruins. The source location has no area graph.
- Quest: `Delve - Permafrost Ruins`; objective IDs `explore_the_ruins`, `press_the_deep`, `flee_the_thaw`.
- Reviewed event chain: `nq_delve_permafrost_exploration`, `nq_delve_permafrost_thaw`, `nq_delve_permafrost_escape`. Compiler verifies the first two authored event effects (complete/reveal/start) and terminal completion condition; no arbitrary authored effects are executed. Third objective is the local projection of terminal event receipt.
- General objective counts 1–8 in resolution rule validation; scenario-specific bounded expedition phase policy currently implements outer/deep/exit. Historical catalog hashes and receipt schemas preserved. New hashes activated separately. Typed phase/terminal receipts bind to accepted/prepared quest, phase ID, action revision/tick, realm, HP cost, and verified travel receipt where applicable. Replay recomputes events rather than trusting unsigned rehashed patches. A standalone imported fork snapshot validates receipt structure but is not cryptographic proof of actual history; semantic replay is stronger for retained event chains.
- No private source story prose or hiddenInfo added to public runtime. Owner source contains original private world as before. Public extension/lorebooks exclude it.

## Reproduction

```
node --test tests/permafrost-expedition.test.js
python tests/permafrost-expedition-ui.py
npm run typecheck
node --test --test-concurrency=4 tests/*.test.js
python scripts/build_trigger_quest_catalog.py --check
python scripts/build_quest_resolution_catalog.py --check
python scripts/package_main_release.py ../out
```

Browser test is offline Chromium with a real Node repository bridge and production CSS; it is not native SillyTavern or TauriTavern, live provider, or human playtest. The release evidence manifest must explicitly distinguish which gates were run and their outcomes.
