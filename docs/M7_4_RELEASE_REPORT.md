# M7.4 release candidate — v0.19.0-alpha.22

## Verified source gates
- Baseline from actual M7.3 ZIP before edits: 457/457 Node tests PASS.
- Final regression: 481/481 Node tests PASS (24 new M7.4 cases). Earlier 479-test run passed before the additional checkpoint validation and two archive adversarial tests.
- TypeScript project command PASS; tsconfig currently uses checkJs=false, not full JS static checking.
- Generic stress final: 10,000 commits, 0 failures. Replay hash `b31e68b1642162cfcf52882a99d78f3ba85fdf389cb1cfc4f3ed97a26db5075b` matches baseline history.
- M7.3 mixed regression: 870 unique attempts, 643 commits, 227 expected denials, 14 idempotent retries (before final checkpoint hardening; rerun from archive).
- Final M7.4 mixed stress: 6 campaigns, 1,494 unique attempts, 995 commits, 499 expected denials, 12 idempotent retries. 100 Ward casts, 22 incoming hits absorbed, 69 barriers ended without absorbing (expiry/death cleanup), 5 Burst hits, 1 Burst miss, 3 defeated starter opponents. All six replayed, exported/restored and forked; repeated run identical campaign hashes. No test-only grants.
- Ten actual M7.3 save compatibility scenarios (absent source state + source formats v1-v4, each in bundle formats v1/v2): PASS, exact pre-upgrade state hashes preserved. Historical cost-only Ward gains no retroactive effects.
- Full M7.4 browser mock: 390 and 1280 px PASS (before checkpoint hardening). Final focused browser mock: both sizes PASS, real kernel-created fork import, Ward, manual NPC attack, Burst, cooldown denial, replay. Native host NOT RUN.
- World generators PASS. Original world SHA256 `c5990bafbc0f76fedc5594219d5c7dbe612f011f4d07cecb6d9e16b45b6e0072` matches uploaded source. No data or lore files changed.

## Review / fixes
1. Preserve old cost-only events and hashes; combat state is opt-in, separate from the source v1-v4 progression schema. Full semantic replay after first combat cast.
2. Reject invalid area/target/origin, unsupported abilities and malformed payloads. Ward is one-hit and nonstacking; bounded expiry. No invented resources.
3. Standalone fork/checkpoint imports and replay now validate state even if there are no deltas. Rehashed malformed checkpoint or illegal post-checkpoint free cast fails before storage writes. Valid but fabricated unsigned genesis is not authenticated.
4. Compact narrator projection includes an active Ward, and removes it after expiry. No AI calls required.

## Known limitations
Only 2 of 632 abilities have combat effects. Only starter kernel actors are combat targets; source world NPCs are not all combat actors. No automatic NPC turns, general status-effect stack, resistances, combat XP/loot/quest progression, full noncurrency inventory, or complete trait/skill progression. Ward capacity/expiry and Burst damage/meridian-loss formulas are local pilot balancing. Ward only intercepts incoming ATTACK damage, not non-attack HP loss. Native TauriTavern and actual provider token usage/performance remain untested. Offline replay is not authenticity or multiplayer anti-cheat. Archive verification results are logged separately, because including final verification results inside the source archive would alter the verified bytes.
