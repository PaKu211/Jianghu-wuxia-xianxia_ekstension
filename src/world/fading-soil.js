/** Bounded, command-backed investigation and response for Fading Soil.
 * This local policy records the source's two objectives without simulating
 * basin-wide yields, changing the Mandate Seal, or executing world scripts. */
import {safeAdd} from '../core/crypto.js';
import {exactKeys as exact,integer as int} from './world-contracts.js';
import {SOURCE_SHA256} from '../source-systems/data/public-registry.js';
import {AREA_RULES_SHA256,AREA_PATHS} from './area-rules.js';
import {npcPositionAt} from './npc-autonomy.js';

export const FADING_SOIL_KINDS=Object.freeze(['FADING_SOIL_TRACE','FADING_SOIL_STUDY','FADING_SOIL_RESPONSE']);
export const FADING_SOIL_POLICY='fading-soil-local-v1';
export const FADING_SOIL_QUEST_ID='fading-soil';
export const FADING_SOIL_GRAIN_MASTER='Grain Master Bo-Ri';
export const FADING_SOIL_FARM=Object.freeze({location:'Spirit Grain Farm'});
export const FADING_SOIL_SITE=Object.freeze({location:'Spirit Grain Farmlands',traceArea:'Depleted Zone',hubArea:'Irrigation Hub'});
const TRACE_TICKS=4, STUDY_TICKS=4, RESPONSE_TICKS=8, SOURCE_DECLINE_PERCENT=15;
const RESPONSES=Object.freeze({
 'sustainable-farming':Object.freeze({implementation:'water-and-crop-rotation'}),
 'direct-spirit-vein-access':Object.freeze({implementation:'direct-vein-allocation'})
});
const OBJECTIVES=Object.freeze(['trace_the_soil','secure_a_response']);
/** @typedef {{revision:number,tick:number,locationId:string,areaId:string,declinePercent:number}} Trace */
/** @typedef {{revision:number,tick:number,locationId:string,areaId:string,channelsObserved:boolean,formationLinesObserved:boolean,veinInputs:'multiple',depletionDirection:'from-below'}} Study */
/** @typedef {{revision:number,tick:number,choice:'sustainable-farming'|'direct-spirit-vein-access',implementation:string,sourceQuest:string,objectives:string[]}} Response */
/** @typedef {{version:1,policy:string,sourceHash:string,trace:Trace,study:Study|null,response:Response|null}} FadingSoilLedger */
/** @typedef {{acceptedRevision:number,acceptedTick:number,completedRevision:number|null,claimedRevision:number|null}} FadingSoilQuestRecord */
/** @typedef {import('../core/kernel.js').KernelState & {fadingSoil?:FadingSoilLedger,journeyQuests?:{records:Record<string,FadingSoilQuestRecord>}}} State */
/** @typedef {import('../core/event-contracts.js').GameCommand} Command */
/** @param {string} code @returns {never} */
function fail(code){throw Error(code);}
/** @param {State} s @returns {FadingSoilQuestRecord|undefined} */
const quest=s=>s.journeyQuests?.records?.[FADING_SOIL_QUEST_ID];
/** @param {State} s */
function requireQuest(s){
 const row=quest(s);
 if(!row||row.completedRevision!==null||row.claimedRevision!==null)fail('FADING_SOIL_QUEST_REQUIRED');
 return row;
}
/** @param {State} s */
function requireProfile(s){
 if(s.rulesetId!=='murim-starter'||s.worldMapHash!==AREA_RULES_SHA256||s.sourceSystems?.format!=='jianghu-main-source-v4')fail('FADING_SOIL_PROFILE_REQUIRED');
 if(!s.actors.pc_001?.alive||s.actors.pc_001.hp<1)fail('ACTOR_INCAPACITATED');
 if(s.npcCombat?.active||s.sourceCombat?.bind||s.rpgProgression?.seclusion)fail('FADING_SOIL_SCENE_BUSY');
}
/** @param {State} s @param {string} area @param {string} code */
function requireAt(s,area,code){
 const pc=s.actors.pc_001;
 if(pc.locationId!==FADING_SOIL_SITE.location||pc.areaId!==area)fail(code);
}
/** @param {State} s @param {FadingSoilQuestRecord} row */
function requireBoRi(s,row){
 const contact=s.npcMemory?.contacts?.[FADING_SOIL_GRAIN_MASTER];
 if(!contact||contact.lastSeenTick<=row.acceptedTick)fail('FADING_SOIL_GRAIN_MASTER_REQUIRED');
 const metAt=npcPositionAt(FADING_SOIL_GRAIN_MASTER,contact.lastSeenTick-1,{seed:s.seed});
  const farmPaths=/** @type {Record<string,Record<string,unknown>>} */(AREA_PATHS)[FADING_SOIL_FARM.location];
  if(metAt?.locationId!==FADING_SOIL_FARM.location||!farmPaths?.[metAt.areaId])fail('FADING_SOIL_GRAIN_MASTER_REQUIRED');
}
if(!AREA_PATHS[FADING_SOIL_SITE.location]?.[FADING_SOIL_SITE.traceArea]||!AREA_PATHS[FADING_SOIL_SITE.location]?.[FADING_SOIL_SITE.hubArea])throw Error('FADING_SOIL_LOCATION_DRIFT');
/** @param {State} s */
export function assertFadingSoil(s){
 const x=s.fadingSoil;if(x===undefined)return;
  /** @returns {never} */
  const bad=()=>fail('FADING_SOIL_STATE_INVALID'),row=quest(s);
 if(!row||!exact(x,['version','policy','sourceHash','trace','study','response'])||x.version!==1||x.policy!==FADING_SOIL_POLICY||x.sourceHash!==SOURCE_SHA256)bad();
 const t=x.trace;
 if(!exact(t,['revision','tick','locationId','areaId','declinePercent'])||!int(t.revision,row.acceptedRevision+1,s.revision)||
  !int(t.tick,row.acceptedTick+TRACE_TICKS,s.logicalTick)||t.locationId!==FADING_SOIL_SITE.location||t.areaId!==FADING_SOIL_SITE.traceArea||t.declinePercent!==SOURCE_DECLINE_PERCENT)bad();
 let rev=t.revision,tick=t.tick;
 if(x.study){
  const a=x.study;
  if(!exact(a,['revision','tick','locationId','areaId','channelsObserved','formationLinesObserved','veinInputs','depletionDirection'])||
   !int(a.revision,rev+1,s.revision)||!int(a.tick,tick+STUDY_TICKS,s.logicalTick)||a.locationId!==FADING_SOIL_SITE.location||a.areaId!==FADING_SOIL_SITE.hubArea||
   a.channelsObserved!==true||a.formationLinesObserved!==true||a.veinInputs!=='multiple'||a.depletionDirection!=='from-below')bad();
  rev=a.revision;tick=a.tick;
 }else if(x.response)bad();
 if(x.response){
  const r=x.response,policy=RESPONSES[r.choice];
  if(!policy||!exact(r,['revision','tick','choice','implementation','sourceQuest','objectives'])||!int(r.revision,rev+1,s.revision)||
   !int(r.tick,tick+RESPONSE_TICKS,s.logicalTick)||r.implementation!==policy.implementation||r.sourceQuest!=='Spirit Farming - The Fading Soil'||
   JSON.stringify(r.objectives)!==JSON.stringify(OBJECTIVES))bad();
 }
}
/** @param {State} s @param {Command} c */
export function previewFadingSoil(s,c){
 if(!FADING_SOIL_KINDS.includes(c.kind)||c.origin!=='manual-ui'||c.actorId!=='pc_001'||Object.hasOwn(c,'gmSchema'))fail('FADING_SOIL_PLAYER_REQUIRED');
 requireProfile(s);const row=requireQuest(s);
 const expected=c.kind==='FADING_SOIL_RESPONSE'?['choice']:[];
 if(!exact(c.payload,expected))fail('FADING_SOIL_PAYLOAD_INVALID');
 const x=s.fadingSoil;
 if(c.kind==='FADING_SOIL_TRACE'){
  if(x)fail('FADING_SOIL_TRACE_UNAVAILABLE');
  requireBoRi(s,row);requireAt(s,FADING_SOIL_SITE.traceArea,'FADING_SOIL_TRACE_LOCATION_REQUIRED');safeAdd(s.logicalTick,TRACE_TICKS);return;
 }
 if(!x)fail('FADING_SOIL_TRACE_REQUIRED');
 if(c.kind==='FADING_SOIL_STUDY'){
  if(x.study)fail('FADING_SOIL_STUDY_UNAVAILABLE');
  requireAt(s,FADING_SOIL_SITE.hubArea,'FADING_SOIL_HUB_REQUIRED');safeAdd(s.logicalTick,STUDY_TICKS);return;
 }
 if(!x.study||x.response)fail('FADING_SOIL_RESPONSE_UNAVAILABLE');
  const choice=c.payload.choice;
  if(typeof choice!=='string'||!Object.hasOwn(RESPONSES,choice))fail('FADING_SOIL_RESPONSE_INVALID');
 requireAt(s,FADING_SOIL_SITE.hubArea,'FADING_SOIL_HUB_REQUIRED');safeAdd(s.logicalTick,RESPONSE_TICKS);
}
/** @param {State} s @param {Command} c */
export function applyFadingSoil(s,c){
 previewFadingSoil(s,c);
 const rev=safeAdd(s.revision,1);
 if(c.kind==='FADING_SOIL_TRACE'){
  s.logicalTick=safeAdd(s.logicalTick,TRACE_TICKS);
  s.fadingSoil={version:1,policy:FADING_SOIL_POLICY,sourceHash:SOURCE_SHA256,
   trace:{revision:rev,tick:s.logicalTick,locationId:FADING_SOIL_SITE.location,areaId:FADING_SOIL_SITE.traceArea,declinePercent:SOURCE_DECLINE_PERCENT},study:null,response:null};
  return 'Traced the source-described 15% decade-long soil-qi decline from the depleted zone toward the Irrigation Hub.';
 }
 const x=s.fadingSoil;if(!x)fail('FADING_SOIL_STATE_INVALID');
 if(c.kind==='FADING_SOIL_STUDY'){
  s.logicalTick=safeAdd(s.logicalTick,STUDY_TICKS);
  x.study={revision:rev,tick:s.logicalTick,locationId:FADING_SOIL_SITE.location,areaId:FADING_SOIL_SITE.hubArea,
   channelsObserved:true,formationLinesObserved:true,veinInputs:'multiple',depletionDirection:'from-below'};
  return 'Studied the Irrigation Hub channels and formation lines; the local investigation traces depletion to subsurface flow.';
 }
 s.logicalTick=safeAdd(s.logicalTick,RESPONSE_TICKS);
  const choice=/** @type {keyof typeof RESPONSES} */(String(c.payload.choice));
  x.response={revision:rev,tick:s.logicalTick,choice,implementation:RESPONSES[choice].implementation,sourceQuest:'Spirit Farming - The Fading Soil',objectives:[...OBJECTIVES]};
 return choice==='sustainable-farming'
  ?'Committed a local water-and-crop-rotation response with Grain Master Bo-Ri; no region-wide yield or soil recovery is simulated.'
  :'Committed a local direct-vein-allocation response with Grain Master Bo-Ri; no vein, seal, or region-wide state is altered.';
}
/** @param {State} s */
export function fadingSoilView(s){
 const x=s.fadingSoil;
 return {enabled:!!x,phase:x?.response?'resolved':x?.study?'response':x?.trace?'study':'investigate',trace:x?.trace??null,study:x?.study??null,response:x?.response??null};
}
