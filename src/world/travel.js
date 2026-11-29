/** M9.2 local public-hub transit policy. Authored locations/entry areas, but
 * links, fares and journey ticks are explicit Jianghu abstractions, NOT canon roads. */
import {AREA_PATHS,AREA_RULES_SHA256} from './area-rules.js';
import {canonical,safeAdd} from '../core/crypto.js';
import {playerAction} from '../ai/reviewed-actions.js';
import {assertWalking} from './walking.js';
export const TRAVEL_FORMAT='jianghu-public-hub-transit-v1';
/** @type {Readonly<Record<string,string>>} */
export const TRAVEL_HUBS=Object.freeze({
 'Amber Brew Village':'Market Square','Spirit Herb Market':'Main Market',
 'Verdant Exchange':'Harvest Market','Heavenly Market City':'Main Bazaar',
 'Cloud Bridge Pavilion':'Main Hall',"Wayfarer's Rest Inn":'Common Room','Lantern Night Market':'Food Row'
});
/** @type {Record<string,Record<string,string[]>>} */
const areas=AREA_PATHS;
for(const [loc,area] of Object.entries(TRAVEL_HUBS))if(!Object.hasOwn(areas,loc)||!Object.hasOwn(areas[loc],area))throw Error('TRAVEL_HUB_MAPPING_DRIFT');
/** @type {readonly import('./transit-contracts.js').TransitLink[]} */
export const TRANSIT_LINKS=Object.freeze(/** @type {[string,string,number,number][]} */ ([
 ['Amber Brew Village','Spirit Herb Market',12,10],
 ['Amber Brew Village','Verdant Exchange',8,5],
 ['Spirit Herb Market','Heavenly Market City',16,15],
 ['Spirit Herb Market','Cloud Bridge Pavilion',8,5],
 ['Cloud Bridge Pavilion',"Wayfarer's Rest Inn",12,10],
 ['Heavenly Market City','Lantern Night Market',4,2],
 ['Heavenly Market City',"Wayfarer's Rest Inn",12,10]
]).map(r=>Object.freeze(r)));
import {exactKeys as exact,integer as int} from './world-contracts.js';
/** E1: curated civilian connections. Names and arrival areas are authored;
 * links/time/fare are local policy, not inferred roads or unrestricted access. */
