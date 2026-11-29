/** Reviewed bounded expedition phases, not execution of authored narrative scripts.
 * All numeric costs, deadlines and safe destinations are engine balancing.
 * No invented chamber nodes, rewards, faction changes or private story text. */
import {REALMS} from '../core/realms.js';
import {safeAdd} from '../core/crypto.js';
import {exactKeys as exact,integer as int} from './world-contracts.js';
import {WORLD_EXPEDITION_LINKS} from './world-expedition-network.js';
import {abilityMovementBlocked} from '../source-systems/ability-catalog.js';
import {RESOLUTION_EXPEDITION_HASH,RESOLUTION_FIELD_HASH,RESOLUTION_EXPEDITIONS} from './quest-resolution-catalog.js';
export const PERMAFROST_QUEST='Delve - Permafrost Ruins';
export const EXPEDITION_KINDS=Object.freeze(['QUEST_EXPEDITION_OPEN','QUEST_EXPEDITION_PRESS','QUEST_EXPEDITION_ABANDON']);
/** @typedef {'careful'|'bold'} Approach */
/** @typedef {'escaped'|'early-exit'|'unsafe-exit'|'expired'|'defeated'|'abandoned'} Outcome */
/** @typedef {{kind:'QUEST_EXPEDITION_OPEN'|'QUEST_EXPEDITION_ABANDON',payload:{questId:string}}|{kind:'QUEST_EXPEDITION_PRESS',payload:{questId:string,approach:Approach}}} ExpeditionAction */
/** @typedef {{questId:string,location:string,objectives:readonly [string,string,string],events:readonly [string,string,string],safe:readonly string[],openTicks:number,openHp:number,outerLimit:number,deepLimit:number,approaches:Readonly<Record<Approach,{ticks:number,hp:number}>>}} ExpeditionRule */
/** @type {Readonly<ExpeditionRule>} */
const permafrost=Object.freeze({questId:PERMAFROST_QUEST,location:'Permafrost Ruins',objectives:/** @type {const} */(['explore_the_ruins','press_the_deep','flee_the_thaw']),events:/** @type {const} */(['nq_delve_permafrost_exploration','nq_delve_permafrost_thaw','nq_delve_permafrost_escape']),safe:Object.freeze(['Grain Market Town','Spirit Herb Market']),openTicks:8,openHp:2,outerLimit:160,deepLimit:96,approaches:Object.freeze({careful:Object.freeze({ticks:16,hp:3}),bold:Object.freeze({ticks:8,hp:9})})});
Object.freeze(permafrost.objectives);Object.freeze(permafrost.events);
const sourceRule=RESOLUTION_EXPEDITIONS.find(r=>r.id===permafrost.questId);
if(!sourceRule||sourceRule.objectives.length!==permafrost.objectives.length||sourceRule.objectives.some((o,i)=>o.id!==permafrost.objectives[i]||o.eventId!==permafrost.events[i]))throw Error('QUEST_EXPEDITION_SOURCE_CHAIN_DRIFT');
/** @type {ReadonlyMap<string,Readonly<ExpeditionRule>>} */
export const EXPEDITION_RULES=new Map([[PERMAFROST_QUEST,permafrost]]);
/** @typedef {{revision:number,tick:number,fromTick:number,realm:string,hpBefore:number,hpCost:number,eventId:string}} PhaseReceipt */
/** @typedef {{revision:number,tick:number,fromTick:number,from:string,to:string,travel:boolean,cause:'press'|'abandon'|'elapsed',approach:Approach|null,combatProtected:boolean,realm:string,hpBefore:number,hpCost:number,alive:boolean,outcome:Outcome,eventId:string|null}} TerminalReceipt */
/** @typedef {{policy:'bounded-expedition-v1',opening:PhaseReceipt,deep:(PhaseReceipt & {approach:Approach})|null,terminal:TerminalReceipt|null}} ExpeditionReceipt */
/** @typedef {import('./quest-resolution.js').ResolutionRow} ResolutionRow */
/** @typedef {import('./quest-resolution.js').ResolutionState} ResolutionState */
/** @typedef {import('../core/event-contracts.js').GameCommand} Command */
/** @param {unknown} value @returns {value is Approach} */
const isApproach=value=>value==='careful'||value==='bold';
/** @param {string} realm */
const resistant=realm=>REALMS.indexOf(realm)>=REALMS.indexOf('Nascent Soul');
/** @param {string} realm @param {number} hp @param {number} cost */
const harm=(realm,hp,cost)=>resistant(realm)?0:Math.min(hp,cost);
/** @param {string} from @param {string} to */
const link=(from,to)=>WORLD_EXPEDITION_LINKS.find(x=>x.from===from&&x.to===to||x.to===from&&x.from===to);
for(const d of EXPEDITION_RULES.values())if(d.safe.some(to=>!link(d.location,to)))throw Error('QUEST_EXPEDITION_ROUTE_DRIFT');
/** @param {ResolutionState} s @param {string} id */
const record=(s,id)=>s.questResolution?.records.find(r=>r.questId===id);
/** @param {ResolutionState} s @param {string} id */
const prepared=(s,id)=>s.triggerQuests?.records.find(r=>r.questId===id&&r.status==='prepared')?.closed;
/** @param {ExpeditionRule} d @param {ExpeditionReceipt} x */
const deadline=(d,x)=>x.deep?safeAdd(x.deep.tick,Math.min(d.deepLimit,x.opening.tick+d.outerLimit-x.deep.tick)):safeAdd(x.opening.tick,d.outerLimit);
/** Charge only time inside the active site; no legacy travel hazard. Bound by deadline,
 * and use clock crossings so splitting a wait cannot reduce exposure.
 * @param {ExpeditionRule} d @param {ExpeditionReceipt} x @param {number} start @param {number} end */
