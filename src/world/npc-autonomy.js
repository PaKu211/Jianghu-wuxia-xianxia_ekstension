import {npcEngaged} from './npc-party.js';
/**
 * M3.2: deterministic *simulated* local NPC routines and bounded first-hand
 * meeting memory. Authored currentLocation/currentArea remain canon: this
 * overlay never edits author data, grants loot, reveals hiddenInfo, or assumes
 * overland routes. Time is abstract ticks, not asserted hours of day.
 *
 * Schedule: at ticks 0..15 (mod 32) at home; 16..31, the NPC may visit a
 * source-authored reciprocal neighboring area; next cycle returns home.
 * Non-mobile roles, absent/broken area refs and non-reciprocal paths are
 * stationary. No loops over elapsed ticks (large waits are O(1) per NPC).
 */
import {AUTHORED_PRESENCE,LIVING_INDEX_SHA256} from './living-index.js';
import {AREA_RULES_SHA256,AREA_PATHS} from './area-rules.js';
import {areaNeighbors} from './geography.js';
import {WORLD_EXPEDITION_LOCATIONS} from './world-expedition-map.js';
import {WORLD_EXPEDITION_NETWORK_HASH} from './world-expedition-network.js';
import {SOURCE_SHA256} from '../source-systems/data/public-registry.js';

export const NPC_ROUTINE_STEP=8;
export const NPC_ROUTINE_CYCLE=32;
export const NPC_CONTACT_LIMIT=64;
export const NPC_VISITS_LIMIT=255;
export const NPC_CONTACT_LIMIT_V2=AUTHORED_PRESENCE.npcs.length;
export const NPC_NETWORK_FORMAT='jianghu-npc-network-v2';
export const NPC_NETWORK_POLICY='public-simple-location-presence-v1';
export const NPC_NETWORK_WORLD_FORMAT='jianghu-world-expeditions-v2';

// Conservative role-based policy. These are engine simulation defaults, NOT
// facts that any individual named NPC patrols, travels, or abandons duties.
const MOBILE_ROLES=new Set([
  'Jianghu Merchant','Independent Trader','Wandering Martial Artist',
  'Orthodox Disciple','Mortal Craftsman','Formation Acolyte','Jianghu Bandit',
  'Beast Tamer','Imperial Soldier','Silk Caravan Master','Alchemist'
]);
/** @typedef {{name:string,role:string,locationId:string,homeArea:string,faction:string}} PublicNPC */
/** @typedef {{firstSeenTick:number,lastSeenTick:number,visits:number}} NPCContact */
/** `worldMapHash` is the complete V2 network identity (locations, links and
 * traversal terms), not the endpoint-only world-expedition-map hash.
 * @typedef {{format:string,policy:string,sourceHash:string,worldMapHash:string,enabledRevision:number,enabledTick:number}} NPCNetworkReceipt */
