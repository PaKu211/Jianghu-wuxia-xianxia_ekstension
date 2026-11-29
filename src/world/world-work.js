/** Explicit local paid work. Public NPC identities and places are authored;
 * employment, shift durations and pay are versioned engine policy. No quest,
 * friendship, loot, automatic wage or canonical employer promise is inferred. */
import {canonical,safeAdd} from '../core/crypto.js';
import {SOURCE_SHA256} from '../source-systems/data/public-registry.js';
import {manualOrReviewedV3} from '../ai/reviewed-actions-v3.js';
import {isCombatImmobilized} from '../source-systems/combat-effects.js';
import {abilityMovementBlocked} from '../source-systems/ability-catalog.js';
import {exactKeys as exact,integer as int} from './world-contracts.js';
import {AUTHORED_PRESENCE} from './living-index.js';
import {WORLD_EXPEDITION_LOCATIONS} from './world-expedition-map.js';
import {WORLD_EXPEDITION_NETWORK_HASH} from './world-expedition-network.js';
import {assertWorldExploration} from './world-exploration.js';
import {validateNpcNetworkState,localScheduledNPCs,npcPositionAt} from './npc-autonomy.js';

export const WORLD_WORK_KINDS=Object.freeze(['WORLD_WORK_ENABLE','WORLD_WORK_ACCEPT','WORLD_WORK_SHIFT','WORLD_WORK_COLLECT']);
export const WORLD_WORK_FORMAT='jianghu-world-work-v1';
export const WORLD_WORK_POLICY='public-civic-shifts-v1';
export const WORLD_WORK_TERMS=Object.freeze({baseTicks:32,baseStones:4,shiftTicks:Object.freeze([32,128]),maxShifts:1_000_000});
/** @type {Readonly<Record<string,Readonly<{id:string,label:string,issuer:string,locationId:string,homeArea:string,realm:string}>>>} */
export const WORLD_WORK_JOBS=Object.freeze(Object.fromEntries(Object.entries({
 'amber-brew-service':{label:'Brew-house service shift',issuer:'Brew Sister Yoon',locationId:'Amber Brew Village',homeArea:'Brew House',realm:'Mortal Realm'},
 'stillwater-dock-service':{label:'Dockside service shift',issuer:'Dockmaster Pil-Du',locationId:'Stillwater Port',homeArea:'Reflection Dock',realm:'Earth Realm'},
 'godfall-market-service':{label:'Market service shift',issuer:'Godfall Merchant Chae',locationId:'The Godfall Market',homeArea:'Market Floor',realm:'Heaven Realm'}
}).map(([id,row])=>[id,Object.freeze({id,...row})])));

/** @typedef {{revision:number,fromTick:number,tick:number,ticks:number,amount:number}} WorkPending */
/** @typedef {{jobId:string,acceptedRevision:number,acceptedTick:number,pending:WorkPending|null}} ActiveWorldWork */
/** @typedef {{jobId:string,acceptedRevision:number,acceptedTick:number,workRevision:number,workFromTick:number,workTick:number,ticks:number,amount:number,revision:number,tick:number}} WorkCollection */
/** @typedef {{format:string,policy:string,sourceHash:string,networkHash:string,enabledRevision:number,enabledTick:number,acceptedCount:number,shiftCount:number,collectionCount:number,totalWorkTicks:number,totalEarned:number,totalCollected:number,active:ActiveWorldWork|null,lastCollection:WorkCollection|null}} WorldWorkLedger */
/** @typedef {import('./world-exploration.js').WorldExplorationState & import('./npc-autonomy.js').NPCState & {wallets:Record<string,Record<string,number>>,worldWork?:WorldWorkLedger}} WorldWorkState */
/** @typedef {import('../source-systems/gameplay-contracts.js').ActionCommand} WorkCommand */
/** @typedef {{kind:string,revision:number,tick:number,jobId:string,ticks:number,amount:number}} WorldWorkGate */
/** @param {string} code @returns {never} */
function fail(code){throw Error(code);}
/** @param {unknown} name @returns {name is string} */
const known=name=>typeof name==='string'&&Object.hasOwn(WORLD_WORK_JOBS,name);
/** @param {number} ticks */
const payment=ticks=>ticks/WORLD_WORK_TERMS.baseTicks*WORLD_WORK_TERMS.baseStones;
const ledgerKeys=['format','policy','sourceHash','networkHash','enabledRevision','enabledTick','acceptedCount','shiftCount','collectionCount','totalWorkTicks','totalEarned','totalCollected','active','lastCollection'];