function exposure(d,x,start,end){const anchor=x.deep?.tick??x.opening.tick,limit=deadline(d,x);return Math.max(0,Math.floor((Math.min(end,limit)-anchor)/8)-Math.floor((Math.min(start,limit)-anchor)/8))*(x.deep?2:1);}
/** @param {ResolutionState} s @param {Command} c */
export function previewExpedition(s,c){
 if(!EXPEDITION_KINDS.includes(c.kind)||c.actorId!=='pc_001'||c.origin!=='manual-ui'||Object.hasOwn(c,'gmSchema'))throw Error('QUEST_EXPEDITION_PLAYER_REQUIRED');
 const p=s.actors.pc_001,id=c.payload.questId,d=typeof id==='string'?EXPEDITION_RULES.get(id):null;
 if(!d||!s.triggerQuests?.expeditions||!prepared(s,d.questId))throw Error('QUEST_EXPEDITION_PREPARATION_REQUIRED');
 if(!exact(c.payload,c.kind==='QUEST_EXPEDITION_PRESS'?['questId','approach']:['questId']))throw Error('QUEST_EXPEDITION_PAYLOAD_INVALID');
 const r=record(s,d.questId),x=r?.expedition;
 if(!p.alive||p.locationId!==d.location||p.areaId!==undefined||s.npcCombat?.active||s.sourceCombat?.bind||s.rpgProgression?.seclusion||abilityMovementBlocked(s,'pc_001'))throw Error('QUEST_EXPEDITION_SITE_OR_SCENE_REQUIRED');
 if(c.kind==='QUEST_EXPEDITION_OPEN'){
  if(r||p.hp<=harm(p.realmId,p.hp,d.openHp))throw Error('QUEST_EXPEDITION_OPEN_INVALID');
  safeAdd(safeAdd(s.logicalTick,d.openTicks),d.outerLimit);return;
 }
 if(!x||x.terminal)throw Error('QUEST_EXPEDITION_NOT_ACTIVE');
 if(c.kind==='QUEST_EXPEDITION_ABANDON')return;
 if(x.deep||!isApproach(c.payload.approach))throw Error('QUEST_EXPEDITION_PRESS_INVALID');
 safeAdd(s.logicalTick,d.approaches[c.payload.approach].ticks);
}
/** @param {ResolutionState} s @param {number} cost */
function injure(s,cost){const p=s.actors.pc_001;p.hp-=cost;p.alive=p.hp>0;}
/** @param {ResolutionState} s @param {Command} c */
export function applyExpedition(s,c){
 previewExpedition(s,c);const id=/** @type {string} */(c.payload.questId),d=/** @type {ExpeditionRule} */(EXPEDITION_RULES.get(id)),p=s.actors.pc_001;
 const at=()=>({revision:safeAdd(s.revision,1),tick:s.logicalTick});
 const r=record(s,id),x=r?.expedition;
 if(c.kind==='QUEST_EXPEDITION_ABANDON'){
  if(!x)throw Error('QUEST_EXPEDITION_NOT_ACTIVE');x.terminal={...at(),fromTick:s.logicalTick,from:d.location,to:d.location,travel:false,cause:'abandon',approach:null,combatProtected:false,realm:p.realmId,hpBefore:p.hp,hpCost:0,alive:p.alive,outcome:'abandoned',eventId:null};return 'Expedition abandoned; no escape event or reward.';
 }
 const opening=c.kind==='QUEST_EXPEDITION_OPEN',approach=/** @type {Approach} */(c.payload.approach),terms=opening?{ticks:d.openTicks,hp:d.openHp}:d.approaches[approach];
 const fromTick=s.logicalTick,hpBefore=p.hp,hpCost=harm(p.realmId,p.hp,terms.hp);s.logicalTick=safeAdd(fromTick,terms.ticks);injure(s,hpCost);
 const phase={...at(),fromTick,realm:p.realmId,hpBefore,hpCost,eventId:d.events[opening?0:1]};
 if(opening){const l=s.questResolution??(s.questResolution={version:1,catalogHash:RESOLUTION_EXPEDITION_HASH,records:[]});if(l.catalogHash!==RESOLUTION_FIELD_HASH)l.catalogHash=RESOLUTION_EXPEDITION_HASH;l.records.push({questId:id,objectives:[{...at(),objectiveId:d.objectives[0],kind:'expedition-phase'}],trial:null,expedition:{policy:'bounded-expedition-v1',opening:phase,deep:null,terminal:null}});return `Explored outer ruins; ${terms.ticks} ticks, ${hpCost} cold HP. Deeper entry optional; expedition clock started.`;}
 if(!r||!x)throw Error('QUEST_EXPEDITION_NOT_ACTIVE');
 // A failed push does not resolve the second source event. The terminal receipt
 // records the actual attempted action and its cost, even when it crosses the deadline.
 if(!p.alive||s.logicalTick>deadline(d,x)){x.terminal={...at(),fromTick,from:d.location,to:d.location,travel:false,cause:'press',approach,combatProtected:false,realm:p.realmId,hpBefore,hpCost,alive:p.alive,outcome:p.alive?'expired':'defeated',eventId:null};return `Deeper attempt failed; ${hpCost} cold HP. No thaw or escape completion.`;}
 x.deep={...phase,approach};r.objectives.push({...at(),objectiveId:d.objectives[1],kind:'expedition-phase'});
 return `Pressed deeper (${approach}); ${terms.ticks} ticks, ${hpCost} cold HP. Thaw pressure rising; reach a safe settlement before t${deadline(d,x)}.`;
}
/** After ordinary actions, record terminal outcomes only from actual transitions.
 * @param {ResolutionState} before @param {ResolutionState} s @param {Command} c */
