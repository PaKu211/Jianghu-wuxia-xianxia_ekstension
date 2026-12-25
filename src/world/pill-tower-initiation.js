/** Bounded local receipts for the Pill Tower trials and interview in Celestial Pill Tower initiation.
 * The source supplies no recipes or pill items, so these actions record attempts only. */
import {canonical,safeAdd} from '../core/crypto.js';
import {exactKeys as exact,integer as int} from './world-contracts.js';
import {SOURCE_SHA256} from '../source-systems/data/public-registry.js';
import {effectiveSkillNames} from '../source-systems/skill-access.js';
import {skillProgress} from '../source-systems/training.js';
import {localScheduledNPCs,npcPositionAt} from './npc-autonomy.js';
import {ALCHEMY_TRIAL_OBSERVERS} from './alchemy-trial.js';
import {AREA_RULES_SHA256} from './area-rules.js';

export const PILL_TOWER_INITIATION_POLICY='pill-tower-initiation-v1';
export const PILL_TOWER_INITIATION_KINDS=Object.freeze(['TOWER_PILL_INITIATION_REFINE','TOWER_PILL_INITIATION_SPIRIT_GRADE_ATTEMPT','TOWER_PILL_INITIATION_ANSWER']);
export const PILL_TOWER_INITIATION_QUEST_ID='pill-tower-initiation-refinement';
export const PILL_TOWER_INITIATION_LOCATION='Celestial Pill Tower';
export const PILL_TOWER_INITIATION_AREA='Refinement Tower';
export const PILL_TOWER_INITIATION_PRODUCT='Qi Condensation Pill';
export const PILL_TOWER_INITIATION_ACTION_TICKS=8;
export const PILL_TOWER_INITIATION_QI_COST=2;
/** Local success threshold; the source gives no formula or balance values. */
export const PILL_TOWER_INITIATION_TARGET=18;
export const PILL_TOWER_INITIATION_SPIRIT_GRADE_ACTION_TICKS=12;
export const PILL_TOWER_INITIATION_SPIRIT_GRADE_QI_COST=4;
/** Local challenge threshold; either result records the source's genuine-attempt objective. */
export const PILL_TOWER_INITIATION_SPIRIT_GRADE_TARGET=26;
export const PILL_TOWER_INITIATION_INTERVIEWER=/** @type {const} */('Senior Pill Elder Ryu');
export const PILL_TOWER_INITIATION_INTERVIEW_TICKS=4;
const MAX_ATTEMPTS=1000;
const ACCEPTED_INTERVIEW_ANSWERS=Object.freeze(['change','transformation']);
const INTERVIEW_ANSWERS=Object.freeze([...ACCEPTED_INTERVIEW_ANSWERS,'power','profit','pill']);
/** @param {string} answer */
const interviewJudgment=answer=>ACCEPTED_INTERVIEW_ANSWERS.includes(answer)?'accepted':'rejected';

