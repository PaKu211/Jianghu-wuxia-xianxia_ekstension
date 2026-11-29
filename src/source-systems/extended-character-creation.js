/** Authored openings beyond the legacy beginner presets. V2 explicitly opts in
 * to RPG progression and records advanced realms as genesis facts. It never
 * claims previous training, breakthrough attempts, quest completion or NPC
 * combat statistics. Placement and grants come from the pinned public source. */
import {canonical,clone} from '../core/crypto.js';
import {AREA_RULES_SHA256} from '../world/area-rules.js';
import {REGISTRY,SOURCE_SHA256,PUBLIC_INDEX_SHA256} from './data/public-registry.js';
import {QUEST_PUBLIC_SHA256} from './data/public-quest-index.js';
import {SOURCE_FORMAT_V4,SOURCE_SCOPE,STARTING_ATTRIBUTES} from './canonical-source.js';
import {previewCharacterStart} from './source-rules.js';
import {getExtendedStart,creationTraitOptionsV2,requiredTraitsV2,sourceOriginUnlocks,sourceOriginV2Valid,SOURCE_ORIGIN_FORMAT_V2,SOURCE_ORIGIN_POLICY_V2} from './extended-starts.js';
import {initializeRpgOriginV2,assertRpgProgression,rpgAwakeningValid,RPG_POLICY} from './rpg-progression.js';
import {createMortalOriginAnchor,assertMortalOriginCultivation,MORTAL_CULTIVATION_FORMAT_V2} from './origin-cultivation.js';
import {HIGHER_REALMS,HIGHER_CULTIVATION_FORMAT_V2,initializeHigherOriginV2,assertHigherCultivation} from './higher-cultivation.js';
import {exactKeys as exact,boundedInteger as int} from './gameplay-contracts.js';

export const CHARACTER_CREATION_FORMAT_V2='jianghu-character-start-v2';
export const CHARACTER_CREATION_POLICY_V2='jianghu-extended-creation-v1';
export const EXTENDED_CREATION_SKILL_LIMIT=3;
/** @typedef {{version:2,storyStart:string,displayName:string,traits:string[],skills:string[],attributes:Record<string,number>,locationId:string,areaId:string|null,realmId:string}} CharacterPayloadV2 */
/** @typedef {{format:'jianghu-character-start-v2',policy:string,sourceHash:string,registryHash:string,mapHash:string,storyStart:string,displayName:string,locationId:string,areaId:string|null,realmId:string,startRevision:number,openingQuests:string[],partyAssociations:string[],declaredLevels:number[]|null,earnedStartingLevel:1,initialCondition:string,openingScope:'origin-and-starting-grants'}} CharacterStartReceiptV2 */
/** @typedef {import('../core/event-contracts.js').CampaignStateCore & {worldMapHash?:string,creatorTools?:import('../creator/items.js').CreatorLedger,sourceSystems?:import('./canonical-contracts.js').SourceLedger,characterStart?:CharacterStartReceiptV2|{format:string,realmId:string},rpgProgression?:import('./rpg-contracts.js').RpgProgressionLedger,sourceCultivation?:import('./gameplay-contracts.js').CultivationLedger|import('./origin-cultivation.js').MortalOriginLedger,higherCultivation?:import('./higher-cultivation.js').HigherCultivationLedger}} ExtendedCreationState */
/** @typedef {{payload:CharacterPayloadV2,preset:import('./extended-starts.js').ExtendedStart,sourcePlan:import('./canonical-contracts.js').StartPlan,origin:import('./extended-starts.js').SourceOriginV2,realmId:string,hp:number,maxHp:number,qi:number,maxQi:number,meridianIntegrity:number,startingStones:number,inventory:Record<string,number>,policy:string}} ExtendedCreationPlan */
/** @param {string} code @returns {never} */
function fail(code){throw Error(code);}
const payloadKeys=['version','storyStart','displayName','traits','skills','attributes','locationId','areaId','realmId'];
const receiptKeys=['format','policy','sourceHash','registryHash','mapHash','storyStart','displayName','locationId','areaId','realmId','startRevision','openingQuests','partyAssociations','declaredLevels','earnedStartingLevel','initialCondition','openingScope'];

/** A complete immutable proposal; difficulty/level labels stay metadata. Exact
 * numerical starting injuries are explicitly local V2 opening policy.
 * @param {unknown} input @returns {ExtendedCreationPlan} */