export function advanceQuestExpeditions(before,s,c){
 const notes=[];
 for(const r of s.questResolution?.records??[]){const x=r.expedition,d=EXPEDITION_RULES.get(r.questId),old=record(before,r.questId)?.expedition;if(!d||!x||!old||old.terminal||x.terminal)continue;
  const p=s.actors.pc_001,prior=before.actors.pc_001,at={revision:safeAdd(s.revision,1),tick:s.logicalTick};
  const world=/** @type {import('./world-exploration.js').WorldExplorationLedger|undefined} */(s.worldExploration);
  const left=p.locationId!==d.location,travel=left&&c.kind==='WORLD_EXPEDITION_TRAVEL'&&world?.lastTrip?.revision===at.revision&&world.lastTrip.from===d.location&&world.lastTrip.to===p.locationId&&world.lastTrip.departureTick===before.logicalTick&&world.lastTrip.arrivalTick===s.logicalTick;
  const own=EXPEDITION_KINDS.includes(c.kind)&&c.payload.questId===r.questId;
  const hpBefore=p.hp,hpCost=own?0:harm(prior.realmId,p.hp,exposure(d,old,before.logicalTick,s.logicalTick));
  // Do not invalidate an ongoing NPC combat by killing the participant outside
  // its reducer. Cold can weaken to one HP; a real combat defeat still terminates.
  const combatProtected=!!s.npcCombat?.active;
  const loss=combatProtected?Math.min(hpCost,Math.max(0,p.hp-1)):hpCost;injure(s,loss);
  /** @type {Outcome|null} */let outcome=!p.alive?'defeated':s.logicalTick>deadline(d,x)?'expired':left?(!x.deep?'early-exit':travel&&d.safe.includes(p.locationId)?'escaped':'unsafe-exit'):null;
  if(outcome){x.terminal={...at,fromTick:before.logicalTick,from:prior.locationId,to:p.locationId,travel,cause:'elapsed',approach:null,combatProtected,realm:prior.realmId,hpBefore,hpCost:loss,alive:p.alive,outcome,eventId:outcome==='escaped'?d.events[2]:null};if(outcome==='escaped')r.objectives.push({...at,objectiveId:d.objectives[2],kind:'expedition-phase'});notes.push(`Expedition ${outcome}${outcome==='escaped'?'; escape event completed, quest complete (no automatic reward)':''}`);}
  if(loss)notes.push(`Expedition cold strain: ${loss} HP`);
 }
 return notes.length?'; '+notes.join('; '):'';
}
/** @param {ResolutionState} s @param {ResolutionRow} r @param {{revision:number,tick:number}} prep */
export function assertExpedition(s,r,prep){
 const d=EXPEDITION_RULES.get(r.questId),x=r.expedition;
 const bad=()=>{throw Error('QUEST_EXPEDITION_STATE_INVALID');};
 if(!d){if(Object.hasOwn(r,'expedition'))bad();return;}
 if(!x){if(Object.hasOwn(r,'expedition')||r.objectives.some(o=>o.kind!=='player-attested'))bad();return;}
 if(!s.triggerQuests?.expeditions||s.questResolution?.catalogHash!==RESOLUTION_EXPEDITION_HASH&&s.questResolution?.catalogHash!==RESOLUTION_FIELD_HASH||!exact(x,['policy','opening','deep','terminal'])||x.policy!=='bounded-expedition-v1'||r.trial!==null||r.mineral||r.seal)bad();
 /** @param {PhaseReceipt} e @param {{revision:number,tick:number}} prev @param {number} i @param {number} ticks @param {number} hp @param {boolean} deep */
 const phase=(e,prev,i,ticks,hp,deep)=>{if(!exact(e,['revision','tick','fromTick','realm','hpBefore','hpCost','eventId',...(deep?['approach']:[])])||!int(e.revision,prev.revision+1,s.revision)||!int(e.fromTick,prev.tick,s.logicalTick)||!int(e.tick,e.fromTick,s.logicalTick)||e.tick-e.fromTick!==ticks||!REALMS.includes(e.realm)||!int(e.hpBefore,1)||e.hpCost!==harm(e.realm,e.hpBefore,hp)||e.hpBefore<=e.hpCost||e.eventId!==d.events[i]||r.objectives[i]?.kind!=='expedition-phase'||r.objectives[i]?.revision!==e.revision||r.objectives[i]?.tick!==e.tick)bad();};
 phase(x.opening,prep,0,d.openTicks,d.openHp,false);if(x.opening.tick>Number.MAX_SAFE_INTEGER-d.outerLimit)bad();
 if(x.deep){if(!isApproach(x.deep.approach))bad();const t=d.approaches[x.deep.approach];phase(x.deep,x.opening,1,t.ticks,t.hp,true);if(x.deep.tick>x.opening.tick+d.outerLimit)bad();}
 const t=x.terminal,prev=x.deep??x.opening;
 if(t){if(!exact(t,['revision','tick','fromTick','from','to','travel','cause','approach','combatProtected','realm','hpBefore','hpCost','alive','outcome','eventId'])||!int(t.revision,prev.revision+1,s.revision)||!int(t.fromTick,prev.tick,s.logicalTick)||!int(t.tick,t.fromTick,s.logicalTick)||t.from!==d.location||typeof t.to!=='string'||typeof t.travel!=='boolean'||!REALMS.includes(t.realm)||!int(t.hpBefore)||!int(t.hpCost,0,t.hpBefore)||t.alive!==(t.hpBefore>t.hpCost)||!['escaped','early-exit','unsafe-exit','expired','defeated','abandoned'].includes(t.outcome))bad();
  if(typeof t.combatProtected!=='boolean'||!['press','abandon','elapsed'].includes(t.cause))bad();
  if(t.cause==='press'){
   if(x.deep||!isApproach(t.approach)||t.travel||t.combatProtected||t.to!==d.location||!['defeated','expired'].includes(t.outcome))bad();
   if(!isApproach(t.approach))bad();else{const terms=d.approaches[t.approach];if(t.tick-t.fromTick!==terms.ticks||t.hpBefore<1||t.hpCost!==harm(t.realm,t.hpBefore,terms.hp))bad();}
  }else if(t.cause==='abandon'){
   if(t.approach!==null||t.travel||t.combatProtected||t.outcome!=='abandoned')bad();
  }else{
   const raw=harm(t.realm,t.hpBefore,exposure(d,x,t.fromTick,t.tick)),cost=t.combatProtected?Math.min(raw,Math.max(0,t.hpBefore-1)):raw;
   if(t.approach!==null||t.outcome==='abandoned'||t.hpCost!==cost||t.combatProtected&&!t.alive)bad();
  }
  if(t.travel){const world=/** @type {import('./world-exploration.js').WorldExplorationLedger|undefined} */(s.worldExploration),route=link(t.from,t.to);if(!route||route.ticks!==t.tick-t.fromTick||!world?.visited[t.to]||world.visited[t.to].lastTick<t.tick)bad();if(world?.lastTrip?.revision===t.revision&&(world.lastTrip.from!==t.from||world.lastTrip.to!==t.to||world.lastTrip.departureTick!==t.fromTick||world.lastTrip.arrivalTick!==t.tick))bad();}
  if(t.outcome==='escaped'){if(t.cause!=='elapsed'||!x.deep||!t.travel||!t.alive||!d.safe.includes(t.to)||t.tick>deadline(d,x)||t.eventId!==d.events[2]||r.objectives[2]?.kind!=='expedition-phase'||r.objectives[2]?.tick!==t.tick||r.objectives[2]?.revision!==t.revision)bad();}
  else if(t.eventId!==null||t.outcome==='defeated'&&t.alive||t.outcome==='expired'&&(!t.alive||t.tick<=deadline(d,x))||t.outcome==='early-exit'&&(!!x.deep||t.to===d.location||!t.alive||t.tick>deadline(d,x))||t.outcome==='unsafe-exit'&&(!x.deep||t.to===d.location||!t.alive||t.tick>deadline(d,x)||t.travel&&d.safe.includes(t.to))||t.outcome==='abandoned'&&(t.from!==t.to||t.tick!==t.fromTick||t.hpCost!==0||!t.alive))bad();
 }else if(!s.actors.pc_001.alive||s.actors.pc_001.locationId!==d.location||s.logicalTick>deadline(d,x))bad();
 if(r.objectives.length!==(1+(x.deep?1:0)+(t?.outcome==='escaped'?1:0)))bad();
}
/** @param {ResolutionState} s @param {string} id */
export function expeditionQuestView(s,id){const d=EXPEDITION_RULES.get(id);if(!d||!prepared(s,id))return null;const r=record(s,id),x=r?.expedition;return {phase:x?.terminal?.outcome??(x?.deep?'deep':x?'outer':r?'story-only':'available'),local:s.actors.pc_001.locationId===d.location,deadline:x&&!x.terminal?deadline(d,x):null,remaining:x&&!x.terminal?Math.max(0,deadline(d,x)-s.logicalTick):null,resistant:resistant(s.actors.pc_001.realmId),safe:d.safe,completed:x?.terminal?.outcome==='escaped',events:x?[x.opening.eventId,...(x.deep?[x.deep.eventId]:[]),...(x.terminal?.eventId?[x.terminal.eventId]:[])]:[]};}
