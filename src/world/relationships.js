/** M9.5 local appointment pilot. Simulated reliability, never canon affection. */
import {socialConflictBlocks} from './npc-social.js';
import {playerAction} from '../ai/reviewed-actions.js';
import {isPublicNPC,localScheduledNPCs} from './npc-autonomy.js';
import {LIVING_INDEX_SHA256} from './living-index.js';
import {familiarityAt} from './life.js';
import {canonical,clone,safeAdd} from '../core/crypto.js';
export const RELATION_KINDS=Object.freeze(['RELATIONSHIPS_ENABLE','NPC_APPOINTMENT_REQUEST','NPC_APPOINTMENT_KEEP']);
const CAP=64,COUNT=255,DELAY=4,WINDOW=16,COOLDOWN=8;
import {plainRecord as rec,exactKeys as exact,integer as num} from './world-contracts.js';
/** @typedef {import('./social-contracts.js').SocialState} SocialState */
/** @typedef {import('./social-contracts.js').RelationshipContact} RelationshipContact */
/** @typedef {import('./social-contracts.js').WorldCommand} WorldCommand */
/** @param {number} kept @param {number} missed */
const trust=(kept,missed)=>Math.max(-10,Math.min(10,kept*2-missed*3));
/** @param {number} f @param {number} t */
const approved=(f,t)=>f>=6||(t>=0&&(f>=3||t>=2));
/** @param {SocialState|null|undefined} state @param {string} name */
export function reliabilityAt(state,name){const r=state?.npcRelationships?.contacts?.[name];return r?trust(r.kept,r.missed):0;}
/** @param {SocialState} state */
export function assertRelationships(state){
 const x=state.npcRelationships;if(x===undefined)return;
 function bad(){throw Error('RELATIONSHIPS_INVALID');}
 if(!state.worldLife||!exact(x,['version','indexHash','enabledAt','contacts'])||x.version!==1||x.indexHash!==LIVING_INDEX_SHA256||!num(x.enabledAt,state.worldLife.enabledAt,state.logicalTick)||!rec(x.contacts)||Object.keys(x.contacts).length>CAP)return bad();
 for(const [name,r] of Object.entries(x.contacts)){
  if(!isPublicNPC(name)||!state.npcMemory?.contacts?.[name]?.visits||!exact(r,['kept','missed','appointment'])||!num(r.kept,0,COUNT)||!num(r.missed,0,COUNT))bad();
  const a=r.appointment;
  if(!exact(a,['requestedAt','decisionAt','deadline','familiarity','trust','status','resolvedAt'])||!num(a.requestedAt,x.enabledAt,state.logicalTick)||!num(a.decisionAt)||!num(a.deadline)||a.decisionAt-a.requestedAt!==DELAY||a.deadline-a.decisionAt!==WINDOW||!num(a.familiarity,0,25)||!num(a.trust,-10,10)||!['PENDING','INVITED','DECLINED','KEPT','MISSED'].includes(a.status))bad();
  const priorKept=r.kept-(a.status==='KEPT'?1:0),priorMissed=r.missed-(a.status==='MISSED'?1:0);
  if(priorKept<0||priorMissed<0||a.trust!==trust(priorKept,priorMissed))bad();
  const yes=approved(a.familiarity,a.trust);
  if(a.status==='PENDING'){if(a.resolvedAt!==null||state.logicalTick>=a.decisionAt)bad();}
  else if(a.status==='INVITED'){if(!yes||a.resolvedAt!==null||state.logicalTick<a.decisionAt||state.logicalTick>=a.deadline)bad();}
  else if(a.status==='DECLINED'){if(yes||a.resolvedAt!==a.decisionAt||state.logicalTick<a.decisionAt)bad();}
  else if(a.status==='KEPT'){if(!yes||!num(a.resolvedAt,a.decisionAt+1,Math.min(a.deadline,state.logicalTick)))bad();}
  else if(!yes||a.resolvedAt!==a.deadline||state.logicalTick<a.deadline)bad();
 }
}
/** @param {SocialState} state @param {WorldCommand} c @returns {RelationshipContact|null} */
export function previewRelationship(state,c){
 if(c.actorId!=='pc_001'||!playerAction(c))throw Error('RELATIONSHIPS_PLAYER_REQUIRED');
 if(!state.worldLife)throw Error('RELATIONSHIPS_LIFE_REQUIRED');
 if(c.kind==='RELATIONSHIPS_ENABLE'){
  if(!exact(c.payload,[]))throw Error('RELATIONSHIPS_PAYLOAD_INVALID');
  if(state.npcRelationships)throw Error('RELATIONSHIPS_ALREADY_ENABLED');return null;
 }
 if(c.kind!=='NPC_APPOINTMENT_REQUEST'&&c.kind!=='NPC_APPOINTMENT_KEEP')throw Error('RELATIONSHIPS_PAYLOAD_INVALID');
 const x=state.npcRelationships;if(!x)throw Error('RELATIONSHIPS_NOT_ENABLED');
 if(!exact(c.payload,['npc'])||typeof c.payload.npc!=='string'||!isPublicNPC(c.payload.npc))throw Error('RELATIONSHIPS_PAYLOAD_INVALID');
 const name=c.payload.npc;
 if(!localScheduledNPCs(state,{limit:32}).some(n=>n.name===name))throw Error('RELATIONSHIPS_NPC_NOT_PRESENT');
 if(!state.npcMemory?.contacts?.[name]?.visits)throw Error('RELATIONSHIPS_MEETING_REQUIRED');
 const row=x.contacts[name];
 if(c.kind==='NPC_APPOINTMENT_KEEP'){
  if(row?.appointment.status!=='INVITED')throw Error('APPOINTMENT_NOT_INVITED');return clone(row);
 }
 if(socialConflictBlocks(state,name))throw Error('APPOINTMENT_CONFLICT_UNRESOLVED');
 if(!row&&Object.keys(x.contacts).length>=CAP)throw Error('RELATIONSHIPS_CAPACITY');
 if(row&&(row.kept>=COUNT||row.missed>=COUNT))throw Error('RELATIONSHIPS_COUNT_LIMIT');
 if(row&&['PENDING','INVITED'].includes(row.appointment.status))throw Error('APPOINTMENT_ACTIVE');
 if(row&&state.logicalTick-(row.appointment.resolvedAt??0)<COOLDOWN)throw Error('APPOINTMENT_COOLDOWN');
 const requestedAt=safeAdd(state.logicalTick,1),decisionAt=safeAdd(requestedAt,DELAY),deadline=safeAdd(decisionAt,WINDOW);
 return {kept:row?.kept??0,missed:row?.missed??0,appointment:{requestedAt,decisionAt,deadline,familiarity:familiarityAt(state,name),trust:reliabilityAt(state,name),status:'PENDING',resolvedAt:null}};
}
/** Validate the gate again before touching the draft; detach the request row.
 * @param {SocialState} draft @param {WorldCommand} c @param {RelationshipContact|null} gate */
