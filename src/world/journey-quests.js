/** Versioned, opt-in journey chapters driven by committed mechanical evidence.
 * Public quest identities anchor the chapters. Preparation chapters never set
 * authored quest completion, execute story prose, or create authored rewards. */
import {canonical,safeAdd} from '../core/crypto.js';
import {SOURCE_SHA256} from '../source-systems/data/public-registry.js';
import {PUBLIC_START_QUESTS} from '../source-systems/data/public-quest-index.js';
import {RPG_SECLUSION_AREAS} from '../source-systems/rpg-progression.js';
import {AREA_PATHS,AREA_RULES_SHA256} from './area-rules.js';
import {exactKeys as exact,integer as int,plainRecord} from './world-contracts.js';
import {manualOrReviewedV3} from '../ai/reviewed-actions-v3.js';
import {BLIGHT_QUEST,BLIGHT_POLICY,BLIGHT_INSPECT_TICKS,BLIGHT_VERIFY_TICKS,MINERAL_QUEST,MINERAL_POLICY,MINERAL_ROUTES,MINERAL_HEAR_TICKS,MINERAL_DECIDE_TICKS,ANTIDOTE_QUEST,ANTIDOTE_POLICY,ANTIDOTE_LOTS,ANTIDOTE_TREAT_TICKS,WARD_QUEST,FORT_QUEST,SEAL_POLICY,SEAL_CHOICES,PERMAFROST_QUEST} from './quest-resolution.js';
import {EXPEDITION_RULES} from './quest-expedition.js';
import {BEAST_TIDE_QUEST,FIELD_HELP} from './quest-field-event.js';
import {CANONICAL_PROGRESSION_CATALOG} from './canonical-progression-catalog.js';
import {CIVILIANS,INITIAL_INTEGRITY,WAVE_COUNT} from './first-wave.js';
import {ALCHEMY_TRIAL_LOCATION,ALCHEMY_TRIAL_AREA,ALCHEMY_TRIAL_PRODUCT} from './alchemy-trial.js';
import {PILL_TOWER_INITIATION_LOCATION,PILL_TOWER_INITIATION_AREA,PILL_TOWER_INITIATION_PRODUCT,PILL_TOWER_INITIATION_INTERVIEW_TICKS} from './pill-tower-initiation.js';
import {DRINKING_CHALLENGE_JOURNEY_ID,DRINKING_CHALLENGE_PREPARATION_ID,DRINKING_CHALLENGE_LOCATION,DRINKING_CHALLENGE_ROUND_TICKS} from './drinking-challenge.js';
import {NASCENT_SOUL_CORE_PREPARATION_ID,NASCENT_SOUL_CORE_PREPARATION_LOCATION,NASCENT_SOUL_CORE_PREPARATION_TICKS} from './nascent-soul-preparation.js';
import {CORE_FORMATION_PREPARATION_ID,CORE_FORMATION_PREPARATION_LOCATION,CORE_FORMATION_PREPARATION_TICKS} from './core-formation-preparation.js';
import {BEAST_BOND_QI_QUEST_ID,BEAST_BOND_QI_TICKS} from './beast-bond-qi.js';
import {BEAST_FIRST_HUNT_QUEST_ID,BEAST_FIRST_HUNT_LOCATION,BEAST_FIRST_HUNT_AREA,BEAST_FIRST_HUNT_ARENA,BEAST_FIRST_HUNT_TARGET_ID,BEAST_FIRST_HUNT_TRACK_TICKS,bondedHuntCompanionId} from './beast-bond-first-hunt.js';
import {VOID_WALKER_BRIEFING_ID,VOID_WALKER_BRIEFING_NPC,VOID_WALKER_BRIEFING_LOCATION,VOID_WALKER_BRIEFING_FACTS,VOID_WALKER_BRIEFING_TICKS} from './void-walker-briefing.js';
import {FORTUNE_TELLER_READING_ID,FORTUNE_TELLER_READING_NPC,FORTUNE_TELLER_READING_LOCATION,FORTUNE_TELLER_READING_AREA,FORTUNE_TELLER_READING_FACTS,FORTUNE_TELLER_READING_FEE} from './fortune-teller-reading.js';
import {FORTUNE_TELLER_PROPHECY_CHOICES,FORTUNE_TELLER_PROPHECY_FACTS} from './fortune-teller-prophecy-choice.js';
import {FIRST_HARVEST_LOCATION,FIRST_HARVEST_AREA,FIRST_HARVEST_CYCLE_TICKS} from './first-harvest.js';
import {FIRST_FERMENT_ACTION_TICKS,FIRST_FERMENT_JOURNEY_ID,FIRST_FERMENT_QUEST,FIRST_FERMENT_CYCLE_TICKS} from './first-ferment.js';
import {SPIRIT_GARDEN_JOURNEY_ID,SPIRIT_GARDEN_QUEST,SPIRIT_GARDEN_LOCATION,SPIRIT_GARDEN_AREA,SPIRIT_GARDEN_SOIL_TEST_TICKS} from './spirit-garden-survey.js';
import {SPIRIT_GARDEN_GROWTH_JOURNEY_ID,SPIRIT_GARDEN_GROWTH_CYCLE_TICKS,SPIRIT_GARDEN_GROWTH_ACTION_TICKS,SPIRIT_GARDEN_GROWTH_KINDS} from './spirit-garden-growth.js';
import {SPIRIT_FARMING_PARASITE_JOURNEY_ID,SPIRIT_FARMING_PARASITE_PREPARATION_ID,SPIRIT_FARMING_PARASITE_QUEST,SPIRIT_FARMING_PARASITE_ACTION_TICKS,SPIRIT_FARMING_PARASITE_KINDS} from './spirit-farming-parasite.js';
import {WORLD_EXPEDITION_LOCATIONS,WORLD_EXPEDITION_LINKS} from './world-exploration.js';

export const JOURNEY_QUEST_KINDS=Object.freeze(['JOURNEY_QUESTS_ENABLE','JOURNEY_QUEST_ACCEPT','JOURNEY_QUEST_CLAIM']);
export const JOURNEY_QUEST_FORMAT='jianghu-journey-quests-v1';
export const JOURNEY_QUEST_POLICY='committed-evidence-chapters-v1';
const DEMON_LORD_BOUNDARY_ID='demon-lord-boundary-preparation',DEMON_LORD_BOUNDARY_ORIGIN='Ice Fiend Fortress',DEMON_LORD_BOUNDARY_DESTINATION='Boundary Waystation';
const GODSHOLLOW_ROUTE_ID='godshollow-gambit-route',GODSHOLLOW_LOCATION='Godshollow Core';
const GODSHOLLOW_ROUTE_ORIGIN="Jade Emperor's Garden";
const CORE_FORMATION_ID=CORE_FORMATION_PREPARATION_ID,CORE_FORMATION_LOCATION=CORE_FORMATION_PREPARATION_LOCATION;
const EARTH_REALM_TRIAL_ID='earth-realm-trial-outcome';
  /** @typedef {{id:string,label:string,type:'contact'|'survey'|'area-route'|'training'|'gather'|'craft'|'lesson'|'lesson-study'|'foundation'|'foundation-attempt'|'cultivation-breakthrough'|'higher-cultivation-breakthrough'|'nascent-soul-core-preparation'|'core-formation-preparation'|'beast-bond-qi-drills'|'beast-first-hunt-tracking'|'beast-first-hunt-pairing'|'void-walker-refuge-briefing'|'fortune-teller-reading'|'fortune-teller-choice'|'seclusion-entry'|'seclusion'|'deployment-drill'|'deployment-event'|'fading-soil-study'|'fading-soil-response'|'first-harvest-soil-test'|'first-harvest-crop-cycle'|'first-ferment-preparation'|'first-ferment-presentation'|'spirit-garden-soil-survey'|'spirit-garden-growth'|'qi-parasite-probe'|'qi-parasite-disposition'|'world-arrival'|'blight-inspection'|'blight-trial-verification'|'mineral-hearing'|'mineral-decision'|'antidote-gathering'|'antidote-treatment'|'frontier-defense'|'frontier-seal-decision'|'beast-tide-opening'|'first-wave-hold'|'first-wave-proof'|'vein-reach'|'vein-resolution'|'corrupted-den-report'|'alpha-hearing'|'alpha-plan'|'beast-hall-approach'|'beast-hall-bond'|'permafrost-exploration'|'permafrost-deep'|'permafrost-escape'|'pagoda-ward-inspection'|'alchemy-trial-preparation'|'alchemy-trial-refinement'|'pill-tower-initiation-refinement'|'pill-tower-spirit-grade-attempt'|'pill-tower-interview-answer'|'drinking-challenge-first-two'|'drinking-challenge-final',target:number,name?:string,location?:string,fromLocation?:string,area?:string,fromArea?:string,toArea?:string,locationId?:string,minimumDepth?:number}} JourneyObjective */
