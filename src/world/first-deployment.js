/** Bounded, opt-in local implementation of Sealed Heaven's First Deployment.
 * The event is deterministic and command-backed; it never executes source scripts. */
import {safeAdd} from '../core/crypto.js';
import {exactKeys as exact,integer as int} from './world-contracts.js';
import {SOURCE_SHA256} from '../source-systems/data/public-registry.js';
import {AREA_RULES_SHA256,AREA_PATHS} from './area-rules.js';
import {npcPositionAt} from './npc-autonomy.js';

export const FIRST_DEPLOYMENT_KINDS=Object.freeze([
 'FIRST_DEPLOYMENT_DRILL','FIRST_DEPLOYMENT_START','FIRST_DEPLOYMENT_RECON',
 'FIRST_DEPLOYMENT_HOLD','FIRST_DEPLOYMENT_DECIDE','FIRST_DEPLOYMENT_JUDGMENT'
]);
export const FIRST_DEPLOYMENT_EVENT='nq_first_deployment';
export const FIRST_DEPLOYMENT_POLICY='first-deployment-local-v1';
export const FIRST_DEPLOYMENT_QUEST_ID='first-deployment';
export const FIRST_DEPLOYMENT_SERGEANT='Sergeant Jin Soo-Yeon';
export const FIRST_DEPLOYMENT_DRILLS=Object.freeze(['spear-wall','shield-spear-combination']);
export const FIRST_DEPLOYMENT_SITE=Object.freeze({location:'Spirit Grain Farmlands',area:'Golden Fields'});
const DRILL_SITE=Object.freeze({location:'Iron Gate Fortress',area:'Drill Ground'});
const DRILL_TICKS=8, RECON_TICKS=1, HOLD_TICKS=4, DECISION_TICKS=1, JUDGMENT_TICKS=1;
const HOLD_DAMAGE=2, SQUAD_SIZE=4;
if(!AREA_PATHS[DRILL_SITE.location]?.[DRILL_SITE.area]||!AREA_PATHS[FIRST_DEPLOYMENT_SITE.location]?.[FIRST_DEPLOYMENT_SITE.area])throw Error('FIRST_DEPLOYMENT_LOCATION_DRIFT');
const DECISIONS=Object.freeze({
 'obey-orders':Object.freeze({damage:4,casualties:2,judgment:'disciplined'}),
 'independent-action':Object.freeze({damage:8,casualties:1,judgment:'tactically-effective'})
});
const OBJECTIVES=Object.freeze(['finish_the_drill','hold_or_break']);
/** @typedef {{revision:number,tick:number}} Stamp */
/** @typedef {{formation:string,revision:number,tick:number}} DrillReceipt */
/** @typedef {{revision:number,tick:number,locationId:string,areaId:string,drillRevision:number,squadSize:number,hpAtStart:number}} Start */
/** @typedef {{revision:number,tick:number,coordinatedSpecies:number,threatCohorts:number,demonicCorruptionObserved:boolean}} Recon */
/** @typedef {{revision:number,tick:number,integrityBefore:number,integrityAfter:number,playerHpBefore:number,playerHpAfter:number}} FormationBreak */
/** @typedef {{revision:number,tick:number,choice:'obey-orders'|'independent-action'}} Decision */
/** @typedef {{revision:number,tick:number,playerHpBefore:number,playerHpAfter:number,damage:number,casualties:number,survived:boolean,jinJudgment:string}} Aftermath */
/** @typedef {{revision:number,tick:number,eventId:string,objectives:string[],startRevision:number,drillRevision:number,reconRevision:number,formationBreakRevision:number,decisionRevision:number,aftermathRevision:number,choice:string,path:'accept-insignia'|'go-own-way',casualties:number,jinJudgment:string,survived:true}} Terminal */
/** @typedef {{start:Start,recon:Recon|null,formationBreak:FormationBreak|null,decision:Decision|null,aftermath:Aftermath|null,terminal:Terminal|null}} Run */
/** @typedef {{version:1,policy:string,sourceHash:string,drills:DrillReceipt[],drillCompleted:Stamp|null,run:Run|null}} FirstDeploymentLedger */
/** @typedef {import('../core/kernel.js').KernelState & {firstDeployment?:FirstDeploymentLedger}} State */
/** @typedef {import('../core/event-contracts.js').GameCommand} Command */

