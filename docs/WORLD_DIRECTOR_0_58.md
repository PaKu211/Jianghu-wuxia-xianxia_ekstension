# Intelligent World Director (0.58)

## Advisory contract

The director is a pure, player-facing projection of the existing campaign. It writes no event, consumes no ticks or RNG, creates no reward, and adds no save field or GM action kind. It is not an autonomous plot generator. Existing commands continue to work with the same authorization.

Open Creator Tools > World Director, select All, Story, Social, Economy, or Explore. Choose a lead and read its evidence. An action button appears only for an existing command accepted by kernel preview; clicking it follows the ordinary manual transaction path. Other leads are discussion prompts. Closing the panel clears its projection. Refreshing the campaign or changing the head refreshes available leads.

In GM review or context inspector, ask `what next?`, `apa selanjutnya?`, `world director story`, or `director dunia ekonomi`. The exact bounded phrases are advisory only, produce no staged action, and require no model. Narrator context may include at most two complete lead blocks under its existing byte budget, never command payloads. Ordinary prompts remain unchanged. Compound commands are not intercepted by the director.

## Priority policy

Incapacitated, active encounter or conflict effect, and recovery (HP <=50%, Qi <=25%, meridian <70%) supersede other suggestions. Recovery uses existing rest rules; no automatic move or restore. Otherwise candidates use fixed category scores, +40 for matching focus, deterministic ID tie break, maximum five leads and two per category. These are suggestions, not restrictions on player choices. Recent closed arcs may be reflected on for 32 ticks. Arc grouping requires a shared known subject and does not infer causality. The projection uses known journal facts and local/witnessed NPC facts only; offscreen activity is not revealed. Rewards and wages require the existing committed eligibility and claim path.

## Boundaries

The UI card is available to source campaigns that support Creator Tools. It does not grant Creator agent permissions. Narrative pacing is an instantaneous classification, not a persisted pacing model. No semantic intent classification, automatic events, autonomous plot or quest generation, path safety guarantee, or general threat detector. No new source data or dependency. Native host and live-provider acceptance are separate from offline fixture tests.

## Verification commands

`npm run test:world-director`, `npm run test:world-director:browser`, `npm run test:world-director:stress`, `JIANGHU_BASELINE_0572=/path/to/0.57.2/jianghu-engine npm run verify:world-director:upgrade`, `npm run typecheck`, `npm test`.
