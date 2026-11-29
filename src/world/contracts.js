/** Local Jianghu jobs, deliberately separate from authored narrative quests.
 * No hidden canon, no autonomous merchant wealth or AI-generated rewards. */
import {canonical,safeAdd} from '../core/crypto.js';
import {playerAction} from '../ai/reviewed-actions.js';
import {npcPositionAt,npcAvailable} from './npc-autonomy.js';
import {AREA_RULES_SHA256} from './area-rules.js';
export const CONTRACTS=Object.freeze(Object.fromEntries(Object.entries({
 'market-assistance':{label:'Market assistance',issuer:'Ferry Captain Yoon',recipient:'Ferry Captain Yoon',mode:'work',ticks:8,qi:10,reward:6,cooldown:32},
 'herb-market-courier':{label:'Herb market courier',issuer:'Ferry Captain Yoon',recipient:'Noh Su-Ah',mode:'courier',ticks:1,qi:0,reward:32,cooldown:32},
 // E2: physical work remains available to mortal characters with no qi or fare.
 // Terms are explicit local simulation rules; the issuer must still be met and
 // present, work must be fulfilled, and payment must be collected separately.
 'market-day-labor':{label:'Market day labor',issuer:'Ferry Captain Yoon',recipient:'Ferry Captain Yoon',mode:'work',ticks:12,qi:0,reward:4,cooldown:32}
}).map(([k,v])=>[k,Object.freeze(v)])));
export const CONTRACT_KINDS=Object.freeze(['CONTRACT_ACCEPT','CONTRACT_FULFILL','CONTRACT_CLAIM','CONTRACT_ABANDON']);
import {plainRecord as obj,exactKeys as exact,integer as int} from './world-contracts.js';
/** @typedef {import('./world-contracts.js').JobState} JobState */
/** @typedef {import('./world-contracts.js').JobGate} JobGate */
/** @typedef {import('./world-contracts.js').WorldCommand} WorldCommand */
/** @param {unknown} id @returns {id is string} */
const known=id=>typeof id==='string'&&Object.hasOwn(CONTRACTS,id);
/** @param {JobState|null|undefined} s @returns {s is JobState & {worldLife:NonNullable<JobState['worldLife']>}} */
const eligible=s=>!!(s?.worldLife&&s.rulesetId==='murim-starter'&&s.worldMapHash===AREA_RULES_SHA256);
/** @param {JobState} s @param {string} name */
function present(s,name){const pc=s.actors.pc_001,n=npcPositionAt(name,s.logicalTick,{seed:s.seed});return npcAvailable(s,name)&&!!n?.areaId&&n.locationId===pc.locationId&&n.areaId===pc.areaId;}
/** @param {JobState} s @param {string} name */
function contact(s,name){if(!present(s,name))throw Error('CONTRACT_NPC_NOT_PRESENT');if(!Object.hasOwn(s.npcMemory?.contacts??{},name))throw Error('CONTRACT_MEETING_REQUIRED');}
/** @param {JobState} s */
export function assertContracts(s){const x=s.worldContracts;if(x===undefined)return;
 /** @returns {never} */
 function fail(){throw Error('CONTRACT_STATE_INVALID');}
 if(!eligible(s)||!exact(x,['version','active','paid','earned'])||x.version!==1||!obj(x.paid)||!int(x.earned))fail();
 let earned=0;for(const [id,r] of Object.entries(x.paid)){if(!known(id)||!exact(r,['count','lastPaidAt'])||!int(r.count,1,s.revision)||!int(r.lastPaidAt,1,s.logicalTick)||!Object.hasOwn(s.npcMemory?.contacts??{},CONTRACTS[id].issuer))fail();const amount=r.count*CONTRACTS[id].reward;if(!int(amount))fail();earned=safeAdd(earned,amount);}if(earned!==x.earned)fail();
 if(x.active!==null){const a=x.active;if(!exact(a,['id','acceptedAt','fulfilledAt'])||!known(a.id)||!int(a.acceptedAt,1,s.logicalTick)||!Object.hasOwn(s.npcMemory?.contacts??{},CONTRACTS[a.id].issuer))fail();const def=CONTRACTS[a.id],prev=x.paid[a.id];if(prev&&a.acceptedAt-1-prev.lastPaidAt<def.cooldown)fail();if(a.fulfilledAt!==null&&(!int(a.fulfilledAt,a.acceptedAt+def.ticks,s.logicalTick)||!Object.hasOwn(s.npcMemory?.contacts??{},def.recipient)))fail();}
}
/** @param {JobState} s @param {WorldCommand} c @returns {JobGate} */
export function previewContract(s,c){if(c.actorId!=='pc_001'||!playerAction(c))throw Error('CONTRACT_PLAYER_REQUIRED');if(!eligible(s))throw Error('CONTRACT_WORLD_LIFE_REQUIRED');if(!exact(c.payload,['contractId'])||!known(c.payload.contractId))throw Error('CONTRACT_PAYLOAD_INVALID');
 const id=c.payload.contractId,def=CONTRACTS[id],x=s.worldContracts,a=x?.active;
 if(c.kind==='CONTRACT_ACCEPT'){if(a)throw Error('CONTRACT_ALREADY_ACTIVE');contact(s,def.issuer);const prev=x?.paid[id];if(prev&&s.logicalTick-prev.lastPaidAt<def.cooldown)throw Error('CONTRACT_COOLDOWN');return {id,def,tick:safeAdd(s.logicalTick,1)};}
 if(!x||!a||a.id!==id)throw Error('CONTRACT_NOT_ACTIVE');
 if(c.kind==='CONTRACT_FULFILL'){if(a.fulfilledAt!==null)throw Error('CONTRACT_ALREADY_FULFILLED');contact(s,def.recipient);if(s.actors.pc_001.qi<def.qi)throw Error('CONTRACT_QI_INSUFFICIENT');return {id,def,tick:safeAdd(s.logicalTick,def.ticks)};}
 if(c.kind==='CONTRACT_CLAIM'){if(a.fulfilledAt===null)throw Error('CONTRACT_OBJECTIVE_INCOMPLETE');contact(s,def.issuer);safeAdd(s.wallets.pc_001.spirit_stones??0,def.reward);safeAdd(x.earned,def.reward);safeAdd(x.paid[id]?.count??0,1);return {id,def,tick:safeAdd(s.logicalTick,1)};}
 if(c.kind==='CONTRACT_ABANDON')return {id,def,tick:safeAdd(s.logicalTick,1)};
 throw Error('CONTRACT_ACTION_INVALID');
}
/** @param {JobState} d @param {WorldCommand} c @param {JobGate} g */
export function applyContract(d,c,g){
 // Revalidate the direct helper's gate before any mutation; use authoritative terms.
 const expected=previewContract(d,c);
 if(!g||canonical(g)!==canonical(expected))throw Error('CONTRACT_GATE_INVALID');
 g=expected;
 const x=d.worldContracts??{version:1,active:null,paid:{},earned:0};
 const active=x.active;
 if(c.kind==='CONTRACT_CLAIM'){
  const balance=safeAdd(d.wallets.pc_001.spirit_stones??0,g.def.reward),earned=safeAdd(x.earned,g.def.reward),count=safeAdd(x.paid[g.id]?.count??0,1);
  d.wallets.pc_001.spirit_stones=balance;x.earned=earned;x.paid[g.id]={count,lastPaidAt:g.tick};x.active=null;d.worldContracts=x;d.logicalTick=g.tick;
  return `Collected ${g.def.reward} Spirit Stones for local job: ${g.def.label}`;
 }
 d.worldContracts=x;d.logicalTick=g.tick;
 if(c.kind==='CONTRACT_ACCEPT'){x.active={id:g.id,acceptedAt:g.tick,fulfilledAt:null};return `Accepted local job: ${g.def.label}`;}
 if(c.kind==='CONTRACT_FULFILL'&&active){d.actors.pc_001.qi-=g.def.qi;active.fulfilledAt=g.tick;return `Completed local job objective: ${g.def.label}; payment pending`;}
 x.active=null;return `Abandoned local job: ${g.def.label}; no reward`;
}
/** @param {JobState|null|undefined} s */
export function contractOptions(s){if(!eligible(s)||!s.actors.pc_001.alive)return [];const a=s.worldContracts?.active;return Object.entries(CONTRACTS).filter(([id,def])=>a?a.id===id:present(s,def.issuer)).map(([id,def])=>{const kinds=a?[a.fulfilledAt===null?'CONTRACT_FULFILL':'CONTRACT_CLAIM','CONTRACT_ABANDON']:['CONTRACT_ACCEPT'];return {id,...def,stage:a?(a.fulfilledAt===null?'ACTIVE':'OBJECTIVE_DONE'):'AVAILABLE',actions:kinds.map(kind=>{let reason='';try{previewContract(s,{actorId:'pc_001',origin:'manual-ui',kind,payload:{contractId:id}});}catch(e){reason=e instanceof Error?e.message:String(e);}return {kind,ready:!reason,reason};})};});}
/** @param {JobState|null|undefined} s */
export function activeContractHint(s){const a=s?.worldContracts?.active;if(!a)return '';const d=CONTRACTS[a.id];return `Local job ${d.label}: ${a.fulfilledAt===null?`objective at ${d.recipient}`:`collect from ${d.issuer}`}; payment not received.`;}