/** @param {string} code @returns {never} */
function fail(code){throw Error(code);}
/** @param {State} s */
const acceptedQuest=s=>s.journeyQuests?.records?.[FIRST_DEPLOYMENT_QUEST_ID];
/** @param {State} s */
function requireQuest(s){
 const row=acceptedQuest(s);
 if(!row||row.completedRevision!==null||row.claimedRevision!==null)fail('FIRST_DEPLOYMENT_QUEST_REQUIRED');
 return row;
}
/** @param {State} s */
function requireProfile(s){
 if(s.rulesetId!=='murim-starter'||s.worldMapHash!==AREA_RULES_SHA256||s.sourceSystems?.format!=='jianghu-main-source-v4')fail('FIRST_DEPLOYMENT_PROFILE_REQUIRED');
 const pc=s.actors.pc_001;
 if(!pc?.alive||pc.hp<1)fail('ACTOR_INCAPACITATED');
 if(s.npcCombat?.active||s.sourceCombat?.bind||s.rpgProgression?.seclusion)fail('FIRST_DEPLOYMENT_SCENE_BUSY');
}
/** @param {State} s @param {{location:string,area:string}} site @param {string} code */
function requireAt(s,site,code){
 const pc=s.actors.pc_001;
 if(pc.locationId!==site.location||pc.areaId!==site.area)fail(code);
}
/** @param {State} s */
function requireSergeantContact(s){
 const contact=s.npcMemory?.contacts?.[FIRST_DEPLOYMENT_SERGEANT],row=requireQuest(s);
 if(!contact||contact.lastSeenTick<=row.acceptedTick)fail('FIRST_DEPLOYMENT_SERGEANT_REQUIRED');
 const metAt=npcPositionAt(FIRST_DEPLOYMENT_SERGEANT,contact.lastSeenTick-1,{seed:s.seed});
 if(metAt?.locationId!==DRILL_SITE.location||metAt.areaId!==DRILL_SITE.area)fail('FIRST_DEPLOYMENT_SERGEANT_REQUIRED');
}
/** @param {State} s */
function currentPhase(s){
 const l=s.firstDeployment,r=l?.run;
 if(!l?.drillCompleted)return 'drilling';
 if(!r)return 'ready-to-deploy';
 if(!r.recon)return 'deployed';
 if(!r.formationBreak)return 'recon';
 if(!r.decision)return 'decision';
 if(!r.aftermath?.survived)return 'failed';
 if(!r.terminal)return 'judgment';
 return 'completed';
}
/** The local encounter models three coordinated threat fronts, not persistent NPC actors.
 * Squad size, damage, casualties, and the two consequences are explicit local rules. */