export function planExtendedCharacterCreation(input){
 if(!exact(input,payloadKeys))fail('CHARACTER_PAYLOAD_INVALID');
 const raw=/** @type {Record<string,unknown>} */(input);
 if(raw.version!==2)fail('CHARACTER_VERSION_INVALID');
 const preset=getExtendedStart(raw.storyStart);if(!preset)fail('CHARACTER_STORY_NOT_SUPPORTED');
 if(typeof raw.displayName!=='string'||raw.displayName.length<1||raw.displayName.length>60||raw.displayName.trim()!==raw.displayName||/[\x00-\x1f\x7f\u2028\u2029]/.test(raw.displayName))fail('CHARACTER_NAME_INVALID');
 if(typeof raw.realmId!=='string'||!preset.realmOptions.includes(raw.realmId))fail('CHARACTER_REALM_INVALID');
 if(raw.locationId!==preset.locationId||(preset.areaOptions.length?(typeof raw.areaId!=='string'||!preset.areaOptions.includes(raw.areaId)):raw.areaId!==null))fail('CHARACTER_START_LOCATION_INVALID');
 if(!Array.isArray(raw.traits)||raw.traits.length>32||raw.traits.some(n=>typeof n!=='string'))fail('CHARACTER_TRAITS_INVALID');
 const traits=/** @type {string[]} */(raw.traits),allowed=new Set(creationTraitOptionsV2(preset.name,raw.realmId));
 if(new Set(traits).size!==traits.length)fail('DUPLICATE_TRAIT');
 if(traits.some(n=>!allowed.has(n)))fail('CHARACTER_TRAIT_NOT_AVAILABLE');
 if(requiredTraitsV2(preset.name,raw.realmId).some(n=>!traits.includes(n)))fail('CHARACTER_REQUIRED_TRAIT');
 if(!Array.isArray(raw.skills)||raw.skills.length>EXTENDED_CREATION_SKILL_LIMIT||raw.skills.some(n=>typeof n!=='string'))fail('CHARACTER_SKILL_LIMIT');
 if(!exact(raw.attributes,REGISTRY.settings.attributeNames))fail('CHARACTER_ATTRIBUTE_BUDGET_INVALID');
 const allocation=/** @type {Record<string,unknown>} */(raw.attributes);
 if(!REGISTRY.settings.attributeNames.every(n=>int(allocation[n],STARTING_ATTRIBUTES.base,STARTING_ATTRIBUTES.max))||REGISTRY.settings.attributeNames.reduce((sum,n)=>sum+Number(allocation[n])-STARTING_ATTRIBUTES.base,0)!==STARTING_ATTRIBUTES.points)fail('CHARACTER_ATTRIBUTE_BUDGET_INVALID');
 const origin={format:SOURCE_ORIGIN_FORMAT_V2,policy:SOURCE_ORIGIN_POLICY_V2,storyStart:preset.name,realmId:raw.realmId,locationId:preset.locationId,areaId:/** @type {string|null} */(raw.areaId)};
 const unlockedTraits=sourceOriginUnlocks({format:SOURCE_FORMAT_V4,storyStart:preset.name,selectedTraits:traits,originV2:origin});
 const sourcePlan=previewCharacterStart({storyStart:preset.name,traits,skills:raw.skills,unlockedTraits});
 if(!sourcePlan.ok)fail('code' in sourcePlan?sourcePlan.code:'CHARACTER_TRAITS_INVALID');
 if(!('items' in sourcePlan)||!sourcePlan.items||!sourcePlan.abilities)fail('CHARACTER_SOURCE_PLAN_INVALID');
 const maxHp=Math.max(1,RPG_POLICY.baseHp+(sourcePlan.resources.Vitality||0)),maxQi=raw.realmId==='Uncultivated'?0:Math.max(0,RPG_POLICY.baseQi+(sourcePlan.resources.Qi||0)),maxWillpower=Math.max(0,RPG_POLICY.baseWillpower+(sourcePlan.resources.Willpower||0));
 if(![maxHp,maxQi,maxWillpower].every(n=>int(n,0,RPG_POLICY.capacityLimit)))fail('CHARACTER_RESOURCE_INVALID');
 const startingStones=sourcePlan.items['Spirit Stones']||0,inventory={...sourcePlan.items};
 if(!int(startingStones,0,100_000_000))fail('CHARACTER_RESOURCE_INVALID');delete inventory['Spirit Stones'];
 const hp=preset.condition==='wounded'?Math.max(1,Math.floor(maxHp/2)):maxHp;
 const qi=preset.condition==='qi-empty'?0:preset.condition==='wounded'?Math.floor(maxQi/4):preset.condition==='poisoned'?Math.floor(maxQi/2):maxQi;
 const meridianIntegrity=['wounded','poisoned'].includes(preset.condition)?50:80;
 const payload=/** @type {CharacterPayloadV2} */(JSON.parse(canonical(input)));
 return {payload,preset:clone(preset),sourcePlan:clone(sourcePlan),origin,realmId:raw.realmId,hp,maxHp,qi,maxQi,meridianIntegrity,startingStones,inventory,policy:CHARACTER_CREATION_POLICY_V2};
}
/** @param {ExtendedCreationPlan} plan @returns {CharacterStartReceiptV2} */
function receiptFor(plan){
 const p=plan.payload;
 return {format:CHARACTER_CREATION_FORMAT_V2,policy:CHARACTER_CREATION_POLICY_V2,sourceHash:SOURCE_SHA256,registryHash:PUBLIC_INDEX_SHA256,mapHash:AREA_RULES_SHA256,storyStart:p.storyStart,displayName:p.displayName,locationId:p.locationId,areaId:p.areaId,realmId:p.realmId,startRevision:1,
  openingQuests:clone(plan.sourcePlan.startingQuests),partyAssociations:clone(plan.sourcePlan.startingPartyNPCs),declaredLevels:plan.preset.declaredLevels?[...plan.preset.declaredLevels]:null,earnedStartingLevel:1,initialCondition:plan.preset.condition,openingScope:'origin-and-starting-grants'};
}
/** @param {ExtendedCreationState} state */
function requireGenesis(state){
 if(state.characterStart!==undefined||state.sourceSystems!==undefined||state.rpgProgression!==undefined||state.sourceCultivation!==undefined||state.higherCultivation!==undefined)fail('CHARACTER_ALREADY_CREATED');
 if(state.revision!==0||state.logicalTick!==0)fail('CHARACTER_REQUIRES_GENESIS');
 if(state.rulesetId!=='murim-starter'||state.worldMapHash!==AREA_RULES_SHA256)fail('CHARACTER_WORLD_NOT_SUPPORTED');
 if(!Object.hasOwn(state.actors,'pc_001')||!state.actors.pc_001.alive||state.actors.pc_001.hp<1||!Object.hasOwn(state.wallets,'pc_001')||!Object.hasOwn(state.inventories,'pc_001'))fail('CHARACTER_PLAYER_REQUIRED');
}
/** @param {ExtendedCreationState} state @param {import('./gameplay-contracts.js').ActionCommand} command */
export function previewExtendedCharacterCreation(state,command){
 if(command.kind!=='CHARACTER_CREATE_V2')fail('CHARACTER_COMMAND_UNKNOWN');
 if(command.actorId!=='pc_001'||command.origin!=='manual-ui'||Object.hasOwn(command,'gmSchema'))fail('CHARACTER_REQUIRES_PLAYER');
 requireGenesis(state);return planExtendedCharacterCreation(command.payload);
}
/** Revalidation precedes every mutation. Genesis anchors contain no historical
 * costs or XP; RPG capacities use exactly the selected source traits.
 * @param {ExtendedCreationState} draft @param {ExtendedCreationPlan} plan */
