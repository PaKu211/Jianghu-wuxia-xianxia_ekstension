/** Quest Studio V1. Opt-in, authored sidequests with evidence-only objectives.
 * Authored quest definitions are *not* canonical Sealed Heaven quests.
 * Model text can propose a definition, but cannot grant completion or rewards.
 */
import {canonical,clone,safeAdd} from '../core/crypto.js';
import {REGISTRY} from '../source-systems/data/public-registry.js';
import {TRAINABLE_SKILLS,EXTENDED_SKILLS,GENERALIZED_SKILLS} from '../source-systems/training.js';
import {WORLD_EXPEDITION_LOCATIONS} from '../world/world-expedition-map.js';
import {isPublicNPC} from '../world/npc-autonomy.js';
import {SOURCE_CONSUMABLES} from '../source-systems/consumables.js';
import {HERB,PILL} from '../source-systems/production.js';
import {reviewedV3} from '../ai/reviewed-actions-v3.js';
import {exactKeys as exact,boundedInteger as int} from '../source-systems/gameplay-contracts.js';

export const QUEST_STUDIO_FORMAT='jianghu-quest-studio-v1';
export const QUEST_STUDIO_POLICY='authored-sidequests-evidence-v1';
export const QUEST_STUDIO_LIMIT=32;
export const QUEST_STUDIO_TRAINABLE_SKILLS=Object.freeze([...new Set([...TRAINABLE_SKILLS,...EXTENDED_SKILLS,...GENERALIZED_SKILLS])].sort());
const trainable=new Set(QUEST_STUDIO_TRAINABLE_SKILLS);
export const QUEST_STUDIO_PRODUCTION_TARGETS=Object.freeze({gather:Object.freeze([HERB]),craft:Object.freeze([PILL]),consume:Object.freeze(Object.keys(SOURCE_CONSUMABLES).sort())});
export const QUEST_STUDIO_KINDS=Object.freeze(['CREATOR_QUEST_DEFINE','CREATOR_QUEST_ACCEPT','CREATOR_QUEST_CLAIM']);
/** @typedef {'visit'|'training'|'meeting'|'survey'|'custom_meeting'|'custom_technique'|'gather'|'craft'|'consume'} QuestObjectiveType */
/** @typedef {{type:QuestObjectiveType,target:string,count:number}} QuestObjective */
/** @typedef {{questId:string,title:string,description:string,objectives:QuestObjective[],rewardStones:number}} QuestDefinition */
/** @typedef {{count:number,lastRevision:number|null,lastTick:number|null}} QuestProgress */
/** @typedef {{definition:QuestDefinition,definedRevision:number,acceptedRevision:number|null,claimedRevision:number|null,progress:QuestProgress[]}} QuestRecord */
/** @typedef {{format:string,policy:string,createdRevision:number,records:Record<string,QuestRecord>}} QuestStudioLedger */
/** @typedef {{revision:number,logicalTick:number,actors:Record<string,{locationId:string,areaId?:string,alive:boolean,hp:number}>,wallets:Record<string,Record<string,number>>,sourceSystems?:{training?:Record<string,{sessions:number,lastTick:number}>},npcMemory?:{contacts:Record<string,{lastSeenTick:number,visits:number}>},socialEvidence?:{contacts:Record<string,{lastTick:number}>},worldExploration?:{surveys:Record<string,{count:number,lastRevision:number,lastTick:number}>},exploration?:{surveys:Record<string,{count:number,lastRevision:number,lastTick:number}>},productionEconomy?:{gathered:number,crafted:number},sourceConsumables?:{used:Record<string,number>},creatorTools?:{agentMode:'off'|'review'|'auto'},questStudio?:QuestStudioLedger,worldStudio?:import('./world-studio.js').StudioLedger}} QuestStudioState */
/** @typedef {{kind:string,actorId:string,origin:string,gmSchema?:number,payload:Record<string,unknown>}} QuestCommand */
/** @typedef {{kind:string,revision:number,questId:string,definition:QuestDefinition|null}} QuestGate */
/** @param {string} code @returns {never} */
function fail(code){throw Error(code);}
/** @param {unknown} x @returns {x is Record<string,unknown>} */
const plain=x=>x!==null&&typeof x==='object'&&!Array.isArray(x)&&Object.getPrototypeOf(x)===Object.prototype;
/** @param {unknown} value */
const validId=value=>typeof value==='string'&&/^[a-z][a-z0-9-]{2,47}$/.test(value)&&!['prototype','constructor'].includes(value);
/** @param {unknown} value @param {number} max @returns {value is string} */
const validText=(value,max)=>typeof value==='string'&&value.length>0&&value.length<=max&&value.trim()===value&&!/[\x00-\x1f\x7f]/.test(value);
/** @param {unknown} obj */
function validObjective(obj){
 if(!plain(obj)||!exact(obj,['type','target','count'])||!int(obj.count,1,5)||!validText(obj.target,120))return false;
 if(obj.type==='visit'||obj.type==='survey')return Object.hasOwn(WORLD_EXPEDITION_LOCATIONS,obj.target);
 if(obj.type==='training')return Object.hasOwn(REGISTRY.skills,obj.target)&&trainable.has(obj.target);
 if(obj.type==='meeting')return isPublicNPC(obj.target);
 if(obj.type==='custom_meeting'||obj.type==='custom_technique')return validId(obj.target);
 if(obj.type==='gather'||obj.type==='craft'||obj.type==='consume')return QUEST_STUDIO_PRODUCTION_TARGETS[obj.type].includes(obj.target);
 return false;
}
/** Schema validation is reusable by the V4 proposal parser. No state mutation.
 * @param {unknown} kind @param {unknown} payload */
