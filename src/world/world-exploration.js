/** V2 public-world movement: explicit opt-in, continuous source-map itineraries.
 * The graph and durations are engine policy, not canonical roads or permission
 * to enter factions. Hidden geography and cross-realm travel are not inferred. */
import {canonical,safeAdd} from '../core/crypto.js';
import {SOURCE_SHA256} from '../source-systems/data/public-registry.js';
import {AREA_PATHS,AREA_RULES_SHA256,LOCATION_REGIONS} from './area-rules.js';
import {WORLD_EXPEDITION_LOCATIONS,WORLD_EXPEDITION_MAP_HASH} from './world-expedition-map.js';
import {WORLD_EXPEDITION_NETWORK_HASH,WORLD_EXPEDITION_TERMS,WORLD_EXPEDITION_LINKS} from './world-expedition-network.js';
import {isCombatImmobilized} from '../source-systems/combat-effects.js';
import {abilityMovementBlocked} from '../source-systems/ability-catalog.js';
import {exactKeys as exact,integer as int,plainRecord} from './world-contracts.js';
import {manualOrReviewedV3} from '../ai/reviewed-actions-v3.js';
export {WORLD_EXPEDITION_LOCATIONS,WORLD_EXPEDITION_MAP_HASH,WORLD_EXPEDITION_NETWORK_HASH,WORLD_EXPEDITION_TERMS,WORLD_EXPEDITION_LINKS};

export const WORLD_EXPEDITION_KINDS=Object.freeze(['WORLD_EXPEDITION_ENABLE','WORLD_EXPEDITION_TRAVEL','WORLD_EXPEDITION_SURVEY']);
export const WORLD_EXPLORATION_FORMAT='jianghu-world-expeditions-v2';
export const WORLD_EXPLORATION_POLICY='public-continuous-map-network-v1';
export const WORLD_EXPEDITION_REALMS=Object.freeze(['Mortal Realm','Earth Realm','Heaven Realm']);
/** @type {Record<string,Record<string,readonly string[]>>} */const areas=AREA_PATHS;
/** @type {Record<string,string>} */const locationRegions=LOCATION_REGIONS;
const locations=WORLD_EXPEDITION_LOCATIONS,names=Object.keys(locations).sort();
/** @param {string} code @returns {never} */function fail(code){throw Error(code);}
/** @param {unknown} name @returns {name is string} */
const known=name=>typeof name==='string'&&Object.hasOwn(locations,name);
/** @param {string} a @param {string} b */const compare=(a,b)=>a<b?-1:a>b?1:0;
/** @param {string} a @param {string} b */const pairKey=(a,b)=>JSON.stringify(a<b?[a,b]:[b,a]);
/** @param {string} location @param {unknown} area */
const validArea=(location,area)=>known(location)&&(locations[location].entryArea===null?area===null:typeof area==='string'&&Object.hasOwn(areas[location]??{},area));
for(const [name,row] of Object.entries(locations)){
 if(!WORLD_EXPEDITION_REALMS.includes(row.realm)||locationRegions[name]!==row.region||![row.x,row.y,row.regionX,row.regionY,row.mapX,row.mapY].every(Number.isSafeInteger)||row.mapX!==row.regionX*100+row.x||row.mapY!==((row.regionY%4+4)%4)*100+row.y||!validArea(name,row.entryArea)||(row.entryArea===null&&Object.keys(areas[name]??{}).length))fail('WORLD_EXPEDITION_MAPPING_DRIFT');
}
/** @typedef {import('./world-expedition-network.js').WorldExpeditionLink} WorldExpeditionLink */
const byPair=new Map(WORLD_EXPEDITION_LINKS.map(link=>[pairKey(link.from,link.to),link]));
/** @type {Map<string,Readonly<WorldExpeditionLink>[]>} */const byLocation=new Map();
for(const link of WORLD_EXPEDITION_LINKS)for(const name of [link.from,link.to]){const list=byLocation.get(name);if(list)list.push(link);else byLocation.set(name,[link]);}
const minimumTravelTicks=Math.min(...WORLD_EXPEDITION_LINKS.map(link=>link.ticks)),maximumTravelTicks=Math.max(...WORLD_EXPEDITION_LINKS.map(link=>link.ticks));
/** @param {unknown} from @param {unknown} to */const route=(from,to)=>typeof from==='string'&&typeof to==='string'?byPair.get(pairKey(from,to)):undefined;

