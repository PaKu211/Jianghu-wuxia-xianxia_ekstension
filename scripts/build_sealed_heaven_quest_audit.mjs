import { readFile, writeFile } from 'node:fs/promises';
import { JOURNEY_QUESTS } from '../src/world/journey-quests.js';
import {
  TRIGGER_QUEST_CATALOG,
  TRIGGER_QUEST_EXPANSION,
  TRIGGER_QUEST_EXPEDITIONS,
  TRIGGER_QUEST_FIELD_EVENTS,
} from '../src/world/trigger-quest-catalog.js';
import {
  RESOLUTION_CATALOG,
  RESOLUTION_EXPANSION,
  RESOLUTION_EXPEDITIONS,
  RESOLUTION_FIELD_EVENTS,
} from '../src/world/quest-resolution-catalog.js';
import { CANONICAL_PROGRESSION_CATALOG } from '../src/world/canonical-progression-catalog.js';
import { PUBLIC_QUEST_CONDITION_TYPES } from '../src/world/quest-condition-index.js';
import { LIFE_QUEST_LEADS } from '../src/world/life-quest-index.js';
import { FOUNDATION_QUEST } from '../src/world/canonical-quests.js';
import {
  PERMAFROST_QUEST,
  MINERAL_QUEST,
  ANTIDOTE_QUEST,
  WARD_QUEST,
  FORT_QUEST,
  BLIGHT_QUEST,
} from '../src/world/quest-resolution.js';

const source = JSON.parse(await readFile('worldpack/New World.json', 'utf8'));
const quests = Object.entries(source.quests ?? {});
const triggers = [
  ...TRIGGER_QUEST_CATALOG,
  ...TRIGGER_QUEST_EXPANSION,
  ...TRIGGER_QUEST_EXPEDITIONS,
  ...TRIGGER_QUEST_FIELD_EVENTS,
];
const resolutions = [
  ...RESOLUTION_CATALOG,
  ...RESOLUTION_EXPANSION,
  ...RESOLUTION_EXPEDITIONS,
  ...RESOLUTION_FIELD_EVENTS,
];
const journeyByQuest = new Map(Object.values(JOURNEY_QUESTS).map(row => [row.sourceQuest, row]));
const triggerByQuest = new Map(triggers.map(row => [row.quest.id, row]));
const resolutionByQuest = new Map(resolutions.map(row => [row.id, row]));
const eventByQuest = new Map(CANONICAL_PROGRESSION_CATALOG.events.map(row => [row.questId, row]));
const categories = {
  J: new Set(journeyByQuest.keys()),
  T: new Set(triggerByQuest.keys()),
  R: new Set(resolutionByQuest.keys()),
  C: new Set(eventByQuest.keys()),
  M: new Set([
    FOUNDATION_QUEST,
    PERMAFROST_QUEST,
    MINERAL_QUEST,
    ANTIDOTE_QUEST,
    WARD_QUEST,
    FORT_QUEST,
    BLIGHT_QUEST,
    'First Deployment',
  ]),
  N: new Set(Object.keys(PUBLIC_QUEST_CONDITION_TYPES)),
  L: new Set(Object.keys(LIFE_QUEST_LEADS)),
};
const mappedTitles = new Set(Object.values(categories).flatMap(set => [...set]));
const journeyChapters = Object.values(JOURNEY_QUESTS);
const journeyPreparationCount = journeyChapters.filter(row => row.scope === 'preparation').length;
const journeyVerifiedCount = journeyChapters.filter(row => row.scope === 'verified-chapter').length;
const objectiveTotal = quests.reduce((sum, [, quest]) => sum + Object.keys(quest.objectives ?? {}).length, 0);
const objectiveCounts = {};
const conditionCounts = {};
const questStatuses = {};
const objectiveStatuses = {};