/** @typedef {{revision:number,tick:number,fromTick:number,index:number,observedBy:string[],alchemyLevel:number,qiBefore:number,qiSpent:number,draw:number,score:number,result:'failed'|'refined'}} Attempt */
/** @typedef {{revision:number,tick:number,attemptRevision:number,product:typeof PILL_TOWER_INITIATION_PRODUCT,observers:string[]}} Receipt */
/** @typedef {{revision:number,tick:number,fromTick:number,index:1,observedBy:string[],alchemyLevel:number,qiBefore:number,qiSpent:number,draw:number,score:number,result:'failed'|'spirit-grade'}} SpiritGradeAttempt */
/** @typedef {{revision:number,tick:number,fromTick:number,interviewer:typeof PILL_TOWER_INITIATION_INTERVIEWER,answer:string,judgment:'accepted'|'rejected'}} Interview */
/** @typedef {{version:1,policy:typeof PILL_TOWER_INITIATION_POLICY,sourceHash:string,mapHash:string,journeyAcceptedRevision:number,attempts:Attempt[],receipt:Receipt|null,spiritGradeAttempt:SpiritGradeAttempt|null,interview:Interview|null}} PillTowerInitiationLedger */
/** @typedef {import('../core/kernel.js').KernelState & import('./npc-autonomy.js').NPCState & {pillTowerInitiation?:PillTowerInitiationLedger}} State */
/** @typedef {import('../core/event-contracts.js').GameCommand} Command */
/** @typedef {{kind:'TOWER_PILL_INITIATION_REFINE',revision:number,tick:number,fromTick:number,index:number,observedBy:string[],alchemyLevel:number,qiBefore:number,qiSpent:number,draw:number,score:number,result:'failed'|'refined',journeyAcceptedRevision:number}|{kind:'TOWER_PILL_INITIATION_SPIRIT_GRADE_ATTEMPT',revision:number,tick:number,fromTick:number,index:1,observedBy:string[],alchemyLevel:number,qiBefore:number,qiSpent:number,draw:number,score:number,result:'failed'|'spirit-grade',journeyAcceptedRevision:number}|{kind:'TOWER_PILL_INITIATION_ANSWER',revision:number,tick:number,fromTick:number,interviewer:typeof PILL_TOWER_INITIATION_INTERVIEWER,answer:string,judgment:'accepted'|'rejected',journeyAcceptedRevision:number}} Gate */