/** @typedef {{from:string,to:string,departureTick:number,arrivalTick:number,revision:number}} WorldExpeditionTrip */
/** @typedef {{visits:number,firstTick:number,lastTick:number}} WorldExpeditionVisit */
/** @typedef {{location:string,area:string|null,count:number,lastRevision:number,lastTick:number}} WorldExpeditionSurvey */
/** @typedef {{format:string,policy:string,sourceHash:string,mapHash:string,networkHash:string,enabledRevision:number,enabledTick:number,origin:string,realm:string,trips:number,totalTravelTicks:number,lastTrip:WorldExpeditionTrip|null,visited:Record<string,WorldExpeditionVisit>,surveys:Record<string,WorldExpeditionSurvey>}} WorldExplorationLedger */
/** @typedef {import('../source-systems/combat-effects.js').CombatState & {revision:number,logicalTick:number,rulesetId:string,worldMapHash?:string,actors:Record<string,import('../core/event-contracts.js').ActorState>,worldTravel?:{last:{arrivalTick:number,to:string}},worldWalking?:{last:{arrivalTick:number,to:string}},characterJourney?:{arrivalTick:number,to:string},exploration?:{lastTrip:{arrivalTick:number,to:string}|null},abilityEffects?:import('../source-systems/ability-catalog.js').AbilityEffectsLedger,worldExploration?:WorldExplorationLedger}} WorldExplorationState */
/** @typedef {{kind:string,actorId:string,origin:string,payload:Record<string,unknown>,gmSchema?:number}} WorldExpeditionCommand */
/** @typedef {{kind:string,revision:number,from:string,to:string,fromArea:string|null,toArea:string|null,realm:string,departureTick:number,arrivalTick:number,ticks:number,routeKind:string}} WorldExpeditionGate */
/** @param {WorldExplorationState} state */
export function assertWorldExploration(state){
 const x=state.worldExploration;if(x===undefined)return;
 const pc=state.actors.pc_001;
 if(!exact(x,['format','policy','sourceHash','mapHash','networkHash','enabledRevision','enabledTick','origin','realm','trips','totalTravelTicks','lastTrip','visited','surveys'])||x.format!==WORLD_EXPLORATION_FORMAT||x.policy!==WORLD_EXPLORATION_POLICY||x.sourceHash!==SOURCE_SHA256||x.mapHash!==AREA_RULES_SHA256||x.networkHash!==WORLD_EXPEDITION_NETWORK_HASH||state.rulesetId!=='murim-starter'||state.worldMapHash!==AREA_RULES_SHA256||state.sourceSystems?.format!=='jianghu-main-source-v4'||!known(x.origin)||x.realm!==locations[x.origin].realm||!int(x.enabledRevision,1,state.revision)||!int(x.enabledTick,0,state.logicalTick)||!int(x.trips,0,Math.min(WORLD_EXPEDITION_TERMS.maxTrips,state.revision-x.enabledRevision))||!int(x.totalTravelTicks,0,state.logicalTick-x.enabledTick)||!plainRecord(x.visited)||!plainRecord(x.surveys)||!known(pc?.locationId)||locations[pc.locationId].realm!==x.realm||!validArea(pc.locationId,pc.areaId===undefined?null:pc.areaId)||(locations[pc.locationId].entryArea===null&&pc.areaId!==undefined))fail('WORLD_EXPEDITION_STATE_INVALID');
 const realmNames=names.filter(name=>locations[name].realm===x.realm);
 if(Object.keys(x.visited).length<1||Object.keys(x.visited).length>realmNames.length)fail('WORLD_EXPEDITION_STATE_INVALID');
 let visits=0;
 for(const [name,row] of Object.entries(x.visited)){
  if(!known(name)||locations[name].realm!==x.realm||!exact(row,['visits','firstTick','lastTick'])||!int(row.visits,1,x.trips+1)||!int(row.firstTick,x.enabledTick+(name===x.origin?0:minimumTravelTicks),state.logicalTick)||!int(row.lastTick,row.firstTick,state.logicalTick)||row.lastTick-row.firstTick<(row.visits-1)*minimumTravelTicks)fail('WORLD_EXPEDITION_STATE_INVALID');
  visits=safeAdd(visits,row.visits);
 }
 if(visits!==x.trips+1||x.visited[x.origin]?.firstTick!==x.enabledTick)fail('WORLD_EXPEDITION_STATE_INVALID');
 if(x.trips===0){if(x.lastTrip!==null||x.totalTravelTicks!==0||x.visited[x.origin]?.lastTick!==x.enabledTick)fail('WORLD_EXPEDITION_STATE_INVALID');}
 else{
  const trip=x.lastTrip;if(!trip||!exact(trip,['from','to','departureTick','arrivalTick','revision']))fail('WORLD_EXPEDITION_STATE_INVALID');
  const link=route(trip.from,trip.to);
  if(!link||locations[trip.from].realm!==x.realm||!int(trip.revision,x.enabledRevision+x.trips,state.revision)||!int(trip.departureTick,x.enabledTick,state.logicalTick)||!int(trip.arrivalTick,Math.max(trip.departureTick+1,x.enabledTick+x.totalTravelTicks),state.logicalTick)||trip.arrivalTick-trip.departureTick!==link.ticks||x.totalTravelTicks<link.ticks||x.totalTravelTicks<x.trips*minimumTravelTicks||x.totalTravelTicks>x.trips*maximumTravelTicks||x.trips===1&&x.totalTravelTicks!==link.ticks||x.visited[trip.to]?.lastTick!==trip.arrivalTick)fail('WORLD_EXPEDITION_STATE_INVALID');
  const other=[state.worldTravel?.last,state.worldWalking?.last,state.exploration?.lastTrip,state.characterJourney].filter(t=>t&&int(t.arrivalTick));
  if(other.some(t=>t?.arrivalTick===trip.arrivalTick))fail('WORLD_EXPEDITION_STATE_INVALID');
  const later=other.filter(t=>(t?.arrivalTick??0)>trip.arrivalTick).sort((a,b)=>(b?.arrivalTick??0)-(a?.arrivalTick??0))[0];
  if(pc.locationId!==(later?.to??trip.to))fail('WORLD_EXPEDITION_STATE_INVALID');
 }
 const capacity=realmNames.reduce((n,name)=>n+Math.max(1,Object.keys(areas[name]??{}).length),0);
 if(Object.keys(x.surveys).length>capacity)fail('WORLD_EXPEDITION_STATE_INVALID');
 let surveyTicks=0,surveys=0;
 for(const [key,row] of Object.entries(x.surveys)){
  if(!exact(row,['location','area','count','lastRevision','lastTick'])||!known(row.location)||locations[row.location].realm!==x.realm||!validArea(row.location,row.area)||key!==JSON.stringify([row.location,row.area])||!int(row.count,1,Math.min(WORLD_EXPEDITION_TERMS.maxSurveysPerArea,state.revision-x.enabledRevision))||!int(row.lastRevision,x.enabledRevision+1,state.revision)||!int(row.lastTick,x.enabledTick+WORLD_EXPEDITION_TERMS.surveyTicks,state.logicalTick)||row.lastTick-x.enabledTick<WORLD_EXPEDITION_TERMS.surveyTicks+(row.count-1)*(WORLD_EXPEDITION_TERMS.surveyTicks+WORLD_EXPEDITION_TERMS.surveyCooldown))fail('WORLD_EXPEDITION_STATE_INVALID');
  surveys=safeAdd(surveys,row.count);surveyTicks=safeAdd(surveyTicks,row.count*WORLD_EXPEDITION_TERMS.surveyTicks);
 }
 if(safeAdd(surveyTicks,x.totalTravelTicks)>state.logicalTick-x.enabledTick||safeAdd(surveys,x.trips)>state.revision-x.enabledRevision)fail('WORLD_EXPEDITION_STATE_INVALID');
}
/** @param {WorldExplorationState} state @param {WorldExpeditionCommand} command @returns {WorldExpeditionGate} */
export function previewWorldExpedition(state,command){
 if(!WORLD_EXPEDITION_KINDS.includes(command.kind))fail('WORLD_EXPEDITION_COMMAND_INVALID');
 if(command.actorId!=='pc_001'||!manualOrReviewedV3(command)||(command.kind==='WORLD_EXPEDITION_ENABLE'&&command.origin!=='manual-ui'))fail('WORLD_EXPEDITION_PLAYER_REQUIRED');
 if(state.rulesetId!=='murim-starter'||state.worldMapHash!==AREA_RULES_SHA256||state.sourceSystems?.format!=='jianghu-main-source-v4')fail('WORLD_EXPEDITION_PROFILE_REQUIRED');
 const pc=state.actors.pc_001;if(!pc?.alive||pc.hp<1)fail('ACTOR_INCAPACITATED');
 if(isCombatImmobilized(state,'pc_001'))fail('COMBAT_IMMOBILIZED');if(abilityMovementBlocked(state,'pc_001'))fail('ABILITY_MOVEMENT_BLOCKED');
 if(!known(pc.locationId)||!validArea(pc.locationId,pc.areaId===undefined?null:pc.areaId)||(locations[pc.locationId].entryArea===null&&pc.areaId!==undefined))fail('WORLD_EXPEDITION_LOCATION_UNSUPPORTED');
 assertWorldExploration(state);
 const revision=safeAdd(state.revision,1),realm=locations[pc.locationId].realm,base={kind:command.kind,revision,from:pc.locationId,to:pc.locationId,fromArea:pc.areaId??null,toArea:pc.areaId??null,realm,departureTick:state.logicalTick,arrivalTick:state.logicalTick,ticks:0,routeKind:'local'};
 if(command.kind==='WORLD_EXPEDITION_ENABLE'){
  if(!exact(command.payload,[]))fail('WORLD_EXPEDITION_PAYLOAD_INVALID');if(state.worldExploration)fail('WORLD_EXPEDITION_ALREADY_ENABLED');return base;
 }
 const x=state.worldExploration;if(!x)fail('WORLD_EXPEDITION_NOT_ENABLED');
 if(command.kind==='WORLD_EXPEDITION_SURVEY'){
  if(!exact(command.payload,[]))fail('WORLD_EXPEDITION_PAYLOAD_INVALID');
  const previous=x.surveys[JSON.stringify([pc.locationId,pc.areaId??null])];
  if(previous&&state.logicalTick-previous.lastTick<WORLD_EXPEDITION_TERMS.surveyCooldown)fail('WORLD_EXPEDITION_SURVEY_COOLDOWN');
  if((previous?.count??0)>=WORLD_EXPEDITION_TERMS.maxSurveysPerArea)fail('WORLD_EXPEDITION_SURVEY_LIMIT');
  return {...base,ticks:WORLD_EXPEDITION_TERMS.surveyTicks,arrivalTick:safeAdd(state.logicalTick,WORLD_EXPEDITION_TERMS.surveyTicks)};
 }
 if(!exact(command.payload,['toLocation'])||!known(command.payload.toLocation))fail('WORLD_EXPEDITION_PAYLOAD_INVALID');
 const to=command.payload.toLocation;if(locations[to].realm!==realm)fail('WORLD_EXPEDITION_REALM_CROSSING_UNSUPPORTED');
 const link=route(pc.locationId,to);if(!link)fail('WORLD_EXPEDITION_ROUTE_UNSUPPORTED');
 if((pc.areaId??null)!==locations[pc.locationId].entryArea)fail('WORLD_EXPEDITION_DEPARTURE_AREA_REQUIRED');
 if(x.trips>=WORLD_EXPEDITION_TERMS.maxTrips)fail('WORLD_EXPEDITION_TRIP_LIMIT');
 safeAdd(x.totalTravelTicks,link.ticks);safeAdd(x.visited[to]?.visits??0,1);
 return {...base,to,toArea:locations[to].entryArea,ticks:link.ticks,arrivalTick:safeAdd(state.logicalTick,link.ticks),routeKind:link.kind};
}
/** @param {WorldExplorationState} draft @param {WorldExpeditionCommand} command @param {WorldExpeditionGate} gate */
export function applyWorldExpedition(draft,command,gate){
 const g=previewWorldExpedition(draft,command);if(!gate||canonical(gate)!==canonical(g))fail('WORLD_EXPEDITION_GATE_INVALID');
 if(command.kind==='WORLD_EXPEDITION_ENABLE'){
  draft.worldExploration={format:WORLD_EXPLORATION_FORMAT,policy:WORLD_EXPLORATION_POLICY,sourceHash:SOURCE_SHA256,mapHash:AREA_RULES_SHA256,networkHash:WORLD_EXPEDITION_NETWORK_HASH,enabledRevision:g.revision,enabledTick:g.departureTick,origin:g.from,realm:g.realm,trips:0,totalTravelTicks:0,lastTrip:null,visited:{[g.from]:{visits:1,firstTick:g.departureTick,lastTick:g.departureTick}},surveys:{}};
  return `Enabled public-world expeditions in ${g.realm}; continuous-map engine policy, no canonical road or realm-crossing claim`;
 }
 const x=draft.worldExploration;if(!x)fail('WORLD_EXPEDITION_NOT_ENABLED');
 if(command.kind==='WORLD_EXPEDITION_SURVEY'){
  const key=JSON.stringify([g.from,g.fromArea]),previous=x.surveys[key];
  draft.worldExploration={...x,surveys:{...x.surveys,[key]:{location:g.from,area:g.fromArea,count:safeAdd(previous?.count??0,1),lastRevision:g.revision,lastTick:g.arrivalTick}}};
  draft.logicalTick=g.arrivalTick;return `Surveyed ${g.from}${g.fromArea?' / '+g.fromArea:''}: ${g.ticks} ticks; public field observation, no hidden discovery or quest outcome`;
 }
 const prior=x.visited[g.to];
 draft.worldExploration={...x,trips:safeAdd(x.trips,1),totalTravelTicks:safeAdd(x.totalTravelTicks,g.ticks),lastTrip:{from:g.from,to:g.to,departureTick:g.departureTick,arrivalTick:g.arrivalTick,revision:g.revision},visited:{...x.visited,[g.to]:{visits:safeAdd(prior?.visits??0,1),firstTick:prior?.firstTick??g.arrivalTick,lastTick:g.arrivalTick}}};
 const pc=draft.actors.pc_001;pc.locationId=g.to;if(g.toArea===null)delete pc.areaId;else pc.areaId=g.toArea;draft.logicalTick=g.arrivalTick;
 return `Traveled over the public world map to ${g.to}${g.toArea?' / '+g.toArea:''}: ${g.ticks} ticks, no fare; continuous-map itinerary policy`;
}
/** @param {WorldExplorationState|null|undefined} state */
export function worldExplorationOptions(state){
 if(!state?.worldExploration||!known(state.actors.pc_001?.locationId))return [];
 const from=state.actors.pc_001.locationId;
 return (byLocation.get(from)??[]).map(link=>{
  const toLocation=link.from===from?link.to:link.from;let reason='';
  try{previewWorldExpedition(state,{kind:'WORLD_EXPEDITION_TRAVEL',actorId:'pc_001',origin:'manual-ui',payload:{toLocation}});}catch(error){reason=error instanceof Error?error.message:String(error);}
  return {toLocation,departureArea:locations[from].entryArea,arrivalArea:locations[toLocation].entryArea,realm:locations[toLocation].realm,region:locations[toLocation].region,ticks:link.ticks,fare:0,routeKind:link.kind,ready:!reason,reason};
 }).sort((a,b)=>compare(a.toLocation,b.toLocation));
}
/** Public source describes realm admission in prose. A cultivation rank is not
 * a travel receipt; this version intentionally provides no crossing command.
 * @param {WorldExplorationState|null|undefined} state @param {string} targetRealm */
