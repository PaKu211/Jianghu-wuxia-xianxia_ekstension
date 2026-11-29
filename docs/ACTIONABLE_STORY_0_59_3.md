# Jianghu Engine 0.59.3-alpha.1 — actionable social stories

Development alpha for SillyTavern/TauriTavern. Back up your campaign and existing extension before upgrading. Extract the public MAIN_EXTENSION archive so `jianghu-engine/manifest.json` is directly inside the extension folder, then reload the host. Do not distribute the owner-only source or Complete Release: both contain the private authored world. Public lorebooks remain optional and unchanged.

## Activate the feature

1. Enable World Expeditions, NPC Network and Regional Agriculture, then Procedural Stories and reviewed story offers in Creator Tools / World Director.
2. Enable NPC Combat, tactics and NPC Social Relations using their existing controls. Enable causal follow-ups and known reports.
3. Outside combat, with a living player and no open procedural story, choose **Enable actionable social quests**. Activation consumes no time, assets, reputation or grievances. It does not reinterpret an old receipt. Subsequent legitimate changes to an older unresolved grievance may constitute new evidence.
4. Play normally. If an eligible new direct grievance or local faction report exists, after the normal 96-tick offer interval, the Story Designer may list it. Select a candidate, optionally request a model draft, edit its player-only framing, publish, and explicitly accept. No extra automatic model request, reward or relationship change occurs.

## Direct reconciliation and two acts

The template *A grievance to mend* binds to a particular unresolved hostile-history receipt. Use the existing `NPC_RECONCILE` action via **Reconcile one grievance**, ordinary NPC social controls or an authorized reviewed GM action. The NPC must be alive and local, the grievance must remain unresolved, and its existing cooldown must have elapsed. A successful action consumes exactly one grievance and preserves hostility counts, combat and loot history. It does not grant friendship, loyalty or party membership. The story stores the actual successful revision and tick, not a second effect. Mere journal observation cannot complete it.

If another grievance against the same NPC remains after the successful root, a later optional offer *Mending the remaining grievance* can link the exact apology receipt as its parent. A further act is not linked to the child; the maximum depth for this new causal slice is two. A new hostile outcome that changes the original evidence interrupts the story. An ordinary reconciliation before acceptance also interrupts it, rather than granting quest credit. Moving away disables local execution, but returning before expiry is allowed. Neither declining the offer nor leaving the story affects the underlying NPC actions.

## Faction mediation

*A chapter conflict to mediate* binds an existing real hostile kill report. It requires a local report witness known to the player, the original reported location, and the existing mediation gates. The story can be accepted while waiting for relay/cooldown or while witness trust is insufficient. The **Mediate reported conflict** button becomes usable only after the underlying action permits it. An eligible witness requires the established familiarity or kept-appointment criterion and must have no unresolved direct grievance. A single completed `NPC_CONFLICT_MEDIATE` sets the existing report's mediation receipt; the report, death, loot and unrelated faction state are not erased. This is the previously implemented local chapter-conflict mechanic, not global faction diplomacy or a new general-purpose consent simulator.

## Pacing, modes and evidence

One shared active procedural story, at most seven visible candidates, up to two new actionable candidates (latest fresh local evidence first), offer interval 96 ticks, offer expiry 192 ticks, accepted expiry 1,920 ticks. A matching action on the tick that reaches the expiry boundary still has its normal effect, but the story expires. Pausing stops new offers/acceptances, not an already accepted objective's legitimate action. Lotus Hearth does not generate or accept new unsolicited offers. Dismissed, expired and interrupted stories do not re-offer the identical evidence. Candidate IDs bind the action kind, source revision and NPC identity, including simultaneous group-combat receipts. A single increasing revision high-water mark may intentionally skip older evidence, including evidence sharing a revision. The actionable journal keeps at most 12 records; removing a root also removes its linked child. Ordinary social actions, roleplay, reviewed GM permissions and Creator Tools remain available independently. No additional reward or automatic repair of a relationship.

Model or player framing is editable human-facing text, not a fact, effect or instruction passed to the narrator. Models receive local evidence only and do not execute proposals. A proposal is bound to campaign, branch, revision and head. Save V1/V2 identifiers remain unchanged. Once a campaign contains this feature's state, restore a pre-activation backup rather than downgrading it to an older release.

## Reproduction and scope

Requires Node >=20, Python 3 and the pinned TypeScript version 5.8.3. Browser fixture requires Playwright with Chromium. Run from the source root:

```sh
npm run test:actionable-story
npm run test:actionable-story:browser
JIANGHU_BASELINE_0592=/path/to/0.59.2/jianghu-engine npm run verify:actionable-story:upgrade
node --test --test-concurrency=4 tests/*.test.js
npm run typecheck
python3 scripts/package_main_release.py /path/to/output
```

No peer-to-peer mediation of ordinary quota competition, new rumor investigation, authored quest-wide completion, global faction politics, automatic story rewards, live-provider or native-host certification. The faction action and its existing trust/eligibility checks do not model new probabilistic consent or refusal; failure remains a blocked command. This version expands an actionable vertical slice without imposing a campaign storyline. See the release evidence for exact logs, results and limitations.
