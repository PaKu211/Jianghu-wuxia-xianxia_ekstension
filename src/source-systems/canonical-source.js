import {subtractCleansingHerbs} from '../world/cleansing.js';
import {subtractAlchemyTrialHerbs} from '../world/alchemy-trial.js';
import {addTrialScroll,subtractTrialScroll} from '../world/canonical-progression.js';
import {addNpcHarvest} from '../world/npc-activity.js';
import {subtractNpcCustody} from '../world/npc-resources.js';
import {addClaimedNpcLoot} from '../world/npc-combat.js';
import {applyCreatorInventory,creatorItemDefinition} from '../creator/items.js';
import {rpgSpendResources} from './rpg-progression.js';
import {sourceOriginUnlocks,sourceOriginV2Valid} from './extended-starts.js';
import {exactKeys as exact} from './gameplay-contracts.js';
/** @typedef {import('./canonical-contracts.js').SourceState} SourceState */
/** @typedef {import('./canonical-contracts.js').SourceLedger} SourceLedger */
/** @typedef {import('./canonical-contracts.js').SourceGate} SourceGate */
/** @typedef {import('./canonical-contracts.js').ActionCommand} ActionCommand */
/** @typedef {import('./canonical-contracts.js').VerifiedSourceCommand} VerifiedSourceCommand */
import {applyProductionInventory} from './production.js';
import {playerAction} from '../ai/reviewed-actions.js';
import {addAcquired} from './acquisition.js';
/** M7.0: source-data mechanics owned by the MAIN Jianghu CampaignRepository.
 * No alternate storage, journal or model authority. Legacy state absent => valid.
 * Catalog equipment/abilities use their own namespace; legacy shop is unchanged.
 */
import {subtractConsumed} from './consumables.js';
import {clone,safeAdd} from '../core/crypto.js';
import {REGISTRY,SOURCE_SHA256,PUBLIC_INDEX_SHA256} from './data/public-registry.js';
import {PUBLIC_START_QUESTS,QUEST_SOURCE_SHA256,QUEST_PUBLIC_SHA256} from './data/public-quest-index.js';
import {TRAINING_SETTINGS,TRAINABLE_SKILLS,EXTENDED_SKILLS,GENERALIZED_SKILLS,MAX_TRAINING_SESSIONS,skillProgress,assertTrainingLedger} from './training.js';
import {effectiveSkillNames,effectiveTraining} from './skill-access.js';
import {assertSkillLearning} from './skill-learning.js';
import {PROGRESSION_SETTINGS,characterProgress,checkAbilityLearning} from './progression.js';
import {previewCharacterStart,checkAbilityUse,projectEquipmentBonuses} from './source-rules.js';

export const SOURCE_FORMAT='jianghu-main-source-v1';
export const SOURCE_FORMAT_V2='jianghu-main-source-v2';
export const SOURCE_FORMAT_V3='jianghu-main-source-v3';
export const SOURCE_FORMAT_V4='jianghu-main-source-v4';
/** @param {SourceLedger} x */
const upgraded=x=>[SOURCE_FORMAT_V2,SOURCE_FORMAT_V3,SOURCE_FORMAT_V4].includes(x.format);
// Verified against the SHA-pinned world's attributeSettings in M7.1 acceptance tests.
export const STARTING_ATTRIBUTES=Object.freeze({base:8,points:28,max:16});
export const SOURCE_SCOPE='MAIN_KERNEL_CATALOG_RULES';
export const SOURCE_KINDS=Object.freeze([
 'SOURCE_ATTACH','SOURCE_EQUIP','SOURCE_UNEQUIP','SOURCE_ACTIVATE_ABILITY',
 'SOURCE_TRACK_QUEST','SOURCE_UNTRACK_QUEST','SOURCE_RECORD_OBSERVATION','SOURCE_RETRACT_OBSERVATION',
 'SOURCE_ASSIGN_ATTRIBUTES','SOURCE_REDEEM_STONES','SOURCE_TRAIN_SKILL','SOURCE_TRAIN_EXTENDED','SOURCE_TRAIN_GENERALIZED','SOURCE_ENABLE_PROGRESSION','SOURCE_LEARN_ABILITY','SOURCE_INCREASE_ATTRIBUTE']);