export function worldRealmAdmission(state,targetRealm){
 const location=state?.actors.pc_001?.locationId,fromRealm=known(location)?locations[location].realm:null,same=fromRealm===targetRealm;
 const requirement=targetRealm==='Earth Realm'?'The public source describes the Trial of Ascension for mortal ascent and visitor corridors at Boundary Waystation. It supplies no executable trial receipt or paired visitor destination/admission rule.':targetRealm==='Heaven Realm'?'The public source describes transcendence, invitation or exceptional access. These narrative admissions are not executable travel receipts yet.':targetRealm==='Mortal Realm'?'The public source describes regulated descent from higher realms. A descent/admission command is not implemented.':'Unknown realm.';
 return {fromRealm,toRealm:targetRealm,sameRealm:same,crossingSupported:false,ready:same,reason:same?'':WORLD_EXPEDITION_REALMS.includes(targetRealm)?'WORLD_EXPEDITION_REALM_CROSSING_UNSUPPORTED':'WORLD_EXPEDITION_REALM_UNKNOWN',requirement:same?'Travel within the current realm follows the public-map itinerary policy.':requirement};
}
/** @param {WorldExplorationState|null|undefined} state */
export function worldExplorationView(state){
 if(!state)return null;
 const pc=state.actors.pc_001,realm=known(pc?.locationId)?locations[pc.locationId].realm:null,enabled=!!state.worldExploration,kind=enabled?'WORLD_EXPEDITION_SURVEY':'WORLD_EXPEDITION_ENABLE';let reason='';
 try{previewWorldExpedition(state,{kind,actorId:'pc_001',origin:'manual-ui',payload:{}});}catch(error){reason=error instanceof Error?error.message:String(error);}
 const destinations=names.filter(name=>locations[name].realm===realm).map(name=>({name,region:locations[name].region,entryArea:locations[name].entryArea}));
 return {enabled,kind,ready:!reason,reason,realm,publicLocations:names.length,currentRealmLocations:destinations.length,links:WORLD_EXPEDITION_LINKS.length,visited:Object.keys(state.worldExploration?.visited??{}).length,trips:state.worldExploration?.trips??0,surveys:Object.values(state.worldExploration?.surveys??{}).reduce((n,row)=>n+row.count,0),surveyTicks:WORLD_EXPEDITION_TERMS.surveyTicks,destinations,options:worldExplorationOptions(state),admissions:WORLD_EXPEDITION_REALMS.filter(name=>name!==realm).map(name=>worldRealmAdmission(state,name))};
}
/** Read-only minimum-duration itinerary; commands still traverse one neighbor
 * at a time and validate departure area. Different realms always return null.
 * @param {string} from @param {string} to */
export function planWorldExpedition(from,to){
 if(!known(from)||!known(to)||locations[from].realm!==locations[to].realm)return null;
 /** @type {{location:string,ticks:number,path:string[]}[]} */const queue=[{location:from,ticks:0,path:[from]}];const settled=new Set();
 while(queue.length){
  queue.sort((a,b)=>a.ticks-b.ticks||compare(a.location,b.location));const current=queue.shift();if(!current||settled.has(current.location))continue;
  settled.add(current.location);if(current.location===to)return {path:current.path,ticks:current.ticks,realm:locations[from].realm};
  for(const link of byLocation.get(current.location)??[]){const next=link.from===current.location?link.to:link.from;if(!settled.has(next))queue.push({location:next,ticks:safeAdd(current.ticks,link.ticks),path:[...current.path,next]});}
 }
 return null;
}
