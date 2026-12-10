/** A bounded local crop-cycle pilot for Spirit Farming - The First Harvest.
 * Compost, water and seed are validated action receipts, not inventory
 * mutations; the 96-tick growth cycle is an explicit local policy. */
import {safeAdd} from '../core/crypto.js';
import {exactKeys as exact,integer as int} from './world-contracts.js';
import {SOURCE_SHA256} from '../source-systems/data/public-registry.js';
import {AREA_RULES_SHA256,AREA_PATHS} from './area-rules.js';
import {localScheduledNPCs,npcPositionAt} from './npc-autonomy.js';

export const FIRST_HARVEST_KINDS=Object.freeze([
 'FIRST_HARVEST_SOIL_TEST','FIRST_HARVEST_AMEND','FIRST_HARVEST_PLANT',
 'FIRST_HARVEST_TEND','FIRST_HARVEST_CUT'
]);
export const FIRST_HARVEST_POLICY='spirit-grain-first-harvest-v1';
export const FIRST_HARVEST_QUEST='Spirit Farming - The First Harvest';
export const FIRST_HARVEST_JOURNEY_ID='farming-first-harvest';
export const FIRST_HARVEST_GRAIN_MASTER='Grain Master Bo-Ri';
export const FIRST_HARVEST_LOCATION='Spirit Grain Farm';
export const FIRST_HARVEST_AREA='Main Field';
export const FIRST_HARVEST_CYCLE_TICKS=96;
export const FIRST_HARVEST_TEND_AFTER_TICKS=48;
const ACTION_TICKS=4;
const AMENDMENTS=Object.freeze(['qi-compost','clean-water']);
const GROWTH_OBJECTIVE='plant_and_harvest';

/** @typedef {{revision:number,tick:number}} Stamp */
/** @typedef {Stamp & {input:'qi-compost'|'clean-water'}} Amendment */
/** @typedef {{revision:number,tick:number,locationId:string,areaId:string,consultationTick:number,soil:'depleted'}} SoilTest */
/** @typedef {Stamp & {seed:'Spirit Grain Seeds'}} Planting */
/** @typedef {Stamp & {action:'water'}} Tending */
/** @typedef {{revision:number,tick:number,fromTick:number,cycleTicks:number,outcome:'viable'}} Harvest */
/** @typedef {{version:1,policy:typeof FIRST_HARVEST_POLICY,sourceHash:string,mapHash:string,journeyAcceptedRevision:number,soilTest:SoilTest|null,amendments:Amendment[],planting:Planting|null,tending:Tending|null,harvest:Harvest|null}} FirstHarvestLedger */
/** @typedef {{kind:'FIRST_HARVEST_SOIL_TEST',revision:number,tick:number,fromTick:number,consultationTick:number}|{kind:'FIRST_HARVEST_AMEND',revision:number,tick:number,fromTick:number,input:'qi-compost'|'clean-water'}|{kind:'FIRST_HARVEST_PLANT'|'FIRST_HARVEST_TEND'|'FIRST_HARVEST_CUT',revision:number,tick:number,fromTick:number}} FirstHarvestGate */
/** @typedef {import('../core/kernel.js').KernelState & import('./npc-autonomy.js').NPCState} FirstHarvestState */
/** @typedef {import('../core/event-contracts.js').GameCommand} Command */
/** @typedef {'qi-compost'|'clean-water'} AmendmentInput */

if(!AREA_PATHS[FIRST_HARVEST_LOCATION]?.[FIRST_HARVEST_AREA])throw Error('FIRST_HARVEST_LOCATION_DRIFT');
/** @param {string} code @returns {never} */
function fail(code){throw Error(code);}
const FARM_PATHS=/** @type {Record<string,Record<string,unknown>>} */(AREA_PATHS)[FIRST_HARVEST_LOCATION];
/** @param {unknown} value @returns {value is AmendmentInput} */
function isAmendmentInput(value){return value==='qi-compost'||value==='clean-water';}
/** @param {FirstHarvestState} s @param {{revision:number,tick:number}} value @param {number} revision @param {number} tick @param {number} minimumTicks */
const validStamp=(s,value,revision,tick,minimumTicks)=>exact(value,['revision','tick'])&&
 int(value.revision,revision+1,s.revision)&&int(value.tick,tick+minimumTicks,s.logicalTick);