for (const [, quest] of quests) {
  const objectiveCount = Object.keys(quest.objectives ?? {}).length;
  objectiveCounts[objectiveCount] = (objectiveCounts[objectiveCount] ?? 0) + 1;
  const condition = quest.completionCondition?.type ?? 'missing';
  conditionCounts[condition] = (conditionCounts[condition] ?? 0) + 1;
  const questStatus = quest.status ?? 'unset';
  questStatuses[questStatus] = (questStatuses[questStatus] ?? 0) + 1;
  for (const objective of Object.values(quest.objectives ?? {})) {
    const status = objective.status ?? 'unset';
    objectiveStatuses[status] = (objectiveStatuses[status] ?? 0) + 1;
  }
}

if (quests.length !== 188 || objectiveTotal !== 391) throw Error('QUEST_AUDIT_SOURCE_COUNTS_DRIFT');
if (Object.entries(questStatuses).some(([status, count]) => status !== 'hidden' && count > 0)) {
  throw Error('QUEST_AUDIT_VISIBILITY_DRIFT');
}

const escapeCell = value => String(value ?? '—').replaceAll('|', '\\|').replaceAll('\n', ' ');
const tags = id => Object.entries(categories)
  .filter(([, set]) => set.has(id))
  .map(([tag]) => tag)
  .join(',') || '—';

