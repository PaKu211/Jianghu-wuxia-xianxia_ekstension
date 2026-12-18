/** A bounded, plot-local establishment cycle for Cultivation - The Spirit Garden.
 * The 96-tick cycle and two tending receipts are local policy, not source balance.
 * This records the garden taking only; it grants no harvest, reputation, or yield. */
import {safeAdd} from '../core/crypto.js';
import {exactKeys as exact,integer as int} from './world-contracts.js';
import {SOURCE_SHA256} from '../source-systems/data/public-registry.js';
import {AREA_RULES_SHA256,AREA_PATHS} from './area-rules.js';
import {SPIRIT_GARDEN_JOURNEY_ID as SPIRIT_GARDEN_SURVEY_JOURNEY_ID,SPIRIT_GARDEN_LOCATION,SPIRIT_GARDEN_AREA} from './spirit-garden-survey.js';

export const SPIRIT_GARDEN_GROWTH_KINDS=Object.freeze([
 'SPIRIT_GARDEN_PREPARE_SOIL','SPIRIT_GARDEN_PLANT','SPIRIT_GARDEN_TEND','SPIRIT_GARDEN_ESTABLISH'
]);
export const SPIRIT_GARDEN_GROWTH_POLICY='cultivation-spirit-garden-growth-v1';
export const SPIRIT_GARDEN_GROWTH_JOURNEY_ID='spirit-garden-establishment';
export const SPIRIT_GARDEN_GROWTH_CYCLE_TICKS=96;
export const SPIRIT_GARDEN_GROWTH_TEND_INTERVAL_TICKS=24;
export const SPIRIT_GARDEN_GROWTH_TENDING_COUNT=2;
export const SPIRIT_GARDEN_GROWTH_ACTION_TICKS=4;
const GROWTH_OBJECTIVE='grow_the_garden';
const HERB_KIND='qi-hungry-herbs';

if(!AREA_PATHS[SPIRIT_GARDEN_LOCATION]?.[SPIRIT_GARDEN_AREA])throw Error('SPIRIT_GARDEN_LOCATION_DRIFT');

/** @typedef {{revision:number,tick:number,locationId:string,areaId:string}} GardenStamp */
/** @typedef {GardenStamp & {herb:'qi-hungry-herbs'}} GardenPlanting */
/** @typedef {GardenStamp & {action:'tend'}} GardenTending */
/** @typedef {GardenStamp & {fromTick:number,cycleTicks:number,outcome:'established'}} GardenEstablishment */
/** @typedef {{version:1,policy:typeof SPIRIT_GARDEN_GROWTH_POLICY,sourceHash:string,mapHash:string,journeyAcceptedRevision:number,surveyClaimedRevision:number,soilPreparation:GardenStamp,planting:GardenPlanting|null,tending:GardenTending[],established:GardenEstablishment|null}} SpiritGardenGrowthLedger */
/** @typedef {import('../core/kernel.js').KernelState & {spiritGardenGrowth?:SpiritGardenGrowthLedger}} SpiritGardenGrowthState */
/** @typedef {import('../core/event-contracts.js').GameCommand} Command */
/** @typedef {{kind:string,revision:number,fromTick:number,tick:number,cycleTicks?:number,outcome?:'established'}} SpiritGardenGrowthGate */

/** @param {string} code @returns {never} */
function fail(code){throw Error(code);}
/** @param {SpiritGardenGrowthState} s @param {GardenStamp} value @param {number} revision @param {number} tick @param {number} minimumTicks @param {string[]} keys */
const validStamp=(s,value,revision,tick,minimumTicks,keys)=>exact(value,keys)&&
 int(value.revision,revision+1,s.revision)&&int(value.tick,tick+minimumTicks,s.logicalTick)&&
 value.locationId===SPIRIT_GARDEN_LOCATION&&value.areaId===SPIRIT_GARDEN_AREA;