export function validateQuestStudioPayload(kind,payload){
 if(!QUEST_STUDIO_KINDS.includes(/** @type {string} */(kind))||!plain(payload))fail('QUEST_STUDIO_PAYLOAD_INVALID');
 if(kind!=='CREATOR_QUEST_DEFINE'){
  if(!exact(payload,['questId'])||!validId(payload.questId))fail('QUEST_STUDIO_PAYLOAD_INVALID');return;
 }
 if(!exact(payload,['questId','title','description','objectives','rewardStones'])||!validId(payload.questId)||!validText(payload.title,80)||typeof payload.description!=='string'||payload.description.length>600||/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(payload.description)||!int(payload.rewardStones,0,10000)||!Array.isArray(payload.objectives)||payload.objectives.length<1||payload.objectives.length>3||!payload.objectives.every(validObjective))fail('QUEST_STUDIO_DEFINITION_INVALID');
}
/** @param {QuestStudioState} state @param {QuestDefinition} def @param {number} revision */
function validStudioTargets(state,def,revision){return def.objectives.every(o=>{
 if(o.type!=='custom_meeting'&&o.type!=='custom_technique')return true;
 const map=o.type==='custom_meeting'?state.worldStudio?.npcs:state.worldStudio?.abilities;
 const row=map&&Object.hasOwn(map,o.target)?map[o.target]:null;
 return !!row&&row.createdRevision<revision;
});}
/** @param {QuestStudioState} state */
export function assertQuestStudio(state){
 const x=state.questStudio;if(x===undefined)return;
 if(!plain(x)||!exact(x,['format','policy','createdRevision','records'])||x.format!==QUEST_STUDIO_FORMAT||x.policy!==QUEST_STUDIO_POLICY||!int(x.createdRevision,1,state.revision)||!plain(x.records)||Object.keys(x.records).length>QUEST_STUDIO_LIMIT)fail('QUEST_STUDIO_STATE_INVALID');
 for(const [id,row] of Object.entries(x.records)){
  try{
   if(!plain(row)||!exact(row,['definition','definedRevision','acceptedRevision','claimedRevision','progress']))throw Error();
   validateQuestStudioPayload('CREATOR_QUEST_DEFINE',row.definition);
   const def=row.definition;if(!validStudioTargets(state,def,row.definedRevision)||id!==def.questId||!int(row.definedRevision,x.createdRevision,state.revision)||!Array.isArray(row.progress)||row.progress.length!==def.objectives.length)throw Error();
   if(row.acceptedRevision!==null&&!int(row.acceptedRevision,row.definedRevision+1,state.revision))throw Error();
   if(row.claimedRevision!==null&&(row.acceptedRevision===null||!int(row.claimedRevision,row.acceptedRevision+1,state.revision)))throw Error();
   let previousRevision=row.acceptedRevision,previousTick=0,incomplete=false;
   for(let i=0;i<row.progress.length;i++){
    const p=row.progress[i],max=def.objectives[i].count;
    if(!plain(p)||!exact(p,['count','lastRevision','lastTick'])||!int(p.count,0,max))throw Error();
    if(p.count===0&&(p.lastRevision!==null||p.lastTick!==null)||p.count>0&&(row.acceptedRevision===null||!int(p.lastRevision,row.acceptedRevision+1,state.revision)||!int(p.lastTick,0,state.logicalTick)))throw Error();
    if(incomplete&&p.count>0)throw Error();
    if(p.count>0){if(previousRevision===null||p.lastRevision===null||p.lastTick===null||p.lastRevision<=previousRevision||p.lastTick<previousTick)throw Error();previousRevision=p.lastRevision;previousTick=p.lastTick;}
    if(p.count<max)incomplete=true;
   }
   if(row.claimedRevision!==null&&(!row.progress.every((p,i)=>p.count===def.objectives[i].count)||previousRevision===null||row.claimedRevision<=previousRevision))throw Error();
   if(row.acceptedRevision===null&&(row.claimedRevision!==null||row.progress.some(p=>p.count!==0)))throw Error();
  }catch{fail('QUEST_STUDIO_STATE_INVALID');}
 }
}
/** @param {QuestStudioState} state @param {QuestCommand} command @returns {QuestGate} */
export function previewQuestStudio(state,command){
 validateQuestStudioPayload(command.kind,command.payload);
 if(command.actorId!=='pc_001'||!state.sourceSystems||!state.wallets.pc_001||!state.actors.pc_001)fail('QUEST_STUDIO_PLAYER_PROFILE_REQUIRED');
 const manual=command.origin==='manual-ui'&&!Object.hasOwn(command,'gmSchema');
 const reviewed=command.kind==='CREATOR_QUEST_DEFINE'&&command.origin==='gm-reviewed'&&command.gmSchema===4&&state.creatorTools?.agentMode!=='off'&&!!state.creatorTools;
 const gameplay=command.kind!=='CREATOR_QUEST_DEFINE'&&reviewedV3(command);
 if(!manual&&!reviewed&&!gameplay)fail('QUEST_STUDIO_PLAYER_PERMISSION_REQUIRED');
 assertQuestStudio(state);
 const p=command.payload,questId=/** @type {string} */(p.questId),row=state.questStudio?.records[questId];
 if(command.kind==='CREATOR_QUEST_DEFINE'){
  if(!validStudioTargets(state,/** @type {QuestDefinition} */(/** @type {unknown} */(p)),safeAdd(state.revision,1)))fail('QUEST_STUDIO_CUSTOM_TARGET_UNKNOWN');
  if(!row&&Object.keys(state.questStudio?.records??{}).length>=QUEST_STUDIO_LIMIT)fail('QUEST_STUDIO_LIMIT');
  if(row?.acceptedRevision!==null&&row!==undefined)fail('QUEST_STUDIO_ALREADY_ACCEPTED');
 }else if(command.kind==='CREATOR_QUEST_ACCEPT'){
  if(!row)fail('QUEST_STUDIO_NOT_DEFINED');if(row.acceptedRevision!==null)fail('QUEST_STUDIO_ALREADY_ACCEPTED');
  if(!state.actors.pc_001.alive||state.actors.pc_001.hp<1)fail('ACTOR_INCAPACITATED');
 }else{
  if(!row||row.acceptedRevision===null)fail('QUEST_STUDIO_NOT_ACTIVE');
  if(row.claimedRevision!==null)fail('QUEST_STUDIO_ALREADY_CLAIMED');
  if(!row.progress.every((progress,i)=>progress.count===row.definition.objectives[i].count))fail('QUEST_STUDIO_OBJECTIVES_PENDING');
  safeAdd(state.wallets.pc_001.spirit_stones??0,row.definition.rewardStones);
 }
 return {kind:command.kind,revision:safeAdd(state.revision,1),questId,definition:command.kind==='CREATOR_QUEST_DEFINE'?clone(/** @type {QuestDefinition} */(p)):null};
}
/** @param {QuestStudioState} draft @param {QuestCommand} command @param {QuestGate} gate */
export function applyQuestStudio(draft,command,gate){
 const verified=previewQuestStudio(draft,command);
 if(canonical(verified)!==canonical(gate))fail('QUEST_STUDIO_GATE_INVALID');
 const {questId,revision,kind}=verified;
 const ledger=draft.questStudio??={format:QUEST_STUDIO_FORMAT,policy:QUEST_STUDIO_POLICY,createdRevision:revision,records:{}};
 if(kind==='CREATOR_QUEST_DEFINE'){
  const def=verified.definition;if(!def)fail('QUEST_STUDIO_GATE_INVALID');
  ledger.records[questId]={definition:def,definedRevision:revision,acceptedRevision:null,claimedRevision:null,progress:def.objectives.map(()=>({count:0,lastRevision:null,lastTick:null}))};
  return `Creator sidequest defined: ${def.title}; objectives and reward are author-defined, not source-canon`;
 }
 const row=ledger.records[questId];
 if(kind==='CREATOR_QUEST_ACCEPT'){
  row.acceptedRevision=revision;
  return `Accepted custom sidequest: ${row.definition.title}; previous actions do not count`;
 }
 row.claimedRevision=revision;
 draft.wallets.pc_001.spirit_stones=safeAdd(draft.wallets.pc_001.spirit_stones??0,row.definition.rewardStones);
 return `Custom sidequest completed: ${row.definition.title}; ${row.definition.rewardStones} authored Spirit Stones awarded once`;
}
/** Only authoritative changes since acceptance grant progress, in objective
 * order. Creator commands never count as objective evidence.
 * @param {QuestStudioState} before @param {QuestStudioState} draft @param {QuestCommand} command */
