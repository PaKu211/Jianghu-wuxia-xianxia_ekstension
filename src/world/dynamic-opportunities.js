/** Opt-in, endpoint-sampled procedural local opportunities. No hidden canon,
 * quest rewards, model calls, RNG draws, or autonomous player actions. */
import {AREA_RULES_SHA256,AREA_PATHS,LOCATION_REGIONS} from './area-rules.js';
import {areaNeighbors,isAreaAdjacent} from './geography.js';
import {isPublicNPC,localScheduledNPCs,npcPositionAt} from './npc-autonomy.js';
import {exactKeys as exact,integer as int} from './world-contracts.js';
import {WORLD_WORK_JOBS} from './world-work.js';
import {playerAction} from '../ai/reviewed-actions.js';
export const OPPORTUNITY_KINDS=Object.freeze(['WORLD_OPPORTUNITIES_ENABLE','WORLD_OPPORTUNITIES_PAUSE','WORLD_OPPORTUNITY_ACCEPT','WORLD_OPPORTUNITY_DISMISS']);
export const OPPORTUNITY_INTERVAL=32, OPPORTUNITY_LIFETIME=96, OPPORTUNITY_CAP=32;
/** @typedef {'meet'|'visit'|'collect'} Objective */
/** @typedef {'offered'|'accepted'|'completed'|'dismissed'|'expired'|'superseded'} Status */
/** @typedef {{id:string,parentId:string|null,kind:Objective,target:string,workRevision:number|null,locationId:string,areaId:string|null,createdRevision:number,createdTick:number,status:Status,acceptedRevision:number|null,closedRevision:number|null,closedTick:number|null}} Opportunity */
/** @typedef {{version:1,enabledRevision:number,enabledTick:number,paused:boolean,lastRootTick:number,lastWageRevision:number,records:Opportunity[]}} OpportunityLedger */
/** @typedef {import('./npc-autonomy.js').NPCState & {revision:number,logicalTick:number,worldMapHash?:string,actors:Record<string,import('../core/event-contracts.js').ActorState>,sourceCombat?:{bind?:unknown},sourceStatuses?:{burn?:unknown,frost?:unknown},abilityEffects?:{active?:{bind?:unknown}},worldWork?:import('./world-work.js').WorldWorkLedger,worldOpportunities?:OpportunityLedger}} OpportunityState */
/** @typedef {import('../source-systems/gameplay-contracts.js').ActionCommand} Command */
/** @param {string} code @returns {never} */
function fail(code){throw Error(code);}
/** @param {Opportunity} r */
const open=r=>r.status==='offered'||r.status==='accepted';
/** @param {unknown} x @returns {x is string} */
const text=x=>typeof x==='string'&&x.length>0&&x.length<=120&&!/[\x00-\x1f\x7f]/.test(x);
/** @param {OpportunityState} s */
function calm(s){const p=s.actors.pc_001;return !!p?.alive&&p.hp*2>p.maxHp&&(!p.maxQi||p.qi*4>p.maxQi)&&p.meridianIntegrity>=70&&!s.npcCombat?.active&&!s.sourceCombat?.bind&&!s.sourceStatuses?.burn&&!s.sourceStatuses?.frost&&!s.abilityEffects?.active?.bind;}
/** @param {OpportunityState} s @param {Opportunity} r */
function local(s,r){const p=s.actors.pc_001;return !!p&&p.locationId===r.locationId&&(p.areaId??null)===r.areaId;}
/** @param {OpportunityState} s @param {Opportunity} r */
function available(s,r){return local(s,r)&&(r.kind==='visit'?isAreaAdjacent(r.locationId,r.areaId,r.target):r.kind==='collect'?s.worldWork?.active?.jobId===r.target&&s.worldWork?.active?.pending?.revision===r.workRevision&&localScheduledNPCs(s,{limit:32}).some(n=>n.name===WORLD_WORK_JOBS[r.target]?.issuer):localScheduledNPCs(s,{limit:32}).some(n=>n.name===r.target));}
/** @param {OpportunityState} s */
export function assertWorldOpportunities(s){
 const x=s.worldOpportunities;if(x===undefined)return;
 const bad=()=>fail('WORLD_OPPORTUNITY_STATE_INVALID');
 if(s.worldMapHash!==AREA_RULES_SHA256||!exact(x,['version','enabledRevision','enabledTick','paused','lastRootTick','lastWageRevision','records'])||x.version!==1||!int(x.enabledRevision,1,s.revision)||!int(x.enabledTick,0,s.logicalTick)||typeof x.paused!=='boolean'||!int(x.lastRootTick,x.enabledTick,s.logicalTick)||!int(x.lastWageRevision,0,s.revision)||!Array.isArray(x.records)||x.records.length>OPPORTUNITY_CAP)bad();
 let previous=x.enabledRevision,roots=0,active=0,lastRoot=x.enabledTick,lastWage=0;
 /** @type {Opportunity|null} */let root=null;
 /** @type {Opportunity|null} */let prior=null;
 for(const r of x.records){
  if(!exact(r,['id','parentId','kind','target','workRevision','locationId','areaId','createdRevision','createdTick','status','acceptedRevision','closedRevision','closedTick'])||!int(r.createdRevision,previous+1,s.revision)||!int(r.createdTick,prior?.createdTick??x.enabledTick,s.logicalTick)||r.id!==`op-${r.createdRevision}`||!text(r.locationId)||!Object.hasOwn(LOCATION_REGIONS,r.locationId)||!text(r.target)||!['meet','visit','collect'].includes(r.kind)||!['offered','accepted','completed','dismissed','expired','superseded'].includes(r.status))bad();
  const areas=/** @type {Record<string,Record<string,string[]>>} */(AREA_PATHS)[r.locationId];
  if(r.areaId===null?!!areas:!text(r.areaId)||!areas||!Object.hasOwn(areas,r.areaId))bad();
  if(r.kind==='collect'){
   const job=Object.hasOwn(WORLD_WORK_JOBS,r.target)?WORLD_WORK_JOBS[r.target]:null;
   if(!job||job.locationId!==r.locationId||r.parentId!==null||!int(r.workRevision,lastWage+1,r.createdRevision)||!s.worldWork||(r.workRevision??0)>x.lastWageRevision)bad();
   lastWage=r.workRevision??0;
   const pos=npcPositionAt(job?.issuer,r.createdTick,{seed:s.seed});if(!pos||pos.locationId!==r.locationId||(pos.areaId||null)!==r.areaId)bad();
  }else {
   if(r.workRevision!==null||(r.kind==='visit'?!isAreaAdjacent(r.locationId,r.areaId,r.target):!isPublicNPC(r.target)))bad();
   if(r.kind==='meet'){const pos=npcPositionAt(r.target,r.createdTick,{seed:s.seed});if(!pos||pos.locationId!==r.locationId||(pos.areaId||null)!==r.areaId)bad();}
  }
  if(r.parentId===null){if(prior&&open(prior))bad();if(r.createdTick-lastRoot<OPPORTUNITY_INTERVAL)bad();root=r;lastRoot=r.createdTick;roots++;}
  else if(!root||prior!==root||r.parentId!==root.id||root.status!=='completed'||root.closedRevision!==r.createdRevision||root.closedTick!==r.createdTick||root.kind===r.kind||r.kind==='collect'||root.locationId!==r.locationId||(root.kind==='visit'?r.areaId!==root.target:r.areaId!==root.areaId))bad();
  if(r.acceptedRevision!==null&&!int(r.acceptedRevision,r.createdRevision+1,s.revision))bad();
  if((r.status==='accepted'||r.status==='completed')&&r.acceptedRevision===null)bad();
  if((r.status==='offered'||r.status==='superseded')&&r.acceptedRevision!==null)bad();
  if(r.status==='superseded'&&r.kind!=='collect')bad();
  if(open(r)){active++;if(r.closedRevision!==null||r.closedTick!==null||s.logicalTick-r.createdTick>=OPPORTUNITY_LIFETIME)bad();}
  else {if(!int(r.closedRevision,(r.acceptedRevision??r.createdRevision)+1,s.revision)||!int(r.closedTick,r.createdTick,s.logicalTick))bad();if(r.status==='expired'?(r.closedTick??0)-r.createdTick<OPPORTUNITY_LIFETIME:(r.closedTick??0)-r.createdTick>=OPPORTUNITY_LIFETIME)bad();}
  if(prior?.closedRevision!=null&&(r.createdRevision<prior.closedRevision||r.createdTick<(prior.closedTick??0)))bad();
  previous=r.createdRevision;prior=r;
 }
 if(active>1||x.lastRootTick!==lastRoot||(!roots&&x.lastRootTick!==x.enabledTick))bad();
}
/** @param {OpportunityState} s @param {Command} c */
export function previewOpportunity(s,c){
 if(!OPPORTUNITY_KINDS.includes(c.kind))fail('WORLD_OPPORTUNITY_COMMAND_UNKNOWN');
 if(c.actorId!=='pc_001'||c.origin!=='manual-ui'||Object.hasOwn(c,'gmSchema'))fail('WORLD_OPPORTUNITY_PLAYER_REQUIRED');
 if(s.worldMapHash!==AREA_RULES_SHA256)fail('WORLD_OPPORTUNITY_MAP_REQUIRED');
 const x=s.worldOpportunities,d=c.payload;
 if(c.kind==='WORLD_OPPORTUNITIES_ENABLE'){if(!exact(d,[])||x)fail('WORLD_OPPORTUNITY_ENABLE_INVALID');return;}
 if(!x)fail('WORLD_OPPORTUNITY_NOT_ENABLED');
 if(c.kind==='WORLD_OPPORTUNITIES_PAUSE'){if(!exact(d,['paused'])||typeof d.paused!=='boolean'||d.paused===x.paused)fail('WORLD_OPPORTUNITY_PAUSE_INVALID');return;}
 if(!exact(d,['opportunityId'])||typeof d.opportunityId!=='string')fail('WORLD_OPPORTUNITY_PAYLOAD_INVALID');
 const r=x.records.find(r=>r.id===d.opportunityId);if(!r||!open(r))fail('WORLD_OPPORTUNITY_NOT_OPEN');
 if(c.kind==='WORLD_OPPORTUNITY_ACCEPT'&&(r.status!=='offered'||x.paused||!calm(s)||!available(s,r)))fail('WORLD_OPPORTUNITY_NOT_AVAILABLE');
}
/** @param {OpportunityState} s @param {Command} c */
export function applyOpportunity(s,c){
 previewOpportunity(s,c);const revision=s.revision+1;
 if(c.kind==='WORLD_OPPORTUNITIES_ENABLE'){s.worldOpportunities={version:1,enabledRevision:revision,enabledTick:s.logicalTick,paused:false,lastRootTick:s.logicalTick,lastWageRevision:0,records:[]};return 'Enabled optional local opportunities';}
 const x=/** @type {OpportunityLedger} */(s.worldOpportunities);
 if(c.kind==='WORLD_OPPORTUNITIES_PAUSE'){x.paused=/** @type {boolean} */(c.payload.paused);return x.paused?'Paused new local opportunities':'Resumed local opportunities';}
 const r=/** @type {Opportunity} */(x.records.find(r=>r.id===c.payload.opportunityId));
 if(c.kind==='WORLD_OPPORTUNITY_ACCEPT'){r.status='accepted';r.acceptedRevision=revision;return 'Accepted optional opportunity '+r.id;}
 r.status='dismissed';r.closedRevision=revision;r.closedTick=s.logicalTick;return 'Dismissed optional opportunity '+r.id;
}
/** @param {OpportunityState} s @param {Objective|null} wanted @param {Opportunity|null} parent */
function newOffer(s,wanted,parent){
 const x=s.worldOpportunities,p=s.actors.pc_001;if(!x||!calm(s)||!p||!Object.hasOwn(LOCATION_REGIONS,p.locationId))return null;
 const area=p.areaId??null;
 const areas=/** @type {Record<string,Record<string,string[]>>} */(AREA_PATHS)[p.locationId];
 if(area===null?!!areas:!areas||!Object.hasOwn(areas,area))return null;
 const names=localScheduledNPCs(s,{limit:32}).map(n=>n.name).filter(text).sort();
 const routes=area===null?[]:areaNeighbors(p.locationId,area).filter(a=>a!==area).sort();
 const prior=x.records.filter(r=>r.parentId===null).at(-1);
 // A committed wage is a real economic opportunity, not a fabricated reward.
 const pending=s.worldWork?.active;
 if(!wanted&&pending?.pending&&WORLD_WORK_JOBS[pending.jobId]?.locationId===p.locationId&&names.includes(WORLD_WORK_JOBS[pending.jobId].issuer)&&pending.pending.revision>x.lastWageRevision){
  return /** @type {Opportunity} */({id:`op-${s.revision+1}`,parentId:null,kind:'collect',target:pending.jobId,workRevision:pending.pending.revision,locationId:p.locationId,areaId:area,createdRevision:s.revision+1,createdTick:s.logicalTick,status:'offered',acceptedRevision:null,closedRevision:null,closedTick:null});
 }
 const kinds= wanted?[wanted]:prior?.kind==='meet'?['visit','meet']:['meet','visit'];
 for(const k of kinds){const targets=k==='meet'?names:routes;if(!targets.length)continue;const target=targets.find(t=>t!==prior?.target)??targets[0];
  /** @type {Opportunity} */const r={id:`op-${s.revision+1}`,parentId:parent?.id??null,kind:k==='meet'?'meet':'visit',target,workRevision:null,locationId:p.locationId,areaId:area,createdRevision:s.revision+1,createdTick:s.logicalTick,status:'offered',acceptedRevision:null,closedRevision:null,closedTick:null};return r;
 }
 return null;
}
/** Called only after the ordinary reducers have succeeded. Deadline is exclusive;
 * a large time skip samples the endpoint once, not an invented route history.
 * @param {OpportunityState} before @param {OpportunityState} s @param {Command} c */
