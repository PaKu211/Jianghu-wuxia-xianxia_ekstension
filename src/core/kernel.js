import {HUA_CULTIVATION_ENABLE,assertHuaCultivation,previewHuaCultivation,applyHuaCultivation,applyHuaMeditation} from '../world/mount-hua-cultivation.js';
import {HUA_RESPONSE_KINDS,assertHuaResponse,previewHuaResponse,applyHuaResponse,advanceHuaResponse} from '../world/mount-hua-response.js';
import {SEAL_FIELD_KINDS,assertSealField,previewSealField,applySealField,advanceSealField} from '../world/seal-field.js';
import {CLEANSING_KINDS,assertCleansing,previewCleansing,applyCleansing,advanceCleansing} from '../world/cleansing.js';
import {ALPHA_KINDS,assertAlpha,previewAlpha,applyAlpha,advanceAlpha} from '../world/alpha-plea.js';
import {DEN_KINDS,assertDen,previewDen,applyDen,advanceDen} from '../world/corrupted-den.js';
import {FIRST_WAVE_KINDS,assertFirstWave,previewFirstWave,applyFirstWave,advanceFirstWave} from '../world/first-wave.js';
import {ALCHEMY_TRIAL_KINDS,assertAlchemyTrial,previewAlchemyTrial,applyAlchemyTrial} from '../world/alchemy-trial.js';
import {PILL_TOWER_INITIATION_KINDS,assertPillTowerInitiation,previewPillTowerInitiation,applyPillTowerInitiation} from '../world/pill-tower-initiation.js';
import {DRINKING_CHALLENGE_KINDS,assertDrinkingChallenge,previewDrinkingChallenge,applyDrinkingChallenge} from '../world/drinking-challenge.js';
import {NASCENT_SOUL_CORE_PREPARATION_KINDS,assertNascentSoulPreparation,previewNascentSoulPreparation,applyNascentSoulPreparation} from '../world/nascent-soul-preparation.js';
import {CORE_FORMATION_PREPARATION_KINDS,assertCoreFormationPreparation,previewCoreFormationPreparation,applyCoreFormationPreparation} from '../world/core-formation-preparation.js';
import {BEAST_BOND_QI_KINDS,assertBeastBondQiDrills,previewBeastBondQiDrill,applyBeastBondQiDrill} from '../world/beast-bond-qi.js';
import {VOID_WALKER_BRIEFING_KINDS,assertVoidWalkerBriefing,previewVoidWalkerBriefing,applyVoidWalkerBriefing} from '../world/void-walker-briefing.js';
import {FORTUNE_TELLER_READING_KINDS,assertFortuneTellerReading,previewFortuneTellerReading,applyFortuneTellerReading} from '../world/fortune-teller-reading.js';
import {FORTUNE_TELLER_PROPHECY_KINDS,assertFortuneTellerProphecyChoice,previewFortuneTellerProphecyChoice,applyFortuneTellerProphecyChoice} from '../world/fortune-teller-prophecy-choice.js';
import {FIRST_DEPLOYMENT_KINDS,assertFirstDeployment,previewFirstDeployment,applyFirstDeployment} from '../world/first-deployment.js';
import {FADING_SOIL_KINDS,assertFadingSoil,previewFadingSoil,applyFadingSoil} from '../world/fading-soil.js';
import {PROGRESSION_KINDS,assertCanonicalProgression,previewCanonicalProgression,applyCanonicalProgression,advanceCanonicalProgression} from '../world/canonical-progression.js';
import {STORY_KINDS,assertProceduralStory,previewProceduralStory,applyProceduralStory,advanceProceduralStory} from '../world/procedural-story.js';
import {MARKET_KINDS,assertRegionalMarket,previewRegionalMarket,applyRegionalMarket,advanceRegionalMarket} from '../world/regional-market.js';
import {AGRICULTURE_KINDS,assertRegionalAgriculture,previewRegionalAgriculture,applyRegionalAgriculture,advanceRegionalAgriculture} from '../world/regional-agriculture.js';
import {RESOLUTION_KINDS,assertQuestResolution,previewQuestResolution,applyQuestResolution,advanceFrontierWatch,advanceQuestExpeditions} from '../world/quest-resolution.js';
import {TRIGGER_QUEST_KINDS,assertTriggerQuests,previewTriggerQuest,applyTriggerQuest,advanceTriggerQuests} from '../world/trigger-quests.js';
import {AUTHORED_EVENT_KINDS,assertAuthoredEventRuntime,previewAuthoredEvent,applyAuthoredEvent,advanceAuthoredEvents} from '../world/authored-event-runtime.js';
import {OPPORTUNITY_KINDS,assertWorldOpportunities,previewOpportunity,applyOpportunity,advanceWorldOpportunities} from '../world/dynamic-opportunities.js';
import {advanceNpcStory} from '../world/npc-story.js';
import {advanceDormantNpcObjectives,advanceNpcSuccession} from '../world/npc-goals.js';
import {changes,applyPatch} from './state-patch.js';
import {sealEvent} from './event-contracts.js';
import {captureCommand} from './command-contracts.js';
import {assertCharacterCreation,previewCharacterCreation,applyCharacterCreation} from '../source-systems/character-creation.js';
import {previewExtendedCharacterCreation,applyExtendedCharacterCreation} from '../source-systems/extended-character-creation.js';
import {assertCharacterJourney,previewCharacterDeparture,applyCharacterDeparture} from '../world/character-journey.js';
import {assertRestRecovery,previewRestRecovery,applyRestRecovery} from '../world/rest-recovery.js';
import {assertTrainingSpar,previewTrainingSpar,applyTrainingSpar} from '../world/training-spar.js';
import {assertWalking,previewWalking,applyWalking} from '../world/walking.js';
import {assertSkillLearning,previewSkillLearning,applySkillLearning} from '../source-systems/skill-learning.js';
import {FIRST_LESSON_KINDS,assertFirstLesson,previewFirstLesson,applyFirstLesson} from '../world/first-lesson.js';
import {PRODUCTION_KINDS,assertProduction,previewProduction,applyProduction,advanceProduction} from '../source-systems/production.js';
import {RELATION_KINDS,assertRelationships,previewRelationship,applyRelationship,advanceRelationships} from '../world/relationships.js';
import {NARRATIVE_KINDS,assertNarrativeAdjudication,previewNarrativeAdjudication,applyNarrativeAdjudication} from '../world/narrative-adjudication.js';
import {assertAmbientEvents,previewAmbientEnable,enableAmbientEvents,advanceAmbientEvents} from '../world/canonical-events.js';
import {QUEST_KINDS,assertCanonicalQuest,previewCanonicalQuest,acceptCanonicalQuest,advanceCanonicalQuest} from '../world/canonical-quests.js';
import {CONTRACT_KINDS,assertContracts,previewContract,applyContract} from '../world/contracts.js';
import {assertTravel,previewTravel,applyTravel} from '../world/travel.js';
import {playerAction,reviewedV2,isV2Action} from '../ai/reviewed-actions.js';
import {reviewedV3,isV3Action} from '../ai/reviewed-actions-v3.js';
import {reviewedV4,isV4Action} from '../ai/reviewed-actions-v4.js';
import {CREATOR_KINDS,assertCreatorState,previewCreatorCommand,applyCreatorCommand} from '../creator/creator-tools.js';
import {STUDIO_KINDS,assertWorldStudio,previewWorldStudio,applyWorldStudio,advanceWorldStudio} from '../creator/world-studio.js';
import {QUEST_STUDIO_KINDS,assertQuestStudio,previewQuestStudio,applyQuestStudio,advanceQuestStudio} from '../creator/quest-studio.js';
import {RPG_KINDS,assertRpgProgression,previewRpgProgression,applyRpgProgression,advanceRpgProgression,rpgCombatModifiers} from '../source-systems/rpg-progression.js';
import {CURRICULUM_KINDS,assertSkillCurriculum,previewSkillCurriculum,applySkillCurriculum} from '../source-systems/skill-curriculum.js';
import {ABILITY_KINDS,assertAbilityEffects,previewAbilityEffect,applyAbilityEffect,advanceAbilityEffects,abilityRequiresRoll,abilityMovementBlocked,abilityQiBlocked,abilityCombatModifiers,absorbAbilityDefense} from '../source-systems/ability-catalog.js';
import {JOURNEY_QUEST_KINDS,assertJourneyQuests,previewJourneyQuest,applyJourneyQuest,advanceJourneyQuests} from '../world/journey-quests.js';
import {FIRST_HARVEST_KINDS,assertFirstHarvest,previewFirstHarvest,applyFirstHarvest} from '../world/first-harvest.js';
import {FIRST_FERMENT_KINDS,assertFirstFerment,previewFirstFerment,applyFirstFerment} from '../world/first-ferment.js';
import {SPIRIT_GARDEN_KINDS,assertSpiritGardenSurvey,previewSpiritGardenSurvey,applySpiritGardenSurvey} from '../world/spirit-garden-survey.js';
import {SPIRIT_GARDEN_GROWTH_KINDS,assertSpiritGardenGrowth,previewSpiritGardenGrowth,applySpiritGardenGrowth} from '../world/spirit-garden-growth.js';
import {SPIRIT_FARMING_PARASITE_KINDS,assertSpiritFarmingParasite,previewSpiritFarmingParasite,applySpiritFarmingParasite} from '../world/spirit-farming-parasite.js';
import {EXPLORATION_KINDS,assertExploration,previewExploration,applyExploration} from '../world/exploration.js';
import {RESOURCE_RECOVERY_KINDS,assertResourceRecovery,previewResourceRecovery,applyResourceRecovery,advanceResourceRecovery} from '../source-systems/resource-recovery.js';
import {HIGHER_CULTIVATION_KINDS,assertHigherCultivation,previewHigherCultivation,applyHigherCultivation,higherCultivationRequiresRoll} from '../source-systems/higher-cultivation.js';
import {GAME_MODE_KINDS,assertGameMode,previewGameMode,applyGameMode} from '../world/game-modes.js';
import {WORLD_EXPEDITION_KINDS,assertWorldExploration,previewWorldExpedition,applyWorldExpedition} from '../world/world-exploration.js';
import {NPC_NETWORK_KINDS,assertNpcNetwork,previewNpcNetwork,applyNpcNetwork} from '../world/npc-network.js';
import {WORLD_WORK_KINDS,assertWorldWork,previewWorldWork,applyWorldWork} from '../world/world-work.js';
import {assertWorldLife,previewWorldLife,enableWorldLife,advanceWorldLife,previewLifeObservation,observeLife} from '../world/life.js';
import {sourceArmor} from '../source-systems/equipment-discipline.js';
import {assertTypedStatuses,settleTypedStatuses} from '../source-systems/typed-effects.js';
import {assertPowerState,previewPowerEnable,enablePower,previewDisciplineEnable,enableDiscipline,powerModifiers,powerRawDamage,powerHpDamage,powerHit} from '../source-systems/combat-power.js';
import {assertCultivationState,previewCultivation,applyCultivation} from '../source-systems/cultivation.js';
import {previewSourcePurchase,applySourcePurchase,assertShopRestock,previewShopRestock,enableShopRestock,previewShopCompact,compactShop} from '../source-systems/acquisition.js';
import {previewEquippedAttack} from '../source-systems/equipment-combat.js';
import {COMBAT_FORMAT} from '../source-systems/combat-effects.js';
import {previewConsumable,applyConsumable} from '../source-systems/consumables.js';
import { canonical, checked, clone, hashObject, safeAdd, safeId } from './crypto.js';
import { getRuleset } from './rulesets.js';
import { roll } from './rng.js';
import { isAreaAdjacent } from '../world/geography.js';
import { AREA_RULES_SHA256 } from '../world/area-rules.js';
import {advanceWorldPulse, validateWorldPulse} from '../world/living-world.js';
import {localScheduledNPCs,recordNPCMeeting,validateNPCMemory,npcContactLimit} from '../world/npc-autonomy.js';
import {checkLocalGift,recordGift,recordPurchase,validateEconomyLedger,validateFactionPatronage,emptyEconomyLedger,emptyFactionPatronage} from '../world/faction-economy.js';
import {checkSocialApproach,recordSocialApproach,validateSocialEvidence,emptySocialEvidence} from '../world/social-consequences.js';
import {checkPublicReport,recordPublicReport,advanceInformationEvidence,validateInformationEvidence,emptyInformationEvidence} from '../world/npc-intelligence.js';
import {checkTradeOffer,recordTradeOffer,validateNegotiationEvidence,emptyNegotiationEvidence} from '../world/negotiation.js';
import {SOURCE_FORMAT_V4,SOURCE_KINDS,previewSourceCommand,reduceSourceCommand,assertSourceState} from '../source-systems/canonical-source.js';

