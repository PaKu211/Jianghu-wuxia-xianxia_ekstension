/** Source-scoped, opt-in Tower trial. Recipe details and success checks below
 * are a local deterministic abstraction; the authored file supplies only the
 * product identity, Tower location and three-attempt limit. No pill item or
 * authored reward is created. */
import {canonical,safeAdd} from '../core/crypto.js';
import {exactKeys as exact,integer as int} from './world-contracts.js';
import {SOURCE_SHA256} from '../source-systems/data/public-registry.js';
import {AREA_RULES_SHA256} from './area-rules.js';
import {HERB,CAULDRON} from '../source-systems/production.js';
import {skillProgress} from '../source-systems/training.js';
import {effectiveSkillNames} from '../source-systems/skill-access.js';
import {localScheduledNPCs,npcPositionAt} from './npc-autonomy.js';

export const ALCHEMY_TRIAL_POLICY='tower-alchemy-trial-v1';
export const ALCHEMY_TRIAL_KINDS=Object.freeze(['TOWER_ALCHEMY_PREPARE','TOWER_ALCHEMY_ATTEMPT']);
export const ALCHEMY_TRIAL_LOCATION='Celestial Pill Tower';
export const ALCHEMY_TRIAL_AREA='Refinement Tower';
export const ALCHEMY_TRIAL_PRODUCT='Vitality Condensation Pill';
export const ALCHEMY_TRIAL_OBSERVERS=Object.freeze(['Divine Qi Researcher Jin','Senior Pill Elder Ryu']);
export const ALCHEMY_TRIAL_MAX_ATTEMPTS=3;
export const ALCHEMY_TRIAL_PREPARE_TICKS=4;
export const ALCHEMY_TRIAL_ATTEMPT_TICKS=8;
export const ALCHEMY_TRIAL_HERBS_PER_ATTEMPT=1;
export const ALCHEMY_TRIAL_QI_PER_ATTEMPT=10;
/** Local balance choice, not a Tower-authored difficulty formula. */
export const ALCHEMY_TRIAL_TARGET=20;
const MAX_SKILL_LEVEL=100;
const FAILURES=Object.freeze(['flame-control','qi-resonance','ingredient-compatibility']);
const JOURNEY_ID='alchemy-tower-trial';
/** @typedef {import('../core/kernel.js').KernelState & {alchemyTrial?:AlchemyTrialLedger,productionEconomy?:{gathered:number,lastGather:number|null}}} State */
/** @typedef {import('../core/event-contracts.js').GameCommand} Command */
/** @typedef {{revision:number,tick:number,fromTick:number,locationId:string,areaId:string,observers:string[],alchemyLevel:number,herbsBefore:number,gatheredAtAcceptance:number,gatheredAtPreparation:number,lastGatherTick:number}} Preparation */
/** @typedef {{revision:number,tick:number,fromTick:number,index:number,observedBy:string[],herbsBefore:number,herbsSpent:number,qiBefore:number,qiSpent:number,alchemyLevel:number,draw:number,score:number,result:'failed'|'refined',weakness:string|null}} Attempt */
/** @typedef {{revision:number,tick:number,phase:'success'|'exhausted',attemptRevision:number}} Terminal */
/** @typedef {{revision:number,tick:number,attemptRevision:number,product:string,observers:string[]}} Receipt */
/** @typedef {{version:1,policy:typeof ALCHEMY_TRIAL_POLICY,sourceHash:string,mapHash:string,questAcceptedRevision:number,prepared:Preparation,attempts:Attempt[],terminal:Terminal|null,receipt:Receipt|null}} AlchemyTrialLedger */
/** @typedef {{kind:'TOWER_ALCHEMY_PREPARE',revision:number,tick:number,fromTick:number,locationId:string,areaId:string,observers:string[],alchemyLevel:number,herbsBefore:number,gatheredAtAcceptance:number,gatheredAtPreparation:number,lastGatherTick:number,questAcceptedRevision:number}|{kind:'TOWER_ALCHEMY_ATTEMPT',revision:number,tick:number,fromTick:number,index:number,observedBy:string[],herbsBefore:number,herbsSpent:number,qiBefore:number,qiSpent:number,alchemyLevel:number,draw:number,score:number,result:'failed'|'refined',weakness:string|null}} AlchemyTrialGate */
/** @typedef {Pick<State,'alchemyTrial'|'journeyQuests'|'sourceSystems'|'productionEconomy'|'actors'|'rulesetId'|'worldMapHash'|'revision'|'logicalTick'|'seed'|'npcCombat'|'sourceCombat'>} ReadState */
/** @param {ReadState} s */ const stamp=s=>({revision:safeAdd(s.revision,1),tick:s.logicalTick});
/** A stable private draw bound to the committed revision, not a player payload.
 * @param {string} seed @param {number} revision */