export function applyRelationship(draft,c,gate){
 const verified=previewRelationship(draft,c);
 if(canonical(verified)!==canonical(gate))throw Error('RELATIONSHIPS_GATE_MISMATCH');
 if(c.kind==='RELATIONSHIPS_ENABLE'){draft.npcRelationships={version:1,indexHash:LIVING_INDEX_SHA256,enabledAt:draft.logicalTick,contacts:{}};return 'Enabled simulated NPC appointments and reliability';}
 const name=c.payload.npc,x=draft.npcRelationships;
 if(typeof name!=='string'||!x||!verified)throw Error('RELATIONSHIPS_GATE_MISMATCH');
 const tick=safeAdd(draft.logicalTick,1);
 if(c.kind==='NPC_APPOINTMENT_REQUEST'){const row=clone(verified);x.contacts[name]=row;draft.logicalTick=tick;return `Requested appointment with ${name}; decision at t${row.appointment.decisionAt}`;}
 const row=x.contacts[name];row.kept++;row.appointment.status='KEPT';row.appointment.resolvedAt=tick;draft.logicalTick=tick;
 return `Kept appointment with ${name}; reliability ${trust(row.kept,row.missed)}`;
}
/** Settle at absolute deadlines, even if player is elsewhere. No per-tick loop. */
/** @param {SocialState} draft */
export function advanceRelationships(draft){
 const x=draft.npcRelationships;if(!x)return '';
 let decisions=0,misses=0;
 for(const name of Object.keys(x.contacts).sort()){
  const r=x.contacts[name],a=r.appointment;
  if(a.status==='PENDING'&&draft.logicalTick>=a.decisionAt){decisions++;if(approved(a.familiarity,a.trust))a.status='INVITED';else{a.status='DECLINED';a.resolvedAt=a.decisionAt;}}
  if(a.status==='INVITED'&&draft.logicalTick>=a.deadline){misses++;a.status='MISSED';a.resolvedAt=a.deadline;r.missed++;}
 }
 return (decisions?`; ${decisions} NPC appointment decision(s) settled`:'')+(misses?`; ${misses} appointment(s) missed`:'');
}
/** @param {SocialState|null|undefined} state */
export function relationshipView(state){
 if(!state?.npcRelationships)return [];
 const local=new Set(localScheduledNPCs(state,{limit:32}).map(n=>n.name));
 return Object.entries(state.npcRelationships.contacts).sort(([a],[b])=>a<b?-1:a>b?1:0).map(([name,r])=>({name,...r.appointment,requestTrust:r.appointment.trust,trust:trust(r.kept,r.missed),kept:r.kept,missed:r.missed,local:local.has(name)}));
}