import {assertCombatState,previewCombatCast,applyCombatCast,absorbWard,expireCombatEffects,sameCombatArea,combatRequiresRoll,isCombatImmobilized} from '../source-systems/combat-effects.js';

import {advanceNpcRoster} from '../world/npc-roster.js';
import {advanceNpcTactics} from '../world/npc-tactics.js';
import {NPC_COMBAT_KINDS,assertNpcCombat,guardNpcCombat,previewNpcCombat,applyNpcCombat,settleNpcCombat} from '../world/npc-combat.js';

const COMMANDS = new Set([HUA_CULTIVATION_ENABLE,...HUA_RESPONSE_KINDS,...SEAL_FIELD_KINDS,...CLEANSING_KINDS,...ALPHA_KINDS,...DEN_KINDS,...FIRST_WAVE_KINDS,...FIRST_DEPLOYMENT_KINDS,...PROGRESSION_KINDS,...STORY_KINDS,...MARKET_KINDS,...AGRICULTURE_KINDS,...RESOLUTION_KINDS,...TRIGGER_QUEST_KINDS,...AUTHORED_EVENT_KINDS,...OPPORTUNITY_KINDS,...NPC_COMBAT_KINDS,...CREATOR_KINDS,...QUEST_STUDIO_KINDS,...STUDIO_KINDS,...RPG_KINDS,...CURRICULUM_KINDS,...ABILITY_KINDS,...JOURNEY_QUEST_KINDS,...EXPLORATION_KINDS,...RESOURCE_RECOVERY_KINDS,...HIGHER_CULTIVATION_KINDS,...GAME_MODE_KINDS,...WORLD_EXPEDITION_KINDS,...NPC_NETWORK_KINDS,...WORLD_WORK_KINDS,'CHARACTER_CREATE','CHARACTER_CREATE_V2','CHARACTER_DEPART','REST_RECOVER','SPAR_TRAINING','WALK_LOCATION','SKILL_LEARN',...FIRST_LESSON_KINDS,...PRODUCTION_KINDS,...RELATION_KINDS,...NARRATIVE_KINDS,'WORLD_EVENTS_ENABLE',...QUEST_KINDS,...CONTRACT_KINDS,'SHOP_RESTOCK_ENABLE','SHOP_LEDGER_COMPACT','TRAVEL_LOCATION','WORLD_LIFE_ENABLE','WORLD_LIFE_OBSERVE','COMBAT_DISCIPLINE_ENABLE','COMBAT_POWER_ENABLE','CULTIVATION_BEGIN','CULTIVATION_ADVANCE','SOURCE_PURCHASE_ITEM','COMBAT_EQUIPPED_ATTACK','SOURCE_CONSUME_ITEM','COMBAT_CAST','WAIT','MEDITATE','ATTACK','BREAKTHROUGH','PURCHASE','USE_ITEM','ADMIN_GRANT','MOVE_AREA','MEET_NPC','GIFT_SPIRIT_STONES','SOCIAL_APPROACH','SHARE_PUBLIC_REPORT','NEGOTIATE_TRADE',...SOURCE_KINDS]);
for(const kind of ALCHEMY_TRIAL_KINDS)COMMANDS.add(kind);
for(const kind of PILL_TOWER_INITIATION_KINDS)COMMANDS.add(kind);
for(const kind of DRINKING_CHALLENGE_KINDS)COMMANDS.add(kind);
for(const kind of NASCENT_SOUL_CORE_PREPARATION_KINDS)COMMANDS.add(kind);
for(const kind of CORE_FORMATION_PREPARATION_KINDS)COMMANDS.add(kind);
for(const kind of BEAST_BOND_QI_KINDS)COMMANDS.add(kind);
for(const kind of VOID_WALKER_BRIEFING_KINDS)COMMANDS.add(kind);
for(const kind of FORTUNE_TELLER_READING_KINDS)COMMANDS.add(kind);
for(const kind of FORTUNE_TELLER_PROPHECY_KINDS)COMMANDS.add(kind);
const OWNED_PATHS = new Set(['huaCultivation','huaResponse','sealField','cleansing','alphaPlea','corruptedDen','firstWave','firstDeployment','eventProgression','proceduralStory','regionalMarket','regionalAgriculture','questResolution','antidoteCase','localQuestWork','triggerQuests','authoredEventRuntime','worldOpportunities','npcCombat','creatorTools','questStudio','worldStudio','worldWork','worldExploration','gameMode','resourceRecovery','higherCultivation','rpgProgression','skillCurriculum','abilityEffects','journeyQuests','exploration','characterStart','characterJourney','restRecovery','trainingSpar','worldWalking','skillLearning','firstLesson','actors','wallets','inventories','logicalTick','worldPulse','npcMemory','economyLedger','factionPatronage','socialEvidence','informationEvidence','negotiationEvidence','sourceSystems','sourceCombat','sourceConsumables','sourceAcquisition','sourceCultivation','sourcePower','sourceStatuses','worldLife','worldTravel','worldContracts','sourceShopRestock','canonicalQuest','ambientEvents','narrativeAdjudication','npcRelationships','productionEconomy','factionTreasury']);
OWNED_PATHS.add('alchemyTrial');
OWNED_PATHS.add('pillTowerInitiation');
OWNED_PATHS.add('drinkingChallenge');
OWNED_PATHS.add('nascentSoulPreparation');
OWNED_PATHS.add('coreFormationPreparation');
OWNED_PATHS.add('beastBondQiDrills');
OWNED_PATHS.add('voidWalkerBriefing');
OWNED_PATHS.add('fortuneTellerReading');
OWNED_PATHS.add('fortuneTellerProphecy');
for(const kind of FADING_SOIL_KINDS)COMMANDS.add(kind);
OWNED_PATHS.add('fadingSoil');
for(const kind of FIRST_HARVEST_KINDS)COMMANDS.add(kind);
OWNED_PATHS.add('firstHarvest');
for(const kind of FIRST_FERMENT_KINDS)COMMANDS.add(kind);
OWNED_PATHS.add('firstFerment');
for(const kind of SPIRIT_GARDEN_KINDS)COMMANDS.add(kind);
OWNED_PATHS.add('spiritGardenSurvey');
for(const kind of SPIRIT_GARDEN_GROWTH_KINDS)COMMANDS.add(kind);
OWNED_PATHS.add('spiritGardenGrowth');
for(const kind of SPIRIT_FARMING_PARASITE_KINDS)COMMANDS.add(kind);
OWNED_PATHS.add('qiParasiteCase');
/** @template S @param {string} code @param {S & {revision:number}} state */
const failure = (code, state) => ({ok:/** @type {const} */(false),code,revision:state.revision,events:[],nextState:state,receipt:null});

