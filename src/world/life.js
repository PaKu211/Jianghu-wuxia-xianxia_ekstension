import {playerAction} from '../ai/reviewed-actions.js';
/** M8.3 bounded role-based simulation, not hidden canon. */
import {AUTHORED_PRESENCE,LIVING_INDEX_SHA256} from './living-index.js';
import {FACTION_AUTHORITY,FACTION_INDEX_SHA256} from './faction-index.js';
import {npcPositionAt,localScheduledNPCs} from './npc-autonomy.js';
import {LOCATION_REGIONS} from './area-rules.js';
import {LIFE_QUEST_LEADS} from './life-quest-index.js';
const npcs=new Map(AUTHORED_PRESENCE.npcs.map(n=>[n[0],n]));
const factions=new Set(FACTION_AUTHORITY.factions.map(n=>n[0]));
/** @type {Map<string,string[]>} */
const members=new Map();
for(const n of npcs.values())if(factions.has(n[4])){const group=members.get(n[4]);if(group)group.push(n[0]);else members.set(n[4],[n[0]]);}
/** @type {Map<string,Set<string>>} */
const regionFactions=new Map();for(const [region,f] of AUTHORED_PRESENCE.factionPresence){const group=regionFactions.get(region);if(group)group.add(f);else regionFactions.set(region,new Set([f]));}
export const LIFE_INTERVAL=8;
const CAP=64,MAX_SCORE=25,MAX_LEADS=16;
/** @typedef {{npc:string,tick:number,epoch:number,goal:string,location:string,area:string}} Observation */
/** @typedef {{quest:string,npc:string,location:string,tick:number}} Lead */
/** @typedef {{score:number,lastTick:number,interactions:number}} LifeContact */
/** @typedef {{version:number,npcIndex:string,factionIndex:string,enabledAt:number,contacts:Record<string,LifeContact>,leads:Lead[],observations:Observation[]}} LifeLedger */
/** @typedef {import('./npc-autonomy.js').NPCState & {actors:Record<string,{locationId:string,areaId?:string}>,worldLife?:LifeLedger,sourceSystems?:{tracked:Record<string,unknown>},socialEvidence?:{contacts?:Record<string,{lastTick:number,approaches:number,lastResponse:string}>}}} LifeState */
/** @typedef {import('../source-systems/gameplay-contracts.js').ActionCommand} ActionCommand */
/** @typedef {{name:string,role:string,faction:string,locationId:string,areaId:string,epoch:number,goal:string,energy:number}} Goal */
/** @type {Readonly<Record<string,readonly string[]>>} */
const leadsIndex=LIFE_QUEST_LEADS;
/** @param {unknown} x */
const rec=x=>x!==null&&typeof x==='object'&&!Array.isArray(x)&&Object.getPrototypeOf(x)===Object.prototype;
/** @param {unknown} x @param {string[]} ks */
const exact=(x,ks)=>rec(x)&&x!==null&&typeof x==='object'&&Object.keys(x).length===ks.length&&ks.every(k=>Object.hasOwn(x,k));
/** @param {unknown} x @param {number} min @param {number} max @returns {x is number} */
const num=(x,min=0,max=Number.MAX_SAFE_INTEGER)=>typeof x==='number'&&Number.isSafeInteger(x)&&x>=min&&x<=max;
/** @param {string} role */
const goals=role=>/Merchant|Trader|Caravan|Alchemist|Craftsman|Blacksmith/.test(role)?['WORK','TRADE','REST']:/Soldier|Guard|Officer|Bandit/.test(role)?['PATROL','TRAIN','REST']:/Disciple|Monk|Martial|Cultivator|Elder/.test(role)?['TRAIN','CULTIVATE','REST']:['DUTY','STUDY','REST'];
/** @param {string} seed @param {string} name @param {number} epoch @param {number} length */
function choice(seed,name,epoch,length){let h=2166136261;const s=`${seed}|${name}|${epoch}`;for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619);return (h>>>0)%length;}
/** @param {string} name @param {number} tick @param {string} seed @returns {Goal|null} */
export function npcGoalAt(name,tick,seed=''){
 const n=npcs.get(name);if(!n||!num(tick))return null;
 const epoch=Math.floor(tick/LIFE_INTERVAL),options=goals(n[1]);
 const phase=(epoch%4+choice(seed,name,0,4))%4;
 // Stateless bounded need cycle: every fourth epoch prioritizes rest. Other
 // epochs choose role work; no fabricated resources or off-map movement.
 const energy=100-phase*25,goal=phase===3?'REST':options[choice(seed,name,epoch,options.length-1)];
 const position=npcPositionAt(name,tick,{seed});if(!position)throw Error('WORLD_LIFE_NPC_INDEX_MISMATCH');
 return {name,role:n[1],faction:n[4],locationId:n[2],areaId:position.areaId,epoch,goal,energy};
}
export const LIFE_COUNTS=Object.freeze({publicNPCs:npcs.size,factions:factions.size,questLeads:Object.keys(LIFE_QUEST_LEADS).length});
/** @param {string} name @param {number} tick @param {string} seed */
export function factionAgendaAt(name,tick,seed=''){
 if(!factions.has(name)||!num(tick))return null;
 /** @type {Record<string,number>} */
 const counts={};for(const npc of members.get(name)??[]){const row=npcGoalAt(npc,tick,seed);if(!row)throw Error('WORLD_LIFE_NPC_INDEX_MISMATCH');const goal=row.goal;counts[goal]=(counts[goal]??0)+1;}
 return {name,memberCount:(members.get(name)??[]).length,counts};
}
/** @param {LifeState} state */
export function assertWorldLife(state){
 const x=state.worldLife;if(x===undefined)return;
 const bad=()=>{throw Error('WORLD_LIFE_INVALID');};
 if(!exact(x,['version','npcIndex','factionIndex','enabledAt','contacts','leads','observations'])||x.version!==1||x.npcIndex!==LIVING_INDEX_SHA256||x.factionIndex!==FACTION_INDEX_SHA256||!num(x.enabledAt,0,state.logicalTick)||!rec(x.contacts)||Object.keys(x.contacts).length>CAP||!Array.isArray(x.leads)||x.leads.length>MAX_LEADS||!Array.isArray(x.observations)||x.observations.length>16)bad();
 for(const [name,row] of Object.entries(x.contacts)){
  if(!npcs.has(name)||!exact(row,['score','lastTick','interactions'])||!num(row.score,1,MAX_SCORE)||!num(row.lastTick,x.enabledAt,state.logicalTick)||!num(row.interactions,1,255)||!Object.hasOwn(state.npcMemory?.contacts??{},name)||row.lastTick!==state.socialEvidence?.contacts?.[name]?.lastTick||row.interactions>(state.socialEvidence?.contacts?.[name]?.approaches??0))bad();
 }
 const seen=new Set();let prev=x.enabledAt;
 for(const row of x.leads){if(!exact(row,['quest','npc','location','tick'])||!Object.hasOwn(LIFE_QUEST_LEADS,row.quest)||leadsIndex[row.quest][0]!==row.npc||leadsIndex[row.quest][1]!==row.location||!num(row.tick,prev,state.logicalTick)||seen.has(row.quest)||!Object.hasOwn(x.contacts,row.npc))bad();seen.add(row.quest);prev=row.tick;}
 prev=x.enabledAt;const observed=new Set();
 for(const row of x.observations){const n=npcGoalAt(row?.npc,row?.tick,state.seed);if(!exact(row,['npc','tick','epoch','goal','location','area'])||!num(row.tick,prev,state.logicalTick)||!n||row.epoch!==n.epoch||row.goal!==n.goal||row.location!==n.locationId||row.area!==n.areaId||!row.area||observed.has(`${row.npc}|${row.epoch}`))bad();observed.add(`${row.npc}|${row.epoch}`);prev=row.tick;}
}
/** @param {LifeState} state @param {ActionCommand} command */
export function previewWorldLife(state,command){if(command.actorId!=='pc_001'||!playerAction(command))throw Error('WORLD_LIFE_PLAYER_REQUIRED');if(Object.keys(command.payload).length)throw Error('WORLD_LIFE_PAYLOAD_INVALID');if(state.worldLife)throw Error('WORLD_LIFE_ALREADY_ENABLED');}
/** @param {LifeState} draft */
export function enableWorldLife(draft){draft.worldLife={version:1,npcIndex:LIVING_INDEX_SHA256,factionIndex:FACTION_INDEX_SHA256,enabledAt:draft.logicalTick,contacts:{},leads:[],observations:[]};return 'Enabled living world simulation for this branch';}
/** @param {LifeState} state @param {string} name */
export function familiarityAt(state,name){const r=state.worldLife?.contacts?.[name];if(!r)return 0;return Math.max(0,r.score-Math.floor((state.logicalTick-r.lastTick)/32));}
/** @param {LifeState} before @param {LifeState} draft @param {ActionCommand} command */
export function advanceWorldLife(before,draft,command){
 if(!before.worldLife||command.kind!=='SOCIAL_APPROACH')return '';
 const {name,topic}=command.payload;const x=draft.worldLife;
 if(typeof name!=='string'||!x)return '';
 const result=draft.socialEvidence?.contacts?.[name]?.lastResponse;
 if(!result||!['ACKNOWLEDGED','WILL_DISCUSS','WILL_CONSIDER','DEFERRED','NOT_IN_ROLE'].includes(result))return '';
 const old=x.contacts[name];if(!old&&Object.keys(x.contacts).length>=CAP)return '';
 const score=Math.min(MAX_SCORE,familiarityAt(before,name)+1);
 x.contacts[name]={score,lastTick:draft.logicalTick,interactions:Math.min(255,(old?.interactions??0)+1)};
 if(topic!=='local_guidance'&&topic!=='greeting')return '';
 if(!['WILL_DISCUSS','ACKNOWLEDGED'].includes(result))return '';
 for(const [quest,[npc,location]] of Object.entries(LIFE_QUEST_LEADS)){
  if(npc!==name||location!==before.actors.pc_001.locationId||!Object.hasOwn(before.sourceSystems?.tracked??{},quest)||x.leads.some(r=>r.quest===quest))continue;
  x.leads.push({quest,npc,location,tick:draft.logicalTick});if(x.leads.length>MAX_LEADS)x.leads.shift();
  return `; local lead witnessed for ${quest} (not quest completion)`;
 }
 return '';
}
/** @param {LifeState} state @param {ActionCommand} command */
export function previewLifeObservation(state,command){
 if(command.actorId!=='pc_001'||!playerAction(command))throw Error('WORLD_LIFE_PLAYER_REQUIRED');
 if(!state.worldLife)throw Error('WORLD_LIFE_NOT_ENABLED');
 const p=command.payload;if(!exact(p,['npc'])||typeof p.npc!=='string')throw Error('WORLD_LIFE_PAYLOAD_INVALID');
 const n=localScheduledNPCs(state,{limit:32}).find(n=>n.name===p.npc);if(!n)throw Error('WORLD_LIFE_NPC_NOT_PRESENT');
 const g=npcGoalAt(n.name,state.logicalTick,state.seed);if(!g)throw Error('WORLD_LIFE_NPC_INDEX_MISMATCH');
 if(state.worldLife.observations.some(r=>r.npc===n.name&&r.epoch===g.epoch))throw Error('WORLD_LIFE_ALREADY_OBSERVED');return g;
}
/** @param {LifeState} draft @param {Goal} g */
export function observeLife(draft,g){const x=draft.worldLife;if(!x)throw Error('WORLD_LIFE_NOT_ENABLED');x.observations.push({npc:g.name,tick:draft.logicalTick,epoch:g.epoch,goal:g.goal,location:g.locationId,area:g.areaId});x.observations=x.observations.slice(-16);return `Observed ${g.name}: ${g.goal} (simulated local activity)`;}
/** @param {LifeState|null|undefined} state @param {{limit?:number}} options */
export function localLife(state,{limit=8}={}){
 if(!state?.worldLife)return null;
 const max=Math.max(0,Math.min(8,Number.isFinite(limit)?Math.floor(limit):8)),pc=state.actors.pc_001;
 const locals=localScheduledNPCs(state,{limit:32}).slice(0,max).map(n=>{const g=npcGoalAt(n.name,state.logicalTick,state.seed);if(!g)throw Error('WORLD_LIFE_NPC_INDEX_MISMATCH');return {...g,familiarity:familiarityAt(state,n.name)};});
 const names=[...new Set([...locals.map(n=>n.faction),...(regionFactions.get(LOCATION_REGIONS[/** @type {keyof typeof LOCATION_REGIONS} */(pc.locationId)])??[])])].filter(n=>factions.has(n)).sort().slice(0,3);
 const leads=state.worldLife.leads.filter(r=>r.location===pc.locationId&&Object.hasOwn(state.sourceSystems?.tracked??{},r.quest)).slice(-3);
 return {epoch:Math.floor(state.logicalTick/LIFE_INTERVAL),locals,observations:state.worldLife.observations.filter(r=>r.location===pc.locationId&&r.area===pc.areaId).slice(-3),factions:names.map(n=>factionAgendaAt(n,state.logicalTick,state.seed)),leads};
}