export function advanceQuestStudio(before,draft,command){
 if(!before.questStudio||QUEST_STUDIO_KINDS.includes(command.kind)||command.kind.startsWith('CREATOR_'))return '';
 const records=draft.questStudio?.records;if(!records)fail('QUEST_STUDIO_STATE_INVALID');
 /** @type {string[]} */const notes=[];
 for(const [id,old] of Object.entries(before.questStudio.records)){
  if(old.acceptedRevision===null||old.claimedRevision!==null)continue;
  const row=records[id],steps=row.definition.objectives;
  const step=old.progress.findIndex((p,i)=>p.count<steps[i].count);
  if(step<0)continue;
  const objective=steps[step];
  const pc0=before.actors.pc_001,pc1=draft.actors.pc_001;
  let match=false;
  if(objective.type==='visit')match=before.logicalTick<draft.logicalTick&&pc0.locationId!==pc1.locationId&&pc1.locationId===objective.target&&['WORLD_EXPEDITION_TRAVEL','EXPEDITION_TRAVEL','TRAVEL_LOCATION','WALK_LOCATION','CHARACTER_DEPART'].includes(command.kind);
  else if(objective.type==='training'){
   const a=before.sourceSystems?.training?.[objective.target],b=draft.sourceSystems?.training?.[objective.target];
   match=['SOURCE_TRAIN_SKILL','SOURCE_TRAIN_EXTENDED','SOURCE_TRAIN_GENERALIZED'].includes(command.kind)&&command.payload.name===objective.target&&!!b&&b.sessions===(a?.sessions??0)+1&&b.lastTick===draft.logicalTick&&draft.logicalTick>before.logicalTick;
  }else if(objective.type==='meeting'){
   const a=before.npcMemory?.contacts?.[objective.target],b=draft.npcMemory?.contacts?.[objective.target];
   match=command.kind==='MEET_NPC'&&command.payload.name===objective.target&&!!b&&b.lastSeenTick===draft.logicalTick&&(a?.visits??0)<b.visits;
  }else if(objective.type==='survey'){
   const key=JSON.stringify([objective.target,pc1.areaId??null]);const a=before.worldExploration?.surveys?.[key],b=draft.worldExploration?.surveys?.[key];
   match=command.kind==='WORLD_EXPEDITION_SURVEY'&&pc1.locationId===objective.target&&!!b&&b.count===(a?.count??0)+1&&b.lastRevision===before.revision+1&&draft.logicalTick>before.logicalTick;
  }
  else if(objective.type==='custom_meeting'){
   const a=before.worldStudio?.npcs[objective.target],b=draft.worldStudio?.npcs[objective.target];
   match=command.kind==='STUDIO_MEET'&&command.payload.npcId===objective.target&&!!a&&!!b&&b.meetings===a.meetings+1&&b.lastMeetingTick===draft.logicalTick&&draft.logicalTick>before.logicalTick;
  }else if(objective.type==='gather'||objective.type==='craft'){
   const field=objective.type==='gather'?'gathered':'crafted',kind=objective.type==='gather'?'HERB_GATHER':'PILL_CRAFT';
   const a=before.productionEconomy,b=draft.productionEconomy;
   match=command.actorId==='pc_001'&&command.kind===kind&&!!a&&!!b&&b[field]===a[field]+1&&draft.logicalTick>before.logicalTick;
  }else if(objective.type==='consume'){
   const a=before.sourceConsumables?.used[objective.target]??0,b=draft.sourceConsumables?.used[objective.target]??0;
   match=command.actorId==='pc_001'&&command.kind==='SOURCE_CONSUME_ITEM'&&command.payload.itemId===objective.target&&b===a+1&&draft.logicalTick>before.logicalTick;
  }else if(objective.type==='custom_technique'){
   const a=before.worldStudio?.abilities[objective.target],b=draft.worldStudio?.abilities[objective.target];
   match=['STUDIO_CAST','STUDIO_CAST_TARGET'].includes(command.kind)&&command.payload.abilityId===objective.target&&!!a&&!!b&&b.uses===a.uses+1&&b.lastCastTick===draft.logicalTick&&draft.logicalTick>before.logicalTick;
  }
  if(!match)continue;
  const p=row.progress[step];p.count=safeAdd(p.count,1);p.lastRevision=safeAdd(before.revision,1);p.lastTick=draft.logicalTick;
  notes.push(`${row.definition.title}: ${p.count}/${objective.count} ${objective.type}`);
 }
 return notes.length?'; Creator quest progress: '+notes.join('; '):'';
}
/** @param {QuestStudioState|null|undefined} state */
export function questStudioView(state){
 if(!state)return [];
 return Object.values(state.questStudio?.records??{}).map(r=>({
  id:r.definition.questId,title:r.definition.title,description:r.definition.description,
  objectives:r.definition.objectives.map((o,i)=>({...o,completed:r.progress[i].count})),rewardStones:r.definition.rewardStones,
  phase:r.claimedRevision!==null?'CLAIMED':r.acceptedRevision===null?'DRAFT':r.progress.every((p,i)=>p.count===r.definition.objectives[i].count)?'READY':'ACTIVE',
  definedRevision:r.definedRevision,acceptedRevision:r.acceptedRevision,claimedRevision:r.claimedRevision
 })).sort((a,b)=>a.definedRevision-b.definedRevision);
}
