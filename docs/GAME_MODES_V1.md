# Player-selected game-mode guidance v1

## Implemented behavior

All twelve canonical mode names can now be selected explicitly through
`GAME_MODE_SELECT {name}`. A versioned `gameMode` ledger records the choice and
its revision. The selection takes zero logical ticks, grants no resources, and
does not change combat numbers, difficulty thresholds, rarity, inventory,
experience, faction status or NPC schedules.

The choice has an active purpose: bounded narrator and GM prompts receive the
selected tone, focus and NPC-intent guidance. The UI exposes the public mode
description and difficulty label. The default remains unchanged until a player
selects a mode. This is **12 selectable guidance policies and 0 implemented
numeric difficulty policies**, not twelve invisible combat multipliers.

## Canonical identities and curated profiles

Names, difficulty labels and descriptions exactly match the public source
registry. Tone, focus and NPC-intent summaries are curated from the source mode
concepts, with explicit limits on what a narrator may claim. The private raw
`instructions`, `askTheNarratorPrompt` and `npcIntentInstructions` fields are not
copied into the extension or its prompt block.

| Mode | Active narrative focus | Numerical source guidance retained as advisory |
|---|---|---|
| ☕ Lotus Hearth | Peaceful domestic cultivation, craft and chosen relationships | No unsolicited combat; at most one optional hook per 15–20 turns; loot tier bias −1 |
| 🌱 Wandering Disciple | Patient learning and clearly signposted small challenges | At most one optional hook per 15–20 turns; loot bias 0; tiers 1–2 ordinary and tier 3 an event |
| ⚖️ Jianghu Roads | Balanced travel, preparation and faction relationships | Major crises foreshadowed for 2–3 turns; loot bias 0 |
| ⛰️ Iron Sect Trial | Hierarchy, contribution, duty and earned advancement | Major crises foreshadowed for 2–3 turns; loot bias 0 |
| 🩸 Bloodied Jianghu | Dangerous territory, grudges and cautious preparation | Major crises foreshadowed for 2–3 turns; loot bias 0 |
| ⚡ Heavenly Calamity | Epic upheaval and world-scale stakes | Loot tier bias +1 |
| 💀 Nine Deaths, One Dao | Scarcity, survival and the weight of realm gaps | Loot tier bias −1 |
| 😈 Demonic Path | Forbidden power, self-interest and moral choices | Forbidden-material bias +1; clean-goods bias −1 |
| 🌸 Red Thread | Relationships, rivalry and consensual romance | Loot tier bias 0 |
| 🍜 Jianghu Nights | Sincere characters in absurd everyday situations | Loot tier bias 0 |
| 🕸️ Court of Whispers | Information, oaths, networks and political intrigue | Approximately one combat per arc; physical loot bias −1 and information bias +2 |
| ⭐ Heaven's Chosen | A rising legend and favorable opportunities | Rarity bias +1 to +2; tiers 4–5 regular and 6–7 at climaxes; encounters at 3–4 times the unspecified normal frequency |

The source supplies some numbers as ranges or approximations inside prose. It
does not provide the baseline probability distribution, definition of an arc,
canonical rarity-drop resolver or universal difficulty multiplier needed to
execute them automatically. They therefore remain labeled **unexecuted
heuristics**. Selecting Heaven's Chosen cannot manufacture treasure; selecting
Lotus Hearth cannot erase a previously committed attack or forbid a player's
explicit action.

## Authority and privacy

Every generated mode block ends with the same authority boundary: preserve
committed state and explicit player intent; do not generate automatic loot,
experience, spawns or numeric combat changes. Mode text cannot create a new
command privilege or bypass a cost/ownership/target check. Selection itself is
manual only and is excluded from all three reviewed-GM allowlists.

Mode guidance does not reveal undiscovered lore. Public descriptions are text
data, never executable expressions. NPC-intent summaries preserve the player's
speech, choices and consent. They do not assert that a social check, romance,
allegiance, corruption change or quest outcome has mechanically occurred.

`modeGuidance(state, {channel, maxBytes})` emits a complete bounded block with
the selected public identity and mandatory authority footer. `channel` may be
`narrator`, `intent` or `gm`; the intent channel prioritizes the NPC summary.
The default budget is 900 UTF-8 bytes, with supported explicit budgets of
512–1600 bytes. Complete optional lines are admitted while space remains, so
neither the authority footer nor encoded text is truncated. Narrator context
and the 4096-byte GM prompt also enforce their own enclosing budgets.

## State and APIs

`gameMode` is absent on historical campaigns until selected. Its fields are
`format`, `policy`, `sourceHash`, `name`, `enabledRevision`, `enabledTick`,
`selectedRevision`, `selectedTick` and `selections`. The format is
`jianghu-game-mode-v1`; the policy is `jianghu-mode-guidance-v1`. Repeatedly
selecting the already active name is rejected as a no-op. Changing mode keeps
the original enable receipt and increments the selection count.

The player must first have a v4 source character. This avoids consuming the
pristine creation revision before character creation. No RPG/resource module
needs to be enabled. The caller still needs an active living PC and ordinary
manual provenance.

Exports from `src/world/game-modes.js` are `GAME_MODE_KINDS`,
`GAME_MODE_NAMES`, `GAME_MODE_PROFILES`, `previewGameMode`, `applyGameMode`,
`assertGameMode`, `gameModeView`, `modeGuidance` and `verifyGameModeMappings`.
Public descriptions are resolved lazily, so merely importing the kernel does
not open the mode catalog. The kernel owns the ledger patch path and semantic
replay; all actual state changes still pass through its ordinary transaction.

## Verification

`tests/game-modes-v1.test.js` checks all twelve public identities against the
raw source, numerical advisory metadata, zero-tick/no-grant selection,
provenance/payload/gate rejection, immutable views, bounded UTF-8 guidance,
receipt validation, saves/replay/forks and stale GM review rejection after a
mode change. A same-command/same-seed combat comparison verifies that both
Lotus Hearth and Heaven's Chosen preserve the same dice and numeric outcome.

The test proves the local projection and authority boundary. It does not claim
that a particular external AI provider always follows stylistic guidance or
that advisory loot/spawn behavior has been mechanically implemented.