export function applyExtendedCharacterCreation(draft,plan){
 requireGenesis(draft);const checked=planExtendedCharacterCreation(plan?.payload);
 if(canonical(plan)!==canonical(checked))fail('CHARACTER_PLAN_INVALID');
 const p=checked.payload,pc=draft.actors.pc_001,anchor=createMortalOriginAnchor(checked.origin),receipt=receiptFor(checked);
 /** @type {import('./canonical-contracts.js').SourceLedger} */
 const source={format:SOURCE_FORMAT_V4,scope:SOURCE_SCOPE,sourceHash:SOURCE_SHA256,registryHash:PUBLIC_INDEX_SHA256,questHash:QUEST_PUBLIC_SHA256,storyStart:p.storyStart,selectedTraits:clone(p.traits),selectedSkills:clone(p.skills),startRevision:1,inventory:clone(checked.inventory),equipped:{},learnedAbilities:clone(checked.sourcePlan.abilities),lastUsed:{},tracked:{},observations:[],attributeAllocation:clone(p.attributes),currencyRedeemed:checked.startingStones,training:{},progression:{attributeIncreases:{}},originV2:clone(checked.origin)};
 pc.displayName=p.displayName;pc.locationId=p.locationId;if(p.areaId===null)delete pc.areaId;else pc.areaId=p.areaId;pc.realmId=p.realmId;
 pc.hp=checked.hp;pc.maxHp=checked.maxHp;pc.qi=checked.qi;pc.maxQi=checked.maxQi;pc.meridianIntegrity=checked.meridianIntegrity;pc.cultivationProgress=0;
 draft.wallets.pc_001={spirit_stones:checked.startingStones};draft.inventories.pc_001={capacity:5,items:{}};
 draft.sourceSystems=source;draft.characterStart=receipt;initializeRpgOriginV2(draft);
 if(anchor)draft.sourceCultivation=anchor;else if(HIGHER_REALMS.includes(p.realmId))initializeHigherOriginV2(draft);
 return `Created ${p.displayName}: ${p.storyStart}, ${p.locationId}${p.areaId===null?'':` / ${p.areaId}`}; ${p.realmId}${anchor||draft.higherCultivation?' (Early)':''}; authored starting grants, ${checked.startingStones} Spirit Stones; RPG policy enabled, earned level 1; opening quest and party references recorded`;
}
/** Persistent origin validation. Current movement, earned levels and future
 * cultivation do not rewrite this receipt. Semantic replay proves transitions.
 * @param {ExtendedCreationState} state */