/** @typedef {{version:number,indexHash:string,mapHash:string,contacts:Record<string,NPCContact>,network?:NPCNetworkReceipt}} NPCMemory */
/** @typedef {{logicalTick:number,revision?:number,seed?:string,actors?:Record<string,{locationId:string,areaId?:string,alive?:boolean}>,npcMemory?:NPCMemory,npcCombat?:import('./npc-combat-contracts.js').NpcCombatLedger,worldExploration?:{format:string,networkHash:string,enabledRevision:number,enabledTick:number}}} NPCState */
/** @type {Map<string,PublicNPC>} */
const npcByName=new Map();
/** @type {Map<string,PublicNPC[]>} */
const npcByLocation=new Map();
for(const [name,role,locationId,homeArea,faction] of AUTHORED_PRESENCE.npcs){
  const npc=Object.freeze({name,role,locationId,homeArea,faction});
  npcByName.set(name,npc);
  const group=npcByLocation.get(locationId);if(group)group.push(npc);else npcByLocation.set(locationId,[npc]);
}
/** @param {string} value @param {number} count */
function hashChoice(value,count){
  if(!count)return 0;
  let hash=2166136261;
  for(let i=0;i<value.length;i++){hash^=value.charCodeAt(i);hash=Math.imul(hash,16777619);}
  return (hash>>>0)%count;
}
/** @param {PublicNPC} npc */
function reversibleNeighbors(npc){
  if(!npc.homeArea||!MOBILE_ROLES.has(npc.role))return [];
  return areaNeighbors(npc.locationId,npc.homeArea)
    .filter(area=>areaNeighbors(npc.locationId,area).includes(npc.homeArea));
}
const outbound=new Map([...npcByName].map(([name,npc])=>[name,reversibleNeighbors(npc)]));
export const NPC_SCHEDULE_COUNTS=Object.freeze({
  publicNPCs:npcByName.size,
  eligibleLocalPatrols:[...outbound.values()].filter(options=>options.length).length
});
const simpleLocations=new Set(Object.entries(WORLD_EXPEDITION_LOCATIONS).filter(([name,row])=>row.entryArea===null&&Object.keys((/** @type {Record<string,Record<string,unknown>>} */(AREA_PATHS))[name]??{}).length===0).map(([name])=>name));
export const NPC_NETWORK_COUNTS=Object.freeze({publicNPCs:npcByName.size,simpleLocationNPCs:[...npcByName.values()].filter(n=>!n.homeArea&&simpleLocations.has(n.locationId)).length,unknownAreaNPCs:[...npcByName.values()].filter(n=>!n.homeArea&&!simpleLocations.has(n.locationId)).length});
/** Public, source-verified NPC identity. Never expose a complete list of private names. */
/** @param {unknown} name */
export const isPublicNPC=name=>typeof name==='string'&&npcByName.has(name);
/** A co-location query is a simulation projection, not a canonical NPC update. */
/** @param {unknown} name @param {number} tick @param {{seed?:string}} options */
export function npcPositionAt(name,tick,{seed=''}={}){
  const npc=typeof name==='string'?npcByName.get(name):undefined;
  if(!npc||!Number.isSafeInteger(tick)||tick<0)return null;
  const choices=outbound.get(npc.name)??[];
  const cycle=Math.floor(tick/NPC_ROUTINE_CYCLE);
  const away=tick%NPC_ROUTINE_CYCLE>=NPC_ROUTINE_CYCLE/2;
  const areaId=away&&choices.length
    ?choices[hashChoice(`${seed}|${name}|${cycle}`,choices.length)]
    :npc.homeArea;
  return {name:npc.name,role:npc.role,faction:npc.faction,locationId:npc.locationId,
    areaId,homeArea:npc.homeArea,kind:areaId!==npc.homeArea?'SIMULATED_LOCAL_ERRAND':'AT_AUTHORED_BASE'};
}
/** @param {NPCState} state @param {string} name */
export function npcAvailable(state,name){return !Object.entries(state.npcCombat?.bindings??{}).some(([id,b])=>b.kind==='authored'&&b.name===name&&(state.actors?.[id]?.alive===false||npcEngaged(state.npcCombat,id)));}
/** V1 requires an authored area. Explicit V2 additionally permits whole-location
 * presence only at public simple locations with no area map and no PC area.
 * An empty NPC area inside a mapped location remains unknown, not co-present. */
