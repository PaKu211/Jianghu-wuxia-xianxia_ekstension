/** Opt-in local expedition policy over explicitly mapped public entry areas.
 * Geographical proximity supplies a playable route policy, not authored roads.
 * No hidden location, cross-realm shortcut, encounter, loot or faction privilege
 * is inferred. Source-authored directed area paths remain unchanged. */
import {canonical,safeAdd} from '../core/crypto.js';
import {SOURCE_SHA256} from '../source-systems/data/public-registry.js';
import {AREA_PATHS,AREA_RULES_SHA256,LOCATION_REGIONS} from './area-rules.js';
import {isCombatImmobilized} from '../source-systems/combat-effects.js';
import {exactKeys as exact,integer as int,plainRecord} from './world-contracts.js';
import {manualOrReviewedV3} from '../ai/reviewed-actions-v3.js';

export const EXPLORATION_KINDS=Object.freeze(['EXPEDITION_ENABLE','EXPEDITION_TRAVEL','EXPEDITION_SURVEY']);
export const EXPLORATION_FORMAT='jianghu-local-expeditions-v1';
export const EXPLORATION_POLICY='public-entry-regional-network-v1';
export const EXPLORATION_TERMS=Object.freeze({surveyTicks:4,surveyCooldown:8,neighbors:3,maxLocalDistance:40,baseTicks:8,ticksPerMapUnit:2,maxTrips:50000,maxSurveysPerArea:50000});
/** @typedef {{entryArea:string,region:string,realm:string,x:number,y:number}} ExpeditionLocation */
/** @type {Readonly<Record<string,Readonly<ExpeditionLocation>>>} */
export const EXPLORATION_LOCATIONS=Object.freeze(Object.fromEntries(Object.entries({
 "Amber Brew Village": {
  "entryArea": "Market Square",
  "region": "Everspring Basin",
  "realm": "Mortal Realm",
  "x": 18,
  "y": -25
 },
 "Spirit Herb Market": {
  "entryArea": "Main Market",
  "region": "Central Plains",
  "realm": "Mortal Realm",
  "x": 1,
  "y": -41
 },
 "Verdant Exchange": {
  "entryArea": "Harvest Market",
  "region": "Everspring Basin",
  "realm": "Mortal Realm",
  "x": 33,
  "y": -12
 },
 "Heavenly Market City": {
  "entryArea": "Main Bazaar",
  "region": "Central Plains",
  "realm": "Mortal Realm",
  "x": 35,
  "y": 12
 },
 "Cloud Bridge Pavilion": {
  "entryArea": "Main Hall",
  "region": "Central Plains",
  "realm": "Mortal Realm",
  "x": -4,
  "y": -20
 },
 "Wayfarer's Rest Inn": {
  "entryArea": "Common Room",
  "region": "Central Plains",
  "realm": "Mortal Realm",
  "x": -14,
  "y": 13
 },
 "Lantern Night Market": {
  "entryArea": "Food Row",
  "region": "Central Plains",
  "realm": "Mortal Realm",
  "x": 43,
  "y": 2
 },
 "Hot Spring Pass": {
  "entryArea": "Pass Road",
  "region": "Everspring Basin",
  "realm": "Mortal Realm",
  "x": -24,
  "y": 22
 },
 "Spirit Beast Sanctuary": {
  "entryArea": "Beast Meadow",
  "region": "Everspring Basin",
  "realm": "Mortal Realm",
  "x": -8,
  "y": 4
 },
 "Black Anvil Roadhouse": {
  "entryArea": "Tavern Room",
  "region": "Central Plains",
  "realm": "Mortal Realm",
  "x": -44,
  "y": -22
 },
 "Celestial Pill Tower": {
  "entryArea": "Auction Hall",
  "region": "Central Plains",
  "realm": "Mortal Realm",
  "x": -40,
  "y": 32
 },
 "Moonveil Teahouse": {
  "entryArea": "Main Hall",
  "region": "Central Plains",
  "realm": "Mortal Realm",
  "x": 18,
  "y": -6
 },
 "Spice Quarter": {
  "entryArea": "Tea Square",
  "region": "Central Plains",
  "realm": "Mortal Realm",
  "x": 30,
  "y": -4
 },
 "Spirit Grain Farm": {
  "entryArea": "Main Field",
  "region": "Central Plains",
  "realm": "Mortal Realm",
  "x": 16,
  "y": -23
 },
 "The Inkwell": {
  "entryArea": "Shop Floor",
  "region": "Central Plains",
  "realm": "Mortal Realm",
  "x": 2,
  "y": -8
 },
 "Jade Throne City": {
  "entryArea": "Grain Market",
  "region": "Central Plains",
  "realm": "Mortal Realm",
  "x": 18,
  "y": 32
 },
 "White Jade Academy": {
  "entryArea": "Lecture Hall",
  "region": "Central Plains",
  "realm": "Mortal Realm",
  "x": -30,
  "y": 38
 },
 "Eternal Forge Mountain": {
  "entryArea": "showroom",
  "region": "Central Plains",
  "realm": "Mortal Realm",
  "x": -36,
  "y": -26
 },
 "Imperial Bath House": {
  "entryArea": "Entrance Hall",
  "region": "Central Plains",
  "realm": "Mortal Realm",
  "x": -14,
  "y": -16
 },
 "Heavenly Tournament Grounds": {
  "entryArea": "Spectator Pavilions",
  "region": "Central Plains",
  "realm": "Mortal Realm",
  "x": -4,
  "y": 12
 },
 "Scarlet Dragon Arena": {
  "entryArea": "Spectator Stands",
  "region": "Central Plains",
  "realm": "Mortal Realm",
  "x": -12,
  "y": 5
 },
 "Pavilion of Contested Bets": {
  "entryArea": "Betting Counter",
  "region": "Central Plains",
  "realm": "Mortal Realm",
  "x": 22,
  "y": 4
 },
 "Spirit Grain Farmlands": {
  "entryArea": "farmsteads",
  "region": "Central Plains",
  "realm": "Mortal Realm",
  "x": 5,
  "y": -29
 },
 "Stillwind Seclusion Cave": {
  "entryArea": "entrance",
  "region": "Spirit Vein Highlands",
  "realm": "Mortal Realm",
  "x": -23,
  "y": 9
 },
 "Jade Vein Seclusion": {
  "entryArea": "river-entrance",
  "region": "Jade River Basin",
  "realm": "Mortal Realm",
  "x": 15,
  "y": -2
 }
}).map(([name,row])=>[name,Object.freeze(row)])));
/** @type {Record<string,Record<string,readonly string[]>>} */
const areaPaths=AREA_PATHS;
/** @type {Record<string,string>} */
const regions=LOCATION_REGIONS;
for(const [name,row] of Object.entries(EXPLORATION_LOCATIONS))if(!Object.hasOwn(areaPaths,name)||!Object.hasOwn(areaPaths[name],row.entryArea)||regions[name]!==row.region||row.realm!=='Mortal Realm'||!Number.isFinite(row.x)||!Number.isFinite(row.y))throw Error('EXPLORATION_MAPPING_DRIFT');
/** Fixed border itineraries are local gameplay policy, with mapped endpoints.
 * They do not imply that other pairs of regions can be traversed directly. */