/** @param {SpiritGardenGrowthState} s */
function profile(s){
 if(s.rulesetId!=='murim-starter'||s.worldMapHash!==AREA_RULES_SHA256||s.sourceSystems?.format!=='jianghu-main-source-v4')
  fail('SPIRIT_GARDEN_PROFILE_REQUIRED');
 const pc=s.actors.pc_001;
 if(!pc?.alive||pc.hp<1)fail('ACTOR_INCAPACITATED');
 if(s.npcCombat?.active||s.sourceCombat?.bind)fail('SPIRIT_GARDEN_SCENE_BUSY');
}
/** @param {SpiritGardenGrowthState} s */
function journey(s){
 const row=s.journeyQuests?.records[SPIRIT_GARDEN_GROWTH_JOURNEY_ID];
 if(!row||row.acceptedRevision>s.revision||row.completedRevision!==null||row.claimedRevision!==null)
  fail('SPIRIT_GARDEN_JOURNEY_REQUIRED');
 const survey=s.journeyQuests?.records[SPIRIT_GARDEN_SURVEY_JOURNEY_ID];
 if(!s.spiritGardenSurvey||!survey||survey.completedRevision===null||survey.claimedRevision===null||
  row.acceptedRevision<=survey.claimedRevision)fail('SPIRIT_GARDEN_SURVEY_REQUIRED');
 return row;
}
/** @param {SpiritGardenGrowthState} s */
function requireAtPlot(s){
 const pc=s.actors.pc_001;
 if(pc.locationId!==SPIRIT_GARDEN_LOCATION||pc.areaId!==SPIRIT_GARDEN_AREA)
  fail('SPIRIT_GARDEN_PLOT_REQUIRED');
}

/** @param {SpiritGardenGrowthState} s */
export function assertSpiritGardenGrowth(s){
 const x=s.spiritGardenGrowth;if(x===undefined)return;
 const row=s.journeyQuests?.records[SPIRIT_GARDEN_GROWTH_JOURNEY_ID];
 const survey=s.journeyQuests?.records[SPIRIT_GARDEN_SURVEY_JOURNEY_ID];
 if(!row||!survey||survey.completedRevision===null||survey.claimedRevision===null||
  row.acceptedRevision<=survey.claimedRevision||
  !exact(x,['version','policy','sourceHash','mapHash','journeyAcceptedRevision','surveyClaimedRevision','soilPreparation','planting','tending','established'])||
  x.version!==1||x.policy!==SPIRIT_GARDEN_GROWTH_POLICY||x.sourceHash!==SOURCE_SHA256||
  x.mapHash!==AREA_RULES_SHA256||x.journeyAcceptedRevision!==row.acceptedRevision||
  x.surveyClaimedRevision!==survey.claimedRevision||!Array.isArray(x.tending)||
  x.tending.length>SPIRIT_GARDEN_GROWTH_TENDING_COUNT)fail('SPIRIT_GARDEN_GROWTH_STATE_INVALID');
 let revision=row.acceptedRevision,tick=row.acceptedTick;
 const prep=x.soilPreparation;
 if(!validStamp(s,prep,revision,tick,SPIRIT_GARDEN_GROWTH_ACTION_TICKS,
  ['revision','tick','locationId','areaId']))fail('SPIRIT_GARDEN_GROWTH_STATE_INVALID');
 revision=prep.revision;tick=prep.tick;
 if(x.planting){
  const planting=x.planting;
  if(!exact(planting,['revision','tick','locationId','areaId','herb'])||
   !validStamp(s,planting,revision,tick,SPIRIT_GARDEN_GROWTH_ACTION_TICKS,
    ['revision','tick','locationId','areaId','herb'])||planting.herb!==HERB_KIND)
   fail('SPIRIT_GARDEN_GROWTH_STATE_INVALID');
  revision=planting.revision;tick=planting.tick;
 }else if(x.tending.length||x.established)fail('SPIRIT_GARDEN_GROWTH_STATE_INVALID');
 let tendingBaseTick=x.planting?.tick??tick;
 for(const care of x.tending){
  if(!x.planting||!exact(care,['revision','tick','locationId','areaId','action'])||
   !validStamp(s,care,revision,tick,SPIRIT_GARDEN_GROWTH_ACTION_TICKS,
    ['revision','tick','locationId','areaId','action'])||care.action!=='tend'||
    care.tick<tendingBaseTick+SPIRIT_GARDEN_GROWTH_TEND_INTERVAL_TICKS)
   fail('SPIRIT_GARDEN_GROWTH_STATE_INVALID');
  revision=care.revision;tick=care.tick;tendingBaseTick=care.tick;
 }
 if(x.established){
  const established=x.established;
  if(!x.planting||x.tending.length!==SPIRIT_GARDEN_GROWTH_TENDING_COUNT||
   !exact(established,['revision','tick','locationId','areaId','fromTick','cycleTicks','outcome'])||
   !validStamp(s,established,revision,tick,SPIRIT_GARDEN_GROWTH_ACTION_TICKS,
    ['revision','tick','locationId','areaId','fromTick','cycleTicks','outcome'])||
   established.fromTick<x.planting.tick+SPIRIT_GARDEN_GROWTH_CYCLE_TICKS||
   established.fromTick<tick||established.tick!==established.fromTick+SPIRIT_GARDEN_GROWTH_ACTION_TICKS||
   established.cycleTicks!==SPIRIT_GARDEN_GROWTH_CYCLE_TICKS||established.outcome!=='established')
   fail('SPIRIT_GARDEN_GROWTH_STATE_INVALID');
 }
 const evidence=row.evidence;
 if(!x.established){
  if(evidence.length||row.completedRevision!==null||row.completedTick!==null)
   fail('SPIRIT_GARDEN_GROWTH_STATE_INVALID');
 }else if(evidence.length!==1||evidence[0]?.objectiveId!==GROWTH_OBJECTIVE||
  evidence[0].kind!=='SPIRIT_GARDEN_ESTABLISH'||evidence[0].revision!==x.established.revision||
  evidence[0].tick!==x.established.tick||row.completedRevision!==x.established.revision||
  row.completedTick!==x.established.tick)fail('SPIRIT_GARDEN_GROWTH_STATE_INVALID');
}