/** @param {FirstHarvestState} s */
function journey(s){
 const row=s.journeyQuests?.records[FIRST_HARVEST_JOURNEY_ID];
 if(!row||row.acceptedRevision>s.revision||row.completedRevision!==null||row.claimedRevision!==null)
  fail('FIRST_HARVEST_JOURNEY_REQUIRED');
 return row;
}
/** @param {FirstHarvestState} s */
function profile(s){
 if(s.rulesetId!=='murim-starter'||s.worldMapHash!==AREA_RULES_SHA256||s.sourceSystems?.format!=='jianghu-main-source-v4')
  fail('FIRST_HARVEST_PROFILE_REQUIRED');
 const pc=s.actors.pc_001;
 if(!pc?.alive||pc.hp<1)fail('ACTOR_INCAPACITATED');
 if(s.npcCombat?.active||s.sourceCombat?.bind)fail('FIRST_HARVEST_SCENE_BUSY');
}
/** @param {FirstHarvestState} s */
function requireAtFarm(s){
 if(s.actors.pc_001.locationId!==FIRST_HARVEST_LOCATION)fail('FIRST_HARVEST_LOCATION_REQUIRED');
}
/** @param {FirstHarvestState} s */
function requireAtPlot(s){
 requireAtFarm(s);
 if(s.actors.pc_001.areaId!==FIRST_HARVEST_AREA)fail('FIRST_HARVEST_PLOT_REQUIRED');
}
/** @param {FirstHarvestState} s @param {{acceptedRevision:number,acceptedTick:number}} row */
function requireBoRi(s,row){
 const contact=s.npcMemory?.contacts?.[FIRST_HARVEST_GRAIN_MASTER];
 if(!contact||contact.lastSeenTick<=row.acceptedTick)fail('FIRST_HARVEST_GRAIN_MASTER_REQUIRED');
 const metAt=npcPositionAt(FIRST_HARVEST_GRAIN_MASTER,contact.lastSeenTick-1,{seed:s.seed});
 if(metAt?.locationId!==FIRST_HARVEST_LOCATION||!FARM_PATHS[metAt.areaId])
  fail('FIRST_HARVEST_GRAIN_MASTER_REQUIRED');
 const here=npcPositionAt(FIRST_HARVEST_GRAIN_MASTER,s.logicalTick,{seed:s.seed}),pc=s.actors.pc_001;
 if(here?.locationId!==pc.locationId||here.areaId!==pc.areaId||
  !localScheduledNPCs(s,{limit:32}).some(npc=>npc.name===FIRST_HARVEST_GRAIN_MASTER))
  fail('FIRST_HARVEST_GRAIN_MASTER_REQUIRED');
 return contact.lastSeenTick;
}