export const EXPEDITION_GATEWAYS=Object.freeze([
 Object.freeze({from:'Spirit Herb Market',to:'Stillwind Seclusion Cave',ticks:96}),
 Object.freeze({from:'Moonveil Teahouse',to:'Jade Vein Seclusion',ticks:96})
]);
// Frozen 0.40 hub input for this V1 policy. Future hub additions must not alter
// the behavior or route durations of an already recorded expedition command.
const baseHubLinks=Object.freeze(/** @type {readonly [string,string,number][]} */ ([
 ['Amber Brew Village','Spirit Herb Market',12],['Amber Brew Village','Verdant Exchange',8],
 ['Spirit Herb Market','Heavenly Market City',16],['Spirit Herb Market','Cloud Bridge Pavilion',8],
 ['Cloud Bridge Pavilion',"Wayfarer's Rest Inn",12],['Heavenly Market City','Lantern Night Market',4],
 ['Heavenly Market City',"Wayfarer's Rest Inn",12],['Verdant Exchange','Hot Spring Pass',8],
 ['Hot Spring Pass','Spirit Beast Sanctuary',8],["Wayfarer's Rest Inn",'Black Anvil Roadhouse',8],
 ['Spirit Herb Market','Celestial Pill Tower',8],['Cloud Bridge Pavilion','Moonveil Teahouse',8],
 ['Heavenly Market City','Spice Quarter',4],["Wayfarer's Rest Inn",'Spirit Grain Farm',8],
 ['Heavenly Market City','The Inkwell',4],['Spice Quarter','Jade Throne City',16],
 ['Moonveil Teahouse','Spice Quarter',8],['Spirit Grain Farm','Jade Throne City',12]
]).map(row=>Object.freeze(row)));
/** @typedef {{from:string,to:string,ticks:number,kind:'regional'|'existing-hub'|'border-itinerary'}} ExpeditionLink */
/** @param {string} a @param {string} b */
const keyFor=(a,b)=>JSON.stringify(a<b?[a,b]:[b,a]);
/** Bounded integer square root avoids platform-dependent libm rounding.
 * @param {number} squared */
