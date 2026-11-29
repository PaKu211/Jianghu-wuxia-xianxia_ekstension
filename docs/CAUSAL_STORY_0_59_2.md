# Bounded causal story follow-ups — 0.59.2-alpha.1

## Scope and authority

The optional `proceduralStory.designer.causal` ledger adds two evidence adapters to the existing reviewed story mode. It does not implement a general quest graph, world scripting language, mediation between NPCs, or unrestricted AI mechanics. Narrative causality here means a chronological, evidence-linked continuation; it does not prove that observing a dispute caused a later transaction or that a report proves a rumor.

Activation is explicit (`STORY_CAUSAL_ENABLE`, empty payload, manual UI, reviewed mode, no open story, usual calm-scene prerequisites). Existing saves and history are unchanged until activation. An existing completed social act or read report before activation does not retroactively become a lead. `STORY_DESIGNER_MODE` can switch to automatic economy while retaining the ledger; story pause blocks new offers, not existing review. No change to save format identifiers. Restore a pre-activation backup before downgrading.

## Templates

- **A bargain after the harvest**: after completing a social contention observation, the same two NPCs must have a strictly later funded peer-market receipt marked observed. Both participants must be alive and in the player's exact area of that receipt at publication, acceptance and review. The source trade has already transferred stock and NPC funds under the peer-market rules and contributes to the existing familiarity calculation. Review does not transfer resources or change relationship values, goals, faction standing, or combat history. No malicious intent or reconciliation is inferred. The player can facilitate the existing economy with permitted NPC resource gifts or herb transactions, but no special mediation action was added.
- **A report worth remembering**: a known authored opening observation or explicitly read news receipt at the current venue. Availability of unread news does not count. An eyewitness observation requires the original area; a read report requires its recorded location. The fact is the observed opening or read report, not a completed authored story arc.
- **Following the report**: a later separately recorded source of the same authored event in a different location after a completed root review. It refers to the root id and its close revision. It does not establish independent confirmation of a report (routes can share sources). Maximum depth is two. A root has at most one offered child; no automatic acceptance. If no eligible retained root remains, a fresh report may still form a new root.

## Pacing and bounded state

One open offer across economic, social and causal histories. 96 ticks between offers, 192 ticks to accept, 1920 ticks after acceptance. At most 7 candidates, including at most one matching trade and one known report, with causal candidates prioritized. Twelve retained causal rows in addition to the existing 12 economic and 12 social rows; six latest closed rows in the combined UI. Root/child references are validated and linked descendants are pruned when their roots disappear. A root that would be evicted by a new child is not selected as a parent. Per-branch high-water marks intentionally skip older receipts/parents after a newer one is chosen; they survive pruning, dismissal and expiry. The peer and contention source ledgers each have their own 512-entry cap. No simulation tick loop, random draw, new reward or background model call is introduced.

Model selection still uses a bounded factual candidate list, editable 1–240-character framing, and campaign/branch/revision/head binding. Free framing remains human-facing, not a narrator instruction or verified outcome. Narrator/Director get only local fixed factual text; known journal entries may be read by the player elsewhere. Semantic replay validates the publication and review commands and actual source reducers. Creator Tools and agent permissions remain independent.

## Limitations

The new social and news acts are optional evidence reviews, not a full investigation, dialogue, mediation, faction consequence or quest resolution system. There is no promise of multiple independent news sources, direct peer friendship, or causation of the funded exchange. Only the three authored opening pilots from prior versions can supply this adapter; no further authored scripts or completion effects execute. Live model, native host and human playtest acceptance are separate gates.
