/** Player controls for the versioned RPG additions. Rendering is read-only;
 * each click submits exactly one ordinary command through the host controller. */
import {preview} from '../core/kernel.js';
import {rpgProgressionView,RPG_POLICY,RPG_SECLUSION_AREAS} from '../source-systems/rpg-progression.js';
import {RESOURCE_RECOVERY_SHELTERS,RESOURCE_RECOVERY_TERMS,resourceRecoveryView} from '../source-systems/resource-recovery.js';
import {HIGHER_CULTIVATION_POLICY,higherCultivationView} from '../source-systems/higher-cultivation.js';
import {skillCurriculumOptions} from '../source-systems/skill-curriculum.js';
import {NEW_ABILITY_NAMES,ABILITY_EFFECTS,ABILITY_EFFECTS_POLICY,ABILITY_EFFECTS_POLICY_V2,ABILITY_EFFECTS_POLICY_V3,ABILITY_EFFECTS_POLICY_V4,ABILITY_EFFECTS_POLICY_V5,ABILITY_EFFECTS_POLICY_V6,ABILITY_EFFECTS_POLICY_V7,ABILITY_EFFECTS_POLICY_V8,ABILITY_EFFECTS_POLICY_V9,ABILITY_EFFECTS_POLICY_V10,ABILITY_EFFECTS_POLICY_V11,ABILITY_EFFECTS_POLICY_V12,ABILITY_EFFECTS_POLICY_V13,ABILITY_EFFECTS_POLICY_V14,ABILITY_EFFECTS_POLICY_V15,ABILITY_EFFECTS_POLICY_V16,ABILITY_EFFECTS_POLICY_V17,ABILITY_EFFECTS_POLICY_V18,ABILITY_EFFECTS_POLICY_V19,ABILITY_EFFECTS_POLICY_V20,ABILITY_EFFECTS_POLICY_V21,ABILITY_EFFECTS_POLICY_V22,ABILITY_EFFECTS_POLICY_V23,ABILITY_EFFECTS_POLICY_V24,ABILITY_EFFECTS_POLICY_V25,ABILITY_EFFECTS_POLICY_V26,ABILITY_EFFECTS_POLICY_V27,ABILITY_EFFECTS_POLICY_V28,ABILITY_EFFECTS_POLICY_V29,ABILITY_EFFECTS_POLICY_V30,ABILITY_EFFECTS_POLICY_V31,ABILITY_EFFECTS_POLICY_V32,ABILITY_EFFECTS_POLICY_V33,ABILITY_EFFECTS_POLICY_V34,ABILITY_EFFECTS_POLICY_V35,ABILITY_EFFECTS_POLICY_V36,ABILITY_EFFECTS_POLICY_V37,ABILITY_EFFECTS_POLICY_V38,ABILITY_EFFECTS_POLICY_V39,ABILITY_EFFECTS_POLICY_V40,ABILITY_EFFECTS_POLICY_V41,ABILITY_EFFECTS_POLICY_V42,ABILITY_EFFECTS_POLICY_V43,ABILITY_EFFECTS_POLICY_V44,ABILITY_EFFECTS_POLICY_V45,abilityEffectOptions,abilityEffectsView} from '../source-systems/ability-catalog.js';
import {ABILITY_EFFECTS_POLICY_V46,ABILITY_EFFECTS_POLICY_V47,ABILITY_EFFECTS_POLICY_V48,ABILITY_EFFECTS_POLICY_V49,ABILITY_EFFECTS_POLICY_V50} from '../source-systems/ability-catalog.js';
import {sourceCharacterProgress} from '../source-systems/canonical-source.js';
import {effectiveSkillNames} from '../source-systems/skill-access.js';
import {TRAINABLE_SKILLS,EXTENDED_SKILLS} from '../source-systems/training.js';
import {REGISTRY} from '../source-systems/data/public-registry.js';
import {JOURNEY_QUESTS,journeyQuestView} from '../world/journey-quests.js';
import {BEAST_BOND_QI_QUEST_ID,BEAST_BOND_QI_LOCATION,BEAST_BOND_QI_MENTOR,BEAST_BOND_QI_SESSIONS} from '../world/beast-bond-qi.js';
import {BEAST_FIRST_HUNT_LOCATION,BEAST_FIRST_HUNT_AREA,BEAST_FIRST_HUNT_TRACK_TICKS,BEAST_FIRST_HUNT_TARGET_ID} from '../world/beast-bond-first-hunt.js';
import {VOID_WALKER_BRIEFING_ID,VOID_WALKER_BRIEFING_NPC,VOID_WALKER_BRIEFING_LOCATION,VOID_WALKER_BRIEFING_TICKS} from '../world/void-walker-briefing.js';
import {FORTUNE_TELLER_READING_ID,FORTUNE_TELLER_READING_NPC,FORTUNE_TELLER_READING_LOCATION,FORTUNE_TELLER_READING_AREA,FORTUNE_TELLER_READING_FEE} from '../world/fortune-teller-reading.js';
import {FORTUNE_TELLER_PROPHECY_CHOICES} from '../world/fortune-teller-prophecy-choice.js';
import {firstDeploymentView,FIRST_DEPLOYMENT_SERGEANT,FIRST_DEPLOYMENT_SITE} from '../world/first-deployment.js';
import {fadingSoilView,FADING_SOIL_GRAIN_MASTER,FADING_SOIL_SITE} from '../world/fading-soil.js';
import {mineralQuestView,MINERAL_AREA,MINERAL_LOCATION,MINERAL_MINER,MINERAL_ROUTES,antidoteQuestView,ANTIDOTE_HQ,ANTIDOTE_CHAMBER,ANTIDOTE_SAGE,ANTIDOTE_LOTS,frontierDefenseView,frontierSealView,SEAL_CHOICES} from '../world/quest-resolution.js';
import {beastTideView,BEAST_SITE,BEAST_OUTPOST,FIELD_HELP} from '../world/quest-field-event.js';
import {EXPLORATION_LOCATIONS,explorationView,planExpedition} from '../world/exploration.js';
import {WORLD_EXPEDITION_LOCATIONS,worldExplorationView,planWorldExpedition,worldRealmAdmission} from '../world/world-exploration.js';
import {gameModeView} from '../world/game-modes.js';
import {npcNetworkView} from '../world/npc-network.js';
import {worldWorkView} from '../world/world-work.js';
import {npcPositionAt,localScheduledNPCs} from '../world/npc-autonomy.js';
import {routeWithinLocation} from '../world/geography.js';
import {AREA_PATHS as areaMap} from '../world/area-rules.js';
import {delegatedButton} from './controls.js';
import {syncOptions} from './render-stability.js';

