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
const journeyByQuest = new Map();
for (const row of Object.values(JOURNEY_QUESTS)) {
  const prior = journeyByQuest.get(row.sourceQuest);
  if (!prior || (prior.scope !== 'verified-chapter' && row.scope === 'verified-chapter')) {
    journeyByQuest.set(row.sourceQuest, row);
  }
}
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
  'The Secluded Path': 'Explicitly maps find_a_cave to entering a registered meditation cave after chapter acceptance at Cloud Recess Tavern, then maps walk_the_dao_steps only to emerging alive from that same cave at Meditation Depth 3 or higher. It does not implement the tavern-whispers story script or an authored reward; this is bounded receipt coverage, not full source-story parity.',
  'First Deployment': 'Verified local event preserves both source objective IDs: Jin’s two named formation drills; coordinated multi-species threat and demonic-corruption evidence; formation break; explicit orders/independent choice; deterministic casualties, survival, Jin judgment, and insignia/go-own-way path. Local policy uses a four-person squad and three nonpersistent threat fronts; beasts are not targetable NPC actors, and no physical insignia, faction membership, or reward is granted. This is bounded local coverage, not full source-event parity.',
  'Spirit Farming - The Fading Soil': 'Explicitly maps trace_the_soil and secure_a_response to the post-acceptance Bo-Ri-backed trace of the source-described 15% decade-long decline from the Depleted Zone, the Irrigation Hub channel/formation study, and a committed sustainable-farming or direct-spirit-vein response choice. The selected response is local policy only; basin-wide yields, soil recovery, vein/seal changes, and authored downstream consequences are not simulated. This is bounded chapter coverage, not full source-quest parity.',
  'The First Lesson': 'The existing academy chapter preserves learn_qi_circulation through a post-acceptance FIRST_LESSON_STUDY receipt, then spar_and_finish only through a post-acceptance FIRST_LESSON_COMPLETE receipt whose source ledger binds the controlled spar and Dao choice. Both receipts are validated against persisted source lesson state; no Survival Jade/reward is duplicated and no broader authored-event parity is claimed.',
  "The Master Alchemist's Trial": 'The verified chapter maps source_and_prepare only to a post-acceptance Tower-preparation receipt validating fresh trial-ingredient collection, a real equipped cauldron and trained Alchemy, and both scheduled observers; refine_the_pill is mapped only to a successful observed Vitality Condensation Pill receipt within the three-attempt cap. The recipe formula, checks, costs, and timing are local policy. No physical pill, Tower recognition, authored reward, or source-story completion is granted.',
  [FOUNDATION_QUEST]: 'The bounded outcome chapter preserves open_the_meridians only through the existing successful canonical Qi Condensation-to-Foundation BREAKTHROUGH receipt. Its separate preparation-scope lead records the first accepted attempt but does not verify preparation/site choices; the twelve meridians are not counted individually, and no authored reward is added.',
  'Spirit Farming - The First Harvest': 'Verified bounded local chapter preserves test_the_soil and plant_and_harvest through a post-acceptance Bo-Ri soil-test receipt and one local crop-cycle receipt. The pilot requires abstract qi-compost and clean-water applications, planting and watering in Main Field, a 48-tick tending threshold, and a 96-tick growth cycle; these are local balance choices. No seed/compost/water/crop item is created or consumed, no regional yield changes, and no authored reward or full source-story parity is claimed.',
  'Cultivation - The Spirit Garden': 'Separate Journey stages preserve survey_the_plot only from an accepted, local, equipped Qi Soil Testing Kit receipt recording a depleted reading; the source tool measures soil qi density and contamination, but this pilot treats the finding as depleted qi density and records no contamination result. Filing that preparation-scope stage is required before the separate verified grow_the_garden local cycle (abstract soil preparation, qi-hungry herb planting, two tending receipts, establishment after 96 ticks); counts and timing are local policy. No seed is consumed, harvest/item/reputation/rare-seed access, parasite/weather simulation, regional effect, authored reward, or full source-story parity is claimed.',
  'Breakthrough - Core Formation': 'The bounded chapter maps prepare_for_compression only to a dedicated four-tick qi/dantian preparation receipt at Mount Zhongyue while the player is at Foundation Establishment Peak; the duration is local policy and grants no cultivation advance, resource, or reward. form_the_core maps only to the successful Foundation Establishment Peak-to-Core Formation transition receipt. Explicit core compression and soul resistance are not simulated, and this bounded Journey chapter does not claim full source-quest/story completion or an authored reward.',
  'Breakthrough - The Earth Realm Trial': 'A preparation-scope Journey stage maps only survive_the_trial to a committed successful higher-cultivation step 0→1 Dao Seeking-to-Earth Immortal outcome. This is an outcome proxy only: no call, Gorge entry, personalized Trial of Ascension, fear/attachment test, authored event/reward, or full source-story parity is implemented; answer_the_call remains unsupported. Higher-cultivation requirements, costs, and seeded success threshold are local policy.',
  'Breakthrough - Nascent Soul': 'A preparation-scope Journey chapter preserves only prepare_the_core through a dedicated four-tick receipt at Heaven-Piercing Peak while the player is at Core Formation Peak. The four-tick action is local policy; it grants no cultivation advance, resource, or reward. hatch_the_soul remains unsupported: no Nascent Soul breakthrough or tribulation-lightning survival receipt exists, and this does not claim authored story completion or full source parity.',
  'Beast Bond - Shared Qi': 'A preparation-scope Journey chapter maps begin_qi_drills only to three dedicated eight-tick receipts. Each requires the actual living, persistent bonded beast co-located with the player and Iron Bear Khen present in the same mapped Sanctuary area throughout the session. This is a local synchronization-drill proxy: it creates no combined technique, stat/resource change, authored story completion, or reward; shape_combined_technique remains unsupported.',
  'Beast Bond - The First Hunt': 'Preparation-scope local boundary-track and bonded-pair receipts map both source objective IDs only to a bounded adaptation. A four-tick dedicated track at Spirit Spring reserves one local target and binds the actual canonical bonded beast; Spirit Spring is an engine-local boundary-arena overlay, not an authored Sanctuary boundary or map change. A dedicated deterministic one-target group encounter requires that same living bonded beast and credits defeat only when the target is killed and both player and companion survive; the local ledger caps dedicated attempts at 16 total. Generic NPC/group combat cannot create either receipt. Corruption effects, authored trust/stat progression, authored story completion, and rewards are not simulated; this is not full source-quest parity.',
  'Void Walker Evacuation': 'A preparation-scope chapter maps only meet_void_echo_seven to a dedicated refuge-needs briefing receipt lasting two ticks after acceptance at the mapped Dimensional Breach Point. A fresh meeting with Void Echo Seven is required; the receipt records the reported dimensional losses, the tradeoff mass evacuation poses to the greater Formation, and the refuge-scale stabilization needs. broker_the_exodus remains unsupported: no bargaining, evacuation agreement, dimensional stabilization, authored story completion, reward, or full source-quest parity is claimed.',
  "Fortune Teller's Prophecy": 'A preparation-scope chapter maps ask_jina_for_a_reading only to a dedicated post-acceptance FORTUNE_TELLER_READING receipt with fresh contact and Fortune Teller Jina co-present at Fortune Lane; it charges the source-catalogued five Spirit Stones. A separate local response-choice receipt records prevent/fulfill/disprove after the reading but does not establish the source month-end deadline; the runtime has no campaign calendar, so act_on_the_prophecy remains unsupported/unmapped. No prophecy text/content, event, resulting outcome, authored story completion, reward, or full source-quest parity is claimed; meet_the_prophecy remains unsupported.',
  'Sect Initiation - Celestial Pill Tower': 'A preparation-scope Journey stage preserves refine_the_pill through a successful local Qi Condensation Pill trial, reach_for_spirit_grade through one genuine paid Spirit-grade attempt where either result counts, and answer_the_question through one judged local interview with the scheduled Senior Pill Elder Ryu. The interview uses a bounded answer set: change/transformation is locally accepted; power/profit/pill are locally rejected. All three receipts require fresh Journey evidence and the Refinement Tower. Seeded Alchemy targets, 2-/4-Qi costs, 8-/12-/4-tick actions, and this closed-choice judgment are local policy, not source balance or open-ended dialogue. No pill item, Tower membership, recipe-archive access, training, reward, or authored story completion is granted.',
  'Dao Resonance': 'Explicitly maps enter_the_cave to a post-acceptance SECLUSION_ENTER receipt and reach_step_five only to a successful SECLUSION_EMERGE receipt from that same mapped cave at actual Meditation Depth 5. The emerged terminal excludes qi deviation, matching the source completion condition. The seclusion policy is local; no star-specific insight narrative, authored reward, or full source-story parity is claimed.',
  "Demon Lord's Wrath - Reach the Boundary": 'The preparation-only Journey receipt proves a fresh public-map arrival at Boundary Waystation, but records no Cult exit-sealing deadline; run_for_the_waystation therefore remains unmapped. No boundary-crossing receipt exists, so cross_the_boundary also remains unmapped. The authored story remains unresolved; this route is not full source-quest parity.',
  'Delve - Ruins of the First Sect': 'Preparation-only Journey explicitly maps only enter_the_ruins to a post-acceptance MOVE_AREA from Entrance Pillar to its authored adjacent area Main Hall. No shifting-sand hazard is simulated; reaching Hidden Scripture Room, scripture acceptance, nq_delve_first_sect completion, reward, and full source-story parity remain unsupported. reach_scripture_room is not mapped.',
  'Delve - Blood Ice Caverns': 'Preparation-only Journey route preserves only reach_the_blood_pool through two ordered post-acceptance MOVE_AREA receipts: from the authored Blood Pool into Ritual Chamber, then back into Blood Pool. The blood-pool choice to resist, accept, destroy, or escape, any pool hazard, authored settlement, reward, and full source-story parity remain unsupported; settle_the_pool is unmapped.',
  'Delve - Tomb of the Ancient Saint': 'A preparation-scope Journey stage maps pass_the_soldiers to a post-acceptance MOVE_AREA from Entrance Hall into Trial Chamber, and walk_the_labyrinth to ordered post-acceptance movement from Trial Chamber back to Entrance Hall and then into Hidden Vault. This proves only traversal on the local static area map: stone-soldier combat, formation unlocking, shifting-chamber hazards, vault contents/acceptance, authored event/reward, and full source-story parity remain unsupported.',
  'The Sealed Heavens - Anchor Repair': 'A preparation-scope Journey route maps reach_first_anchor only as ordered post-acceptance MOVE_AREA receipts from Cloud Monastery through Meditation Peak into Spirit Vein Shrine, where the supplied location description places a Wudang anchor fragment. This is a navigation proxy only: no data acquisition/transfer, confirmation that this is the first failing anchor, fault diagnosis, stabilization of two anchors, authored reward, or full source-story parity is implemented; stabilize_two_anchors remains unmapped.',
  'The Auction Heist - Escape the City': 'A preparation-scope Journey stage maps escape_the_city only through a post-acceptance, living WORLD_EXPEDITION_TRAVEL from Heavenly Market City to linked Jade Throne City. This proves departure from the mapped city location only: taking the Lotus, sealed-gate timing, pursuit, alternate escape routes, nq_auction_heist_escape, authored rewards, and full source-story parity remain unsupported; take_the_lotus is unmapped.',
  'Demonic Base Escape - Tunnel Breakout': 'A preparation-scope Journey route maps flee_the_tunnels through ordered post-acceptance MOVE_AREA receipts from Junction Chamber to Upper Passage to Surface Exit, then maps leave_by_last_exit through actual same-realm WORLD_EXPEDITION_TRAVEL from Bloodhollow Escape Tunnels to Marrowdeep. Travel requires a live player and departure from the tunnels’ Surface Exit; this is a local mapped exit proxy only. Patrols, alerts, combat, pursuit/last-obstruction simulation, the nq_demonic_base_escape_last_exit story event, rewards, and full source-story parity remain unsupported.',
  'The Drinking Challenge': 'A preparation-only Journey chapter records fresh Ho Soo-Jin contact; a separate receipt-backed stage maps beat_the_first_two only after two seeded local wins over abstract merchant/disciple roles, then maps face_ho_soo_jin after one completed seeded final round where either result counts. Style choices, score targets, and four-tick actions are local policy. No actual opponents, rice wine, qi-reactive intoxication, prize purse, tavern reputation, Ho Soo-Jin approval, or authored story completion is granted; this is not full source-story parity.',
  'Manor Inheritance Competition': 'Preparation-only Journey chapter records only fresh post-acceptance contacts with the catalogued Manor Patriarch Jin-Wei and Manor Elder Sister Jin-Ara. It does not enroll the player in the inheritance contest or establish rival standing; cultivation trials, duels, politics, outside threats, succession outcomes, authored story completion, and full source-story parity remain unsupported. Neither enter_the_contest nor outlast_the_rivals is mapped.',
  "The River's Warning": 'Preparation-only Journey chapter records fresh post-acceptance contact with Ferry Captain Yoon and a public survey of the mapped Spring Path. Neither receipt proves testimony, a deep-channel search, the identity/threat of anything beneath the Everspring River, or a response choice; both search_the_channel and decide_what_to_do remain unmapped.',
  'Crafting - The Rune That Remembers': 'Preparation-only Journey chapter records fresh post-acceptance contact with Formation Elder Chen, a public Observation Deck survey, and two generic Rune Carving practice sessions. This does not prove delivery of unspecified formation components to the unmapped remote array, Chen-supervised instruction, or inscription of a durable ward onto a player-forged blade; spirit-grade transformation and destructive failure outcomes are not modeled. Neither deliver_components nor inscribe_the_ward is mapped.',
  'The Third Shadow': 'Preparation-only Journey chapter records fresh post-acceptance contact with Dam Ho-Yeon at the Seam-Light Shrine; contact does not prove that the player asked about shadow-count recipients or learned the Meridian’s meaning. The stranded boundary-surveyor is not a catalogued NPC, and no receipt records shadow-count results, lantern-code recipients, boundary expansion, or whom to tell. Neither ask_about_the_counts nor choose_whom_to_tell is mapped.',
  'Crafting - The First Blade': 'Preparation-only Journey chapter records fresh contact with Forge Master Yun, a Main Forge survey, and two generic Blacksmithing practice receipts. These do not acquire Star Iron Ore from the safe shaft or record forging a stable qi-marked weapon at Yun’s anvil; neither gather_star_iron nor forge_your_blade is mapped. Authored story completion remains unresolved.',
  "The Blood God's Harvest": 'Preparation-only Journey chapter records the authored post-acceptance route from Bone Marrow River through Transformation Pit into Heart Monastery, plus fresh contact with Bone Mother Gwi-Ok. MOVE_AREA proves only navigation and MEET_NPC proves only contact: no receipt traces the reanimation signal, identifies the harvest source or reclaimed corpses, stops the event, or records a choice about the sustaining power. Neither trace_the_signal nor settle_the_harvest is mapped.',
  'Farm Under Siege - Defend the Harvest': 'Preparation-only Journey chapter records only fresh post-acceptance contact with Grain Mother Yoon at Grain Market Town. The source NPC “The farmland defenders” is not a catalogued actor, and no raider/bandit NPC is present at the quest location. Contact does not prove organizing farmers or speaking to a raider. The separate FIRST_WAVE encounter is at Spirit Beast Forest; regional grain freight records trade logistics, not siege defense or hunger relief. Neither meet_the_raiders nor end_the_siege is mapped.',
  'Spirit Farming - The Qi Parasite': 'A separate preparation chapter records fresh post-acceptance contact with Grain Master Ho Taek and a public Depleted Zone survey; neither proves discovery. The verified chapter preserves find_the_parasites and decide_their_fate through one plot-local qi-parasite signature receipt and an explicit eradicate-or-preserve-for-study disposition. It does not simulate actual eradication, research results, infestation scale/spread, crop recovery, rewards, or regional effects; this is bounded coverage, not full source-quest parity.',
  'The Sealed Heavens - Godshollow Gambit': 'Preparation-only Journey route preserves source objective reach_the_hall through two ordered post-acceptance receipts: same-realm WORLD_EXPEDITION_TRAVEL arrival at Godshollow Core, then MOVE_AREA from the authored arrival area Silence Antechamber into Convergence Hall. No realm crossing/admission, divine hazard, pantheon hearing or nq_godshollow_convention completion, authored reward, or full source-story parity is implemented; hear_the_pantheon remains unsupported.',
  'Spirit Brewing - The First Ferment': 'Verified bounded local chapter preserves prepare_the_jar and finish_the_ferment through an accepted-afterward Brew Sister Yoon contact, equipped starter jar and owned grain sack, a grain-preparation receipt, two scheduled tending receipts across a local 72-tick cycle, bottling, and post-bottle presentation to Yoon. The separate brewing-preparation chapter records only contact, a public Brew House survey, and generic Spirit Brewing practice; those receipts do not map either source objective. Millet/barley choices, action timing, and the three-day cycle are local policy. The jar/sack are not consumed; no wine item, effect, interruption/disturbance simulation, authored reward, or full source-story parity is claimed.',
  [BLIGHT_QUEST]: 'The verified chapter maps examine_the_blight only from a post-acceptance Farmer Soo-Jin field-inspection receipt. It also records a separate one-plot trial, but that bounded verification does not prove the basin saved or complete source objective save_the_basin; basin-wide restoration, purification/adaptation results, and full source-story parity remain unsupported.',
  [MINERAL_QUEST]: 'Explicitly maps hear_gwang_dol to the post-acceptance Gwang-Dol consultation and decide_the_stones to the committed choice of Alliance-report plan, Remnant Hand research plan, or black-market plan. Journey credit records the choice only; optional local sample handover or return does not change that decision receipt. Black-market remains plan-only: no sale, exposure, payout, stone transformation, or faction-wide acceptance. This is bounded local coverage, not full source-quest parity.',
  [ANTIDOTE_QUEST]: 'Explicitly maps gather_ingredients only after all three sealed collection lots are committed, then maps brew_and_treat only after Poison Sage Mu supervises brewing and dose administration and the local treatment receipt is committed. This is a case-specific fictional pilot only; treatment does not prove cure, recovery, or survival, and creates no generic antidote item, global poison condition, or authored reward. This is not full source-quest parity.',
  [WARD_QUEST]: 'Explicitly maps investigate_the_wards only to the post-acceptance Monk Jin-Tae consultation and committed exterior ward-inspection receipt. The receipt proves examination of the sealed exterior, not detection/diagnosis of the whispered corruption, entry, ward breach, or the imprisoned master’s fate; settle_the_master remains unsupported.',
  [FORT_QUEST]: 'Explicitly maps hold_the_wall only after the local scenario vanguard is repelled and the gate is held through dawn; this does not establish a full siege or that Captain Yeo-Ra fought beside the player. Maps resolve_the_seal_flaw only to exterior ward inspection and a committed local repair/report/conceal choice. The receipt records disturbed exterior support and a local response, not the hidden cause or diagnosis/repair of the entire Mandate Seal. No faction-wide effect or authored reward is granted; this is not full source-quest parity.',
  'Tournament Champion Road': 'Preparation-only Journey lead records post-acceptance contact with Ryu and a Grand Arena survey; it does not satisfy prepare_ryu or win_the_championship, train or equip Ryu, investigate the rival, or resolve a bout.',
  [PERMAFROST_QUEST]: 'Explicitly maps explore_the_ruins, press_the_deep, and flee_the_thaw to the outer-opening search/exploration receipt, successful deeper-entry receipt, and actual travel alive to a mapped safe settlement before the local thaw deadline. The opening proves exploration only, not artifact discovery or acquisition; hazard costs, deadlines, and safe destinations are bounded local policy. Failed presses, early/unsafe exits, expiry, and story-only attestations cannot satisfy the chapter; no authored reward or full source-story parity is implied.',
  'Beast Tide Rising': 'Explicitly maps witness_the_wrongness through the existing local outpost-relief receipt only; acceptance rejects a pre-existing event/story record, and generic attestation cannot satisfy it. The receipt proves local witnessing and aid, not the migration cause or resolution of the wider tide; this is not full source-quest parity.',
  'Sect Initiation - Myeongryang Beast Hall': 'Explicitly maps wander_the_forest only from a post-acceptance voluntary approach receipt and meet_the_beast only from the completed committed bond receipt. Acceptance is allowed while the canonical event is merely offered; any progressed/dismissed event record and any story-only outcome is rejected. No authored reward, sect membership, or wider Beast Tide resolution is granted. This is not full source-event parity.',
  'Beast Tide - The First Wave': 'Explicitly maps hold_the_palisades and carry_out_proof through the existing first-wave reducer: hold_the_palisades is recorded only after all three local waves are held, integrity remains positive, and all six civilians are evacuated; carry_out_proof is recorded only from the committed nq_bt_firstwave report witness. Prior runs and story attestations cannot be credited retroactively; no authored reward, independently targetable beast actors, autonomous beast attacks, or basin-wide migration resolution is added. This is not full source-event parity.',
  'Beast Tide - The Cleansing': 'Explicitly maps reach_the_vein to the committed CLEANSING_REACH stamp and cleanse_or_collapse to the completed nq_bt_cleansing receipt from a successful bounded local heal or consent-based collapse plan. Prior runs and dismissed plans cannot be credited retroactively; no authored reward, faction allegiance, basin-wide recovery, or global Seal resolution is granted. The separate trace discovery remains an optional action. This is not full source-event parity; the local heal/collapse mechanics are not a full alchemy or Beast Hall faction simulation.',
  'Beast Tide - The Corrupted Den': 'Explicitly maps follow_the_refugees through the committed nq_bt_den report receipt after all three local clues and the mapped exit route; the final clue ties corrupted spirit-vein qi in the roots to beast flight/mutation and records a link to the failing Seal. Prior runs and dismissed offers cannot be credited retroactively; the clue is not proof of how to repair the Seal. The unmapped interior remains a bounded investigation overlay, not an Ancient Den map or global resolution; no authored reward or full source-event parity is claimed.',
  "Beast Tide - The Alpha's Plea": 'Explicitly maps hear_the_alpha to the committed alpha communication plus the scheduled Beast Hall objection, and choose_a_plan to the completed nq_bt_alpha receipt after both perspectives and an explicit heal-or-destroy choice. This records the decision only, not vein healing/destruction, an alliance, authored reward, or Cleansing completion. Prior encounters, dismissals, and story-only attestations cannot be credited retroactively; this is not full source-event parity.',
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
    result.push(mechanicNotes[id] ?? 'No exact quest-title reference in the reviewed quest runtime/index catalogs.');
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