export function advanceWorldOpportunities(before,s,c){
 const x=s.worldOpportunities;if(!before.worldOpportunities||!x||OPPORTUNITY_KINDS.includes(c.kind))return '';
 const r=x.records.find(open),rev=s.revision+1;
 if(r){
  if(s.logicalTick-r.createdTick>=OPPORTUNITY_LIFETIME){r.status='expired';r.closedRevision=rev;r.closedTick=s.logicalTick;return '; Optional opportunity expired: '+r.id;}
  if(r.kind==='collect'&&s.worldWork?.lastCollection?.workRevision===r.workRevision&&s.worldWork.lastCollection.revision===rev&&r.status==='offered'){
   r.status='superseded';r.closedRevision=rev;r.closedTick=s.logicalTick;return '; Unaccepted wage opportunity superseded by ordinary collection: '+r.id;
  }
  if(r.status==='accepted'&&c.actorId==='pc_001'&&playerAction(c)&&(r.kind==='collect'||local(before,r))&&(
   r.kind==='collect'?c.kind==='WORLD_WORK_COLLECT'&&s.worldWork?.lastCollection?.workRevision===r.workRevision&&s.worldWork.lastCollection.revision===rev:s.logicalTick>before.logicalTick&&(r.kind==='meet'?c.kind==='MEET_NPC'&&c.payload.name===r.target&&local(s,r):c.kind==='MOVE_AREA'&&c.payload.toArea===r.target&&s.actors.pc_001.locationId===r.locationId&&s.actors.pc_001.areaId===r.target))){
   r.status='completed';r.closedRevision=rev;r.closedTick=s.logicalTick;
   const next=!x.paused&&r.parentId===null&&(r.kind!=='collect'||local(s,r))?newOffer(s,r.kind==='meet'?'visit':'meet',r):null;
   if(next){x.records.push(next);return '; Opportunity completed: '+r.id+'; optional follow-up: '+next.id;}
   return '; Opportunity completed: '+r.id;
  }
  return '';
 }
 if(x.paused||s.logicalTick<=before.logicalTick||s.logicalTick-x.lastRootTick<OPPORTUNITY_INTERVAL||before.actors.pc_001?.locationId!==s.actors.pc_001?.locationId)return '';
 const next=newOffer(s,null,null);if(!next)return '';
 // Reserve two slots per root, evict entire completed/expired/dismissed chains.
 while(x.records.length>OPPORTUNITY_CAP-2){const n=x.records[1]?.parentId===x.records[0].id?2:1;x.records.splice(0,n);}
 x.records.push(next);x.lastRootTick=s.logicalTick;if(next.workRevision!==null)x.lastWageRevision=next.workRevision;return '; New optional local opportunity: '+next.id;
}
/** Detached player-known projection. An offscreen record is a remembered offer,
 * not evidence the NPC is still there. No private fields or new mechanics.
 * @param {OpportunityState} s */
export function worldOpportunitiesView(s){const x=s.worldOpportunities,r=x?.records.find(open);return {enabled:!!x,paused:x?.paused??false,history:(x?.records??[]).filter(r=>!open(r)).slice(-8).map(r=>({...r})),active:r?{...r,local:local(s,r),available:available(s,r),title:r.kind==='collect'?'Collect earned pay: '+WORLD_WORK_JOBS[r.target].label:r.kind==='meet'?'Meet '+r.target:'Visit '+r.target}:null};}