/** @typedef {{id:string,label:string,sourceQuest:string,sourceObjectiveIds?:readonly string[],scope:'verified-chapter'|'preparation',location:string,story?:string,objectives:readonly JourneyObjective[]}} JourneyDefinition */
/** @param {JourneyDefinition} definition */
function definition(definition){return Object.freeze({...definition,...(definition.sourceObjectiveIds?{sourceObjectiveIds:Object.freeze([...definition.sourceObjectiveIds])}:{}),objectives:Object.freeze(definition.objectives.map(row=>Object.freeze({...row})))});}
/** @type {Readonly<Record<string,JourneyDefinition>>} */
export const JOURNEY_QUESTS=Object.freeze(Object.fromEntries([
  definition({id:'academy-first-lesson',label:'Academy: finish the first lesson',sourceQuest:'The First Lesson',sourceObjectiveIds:['learn_qi_circulation','spar_and_finish'],scope:'verified-chapter',location:'White Jade Academy',story:'White Jade Initiate',objectives:[
   {id:'learn_qi_circulation',label:'Study Qi Circulation after accepting this chapter.',type:'lesson-study',target:1},
   {id:'finish-lesson',label:'Complete The First Lesson after accepting this chapter.',type:'lesson',target:1}]}),
 definition({id:'foundation-breakthrough-preparation',label:'Foundation Establishment: begin the breakthrough',sourceQuest:'Breakthrough - Foundation Establishment',scope:'preparation',location:'',objectives:[
  {id:'prepare_to_break_through',label:'Begin an accepted canonical breakthrough attempt; preparation and site choices are not verified.',type:'foundation-attempt',target:1}]}),
  definition({id:'foundation-breakthrough',label:'Establish a cultivation foundation',sourceQuest:'Breakthrough - Foundation Establishment',sourceObjectiveIds:['open_the_meridians'],scope:'verified-chapter',location:'',objectives:[
  {id:'foundation',label:'Achieve Foundation Establishment through an actual breakthrough.',type:'foundation',target:1}]}),
    definition({id:CORE_FORMATION_ID,label:'Core Formation: prepare qi and dantian, then record the realm transition',sourceQuest:'Breakthrough - Core Formation',sourceObjectiveIds:['prepare_for_compression','form_the_core'],scope:'verified-chapter',location:CORE_FORMATION_LOCATION,objectives:[
    {id:'prepare_for_compression',label:`Record only the dedicated ${CORE_FORMATION_PREPARATION_TICKS}-tick qi and dantian preparation at Mount Zhongyue while at Foundation Establishment Peak; compression and soul resistance remain unsupported.`,type:'core-formation-preparation',target:1},
    {id:'form_the_core',label:'Record only the successful Foundation Establishment Peak → Core Formation transition here; the explicit compression process and soul resistance remain unsupported.',type:'cultivation-breakthrough',target:1,location:CORE_FORMATION_LOCATION}]}),
   definition({id:EARTH_REALM_TRIAL_ID,label:'Earth Realm Trial: outcome only; the Trial of Ascension remains unsimulated',sourceQuest:'Breakthrough - The Earth Realm Trial',sourceObjectiveIds:['survive_the_trial'],scope:'preparation',location:'',objectives:[
    {id:'achieve_earth_immortal',label:'Record only the successful Dao Seeking Peak → Earth Immortal outcome; the Trial of Ascension and its fear/attachment tests remain unsimulated.',type:'higher-cultivation-breakthrough',target:1}]}),
  definition({id:NASCENT_SOUL_CORE_PREPARATION_ID,label:'Nascent Soul: prepare the core at Heaven-Piercing Peak',sourceQuest:'Breakthrough - Nascent Soul',sourceObjectiveIds:['prepare_the_core'],scope:'preparation',location:NASCENT_SOUL_CORE_PREPARATION_LOCATION,objectives:[
   {id:'prepare_the_core',label:`Record only the dedicated ${NASCENT_SOUL_CORE_PREPARATION_TICKS}-tick qi-core preparation at Heaven-Piercing Peak from Core Formation Peak; hatching and tribulation remain unsupported.`,type:'nascent-soul-core-preparation',target:1}]}),
 definition({id:'brewing-preparation',label:'Brewing: meet the teacher and prepare',sourceQuest:'Spirit Brewing - The First Ferment',scope:'preparation',location:'Amber Brew Village',objectives:[
  {id:'teacher',label:'Meet or approach Brew Sister Yoon.',type:'contact',target:1,name:'Brew Sister Yoon'},
  {id:'workplace',label:'Survey the Brew House.',type:'survey',target:1,location:'Amber Brew Village',area:'Brew House'},
  {id:'practice',label:'Complete two Spirit Brewing practice sessions.',type:'training',target:2,name:'Spirit Brewing'}]}),
  definition({id:FIRST_FERMENT_JOURNEY_ID,label:'Ferment: prepare, tend for three days, bottle, and present',sourceQuest:FIRST_FERMENT_QUEST,sourceObjectiveIds:['prepare_the_jar','finish_the_ferment'],scope:'verified-chapter',location:'Amber Brew Village',objectives:[
  {id:'prepare_the_jar',label:"Choose grain and prepare the equipped starter jar with Brew Sister Yoon.",type:'first-ferment-preparation',target:1},
  {id:'finish_the_ferment',label:`Record two local tending receipts across a ${FIRST_FERMENT_CYCLE_TICKS}-tick cycle, bottle, and present the result to Yoon; no wine item or effect is created.`,type:'first-ferment-presentation',target:1}]}),
   definition({id:SPIRIT_GARDEN_JOURNEY_ID,label:'Spirit Garden: survey the depleted plot',sourceQuest:SPIRIT_GARDEN_QUEST,sourceObjectiveIds:['survey_the_plot'],scope:'preparation',location:SPIRIT_GARDEN_LOCATION,objectives:[
     {id:'survey_the_plot',label:`Use the equipped Qi Soil Testing Kit in ${SPIRIT_GARDEN_AREA} to confirm the plot is depleted; garden growth remains unresolved.`,type:'spirit-garden-soil-survey',target:1}]}),
  definition({id:SPIRIT_GARDEN_GROWTH_JOURNEY_ID,label:'Spirit Garden: establish the local herb plot; harvest and reputation remain unresolved',sourceQuest:SPIRIT_GARDEN_QUEST,sourceObjectiveIds:['grow_the_garden'],scope:'verified-chapter',location:SPIRIT_GARDEN_LOCATION,objectives:[
   {id:'grow_the_garden',label:`After filing the depleted-soil survey, prepare and plant qi-hungry herbs, tend twice across a ${SPIRIT_GARDEN_GROWTH_CYCLE_TICKS}-tick local cycle, then record the garden taking; no harvest, reputation, reward, or regional effect is modeled.`,type:'spirit-garden-growth',target:1}]}),
  definition({id:SPIRIT_FARMING_PARASITE_JOURNEY_ID,label:'Spirit Farming - The Qi Parasite: detect one local qi-parasite signature and record its disposition',sourceQuest:SPIRIT_FARMING_PARASITE_QUEST,sourceObjectiveIds:['find_the_parasites','decide_their_fate'],scope:'verified-chapter',location:'Spirit Grain Farmlands',objectives:[
   {id:'find_the_parasites',label:'After filing the separate Ho Taek contact and public surface survey, record one local qi-parasite signature beneath the Depleted Zone; no population or regional spread is modeled.',type:'qi-parasite-probe',target:1},
   {id:'decide_their_fate',label:'Record an eradicate-or-preserve-for-study disposition for the local signature; neither eradication nor study results are simulated.',type:'qi-parasite-disposition',target:1}]}),
  definition({id:'farming-preparation',label:'Farming: learn the land',sourceQuest:'Spirit Farming - The First Harvest',scope:'preparation',location:'Spirit Grain Farm',objectives:[
  {id:'teacher',label:'Meet or approach Grain Master Bo-Ri.',type:'contact',target:1,name:'Grain Master Bo-Ri'},
  {id:'field',label:'Survey the Main Field.',type:'survey',target:1,location:'Spirit Grain Farm',area:'Main Field'},
  {id:'practice',label:'Complete two Spirit Farming practice sessions.',type:'training',target:2,name:'Spirit Farming'}]}),
 definition({id:'farming-first-harvest',label:'Farming: test, plant, tend, and harvest spirit grain',sourceQuest:'Spirit Farming - The First Harvest',sourceObjectiveIds:['test_the_soil','plant_and_harvest'],scope:'verified-chapter',location:FIRST_HARVEST_LOCATION,objectives:[
  {id:'test_the_soil',label:'Test the depleted field with Grain Master Bo-Ri after accepting this chapter.',type:'first-harvest-soil-test',target:1},
  {id:'plant_and_harvest',label:`Apply compost and clean water, plant and tend spirit grain, wait at least ${FIRST_HARVEST_CYCLE_TICKS} ticks, then harvest a viable crop in ${FIRST_HARVEST_AREA}.`,type:'first-harvest-crop-cycle',target:1}]}),
  definition({id:'farm-under-siege-preparation',label:'Farm Under Siege: meet Grain Mother Yoon; farmer organization and the siege remain unresolved',sourceQuest:'Farm Under Siege - Defend the Harvest',scope:'preparation',location:'Grain Market Town',objectives:[
   {id:'meet_grain_mother',label:'Make fresh post-acceptance contact with Grain Mother Yoon as local preparation only; this does not prove farmer organization, a raider conversation, or that the siege and hunger ended.',type:'contact',target:1,name:'Grain Mother Yoon'}]}),
  definition({id:'qi-parasite-preparation',label:'Spirit Farming - The Qi Parasite: consult Ho Taek and survey the depleted fields; the parasite remains unidentified',sourceQuest:'Spirit Farming - The Qi Parasite',scope:'preparation',location:'Spirit Grain Farmlands',objectives:[
   {id:'meet_ho_taek',label:'Make fresh post-acceptance contact with Grain Master Ho Taek at Grain Market Town; contact does not identify a parasite or its source.',type:'contact',target:1,name:'Grain Master Ho Taek'},
   {id:'survey_depleted_zone',label:'Survey the public Depleted Zone as surface reconnaissance only; the area survey does not discover a parasite or determine its fate.',type:'survey',target:1,location:'Spirit Grain Farmlands',area:'Depleted Zone'}]}),
  definition({id:'forge-preparation',label:'Forge: prepare for a first blade',sourceQuest:'Crafting - The First Blade',scope:'preparation',location:'Eternal Forge Mountain',objectives:[
  {id:'teacher',label:'Meet or approach Forge Master Yun.',type:'contact',target:1,name:'Forge Master Yun'},
  {id:'forge',label:'Survey the Main Forge.',type:'survey',target:1,location:'Eternal Forge Mountain',area:'Main Forge'},
  {id:'practice',label:'Complete two Blacksmithing practice sessions.',type:'training',target:2,name:'Blacksmithing'}]}),
 definition({id:'alchemy-apprenticeship',label:'Alchemy: gather and refine a practice pill',sourceQuest:"The Master Alchemist's Trial",scope:'preparation',location:'Amber Brew Village',objectives:[
  {id:'gather',label:'Gather two Spirit Herb Bundles through the production system.',type:'gather',target:2},
  {id:'craft',label:'Craft one Healing Qi Pill using the local practice recipe.',type:'craft',target:1}]}),
   definition({id:'alchemy-tower-trial',label:"The Master Alchemist's Trial: refine under Tower observation",sourceQuest:"The Master Alchemist's Trial",sourceObjectiveIds:['source_and_prepare','refine_the_pill'],scope:'verified-chapter',location:ALCHEMY_TRIAL_LOCATION,objectives:[
    {id:'source_and_prepare',label:`Source three trial ingredients after acceptance, then prepare at ${ALCHEMY_TRIAL_AREA} under two local observers.`,type:'alchemy-trial-preparation',target:1},
    {id:'refine_the_pill',label:`Refine a ${ALCHEMY_TRIAL_PRODUCT} within three observed attempts.`,type:'alchemy-trial-refinement',target:1}]}),
  definition({id:'pill-tower-initiation-refinement',label:'Celestial Pill Tower initiation: record both pill trials and a judged philosophy answer; no Tower acceptance or reward is granted',sourceQuest:'Sect Initiation - Celestial Pill Tower',sourceObjectiveIds:['refine_the_pill','reach_for_spirit_grade','answer_the_question'],scope:'preparation',location:PILL_TOWER_INITIATION_LOCATION,objectives:[
   {id:'refine_the_pill',label:`Successfully refine a ${PILL_TOWER_INITIATION_PRODUCT} in ${PILL_TOWER_INITIATION_AREA}; the receipt creates no pill item or Tower recognition.`,type:'pill-tower-initiation-refinement',target:1},
   {id:'reach_for_spirit_grade',label:'Make a genuine local Spirit-grade pill attempt; either result counts, with no physical pill item or Tower recognition.',type:'pill-tower-spirit-grade-attempt',target:1},
   {id:'answer_the_question',label:'Record a player-chosen answer and the Senior Pill Elder’s local judgment; no Tower membership or reward follows.',type:'pill-tower-interview-answer',target:1}]}),
  definition({id:'tournament-champion-preparation',label:'Tournament Champion Road: meet Ryu and study the arena',sourceQuest:'Tournament Champion Road',scope:'preparation',location:'Heavenly Tournament Grounds',objectives:[
   {id:'meet_ryu',label:'Make contact with Arena Champion Ryu; no training or gear change is implied.',type:'contact',target:1,name:'Arena Champion Ryu'},
   {id:'survey_arena',label:'Survey the Grand Arena as local preparation only.',type:'survey',target:1,location:'Heavenly Tournament Grounds',area:'Grand Arena'}]}),
   definition({id:'drinking-challenge-preparation',label:'The Drinking Challenge: meet Ho Soo-Jin before the contest; drinking rounds remain unresolved',sourceQuest:'The Drinking Challenge',scope:'preparation',location:'Cloud Recess Tavern',objectives:[
    {id:'meet_opponent',label:'Make fresh contact with Ho Soo-Jin as local preparation only; no drinking round, outcome, wine effect, purse, or approval is implied.',type:'contact',target:1,name:'Ho Soo-Jin'}]}),
   definition({id:DRINKING_CHALLENGE_JOURNEY_ID,label:'The Drinking Challenge: complete the first two local rounds and see the Ho Soo-Jin final through; no wine effects, prizes, approval, or authored completion',sourceQuest:'The Drinking Challenge',sourceObjectiveIds:['beat_the_first_two','face_ho_soo_jin'],scope:'preparation',location:DRINKING_CHALLENGE_LOCATION,objectives:[
    {id:'beat_the_first_two',label:'Outdrink the abstract merchant and sect-disciple contestants in two seeded local rounds; no actual opponents, rice wine, qi reaction, or prize is modeled.',type:'drinking-challenge-first-two',target:1},
    {id:'face_ho_soo_jin',label:'Complete one local final round with Ho Soo-Jin; either result counts, but no approval or reward is granted.',type:'drinking-challenge-final',target:1}]}),
  definition({id:'manor-inheritance-preparation',label:'Manor Inheritance Competition: meet household members; formal contest remains unresolved',sourceQuest:'Manor Inheritance Competition',scope:'preparation',location:'Jade Ancestor Manor',objectives:[
   {id:'meet_patriarch',label:'Make fresh contact with Manor Patriarch Jin-Wei as local preparation only; no contest entry or succession outcome is implied.',type:'contact',target:1,name:'Manor Patriarch Jin-Wei'},
   {id:'meet_elder_sister',label:'Make fresh contact with Manor Elder Sister Jin-Ara as local preparation only; no rival result or household standing is implied.',type:'contact',target:1,name:'Manor Elder Sister Jin-Ara'}]}),
  definition({id:'rivers-warning-preparation',label:"The River's Warning: meet Ferry Captain Yoon and survey the public spring path; river anomaly remains unresolved",sourceQuest:"The River's Warning",scope:'preparation',location:'Amber Brew Village',objectives:[
   {id:'meet_ferry_captain',label:'Make fresh post-acceptance contact with Ferry Captain Yoon; this is not testimony about an underwater anomaly.',type:'contact',target:1,name:'Ferry Captain Yoon'},
   {id:'survey_spring_path',label:'Survey the public Spring Path as local preparation only; this does not identify or prove what is beneath the river.',type:'survey',target:1,location:'Amber Brew Village',area:'Spring Path'}]}),
  definition({id:'rune-carving-preparation',label:'Crafting - The Rune That Remembers: meet Chen and practice; blade inscription remains unresolved',sourceQuest:'Crafting - The Rune That Remembers',scope:'preparation',location:'Starlight Tower',objectives:[
    {id:'meet_chen',label:'Make fresh contact with Formation Elder Chen as local preparation; no component delivery or supervised lesson is implied.',type:'contact',target:1,name:'Formation Elder Chen'},
    {id:'survey_observation_deck',label:'Survey the public Observation Deck as tower preparation; this does not locate or deliver components to a remote array.',type:'survey',target:1,location:'Starlight Tower',area:'Observation Deck'},
    {id:'practice_rune_carving',label:'Complete two generic Rune Carving practice sessions; these are not Chen-supervised instruction or a blade inscription.',type:'training',target:2,name:'Rune Carving'}]}),
  definition({id:'third-shadow-preparation',label:'The Third Shadow: meet Dam Ho-Yeon; shadow-count inquiry remains unresolved',sourceQuest:'The Third Shadow',scope:'preparation',location:'The Seam-Light Shrine',objectives:[
   {id:'meet_dam_ho_yeon',label:'Make fresh contact with Dam Ho-Yeon as local preparation only; this does not prove the counts, their recipient, the Meridian’s widening, or whom to tell.',type:'contact',target:1,name:'Dam Ho-Yeon'}]}),
  definition({id:'blood-gods-harvest-route',label:"The Blood God's Harvest: follow the mapped river-to-monastery route; signal and harvest remain unresolved",sourceQuest:"The Blood God's Harvest",scope:'preparation',location:'Marrowdeep',objectives:[
   {id:'follow_the_river_route',label:'After acceptance, move from Bone Marrow River to Transformation Pit; route only, no reanimation signal is observed.',type:'area-route',target:1,location:'Marrowdeep',fromArea:'Bone Marrow River',toArea:'Transformation Pit'},
   {id:'enter_the_heart_monastery',label:'Continue from Transformation Pit to Heart Monastery; travel does not establish a signal trail or harvest site.',type:'area-route',target:1,location:'Marrowdeep',fromArea:'Transformation Pit',toArea:'Heart Monastery'},
   {id:'meet_bone_mother',label:'Make fresh contact with Bone Mother Gwi-Ok as local preparation only; no harvest clue or power decision is implied.',type:'contact',target:1,name:'Bone Mother Gwi-Ok'}]}),
  definition({id:'merchant-fieldwork',label:'Trade: study the market',sourceQuest:"The Merchant's Gambit",scope:'preparation',location:'Heavenly Market City',objectives:[
  {id:'market',label:'Survey Merchant Row.',type:'survey',target:1,location:'Heavenly Market City',area:'Merchant Row'},
  {id:'practice',label:'Complete two Commerce practice sessions.',type:'training',target:2,name:'Commerce'},
  {id:'auction',label:'Survey the Underground Auction area.',type:'survey',target:1,location:'Heavenly Market City',area:'Underground Auction'}]}),
 definition({id:'imperial-study',label:'Examination: prepare your studies',sourceQuest:'The Imperial Examination',scope:'preparation',location:'Jade Throne City',objectives:[
  {id:'law',label:'Complete two Imperial Law practice sessions.',type:'training',target:2,name:'Imperial Law'},
  {id:'administration',label:'Complete two Bureaucracy practice sessions.',type:'training',target:2,name:'Bureaucracy'},
  {id:'city',label:'Survey Vermilion Square.',type:'survey',target:1,location:'Jade Throne City',area:'Vermilion Square'}]}),
  definition({id:'secluded-path',label:'The Secluded Path: emerge from Dao Step Three',sourceQuest:'The Secluded Path',sourceObjectiveIds:['find_a_cave','walk_the_dao_steps'],scope:'verified-chapter',location:'Cloud Recess Tavern',objectives:[
  {id:'find_a_cave',label:'Enter one of the mapped secluded meditation caves.',type:'seclusion-entry',target:1},
  {id:'walk_the_dao_steps',label:'Reach Meditation Depth 3 in that cave, then emerge alive.',type:'seclusion',target:1,minimumDepth:3}]}),
    definition({id:'dao-resonance',label:'Dao Resonance: reach Meditation Depth Five and emerge without deviation',sourceQuest:'Dao Resonance',sourceObjectiveIds:['enter_the_cave','reach_step_five'],scope:'verified-chapter',location:'',objectives:[
    {id:'enter_the_cave',label:'Settle into meditation in a mapped secluded cave after accepting this chapter.',type:'seclusion-entry',target:1},
    {id:'reach_step_five',label:'Reach Meditation Depth 5 and emerge without qi deviation from the same cave.',type:'seclusion',target:1,minimumDepth:5}]}),
   definition({id:'first-sect-ruins-route',label:'Delve - First Sect ruins: traverse the mapped entry route; scripture acceptance remains unresolved',sourceQuest:'Delve - Ruins of the First Sect',sourceObjectiveIds:['enter_the_ruins'],scope:'preparation',location:'Ruins of the First Sect',objectives:[
     {id:'enter_the_ruins',label:'After acceptance, move from Entrance Pillar to Main Hall on the authored map; no shifting-sand hazard is simulated.',type:'area-route',target:1,location:'Ruins of the First Sect',fromArea:'Entrance Pillar',toArea:'Main Hall'}]}),
    definition({id:'blood-ice-caverns-route',label:'Delve - Blood Ice Caverns: pass the Ritual Chamber and reach the Blood Pool; pool choice remains unresolved',sourceQuest:'Delve - Blood Ice Caverns',sourceObjectiveIds:['reach_the_blood_pool'],scope:'preparation',location:'Blood Ice Caverns',objectives:[
      {id:'pass_ritual_chamber',label:'After acceptance, traverse from the authored Blood Pool into the Ritual Chamber.',type:'area-route',target:1,location:'Blood Ice Caverns',fromArea:'Blood Pool',toArea:'Ritual Chamber'},
      {id:'reach_blood_pool',label:'Return from the Ritual Chamber to the Blood Pool; the pool choice remains unresolved.',type:'area-route',target:1,location:'Blood Ice Caverns',fromArea:'Ritual Chamber',toArea:'Blood Pool'}]}),
      definition({id:'tomb-of-ancient-saint-entry',label:'Delve - Tomb of the Ancient Saint: traverse the mapped route to the Hidden Vault; soldier combat and shifting hazards remain unresolved',sourceQuest:'Delve - Tomb of the Ancient Saint',sourceObjectiveIds:['pass_the_soldiers','walk_the_labyrinth'],scope:'preparation',location:'Tomb of the Ancient Saint',objectives:[
         {id:'pass_the_soldiers',label:'After acceptance, move from the authored Entrance Hall into the Trial Chamber; soldier combat and formation unlocking are not simulated.',type:'area-route',target:1,location:'Tomb of the Ancient Saint',fromArea:'Entrance Hall',toArea:'Trial Chamber'},
         {id:'labyrinth_return_to_entrance',label:'Traverse the mapped passage from Trial Chamber back to Entrance Hall; no shifting-chamber puzzle or hazard is simulated.',type:'area-route',target:1,location:'Tomb of the Ancient Saint',fromArea:'Trial Chamber',toArea:'Entrance Hall'},
         {id:'reach_hidden_vault',label:'From Entrance Hall, enter the mapped Hidden Vault; vault contents and authored story acceptance remain unresolved.',type:'area-route',target:1,location:'Tomb of the Ancient Saint',fromArea:'Entrance Hall',toArea:'Hidden Vault'}]}),
      definition({id:'sealed-heavens-anchor-repair-route',label:'Sealed Heavens Anchor Repair: follow the mapped route to Spirit Vein Shrine; data transfer, diagnosis, and stabilization remain unresolved',sourceQuest:'The Sealed Heavens - Anchor Repair',sourceObjectiveIds:['reach_first_anchor'],scope:'preparation',location:'Azure Summit',objectives:[
       {id:'reach_meditation_peak',label:'After acceptance, traverse from Cloud Monastery to Meditation Peak on the mapped Azure Summit route.',type:'area-route',target:1,location:'Azure Summit',fromArea:'Cloud Monastery',toArea:'Meditation Peak'},
       {id:'reach_anchor_shrine',label:'Continue into Spirit Vein Shrine; route only proves arrival at the mapped anchor site, not data transfer, diagnosis, or stabilization.',type:'area-route',target:1,location:'Azure Summit',fromArea:'Meditation Peak',toArea:'Spirit Vein Shrine'}]}),
      definition({id:'auction-heist-city-exit',label:'Auction Heist: leave Heavenly Market City alive; lotus theft, sealed gates, and the chase remain unresolved',sourceQuest:'The Auction Heist - Escape the City',sourceObjectiveIds:['escape_the_city'],scope:'preparation',location:'Heavenly Market City',objectives:[
       {id:'leave_the_city_alive',label:'After acceptance, travel alive from Heavenly Market City to linked Jade Throne City; no lotus theft, sealed-gate deadline, or chase is simulated.',type:'world-arrival',target:1,location:'Jade Throne City',fromLocation:'Heavenly Market City'}]}),
      definition({id:'demonic-base-escape-route',label:'Demonic Base Escape: follow the Upper Passage and leave alive; pursuit and authored escape event remain unresolved',sourceQuest:'Demonic Base Escape - Tunnel Breakout',sourceObjectiveIds:['flee_the_tunnels','leave_by_last_exit'],scope:'preparation',location:'Bloodhollow Escape Tunnels',objectives:[
       {id:'take_upper_passage',label:'After acceptance, move from Junction Chamber into the authored Upper Passage; patrols and alerts are not simulated.',type:'area-route',target:1,location:'Bloodhollow Escape Tunnels',fromArea:'Junction Chamber',toArea:'Upper Passage'},
       {id:'reach_surface_exit',label:'Continue from Upper Passage to the authored Surface Exit; this records local route progress, not emergence onto the surface.',type:'area-route',target:1,location:'Bloodhollow Escape Tunnels',fromArea:'Upper Passage',toArea:'Surface Exit'},
       {id:'escape_surface_alive',label:'From the actual Surface Exit, travel alive to the connected Marrowdeep location; no pursuit or authored last-exit event is simulated.',type:'world-arrival',target:1,location:'Marrowdeep',fromLocation:'Bloodhollow Escape Tunnels'}]}),
     definition({id:GODSHOLLOW_ROUTE_ID,label:'Godshollow Gambit: travel from the Keeper’s garden to Convergence Hall; pantheon hearing remains unresolved',sourceQuest:'The Sealed Heavens - Godshollow Gambit',sourceObjectiveIds:['reach_the_hall'],scope:'preparation',location:GODSHOLLOW_ROUTE_ORIGIN,objectives:[
      {id:'reach_godshollow',label:'After acceptance, record a fresh same-realm public-map arrival at Godshollow Core; no realm crossing is simulated.',type:'world-arrival',target:1,location:GODSHOLLOW_LOCATION},
      {id:'enter_convergence_hall',label:'From the authored arrival area Silence Antechamber, move into Convergence Hall; the convention remains unheard.',type:'area-route',target:1,location:GODSHOLLOW_LOCATION,fromArea:'Silence Antechamber',toArea:'Convergence Hall'}]}),
  definition({id:'permafrost-ruins',label:'Delve - Permafrost Ruins: explore, press deeper, and escape the thaw',sourceQuest:PERMAFROST_QUEST,sourceObjectiveIds:['explore_the_ruins','press_the_deep','flee_the_thaw'],scope:'verified-chapter',location:'Permafrost Ruins',objectives:[
  {id:'explore_the_ruins',label:'Open the bounded expedition and explore the outer ruins.',type:'permafrost-exploration',target:1},
  {id:'press_the_deep',label:'Survive a careful or bold push into the deeper ruins.',type:'permafrost-deep',target:1},
  {id:'flee_the_thaw',label:'Escape alive by actual travel to a mapped safe settlement before the thaw deadline.',type:'permafrost-escape',target:1}]}),
 definition({id:DEMON_LORD_BOUNDARY_ID,label:"Demon Lord's Wrath: prepare the mapped route to the Boundary Waystation",sourceQuest:"Demon Lord's Wrath - Reach the Boundary",scope:'preparation',location:DEMON_LORD_BOUNDARY_ORIGIN,objectives:[
  {id:'reach_boundary_waystation',label:`After accepting at Ah-Ra's catalogued location, record a post-acceptance public-map arrival at ${DEMON_LORD_BOUNDARY_DESTINATION}; pursuit, sealed exits, the Burning Pantheon, and realm crossing are not simulated.`,type:'world-arrival',target:1,location:DEMON_LORD_BOUNDARY_DESTINATION}]}),
 definition({id:'pagoda-ward-inspection',label:"The Demon Pagoda's Whisper: inspect the exterior ward only",sourceQuest:WARD_QUEST,sourceObjectiveIds:['investigate_the_wards'],scope:'verified-chapter',location:'Shaolin Temple',objectives:[
  {id:'investigate_the_wards',label:'Consult Monk Jin-Tae, then record an actual exterior inspection of the sealed pagoda ward.',type:'pagoda-ward-inspection',target:1}]}),
 definition({id:'first-deployment',label:'First Deployment: drill and field decision',sourceQuest:'First Deployment',sourceObjectiveIds:['finish_the_drill','hold_or_break'],scope:'verified-chapter',location:'Iron Gate Fortress',objectives:[
  {id:'finish_the_drill',label:"Complete Sergeant Jin's Spear Wall and Shield-Spear Combination drills.",type:'deployment-drill',target:1},
  {id:'hold_or_break',label:"Survive the coordinated-beast deployment, choose a response, and resolve Jin's judgment.",type:'deployment-event',target:1}]}),
 definition({id:'fading-soil',label:'Spirit Farming: trace the fading soil',sourceQuest:'Spirit Farming - The Fading Soil',sourceObjectiveIds:['trace_the_soil','secure_a_response'],scope:'verified-chapter',location:'Spirit Grain Farmlands',objectives:[
  {id:'trace_the_soil',label:'Trace the declining soil qi to the Irrigation Hub and study its channels and formation lines.',type:'fading-soil-study',target:1},
  {id:'secure_a_response',label:'Secure a sustainable-farming or direct spirit-vein response with Grain Master Bo-Ri.',type:'fading-soil-response',target:1}]}),
  definition({id:'spirit-grain-blight',label:'Spirit Grain Blight: inspect and verify a local crop trial',sourceQuest:'Spirit Grain Blight',sourceObjectiveIds:['examine_the_blight'],scope:'verified-chapter',location:'Everspring Gardens',objectives:[
  {id:'examine_the_blight',label:'Inspect the blighted grain with Farmer Soo-Jin and record the local finding.',type:'blight-inspection',target:1},
  {id:'save_the_basin',label:'Verify one local field trial only; this does not resolve the basin-wide crisis.',type:'blight-trial-verification',target:1}]}),
   definition({id:'spirit-vein-divine-stone',label:'Spirit Vein Divine Stone: decide the stones',sourceQuest:'Spirit Vein Divine Stone',sourceObjectiveIds:['hear_gwang_dol','decide_the_stones'],scope:'verified-chapter',location:'Spirit Vein Mine',objectives:[
   {id:'hear_gwang_dol',label:'Hear Miner Gwang-Dol out about the hidden divine-qi stone vein.',type:'mineral-hearing',target:1},
   {id:'decide_the_stones',label:'Choose Alliance report, Remnant Hand research, or a black-market plan only.',type:'mineral-decision',target:1}]}),
   definition({id:'poison-antidote-emergency',label:'Poison Antidote Emergency: gather, brew and assist treatment',sourceQuest:'Poison Antidote Emergency',sourceObjectiveIds:['gather_ingredients','brew_and_treat'],scope:'verified-chapter',location:'Phantom Orchid Valley Headquarters',objectives:[
   {id:'gather_ingredients',label:'Gather all three sealed antidote lots from the mapped garden and marsh sites.',type:'antidote-gathering',target:1},
   {id:'brew_and_treat',label:'Assist Poison Sage Mu to brew and administer the case-specific dose.',type:'antidote-treatment',target:1}]}),
   definition({id:'frontier-siege',label:'Frontier Siege: hold the gate and resolve the local ward observation',sourceQuest:'Frontier Siege',sourceObjectiveIds:['hold_the_wall','resolve_the_seal_flaw'],scope:'verified-chapter',location:'Ashen Frontier Fort',objectives:[
   {id:'hold_the_wall',label:'Repel the local vanguard and hold the gate through dawn.',type:'frontier-defense',target:1},
   {id:'resolve_the_seal_flaw',label:'Inspect the exterior ward support and choose a local response.',type:'frontier-seal-decision',target:1}]}),
  definition({id:'beast-hall-initiation',label:'Sect Initiation - Myeongryang Beast Hall: wander and earn a voluntary bond',sourceQuest:'Sect Initiation - Myeongryang Beast Hall',sourceObjectiveIds:['wander_the_forest','meet_the_beast'],scope:'verified-chapter',location:'Spirit Beast Forest',objectives:[
     {id:'wander_the_forest',label:'Wander the unarmed trial until a spirit beast approaches voluntarily.',type:'beast-hall-approach',target:1},
     {id:'meet_the_beast',label:'Accept a voluntary beast bond without striking the beast.',type:'beast-hall-bond',target:1}]}),
  definition({id:BEAST_BOND_QI_QUEST_ID,label:'Beast Bond - Shared Qi: complete three supervised qi-synchronization drills; the combined technique remains unsupported',sourceQuest:'Beast Bond - Shared Qi',sourceObjectiveIds:['begin_qi_drills'],scope:'preparation',location:'Spirit Beast Sanctuary',objectives:[
    {id:'meet_iron_bear_khen',label:'Meet Iron Bear Khen after accepting this chapter.',type:'contact',target:1,name:'Iron Bear Khen'},
    {id:'begin_qi_drills',label:`Complete three ${BEAST_BOND_QI_TICKS}-tick shared-qi drills with the actual bonded beast while Khen supervises throughout each session; no combined technique or authored quest completion is granted.`,type:'beast-bond-qi-drills',target:3}]}),
   definition({id:BEAST_FIRST_HUNT_QUEST_ID,label:'Beast Bond - The First Hunt: track the local boundary proxy and defeat its reserved target as a bonded pair',sourceQuest:'Beast Bond - The First Hunt',sourceObjectiveIds:['find_corrupted_beast','defeat_it_as_a_pair'],scope:'preparation',location:BEAST_FIRST_HUNT_LOCATION,objectives:[
    {id:'find_corrupted_beast',label:`Track the reserved local hunt target with the verified bonded beast at ${BEAST_FIRST_HUNT_AREA}; this engine-local boundary overlay is not an authored Sanctuary boundary.`,type:'beast-first-hunt-tracking',target:1},
    {id:'defeat_it_as_a_pair',label:'Defeat only that tracked target in a dedicated encounter with the same living bonded beast; both must survive the victory. No authored trust stat, loot, or reward is granted.',type:'beast-first-hunt-pairing',target:1}]}),
    definition({id:VOID_WALKER_BRIEFING_ID,label:'Void Walker Evacuation: record the refuge-needs briefing; the exodus remains unnegotiated',sourceQuest:'Void Walker Evacuation',sourceObjectiveIds:['meet_void_echo_seven'],scope:'preparation',location:VOID_WALKER_BRIEFING_LOCATION,objectives:[
     {id:'meet_void_echo_seven',label:`After acceptance, meet Void Echo Seven and record the dedicated ${VOID_WALKER_BRIEFING_TICKS}-tick briefing on the refuge’s needs. No evacuation terms, dimensional stabilization, authored story completion, or reward is granted.`,type:'void-walker-refuge-briefing',target:1}]}),
     definition({id:FORTUNE_TELLER_READING_ID,label:'Fortune Teller’s Prophecy: receive Jina’s paid reading and record a local response choice; timing and prophecy remain unresolved',sourceQuest:"Fortune Teller's Prophecy",sourceObjectiveIds:['ask_jina_for_a_reading'],scope:'preparation',location:FORTUNE_TELLER_READING_LOCATION,objectives:[
      {id:'ask_jina_for_a_reading',label:`After acceptance, meet Fortune Teller Jina at Fortune Lane and pay ${FORTUNE_TELLER_READING_FEE} Spirit Stones for one reading. The reading content and deadline remain unresolved.`,type:'fortune-teller-reading',target:1},
      {id:'record_local_response_choice',label:'Record one local response choice after the reading; this does not establish the source month-end deadline, prophecy content, event, or outcome.',type:'fortune-teller-choice',target:1}]}),
   definition({id:'beast-tide-rising',label:'Beast Tide Rising: witness the migration and assist locally',sourceQuest:'Beast Tide Rising',sourceObjectiveIds:['witness_the_wrongness'],scope:'verified-chapter',location:'Spirit Beast Forest',objectives:[
    {id:'witness_the_wrongness',label:'Complete the existing local outpost-relief event.',type:'beast-tide-opening',target:1}]}),
  definition({id:'beast-tide-first-wave',label:'Beast Tide - The First Wave: hold and carry out proof',sourceQuest:'Beast Tide - The First Wave',sourceObjectiveIds:['hold_the_palisades','carry_out_proof'],scope:'verified-chapter',location:'Spirit Beast Forest',objectives:[
   {id:'hold_the_palisades',label:'Hold the local palisades through all three waves and evacuate the six civilians.',type:'first-wave-hold',target:1},
   {id:'carry_out_proof',label:'Report the committed witness that the beasts fled in panic and the wounded fled past defenders.',type:'first-wave-proof',target:1}]}),
  definition({id:'beast-tide-cleansing',label:'Beast Tide - The Cleansing: reach and resolve the local vein',sourceQuest:'Beast Tide - The Cleansing',sourceObjectiveIds:['reach_the_vein','cleanse_or_collapse'],scope:'verified-chapter',location:'Spirit Beast Forest',objectives:[
   {id:'reach_the_vein',label:'Reach the mapped corrupted spirit vein and commit the local examination.',type:'vein-reach',target:1},
   {id:'cleanse_or_collapse',label:'Resolve the local vein through the accepted healing or collapse plan.',type:'vein-resolution',target:1}]}),
  definition({id:'beast-tide-corrupted-den',label:'Beast Tide - The Corrupted Den: investigate and report',sourceQuest:'Beast Tide - The Corrupted Den',sourceObjectiveIds:['follow_the_refugees'],scope:'verified-chapter',location:'Spirit Beast Forest',objectives:[
   {id:'follow_the_refugees',label:'Observe all three local clues and report from the mapped exit route.',type:'corrupted-den-report',target:1}]}),
  definition({id:'beast-tide-alpha-plea',label:"Beast Tide - The Alpha's Plea: hear both sides and choose a plan",sourceQuest:"Beast Tide - The Alpha's Plea",sourceObjectiveIds:['hear_the_alpha','choose_a_plan'],scope:'verified-chapter',location:'Spirit Beast Forest',objectives:[
   {id:'hear_the_alpha',label:'Hear the alpha through the committed local communication.',type:'alpha-hearing',target:1},
   {id:'choose_a_plan',label:'Commit a heal-or-destroy plan after both perspectives are heard.',type:'alpha-plan',target:1}]})
 ].map(row=>[row.id,row])));
