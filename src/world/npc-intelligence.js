/** M3.5: bounded, public-only information provenance and local NPC intent hints.
 * Reports are explicitly player-reported or simulated local relays: NOT proof
 * of knowledge, belief, dialogue, or newly authored canon. No model calls.
 */
import {LIVING_INDEX_SHA256} from './living-index.js';
import {AREA_RULES_SHA256} from './area-rules.js';
import {localWorldPulse,validateWorldPulse} from './living-world.js';
import {isPublicNPC,localScheduledNPCs} from './npc-autonomy.js';

export const NEWS_MAX_REPORTS=8;
export const NEWS_MAX_RECIPIENTS=12;
export const NEWS_MAX_LOG=24;
import {plainRecord as rec,exactKeys as exact,integer as safeInt} from './world-contracts.js';
/** @typedef {import('./social-contracts.js').Pulse} Pulse */
/** @typedef {import('./social-contracts.js').SocialState} SocialState */
/** @typedef {import('./social-contracts.js').Report} Report */
/** @typedef {import('./social-contracts.js').ReportRow} ReportRow */
/** @typedef {import('./social-contracts.js').InformationLedger} InformationLedger */
const refFields=['id','tick','kind','regionId','locationId','areaId','name'];
const rowFields=['pulse','holders'];
const logFields=['pulseId','from','to','tick','channel'];
/** @param {Pulse} pulse @param {number} tick */
const validPulse=(pulse,tick)=>{
  if(!exact(pulse,refFields)||pulse.tick>tick)return false;
  try {validateWorldPulse({version:1,indexHash:LIVING_INDEX_SHA256,lastPulseTick:pulse.tick,entries:[pulse]});return true;}
  catch{return false;}
};
/** @returns {InformationLedger} */
export function emptyInformationEvidence(){return {version:1,indexHash:LIVING_INDEX_SHA256,mapHash:AREA_RULES_SHA256,reports:[],recent:[]};}
/** Every saved report has a valid authored-public origin; all holders are public. */
/** @param {InformationLedger|undefined} value @param {number} tick */
export function validateInformationEvidence(value,tick){
  if(value===undefined)return true;
  if(!exact(value,['version','indexHash','mapHash','reports','recent'])||value.version!==1||
    value.indexHash!==LIVING_INDEX_SHA256||value.mapHash!==AREA_RULES_SHA256||!safeInt(tick)||
    !Array.isArray(value.reports)||value.reports.length>NEWS_MAX_REPORTS||
    !Array.isArray(value.recent)||value.recent.length>NEWS_MAX_LOG)throw Error('INFORMATION_EVIDENCE_INVALID');
  /** @type {Map<string,Report>} */
  const reports=new Map();
  for(const row of value.reports){
    if(!exact(row,rowFields)||!validPulse(row.pulse,tick)||!rec(row.holders)||
       Object.keys(row.holders).length<1||Object.keys(row.holders).length>NEWS_MAX_RECIPIENTS||reports.has(row.pulse.id))throw Error('INFORMATION_EVIDENCE_INVALID');
    for(const [name,heard] of Object.entries(row.holders)){
      if(!isPublicNPC(name)||!safeInt(heard)||heard<=row.pulse.tick||heard>tick)throw Error('INFORMATION_EVIDENCE_INVALID');
    }
    reports.set(row.pulse.id,row);
  }
  let prev=-1;
  for(const event of value.recent){
    if(!exact(event,logFields)||typeof event.pulseId!=='string'||!['PLAYER_REPORT','SIMULATED_LOCAL_RELAY'].includes(event.channel)||
      !safeInt(event.tick)||event.tick>tick||event.tick<prev||!isPublicNPC(event.to)||!reports.has(event.pulseId)||
      (event.channel==='PLAYER_REPORT'?event.from!=='pc_001':!isPublicNPC(event.from)||event.from===event.to)||
      (reports.get(event.pulseId)?.holders[event.to]??Infinity)>event.tick)throw Error('INFORMATION_EVIDENCE_INVALID');
    prev=event.tick;
  }
  return true;
}
/** @param {SocialState} state @param {unknown} name @param {unknown} pulseId */
export function checkPublicReport(state,name,pulseId){
  if(typeof name!=='string'||name.length>120||typeof pulseId!=='string'||pulseId.length>90)throw Error('PUBLIC_REPORT_INVALID');
  const nearby=localScheduledNPCs(state,{limit:32});
  if(!nearby.some(n=>n.name===name))throw Error('REPORT_RECIPIENT_NOT_PRESENT');
  if(!state.npcMemory?.contacts?.[name]?.visits)throw Error('REPORT_MEETING_REQUIRED');
  const pulse=localWorldPulse(state,1).find(p=>p.id===pulseId);
  if(!pulse||!validPulse(pulse,state.logicalTick))throw Error('REPORT_NOT_OBSERVED');
  const evidence=state.informationEvidence??emptyInformationEvidence();
  validateInformationEvidence(evidence,state.logicalTick);
  if(evidence.reports.some(r=>r.pulse.id===pulseId&&Object.hasOwn(r.holders,name)))throw Error('REPORT_ALREADY_SHARED');
  return {pulse,npc:nearby.find(n=>n.name===name)};
}
/** @param {InformationLedger} evidence @param {ReportRow} event @returns {InformationLedger} */
function pushLog(evidence,event){
  const allowed=new Set(evidence.reports.map(r=>r.pulse.id));
  return {...evidence,recent:[...evidence.recent,event].filter(x=>allowed.has(x.pulseId)).slice(-NEWS_MAX_LOG)};
}
/** @param {SocialState} state @param {string} name @param {string} pulseId @param {number} nextTick */
export function recordPublicReport(state,name,pulseId,nextTick){
  if(!safeInt(nextTick)||nextTick!==state.logicalTick+1)throw Error('PUBLIC_REPORT_INVALID');
  const {pulse}=checkPublicReport(state,name,pulseId);
  const prior=state.informationEvidence??emptyInformationEvidence();
  let reports=prior.reports.map(row=>({pulse:row.pulse,holders:{...row.holders}}));
  let row=reports.find(r=>r.pulse.id===pulseId);
  if(!row){row={pulse:{...pulse},holders:{}};reports.push(row);}
  if(Object.keys(row.holders).length>=NEWS_MAX_RECIPIENTS)throw Error('REPORT_RECIPIENT_CAP');
  row.holders[name]=nextTick;
  reports=reports.slice(-NEWS_MAX_REPORTS);
  const value=pushLog({...prior,reports},{pulseId,from:'pc_001',to:name,tick:nextTick,channel:'PLAYER_REPORT'});
  validateInformationEvidence(value,nextTick);return value;
}
/** At most one simulated relay per actual committed turn. Co-located, met
 * NPCs only; a two-tick minimum delay prevents instant omniscience.
 * Long WAIT does NOT generate thousands of messages or invisible travel.
 */