/** Source identity validation is explicit and does not fetch private data. */
export function verifyWorldWorkMappings(){
 for(const job of Object.values(WORLD_WORK_JOBS)){
  const npc=AUTHORED_PRESENCE.npcs.find(row=>row[0]===job.issuer);
  if(!npc||npc[2]!==job.locationId||npc[3]!==job.homeArea||WORLD_EXPEDITION_LOCATIONS[job.locationId]?.realm!==job.realm)fail('WORLD_WORK_MAPPING_DRIFT');
 }
 return {jobs:Object.keys(WORLD_WORK_JOBS).length,realms:new Set(Object.values(WORLD_WORK_JOBS).map(j=>j.realm)).size};
}
/** @param {WorldWorkState} state */
function requireWorld(state){
 if(state.rulesetId!=='murim-starter'||state.sourceSystems?.format!=='jianghu-main-source-v4')fail('WORLD_WORK_PROFILE_REQUIRED');
 if(!state.worldExploration)fail('WORLD_WORK_WORLD_REQUIRED');assertWorldExploration(state);
 if(!validateNpcNetworkState(state))fail('WORLD_WORK_NPC_NETWORK_REQUIRED');
}
/** @param {WorldWorkState} state @param {string} jobId */
function requireIssuer(state,jobId){
 const job=WORLD_WORK_JOBS[jobId];
 if(!job||state.worldExploration?.realm!==job.realm)fail('WORLD_WORK_REALM_REQUIRED');
 if(!state.npcMemory?.contacts[job.issuer]?.visits)fail('WORLD_WORK_MEETING_REQUIRED');
 if(state.actors.pc_001.locationId!==job.locationId||!localScheduledNPCs(state,{limit:32}).some(n=>n.name===job.issuer))fail('WORLD_WORK_ISSUER_NOT_PRESENT');
}
/** No unbounded per-shift history. Counters, the one open shift and the most
 * recent payment receipt are linked to exact chronology; semantic replay proves
 * all older wage transitions. Validation permits dead actors but actions do not.
 * @param {WorldWorkState} state */