// These source quests are not part of the generated starter-quest projection;
// their identities are checked against supplied JSON data, never authored scripts.
        const NON_STARTER_QUESTS=new Set(['secluded-path','dao-resonance','first-sect-ruins-route','blood-ice-caverns-route','tomb-of-ancient-saint-entry','sealed-heavens-anchor-repair-route','auction-heist-city-exit','demonic-base-escape-route',GODSHOLLOW_ROUTE_ID,'permafrost-ruins',DEMON_LORD_BOUNDARY_ID,CORE_FORMATION_ID,EARTH_REALM_TRIAL_ID,NASCENT_SOUL_CORE_PREPARATION_ID,'pagoda-ward-inspection','fading-soil','spirit-grain-blight','spirit-vein-divine-stone','poison-antidote-emergency','frontier-siege','beast-hall-initiation',BEAST_BOND_QI_QUEST_ID,'beast-tide-rising','beast-tide-first-wave','beast-tide-cleansing','beast-tide-corrupted-den','beast-tide-alpha-plea','tournament-champion-preparation','foundation-breakthrough-preparation',SPIRIT_GARDEN_JOURNEY_ID,SPIRIT_GARDEN_GROWTH_JOURNEY_ID,SPIRIT_FARMING_PARASITE_JOURNEY_ID,'rune-carving-preparation','blood-gods-harvest-route','farm-under-siege-preparation','qi-parasite-preparation','pill-tower-initiation-refinement']);