/** @param {unknown} v */
function number(v,lo=0,hi=Number.MAX_SAFE_INTEGER) {return checked(v,lo,hi);}
/** @param {unknown} v */
function readPayload(v) {if (!v || typeof v!=='object' || Array.isArray(v))throw new Error('INVALID_COMMAND');return v;}
/** @param {Pick<import('./event-contracts.js').CampaignStateCore,'actors'>} state @param {string} id */
function ensureActor(state, id) { const a=Object.hasOwn(state.actors,id)?state.actors[id]:null; if(!a)throw new Error('ACTOR_NOT_FOUND'); if(!a.alive||a.hp===0)throw new Error('ACTOR_INCAPACITATED');return a; }
/** @param {import('./event-contracts.js').InventoryState} inv */
function itemsCount(inv) {return Object.values(inv.items).reduce((a,v)=>safeAdd(a,number(v)),0);}
/** Combined state projection for the engine's validated ledgers.
  * @typedef {import('../ai/gm-contracts.js').GMState & import('../source-systems/gameplay-contracts.js').StatusState & import('../source-systems/gameplay-contracts.js').ConsumableState & import('../source-systems/acquisition.js').ShopState & import('../world/training-spar.js').TrainingSparState & import('../world/walking.js').WalkingState & import('../world/first-lesson.js').FirstLessonState & {huaCultivation?:import('../world/mount-hua-cultivation.js').HuaCultivationLedger,huaResponse?:import('../world/mount-hua-response.js').HuaResponseLedger,sealField?:import('../world/seal-field.js').SealFieldLedger,cleansing?:import('../world/cleansing.js').CleansingLedger,alphaPlea?:import('../world/alpha-plea.js').AlphaLedger,corruptedDen?:import('../world/corrupted-den.js').DenLedger,firstWave?:import('../world/first-wave.js').FirstWaveLedger,firstDeployment?:import('../world/first-deployment.js').FirstDeploymentLedger,fadingSoil?:import('../world/fading-soil.js').FadingSoilLedger,firstHarvest?:import('../world/first-harvest.js').FirstHarvestLedger,firstFerment?:import('../world/first-ferment.js').FirstFermentLedger,spiritGardenSurvey?:import('../world/spirit-garden-survey.js').SpiritGardenSurveyLedger,spiritGardenGrowth?:import('../world/spirit-garden-growth.js').SpiritGardenGrowthLedger,qiParasiteCase?:import('../world/spirit-farming-parasite.js').SpiritFarmingParasiteLedger,pillTowerInitiation?:import('../world/pill-tower-initiation.js').PillTowerInitiationLedger,drinkingChallenge?:import('../world/drinking-challenge.js').DrinkingChallengeLedger,nascentSoulPreparation?:import('../world/nascent-soul-preparation.js').NascentSoulPreparationLedger,coreFormationPreparation?:import('../world/core-formation-preparation.js').CoreFormationPreparationLedger,beastBondQiDrills?:import('../world/beast-bond-qi.js').BeastBondQiLedger,voidWalkerBriefing?:import('../world/void-walker-briefing.js').VoidWalkerBriefingLedger,fortuneTellerReading?:import('../world/fortune-teller-reading.js').FortuneTellerReadingLedger,eventProgression?:import('../world/canonical-progression.js').ProgressionLedger,proceduralStory?:import('../world/procedural-story.js').StoryLedger,regionalMarket?:import('../world/regional-market.js').MarketLedger,regionalAgriculture?:import('../world/regional-agriculture.js').AgricultureLedger,questResolution?:import('../world/quest-resolution.js').ResolutionLedger,antidoteCase?:import('../world/quest-resolution.js').AntidoteCase,localQuestWork?:import('../world/quest-resolution.js').LocalWorkLedger,triggerQuests?:import('../world/trigger-quests.js').TriggerQuestLedger,characterStart?:import('../source-systems/character-creation.js').CharacterStartReceipt,characterJourney?:import('../world/character-journey.js').CharacterJourneyReceipt}} KernelState */