/** @param {State} s */
export function assertFirstDeployment(s){
 const l=s.firstDeployment;if(l===undefined)return;
  /** @returns {never} */
  const bad=()=>fail('FIRST_DEPLOYMENT_STATE_INVALID');
 if(!s.journeyQuests||!exact(l,['version','policy','sourceHash','drills','drillCompleted','run'])||l.version!==1||l.policy!==FIRST_DEPLOYMENT_POLICY||l.sourceHash!==SOURCE_SHA256||
  !Array.isArray(l.drills)||l.drills.length>FIRST_DEPLOYMENT_DRILLS.length)bad();
 const q=acceptedQuest(s);if(!q||q.acceptedRevision>=l.drills[0]?.revision)bad();
 let previousRevision=q.acceptedRevision,previousTick=q.acceptedTick;
 for(let i=0;i<l.drills.length;i++){
  const d=l.drills[i];
  if(!exact(d,['formation','revision','tick'])||d.formation!==FIRST_DEPLOYMENT_DRILLS[i]||!int(d.revision,previousRevision+1,s.revision)||!int(d.tick,previousTick+DRILL_TICKS,s.logicalTick))bad();
  previousRevision=d.revision;previousTick=d.tick;
 }
  if(l.drills.length===2){
   if(!l.drillCompleted||!exact(l.drillCompleted,['revision','tick'])||l.drillCompleted.revision!==previousRevision||l.drillCompleted.tick!==previousTick)bad();
 }else if(l.drillCompleted!==null)bad();
 if(l.run===null)return;
 if(l.drills.length!==2||!l.drillCompleted)bad();
 const r=l.run,b=r.start;
 if(!exact(r,['start','recon','formationBreak','decision','aftermath','terminal'])||
  !exact(b,['revision','tick','locationId','areaId','drillRevision','squadSize','hpAtStart'])||
  !int(b.revision,l.drillCompleted.revision+1,s.revision)||!int(b.tick,l.drillCompleted.tick+1,s.logicalTick)||
  b.locationId!==FIRST_DEPLOYMENT_SITE.location||b.areaId!==FIRST_DEPLOYMENT_SITE.area||
  b.drillRevision!==l.drillCompleted.revision||b.squadSize!==SQUAD_SIZE||!int(b.hpAtStart,1))bad();
 let rev=b.revision,tick=b.tick;
 if(r.recon){
  const x=r.recon;
  if(!exact(x,['revision','tick','coordinatedSpecies','threatCohorts','demonicCorruptionObserved'])||!int(x.revision,rev+1,s.revision)||!int(x.tick,tick+RECON_TICKS,s.logicalTick)||
   x.coordinatedSpecies!==3||x.threatCohorts!==3||x.demonicCorruptionObserved!==true)bad();
  rev=x.revision;tick=x.tick;
 }else if(r.formationBreak||r.decision||r.aftermath||r.terminal)bad();
 if(r.formationBreak){
  const x=r.formationBreak;
  if(!exact(x,['revision','tick','integrityBefore','integrityAfter','playerHpBefore','playerHpAfter'])||!int(x.revision,rev+1,s.revision)||!int(x.tick,tick+HOLD_TICKS,s.logicalTick)||
   x.integrityBefore!==6||x.integrityAfter!==0||!int(x.playerHpBefore,3)||x.playerHpAfter!==x.playerHpBefore-HOLD_DAMAGE)bad();
  rev=x.revision;tick=x.tick;
 }else if(r.decision||r.aftermath||r.terminal)bad();
 if(r.decision){
  const x=r.decision;
  if(!exact(x,['revision','tick','choice'])||!Object.hasOwn(DECISIONS,x.choice)||!int(x.revision,rev+1,s.revision)||!int(x.tick,tick+DECISION_TICKS,s.logicalTick))bad();
   const policy=DECISIONS[x.choice],a=r.aftermath;
   if(!a||!exact(a,['revision','tick','playerHpBefore','playerHpAfter','damage','casualties','survived','jinJudgment'])||a.revision!==x.revision||a.tick!==x.tick||
   !int(a.playerHpBefore,1)||a.damage!==policy.damage||a.playerHpAfter!==Math.max(0,a.playerHpBefore-a.damage)||a.casualties!==policy.casualties||
   a.casualties<0||a.casualties>SQUAD_SIZE||a.survived!==(a.playerHpAfter>0)||a.jinJudgment!==policy.judgment)bad();
  rev=x.revision;tick=x.tick;
 }else if(r.aftermath||r.terminal)bad();
 if(r.aftermath&&!r.decision)bad();
 if(r.terminal){
  const x=r.terminal,choice=r.decision?.choice,path=x.path;
  if(!r.aftermath?.survived||!['accept-insignia','go-own-way'].includes(path)||(path==='accept-insignia'&&choice!=='obey-orders')||
   !exact(x,['revision','tick','eventId','objectives','startRevision','drillRevision','reconRevision','formationBreakRevision','decisionRevision','aftermathRevision','choice','path','casualties','jinJudgment','survived'])||
   !int(x.revision,rev+1,s.revision)||!int(x.tick,tick+JUDGMENT_TICKS,s.logicalTick)||x.eventId!==FIRST_DEPLOYMENT_EVENT||
   JSON.stringify(x.objectives)!==JSON.stringify(OBJECTIVES)||x.startRevision!==b.revision||x.drillRevision!==l.drillCompleted.revision||
   x.reconRevision!==r.recon?.revision||x.formationBreakRevision!==r.formationBreak?.revision||x.decisionRevision!==r.decision?.revision||
   x.aftermathRevision!==r.aftermath.revision||x.choice!==choice||x.casualties!==r.aftermath.casualties||
   x.jinJudgment!==r.aftermath.jinJudgment||x.survived!==true)bad();
 }else if(r.aftermath?.survived===false) {
  // An incapacitated deployment has no judgment or completion receipt.
 }
}
/** @param {State} s @param {Command} c */
export function previewFirstDeployment(s,c){
 if(!FIRST_DEPLOYMENT_KINDS.includes(c.kind)||c.origin!=='manual-ui'||c.actorId!=='pc_001'||Object.hasOwn(c,'gmSchema'))fail('FIRST_DEPLOYMENT_PLAYER_REQUIRED');
 requireProfile(s);requireQuest(s);
 const expected=c.kind==='FIRST_DEPLOYMENT_DRILL'?['formation']:c.kind==='FIRST_DEPLOYMENT_DECIDE'?['choice']:c.kind==='FIRST_DEPLOYMENT_JUDGMENT'?['path']:[];
 if(!exact(c.payload,expected))fail('FIRST_DEPLOYMENT_PAYLOAD_INVALID');
 const l=s.firstDeployment,r=l?.run;
 if(c.kind==='FIRST_DEPLOYMENT_DRILL'){
  if(r||l?.drillCompleted)fail('FIRST_DEPLOYMENT_DRILL_UNAVAILABLE');
  const next=FIRST_DEPLOYMENT_DRILLS[l?.drills.length??0];
  if(c.payload.formation!==next)fail('FIRST_DEPLOYMENT_DRILL_ORDER');
  requireAt(s,DRILL_SITE,'FIRST_DEPLOYMENT_DRILL_LOCATION_REQUIRED');requireSergeantContact(s);
  safeAdd(s.logicalTick,DRILL_TICKS);return;
 }
 if(!l?.drillCompleted)fail('FIRST_DEPLOYMENT_DRILL_REQUIRED');
 if(c.kind==='FIRST_DEPLOYMENT_START'){
  if(r)fail('FIRST_DEPLOYMENT_ALREADY_DEPLOYED');
  requireAt(s,FIRST_DEPLOYMENT_SITE,'FIRST_DEPLOYMENT_SITE_REQUIRED');safeAdd(s.logicalTick,1);return;
 }
 if(!r||r.terminal||r.aftermath?.survived===false)fail('FIRST_DEPLOYMENT_EVENT_NOT_ACTIVE');
 if(c.kind==='FIRST_DEPLOYMENT_RECON'){
  if(r.recon)fail('FIRST_DEPLOYMENT_RECON_UNAVAILABLE');
  requireAt(s,FIRST_DEPLOYMENT_SITE,'FIRST_DEPLOYMENT_SITE_REQUIRED');safeAdd(s.logicalTick,RECON_TICKS);return;
 }
 if(c.kind==='FIRST_DEPLOYMENT_HOLD'){
  if(!r.recon||r.formationBreak)fail('FIRST_DEPLOYMENT_HOLD_UNAVAILABLE');
  requireAt(s,FIRST_DEPLOYMENT_SITE,'FIRST_DEPLOYMENT_SITE_REQUIRED');
  if(s.actors.pc_001.hp<=HOLD_DAMAGE)fail('FIRST_DEPLOYMENT_VITALITY_REQUIRED');
  safeAdd(s.logicalTick,HOLD_TICKS);return;
 }
 if(c.kind==='FIRST_DEPLOYMENT_DECIDE'){
  if(!r.formationBreak||r.decision)fail('FIRST_DEPLOYMENT_DECISION_UNAVAILABLE');
   if(typeof c.payload.choice!=='string'||!Object.hasOwn(DECISIONS,c.payload.choice))fail('FIRST_DEPLOYMENT_CHOICE_INVALID');
  requireAt(s,FIRST_DEPLOYMENT_SITE,'FIRST_DEPLOYMENT_SITE_REQUIRED');safeAdd(s.logicalTick,DECISION_TICKS);return;
 }
 if(c.kind==='FIRST_DEPLOYMENT_JUDGMENT'){
  if(!r.aftermath?.survived||r.terminal)fail('FIRST_DEPLOYMENT_JUDGMENT_UNAVAILABLE');
   if(typeof c.payload.path!=='string'||!['accept-insignia','go-own-way'].includes(c.payload.path)||(c.payload.path==='accept-insignia'&&r.decision?.choice!=='obey-orders'))fail('FIRST_DEPLOYMENT_PATH_INVALID');
  requireAt(s,FIRST_DEPLOYMENT_SITE,'FIRST_DEPLOYMENT_SITE_REQUIRED');
  safeAdd(s.logicalTick,JUDGMENT_TICKS);return;
 }
 fail('FIRST_DEPLOYMENT_PAYLOAD_INVALID');
}
/** @param {State} s @param {Command} c */
export function applyFirstDeployment(s,c){
 previewFirstDeployment(s,c);
 let l=s.firstDeployment;
 if(c.kind==='FIRST_DEPLOYMENT_DRILL'){
  if(!l)l=s.firstDeployment={version:1,policy:FIRST_DEPLOYMENT_POLICY,sourceHash:SOURCE_SHA256,drills:[],drillCompleted:null,run:null};
  s.logicalTick=safeAdd(s.logicalTick,DRILL_TICKS);
  const receipt={formation:String(c.payload.formation),revision:safeAdd(s.revision,1),tick:s.logicalTick};
  l.drills.push(receipt);
  if(l.drills.length===FIRST_DEPLOYMENT_DRILLS.length)l.drillCompleted={revision:receipt.revision,tick:receipt.tick};
  return `Completed Sergeant Jin Soo-Yeon's ${receipt.formation} formation drill; no skill level, equipment, faction status, or reward granted.`;
 }
 if(!l)fail('FIRST_DEPLOYMENT_STATE_INVALID');
 if(c.kind==='FIRST_DEPLOYMENT_START'){
  s.logicalTick=safeAdd(s.logicalTick,1);
  l.run={start:{revision:safeAdd(s.revision,1),tick:s.logicalTick,locationId:FIRST_DEPLOYMENT_SITE.location,areaId:FIRST_DEPLOYMENT_SITE.area,drillRevision:l.drillCompleted?.revision??0,squadSize:SQUAD_SIZE,hpAtStart:s.actors.pc_001.hp},recon:null,formationBreak:null,decision:null,aftermath:null,terminal:null};
  return `Deployed a ${SQUAD_SIZE}-person Vanguard squad to the Central Plains grain fields; local field scenario begun.`;
 }
 const r=l.run;if(!r)fail('FIRST_DEPLOYMENT_STATE_INVALID');
 if(c.kind==='FIRST_DEPLOYMENT_RECON'){
  s.logicalTick=safeAdd(s.logicalTick,RECON_TICKS);
  r.recon={revision:safeAdd(s.revision,1),tick:s.logicalTick,coordinatedSpecies:3,threatCohorts:3,demonicCorruptionObserved:true};
  return 'Observed three beast fronts coordinating across species and unmistakable demonic corruption; this is not ordinary animal behavior.';
 }
 if(c.kind==='FIRST_DEPLOYMENT_HOLD'){
  const pc=s.actors.pc_001,playerHpBefore=pc.hp;
  s.logicalTick=safeAdd(s.logicalTick,HOLD_TICKS);pc.hp-=HOLD_DAMAGE;pc.alive=pc.hp>0;
  r.formationBreak={revision:safeAdd(s.revision,1),tick:s.logicalTick,integrityBefore:6,integrityAfter:0,playerHpBefore,playerHpAfter:pc.hp};
  return 'Held the line under coordinated pressure; the Spear Wall formation broke and left the orders-versus-judgment decision to you.';
 }
 if(c.kind==='FIRST_DEPLOYMENT_DECIDE'){
  const pc=s.actors.pc_001,choice=/** @type {'obey-orders'|'independent-action'} */(String(c.payload.choice)),policy=DECISIONS[choice],playerHpBefore=pc.hp;
  s.logicalTick=safeAdd(s.logicalTick,DECISION_TICKS);pc.hp=Math.max(0,pc.hp-policy.damage);pc.alive=pc.hp>0;
  r.decision={revision:safeAdd(s.revision,1),tick:s.logicalTick,choice};
  r.aftermath={revision:safeAdd(s.revision,1),tick:s.logicalTick,playerHpBefore,playerHpAfter:pc.hp,damage:policy.damage,casualties:policy.casualties,survived:pc.alive,jinJudgment:policy.judgment};
  return pc.alive
   ?`Deployment resolved: ${choice}; ${policy.casualties} squad casualties, ${pc.hp} HP, Jin's field judgment recorded. Choose the insignia path or go your own way.`
   :`Deployment failed: ${choice} left you incapacitated; ${policy.casualties} squad casualties recorded, no Jin judgment or quest completion.`;
 }
 if(c.kind==='FIRST_DEPLOYMENT_JUDGMENT'){
  s.logicalTick=safeAdd(s.logicalTick,JUDGMENT_TICKS);
  const path=/** @type {'accept-insignia'|'go-own-way'} */(String(c.payload.path));
  r.terminal={revision:safeAdd(s.revision,1),tick:s.logicalTick,eventId:FIRST_DEPLOYMENT_EVENT,objectives:[...OBJECTIVES],startRevision:r.start.revision,drillRevision:l.drillCompleted?.revision??0,
   reconRevision:r.recon?.revision??0,formationBreakRevision:r.formationBreak?.revision??0,decisionRevision:r.decision?.revision??0,aftermathRevision:r.aftermath?.revision??0,
   choice:r.decision?.choice??'',path,casualties:r.aftermath?.casualties??0,jinJudgment:r.aftermath?.jinJudgment??'',survived:true};
  return path==='accept-insignia'
   ?'Filed the completed nq_first_deployment event after accepting Jin Soo-Yeon’s insignia path; no item or faction membership is automatically granted.'
   :'Filed the completed nq_first_deployment event after choosing to leave Vanguard service; no faction or reward state is changed.';
 }
 fail('FIRST_DEPLOYMENT_PAYLOAD_INVALID');
}
/** @param {State} s */
export function firstDeploymentView(s){
 const l=s.firstDeployment,r=l?.run,phase=currentPhase(s);
 const nextDrillIndex=l?.drills.length??0;
 return {enabled:!!l,phase,drills:l?.drills.map(x=>x.formation)??[],nextDrill:nextDrillIndex<FIRST_DEPLOYMENT_DRILLS.length?FIRST_DEPLOYMENT_DRILLS[nextDrillIndex]:null,
  drillComplete:!!l?.drillCompleted,eventId:r?.terminal?.eventId??null,choice:r?.decision?.choice??null,
  casualties:r?.aftermath?.casualties??0,survived:r?.aftermath?.survived??null,path:r?.terminal?.path??null,terminal:r?.terminal??null};
}