NON_STARTER_QUESTS.add(BEAST_FIRST_HUNT_QUEST_ID);
NON_STARTER_QUESTS.add(VOID_WALKER_BRIEFING_ID);
NON_STARTER_QUESTS.add(FORTUNE_TELLER_READING_ID);
for(const row of Object.values(JOURNEY_QUESTS))if(!NON_STARTER_QUESTS.has(row.id)&&!Object.hasOwn(PUBLIC_START_QUESTS,row.sourceQuest))throw Error('JOURNEY_QUEST_MAPPING_DRIFT');
function firstWaveDefinition(){
 const event=CANONICAL_PROGRESSION_CATALOG.events.find(event=>event.questId==='Beast Tide - The First Wave');
 if(!event)throw Error('JOURNEY_QUEST_MAPPING_DRIFT');
 return event;
}
const FIRST_WAVE=firstWaveDefinition();
/** @param {JourneyQuestState} s */
const alchemyTrialState=s=>/** @type {JourneyQuestState & {alchemyTrial?:import('./alchemy-trial.js').AlchemyTrialLedger}} */(s).alchemyTrial;
function cleansingDefinition(){
 const event=CANONICAL_PROGRESSION_CATALOG.events.find(event=>event.questId==='Beast Tide - The Cleansing');
 if(!event)throw Error('JOURNEY_QUEST_MAPPING_DRIFT');
 return event;
}
const CLEANSING=cleansingDefinition();
function corruptedDenDefinition(){
 const event=CANONICAL_PROGRESSION_CATALOG.events.find(event=>event.questId==='Beast Tide - The Corrupted Den');
 if(!event)throw Error('JOURNEY_QUEST_MAPPING_DRIFT');
 return event;
}
const CORRUPTED_DEN=corruptedDenDefinition();
function alphaPleaDefinition(){
 const event=CANONICAL_PROGRESSION_CATALOG.events.find(event=>event.questId==="Beast Tide - The Alpha's Plea");
 if(!event)throw Error('JOURNEY_QUEST_MAPPING_DRIFT');
 return event;
}
const ALPHA_PLEA=alphaPleaDefinition();
const PERMAFROST=(()=>{const rule=EXPEDITION_RULES.get(PERMAFROST_QUEST);if(!rule)throw Error('JOURNEY_QUEST_MAPPING_DRIFT');return rule;})();
function beastHallInitiationDefinition(){
 const event=CANONICAL_PROGRESSION_CATALOG.events.find(event=>event.questId==='Sect Initiation - Myeongryang Beast Hall');
 if(!event)throw Error('JOURNEY_QUEST_MAPPING_DRIFT');
 return event;
}
const BEAST_HALL_INITIATION=beastHallInitiationDefinition();
/** @param {{rounds:{integrityAfter:number,evacuation:{ids:string[]}}[],cleanup:{evacuation:{ids:string[]}}|null}|null|undefined} run */
function firstWaveHeld(run){
 return !!run&&run.rounds.length===WAVE_COUNT&&(run.rounds.at(-1)?.integrityAfter??INITIAL_INTEGRITY)>0&&
  run.rounds.reduce((total,round)=>total+round.evacuation.ids.length,0)+(run.cleanup?.evacuation.ids.length??0)===CIVILIANS;
}
/** @typedef {{objectiveId:string,kind:string,revision:number,tick:number,locationId?:string,areaId?:string,arenaId?:string,targetId?:string,companionId?:string,outcome?:string,fromLocationId?:string,fromArea?:string,toArea?:string,visitCount?:number,depth?:number,result?:string,fromStep?:number,toStep?:number,grain?:'barley'|'millet',finding?:'depleted',answer?:string,judgment?:'accepted'|'rejected',fromTick?:number,journeyAcceptedRevision?:number,contactTick?:number,npc?:string,factsId?:string,amount?:number,balanceBefore?:number,balanceAfter?:number,readingRevision?:number,readingTick?:number,choice?:string}} JourneyEvidence */
/** @typedef {{acceptedRevision:number,acceptedTick:number,evidence:JourneyEvidence[],completedRevision:number|null,completedTick:number|null,claimedRevision:number|null,claimedTick:number|null,alchemyTrialBaseline?:{gathered:number}}} JourneyQuestRecord */
/** @typedef {{format:string,policy:string,sourceHash:string,mapHash:string,enabledRevision:number,enabledTick:number,records:Record<string,JourneyQuestRecord>}} JourneyQuestLedger */
/** @typedef {{id:string,from:string,to:string,disposition:'panic-flight'|'breached',woundedBefore:boolean,woundedAfter:boolean,leader:boolean,tacticalAttack:false}} JourneyFirstWaveBeast */
/** @typedef {{ids:string[],from:string,to:string}} JourneyFirstWaveEvacuation */
/** @typedef {{revision:number,tick:number,fromTick:number,index:number,pressure:number,choice:'escort'|'redirect'|'brace'|'strike',integrityBefore:number,integrityAfter:number,hpBefore:number,hpAfter:number,beast:JourneyFirstWaveBeast,evacuation:JourneyFirstWaveEvacuation}} JourneyFirstWaveRound */
/** @typedef {{revision:number,tick:number,fromTick:number,evacuation:JourneyFirstWaveEvacuation}} JourneyFirstWaveCleanup */
/** @typedef {{revision:number,tick:number,fromTick:number,from:string,to:string}} JourneyFirstWaveExit */
/** @typedef {{revision:number,tick:number,eventId:string,objectives:string[],sourceRevision:number,sourceTick:number,leaderRevision:number,woundedRevision:number,exitRevision:number,hpAtReport:number}} JourneyFirstWaveWitness */
/** @typedef {{revision:number,tick:number,phase:'completed'|'withdrawn'|'failed',reason:string,integrity:number,evacuated:number}} JourneyFirstWaveTerminal */
/** @typedef {{start:{revision:number,tick:number,preparationRevision:number,contact:string},deadline:number,rounds:JourneyFirstWaveRound[],cleanup:JourneyFirstWaveCleanup|null,exit:JourneyFirstWaveExit|null,witness:JourneyFirstWaveWitness|null,terminal:JourneyFirstWaveTerminal|null}} JourneyFirstWaveRun */
/** @typedef {{version:1,policy:string,catalogHash:string,enabled:{revision:number,tick:number},run:JourneyFirstWaveRun|null,denOffer:{revision:number,tick:number,eventId:string,triggerId:string,sourceRevision:number,sourceTick:number}|null}} JourneyFirstWaveLedger */
/** @typedef {{eventId:string,phase:string,story:{revision:number,tick:number,outcome:string}|null,accepted:{revision:number,tick:number}|null,trial:{start:{revision:number,tick:number},attempts:Array<{revision:number,tick:number,result:string,npcId:string|null,response:{revision:number,tick:number,choice:string}|null}>}|null,terminal:{revision:number,tick:number,reason:string,npcId:string|null}|null}} JourneyCanonicalProgress */
/** @typedef {{revision:number,logicalTick:number,rulesetId:string,worldMapHash?:string,actors:Record<string,{alive:boolean,hp:number,realmId:string,locationId:string,areaId?:string}>,sourceSystems?:{format:string,storyStart:string,training?:Record<string,{sessions:number,lastTick:number}>},sourceCultivation?:{format:string,step:number,lastAdvanceTick:number},canonicalQuest?:import('./world-contracts.js').QuestLedger,npcMemory?:{contacts:Record<string,{lastSeenTick:number}>},npcCombat?:import('./npc-combat-contracts.js').NpcCombatLedger,socialEvidence?:{contacts:Record<string,{lastTick:number}>},productionEconomy?:{gathered:number,crafted:number},firstLesson?:{lessonRevision:number|null,lessonTick:number|null,completedRevision:number|null,completedTick:number|null},firstDeployment?:import('./first-deployment.js').FirstDeploymentLedger,exploration?:{surveys:Record<string,{count:number,lastRevision:number,lastTick:number}>},worldExploration?:import('./world-exploration.js').WorldExplorationLedger,rpgProgression?:{meditationDepth:number,seclusion:{locationId:string,areaId:string,deepestStep:number,enteredRevision:number,enteredTick:number}|null,lastSeclusion:{revision:number,tick:number,depth:number,result:string}|null},fadingSoil?:import('./fading-soil.js').FadingSoilLedger,firstHarvest?:import('./first-harvest.js').FirstHarvestLedger,firstFerment?:import('./first-ferment.js').FirstFermentLedger,spiritGardenSurvey?:import('./spirit-garden-survey.js').SpiritGardenSurveyLedger,spiritGardenGrowth?:import('./spirit-garden-growth.js').SpiritGardenGrowthLedger,qiParasiteCase?:import('./spirit-farming-parasite.js').SpiritFarmingParasiteLedger,pillTowerInitiation?:import('./pill-tower-initiation.js').PillTowerInitiationLedger,drinkingChallenge?:import('./drinking-challenge.js').DrinkingChallengeLedger,nascentSoulPreparation?:import('./nascent-soul-preparation.js').NascentSoulPreparationLedger,beastBondQiDrills?:import('./beast-bond-qi.js').BeastBondQiLedger,questResolution?:import('./quest-resolution.js').ResolutionLedger,localQuestWork?:import('./quest-resolution.js').LocalWorkLedger,antidoteCase?:import('./quest-resolution.js').AntidoteCase,cleansing?:import('./cleansing.js').CleansingLedger,corruptedDen?:import('./corrupted-den.js').DenLedger,alphaPlea?:import('./alpha-plea.js').AlphaLedger,firstWave?:JourneyFirstWaveLedger,eventProgression?:{records:Array<JourneyCanonicalProgress>},journeyQuests?:JourneyQuestLedger}} JourneyQuestState */
/** @typedef {{actorId:string,origin:string,kind:string,payload:Record<string,unknown>,gmSchema?:number}} JourneyQuestCommand */
/** @typedef {{kind:string,questId:string|null,revision:number,tick:number}} JourneyQuestGate */
/** @param {JourneyQuestState} state */
const higherCultivationOf=state=>/** @type {JourneyQuestState & {higherCultivation?:{enabledRevision:number,enabledTick:number,step:number,attempts:number,attemptsByTier:number[],lastAttempt:{revision:number,tick:number,fromStep:number,toStep:number,result:string,face:number|null}|null}}} */(state).higherCultivation;
/** @param {JourneyQuestState} state */
const coreFormationPreparationOf=state=>/** @type {JourneyQuestState & {coreFormationPreparation?:import('./core-formation-preparation.js').CoreFormationPreparationLedger}} */(state).coreFormationPreparation;
/** @param {JourneyQuestState} state */
const voidWalkerBriefingOf=state=>/** @type {JourneyQuestState & {voidWalkerBriefing?:import('./void-walker-briefing.js').VoidWalkerBriefingLedger}} */(state).voidWalkerBriefing;
/** @param {JourneyQuestState} state */
const fortuneTellerReadingOf=state=>/** @type {JourneyQuestState & {fortuneTellerReading?:import('./fortune-teller-reading.js').FortuneTellerReadingLedger}} */(state).fortuneTellerReading;
/** @param {JourneyQuestState} state */
const fortuneTellerProphecyChoiceOf=state=>/** @type {JourneyQuestState & {fortuneTellerProphecy?:import('./fortune-teller-prophecy-choice.js').FortuneTellerProphecyChoiceLedger}} */(state).fortuneTellerProphecy;
/** @param {string} code @returns {never} */
function fail(code){throw Error(code);}
/** @param {unknown} id @returns {id is string} */
const known=id=>typeof id==='string'&&Object.hasOwn(JOURNEY_QUESTS,id);
const trainingKinds=Object.freeze(['SOURCE_TRAIN_SKILL','SOURCE_TRAIN_EXTENDED','SOURCE_TRAIN_GENERALIZED']);
/** @param {string} location @param {string} from @param {string} to */
const areaRouteExists=(location,from,to)=>/** @type {Record<string,Record<string,string[]>>} */(AREA_PATHS)[location]?.[from]?.includes(to)===true;
/** @param {JourneyObjective} objective */
function kindsFor(objective){
  switch(objective.type){
  case 'contact':return ['MEET_NPC','SOCIAL_APPROACH'];
  case 'survey':return ['EXPEDITION_SURVEY','WORLD_EXPEDITION_SURVEY'];
   case 'area-route':return ['MOVE_AREA'];
    case 'cultivation-breakthrough':return ['CULTIVATION_ADVANCE'];
    case 'higher-cultivation-breakthrough':return ['HIGHER_CULTIVATION_ADVANCE'];
    case 'nascent-soul-core-preparation':return ['NASCENT_SOUL_CORE_PREPARE'];
    case 'core-formation-preparation':return ['CORE_FORMATION_PREPARE'];
  case 'world-arrival':return ['WORLD_EXPEDITION_TRAVEL'];
  case 'training':return trainingKinds;
  case 'foundation-attempt':return ['BREAKTHROUGH'];
  case 'first-harvest-soil-test':return ['FIRST_HARVEST_SOIL_TEST'];
  case 'first-harvest-crop-cycle':return ['FIRST_HARVEST_CUT'];
  case 'first-ferment-preparation':return ['FIRST_FERMENT_PREPARE'];
  case 'first-ferment-presentation':return ['FIRST_FERMENT_PRESENT'];
  case 'spirit-garden-soil-survey':return ['SPIRIT_GARDEN_SOIL_TEST'];
  case 'spirit-garden-growth':return ['SPIRIT_GARDEN_ESTABLISH'];
  case 'qi-parasite-probe':return ['SPIRIT_FARMING_PARASITE_PROBE'];
  case 'qi-parasite-disposition':return ['SPIRIT_FARMING_PARASITE_DECIDE'];
  case 'gather':return ['HERB_GATHER'];
  case 'craft':return ['PILL_CRAFT'];
  case 'lesson-study':return ['FIRST_LESSON_STUDY'];
  case 'lesson':return ['FIRST_LESSON_COMPLETE'];
  case 'foundation':return ['BREAKTHROUGH'];
  case 'seclusion-entry':return ['SECLUSION_ENTER'];
  case 'seclusion':return ['SECLUSION_EMERGE'];
  case 'deployment-drill':return ['FIRST_DEPLOYMENT_DRILL'];
  case 'deployment-event':return ['FIRST_DEPLOYMENT_JUDGMENT'];
  case 'fading-soil-study':return ['FADING_SOIL_STUDY'];
  case 'fading-soil-response':return ['FADING_SOIL_RESPONSE'];
  case 'blight-inspection':return ['QUEST_BLIGHT_INSPECT'];
  case 'blight-trial-verification':return ['QUEST_BLIGHT_VERIFY'];
  case 'mineral-hearing':return ['QUEST_MINERAL_HEAR'];
  case 'mineral-decision':return ['QUEST_MINERAL_DECIDE'];
  case 'antidote-gathering':return ['QUEST_ANTIDOTE_GATHER'];
  case 'antidote-treatment':return ['QUEST_ANTIDOTE_TREAT'];
  case 'frontier-defense':return ['WAIT'];
  case 'frontier-seal-decision':return ['QUEST_SEAL_RESOLVE'];
  case 'beast-tide-opening':return ['QUEST_FIELD_EVENT_HELP'];
  case 'first-wave-hold':return ['FIRST_WAVE_DEFEND','FIRST_WAVE_EVACUATE'];
  case 'first-wave-proof':return ['FIRST_WAVE_REPORT'];
  case 'vein-reach':return ['CLEANSING_REACH'];
  case 'vein-resolution':return ['CLEANSING_HEAL','CLEANSING_STRIKE'];
  case 'corrupted-den-report':return ['DEN_REPORT'];
  case 'alpha-hearing':return ['ALPHA_HEAR'];
  case 'alpha-plan':return ['ALPHA_PLAN'];
     case 'beast-hall-approach':return ['CANON_PROGRESSION_WANDER'];
  case 'beast-hall-bond':return ['CANON_PROGRESSION_RESPOND'];
   case 'beast-bond-qi-drills':return ['BEAST_BOND_QI_DRILL'];
   case 'beast-first-hunt-tracking':return ['BEAST_FIRST_HUNT_TRACK'];
   case 'beast-first-hunt-pairing':return ['NPC_COMBAT_STRIKE','ATTACK','COMBAT_EQUIPPED_ATTACK','COMBAT_CAST','ABILITY_EXECUTE','WAIT'];
    case 'void-walker-refuge-briefing':return ['VOID_WALKER_REFUGE_BRIEFING'];
    case 'fortune-teller-reading':return ['FORTUNE_TELLER_READING'];
    case 'fortune-teller-choice':return ['FORTUNE_TELLER_PROPHECY_CHOOSE'];
  case 'permafrost-exploration':return ['QUEST_EXPEDITION_OPEN'];
  case 'permafrost-deep':return ['QUEST_EXPEDITION_PRESS'];
  case 'permafrost-escape':return ['WORLD_EXPEDITION_TRAVEL'];
   case 'pagoda-ward-inspection':return ['QUEST_LOCAL_WORK'];
   case 'alchemy-trial-preparation':return ['TOWER_ALCHEMY_PREPARE'];
    case 'alchemy-trial-refinement':return ['TOWER_ALCHEMY_ATTEMPT'];
    case 'pill-tower-initiation-refinement':return ['TOWER_PILL_INITIATION_REFINE'];
    case 'pill-tower-spirit-grade-attempt':return ['TOWER_PILL_INITIATION_SPIRIT_GRADE_ATTEMPT'];
    case 'pill-tower-interview-answer':return ['TOWER_PILL_INITIATION_ANSWER'];
    case 'drinking-challenge-first-two':return ['TAVERN_DRINKING_FIRST_ROUND'];
    case 'drinking-challenge-final':return ['TAVERN_DRINKING_FINAL_ROUND'];
  }
}
/** @param {string} kind */
const minimumTicks=kind=>SPIRIT_GARDEN_GROWTH_KINDS.includes(kind)?SPIRIT_GARDEN_GROWTH_ACTION_TICKS:SPIRIT_FARMING_PARASITE_KINDS.includes(kind)?SPIRIT_FARMING_PARASITE_ACTION_TICKS:kind==='TOWER_PILL_INITIATION_SPIRIT_GRADE_ATTEMPT'?12:trainingKinds.includes(kind)||kind==='PILL_CRAFT'||kind==='FIRST_DEPLOYMENT_DRILL'||kind==='FADING_SOIL_RESPONSE'||kind==='TOWER_ALCHEMY_ATTEMPT'||kind==='TOWER_PILL_INITIATION_REFINE'||kind==='BEAST_BOND_QI_DRILL'?8:kind==='BEAST_FIRST_HUNT_TRACK'?BEAST_FIRST_HUNT_TRACK_TICKS:kind==='VOID_WALKER_REFUGE_BRIEFING'?VOID_WALKER_BRIEFING_TICKS:kind==='TOWER_PILL_INITIATION_ANSWER'?PILL_TOWER_INITIATION_INTERVIEW_TICKS:kind==='TAVERN_DRINKING_FIRST_ROUND'||kind==='TAVERN_DRINKING_FINAL_ROUND'?DRINKING_CHALLENGE_ROUND_TICKS:kind==='NASCENT_SOUL_CORE_PREPARE'?NASCENT_SOUL_CORE_PREPARATION_TICKS:kind==='CORE_FORMATION_PREPARE'?CORE_FORMATION_PREPARATION_TICKS:kind==='CLEANSING_REACH'||kind==='TOWER_ALCHEMY_PREPARE'||kind==='FIRST_FERMENT_PREPARE'||kind==='FIRST_FERMENT_PRESENT'?4:kind==='SPIRIT_GARDEN_SOIL_TEST'?SPIRIT_GARDEN_SOIL_TEST_TICKS:kind==='CLEANSING_HEAL'||kind==='CLEANSING_STRIKE'?6:kind==='QUEST_MINERAL_HEAR'?MINERAL_HEAR_TICKS:kind==='QUEST_MINERAL_DECIDE'?MINERAL_DECIDE_TICKS:kind==='QUEST_ANTIDOTE_GATHER'?Math.min(...Object.values(ANTIDOTE_LOTS).map(lot=>lot.ticks)):kind==='QUEST_ANTIDOTE_TREAT'?ANTIDOTE_TREAT_TICKS:kind==='QUEST_SEAL_RESOLVE'?Math.min(...Object.values(SEAL_CHOICES).map(choice=>choice.ticks)):kind==='QUEST_FIELD_EVENT_HELP'?Math.min(...Object.values(FIELD_HELP).map(choice=>choice.ticks)):kind==='QUEST_BLIGHT_INSPECT'?BLIGHT_INSPECT_TICKS:kind==='QUEST_BLIGHT_VERIFY'?BLIGHT_VERIFY_TICKS:kind==='HERB_GATHER'||kind==='EXPEDITION_SURVEY'||kind==='WORLD_EXPEDITION_SURVEY'||kind==='FADING_SOIL_STUDY'?4:kind==='ALPHA_HEAR'?2:1;
/** @param {JourneyDefinition} def */
function expandedObjectives(def){return def.objectives.flatMap(objective=>Array.from({length:objective.target},()=>objective));}
/** @param {JourneyQuestState} state */
export function assertJourneyQuests(state){
 const ledger=state.journeyQuests;if(ledger===undefined)return;
 if(state.rulesetId!=='murim-starter'||state.worldMapHash!==AREA_RULES_SHA256||state.sourceSystems?.format!=='jianghu-main-source-v4'||
  !exact(ledger,['format','policy','sourceHash','mapHash','enabledRevision','enabledTick','records'])||ledger.format!==JOURNEY_QUEST_FORMAT||ledger.policy!==JOURNEY_QUEST_POLICY||ledger.sourceHash!==SOURCE_SHA256||ledger.mapHash!==AREA_RULES_SHA256||
  !int(ledger.enabledRevision,1,state.revision)||!int(ledger.enabledTick,0,state.logicalTick)||!plainRecord(ledger.records)||Object.keys(ledger.records).length>Object.keys(JOURNEY_QUESTS).length)fail('JOURNEY_QUEST_STATE_INVALID');
 for(const [id,row] of Object.entries(ledger.records)){
  const rowKeys=id==='alchemy-tower-trial'?['acceptedRevision','acceptedTick','evidence','completedRevision','completedTick','claimedRevision','claimedTick','alchemyTrialBaseline']:['acceptedRevision','acceptedTick','evidence','completedRevision','completedTick','claimedRevision','claimedTick'];
  if(!known(id)||!exact(row,rowKeys)||!int(row.acceptedRevision,ledger.enabledRevision+1,state.revision)||!int(row.acceptedTick,ledger.enabledTick+1,state.logicalTick)||!Array.isArray(row.evidence))fail('JOURNEY_QUEST_STATE_INVALID');
   if(id==='alchemy-tower-trial'){
    const baseline=row.alchemyTrialBaseline;
    if(!baseline||!exact(baseline,['gathered'])||!int(baseline.gathered,0,state.productionEconomy?.gathered??0))fail('JOURNEY_QUEST_STATE_INVALID');
   }
   if(id==='foundation-breakthrough-preparation'){
    const sourceQuest=state.canonicalQuest;
    if(!sourceQuest||sourceQuest.acceptedRevision>=row.acceptedRevision||
     (sourceQuest.firstAttemptRevision!==null&&row.evidence.length===0))fail('JOURNEY_QUEST_STATE_INVALID');
   }
   const def=JOURNEY_QUESTS[id],objectives=expandedObjectives(def);
   if(def.story&&def.story!==state.sourceSystems.storyStart||row.evidence.length>objectives.length)fail('JOURNEY_QUEST_STATE_INVALID');
    if(id===SPIRIT_GARDEN_GROWTH_JOURNEY_ID){
     const survey=ledger.records[SPIRIT_GARDEN_JOURNEY_ID];
     if(!state.spiritGardenSurvey||!survey||survey.completedRevision===null||survey.claimedRevision===null||
      row.acceptedRevision<=survey.claimedRevision)fail('JOURNEY_QUEST_STATE_INVALID');
    }
    if(id===SPIRIT_FARMING_PARASITE_JOURNEY_ID){
      const preparation=ledger.records[SPIRIT_FARMING_PARASITE_PREPARATION_ID];
      if(!preparation||preparation.completedRevision===null||preparation.claimedRevision===null||
       row.acceptedRevision<=preparation.claimedRevision)fail('JOURNEY_QUEST_STATE_INVALID');
     }
     if(id===DRINKING_CHALLENGE_JOURNEY_ID){
      const preparation=ledger.records[DRINKING_CHALLENGE_PREPARATION_ID];
      if(!preparation||preparation.completedRevision===null||preparation.claimedRevision===null||
       row.acceptedRevision<=preparation.claimedRevision)fail('JOURNEY_QUEST_STATE_INVALID');
     }
  let revision=row.acceptedRevision,tick=row.acceptedTick;
  for(let i=0;i<row.evidence.length;i++){
   const evidence=row.evidence[i],objective=objectives[i];
         const evidenceKeys=objective.type==='fortune-teller-reading'?['objectiveId','kind','revision','tick','fromTick','journeyAcceptedRevision','contactTick','npc','locationId','areaId','amount','balanceBefore','balanceAfter','factsId']:
          objective.type==='fortune-teller-choice'?['objectiveId','kind','revision','tick','fromTick','journeyAcceptedRevision','readingRevision','readingTick','choice','factsId']:
         objective.type==='void-walker-refuge-briefing'?['objectiveId','kind','revision','tick','fromTick','journeyAcceptedRevision','contactTick','npc','locationId','factsId']:
        objective.type==='beast-first-hunt-tracking'?['objectiveId','kind','revision','tick','locationId','areaId','arenaId','targetId','companionId']:
       objective.type==='beast-first-hunt-pairing'?['objectiveId','kind','revision','tick','targetId','companionId','outcome']:
       objective.type==='pill-tower-interview-answer'?['objectiveId','kind','revision','tick','answer','judgment']:
      objective.type==='higher-cultivation-breakthrough'?['objectiveId','kind','revision','tick','fromStep','toStep','result']:
      objective.type==='seclusion'?['objectiveId','kind','revision','tick','locationId','depth','result']:
    objective.type==='seclusion-entry'?['objectiveId','kind','revision','tick','locationId']:
     objective.type==='first-ferment-preparation'?['objectiveId','kind','revision','tick','grain']:
     objective.type==='cultivation-breakthrough'?['objectiveId','kind','revision','tick','locationId']:
     objective.type==='area-route'?['objectiveId','kind','revision','tick','locationId','fromArea','toArea']:
     objective.type==='world-arrival'?['objectiveId','kind','revision','tick','locationId','fromLocationId','visitCount']:
   objective.type==='spirit-garden-soil-survey'?['objectiveId','kind','revision','tick','finding']:['objectiveId','kind','revision','tick'];
   if(!exact(evidence,evidenceKeys)||evidence.objectiveId!==objective.id||!kindsFor(objective).includes(evidence.kind)||!int(evidence.revision,revision+1,state.revision)||!int(evidence.tick,tick+minimumTicks(evidence.kind),state.logicalTick))fail('JOURNEY_QUEST_STATE_INVALID');
   revision=evidence.revision;tick=evidence.tick;
  }
  for(const objective of def.objectives){
   const evidence=row.evidence.filter(e=>e.objectiveId===objective.id);if(!evidence.length)continue;
   const last=evidence[evidence.length-1],name=objective.name??'',blight=state.questResolution?.records.find(r=>r.questId===BLIGHT_QUEST),mineral=state.questResolution?.records.find(r=>r.questId===MINERAL_QUEST),antidote=state.questResolution?.records.find(r=>r.questId===ANTIDOTE_QUEST),frontier=state.questResolution?.records.find(r=>r.questId===FORT_QUEST),permafrost=state.questResolution?.records.find(r=>r.questId===PERMAFROST_QUEST);
   if(objective.type==='contact'&&(!state.npcMemory?.contacts?.[name]||(state.npcMemory.contacts[name].lastSeenTick<last.tick&&(state.socialEvidence?.contacts?.[name]?.lastTick??-1)<last.tick)))fail('JOURNEY_QUEST_STATE_INVALID');
    if(objective.type==='training'&&((state.sourceSystems.training?.[name]?.sessions??0)<evidence.length||(state.sourceSystems.training?.[name]?.lastTick??-1)<last.tick))fail('JOURNEY_QUEST_STATE_INVALID');
    if(objective.type==='gather'&&(state.productionEconomy?.gathered??0)<evidence.length)fail('JOURNEY_QUEST_STATE_INVALID');
    if(objective.type==='craft'&&(state.productionEconomy?.crafted??0)<evidence.length)fail('JOURNEY_QUEST_STATE_INVALID');
    if(objective.type==='foundation-attempt'&&evidence.some(e=>{
     const sourceQuest=state.canonicalQuest;
     return e.kind!=='BREAKTHROUGH'||!sourceQuest||sourceQuest.acceptedRevision>=row.acceptedRevision||
      sourceQuest.firstAttemptRevision!==e.revision||sourceQuest.firstAttemptTick!==e.tick;
    }))fail('JOURNEY_QUEST_STATE_INVALID');
    if(objective.type==='first-harvest-soil-test'&&evidence.some(e=>e.kind!=='FIRST_HARVEST_SOIL_TEST'||
     state.firstHarvest?.soilTest?.revision!==e.revision||state.firstHarvest.soilTest.tick!==e.tick))fail('JOURNEY_QUEST_STATE_INVALID');
    if(objective.type==='first-harvest-crop-cycle'&&evidence.some(e=>e.kind!=='FIRST_HARVEST_CUT'||
     state.firstHarvest?.harvest?.revision!==e.revision||state.firstHarvest.harvest.tick!==e.tick))fail('JOURNEY_QUEST_STATE_INVALID');
    if(objective.type==='first-ferment-preparation'&&evidence.some(e=>e.kind!=='FIRST_FERMENT_PREPARE'||
     state.firstFerment?.prepared?.revision!==e.revision||state.firstFerment.prepared.tick!==e.tick))fail('JOURNEY_QUEST_STATE_INVALID');
    if(objective.type==='first-ferment-presentation'&&evidence.some(e=>e.kind!=='FIRST_FERMENT_PRESENT'||
     state.firstFerment?.presented?.revision!==e.revision||state.firstFerment.presented.tick!==e.tick))fail('JOURNEY_QUEST_STATE_INVALID');
     if(objective.type==='spirit-garden-soil-survey'&&evidence.some(e=>e.kind!=='SPIRIT_GARDEN_SOIL_TEST'||
      e.finding!=='depleted'||state.spiritGardenSurvey?.survey?.revision!==e.revision||
      state.spiritGardenSurvey.survey.tick!==e.tick||state.spiritGardenSurvey.survey.diagnosis!==e.finding))fail('JOURNEY_QUEST_STATE_INVALID');
     if(objective.type==='spirit-garden-growth'&&evidence.some(e=>e.kind!=='SPIRIT_GARDEN_ESTABLISH'||
      state.spiritGardenGrowth?.established?.revision!==e.revision||
      state.spiritGardenGrowth.established.tick!==e.tick))fail('JOURNEY_QUEST_STATE_INVALID');
    if(objective.type==='qi-parasite-probe'&&evidence.some(e=>e.kind!=='SPIRIT_FARMING_PARASITE_PROBE'||
     state.qiParasiteCase?.probe?.revision!==e.revision||state.qiParasiteCase.probe.tick!==e.tick))fail('JOURNEY_QUEST_STATE_INVALID');
    if(objective.type==='qi-parasite-disposition'&&evidence.some(e=>e.kind!=='SPIRIT_FARMING_PARASITE_DECIDE'||
     state.qiParasiteCase?.disposition?.revision!==e.revision||state.qiParasiteCase.disposition.tick!==e.tick))fail('JOURNEY_QUEST_STATE_INVALID');
    if(objective.type==='alchemy-trial-preparation'&&evidence.some(e=>e.kind!=='TOWER_ALCHEMY_PREPARE'||alchemyTrialState(state)?.prepared?.revision!==e.revision))fail('JOURNEY_QUEST_STATE_INVALID');
    if(objective.type==='alchemy-trial-refinement'&&evidence.some(e=>e.kind!=='TOWER_ALCHEMY_ATTEMPT'||alchemyTrialState(state)?.receipt?.revision!==e.revision))fail('JOURNEY_QUEST_STATE_INVALID');
     if(objective.type==='pill-tower-initiation-refinement'&&evidence.some(e=>e.kind!=='TOWER_PILL_INITIATION_REFINE'||
      state.pillTowerInitiation?.receipt?.revision!==e.revision||state.pillTowerInitiation.receipt.tick!==e.tick||
      state.pillTowerInitiation.receipt.product!==PILL_TOWER_INITIATION_PRODUCT))fail('JOURNEY_QUEST_STATE_INVALID');
      if(objective.type==='pill-tower-spirit-grade-attempt'&&evidence.some(e=>e.kind!=='TOWER_PILL_INITIATION_SPIRIT_GRADE_ATTEMPT'||
       state.pillTowerInitiation?.spiritGradeAttempt?.revision!==e.revision||
       state.pillTowerInitiation.spiritGradeAttempt.tick!==e.tick||
       !['failed','spirit-grade'].includes(state.pillTowerInitiation.spiritGradeAttempt.result)))fail('JOURNEY_QUEST_STATE_INVALID');
      if(objective.type==='pill-tower-interview-answer'&&evidence.some(e=>{
       const interview=state.pillTowerInitiation?.interview;
       return e.kind!=='TOWER_PILL_INITIATION_ANSWER'||interview?.revision!==e.revision||
        interview.tick!==e.tick||e.answer!==interview.answer||e.judgment!==interview.judgment;
      }))fail('JOURNEY_QUEST_STATE_INVALID');
      if(objective.type==='drinking-challenge-first-two'&&evidence.some(e=>{
       const rounds=state.drinkingChallenge?.rounds;
       return e.kind!=='TAVERN_DRINKING_FIRST_ROUND'||rounds?.length!==2||
        rounds.some(round=>round.result!=='won')||rounds[1]?.revision!==e.revision||
        rounds[1]?.tick!==e.tick;
      }))fail('JOURNEY_QUEST_STATE_INVALID');
       if(objective.type==='drinking-challenge-final'&&evidence.some(e=>{
        const final=state.drinkingChallenge?.final;
        return e.kind!=='TAVERN_DRINKING_FINAL_ROUND'||final?.revision!==e.revision||
         final.tick!==e.tick||!['won','lost'].includes(final.result);
       }))fail('JOURNEY_QUEST_STATE_INVALID');
       if(objective.type==='core-formation-preparation'&&evidence.some(e=>{
        const preparation=coreFormationPreparationOf(state),receipt=preparation?.receipt;
        return e.kind!=='CORE_FORMATION_PREPARE'||
         preparation?.journeyAcceptedRevision!==row.acceptedRevision||
         receipt?.journeyAcceptedRevision!==row.acceptedRevision||
         receipt?.revision!==e.revision||receipt?.tick!==e.tick;
       }))fail('JOURNEY_QUEST_STATE_INVALID');
        if(objective.type==='nascent-soul-core-preparation'&&evidence.some(e=>{
         const preparation=state.nascentSoulPreparation,receipt=preparation?.receipt;
         return e.kind!=='NASCENT_SOUL_CORE_PREPARE'||
          preparation?.journeyAcceptedRevision!==row.acceptedRevision||
          receipt?.journeyAcceptedRevision!==row.acceptedRevision||
          receipt?.revision!==e.revision||receipt?.tick!==e.tick;
        }))fail('JOURNEY_QUEST_STATE_INVALID');
        if(objective.type==='beast-bond-qi-drills'&&evidence.some(e=>{
         const drills=state.beastBondQiDrills,session=drills?.sessions.find(item=>item.revision===e.revision);
         return e.kind!=='BEAST_BOND_QI_DRILL'||drills?.journeyAcceptedRevision!==row.acceptedRevision||
           !session||session.tick!==e.tick;
        }))fail('JOURNEY_QUEST_STATE_INVALID');
        if(objective.type==='beast-first-hunt-tracking'&&evidence.some(e=>{
         const track=state.npcCombat?.beastFirstHunt?.track;
         return e.kind!=='BEAST_FIRST_HUNT_TRACK'||state.npcCombat?.beastFirstHunt?.journeyAcceptedRevision!==row.acceptedRevision||
          !track||track.revision!==e.revision||track.tick!==e.tick||track.locationId!==e.locationId||
          track.areaId!==e.areaId||track.arenaId!==e.arenaId||track.targetId!==e.targetId||
          track.companionId!==e.companionId;
        }))fail('JOURNEY_QUEST_STATE_INVALID');
         if(objective.type==='beast-first-hunt-pairing'&&evidence.some(e=>{
          const hunt=state.npcCombat?.beastFirstHunt,attempt=hunt?.attempts.find(item=>item.trust?.revision===e.revision),
           terminal=attempt?.terminal,trust=attempt?.trust;
         return !attempt||!terminal||!trust||
          !['NPC_COMBAT_STRIKE','ATTACK','COMBAT_EQUIPPED_ATTACK','COMBAT_CAST','ABILITY_EXECUTE','WAIT'].includes(e.kind)||
          terminal.outcome!=='kill'||terminal.groupStatus!=='victory'||
          !terminal.playerAlive||!terminal.companionAlive||terminal.revision!==e.revision||
           terminal.tick!==e.tick||trust.tick!==e.tick||e.targetId!==BEAST_FIRST_HUNT_TARGET_ID||
           e.companionId!==trust.companionId||e.outcome!=='kill';
         }))fail('JOURNEY_QUEST_STATE_INVALID');
          if(objective.type==='void-walker-refuge-briefing'&&evidence.some(e=>{
           const receipt=voidWalkerBriefingOf(state)?.receipt;
           return e.kind!=='VOID_WALKER_REFUGE_BRIEFING'||!receipt||
           receipt.revision!==e.revision||receipt.tick!==e.tick||
           receipt.fromTick!==e.fromTick||receipt.journeyAcceptedRevision!==row.acceptedRevision||
           receipt.journeyAcceptedRevision!==e.journeyAcceptedRevision||
           receipt.contactTick!==e.contactTick||receipt.npc!==e.npc||
           receipt.locationId!==e.locationId||receipt.factsId!==e.factsId||
           e.contactTick<=row.acceptedTick||e.npc!==VOID_WALKER_BRIEFING_NPC||
           e.locationId!==VOID_WALKER_BRIEFING_LOCATION||e.factsId!==VOID_WALKER_BRIEFING_FACTS||
            e.tick!==e.fromTick+VOID_WALKER_BRIEFING_TICKS;
          }))fail('JOURNEY_QUEST_STATE_INVALID');
           if(objective.type==='fortune-teller-reading'&&evidence.some(e=>{
            const receipt=fortuneTellerReadingOf(state)?.receipt;
           return e.kind!=='FORTUNE_TELLER_READING'||!receipt||
            receipt.revision!==e.revision||receipt.tick!==e.tick||
            receipt.fromTick!==e.fromTick||receipt.journeyAcceptedRevision!==row.acceptedRevision||
            receipt.journeyAcceptedRevision!==e.journeyAcceptedRevision||
            receipt.contactTick!==e.contactTick||receipt.npc!==e.npc||
            receipt.locationId!==e.locationId||receipt.areaId!==e.areaId||
            receipt.amount!==e.amount||receipt.balanceBefore!==e.balanceBefore||
            receipt.balanceAfter!==e.balanceAfter||receipt.factsId!==e.factsId||
            e.contactTick<=row.acceptedTick||e.npc!==FORTUNE_TELLER_READING_NPC||
            e.locationId!==FORTUNE_TELLER_READING_LOCATION||
            e.areaId!==FORTUNE_TELLER_READING_AREA||e.amount!==FORTUNE_TELLER_READING_FEE||
             e.factsId!==FORTUNE_TELLER_READING_FACTS||e.tick!==e.fromTick+1;
           }))fail('JOURNEY_QUEST_STATE_INVALID');
           if(objective.type==='fortune-teller-choice'&&evidence.some(e=>{
            const receipt=fortuneTellerProphecyChoiceOf(state)?.receipt,
             reading=fortuneTellerReadingOf(state)?.receipt;
            return e.kind!=='FORTUNE_TELLER_PROPHECY_CHOOSE'||!receipt||!reading||
             receipt.revision!==e.revision||receipt.tick!==e.tick||
             receipt.fromTick!==e.fromTick||receipt.journeyAcceptedRevision!==row.acceptedRevision||
             receipt.journeyAcceptedRevision!==e.journeyAcceptedRevision||
             receipt.readingRevision!==reading.revision||receipt.readingRevision!==e.readingRevision||
             receipt.readingTick!==reading.tick||receipt.readingTick!==e.readingTick||
             receipt.choice!==e.choice||!FORTUNE_TELLER_PROPHECY_CHOICES.includes(e.choice)||
             receipt.factsId!==e.factsId||e.factsId!==FORTUNE_TELLER_PROPHECY_FACTS||
             e.tick!==e.fromTick+1;
           }))fail('JOURNEY_QUEST_STATE_INVALID');
   if(objective.type==='survey'){
    for(const kind of ['EXPEDITION_SURVEY','WORLD_EXPEDITION_SURVEY']){
     const matching=evidence.filter(row=>row.kind===kind),lastSurvey=matching.at(-1);if(!lastSurvey)continue;
     const survey=(kind==='WORLD_EXPEDITION_SURVEY'?state.worldExploration:state.exploration)?.surveys?.[JSON.stringify([objective.location,objective.area])];
     if(!survey||survey.count<matching.length||survey.lastTick<lastSurvey.tick||survey.lastRevision<lastSurvey.revision)fail('JOURNEY_QUEST_STATE_INVALID');
    }
   }
    if(objective.type==='world-arrival'&&evidence.some(e=>{
    const visited=state.worldExploration?.visited[objective.location??''];
    const from=e.fromLocationId;
    const linked=typeof from==='string'&&WORLD_EXPEDITION_LINKS.some(link=>
     link.from===from&&link.to===objective.location||link.to===from&&link.from===objective.location);
     return e.kind!=='WORLD_EXPEDITION_TRAVEL'||e.revision<=row.acceptedRevision||
      e.locationId!==objective.location||typeof from!=='string'||!Object.hasOwn(WORLD_EXPEDITION_LOCATIONS,from)||
       objective.fromLocation!==undefined&&from!==objective.fromLocation||!linked||
      !visited||!int(e.visitCount,1,visited.visits)||visited.firstTick>e.tick||visited.lastTick<e.tick;
    }))fail('JOURNEY_QUEST_STATE_INVALID');
    if(objective.type==='area-route'&&evidence.some(e=>
     e.kind!=='MOVE_AREA'||e.locationId!==objective.location||e.fromArea!==objective.fromArea||e.toArea!==objective.toArea||
     !areaRouteExists(objective.location??'',objective.fromArea??'',objective.toArea??'')
    ))fail('JOURNEY_QUEST_STATE_INVALID');
     if(objective.type==='cultivation-breakthrough'&&evidence.some(e=>
      e.kind!=='CULTIVATION_ADVANCE'||e.locationId!==objective.location||
      (state.sourceCultivation?.step??-1)<4||(state.sourceCultivation?.lastAdvanceTick??-1)<e.tick
     ))fail('JOURNEY_QUEST_STATE_INVALID');
     if(objective.type==='higher-cultivation-breakthrough'&&evidence.some(e=>{
      const higher=higherCultivationOf(state),attempt=higher?.lastAttempt;
      return e.kind!=='HIGHER_CULTIVATION_ADVANCE'||e.fromStep!==0||e.toStep!==1||e.result!=='success'||
       !higher||higher.step<1||higher.attemptsByTier[0]<1||e.revision<=higher.enabledRevision||e.tick<=higher.enabledTick||!attempt||
       attempt.revision<e.revision||attempt.tick<e.tick||
       attempt.revision===e.revision&&(attempt.fromStep!==e.fromStep||attempt.toStep!==e.toStep||attempt.result!==e.result);
     }))fail('JOURNEY_QUEST_STATE_INVALID');
    if(objective.type==='lesson-study'&&evidence.some(e=>
     e.kind!=='FIRST_LESSON_STUDY'||state.firstLesson?.lessonRevision!==e.revision||state.firstLesson.lessonTick!==e.tick
    ))fail('JOURNEY_QUEST_STATE_INVALID');
    if(objective.type==='lesson'&&(state.firstLesson?.completedRevision!==last.revision||state.firstLesson.completedTick!==last.tick))fail('JOURNEY_QUEST_STATE_INVALID');
   if(objective.type==='foundation'&&['Uncultivated','Qi Condensation'].includes(state.actors.pc_001.realmId))fail('JOURNEY_QUEST_STATE_INVALID');
   if(objective.type==='seclusion-entry'&&evidence.some(e=>e.kind!=='SECLUSION_ENTER'||!Object.hasOwn(RPG_SECLUSION_AREAS,e.locationId??'')))fail('JOURNEY_QUEST_STATE_INVALID');
   if(objective.type==='seclusion'&&evidence.some(e=>e.kind!=='SECLUSION_EMERGE'||!Object.hasOwn(RPG_SECLUSION_AREAS,e.locationId??'')||!int(e.depth,objective.minimumDepth??1,5)||e.result!=='emerged'))fail('JOURNEY_QUEST_STATE_INVALID');
   if(objective.type==='seclusion'&&evidence.some(e=>e.locationId!==row.evidence.find(x=>x.kind==='SECLUSION_ENTER')?.locationId))fail('JOURNEY_QUEST_STATE_INVALID');
   if(objective.type==='deployment-drill'&&evidence.some(e=>e.kind!=='FIRST_DEPLOYMENT_DRILL'||state.firstDeployment?.drillCompleted?.revision!==e.revision||state.firstDeployment.drills.length!==2))fail('JOURNEY_QUEST_STATE_INVALID');
   if(objective.type==='deployment-event'&&evidence.some(e=>e.kind!=='FIRST_DEPLOYMENT_JUDGMENT'||state.firstDeployment?.run?.terminal?.revision!==e.revision||state.firstDeployment.run.terminal.eventId!=='nq_first_deployment'))fail('JOURNEY_QUEST_STATE_INVALID');
   if(objective.type==='fading-soil-study'&&evidence.some(e=>e.kind!=='FADING_SOIL_STUDY'||state.fadingSoil?.study?.revision!==e.revision))fail('JOURNEY_QUEST_STATE_INVALID');
   if(objective.type==='fading-soil-response'&&evidence.some(e=>e.kind!=='FADING_SOIL_RESPONSE'||state.fadingSoil?.response?.revision!==e.revision||state.fadingSoil.response.sourceQuest!=='Spirit Farming - The Fading Soil'))fail('JOURNEY_QUEST_STATE_INVALID');
   if(objective.type==='blight-inspection'&&evidence.some(e=>e.kind!=='QUEST_BLIGHT_INSPECT'||blight?.objectives[0]?.objectiveId!==objective.id||blight.objectives[0].kind!=='field-inspection'||blight.objectives[0].revision!==e.revision||blight.objectives[0].tick!==e.tick||blight.trial?.policy!==BLIGHT_POLICY))fail('JOURNEY_QUEST_STATE_INVALID');
   if(objective.type==='blight-trial-verification'&&evidence.some(e=>e.kind!=='QUEST_BLIGHT_VERIFY'||blight?.objectives.length!==1||blight.objectives[0].objectiveId!=='examine_the_blight'||blight.objectives[0].kind!=='field-inspection'||blight.trial?.policy!==BLIGHT_POLICY||!blight.trial.intervention||blight.trial.verified?.revision!==e.revision||blight.trial.verified.tick!==e.tick))fail('JOURNEY_QUEST_STATE_INVALID');
   if(objective.type==='mineral-hearing'&&evidence.some(e=>e.kind!=='QUEST_MINERAL_HEAR'||mineral?.objectives[0]?.objectiveId!=='hear_gwang_dol'||mineral?.objectives[0]?.revision!==e.revision||mineral?.objectives[0]?.kind!=='miner-consultation'||mineral?.mineral?.policy!==MINERAL_POLICY))fail('JOURNEY_QUEST_STATE_INVALID');
   if(objective.type==='mineral-decision'&&evidence.some(e=>e.kind!=='QUEST_MINERAL_DECIDE'||mineral?.objectives[1]?.objectiveId!=='decide_the_stones'||mineral?.objectives[1]?.revision!==e.revision||mineral?.objectives[1]?.kind!=='mineral-decision'||mineral?.mineral?.decision?.revision!==e.revision||!Object.hasOwn(MINERAL_ROUTES,mineral?.mineral?.decision?.route??'')))fail('JOURNEY_QUEST_STATE_INVALID');
   if(objective.type==='antidote-gathering'&&evidence.some(e=>e.kind!=='QUEST_ANTIDOTE_GATHER'||antidote?.objectives[0]?.objectiveId!=='gather_ingredients'||antidote?.objectives[0]?.revision!==e.revision||antidote?.objectives[0]?.kind!=='antidote-gathered'||state.antidoteCase?.policy!==ANTIDOTE_POLICY||state.antidoteCase.lots.length!==3))fail('JOURNEY_QUEST_STATE_INVALID');
   if(objective.type==='antidote-treatment'&&evidence.some(e=>e.kind!=='QUEST_ANTIDOTE_TREAT'||antidote?.objectives[1]?.objectiveId!=='brew_and_treat'||antidote?.objectives[1]?.revision!==e.revision||antidote?.objectives[1]?.kind!=='antidote-treated'||state.antidoteCase?.policy!==ANTIDOTE_POLICY||state.antidoteCase?.brew===null||state.antidoteCase?.treatment?.revision!==e.revision))fail('JOURNEY_QUEST_STATE_INVALID');
   if(objective.type==='frontier-defense'&&evidence.some(e=>e.kind!=='WAIT'||frontier?.objectives[0]?.objectiveId!=='hold_the_wall'||frontier?.objectives[0]?.revision!==e.revision||frontier?.objectives[0]?.kind!=='frontier-defended'||state.npcCombat?.frontier?.watch?.status!=='held'||state.npcCombat.frontier.watch.revision!==e.revision||state.npcCombat.frontier.watch.tick!==e.tick))fail('JOURNEY_QUEST_STATE_INVALID');
   if(objective.type==='frontier-seal-decision'&&evidence.some(e=>e.kind!=='QUEST_SEAL_RESOLVE'||frontier?.objectives[1]?.objectiveId!=='resolve_the_seal_flaw'||frontier?.objectives[1]?.revision!==e.revision||frontier?.objectives[1]?.kind!=='seal-local-decision'||frontier?.seal?.policy!==SEAL_POLICY||frontier.seal.decision?.revision!==e.revision||!Object.hasOwn(SEAL_CHOICES,frontier.seal.decision?.choice??'')))fail('JOURNEY_QUEST_STATE_INVALID');
   const beastTide=state.questResolution?.records.find(r=>r.questId===BEAST_TIDE_QUEST);
   if(objective.type==='beast-tide-opening'&&evidence.some(e=>e.kind!=='QUEST_FIELD_EVENT_HELP'||beastTide?.objectives[0]?.objectiveId!==objective.id||beastTide.objectives[0]?.kind!=='field-event'||beastTide.objectives[0]?.revision!==e.revision||beastTide.objectives[0]?.tick!==e.tick||beastTide.fieldEvent?.policy!=='local-relief-v1'||beastTide.fieldEvent?.eventId!=='nq_bt_rising'||beastTide.fieldEvent?.revision!==e.revision||beastTide.fieldEvent?.tick!==e.tick))fail('JOURNEY_QUEST_STATE_INVALID');
   if(objective.type==='first-wave-hold'&&evidence.some(e=>{
    const run=state.firstWave?.run,stamp=run?.cleanup??run?.rounds.at(-1);
    return !firstWaveHeld(run)||e.kind!==(run?.cleanup?'FIRST_WAVE_EVACUATE':'FIRST_WAVE_DEFEND')||stamp?.revision!==e.revision||stamp.tick!==e.tick;
   }))fail('JOURNEY_QUEST_STATE_INVALID');
   if(objective.type==='first-wave-proof'&&evidence.some(e=>{
    const run=state.firstWave?.run,witness=run?.witness,terminal=run?.terminal;
    return e.kind!=='FIRST_WAVE_REPORT'||witness?.eventId!==FIRST_WAVE.eventId||canonical(witness.objectives)!==canonical(FIRST_WAVE.objectives)||
     witness.revision!==e.revision||witness.tick!==e.tick||terminal?.phase!=='completed'||terminal.revision!==e.revision||terminal.tick!==e.tick;
   }))fail('JOURNEY_QUEST_STATE_INVALID');
   if(objective.type==='vein-reach'&&evidence.some(e=>{
    const reach=state.cleansing?.run?.reach;
    return e.kind!=='CLEANSING_REACH'||reach?.revision!==e.revision||reach.tick!==e.tick;
   }))fail('JOURNEY_QUEST_STATE_INVALID');
   if(objective.type==='vein-resolution'&&evidence.some(e=>{
    const run=state.cleansing?.run,receipt=run?.receipt,terminal=run?.terminal,reachEvidence=row.evidence.find(x=>x.objectiveId==='reach_the_vein');
    return !['CLEANSING_HEAL','CLEANSING_STRIKE'].includes(e.kind)||!receipt||receipt.eventId!==CLEANSING.eventId||
     canonical(receipt.objectives)!==canonical(CLEANSING.objectives)||receipt.reachRevision!==reachEvidence?.revision||
     receipt.revision!==e.revision||receipt.tick!==e.tick||terminal?.phase!=='completed'||terminal.revision!==e.revision||terminal.tick!==e.tick||
     e.kind!==(receipt.plan==='heal'?'CLEANSING_HEAL':'CLEANSING_STRIKE');
   }))fail('JOURNEY_QUEST_STATE_INVALID');
   if(objective.type==='corrupted-den-report'&&evidence.some(e=>{
    const run=state.corruptedDen?.run,receipt=run?.receipt,terminal=run?.terminal;
    return e.kind!=='DEN_REPORT'||!receipt||receipt.eventId!==CORRUPTED_DEN.eventId||
     receipt.objectiveId!==CORRUPTED_DEN.objectives[0]||receipt.revision!==e.revision||receipt.tick!==e.tick||
     terminal?.phase!=='completed'||terminal.revision!==e.revision||terminal.tick!==e.tick;
   }))fail('JOURNEY_QUEST_STATE_INVALID');
   if(objective.type==='alpha-hearing'&&evidence.some(e=>{
    const speech=state.alphaPlea?.encounter?.speech?.[0];
    return e.kind!=='ALPHA_HEAR'||speech?.speaker!=='alpha'||speech.revision!==e.revision||speech.tick!==e.tick;
   }))fail('JOURNEY_QUEST_STATE_INVALID');
   if(objective.type==='alpha-plan'&&evidence.some(e=>{
    const encounter=state.alphaPlea?.encounter,receipt=encounter?.receipt,terminal=encounter?.terminal;
    const heard=row.evidence.find(x=>x.objectiveId==='hear_the_alpha');
    return e.kind!=='ALPHA_PLAN'||!receipt||receipt.eventId!==ALPHA_PLEA.eventId||
     canonical(receipt.objectives)!==canonical(ALPHA_PLEA.objectives)||receipt.communicationRevisions?.[0]!==heard?.revision||
     receipt.revision!==e.revision||receipt.tick!==e.tick||terminal?.phase!=='completed'||
     terminal.revision!==e.revision||terminal.tick!==e.tick;
   }))fail('JOURNEY_QUEST_STATE_INVALID');
   if(objective.type==='beast-hall-approach'&&evidence.some(e=>{
    const event=state.eventProgression?.records.find(r=>r.eventId===BEAST_HALL_INITIATION.eventId);
    const attempt=event?.trial?.attempts.find(a=>a.revision===e.revision);
    return e.kind!=='CANON_PROGRESSION_WANDER'||!event||!event.accepted||
     event.accepted.revision<=row.acceptedRevision||!event.trial||
     event.trial.start.revision<=row.acceptedRevision||attempt?.result!=='approach'||attempt.tick!==e.tick;
   }))fail('JOURNEY_QUEST_STATE_INVALID');
   if(objective.type==='beast-hall-bond'&&evidence.some(e=>{
    const event=state.eventProgression?.records.find(r=>r.eventId===BEAST_HALL_INITIATION.eventId);
    const attempt=event?.trial?.attempts.find(a=>a.response?.revision===e.revision);
    const approach=row.evidence.find(x=>x.objectiveId==='wander_the_forest');
    return e.kind!=='CANON_PROGRESSION_RESPOND'||!event||!approach||approach.revision>=e.revision||
     !event.accepted||event.accepted.revision<=row.acceptedRevision||event.phase!=='completed'||event.terminal?.reason!=='bonded'||
     event.terminal.revision!==e.revision||event.terminal.tick!==e.tick||
     attempt?.result!=='approach'||attempt.response?.choice!=='bond'||attempt.response.tick!==e.tick||
     attempt.npcId!==event.terminal.npcId;
   }))fail('JOURNEY_QUEST_STATE_INVALID');
   if(objective.type==='permafrost-exploration'&&evidence.some(e=>{
    const expedition=permafrost?.expedition,opening=expedition?.opening,objectiveReceipt=permafrost?.objectives[0];
    return e.kind!=='QUEST_EXPEDITION_OPEN'||!opening||opening.eventId!==PERMAFROST.events[0]||
     opening.revision!==e.revision||opening.tick!==e.tick||objectiveReceipt?.objectiveId!==objective.id||
     objectiveReceipt.kind!=='expedition-phase'||objectiveReceipt.revision!==e.revision||objectiveReceipt.tick!==e.tick;
   }))fail('JOURNEY_QUEST_STATE_INVALID');
   if(objective.type==='permafrost-deep'&&evidence.some(e=>{
    const expedition=permafrost?.expedition,opening=expedition?.opening,deep=expedition?.deep,objectiveReceipt=permafrost?.objectives[1];
    return e.kind!=='QUEST_EXPEDITION_PRESS'||!opening||!deep||opening.revision<=row.acceptedRevision||
     deep.eventId!==PERMAFROST.events[1]||deep.revision!==e.revision||deep.tick!==e.tick||
     objectiveReceipt?.objectiveId!==objective.id||objectiveReceipt.kind!=='expedition-phase'||
     objectiveReceipt.revision!==e.revision||objectiveReceipt.tick!==e.tick;
   }))fail('JOURNEY_QUEST_STATE_INVALID');
   if(objective.type==='permafrost-escape'&&evidence.some(e=>{
    const expedition=permafrost?.expedition,terminal=expedition?.terminal,objectiveReceipt=permafrost?.objectives[2];
    return e.kind!=='WORLD_EXPEDITION_TRAVEL'||!expedition?.deep||terminal?.outcome!=='escaped'||
     terminal.eventId!==PERMAFROST.events[2]||terminal.revision!==e.revision||terminal.tick!==e.tick||
     objectiveReceipt?.objectiveId!==objective.id||objectiveReceipt.kind!=='expedition-phase'||
     objectiveReceipt.revision!==e.revision||objectiveReceipt.tick!==e.tick;
   }))fail('JOURNEY_QUEST_STATE_INVALID');
   if(objective.type==='pagoda-ward-inspection'&&evidence.some(e=>{
    const work=state.localQuestWork?.receipts,consult=work?.find(r=>r.task==='ward-consult'),inspection=work?.find(r=>r.task==='ward-inspect');
    const pagoda=state.questResolution?.records.find(r=>r.questId===WARD_QUEST),objectiveReceipt=pagoda?.objectives[0];
    return e.kind!=='QUEST_LOCAL_WORK'||!consult||consult.revision<=row.acceptedRevision||
     !inspection||inspection.revision!==e.revision||inspection.tick!==e.tick||
     objectiveReceipt?.objectiveId!==objective.id||objectiveReceipt.kind!=='ward-inspected'||
     objectiveReceipt.revision!==e.revision||objectiveReceipt.tick!==e.tick;
   }))fail('JOURNEY_QUEST_STATE_INVALID');
  }
  if(row.evidence.length===objectives.length){
   if(row.completedRevision!==revision||row.completedTick!==tick)fail('JOURNEY_QUEST_STATE_INVALID');
  }else if(row.completedRevision!==null||row.completedTick!==null||row.claimedRevision!==null||row.claimedTick!==null)fail('JOURNEY_QUEST_STATE_INVALID');
  if(row.claimedRevision===null){if(row.claimedTick!==null)fail('JOURNEY_QUEST_STATE_INVALID');}
  else if(row.completedRevision===null||row.completedTick===null||!int(row.claimedRevision,row.completedRevision+1,state.revision)||!int(row.claimedTick,row.completedTick+1,state.logicalTick))fail('JOURNEY_QUEST_STATE_INVALID');
 }
 const mineralChapter=ledger.records['spirit-vein-divine-stone'],mineralReceipt=state.questResolution?.records.find(r=>r.questId===MINERAL_QUEST);
 if(mineralChapter?.completedRevision===null&&mineralReceipt?.objectives.some(e=>e.kind==='player-attested'))fail('JOURNEY_QUEST_STATE_INVALID');
 const antidoteChapter=ledger.records['poison-antidote-emergency'],antidoteReceipt=state.questResolution?.records.find(r=>r.questId===ANTIDOTE_QUEST);
 if(antidoteChapter?.completedRevision===null&&antidoteReceipt?.objectives.some(e=>e.kind==='player-attested'))fail('JOURNEY_QUEST_STATE_INVALID');
 const frontierChapter=ledger.records['frontier-siege'],frontierReceipt=state.questResolution?.records.find(r=>r.questId===FORT_QUEST);
 if(frontierChapter?.completedRevision===null&&frontierReceipt?.objectives.some(e=>e.kind==='player-attested'))fail('JOURNEY_QUEST_STATE_INVALID');
  const blightChapter=ledger.records['spirit-grain-blight'],blightReceipt=state.questResolution?.records.find(r=>r.questId===BLIGHT_QUEST);
  if(blightChapter&&blightReceipt?.objectives.some(e=>e.kind==='player-attested'))fail('JOURNEY_QUEST_STATE_INVALID');
  const firstWaveChapter=ledger.records['beast-tide-first-wave'],firstWaveProgress=state.eventProgression?.records.find(r=>r.eventId===FIRST_WAVE.eventId);
  if(firstWaveChapter?.completedRevision===null&&firstWaveProgress?.story)fail('JOURNEY_QUEST_STATE_INVALID');
  const cleansingChapter=ledger.records['beast-tide-cleansing'],cleansingProgress=state.eventProgression?.records.find(r=>r.eventId===CLEANSING.eventId);
  if(cleansingChapter?.completedRevision===null&&cleansingProgress?.story)fail('JOURNEY_QUEST_STATE_INVALID');
   const denChapter=ledger.records['beast-tide-corrupted-den'],denProgress=state.eventProgression?.records.find(r=>r.eventId===CORRUPTED_DEN.eventId);
   if(denChapter?.completedRevision===null&&denProgress?.story)fail('JOURNEY_QUEST_STATE_INVALID');
   const alphaChapter=ledger.records['beast-tide-alpha-plea'],alphaProgress=state.eventProgression?.records.find(r=>r.eventId===ALPHA_PLEA.eventId);
   if(alphaChapter?.completedRevision===null&&(state.alphaPlea?.story||alphaProgress?.story))fail('JOURNEY_QUEST_STATE_INVALID');
   const beastHallChapter=ledger.records['beast-hall-initiation'],beastHallProgress=state.eventProgression?.records.find(r=>r.eventId===BEAST_HALL_INITIATION.eventId);
   if(beastHallChapter?.completedRevision===null&&beastHallProgress?.story)fail('JOURNEY_QUEST_STATE_INVALID');
   const permafrostChapter=ledger.records['permafrost-ruins'],permafrostProgress=state.questResolution?.records.find(r=>r.questId===PERMAFROST_QUEST);
   if(permafrostChapter?.completedRevision===null&&permafrostProgress?.objectives.some(e=>e.kind==='player-attested'))fail('JOURNEY_QUEST_STATE_INVALID');
   const pagodaChapter=ledger.records['pagoda-ward-inspection'],pagodaProgress=state.questResolution?.records.find(r=>r.questId===WARD_QUEST);
   if(pagodaChapter?.completedRevision===null&&pagodaProgress?.objectives.some(e=>e.kind==='player-attested'))fail('JOURNEY_QUEST_STATE_INVALID');
   const fermentChapter=ledger.records[FIRST_FERMENT_JOURNEY_ID],fermentProgress=state.questResolution?.records.find(r=>r.questId===FIRST_FERMENT_QUEST);
   if(fermentChapter?.completedRevision===null&&fermentProgress?.objectives.some(e=>e.kind==='player-attested'))fail('JOURNEY_QUEST_STATE_INVALID');
    const gardenChapter=ledger.records[SPIRIT_GARDEN_JOURNEY_ID],gardenProgress=state.questResolution?.records.find(r=>r.questId===SPIRIT_GARDEN_QUEST);
    if(gardenChapter?.completedRevision===null&&gardenProgress?.objectives.some(e=>e.kind==='player-attested'))fail('JOURNEY_QUEST_STATE_INVALID');
  const beastTideChapter=ledger.records['beast-tide-rising'],beastTideReceipt=state.questResolution?.records.find(r=>r.questId===BEAST_TIDE_QUEST),beastEvidence=beastTideChapter?.evidence[0],beastEvent=beastTideReceipt?.fieldEvent;
 if(beastTideChapter?.completedRevision===null&&beastTideReceipt?.objectives.some(e=>e.kind==='player-attested'))fail('JOURNEY_QUEST_STATE_INVALID');
 if(beastTideChapter&&((beastEvent&&(!beastEvidence||beastTideChapter.acceptedRevision>=beastEvent.revision||beastEvidence.revision!==beastEvent.revision))||(!beastEvent&&beastEvidence)))fail('JOURNEY_QUEST_STATE_INVALID');
}
/** @param {JourneyQuestState} state @param {JourneyQuestCommand} command @returns {JourneyQuestGate} */
export function previewJourneyQuest(state,command){
 if(!JOURNEY_QUEST_KINDS.includes(command.kind))fail('JOURNEY_QUEST_COMMAND_INVALID');
 if(command.actorId!=='pc_001'||!manualOrReviewedV3(command)||(command.kind==='JOURNEY_QUESTS_ENABLE'&&command.origin!=='manual-ui'))fail('JOURNEY_QUEST_PLAYER_REQUIRED');
 if(state.rulesetId!=='murim-starter'||state.worldMapHash!==AREA_RULES_SHA256||state.sourceSystems?.format!=='jianghu-main-source-v4')fail('JOURNEY_QUEST_PROFILE_REQUIRED');
 if(!state.actors.pc_001?.alive||state.actors.pc_001.hp<1)fail('ACTOR_INCAPACITATED');
 assertJourneyQuests(state);
 const revision=safeAdd(state.revision,1),ledger=state.journeyQuests;
 if(command.kind==='JOURNEY_QUESTS_ENABLE'){
  if(!exact(command.payload,[]))fail('JOURNEY_QUEST_PAYLOAD_INVALID');
  if(ledger)fail('JOURNEY_QUESTS_ALREADY_ENABLED');
  return {kind:command.kind,questId:null,revision,tick:state.logicalTick};
 }
 if(!ledger)fail('JOURNEY_QUESTS_NOT_ENABLED');
 if(!exact(command.payload,['questId'])||!known(command.payload.questId))fail('JOURNEY_QUEST_PAYLOAD_INVALID');
 const questId=command.payload.questId,def=JOURNEY_QUESTS[questId],row=ledger.records[questId];
 if(command.kind==='JOURNEY_QUEST_ACCEPT'){
  if(row)fail('JOURNEY_QUEST_ALREADY_ACCEPTED');
  if(def.story&&state.sourceSystems.storyStart!==def.story)fail('JOURNEY_QUEST_STORY_REQUIRED');
  if(def.location&&state.actors.pc_001.locationId!==def.location)fail('JOURNEY_QUEST_LOCATION_REQUIRED');
  if(questId==='spirit-vein-divine-stone'&&state.questResolution?.records.some(r=>r.questId===MINERAL_QUEST))fail('JOURNEY_QUEST_ALREADY_PASSED');
  if(questId==='spirit-grain-blight'&&state.questResolution?.records.some(r=>r.questId===BLIGHT_QUEST))fail('JOURNEY_QUEST_ALREADY_PASSED');
  if(questId==='beast-tide-first-wave'&&(state.firstWave?.run||state.eventProgression?.records.find(r=>r.eventId===FIRST_WAVE.eventId)?.story))fail('JOURNEY_QUEST_ALREADY_PASSED');
   if(questId==='beast-tide-cleansing'&&(state.cleansing?.run||state.cleansing?.decision?.choice==='dismissed'||state.eventProgression?.records.find(r=>r.eventId===CLEANSING.eventId)?.story))fail('JOURNEY_QUEST_ALREADY_PASSED');
   if(questId==='beast-tide-corrupted-den'&&(state.corruptedDen?.run||state.corruptedDen?.decision?.choice==='dismissed'||state.eventProgression?.records.find(r=>r.eventId===CORRUPTED_DEN.eventId)?.story))fail('JOURNEY_QUEST_ALREADY_PASSED');
   if(questId==='beast-tide-alpha-plea'&&(state.alphaPlea?.encounter||state.alphaPlea?.decision?.choice==='dismissed'||state.alphaPlea?.story||state.eventProgression?.records.find(r=>r.eventId===ALPHA_PLEA.eventId)?.story))fail('JOURNEY_QUEST_ALREADY_PASSED');
    if(questId==='beast-hall-initiation'){
     const event=state.eventProgression?.records.find(r=>r.eventId===BEAST_HALL_INITIATION.eventId);
     if(event&&(event.phase!=='offered'||event.story))fail('JOURNEY_QUEST_ALREADY_PASSED');
    }
    if(questId===BEAST_BOND_QI_QUEST_ID){
      const event=state.eventProgression?.records.find(r=>r.eventId===BEAST_HALL_INITIATION.eventId),
       companionId=event?.terminal?.reason==='bonded'?event.terminal.npcId:null,
      companion=companionId?state.actors[companionId]:undefined;
     if(!companionId||event?.phase!=='completed'||!state.npcCombat?.bindings[companionId]||
      state.npcCombat.bindings[companionId].kind!=='custom')
      fail('JOURNEY_QUEST_BEAST_BOND_REQUIRED');
     if(!companion?.alive||!state.npcCombat?.roster?.members[companionId]||
      companion.locationId!==state.actors.pc_001.locationId||
      companion.areaId!==state.actors.pc_001.areaId)
      fail('JOURNEY_QUEST_COMPANION_REQUIRED');
      if(state.beastBondQiDrills)fail('JOURNEY_QUEST_ALREADY_PASSED');
     }
    if(questId===BEAST_FIRST_HUNT_QUEST_ID){
     const companionId=bondedHuntCompanionId(state),companion=companionId?state.actors[companionId]:undefined;
     if(!companionId||!state.npcCombat?.bindings[companionId]||
      state.npcCombat.bindings[companionId].kind!=='custom')
      fail('JOURNEY_QUEST_BEAST_BOND_REQUIRED');
     if(!companion?.alive||!state.npcCombat?.roster?.members[companionId]||
      companion.locationId!==BEAST_FIRST_HUNT_LOCATION||
      companion.areaId!==state.actors.pc_001.areaId)
      fail('JOURNEY_QUEST_COMPANION_REQUIRED');
     if(state.npcCombat?.beastFirstHunt||state.npcCombat?.bindings[BEAST_FIRST_HUNT_TARGET_ID]||
      state.npcCombat?.roster?.profiles[BEAST_FIRST_HUNT_TARGET_ID]||
      state.npcCombat?.roster?.members[BEAST_FIRST_HUNT_TARGET_ID])
      fail('JOURNEY_QUEST_ALREADY_PASSED');
    }
   if(questId==='permafrost-ruins'&&state.questResolution?.records.some(r=>r.questId===PERMAFROST_QUEST))fail('JOURNEY_QUEST_ALREADY_PASSED');
   if(questId==='pagoda-ward-inspection'&&(state.questResolution?.records.some(r=>r.questId===WARD_QUEST)||state.localQuestWork?.receipts.some(e=>e.task==='ward-consult'||e.task==='ward-inspect')))fail('JOURNEY_QUEST_ALREADY_PASSED');
   if(questId==='alchemy-tower-trial'&&alchemyTrialState(state))fail('JOURNEY_QUEST_ALREADY_PASSED');
  if(questId==='poison-antidote-emergency'&&(state.antidoteCase||state.questResolution?.records.some(r=>r.questId===ANTIDOTE_QUEST)))fail('JOURNEY_QUEST_ALREADY_PASSED');
  if(questId==='frontier-siege'&&(state.npcCombat?.frontier||state.questResolution?.records.some(r=>r.questId===FORT_QUEST)))fail('JOURNEY_QUEST_ALREADY_PASSED');
   if(questId==='beast-tide-rising'&&state.questResolution?.records.some(r=>r.questId===BEAST_TIDE_QUEST))fail('JOURNEY_QUEST_ALREADY_PASSED');
    if(questId==='academy-first-lesson'&&state.firstLesson?.lessonRevision!=null)fail('JOURNEY_QUEST_ALREADY_PASSED');
   if(questId==='foundation-breakthrough'&&state.actors.pc_001.realmId!=='Qi Condensation')fail('JOURNEY_QUEST_REALM_REQUIRED');
    if(questId===CORE_FORMATION_ID&&state.actors.pc_001.realmId!=='Foundation Establishment')fail('JOURNEY_QUEST_REALM_REQUIRED');
    if(questId===NASCENT_SOUL_CORE_PREPARATION_ID&&
     (state.sourceCultivation?.step!==7||state.actors.pc_001.realmId!=='Core Formation'))
     fail('NASCENT_SOUL_CORE_STAGE_REQUIRED');
   if(questId==='foundation-breakthrough-preparation'){
    const sourceQuest=state.canonicalQuest;
    if(!sourceQuest)fail('JOURNEY_QUEST_CANON_QUEST_REQUIRED');
    if(sourceQuest.firstAttemptRevision!==null||sourceQuest.completedRevision!==null)fail('JOURNEY_QUEST_ALREADY_PASSED');
   }
   if(questId==='farming-first-harvest'&&state.firstHarvest)fail('JOURNEY_QUEST_ALREADY_PASSED');
   if(questId===FIRST_FERMENT_JOURNEY_ID&&(state.firstFerment||state.questResolution?.records.some(r=>r.questId===FIRST_FERMENT_QUEST)))fail('JOURNEY_QUEST_ALREADY_PASSED');
     if(questId===SPIRIT_GARDEN_JOURNEY_ID&&(state.spiritGardenSurvey||state.questResolution?.records.some(r=>r.questId===SPIRIT_GARDEN_QUEST)))fail('JOURNEY_QUEST_ALREADY_PASSED');
      if(questId===SPIRIT_GARDEN_GROWTH_JOURNEY_ID){
      const survey=ledger.records[SPIRIT_GARDEN_JOURNEY_ID];
      if(!state.spiritGardenSurvey||!survey||survey.completedRevision===null||survey.claimedRevision===null)
       fail('SPIRIT_GARDEN_SURVEY_REQUIRED');
      if(state.spiritGardenGrowth||state.questResolution?.records.some(r=>r.questId===SPIRIT_GARDEN_QUEST))
       fail('JOURNEY_QUEST_ALREADY_PASSED');
     }
    if(questId===SPIRIT_FARMING_PARASITE_JOURNEY_ID){
     const preparation=ledger.records[SPIRIT_FARMING_PARASITE_PREPARATION_ID];
     if(!preparation||preparation.completedRevision===null||preparation.claimedRevision===null)
      fail('QI_PARASITE_PREPARATION_REQUIRED');
     if(state.qiParasiteCase||state.questResolution?.records.some(r=>r.questId===SPIRIT_FARMING_PARASITE_QUEST))
      fail('JOURNEY_QUEST_ALREADY_PASSED');
    }
    if(questId===DRINKING_CHALLENGE_JOURNEY_ID){
     const preparation=ledger.records[DRINKING_CHALLENGE_PREPARATION_ID];
     if(!preparation||preparation.completedRevision===null||preparation.claimedRevision===null)
      fail('DRINKING_CHALLENGE_PREPARATION_REQUIRED');
     if(state.drinkingChallenge)fail('JOURNEY_QUEST_ALREADY_PASSED');
    }
 }else{
  if(!row)fail('JOURNEY_QUEST_NOT_ACCEPTED');
  if(row.completedRevision===null)fail('JOURNEY_QUEST_OBJECTIVES_REQUIRED');
  if(row.claimedRevision!==null)fail('JOURNEY_QUEST_ALREADY_CLAIMED');
 }
 return {kind:command.kind,questId,revision,tick:safeAdd(state.logicalTick,1)};
}
/** Gate data is revalidated and never installed by reference.
 * @param {JourneyQuestState} draft @param {JourneyQuestCommand} command @param {JourneyQuestGate} gate */
