# Jianghu Engine M3.4 — Source-Gated Social Evidence v0.11.0-alpha.13

**Implementation:** locally verified alpha. **Scope:** deterministic, manually initiated NPC *conversational opportunity* with audit evidence. This is NOT an autonomous social brain, a model-generated NPC reply, authored NPC consent, faction diplomacy or a mutual relationship mechanic.

## Source-authoritative facts vs engine-defined simulations

- **Authored / source-indexed:** `New World.json` supplies NPC public name, role, faction, location and home area. The generated `living-index.js` excludes private `hiddenInfo` and hidden/unknown NPCs. Area connectivity is taken from `area-rules.js` and remains within the same location. Source-derived NPC identity and coordinates are NOT mutated by this feature.
- **Prior mechanics (evidence):** `npcMemory` records completed manual `MEET_NPC` actions; `factionPatronage` records player gifts as evidence of support but *not approval*. NPC local presence is a reversible-edge, time-bounded **simulation**, not a canonical whereabouts update.
- **New simulation rules:** 4-tick per-NPC social request cooldown, conversation topic set, role-based discussion availability, minimum acquaintance count and patronage threshold for tentative audience consideration, 16 most recent social events, 64 known contacts and 255 approaches/NPC. These are Jianghu Engine starter rules and should not be quoted as authored world canon.

## Command protocol

Only manual UI, same active campaign, branch, revision, world map SHA and actor `pc_001` can submit:

```json
{"commandId":"social_sample_01","campaignId":"campaign_123","branchId":"branch-main","expectedRevision":1,"actorId":"pc_001","kind":"SOCIAL_APPROACH","payload":{"name":"Noh Su-Ah","topic":"trade"},"origin":"manual-ui"}
```

Supported topics: `greeting`, `local_guidance`, `trade`, `audience`. A successful action requires (1) already explicitly met source-public NPC, (2) same currently simulated location AND area, (3) a 4-tick cooldown satisfied, and (4) a strictly shaped payload. A valid attempt consumes **1 logical tick** and records an immutable event. Rejection is an atomic no-op and consumes no tick.

Response policy (not a dialogue generator):

| Topic | Source public role / encounter evidence | Simulated result |
|---|---|---|
| `greeting` | Previously met in current area | `ACKNOWLEDGED` |
| `local_guidance` | Public merchant, independent trader, imperial soldier, wandering martial artist, or caravan master | `WILL_DISCUSS`; otherwise `DEFERRED` |
| `trade` | Merchant/trader/caravan master/alchemist/craftsman | `WILL_DISCUSS`; otherwise `NOT_IN_ROLE` |
| `audience` | At least 3 prior explicit meetings OR at least 2 points of *recorded player support* for the NPC's public faction | `WILL_CONSIDER`; otherwise `DEFERRED` |

**None of these responses** supplies actual directions, prices, NPC approval, NPC motive, promises, trade agreement, items, cash, membership, world lore, or hidden information. A future explicit **counterparty-acceptance and evidence** protocol is still required for genuine transaction negotiation or diplomacy. The words "consider" and "discuss" intentionally stop short of acceptance.

## Authoritative saved state

`socialEvidence` is a **new optional extension field** added to initial campaign state; old v0.10 campaigns without it migrate to `emptySocialEvidence()` on their next successful command, including `WAIT`. Old state and exact worldpack bytes are preserved. The field is verified in `assertState`, included in permitted event patches and hash-chained replay.

```json
{
  "version":1,
  "indexHash":"<LIVING_INDEX_SHA256>",
  "mapHash":"<AREA_RULES_SHA256>",
  "contacts":{"Noh Su-Ah":{"approaches":1,"lastTick":2,"lastTopic":"trade","lastResponse":"WILL_DISCUSS"}},
  "recent":[{"name":"Noh Su-Ah","tick":2,"topic":"trade","response":"WILL_DISCUSS"}]
}
```

Strict loaded-state validation rejects unknown keys, fabricated or hidden NPCs, mismatched source hashes, future ticks, impossible topic-response combinations, malformed contact counts, and inconsistent recent evidence. The latest 16 rows are kept in state; earlier detailed actions remain in immutable repository events. Per-NPC counts are capped at 255, distinct contacts at 64. No state fields storing emotional scores, world influence, private knowledge, or fabricated agreements are created.

## UI and narrator

- New mobile-friendly `Local social approaches · M3.4` section: choose a previously met public NPC presently projected nearby, choose a topic, and click **Approach NPC (1 tick)**.
- The UI shows neutral simulation labels and never renders model HTML. All user and world-derived values use text nodes/`textContent`.
- After choosing a new chat or invalidating a branch, UI actions use the same guarded `syncGuardBeforeMutation()` and current-branch repository dispatch as other actions.
- An optional *default OFF* ambient narrator hint includes at most one recent, co-located social evidence record **within** the existing budget. No automatic AI call or new prompt-size allocation. Limit 0 returns no records.

## Tests, security, and incomplete work

`tests/social-consequences.test.js` provides 31 contract tests: legality, source/area scope, meeting gate, cooldown, role policy, explicit origin and GM-denial, invalid input and corruption, old-state migration, 16-row truncation, zero-limit context, no unbounded secrets, hash-replay, duplicate command IDs, stale revisions, branch fork isolation, export/import, storage failure, and zero network calls.

Browser smoke: `python3 scripts/smoke_social_inline.py` on viewport widths **390** and **1280**, using source ESM transformed for a **mock SillyTavern host**. The source code of the runtime extension, not a visual mock, was executed.

**Not done:** full NPC intent generation, NPC knowledge graph/rumor propagation, negotiated item exchange and approval, source-based dynamic pricing, autonomous faction conflict, live TauriTavern device verification, live AI prepass, Lightpanda binary execution, and long-campaign storage compaction. Do not treat this alpha as completed M3 faction diplomacy.