/** @param {FirstHarvestState} s */
export function assertFirstHarvest(s){
 const x=s.firstHarvest;if(x===undefined)return;
 const row=s.journeyQuests?.records[FIRST_HARVEST_JOURNEY_ID];
 if(!row)fail('FIRST_HARVEST_STATE_INVALID');
 if(!exact(x,['version','policy','sourceHash','mapHash','journeyAcceptedRevision','soilTest','amendments','planting','tending','harvest'])||
  x.version!==1||x.policy!==FIRST_HARVEST_POLICY||x.sourceHash!==SOURCE_SHA256||x.mapHash!==AREA_RULES_SHA256||
  x.journeyAcceptedRevision!==row.acceptedRevision||!Array.isArray(x.amendments)||x.amendments.length>AMENDMENTS.length)
  fail('FIRST_HARVEST_STATE_INVALID');
 let revision=row.acceptedRevision,tick=row.acceptedTick;
 if(x.soilTest===null){
   if(x.amendments.length||x.planting||x.tending||x.harvest)fail('FIRST_HARVEST_STATE_INVALID');
  }else{
  const soil=x.soilTest;
  if(!exact(soil,['revision','tick','locationId','areaId','consultationTick','soil']))
   fail('FIRST_HARVEST_STATE_INVALID');
  if(!validStamp(s,{revision:soil.revision,tick:soil.tick},revision,tick,ACTION_TICKS))
   fail('FIRST_HARVEST_STATE_INVALID');
  const contact=s.npcMemory?.contacts?.[FIRST_HARVEST_GRAIN_MASTER];
  const consultationValid=int(soil.consultationTick,row.acceptedTick+1,soil.tick-ACTION_TICKS);
  const consultedAt=consultationValid
   ?npcPositionAt(FIRST_HARVEST_GRAIN_MASTER,soil.consultationTick-1,{seed:s.seed})
   :null;
  if(soil.locationId!==FIRST_HARVEST_LOCATION||!FARM_PATHS[soil.areaId]||
   !consultationValid||soil.soil!=='depleted'||
   !contact||contact.lastSeenTick<soil.consultationTick||
   consultedAt?.locationId!==FIRST_HARVEST_LOCATION||!consultedAt.areaId||!FARM_PATHS[consultedAt.areaId])
   fail('FIRST_HARVEST_STATE_INVALID');
  revision=soil.revision;tick=soil.tick;
  for(let i=0;i<x.amendments.length;i++){
   const amendment=x.amendments[i];
   if(!exact(amendment,['revision','tick','input'])||!validStamp(s,{revision:amendment.revision,tick:amendment.tick},revision,tick,ACTION_TICKS)||
     amendment.input!==AMENDMENTS[i])fail('FIRST_HARVEST_STATE_INVALID');
   revision=amendment.revision;tick=amendment.tick;
  }
  if(x.planting){
   const planting=x.planting;
   if(x.amendments.length!==AMENDMENTS.length||!exact(planting,['revision','tick','seed'])||
     !validStamp(s,{revision:planting.revision,tick:planting.tick},revision,tick,ACTION_TICKS)||planting.seed!=='Spirit Grain Seeds')fail('FIRST_HARVEST_STATE_INVALID');
   revision=planting.revision;tick=planting.tick;
  }else if(x.tending||x.harvest)fail('FIRST_HARVEST_STATE_INVALID');
  if(x.tending){
   const tending=x.tending;
   if(!x.planting||!exact(tending,['revision','tick','action'])||
    !validStamp(s,{revision:tending.revision,tick:tending.tick},revision,tick,ACTION_TICKS)||
     tending.tick<x.planting.tick+FIRST_HARVEST_TEND_AFTER_TICKS+ACTION_TICKS||tending.action!=='water')fail('FIRST_HARVEST_STATE_INVALID');
   revision=tending.revision;tick=tending.tick;
  }else if(x.harvest)fail('FIRST_HARVEST_STATE_INVALID');
  if(x.harvest){
   const harvest=x.harvest;
   if(!x.planting||!x.tending||!exact(harvest,['revision','tick','fromTick','cycleTicks','outcome'])||
    !int(harvest.revision,revision+1,s.revision)||
    !int(harvest.fromTick,Math.max(x.planting.tick+FIRST_HARVEST_CYCLE_TICKS,x.tending.tick),s.logicalTick)||
    harvest.tick!==harvest.fromTick+ACTION_TICKS||harvest.tick>s.logicalTick||
     harvest.cycleTicks!==FIRST_HARVEST_CYCLE_TICKS||harvest.outcome!=='viable')fail('FIRST_HARVEST_STATE_INVALID');
  }
 }
 const evidence=row.evidence;
 if(x.soilTest===null){
  if(evidence.length)fail('FIRST_HARVEST_STATE_INVALID');
 }else if(evidence[0]?.objectiveId!=='test_the_soil'||evidence[0].kind!=='FIRST_HARVEST_SOIL_TEST'||
   evidence[0].revision!==x.soilTest.revision||evidence[0].tick!==x.soilTest.tick)fail('FIRST_HARVEST_STATE_INVALID');
 if(x.harvest){
  if(evidence.length!==2||evidence[1]?.objectiveId!==GROWTH_OBJECTIVE||evidence[1].kind!=='FIRST_HARVEST_CUT'||
   evidence[1].revision!==x.harvest.revision||evidence[1].tick!==x.harvest.tick||
    row.completedRevision!==x.harvest.revision||row.completedTick!==x.harvest.tick)fail('FIRST_HARVEST_STATE_INVALID');
 }else if(evidence.length>1||row.completedRevision!==null||row.completedTick!==null)fail('FIRST_HARVEST_STATE_INVALID');
}