/** @typedef {import('../core/kernel.js').KernelState} RpgAdventureState */
/** @typedef {{state:RpgAdventureState|null,busy:boolean,scopeKey:string}} RpgAdventureStatus */
/** @param {RpgAdventureState} state */
const fortuneTellerProphecyChoiceOf=state=>/** @type {RpgAdventureState & {fortuneTellerProphecy?:import('../world/fortune-teller-prophecy-choice.js').FortuneTellerProphecyChoiceLedger}} */(state).fortuneTellerProphecy;
/** @typedef {{kind:string,payload:Record<string,unknown>}} RpgManualAction */
/** @typedef {{text:string,action:RpgManualAction|null,label:string}} RpgNavigation */
/** @type {Record<string,string>} */
const reasons={
 ACTOR_INCAPACITATED:'This character cannot act.',
 RPG_PROFILE_REQUIRED:'Create a character with attributes and progression first.',
 RPG_NOT_ENABLED:'Enable RPG progression above.',
 RPG_ACTIVE_CONFLICT:'Resolve the active combat effect before this action.',
 RPG_TRAIT_POINT_REQUIRED:'Earn a trait point by reaching another ten character levels.',
 RPG_TRAIT_ALREADY_OWNED:'This trait is already part of your character.',
 RPG_TRAIT_NOT_ELIGIBLE:'The selected trait does not meet this character’s requirements.',
 RPG_AWAKENING_MORTAL_REQUIRED:'Awakening is available to eligible Uncultivated characters.',
 RPG_AWAKENING_ROOT_REQUIRED:'This character needs a supported mortal spirit root.',
 RPG_AWAKENING_MENTOR_REQUIRED:'Meet Headmaster Liang in the academy Lecture Hall.',
 RPG_AWAKENING_LOCATION_REQUIRED:'Visit Headmaster Liang in the academy Lecture Hall.',
 RPG_AWAKENING_PREPARATION_REQUIRED:'Reach earned level 1 in both Qi Circulation and Meditation.',
 RPG_AWAKENING_PRACTICE_REQUIRED:'Reach earned level 2 in both Qi Circulation and Meditation.',
 RPG_AWAKENING_FUNDS_REQUIRED:'Earn 20 Spirit Stones for the consultation.',
 RPG_AWAKENING_HEALTH_REQUIRED:'Recover to at least half HP and 70 meridian integrity.',
 RPG_AWAKENING_CONSULTATION_REQUIRED:'Complete the mentor consultation first.',
 RPG_AWAKENING_ALREADY_PREPARED:'The consultation is complete; continue practicing.',
 RPG_RESOURCE_INSUFFICIENT:'Recover Willpower before continuing.',
 RPG_SECLUSION_CAVE_REQUIRED:'Move to a supported cave meditation chamber.',
 RPG_SECLUSION_TRAINING_REQUIRED:'Learn Meditation and reach earned level 1.',
 RPG_SECLUSION_NOT_ACTIVE:'Enter seclusion before changing its depth.',
 RPG_SECLUSION_AT_MAX:'You are at the deepest supported meditation level.',
 RPG_SECLUSION_WILLPOWER_REQUIRED:'Recover more Willpower before going deeper.',
 RESOURCE_RECOVERY_NOT_ENABLED:'Enable natural recovery in this card.',
 RESOURCE_RECOVERY_RPG_REQUIRED:'Enable RPG progression before natural recovery.',
 RESOURCE_RECOVERY_SHELTER_REQUIRED:'Move to a supported safe shelter before resting.',
 RESOURCE_RECOVERY_NO_EFFECT:'This action would not restore any resource.',
 RESOURCE_RECOVERY_QI_FULL:'Qi is already full.',
 RESOURCE_RECOVERY_FUNDS_REQUIRED:'Earn one Spirit Stone to consume for Qi.',
 RESOURCE_RECOVERY_STONE_REQUIRED:'Earn one Spirit Stone to consume for Qi.',
 RESOURCE_RECOVERY_QI_SEALED:'Resolve the active Qi-recovery seal before consuming a stone.',
 RESOURCE_RECOVERY_ACTIVE_CONFLICT:'Resolve active harmful effects before taking a full rest.',
 HIGHER_CULTIVATION_NOT_ENABLED:'Enable immortal cultivation after reaching Dao Seeking Peak.',
 HIGHER_CULTIVATION_RPG_REQUIRED:'Enable RPG progression before immortal cultivation.',
 HIGHER_CULTIVATION_REALM_REQUIRED:'Reach the final Dao Seeking stage before beginning immortal cultivation.',
 HIGHER_CULTIVATION_DAO_PEAK_REQUIRED:'Enable RPG progression and reach Dao Seeking Peak through the mortal cultivation path.',
 HIGHER_CULTIVATION_SKILLS_REQUIRED:'Learn both Qi Circulation and Meditation before continuing.',
 HIGHER_CULTIVATION_PRACTICE_REQUIRED:'Reach the earned skill levels listed for the next stage.',
 HIGHER_CULTIVATION_FUNDS_REQUIRED:'Earn the Spirit Stones required for this breakthrough.',
 HIGHER_CULTIVATION_PRECONDITION_FAILED:'Prepare the listed Qi, Willpower, meridians and cultivation progress before advancing.',
 HIGHER_CULTIVATION_ACTIVE_CONFLICT:'Emerge from seclusion and resolve harmful effects before advancing.',
 CURRICULUM_NOT_ENABLED:'Enable the additional skill curriculum above.',
 CURRICULUM_FUNDS_REQUIRED:'Earn enough Spirit Stones for the study materials.',
  ABILITY_EFFECTS_NOT_ENABLED:'Enable the additional ability effects above.',
  ABILITY_EFFECTS_POLICY_INVALID:'Choose the supported ability policy through the upgrade control.',
  ABILITY_EFFECTS_POLICY_ALREADY_CURRENT:'The ability effects already use the current policy.',
 ABILITY_REQUIREMENT_UNMET:'Train the listed prerequisite skills or attributes first.',
 ABILITY_COMBAT_POWER_REQUIRED:'Enable realm-based combat power in RPG actions.',
 ABILITY_RESTORE_AT_CAP:'The selected patient is already fully recovered.',
 ABILITY_MOVEMENT_BLOCKED:'Your current stance or restraint prevents movement.',
 SOURCE_ABILITY_POINT_INSUFFICIENT:'Earn an ability point by advancing character level.',
 SOURCE_UNMAPPED_RESOURCE:'Enable the RPG resource system before learning this technique.',
 EXPLORATION_NOT_ENABLED:'Enable regional expeditions above.',
 EXPLORATION_LOCATION_UNSUPPORTED:'This location has no expedition entry point yet.',
 EXPLORATION_DEPARTURE_AREA_REQUIRED:'Move to the departure area shown in the route.',
 EXPLORATION_SURVEY_COOLDOWN:'Wait eight ticks after the previous survey here.',
 WORLD_EXPEDITION_NOT_ENABLED:'Enable public-world expeditions in this card.',
 WORLD_EXPEDITION_LOCATION_UNSUPPORTED:'This position is outside the supported public map.',
 WORLD_EXPEDITION_DEPARTURE_AREA_REQUIRED:'Move to the arrival/departure area shown in the itinerary.',
 WORLD_EXPEDITION_SURVEY_COOLDOWN:'Wait eight ticks after the previous survey here.',
 WORLD_EXPEDITION_REALM_CROSSING_UNSUPPORTED:'This version has no executable crossing between world realms.',
 GAME_MODE_ALREADY_SELECTED:'This narration guidance mode is already selected.',
 NPC_NETWORK_WORLD_REQUIRED:'Enable public-world expeditions before the expanded NPC network.',
 WORLD_WORK_NOT_ENABLED:'Enable World work in this card.',
 WORLD_WORK_WORLD_REQUIRED:'Enable public-world expeditions before World work.',
 WORLD_WORK_NPC_NETWORK_REQUIRED:'Enable the expanded public NPC network before World work.',
 WORLD_WORK_PROFILE_REQUIRED:'Create a source character with attributes and progression before World work.',
 WORLD_WORK_MEETING_REQUIRED:'Meet the selected issuer before accepting work.',
 WORLD_WORK_ISSUER_NOT_PRESENT:'Follow the route to the issuer’s current area before continuing.',
 WORLD_WORK_REALM_REQUIRED:'Choose a work issuer in the character’s current world realm.',
 WORLD_WORK_ALREADY_ACTIVE:'Finish and collect the active work request before accepting another.',
 WORLD_WORK_NOT_ACTIVE:'Accept a work request before working or collecting wages.',
 WORLD_WORK_PAYMENT_PENDING:'Collect the completed shift’s wages before taking another shift.',
 WORLD_WORK_NOT_WORKED:'Complete a 32-tick or 128-tick shift before collecting wages.',
 JOURNEY_QUEST_LOCATION_REQUIRED:'Travel to this chapter’s starting location.',
 JOURNEY_QUEST_ALREADY_PASSED:'This mechanical event or its story record already exists; chapters cannot credit it retroactively.',
  JOURNEY_QUEST_STORY_REQUIRED:'This chapter requires the White Jade Initiate story.',
  JOURNEY_QUEST_REALM_REQUIRED:'This chapter starts during Qi Condensation.',
  JOURNEY_QUEST_BEAST_BOND_REQUIRED:'Complete the actual voluntary Beast Hall bond first.',
  JOURNEY_QUEST_COMPANION_REQUIRED:'Bring the living bonded beast with you before accepting this chapter.',
  JOURNEY_QUEST_OBJECTIVES_REQUIRED:'Complete the chapter objectives in order.',
  BEAST_BOND_QI_JOURNEY_REQUIRED:'Accept the Beast Bond - Shared Qi chapter before drilling.',
  BEAST_BOND_QI_MENTOR_CONTACT_REQUIRED:'Meet Iron Bear Khen after accepting the chapter.',
  BEAST_BOND_QI_BOND_REQUIRED:'A canonical voluntary Beast Hall bond is required.',
  BEAST_BOND_QI_COMPANION_REQUIRED:'Bring the living bonded beast into the party.',
  BEAST_BOND_QI_SITE_REQUIRED:'Return to the Spirit Beast Sanctuary.',
  BEAST_BOND_QI_MENTOR_UNAVAILABLE:'Wait until Iron Bear Khen is available at the Sanctuary.',
  BEAST_BOND_QI_SUPERVISION_WINDOW_REQUIRED:'Begin when Iron Bear Khen can remain with you through the full eight-tick drill.',
  BEAST_BOND_QI_COMPANION_AND_MENTOR_REQUIRED:'Move to Khen’s current area with the bonded beast.',
  BEAST_BOND_QI_ALREADY_COMPLETE:'All three shared-qi drills are already recorded.',
  BEAST_FIRST_HUNT_JOURNEY_REQUIRED:'Accept the First Hunt chapter after completing the voluntary Beast Hall bond.',
  BEAST_FIRST_HUNT_ALREADY_COMPLETE:'This local First Hunt chapter is already complete.',
  BEAST_FIRST_HUNT_BOND_REQUIRED:'A canonical voluntary Beast Hall bond is required.',
  BEAST_FIRST_HUNT_COMPANION_REQUIRED:'Bring the living bonded beast into the persistent party.',
  BEAST_FIRST_HUNT_SITE_REQUIRED:'Move with the bonded beast to Spirit Spring in the Spirit Beast Sanctuary.',
  BEAST_FIRST_HUNT_COMBAT_SETUP_REQUIRED:'Enable combat, tactics, one-opponent group combat, and the persistent party before hunting.',
  BEAST_FIRST_HUNT_TRACK_REQUIRED:'Track the reserved hunt target with the bonded beast before beginning the encounter.',
  BEAST_FIRST_HUNT_ALREADY_TRACKED:'The local hunt target has already been tracked.',
  BEAST_FIRST_HUNT_ATTEMPT_ACTIVE:'Finish or retreat from the current First Hunt encounter first.',
  BEAST_FIRST_HUNT_ATTEMPT_LIMIT:'The local First Hunt has reached its maximum of 16 tracked attempts.',
  BEAST_FIRST_HUNT_TARGET_UNAVAILABLE:'The reserved local hunt target is no longer available for another attempt.',
  BEAST_FIRST_HUNT_TARGET_IMMUTABLE:'The reserved First Hunt target cannot be edited.',
  VOID_WALKER_REFUGE_JOURNEY_REQUIRED:'Accept the Void Walker Evacuation chapter first.',
  VOID_WALKER_REFUGE_ALREADY_BRIEFED:'The refuge-needs briefing is already recorded.',
  VOID_WALKER_REFUGE_SITE_REQUIRED:'Travel to the Dimensional Breach Point before briefing.',
  VOID_WALKER_REFUGE_NETWORK_REQUIRED:'Enable the public NPC network before meeting Void Echo Seven.',
  VOID_WALKER_REFUGE_CONTACT_REQUIRED:'Meet Void Echo Seven after accepting this chapter.',
  VOID_WALKER_REFUGE_NPC_UNAVAILABLE:'Wait until Void Echo Seven is present at the breach.',
  VOID_WALKER_REFUGE_WINDOW_REQUIRED:'Begin when Void Echo Seven can remain present for the full briefing.',
  VOID_WALKER_REFUGE_BUSY:'Resolve combat before beginning the briefing.',
  VOID_WALKER_REFUGE_PLAYER_REQUIRED:'Only a direct player action can record this briefing.',
  VOID_WALKER_REFUGE_PAYLOAD_INVALID:'The refuge-needs briefing accepts no negotiated terms or player-supplied outcome.',
  VOID_WALKER_REFUGE_PROFILE_REQUIRED:'Create a character in the supported Jianghu world before this chapter.',
  FORTUNE_TELLER_READING_JOURNEY_REQUIRED:'Accept the Fortune Teller’s Prophecy chapter first.',
  FORTUNE_TELLER_READING_ALREADY_RECORDED:'Jina’s paid reading is already recorded.',
  FORTUNE_TELLER_READING_SITE_REQUIRED:'Travel to Fortune Lane at the Lantern Night Market.',
  FORTUNE_TELLER_READING_NETWORK_REQUIRED:'Enable the public NPC network before meeting Jina.',
  FORTUNE_TELLER_READING_CONTACT_REQUIRED:'Meet Fortune Teller Jina after accepting this chapter.',
  FORTUNE_TELLER_READING_NPC_UNAVAILABLE:'Wait until Fortune Teller Jina is present at Fortune Lane.',
  FORTUNE_TELLER_READING_WINDOW_REQUIRED:'Begin when Jina can remain at Fortune Lane for the reading.',
  FORTUNE_TELLER_READING_FUNDS_REQUIRED:'Jina’s source-catalogued reading fee is five Spirit Stones.',
  FORTUNE_TELLER_READING_BUSY:'Resolve combat before requesting the reading.',
  FORTUNE_TELLER_READING_PLAYER_REQUIRED:'Only a direct player action can purchase Jina’s reading.',
  FORTUNE_TELLER_READING_PAYLOAD_INVALID:'The reading receipt accepts no player-supplied prophecy or outcome.',
  FORTUNE_TELLER_READING_PROFILE_REQUIRED:'Create a character in the supported Jianghu world before this chapter.',
  FORTUNE_TELLER_PROPHECY_JOURNEY_REQUIRED:'Accept Jina’s Journey chapter and record the reading first.',
  FORTUNE_TELLER_PROPHECY_READING_REQUIRED:'Record Jina’s paid reading before choosing a response.',
  FORTUNE_TELLER_PROPHECY_ALREADY_RECORDED:'A local response choice is already recorded for this reading.',
  FORTUNE_TELLER_PROPHECY_CHOICE_INVALID:'Choose prevent, fulfill, or disprove.',
  FORTUNE_TELLER_PROPHECY_PAYLOAD_INVALID:'The response receipt accepts only one closed-set choice; no prophecy text or timing can be supplied.',
  FORTUNE_TELLER_PROPHECY_PLAYER_REQUIRED:'Only a direct player action can record this local response choice.',
  FORTUNE_TELLER_PROPHECY_PROFILE_REQUIRED:'Create a character in the supported Jianghu world before this chapter.',
  FORTUNE_TELLER_PROPHECY_BUSY:'Resolve combat before recording the response choice.',
  COMBAT_IMMOBILIZED:'Resolve the movement restraint before traveling.',
 OUT_OF_RANGE:'Move to the same area as the selected target.',
 INVALID_TARGET:'Choose a living target in the same area.',
 PRODUCTION_CAULDRON_REQUIRED:'Equip an Alchemy Cauldron before refining a pill.',
 PRODUCTION_ALCHEMY_REQUIRED:'Reach earned Alchemy level 1 before refining a pill.',
 PRODUCTION_GATHER_COOLDOWN:'The herb patch needs time before another harvest.',
};
/** @param {string} code */
export function explainRpgReason(code){return reasons[code]??code.replaceAll('_',' ').toLowerCase();}
/** @param {RpgAdventureStatus} status */
const stamp=status=>status.state?`${status.scopeKey}/${status.state.campaignId}/${status.state.branchId}/${status.state.revision}`:'';
/** Offer only the next legal edge. No command is dispatched while planning.
 * @param {RpgAdventureState} state @param {string} location @param {string|null|undefined} area @returns {RpgNavigation} */
export function nextRpgTravelStep(state,location,area=null){
 const pc=state.actors.pc_001;
 if(pc.locationId===location){
  if(!area||pc.areaId===area)return {text:`You are at ${location}${area?' / '+area:''}.`,action:null,label:''};
  const path=routeWithinLocation(location,pc.areaId,area);
  return path?.[1]?{text:`Local route: ${path.join(' → ')}.`,action:{kind:'MOVE_AREA',payload:{toArea:path[1]}},label:`Go to ${path[1]} · 1 tick`}:{text:`No mapped area route to ${area} is available from here.`,action:null,label:''};
 }
 if(state.worldExploration){
  const from=WORLD_EXPEDITION_LOCATIONS[pc.locationId],to=WORLD_EXPEDITION_LOCATIONS[location];
  if(!from||!to)return {text:'This destination is outside the supported public map.',action:null,label:''};
  if(from.realm!==to.realm){const admission=worldRealmAdmission(state,to.realm);return {text:`${to.realm}: ${admission.requirement} Crossing is unavailable.`,action:null,label:''};}
  const itinerary=planWorldExpedition(pc.locationId,location);
  if(!itinerary||itinerary.path.length<2)return {text:`No public-world itinerary connects this location to ${location}.`,action:null,label:''};
  const description=`World-map itinerary: ${itinerary.path.join(' → ')} · ${itinerary.ticks} travel ticks, plus local movement. These are engine travel rules, not canonical roads.`;
  if(from.entryArea!==null&&pc.areaId!==from.entryArea){
   const local=routeWithinLocation(pc.locationId,pc.areaId,from.entryArea);
   return local?.[1]?{text:description+` Departure: ${from.entryArea}.`,action:{kind:'MOVE_AREA',payload:{toArea:local[1]}},label:`Go to ${local[1]} · 1 tick`}:{text:description+' No mapped path to the departure area is available.',action:null,label:''};
  }
  const toLocation=itinerary.path[1],first=planWorldExpedition(pc.locationId,toLocation);
  return {text:description,action:{kind:'WORLD_EXPEDITION_TRAVEL',payload:{toLocation}},label:`Travel to ${toLocation} · ${first?.ticks??'?'} ticks · free`};
 }
 if(!state.exploration)return {text:`Destination: ${location}${area?' / '+area:''}. Enable regional expeditions to see a route.`,action:null,label:''};
 const itinerary=planExpedition(pc.locationId,location);
 if(!itinerary||itinerary.path.length<2)return {text:`No supported expedition itinerary connects this location to ${location}.`,action:null,label:''};
 const departure=EXPLORATION_LOCATIONS[pc.locationId].entryArea,description=`Itinerary: ${itinerary.path.join(' → ')} · ${itinerary.ticks} travel ticks, plus local movement.`;
 if(pc.areaId!==departure){
  const local=routeWithinLocation(pc.locationId,pc.areaId,departure);
  return local?.[1]?{text:description+` Departure: ${departure}.`,action:{kind:'MOVE_AREA',payload:{toArea:local[1]}},label:`Go to ${local[1]} · 1 tick`}:{text:description+` No mapped path to departure area ${departure}.`,action:null,label:''};
 }
 const toLocation=itinerary.path[1],edge=explorationView(state)?.options.find(row=>row.toLocation===toLocation);
 return {text:description,action:{kind:'EXPEDITION_TRAVEL',payload:{toLocation}},label:`Travel to ${toLocation} · ${edge?.ticks??'?'} ticks · free`};
}
/** @param {string} name @returns {RpgManualAction} */
function practice(name){return {kind:TRAINABLE_SKILLS.includes(name)?'SOURCE_TRAIN_SKILL':EXTENDED_SKILLS.includes(name)?'SOURCE_TRAIN_EXTENDED':'SOURCE_TRAIN_GENERALIZED',payload:{name}};}
/** @param {RpgAdventureState} state @param {string} name */
function learningStep(state,name){return effectiveSkillNames(state).includes(name)?practice(name):{kind:'SKILL_LEARN',payload:{name}};}