const kinds=new Set(SOURCE_KINDS);
const NOTE_KINDS=new Set(['LOCATION_VISIT','NPC_CONVERSATION','ITEM_OBSERVATION','COMBAT_OBSERVATION','OTHER']);
/** @param {object} obj @param {unknown} key */
const own=(obj,key)=>Object.prototype.hasOwnProperty.call(obj,String(key));
/** @param {unknown} v @returns {v is Record<string,unknown>} */
const obj=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
/** @param {unknown} x @returns {x is number} */
const count=(x,min=0,max=Number.MAX_SAFE_INTEGER)=>typeof x==='number'&&Number.isSafeInteger(x)&&x>=min&&x<=max;
/** @param {string} code @returns {never} */
function fail(code){throw new Error(code);}
/** @param {unknown} o */
const simpleKeys=(o,max=100)=>obj(o)&&Object.keys(o).length<=max&&Object.keys(o).every(k=>k!=='__proto__'&&k!=='constructor'&&k!=='prototype');
/** @param {SourceLedger} source */
function sourcePlan(source){const plan=previewCharacterStart({storyStart:source.storyStart,traits:source.selectedTraits,skills:source.selectedSkills,unlockedTraits:sourceOriginUnlocks(source)});if(!plan.ok||!('items' in plan)||!plan.items||!plan.abilities)fail('SOURCE_STATE_INVALID');return plan;}
const attributeNames=REGISTRY.settings.attributeNames;
const expectedKeys=['format','scope','sourceHash','registryHash','questHash','storyStart','selectedTraits','selectedSkills',
   'startRevision','inventory','equipped','learnedAbilities','lastUsed','tracked','observations'];
/** @param {Record<string,number>} a @param {Record<string,number>} b */
const eq=(a,b)=>JSON.stringify(Object.keys(a).sort().map(k=>[k,a[k]]))===JSON.stringify(Object.keys(b).sort().map(k=>[k,b[k]]));