const mechanicNotes = {
  'The Secluded Path': 'Verified two-step adaptation: enter a mapped meditation cave, then emerge alive from that same cave at depth 3+; no authored reward or story script.',
  'First Deployment': 'Verified local event preserves both source objective IDs: Jin’s two named formation drills; coordinated multi-species threat and demonic-corruption evidence; formation break; explicit orders/independent choice; deterministic casualties, survival, Jin judgment, and insignia/go-own-way path. Local policy uses a four-person squad and three nonpersistent threat fronts; beasts are not targetable NPC actors, and no physical insignia, faction membership, or reward is granted. This is bounded local coverage, not full source-event parity.',
  'Spirit Farming - The Fading Soil': 'Verified local chapter preserves both source objective IDs: a post-acceptance Bo-Ri meeting, source-described 15% decade-long decline traced from the Depleted Zone, Irrigation Hub channel/formation study, and an explicit sustainable-farming or direct-spirit-vein response choice. The selected response is a local committed policy only; basin-wide yields, soil recovery, vein/seal changes, and authored downstream consequences are not simulated. This is bounded chapter coverage, not full source-quest parity.',
  'The First Lesson': 'Existing first-lesson tutorial; do not duplicate.',
  [FOUNDATION_QUEST]: 'Two opt-in Journey stages consume existing canonical BREAKTHROUGH evidence: the preparation lead records only the first accepted attempt, while the outcome chapter records a successful Qi Condensation-to-Foundation transition. No preparation/site choice or twelve-meridian count is validated.',
  'Spirit Farming - The First Harvest': 'Verified bounded local chapter preserves test_the_soil and plant_and_harvest through a post-acceptance Bo-Ri soil-test receipt and one local crop-cycle receipt. The pilot requires abstract qi-compost and clean-water applications, planting and watering in Main Field, a 48-tick tending threshold, and a 96-tick growth cycle; these are local balance choices. No seed/compost/water/crop item is created or consumed, no regional yield changes, and no authored reward or full source-story parity is claimed.',
  'Breakthrough - Core Formation': 'A post-acceptance Journey receipt preserves only form_the_core at the outcome level: an actual successful Foundation Establishment Peak-to-Core Formation transition at Mount Zhongyue. The cultivation reducer’s gates, costs, and seeded major-breakthrough roll are local policy; the explicit compression process and soul resistance are not modeled. prepare_for_compression remains unsupported. This bounded Journey chapter does not claim full source-quest/story completion or an authored reward.',
  'Dao Resonance': 'Verified bounded Journey chapter preserves enter_the_cave and reach_step_five through post-acceptance SECLUSION_ENTER and successful SECLUSION_EMERGE receipts in the same mapped cave, with actual Meditation Depth 5 and an emerged result (the source completion condition specifies no qi deviation). The seclusion policy is local; no star-specific insight narrative, authored reward, or full source-story parity is claimed.',
  'Delve - Ruins of the First Sect': 'Preparation-only Journey receipt preserves only enter_the_ruins as a post-acceptance MOVE_AREA from Entrance Pillar to its authored adjacent area Main Hall. No shifting-sand hazard is simulated; reaching Hidden Scripture Room, scripture acceptance, nq_delve_first_sect completion, reward, and full source-story parity remain unsupported. reach_scripture_room is not mapped.',
  'Delve - Blood Ice Caverns': 'Preparation-only Journey route preserves only reach_the_blood_pool through two ordered post-acceptance MOVE_AREA receipts: from the authored Blood Pool into Ritual Chamber, then back into Blood Pool. The blood-pool choice to resist, accept, destroy, or escape, any pool hazard, authored settlement, reward, and full source-story parity remain unsupported; settle_the_pool is unmapped.',
  'Delve - Tomb of the Ancient Saint': 'Preparation-only Journey receipt preserves only pass_the_soldiers as a post-acceptance MOVE_AREA from Entrance Hall into its authored adjacent Trial Chamber. This records passage through the mapped entrance area, not a soldier-combat or formation-unlock result; walk_the_labyrinth, hidden-vault access, authored event/reward, and full source-story parity remain unsupported.',
  'Demonic Base Escape - Tunnel Breakout': 'Preparation-only Journey route preserves only flee_the_tunnels through ordered post-acceptance MOVE_AREA receipts from Junction Chamber to Upper Passage to Surface Exit. Patrols, alerts, combat, emergence beyond the mapped exit area, the nq_demonic_base_escape_last_exit story event, and full source-story parity remain unsupported; leave_by_last_exit is unmapped.',
  'The Drinking Challenge': 'Preparation-only Journey chapter records only fresh post-acceptance contact with Ho Soo-Jin at Cloud Recess Tavern. The contact is not an invitation response or a contest round; outdrinking the merchant/disciple, facing Ho Soo-Jin in the final round, qi-reactive wine effects, win/graceful-defeat outcomes, purse, approval, authored story completion, and full source-story parity remain unsupported. Neither beat_the_first_two nor face_ho_soo_jin is mapped.',
  'Manor Inheritance Competition': 'Preparation-only Journey chapter records only fresh post-acceptance contacts with the catalogued Manor Patriarch Jin-Wei and Manor Elder Sister Jin-Ara. It does not enroll the player in the inheritance contest or establish rival standing; cultivation trials, duels, politics, outside threats, succession outcomes, authored story completion, and full source-story parity remain unsupported. Neither enter_the_contest nor outlast_the_rivals is mapped.',
  "The River's Warning": 'Preparation-only Journey chapter records fresh post-acceptance contact with Ferry Captain Yoon and a public survey of the mapped Spring Path. Neither receipt proves testimony, a deep-channel search, the identity/threat of anything beneath the Everspring River, or a response choice; both search_the_channel and decide_what_to_do remain unmapped.',
  'Crafting - The Rune That Remembers': 'Preparation-only Journey chapter records fresh post-acceptance contact with Formation Elder Chen, a public Observation Deck survey, and two generic Rune Carving practice sessions. This does not prove delivery of unspecified formation components to the unmapped remote array, Chen-supervised instruction, or inscription of a durable ward onto a player-forged blade; spirit-grade transformation and destructive failure outcomes are not modeled. Neither deliver_components nor inscribe_the_ward is mapped.',
  'The Third Shadow': 'Preparation-only Journey chapter records fresh post-acceptance contact with Dam Ho-Yeon at the Seam-Light Shrine; contact does not prove that the player asked about shadow-count recipients or learned the Meridian’s meaning. The stranded boundary-surveyor is not a catalogued NPC, and no receipt records shadow-count results, lantern-code recipients, boundary expansion, or whom to tell. Neither ask_about_the_counts nor choose_whom_to_tell is mapped.',
  "The Blood God's Harvest": 'Preparation-only Journey chapter records the authored post-acceptance route from Bone Marrow River through Transformation Pit into Heart Monastery, plus fresh contact with Bone Mother Gwi-Ok. MOVE_AREA proves only navigation and MEET_NPC proves only contact: no receipt traces the reanimation signal, identifies the harvest source or reclaimed corpses, stops the event, or records a choice about the sustaining power. Neither trace_the_signal nor settle_the_harvest is mapped.',
  'Farm Under Siege - Defend the Harvest': 'Preparation-only Journey chapter records only fresh post-acceptance contact with Grain Mother Yoon at Grain Market Town. The source NPC “The farmland defenders” is not a catalogued actor, and no raider/bandit NPC is present at the quest location. Contact does not prove organizing farmers or speaking to a raider. The separate FIRST_WAVE encounter is at Spirit Beast Forest; regional grain freight records trade logistics, not siege defense or hunger relief. Neither meet_the_raiders nor end_the_siege is mapped.',
  'Spirit Farming - The Qi Parasite': 'Preparation-only Journey chapter records fresh post-acceptance contact with questgiver Grain Master Ho Taek and a public survey of the Depleted Zone. WORLD_EXPEDITION_SURVEY explicitly records public observation, not hidden discovery or a quest outcome. The separate FADING_SOIL_TRACE/STUDY/RESPONSE receipts document soil-qi decline, irrigation-channel/formation-line observations, and a local soil-management choice for the follow-on Fading Soil quest, not parasite identity, infestation source, eradication, or preservation. Neither find_the_parasites nor decide_their_fate is mapped.',
  'The Sealed Heavens - Godshollow Gambit': 'Preparation-only Journey route preserves source objective reach_the_hall through two ordered post-acceptance receipts: same-realm WORLD_EXPEDITION_TRAVEL arrival at Godshollow Core, then MOVE_AREA from the authored arrival area Silence Antechamber into Convergence Hall. No realm crossing/admission, divine hazard, pantheon hearing or nq_godshollow_convention completion, authored reward, or full source-story parity is implemented; hear_the_pantheon remains unsupported.',
  'Spirit Brewing - The First Ferment': 'Verified bounded local chapter preserves prepare_the_jar and finish_the_ferment through an accepted-afterward Brew Sister Yoon contact, equipped starter jar and owned grain sack, a grain-preparation receipt, two scheduled tending receipts across a local 72-tick cycle, bottling, and post-bottle presentation to Yoon. Millet/barley choices, action timing, and the three-day cycle are local policy. The jar/sack are not consumed; no wine item, effect, interruption/disturbance simulation, authored reward, or full source-story parity is claimed.',
  [BLIGHT_QUEST]: 'Local inspection and bounded crop trial only; basin-wide crisis remains unresolved.',
  [MINERAL_QUEST]: 'Verified local chapter preserves both source objective IDs: post-acceptance Gwang-Dol consultation and a committed Alliance report, Remnant Hand research, or black-market-plan decision; the mechanic records only a sealed reference sample and optional local handover/return. Black-market is plan-only: no sale, exposure, payout, transformation, or faction-wide acceptance. This is bounded local coverage, not full source-quest parity.',
  [ANTIDOTE_QUEST]: 'Verified bounded chapter preserves both source objective IDs: a committed receipt for all three sealed collection lots, then a committed local treatment receipt after Poison Sage Mu supervises brewing and dose administration. This is a case-specific fictional pilot only; it creates no generic antidote item, global poison condition, verified cure, patient recovery/survival, or authored reward. This is not full source-quest parity.',
  [WARD_QUEST]: 'Exterior ward inspection only; no entry, breach, diagnosis, or imprisoned-master fate.',
  [FORT_QUEST]: 'Verified bounded chapter preserves both source objective IDs: an actual vanguard repelled followed by a gate watch held through dawn, then exterior ward inspection and a committed local response. It does not simulate the full siege, diagnose or repair the entire Mandate Seal, create a faction-wide effect, or grant an authored reward; this is not full source-quest parity.',
  'Tournament Champion Road': 'Preparation-only Journey lead records post-acceptance contact with Ryu and a Grand Arena survey; it does not satisfy prepare_ryu or win_the_championship, train or equip Ryu, investigate the rival, or resolve a bout.',
  [PERMAFROST_QUEST]: 'Verified bounded Journey chapter preserves explore_the_ruins, press_the_deep, and flee_the_thaw from the existing expedition reducer: the outer-opening receipt, a successful deeper press, and actual travel alive to a mapped safe settlement before the thaw deadline. Failed presses, early/unsafe exits, expiry, and story-only attestations cannot satisfy the chapter; no authored reward or full source-story parity is implied.',
  'Beast Tide Rising': 'Verified bounded chapter preserves objective witness_the_wrongness through the existing local outpost-relief receipt only; acceptance rejects a pre-existing event/story record, and generic attestation cannot satisfy it. The migration cause and wider tide remain unresolved; this is not full source-quest parity.',
  'Sect Initiation - Myeongryang Beast Hall': 'Verified bounded Journey chapter preserves wander_the_forest only from a post-acceptance voluntary approach receipt and meet_the_beast only from the completed committed bond receipt. Acceptance is allowed while the canonical event is merely offered; any progressed/dismissed event record and any story-only outcome is rejected. No authored reward, sect membership, or wider Beast Tide resolution is granted. This is not full source-event parity.',
  'Beast Tide - The First Wave': 'Verified bounded Journey chapter preserves both source objective IDs through the existing first-wave reducer: objective hold_the_palisades is recorded only after all three local waves are held, integrity remains positive, and all six civilians are evacuated; carry_out_proof is recorded only from the committed nq_bt_firstwave report witness. Prior runs and story attestations cannot be credited retroactively; no authored reward, independently targetable beast actors, autonomous beast attacks, or basin-wide migration resolution is added. This is not full source-event parity.',
  'Beast Tide - The Cleansing': 'Verified bounded Journey chapter preserves both source objective IDs through the existing cleansing reducer: reach_the_vein consumes the committed CLEANSING_REACH stamp, while cleanse_or_collapse consumes only the completed nq_bt_cleansing receipt from the matching successful local heal or consent-based collapse plan. Prior runs and dismissed plans cannot be credited retroactively; no authored reward, faction allegiance, basin-wide recovery, or global Seal resolution is granted. The separate trace discovery remains an optional action. This is not full source-event parity.',
  'Beast Tide - The Corrupted Den': 'Verified bounded Journey chapter preserves follow_the_refugees through the committed nq_bt_den report receipt after all three local clues and the mapped exit route. Prior runs and dismissed offers cannot be credited retroactively; no authored reward or inference about repairing the failing Seal is granted. The unmapped interior remains a bounded investigation overlay, not an Ancient Den map or global resolution. This is not full source-event parity.',
  "Beast Tide - The Alpha's Plea": 'Verified bounded Journey chapter preserves both source objective IDs through the existing Alpha reducer: hear_the_alpha records the committed alpha communication, and choose_a_plan records the completed nq_bt_alpha receipt after both communications and the explicit heal-or-destroy choice. Prior encounters, dismissals, and story-only attestations cannot be credited retroactively; no alliance, authored reward, or Cleansing completion is implied. This is not full source-event parity.',
};

