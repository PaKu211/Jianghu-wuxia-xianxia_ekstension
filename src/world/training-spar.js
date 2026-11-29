import {manualOrReviewedV3} from '../ai/reviewed-actions-v3.js';
/** E3 controlled practice encounters. Temporary partners have no actor HP,
 * inventories or loot. An outcome is practice feedback, never a canon defeat.
 */
import {canonical,safeAdd} from '../core/crypto.js';
import {AREA_PATHS,AREA_RULES_SHA256} from './area-rules.js';
import {localScheduledNPCs,npcPositionAt} from './npc-autonomy.js';
import {exactKeys as exact,integer as int} from './world-contracts.js';
import {hasActiveTrainingConflict} from './rest-recovery.js';

export const TRAINING_SPAR_FORMAT='jianghu-training-spar-v1';
export const TRAINING_SPAR_TICKS=8;
export const TRAINING_SPAR_FATIGUE=4;
/** @type {Readonly<Record<string,Readonly<{locationId:string,areaId:string,publicNPC:boolean}>>>} */
export const TRAINING_OPPONENTS=Object.freeze({
 'Practice partner':Object.freeze({locationId:'Amber Brew Village',areaId:'Market Square',publicNPC:false}),
 'Disciple Yeon-Ah':Object.freeze({locationId:'White Jade Academy',areaId:'Meditation Gardens',publicNPC:true})
});
/** @typedef {{count:number,lastRevision:number,lastTick:number,lastOutcome:'steady'|'learning',roll:number,locationId:string,areaId:string}} TrainingBout */
/** @typedef {{format:string,bouts:Record<string,TrainingBout>}} TrainingSparLedger */
/** @typedef {import('./rest-recovery.js').RestRecoveryState & {npcMemory?:import('./npc-autonomy.js').NPCMemory,trainingSpar?:TrainingSparLedger}} TrainingSparState */
/** @typedef {{opponent:string,tick:number,revision:number,fatigue:number,locationId:string,areaId:string}} TrainingSparGate */
/** @param {string} code @returns {never} */
function fail(code){throw Error(code);}
/** @param {TrainingSparState} state */
export function assertTrainingSpar(state){
 const ledger=state.trainingSpar;if(ledger===undefined)return;
 if(state.rulesetId!=='murim-starter'||state.worldMapHash!==AREA_RULES_SHA256||!exact(ledger,['format','bouts'])||
  ledger.format!==TRAINING_SPAR_FORMAT||!ledger.bouts||typeof ledger.bouts!=='object'||Array.isArray(ledger.bouts)||
  Object.keys(ledger.bouts).length<1||Object.keys(ledger.bouts).length>Object.keys(TRAINING_OPPONENTS).length)fail('TRAINING_SPAR_STATE_INVALID');
 let sessions=0;
 for(const [name,row] of Object.entries(ledger.bouts)){
  if(!Object.hasOwn(TRAINING_OPPONENTS,name))fail('TRAINING_SPAR_STATE_INVALID');
  const def=TRAINING_OPPONENTS[name];
  if(!exact(row,['count','lastRevision','lastTick','lastOutcome','roll','locationId','areaId'])||
   !int(row.count,1,state.revision)||!int(row.lastRevision,row.count,state.revision)||!int(row.lastTick,TRAINING_SPAR_TICKS,state.logicalTick)||
   row.count>Math.floor(row.lastTick/TRAINING_SPAR_TICKS)||!int(row.roll,1,20)||row.lastOutcome!==(row.roll>=11?'steady':'learning')||
   row.locationId!==def.locationId||typeof row.areaId!=='string')fail('TRAINING_SPAR_STATE_INVALID');
  if(def.publicNPC){
   const startTick=row.lastTick-TRAINING_SPAR_TICKS,npc=npcPositionAt(name,startTick,{seed:state.seed}),contact=state.npcMemory?.contacts[name];
   if(!npc||npc.locationId!==row.locationId||npc.areaId!==row.areaId||!contact||contact.firstSeenTick>startTick)fail('TRAINING_SPAR_STATE_INVALID');
  }else if(row.areaId!==def.areaId)fail('TRAINING_SPAR_STATE_INVALID');
  sessions=safeAdd(sessions,row.count);
 }
 if(sessions>state.revision||sessions>Math.floor(state.logicalTick/TRAINING_SPAR_TICKS))fail('TRAINING_SPAR_STATE_INVALID');
}
/** @param {TrainingSparState} state @param {import('./world-contracts.js').WorldCommand} command @returns {TrainingSparGate} */
export function previewTrainingSpar(state,command){
 if(command.kind!=='SPAR_TRAINING')fail('TRAINING_SPAR_COMMAND_UNKNOWN');
 if(command.actorId!=='pc_001'||!manualOrReviewedV3(command))fail('TRAINING_SPAR_REQUIRES_PLAYER');
 if(!exact(command.payload,['opponent'])||typeof command.payload.opponent!=='string'||!Object.hasOwn(TRAINING_OPPONENTS,command.payload.opponent))fail('TRAINING_SPAR_OPPONENT_UNSUPPORTED');
 if(state.rulesetId!=='murim-starter'||state.worldMapHash!==AREA_RULES_SHA256)fail('TRAINING_SPAR_RULESET_UNSUPPORTED');
 assertTrainingSpar(state);
 const pc=state.actors.pc_001,name=command.payload.opponent,def=TRAINING_OPPONENTS[name];
 if(!pc?.alive||pc.hp===0)fail('ACTOR_INCAPACITATED');
 if(pc.hp<=1)fail('TRAINING_SPAR_RECOVERY_REQUIRED');
 if(hasActiveTrainingConflict(state))fail('TRAINING_SPAR_ACTIVE_ENCOUNTER');
 if(pc.locationId!==def.locationId)fail('TRAINING_SPAR_LOCATION_REQUIRED');
 if(def.publicNPC){
  if(!state.npcMemory?.contacts[name])fail('TRAINING_SPAR_MEETING_REQUIRED');
  if(!localScheduledNPCs(state,{limit:32}).some(npc=>npc.name===name))fail('TRAINING_SPAR_NPC_NOT_PRESENT');
 }else if(pc.areaId!==def.areaId)fail('TRAINING_SPAR_AREA_REQUIRED');
 if(typeof pc.areaId!=='string')fail('TRAINING_SPAR_AREA_REQUIRED');
 return {opponent:name,tick:safeAdd(state.logicalTick,TRAINING_SPAR_TICKS),revision:safeAdd(state.revision,1),
  fatigue:Math.min(TRAINING_SPAR_FATIGUE,pc.hp-1),locationId:pc.locationId,areaId:pc.areaId};
}
/** @param {TrainingSparState} draft @param {import('./world-contracts.js').WorldCommand} command @param {TrainingSparGate} gate @param {{face:number}|null} dice */
export function applyTrainingSpar(draft,command,gate,dice){
 const verified=previewTrainingSpar(draft,command);
 if(canonical(gate)!==canonical(verified))fail('TRAINING_SPAR_GATE_INVALID');
 if(!dice||!int(dice.face,1,20))fail('TRAINING_SPAR_ROLL_INVALID');
 const previous=draft.trainingSpar?.bouts??{},old=previous[verified.opponent];
 const row={count:safeAdd(old?.count??0,1),lastRevision:verified.revision,lastTick:verified.tick,
  lastOutcome:/** @type {'steady'|'learning'} */(dice.face>=11?'steady':'learning'),roll:dice.face,locationId:verified.locationId,areaId:verified.areaId};
 draft.trainingSpar={format:TRAINING_SPAR_FORMAT,bouts:{...previous,[verified.opponent]:row}};
 draft.actors.pc_001.hp-=verified.fatigue;draft.logicalTick=verified.tick;
 return `Controlled spar with ${verified.opponent}: ${row.lastOutcome==='steady'?'steady practice':'learning from corrections'}; ${TRAINING_SPAR_TICKS} ticks, ${verified.fatigue} HP fatigue (nonlethal), no Qi, XP or rewards; no NPC injury or canon defeat`;
}
/** @param {TrainingSparState|null|undefined} state */
export function trainingSparOptions(state){
 if(!state)return [];
 return Object.entries(TRAINING_OPPONENTS).filter(([,def])=>def.locationId===state.actors.pc_001.locationId).map(([opponent,def])=>{
  let reason='';try{previewTrainingSpar(state,{actorId:'pc_001',origin:'manual-ui',kind:'SPAR_TRAINING',payload:{opponent}});}catch(e){reason=e instanceof Error?e.message:'TRAINING_SPAR_UNAVAILABLE';}
  return {opponent,locationId:def.locationId,areaId:def.areaId,publicNPC:def.publicNPC,ticks:TRAINING_SPAR_TICKS,fatigue:TRAINING_SPAR_FATIGUE,ready:!reason,reason};
 });
}
export function verifyTrainingOpponents(){
 const paths=/** @type {Record<string,Record<string,string[]>>} */(AREA_PATHS);
 for(const [name,def] of Object.entries(TRAINING_OPPONENTS)){
  if(!paths[def.locationId]?.[def.areaId])fail('TRAINING_SPAR_MAPPING_DRIFT');
  if(def.publicNPC){const npc=npcPositionAt(name,0,{});if(npc?.locationId!==def.locationId||npc.areaId!==def.areaId)fail('TRAINING_SPAR_MAPPING_DRIFT');}
 }
 return {opponents:Object.keys(TRAINING_OPPONENTS).length,ticks:TRAINING_SPAR_TICKS};
}