/** @param {SourceState} state */
export function assertSourceState(state){
 assertSkillLearning(state);
 const x=state.sourceSystems;
 if(x===undefined){if(state.sourceConsumables!==undefined)fail('SOURCE_CONSUMABLE_STATE_INVALID');if(state.sourceAcquisition!==undefined)fail('SOURCE_SHOP_STATE_INVALID');return;}
 const v4=x?.format===SOURCE_FORMAT_V4;
 const v3=v4||x?.format===SOURCE_FORMAT_V3;
 const v2=v3||x?.format===SOURCE_FORMAT_V2;
 if(!exact(x,v4?[...expectedKeys,'attributeAllocation','currencyRedeemed','training','progression',...(Object.hasOwn(x,'originV2')?['originV2']:[])]:v3?[...expectedKeys,'attributeAllocation','currencyRedeemed','training']:v2?[...expectedKeys,'attributeAllocation','currencyRedeemed']:expectedKeys)||
  ![SOURCE_FORMAT,SOURCE_FORMAT_V2,SOURCE_FORMAT_V3,SOURCE_FORMAT_V4].includes(x.format)||x.scope!==SOURCE_SCOPE||x.sourceHash!==SOURCE_SHA256||
  x.registryHash!==PUBLIC_INDEX_SHA256||x.questHash!==QUEST_PUBLIC_SHA256||QUEST_SOURCE_SHA256!==SOURCE_SHA256||
  !count(x.startRevision,1,state.revision)||!Array.isArray(x.selectedTraits)||!Array.isArray(x.selectedSkills)||
  !simpleKeys(x.inventory,state.creatorTools?Object.keys(REGISTRY.itemTypes).length+256:350)||!simpleKeys(x.equipped,30)||!simpleKeys(x.lastUsed,650)||
  !simpleKeys(x.tracked,100)||!Array.isArray(x.observations)||x.observations.length>48||!Array.isArray(x.learnedAbilities))fail('SOURCE_STATE_INVALID');
 if(Object.hasOwn(x,'originV2')){const o=x.originV2,c=state.characterStart;if(!sourceOriginV2Valid(x)||!o||!c||c.format!=='jianghu-character-start-v2'||c.storyStart!==o.storyStart||c.realmId!==o.realmId||c.locationId!==o.locationId||c.areaId!==o.areaId)fail('SOURCE_ORIGIN_V2_INVALID');}
 const plan=(()=>{try{return sourcePlan(x);}catch{fail('SOURCE_STATE_INVALID');}})();
 const expectedItems={...plan.items};
 addClaimedNpcLoot(state,expectedItems);
 addTrialScroll(state,expectedItems);
 addNpcHarvest(state,expectedItems);
 // Creator inventory includes local signed edits before authored consumption.
 // Legacy campaigns retain their original reconstruction order.
 if(state.creatorTools){addAcquired(state,expectedItems);applyCreatorInventory(state,expectedItems);}
 if(v2){
  const maxStones=expectedItems['Spirit Stones']||0;
  if(!count(x.currencyRedeemed,0,maxStones))fail('SOURCE_STATE_INVALID');
  if(x.currencyRedeemed){
   expectedItems['Spirit Stones']-=x.currencyRedeemed;
   if(expectedItems['Spirit Stones']===0)delete expectedItems['Spirit Stones'];
  }
  if(x.attributeAllocation!==null){
   const a=x.attributeAllocation;
   if(!a||!exact(a,attributeNames)||!attributeNames.every(k=>count(a[k],STARTING_ATTRIBUTES.base,STARTING_ATTRIBUTES.max))||
    attributeNames.reduce((n,k)=>n+a[k]-STARTING_ATTRIBUTES.base,0)!==STARTING_ATTRIBUTES.points)fail('SOURCE_STATE_INVALID');
  }
 }
 if(!state.creatorTools)addAcquired(state,expectedItems);
 applyProductionInventory(state,expectedItems);
 subtractConsumed(state,expectedItems);
 subtractNpcCustody(state,expectedItems);
 subtractTrialScroll(state,expectedItems);
 subtractCleansingHerbs(state,expectedItems);
 subtractAlchemyTrialHerbs(state,expectedItems);
 if(state.creatorTools)for(const [name,quantity] of Object.entries(expectedItems))if(quantity===0)delete expectedItems[name];
 if(!plan?.ok||!eq(x.inventory,expectedItems)||(!v4&&JSON.stringify(x.learnedAbilities)!==JSON.stringify(plan.abilities))||
   !simpleKeys(x.equipped,30))fail('SOURCE_STATE_INVALID');
 for(const qty of Object.values(x.inventory))if(!count(qty,1,state.creatorTools?Number.MAX_SAFE_INTEGER:100_000_000))fail('SOURCE_STATE_INVALID');
 try{projectEquipmentBonuses(x.inventory,x.equipped,state.creatorTools?.customItems);}catch{fail('SOURCE_STATE_INVALID');}
 for(const [ability,tick] of Object.entries(x.lastUsed))
  if(!x.learnedAbilities.includes(ability)||!count(tick,0,state.logicalTick))fail('SOURCE_STATE_INVALID');
 if(v3&&(!v4||!exact(x.training,[])))assertTrainingLedger(x,state.logicalTick,Object.keys(state.skillLearning?.lessons??{}));
 if(v4){
  const allocation=x.attributeAllocation;
  if(!allocation||!x.progression||!exact(x.progression,['attributeIncreases'])||!simpleKeys(x.progression.attributeIncreases,attributeNames.length)||
   Object.entries(x.progression.attributeIncreases).some(([k,n])=>!attributeNames.includes(k)||!count(n,1,PROGRESSION_SETTINGS.maxAttribute-allocation[k]))||
   x.learnedAbilities.length>Object.keys(REGISTRY.abilities).length||new Set(x.learnedAbilities).size!==x.learnedAbilities.length||
   x.learnedAbilities.some(n=>typeof n!=='string'||!own(REGISTRY.abilities,n))||plan.abilities.some(n=>!x.learnedAbilities.includes(n))||
   JSON.stringify(x.learnedAbilities)!==JSON.stringify([...x.learnedAbilities].sort()))fail('SOURCE_STATE_INVALID');
  const p=characterProgress({...x,training:effectiveTraining(state)},plan.abilities);
  if(p.abilityAvailable<0||p.attributeAvailable<0)fail('SOURCE_STATE_INVALID');
 }
 const allowed=REGISTRY.storyStarts[x.storyStart].startingQuests;
 for(const [quest,row] of Object.entries(x.tracked))
  if(!allowed.includes(quest)||!own(PUBLIC_START_QUESTS,quest)||!exact(row,['trackedAt'])||
     !count(row.trackedAt,x.startRevision,state.revision))fail('SOURCE_STATE_INVALID');
 const seen=new Set();
 for(const note of x.observations){
  if(!exact(note,['id','questId','kind','text','recordedAt','retracted'])||
    typeof note.id!=='string'||!/^note_[0-9]+$/.test(note.id)||seen.has(note.id)||
    !allowed.includes(note.questId)||!NOTE_KINDS.has(note.kind)||
    typeof note.text!=='string'||!note.text.trim()||note.text.length>160||/[\x00-\x1f\x7f]/.test(note.text)||
    !count(note.recordedAt,x.startRevision,state.revision)||typeof note.retracted!=='boolean')fail('SOURCE_STATE_INVALID');
  seen.add(note.id);
 }
 if(state.creatorTools)sourceAbilityProfile(state);
}