export const EXPANSION_HUBS=Object.freeze({
 'Hot Spring Pass':'Pass Road','Spirit Beast Sanctuary':'Beast Meadow',
 'Black Anvil Roadhouse':'Tavern Room','Celestial Pill Tower':'Auction Hall',
 'Moonveil Teahouse':'Main Hall','Spice Quarter':'Tea Square',
 'Spirit Grain Farm':'Main Field','The Inkwell':'Shop Floor','Jade Throne City':'Grain Market'
});
/** @type {Readonly<Record<string,string>>} */
export const CURRENT_TRAVEL_HUBS=Object.freeze({...TRAVEL_HUBS,...EXPANSION_HUBS});
/** @type {readonly import('./transit-contracts.js').TransitLink[]} */
export const EXPANSION_LINKS=Object.freeze(/** @type {[string,string,number,number][]} */ ([
 ['Verdant Exchange','Hot Spring Pass',8,5],
 ['Hot Spring Pass','Spirit Beast Sanctuary',8,5],
 ["Wayfarer's Rest Inn",'Black Anvil Roadhouse',8,5],
 ['Spirit Herb Market','Celestial Pill Tower',8,5],
 ['Cloud Bridge Pavilion','Moonveil Teahouse',8,5],
 ['Heavenly Market City','Spice Quarter',4,2],
 ["Wayfarer's Rest Inn",'Spirit Grain Farm',8,5],
 ['Heavenly Market City','The Inkwell',4,2],
 ['Spice Quarter','Jade Throne City',16,15],
 ['Moonveil Teahouse','Spice Quarter',8,5],
 ['Spirit Grain Farm','Jade Throne City',12,10]
]).map(r=>Object.freeze(r)));
export const CURRENT_TRANSIT_LINKS=Object.freeze([...TRANSIT_LINKS,...EXPANSION_LINKS]);
for(const [loc,area] of Object.entries(EXPANSION_HUBS))if(!Object.hasOwn(areas,loc)||!Object.hasOwn(areas[loc],area))throw Error('TRAVEL_EXPANSION_MAPPING_DRIFT');
const pairKeys=new Set();
for(const [a,b,t,f] of CURRENT_TRANSIT_LINKS){const key=JSON.stringify([a,b].sort());if(a===b||!Object.hasOwn(CURRENT_TRAVEL_HUBS,a)||!Object.hasOwn(CURRENT_TRAVEL_HUBS,b)||!Number.isSafeInteger(t)||t<1||t>1000||!Number.isSafeInteger(f)||f<2||f>15||pairKeys.has(key))throw Error('TRAVEL_EXPANSION_LINK_DRIFT');pairKeys.add(key);}
/** @param {unknown} from @param {unknown} to */
const link=(from,to)=>CURRENT_TRANSIT_LINKS.find(([a,b])=>(a===from&&b===to)||(b===from&&a===to));
/** @param {import('./transit-contracts.js').TravelState|null|undefined} state */
export function travelOptions(state){
 if(!state)return [];const pc=state.actors?.pc_001;if(!pc?.alive||state.rulesetId!=='murim-starter'||state.worldMapHash!==AREA_RULES_SHA256||!Object.hasOwn(CURRENT_TRAVEL_HUBS,pc.locationId))return [];
 return CURRENT_TRANSIT_LINKS.filter(r=>r[0]===pc.locationId||r[1]===pc.locationId).map(([a,b,ticks,fare])=>({toLocation:a===pc.locationId?b:a,ticks,fare,departureArea:CURRENT_TRAVEL_HUBS[pc.locationId],ready:pc.areaId===CURRENT_TRAVEL_HUBS[pc.locationId]&&(state.wallets.pc_001.spirit_stones??0)>=fare}));
}
/** @param {import('./transit-contracts.js').TravelState} state @param {import('./transit-contracts.js').WorldCommand} command @returns {import('./transit-contracts.js').TravelGate} */
export function previewTravel(state,command){
 if(command.actorId!=='pc_001'||!playerAction(command))throw Error('TRAVEL_REQUIRES_PLAYER');
 if(!exact(command.payload,['toLocation'])||typeof command.payload.toLocation!=='string')throw Error('TRAVEL_PAYLOAD_INVALID');
 if(state.rulesetId!=='murim-starter'||state.worldMapHash!==AREA_RULES_SHA256)throw Error('TRAVEL_RULESET_UNSUPPORTED');
 const pc=state.actors.pc_001,from=pc.locationId,to=command.payload.toLocation,row=link(from,to);
 if(!row)throw Error('TRAVEL_LINK_NOT_SUPPORTED');
 if(pc.areaId!==CURRENT_TRAVEL_HUBS[from])throw Error('TRAVEL_DEPARTURE_AREA_REQUIRED');
 const [, ,ticks,fare]=row;if(!int(state.wallets?.pc_001?.spirit_stones)||state.wallets.pc_001.spirit_stones<fare)throw Error('TRAVEL_FUNDS_INSUFFICIENT');
 return {from,to,ticks,fare,arrivalTick:safeAdd(state.logicalTick,ticks)};
}
/** @param {import('./transit-contracts.js').TravelState} draft @param {import('./transit-contracts.js').TravelGate} gate */
export function applyTravel(draft,gate){
 const verified=previewTravel(draft,{actorId:'pc_001',origin:'manual-ui',payload:{toLocation:gate.to}});
 if(canonical(gate)!==canonical(verified)||!draft.actors.pc_001.alive)throw Error('TRAVEL_GATE_INVALID');
 const old=draft.worldTravel;
 const ledger={format:TRAVEL_FORMAT,mapHash:AREA_RULES_SHA256,trips:safeAdd(old?.trips??0,1),totalFare:safeAdd(old?.totalFare??0,verified.fare),last:{from:verified.from,to:verified.to,arrivalTick:verified.arrivalTick}};
 const pc=draft.actors.pc_001;pc.locationId=verified.to;pc.areaId=CURRENT_TRAVEL_HUBS[verified.to];draft.logicalTick=verified.arrivalTick;draft.wallets.pc_001.spirit_stones-=verified.fare;
 draft.worldTravel=ledger;
 return `Traveled from ${gate.from} to ${gate.to}, ${gate.ticks} ticks / ${gate.fare} Spirit Stones (local transit abstraction, not canon road)`;
}
/** @param {import('./transit-contracts.js').TravelState} state */
export function assertTravel(state){
 const t=state.worldTravel;if(t===undefined)return;const row=link(t?.last?.from,t?.last?.to);
 if(state.worldWalking)assertWalking(state);
 const expedition=state.exploration?.lastTrip;
 const exploredLater=expedition&&expedition.arrivalTick>t?.last?.arrivalTick&&expedition.to===state.actors.pc_001.locationId;
 if(expedition&&expedition.arrivalTick===t?.last?.arrivalTick)throw Error('TRAVEL_STATE_INVALID');
 const world=state.worldExploration?.lastTrip,worldLater=world&&world.arrivalTick>t?.last?.arrivalTick&&world.to===state.actors.pc_001.locationId;
 if(world&&world.arrivalTick===t?.last?.arrivalTick)throw Error('TRAVEL_STATE_INVALID');
 const walkedLater=state.worldWalking&&state.worldWalking.last.arrivalTick>t?.last?.arrivalTick&&state.worldWalking.last.to===state.actors.pc_001.locationId;
 if(!exact(t,['format','mapHash','trips','totalFare','last'])||t.format!==TRAVEL_FORMAT||t.mapHash!==AREA_RULES_SHA256||state.worldMapHash!==AREA_RULES_SHA256||state.rulesetId!=='murim-starter'||!int(t.trips,1,state.revision)||!int(t.totalFare,1)||t.totalFare/t.trips<2||t.totalFare/t.trips>15||!exact(t.last,['from','to','arrivalTick'])||!row||!int(t.last.arrivalTick,row[2],state.logicalTick)||(t.last.to!==state.actors.pc_001.locationId&&!walkedLater&&!exploredLater&&!worldLater)||t.totalFare<row[3]||(t.trips===1&&t.totalFare!==row[3]))throw Error('TRAVEL_STATE_INVALID');
}