function ceilDistance(squared){let result=0;while(result*result<squared)result++;return result;}
/** @returns {readonly Readonly<ExpeditionLink>[]} */
function buildLinks(){
 /** @type {Map<string,ExpeditionLink>} */const links=new Map();
 const names=Object.keys(EXPLORATION_LOCATIONS).sort(),terms=EXPLORATION_TERMS;
 for(const from of names){
  const a=EXPLORATION_LOCATIONS[from];
  const neighbors=names.filter(to=>to!==from&&EXPLORATION_LOCATIONS[to].region===a.region&&EXPLORATION_LOCATIONS[to].realm===a.realm)
   .map(to=>({to,squared:(a.x-EXPLORATION_LOCATIONS[to].x)**2+(a.y-EXPLORATION_LOCATIONS[to].y)**2}))
   .filter(row=>row.squared<=terms.maxLocalDistance**2).sort((x,y)=>x.squared-y.squared||(x.to<y.to?-1:x.to>y.to?1:0)).slice(0,terms.neighbors);
  for(const {to,squared} of neighbors){const key=keyFor(from,to);if(!links.has(key))links.set(key,{from,to,ticks:terms.baseTicks+ceilDistance(squared)*terms.ticksPerMapUnit,kind:'regional'});}
 }
 for(const [from,to,ticks] of baseHubLinks){
  const a=EXPLORATION_LOCATIONS[from],b=EXPLORATION_LOCATIONS[to];
  if(!a||!b||a.realm!==b.realm)throw Error('EXPLORATION_EXISTING_ROUTE_DRIFT');
  links.set(keyFor(from,to),{from,to,ticks:ticks*3,kind:'existing-hub'});
 }
 for(const row of EXPEDITION_GATEWAYS){
  const a=EXPLORATION_LOCATIONS[row.from],b=EXPLORATION_LOCATIONS[row.to];
  if(!a||!b||a.realm!==b.realm||a.region===b.region)throw Error('EXPLORATION_GATEWAY_DRIFT');
  links.set(keyFor(row.from,row.to),{...row,kind:'border-itinerary'});
 }
 return Object.freeze([...links.values()].sort((a,b)=>keyFor(a.from,a.to)<keyFor(b.from,b.to)?-1:1).map(row=>Object.freeze(row)));
}
export const EXPLORATION_LINKS=buildLinks();
const linksByPair=new Map(EXPLORATION_LINKS.map(row=>[keyFor(row.from,row.to),row]));
/** @type {Map<string,Readonly<ExpeditionLink>[]>} */
const linksByLocation=new Map();
for(const row of EXPLORATION_LINKS)for(const location of [row.from,row.to]){const group=linksByLocation.get(location);if(group)group.push(row);else linksByLocation.set(location,[row]);}
/** @typedef {{from:string,to:string,departureTick:number,arrivalTick:number,revision:number}} ExpeditionTrip */
/** @typedef {{visits:number,firstTick:number,lastTick:number}} ExpeditionVisit */
/** @typedef {{location:string,area:string,count:number,lastRevision:number,lastTick:number}} ExpeditionSurvey */
/** @typedef {{format:string,policy:string,sourceHash:string,mapHash:string,enabledRevision:number,enabledTick:number,origin:string,trips:number,totalTravelTicks:number,lastTrip:ExpeditionTrip|null,visited:Record<string,ExpeditionVisit>,surveys:Record<string,ExpeditionSurvey>}} ExplorationLedger */
/** @typedef {import('../source-systems/combat-effects.js').CombatState & {revision:number,logicalTick:number,rulesetId:string,worldMapHash?:string,actors:Record<string,import('../core/event-contracts.js').ActorState>,worldTravel?:{last:{arrivalTick:number,to:string}},worldWalking?:{last:{arrivalTick:number,to:string}},worldExploration?:import('./world-exploration.js').WorldExplorationLedger,exploration?:ExplorationLedger}} ExplorationState */
/** @typedef {{kind:string,actorId:string,origin:string,payload:Record<string,unknown>,gmSchema?:number}} ExplorationCommand */
/** @typedef {{kind:string,revision:number,from:string,to:string,fromArea:string,toArea:string,departureTick:number,arrivalTick:number,ticks:number,routeKind:string}} ExplorationGate */
/** @param {string} code @returns {never} */
function fail(code){throw Error(code);}
/** @param {unknown} name @returns {name is string} */
const known=name=>typeof name==='string'&&Object.hasOwn(EXPLORATION_LOCATIONS,name);
/** @param {unknown} from @param {unknown} to */
const route=(from,to)=>typeof from==='string'&&typeof to==='string'?linksByPair.get(keyFor(from,to)):undefined;
/** @param {ExplorationState} state */
export function assertExploration(state){
 const x=state.exploration;if(x===undefined)return;
 if(!exact(x,['format','policy','sourceHash','mapHash','enabledRevision','enabledTick','origin','trips','totalTravelTicks','lastTrip','visited','surveys'])||x.format!==EXPLORATION_FORMAT||x.policy!==EXPLORATION_POLICY||x.sourceHash!==SOURCE_SHA256||x.mapHash!==AREA_RULES_SHA256||state.worldMapHash!==AREA_RULES_SHA256||state.rulesetId!=='murim-starter'||state.sourceSystems?.format!=='jianghu-main-source-v4'||!int(x.enabledRevision,1,state.revision)||!int(x.enabledTick,0,state.logicalTick)||!known(x.origin)||!int(x.trips,0,Math.min(EXPLORATION_TERMS.maxTrips,state.revision-x.enabledRevision))||!int(x.totalTravelTicks,0,state.logicalTick-x.enabledTick)||!plainRecord(x.visited)||!plainRecord(x.surveys)||Object.keys(x.visited).length<1||Object.keys(x.visited).length>Object.keys(EXPLORATION_LOCATIONS).length)fail('EXPLORATION_STATE_INVALID');
 let visits=0;
 for(const [name,row] of Object.entries(x.visited)){
  if(!known(name)||!exact(row,['visits','firstTick','lastTick'])||!int(row.visits,1,x.trips+1)||!int(row.firstTick,x.enabledTick+(name===x.origin?0:8),state.logicalTick)||!int(row.lastTick,row.firstTick,state.logicalTick)||row.lastTick-row.firstTick<(row.visits-1)*8)fail('EXPLORATION_STATE_INVALID');
  visits=safeAdd(visits,row.visits);
 }
 if(visits!==x.trips+1||x.visited[x.origin]?.firstTick!==x.enabledTick)fail('EXPLORATION_STATE_INVALID');
 if(x.trips===0){if(x.lastTrip!==null||x.totalTravelTicks!==0||x.visited[x.origin]?.lastTick!==x.enabledTick)fail('EXPLORATION_STATE_INVALID');}
 else{
  const trip=x.lastTrip;if(!trip||!exact(trip,['from','to','departureTick','arrivalTick','revision']))fail('EXPLORATION_STATE_INVALID');
  const link=route(trip.from,trip.to);
  if(!link||!int(trip.revision,x.enabledRevision+x.trips,state.revision)||!int(trip.departureTick,x.enabledTick,state.logicalTick)||!int(trip.arrivalTick,Math.max(trip.departureTick+1,x.enabledTick+x.totalTravelTicks),state.logicalTick)||trip.arrivalTick-trip.departureTick!==link.ticks||x.totalTravelTicks<link.ticks||x.totalTravelTicks<x.trips*8||x.totalTravelTicks>x.trips*96||x.trips===1&&x.totalTravelTicks!==link.ticks||x.visited[trip.to]?.lastTick!==trip.arrivalTick)fail('EXPLORATION_STATE_INVALID');
  const paid=state.worldTravel?.last,walked=state.worldWalking?.last,world=state.worldExploration?.lastTrip;
  const later=[paid,walked,world].filter(t=>t&&int(t.arrivalTick)&&t.arrivalTick>trip.arrivalTick).sort((a,b)=>(b?.arrivalTick??0)-(a?.arrivalTick??0))[0];
  if([paid,walked,world].some(t=>t?.arrivalTick===trip.arrivalTick)||(!later&&state.actors.pc_001.locationId!==trip.to)||(world&&later&&state.actors.pc_001.locationId!==later.to))fail('EXPLORATION_STATE_INVALID');
 }
 const capacity=Object.keys(EXPLORATION_LOCATIONS).reduce((n,name)=>n+Object.keys(areaPaths[name]).length,0);
 if(Object.keys(x.surveys).length>capacity)fail('EXPLORATION_STATE_INVALID');
 let totalSurveyTicks=0,totalSurveys=0;
 for(const [key,row] of Object.entries(x.surveys)){
  if(!exact(row,['location','area','count','lastRevision','lastTick'])||!known(row.location)||!Object.hasOwn(areaPaths[row.location],row.area)||key!==JSON.stringify([row.location,row.area])||!int(row.count,1,Math.min(EXPLORATION_TERMS.maxSurveysPerArea,state.revision-x.enabledRevision))||!int(row.lastRevision,x.enabledRevision+1,state.revision)||!int(row.lastTick,x.enabledTick+EXPLORATION_TERMS.surveyTicks,state.logicalTick)||row.lastTick-x.enabledTick<EXPLORATION_TERMS.surveyTicks+(row.count-1)*(EXPLORATION_TERMS.surveyTicks+EXPLORATION_TERMS.surveyCooldown))fail('EXPLORATION_STATE_INVALID');
  totalSurveyTicks=safeAdd(totalSurveyTicks,row.count*EXPLORATION_TERMS.surveyTicks);
  totalSurveys=safeAdd(totalSurveys,row.count);
 }
 if(safeAdd(totalSurveyTicks,x.totalTravelTicks)>state.logicalTick-x.enabledTick||safeAdd(totalSurveys,x.trips)>state.revision-x.enabledRevision)fail('EXPLORATION_STATE_INVALID');
}
/** @param {ExplorationState} state @param {ExplorationCommand} command @returns {ExplorationGate} */
export function previewExploration(state,command){
 if(!EXPLORATION_KINDS.includes(command.kind))fail('EXPLORATION_COMMAND_INVALID');
 if(command.actorId!=='pc_001'||!manualOrReviewedV3(command)||(command.kind==='EXPEDITION_ENABLE'&&command.origin!=='manual-ui'))fail('EXPLORATION_PLAYER_REQUIRED');
 if(state.rulesetId!=='murim-starter'||state.worldMapHash!==AREA_RULES_SHA256||state.sourceSystems?.format!=='jianghu-main-source-v4')fail('EXPLORATION_PROFILE_REQUIRED');
 const pc=state.actors.pc_001;if(!pc?.alive||pc.hp<1)fail('ACTOR_INCAPACITATED');
 if(isCombatImmobilized(state,'pc_001'))fail('COMBAT_IMMOBILIZED');
 if(!known(pc.locationId)||typeof pc.areaId!=='string'||!Object.hasOwn(areaPaths[pc.locationId],pc.areaId))fail('EXPLORATION_LOCATION_UNSUPPORTED');
 assertExploration(state);
 const revision=safeAdd(state.revision,1),base={kind:command.kind,revision,from:pc.locationId,to:pc.locationId,fromArea:pc.areaId,toArea:pc.areaId,departureTick:state.logicalTick,arrivalTick:state.logicalTick,ticks:0,routeKind:'local'};
 if(command.kind==='EXPEDITION_ENABLE'){
  if(!exact(command.payload,[]))fail('EXPLORATION_PAYLOAD_INVALID');
  if(state.exploration)fail('EXPLORATION_ALREADY_ENABLED');return base;
 }
 const x=state.exploration;if(!x)fail('EXPLORATION_NOT_ENABLED');
 if(command.kind==='EXPEDITION_SURVEY'){
  if(!exact(command.payload,[]))fail('EXPLORATION_PAYLOAD_INVALID');
  const previous=x.surveys[JSON.stringify([pc.locationId,pc.areaId])];
  if(previous&&state.logicalTick-previous.lastTick<EXPLORATION_TERMS.surveyCooldown)fail('EXPLORATION_SURVEY_COOLDOWN');
  if((previous?.count??0)>=EXPLORATION_TERMS.maxSurveysPerArea)fail('EXPLORATION_SURVEY_LIMIT');
  return {...base,ticks:EXPLORATION_TERMS.surveyTicks,arrivalTick:safeAdd(state.logicalTick,EXPLORATION_TERMS.surveyTicks)};
 }
 if(!exact(command.payload,['toLocation'])||!known(command.payload.toLocation))fail('EXPLORATION_PAYLOAD_INVALID');
 const to=command.payload.toLocation,link=route(pc.locationId,to);if(!link)fail('EXPLORATION_ROUTE_UNSUPPORTED');
 if(pc.areaId!==EXPLORATION_LOCATIONS[pc.locationId].entryArea)fail('EXPLORATION_DEPARTURE_AREA_REQUIRED');
 if(x.trips>=EXPLORATION_TERMS.maxTrips)fail('EXPLORATION_TRIP_LIMIT');
 safeAdd(x.totalTravelTicks,link.ticks);safeAdd(x.visited[to]?.visits??0,1);
 return {...base,to,toArea:EXPLORATION_LOCATIONS[to].entryArea,ticks:link.ticks,arrivalTick:safeAdd(state.logicalTick,link.ticks),routeKind:link.kind};
}
/** @param {ExplorationState} draft @param {ExplorationCommand} command @param {ExplorationGate} gate */
export function applyExploration(draft,command,gate){
 const g=previewExploration(draft,command);if(!gate||canonical(gate)!==canonical(g))fail('EXPLORATION_GATE_INVALID');
 if(command.kind==='EXPEDITION_ENABLE'){
  draft.exploration={format:EXPLORATION_FORMAT,policy:EXPLORATION_POLICY,sourceHash:SOURCE_SHA256,mapHash:AREA_RULES_SHA256,enabledRevision:g.revision,enabledTick:g.departureTick,origin:g.from,trips:0,totalTravelTicks:0,lastTrip:null,visited:{[g.from]:{visits:1,firstTick:g.departureTick,lastTick:g.departureTick}},surveys:{}};
  return 'Enabled regional expeditions and field surveys; routes use explicit local gameplay policy';
 }
 const x=draft.exploration;if(!x)fail('EXPLORATION_NOT_ENABLED');
 if(command.kind==='EXPEDITION_SURVEY'){
  const key=JSON.stringify([g.from,g.fromArea]),previous=x.surveys[key];
  draft.exploration={...x,surveys:{...x.surveys,[key]:{location:g.from,area:g.fromArea,count:safeAdd(previous?.count??0,1),lastRevision:g.revision,lastTick:g.arrivalTick}}};
  draft.logicalTick=g.arrivalTick;return `Surveyed ${g.from} / ${g.fromArea}: ${g.ticks} ticks; observations recorded, no secret, loot or authored story resolution inferred`;
 }
 const prior=x.visited[g.to],trips=safeAdd(x.trips,1),totalTravelTicks=safeAdd(x.totalTravelTicks,g.ticks),visits=safeAdd(prior?.visits??0,1);
 draft.exploration={...x,trips,totalTravelTicks,lastTrip:{from:g.from,to:g.to,departureTick:g.departureTick,arrivalTick:g.arrivalTick,revision:g.revision},visited:{...x.visited,[g.to]:{visits,firstTick:prior?.firstTick??g.arrivalTick,lastTick:g.arrivalTick}}};
 draft.actors.pc_001.locationId=g.to;draft.actors.pc_001.areaId=g.toArea;draft.logicalTick=g.arrivalTick;
 return `Completed expedition to ${g.to} / ${g.toArea}: ${g.ticks} ticks, no fare; ${g.routeKind} route policy`;
}
/** @param {ExplorationState|null|undefined} state */
export function explorationOptions(state){
 if(!state?.exploration||!known(state.actors.pc_001?.locationId))return [];
 const from=state.actors.pc_001.locationId;
 return (linksByLocation.get(from)??[]).map(link=>{
  const toLocation=link.from===from?link.to:link.from;let reason='';
  try{previewExploration(state,{kind:'EXPEDITION_TRAVEL',actorId:'pc_001',origin:'manual-ui',payload:{toLocation}});}catch(e){reason=e instanceof Error?e.message:String(e);}
  return {toLocation,departureArea:EXPLORATION_LOCATIONS[from].entryArea,arrivalArea:EXPLORATION_LOCATIONS[toLocation].entryArea,region:EXPLORATION_LOCATIONS[toLocation].region,ticks:link.ticks,fare:0,routeKind:link.kind,ready:!reason,reason};
 }).sort((a,b)=>a.toLocation<b.toLocation?-1:a.toLocation>b.toLocation?1:0);
}
/** @param {ExplorationState|null|undefined} state */
export function explorationView(state){
 if(!state)return null;
 const enabled=!!state.exploration,kind=enabled?'EXPEDITION_SURVEY':'EXPEDITION_ENABLE';let reason='';
 try{previewExploration(state,{kind,actorId:'pc_001',origin:'manual-ui',payload:{}});}catch(e){reason=e instanceof Error?e.message:String(e);}
 return {enabled,kind,ready:!reason,reason,locations:Object.keys(EXPLORATION_LOCATIONS).length,links:EXPLORATION_LINKS.length,visited:Object.keys(state.exploration?.visited??{}).length,trips:state.exploration?.trips??0,surveys:Object.values(state.exploration?.surveys??{}).reduce((n,r)=>n+r.count,0),surveyTicks:EXPLORATION_TERMS.surveyTicks,options:explorationOptions(state)};
}
/** Read-only shortest-duration itinerary; every returned edge remains gated at execution.
 * @param {string} from @param {string} to */
export function planExpedition(from,to){
 if(!known(from)||!known(to))return null;
 /** @type {{location:string,ticks:number,path:string[]}[]} */const queue=[{location:from,ticks:0,path:[from]}];const settled=new Set();
 while(queue.length){
  queue.sort((a,b)=>a.ticks-b.ticks||(a.location<b.location?-1:a.location>b.location?1:0));
  const current=queue.shift();if(!current||settled.has(current.location))continue;
  settled.add(current.location);if(current.location===to)return {path:current.path,ticks:current.ticks};
  for(const link of linksByLocation.get(current.location)??[]){const next=link.from===current.location?link.to:link.from;if(!settled.has(next))queue.push({location:next,ticks:safeAdd(current.ticks,link.ticks),path:[...current.path,next]});}
 }
 return null;
}
