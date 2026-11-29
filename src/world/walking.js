import {manualOrReviewedV3} from '../ai/reviewed-actions-v3.js';
/** E3: a slower fare-free alternative along the existing curated hub links.
 * Routes remain local abstractions. No new destinations, entry privileges or
 * historical paid-transit changes are introduced by the walking action.
 */
import {canonical,safeAdd} from '../core/crypto.js';
import {AREA_RULES_SHA256} from './area-rules.js';
import {CURRENT_TRANSIT_LINKS,CURRENT_TRAVEL_HUBS} from './travel.js';
import {exactKeys as exact,integer as int} from './world-contracts.js';
import {isCombatImmobilized} from '../source-systems/combat-effects.js';

export const WALKING_FORMAT='jianghu-public-hub-walk-v1';
export const WALKING_TIME_MULTIPLIER=3;
/** @typedef {{format:string,mapHash:string,trips:number,totalTicks:number,last:{from:string,to:string,departureTick:number,arrivalTick:number}}} WalkingLedger */
/** @typedef {import('./transit-contracts.js').TravelState & {actors:Record<string,import('../core/event-contracts.js').ActorState>,worldWalking?:WalkingLedger,sourceCombat?:import('../source-systems/combat-effects.js').CombatLedger}} WalkingState */
/** @typedef {{from:string,to:string,ticks:number,departureTick:number,arrivalTick:number}} WalkingGate */
/** @param {unknown} from @param {unknown} to */
const link=(from,to)=>CURRENT_TRANSIT_LINKS.find(([a,b])=>(a===from&&b===to)||(b===from&&a===to));
/** @param {string} code @returns {never} */
function fail(code){throw Error(code);}
/** @param {import('./transit-contracts.js').TravelState} state */
export function assertWalking(state){
 const w=state.worldWalking;if(w===undefined)return;
 const row=link(w?.last?.from,w?.last?.to),t=state.worldTravel;
 if(!exact(w,['format','mapHash','trips','totalTicks','last'])||w.format!==WALKING_FORMAT||w.mapHash!==AREA_RULES_SHA256||
  state.worldMapHash!==AREA_RULES_SHA256||state.rulesetId!=='murim-starter'||!int(w.trips,1,state.revision)||!int(w.totalTicks,1)||
  !exact(w.last,['from','to','departureTick','arrivalTick'])||!row||!int(w.last.departureTick)||
  !int(w.last.arrivalTick,1,state.logicalTick)||w.last.arrivalTick-w.last.departureTick!==row[2]*WALKING_TIME_MULTIPLIER||
  w.totalTicks<row[2]*WALKING_TIME_MULTIPLIER||w.totalTicks/w.trips<12||w.totalTicks/w.trips>48||
  (w.trips===1&&w.totalTicks!==row[2]*WALKING_TIME_MULTIPLIER))fail('WALKING_STATE_INVALID');
 // Paid travel and walking have independent bounded receipts. The most recent
 // completed journey determines current location; area movement remains free.
 const paidLater=t&&int(t.last?.arrivalTick)&&t.last.arrivalTick>w.last.arrivalTick;
 const expedition=state.exploration?.lastTrip;
 const exploredLater=expedition&&int(expedition.arrivalTick)&&expedition.arrivalTick>w.last.arrivalTick;
 const world=state.worldExploration?.lastTrip,worldLater=world&&int(world.arrivalTick)&&world.arrivalTick>w.last.arrivalTick;
 if(expedition&&expedition.arrivalTick===w.last.arrivalTick)fail('WALKING_STATE_INVALID');
 if(world&&world.arrivalTick===w.last.arrivalTick)fail('WALKING_STATE_INVALID');
 if(!paidLater&&!exploredLater&&!worldLater&&w.last.to!==state.actors.pc_001.locationId)fail('WALKING_STATE_INVALID');
 if(t&&t.last.arrivalTick===w.last.arrivalTick)fail('WALKING_STATE_INVALID');
}
/** @param {WalkingState} state @param {import('./world-contracts.js').WorldCommand} command @returns {WalkingGate} */
export function previewWalking(state,command){
 if(command.kind!=='WALK_LOCATION')fail('WALKING_COMMAND_UNKNOWN');
 if(command.actorId!=='pc_001'||!manualOrReviewedV3(command))fail('WALKING_REQUIRES_PLAYER');
 if(!exact(command.payload,['toLocation'])||typeof command.payload.toLocation!=='string')fail('WALKING_PAYLOAD_INVALID');
 if(state.rulesetId!=='murim-starter'||state.worldMapHash!==AREA_RULES_SHA256)fail('WALKING_RULESET_UNSUPPORTED');
 assertWalking(state);
 const pc=state.actors.pc_001,from=pc?.locationId,to=command.payload.toLocation,row=link(from,to);
 if(!pc?.alive||pc.hp===0)fail('ACTOR_INCAPACITATED');
 if(!row)fail('WALKING_LINK_NOT_SUPPORTED');
 if(pc.areaId!==CURRENT_TRAVEL_HUBS[from])fail('WALKING_DEPARTURE_AREA_REQUIRED');
 if(isCombatImmobilized(state,'pc_001'))fail('COMBAT_IMMOBILIZED');
 const ticks=row[2]*WALKING_TIME_MULTIPLIER;
 return {from,to,ticks,departureTick:state.logicalTick,arrivalTick:safeAdd(state.logicalTick,ticks)};
}
/** @param {WalkingState} draft @param {WalkingGate} gate */
export function applyWalking(draft,gate){
 const checked=previewWalking(draft,{actorId:'pc_001',origin:'manual-ui',kind:'WALK_LOCATION',payload:{toLocation:gate.to}});
 if(canonical(gate)!==canonical(checked))fail('WALKING_GATE_INVALID');
 const old=draft.worldWalking,next={format:WALKING_FORMAT,mapHash:AREA_RULES_SHA256,trips:safeAdd(old?.trips??0,1),
  totalTicks:safeAdd(old?.totalTicks??0,checked.ticks),last:{from:checked.from,to:checked.to,departureTick:checked.departureTick,arrivalTick:checked.arrivalTick}};
 const pc=draft.actors.pc_001;pc.locationId=checked.to;pc.areaId=CURRENT_TRAVEL_HUBS[checked.to];
 draft.logicalTick=checked.arrivalTick;draft.worldWalking=next;
 return `Walked from ${checked.from} to ${checked.to}: ${checked.ticks} ticks, no fare or Qi cost; existing local hub route`;
}
/** @param {WalkingState|null|undefined} state */
export function walkingOptions(state){
 if(!state)return [];const pc=state.actors?.pc_001;
 if(!pc||state.rulesetId!=='murim-starter'||state.worldMapHash!==AREA_RULES_SHA256||!Object.hasOwn(CURRENT_TRAVEL_HUBS,pc.locationId))return [];
 return CURRENT_TRANSIT_LINKS.filter(([a,b])=>a===pc.locationId||b===pc.locationId).map(([a,b,ticks])=>{
  const toLocation=a===pc.locationId?b:a;let reason='';
  try{previewWalking(state,{actorId:'pc_001',origin:'manual-ui',kind:'WALK_LOCATION',payload:{toLocation}});}catch(e){reason=e instanceof Error?e.message:'WALKING_UNAVAILABLE';}
  return {toLocation,ticks:ticks*WALKING_TIME_MULTIPLIER,fare:0,departureArea:CURRENT_TRAVEL_HUBS[pc.locationId],ready:!reason,reason};
 });
}