**Audited:** 2026-12-19

**Source:** \`worldpack/New World.json\`, parsed as JSON data only. No supplied JavaScript or inline trigger script was evaluated.

## Scope and result

- ${quests.length} source quests and ${objectiveTotal} source objectives inventoried. Objective-count distribution: ${distribution}.
- Completion-condition types: ${conditions}. Quest visibility: ${questVisibility}. Objective visibility: ${statuses}.
- Journey has ${journeyChapters.length} opt-in chapters: ${journeyPreparationCount} preparation-scope and ${journeyVerifiedCount} bounded receipt-backed.
- Exact quest-title references across current catalogs/indexes: ${mappedTitles.size} of ${quests.length}; ${quests.length - mappedTitles.size} titles have no exact title reference. Category counts overlap: ${Object.entries(categoryCounts).map(([tag, count]) => `${tag}=${count}`).join(', ')}.
- **A title/index match is not evidence.** Trigger rules are opt-in preparation; resolution IDs provide ordered slots whose default is player attestation; condition indexes expose only condition *types*; life-quest indexes are leads. Only dedicated reducers/events that validate real commands and state receipts count as mechanical evidence.

### Evidence tags

- **J** — journey chapter (verified mechanical chapter or preparation-scope; see disposition).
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

**Beast Bond - Shared Qi** is a separate preparation-scope chapter that maps only \`begin_qi_drills\`. Three dedicated eight-tick receipts require a living persistent bonded beast and Iron Bear Khen co-located through each full session, after a fresh post-acceptance contact with Khen. The duration and local drill abstraction are engine policy. It grants no combined technique, stat/resource changes, authored completion, or reward; \`shape_combined_technique\` remains unsupported.

**Beast Bond - The First Hunt** now has a preparation-scope local boundary-track and bonded-pair chapter for both source objective IDs. A dedicated four-tick receipt tracks a reserved local target with the canonical bonded beast at Spirit Spring, an engine-local boundary overlay rather than an authored map area. A dedicated deterministic one-target encounter credits a kill only when both player and bonded companion survive, with a local cap of 16 dedicated attempts. Generic NPC/group combat creates no hunt credit. No authored corruption mechanics, trust stat, story completion, loot, reward, or source-map change is implemented; this is not full source parity.

**Void Walker Evacuation** has a preparation-scope chapter that maps only \`meet_void_echo_seven\`. After acceptance, the player must meet Void Echo Seven and record a dedicated two-tick briefing at the already-mapped Dimensional Breach Point. The receipt states the dimensional losses, the mass-evacuation tradeoff, and the refuge-scale stabilization needs. \`broker_the_exodus\` remains unsupported: no negotiation, agreement, dimensional stabilization, authored story completion, or reward is implemented.

**Beast Tide - The First Wave** is now an opt-in bounded chapter preserving \`hold_the_palisades\` and \`carry_out_proof\`. The first objective requires the existing reducer's three held waves, positive integrity, and all six civilians evacuated; the second requires its committed \`nq_bt_firstwave\` report witness with both source objective IDs. Pre-existing runs and story attestations cannot be credited, and an attestation cannot substitute while the chapter is active. The reducer's local defense/evacuation abstraction does not reproduce the authored tactical battle, add independently targetable beast actors, or resolve the wider tide; it adds no reward.

**Beast Tide - The Cleansing** is now an opt-in bounded chapter preserving \`reach_the_vein\` and \`cleanse_or_collapse\`. The first objective consumes the existing \`CLEANSING_REACH\` stamp; the second requires the committed \`nq_bt_cleansing\` receipt and its successful local heal or consent-based collapse plan. A pre-existing run or dismissed plan cannot be credited retroactively. The mapping grants no authored reward, faction allegiance, basin-wide recovery, or global Seal resolution; physical trace discovery remains separate and optional.

**The Master Alchemist's Trial** now has a separate Tower chapter, \`alchemy-tower-trial\`, while the existing \`alchemy-apprenticeship\` practice chapter remains compatible and distinct. The Tower chapter maps both source objective IDs to an accepted-afterward preparation and a successful local refinement receipt. Local rules require three post-acceptance gathered bundles, an owned/equipped cauldron, trained Alchemy, and both scheduled Tower observers; the trial allows at most three attempts. Preparation/attempt time, herb and Qi costs, the seeded success check, and target are explicit local balance choices because the source does not specify them. Success records the source-named product only as a receipt: no pill item, Tower recognition, authored reward, source recipe, or full quest parity is claimed.

**Breakthrough - Foundation Establishment** has a separate preparation-scope Journey lead and verified outcome chapter. Only \`open_the_meridians\` is explicitly source-mapped to a successful canonical Qi Condensation-to-Foundation \`BREAKTHROUGH\` receipt. The preparation lead still records the first accepted attempt, including a first-try success, but does not prove the chosen preparation/site; the runtime does not count twelve individual meridians. No authored reward is added.

**Spirit Farming - The First Harvest** now has a bounded local crop-cycle chapter preserving \`test_the_soil\` and \`plant_and_harvest\`. It requires a post-acceptance meeting with Bo-Ri and a depleted-soil test, ordered abstract compost/water applications, planting and watering in Main Field, then a 96-tick local growth cycle before a viable harvest receipt. The 48-tick watering threshold and 96-tick cycle are local balance choices; no seed/input/crop item, regional yield, or authored reward is added. A finished Journey chapter is not full authored-story or farming-system parity.

**Spirit Brewing - The First Ferment** now has a bounded local Journey chapter preserving \`prepare_the_jar\` and \`finish_the_ferment\`. It requires post-acceptance contact with Brew Sister Yoon, an owned/equipped starter jar and owned grain sack, then a local millet-or-barley preparation, two tending receipts on days one and two, a 72-tick (3 × 24) cycle, bottling, and a fresh post-bottle presentation to Yoon. These grain choices, action timing, and the cycle are local policy; inputs are not consumed, and no wine item/effect, human-interference or environmental-disturbance simulation, authored reward, or full source-story parity is added.

**Cultivation - The Spirit Garden** has separate bounded stages: the accepted, local Qi Soil Testing Kit receipt preserves \`survey_the_plot\` as a depleted soil-qi-density finding; the tool can measure density and contamination, but this pilot records no contamination result. Filing this preparation-scope objective stage is required before the verified local \`grow_the_garden\` cycle. Abstract soil preparation, planting qi-hungry herbs, two tending actions, and establishment after a 96-tick Garden of Ages cycle are local policy. No seed is consumed, harvest or rare ingredient is produced, reputation or seed-vault access is granted, parasite/weather behavior is simulated, regional state changes, or authored reward/full source-story parity claimed.

**Spirit Farming - The Qi Parasite** now has a verified chapter preserving \`find_the_parasites\` and \`decide_their_fate\` after its separate Ho Taek-contact/public-survey preparation is filed. A plot-local command records one qi-parasite signature beneath the Depleted Zone; a second command records the player's eradicate-or-preserve-for-study disposition. Neither action simulates actual eradication or research results, and no population scale/spread, crop recovery, reward, or regional effect is modeled. This is bounded objective coverage, not full source-quest parity.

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