export function alchemyTrialDraw(seed,revision){
 if(typeof seed!=='string'||!int(revision,1))throw Error('ALCHEMY_TRIAL_STATE_INVALID');
 let hash=2166136261;
 for(const c of `${seed}|${revision}|${ALCHEMY_TRIAL_POLICY}`)hash=Math.imul(hash^c.charCodeAt(0),16777619)>>>0;
 return hash%20+1;
}
/** @param {number} draw @param {number} level @returns {{score:number,result:'failed'|'refined',weakness:string|null}} */
function outcome(draw,level){
 const score=draw+level;
 return {score,result:score>=ALCHEMY_TRIAL_TARGET?'refined':'failed',
  weakness:score>=ALCHEMY_TRIAL_TARGET?null:FAILURES[draw<=7?0:draw<=14?1:2]};
}
/** @param {ReadState} s */
function trainedAlchemy(s){
 return effectiveSkillNames(s).includes('Alchemy')?skillProgress(s.sourceSystems?.training?.Alchemy?.sessions??0).level:0;
}
/** @param {ReadState} s */
function pcReady(s){
 const pc=s.actors.pc_001;
 if(!pc?.alive||pc.hp<1)throw Error('ACTOR_INCAPACITATED');
 if(s.npcCombat?.active||s.sourceCombat?.bind)throw Error('ALCHEMY_TRIAL_BUSY');
 return pc;
}
/** @param {ReadState} s @param {number} tick */
function observersAt(s,tick){
 return ALCHEMY_TRIAL_OBSERVERS.every(name=>{
  const p=npcPositionAt(name,tick,{seed:s.seed});
  return p?.locationId===ALCHEMY_TRIAL_LOCATION&&p.areaId===ALCHEMY_TRIAL_AREA;
 });
}
/** @param {ReadState} s */
function requireObserversNow(s){
 const present=new Set(localScheduledNPCs(s,{limit:32}).map(n=>n.name));
 if(!ALCHEMY_TRIAL_OBSERVERS.every(name=>present.has(name)))throw Error('ALCHEMY_TRIAL_OBSERVERS_REQUIRED');
 return [...ALCHEMY_TRIAL_OBSERVERS];
}
/** @param {ReadState} s */
function requireProfile(s){
 if(s.rulesetId!=='murim-starter'||s.worldMapHash!==AREA_RULES_SHA256||s.sourceSystems?.format!=='jianghu-main-source-v4')
  throw Error('ALCHEMY_TRIAL_PROFILE_REQUIRED');
}
/** @param {ReadState} s */
function requireJourney(s){
 const row=s.journeyQuests?.records[JOURNEY_ID];
 if(!row||row.acceptedRevision>s.revision||row.completedRevision!==null||row.claimedRevision!==null)
  throw Error('ALCHEMY_TRIAL_JOURNEY_REQUIRED');
 return row;
}
/** @param {ReadState} s */
function requireSite(s){
 const pc=s.actors.pc_001;
 if(pc.locationId!==ALCHEMY_TRIAL_LOCATION||pc.areaId!==ALCHEMY_TRIAL_AREA)
  throw Error('ALCHEMY_TRIAL_LOCATION_REQUIRED');
}
/** @param {ReadState} s */
function requireEquipment(s){
 const level=trainedAlchemy(s),inventory=s.sourceSystems?.inventory;
 if(level<1)throw Error('ALCHEMY_TRIAL_TRAINING_REQUIRED');
 if(!inventory?.[CAULDRON]||s.sourceSystems?.equipped?.tool!==CAULDRON)
  throw Error('ALCHEMY_TRIAL_CAULDRON_REQUIRED');
 return level;
}
/** @param {ReadState} s @param {Command} c @returns {AlchemyTrialGate} */
export function previewAlchemyTrial(s,c){
 if(!ALCHEMY_TRIAL_KINDS.includes(c.kind)||c.actorId!=='pc_001'||c.origin!=='manual-ui'||Object.hasOwn(c,'gmSchema'))
  throw Error('ALCHEMY_TRIAL_PLAYER_REQUIRED');
 if(!exact(c.payload,[]))throw Error('ALCHEMY_TRIAL_PAYLOAD_INVALID');
 requireProfile(s);pcReady(s);
 const journey=requireJourney(s),pc=s.actors.pc_001,ledger=s.alchemyTrial;
 if(c.kind==='TOWER_ALCHEMY_PREPARE'){
  if(ledger)throw Error('ALCHEMY_TRIAL_ALREADY_PREPARED');
  requireSite(s);
  const alchemyLevel=requireEquipment(s),observers=requireObserversNow(s),herbsBefore=s.sourceSystems?.inventory?.[HERB]??0;
  const gatheredAtAcceptance=journey.alchemyTrialBaseline?.gathered,gatheredAtPreparation=s.productionEconomy?.gathered??0,lastGatherTick=s.productionEconomy?.lastGather;
  if(gatheredAtAcceptance===undefined||gatheredAtPreparation-gatheredAtAcceptance<ALCHEMY_TRIAL_MAX_ATTEMPTS||
   herbsBefore<ALCHEMY_TRIAL_MAX_ATTEMPTS||!int(lastGatherTick,journey.acceptedTick+1,s.logicalTick))
   throw Error('ALCHEMY_TRIAL_INGREDIENTS_REQUIRED');
  return {kind:'TOWER_ALCHEMY_PREPARE',revision:safeAdd(s.revision,1),tick:safeAdd(s.logicalTick,ALCHEMY_TRIAL_PREPARE_TICKS),
   fromTick:s.logicalTick,locationId:ALCHEMY_TRIAL_LOCATION,areaId:ALCHEMY_TRIAL_AREA,observers,alchemyLevel,herbsBefore,
   gatheredAtAcceptance,gatheredAtPreparation,lastGatherTick,questAcceptedRevision:journey.acceptedRevision};
 }
 if(!ledger)throw Error('ALCHEMY_TRIAL_NOT_PREPARED');
 if(ledger.terminal)throw Error('ALCHEMY_TRIAL_CLOSED');
 if(ledger.attempts.length>=ALCHEMY_TRIAL_MAX_ATTEMPTS)throw Error('ALCHEMY_TRIAL_ATTEMPTS_EXHAUSTED');
 requireSite(s);
 const alchemyLevel=requireEquipment(s),observers=requireObserversNow(s),herbsBefore=s.sourceSystems?.inventory?.[HERB]??0;
 if(herbsBefore<ALCHEMY_TRIAL_HERBS_PER_ATTEMPT)throw Error('ALCHEMY_TRIAL_INGREDIENTS_REQUIRED');
 if(pc.qi<ALCHEMY_TRIAL_QI_PER_ATTEMPT)throw Error('ALCHEMY_TRIAL_QI_REQUIRED');
 const revision=safeAdd(s.revision,1),draw=alchemyTrialDraw(s.seed,revision),{score,result,weakness}=outcome(draw,alchemyLevel);
 return {kind:'TOWER_ALCHEMY_ATTEMPT',revision,tick:safeAdd(s.logicalTick,ALCHEMY_TRIAL_ATTEMPT_TICKS),fromTick:s.logicalTick,
  index:ledger.attempts.length+1,observedBy:observers,herbsBefore,herbsSpent:ALCHEMY_TRIAL_HERBS_PER_ATTEMPT,
  qiBefore:pc.qi,qiSpent:ALCHEMY_TRIAL_QI_PER_ATTEMPT,alchemyLevel,draw,score,result,weakness};
}
/** @param {State} d @param {Command} c */
export function applyAlchemyTrial(d,c){
 const gate=previewAlchemyTrial(d,c);
 if(gate.kind==='TOWER_ALCHEMY_PREPARE'){
  d.alchemyTrial={version:1,policy:ALCHEMY_TRIAL_POLICY,sourceHash:SOURCE_SHA256,mapHash:AREA_RULES_SHA256,
   questAcceptedRevision:gate.questAcceptedRevision,prepared:{revision:gate.revision,tick:gate.tick,fromTick:gate.fromTick,
    locationId:gate.locationId,areaId:gate.areaId,observers:[...gate.observers],alchemyLevel:gate.alchemyLevel,herbsBefore:gate.herbsBefore,
    gatheredAtAcceptance:gate.gatheredAtAcceptance,gatheredAtPreparation:gate.gatheredAtPreparation,lastGatherTick:gate.lastGatherTick},
   attempts:[],terminal:null,receipt:null};
  d.logicalTick=gate.tick;return 'Prepared the Tower trial under two local observers; no item or reward granted';
 }
 if(!d.alchemyTrial||!d.sourceSystems)throw Error('ALCHEMY_TRIAL_NOT_PREPARED');
 const l=d.alchemyTrial,inv=d.sourceSystems.inventory,pc=d.actors.pc_001;
 if(--inv[HERB]===0)delete inv[HERB];
 pc.qi-=gate.qiSpent;d.logicalTick=gate.tick;
 const attempt={revision:gate.revision,tick:gate.tick,fromTick:gate.fromTick,index:gate.index,observedBy:[...gate.observedBy],
  herbsBefore:gate.herbsBefore,herbsSpent:gate.herbsSpent,qiBefore:gate.qiBefore,qiSpent:gate.qiSpent,
  alchemyLevel:gate.alchemyLevel,draw:gate.draw,score:gate.score,result:gate.result,weakness:gate.weakness};
 l.attempts.push(attempt);
 if(attempt.result==='refined'){
  l.terminal={revision:attempt.revision,tick:attempt.tick,phase:'success',attemptRevision:attempt.revision};
  l.receipt={revision:attempt.revision,tick:attempt.tick,attemptRevision:attempt.revision,
   product:ALCHEMY_TRIAL_PRODUCT,observers:[...attempt.observedBy]};
  return 'Recorded a successful local Vitality Condensation Pill trial; no pill item, Tower recognition, or reward granted';
 }
 if(l.attempts.length===ALCHEMY_TRIAL_MAX_ATTEMPTS){
  l.terminal={revision:attempt.revision,tick:attempt.tick,phase:'exhausted',attemptRevision:attempt.revision};
  return 'Recorded the third failed observed attempt; the trial remains unresolved and spent materials are not restored';
 }
 return `Recorded observed trial attempt ${attempt.index} failure (${attempt.weakness}); no pill or reward granted`;
}
/** @param {ReadState} s @param {{revision:number,tick:number}} previous @param {{revision:number,tick:number}} value */
function validAfter(s,previous,value){
 return int(value.revision,previous.revision+1,s.revision)&&int(value.tick,previous.tick,s.logicalTick);
}
/** @param {ReadState} s @param {Preparation} p */
function assertPreparation(s,p){
 const journey=s.journeyQuests?.records[JOURNEY_ID],level=trainedAlchemy(s);
 if(!exact(p,['revision','tick','fromTick','locationId','areaId','observers','alchemyLevel','herbsBefore','gatheredAtAcceptance','gatheredAtPreparation','lastGatherTick'])||
  !validAfter(s,{revision:safeAdd(s.journeyQuests?.records[JOURNEY_ID]?.acceptedRevision??0,0),tick:journey?.acceptedTick??0},p)||
  !int(p.fromTick,journey?.acceptedTick??0,s.logicalTick)||p.tick!==p.fromTick+ALCHEMY_TRIAL_PREPARE_TICKS||
  p.locationId!==ALCHEMY_TRIAL_LOCATION||p.areaId!==ALCHEMY_TRIAL_AREA||
  canonical(p.observers)!==canonical(ALCHEMY_TRIAL_OBSERVERS)||!int(p.alchemyLevel,1,Math.max(1,level))||
  !int(p.herbsBefore,ALCHEMY_TRIAL_MAX_ATTEMPTS)||p.gatheredAtAcceptance!==journey?.alchemyTrialBaseline?.gathered||
  !int(p.gatheredAtPreparation,p.gatheredAtAcceptance+ALCHEMY_TRIAL_MAX_ATTEMPTS,s.productionEconomy?.gathered??0)||
  !int(p.lastGatherTick,(journey?.acceptedTick??0)+1,p.fromTick)||!int(s.productionEconomy?.lastGather,p.lastGatherTick)||
  !observersAt(s,p.fromTick))bad();
}
/** @param {ReadState} s */
export function assertAlchemyTrial(s){
 const l=s.alchemyTrial;if(l===undefined)return;
 const journey=s.journeyQuests?.records[JOURNEY_ID];
 if(s.rulesetId!=='murim-starter'||s.worldMapHash!==AREA_RULES_SHA256||s.sourceSystems?.format!=='jianghu-main-source-v4'||
  !journey||!exact(l,['version','policy','sourceHash','mapHash','questAcceptedRevision','prepared','attempts','terminal','receipt'])||
  l.version!==1||l.policy!==ALCHEMY_TRIAL_POLICY||l.sourceHash!==SOURCE_SHA256||l.mapHash!==AREA_RULES_SHA256||
  l.questAcceptedRevision!==journey.acceptedRevision||!int(l.questAcceptedRevision,1,s.revision)||!Array.isArray(l.attempts)||
  l.attempts.length>ALCHEMY_TRIAL_MAX_ATTEMPTS)bad();
 try{assertPreparation(s,l.prepared);}catch{bad();}
 let previous={revision:l.prepared.revision,tick:l.prepared.tick},success=null;
 for(const [i,a] of l.attempts.entries()){
  const calculated=outcome(a.draw,a.alchemyLevel);
  if(!exact(a,['revision','tick','fromTick','index','observedBy','herbsBefore','herbsSpent','qiBefore','qiSpent','alchemyLevel','draw','score','result','weakness'])||
   !int(a.revision,previous.revision+1,s.revision)||!int(a.fromTick,previous.tick,s.logicalTick)||a.tick!==a.fromTick+ALCHEMY_TRIAL_ATTEMPT_TICKS||
   a.index!==i+1||canonical(a.observedBy)!==canonical(ALCHEMY_TRIAL_OBSERVERS)||!observersAt(s,a.fromTick)||
   !int(a.herbsBefore,ALCHEMY_TRIAL_HERBS_PER_ATTEMPT)||a.herbsSpent!==ALCHEMY_TRIAL_HERBS_PER_ATTEMPT||
   !int(a.qiBefore,ALCHEMY_TRIAL_QI_PER_ATTEMPT)||a.qiSpent!==ALCHEMY_TRIAL_QI_PER_ATTEMPT||
   !int(a.alchemyLevel,1,MAX_SKILL_LEVEL)||a.draw!==alchemyTrialDraw(s.seed,a.revision)||
   a.score!==calculated.score||a.result!==calculated.result||a.weakness!==calculated.weakness)bad();
  previous={revision:a.revision,tick:a.tick};
  if(a.result==='refined'){if(i!==l.attempts.length-1)bad();success=a;}
 }
 const last=l.attempts.at(-1),terminal=l.terminal,receipt=l.receipt;
 if(success){
  if(!terminal||!exact(terminal,['revision','tick','phase','attemptRevision'])||terminal.revision!==success.revision||
   terminal.tick!==success.tick||terminal.phase!=='success'||terminal.attemptRevision!==success.revision||
   !receipt||!exact(receipt,['revision','tick','attemptRevision','product','observers'])||
   canonical(receipt)!==canonical({revision:success.revision,tick:success.tick,attemptRevision:success.revision,
    product:ALCHEMY_TRIAL_PRODUCT,observers:ALCHEMY_TRIAL_OBSERVERS}))bad();
 }else if(l.attempts.length===ALCHEMY_TRIAL_MAX_ATTEMPTS){
  if(!terminal||!exact(terminal,['revision','tick','phase','attemptRevision'])||terminal.revision!==last?.revision||
   terminal.tick!==last?.tick||terminal.phase!=='exhausted'||terminal.attemptRevision!==last?.revision||receipt!==null)bad();
 }else if(terminal!==null||receipt!==null)bad();
 const evidence=journey.evidence;
 if(!Array.isArray(evidence)||evidence.find(e=>e.objectiveId==='source_and_prepare')?.revision!==l.prepared.revision||
  (receipt?evidence.find(e=>e.objectiveId==='refine_the_pill')?.revision!==receipt.revision:
   evidence.some(e=>e.objectiveId==='refine_the_pill')))bad();
}
/** Source inventory reconstruction keeps trial inputs separate from production and creator edits.
 * @param {object & {alchemyTrial?:AlchemyTrialLedger}} s @param {Record<string,number>} expected */
export function subtractAlchemyTrialHerbs(s,expected){
 const used=s.alchemyTrial?.attempts.reduce((n,a)=>safeAdd(n,a.herbsSpent),0)??0;
 if(!used)return;
 if(!int(expected[HERB],used))bad();
 expected[HERB]-=used;if(!expected[HERB])delete expected[HERB];
}
/** @returns {never} */
function bad(){throw Error('ALCHEMY_TRIAL_STATE_INVALID');}
/** @param {ReadState|null|undefined} s */
export function alchemyTrialView(s){
 const l=s?.alchemyTrial;if(!l)return null;
 return {policy:l.policy,phase:l.terminal?.phase??(l.attempts.length?'active':'prepared'),location:ALCHEMY_TRIAL_LOCATION,
  area:ALCHEMY_TRIAL_AREA,preparedTick:l.prepared.tick,attempts:l.attempts.map(a=>({index:a.index,result:a.result,weakness:a.weakness,tick:a.tick,observedBy:[...a.observedBy]})),
  remainingAttempts:Math.max(0,ALCHEMY_TRIAL_MAX_ATTEMPTS-l.attempts.length),terminal:l.terminal?.phase??null,
  refined:!!l.receipt,product:l.receipt?.product??null};
}