/** @param {NPCState|null|undefined} state @param {{limit?:number}} options */
export function localScheduledNPCs(state,{limit=12}={}){
  const v2=state?.npcMemory?.version===2;
  if(v2&&state)validateNpcNetworkState(state);
  const p=state?.actors?.pc_001;
  const whole=!!p&&v2&&p.areaId===undefined&&simpleLocations.has(p.locationId);
  if(!p||!p.locationId||(!p.areaId&&!whole))return [];
  const size=Math.max(0,Math.min(32,Number.isFinite(limit)?Math.floor(limit):12));
  if(!size)return [];
  const rows=[];
  const unavailable=new Set(Object.entries(state.npcCombat?.bindings??{}).filter(([id,b])=>b.kind==='authored'&&(state.actors?.[id]?.alive===false||npcEngaged(state.npcCombat,id))).map(([,b])=>b.name));
  for(const npc of npcByLocation.get(p.locationId)||[]){
    if(unavailable.has(npc.name))continue;
    const current=npcPositionAt(npc.name,state.logicalTick,{seed:state.seed});
    if(current&&((current.areaId&&current.areaId===p.areaId)||(whole&&!npc.homeArea&&!current.areaId))){
      rows.push(whole?{...current,presenceScope:'whole-location'}:current);
      if(rows.length>=size)break;
    }
  }
  return rows;
}
/** @returns {NPCMemory} */
export function emptyNPCMemory(){return {version:1,indexHash:LIVING_INDEX_SHA256,mapHash:AREA_RULES_SHA256,contacts:{}};}
/** @param {NPCMemory|undefined} memory @param {number} logicalTick */
export function validateNPCMemory(memory,logicalTick){
  if(memory===undefined)return true; // backwards-compatible old saves
  if(memory?.version===2)return validateNPCMemoryV2(memory,logicalTick);
  if(!memory||typeof memory!=='object'||Array.isArray(memory)||
    Object.keys(memory).some(k=>!['version','indexHash','mapHash','contacts'].includes(k))||
    memory.version!==1||memory.indexHash!==LIVING_INDEX_SHA256||memory.mapHash!==AREA_RULES_SHA256||
    !memory.contacts||typeof memory.contacts!=='object'||Array.isArray(memory.contacts)||
    !Number.isSafeInteger(logicalTick)||logicalTick<0)throw Error('NPC_MEMORY_INVALID');
  const records=Object.entries(memory.contacts);
  if(records.length>NPC_CONTACT_LIMIT)throw Error('NPC_MEMORY_INVALID');
  for(const [name,row] of records){
    if(!npcByName.has(name)||!row||typeof row!=='object'||Array.isArray(row)||
      Object.keys(row).some(k=>!['firstSeenTick','lastSeenTick','visits'].includes(k))||
      !Number.isSafeInteger(row.firstSeenTick)||!Number.isSafeInteger(row.lastSeenTick)||
      !Number.isSafeInteger(row.visits)||row.firstSeenTick<0||row.firstSeenTick>row.lastSeenTick||
      row.lastSeenTick>logicalTick||row.visits<1||row.visits>NPC_VISITS_LIMIT)
      throw Error('NPC_MEMORY_INVALID');
  }
  return true;
}
/** Strict version-2 shape; old version-1 validation above stays unchanged.
 * @param {NPCMemory} memory @param {number} logicalTick */
function validateNPCMemoryV2(memory,logicalTick){
 /** @param {unknown} value @param {string[]} keys */
 const exact=(value,keys)=>!!value&&typeof value==='object'&&!Array.isArray(value)&&Object.getPrototypeOf(value)===Object.prototype&&Object.keys(value).length===keys.length&&keys.every(k=>Object.hasOwn(value,k));
 const n=memory.network;
 if(!exact(memory,['version','indexHash','mapHash','contacts','network'])||memory.indexHash!==LIVING_INDEX_SHA256||memory.mapHash!==AREA_RULES_SHA256||!Number.isSafeInteger(logicalTick)||logicalTick<0||
  !n||!exact(n,['format','policy','sourceHash','worldMapHash','enabledRevision','enabledTick'])||n.format!==NPC_NETWORK_FORMAT||n.policy!==NPC_NETWORK_POLICY||n.sourceHash!==SOURCE_SHA256||n.worldMapHash!==WORLD_EXPEDITION_NETWORK_HASH||!Number.isSafeInteger(n.enabledRevision)||n.enabledRevision<1||!Number.isSafeInteger(n.enabledTick)||n.enabledTick<0||n.enabledTick>logicalTick||
  !memory.contacts||typeof memory.contacts!=='object'||Array.isArray(memory.contacts)||Object.getPrototypeOf(memory.contacts)!==Object.prototype)throw Error('NPC_MEMORY_INVALID');
 const records=Object.entries(memory.contacts);if(records.length>NPC_CONTACT_LIMIT_V2)throw Error('NPC_MEMORY_INVALID');
 for(const [name,row] of records)if(!npcByName.has(name)||!exact(row,['firstSeenTick','lastSeenTick','visits'])||!Number.isSafeInteger(row.firstSeenTick)||!Number.isSafeInteger(row.lastSeenTick)||!Number.isSafeInteger(row.visits)||row.firstSeenTick<0||row.firstSeenTick>row.lastSeenTick||row.lastSeenTick>logicalTick||row.visits<1||row.visits>NPC_VISITS_LIMIT)throw Error('NPC_MEMORY_INVALID');
 return true;
}
/** Every V2 state reader checks its opt-in proof, source identity and backing
 * world-map ledger. This does not edit or synthesize a contact.
 * @param {NPCState} state */
