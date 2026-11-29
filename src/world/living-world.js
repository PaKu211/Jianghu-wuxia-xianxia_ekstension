/** M3 foundation: deterministic, bounded world pulse from PUBLIC authored presence.
 * Never invents a road, item, new sect, NPC realm, secret, or outcome. An ambient
 * pulse is a low-stakes simulation hint, not proof of a new authored canon fact.
 */
import {AUTHORED_PRESENCE,LIVING_INDEX_SHA256} from './living-index.js';
import {LOCATION_REGIONS} from './area-rules.js';

/** @typedef {import('./social-contracts.js').Pulse} Pulse */
/** @typedef {import('./social-contracts.js').PulseLedger} PulseLedger */
/** @typedef {import('./social-contracts.js').PulseState} PulseState */
/** @type {Record<string,string>} */
const regions=LOCATION_REGIONS;
export const PULSE_INTERVAL=8;
export const PULSE_HISTORY=1;
/** @param {unknown} s */
const safeStr=(s,n=100)=>String(s??'').replace(/[\r\n\t\x00-\x1f\x7f]/g,' ').trim().slice(0,n);
/** @type {Map<string,{name:string,role:string,location:string,area:string,faction:string}[]>} */
const localNPCsByPlace=new Map();
/** @type {Map<string,string[]>} */
const regionFactions=new Map();
for(const [name,role,location,area,faction] of AUTHORED_PRESENCE.npcs){
  if(!localNPCsByPlace.has(location))localNPCsByPlace.set(location,[]);
  localNPCsByPlace.get(location)?.push(Object.freeze({name,role,location,area,faction}));
}
for(const [region,faction] of AUTHORED_PRESENCE.factionPresence){
  if(!regionFactions.has(region))regionFactions.set(region,[]);
  regionFactions.get(region)?.push(faction);
}
/** Small 32-bit selection hash; NOT combat RNG and never feeds game dice. */
/** @param {string|undefined} seed @param {string|undefined} branchId @param {number} tick @param {string} label @param {number} count */
function pickIndex(seed,branchId,tick,label,count){
  if(count<1)return -1;
  const input=`${seed}|${branchId}|${tick}|${label}`;
  let h=2166136261;
  for(let i=0;i<input.length;i++){h^=input.charCodeAt(i);h=Math.imul(h,16777619);}
  return (h>>>0)%count;
}
/** @returns {PulseLedger} */
export function emptyWorldPulse(){return {version:1,indexHash:LIVING_INDEX_SHA256,lastPulseTick:0,entries:[]};}
/** @param {PulseLedger|undefined} pulse */
export function validateWorldPulse(pulse){
  if(pulse===undefined)return true; // Backwards-compatible legacy v0.6 saves.
  if(!pulse||typeof pulse!=='object'||Array.isArray(pulse)||pulse.version!==1||
    typeof pulse.indexHash!=='string'||!/^[0-9a-f]{64}$/.test(pulse.indexHash)||
    !Number.isSafeInteger(pulse.lastPulseTick)||pulse.lastPulseTick<0||
    !Array.isArray(pulse.entries)||pulse.entries.length>PULSE_HISTORY)throw Error('WORLD_PULSE_INVALID');
  let previous=-1;
  for(const item of pulse.entries){
    if(!item||typeof item!=='object'||Array.isArray(item)||!Number.isSafeInteger(item.tick)||item.tick<=previous||item.tick>pulse.lastPulseTick||item.tick%PULSE_INTERVAL!==0||
      !['NPC_PRESENCE','FACTION_PRESENCE'].includes(item.kind)||
      typeof item.id!=='string'||item.id.length>110||
      typeof item.locationId!=='string'||item.locationId.length>120||
      typeof item.areaId!=='string'||item.areaId.length>120||
      typeof item.name!=='string'||item.name.length>120||
      typeof item.regionId!=='string'||item.regionId.length>120||
      !Object.keys(item).every(k=>['id','tick','kind','regionId','locationId','areaId','name'].includes(k)))throw Error('WORLD_PULSE_INVALID');
    if(item.id!==`pulse-${item.tick}-${item.kind==='NPC_PRESENCE'?'n':'f'}`||
      regions[item.locationId]!==item.regionId)throw Error('WORLD_PULSE_INVALID');
    if(item.kind==='NPC_PRESENCE') {
      if(!(localNPCsByPlace.get(item.locationId)||[]).some(n=>n.name===item.name&&n.area===item.areaId))throw Error('WORLD_PULSE_INVALID');
    } else if(item.areaId!==''||!(regionFactions.get(item.regionId)||[]).includes(item.name))throw Error('WORLD_PULSE_INVALID');
    previous=item.tick;
  }
  return true;
}
/** Returns a NEW copy; no host access, wall clock, or model calls. Pulse only
 * tracks source-backed NPC/faction presence local to the PC's current place.
 * Huge waits only retain the most recent bounded history windows.
 */