export function assertExtendedCharacterCreation(state){
 const raw=state.characterStart;if(raw===undefined||raw.format!==CHARACTER_CREATION_FORMAT_V2)return;
 const receipt=/** @type {CharacterStartReceiptV2} */(raw),source=state.sourceSystems,rpg=state.rpgProgression;
 if(!exact(receipt,receiptKeys)||!source||source.format!==SOURCE_FORMAT_V4||source.startRevision!==1||source.storyStart!==receipt.storyStart||!source.attributeAllocation||!sourceOriginV2Valid(source)||state.rulesetId!=='murim-starter'||state.worldMapHash!==AREA_RULES_SHA256||!int(state.revision,1,Number.MAX_SAFE_INTEGER)||state.actors.pc_001?.displayName!==receipt.displayName||!rpg||rpg.enabledRevision!==1||rpg.enabledTick!==0)fail('CHARACTER_START_STATE_INVALID');
 let plan;
 try{plan=planExtendedCharacterCreation({version:2,storyStart:receipt.storyStart,displayName:receipt.displayName,traits:source.selectedTraits,skills:source.selectedSkills,attributes:source.attributeAllocation,locationId:receipt.locationId,areaId:receipt.areaId,realmId:receipt.realmId});}
 catch{fail('CHARACTER_START_STATE_INVALID');}
 if(canonical(receipt)!==canonical(receiptFor(plan))||canonical(source.originV2)!==canonical(plan.origin)||(state.creatorTools?!int(source.currencyRedeemed,plan.startingStones,Number.MAX_SAFE_INTEGER):source.currencyRedeemed!==plan.startingStones))fail('CHARACTER_START_STATE_INVALID');
 assertRpgProgression(state);
 const originAnchor=createMortalOriginAnchor(plan.origin);
 if(originAnchor){if(state.sourceCultivation?.format!==MORTAL_CULTIVATION_FORMAT_V2)fail('CHARACTER_START_STATE_INVALID');assertMortalOriginCultivation(state);}
 if(HIGHER_REALMS.includes(plan.realmId)){if(state.higherCultivation?.format!==HIGHER_CULTIVATION_FORMAT_V2)fail('CHARACTER_START_STATE_INVALID');assertHigherCultivation(state);}
 if(receipt.realmId==='Uncultivated'&&!rpgAwakeningValid(state)&&(state.actors.pc_001.realmId!=='Uncultivated'||state.actors.pc_001.qi!==0||state.actors.pc_001.maxQi!==0))fail('CHARACTER_START_STATE_INVALID');
 if(state.revision===1){
  const pc=state.actors.pc_001;
  if(pc.locationId!==receipt.locationId||(pc.areaId??null)!==receipt.areaId||pc.realmId!==receipt.realmId||pc.hp!==plan.hp||pc.maxHp!==plan.maxHp||pc.qi!==plan.qi||pc.maxQi!==plan.maxQi||pc.meridianIntegrity!==plan.meridianIntegrity||pc.cultivationProgress!==0||state.logicalTick!==0||
   canonical(state.wallets.pc_001)!==canonical({spirit_stones:plan.startingStones})||canonical(state.inventories.pc_001)!==canonical({capacity:5,items:{}})||canonical(source.inventory)!==canonical(plan.inventory)||canonical(source.training)!=='{}'||canonical(source.progression)!==canonical({attributeIncreases:{}})||canonical(source.learnedAbilities)!==canonical(plan.sourcePlan.abilities)||canonical(source.tracked)!=='{}'||source.observations.length!==0||Object.keys(source.equipped).length!==0||Object.keys(source.lastUsed).length!==0||rpg.willpower!==Math.min(RPG_POLICY.initialWillpower,rpg.maxWillpower)||rpg.meditationDepth!==0||rpg.seclusion!==null||rpg.lastSeclusion!==null||Object.keys(rpg.earnedTraits).length!==0||rpg.awakening!==null||rpg.awakeningPreparation!==null)fail('CHARACTER_START_STATE_INVALID');
 }
}
