# Authored expansion and guided campaign setup

The original six-rule catalog remains immutable and is still used by the legacy
`TRIGGER_QUESTS_ENABLE` command. `TRIGGER_QUESTS_EXPAND` is a separate manual-only
command, requires World Expeditions and records an activation stamp and expanded
catalog hash. It can initialize a fresh ledger or upgrade an existing ledger,
including paused or prepared quests, without changing prior receipts. New rules
only generate offers after later normal time-advancing gameplay. Branch opt-in
is permanent; pause controls apply to both sets of rules. Resolution hash upgrades
only when a new quest receives an attestation, preserving old resolution records.

| Source quest | Actual preparation | Story objectives (player-attested only) |
|---|---|---|
| Spirit Vein Divine Stone | Meet Spirit Vein Miner Gwang-Dol, survey Mining Shaft | hear_gwang_dol, decide_the_stones |
| The Demon Pagoda's Whisper | Survey Demon Pagoda and Main Hall | investigate_the_wards, settle_the_master |
| Frontier Siege | Meet Captain Yeo-Ra Shingun, survey War Room | hold_the_wall, resolve_the_seal_flaw |
| Poison Antidote Emergency | Trigger at Red Venom Village; survey Inner Garden at Phantom Orchid Valley Headquarters and Miasma Bog | gather_ingredients, brew_and_treat |

Preparation is not source objective completion. Confirmations are editable via
retract-last and never execute authored completion effects, grant rewards or
change combat, item, disease or faction state. Existing Creator and GM controls
continue to operate; item grants are not evidence. All four use the unchanged
source triggers, locations and IDs. The closed catalog builders check source hash,
allowed predicates, source quest-init effect, NPC bases, area names and story-only
objectives. Public outputs contain neutral hints and labels, no raw source story
conditions or hidden information. Hazard/access requirements and storyline
resolution of these quests are not simulated by this release.

Guided setup is a read-only UI plan. Each click previews and dispatches one existing
manual command using the normal controller and revision binding. It is not a batch
transaction, never changes agent preferences, never automatically resumes paused
features, and never requests AI. Players may stop at any step or choose another
plan. These curated sequences make prerequisites visible, but kernel preview is
still authoritative. Partial progress is intentional and persists in the branch.

Native SillyTavern, TauriTavern, live providers, fresh npm ci, and human playtesting
remain independent acceptance gates. Backup before upgrading or activating expansion.