/** @param {SocialState} previous @param {SocialState} next */
export function advanceInformationEvidence(previous,next){
  const prior=next.informationEvidence??previous.informationEvidence??emptyInformationEvidence();
  validateInformationEvidence(prior,next.logicalTick);
  if(next.logicalTick<=previous.logicalTick||!prior.reports.length)return prior;
  const nearby=localScheduledNPCs(next,{limit:32}).filter(n=>next.npcMemory?.contacts?.[n.name]?.visits)
    .sort((a,b)=>a.name.localeCompare(b.name,'en'));
  if(nearby.length<2)return prior;
  for(const report of prior.reports){
    if(Object.keys(report.holders).length>=NEWS_MAX_RECIPIENTS)continue;
    const sender=nearby.find(n=>Object.hasOwn(report.holders,n.name)&&next.logicalTick-report.holders[n.name]>=2);
    const receiver=nearby.find(n=>!Object.hasOwn(report.holders,n.name));
    if(!sender||!receiver)continue;
    const reports=prior.reports.map(r=>r.pulse.id===report.pulse.id?{
      pulse:r.pulse,holders:{...r.holders,[receiver.name]:next.logicalTick}}:r);
    const value=pushLog({...prior,reports},{pulseId:report.pulse.id,from:sender.name,to:receiver.name,
      tick:next.logicalTick,channel:'SIMULATED_LOCAL_RELAY'});
    validateInformationEvidence(value,next.logicalTick);return value;
  }
  return prior;
}
/** These are optional, non-authoritative intentions, NOT actions/dialogue. */
/** @param {SocialState} state @param {{limit?:number}} options */
export function localNPCIntents(state,{limit=2}={}){
  const max=Math.max(0,Math.min(4,Number.isFinite(limit)?Math.floor(limit):2));
  if(!max)return [];
  const local=localScheduledNPCs(state,{limit:32}).filter(n=>state.npcMemory?.contacts?.[n.name]?.visits);
  const reports=state.informationEvidence?.reports??[];
  return local.slice(0,max).map(n=>{
    const rumor=reports.find(r=>Object.hasOwn(r.holders,n.name));
    const social=state.socialEvidence?.contacts?.[n.name];
    return {name:n.name,kind:rumor?'MAY_DISCUSS_REPORTED_PRESENCE':
      social?.lastResponse==='WILL_DISCUSS'?'OPEN_TO_PREVIOUS_TOPIC':'CONTINUES_ROUTINE',
      pulseId:rumor?.pulse.id??null,topic:social?.lastResponse==='WILL_DISCUSS'?social.lastTopic:null};
  });
}
/** @param {SocialState} state @param {{limit?:number}} options */
export function localNewsEvidence(state,{limit=1}={}){
  const max=Math.max(0,Math.min(3,Number.isFinite(limit)?Math.floor(limit):1));
  if(!max)return [];
  const nearby=new Set(localScheduledNPCs(state,{limit:32}).map(n=>n.name));
  return (state.informationEvidence?.recent??[]).filter(r=>nearby.has(r.to)).slice(-max).map(r=>({...r}));
}