export function validateNpcNetworkState(state){
 const memory=state.npcMemory;if(memory?.version!==2)return false;
 validateNPCMemory(memory,state.logicalTick);const n=memory.network,w=state.worldExploration;
 if(!n||!w||w.format!==NPC_NETWORK_WORLD_FORMAT||w.networkHash!==WORLD_EXPEDITION_NETWORK_HASH||!Number.isSafeInteger(state.revision)||n.enabledRevision>(state.revision??-1)||!Number.isSafeInteger(w.enabledRevision)||w.enabledRevision<1||n.enabledRevision<=w.enabledRevision||!Number.isSafeInteger(w.enabledTick)||w.enabledTick<0||n.enabledTick<w.enabledTick)throw Error('NPC_NETWORK_STATE_INVALID');
 return true;
}
/** @param {NPCState} state */
export function npcContactLimit(state){return state.npcMemory?.version===2&&validateNpcNetworkState(state)?NPC_CONTACT_LIMIT_V2:NPC_CONTACT_LIMIT;}
/** V1 keeps 64 contacts; explicit V2 allows the public index size. Visits stay
 * capped at 255. Stable insertion order affects presentation only. */
/** @param {NPCState} state @param {string} name @param {number} nextTick */
export function recordNPCMeeting(state,name,nextTick){
  const current=state.npcMemory??emptyNPCMemory();
  validateNPCMemory(current,state.logicalTick);
  const capacity=npcContactLimit(state);
  if(!npcByName.has(name)||!Number.isSafeInteger(nextTick)||nextTick!==state.logicalTick+1)throw Error('NPC_MEETING_INVALID');
  const row=current.contacts[name];
  if(!row&&Object.keys(current.contacts).length>=capacity)throw Error('NPC_MEMORY_CAPACITY');
  const contacts={...current.contacts};
  contacts[name]=row?{firstSeenTick:row.firstSeenTick,lastSeenTick:nextTick,visits:Math.min(NPC_VISITS_LIMIT,row.visits+1)}:
    {firstSeenTick:nextTick,lastSeenTick:nextTick,visits:1};
  return {...current,contacts};
}
/** Short public-only acquaintance hint. Never asserts an NPC promised, trusted,
 * loved, helped or hated the player merely because the two met. */
/** @param {NPCState|null|undefined} state @param {{limit?:number}} options */
export function recentLocalAcquaintances(state,{limit=2}={}){
  if(!state?.npcMemory)return [];
  if(state.npcMemory.version===2)validateNpcNetworkState(state);
  const seen=localScheduledNPCs(state,{limit:32});
  const chosen=[];
  for(const npc of seen){
    const memory=state.npcMemory.contacts[npc.name];
    if(memory){chosen.push({name:npc.name,visits:memory.visits,lastSeenTick:memory.lastSeenTick});
      if(chosen.length>=Math.max(0,Math.min(5,limit)))break;}
  }
  return chosen;
}