import {sourceAbilityProfile} from './ability-profile.js';
export {sourceAbilityProfile};
/** @param {SourceState} state */
export function sourceCharacterProgress(state){const x=state.sourceSystems;return x?.format===SOURCE_FORMAT_V4?characterProgress({...x,training:effectiveTraining(state)},sourcePlan(x).abilities):null;}

/** @param {SourceState} state @param {ActionCommand} command @returns {SourceGate} */
export function previewSourceCommand(state,command){
 if(!kinds.has(command.kind))fail('SOURCE_COMMAND_UNKNOWN');
 if(command.actorId!=='pc_001'||!playerAction(command))fail('SOURCE_REQUIRES_PLAYER_ACTION');
 /** @type {Record<string,string[]>} */ const fields={
   SOURCE_ATTACH:['storyStart','traits','skills'],SOURCE_EQUIP:['itemId'],SOURCE_UNEQUIP:['slot'],
   SOURCE_ACTIVATE_ABILITY:['name'],SOURCE_TRACK_QUEST:['questId'],SOURCE_UNTRACK_QUEST:['questId'],
   SOURCE_RECORD_OBSERVATION:['questId','kind','text'],SOURCE_RETRACT_OBSERVATION:['noteId'],
   SOURCE_ASSIGN_ATTRIBUTES:['attributes'],SOURCE_REDEEM_STONES:['quantity'],SOURCE_TRAIN_SKILL:['name'],SOURCE_TRAIN_EXTENDED:['name'],SOURCE_TRAIN_GENERALIZED:['name'],SOURCE_ENABLE_PROGRESSION:[],SOURCE_LEARN_ABILITY:['name'],SOURCE_INCREASE_ATTRIBUTE:['attribute']
  };
 if(!exact(command.payload,fields[command.kind]))fail('SOURCE_PAYLOAD_INVALID');
 const d=command.payload,x=state.sourceSystems;
 if(command.kind==='SOURCE_ATTACH'){
  if(x!==undefined)fail('SOURCE_ALREADY_ATTACHED');
  if(state.revision!==0)fail('SOURCE_ATTACH_REQUIRES_GENESIS');
  if(!Array.isArray(d.traits)||!Array.isArray(d.skills)||d.traits.length>32||d.skills.length>100)
   fail('SOURCE_START_INVALID');
  if(typeof d.storyStart!=='string')fail('UNKNOWN_STORY_START');
  const plan=previewCharacterStart({storyStart:d.storyStart,traits:d.traits,skills:d.skills});
  if(!plan.ok)fail('code' in plan?plan.code:'SOURCE_START_INVALID');if(!('items' in plan)||!plan.items||!plan.abilities)fail('SOURCE_START_INVALID');return {plan};
 }
 if(x===undefined)fail('SOURCE_NOT_ATTACHED');
 assertSourceState(state);
 if(command.kind==='SOURCE_ASSIGN_ATTRIBUTES'){
  if(upgraded(x)&&x.attributeAllocation!==null)fail('SOURCE_ATTRIBUTES_ALREADY_ASSIGNED');
  const a=d.attributes;
  if(!obj(a)||!exact(a,attributeNames)||!attributeNames.every(k=>count(a[k],STARTING_ATTRIBUTES.base,STARTING_ATTRIBUTES.max))||
    attributeNames.reduce((n,k)=>n+Number(a[k])-STARTING_ATTRIBUTES.base,0)!==STARTING_ATTRIBUTES.points)fail('SOURCE_ATTRIBUTE_BUDGET_INVALID');
 }
 if(command.kind==='SOURCE_REDEEM_STONES'){
  if(!count(d.quantity,1,100_000_000))fail('SOURCE_CURRENCY_QUANTITY_INVALID');
  if(REGISTRY.itemTypes['Spirit Stones']?.category!=='Currency'||REGISTRY.settings.currency!=='Spirit Stones'||
    !Object.hasOwn(state.wallets.pc_001,'spirit_stones'))fail('SOURCE_CURRENCY_NOT_MAPPED');
  if((x.inventory['Spirit Stones']||0)<d.quantity)fail('SOURCE_CURRENCY_INSUFFICIENT');
  if(!count(state.wallets.pc_001.spirit_stones+d.quantity))fail('SOURCE_CURRENCY_OVERFLOW');
 }
 if(command.kind==='SOURCE_ENABLE_PROGRESSION'){
  if(x.format===SOURCE_FORMAT_V4)fail('SOURCE_PROGRESSION_ALREADY_ENABLED');
  if(!x.attributeAllocation)fail('SOURCE_ATTRIBUTES_REQUIRED');
 }
 if(command.kind==='SOURCE_LEARN_ABILITY'||command.kind==='SOURCE_INCREASE_ATTRIBUTE'){
  if(x.format!==SOURCE_FORMAT_V4)fail('SOURCE_PROGRESSION_NOT_ENABLED');
  const p=sourceCharacterProgress(state);if(!p||!x.attributeAllocation||!x.progression)fail('SOURCE_PROGRESSION_NOT_ENABLED');
  if(command.kind==='SOURCE_LEARN_ABILITY'){
   const gate=checkAbilityLearning(sourceAbilityProfile(state,{permanent:true}),d.name);
   if(!gate.ok)fail(gate.code);
   if(p.abilityAvailable<1)fail('SOURCE_ABILITY_POINT_INSUFFICIENT');
  }else{
   if(typeof d.attribute!=='string'||!attributeNames.includes(d.attribute))fail('SOURCE_ATTRIBUTE_UNKNOWN');
   if(p.attributeAvailable<1)fail('SOURCE_ATTRIBUTE_POINT_INSUFFICIENT');
   if(x.attributeAllocation[d.attribute]+(x.progression.attributeIncreases[d.attribute]||0)>=PROGRESSION_SETTINGS.maxAttribute)fail('SOURCE_ATTRIBUTE_MAX');
  }
 }
 if(['SOURCE_TRAIN_SKILL','SOURCE_TRAIN_EXTENDED','SOURCE_TRAIN_GENERALIZED'].includes(command.kind)){
  if(command.kind!=='SOURCE_TRAIN_SKILL'&&x.format!==SOURCE_FORMAT_V4)fail('SOURCE_PROGRESSION_NOT_ENABLED');
  const supported=command.kind==='SOURCE_TRAIN_EXTENDED'?EXTENDED_SKILLS:command.kind==='SOURCE_TRAIN_GENERALIZED'?GENERALIZED_SKILLS:TRAINABLE_SKILLS;
  if(typeof d.name!=='string'||!supported.includes(d.name))fail('SOURCE_TRAINING_NOT_SUPPORTED');
  if(!effectiveSkillNames(state).includes(d.name))fail('SOURCE_SKILL_NOT_SELECTED');
  if((x.training?.[d.name]?.sessions||0)>=MAX_TRAINING_SESSIONS)fail('SOURCE_SKILL_MAX_LEVEL');
  safeAdd(state.logicalTick,TRAINING_SETTINGS.sessionTicks);
 }
 if(command.kind==='SOURCE_EQUIP'){
  const item=creatorItemDefinition(state,d.itemId);if(!item?.slot)fail('SOURCE_ITEM_NOT_EQUIPPABLE');
  if(x.equipped[item.slot]===d.itemId)fail('SOURCE_ALREADY_EQUIPPED');
  if(typeof d.itemId!=='string')fail('SOURCE_ITEM_NOT_EQUIPPABLE');
  projectEquipmentBonuses(x.inventory,{...x.equipped,[item.slot]:d.itemId},state.creatorTools?.customItems);
 }
 if(command.kind==='SOURCE_UNEQUIP'){
  if(typeof d.slot!=='string'||!own(x.equipped,d.slot))fail('SOURCE_NOT_EQUIPPED');
 }
 if(command.kind==='SOURCE_ACTIVATE_ABILITY'){
  const profile=sourceAbilityProfile(state);
  if(typeof d.name!=='string')fail('UNKNOWN_ABILITY');
  const gate=checkAbilityUse(profile,d.name,{tick:state.logicalTick+1});
  if(!gate.ok)fail(gate.code);
  // Legacy saves retain Qi-only semantics; the explicit RPG policy adds aliases.
  if(Object.keys(gate.costs).some(k=>k!=='Qi'&&(!state.rpgProgression||!['Vitality','Willpower'].includes(k))))fail('SOURCE_UNMAPPED_RESOURCE');
  if(state.rpgProgression&&(gate.costs.Vitality??0)>=state.actors.pc_001.hp)fail('RPG_RESOURCE_INSUFFICIENT');
  return {gate};
 }
 if(command.kind==='SOURCE_TRACK_QUEST'){
  if(typeof d.questId!=='string'||!REGISTRY.storyStarts[x.storyStart].startingQuests.includes(d.questId)||!own(PUBLIC_START_QUESTS,d.questId))fail('SOURCE_QUEST_NOT_PUBLIC_START');
  if(own(x.tracked,d.questId))fail('SOURCE_QUEST_ALREADY_TRACKED');
 }
 // Preserve historical untrack key coercion for semantic replay of existing events.
 if(command.kind==='SOURCE_UNTRACK_QUEST'&&!own(x.tracked,d.questId))fail('SOURCE_QUEST_NOT_TRACKED');
 if(command.kind==='SOURCE_RECORD_OBSERVATION'){
  if(typeof d.questId!=='string'||!own(x.tracked,d.questId)||typeof d.kind!=='string'||!NOTE_KINDS.has(d.kind)||typeof d.text!=='string'||
    !d.text.trim()||d.text.length>160||/[\x00-\x1f\x7f]/.test(d.text)||x.observations.length>=48)fail('SOURCE_OBSERVATION_INVALID');
 }
 if(command.kind==='SOURCE_RETRACT_OBSERVATION'){
  if(!x.observations.some(n=>n.id===d.noteId&&!n.retracted))fail('SOURCE_OBSERVATION_NOT_FOUND');
 }
 return {};
}