export function applyJourneyQuest(draft,command,gate){
 const verified=previewJourneyQuest(draft,command);
 if(!gate||canonical(gate)!==canonical(verified))fail('JOURNEY_QUEST_GATE_INVALID');
 if(verified.questId===null){
  draft.journeyQuests={format:JOURNEY_QUEST_FORMAT,policy:JOURNEY_QUEST_POLICY,sourceHash:SOURCE_SHA256,mapHash:AREA_RULES_SHA256,enabledRevision:verified.revision,enabledTick:verified.tick,records:{}};
  return 'Enabled evidence-based journey chapters; preparation chapters retain their authored story as unresolved';
 }
 const ledger=draft.journeyQuests;if(!ledger)fail('JOURNEY_QUESTS_NOT_ENABLED');
 const id=verified.questId,def=JOURNEY_QUESTS[id];
 if(command.kind==='JOURNEY_QUEST_ACCEPT'){
  const record={acceptedRevision:verified.revision,acceptedTick:verified.tick,evidence:[],completedRevision:null,completedTick:null,claimedRevision:null,claimedTick:null,
   ...(id==='alchemy-tower-trial'?{alchemyTrialBaseline:{gathered:draft.productionEconomy?.gathered??0}}:{})};
  draft.journeyQuests={...ledger,records:{...ledger.records,[id]:record}};
  draft.logicalTick=verified.tick;return `Accepted journey chapter: ${def.label}; only subsequent mechanical actions count`;
 }
 const row=ledger.records[id];
 draft.journeyQuests={...ledger,records:{...ledger.records,[id]:{...row,evidence:row.evidence.map(e=>({...e})),claimedRevision:verified.revision,claimedTick:verified.tick}}};
 draft.logicalTick=verified.tick;
 return `Filed completion receipt: ${def.label}; ${def.scope==='preparation'?'preparation complete, authored story remains unresolved':'verified mechanical chapter complete'}; no duplicate item, currency or XP grant`;
}
/** @param {JourneyQuestState} before @param {JourneyQuestState} after @param {JourneyQuestCommand} command @param {JourneyObjective} objective @param {JourneyEvidence[]} [priorEvidence=[]] @param {string} [journeyId] */
function matches(before,after,command,objective,priorEvidence=[],journeyId=''){
  if(!kindsFor(objective).includes(command.kind)||command.actorId!=='pc_001'||after.logicalTick-before.logicalTick<minimumTicks(command.kind))return false;
  const name=objective.name??'';
  if(objective.type==='beast-first-hunt-tracking'){
   const accepted=before.journeyQuests?.records[BEAST_FIRST_HUNT_QUEST_ID]?.acceptedRevision,
    track=after.npcCombat?.beastFirstHunt?.track,pc=after.actors.pc_001;
   return command.kind==='BEAST_FIRST_HUNT_TRACK'&&accepted!==undefined&&
    after.npcCombat?.beastFirstHunt?.journeyAcceptedRevision===accepted&&
    track?.revision===before.revision+1&&track.tick===after.logicalTick&&
    track.fromTick===before.logicalTick&&track.locationId===pc.locationId&&
    track.areaId===pc.areaId&&track.arenaId===BEAST_FIRST_HUNT_ARENA&&
    track.targetId===BEAST_FIRST_HUNT_TARGET_ID;
  }
  if(objective.type==='beast-first-hunt-pairing'){
    const accepted=before.journeyQuests?.records[BEAST_FIRST_HUNT_QUEST_ID]?.acceptedRevision,
     group=before.npcCombat?.party?.encounter,hunt=after.npcCombat?.beastFirstHunt,
    attempt=hunt?.attempts.at(-1),terminal=attempt?.terminal,trust=attempt?.trust;
   return !!accepted&&hunt?.journeyAcceptedRevision===accepted&&!!group&&
    group.status==='active'&&group.enemyIds.length===1&&group.enemyIds[0]===BEAST_FIRST_HUNT_TARGET_ID&&
    group.companionId===hunt.track.companionId&&attempt?.startedRevision===group.startedRevision&&
    !!terminal&&!!trust&&terminal.revision===before.revision+1&&terminal.tick===after.logicalTick&&
     terminal.outcome==='kill'&&terminal.groupStatus==='victory'&&terminal.playerAlive&&terminal.companionAlive&&
     trust.revision===terminal.revision&&trust.tick===terminal.tick&&trust.companionId===group.companionId;
  }
   if(objective.type==='void-walker-refuge-briefing'){
    const row=before.journeyQuests?.records[VOID_WALKER_BRIEFING_ID],
     contact=before.npcMemory?.contacts?.[VOID_WALKER_BRIEFING_NPC],
    receipt=voidWalkerBriefingOf(after)?.receipt;
   return command.kind==='VOID_WALKER_REFUGE_BRIEFING'&&!!row&&row.evidence.length===0&&
    row.acceptedRevision<before.revision+1&&!!contact&&contact.lastSeenTick>row.acceptedTick&&
    receipt?.revision===before.revision+1&&receipt.tick===after.logicalTick&&
    receipt.fromTick===before.logicalTick&&receipt.journeyAcceptedRevision===row.acceptedRevision&&
    receipt.contactTick===contact.lastSeenTick&&receipt.npc===VOID_WALKER_BRIEFING_NPC&&
     receipt.locationId===VOID_WALKER_BRIEFING_LOCATION&&receipt.factsId===VOID_WALKER_BRIEFING_FACTS;
   }
    if(objective.type==='fortune-teller-reading'){
    const row=before.journeyQuests?.records[FORTUNE_TELLER_READING_ID],
     contact=before.npcMemory?.contacts?.[FORTUNE_TELLER_READING_NPC],
     receipt=fortuneTellerReadingOf(after)?.receipt;
    return command.kind==='FORTUNE_TELLER_READING'&&!!row&&row.evidence.length===0&&
     row.acceptedRevision<before.revision+1&&!!contact&&contact.lastSeenTick>row.acceptedTick&&
     receipt?.revision===before.revision+1&&receipt.tick===after.logicalTick&&
     receipt.fromTick===before.logicalTick&&receipt.journeyAcceptedRevision===row.acceptedRevision&&
     receipt.contactTick===contact.lastSeenTick&&receipt.npc===FORTUNE_TELLER_READING_NPC&&
     receipt.locationId===FORTUNE_TELLER_READING_LOCATION&&receipt.areaId===FORTUNE_TELLER_READING_AREA&&
      receipt.amount===FORTUNE_TELLER_READING_FEE&&receipt.factsId===FORTUNE_TELLER_READING_FACTS;
    }
    if(objective.type==='fortune-teller-choice'){
     const row=before.journeyQuests?.records[FORTUNE_TELLER_READING_ID],
      reading=fortuneTellerReadingOf(before)?.receipt,
      receipt=fortuneTellerProphecyChoiceOf(after)?.receipt;
     return command.kind==='FORTUNE_TELLER_PROPHECY_CHOOSE'&&!!row&&row.evidence.length===1&&
      row.acceptedRevision<before.revision+1&&!!reading&&
      row.evidence[0]?.objectiveId==='ask_jina_for_a_reading'&&
      row.evidence[0]?.revision===reading.revision&&row.evidence[0]?.tick===reading.tick&&
      receipt?.revision===before.revision+1&&receipt.tick===after.logicalTick&&
      receipt.fromTick===before.logicalTick&&receipt.journeyAcceptedRevision===row.acceptedRevision&&
      receipt.readingRevision===reading.revision&&receipt.readingTick===reading.tick&&
      FORTUNE_TELLER_PROPHECY_CHOICES.includes(receipt.choice)&&
      receipt.factsId===FORTUNE_TELLER_PROPHECY_FACTS;
    }
  if(objective.type==='contact')return command.payload.name===name&&(command.kind==='MEET_NPC'
  ?after.npcMemory?.contacts?.[name]?.lastSeenTick===after.logicalTick&&(before.npcMemory?.contacts?.[name]?.lastSeenTick??-1)<after.logicalTick
  :after.socialEvidence?.contacts?.[name]?.lastTick===after.logicalTick&&(before.socialEvidence?.contacts?.[name]?.lastTick??-1)<after.logicalTick);
 if(objective.type==='survey'){
  const pc=after.actors.pc_001,key=JSON.stringify([objective.location,objective.area]),field=command.kind==='WORLD_EXPEDITION_SURVEY'?'worldExploration':'exploration',a=before[field]?.surveys?.[key],b=after[field]?.surveys?.[key];
  return pc.locationId===objective.location&&pc.areaId===objective.area&&!!b&&b.count===(a?.count??0)+1&&b.lastRevision===before.revision+1&&b.lastTick===after.logicalTick;
  }
  if(objective.type==='world-arrival'){
   const accepted=before.journeyQuests?.records[journeyId]?.acceptedRevision;
  const destination=objective.location??'',prior=before.worldExploration?.visited[destination],visited=after.worldExploration?.visited[destination],trip=after.worldExploration?.lastTrip;
  return command.kind==='WORLD_EXPEDITION_TRAVEL'&&!!before.worldExploration&&accepted!==undefined&&
   accepted<before.revision+1&&command.payload.toLocation===destination&&
   after.worldExploration?.trips===before.worldExploration.trips+1&&visited?.visits===(prior?.visits??0)+1&&
   visited.lastTick===after.logicalTick&&
    trip?.revision===before.revision+1&&trip.from===before.actors.pc_001.locationId&&
    (objective.fromLocation===undefined||trip.from===objective.fromLocation)&&trip.to===destination&&
    trip.departureTick===before.logicalTick&&trip.arrivalTick===after.logicalTick&&after.actors.pc_001.locationId===destination;
  }
  if(objective.type==='area-route'){
   const from=before.actors.pc_001,to=after.actors.pc_001;
   return command.kind==='MOVE_AREA'&&command.payload.toArea===objective.toArea&&
    from.locationId===objective.location&&from.areaId===objective.fromArea&&
    to.locationId===objective.location&&to.areaId===objective.toArea&&
    areaRouteExists(objective.location??'',objective.fromArea??'',objective.toArea??'');
  }
  if(objective.type==='cultivation-breakthrough'){
   const preparationEvidence=priorEvidence.find(e=>e.objectiveId==='prepare_for_compression'),
    preparation=coreFormationPreparationOf(before)?.receipt;
   return command.kind==='CULTIVATION_ADVANCE'&&
    before.actors.pc_001.locationId===objective.location&&after.actors.pc_001.locationId===objective.location&&
    before.actors.pc_001.realmId==='Foundation Establishment'&&after.actors.pc_001.realmId==='Core Formation'&&
    before.sourceCultivation?.step===3&&after.sourceCultivation?.step===4&&
    after.sourceCultivation.lastAdvanceTick===after.logicalTick&&
    preparationEvidence?.kind==='CORE_FORMATION_PREPARE'&&
    preparation?.revision===preparationEvidence.revision&&preparation.tick===preparationEvidence.tick;
  }
   if(objective.type==='higher-cultivation-breakthrough'){
    const accepted=before.journeyQuests?.records[EARTH_REALM_TRIAL_ID]?.acceptedRevision,
     prior=higherCultivationOf(before),higher=higherCultivationOf(after),attempt=higher?.lastAttempt;
    return command.kind==='HIGHER_CULTIVATION_ADVANCE'&&accepted!==undefined&&accepted<before.revision+1&&
     before.actors.pc_001.realmId==='Dao Seeking'&&after.actors.pc_001.realmId==='Earth Immortal'&&
     prior?.step===0&&higher?.step===1&&attempt?.revision===before.revision+1&&attempt.tick===after.logicalTick&&
     attempt.fromStep===0&&attempt.toStep===1&&attempt.result==='success';
   }
  if(objective.type==='core-formation-preparation'){
   const accepted=before.journeyQuests?.records[CORE_FORMATION_PREPARATION_ID]?.acceptedRevision,
    preparation=coreFormationPreparationOf(after),receipt=preparation?.receipt;
   return command.kind==='CORE_FORMATION_PREPARE'&&!coreFormationPreparationOf(before)&&accepted!==undefined&&
    accepted<before.revision+1&&preparation?.journeyAcceptedRevision===accepted&&
    receipt?.journeyAcceptedRevision===accepted&&receipt.revision===before.revision+1&&
    receipt.tick===after.logicalTick&&receipt.locationId===CORE_FORMATION_PREPARATION_LOCATION&&
    receipt.cultivationFormat===after.sourceCultivation?.format&&receipt.cultivationStep===3&&
    receipt.realm==='Foundation Establishment';
  }
    if(objective.type==='nascent-soul-core-preparation'){
    const accepted=before.journeyQuests?.records[NASCENT_SOUL_CORE_PREPARATION_ID]?.acceptedRevision,
     preparation=after.nascentSoulPreparation,receipt=preparation?.receipt;
    return command.kind==='NASCENT_SOUL_CORE_PREPARE'&&!before.nascentSoulPreparation&&accepted!==undefined&&
     accepted<before.revision+1&&preparation?.journeyAcceptedRevision===accepted&&
     receipt?.journeyAcceptedRevision===accepted&&receipt.revision===before.revision+1&&
     receipt.tick===after.logicalTick&&receipt.locationId===NASCENT_SOUL_CORE_PREPARATION_LOCATION&&
     receipt.cultivationFormat===after.sourceCultivation?.format&&receipt.cultivationStep===7&&
     receipt.realm==='Core Formation';
   }
  if(objective.type==='lesson-study'){
   const accepted=before.journeyQuests?.records[journeyId]?.acceptedRevision;
   return command.kind==='FIRST_LESSON_STUDY'&&accepted!==undefined&&accepted<before.revision+1&&
    before.firstLesson?.lessonRevision===null&&after.firstLesson?.lessonRevision===before.revision+1&&
    after.firstLesson.lessonTick===after.logicalTick;
  }
  if(objective.type==='training'){
   const a=before.sourceSystems?.training?.[name],b=after.sourceSystems?.training?.[name];
   return command.payload.name===name&&!!b&&b.sessions===(a?.sessions??0)+1&&b.lastTick===after.logicalTick;
  }
  if(objective.type==='foundation-attempt'){
   const accepted=before.journeyQuests?.records['foundation-breakthrough-preparation']?.acceptedRevision;
   const prior=before.canonicalQuest,sourceQuest=after.canonicalQuest;
   return command.kind==='BREAKTHROUGH'&&!!accepted&&!!prior&&prior.acceptedRevision<accepted&&
    prior.firstAttemptRevision===null&&sourceQuest?.firstAttemptRevision===before.revision+1&&
    sourceQuest.firstAttemptTick===after.logicalTick;
  }
  if(objective.type==='first-harvest-soil-test'){
   const soil=after.firstHarvest?.soilTest;
   return command.kind==='FIRST_HARVEST_SOIL_TEST'&&soil?.revision===before.revision+1&&soil.tick===after.logicalTick;
  }
  if(objective.type==='first-harvest-crop-cycle'){
   const crop=after.firstHarvest?.harvest;
   return command.kind==='FIRST_HARVEST_CUT'&&crop?.outcome==='viable'&&crop.revision===before.revision+1&&crop.tick===after.logicalTick;
  }
  if(objective.type==='first-ferment-preparation'){
   const accepted=before.journeyQuests?.records[FIRST_FERMENT_JOURNEY_ID]?.acceptedRevision,ferment=after.firstFerment;
   return command.kind==='FIRST_FERMENT_PREPARE'&&!before.firstFerment&&accepted!==undefined&&
    ferment?.journeyAcceptedRevision===accepted&&ferment.prepared.revision===before.revision+1&&
    ferment.prepared.tick===after.logicalTick&&ferment.prepared.grain===command.payload.grain;
  }
  if(objective.type==='first-ferment-presentation'){
   const prior=before.firstFerment,ferment=after.firstFerment;
   return command.kind==='FIRST_FERMENT_PRESENT'&&!!prior?.bottled&&!prior.presented&&
    ferment?.bottled?.revision===prior.bottled.revision&&ferment.presented?.revision===before.revision+1&&
    ferment.presented.tick===after.logicalTick;
  }
   if(objective.type==='spirit-garden-soil-survey'){
    const accepted=before.journeyQuests?.records[SPIRIT_GARDEN_JOURNEY_ID]?.acceptedRevision,survey=after.spiritGardenSurvey?.survey;
    return command.kind==='SPIRIT_GARDEN_SOIL_TEST'&&!before.spiritGardenSurvey&&accepted!==undefined&&
     after.spiritGardenSurvey?.journeyAcceptedRevision===accepted&&survey?.revision===before.revision+1&&
     survey.tick===after.logicalTick&&survey.diagnosis==='depleted';
   }
    if(objective.type==='spirit-garden-growth'){
     const accepted=before.journeyQuests?.records[SPIRIT_GARDEN_GROWTH_JOURNEY_ID]?.acceptedRevision,
      established=after.spiritGardenGrowth?.established;
     return command.kind==='SPIRIT_GARDEN_ESTABLISH'&&accepted!==undefined&&
      after.spiritGardenGrowth?.journeyAcceptedRevision===accepted&&
      established?.revision===before.revision+1&&established.tick===after.logicalTick&&established.outcome==='established';
    }
  if(objective.type==='qi-parasite-probe'){
   const accepted=before.journeyQuests?.records[SPIRIT_FARMING_PARASITE_JOURNEY_ID]?.acceptedRevision,
    parasite=after.qiParasiteCase;
   return command.kind==='SPIRIT_FARMING_PARASITE_PROBE'&&!before.qiParasiteCase&&accepted!==undefined&&
    parasite?.journeyAcceptedRevision===accepted&&parasite.probe.revision===before.revision+1&&
    parasite.probe.tick===after.logicalTick;
  }
  if(objective.type==='qi-parasite-disposition'){
   const parasite=after.qiParasiteCase;
   return command.kind==='SPIRIT_FARMING_PARASITE_DECIDE'&&
    before.qiParasiteCase?.probe?.revision!==undefined&&before.qiParasiteCase.disposition===null&&
    parasite?.disposition?.revision===before.revision+1&&parasite.disposition.tick===after.logicalTick&&
    parasite.disposition.choice===command.payload.choice;
  }
 if(objective.type==='gather')return !!before.productionEconomy&&!!after.productionEconomy&&after.productionEconomy.gathered===before.productionEconomy.gathered+1;
 if(objective.type==='craft')return !!before.productionEconomy&&!!after.productionEconomy&&after.productionEconomy.crafted===before.productionEconomy.crafted+1;
   if(objective.type==='lesson')return command.kind==='FIRST_LESSON_COMPLETE'&&before.firstLesson?.completedRevision===null&&
    after.firstLesson?.completedRevision===before.revision+1&&after.firstLesson.completedTick===after.logicalTick;
  if(objective.type==='seclusion-entry'){
   const session=after.rpgProgression?.seclusion,location=session?.locationId;
   return command.kind==='SECLUSION_ENTER'&&!!session&&!!location&&Object.hasOwn(RPG_SECLUSION_AREAS,location)&&session.areaId===RPG_SECLUSION_AREAS[location]&&
    session.enteredRevision===before.revision+1&&session.enteredTick===after.logicalTick;
  }
  if(objective.type==='seclusion'){
   const session=before.rpgProgression?.seclusion,exit=after.rpgProgression?.lastSeclusion,location=session?.locationId;
    const cave=priorEvidence.find(e=>e.kind==='SECLUSION_ENTER')?.locationId;
   return command.kind==='SECLUSION_EMERGE'&&!!session&&!!location&&location===cave&&Object.hasOwn(RPG_SECLUSION_AREAS,location)&&session.areaId===RPG_SECLUSION_AREAS[location]&&after.actors.pc_001.alive&&
    (before.rpgProgression?.meditationDepth??0)>=(objective.minimumDepth??1)&&session.deepestStep>=(objective.minimumDepth??1)&&
    exit?.revision===before.revision+1&&exit.tick===after.logicalTick&&exit.depth>=(objective.minimumDepth??1)&&exit.result==='emerged';
  }
  if(objective.type==='deployment-drill')return command.kind==='FIRST_DEPLOYMENT_DRILL'&&!before.firstDeployment?.drillCompleted&&
   after.firstDeployment?.drillCompleted?.revision===before.revision+1&&after.firstDeployment.drillCompleted.tick===after.logicalTick;
  if(objective.type==='deployment-event')return command.kind==='FIRST_DEPLOYMENT_JUDGMENT'&&
   after.firstDeployment?.run?.terminal?.revision===before.revision+1&&after.firstDeployment.run.terminal.tick===after.logicalTick&&
   after.firstDeployment.run.terminal.eventId==='nq_first_deployment'&&after.firstDeployment.run.terminal.survived;
  if(objective.type==='fading-soil-study')return command.kind==='FADING_SOIL_STUDY'&&
   after.fadingSoil?.study?.revision===before.revision+1&&after.fadingSoil.study.tick===after.logicalTick;
  if(objective.type==='fading-soil-response')return command.kind==='FADING_SOIL_RESPONSE'&&
   after.fadingSoil?.response?.revision===before.revision+1&&after.fadingSoil.response.tick===after.logicalTick;
  if(objective.type==='blight-inspection'){
   const beforeBlight=before.questResolution?.records.find(r=>r.questId===BLIGHT_QUEST),blight=after.questResolution?.records.find(r=>r.questId===BLIGHT_QUEST);
   return command.kind==='QUEST_BLIGHT_INSPECT'&&!beforeBlight&&blight?.objectives.length===1&&
    blight.objectives[0]?.objectiveId===objective.id&&blight.objectives[0].kind==='field-inspection'&&
    blight.objectives[0].revision===before.revision+1&&blight.objectives[0].tick===after.logicalTick&&blight.trial?.policy===BLIGHT_POLICY;
  }
  if(objective.type==='blight-trial-verification'){
   const beforeBlight=before.questResolution?.records.find(r=>r.questId===BLIGHT_QUEST),blight=after.questResolution?.records.find(r=>r.questId===BLIGHT_QUEST);
   return command.kind==='QUEST_BLIGHT_VERIFY'&&beforeBlight?.objectives.length===1&&beforeBlight.trial?.policy===BLIGHT_POLICY&&
    !!beforeBlight.trial.intervention&&!beforeBlight.trial.verified&&blight?.trial?.policy===BLIGHT_POLICY&&
    blight.trial.intervention?.revision===beforeBlight.trial.intervention.revision&&
    blight.trial.verified?.revision===before.revision+1&&blight.trial.verified.tick===after.logicalTick;
  }
  if(objective.type==='first-wave-hold'){
   const beforeRun=before.firstWave?.run,run=after.firstWave?.run,stamp=run?.cleanup??run?.rounds.at(-1);
   return ['FIRST_WAVE_DEFEND','FIRST_WAVE_EVACUATE'].includes(command.kind)&&!firstWaveHeld(beforeRun)&&firstWaveHeld(run)&&
    (command.kind==='FIRST_WAVE_EVACUATE')===!!run?.cleanup&&stamp?.revision===before.revision+1&&stamp.tick===after.logicalTick;
  }
  if(objective.type==='first-wave-proof'){
   const beforeRun=before.firstWave?.run,run=after.firstWave?.run,witness=run?.witness,terminal=run?.terminal;
   return command.kind==='FIRST_WAVE_REPORT'&&!beforeRun?.witness&&witness?.eventId===FIRST_WAVE.eventId&&
    canonical(witness.objectives)===canonical(FIRST_WAVE.objectives)&&witness.revision===before.revision+1&&witness.tick===after.logicalTick&&
    terminal?.phase==='completed'&&terminal.revision===witness.revision&&terminal.tick===witness.tick;
  }
  if(objective.type==='vein-reach'){
   const beforeRun=before.cleansing?.run,run=after.cleansing?.run,reach=run?.reach;
   return command.kind==='CLEANSING_REACH'&&!!beforeRun&&!beforeRun.reach&&reach?.revision===before.revision+1&&reach.tick===after.logicalTick;
  }
  if(objective.type==='vein-resolution'){
   const beforeRun=before.cleansing?.run,run=after.cleansing?.run,receipt=run?.receipt,terminal=run?.terminal;
   return (command.kind==='CLEANSING_HEAL'||command.kind==='CLEANSING_STRIKE')&&!beforeRun?.receipt&&
    receipt?.eventId===CLEANSING.eventId&&canonical(receipt.objectives)===canonical(CLEANSING.objectives)&&
    receipt.revision===before.revision+1&&receipt.tick===after.logicalTick&&terminal?.phase==='completed'&&
    terminal.revision===receipt.revision&&terminal.tick===receipt.tick;
  }
  if(objective.type==='corrupted-den-report'){
   const beforeRun=before.corruptedDen?.run,run=after.corruptedDen?.run,receipt=run?.receipt,terminal=run?.terminal;
   return command.kind==='DEN_REPORT'&&!beforeRun?.receipt&&receipt?.eventId===CORRUPTED_DEN.eventId&&
    receipt.objectiveId===CORRUPTED_DEN.objectives[0]&&receipt.revision===before.revision+1&&receipt.tick===after.logicalTick&&
    terminal?.phase==='completed'&&terminal.revision===receipt.revision&&terminal.tick===receipt.tick;
  }
  if(objective.type==='alpha-hearing'){
   const beforeEncounter=before.alphaPlea?.encounter,encounter=after.alphaPlea?.encounter,speech=encounter?.speech[0];
   return command.kind==='ALPHA_HEAR'&&beforeEncounter?.truce?.response==='accepted'&&beforeEncounter.speech.length===0&&
    speech?.speaker==='alpha'&&speech.revision===before.revision+1&&speech.tick===after.logicalTick;
  }
  if(objective.type==='alpha-plan'){
   const beforeEncounter=before.alphaPlea?.encounter,encounter=after.alphaPlea?.encounter,receipt=encounter?.receipt,terminal=encounter?.terminal;
   const heard=priorEvidence.find(e=>e.objectiveId==='hear_the_alpha');
   return command.kind==='ALPHA_PLAN'&&!beforeEncounter?.receipt&&receipt?.eventId===ALPHA_PLEA.eventId&&
    canonical(receipt.objectives)===canonical(ALPHA_PLEA.objectives)&&receipt.communicationRevisions?.[0]===heard?.revision&&
    receipt.revision===before.revision+1&&receipt.tick===after.logicalTick&&terminal?.phase==='completed'&&
    terminal.revision===receipt.revision&&terminal.tick===receipt.tick;
  }
  if(objective.type==='beast-hall-approach'){
   const accepted=before.journeyQuests?.records['beast-hall-initiation']?.acceptedRevision;
   const old=before.eventProgression?.records.find(r=>r.eventId===BEAST_HALL_INITIATION.eventId);
   const event=after.eventProgression?.records.find(r=>r.eventId===BEAST_HALL_INITIATION.eventId);
   const attempt=event?.trial?.attempts.at(-1);
   return command.kind==='CANON_PROGRESSION_WANDER'&&!!accepted&&old?.phase==='active'&&!!old.trial&&
    old.trial.attempts.length+1===(event?.trial?.attempts.length??0)&&event?.phase==='active'&&
    (event.accepted?.revision??0)>accepted&&(event.trial?.start.revision??0)>accepted&&
    attempt?.result==='approach'&&attempt.revision===before.revision+1&&attempt.tick===after.logicalTick;
  }
  if(objective.type==='beast-hall-bond'){
   const accepted=before.journeyQuests?.records['beast-hall-initiation']?.acceptedRevision;
   const approach=priorEvidence.find(e=>e.objectiveId==='wander_the_forest');
   const old=before.eventProgression?.records.find(r=>r.eventId===BEAST_HALL_INITIATION.eventId);
   const event=after.eventProgression?.records.find(r=>r.eventId===BEAST_HALL_INITIATION.eventId);
   const attempt=event?.trial?.attempts.at(-1);
   return command.kind==='CANON_PROGRESSION_RESPOND'&&command.payload.choice==='bond'&&!!accepted&&
    !!approach&&approach.revision<before.revision+1&&old?.phase==='active'&&event?.phase==='completed'&&
    (event.accepted?.revision??0)>accepted&&(event.trial?.start.revision??0)>accepted&&
    event.terminal?.reason==='bonded'&&event.terminal.revision===before.revision+1&&
    event.terminal.tick===after.logicalTick&&attempt?.result==='approach'&&
    attempt.response?.choice==='bond'&&attempt.response.revision===before.revision+1&&
     attempt.response.tick===after.logicalTick&&attempt.npcId===event.terminal.npcId;
  }
  if(objective.type==='beast-bond-qi-drills'){
   const accepted=before.journeyQuests?.records[BEAST_BOND_QI_QUEST_ID],
    contact=priorEvidence.find(e=>e.objectiveId==='meet_iron_bear_khen'),
    old=before.beastBondQiDrills,next=after.beastBondQiDrills,
    session=next?.sessions.at(-1);
   return command.kind==='BEAST_BOND_QI_DRILL'&&!!accepted&&accepted.completedRevision===null&&
    accepted.claimedRevision===null&&!!contact&&contact.kind==='MEET_NPC'&&
    next?.journeyAcceptedRevision===accepted.acceptedRevision&&
    next.mentorContactRevision===contact.revision&&
    next.sessions.length===(old?.sessions.length??0)+1&&
    session?.revision===before.revision+1&&session.tick===after.logicalTick&&
    session.synchronizationStep===next.sessions.length;
  }
  if(objective.type==='permafrost-exploration'){
   const beforeRecord=before.questResolution?.records.find(r=>r.questId===PERMAFROST_QUEST),record=after.questResolution?.records.find(r=>r.questId===PERMAFROST_QUEST),opening=record?.expedition?.opening;
   return command.kind==='QUEST_EXPEDITION_OPEN'&&!beforeRecord&&opening?.eventId===PERMAFROST.events[0]&&
    opening.revision===before.revision+1&&opening.tick===after.logicalTick&&record?.objectives.length===1&&
    record.objectives[0]?.objectiveId===objective.id&&record.objectives[0].kind==='expedition-phase';
  }
  if(objective.type==='permafrost-deep'){
   const beforeRecord=before.questResolution?.records.find(r=>r.questId===PERMAFROST_QUEST),record=after.questResolution?.records.find(r=>r.questId===PERMAFROST_QUEST),opening=beforeRecord?.expedition?.opening,deep=record?.expedition?.deep;
   return command.kind==='QUEST_EXPEDITION_PRESS'&&!!opening&&!beforeRecord?.expedition?.deep&&!beforeRecord?.expedition?.terminal&&
    deep?.eventId===PERMAFROST.events[1]&&deep.revision===before.revision+1&&deep.tick===after.logicalTick&&
    record?.objectives.length===2&&record.objectives[1]?.objectiveId===objective.id&&record.objectives[1].kind==='expedition-phase';
  }
  if(objective.type==='permafrost-escape'){
   const beforeRecord=before.questResolution?.records.find(r=>r.questId===PERMAFROST_QUEST),record=after.questResolution?.records.find(r=>r.questId===PERMAFROST_QUEST),terminal=record?.expedition?.terminal;
   return command.kind==='WORLD_EXPEDITION_TRAVEL'&&!!beforeRecord?.expedition?.deep&&!beforeRecord.expedition.terminal&&
    terminal?.outcome==='escaped'&&terminal.eventId===PERMAFROST.events[2]&&terminal.to===command.payload.toLocation&&
    terminal.revision===before.revision+1&&terminal.tick===after.logicalTick&&record?.objectives.length===3&&
    record.objectives[2]?.objectiveId===objective.id&&record.objectives[2].kind==='expedition-phase';
  }
  if(objective.type==='pagoda-ward-inspection'){
   const accepted=before.journeyQuests?.records['pagoda-ward-inspection']?.acceptedRevision;
   const beforeRecord=before.questResolution?.records.find(r=>r.questId===WARD_QUEST),record=after.questResolution?.records.find(r=>r.questId===WARD_QUEST);
   const consultation=after.localQuestWork?.receipts.find(r=>r.task==='ward-consult'),inspection=after.localQuestWork?.receipts.find(r=>r.task==='ward-inspect');
   const objectiveReceipt=record?.objectives[0];
   return command.kind==='QUEST_LOCAL_WORK'&&command.payload.task==='ward-inspect'&&!beforeRecord&&!!accepted&&
    !!consultation&&consultation.revision>accepted&&consultation.revision<before.revision+1&&
    inspection?.revision===before.revision+1&&inspection.tick===after.logicalTick&&
    objectiveReceipt?.objectiveId===objective.id&&objectiveReceipt.kind==='ward-inspected'&&
    objectiveReceipt.revision===inspection.revision&&objectiveReceipt.tick===inspection.tick;
  }
  if(objective.type==='alchemy-trial-preparation'){
   const accepted=before.journeyQuests?.records['alchemy-tower-trial']?.acceptedRevision,trial=alchemyTrialState(after);
   return command.kind==='TOWER_ALCHEMY_PREPARE'&&!alchemyTrialState(before)&&!!accepted&&
    trial?.questAcceptedRevision===accepted&&trial.prepared.revision===before.revision+1&&trial.prepared.tick===after.logicalTick&&
    trial.prepared.locationId===ALCHEMY_TRIAL_LOCATION&&trial.prepared.areaId===ALCHEMY_TRIAL_AREA;
  }
   if(objective.type==='alchemy-trial-refinement'){
    const beforeTrial=alchemyTrialState(before),trial=alchemyTrialState(after),receipt=trial?.receipt;
    return command.kind==='TOWER_ALCHEMY_ATTEMPT'&&!beforeTrial?.receipt&&!!receipt&&trial?.terminal?.phase==='success'&&
     receipt.revision===before.revision+1&&receipt.tick===after.logicalTick&&receipt.product===ALCHEMY_TRIAL_PRODUCT;
   }
    if(objective.type==='pill-tower-initiation-refinement'){
     const accepted=before.journeyQuests?.records['pill-tower-initiation-refinement']?.acceptedRevision;
     const trial=after.pillTowerInitiation,receipt=trial?.receipt;
     return command.kind==='TOWER_PILL_INITIATION_REFINE'&&accepted!==undefined&&accepted<before.revision+1&&
      trial?.journeyAcceptedRevision===accepted&&!!receipt&&receipt.revision===before.revision+1&&
      receipt.tick===after.logicalTick&&receipt.product===PILL_TOWER_INITIATION_PRODUCT;
    }
     if(objective.type==='pill-tower-spirit-grade-attempt'){
      const accepted=before.journeyQuests?.records['pill-tower-initiation-refinement']?.acceptedRevision;
      const previous=before.pillTowerInitiation,trial=after.pillTowerInitiation,attempt=trial?.spiritGradeAttempt;
      return command.kind==='TOWER_PILL_INITIATION_SPIRIT_GRADE_ATTEMPT'&&accepted!==undefined&&
       previous?.journeyAcceptedRevision===accepted&&!!previous.receipt&&!previous.spiritGradeAttempt&&
       !!attempt&&attempt.revision===before.revision+1&&attempt.tick===after.logicalTick&&
       ['failed','spirit-grade'].includes(attempt.result);
     }
     if(objective.type==='pill-tower-interview-answer'){
      const accepted=before.journeyQuests?.records['pill-tower-initiation-refinement']?.acceptedRevision;
      const previous=before.pillTowerInitiation,trial=after.pillTowerInitiation,interview=trial?.interview;
      return command.kind==='TOWER_PILL_INITIATION_ANSWER'&&accepted!==undefined&&
       previous?.journeyAcceptedRevision===accepted&&!!previous.spiritGradeAttempt&&!previous.interview&&
       !!interview&&interview.revision===before.revision+1&&interview.tick===after.logicalTick&&
       interview.answer===command.payload.answer&&['accepted','rejected'].includes(interview.judgment);
     }
     if(objective.type==='drinking-challenge-first-two'){
      const accepted=before.journeyQuests?.records[DRINKING_CHALLENGE_JOURNEY_ID]?.acceptedRevision,
       previous=before.drinkingChallenge,trial=after.drinkingChallenge,rounds=trial?.rounds;
      return command.kind==='TAVERN_DRINKING_FIRST_ROUND'&&accepted!==undefined&&
       trial?.journeyAcceptedRevision===accepted&&trial.preparationClaimedRevision===
        before.journeyQuests?.records[DRINKING_CHALLENGE_PREPARATION_ID]?.claimedRevision&&
       (previous?.rounds.length??0)<2&&rounds?.length===2&&rounds.every(round=>round.result==='won')&&
       rounds[1].revision===before.revision+1&&rounds[1].tick===after.logicalTick;
     }
     if(objective.type==='drinking-challenge-final'){
      const accepted=before.journeyQuests?.records[DRINKING_CHALLENGE_JOURNEY_ID]?.acceptedRevision,
       previous=before.drinkingChallenge,trial=after.drinkingChallenge,final=trial?.final;
      return command.kind==='TAVERN_DRINKING_FINAL_ROUND'&&accepted!==undefined&&
       previous?.journeyAcceptedRevision===accepted&&previous.rounds.length===2&&
       previous.rounds.every(round=>round.result==='won')&&!previous.final&&!!final&&
       final.revision===before.revision+1&&final.tick===after.logicalTick&&
       ['won','lost'].includes(final.result);
     }
  if(objective.type==='mineral-hearing'){
   const mineral=after.questResolution?.records.find(r=>r.questId===MINERAL_QUEST);
   return command.kind==='QUEST_MINERAL_HEAR'&&mineral?.objectives[0]?.objectiveId==='hear_gwang_dol'&&
    mineral?.objectives[0]?.kind==='miner-consultation'&&mineral?.objectives[0]?.revision===before.revision+1&&
    mineral?.objectives[0]?.tick===after.logicalTick&&mineral?.mineral?.policy===MINERAL_POLICY;
  }
  if(objective.type==='mineral-decision'){
   const beforeMineral=before.questResolution?.records.find(r=>r.questId===MINERAL_QUEST),mineral=after.questResolution?.records.find(r=>r.questId===MINERAL_QUEST);
   return command.kind==='QUEST_MINERAL_DECIDE'&&beforeMineral?.objectives.length===1&&
    mineral?.objectives[1]?.objectiveId==='decide_the_stones'&&mineral?.objectives[1]?.kind==='mineral-decision'&&
    mineral?.objectives[1]?.revision===before.revision+1&&mineral?.objectives[1]?.tick===after.logicalTick&&
    mineral?.mineral?.decision?.revision===before.revision+1&&Object.hasOwn(MINERAL_ROUTES,mineral?.mineral?.decision?.route??'');
  }
  if(objective.type==='antidote-gathering'){
   const beforeCase=before.antidoteCase,afterCase=after.antidoteCase,receipt=after.questResolution?.records.find(r=>r.questId===ANTIDOTE_QUEST);
   return command.kind==='QUEST_ANTIDOTE_GATHER'&&beforeCase?.lots.length===2&&afterCase?.policy===ANTIDOTE_POLICY&&afterCase.lots.length===3&&
    receipt?.objectives[0]?.objectiveId==='gather_ingredients'&&receipt.objectives[0].kind==='antidote-gathered'&&
    receipt.objectives[0].revision===before.revision+1&&receipt.objectives[0].tick===after.logicalTick;
  }
  if(objective.type==='antidote-treatment'){
   const beforeCase=before.antidoteCase,afterCase=after.antidoteCase,receipt=after.questResolution?.records.find(r=>r.questId===ANTIDOTE_QUEST);
   return command.kind==='QUEST_ANTIDOTE_TREAT'&&!!beforeCase?.brew&&beforeCase.treatment===null&&afterCase?.policy===ANTIDOTE_POLICY&&
    afterCase.brew?.revision===beforeCase.brew.revision&&afterCase.treatment?.revision===before.revision+1&&afterCase.treatment.tick===after.logicalTick&&
    receipt?.objectives[1]?.objectiveId==='brew_and_treat'&&receipt.objectives[1].kind==='antidote-treated'&&
    receipt.objectives[1].revision===before.revision+1&&receipt.objectives[1].tick===after.logicalTick;
  }
  if(objective.type==='frontier-defense'){
   const accepted=before.journeyQuests?.records['frontier-siege']?.acceptedRevision,started=before.npcCombat?.frontier?.started,watch=after.npcCombat?.frontier?.watch,receipt=after.questResolution?.records.find(r=>r.questId===FORT_QUEST);
   return command.kind==='WAIT'&&before.npcCombat?.frontier?.closed?.status==='repelled'&&before.npcCombat.frontier.watch===null&&
    !!accepted&&!!started&&started.revision>accepted&&watch?.status==='held'&&watch.revision===before.revision+1&&watch.tick===after.logicalTick&&
    receipt?.objectives[0]?.objectiveId==='hold_the_wall'&&receipt.objectives[0].kind==='frontier-defended'&&
    receipt.objectives[0].revision===before.revision+1&&receipt.objectives[0].tick===after.logicalTick;
  }
  if(objective.type==='frontier-seal-decision'){
   const beforeReceipt=before.questResolution?.records.find(r=>r.questId===FORT_QUEST),receipt=after.questResolution?.records.find(r=>r.questId===FORT_QUEST);
   return command.kind==='QUEST_SEAL_RESOLVE'&&beforeReceipt?.objectives.length===1&&beforeReceipt.seal?.decision===null&&
    receipt?.objectives[1]?.objectiveId==='resolve_the_seal_flaw'&&receipt.objectives[1].kind==='seal-local-decision'&&
    receipt.objectives[1].revision===before.revision+1&&receipt.objectives[1].tick===after.logicalTick&&
    receipt.seal?.policy===SEAL_POLICY&&receipt.seal.decision?.revision===before.revision+1&&
    Object.hasOwn(SEAL_CHOICES,receipt.seal.decision?.choice??'');
  }
  if(objective.type==='beast-tide-opening'){
   const beforeReceipt=before.questResolution?.records.find(r=>r.questId===BEAST_TIDE_QUEST),receipt=after.questResolution?.records.find(r=>r.questId===BEAST_TIDE_QUEST);
   return command.kind==='QUEST_FIELD_EVENT_HELP'&&!beforeReceipt&&
    receipt?.objectives[0]?.objectiveId===objective.id&&receipt.objectives[0]?.kind==='field-event'&&
    receipt.objectives[0]?.revision===before.revision+1&&receipt.objectives[0]?.tick===after.logicalTick&&
    receipt.fieldEvent?.policy==='local-relief-v1'&&receipt.fieldEvent?.eventId==='nq_bt_rising'&&
    receipt.fieldEvent?.revision===before.revision+1&&receipt.fieldEvent?.tick===after.logicalTick;
  }
  return before.actors.pc_001.realmId==='Qi Condensation'&&after.actors.pc_001.realmId==='Foundation Establishment';
}
/** Called after authoritative action effects, before the kernel's final state assertion.
 * No ledger is created on old saves and no past action receives retroactive credit.
 * @param {JourneyQuestState} before @param {JourneyQuestState} draft @param {JourneyQuestCommand} command */