/** @param {FirstHarvestState} s @param {Command} c @returns {FirstHarvestGate} */
export function previewFirstHarvest(s,c){
 if(!FIRST_HARVEST_KINDS.includes(c.kind)||c.actorId!=='pc_001'||c.origin!=='manual-ui'||Object.hasOwn(c,'gmSchema'))
  fail('FIRST_HARVEST_PLAYER_REQUIRED');
 const expected=c.kind==='FIRST_HARVEST_AMEND'?['input']:[];
 if(!exact(c.payload,expected))fail('FIRST_HARVEST_PAYLOAD_INVALID');
 profile(s);assertFirstHarvest(s);
 const row=journey(s),x=s.firstHarvest;
 if(c.kind==='FIRST_HARVEST_SOIL_TEST'){
  if(x)fail('FIRST_HARVEST_SOIL_TEST_UNAVAILABLE');
  requireAtFarm(s);
  const consultationTick=requireBoRi(s,row);
  return {kind:'FIRST_HARVEST_SOIL_TEST',revision:safeAdd(s.revision,1),fromTick:s.logicalTick,
   tick:safeAdd(s.logicalTick,ACTION_TICKS),consultationTick};
 }
 if(!x?.soilTest)fail('FIRST_HARVEST_SOIL_TEST_REQUIRED');
 if(c.kind==='FIRST_HARVEST_AMEND'){
  if(x.amendments.length>=AMENDMENTS.length)fail('FIRST_HARVEST_AMENDMENT_UNAVAILABLE');
  const input=c.payload.input;
   if(!isAmendmentInput(input))fail('FIRST_HARVEST_INPUT_INVALID');
  if(x.amendments.some(amendment=>amendment.input===input))fail('FIRST_HARVEST_AMENDMENT_UNAVAILABLE');
  if(input!==AMENDMENTS[x.amendments.length])fail('FIRST_HARVEST_INPUT_ORDER');
  requireAtPlot(s);
  return {kind:'FIRST_HARVEST_AMEND',revision:safeAdd(s.revision,1),fromTick:s.logicalTick,
   tick:safeAdd(s.logicalTick,ACTION_TICKS),input};
 }
 if(c.kind==='FIRST_HARVEST_PLANT'){
  if(x.planting)fail('FIRST_HARVEST_PLANT_UNAVAILABLE');
  if(x.amendments.length!==AMENDMENTS.length)fail('FIRST_HARVEST_SOIL_AMENDMENT_REQUIRED');
  requireAtPlot(s);
  return {kind:'FIRST_HARVEST_PLANT',revision:safeAdd(s.revision,1),fromTick:s.logicalTick,tick:safeAdd(s.logicalTick,ACTION_TICKS)};
 }
  if(c.kind==='FIRST_HARVEST_TEND'){
  if(!x.planting)fail('FIRST_HARVEST_PLANT_REQUIRED');
  if(x.tending)fail('FIRST_HARVEST_TEND_UNAVAILABLE');
  requireAtPlot(s);
  if(s.logicalTick<x.planting.tick+FIRST_HARVEST_TEND_AFTER_TICKS)fail('FIRST_HARVEST_TENDING_WINDOW_REQUIRED');
  return {kind:'FIRST_HARVEST_TEND',revision:safeAdd(s.revision,1),fromTick:s.logicalTick,tick:safeAdd(s.logicalTick,ACTION_TICKS)};
 }
 if(!x.planting)fail('FIRST_HARVEST_PLANT_REQUIRED');
 if(!x.tending)fail('FIRST_HARVEST_TENDING_REQUIRED');
 if(x.harvest)fail('FIRST_HARVEST_ALREADY_CUT');
 requireAtPlot(s);
 if(s.logicalTick<x.planting.tick+FIRST_HARVEST_CYCLE_TICKS)fail('FIRST_HARVEST_GROWTH_REQUIRED');
 return {kind:'FIRST_HARVEST_CUT',revision:safeAdd(s.revision,1),fromTick:s.logicalTick,tick:safeAdd(s.logicalTick,ACTION_TICKS)};
}