/** @param {PulseState} previousState @param {PulseState} nextState @returns {PulseLedger} */
export function advanceWorldPulse(previousState,nextState){
  const oldPulse=previousState.worldPulse??emptyWorldPulse();
  validateWorldPulse(oldPulse);
  if(oldPulse.indexHash!==LIVING_INDEX_SHA256)throw Error('WORLD_INDEX_HASH_MISMATCH');
  const nextTick=nextState.logicalTick;
  if(!Number.isSafeInteger(nextTick)||nextTick<previousState.logicalTick)throw Error('WORLD_CLOCK_INVALID');
  const start=Math.floor(oldPulse.lastPulseTick/PULSE_INTERVAL)+1;
  const end=Math.floor(nextTick/PULSE_INTERVAL);
  if(start>end)return previousState.worldPulse?previousState.worldPulse:emptyWorldPulse();
  const pc=nextState.actors?.pc_001;
  const loc=pc?.locationId??'';
  const region=regions[loc]??'';
  const npcs=localNPCsByPlace.get(loc)||[];
  const factions=regionFactions.get(region)||[];
  const entries=oldPulse.entries.slice();
  for(let boundary=Math.max(start,end-PULSE_HISTORY+1);boundary<=end;boundary++){
    const tick=boundary*PULSE_INTERVAL;
    const preferFaction=boundary%2===0;
    if(factions.length&&(!npcs.length||preferFaction)){
      const faction=factions[pickIndex(nextState.seed,nextState.branchId,tick,'faction',factions.length)];
      entries.push({id:`pulse-${tick}-f`,tick,kind:'FACTION_PRESENCE',regionId:region,
        locationId:loc,areaId:'',name:faction});
    }else if(npcs.length){
      const npc=npcs[pickIndex(nextState.seed,nextState.branchId,tick,'npc',npcs.length)];
      entries.push({id:`pulse-${tick}-n`,tick,kind:'NPC_PRESENCE',regionId:region,
        locationId:npc.location,areaId:npc.area,name:npc.name});
    }
  }
  return {version:1,indexHash:LIVING_INDEX_SHA256,lastPulseTick:end*PULSE_INTERVAL,entries:entries.slice(-PULSE_HISTORY)};
}
/** Only surface records relevant to the current player location. NPCs in
 * other authored areas are not assumed to be visible or known to the PC. */
/** @param {PulseState|null|undefined} state */
export function localWorldPulse(state,maxItems=2){
  const pc=state?.actors?.pc_001;
  if(!pc||!Array.isArray(state.worldPulse?.entries))return [];
  const region=regions[pc.locationId];
  return state.worldPulse.entries.filter(e=>{
    if(e.kind==='NPC_PRESENCE')return e.locationId===pc.locationId&&(!e.areaId||e.areaId===pc.areaId);
    return e.kind==='FACTION_PRESENCE'&&e.regionId===region;
  }).slice(-Math.max(0,Math.min(5,maxItems))).map(e=>({...e}));
}
/** @param {Pulse} entry */
export function formatWorldPulse(entry){
  if(entry.kind==='NPC_PRESENCE')return `Local presence: ${safeStr(entry.name)} (${safeStr(entry.locationId)}).`;
  return `Known faction presence in ${safeStr(entry.regionId)}: ${safeStr(entry.name)}.`;
}
export {LIVING_INDEX_SHA256};