/** @param {HTMLElement} root @param {{onAction:(kind:string,payload:Record<string,unknown>)=>Promise<void>,getStatus:()=>RpgAdventureStatus}} ui */
export function mountRpgAdventure(root,ui){
 root.innerHTML=`<p data-rpg-part="empty" class="jh-muted">Create a story character to open these RPG systems.</p>
 <div data-rpg-part="body" hidden><p data-rpg-part="status"></p>
 <p class="jh-muted">Choose the systems you want to enable. Each action commits once; costs and prerequisites are checked before it runs.</p>
  <div class="jh-btns" data-rpg-part="enables">
  <button type="button" data-rpg-action="enable-rpg">Enable RPG progression</button>
  <button type="button" data-rpg-action="enable-curriculum">Enable additional skill curriculum</button>
  <button type="button" data-rpg-action="enable-abilities">Enable additional ability effects</button>
   <button type="button" data-rpg-action="upgrade-abilities">Upgrade ability policy · add Mirror Image Defense bounded ward</button>
 <button type="button" data-rpg-action="enable-quests">Enable journey chapters</button>
 <button type="button" data-rpg-action="enable-expeditions">Enable regional expeditions</button></div>
 <p data-rpg-part="enable-note" class="jh-muted"></p>
 <div class="jh-adventure-grid">
 <article class="jh-adventure-card"><h3>Willpower, growth and traits</h3><p data-rpg-part="growth"></p><p data-rpg-part="modifiers" class="jh-muted"></p>
 <label>Earned trait <select data-rpg-select="trait" aria-label="Earned trait"></select></label><p data-rpg-part="trait-note" class="jh-muted"></p><button type="button" data-rpg-action="trait">Select trait</button>
 <h4>Mortal awakening</h4><p data-rpg-part="awakening"></p><p data-rpg-part="mentor-route" class="jh-muted"></p><div class="jh-btns"><button type="button" data-rpg-action="mentor-route"></button><button type="button" data-rpg-action="mentor-meet">Meet Headmaster Liang · 1 tick</button><button type="button" data-rpg-action="awakening-prepare">Consult Liang · 20 stones · 8 ticks</button><button type="button" data-rpg-action="awaken">Awaken · 30 Willpower · 16 ticks</button></div></article>
 <article class="jh-adventure-card"><h3>Seclusion and meditation depth</h3><p data-rpg-part="seclusion"></p>
 <label>Meditation site <select data-rpg-select="cave" aria-label="Meditation site"></select></label><p data-rpg-part="cave-route" class="jh-muted"></p><button type="button" data-rpg-action="cave-route"></button>
 <div class="jh-btns"><button type="button" data-rpg-action="seclusion-enter">Enter seclusion · 1 tick</button><button type="button" data-rpg-action="seclusion-advance">Go deeper · 1 tick</button><button type="button" data-rpg-action="seclusion-hold">Hold depth · 1 tick</button><button type="button" data-rpg-action="seclusion-emerge">Emerge · 1 tick</button></div><p data-rpg-part="seclusion-note" class="jh-muted"></p></article>
 <article class="jh-adventure-card"><h3>Additional skill curriculum</h3><p>Study a skill for 20 Spirit Stones and 16 ticks. Practice takes 8 ticks; internal practice also uses 5 Qi. Luck remains outside trainable skills.</p>
 <label>Skill <select data-rpg-select="curriculum" aria-label="Additional skill"></select></label><p data-rpg-part="curriculum-note" class="jh-muted"></p><button type="button" data-rpg-action="curriculum"></button></article>
 <article class="jh-adventure-card"><h3>Additional abilities</h3><p data-rpg-part="ability-status"></p>
 <label>Technique <select data-rpg-select="ability" aria-label="Additional ability"></select></label><label data-rpg-part="target-label">Target <select data-rpg-select="target" aria-label="Ability target"></select></label>
 <p data-rpg-part="ability-scope"></p><p data-rpg-part="ability-cost" class="jh-muted"></p><p data-rpg-part="ability-note" class="jh-muted"></p>
 <div class="jh-btns"><button type="button" data-rpg-action="ability-learn">Learn · 1 ability point</button><button type="button" data-rpg-action="ability-use">Use technique · 1 tick</button><button type="button" data-rpg-action="ability-power">Enable realm-based combat power</button></div><p data-rpg-part="ability-active" class="jh-muted"></p></article>
 <article class="jh-adventure-card"><h3>Recovery and Spirit Stones</h3><p data-rpg-part="recovery-status"></p><button type="button" data-rpg-action="enable-recovery">Enable natural recovery</button>
 <label>Safe shelter <select data-rpg-select="shelter" aria-label="Recovery shelter"></select></label><p data-rpg-part="recovery-route" class="jh-muted"></p><button type="button" data-rpg-action="recovery-route"></button>
 <div class="jh-btns"><button type="button" data-rpg-action="full-rest">Full rest · 16 ticks</button><button type="button" data-rpg-action="consume-stone">Consume 1 stone · 30 Qi · 1 tick</button></div><p data-rpg-part="recovery-note" class="jh-muted"></p></article>
 <article class="jh-adventure-card"><h3>Immortal cultivation</h3><p data-rpg-part="higher-status"></p><p data-rpg-part="higher-requirements" class="jh-muted"></p>
 <div class="jh-btns"><button type="button" data-rpg-action="enable-higher">Enable immortal cultivation</button><button type="button" data-rpg-action="higher-advance"></button></div><p data-rpg-part="higher-note" class="jh-muted"></p></article>
 </div>
 <details class="jh-adventure-card" open><summary>Regional expeditions and surveys</summary><p data-rpg-part="expedition-status"></p><label>Destination <select data-rpg-select="destination" aria-label="Expedition destination"></select></label><label>Arrival goal <select data-rpg-select="area" aria-label="Destination area"></select></label><p data-rpg-part="expedition-route"></p><p data-rpg-part="expedition-note" class="jh-muted"></p><div class="jh-btns"><button type="button" data-rpg-action="expedition-step"></button><button type="button" data-rpg-action="survey">Survey this area · 4 ticks</button><button type="button" data-rpg-action="survey-wait">Wait for survey · 8 ticks</button></div></details>
 <details class="jh-adventure-card" open><summary>Public-world navigator</summary><p data-rpg-part="world-status"></p><div class="jh-btns"><button type="button" data-rpg-action="enable-world">Enable public-world expeditions</button><button type="button" data-rpg-action="enable-npc-network">Enable expanded public NPC network</button></div><p data-rpg-part="npc-network-note" class="jh-muted"></p>
 <p class="jh-muted">Continuous map itineraries connect the public locations of your current realm. Arrival areas and durations are engine travel rules. Travel does not grant faction access, resolve a quest, or reveal hidden locations.</p>
 <label>Public destination <select data-rpg-select="world-destination" aria-label="Public world destination"></select></label><label>Arrival goal <select data-rpg-select="world-area" aria-label="Public destination area"></select></label>
 <p data-rpg-part="world-route"></p><p data-rpg-part="world-note" class="jh-muted"></p><div class="jh-btns"><button type="button" data-rpg-action="world-step"></button><button type="button" data-rpg-action="world-survey">Survey this location · 4 ticks</button><button type="button" data-rpg-action="world-wait">Wait for survey · 8 ticks</button></div>
 <label>Another realm <select data-rpg-select="world-realm" aria-label="Realm admission requirements"></select></label><p data-rpg-part="world-admission" class="jh-muted"></p></details>
 <details class="jh-adventure-card" open><summary>World work and wages</summary><p data-rpg-part="work-status"></p><p data-rpg-part="work-terms" class="jh-muted"></p>
 <button type="button" data-rpg-action="enable-work">Enable World work · no fee · 0 ticks</button>
 <label>Work request <select data-rpg-select="work-job" aria-label="World work request"></select></label>
 <p data-rpg-part="work-route" class="jh-muted"></p><div class="jh-btns"><button type="button" data-rpg-action="work-route"></button><button type="button" data-rpg-action="work-meet"></button></div>
 <div class="jh-btns"><button type="button" data-rpg-action="work-accept">Accept work · no fee · 0 ticks</button><button type="button" data-rpg-action="work-shift-short"></button><button type="button" data-rpg-action="work-shift-long"></button><button type="button" data-rpg-action="work-collect"></button></div><p data-rpg-part="work-note" class="jh-muted"></p></details>
 <details class="jh-adventure-card"><summary>Story mode guidance</summary><label>Mode <select data-rpg-select="game-mode" aria-label="Story mode"></select></label><p data-rpg-part="mode-description"></p><p data-rpg-part="mode-note" class="jh-muted"></p><button type="button" data-rpg-action="mode-select">Select narration guidance</button></details>
 <details class="jh-adventure-card" open><summary>Journey chapters</summary><p data-rpg-part="quest-note" class="jh-muted"></p><div data-rpg-part="chapters" class="jh-adventure-grid"></div></details>
 </div><p data-rpg-part="error" role="alert" class="jh-muted" hidden></p>`;
 /** @type {Map<string,HTMLElement>} */const parts=new Map();
 for(const node of Array.from(root.querySelectorAll('[data-rpg-part]')))if(node instanceof HTMLElement&&node.dataset.rpgPart)parts.set(node.dataset.rpgPart,node);
 /** @param {string} key */
 const part=key=>{const node=parts.get(key);if(!node)throw Error('RPG_UI_PART_MISSING');return node;};
 /** @param {string} key @param {string} value */
 const text=(key,value)=>{const node=part(key);if(node.textContent!==value)node.textContent=value;};
 /** @type {Map<string,{root:HTMLElement,status:HTMLElement,objectives:HTMLElement,note:HTMLElement}>} */const chapters=new Map();
 for(const def of Object.values(JOURNEY_QUESTS)){
  const card=document.createElement('article');card.className='jh-adventure-card';card.dataset.journeyChapter=def.id;
  const title=document.createElement('h4');title.textContent=def.label;const status=document.createElement('p'),objectives=document.createElement('p'),note=document.createElement('p');note.className='jh-muted';
  const source=document.createElement('p');source.className='jh-muted';source.textContent=`Source: ${def.sourceQuest}. ${def.scope==='preparation'?'Preparation chapter; the authored story stays unresolved.':'Records an existing verified mechanical outcome.'}`;
  const actions=document.createElement('div');actions.className='jh-btns';for(const suffix of ['step','next']){const button=document.createElement('button');button.type='button';button.dataset.rpgAction=`quest-${def.id}-${suffix}`;actions.append(button);}
   if(def.id==='first-deployment')for(const suffix of ['obey','independent','insignia','depart']){const button=document.createElement('button');button.type='button';button.dataset.rpgAction=`deployment-${suffix}`;actions.append(button);}
   if(def.id==='fading-soil')for(const suffix of ['sustainable','direct-vein']){const button=document.createElement('button');button.type='button';button.dataset.rpgAction=`soil-${suffix}`;actions.append(button);}
   if(def.id==='spirit-vein-divine-stone')for(const suffix of ['alliance','research','blackmarket']){const button=document.createElement('button');button.type='button';button.dataset.rpgAction=`mineral-${suffix}`;actions.append(button);}
  if(def.id==='poison-antidote-emergency')for(const suffix of ['consult','gardenA','gardenB','marsh','brew','treat']){const button=document.createElement('button');button.type='button';button.dataset.rpgAction=`antidote-${suffix}`;actions.append(button);}
  if(def.id==='frontier-siege')for(const suffix of ['begin','inspect','repair','report','conceal']){const button=document.createElement('button');button.type='button';button.dataset.rpgAction=`frontier-${suffix}`;actions.append(button);}
       if(def.id==='beast-tide-rising')for(const suffix of ['supplies','path']){const button=document.createElement('button');button.type='button';button.dataset.rpgAction=`beast-tide-${suffix}`;actions.append(button);}
   if(def.id===FORTUNE_TELLER_READING_ID)for(const choice of FORTUNE_TELLER_PROPHECY_CHOICES){const button=document.createElement('button');button.type='button';button.dataset.rpgAction=`fortune-choice-${choice}`;actions.append(button);}
  if(def.id==='academy-first-lesson'){const jump=document.createElement('button');jump.type='button';jump.dataset.jump='jh-adventure-panel';jump.textContent='Open Your adventure';actions.append(jump);}
  card.append(title,status,source,objectives,actions,note);part('chapters').append(card);chapters.set(def.id,{root:card,status,objectives,note});
 }
 /** @type {Map<string,HTMLButtonElement>} */const buttons=new Map();
 for(const node of Array.from(root.querySelectorAll('button[data-rpg-action]')))if(node instanceof HTMLButtonElement&&node.dataset.rpgAction)buttons.set(node.dataset.rpgAction,node);
 /** @type {Map<string,HTMLSelectElement>} */const selects=new Map();
 for(const node of Array.from(root.querySelectorAll('select[data-rpg-select]')))if(node instanceof HTMLSelectElement&&node.dataset.rpgSelect)selects.set(node.dataset.rpgSelect,node);
 /** @param {string} key */
 const select=key=>{const node=selects.get(key);if(!node)throw Error('RPG_UI_SELECT_MISSING');return node;};
 /** All choices in this panel are concrete values. A new chat must receive a
  * usable default even when the option list is unchanged from the old chat.
  * @param {string} key @param {{value:string,label:string}[]} rows */
 const options=(key,rows)=>{const node=select(key);syncOptions(node,rows);if(node.selectedIndex<0&&node.options.length)node.selectedIndex=0;};
 /** @type {Map<string,RpgManualAction>} */const actions=new Map();
 let current=ui.getStatus(),renderedStamp='',scope='',inFlight=false,disposed=false,error='';
 /** @param {RpgAdventureState} state @param {RpgManualAction} action */
 function ready(state,action){return preview(state,{...action,actorId:'pc_001',origin:'manual-ui',campaignId:state.campaignId,branchId:state.branchId,commandId:'rpg_ui_preview',expectedRevision:state.revision});}
 /** @param {string} key @param {RpgManualAction|null} action @param {string=} label */
 function button(key,action,label){
  const node=buttons.get(key);if(!node)throw Error('RPG_UI_BUTTON_MISSING');node.hidden=!action;
  if(label!==undefined)node.textContent=label;
  if(!action||!current.state){node.disabled=true;return '';}
  const result=ready(current.state,action),reason=result.ok?'':explainRpgReason(result.code);
  node.disabled=current.busy||inFlight||!result.ok;node.title=reason;actions.set(key,{kind:action.kind,payload:structuredClone(action.payload)});return reason;
 }
 /** @param {string} key @param {RpgNavigation} nav */
 function navigation(key,nav){text(key,nav.text);return button(key,nav.action,nav.label);}
 /** @param {RpgAdventureState} s @param {import('../world/journey-quests.js').JourneyObjective} objective @returns {{action:RpgManualAction|null,label:string,note:string}} */
 function objectiveStep(s,objective){
  const name=objective.name??'';
  if(objective.type==='contact'){
   const npc=npcPositionAt(name,s.logicalTick,{seed:s.seed});
   if(!npc?.areaId)return {action:null,label:'',note:'This NPC has no mapped public area.'};
   const nav=nextRpgTravelStep(s,npc.locationId,npc.areaId);
   return nav.action?{action:nav.action,label:nav.label,note:nav.text}:{action:{kind:'MEET_NPC',payload:{name}},label:`Meet ${name} · 1 tick`,note:nav.text};
  }
  if(objective.type==='survey'){
   const nav=nextRpgTravelStep(s,objective.location??'',objective.area);
   if(nav.action)return {action:nav.action,label:nav.label,note:nav.text};
   if(s.actors.pc_001.locationId!==objective.location||s.actors.pc_001.areaId!==objective.area)return {action:null,label:'',note:nav.text};
   return {action:{kind:s.worldExploration?'WORLD_EXPEDITION_SURVEY':'EXPEDITION_SURVEY',payload:{}},label:'Survey the objective area · 4 ticks',note:nav.text};
  }
  if(objective.type==='training'){const action=learningStep(s,name);return {action,label:action.kind==='SKILL_LEARN'?`Learn ${name} · 20 stones · 16 ticks`:`Practise ${name} · 8 ticks`,note:'Only practice performed after the earlier objectives counts.'};}
  if(objective.type==='gather'||objective.type==='craft'){
   if(!s.worldLife)return {action:{kind:'WORLD_LIFE_ENABLE',payload:{}},label:'Enable living world for production',note:'Production uses the existing local resource system.'};
   if(!s.productionEconomy)return {action:{kind:'PRODUCTION_ENABLE',payload:{}},label:'Enable local production',note:'Gathering and crafting retain their original Qi and item costs.'};
   const nav=nextRpgTravelStep(s,'Amber Brew Village','Spring Path');if(nav.action)return {action:nav.action,label:nav.label,note:nav.text};
   if(objective.type==='craft'){
    if(!effectiveSkillNames(s).includes('Alchemy'))return {action:{kind:'SKILL_LEARN',payload:{name:'Alchemy'}},label:'Learn Alchemy · 20 stones · 16 ticks',note:'Refining requires earned Alchemy level 1 and an Alchemy Cauldron.'};
    if((s.sourceSystems?.training?.Alchemy?.sessions??0)<2)return {action:practice('Alchemy'),label:'Practise Alchemy · 8 ticks',note:'Two initial practice sessions reach earned level 1.'};
    if(s.sourceSystems?.inventory['Alchemy Cauldron']&&s.sourceSystems.equipped.tool!=='Alchemy Cauldron')return {action:{kind:'SOURCE_EQUIP',payload:{itemId:'Alchemy Cauldron'}},label:'Equip Alchemy Cauldron',note:'Use the cauldron already owned by this character.'};
    if(!s.sourceSystems?.inventory['Alchemy Cauldron'])return {action:null,label:'',note:'An Alchemy Cauldron is required. The current item acquisition rules provide it through Alchemy selected at character creation.'};
   }
   return {action:{kind:objective.type==='gather'?'HERB_GATHER':'PILL_CRAFT',payload:{}},label:objective.type==='gather'?'Gather herbs · 5 Qi · 4 ticks':'Refine practice pill · 10 Qi · 8 ticks',note:nav.text};
  }
  if(objective.type==='foundation')return {action:{kind:'BREAKTHROUGH',payload:{}},label:'Attempt Foundation breakthrough · 1 tick',note:'Prepare Qi, meridians, cultivation progress and the required spirit pill in RPG actions. The result is not guaranteed.'};
   if(objective.type==='seclusion-entry'||objective.type==='seclusion'){
    if(!s.rpgProgression)return {action:{kind:'RPG_ENABLE',payload:{}},label:'Enable RPG seclusion',note:'Secluded Path is proven only by the existing RPG emergence receipt.'};
    const depth=objective.minimumDepth??1,session=s.rpgProgression.seclusion;
    if(session)return s.rpgProgression.meditationDepth<depth
     ?{action:{kind:'SECLUSION_ADVANCE',payload:{}},label:`Advance meditation depth · ${s.rpgProgression.meditationDepth} → ${s.rpgProgression.meditationDepth+1}`,note:`Reach depth ${depth}; a faltering attempt does not count.`}
     :{action:{kind:'SECLUSION_EMERGE',payload:{}},label:'Emerge alive from the cave · 1 tick',note:`The source outcome requires a successful emergence at depth ${depth} or higher.`};
    const cave=objective.locationId&&Object.hasOwn(RPG_SECLUSION_AREAS,objective.locationId)
     ?[objective.locationId,RPG_SECLUSION_AREAS[objective.locationId]]
     :Object.entries(RPG_SECLUSION_AREAS).find(([location])=>!!EXPLORATION_LOCATIONS[location]);
    if(!cave)return {action:null,label:'',note:'No mapped seclusion cave is reachable through the current expedition map.'};
    if(!s.worldExploration&&!planExpedition(s.actors.pc_001.locationId,cave[0])&&planWorldExpedition(s.actors.pc_001.locationId,cave[0]))
     return {action:{kind:'WORLD_EXPEDITION_ENABLE',payload:{}},label:'Enable the mapped world route',note:'The local expedition graph has no route to this cave; the existing public world map does.'};
    const nav=nextRpgTravelStep(s,cave[0],cave[1]);if(nav.action)return {action:nav.action,label:nav.label,note:nav.text};
    if(s.actors.pc_001.locationId!==cave[0]||s.actors.pc_001.areaId!==cave[1])return {action:null,label:'',note:nav.text};
    return {action:{kind:'SECLUSION_ENTER',payload:{}},label:'Enter secluded meditation · 1 tick',note:`Begin in ${cave[0]} / ${cave[1]}; the chapter accepts any mapped cave.`};
   }
   if(objective.type==='fading-soil-study'){
    if(!s.worldExploration)return {action:{kind:'WORLD_EXPEDITION_ENABLE',payload:{}},label:'Enable the public-world route',note:'The soil investigation uses the mapped Central Plains sites.'};
    const accepted=s.journeyQuests?.records['fading-soil'],contact=s.npcMemory?.contacts?.[FADING_SOIL_GRAIN_MASTER];
     if(!contact||(accepted?.acceptedTick!==undefined&&contact.lastSeenTick<=accepted.acceptedTick)){
     const npc=npcPositionAt(FADING_SOIL_GRAIN_MASTER,s.logicalTick,{seed:s.seed});
     if(!npc?.areaId)return {action:null,label:'',note:'Grain Master Bo-Ri has no mapped public presence.'};
     const nav=nextRpgTravelStep(s,npc.locationId,npc.areaId);
     return nav.action?{action:nav.action,label:nav.label,note:nav.text}:{action:{kind:'MEET_NPC',payload:{name:FADING_SOIL_GRAIN_MASTER}},label:'Meet Grain Master Bo-Ri · 1 tick',note:nav.text};
    }
    const event=fadingSoilView(s),area=event.phase==='investigate'?FADING_SOIL_SITE.traceArea:FADING_SOIL_SITE.hubArea;
    const nav=nextRpgTravelStep(s,FADING_SOIL_SITE.location,area);
    if(nav.action)return {action:nav.action,label:nav.label,note:nav.text};
    if(s.actors.pc_001.locationId!==FADING_SOIL_SITE.location||s.actors.pc_001.areaId!==area)return {action:null,label:'',note:nav.text};
    if(event.phase==='investigate')return {action:{kind:'FADING_SOIL_TRACE',payload:{}},label:'Trace the depleted soil · 4 ticks',note:'Use the Depleted Zone evidence to follow the decline to the irrigation network.'};
    if(event.phase==='study')return {action:{kind:'FADING_SOIL_STUDY',payload:{}},label:'Study channels and formation lines · 4 ticks',note:'The Irrigation Hub study records only the local subsurface-flow finding.'};
    return {action:null,label:'',note:'The Irrigation Hub investigation is recorded.'};
   }
   if(objective.type==='fading-soil-response'){
    const event=fadingSoilView(s);
    if(event.phase!=='response')return {action:null,label:'',note:'The local soil response is recorded; file the journey receipt.'};
    const nav=nextRpgTravelStep(s,FADING_SOIL_SITE.location,FADING_SOIL_SITE.hubArea);
    if(nav.action)return {action:nav.action,label:nav.label,note:nav.text};
    if(s.actors.pc_001.locationId!==FADING_SOIL_SITE.location||s.actors.pc_001.areaId!==FADING_SOIL_SITE.hubArea)return {action:null,label:'',note:nav.text};
    return {action:null,label:'',note:'At the Irrigation Hub, choose sustainable farming or direct spirit-vein access. This local policy does not change basin-wide yields or the Mandate Seal.'};
   }
   if(objective.type==='antidote-gathering'||objective.type==='antidote-treatment'){
    const event=antidoteQuestView(s);
    if(!event)return {action:null,label:'',note:'Prepare Poison Antidote Emergency through the existing World Director first. The chapter accepts only new sealed-lot, brewing and treatment receipts.'};
    const sagePresent=()=>{const sage=npcPositionAt(ANTIDOTE_SAGE,s.logicalTick,{seed:s.seed});return sage?.locationId===ANTIDOTE_HQ&&sage?.areaId===ANTIDOTE_CHAMBER;};
    if(objective.type==='antidote-gathering'&&event.phase==='available'){
     const nav=nextRpgTravelStep(s,ANTIDOTE_HQ,ANTIDOTE_CHAMBER);
     if(nav.action)return {action:nav.action,label:nav.label,note:nav.text};
     if(s.actors.pc_001.locationId!==ANTIDOTE_HQ||s.actors.pc_001.areaId!==ANTIDOTE_CHAMBER)return {action:null,label:'',note:nav.text};
     if(!sagePresent())return {action:{kind:'WAIT',payload:{ticks:1}},label:'Wait for Poison Sage Mu · 1 tick',note:'Consultation requires Mu in the Alchemy Chamber.'};
     return {action:{kind:'QUEST_ANTIDOTE_CONSULT',payload:{}},label:'Consult Poison Sage Mu · 4 ticks',note:'This opens one supervised local case; no global poison status or cure is created.'};
    }
    if(objective.type==='antidote-gathering'&&event.phase==='collecting'){
      const next=Object.entries(ANTIDOTE_LOTS).find(([lot])=>!event.lots.some(collected=>collected===lot));
     if(!next)return {action:null,label:'',note:'All three sealed lots are recorded; return to Poison Sage Mu.'};
     const [lot,rule]=next,nav=nextRpgTravelStep(s,rule.location,rule.area);
     if(nav.action)return {action:nav.action,label:nav.label,note:nav.text};
     if(s.actors.pc_001.locationId!==rule.location||(s.actors.pc_001.areaId??null)!==rule.area)return {action:null,label:'',note:nav.text};
     return {action:{kind:'QUEST_ANTIDOTE_GATHER',payload:{lot}},label:`Collect ${rule.label} · ${rule.hp} HP · ${rule.ticks} ticks`,note:'Sealed local sample only; exposure costs HP and creates no ordinary inventory ingredient.'};
    }
    if(objective.type==='antidote-treatment'&&(event.phase==='gathered'||event.phase==='brewed')){
     const nav=nextRpgTravelStep(s,ANTIDOTE_HQ,ANTIDOTE_CHAMBER);
     if(nav.action)return {action:nav.action,label:nav.label,note:nav.text};
     if(s.actors.pc_001.locationId!==ANTIDOTE_HQ||s.actors.pc_001.areaId!==ANTIDOTE_CHAMBER)return {action:null,label:'',note:nav.text};
     if(!sagePresent())return {action:{kind:'WAIT',payload:{ticks:1}},label:'Wait for Poison Sage Mu · 1 tick',note:'Brewing and treatment require Mu in the Alchemy Chamber.'};
     return event.phase==='gathered'
      ?{action:{kind:'QUEST_ANTIDOTE_BREW',payload:{}},label:'Assist Mu with supervised brewing · 24 ticks',note:'Consumes the three sealed lots into one case-specific dose, not a generic recipe.'}
      :{action:{kind:'QUEST_ANTIDOTE_TREAT',payload:{}},label:'Assist the local treatment · 4 ticks',note:'Treatment is recorded; patient recovery, cure and survival are not established.'};
    }
    return {action:null,label:'',note:event.phase==='treated'?'Local treatment is recorded; file the Journey receipt. No cure or patient outcome is inferred.':'Continue the supervised local case using the existing World Director actions.'};
   }
   if(objective.type==='frontier-defense'){
    const event=frontierDefenseView(s);
    if(!event)return {action:null,label:'',note:'Prepare Frontier Siege through the World Director: meet Captain Yeo-Ra, survey the War Room, and complete the existing briefing, drill, and gate-check work.'};
    if(event.phase==='preparing')return {action:null,label:'',note:'Complete the existing frontier briefing, drill, and gate-check actions before the vanguard can be attempted.'};
    if(event.phase==='ready'){
     const nav=nextRpgTravelStep(s,'Ashen Frontier Fort','gate');
     if(nav.action)return {action:nav.action,label:nav.label,note:nav.text};
     if(!event.local)return {action:null,label:'',note:nav.text};
     if(!s.sourcePower)return {action:{kind:'COMBAT_POWER_ENABLE',payload:{}},label:'Enable local combat power',note:'The existing combat panel resolves the vanguard; no separate battle state is created.'};
     if(!s.npcCombat)return {action:{kind:'NPC_COMBAT_ENABLE',payload:{}},label:'Enable local NPC combat',note:'Use the existing combat panel after enabling its local combat systems.'};
     if(!event.dusk)return {action:{kind:'WAIT',payload:{ticks:Math.max(1,event.ticksUntilDusk)}},label:`Wait for dusk · ${Math.max(1,event.ticksUntilDusk)} ticks`,note:'The local vanguard can begin only during the mapped dusk window.'};
     return {action:{kind:'QUEST_FRONTIER_BEGIN',payload:{}},label:'Begin the local vanguard defense',note:'Repel the local scenario enemy, then remain at the gate until dawn. This is not the full source siege.'};
    }
    if(event.phase==='active')return {action:null,label:'',note:'Resolve the local vanguard through the existing combat controls; a victory alone does not complete the wall objective.'};
    if(event.phase==='watch'&&event.local&&event.watchRemaining>0)return {action:{kind:'WAIT',payload:{ticks:Math.min(24,event.watchRemaining)}},label:`Hold the gate · wait ${Math.min(24,event.watchRemaining)} ticks`,note:'Remain at the gate and survive until dawn for the committed wall receipt.'};
    return {action:null,label:'',note:event.phase==='held'?'The gate-hold receipt is recorded. Continue to the local ward observation.':'This local defense attempt ended without a held-wall receipt; the source quest remains unresolved.'};
   }
   if(objective.type==='frontier-seal-decision'){
    const event=frontierSealView(s);
    if(!event)return {action:null,label:'',note:'The exterior ward can be inspected only after the gate-hold objective is mechanically verified.'};
    if(event.phase==='available'){
     const nav=nextRpgTravelStep(s,'Ashen Frontier Fort','gate');
     if(nav.action)return {action:nav.action,label:nav.label,note:nav.text};
     return event.local
      ?{action:{kind:'QUEST_SEAL_INSPECT',payload:{}},label:'Inspect the exterior ward support · 8 ticks',note:'This records a local observation, not a diagnosis or repair of the entire Mandate Seal.'}
      :{action:null,label:'',note:nav.text};
    }
    return {action:null,label:'',note:event.phase==='inspected'?'Choose repair, report, or conceal using the local response controls. A report requires Captain Yeo-Ra at the gate.':'The local seal decision is recorded; filing does not prove that the entire seal was repaired.'};
   }
    if(objective.type==='beast-tide-opening'){
      const event=beastTideView(s);
      if(!event)return {action:null,label:'',note:'Prepare the existing Beast Tide field event through the World Director: witness the Eastern Approach and survey the Outpost Clearing. This chapter adds no parallel event state.'};
      const nav=nextRpgTravelStep(s,BEAST_SITE,BEAST_OUTPOST);
      if(nav.action)return {action:nav.action,label:nav.label,note:nav.text};
      if(!event.local)return {action:null,label:'',note:nav.text};
      return {action:null,label:'',note:'Choose either local relief supplies or clearing a safe passage below. The existing receipt records only this outpost action; the migration cause and wider tide remain unresolved.'};
     }
      if(objective.type==='void-walker-refuge-briefing'){
      if(!s.worldExploration)return {action:{kind:'WORLD_EXPEDITION_ENABLE',payload:{}},label:'Enable the public-world route',note:'The briefing uses the mapped Dimensional Breach Point; no route or source location is added.'};
      if(s.npcMemory?.version!==2)return {action:{kind:'NPC_NETWORK_ENABLE',payload:{}},label:'Enable the public NPC network',note:'The existing network provides whole-location presence at this mapped simple location.'};
      const nav=nextRpgTravelStep(s,VOID_WALKER_BRIEFING_LOCATION);
      if(nav.action)return {action:nav.action,label:nav.label,note:nav.text};
      const present=localScheduledNPCs(s,{limit:32}).some(npc=>npc.name===VOID_WALKER_BRIEFING_NPC);
      if(!present)return {action:{kind:'WAIT',payload:{ticks:1}},label:'Wait for Void Echo Seven · 1 tick',note:'The dedicated briefing requires the source NPC to be present at the breach.'};
      const accepted=s.journeyQuests?.records[VOID_WALKER_BRIEFING_ID],
       contact=s.npcMemory?.contacts?.[VOID_WALKER_BRIEFING_NPC];
      if(!contact||!accepted||contact.lastSeenTick<=accepted.acceptedTick)
       return {action:{kind:'MEET_NPC',payload:{name:VOID_WALKER_BRIEFING_NPC}},
        label:'Meet Void Echo Seven · 1 tick',
        note:'This fresh post-acceptance contact is required before the refuge-needs briefing can be recorded.'};
      return {action:{kind:'VOID_WALKER_REFUGE_BRIEFING',payload:{}},
       label:`Hear the refuge-needs briefing · ${VOID_WALKER_BRIEFING_TICKS} ticks`,
        note:'Records the dimensions at risk, the cost of mass evacuation, and the refuge-scale stabilization needs. This does not negotiate the exodus, stabilize a dimension, or complete the authored story.'};
      }
       if(objective.type==='fortune-teller-reading'){
       if(!s.worldExploration)return {action:{kind:'WORLD_EXPEDITION_ENABLE',payload:{}},
        label:'Enable the public-world route',note:'The reading uses the mapped Lantern Night Market; no location is added.'};
       if(s.npcMemory?.version!==2)return {action:{kind:'NPC_NETWORK_ENABLE',payload:{}},
        label:'Enable the public NPC network',note:'Jina is an existing catalogued market NPC.'};
       const nav=nextRpgTravelStep(s,FORTUNE_TELLER_READING_LOCATION,FORTUNE_TELLER_READING_AREA);
       if(nav.action)return {action:nav.action,label:nav.label,note:nav.text};
       if(s.actors.pc_001.locationId!==FORTUNE_TELLER_READING_LOCATION||
        s.actors.pc_001.areaId!==FORTUNE_TELLER_READING_AREA)
        return {action:null,label:'',note:nav.text};
       const present=localScheduledNPCs(s,{limit:32}).some(npc=>
        npc.name===FORTUNE_TELLER_READING_NPC&&npc.locationId===FORTUNE_TELLER_READING_LOCATION&&
        npc.areaId===FORTUNE_TELLER_READING_AREA);
       if(!present)return {action:{kind:'WAIT',payload:{ticks:1}},
        label:'Wait for Fortune Teller Jina · 1 tick',
        note:'The dedicated receipt requires Jina to be at Fortune Lane.'};
       const accepted=s.journeyQuests?.records[FORTUNE_TELLER_READING_ID],
        contact=s.npcMemory?.contacts?.[FORTUNE_TELLER_READING_NPC];
       if(!contact||!accepted||contact.lastSeenTick<=accepted.acceptedTick)
        return {action:{kind:'MEET_NPC',payload:{name:FORTUNE_TELLER_READING_NPC}},
         label:'Meet Fortune Teller Jina · 1 tick',
         note:'A fresh post-acceptance contact is required before paying for the reading.'};
       return {action:{kind:'FORTUNE_TELLER_READING',payload:{}},
        label:`Pay Jina ${FORTUNE_TELLER_READING_FEE} Spirit Stones for a reading · 1 tick`,
         note:'Records the paid service only. No prophecy text, deadline, response, event, authored completion, or reward is added.'};
       }
       if(objective.type==='fortune-teller-choice'){
        return {action:null,label:'',note:'Choose one local response after the paid reading. This records your choice only; the source month-end deadline, prophecy content, event, and resulting outcome remain unverified.'};
       }
      if(objective.type==='beast-first-hunt-tracking'||objective.type==='beast-first-hunt-pairing'){
      if(!s.worldExploration)return {action:{kind:'WORLD_EXPEDITION_ENABLE',payload:{}},label:'Enable the public-world route',note:'The local hunt overlay is in the Spirit Beast Sanctuary; no source-map area is added.'};
      if(!s.sourcePower)return {action:{kind:'COMBAT_POWER_ENABLE',payload:{}},label:'Enable bounded combat power',note:'Required by the existing deterministic NPC combat engine; no hunt stat or reward is created.'};
      if(!s.npcCombat)return {action:{kind:'NPC_COMBAT_ENABLE',payload:{}},label:'Enable NPC combat',note:'The First Hunt uses the existing deterministic combat engine only after this explicit opt-in.'};
      if(!s.npcCombat.tactics)return {action:{kind:'NPC_TACTICS_ENABLE',payload:{}},label:'Enable NPC tactics',note:'Required for deterministic turns in the paired encounter.'};
      if(!s.npcCombat.party)return {action:{kind:'NPC_GROUP_ENABLE',payload:{}},label:'Enable one-opponent group combat',note:'This general feature alone never credits the First Hunt.'};
      if(!s.npcCombat.roster)return {action:{kind:'NPC_PARTY_ENABLE',payload:{}},label:'Enable the persistent party',note:'The hunt requires the actual bonded beast to be a living party companion.'};
      if(s.npcCombat.active)return {action:null,label:'',note:'Finish or retreat from the current NPC encounter before the First Hunt can begin.'};
      const event=s.eventProgression?.records.find(row=>row.eventId==='nq_beasthall_wander'),
       companionId=event?.terminal?.reason==='bonded'?event.terminal.npcId:null;
      if(!companionId||!s.npcCombat.bindings[companionId]||s.npcCombat.bindings[companionId].kind!=='custom')
       return {action:null,label:'',note:'Complete the voluntary Beast Hall bond first; an arbitrary companion does not qualify.'};
      const nav=nextRpgTravelStep(s,BEAST_FIRST_HUNT_LOCATION,BEAST_FIRST_HUNT_AREA);
      if(nav.action)return {action:nav.action,label:nav.label,note:nav.text};
      if(s.actors.pc_001.locationId!==BEAST_FIRST_HUNT_LOCATION||s.actors.pc_001.areaId!==BEAST_FIRST_HUNT_AREA)
       return {action:null,label:'',note:nav.text};
      const beast=s.actors[companionId];
      if(!beast?.alive||beast.locationId!==BEAST_FIRST_HUNT_LOCATION||beast.areaId!==BEAST_FIRST_HUNT_AREA)
       return {action:null,label:'',note:'Bring the living bonded beast into Spirit Spring beside you.'};
      if(!s.npcCombat.roster.members[companionId])
       return {action:{kind:'NPC_PARTY_RECRUIT',payload:{npcId:companionId}},label:'Bring the bonded beast into the party',note:'Only the canonical bonded beast can take part in this local hunt.'};
      const hunt=s.npcCombat.beastFirstHunt;
      if(objective.type==='beast-first-hunt-tracking')
       return {action:{kind:'BEAST_FIRST_HUNT_TRACK',payload:{}},
        label:`Track the corrupted-beast target · ${BEAST_FIRST_HUNT_TRACK_TICKS} ticks`,
        note:'Spirit Spring is an engine-local boundary overlay, not an authored boundary area. This receipt binds a reserved local target and the actual bonded beast; no source map or worldpack data is changed.'};
      if(!hunt?.track)return {action:null,label:'',note:'Track the reserved target before attempting the paired encounter.'};
      return {action:{kind:'BEAST_FIRST_HUNT_BEGIN',payload:{}},
       label:'Begin the paired First Hunt encounter',
       note:`Fight only reserved target ${BEAST_FIRST_HUNT_TARGET_ID} with the verified bonded beast. The ordinary group-combat command cannot create hunt credit; corruption effects, a trust stat, loot, and authored rewards are not simulated.`};
     }
     if(objective.type==='beast-bond-qi-drills'){
     if(!s.worldExploration)return {action:{kind:'WORLD_EXPEDITION_ENABLE',payload:{}},label:'Enable the public-world route',note:'The bonded companion follows on the existing public map.'};
     const event=s.eventProgression?.records.find(row=>row.eventId==='nq_beasthall_wander'),
      companionId=event?.terminal?.reason==='bonded'?event.terminal.npcId:null,
      nav=nextRpgTravelStep(s,BEAST_BOND_QI_LOCATION,npcPositionAt(BEAST_BOND_QI_MENTOR,s.logicalTick,{seed:s.seed})?.areaId);
     if(nav.action)return {action:nav.action,label:nav.label,note:nav.text};
     if(s.actors.pc_001.locationId!==BEAST_BOND_QI_LOCATION)return {action:null,label:'',note:nav.text};
     if(!companionId||!s.npcCombat?.roster?.members[companionId])
      return {action:null,label:'',note:'The living bonded beast must remain in the persistent party.'};
     const count=s.beastBondQiDrills?.sessions.length??0;
     return {action:{kind:'BEAST_BOND_QI_DRILL',payload:{}},
      label:`Shared-qi drill ${count+1}/${BEAST_BOND_QI_SESSIONS} · 8 ticks`,
      note:`Train in ${BEAST_BOND_QI_LOCATION} beside the actual bonded companion while ${BEAST_BOND_QI_MENTOR} is present. No stats, resources, combined technique, or authored reward are granted.`};
    }
   if(objective.type==='mineral-hearing'||objective.type==='mineral-decision'){
    const event=mineralQuestView(s);
    if(!event)return {action:null,label:'',note:'Prepare Spirit Vein Divine Stone through Creator Tools (meet Gwang-Dol and survey the mine), then return here. The chapter only accepts the existing mechanical hearing and decision receipts.'};
    const nav=nextRpgTravelStep(s,MINERAL_LOCATION,MINERAL_AREA);
    if(nav.action)return {action:nav.action,label:nav.label,note:nav.text};
    if(s.actors.pc_001.locationId!==MINERAL_LOCATION||s.actors.pc_001.areaId!==MINERAL_AREA)return {action:null,label:'',note:nav.text};
    const miner=npcPositionAt(MINERAL_MINER,s.logicalTick,{seed:s.seed});
    if((event.phase==='available'||event.phase==='heard')&&miner?.areaId!==MINERAL_AREA)
     return {action:{kind:'WAIT',payload:{ticks:1}},label:'Wait for Gwang-Dol · 1 tick',note:'The mine decision requires Gwang-Dol to be present in the Mining Shaft.'};
    if(objective.type==='mineral-hearing')return event.phase==='available'
     ?{action:{kind:'QUEST_MINERAL_HEAR',payload:{}},label:`Hear Miner Gwang-Dol · 4 ticks`,note:'The sealed reference sample remains in the miner’s custody; no loose stones or payout.'}
     :{action:null,label:'',note:'The miner hearing has already been recorded; continue to the route decision if this chapter accepted it.'};
    return event.phase==='heard'
     ?{action:null,label:'',note:'Choose Alliance report, Remnant Hand research, or a black-market plan only. The existing reducer never performs an actual sale.'}
     :{action:null,label:'',note:'The mineral decision is recorded; file the journey receipt. Sample custody and any later handover remain separate.'};
   }
   if(objective.type==='deployment-drill'){
    const accepted=s.journeyQuests?.records['first-deployment'],contact=s.npcMemory?.contacts?.[FIRST_DEPLOYMENT_SERGEANT];
     if(!contact||(accepted?.acceptedTick!==undefined&&contact.lastSeenTick<=accepted.acceptedTick)){
     const npc=npcPositionAt(FIRST_DEPLOYMENT_SERGEANT,s.logicalTick,{seed:s.seed});
     if(!npc?.areaId)return {action:null,label:'',note:'Sergeant Jin has no mapped public presence.'};
     const nav=nextRpgTravelStep(s,npc.locationId,npc.areaId);
     return nav.action?{action:nav.action,label:nav.label,note:nav.text}:{action:{kind:'MEET_NPC',payload:{name:FIRST_DEPLOYMENT_SERGEANT}},label:'Meet Sergeant Jin · 1 tick',note:nav.text};
    }
    const nav=nextRpgTravelStep(s,'Iron Gate Fortress','Drill Ground');
    if(nav.action)return {action:nav.action,label:nav.label,note:nav.text};
    const drill=firstDeploymentView(s).nextDrill;
    return drill?{action:{kind:'FIRST_DEPLOYMENT_DRILL',payload:{formation:drill}},label:`Drill ${drill.replaceAll('-',' ')} · 8 ticks`,note:'Both source-named formation exercises are required; practice grants no skill level or equipment.'}:{action:null,label:'',note:'The formation drills are recorded.'};
   }
   if(objective.type==='deployment-event'){
    if(!s.worldExploration)return {action:{kind:'WORLD_EXPEDITION_ENABLE',payload:{}},label:'Enable the public-world route',note:'The deployment takes place at the Central Plains grain fields.'};
    const event=firstDeploymentView(s);
    if(event.phase==='ready-to-deploy'){
     const nav=nextRpgTravelStep(s,FIRST_DEPLOYMENT_SITE.location,FIRST_DEPLOYMENT_SITE.area);
     return nav.action?{action:nav.action,label:nav.label,note:nav.text}:{action:{kind:'FIRST_DEPLOYMENT_START',payload:{}},label:'Deploy with the Vanguard · 1 tick',note:nav.text};
    }
    if(event.phase==='deployed')return {action:{kind:'FIRST_DEPLOYMENT_RECON',payload:{}},label:'Read the beasts’ movement · 1 tick',note:'Only committed coordination and corruption evidence advances the event.'};
    if(event.phase==='recon')return {action:{kind:'FIRST_DEPLOYMENT_HOLD',payload:{}},label:'Hold the formation · 4 ticks',note:'The Spear Wall takes pressure and breaks; this costs 2 HP.'};
    if(event.phase==='decision')return {action:null,label:'',note:'The line has broken. Choose whether to obey Jin’s orders or act independently; the choices have different HP and squad-casualty costs.'};
    if(event.phase==='judgment')return {action:null,label:'',note:'Jin’s judgment is recorded. Accept the insignia path if you obeyed orders, or choose to leave Vanguard service.'};
    if(event.phase==='failed')return {action:null,label:'',note:'You were incapacitated in the deployment. No source objective or completion receipt was issued.'};
    return {action:null,label:'',note:event.phase==='completed'?'The deployment event is complete; file its journey receipt.':''};
   }
   return {action:null,label:'',note:'Continue the teacher, study and sparring steps in Your adventure, then return here to file the chapter.'};
 }
 function render(){
  if(disposed)return;
  const state=current.state,nextScope=state?`${current.scopeKey}/${state.campaignId}/${state.branchId}`:'';
  if(scope!==nextScope){scope=nextScope;for(const node of selects.values())node.value='';error='';}
  actions.clear();for(const node of buttons.values()){node.hidden=true;node.disabled=true;}
  part('empty').hidden=!!state?.sourceSystems;part('body').hidden=!state?.sourceSystems;text('error',error);part('error').hidden=!error;renderedStamp=stamp(current);
  if(!state?.sourceSystems)return;
  const source=state.sourceSystems,s=state,pc=s.actors.pc_001,rpg=rpgProgressionView(s),progress=sourceCharacterProgress(s),abilityState=abilityEffectsView(s),expeditions=explorationView(s),world=worldExplorationView(s),modes=gameModeView(s),npcNetwork=npcNetworkView(s),work=worldWorkView(s),recovery=resourceRecoveryView(s),higher=higherCultivationView(s);
  text('status',`${pc.displayName??'Your character'} · ${pc.realmId} · ${pc.locationId}${pc.areaId?' / '+pc.areaId:''} · tick ${s.logicalTick}`);
  const enableReasons=[
   button('enable-rpg',s.rpgProgression?null:{kind:'RPG_ENABLE',payload:{}},'Enable RPG progression · 1 tick'),
   button('enable-curriculum',s.skillCurriculum?null:{kind:'CURRICULUM_ENABLE',payload:{}},'Enable additional skill curriculum'),
              button('enable-abilities',s.abilityEffects?null:{kind:'ABILITY_EFFECTS_ENABLE',payload:{policy:ABILITY_EFFECTS_POLICY_V50}},'Enable additional ability effects'),
               button('upgrade-abilities',s.abilityEffects&&[ABILITY_EFFECTS_POLICY,ABILITY_EFFECTS_POLICY_V2,ABILITY_EFFECTS_POLICY_V3,ABILITY_EFFECTS_POLICY_V4,ABILITY_EFFECTS_POLICY_V5,ABILITY_EFFECTS_POLICY_V6,ABILITY_EFFECTS_POLICY_V7,ABILITY_EFFECTS_POLICY_V8,ABILITY_EFFECTS_POLICY_V9,ABILITY_EFFECTS_POLICY_V10,ABILITY_EFFECTS_POLICY_V11,ABILITY_EFFECTS_POLICY_V12,ABILITY_EFFECTS_POLICY_V13,ABILITY_EFFECTS_POLICY_V14,ABILITY_EFFECTS_POLICY_V15,ABILITY_EFFECTS_POLICY_V16,ABILITY_EFFECTS_POLICY_V17,ABILITY_EFFECTS_POLICY_V18,ABILITY_EFFECTS_POLICY_V19,ABILITY_EFFECTS_POLICY_V20,ABILITY_EFFECTS_POLICY_V21,ABILITY_EFFECTS_POLICY_V22,ABILITY_EFFECTS_POLICY_V23,ABILITY_EFFECTS_POLICY_V24,ABILITY_EFFECTS_POLICY_V25,ABILITY_EFFECTS_POLICY_V26,ABILITY_EFFECTS_POLICY_V27,ABILITY_EFFECTS_POLICY_V28,ABILITY_EFFECTS_POLICY_V29,ABILITY_EFFECTS_POLICY_V30,ABILITY_EFFECTS_POLICY_V31,ABILITY_EFFECTS_POLICY_V32,ABILITY_EFFECTS_POLICY_V33,ABILITY_EFFECTS_POLICY_V34,ABILITY_EFFECTS_POLICY_V35,ABILITY_EFFECTS_POLICY_V36,ABILITY_EFFECTS_POLICY_V37,ABILITY_EFFECTS_POLICY_V38,ABILITY_EFFECTS_POLICY_V39,ABILITY_EFFECTS_POLICY_V40,ABILITY_EFFECTS_POLICY_V41,ABILITY_EFFECTS_POLICY_V42,ABILITY_EFFECTS_POLICY_V43,ABILITY_EFFECTS_POLICY_V44,ABILITY_EFFECTS_POLICY_V45,ABILITY_EFFECTS_POLICY_V46,ABILITY_EFFECTS_POLICY_V47,ABILITY_EFFECTS_POLICY_V48,ABILITY_EFFECTS_POLICY_V49].includes(s.abilityEffects.policy)?{kind:'ABILITY_EFFECTS_UPGRADE',payload:{policy:ABILITY_EFFECTS_POLICY_V50}}:null,'Upgrade ability policy · add a Qi-classified Soul Ward Ritual defense'),
   button('enable-quests',s.journeyQuests?null:{kind:'JOURNEY_QUESTS_ENABLE',payload:{}},'Enable journey chapters'),
   button('enable-expeditions',s.exploration?null:{kind:'EXPEDITION_ENABLE',payload:{}},'Enable regional expeditions')
  ].filter(Boolean);
  text('enable-note',enableReasons.length?[...new Set(enableReasons)].join(' '):'Enabled systems are retained in this campaign. Opening these controls does not advance time.');
  text('growth',rpg?.enabled?`Level ${progress?.level??1} · HP ${pc.hp}/${pc.maxHp} · Qi ${pc.qi}/${pc.maxQi} · Willpower ${rpg.willpower}/${rpg.maxWillpower}. Trait points: ${rpg.traitPoints}.`:'Enable RPG progression to use Willpower, earned traits, mortal awakening and seclusion.');
  const modifiers=rpg?.modifiers; text('modifiers',modifiers?`Combat adjustments: hit ${modifiers.hit}, defense ${modifiers.defense}, physical damage ${modifiers.physicalDamage}, Qi damage ${modifiers.qiDamage}, armor ${modifiers.armor}.`:'');
  const traitOptions=rpg?.traitOptions??[];options('trait',traitOptions.map(row=>({value:row.name,label:row.name})));
  const selectedTrait=traitOptions.find(row=>row.name===select('trait').value),traitReason=button('trait',selectedTrait?{kind:'RPG_SELECT_TRAIT',payload:{name:selectedTrait.name}}:null,'Choose trait · 1 point · 1 tick');
  text('trait-note',traitReason||(rpg?.enabled?`Earned traits: ${rpg.earnedTraits?.join(', ')||'none yet'}.`:''));
  const mortal=pc.realmId==='Uncultivated';text('awakening',rpg?.enabled?(rpg.awakened?'This character has awakened into cultivation.':mortal?`Train Qi Circulation and Meditation, then consult Headmaster Liang. Consultation costs ${RPG_POLICY.awakeningPrice} stones; awakening uses ${RPG_POLICY.awakeningWillpower} Willpower.`:'This character already cultivates Qi.'):'Awakening becomes available after enabling RPG progression.');
  if(rpg?.enabled&&mortal&&rpg.mentor){
   const mentor=npcPositionAt(rpg.mentor.name,s.logicalTick,{seed:s.seed}),nav=nextRpgTravelStep(s,mentor?.locationId??rpg.mentor.locationId,mentor?.areaId??rpg.mentor.areaId);navigation('mentor-route',nav);
   button('mentor-meet',{kind:'MEET_NPC',payload:{name:rpg.mentor.name}});
   const preparation=button('awakening-prepare',rpg.awakeningPrepared?null:{kind:'RPG_AWAKEN_PREPARE',payload:{}}),awakening=button('awaken',rpg.awakeningPrepared?{kind:'RPG_AWAKEN',payload:{}}:null);
   if(preparation||awakening)text('awakening',`${part('awakening').textContent??''} ${preparation||awakening}`);
  }else text('mentor-route','');
  const caveNames=Object.keys(RPG_SECLUSION_AREAS).filter(name=>world?.enabled?WORLD_EXPEDITION_LOCATIONS[name]?.realm===world.realm:Object.hasOwn(EXPLORATION_LOCATIONS,name)||pc.locationId===name);options('cave',caveNames.map(name=>({label:name,value:name})));
  const cave=select('cave').value;if(cave)navigation('cave-route',nextRpgTravelStep(s,cave,RPG_SECLUSION_AREAS[cave]));
  text('seclusion',rpg?.enabled?`Meditation depth ${rpg.meditationDepth}/5. ${rpg.seclusion?'Seclusion is active; travel or unrelated actions can interrupt it.':'Enter a mapped chamber to begin.'}`:'Enable RPG progression to enter seclusion.');
  const seclusionReasons=[];
  for(const [key,kind] of [['seclusion-enter','SECLUSION_ENTER'],['seclusion-advance','SECLUSION_ADVANCE'],['seclusion-hold','SECLUSION_HOLD'],['seclusion-emerge','SECLUSION_EMERGE']]){
   const option=rpg?.enabled?rpg.options.find(row=>row.kind===kind):null;
   const show=!!option&&(kind==='SECLUSION_ENTER'?!rpg?.meditationDepth:!!rpg?.meditationDepth);
   const reason=button(key,show?{kind,payload:{}}:null);if(reason)seclusionReasons.push(reason);
   if(show&&option?.gate?.falter)seclusionReasons.push(`The next attempt will falter and spend ${option.gate.willpowerCost} Willpower because Meditation practice is insufficient.`);
  }
  text('seclusion-note',[...new Set(seclusionReasons)].join(' ')||(rpg?.enabled?'Watch Willpower at deep stages. Emerge deliberately to avoid depletion and deviation.':''));
  const curriculum=skillCurriculumOptions(s);options('curriculum',curriculum.map(row=>({value:row.name,label:`${row.name}${row.learned?' · level '+row.level:''}`})));
  const chosen=curriculum.find(row=>row.name===select('curriculum').value),curriculumReason=button('curriculum',chosen?{kind:chosen.kind,payload:{name:chosen.name}}:null,chosen?`${chosen.learned?'Practise':'Study'} ${chosen.name} · ${chosen.price?chosen.price+' stones · ':''}${chosen.qi?chosen.qi+' Qi · ':''}${chosen.ticks} ticks`:'');
  text('curriculum-note',chosen?curriculumReason||`Earned skill level ${chosen.level}. Learning adds access; it does not repeat starting items or currency.`:'Enable the additional skill curriculum to see its supported skills.');
   options('ability',NEW_ABILITY_NAMES.map(name=>({value:name,label:name})));const abilityName=select('ability').value,learned=source.learnedAbilities.includes(abilityName);
   const ability=abilityEffectOptions(s).find(row=>row.name===abilityName),effect=ability?.effect??ABILITY_EFFECTS[abilityName],targetIds=ability?.targetIds??(effect?.target==='self'?['pc_001']:[]);
   options('target',targetIds.map(id=>({value:id,label:`${s.actors[id].displayName??id} · ${s.actors[id].hp}/${s.actors[id].maxHp} HP${ability?.effect.qi===undefined?'':` · ${s.actors[id].qi}/${s.actors[id].maxQi} Qi`}`})));
  part('target-label').hidden=effect?.target==='self';
         const policyNote=!s.abilityEffects?'New opt-ins use the current versioned policy.':s.abilityEffects.policy===ABILITY_EFFECTS_POLICY?'Legacy v1; upgrade explicitly for bounded Qi recovery and bonded-companion effects.':s.abilityEffects.policy===ABILITY_EFFECTS_POLICY_V2?'Policy v2; upgrade explicitly for bonded Qi and Vitality transfers.':s.abilityEffects.policy===ABILITY_EFFECTS_POLICY_V3?'Policy v3; upgrade explicitly for bonded Vitality sharing.':s.abilityEffects.policy===ABILITY_EFFECTS_POLICY_V4?'Policy v4; upgrade explicitly to require a co-present bond for Beast Bond Strike.':s.abilityEffects.policy===ABILITY_EFFECTS_POLICY_V5?'Policy v5; upgrade explicitly for bounded two-sided Qi recovery with the bonded companion.':s.abilityEffects.policy===ABILITY_EFFECTS_POLICY_V6?'Policy v6; upgrade explicitly for a bounded single-target pressure-point Qi seal.':s.abilityEffects.policy===ABILITY_EFFECTS_POLICY_V42?'Policy v42; upgrade explicitly for capped Spring Recovery Soak HP and meridian recovery.':s.abilityEffects.policy===ABILITY_EFFECTS_POLICY_V43?'Policy v43; upgrade explicitly for Bell-Frame Resonance Qi-hit halving.':s.abilityEffects.policy===ABILITY_EFFECTS_POLICY_V44?'Policy v44; upgrade explicitly for a bounded Earthquake Cleave strike and stagger.':s.abilityEffects.policy===ABILITY_EFFECTS_POLICY_V45?'Policy v45; upgrade explicitly for a bounded Void Qi palm strike with partial armor pierce.':s.abilityEffects.policy===ABILITY_EFFECTS_POLICY_V46?'Policy v46; upgrade explicitly for the Mercy Art - Karmic Shield self ward.':s.abilityEffects.policy===ABILITY_EFFECTS_POLICY_V47?'Policy v47; upgrade explicitly for Victory Qi Absorption after a fresh validated NPC-combat kill.':s.abilityEffects.policy===ABILITY_EFFECTS_POLICY_V48?'Policy v48; upgrade explicitly for empty-reserve Vitality Conversion.':s.abilityEffects.policy===ABILITY_EFFECTS_POLICY_V49?'Policy v49; upgrade explicitly for the one-hit Mirror Image Defense ward.':s.abilityEffects.policy===ABILITY_EFFECTS_POLICY_V50?'Current policy adds a one-hit Qi-classified Soul Ward Ritual ward; it does not distinguish soul or mental attacks.':'This older policy retains its versioned mappings; upgrade explicitly to unlock newer bounded components.';
   text('ability-status',`${abilityState.mapped} additional ability components. Available ability points: ${progress?.abilityAvailable??0}. ${policyNote}`);
  text('ability-scope',effect?`${effect.scope}. ${effect.limits.join('. ')}.`:'');
  const requirements=REGISTRY.abilities[abilityName]?.requirements??[];text('ability-cost','Prerequisites / use costs: '+requirements.map(r=>`${r.amount} ${r.variable??r.type}`).join(', ')+'.');
  const learnReason=button('ability-learn',abilityName&&!learned?{kind:'SOURCE_LEARN_ABILITY',payload:{name:abilityName}}:null);
  const payload=effect?.target==='self'?{name:abilityName}:{name:abilityName,targetId:select('target').value};
  const useReason=button('ability-use',abilityName&&learned?{kind:'ABILITY_EXECUTE',payload}:null);
  button('ability-power',learned&&effect?.target==='enemy'&&!s.sourcePower?{kind:'COMBAT_POWER_ENABLE',payload:{}}:null);
  text('ability-note',learnReason||useReason||(learned?'Ready to use the implemented effect.':'Spend an earned ability point once the prerequisites are satisfied.'));
  text('ability-active',abilityState.active.map(a=>`${a.name} → ${s.actors[a.targetId]?.displayName??a.targetId}, until tick ${a.expiresAt}${a.hitsRemaining?', '+a.hitsRemaining+' guarded hits':''}`).join('; ')||'No additional ability effect is active.');
  const recoveryEnableReason=button('enable-recovery',recovery?.enabled?null:{kind:'RESOURCE_RECOVERY_ENABLE',payload:{}});
  text('recovery-status',recovery?.enabled?`Normal elapsed time recovers up to ${RESOURCE_RECOVERY_TERMS.hpPerTick} HP and ${RESOURCE_RECOVERY_TERMS.qiPerTick} Qi per tick when recovery is allowed. Full rests: ${recovery.fullRests}; stones consumed: ${recovery.stonesConsumed}.`:'Enable natural recovery to regain HP and Qi as time advances, rest fully at safe shelters, and consume Spirit Stones for Qi.');
  const shelterNames=Object.keys(RESOURCE_RECOVERY_SHELTERS).filter(name=>world?.enabled?WORLD_EXPEDITION_LOCATIONS[name]?.realm===world.realm:Object.hasOwn(EXPLORATION_LOCATIONS,name)||pc.locationId===name).sort((a,b)=>a===pc.locationId?-1:b===pc.locationId?1:a.localeCompare(b));
  options('shelter',shelterNames.map(name=>({value:name,label:`${name} / ${RESOURCE_RECOVERY_SHELTERS[name]}`})));
  const shelter=select('shelter').value;if(shelter)navigation('recovery-route',nextRpgTravelStep(s,shelter,RESOURCE_RECOVERY_SHELTERS[shelter]));
  const fullRestReason=button('full-rest',recovery?.enabled?{kind:'RESOURCE_FULL_REST',payload:{}}:null,`Full rest · ${RESOURCE_RECOVERY_TERMS.fullRestTicks} ticks`);
  const stoneReason=button('consume-stone',recovery?.enabled?{kind:'RESOURCE_CONSUME_STONE',payload:{}}:null,`Consume ${RESOURCE_RECOVERY_TERMS.stonePrice} stone · +${RESOURCE_RECOVERY_TERMS.stoneQi} Qi · ${RESOURCE_RECOVERY_TERMS.stoneTicks} tick`);
  text('recovery-note',[recoveryEnableReason,fullRestReason,stoneReason,recovery?.enabled?'Stone Qi is applied before ordinary elapsed-time recovery. Full rest also lets Willpower recover under its ordinary rules.':''].filter(Boolean).join(' '));
  const higherEnableReason=button('enable-higher',higher?.enabled?null:{kind:'HIGHER_CULTIVATION_ENABLE',payload:{}}),stage=higher?.stage,nextStage=higher?.next;
  text('higher-status',higher?.enabled?`${stage?.label??pc.realmId} · cultivation progress ${pc.cultivationProgress}/100 · ${higher.attempts} advancement attempts. ${stage?.complete?'The supported cultivation sequence is complete.':''}`:'This path follows the final Dao Seeking stage through six immortal realms, each with four stages. Enabling it grants no realm or resources.');
  text('higher-requirements',nextStage?`Next: ${nextStage.label}. Requires ${nextStage.qi} Qi, ${nextStage.willpower} Willpower, ${nextStage.meridian} meridian integrity, ${nextStage.progress} cultivation progress, Qi Circulation ${nextStage.qiCirculation} and Meditation ${nextStage.meditation}. Cost: ${nextStage.qiCost} Qi, ${nextStage.willpower} Willpower${nextStage.fee?', '+nextStage.fee+' stones':''}; 1 tick.`:'');
  const higherReason=button('higher-advance',higher?.enabled&&nextStage?{kind:'HIGHER_CULTIVATION_ADVANCE',payload:{}}:null,nextStage?`${nextStage.major?'Attempt breakthrough to':'Advance to'} ${nextStage.label}`:'');
  text('higher-note',[higherEnableReason,higherReason,nextStage?.major?`A failed major breakthrough still spends its costs and injures ${HIGHER_CULTIVATION_POLICY.failHpPercent}% of maximum HP and ${HIGHER_CULTIVATION_POLICY.failMeridian} meridian integrity.`:'',higher?.enabled?'Cultivation changes do not grant location travel, loot or a story outcome.':''].filter(Boolean).join(' '));
  options('destination',Object.keys(EXPLORATION_LOCATIONS).sort().map(name=>({value:name,label:name})));const destination=select('destination').value;
  const destinationAreas=destination?Object.keys((/** @type {Record<string,Record<string,unknown>>} */(areaMap))[destination]??{}):[];options('area',destinationAreas.map(area=>({value:area,label:area})));
  const goal=select('area').value||EXPLORATION_LOCATIONS[destination]?.entryArea;
  text('expedition-status',expeditions?.enabled?`${expeditions.locations} entry points · ${expeditions.visited} visited · ${expeditions.trips} expedition trips · ${expeditions.surveys} surveys.`:'Enable expeditions to return to the academy and reach the mapped meditation caves.');
  if(destination){const nav=nextRpgTravelStep(s,destination,goal);text('expedition-route',nav.text);const routeReason=button('expedition-step',nav.action,nav.label);text('expedition-note',routeReason||'One click follows one route edge. Itinerary durations use local gameplay rules.');}
  const surveyReason=button('survey',s.exploration?{kind:'EXPEDITION_SURVEY',payload:{}}:null);button('survey-wait',surveyReason===explainRpgReason('EXPLORATION_SURVEY_COOLDOWN')?{kind:'WAIT',payload:{ticks:8}}:null);
  if(surveyReason)text('expedition-note',`${part('expedition-note').textContent??''} ${surveyReason}`);
  const worldEnableReason=button('enable-world',world?.enabled?null:{kind:'WORLD_EXPEDITION_ENABLE',payload:{}});
  const npcNetworkReason=button('enable-npc-network',npcNetwork.enabled?null:{kind:'NPC_NETWORK_ENABLE',payload:{}});
  text('npc-network-note',npcNetwork.enabled?`Expanded NPC contacts enabled. Public residents of locations without subareas can now be met through Scene & NPCs. Contacts: ${npcNetwork.contacts}/${npcNetwork.capacity}.`:`Enable the expanded network to meet public residents at simple locations and retain more contacts. ${npcNetworkReason}`);
  text('world-status',`${world?.currentRealmLocations??0} public destinations in ${world?.realm??'the current realm'}; ${world?.publicLocations??346} across all three realm maps. ${world?.enabled?`${world.visited} recorded visits · ${world.trips} trips · ${world.surveys} surveys.`:'Enable this navigator separately to use the complete public map of the current realm.'}`);
  options('world-destination',(world?.destinations??[]).map(row=>({value:row.name,label:`${row.name} · ${row.region}${row.entryArea===null?' · no subareas':''}`})));
  const worldDestination=select('world-destination').value,worldEntry=WORLD_EXPEDITION_LOCATIONS[worldDestination]?.entryArea;
  const worldAreas=worldDestination?Object.keys((/** @type {Record<string,Record<string,unknown>>} */(areaMap))[worldDestination]??{}):[];
  options('world-area',worldAreas.length?worldAreas.map(area=>({value:area,label:area})):[{value:'',label:'Whole location · no authored subareas'}]);
  if(worldDestination){const nav=world?.enabled?nextRpgTravelStep(s,worldDestination,select('world-area').value||worldEntry):{text:'Enable public-world expeditions to plan this journey.',action:null,label:''};text('world-route',nav.text);const reason=button('world-step',nav.action,nav.label);text('world-note',[worldEnableReason,reason].filter(Boolean).join(' ')||'Each click traverses one itinerary edge; local area movement retains the source paths.');}
  const worldSurveyReason=button('world-survey',world?.enabled?{kind:'WORLD_EXPEDITION_SURVEY',payload:{}}:null);
  button('world-wait',worldSurveyReason===explainRpgReason('WORLD_EXPEDITION_SURVEY_COOLDOWN')?{kind:'WAIT',payload:{ticks:8}}:null);
  if(worldSurveyReason)text('world-note',`${part('world-note').textContent??''} ${worldSurveyReason}`);
  options('world-realm',(world?.admissions??[]).map(row=>({value:row.toRealm,label:row.toRealm})));const admission=world?.admissions.find(row=>row.toRealm===select('world-realm').value);
  text('world-admission',admission?`${admission.requirement} Crossing is not supported; changing cultivation rank does not move your character between realms.`:'');
  const workJobs=work.jobs.filter(row=>row.realm===world?.realm);options('work-job',workJobs.map(row=>({value:row.id,label:`${row.label} · ${row.issuer}`})));
  if(work.active&&workJobs.some(row=>row.id===work.active?.jobId))select('work-job').value=work.active.jobId;
  const workJob=workJobs.find(row=>row.id===select('work-job').value),pendingWages=work.active?.pending;
  const shortShift=work.rate.ticks,longShift=work.rate.shiftOptions[1],shortWage=work.rate.stones,longWage=longShift/shortShift*shortWage;
  text('work-terms',`Local engine day-labor policy: ${shortWage} Spirit Stones per ${shortShift} work ticks; a ${longShift}-tick shift earns ${longWage} stones. No up-front fee or Qi cost. Wages are paid only by Collect wages. This work does not complete an authored quest or grant faction access.`);
  text('work-status',work.enabled?`Wallet: ${s.wallets.pc_001.spirit_stones} Spirit Stones. Work earned: ${work.earned}; paid: ${work.collected} across ${work.collections} receipts. ${work.active?(pendingWages?`${pendingWages.amount} stones await collection for ${pendingWages.ticks} work ticks.`:`Accepted: ${workJob?.label??work.active.jobId}. Choose a shift.`):'No active work request. Meet a local issuer, then accept a request.'}`:'Enable public-world expeditions and the expanded NPC network, then enable World work. One public work issuer is available in each world realm.');
  const workReasons=[button('enable-work',work.enabled?null:{kind:'WORLD_WORK_ENABLE',payload:{}})];
  if(workJob){
   workReasons.push(navigation('work-route',nextRpgTravelStep(s,workJob.locationId,workJob.areaId||null)));
   workReasons.push(button('work-meet',work.enabled&&!workJob.met?{kind:'MEET_NPC',payload:{name:workJob.issuer}}:null,`Meet ${workJob.issuer} · 1 tick`));
  }else text('work-route','No supported work issuer is available in this world realm.');
  workReasons.push(button('work-accept',work.enabled&&workJob?{kind:'WORLD_WORK_ACCEPT',payload:{jobId:workJob.id}}:null));
  workReasons.push(button('work-shift-short',work.enabled?{kind:'WORLD_WORK_SHIFT',payload:{ticks:shortShift}}:null,`Work ${shortShift} ticks · earn ${shortWage} stones`));
  workReasons.push(button('work-shift-long',work.enabled?{kind:'WORLD_WORK_SHIFT',payload:{ticks:longShift}}:null,`Work ${longShift} ticks · earn ${longWage} stones`));
  workReasons.push(button('work-collect',work.enabled?{kind:'WORLD_WORK_COLLECT',payload:{}}:null,`Collect ${pendingWages?.amount??0} stones · 0 ticks`));
  text('work-note',[...new Set(workReasons.filter(Boolean)),pendingWages?'Return to the issuer if needed, then collect this payment once. Collection closes the request.':work.enabled?'Travel, meeting, acceptance, work and payment are separate actions. Waiting alone does not earn wages.':'World work is optional; enabling it grants no stones.'].join(' '));
  options('game-mode',modes.options.map(row=>({value:row.name,label:`${row.name} · ${row.difficulty}`})));const mode=modes.options.find(row=>row.name===select('game-mode').value);
  text('mode-description',mode?.description??'');const modeReason=button('mode-select',mode?{kind:'GAME_MODE_SELECT',payload:{name:mode.name}}:null);
  text('mode-note',[`Selected: ${modes.selected??'default campaign guidance'}. Narration guidance only; no numeric difficulty, loot or spawn modifier.`,modeReason].filter(Boolean).join(' '));
  const questRows=journeyQuestView(s),preparations=Object.values(JOURNEY_QUESTS).filter(q=>q.scope==='preparation').length,verified=Object.values(JOURNEY_QUESTS).length-preparations;
  text('quest-note',s.journeyQuests?`Accept a chapter before its objectives. ${preparations} chapters cover preparation; ${verified} record verified outcomes. Filing a receipt grants no duplicate reward.`:'Enable journey chapters to track ordered mechanical objectives.');
  for(const [id,card] of chapters){
   const q=questRows.find(row=>row.id===id),def=JOURNEY_QUESTS[id];card.root.hidden=!q;if(!q)continue;
   card.status.textContent=q.phase.replaceAll('_',' ').toLowerCase();card.objectives.textContent=q.objectives.map(o=>`${o.completed}/${o.target} · ${o.label}`).join('\n');
   const stepReason=button(`quest-${id}-step`,q.kind?{kind:q.kind,payload:{questId:id}}:null,q.kind==='JOURNEY_QUEST_ACCEPT'?'Accept chapter · 1 tick':'File completion receipt · 1 tick');
   let next={action:/** @type {RpgManualAction|null} */(null),label:'',note:''};
   if(q.phase==='AVAILABLE'&&q.reason==='JOURNEY_QUEST_LOCATION_REQUIRED'){const nav=nextRpgTravelStep(s,def.location,EXPLORATION_LOCATIONS[def.location]?.entryArea);next={action:nav.action,label:nav.label,note:nav.text};}
    if(q.phase==='ACTIVE'){const currentObjective=q.objectives.find(o=>o.completed<o.target),objective=def.objectives.find(o=>o.id===currentObjective?.id);if(objective)next=objectiveStep(s,currentObjective?.locationId?{...objective,locationId:currentObjective.locationId}:objective);}
    const nextReason=button(`quest-${id}-next`,next.action,next.label);card.note.textContent=[stepReason,next.note,nextReason].filter(Boolean).join(' ');
    if(id==='first-deployment'){
     const event=firstDeploymentView(s);
     button('deployment-obey',event.phase==='decision'?{kind:'FIRST_DEPLOYMENT_DECIDE',payload:{choice:'obey-orders'}}:null,'Obey Jin’s orders · 4 HP · 2 casualties');
     button('deployment-independent',event.phase==='decision'?{kind:'FIRST_DEPLOYMENT_DECIDE',payload:{choice:'independent-action'}}:null,'Act independently · 8 HP · 1 casualty');
     button('deployment-insignia',event.phase==='judgment'&&event.choice==='obey-orders'?{kind:'FIRST_DEPLOYMENT_JUDGMENT',payload:{path:'accept-insignia'}}:null,'Accept the insignia path');
     button('deployment-depart',event.phase==='judgment'?{kind:'FIRST_DEPLOYMENT_JUDGMENT',payload:{path:'go-own-way'}}:null,'Go your own way');
    }
    if(id==='fading-soil'){
     const event=fadingSoilView(s);
     button('soil-sustainable',event.phase==='response'?{kind:'FADING_SOIL_RESPONSE',payload:{choice:'sustainable-farming'}}:null,'Commit sustainable farming');
     button('soil-direct-vein',event.phase==='response'?{kind:'FADING_SOIL_RESPONSE',payload:{choice:'direct-spirit-vein-access'}}:null,'Commit direct spirit-vein access');
    }
    if(id==='spirit-vein-divine-stone'){
     const event=mineralQuestView(s);
     button('mineral-alliance',event?.phase==='heard'?{kind:'QUEST_MINERAL_DECIDE',payload:{route:'alliance'}}:null,MINERAL_ROUTES.alliance.label);
     button('mineral-research',event?.phase==='heard'?{kind:'QUEST_MINERAL_DECIDE',payload:{route:'research'}}:null,MINERAL_ROUTES.research.label);
     button('mineral-blackmarket',event?.phase==='heard'?{kind:'QUEST_MINERAL_DECIDE',payload:{route:'blackmarket'}}:null,MINERAL_ROUTES.blackmarket.label);
    }
    if(id==='poison-antidote-emergency'){
     const event=antidoteQuestView(s);
     button('antidote-consult',event?.phase==='available'?{kind:'QUEST_ANTIDOTE_CONSULT',payload:{}}:null,'Consult Poison Sage Mu · 4 ticks');
     for(const [lot,rule] of Object.entries(ANTIDOTE_LOTS)){
      const key=`antidote-${lot}`;
       button(key,event?.phase==='collecting'&&!event.lots.some(collected=>collected===lot)?{kind:'QUEST_ANTIDOTE_GATHER',payload:{lot}}:null,`Collect ${rule.label} · ${rule.hp} HP · ${rule.ticks} ticks`);
     }
     button('antidote-brew',event?.phase==='gathered'?{kind:'QUEST_ANTIDOTE_BREW',payload:{}}:null,'Assist supervised brewing · 24 ticks');
     button('antidote-treat',event?.phase==='brewed'?{kind:'QUEST_ANTIDOTE_TREAT',payload:{}}:null,'Assist local treatment · 4 ticks');
    }
    if(id==='frontier-siege'){
     const defense=frontierDefenseView(s),seal=frontierSealView(s);
     button('frontier-begin',defense?.phase==='ready'?{kind:'QUEST_FRONTIER_BEGIN',payload:{}}:null,'Begin local vanguard defense');
     button('frontier-inspect',seal?.phase==='available'?{kind:'QUEST_SEAL_INSPECT',payload:{}}:null,'Inspect exterior ward support · 8 ticks');
     for(const [choice,rule] of Object.entries(SEAL_CHOICES)){
      button(`frontier-${choice}`,seal?.phase==='inspected'?{kind:'QUEST_SEAL_RESOLVE',payload:{choice}}:null,`${rule.label} · ${rule.ticks} ticks`);
     }
    }
     if(id==='beast-tide-rising'){
      const event=beastTideView(s);
      button('beast-tide-supplies',event?.phase==='available'&&event.local?{kind:'QUEST_FIELD_EVENT_HELP',payload:{questId:'Beast Tide Rising',choice:'supplies'}}:null,`${FIELD_HELP.supplies.label} · ${FIELD_HELP.supplies.ticks} ticks · ${FIELD_HELP.supplies.hp} HP`);
      button('beast-tide-path',event?.phase==='available'&&event.local?{kind:'QUEST_FIELD_EVENT_HELP',payload:{questId:'Beast Tide Rising',choice:'path'}}:null,`${FIELD_HELP.path.label} · ${FIELD_HELP.path.ticks} ticks`);
     }
     if(id===FORTUNE_TELLER_READING_ID){
      const choiceReady=q.phase==='ACTIVE'&&q.objectives.some(o=>o.id==='record_local_response_choice'&&o.completed<o.target)&&
       !!s.fortuneTellerReading?.receipt&&!fortuneTellerProphecyChoiceOf(s)?.receipt;
      for(const choice of FORTUNE_TELLER_PROPHECY_CHOICES)
       button(`fortune-choice-${choice}`,choiceReady?{kind:'FORTUNE_TELLER_PROPHECY_CHOOSE',payload:{choice}}:null,
        `Record local choice: ${choice}`);
     }
   }
  for(const node of selects.values())node.disabled=current.busy||inFlight||!pc.alive||!node.options.length;
  if(work.active)select('work-job').disabled=true;
 }
 /** @param {Event} event */
 const onClick=event=>{
  const node=delegatedButton(event,'button[data-rpg-action]');if(!node||disposed||!root.isConnected||inFlight)return;
  const latest=ui.getStatus();if(latest.busy||stamp(latest)!==renderedStamp){current=latest;render();return;}
  const action=actions.get(node.dataset.rpgAction??'');if(!action||!latest.state||!ready(latest.state,action).ok)return;
  inFlight=true;error='';current=latest;render();
  void (async()=>{try{await ui.onAction(action.kind,structuredClone(action.payload));}catch(e){error=e instanceof Error?e.message:String(e);}finally{inFlight=false;current=ui.getStatus();render();}})();
 };
 const onChange=()=>{current=ui.getStatus();render();};
 root.addEventListener('click',onClick);root.addEventListener('change',onChange);render();
 return {refresh(/** @type {RpgAdventureStatus=} */ next){current=next??ui.getStatus();render();},dispose(){disposed=true;actions.clear();root.removeEventListener('click',onClick);root.removeEventListener('change',onChange);}};
}