/** @param {string} seed @param {number} revision */
export function pillTowerInitiationDraw(seed,revision){
 if(typeof seed!=='string'||!int(revision,1))throw Error('PILL_TOWER_INITIATION_STATE_INVALID');
 let hash=2166136261;
 for(const c of `${seed}|${revision}|${PILL_TOWER_INITIATION_POLICY}`)hash=Math.imul(hash^c.charCodeAt(0),16777619)>>>0;
 return hash%20+1;
}
/** @param {State} s */
function alchemyLevel(s){
 if(!effectiveSkillNames(s).includes('Alchemy'))return 0;
 return skillProgress(s.sourceSystems?.training?.Alchemy?.sessions??0).level;
}
/** @param {State} s */
function activeJourney(s){
 const row=s.journeyQuests?.records[PILL_TOWER_INITIATION_QUEST_ID];
 if(!row||row.acceptedRevision>s.revision||row.completedRevision!==null||row.claimedRevision!==null)
  throw Error('PILL_TOWER_INITIATION_JOURNEY_REQUIRED');
 return row;
}
/** @param {State} s */
function profile(s){
 if(s.rulesetId!=='murim-starter'||s.worldMapHash!==AREA_RULES_SHA256||s.sourceSystems?.format!=='jianghu-main-source-v4')
  throw Error('PILL_TOWER_INITIATION_PROFILE_REQUIRED');
 const pc=s.actors.pc_001;
 if(!pc?.alive||pc.hp<1)throw Error('ACTOR_INCAPACITATED');
 if(s.npcCombat?.active||s.sourceCombat?.bind)throw Error('PILL_TOWER_INITIATION_BUSY');
}
/** @param {State} s */
function requireSite(s){
 const pc=s.actors.pc_001;
 if(pc.locationId!==PILL_TOWER_INITIATION_LOCATION||pc.areaId!==PILL_TOWER_INITIATION_AREA)
  throw Error('PILL_TOWER_INITIATION_SITE_REQUIRED');
}
/** @param {State} s @param {number} tick */
function observersAt(s,tick){
 return ALCHEMY_TRIAL_OBSERVERS.every(name=>{
  const p=npcPositionAt(name,tick,{seed:s.seed});
  return p?.locationId===PILL_TOWER_INITIATION_LOCATION&&p.areaId===PILL_TOWER_INITIATION_AREA;
 });
}
/** @param {State} s */
function requireObservers(s){
 const present=new Set(localScheduledNPCs(s,{limit:32}).map(npc=>npc.name));
 if(!ALCHEMY_TRIAL_OBSERVERS.every(name=>present.has(name)))
  throw Error('PILL_TOWER_INITIATION_EXAMINERS_REQUIRED');
 return [...ALCHEMY_TRIAL_OBSERVERS];
}
/** @param {State} s @param {number} tick */
function interviewerAt(s,tick){
 const p=npcPositionAt(PILL_TOWER_INITIATION_INTERVIEWER,tick,{seed:s.seed});
 return p?.locationId===PILL_TOWER_INITIATION_LOCATION&&p.areaId===PILL_TOWER_INITIATION_AREA;
}
/** @param {State} s */
function requireInterviewer(s){
 if(!interviewerAt(s,s.logicalTick))throw Error('PILL_TOWER_INITIATION_INTERVIEWER_REQUIRED');
 return PILL_TOWER_INITIATION_INTERVIEWER;
}
/** @param {State} s @param {Command} c @returns {Gate} */
export function previewPillTowerInitiation(s,c){
 if(!PILL_TOWER_INITIATION_KINDS.includes(c.kind)||c.actorId!=='pc_001'||c.origin!=='manual-ui'||Object.hasOwn(c,'gmSchema'))
  throw Error('PILL_TOWER_INITIATION_PLAYER_REQUIRED');
 if(c.kind==='TOWER_PILL_INITIATION_ANSWER'){
  if(!exact(c.payload,['answer'])||typeof c.payload.answer!=='string'||!INTERVIEW_ANSWERS.includes(c.payload.answer))
   throw Error('PILL_TOWER_INITIATION_PAYLOAD_INVALID');
 }else if(!exact(c.payload,[]))throw Error('PILL_TOWER_INITIATION_PAYLOAD_INVALID');
 profile(s);
 const ledger=s.pillTowerInitiation;
 if(c.kind==='TOWER_PILL_INITIATION_SPIRIT_GRADE_ATTEMPT'&&ledger?.spiritGradeAttempt)
  throw Error('PILL_TOWER_INITIATION_SPIRIT_GRADE_COMPLETE');
 if(c.kind==='TOWER_PILL_INITIATION_ANSWER'&&ledger?.interview)
  throw Error('PILL_TOWER_INITIATION_INTERVIEW_COMPLETE');
 const row=activeJourney(s),pc=s.actors.pc_001;
 if(c.kind==='TOWER_PILL_INITIATION_SPIRIT_GRADE_ATTEMPT'){
  const evidence=row.evidence.find(e=>e.objectiveId==='refine_the_pill');
  if(!ledger?.receipt||evidence?.kind!=='TOWER_PILL_INITIATION_REFINE'||
    evidence.revision!==ledger.receipt.revision||evidence.tick!==ledger.receipt.tick)
    throw Error('PILL_TOWER_INITIATION_REFINEMENT_REQUIRED');
 }else if(c.kind==='TOWER_PILL_INITIATION_ANSWER'){
  const evidence=row.evidence.find(e=>e.objectiveId==='reach_for_spirit_grade');
  if(!ledger?.spiritGradeAttempt||evidence?.kind!=='TOWER_PILL_INITIATION_SPIRIT_GRADE_ATTEMPT'||
   evidence.revision!==ledger.spiritGradeAttempt.revision||evidence.tick!==ledger.spiritGradeAttempt.tick)
   throw Error('PILL_TOWER_INITIATION_SPIRIT_GRADE_REQUIRED');
 }else if(ledger?.receipt)throw Error('PILL_TOWER_INITIATION_COMPLETE');
 requireSite(s);
 const revision=safeAdd(s.revision,1);
  if(c.kind==='TOWER_PILL_INITIATION_ANSWER'){
   const answer=/** @type {string} */(c.payload.answer),interviewer=requireInterviewer(s);
   return {kind:'TOWER_PILL_INITIATION_ANSWER',revision,tick:safeAdd(s.logicalTick,PILL_TOWER_INITIATION_INTERVIEW_TICKS),
    fromTick:s.logicalTick,interviewer,answer,judgment:interviewJudgment(answer),
    journeyAcceptedRevision:row.acceptedRevision};
 }
 const level=alchemyLevel(s),inventory=s.sourceSystems?.inventory;
 if(level<1)throw Error('PILL_TOWER_INITIATION_ALCHEMY_REQUIRED');
 if(!inventory?.['Alchemy Cauldron']||s.sourceSystems?.equipped?.tool!=='Alchemy Cauldron')
  throw Error('PILL_TOWER_INITIATION_CAULDRON_REQUIRED');
 const observedBy=requireObservers(s);
 const draw=pillTowerInitiationDraw(s.seed,revision);
 if(c.kind==='TOWER_PILL_INITIATION_SPIRIT_GRADE_ATTEMPT'){
  if(pc.qi<PILL_TOWER_INITIATION_SPIRIT_GRADE_QI_COST)throw Error('PILL_TOWER_INITIATION_QI_REQUIRED');
  const score=draw+level;
  return {kind:'TOWER_PILL_INITIATION_SPIRIT_GRADE_ATTEMPT',revision,tick:safeAdd(s.logicalTick,PILL_TOWER_INITIATION_SPIRIT_GRADE_ACTION_TICKS),
   fromTick:s.logicalTick,index:/** @type {const} */(1),observedBy,alchemyLevel:level,qiBefore:pc.qi,
   qiSpent:PILL_TOWER_INITIATION_SPIRIT_GRADE_QI_COST,draw,score,
   result:score>=PILL_TOWER_INITIATION_SPIRIT_GRADE_TARGET?'spirit-grade':'failed',
   journeyAcceptedRevision:row.acceptedRevision};
 }
 if(pc.qi<PILL_TOWER_INITIATION_QI_COST)throw Error('PILL_TOWER_INITIATION_QI_REQUIRED');
 const index=(ledger?.attempts.length??0)+1;
 if(index>MAX_ATTEMPTS)throw Error('PILL_TOWER_INITIATION_ATTEMPTS_EXHAUSTED');
 const score=draw+level;
 return {kind:'TOWER_PILL_INITIATION_REFINE',revision,tick:safeAdd(s.logicalTick,PILL_TOWER_INITIATION_ACTION_TICKS),
  fromTick:s.logicalTick,index,observedBy,alchemyLevel:level,qiBefore:pc.qi,qiSpent:PILL_TOWER_INITIATION_QI_COST,
  draw,score,result:score>=PILL_TOWER_INITIATION_TARGET?'refined':'failed',journeyAcceptedRevision:row.acceptedRevision};
}
/** @param {State} s */
export function assertPillTowerInitiation(s){
 const x=s.pillTowerInitiation;if(x===undefined)return;
 const row=s.journeyQuests?.records[PILL_TOWER_INITIATION_QUEST_ID];
  if(!row||!exact(x,['version','policy','sourceHash','mapHash','journeyAcceptedRevision','attempts','receipt','spiritGradeAttempt','interview'])||
  x.version!==1||x.policy!==PILL_TOWER_INITIATION_POLICY||x.sourceHash!==SOURCE_SHA256||
  x.mapHash!==AREA_RULES_SHA256||x.journeyAcceptedRevision!==row.acceptedRevision||
  !int(x.journeyAcceptedRevision,1,s.revision)||!Array.isArray(x.attempts)||x.attempts.length>MAX_ATTEMPTS)
  throw Error('PILL_TOWER_INITIATION_STATE_INVALID');
 let previous={revision:row.acceptedRevision,tick:row.acceptedTick},success=null;
 const currentLevel=alchemyLevel(s);
 for(const [i,a] of x.attempts.entries()){
  const result=a.draw+a.alchemyLevel>=PILL_TOWER_INITIATION_TARGET?'refined':'failed';
  if(!exact(a,['revision','tick','fromTick','index','observedBy','alchemyLevel','qiBefore','qiSpent','draw','score','result'])||
   !int(a.revision,previous.revision+1,s.revision)||!int(a.fromTick,previous.tick,s.logicalTick)||
   a.tick!==a.fromTick+PILL_TOWER_INITIATION_ACTION_TICKS||a.index!==i+1||
   canonical(a.observedBy)!==canonical(ALCHEMY_TRIAL_OBSERVERS)||!observersAt(s,a.fromTick)||
   !int(a.alchemyLevel,1,Math.max(currentLevel,1))||!int(a.qiBefore,PILL_TOWER_INITIATION_QI_COST)||
   a.qiSpent!==PILL_TOWER_INITIATION_QI_COST||a.draw!==pillTowerInitiationDraw(s.seed,a.revision)||
   a.score!==a.draw+a.alchemyLevel||a.result!==result)throw Error('PILL_TOWER_INITIATION_STATE_INVALID');
  previous={revision:a.revision,tick:a.tick};
  if(a.result==='refined'){if(i!==x.attempts.length-1)throw Error('PILL_TOWER_INITIATION_STATE_INVALID');success=a;}
 }
  if(success){
  const receipt=x.receipt;
  if(!receipt||!exact(receipt,['revision','tick','attemptRevision','product','observers'])||
   canonical(receipt)!==canonical({revision:success.revision,tick:success.tick,attemptRevision:success.revision,
    product:PILL_TOWER_INITIATION_PRODUCT,observers:ALCHEMY_TRIAL_OBSERVERS}))
   throw Error('PILL_TOWER_INITIATION_STATE_INVALID');
  const evidence=row.evidence.find(e=>e.objectiveId==='refine_the_pill');
   if(evidence?.kind!=='TOWER_PILL_INITIATION_REFINE'||evidence.revision!==receipt.revision||evidence.tick!==receipt.tick)
    throw Error('PILL_TOWER_INITIATION_STATE_INVALID');
  }else if(x.receipt!==null||row.evidence.some(e=>e.objectiveId==='refine_the_pill'))
   throw Error('PILL_TOWER_INITIATION_STATE_INVALID');
  const grade=x.spiritGradeAttempt,gradeEvidence=row.evidence.find(e=>e.objectiveId==='reach_for_spirit_grade');
  if(grade){
   const result=grade.draw+grade.alchemyLevel>=PILL_TOWER_INITIATION_SPIRIT_GRADE_TARGET?'spirit-grade':'failed';
   if(!success||!exact(grade,['revision','tick','fromTick','index','observedBy','alchemyLevel','qiBefore','qiSpent','draw','score','result'])||
    !int(grade.revision,success.revision+1,s.revision)||!int(grade.fromTick,success.tick,s.logicalTick)||
    grade.tick!==grade.fromTick+PILL_TOWER_INITIATION_SPIRIT_GRADE_ACTION_TICKS||grade.index!==1||
    canonical(grade.observedBy)!==canonical(ALCHEMY_TRIAL_OBSERVERS)||!observersAt(s,grade.fromTick)||
    !int(grade.alchemyLevel,1,Math.max(currentLevel,1))||!int(grade.qiBefore,PILL_TOWER_INITIATION_SPIRIT_GRADE_QI_COST)||
    grade.qiSpent!==PILL_TOWER_INITIATION_SPIRIT_GRADE_QI_COST||
    grade.draw!==pillTowerInitiationDraw(s.seed,grade.revision)||grade.score!==grade.draw+grade.alchemyLevel||
    grade.result!==result||gradeEvidence?.kind!=='TOWER_PILL_INITIATION_SPIRIT_GRADE_ATTEMPT'||
    gradeEvidence.revision!==grade.revision||gradeEvidence.tick!==grade.tick)
    throw Error('PILL_TOWER_INITIATION_STATE_INVALID');
  }else if(gradeEvidence)throw Error('PILL_TOWER_INITIATION_STATE_INVALID');
  const interview=x.interview,interviewEvidence=row.evidence.find(e=>e.objectiveId==='answer_the_question');
  if(interview){
   if(!grade||!exact(interview,['revision','tick','fromTick','interviewer','answer','judgment'])||
    !int(interview.revision,grade.revision+1,s.revision)||!int(interview.fromTick,grade.tick,s.logicalTick)||
    interview.tick!==interview.fromTick+PILL_TOWER_INITIATION_INTERVIEW_TICKS||
    interview.interviewer!==PILL_TOWER_INITIATION_INTERVIEWER||!interviewerAt(s,interview.fromTick)||
    !INTERVIEW_ANSWERS.includes(interview.answer)||
    interview.judgment!==interviewJudgment(interview.answer)||
    interviewEvidence?.kind!=='TOWER_PILL_INITIATION_ANSWER'||
    interviewEvidence.revision!==interview.revision||interviewEvidence.tick!==interview.tick)
    throw Error('PILL_TOWER_INITIATION_STATE_INVALID');
  }else if(interviewEvidence)throw Error('PILL_TOWER_INITIATION_STATE_INVALID');
}
/** @param {State} s @param {Command} c @param {Gate} gate */
export function applyPillTowerInitiation(s,c,gate){
 const verified=previewPillTowerInitiation(s,c);
 if(!gate||canonical(gate)!==canonical(verified))throw Error('PILL_TOWER_INITIATION_GATE_INVALID');
  if(gate.kind==='TOWER_PILL_INITIATION_SPIRIT_GRADE_ATTEMPT'){
  const old=s.pillTowerInitiation;
  if(!old)throw Error('PILL_TOWER_INITIATION_GATE_INVALID');
  const attempt={revision:gate.revision,tick:gate.tick,fromTick:gate.fromTick,index:/** @type {const} */(1),observedBy:[...gate.observedBy],
   alchemyLevel:gate.alchemyLevel,qiBefore:gate.qiBefore,qiSpent:gate.qiSpent,draw:gate.draw,score:gate.score,result:gate.result};
  s.pillTowerInitiation={...old,spiritGradeAttempt:attempt};
  s.actors.pc_001.qi-=gate.qiSpent;s.logicalTick=gate.tick;
   return `Recorded a genuine local Spirit-grade pill attempt (${gate.result}); no physical pill item or Tower recognition granted`;
  }
  if(gate.kind==='TOWER_PILL_INITIATION_ANSWER'){
   const old=s.pillTowerInitiation;
   if(!old)throw Error('PILL_TOWER_INITIATION_GATE_INVALID');
   s.pillTowerInitiation={...old,interview:{revision:gate.revision,tick:gate.tick,fromTick:gate.fromTick,
    interviewer:gate.interviewer,answer:gate.answer,judgment:gate.judgment}};
   s.logicalTick=gate.tick;
   return `Recorded the Pill Tower philosophy answer and local ${gate.judgment} judgment; no Tower membership, reward, or recipe access granted`;
  }
 const attempt={revision:gate.revision,tick:gate.tick,fromTick:gate.fromTick,index:gate.index,observedBy:[...gate.observedBy],
  alchemyLevel:gate.alchemyLevel,qiBefore:gate.qiBefore,qiSpent:gate.qiSpent,draw:gate.draw,score:gate.score,result:gate.result};
 const old=s.pillTowerInitiation;
 s.pillTowerInitiation=old
  ?{...old,attempts:[...old.attempts,attempt]}
  :{version:1,policy:PILL_TOWER_INITIATION_POLICY,sourceHash:SOURCE_SHA256,mapHash:AREA_RULES_SHA256,
    journeyAcceptedRevision:gate.journeyAcceptedRevision,attempts:[attempt],receipt:null,spiritGradeAttempt:null,interview:null};
 s.actors.pc_001.qi-=gate.qiSpent;s.logicalTick=gate.tick;
 if(gate.result==='refined'){
  s.pillTowerInitiation.receipt={revision:gate.revision,tick:gate.tick,attemptRevision:gate.revision,
   product:PILL_TOWER_INITIATION_PRODUCT,observers:[...gate.observedBy]};
  return 'Recorded a successful local Qi Condensation Pill refinement; no pill item, recipe, recognition, or reward granted';
 }
 return `Recorded failed Qi Condensation Pill refinement attempt ${gate.index}; the applicant may try again`;
}