export function assertWorldWork(state){
 const x=state.worldWork;if(x===undefined)return;requireWorld(state);
 const network=state.npcMemory?.network;
 if(!network||!exact(x,ledgerKeys)||x.format!==WORLD_WORK_FORMAT||x.policy!==WORLD_WORK_POLICY||x.sourceHash!==SOURCE_SHA256||x.networkHash!==WORLD_EXPEDITION_NETWORK_HASH||
  !int(x.enabledRevision,network.enabledRevision+1,state.revision)||!int(x.enabledTick,network.enabledTick,state.logicalTick)||
  ![x.acceptedCount,x.shiftCount,x.collectionCount].every(n=>int(n,0,WORLD_WORK_TERMS.maxShifts))||!int(x.totalWorkTicks,0,WORLD_WORK_TERMS.maxShifts*128)||!int(x.totalEarned,0,WORLD_WORK_TERMS.maxShifts*16)||!int(x.totalCollected,0,x.totalEarned))fail('WORLD_WORK_STATE_INVALID');
 if(x.acceptedCount!==x.collectionCount+(x.active?1:0)||x.shiftCount!==x.collectionCount+(x.active?.pending?1:0)||x.acceptedCount+x.shiftCount+x.collectionCount>state.revision-x.enabledRevision||x.totalWorkTicks<x.shiftCount*32||x.totalWorkTicks>x.shiftCount*128||(x.totalWorkTicks-x.shiftCount*32)%96!==0||x.totalWorkTicks>state.logicalTick-x.enabledTick||x.totalEarned!==payment(x.totalWorkTicks)||x.totalCollected!==x.totalEarned-(x.active?.pending?.amount??0))fail('WORLD_WORK_STATE_INVALID');
 const last=x.lastCollection;
 if(x.collectionCount===0){if(last!==null||x.totalCollected!==0)fail('WORLD_WORK_STATE_INVALID');}
 else{
  if(!last||!exact(last,['jobId','acceptedRevision','acceptedTick','workRevision','workFromTick','workTick','ticks','amount','revision','tick'])||!known(last.jobId)||WORLD_WORK_JOBS[last.jobId].realm!==state.worldExploration?.realm||!state.npcMemory?.contacts[WORLD_WORK_JOBS[last.jobId].issuer]?.visits||
   !int(last.acceptedRevision,x.enabledRevision+1,state.revision)||!int(last.workRevision,last.acceptedRevision+1,state.revision)||!int(last.revision,Math.max(last.workRevision+1,x.enabledRevision+x.collectionCount*3),state.revision)||
   !int(last.acceptedTick,x.enabledTick,state.logicalTick)||state.npcMemory.contacts[WORLD_WORK_JOBS[last.jobId].issuer].firstSeenTick>last.acceptedTick||!int(last.workFromTick,last.acceptedTick,state.logicalTick)||!WORLD_WORK_TERMS.shiftTicks.includes(last.ticks)||last.amount!==payment(last.ticks)||last.workTick!==last.workFromTick+last.ticks||!int(last.tick,last.workTick,state.logicalTick)||last.tick<x.enabledTick+x.totalWorkTicks-(x.active?.pending?.ticks??0)||last.amount>x.totalCollected)fail('WORLD_WORK_STATE_INVALID');
  if(x.collectionCount===1&&last.amount!==x.totalCollected)fail('WORLD_WORK_STATE_INVALID');
 }
 const a=x.active;
 if(a!==null){
  if(!exact(a,['jobId','acceptedRevision','acceptedTick','pending'])||!known(a.jobId)||WORLD_WORK_JOBS[a.jobId].realm!==state.worldExploration?.realm||!state.npcMemory?.contacts[WORLD_WORK_JOBS[a.jobId].issuer]?.visits||!int(a.acceptedRevision,(last?.revision??x.enabledRevision)+1,state.revision)||!int(a.acceptedTick,last?.tick??x.enabledTick,state.logicalTick)||state.npcMemory.contacts[WORLD_WORK_JOBS[a.jobId].issuer].firstSeenTick>a.acceptedTick)fail('WORLD_WORK_STATE_INVALID');
  const p=a.pending;
  if(p!==null&&(!exact(p,['revision','fromTick','tick','ticks','amount'])||!int(p.revision,a.acceptedRevision+1,state.revision)||!int(p.fromTick,a.acceptedTick,state.logicalTick)||!int(p.tick,p.fromTick,state.logicalTick)||!WORLD_WORK_TERMS.shiftTicks.includes(p.ticks)||p.tick!==p.fromTick+p.ticks||p.amount!==payment(p.ticks)||p.tick<x.enabledTick+x.totalWorkTicks))fail('WORLD_WORK_STATE_INVALID');
 }
}
/** @param {WorldWorkState} state @param {WorkCommand} command @returns {WorldWorkGate} */
export function previewWorldWork(state,command){
 if(!WORLD_WORK_KINDS.includes(command.kind))fail('WORLD_WORK_COMMAND_UNKNOWN');
 if(command.actorId!=='pc_001'||!manualOrReviewedV3(command)||(command.kind==='WORLD_WORK_ENABLE'&&command.origin!=='manual-ui'))fail('WORLD_WORK_PLAYER_REQUIRED');
 if(!exact(command.payload,command.kind==='WORLD_WORK_ACCEPT'?['jobId']:command.kind==='WORLD_WORK_SHIFT'?['ticks']:[]))fail('WORLD_WORK_PAYLOAD_INVALID');
 requireWorld(state);if(!state.actors.pc_001?.alive||state.actors.pc_001.hp<1)fail('ACTOR_INCAPACITATED');assertWorldWork(state);
 const gate={kind:command.kind,revision:safeAdd(state.revision,1),tick:state.logicalTick,jobId:'',ticks:0,amount:0},x=state.worldWork;
 if(command.kind==='WORLD_WORK_ENABLE'){if(x)fail('WORLD_WORK_ALREADY_ENABLED');verifyWorldWorkMappings();return gate;}
 if(!x)fail('WORLD_WORK_NOT_ENABLED');
 if(command.kind==='WORLD_WORK_ACCEPT'){
  if(!known(command.payload.jobId))fail('WORLD_WORK_JOB_UNKNOWN');if(x.active)fail('WORLD_WORK_ALREADY_ACTIVE');if(x.acceptedCount>=WORLD_WORK_TERMS.maxShifts)fail('WORLD_WORK_LIMIT');
  requireIssuer(state,command.payload.jobId);gate.jobId=command.payload.jobId;return gate;
 }
 const a=x.active;if(!a)fail('WORLD_WORK_NOT_ACTIVE');gate.jobId=a.jobId;requireIssuer(state,a.jobId);
 if(command.kind==='WORLD_WORK_SHIFT'){
  if(a.pending)fail('WORLD_WORK_PAYMENT_PENDING');if(typeof command.payload.ticks!=='number'||!WORLD_WORK_TERMS.shiftTicks.includes(command.payload.ticks))fail('WORLD_WORK_SHIFT_INVALID');
  if(isCombatImmobilized(state,'pc_001'))fail('COMBAT_IMMOBILIZED');if(abilityMovementBlocked(state,'pc_001'))fail('ABILITY_MOVEMENT_BLOCKED');
  if(x.shiftCount>=WORLD_WORK_TERMS.maxShifts)fail('WORLD_WORK_LIMIT');gate.ticks=command.payload.ticks;gate.tick=safeAdd(state.logicalTick,gate.ticks);gate.amount=payment(gate.ticks);safeAdd(x.totalWorkTicks,gate.ticks);safeAdd(x.totalEarned,gate.amount);return gate;
 }
 if(!a.pending)fail('WORLD_WORK_NOT_WORKED');gate.amount=a.pending.amount;
 safeAdd(state.wallets.pc_001?.spirit_stones??0,gate.amount);safeAdd(x.totalCollected,gate.amount);return gate;
}
/** @param {WorldWorkState} draft @param {WorkCommand} command @param {WorldWorkGate} gate */
export function applyWorldWork(draft,command,gate){
 const g=previewWorldWork(draft,command);if(!gate||canonical(gate)!==canonical(g))fail('WORLD_WORK_GATE_INVALID');
 if(command.kind==='WORLD_WORK_ENABLE'){
  draft.worldWork={format:WORLD_WORK_FORMAT,policy:WORLD_WORK_POLICY,sourceHash:SOURCE_SHA256,networkHash:WORLD_EXPEDITION_NETWORK_HASH,enabledRevision:g.revision,enabledTick:g.tick,acceptedCount:0,shiftCount:0,collectionCount:0,totalWorkTicks:0,totalEarned:0,totalCollected:0,active:null,lastCollection:null};
  return 'Enabled local paid work policy; 4 Spirit Stones per 32 worked ticks, no wages granted by activation';
 }
 const x=draft.worldWork;if(!x)fail('WORLD_WORK_NOT_ENABLED');const job=WORLD_WORK_JOBS[g.jobId];
 if(command.kind==='WORLD_WORK_ACCEPT'){
  x.acceptedCount=safeAdd(x.acceptedCount,1);x.active={jobId:g.jobId,acceptedRevision:g.revision,acceptedTick:g.tick,pending:null};
  return `Accepted ${job.label} with ${job.issuer}; local engine policy, payment requires a completed shift and collection`;
 }
 const a=x.active;if(!a)fail('WORLD_WORK_NOT_ACTIVE');
 if(command.kind==='WORLD_WORK_SHIFT'){
  const shifts=safeAdd(x.shiftCount,1),ticks=safeAdd(x.totalWorkTicks,g.ticks),earned=safeAdd(x.totalEarned,g.amount);
  a.pending={revision:g.revision,fromTick:draft.logicalTick,tick:g.tick,ticks:g.ticks,amount:g.amount};x.shiftCount=shifts;x.totalWorkTicks=ticks;x.totalEarned=earned;draft.logicalTick=g.tick;
  return `Completed ${g.ticks} ticks of ${job.label}; ${g.amount} Spirit Stones pending collection from ${job.issuer}; no Qi or materials spent`;
 }
 const p=a.pending;if(!p)fail('WORLD_WORK_NOT_WORKED');
 const balance=safeAdd(draft.wallets.pc_001?.spirit_stones??0,g.amount),collected=safeAdd(x.totalCollected,g.amount),count=safeAdd(x.collectionCount,1);
 x.lastCollection={jobId:g.jobId,acceptedRevision:a.acceptedRevision,acceptedTick:a.acceptedTick,workRevision:p.revision,workFromTick:p.fromTick,workTick:p.tick,ticks:p.ticks,amount:p.amount,revision:g.revision,tick:g.tick};
 draft.wallets.pc_001.spirit_stones=balance;x.totalCollected=collected;x.collectionCount=count;x.active=null;
 return `Collected ${g.amount} Spirit Stones for completed ${job.label}; work closed, no quest, trust or faction reward`;
}
/** @param {WorldWorkState|null|undefined} state */
export function worldWorkView(state){
 if(state?.worldWork)assertWorldWork(state);const x=state?.worldWork;
 /** @param {string} kind @param {Record<string,unknown>} payload @param {string} label */
 const option=(kind,payload,label)=>{let reason='';if(!state)reason='WORLD_WORK_PROFILE_REQUIRED';else try{previewWorldWork(state,{kind,payload,actorId:'pc_001',origin:'manual-ui'});}catch(e){reason=e instanceof Error?e.message:String(e);}return {kind,payload,label,ready:!reason,reason};};
 const local=state?localScheduledNPCs(state,{limit:32}):[];
 const jobs=Object.values(WORLD_WORK_JOBS).map(job=>{const position=state?npcPositionAt(job.issuer,state.logicalTick,{seed:state.seed}):null,o=option('WORLD_WORK_ACCEPT',{jobId:job.id},'Accept '+job.label);return {...job,areaId:position?.areaId??job.homeArea,met:!!state?.npcMemory?.contacts[job.issuer]?.visits,local:local.some(n=>n.name===job.issuer),ready:o.ready,reason:o.reason};});
 const options=[option('WORLD_WORK_ENABLE',{},'Enable local paid work'),...jobs.map(j=>option('WORLD_WORK_ACCEPT',{jobId:j.id},'Accept '+j.label)),...WORLD_WORK_TERMS.shiftTicks.map(ticks=>option('WORLD_WORK_SHIFT',{ticks},`Work ${ticks} ticks · ${payment(ticks)} stones pending`)),option('WORLD_WORK_COLLECT',{},'Collect earned pay')];
 return {enabled:!!x,policy:WORLD_WORK_POLICY,rate:{ticks:32,stones:4,shiftOptions:[...WORLD_WORK_TERMS.shiftTicks]},earned:x?.totalEarned??0,collected:x?.totalCollected??0,shifts:x?.shiftCount??0,collections:x?.collectionCount??0,active:x?.active?{...x.active,pending:x.active.pending?{...x.active.pending}:null}:null,jobs,options};
}
/** @param {WorldWorkState} state */
export function worldWorkHint(state){const x=state.worldWork;if(!x)return '';assertWorldWork(state);const a=x.active;return a?`Local paid work: ${WORLD_WORK_JOBS[a.jobId].label}; ${a.pending?`${a.pending.amount} stones earned but not collected`:'accepted, no worked shift or pay yet'}. Employment is engine policy, not a canonical quest.`:'';}
