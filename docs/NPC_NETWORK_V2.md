# Public NPC network V2

This optional upgrade extends first-hand NPC meeting memory to the complete
public presence index and permits meetings at locations whose public map has no
area subdivisions. It does not create NPC dialogue, relationship rewards,
faction access, combat actors, quests, or hidden lore.

## Explicit activation and compatibility

`NPC_NETWORK_ENABLE {}` requires a living player, the main source V4 profile,
the pinned area-map identity, and an already enabled world expedition V2
ledger. Only the manual player interface can enable it. GM schemas and model
origins cannot enable it. The action commits one revision with zero elapsed
ticks and retains existing contacts without resetting first/last seen times or
visit counts. A second activation is rejected.

Existing saves retain version-1 behavior until explicitly upgraded: at most 64
unique contacts, authored-area co-presence, and visit counters capped at 255.
Old saves that contain no `npcMemory` are still accepted. Forking from a revision
before activation retains those rules. The existing 24 NPC autonomy tests
exercise the unchanged legacy behavior.

## Source coverage and boundaries

| Dimension | Count | Meaning |
| --- | ---: | --- |
| Source NPC definitions | 348 | Includes entries excluded from public presence. |
| Public presence definitions | 343 | Public NPCs at public locations only. |
| Authored mapped-area positions | 244 | Existing local routines and area checks apply. |
| NPCs without an authored area | 99 | An empty area alone does not establish co-presence. |
| Empty-area NPCs at public simple locations | 77 | V2 permits whole-location co-presence. |
| Empty-area NPCs inside mapped locations | 22 | Position remains unknown; meetings remain unavailable. |
| Public NPCs with a projectable local position | 321 | 244 mapped plus 77 whole-location positions. |
| V2 unique-contact capacity | 343 | A storage limit, not a grant of 343 acquaintances. |
| Visit counter limit | 255 | Further valid meetings update the last-seen tick without growing this counter. |

The five source NPCs omitted from public presence comprise an initially hidden
NPC and four NPCs at initially hidden locations. Their names and private fields
are not added by this feature. Counts are independently checked against the
source by `scripts/audit_implementation_coverage.mjs`.

Whole-location co-presence requires all three facts: the player's `areaId` field
is absent; the current location appears in the pinned public world map with
`entryArea: null` and no area graph; the NPC's authored and projected area are
both empty at that same location. An empty string or fabricated PC area does
not satisfy this rule. An NPC with no authored area inside a mapped location
never becomes visible merely because the player is somewhere in that location.

The existing deterministic NPC schedule remains a simulation over reciprocal
local area links. This upgrade does not alter it or treat it as source-authored
travel. NPCs never cross locations as a consequence of the schedule. Movement
across realms remains outside world expedition V2; a public presence entry in
another realm does not grant access to that realm.

## Ledger, hashes, and API

The existing `npcMemory` object retains `indexHash`, `mapHash`, and `contacts`.
Its version becomes 2 and it gains this receipt:

```js
network: {
  format: 'jianghu-npc-network-v2',
  policy: 'public-simple-location-presence-v1',
  sourceHash,
  worldMapHash,
  enabledRevision,
  enabledTick
}
```

The receipt's `worldMapHash` field deliberately stores
`WORLD_EXPEDITION_NETWORK_HASH`, the complete hash of public locations, links,
and traversal terms. It does not store the endpoint-only
`WORLD_EXPEDITION_MAP_HASH`. The backing `worldExploration.networkHash` must
match the full network identity, and its activation must precede NPC activation.
The existing top-level `npcMemory.mapHash` remains `AREA_RULES_SHA256`.

`src/world/npc-network.js` exports `NPC_NETWORK_KINDS`, `previewNpcNetwork`,
`applyNpcNetwork`, `assertNpcNetwork`, and `npcNetworkView`. Preview checks
authority, exact payload, source profile, backing world ledger, life state,
and existing memory before producing a revision/tick/contact-count gate.
Apply independently recomputes the gate before making any mutation.

`src/world/npc-autonomy.js` exports the original APIs plus
`NPC_CONTACT_LIMIT_V2`, `NPC_NETWORK_COUNTS`, `npcContactLimit`, and
`validateNpcNetworkState`. Every V2 local projection, acquaintance projection,
capacity query, meeting write, and network view validates V2 memory and its
backing identity. Validation uses exact fields, known public names, finite safe
integer receipt values and counters, ordered seen times, and bounded capacity.

The kernel's existing `MEET_NPC {name}` remains the action that records a
contact. It costs one tick, requires current co-presence, and uses the active
version's capacity. Reviewed GM V2 meetings remain supported through the same
staging and approval path. Activation itself is excluded from every GM
allowlist. No new model request or autonomous contact mutation is introduced.

Semantic replay is required when an event enables the upgrade or either side
of an event contains V2 memory. Rehashing a patch cannot authorize a contact,
alter the activation proof, or erase the recorded command.

## Acceptance evidence

`tests/npc-network-v2.test.js` covers independent source counts, strict authority,
zero-time upgrade and preservation, atomic invalid gates, real simple-location
meetings, unknown mapped-area exclusion, validation on every V2 read, visit
saturation, and rejection of forged events.

Its campaign test creates a character, activates world travel, retains one
legacy acquaintance, explicitly upgrades, follows legal world and local area
routes, and executes 70 distinct `MEET_NPC` actions. Contacts are acquired through
commands; none are inserted into the campaign fixture. It checks duplicate
dispatch, deterministic replay, both save formats, and an independent pre-upgrade
fork. A separate test verifies reviewed GM V2 meeting approval at a simple
location. Synthetic rows are used only in the bounded validator test; they are
not evidence that all public NPCs can be reached in one campaign.

Run the targeted verification with:

```sh
node --test tests/npc-network-v2.test.js tests/npc-autonomy.test.js
node scripts/audit_implementation_coverage.mjs
```

These tests do not certify full dialogue or social simulation, long player
campaigns on physical devices, or full semantic parity with the original world.