/** @typedef {import('./event-contracts.js').GameCommand} GameCommand */
/** @param {KernelState} state */
export function assertState(state) {
  if(state?.schemaVersion!==1 || typeof state.campaignId!=='string' || typeof state.rulesetId!=='string')throw new Error('INVALID_STATE');
  safeId(state.campaignId);safeId(state.branchId);number(state.revision);number(state.logicalTick);canonical(state);
  for(const [id,a] of Object.entries(state.actors)){
    safeId(id);if(a.id!==id)throw new Error('INVALID_STATE');
    number(a.hp,0,a.maxHp);number(a.maxHp,1);number(a.qi,0,a.maxQi);number(a.maxQi,0);
    number(a.meridianIntegrity,0,100);number(a.cultivationProgress,0,100);
    for (const f of /** @type {const} */(['attackRating','defenseRating','armorRating']))number(a[f]);
    for (const mastery of Object.values(a.masteryByTechnique))number(mastery,0,1000);
    if(a.alive!==(a.hp>0))throw new Error('INVALID_STATE');
    if(a.areaId!==undefined && (typeof a.areaId!=='string'||a.areaId.length>120))throw new Error('INVALID_STATE');
  }
  validateWorldPulse(state.worldPulse);
  validateNPCMemory(state.npcMemory,state.logicalTick);
  validateEconomyLedger(state.economyLedger,state.logicalTick);
  validateFactionPatronage(state.factionPatronage,state.logicalTick);
  validateSocialEvidence(state.socialEvidence,state.logicalTick);
  validateInformationEvidence(state.informationEvidence,state.logicalTick);
  validateNegotiationEvidence(state.negotiationEvidence,state.logicalTick,state.rulesetId);
  assertNpcCombat(state);
  assertCreatorState(state);
  assertQuestStudio(state);
  assertWorldStudio(state);
  assertProduction(state);
  assertAlchemyTrial(state);
  assertPillTowerInitiation(state);
  assertDrinkingChallenge(state);
  assertNascentSoulPreparation(state);
  assertCoreFormationPreparation(state);
    assertBeastBondQiDrills(state);
    assertVoidWalkerBriefing(state);
    assertFortuneTellerReading(state);
    assertFortuneTellerProphecyChoice(state);
  assertSourceState(state);
  assertRpgProgression(state);
  assertResourceRecovery(state);
  assertGameMode(state);
  assertWorldExploration(state);
  assertNpcNetwork(state);
  assertWorldWork(state);
  assertHigherCultivation(state);
  assertSkillCurriculum(state);
  assertAbilityEffects(state);
  assertJourneyQuests(state);
  assertFirstHarvest(state);
  assertFirstFerment(state);
  assertSpiritGardenSurvey(state);
  assertSpiritGardenGrowth(state);
  assertSpiritFarmingParasite(state);
  assertFirstDeployment(state);
  assertFadingSoil(state);
  assertExploration(state);
  assertCharacterCreation(state);
  assertCharacterJourney(state);
  assertRestRecovery(state);
  assertTrainingSpar(state);
  assertWalking(state);
  assertSkillLearning(state);
  assertFirstLesson(state);
  assertCultivationState(state);
  assertNascentSoulPreparation(state);
  assertPowerState(state);
  assertCombatState(state);
  assertTypedStatuses(state);
  assertWorldLife(state);
  assertRelationships(state);
  assertTravel(state);
  assertContracts(state);
  assertCanonicalQuest(state);
  assertAmbientEvents(state);
  assertAuthoredEventRuntime(state);
  assertTriggerQuests(state);
  assertQuestResolution(state);
  assertCanonicalProgression(state);
  assertFirstWave(state);
  assertDen(state);
  assertAlpha(state);
  assertCleansing(state);
  assertSealField(state);
  assertHuaResponse(state);
  assertHuaCultivation(state);
  assertRegionalAgriculture(state);
  assertRegionalMarket(state);
  assertProceduralStory(state);
  assertWorldOpportunities(state);
  assertNarrativeAdjudication(state);
  assertShopRestock(state);
  if(state.worldPulse&&state.worldPulse.lastPulseTick>state.logicalTick)throw new Error('WORLD_PULSE_IN_FUTURE');
  for(const [id,w] of Object.entries(state.wallets)){safeId(id);for(const v of Object.values(w))number(v);}
  for(const [id,inv] of Object.entries(state.inventories)){safeId(id);number(inv.capacity);if(itemsCount(inv)>inv.capacity)throw new Error('CAPACITY_EXCEEDED');}
}
/** Prechecks do not consume dice. @param {KernelState} state @param {GameCommand} command */
export function preview(state, command){
  try{
    assertState(state);
    if(!command||typeof command!=='object'||!COMMANDS.has(command.kind))throw new Error('INVALID_COMMAND');
    safeId(command.commandId);safeId(command.branchId);safeId(command.actorId);safeId(command.campaignId);
    if(Object.hasOwn(command,'gmSchema')&&!reviewedV2(command)&&!reviewedV3(command)&&!reviewedV4(command))throw Error('GM_SCHEMA_FORBIDDEN');
    if(command.campaignId!==state.campaignId||command.branchId!==state.branchId)throw new Error('SCOPE_MISMATCH');
    number(command.expectedRevision);
    if(command.expectedRevision!==state.revision)throw new Error('REVISION_CONFLICT');
    readPayload(command.payload);const data=command.payload;
    guardNpcCombat(state,command);
    // Creative recovery may revive an incapacitated PC. Ordinary gameplay
    // retains the historical living-actor requirement.
    const creative=CREATOR_KINDS.includes(command.kind)||QUEST_STUDIO_KINDS.includes(command.kind)||['CREATOR_DEFINE_NPC','CREATOR_DEFINE_ABILITY','STUDIO_ENABLE','CREATOR_NPC_VITALS','CREATOR_NPC_PROFILE'].includes(command.kind);
    const a=creative?(Object.hasOwn(state.actors,command.actorId)?state.actors[command.actorId]:null):ensureActor(state,command.actorId);
    if(!a)throw Error('ACTOR_NOT_FOUND');
    const rules=getRuleset(state.rulesetId);
    if(command.kind===HUA_CULTIVATION_ENABLE)previewHuaCultivation(state,command);
    if(HUA_RESPONSE_KINDS.includes(command.kind))previewHuaResponse(state,command);
    if(SEAL_FIELD_KINDS.includes(command.kind))previewSealField(state,command);
    if(CLEANSING_KINDS.includes(command.kind))previewCleansing(state,command);
    if(ALPHA_KINDS.includes(command.kind))previewAlpha(state,command);
    if(DEN_KINDS.includes(command.kind))previewDen(state,command);
    if(FIRST_WAVE_KINDS.includes(command.kind))previewFirstWave(state,command);
    if(FIRST_DEPLOYMENT_KINDS.includes(command.kind))previewFirstDeployment(state,command);
    if(FADING_SOIL_KINDS.includes(command.kind))previewFadingSoil(state,command);
    if(PROGRESSION_KINDS.includes(command.kind))previewCanonicalProgression(state,command);
    if(STORY_KINDS.includes(command.kind))previewProceduralStory(state,command);
    if(MARKET_KINDS.includes(command.kind))previewRegionalMarket(state,command);
    if(AGRICULTURE_KINDS.includes(command.kind))previewRegionalAgriculture(state,command);
    if(RESOLUTION_KINDS.includes(command.kind))previewQuestResolution(state,command);
    if(TRIGGER_QUEST_KINDS.includes(command.kind))previewTriggerQuest(state,command);
    if(AUTHORED_EVENT_KINDS.includes(command.kind))previewAuthoredEvent(state,command);
    if(OPPORTUNITY_KINDS.includes(command.kind))previewOpportunity(state,command);
    if(NPC_COMBAT_KINDS.includes(command.kind))previewNpcCombat(state,command);
    if(CREATOR_KINDS.includes(command.kind))previewCreatorCommand(state,command);
    if(QUEST_STUDIO_KINDS.includes(command.kind))previewQuestStudio(state,command);
    if(STUDIO_KINDS.includes(command.kind))previewWorldStudio(state,command);
    if(RPG_KINDS.includes(command.kind))previewRpgProgression(state,command);
    if(NPC_NETWORK_KINDS.includes(command.kind))previewNpcNetwork(state,command);
    if(WORLD_WORK_KINDS.includes(command.kind))previewWorldWork(state,command);
    if(WORLD_EXPEDITION_KINDS.includes(command.kind))previewWorldExpedition(state,command);
    if(GAME_MODE_KINDS.includes(command.kind))previewGameMode(state,command);
    if(RESOURCE_RECOVERY_KINDS.includes(command.kind))previewResourceRecovery(state,command);
    if(HIGHER_CULTIVATION_KINDS.includes(command.kind))previewHigherCultivation(state,command);
    if(CURRICULUM_KINDS.includes(command.kind)){const gate=previewSkillCurriculum(state,command);if(gate.qi>0&&abilityQiBlocked(state,command.actorId))throw Error('ABILITY_QI_BLOCKED');}
    if(ABILITY_KINDS.includes(command.kind))previewAbilityEffect(state,command);
     if(JOURNEY_QUEST_KINDS.includes(command.kind))previewJourneyQuest(state,command);
     if(VOID_WALKER_BRIEFING_KINDS.includes(command.kind))previewVoidWalkerBriefing(state,command);
      if(FORTUNE_TELLER_READING_KINDS.includes(command.kind))previewFortuneTellerReading(state,command);
      if(FORTUNE_TELLER_PROPHECY_KINDS.includes(command.kind))previewFortuneTellerProphecyChoice(state,command);
    if(ALCHEMY_TRIAL_KINDS.includes(command.kind))previewAlchemyTrial(state,command);
     if(PILL_TOWER_INITIATION_KINDS.includes(command.kind))previewPillTowerInitiation(state,command);
     if(DRINKING_CHALLENGE_KINDS.includes(command.kind))previewDrinkingChallenge(state,command);
     if(NASCENT_SOUL_CORE_PREPARATION_KINDS.includes(command.kind))previewNascentSoulPreparation(state,command);
      if(CORE_FORMATION_PREPARATION_KINDS.includes(command.kind))previewCoreFormationPreparation(state,command);
      if(BEAST_BOND_QI_KINDS.includes(command.kind))previewBeastBondQiDrill(state,command);
    if(FIRST_HARVEST_KINDS.includes(command.kind))previewFirstHarvest(state,command);
    if(FIRST_FERMENT_KINDS.includes(command.kind))previewFirstFerment(state,command);
    if(SPIRIT_GARDEN_KINDS.includes(command.kind))previewSpiritGardenSurvey(state,command);
    if(SPIRIT_GARDEN_GROWTH_KINDS.includes(command.kind))previewSpiritGardenGrowth(state,command);
    if(SPIRIT_FARMING_PARASITE_KINDS.includes(command.kind))previewSpiritFarmingParasite(state,command);
    if(EXPLORATION_KINDS.includes(command.kind))previewExploration(state,command);
    if(['MOVE_AREA','TRAVEL_LOCATION','WALK_LOCATION','EXPEDITION_TRAVEL','WORLD_EXPEDITION_TRAVEL','CHARACTER_DEPART'].includes(command.kind)&&abilityMovementBlocked(state,command.actorId))throw Error('ABILITY_MOVEMENT_BLOCKED');
    if(['MEDITATE','USE_ITEM','SECLUSION_ENTER','SECLUSION_ADVANCE','SECLUSION_HOLD'].includes(command.kind)&&abilityQiBlocked(state,command.actorId,true))throw Error('ABILITY_QI_RECOVERY_BLOCKED');
    if((command.kind==='BREAKTHROUGH'||command.kind.startsWith('CULTIVATION_')||command.kind==='HIGHER_CULTIVATION_ADVANCE'||['RPG_AWAKEN_PREPARE','RPG_AWAKEN','SECLUSION_ENTER','SECLUSION_ADVANCE','SECLUSION_HOLD'].includes(command.kind))&&abilityQiBlocked(state,command.actorId))throw Error('ABILITY_QI_BLOCKED');
    if(['RPG_AWAKEN_PREPARE','RPG_AWAKEN','SECLUSION_ENTER','SECLUSION_ADVANCE','SECLUSION_HOLD'].includes(command.kind)&&abilityMovementBlocked(state,command.actorId))throw Error('ABILITY_MOVEMENT_BLOCKED');
    if(command.kind==='CHARACTER_CREATE')previewCharacterCreation(state,command);
    if(command.kind==='CHARACTER_CREATE_V2')previewExtendedCharacterCreation(state,command);
    if(command.kind==='CHARACTER_DEPART')previewCharacterDeparture(state,command);
    if(command.kind==='REST_RECOVER')previewRestRecovery(state,command);
    if(command.kind==='SPAR_TRAINING')previewTrainingSpar(state,command);
    if(command.kind==='WALK_LOCATION')previewWalking(state,command);
    if(command.kind==='SKILL_LEARN')previewSkillLearning(state,command);
    if(FIRST_LESSON_KINDS.includes(command.kind))previewFirstLesson(state,command);
    if(PRODUCTION_KINDS.includes(command.kind)){previewProduction(state,command);if(['HERB_GATHER','PILL_CRAFT'].includes(command.kind)&&abilityQiBlocked(state,command.actorId))throw Error('ABILITY_QI_BLOCKED');}
    if(command.kind==='SHOP_RESTOCK_ENABLE')previewShopRestock(state,command);
    if(command.kind==='SHOP_LEDGER_COMPACT')previewShopCompact(state,command);
    if(CONTRACT_KINDS.includes(command.kind)){const gate=previewContract(state,command);if(command.kind==='CONTRACT_FULFILL'&&gate.def.qi>0&&abilityQiBlocked(state,command.actorId))throw Error('ABILITY_QI_BLOCKED');}
    if(QUEST_KINDS.includes(command.kind))previewCanonicalQuest(state,command);
    if(command.kind==='WORLD_EVENTS_ENABLE')previewAmbientEnable(state,command);
    if(NARRATIVE_KINDS.includes(command.kind))previewNarrativeAdjudication(state,command);
    if(RELATION_KINDS.includes(command.kind))previewRelationship(state,command);
    if(command.kind==='WORLD_LIFE_ENABLE')previewWorldLife(state,command);
    if(command.kind==='WORLD_LIFE_OBSERVE')previewLifeObservation(state,command);
    if(command.kind==='COMBAT_POWER_ENABLE')previewPowerEnable(state,command);
    if(command.kind==='COMBAT_DISCIPLINE_ENABLE')previewDisciplineEnable(state,command);
    if(command.kind.startsWith('CULTIVATION_'))previewCultivation(state,command);
    if(command.kind==='SOURCE_PURCHASE_ITEM')previewSourcePurchase(state,command);
    else if(command.kind==='SOURCE_CONSUME_ITEM'){const gate=previewConsumable(state,command);if(gate.effect.field==='qi'&&abilityQiBlocked(state,command.actorId,true))throw Error('ABILITY_QI_RECOVERY_BLOCKED');}
    else if(command.kind.startsWith('SOURCE_')){const gate=previewSourceCommand(state,command);if((gate.gate?.costs.Qi??0)>0&&abilityQiBlocked(state,command.actorId))throw Error('ABILITY_QI_BLOCKED');}
    if(command.kind==='COMBAT_CAST')previewCombatCast(state,command);
    if(command.kind==='WAIT')number(data.ticks,1,rules.limits.maxWait);
    if(command.kind==='MEDITATE'){if(!rules.meditate)throw new Error('RULE_NOT_FOUND');}
    if(command.kind==='TRAVEL_LOCATION'){if(isCombatImmobilized(state,command.actorId))throw Error('COMBAT_IMMOBILIZED');previewTravel(state,command);}
    if(command.kind==='MOVE_AREA'){
      if(isCombatImmobilized(state,command.actorId))throw Error('COMBAT_IMMOBILIZED');
      if(state.worldMapHash!==AREA_RULES_SHA256)throw new Error('WORLD_MAP_HASH_MISMATCH');
      if(typeof data.toArea!=='string'||data.toArea.length>120)throw new Error('INVALID_DESTINATION');
      if(typeof a.areaId!=='string'||!isAreaAdjacent(a.locationId,a.areaId,data.toArea))throw new Error('AREA_NOT_CONNECTED');
      if(a.locationId!==state.actors.pc_001.locationId)throw new Error('AREA_MOVE_SCOPE_MISMATCH');
    }
    if(command.kind==='MEET_NPC'){
      if(state.worldMapHash!==AREA_RULES_SHA256)throw Error('WORLD_MAP_HASH_MISMATCH');
      if(!playerAction(command))throw Error('NPC_MEETING_REQUIRES_PLAYER_ACTION');
      if(typeof data.name!=='string'||data.name.length>120||Object.keys(data).length!==1)throw Error('NPC_MEETING_INVALID');
      if(command.actorId!=='pc_001')throw Error('NPC_MEETING_INVALID');
      if(!localScheduledNPCs(state,{limit:32}).some(npc=>npc.name===data.name))throw Error('NPC_NOT_PRESENT');
      if(state.npcMemory&&!state.npcMemory.contacts[data.name]&&Object.keys(state.npcMemory.contacts).length>=npcContactLimit(state))throw Error('NPC_MEMORY_CAPACITY');
    }
    if(command.kind==='GIFT_SPIRIT_STONES'){
      if(command.origin!=='manual-ui'||command.actorId!=='pc_001')throw Error('GIFT_REQUIRES_PLAYER_CONFIRMATION');
      if(state.worldMapHash!==AREA_RULES_SHA256)throw Error('WORLD_MAP_HASH_MISMATCH');
      if(Object.keys(data).length!==2||!Object.hasOwn(data,'name')||!Object.hasOwn(data,'amount'))throw Error('GIFT_INVALID');
      checkLocalGift(state,data.name,data.amount);
    }
    if(command.kind==='SOCIAL_APPROACH'){
      if(!playerAction(command)||command.actorId!=='pc_001')throw Error('SOCIAL_REQUIRES_PLAYER_ACTION');
      if(state.worldMapHash!==AREA_RULES_SHA256)throw Error('WORLD_MAP_HASH_MISMATCH');
      if(Object.keys(data).length!==2||!Object.hasOwn(data,'name')||!Object.hasOwn(data,'topic'))throw Error('SOCIAL_APPROACH_INVALID');
      checkSocialApproach(state,data.name,data.topic);
    }
    if(command.kind==='SHARE_PUBLIC_REPORT'){
      if(command.origin!=='manual-ui'||command.actorId!=='pc_001')throw Error('REPORT_REQUIRES_PLAYER_ACTION');
      if(state.worldMapHash!==AREA_RULES_SHA256)throw Error('WORLD_MAP_HASH_MISMATCH');
      if(Object.keys(data).length!==2||!Object.hasOwn(data,'name')||!Object.hasOwn(data,'pulseId'))throw Error('PUBLIC_REPORT_INVALID');
      checkPublicReport(state,data.name,data.pulseId);
    }
    if(command.kind==='NEGOTIATE_TRADE'){
      if(command.origin!=='manual-ui'||command.actorId!=='pc_001')throw Error('OFFER_REQUIRES_PLAYER_ACTION');
      if(state.worldMapHash!==AREA_RULES_SHA256)throw Error('WORLD_MAP_HASH_MISMATCH');
      if(Object.keys(data).length!==4||!['name','itemId','quantity','offer'].every(k=>Object.hasOwn(data,k)))throw Error('OFFER_INVALID');
      checkTradeOffer(state,/** @type {import('../world/transit-contracts.js').TradeOffer} */(data));
    }
    if(command.kind==='BREAKTHROUGH'){
      const r=rules.breakthrough;
      if(a.realmId!==r.from||a.qi<r.minQi||a.cultivationProgress<r.minProgress||a.meridianIntegrity<r.minMeridianIntegrity||((state.inventories[command.actorId]?.items?.[r.requiredItem])||0)<r.requiredQuantity)throw new Error('PRECONDITION_FAILED');
    }
    if(command.kind==='ATTACK'||command.kind==='COMBAT_EQUIPPED_ATTACK'){
      const equipped=command.kind==='COMBAT_EQUIPPED_ATTACK';
      if(equipped)previewEquippedAttack(state,command);
      else if(state.sourcePower&&(Object.keys(data).length!==2||!Object.hasOwn(data,'targetId')||!Object.hasOwn(data,'techniqueId')||typeof data.targetId!=='string'||typeof data.techniqueId!=='string'))throw Error('COMBAT_POWER_ATTACK_PAYLOAD_INVALID');
      const techniqueId=equipped?'basic_sword':data.techniqueId;
      const t=typeof data.targetId==='string'&&Object.hasOwn(state.actors,data.targetId)?state.actors[data.targetId]:null, skill=typeof techniqueId==='string'&&Object.hasOwn(rules.techniques,techniqueId)?rules.techniques[techniqueId]:null;
      if(!t||!t.alive||t.hp===0||data.targetId===command.actorId)throw new Error('INVALID_TARGET');
      if(t.locationId!==a.locationId||((state.sourceCombat||state.sourcePower||state.abilityEffects||state.rpgProgression)&&!sameCombatArea(a,t)))throw new Error('OUT_OF_RANGE');
      if(!skill||typeof techniqueId!=='string'||!Object.hasOwn(a.masteryByTechnique,techniqueId))throw new Error('UNKNOWN_TECHNIQUE');
      if(skill.qiCost>0&&abilityQiBlocked(state,command.actorId))throw Error('ABILITY_QI_BLOCKED');
      if(a.qi<skill.qiCost)throw new Error('INSUFFICIENT_QI');
    }
    if(command.kind==='PURCHASE'){
      const listing=typeof data.itemId==='string'&&Object.hasOwn(rules.shop,data.itemId)?rules.shop[data.itemId]:null,quantity=number(data.quantity,1,100);
      if(!listing)throw new Error('UNKNOWN_ITEM');
      const total=listing.price*quantity;
      number(total);
      if((state.wallets[command.actorId]?.[listing.currency]||0)<total)throw new Error('INSUFFICIENT_FUNDS');
      const inv=state.inventories[command.actorId];
      if(!inv||itemsCount(inv)+quantity*listing.quantity>inv.capacity)throw new Error('CAPACITY_EXCEEDED');
    }
    if(command.kind==='USE_ITEM'){
      const effect=typeof data.itemId==='string'&&Object.hasOwn(rules.items,data.itemId)?rules.items[data.itemId]:null;
      if(!effect||!(effect.qiRestore>0))throw new Error('UNKNOWN_ITEM_EFFECT');
      if((state.inventories[command.actorId]?.items?.[/** @type {string} */(data.itemId)]||0)<1)throw new Error('ITEM_NOT_OWNED');
    }
    if(command.kind==='ADMIN_GRANT'){
      if(command.origin!=='system-admin')throw new Error('PERMISSION_DENIED');
      number(data.amount,1,1000000);
      if(typeof data.resource!=='string'||!['qi','hp','spirit_stones','copper'].includes(data.resource))throw new Error('INVALID_RESOURCE');
    }
    return {ok:true,code:'READY',requiresRoll:['ATTACK','COMBAT_EQUIPPED_ATTACK','BREAKTHROUGH','SPAR_TRAINING','STUDIO_CAST_TARGET','NPC_COMBAT_STRIKE','NPC_FOUNDATION_ATTEMPT'].includes(command.kind)||(command.kind==='COMBAT_CAST'&&combatRequiresRoll(data.name))||(command.kind==='CULTIVATION_ADVANCE'&&previewCultivation(state,command).major)||(command.kind==='ABILITY_EXECUTE'&&abilityRequiresRoll(data.name))||higherCultivationRequiresRoll(state,command)};
  }catch(err){return {ok:false,code:err instanceof Error&&err.message?err.message:'VALIDATION_FAILED'};}
}
/** Pure resolution: no host IO and no mutation of input state. @param {KernelState} state @param {GameCommand} command */
export async function apply(state,command){
  const check=preview(state,command);
  if(!check.ok)return failure(check.code,state);
  try{
    // Preserve the exact prechecked input across asynchronous hashing and RNG.
    command=captureCommand(command);
    const stateJSON=JSON.stringify(state);state=JSON.parse(stateJSON);
    const rules=getRuleset(state.rulesetId);
    if(state.rulesetHash!==await hashObject(rules))return failure('RULESET_HASH_MISMATCH',state);
    const beforeHash=await hashObject(state);
    const draft=JSON.parse(stateJSON), actor=draft.actors[command.actorId],payload=command.payload;
    // Each reducer branch consumes the payload already checked by preview.
    const d=payload;
    let dice=null,summary='';
    if(command.kind===HUA_CULTIVATION_ENABLE){summary=applyHuaCultivation(draft,command);}
    else if(HUA_RESPONSE_KINDS.includes(command.kind)){summary=applyHuaResponse(draft,command);}
    else if(SEAL_FIELD_KINDS.includes(command.kind)){summary=applySealField(draft,command);}
    else if(CLEANSING_KINDS.includes(command.kind)){summary=applyCleansing(draft,command);}
    else if(ALPHA_KINDS.includes(command.kind)){summary=applyAlpha(draft,command);}
    else if(DEN_KINDS.includes(command.kind)){summary=applyDen(draft,command);}
    else if(FIRST_WAVE_KINDS.includes(command.kind)){summary=applyFirstWave(draft,command);}
    else if(FIRST_DEPLOYMENT_KINDS.includes(command.kind)){summary=applyFirstDeployment(draft,command);}
    else if(FADING_SOIL_KINDS.includes(command.kind)){summary=applyFadingSoil(draft,command);}
    else if(PROGRESSION_KINDS.includes(command.kind)){summary=applyCanonicalProgression(draft,command);}
    else if(STORY_KINDS.includes(command.kind)){summary=applyProceduralStory(draft,command);}
    else if(MARKET_KINDS.includes(command.kind)){summary=applyRegionalMarket(draft,command);}
    else if(AGRICULTURE_KINDS.includes(command.kind)){summary=applyRegionalAgriculture(draft,command);}
    else if(RESOLUTION_KINDS.includes(command.kind)){summary=applyQuestResolution(draft,command);}
    else if(TRIGGER_QUEST_KINDS.includes(command.kind)){summary=applyTriggerQuest(draft,command);}
    else if(AUTHORED_EVENT_KINDS.includes(command.kind)){summary=applyAuthoredEvent(draft,command);}
    else if(OPPORTUNITY_KINDS.includes(command.kind)){summary=applyOpportunity(draft,command);}
    else if(NPC_COMBAT_KINDS.includes(command.kind)){if(['NPC_COMBAT_STRIKE','NPC_FOUNDATION_ATTEMPT'].includes(command.kind))dice=await roll({seed:state.seed,branchId:state.branchId,commandId:command.commandId});summary=applyNpcCombat(draft,command,dice);}
    else if(CREATOR_KINDS.includes(command.kind)){summary=applyCreatorCommand(draft,command,previewCreatorCommand(state,command));}
    else if(QUEST_STUDIO_KINDS.includes(command.kind)){summary=applyQuestStudio(draft,command,previewQuestStudio(state,command));}
    else if(STUDIO_KINDS.includes(command.kind)){if(command.kind==='STUDIO_CAST_TARGET')dice=await roll({seed:state.seed,branchId:state.branchId,commandId:command.commandId});summary=applyWorldStudio(draft,command,dice,rules.techniques.basic_sword.hitThreshold);}
    else if(RPG_KINDS.includes(command.kind)){summary=applyRpgProgression(draft,command,previewRpgProgression(state,command));}
    else if(NPC_NETWORK_KINDS.includes(command.kind)){summary=applyNpcNetwork(draft,command,previewNpcNetwork(state,command));}
    else if(WORLD_WORK_KINDS.includes(command.kind)){summary=applyWorldWork(draft,command,previewWorldWork(state,command));}
    else if(WORLD_EXPEDITION_KINDS.includes(command.kind)){summary=applyWorldExpedition(draft,command,previewWorldExpedition(state,command));}
    else if(GAME_MODE_KINDS.includes(command.kind)){summary=applyGameMode(draft,command,previewGameMode(state,command));}
    else if(RESOURCE_RECOVERY_KINDS.includes(command.kind)){summary=applyResourceRecovery(draft,command,previewResourceRecovery(state,command));}
    else if(HIGHER_CULTIVATION_KINDS.includes(command.kind)){
      if(higherCultivationRequiresRoll(state,command))dice=await roll({seed:state.seed,branchId:state.branchId,commandId:command.commandId});
      summary=applyHigherCultivation(draft,command,previewHigherCultivation(state,command),dice);
    }
    else if(CURRICULUM_KINDS.includes(command.kind)){summary=applySkillCurriculum(draft,command,previewSkillCurriculum(state,command));}
        else if(JOURNEY_QUEST_KINDS.includes(command.kind)){summary=applyJourneyQuest(draft,command,previewJourneyQuest(state,command));}
        else if(VOID_WALKER_BRIEFING_KINDS.includes(command.kind)){summary=applyVoidWalkerBriefing(draft,command,previewVoidWalkerBriefing(state,command));}
         else if(FORTUNE_TELLER_READING_KINDS.includes(command.kind)){summary=applyFortuneTellerReading(draft,command,previewFortuneTellerReading(state,command));}
         else if(FORTUNE_TELLER_PROPHECY_KINDS.includes(command.kind)){summary=applyFortuneTellerProphecyChoice(draft,command,previewFortuneTellerProphecyChoice(state,command));}
     else if(ALCHEMY_TRIAL_KINDS.includes(command.kind)){summary=applyAlchemyTrial(draft,command);}
      else if(PILL_TOWER_INITIATION_KINDS.includes(command.kind)){summary=applyPillTowerInitiation(draft,command,previewPillTowerInitiation(state,command));}
       else if(DRINKING_CHALLENGE_KINDS.includes(command.kind)){summary=applyDrinkingChallenge(draft,command,previewDrinkingChallenge(state,command));}
       else if(NASCENT_SOUL_CORE_PREPARATION_KINDS.includes(command.kind)){summary=applyNascentSoulPreparation(draft,command,previewNascentSoulPreparation(state,command));}
        else if(CORE_FORMATION_PREPARATION_KINDS.includes(command.kind)){summary=applyCoreFormationPreparation(draft,command,previewCoreFormationPreparation(state,command));}
        else if(BEAST_BOND_QI_KINDS.includes(command.kind)){summary=applyBeastBondQiDrill(draft,command,previewBeastBondQiDrill(state,command));}
    else if(FIRST_HARVEST_KINDS.includes(command.kind)){summary=applyFirstHarvest(draft,command);}
    else if(FIRST_FERMENT_KINDS.includes(command.kind)){summary=applyFirstFerment(draft,command);}
    else if(SPIRIT_GARDEN_KINDS.includes(command.kind)){summary=applySpiritGardenSurvey(draft,command);}
    else if(SPIRIT_GARDEN_GROWTH_KINDS.includes(command.kind)){summary=applySpiritGardenGrowth(draft,command);}
    else if(SPIRIT_FARMING_PARASITE_KINDS.includes(command.kind)){summary=applySpiritFarmingParasite(draft,command);}
    else if(EXPLORATION_KINDS.includes(command.kind)){summary=applyExploration(draft,command,previewExploration(state,command));}
    else if(ABILITY_KINDS.includes(command.kind)){
      const gate=previewAbilityEffect(state,command);
      if(command.kind==='ABILITY_EXECUTE'&&abilityRequiresRoll(d.name))dice=await roll({seed:state.seed,branchId:state.branchId,commandId:command.commandId});
      summary=applyAbilityEffect(draft,command,gate,dice,rules);
    }
    else if(command.kind==='CHARACTER_CREATE_V2'){summary=applyExtendedCharacterCreation(draft,previewExtendedCharacterCreation(state,command));}
    else if(command.kind==='CHARACTER_CREATE'){summary=applyCharacterCreation(draft,previewCharacterCreation(state,command));}
    else if(command.kind==='CHARACTER_DEPART'){summary=applyCharacterDeparture(draft,previewCharacterDeparture(state,command));}
    else if(command.kind==='REST_RECOVER'){summary=applyRestRecovery(draft,previewRestRecovery(state,command));}
    else if(command.kind==='SPAR_TRAINING'){
      const gate=previewTrainingSpar(state,command);
      dice=await roll({seed:state.seed,branchId:state.branchId,commandId:command.commandId});
      summary=applyTrainingSpar(draft,command,gate,dice);
    }
    else if(command.kind==='WALK_LOCATION'){summary=applyWalking(draft,previewWalking(state,command));}
    else if(command.kind==='SKILL_LEARN'){summary=applySkillLearning(draft,command,previewSkillLearning(state,command));}
    else if(FIRST_LESSON_KINDS.includes(command.kind)){summary=applyFirstLesson(draft,command,previewFirstLesson(state,command));}
    else if(PRODUCTION_KINDS.includes(command.kind)){summary=applyProduction(draft,command,previewProduction(state,command));}
    else if(command.kind==='SHOP_LEDGER_COMPACT'){summary=compactShop(draft);}
    else if(command.kind==='SHOP_RESTOCK_ENABLE'){summary=enableShopRestock(draft,previewShopRestock(state,command));}
    else if(NARRATIVE_KINDS.includes(command.kind)){summary=applyNarrativeAdjudication(draft,command,previewNarrativeAdjudication(state,command));}
    else if(command.kind==='WORLD_EVENTS_ENABLE'){summary=enableAmbientEvents(draft);}
    else if(QUEST_KINDS.includes(command.kind)){summary=acceptCanonicalQuest(draft,previewCanonicalQuest(state,command));}
    else if(CONTRACT_KINDS.includes(command.kind)){summary=applyContract(draft,command,previewContract(state,command));}
    else if(RELATION_KINDS.includes(command.kind)){summary=applyRelationship(draft,command,previewRelationship(state,command));}
    else if(command.kind==='WORLD_LIFE_ENABLE'){summary=enableWorldLife(draft);}
    else if(command.kind==='WORLD_LIFE_OBSERVE'){summary=observeLife(draft,previewLifeObservation(state,command));draft.logicalTick=safeAdd(draft.logicalTick,1);}
    else if(command.kind==='COMBAT_POWER_ENABLE'){summary=enablePower(draft);}
    else if(command.kind==='COMBAT_DISCIPLINE_ENABLE'){summary=enableDiscipline(draft);}
    else if(command.kind.startsWith('CULTIVATION_')){
      const gate=previewCultivation(state,command);
      if(gate.major)dice=await roll({seed:state.seed,branchId:state.branchId,commandId:command.commandId});
      summary=applyCultivation(draft,command,gate,dice);
    }else if(command.kind==='SOURCE_PURCHASE_ITEM'){
      summary=applySourcePurchase(draft,command,previewSourcePurchase(state,command));
    }else if(command.kind==='SOURCE_CONSUME_ITEM'){
      summary=applyConsumable(draft,command,previewConsumable(state,command));
    }else if(command.kind.startsWith('SOURCE_')){
      const gate=previewSourceCommand(state,command);
      summary=reduceSourceCommand(draft,/** @type {import('../source-systems/canonical-contracts.js').VerifiedSourceCommand} */(/** @type {unknown} */(command)),gate);
    }
    else if(command.kind==='COMBAT_CAST'){
      const gate=previewCombatCast(state,command);
      if(combatRequiresRoll(d.name))dice=await roll({seed:state.seed,branchId:state.branchId,commandId:command.commandId});
      summary=applyCombatCast(draft,command,gate,dice,rules);
    }
    else if(command.kind==='WAIT'){draft.logicalTick=safeAdd(draft.logicalTick,number(d.ticks));summary=`Waited ${d.ticks} ticks`;}
    else if(command.kind==='TRAVEL_LOCATION'){summary=applyTravel(draft,previewTravel(state,command));}
    else if(command.kind==='MOVE_AREA'){
      const d=/** @type {import('./command-contracts.js').CorePayloads['MOVE_AREA']} */(payload);
      actor.areaId=d.toArea;draft.logicalTick=safeAdd(draft.logicalTick,1);summary=`Moved to ${d.toArea}`;
    }
    else if(command.kind==='MEET_NPC'){
      const d=/** @type {import('./command-contracts.js').CorePayloads['MEET_NPC']} */(payload);
      draft.logicalTick=safeAdd(draft.logicalTick,1);
      draft.npcMemory=recordNPCMeeting(state,d.name,draft.logicalTick);
      summary=`Met ${d.name} locally`;
    }
    else if(command.kind==='MEDITATE'){
      if(!applyHuaMeditation(draft,command)){
        actor.qi=Math.min(actor.maxQi,safeAdd(actor.qi,rules.meditate.qiGain));
        actor.cultivationProgress=Math.min(100,safeAdd(actor.cultivationProgress,rules.meditate.progressGain));
      }
      draft.logicalTick=safeAdd(draft.logicalTick,1);summary='Meditated';
    }
    else if(command.kind==='BREAKTHROUGH'){
      const rule=rules.breakthrough;
      actor.qi-=rule.qiCost;
      draft.inventories[command.actorId].items[rule.requiredItem]-=rule.requiredQuantity;
      if(draft.inventories[command.actorId].items[rule.requiredItem]===0)delete draft.inventories[command.actorId].items[rule.requiredItem];
      dice=await roll({seed:state.seed,branchId:state.branchId,commandId:command.commandId});
      if(dice.face>=rule.d20SuccessMin){actor.realmId=rule.to;actor.cultivationProgress=0;summary='Breakthrough succeeded';}
      else {actor.hp=Math.max(0,actor.hp-rule.failHpLoss);actor.alive=actor.hp>0;actor.meridianIntegrity=Math.max(0,actor.meridianIntegrity-rule.failMeridianLoss);summary='Breakthrough failed';}
      draft.logicalTick=safeAdd(draft.logicalTick,1);
    }
    else if(command.kind==='ATTACK'||command.kind==='COMBAT_EQUIPPED_ATTACK'){
      const d=/** @type {import('./command-contracts.js').CorePayloads['ATTACK']} */(payload);
      const weapon=command.kind==='COMBAT_EQUIPPED_ATTACK'?previewEquippedAttack(state,command):null;
      const techniqueId=weapon?'basic_sword':d.techniqueId;
      const skill=rules.techniques[techniqueId],target=draft.actors[d.targetId];
      if(weapon)draft.sourceCombat??={format:COMBAT_FORMAT,ward:null};
      actor.qi-=skill.qiCost;
      dice=await roll({seed:state.seed,branchId:state.branchId,commandId:command.commandId});
      const mastery=actor.masteryByTechnique[techniqueId];
      const attackMods=rpgCombatModifiers(state,command.actorId),defenseMods=rpgCombatModifiers(state,d.targetId);
      const effects=abilityCombatModifiers(state,command.actorId,d.targetId);
      const basePower=powerModifiers(state,command.actorId,d.targetId,'Sword Art');
      const power={...basePower,hit:basePower.hit+attackMods.hit-defenseMods.defense+effects.hit-effects.defense};
      const score=actor.attackRating+Math.floor(mastery/20)+dice.face-target.defenseRating+power.hit;
      if((state.sourcePower||state.rpgProgression||state.abilityEffects)?powerHit(actor,target,mastery,dice.face,skill.hitThreshold,power):score>=skill.hitThreshold){
        const base=skill.baseDamage+Math.floor(mastery/10)-target.armorRating+(weapon?.bonus??0)+attackMods.physicalDamage-defenseMods.armor;
        const damage=state.sourcePower?powerRawDamage(base,power):Math.max(1,base);
        const armorReduced=Math.min(damage,state.rpgProgression?0:sourceArmor(state,d.targetId));
        const impact=absorbWard(draft,d.targetId,damage-armorReduced,safeAdd(draft.logicalTick,1));
        const expanded=absorbAbilityDefense(draft,d.targetId,impact.damage,safeAdd(draft.logicalTick,1));
        const dealt=state.sourcePower?powerHpDamage(expanded.damage,target,power):expanded.damage;
        target.hp=Math.max(0,target.hp-dealt);target.alive=target.hp>0;
        summary=`Hit ${target.displayName}: ${dealt} damage${armorReduced?` (Source armor reduced ${armorReduced})`: ''}${impact.absorbed?` (Qi Ward absorbed ${impact.absorbed})`:''}${'reduced' in impact&&impact.reduced?` (Reinforcement reduced ${impact.reduced})`:''}${expanded.absorbed||expanded.reduced?` (Ability defense prevented ${expanded.absorbed+expanded.reduced})`:''}`;
      }else summary=`Missed ${target.displayName}`;
      if(state.sourcePower)summary+=` [realm gap ${power.gap}; earned Sword Art ${power.masteryLevel}${power.gap<0?'; upward defeat blocked':''}]`;
      if(weapon)summary+=` (equipped ${weapon.name}; +${weapon.bonus} damage on hit)`;
      draft.logicalTick=safeAdd(draft.logicalTick,1);
    }
    else if(command.kind==='PURCHASE'){
      const d=/** @type {import('./command-contracts.js').CorePayloads['PURCHASE']} */(payload);
      const listing=rules.shop[d.itemId], inv=draft.inventories[command.actorId];
      draft.wallets[command.actorId][listing.currency]-=listing.price*d.quantity;
      inv.items[d.itemId]=safeAdd(inv.items[d.itemId]||0,d.quantity*listing.quantity);
      draft.logicalTick=safeAdd(draft.logicalTick,1);summary=`Purchased ${d.quantity} ${d.itemId}`;
      draft.economyLedger=recordPurchase(state,{itemId:d.itemId,quantity:d.quantity,currency:listing.currency,amount:listing.price*d.quantity},draft.logicalTick);
    }
    else if(command.kind==='GIFT_SPIRIT_STONES'){
      const d=/** @type {import('./command-contracts.js').CorePayloads['GIFT_SPIRIT_STONES']} */(payload);
      const npc=checkLocalGift(state,d.name,d.amount);
      draft.wallets.pc_001.spirit_stones-=d.amount;
      draft.logicalTick=safeAdd(draft.logicalTick,1);
      const record=recordGift(state,npc,d.amount,draft.logicalTick);
      draft.economyLedger=record.economyLedger;
      draft.factionPatronage=record.factionPatronage;
      summary=`Gave ${d.amount} Spirit Stones to ${npc.name}${npc.faction?` (${npc.faction})`:''}; recorded support, not NPC consent or allegiance`;
    }
    else if(command.kind==='SOCIAL_APPROACH'){
      const d=/** @type {import('./command-contracts.js').CorePayloads['SOCIAL_APPROACH']} */(payload);
      const npc=checkSocialApproach(state,d.name,d.topic);
      draft.logicalTick=safeAdd(draft.logicalTick,1);
      const record=recordSocialApproach(state,npc,/** @type {import('../world/social-contracts.js').SocialTopic} */(d.topic),draft.logicalTick);
      draft.socialEvidence=record.evidence;
      summary=`Social approach to ${npc.name} (${d.topic}): ${record.response} [simulation, no agreement]`;
    }
    else if(command.kind==='SHARE_PUBLIC_REPORT'){
      const d=/** @type {import('./command-contracts.js').CorePayloads['SHARE_PUBLIC_REPORT']} */(payload);
      draft.logicalTick=safeAdd(draft.logicalTick,1);
      draft.informationEvidence=recordPublicReport(state,d.name,d.pulseId,draft.logicalTick);
      summary=`Player reported public presence ${d.pulseId} to ${d.name}; not verified NPC belief`;
    }
    else if(command.kind==='NEGOTIATE_TRADE'){
      const d=/** @type {import('./command-contracts.js').CorePayloads['NEGOTIATE_TRADE']} */(payload);
      draft.logicalTick=safeAdd(draft.logicalTick,1);
      const offer=recordTradeOffer(state,d,draft.logicalTick);
      draft.negotiationEvidence=offer.evidence;
      summary=`Offer to ${d.name} for ${d.quantity} ${d.itemId}: ${d.offer} stones (${offer.status}, starter reference ${offer.referenceTotal}); no agreement or transfer`;
    }
    else if(command.kind==='USE_ITEM'){
      const d=/** @type {import('./command-contracts.js').CorePayloads['USE_ITEM']} */(payload);
      const effect=rules.items[d.itemId],inv=draft.inventories[command.actorId];
      inv.items[d.itemId]--;if(inv.items[d.itemId]===0)delete inv.items[d.itemId];
      actor.qi=Math.min(actor.maxQi,safeAdd(actor.qi,effect.qiRestore));
      draft.logicalTick=safeAdd(draft.logicalTick,1);summary=`Used ${d.itemId}`;
    }
    else if(command.kind==='ADMIN_GRANT'){
      const d=/** @type {import('./command-contracts.js').CorePayloads['ADMIN_GRANT']} */(payload);
      if(['qi','hp'].includes(d.resource)){actor[d.resource]=Math.min(actor['max'+d.resource.slice(0,1).toUpperCase()+d.resource.slice(1)],safeAdd(actor[d.resource],d.amount));}
      else draft.wallets[command.actorId][d.resource]=safeAdd(draft.wallets[command.actorId][d.resource]||0,d.amount);
      summary=`Developer grant: ${d.amount} ${d.resource}`;
    }
    // M3.3 backward compatibility: a legacy v0.9 state gains empty bounded
    // economy records on ANY successful command, not just a purchase or gift.
    if(draft.economyLedger===undefined)draft.economyLedger=emptyEconomyLedger();
    if(draft.factionPatronage===undefined)draft.factionPatronage=emptyFactionPatronage();
    if(draft.socialEvidence===undefined)draft.socialEvidence=emptySocialEvidence();
    if(draft.informationEvidence===undefined)draft.informationEvidence=emptyInformationEvidence();
    if(draft.negotiationEvidence===undefined)draft.negotiationEvidence=emptyNegotiationEvidence();
    draft.informationEvidence=advanceInformationEvidence(state,draft);
    draft.worldPulse=advanceWorldPulse(state,draft);
    summary+=advanceWorldLife(state,draft,command);
    summary+=advanceRelationships(draft);
    summary+=advanceProduction(state,draft);
    summary+=advanceCanonicalQuest(state,draft,command);
    summary+=advanceAmbientEvents(state,draft);
    summary+=settleTypedStatuses(state,draft);
    summary+=await settleNpcCombat(state,draft,command);
    summary+=await advanceNpcTactics(state,draft);
    summary+=advanceNpcRoster(state,draft);
    summary+=advanceResourceRecovery(state,draft,command);
    summary+=advanceRpgProgression(state,draft,command);
    summary+=advanceAbilityEffects(state,draft);
    expireCombatEffects(draft);
    summary+=advanceWorldStudio(state,draft,command);
    summary+=advanceQuestStudio(state,draft,command);
    summary+=advanceDormantNpcObjectives(draft);
    advanceNpcSuccession(draft);
    summary+=advanceNpcStory(draft);
    summary+=advanceAuthoredEvents(state,draft,command);
    summary+=advanceTriggerQuests(state,draft,command);
    advanceRegionalAgriculture(state,draft);
    advanceRegionalMarket(state,draft);
    summary+=advanceProceduralStory(state,draft,command);
    summary+=advanceWorldOpportunities(state,draft,command);
    summary+=advanceFrontierWatch(draft);
    summary+=advanceQuestExpeditions(state,draft,command);
    summary+=advanceCanonicalProgression(state,draft,command);
    summary+=advanceFirstWave(state,draft,command);
    summary+=advanceDen(state,draft,command);
    summary+=advanceAlpha(state,draft,command);
    summary+=advanceCleansing(state,draft,command);
    summary+=advanceSealField(state,draft,command);
    summary+=advanceHuaResponse(state,draft,command);
    // Observe after event reducers that may commit receipts during time settlement.
    summary+=advanceJourneyQuests(state,draft,command);
    assertState({...draft,revision:safeAdd(state.revision,1)});
    const patches=changes(state,draft).filter(p=>p.path[0]!=='eventHeadHash'&&p.path[0]!=='revision');
    const nextRevision=safeAdd(state.revision,1);
    /** @type {import('./event-contracts.js').EventBody} */
    const eventBody={eventId:`${state.branchId}_${nextRevision}`,commandId:command.commandId,sequence:nextRevision,branchId:state.branchId,turnIndex:draft.logicalTick,kind:command.kind,payload:{changes:patches,summary,origin:command.origin},rollReceipt:dice,prevHash:state.eventHeadHash,beforeHash};
    // M7.3 source events carry explicit command arguments to allow semantic replay.
    // Never change the wire encoding or hashes of historical v1-v3 events.
    if(command.kind.startsWith('SOURCE_')&&draft.sourceSystems?.format===SOURCE_FORMAT_V4)
      eventBody.payload.sourceCommand=clone(command.payload);
    // New UI exchanges carry the chosen technique even in legacy campaigns. Preserve old event hashes.
    if((command.kind==='ATTACK'&&command.commandId.startsWith('exchange_v1_'))||draft.huaCultivation||command.kind===HUA_CULTIVATION_ENABLE||draft.huaResponse||HUA_RESPONSE_KINDS.includes(command.kind)||draft.sealField||SEAL_FIELD_KINDS.includes(command.kind)||draft.cleansing||CLEANSING_KINDS.includes(command.kind)||draft.alphaPlea||ALPHA_KINDS.includes(command.kind)||draft.firstWave||FIRST_WAVE_KINDS.includes(command.kind)||draft.firstDeployment||FIRST_DEPLOYMENT_KINDS.includes(command.kind)||draft.eventProgression||PROGRESSION_KINDS.includes(command.kind)||draft.proceduralStory||STORY_KINDS.includes(command.kind)||draft.regionalMarket||MARKET_KINDS.includes(command.kind)||draft.regionalAgriculture||AGRICULTURE_KINDS.includes(command.kind)||draft.questResolution||draft.antidoteCase||draft.localQuestWork||RESOLUTION_KINDS.includes(command.kind)||draft.triggerQuests||TRIGGER_QUEST_KINDS.includes(command.kind)||draft.authoredEventRuntime||AUTHORED_EVENT_KINDS.includes(command.kind)||draft.worldOpportunities||OPPORTUNITY_KINDS.includes(command.kind)||draft.npcCombat||NPC_COMBAT_KINDS.includes(command.kind)||draft.worldStudio||STUDIO_KINDS.includes(command.kind)||draft.questStudio||QUEST_STUDIO_KINDS.includes(command.kind)||draft.creatorTools||CREATOR_KINDS.includes(command.kind)||reviewedV4(command)||draft.worldWork||draft.npcMemory?.version===2||draft.worldExploration||draft.gameMode||draft.resourceRecovery||draft.higherCultivation||draft.rpgProgression||draft.skillCurriculum||draft.abilityEffects||draft.journeyQuests||draft.exploration||reviewedV3(command)||draft.restRecovery||draft.trainingSpar||draft.worldWalking||draft.skillLearning||draft.firstLesson||draft.characterStart||reviewedV2(command)||draft.productionEconomy||draft.npcRelationships||draft.narrativeAdjudication||draft.ambientEvents||draft.canonicalQuest||draft.sourceShopRestock||draft.worldContracts||draft.worldTravel||draft.worldLife||draft.sourcePower||draft.sourceCombat||draft.sourceConsumables||draft.sourceAcquisition||draft.sourceCultivation)eventBody.payload.combatCommand={actorId:command.actorId,payload:clone(command.payload),...((reviewedV2(command)||reviewedV3(command)||reviewedV4(command))?{gmSchema:command.gmSchema}:{})};
    const event=await sealEvent(eventBody);
    draft.revision=nextRevision;draft.eventHeadHash=event.eventHash;
    const stateHash=await hashObject(draft);
    return {ok:/** @type {const} */(true),code:'COMMITTED',revision:nextRevision,events:[event],receipt:{summary,dice,stateHash},nextState:draft,stateHash};
  }catch(err){return failure(err instanceof Error&&err.message?err.message:'INTERNAL_ERROR',state);}
}
/** @param {unknown} snapshot @param {import('./event-contracts.js').GameEvent[]} events */
export async function replay(snapshot,events){
  let state=clone(snapshot);
  assertState(state);
  // Capture the entire event batch synchronously, before the first digest await.
  // Otherwise a caller can mutate later events while an earlier event is verified.
  /** @type {import('./event-contracts.js').GameEvent[]} */
  const captured=[...events].map(input=>JSON.parse(canonical(input)));
  for(const event of captured){
    if(event.prevHash!==state.eventHeadHash||event.sequence!==state.revision+1||event.branchId!==state.branchId||event.beforeHash!==await hashObject(state))throw new Error('REPLAY_CHAIN_MISMATCH');
    const {eventHash,...unhashed}=event;
    if(eventHash!==await hashObject(unhashed))throw new Error('EVENT_HASH_MISMATCH');
    // The legacy state is dynamically typed; assertState below checks the patched result.
    const next=/** @type {typeof state} */(applyPatch(state,event.payload.changes,OWNED_PATHS));
    next.revision=event.sequence;next.eventHeadHash=eventHash;
    assertState(next);
    // An unsigned, rehashed patch is not proof that progression obeyed the reducer.
    // Re-execute all v4 source actions, and prohibit unrelated events changing v4 source data.
    if((event.kind==='ATTACK'&&event.commandId.startsWith('exchange_v1_'))||event.kind===HUA_CULTIVATION_ENABLE||state.huaCultivation||next.huaCultivation||HUA_RESPONSE_KINDS.includes(event.kind)||state.huaResponse||next.huaResponse||SEAL_FIELD_KINDS.includes(event.kind)||state.sealField||next.sealField||CLEANSING_KINDS.includes(event.kind)||state.cleansing||next.cleansing||ALPHA_KINDS.includes(event.kind)||state.alphaPlea||next.alphaPlea||FIRST_WAVE_KINDS.includes(event.kind)||state.firstWave||next.firstWave||FIRST_DEPLOYMENT_KINDS.includes(event.kind)||state.firstDeployment||next.firstDeployment||PROGRESSION_KINDS.includes(event.kind)||state.eventProgression||next.eventProgression||STORY_KINDS.includes(event.kind)||state.proceduralStory||next.proceduralStory||MARKET_KINDS.includes(event.kind)||state.regionalMarket||next.regionalMarket||AGRICULTURE_KINDS.includes(event.kind)||state.regionalAgriculture||next.regionalAgriculture||RESOLUTION_KINDS.includes(event.kind)||state.questResolution||next.questResolution||state.antidoteCase||next.antidoteCase||state.localQuestWork||next.localQuestWork||TRIGGER_QUEST_KINDS.includes(event.kind)||state.triggerQuests||next.triggerQuests||AUTHORED_EVENT_KINDS.includes(event.kind)||state.authoredEventRuntime||next.authoredEventRuntime||OPPORTUNITY_KINDS.includes(event.kind)||state.worldOpportunities||next.worldOpportunities||NPC_COMBAT_KINDS.includes(event.kind)||state.npcCombat||next.npcCombat||STUDIO_KINDS.includes(event.kind)||state.worldStudio||next.worldStudio||QUEST_STUDIO_KINDS.includes(event.kind)||state.questStudio||next.questStudio||CREATOR_KINDS.includes(event.kind)||state.creatorTools||next.creatorTools||[...RPG_KINDS,...CURRICULUM_KINDS,...ABILITY_KINDS,...JOURNEY_QUEST_KINDS,...EXPLORATION_KINDS,...RESOURCE_RECOVERY_KINDS,...HIGHER_CULTIVATION_KINDS,...GAME_MODE_KINDS,...WORLD_EXPEDITION_KINDS,...NPC_NETWORK_KINDS,...WORLD_WORK_KINDS].includes(event.kind)||state.worldWork||next.worldWork||state.npcMemory?.version===2||next.npcMemory?.version===2||state.worldExploration||next.worldExploration||state.gameMode||next.gameMode||state.resourceRecovery||next.resourceRecovery||state.higherCultivation||next.higherCultivation||state.rpgProgression||next.rpgProgression||state.skillCurriculum||next.skillCurriculum||state.abilityEffects||next.abilityEffects||state.journeyQuests||next.journeyQuests||state.exploration||next.exploration||['REST_RECOVER','SPAR_TRAINING','WALK_LOCATION','SKILL_LEARN',...FIRST_LESSON_KINDS].includes(event.kind)||state.restRecovery||next.restRecovery||state.trainingSpar||next.trainingSpar||state.worldWalking||next.worldWalking||state.skillLearning||next.skillLearning||state.firstLesson||next.firstLesson||event.kind==='CHARACTER_CREATE'||event.kind==='CHARACTER_CREATE_V2'||event.kind==='CHARACTER_DEPART'||state.characterStart||next.characterStart||PRODUCTION_KINDS.includes(event.kind)||state.productionEconomy||next.productionEconomy||RELATION_KINDS.includes(event.kind)||state.npcRelationships||next.npcRelationships||NARRATIVE_KINDS.includes(event.kind)||state.narrativeAdjudication||next.narrativeAdjudication||event.kind==='WORLD_EVENTS_ENABLE'||state.ambientEvents||next.ambientEvents||QUEST_KINDS.includes(event.kind)||state.canonicalQuest||next.canonicalQuest||event.kind==='SHOP_RESTOCK_ENABLE'||state.sourceShopRestock||next.sourceShopRestock||CONTRACT_KINDS.includes(event.kind)||state.worldContracts||next.worldContracts||event.kind==='TRAVEL_LOCATION'||state.worldTravel||next.worldTravel||(event.payload.origin==='gm-reviewed'&&(isV2Action(event.kind)||isV3Action(event.kind)||isV4Action(event.kind)))||state.worldLife||next.worldLife||['WORLD_LIFE_ENABLE','WORLD_LIFE_OBSERVE'].includes(event.kind)||state.sourceStatuses||next.sourceStatuses||state.sourcePower||next.sourcePower||event.kind==='COMBAT_POWER_ENABLE'||state.sourceCultivation||next.sourceCultivation||event.kind.startsWith('CULTIVATION_')||state.sourceCombat||next.sourceCombat||state.sourceConsumables||next.sourceConsumables||state.sourceAcquisition||next.sourceAcquisition||event.kind==='SOURCE_PURCHASE_ITEM'||event.kind==='SOURCE_CONSUME_ITEM'||event.kind==='COMBAT_EQUIPPED_ATTACK'||event.kind==='COMBAT_CAST'||event.payload.combatCommand!==undefined){
      const c=event.payload.combatCommand;
      if(!c||typeof c.actorId!=='string')throw Error('COMBAT_SEMANTIC_REPLAY_DRIFT');
      const result=await apply(state,{commandId:event.commandId,campaignId:state.campaignId,branchId:state.branchId,actorId:c.actorId,origin:event.payload.origin,expectedRevision:state.revision,kind:event.kind,payload:c.payload,...(Object.hasOwn(c,'gmSchema')?{gmSchema:c.gmSchema}:{})});
      if(!result.ok||result.events[0].eventHash!==eventHash)throw Error('COMBAT_SEMANTIC_REPLAY_DRIFT');
    }else if(state.sourceSystems?.format===SOURCE_FORMAT_V4||next.sourceSystems?.format===SOURCE_FORMAT_V4){
      if(event.kind.startsWith('SOURCE_')){
        const result=await apply(state,{commandId:event.commandId,campaignId:state.campaignId,branchId:state.branchId,
          actorId:'pc_001',origin:event.payload.origin,expectedRevision:state.revision,kind:event.kind,payload:/** @type {Record<string,unknown>} */(event.payload.sourceCommand)});
        if(!result.ok||result.events[0].eventHash!==eventHash)throw Error('SOURCE_SEMANTIC_REPLAY_DRIFT');
      }else if(canonical(state.sourceSystems??null)!==canonical(next.sourceSystems??null))throw Error('SOURCE_SEMANTIC_REPLAY_DRIFT');
    }
    state=next;
  }
  return state;
}
/** @param {import('./event-contracts.js').GameCommand} cmd */
export function commandPayloadFingerprint(cmd){
  const {expectedRevision,...payload}=cmd;
  return canonical(payload);
}