/** Read-only minimum-tick itinerary over the curated graph. Fare breaks tick ties.
 * Never dispatches or bypasses departure/funds checks; equal scores keep first authored order.
 * @param {unknown} from @param {unknown} to */
export function planTransitJourney(from,to){
 if(typeof from!=='string'||typeof to!=='string'||!Object.hasOwn(CURRENT_TRAVEL_HUBS,from)||!Object.hasOwn(CURRENT_TRAVEL_HUBS,to))return null;
 /** @typedef {{location:string,ticks:number,fare:number,path:string[]}} Candidate */
 /** @type {Candidate[]} */ const queue=[{location:from,ticks:0,fare:0,path:[from]}];
 /** @type {Set<string>} */ const settled=new Set();
 while(queue.length){
  queue.sort((a,b)=>a.ticks-b.ticks||a.fare-b.fare);
  const current=queue.shift();if(!current)break;
  if(settled.has(current.location))continue;
  settled.add(current.location);
  if(current.location===to)return {path:current.path,ticks:current.ticks,fare:current.fare};
  for(const [a,b,ticks,fare] of CURRENT_TRANSIT_LINKS){
   const next=a===current.location?b:b===current.location?a:null;
   if(next&&!settled.has(next))queue.push({location:next,ticks:current.ticks+ticks,fare:current.fare+fare,path:[...current.path,next]});
  }
 }
 return null;
}