/** @param {SpiritGardenGrowthState} s @param {Command} c @returns {SpiritGardenGrowthGate} */
export function previewSpiritGardenGrowth(s,c){
 if(!SPIRIT_GARDEN_GROWTH_KINDS.includes(c.kind)||c.actorId!=='pc_001'||c.origin!=='manual-ui'||Object.hasOwn(c,'gmSchema'))
  fail('SPIRIT_GARDEN_GROWTH_PLAYER_REQUIRED');
 if(!exact(c.payload,[]))fail('SPIRIT_GARDEN_GROWTH_PAYLOAD_INVALID');
 profile(s);assertSpiritGardenGrowth(s);
 const row=journey(s),x=s.spiritGardenGrowth;
 if(c.kind==='SPIRIT_GARDEN_PREPARE_SOIL'){
  if(x)fail('SPIRIT_GARDEN_SOIL_PREPARATION_UNAVAILABLE');
  requireAtPlot(s);
  return {kind:c.kind,revision:safeAdd(s.revision,1),fromTick:s.logicalTick,
   tick:safeAdd(s.logicalTick,SPIRIT_GARDEN_GROWTH_ACTION_TICKS)};
 }
 if(!x)fail('SPIRIT_GARDEN_SOIL_PREPARATION_REQUIRED');
 if(c.kind==='SPIRIT_GARDEN_PLANT'){
  if(x.planting)fail('SPIRIT_GARDEN_PLANT_UNAVAILABLE');
  requireAtPlot(s);
  return {kind:c.kind,revision:safeAdd(s.revision,1),fromTick:s.logicalTick,
   tick:safeAdd(s.logicalTick,SPIRIT_GARDEN_GROWTH_ACTION_TICKS)};
 }
 if(c.kind==='SPIRIT_GARDEN_TEND'){
  if(!x.planting)fail('SPIRIT_GARDEN_PLANT_REQUIRED');
  if(x.tending.length>=SPIRIT_GARDEN_GROWTH_TENDING_COUNT)fail('SPIRIT_GARDEN_TEND_UNAVAILABLE');
  requireAtPlot(s);
  const prior=x.tending.at(-1)?.tick??x.planting.tick;
  if(s.logicalTick<prior+SPIRIT_GARDEN_GROWTH_TEND_INTERVAL_TICKS)
   fail('SPIRIT_GARDEN_TENDING_WINDOW_REQUIRED');
  return {kind:c.kind,revision:safeAdd(s.revision,1),fromTick:s.logicalTick,
   tick:safeAdd(s.logicalTick,SPIRIT_GARDEN_GROWTH_ACTION_TICKS)};
 }
 if(!x.planting)fail('SPIRIT_GARDEN_PLANT_REQUIRED');
 if(x.tending.length<SPIRIT_GARDEN_GROWTH_TENDING_COUNT)fail('SPIRIT_GARDEN_TENDING_REQUIRED');
 if(x.established)fail('SPIRIT_GARDEN_ALREADY_ESTABLISHED');
 requireAtPlot(s);
 if(s.logicalTick<x.planting.tick+SPIRIT_GARDEN_GROWTH_CYCLE_TICKS)
  fail('SPIRIT_GARDEN_GROWTH_CYCLE_REQUIRED');
 return {kind:c.kind,revision:safeAdd(s.revision,1),fromTick:s.logicalTick,
  tick:safeAdd(s.logicalTick,SPIRIT_GARDEN_GROWTH_ACTION_TICKS),
  cycleTicks:SPIRIT_GARDEN_GROWTH_CYCLE_TICKS,outcome:'established'};
}