export function advanceJourneyQuests(before,draft,command){
 const old=before.journeyQuests;if(!old||JOURNEY_QUEST_KINDS.includes(command.kind))return '';
 assertJourneyQuests(before);
 if(!draft.journeyQuests)fail('JOURNEY_QUEST_STATE_INVALID');
 const revision=safeAdd(before.revision,1),records={...draft.journeyQuests.records},updates=[];
 for(const id of Object.keys(old.records).sort()){
  const row=old.records[id],def=JOURNEY_QUESTS[id];if(row.completedRevision!==null)continue;
  const objective=expandedObjectives(def)[row.evidence.length];
   if(!objective||!matches(before,draft,command,objective,row.evidence,id))continue;
     const latestEvidence=/** @type {JourneyEvidence} */({objectiveId:objective.id,kind:command.kind,revision,tick:draft.logicalTick});
      const evidence=[...row.evidence.map(e=>({...e})),latestEvidence],done=evidence.length===expandedObjectives(def).length;
       if(objective.type==='void-walker-refuge-briefing'){
        const receipt=voidWalkerBriefingOf(draft)?.receipt;
        if(!receipt)fail('JOURNEY_QUEST_STATE_INVALID');
        evidence[evidence.length-1]={...latestEvidence,fromTick:receipt.fromTick,
         journeyAcceptedRevision:receipt.journeyAcceptedRevision,contactTick:receipt.contactTick,
         npc:receipt.npc,locationId:receipt.locationId,factsId:receipt.factsId};
       }
        if(objective.type==='fortune-teller-reading'){
        const receipt=fortuneTellerReadingOf(draft)?.receipt;
        if(!receipt)fail('JOURNEY_QUEST_STATE_INVALID');
        evidence[evidence.length-1]={...latestEvidence,fromTick:receipt.fromTick,
         journeyAcceptedRevision:receipt.journeyAcceptedRevision,contactTick:receipt.contactTick,
         npc:receipt.npc,locationId:receipt.locationId,areaId:receipt.areaId,amount:receipt.amount,
          balanceBefore:receipt.balanceBefore,balanceAfter:receipt.balanceAfter,factsId:receipt.factsId};
        }
        if(objective.type==='fortune-teller-choice'){
         const receipt=fortuneTellerProphecyChoiceOf(draft)?.receipt;
         if(!receipt)fail('JOURNEY_QUEST_STATE_INVALID');
         evidence[evidence.length-1]={...latestEvidence,fromTick:receipt.fromTick,
          journeyAcceptedRevision:receipt.journeyAcceptedRevision,
          readingRevision:receipt.readingRevision,readingTick:receipt.readingTick,
          choice:receipt.choice,factsId:receipt.factsId};
        }
      if(objective.type==='beast-first-hunt-tracking'){
     const track=draft.npcCombat?.beastFirstHunt?.track;
     if(!track)fail('JOURNEY_QUEST_STATE_INVALID');
     evidence[evidence.length-1]={...latestEvidence,locationId:track.locationId,areaId:track.areaId,
      arenaId:track.arenaId,targetId:track.targetId,companionId:track.companionId};
    }
    if(objective.type==='beast-first-hunt-pairing'){
     const attempt=draft.npcCombat?.beastFirstHunt?.attempts.at(-1),terminal=attempt?.terminal,trust=attempt?.trust;
     if(!terminal||!trust)fail('JOURNEY_QUEST_STATE_INVALID');
     evidence[evidence.length-1]={...latestEvidence,targetId:BEAST_FIRST_HUNT_TARGET_ID,
      companionId:trust.companionId,outcome:terminal.outcome};
    }
   if(objective.type==='pill-tower-interview-answer'){
    const interview=draft.pillTowerInitiation?.interview;
    if(!interview)fail('JOURNEY_QUEST_STATE_INVALID');
    evidence[evidence.length-1]={...latestEvidence,answer:interview.answer,judgment:interview.judgment};
   }
  if(objective.type==='seclusion-entry'){
   const session=draft.rpgProgression?.seclusion;if(!session)fail('JOURNEY_QUEST_STATE_INVALID');
    evidence[evidence.length-1]={...latestEvidence,locationId:session.locationId};
  }
  if(objective.type==='seclusion'){
   const session=before.rpgProgression?.seclusion,exit=draft.rpgProgression?.lastSeclusion;
   if(!session||!exit)fail('JOURNEY_QUEST_STATE_INVALID');
    evidence[evidence.length-1]={...latestEvidence,locationId:session.locationId,depth:exit.depth,result:exit.result};
  }
  if(objective.type==='first-ferment-preparation'){
   const grain=draft.firstFerment?.prepared?.grain;
   if(grain!=='barley'&&grain!=='millet')fail('JOURNEY_QUEST_STATE_INVALID');
   evidence[evidence.length-1]={...latestEvidence,grain};
  }
  if(objective.type==='spirit-garden-soil-survey'){
   const finding=draft.spiritGardenSurvey?.survey?.diagnosis;
   if(finding!=='depleted')fail('JOURNEY_QUEST_STATE_INVALID');
   evidence[evidence.length-1]={...latestEvidence,finding};
  }
  if(objective.type==='world-arrival'){
   const world=draft.worldExploration,trip=world?.lastTrip,visitCount=world?.visited[objective.location??'']?.visits;
   if(!trip||trip.to!==objective.location||visitCount===undefined)fail('JOURNEY_QUEST_STATE_INVALID');
   evidence[evidence.length-1]={...latestEvidence,locationId:trip.to,fromLocationId:trip.from,visitCount};
  }
   if(objective.type==='area-route'){
    evidence[evidence.length-1]={...latestEvidence,locationId:objective.location,fromArea:objective.fromArea,toArea:objective.toArea};
   }
   if(objective.type==='cultivation-breakthrough'){
    if(draft.actors.pc_001.locationId!==objective.location)fail('JOURNEY_QUEST_STATE_INVALID');
    evidence[evidence.length-1]={...latestEvidence,locationId:draft.actors.pc_001.locationId};
   }
   if(objective.type==='higher-cultivation-breakthrough'){
    const attempt=higherCultivationOf(draft)?.lastAttempt;
    if(!attempt)fail('JOURNEY_QUEST_STATE_INVALID');
    evidence[evidence.length-1]={...latestEvidence,fromStep:attempt.fromStep,toStep:attempt.toStep,result:attempt.result};
   }
  records[id]={...row,evidence,completedRevision:done?revision:null,completedTick:done?draft.logicalTick:null};
  updates.push(`${def.label}: ${done?'objectives complete; file the receipt':objective.label}`);
 }
 if(!updates.length)return '';
 draft.journeyQuests={...draft.journeyQuests,records};
 return '; Journey progress — '+updates.join('; ');
}
/** @param {JourneyQuestState|null|undefined} state */
export function journeyQuestView(state){
 if(!state?.journeyQuests)return [];
 return Object.values(JOURNEY_QUESTS).map(def=>{
  const row=state.journeyQuests?.records[def.id],phase=row?.claimedRevision!=null?'FILED':row?.completedRevision!=null?'READY_TO_FILE':row?'ACTIVE':'AVAILABLE';
  const kind=phase==='AVAILABLE'?'JOURNEY_QUEST_ACCEPT':phase==='READY_TO_FILE'?'JOURNEY_QUEST_CLAIM':null;
  let reason='';if(kind){try{previewJourneyQuest(state,{kind,actorId:'pc_001',origin:'manual-ui',payload:{questId:def.id}});}catch(e){reason=e instanceof Error?e.message:String(e);}}
  return {id:def.id,label:def.label,sourceQuest:def.sourceQuest,scope:def.scope,location:def.location,phase,kind,ready:!!kind&&!reason,reason,
   objectives:def.objectives.map(o=>({id:o.id,label:o.label,target:o.target,completed:row?.evidence.filter(e=>e.objectiveId===o.id).length??0,...(o.type==='seclusion'&&row?{locationId:row.evidence.find(e=>e.objectiveId==='find_a_cave')?.locationId??null}:{})})),
   authoredStoryComplete:def.scope==='verified-chapter'&&row?.completedRevision!=null,completionRevision:row?.completedRevision??null,receiptRevision:row?.claimedRevision??null};
 });
}