/** @param {FirstHarvestState & Record<string,unknown>} draft @param {Command} c */
export function applyFirstHarvest(draft,c){
 const gate=previewFirstHarvest(draft,c),acceptedRevision=draft.journeyQuests?.records[FIRST_HARVEST_JOURNEY_ID]?.acceptedRevision;
 if(acceptedRevision===undefined)fail('FIRST_HARVEST_JOURNEY_REQUIRED');
 if(gate.kind==='FIRST_HARVEST_SOIL_TEST'){
  const areaId=draft.actors.pc_001.areaId;
  if(!areaId)fail('FIRST_HARVEST_STATE_INVALID');
  draft.firstHarvest={version:1,policy:FIRST_HARVEST_POLICY,sourceHash:SOURCE_SHA256,mapHash:AREA_RULES_SHA256,
   journeyAcceptedRevision:acceptedRevision,soilTest:{revision:gate.revision,tick:gate.tick,
    locationId:draft.actors.pc_001.locationId,areaId,consultationTick:gate.consultationTick,soil:'depleted'},
   amendments:[],planting:null,tending:null,harvest:null};
  draft.logicalTick=gate.tick;return 'Recorded a post-acceptance depleted-soil test with Bo-Ri; no source item or regional state changed';
 }
 const x=draft.firstHarvest;if(!x)fail('FIRST_HARVEST_STATE_INVALID');
 if(gate.kind==='FIRST_HARVEST_AMEND'){
  x.amendments.push({revision:gate.revision,tick:gate.tick,input:gate.input});
  draft.logicalTick=gate.tick;return `Recorded one abstract ${gate.input} soil application; no inventory or regional stock changed`;
 }
 if(c.kind==='FIRST_HARVEST_PLANT'){
  x.planting={revision:gate.revision,tick:gate.tick,seed:'Spirit Grain Seeds'};
  draft.logicalTick=gate.tick;return 'Recorded planting one abstract Spirit Grain Seeds lot in Main Field; no seed item was created or consumed';
 }
 if(c.kind==='FIRST_HARVEST_TEND'){
  x.tending={revision:gate.revision,tick:gate.tick,action:'water'};
  draft.logicalTick=gate.tick;return 'Recorded the required local watering receipt for the growing crop';
 }
 x.harvest={revision:gate.revision,tick:gate.tick,fromTick:gate.fromTick,
  cycleTicks:FIRST_HARVEST_CYCLE_TICKS,outcome:'viable'};
 draft.logicalTick=gate.tick;
 return 'Recorded a viable local first-harvest receipt after one full growth cycle; no crop item or regional yield was granted';
}