/** @param {SpiritGardenGrowthState & Record<string,unknown>} draft @param {Command} c */
export function applySpiritGardenGrowth(draft,c){
 const gate=previewSpiritGardenGrowth(draft,c),row=draft.journeyQuests?.records[SPIRIT_GARDEN_GROWTH_JOURNEY_ID];
 if(!row)fail('SPIRIT_GARDEN_JOURNEY_REQUIRED');
 const stamp={revision:gate.revision,tick:gate.tick,locationId:draft.actors.pc_001.locationId,
  areaId:draft.actors.pc_001.areaId??''};
 if(gate.kind==='SPIRIT_GARDEN_PREPARE_SOIL'){
  const survey=draft.journeyQuests?.records[SPIRIT_GARDEN_SURVEY_JOURNEY_ID];
  if(survey?.claimedRevision===null||survey?.claimedRevision===undefined)fail('SPIRIT_GARDEN_SURVEY_REQUIRED');
  draft.spiritGardenGrowth={version:1,policy:SPIRIT_GARDEN_GROWTH_POLICY,sourceHash:SOURCE_SHA256,
   mapHash:AREA_RULES_SHA256,journeyAcceptedRevision:row.acceptedRevision,
   surveyClaimedRevision:survey.claimedRevision,soilPreparation:stamp,planting:null,tending:[],established:null};
  draft.logicalTick=gate.tick;
   return 'Prepared the depleted soil in Garden of Ages; no nutrient diagnosis or regional state changed';
 }
 const growth=draft.spiritGardenGrowth;if(!growth)fail('SPIRIT_GARDEN_GROWTH_STATE_INVALID');
 if(gate.kind==='SPIRIT_GARDEN_PLANT'){
  growth.planting={...stamp,herb:HERB_KIND};
  draft.logicalTick=gate.tick;
  return 'Planted an abstract qi-hungry herb bed; no seed item was consumed or herb yield created';
 }
 if(gate.kind==='SPIRIT_GARDEN_TEND'){
  growth.tending.push({...stamp,action:'tend'});
  draft.logicalTick=gate.tick;
  return 'Recorded one local tending receipt for the qi-hungry herb bed';
 }
 growth.established={...stamp,fromTick:gate.fromTick,cycleTicks:gate.cycleTicks??0,outcome:'established'};
 draft.logicalTick=gate.tick;
 return `Recorded the local spirit garden taking after a ${SPIRIT_GARDEN_GROWTH_CYCLE_TICKS}-tick growth cycle; no harvest, reputation, reward, or regional effect was granted`;
}