/** A deterministic state reducer. The kernel owns event/replay/commit. */
/** @param {SourceState} draft @param {VerifiedSourceCommand} command @param {SourceGate} verified */
export function reduceSourceCommand(draft,command,verified){
 const {kind,payload:d}=command;let summary='';
 if(kind==='SOURCE_ATTACH'){
  const p=verified.plan;if(!p)fail('SOURCE_START_INVALID');
  draft.sourceSystems={format:SOURCE_FORMAT,scope:SOURCE_SCOPE,sourceHash:SOURCE_SHA256,registryHash:PUBLIC_INDEX_SHA256,
   questHash:QUEST_PUBLIC_SHA256,storyStart:d.storyStart,selectedTraits:clone(d.traits),selectedSkills:clone(d.skills),
   startRevision:draft.revision+1,inventory:clone(p.items),equipped:{},learnedAbilities:clone(p.abilities),
   lastUsed:{},tracked:{},observations:[]};
  summary=`Attached source profile: ${d.storyStart} (catalog items; no world location or quest resolution)`;
 }else{
  const x=draft.sourceSystems;if(!x)fail('SOURCE_NOT_ATTACHED');
  const redeemed=kind==='SOURCE_REDEEM_STONES'?safeAdd(x.currencyRedeemed??0,d.quantity):0;
  const wallet=kind==='SOURCE_REDEEM_STONES'?safeAdd(draft.wallets.pc_001.spirit_stones,d.quantity):0;
  if(['SOURCE_ASSIGN_ATTRIBUTES','SOURCE_REDEEM_STONES','SOURCE_TRAIN_SKILL'].includes(kind)&&x.format===SOURCE_FORMAT){
   x.format=SOURCE_FORMAT_V2;x.attributeAllocation=null;x.currencyRedeemed=0;
  }
  if(kind==='SOURCE_TRAIN_SKILL'&&![SOURCE_FORMAT_V3,SOURCE_FORMAT_V4].includes(x.format)){x.format=SOURCE_FORMAT_V3;x.training={};}
  switch(kind){
   case 'SOURCE_ENABLE_PROGRESSION':{
    x.format=SOURCE_FORMAT_V4;x.training=x.training||{};x.progression={attributeIncreases:{}};
    summary='Enabled character progression from verified earned skill levels; no actor combat or quest reward';break;
   }
   case 'SOURCE_LEARN_ABILITY':{
    x.learnedAbilities=[...x.learnedAbilities,d.name].sort();summary=`Learned ${d.name} for one ability point; no activation or Qi cost`;break;
   }
   case 'SOURCE_INCREASE_ATTRIBUTE':{
    if(!x.progression)fail('SOURCE_PROGRESSION_NOT_ENABLED');
    x.progression.attributeIncreases[d.attribute]=safeAdd(x.progression.attributeIncreases[d.attribute]||0,1);
    summary=`Increased source ${d.attribute} by one for one attribute point; no legacy combat change`;break;
   }
   case 'SOURCE_TRAIN_GENERALIZED':
   case 'SOURCE_TRAIN_EXTENDED':
   case 'SOURCE_TRAIN_SKILL':{
    if(!x.training)fail('SOURCE_STATE_INVALID');
    const sessions=safeAdd(x.training[d.name]?.sessions||0,1);
    draft.logicalTick=safeAdd(draft.logicalTick,TRAINING_SETTINGS.sessionTicks);
    x.training[d.name]={sessions,lastTick:draft.logicalTick};
    const result=skillProgress(sessions);
    summary=`Practiced ${d.name}: level ${result.level}, total XP ${result.totalXP} ${x.format===SOURCE_FORMAT_V4?'(local practice; derived character progression, no combat effects)':'(local practice; no combat effects or character XP)'}`;break;
   }
   case 'SOURCE_ASSIGN_ATTRIBUTES':{
    x.attributeAllocation=clone(d.attributes);
    summary='Allocated 28 source starting attribute points (character creation; no XP, actor stat or combat change)';break;
   }
   case 'SOURCE_REDEEM_STONES':{
    const left=x.inventory['Spirit Stones']-d.quantity;
    if(left===0)delete x.inventory['Spirit Stones'];else x.inventory['Spirit Stones']=left;
    x.currencyRedeemed=redeemed;
    draft.wallets.pc_001.spirit_stones=wallet;
    summary=`Redeemed ${d.quantity} source Spirit Stones into legacy wallet (1:1; no creation)`;break;
   }
   case 'SOURCE_EQUIP':{
    const slot=creatorItemDefinition(draft,d.itemId)?.slot;if(!slot)fail('SOURCE_ITEM_NOT_EQUIPPABLE');x.equipped[slot]=d.itemId;
    summary=draft.rpgProgression?`Equipped source item ${d.itemId} (${slot}); active RPG attribute and resource projections apply`:`Equipped source item ${d.itemId} (${slot}); bonuses are preview-only`;break;
   }
   case 'SOURCE_UNEQUIP':{
    delete x.equipped[d.slot];summary=`Unequipped source slot ${d.slot}`;break;
   }
   case 'SOURCE_ACTIVATE_ABILITY':{
    if(!verified.gate)fail('SOURCE_STATE_INVALID');const cost=verified.gate.costs.Qi||0;
    if(draft.rpgProgression)rpgSpendResources(draft,verified.gate.costs);else draft.actors.pc_001.qi-=cost;
    draft.logicalTick+=1;
    x.lastUsed[d.name]=draft.logicalTick;
    summary=draft.rpgProgression?`Used source ability ${d.name}; costs ${Object.entries(verified.gate.costs).map(([k,v])=>`${v} ${k}`).join(', ')||'none'}, no combat/status effect`:`Used source ability ${d.name}; Qi cost ${cost}, no combat/status effect`;break;
   }
   case 'SOURCE_TRACK_QUEST':x.tracked[d.questId]={trackedAt:draft.revision+1};summary=`Tracking ${d.questId} (player notebook only)`;break;
   case 'SOURCE_UNTRACK_QUEST':delete x.tracked[String(d.questId)];summary=`Untracked ${d.questId}`;break;
   case 'SOURCE_RECORD_OBSERVATION':{
    const noteId=`note_${draft.revision+1}`;
    x.observations.push({id:noteId,questId:d.questId,kind:d.kind,text:d.text,recordedAt:draft.revision+1,retracted:false});
    summary=`Recorded unverified observation ${noteId}`;break;
   }
   case 'SOURCE_RETRACT_OBSERVATION':{const note=x.observations.find(n=>n.id===d.noteId);if(!note)fail('SOURCE_OBSERVATION_NOT_FOUND');note.retracted=true;summary=`Retracted source observation ${d.noteId}`;break;}
  }
 }
 return summary;
}