function disposition(id) {
  const present = new Set(tags(id).split(','));
  const result = [],chapter = present.has('J') ? journeyByQuest.get(id) : null;
  const verifiedChapter = chapter?.scope === 'verified-chapter';
  if (present.has('J')) {
    if (mechanicNotes[id]) result.push(mechanicNotes[id]);
    else if (chapter.scope === 'preparation') {
      result.push('Journey ledger records preparation evidence only; authored story remains unresolved.');
    } else {
      result.push('Verified mechanical chapter exists; compare its bounded objective scope with the source objectives.');
    }
  }
  if (present.has('C')) {
    const event = eventByQuest.get(id);
    result.push(`Canonical event ${event.eventId}; mapped objective IDs ${event.objectives.join(', ')}; behavior is owned by its event-specific reducer, with no automatic authored rewards.`);
  }
  if (present.has('T') && !verifiedChapter) result.push('Optional trigger offer and contact/survey preparation only; not source objective completion.');
  if (present.has('R') && !verifiedChapter) result.push('Ordered resolution slot exists; generic objective receipt is player-attested, not mechanical proof.');
  if (present.has('M') && mechanicNotes[id] && !result.includes(mechanicNotes[id])) {
    result.push(mechanicNotes[id]);
  }
  if (present.has('N') && !['J', 'T', 'R', 'C', 'M'].some(tag => present.has(tag))) {
    result.push('Starter condition-type index only; no quest objective evidence.');
  }
  if (present.has('L') && !['J', 'T', 'R', 'C', 'M'].some(tag => present.has(tag))) {
    result.push('Life-quest NPC/location lead only; no quest objective evidence.');
  }
  if (!['J', 'T', 'R', 'C', 'M', 'N', 'L'].some(tag => present.has(tag))) {
    result.push('No exact quest-title reference in the reviewed quest runtime/index catalogs.');
  }
  return result.join(' ');
}

const rows = quests.map(([id, quest]) => {
  const objectiveIds = Object.keys(quest.objectives ?? {}).join(', ');
  return `| ${escapeCell(id)} | ${escapeCell(quest.questSource)} | ${escapeCell(quest.questLocation)} | ${escapeCell(quest.completionCondition?.type)} | ${escapeCell(objectiveIds)} | ${tags(id)} | ${escapeCell(disposition(id))} |`;
});
const categoryCounts = Object.fromEntries(Object.entries(categories).map(([tag, set]) => [
  tag,
  [...set].filter(id => Object.hasOwn(source.quests, id)).length,
]));
const distribution = Object.entries(objectiveCounts)
  .sort(([a], [b]) => Number(a) - Number(b))
  .map(([count, questsWithCount]) => `${questsWithCount} with ${count} objective(s)`)
  .join('; ');
const conditions = Object.entries(conditionCounts).map(([condition, count]) => `${count} ${condition}`).join('; ');
const statuses = Object.entries(objectiveStatuses).map(([status, count]) => `${count} ${status}`).join('; ');
const questVisibility = Object.entries(questStatuses).map(([status, count]) => `${count} ${status}`).join('; ');

const report = `# Sealed Heaven Quest Catalog Audit

**Audited:** 2026-12-11

**Source:** \`worldpack/New World.json\`, parsed as JSON data only. No supplied JavaScript or inline trigger script was evaluated.

## Scope and result

- ${quests.length} source quests and ${objectiveTotal} source objectives inventoried. Objective-count distribution: ${distribution}.
- Completion-condition types: ${conditions}. Quest visibility: ${questVisibility}. Objective visibility: ${statuses}.
- Journey has ${journeyChapters.length} opt-in chapters: ${journeyPreparationCount} preparation-only and ${journeyVerifiedCount} bounded receipt-backed.
- Exact quest-title references across current catalogs/indexes: ${mappedTitles.size} of ${quests.length}; ${quests.length - mappedTitles.size} titles have no exact title reference. Category counts overlap: ${Object.entries(categoryCounts).map(([tag, count]) => `${tag}=${count}`).join(', ')}.
- **A title/index match is not evidence.** Trigger rules are opt-in preparation; resolution IDs provide ordered slots whose default is player attestation; condition indexes expose only condition *types*; life-quest indexes are leads. Only dedicated reducers/events that validate real commands and state receipts count as mechanical evidence.

### Evidence tags

- **J** — journey chapter (verified mechanical chapter or preparation-only; see disposition).
- **T** — trigger/preparation rule (contact/survey receipt, not source objective completion).
- **R** — quest-resolution objective slot (generic \`QUEST_RESOLUTION_ATTEST\` is player-authored testimony, not proof or reward).
- **C** — canonical progression event identity/objective IDs; behavior is owned by its event-specific reducer.
- **M** — dedicated bounded mechanic/specialized quest route. Local pilots do not imply full source-story completion.
- **N** — public starter condition-type index only. **L** — questgiver/location lead only.
- **—** — no exact title mapping in the reviewed catalogs/indexes.

## Complete quest/objective crosswalk

The objective-ID column lists every source objective in source order. The disposition describes what the existing engine actually validates; it is not inferred from title similarity.

| Source quest | Source | Location | Completion type | Source objective IDs | References | Evidence disposition |
|---|---|---|---|---|---|---|
${rows.join('\n')}

## Candidate decision

**First Deployment** is now adapted as a bounded local event with both authored objective IDs and command-backed receipts. The drill reducer requires Sergeant Jin contact and the two source-named formations; the field event records coordinated threat/corruption evidence, formation failure, an explicit tactical choice, casualties, survival, Jin's judgment, and the player's final path. See the disposition for local balance choices and omitted persistent beast actors, physical insignia, faction membership, and rewards; this is not full source-event parity.

**Spirit Farming - The Fading Soil** is now a bounded two-objective chapter. It requires a post-acceptance meeting with Grain Master Bo-Ri, traces the source-described 15% decade-long decline from the Depleted Zone, records an Irrigation Hub study of its channels and formation lines, then commits one of the two authored response paths. The choice is journaled as local policy; crop yields, soil recovery, spirit-vein/seal changes, and downstream famine outcomes are not simulated, so this is not full source-quest parity.

**Spirit Grain Blight** is now a bounded chapter that preserves \`examine_the_blight\` and \`save_the_basin\` while binding them only to the existing field-inspection and local-trial-verification receipts. Both receipts must follow chapter acceptance; existing resolution progress cannot be credited retroactively, and player attestation is rejected while the chapter is active. The completed chapter verifies one local plot only; it does not claim basin-wide recovery or add a reward.

**Sect Initiation - Myeongryang Beast Hall** is now a bounded chapter preserving \`wander_the_forest\` and \`meet_the_beast\` through the existing canonical initiation reducer. A post-acceptance voluntary approach supplies the first receipt; only an actual completed voluntary bond supplies the second. Acceptance is allowed when the event is merely offered; any progressed/dismissed event record and story-only outcome is rejected. This grants no authored reward, sect membership, or wider Beast Tide resolution.

**Beast Tide - The First Wave** is now an opt-in bounded chapter preserving \`hold_the_palisades\` and \`carry_out_proof\`. The first objective requires the existing reducer's three held waves, positive integrity, and all six civilians evacuated; the second requires its committed \`nq_bt_firstwave\` report witness with both source objective IDs. Pre-existing runs and story attestations cannot be credited, and an attestation cannot substitute while the chapter is active. The reducer's local defense/evacuation abstraction does not reproduce the authored tactical battle, add independently targetable beast actors, or resolve the wider tide; it adds no reward.

**Beast Tide - The Cleansing** is now an opt-in bounded chapter preserving \`reach_the_vein\` and \`cleanse_or_collapse\`. The first objective consumes the existing \`CLEANSING_REACH\` stamp; the second requires the committed \`nq_bt_cleansing\` receipt and its successful local heal or consent-based collapse plan. A pre-existing run or dismissed plan cannot be credited retroactively. The mapping grants no authored reward, faction allegiance, basin-wide recovery, or global Seal resolution; physical trace discovery remains separate and optional.

**The Master Alchemist's Trial** now has a separate Tower chapter, \`alchemy-tower-trial\`, while the existing \`alchemy-apprenticeship\` practice chapter remains compatible and distinct. The Tower chapter maps both source objective IDs to an accepted-afterward preparation and a successful local refinement receipt. Local rules require three post-acceptance gathered bundles, an owned/equipped cauldron, trained Alchemy, and both scheduled Tower observers; the trial allows at most three attempts. Preparation/attempt time, herb and Qi costs, the seeded success check, and target are explicit local balance choices because the source does not specify them. Success records the source-named product only as a receipt: no pill item, Tower recognition, authored reward, source recipe, or full quest parity is claimed.

**Breakthrough - Foundation Establishment** has a separate preparation-stage Journey lead, \`foundation-breakthrough-preparation\`, while the existing \`foundation-breakthrough\` outcome chapter keeps its ID and behavior. The new lead requires the source canonical quest to be accepted with no earlier attempt, then records its committed first \`BREAKTHROUGH\` attempt after Journey acceptance; this matches the source trigger's stage transition, including a first-try success. It does not prove a chosen preparation/site or count twelve individual meridians. The outcome chapter still requires a successful Foundation Establishment transition; no authored reward is added.

**Spirit Farming - The First Harvest** now has a bounded local crop-cycle chapter preserving \`test_the_soil\` and \`plant_and_harvest\`. It requires a post-acceptance meeting with Bo-Ri and a depleted-soil test, ordered abstract compost/water applications, planting and watering in Main Field, then a 96-tick local growth cycle before a viable harvest receipt. The 48-tick watering threshold and 96-tick cycle are local balance choices; no seed/input/crop item, regional yield, or authored reward is added. A finished Journey chapter is not full authored-story or farming-system parity.

**Spirit Brewing - The First Ferment** now has a bounded local Journey chapter preserving \`prepare_the_jar\` and \`finish_the_ferment\`. It requires post-acceptance contact with Brew Sister Yoon, an owned/equipped starter jar and owned grain sack, then a local millet-or-barley preparation, two tending receipts on days one and two, a 72-tick (3 × 24) cycle, bottling, and a fresh post-bottle presentation to Yoon. These grain choices, action timing, and the cycle are local policy; inputs are not consumed, and no wine item/effect, human-interference or environmental-disturbance simulation, authored reward, or full source-story parity is added.

**Tournament Champion Road** has a preparation-only Journey lead: contact Ryu and survey the Grand Arena after accepting. These receipts do not satisfy either source objective, prepare Ryu through training/equipment/strategy, investigate the rival's System edge, or prove a championship win. No bout, daughter/future outcome, or authored reward is modeled.

Other excluded examples: **Imperial Road Crisis** has General Kwon Taehyung indexed at Iron Gate Fortress, not Boundary Waystation, and no corridor/sabotage/civilian state; **Beast Bond - The First Meeting** overlaps the existing canonical beast-bond trial but its source requires Khen's Sanctuary meadow/trust/trial sequence, so do not create a parallel bond/reward flow; **The River's Warning** has no river-channel anomaly evidence. Already-supported dedicated event/quest routes remain valid existing coverage, not new slices.

**Beast Tide Rising** is now covered by one opt-in chapter that preserves \`witness_the_wrongness\` and consumes only the existing \`nq_bt_rising\` local-relief receipt. Prior story/event records cannot receive retroactive credit, and player attestation is not accepted as evidence. The chapter does not identify the migration cause or resolve the wider tide; this is bounded local coverage, not full source-quest parity.

**Next bounded work:** screen titles for objectives with direct committed reducer receipts and reject title-only mappings or attestation substitutes. No additional quest is claimed by this audit until its objective IDs, acceptance timing, receipt validation, and unresolved mechanics are individually reviewed.
`;

await writeFile('plans/jianghu-sealed-heaven-quest-audit.md', report, 'utf8');
console.log(JSON.stringify({
  path: 'plans/jianghu-sealed-heaven-quest-audit.md',
  quests: quests.length,
  objectives: objectiveTotal,
  objectiveCounts,
  conditionCounts,
  questStatuses,
  objectiveStatuses,
  categoryCounts,
  uniqueTitleReferences: mappedTitles.size,
  unmappedTitles: quests.length - mappedTitles.size,
  journeyChapters: journeyChapters.length,
  journeyPreparationOnly: journeyPreparationCount,
  journeyBoundedReceiptBacked: journeyVerifiedCount,
}, null, 2));
