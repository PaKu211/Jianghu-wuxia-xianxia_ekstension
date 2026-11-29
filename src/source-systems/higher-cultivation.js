/** Explicit opt-in continuation beyond Dao Seeking. Source supplies the realm
 * chain and structured realm traits; every admission/cost/roll below is local
 * policy. No world travel, plot resolution, artifacts or rewards are inferred. */
import {REGISTRY,SOURCE_SHA256} from './data/public-registry.js';
import {canonical,safeAdd} from '../core/crypto.js';
import {exactKeys as exact,boundedInteger as int} from './gameplay-contracts.js';
import {effectiveSkillNames,effectiveTraining} from './skill-access.js';
import {skillProgress} from './training.js';
import {assertRpgProgression,rpgSpendResources} from './rpg-progression.js';
import {manualOrReviewedV3} from '../ai/reviewed-actions-v3.js';
import {sourceOriginV2Valid} from './extended-starts.js';
import {MORTAL_CULTIVATION_FORMAT_V2,mortalOriginCultivationValid} from './origin-cultivation.js';

export const HIGHER_CULTIVATION_KINDS=Object.freeze(['HIGHER_CULTIVATION_ENABLE','HIGHER_CULTIVATION_ADVANCE']);
export const HIGHER_CULTIVATION_FORMAT='jianghu-higher-cultivation-v1';
export const HIGHER_CULTIVATION_FORMAT_V2='jianghu-higher-cultivation-v2';
export const HIGHER_CULTIVATION_POLICY_ID='jianghu-higher-cultivation-policy-v1';
export const HIGHER_ORIGIN_POLICY_ID='jianghu-higher-origin-policy-v1';
export const HIGHER_REALMS=Object.freeze(['Earth Immortal','Celestial Foundation','Saint Transformation','Heaven Immortal','Ascendant','True Immortal']);
export const HIGHER_SUBSTAGES=Object.freeze(['Early','Mid','Late','Peak']);
export const HIGHER_CULTIVATION_POLICY=Object.freeze({progress:100,majorQi:100,minorQi:80,majorMeridian:90,minorMeridian:70,majorQiCost:80,minorQiCost:40,majorWillpower:30,minorWillpower:10,baseFee:100,successMin:12,failHpPercent:10,failMeridian:10,maxAttempts:1_000_000,ticks:1});
/** @typedef {{step:number,realm:string,substage:string,label:string,complete:boolean}} HigherCultivationStage */
/** @typedef {{step:number,realm:string,substage:string,label:string,major:boolean,tier:number,qi:number,qiCost:number,willpower:number,meridian:number,progress:number,qiCirculation:number,meditation:number,fee:number,successMin:number|null}} HigherCultivationRequirements */
/** @typedef {{revision:number,tick:number,fromStep:number,toStep:number,result:'success'|'failure',face:number|null}} HigherCultivationAttempt */
/** @typedef {{format:string,policy:string,sourceHash:string,enabledRevision:number,enabledTick:number,step:number,attempts:number,attemptsByTier:number[],feesSpent:number,lastAttempt:HigherCultivationAttempt|null,origin?:{storyStart:string,realmId:string,startStep:number}}} HigherCultivationLedger */
/** @typedef {import('./rpg-contracts.js').RpgState & {sourceCultivation?:import('./gameplay-contracts.js').CultivationLedger|import('./origin-cultivation.js').MortalOriginLedger,higherCultivation?:HigherCultivationLedger}} HigherCultivationState */
/** @typedef {import('./gameplay-contracts.js').ActionCommand} ActionCommand */
/** @typedef {{kind:string,tick:number,revision:number,fromStep:number,nextStep:number,requirements:HigherCultivationRequirements|null}} HigherCultivationGate */
/** @param {string} code @returns {never} */
function fail(code){throw Error(code);}
const keys=['format','policy','sourceHash','enabledRevision','enabledTick','step','attempts','attemptsByTier','feesSpent','lastAttempt'];
/** @param {number} step @returns {HigherCultivationStage} */
function stageAt(step){
 if(!int(step,0,24))fail('HIGHER_CULTIVATION_STEP_INVALID');
 const realm=step===0?'Dao Seeking':HIGHER_REALMS[Math.floor((step-1)/4)],substage=step===0?'Peak':HIGHER_SUBSTAGES[(step-1)%4];
 return {step,realm,substage,label:`${realm} (${substage})`,complete:step===24};
}
/** @param {number} step @returns {HigherCultivationRequirements|null} */
function requirementsAt(step){
 if(step===24)return null;
 const next=stageAt(step+1),major=step%4===0,tier=Math.floor(step/4),p=HIGHER_CULTIVATION_POLICY;
 return {step:next.step,realm:next.realm,substage:next.substage,label:next.label,major,tier,qi:major?p.majorQi:p.minorQi,qiCost:major?p.majorQiCost:p.minorQiCost,willpower:major?p.majorWillpower:p.minorWillpower,meridian:major?p.majorMeridian:p.minorMeridian,progress:p.progress,qiCirculation:22+tier*8+step%4,meditation:10+tier*3,fee:major?p.baseFee*(tier+1):0,successMin:major?p.successMin:null};
}
/** @param {Pick<HigherCultivationState,'higherCultivation'>} state */
export function higherCultivationStage(state){return state.higherCultivation&&int(state.higherCultivation.step,0,24)?stageAt(state.higherCultivation.step):null;}
/** @param {HigherCultivationState} state @param {string} name */
function learned(state,name){return skillProgress(effectiveTraining(state)[name]?.sessions??0).level;}
/** @param {HigherCultivationState} state */
function requireBase(state){
 const c=state.sourceCultivation,h=state.higherCultivation,o=state.sourceSystems?.originV2;
 if(state.rulesetId!=='murim-starter'||state.sourceSystems?.format!=='jianghu-main-source-v4'||!state.rpgProgression)fail('HIGHER_CULTIVATION_DAO_PEAK_REQUIRED');
 if(h?.format===HIGHER_CULTIVATION_FORMAT_V2){
  if(!sourceOriginV2Valid(state.sourceSystems)||!o||!h.origin||!exact(h.origin,['storyStart','realmId','startStep'])||h.origin.storyStart!==o.storyStart||h.origin.realmId!==o.realmId||!HIGHER_REALMS.includes(o.realmId)||h.origin.startStep!==1+HIGHER_REALMS.indexOf(o.realmId)*4||c!==undefined||state.rpgProgression.enabledRevision!==1||state.rpgProgression.enabledTick!==0)fail('HIGHER_CULTIVATION_ORIGIN_V2_INVALID');
 }else{
  const v2=c?.format===MORTAL_CULTIVATION_FORMAT_V2&&mortalOriginCultivationValid(state);
  if(!c||(!v2&&(!exact(c,['format','sourceHash','step','startTick','lastAdvanceTick'])||c.format!=='jianghu-mortal-cultivation-v1'||!int(c.startTick,0,state.logicalTick)||!int(c.lastAdvanceTick,c.startTick+19,state.logicalTick)))||c.sourceHash!==SOURCE_SHA256||c.step!==19||!effectiveSkillNames(state).includes('Qi Circulation')||learned(state,'Qi Circulation')<20)fail('HIGHER_CULTIVATION_DAO_PEAK_REQUIRED');
 }
 assertRpgProgression(state);
}
/** Structural validation supplements kernel replay; it never claims that a
 * forged checkpoint alone proves historical dice or resource provenance.
 * @param {HigherCultivationState} state */
export function assertHigherCultivation(state){
 const h=state.higherCultivation;if(h===undefined)return;
 requireBase(state);
 const v2=h.format===HIGHER_CULTIVATION_FORMAT_V2,startStep=v2?h.origin?.startStep??-1:0;
 if(!exact(h,v2?[...keys,'origin']:keys)||(!v2&&h.format!==HIGHER_CULTIVATION_FORMAT)||h.policy!==(v2?HIGHER_ORIGIN_POLICY_ID:HIGHER_CULTIVATION_POLICY_ID)||h.sourceHash!==SOURCE_SHA256||
  (v2?(h.enabledRevision!==1||h.enabledTick!==0):(!int(h.enabledRevision,(state.rpgProgression?.enabledRevision??0)+1,state.revision)||!int(h.enabledTick,Math.max(state.sourceCultivation?.lastAdvanceTick??0,state.rpgProgression?.enabledTick??0),state.logicalTick)))||!int(h.enabledRevision,1,state.revision)||!int(h.enabledTick,0,state.logicalTick)||!int(startStep,0,24)||!int(h.step,startStep,24)||!int(h.attempts,0,HIGHER_CULTIVATION_POLICY.maxAttempts)||
  !Array.isArray(h.attemptsByTier)||h.attemptsByTier.length!==6||!h.attemptsByTier.every(n=>int(n,0,HIGHER_CULTIVATION_POLICY.maxAttempts))||!int(h.feesSpent,0,600*HIGHER_CULTIVATION_POLICY.maxAttempts)||state.actors.pc_001?.realmId!==stageAt(h.step).realm)fail('HIGHER_CULTIVATION_STATE_INVALID');
 const originMajors=Math.ceil(startStep/4),majors=Math.ceil(h.step/4),minorSuccesses=h.step-startStep-(majors-originMajors),majorAttempts=h.attemptsByTier.reduce((a,b)=>a+b,0),fees=h.attemptsByTier.reduce((n,a,i)=>n+a*HIGHER_CULTIVATION_POLICY.baseFee*(i+1),0);
 if(h.attempts!==majorAttempts+minorSuccesses||h.feesSpent!==fees||h.attempts>state.revision-h.enabledRevision||h.attempts>state.logicalTick-h.enabledTick)fail('HIGHER_CULTIVATION_STATE_INVALID');
 for(let i=0;i<6;i++){
  if(i<originMajors){if(h.attemptsByTier[i]!==0)fail('HIGHER_CULTIVATION_STATE_INVALID');}
  else if(i<majors){if(h.attemptsByTier[i]<1)fail('HIGHER_CULTIVATION_STATE_INVALID');}
  else if(!(i===majors&&h.step%4===0&&h.step<24)&&h.attemptsByTier[i]!==0)fail('HIGHER_CULTIVATION_STATE_INVALID');
 }
 const last=h.lastAttempt;
 if(h.attempts===0){if(last!==null||h.step!==startStep||h.feesSpent!==0)fail('HIGHER_CULTIVATION_STATE_INVALID');return;}
 if(!last||!exact(last,['revision','tick','fromStep','toStep','result','face'])||!int(last.revision,h.enabledRevision+h.attempts,state.revision)||!int(last.tick,h.enabledTick+h.attempts,state.logicalTick)||!int(last.fromStep,startStep,23)||last.toStep!==h.step||!['success','failure'].includes(last.result))fail('HIGHER_CULTIVATION_STATE_INVALID');
 const req=requirementsAt(last.fromStep);if(!req)fail('HIGHER_CULTIVATION_STATE_INVALID');
 if(last.result==='success'?h.step!==last.fromStep+1:h.step!==last.fromStep||!req.major)fail('HIGHER_CULTIVATION_STATE_INVALID');
 if(req.major){if(!int(last.face,1,20)||(last.face>=HIGHER_CULTIVATION_POLICY.successMin)!==(last.result==='success'))fail('HIGHER_CULTIVATION_STATE_INVALID');}
 else if(last.face!==null)fail('HIGHER_CULTIVATION_STATE_INVALID');
 if(learned(state,'Qi Circulation')<req.qiCirculation||learned(state,'Meditation')<req.meditation)fail('HIGHER_CULTIVATION_STATE_INVALID');
}
/** Used only by legacy realm-lock validators after a new ledger is present.
 * @param {HigherCultivationState} state */
export function higherCultivationValid(state){if(!state.higherCultivation)return false;try{assertHigherCultivation(state);return true;}catch{return false;}}
/** An authored advanced origin starts at Early with zero claimed attempts,
 * fees, training or breakthroughs before genesis. @param {HigherCultivationState} draft */
export function initializeHigherOriginV2(draft){
 const o=draft.sourceSystems?.originV2;if(!o||!sourceOriginV2Valid(draft.sourceSystems)||draft.revision!==0||draft.logicalTick!==0||draft.higherCultivation||draft.sourceCultivation||!HIGHER_REALMS.includes(o.realmId)||draft.actors.pc_001.realmId!==o.realmId)fail('HIGHER_CULTIVATION_ORIGIN_V2_INVALID');
 const startStep=1+HIGHER_REALMS.indexOf(o.realmId)*4;
 draft.higherCultivation={format:HIGHER_CULTIVATION_FORMAT_V2,policy:HIGHER_ORIGIN_POLICY_ID,sourceHash:SOURCE_SHA256,enabledRevision:1,enabledTick:0,step:startStep,attempts:0,attemptsByTier:[0,0,0,0,0,0],feesSpent:0,lastAttempt:null,origin:{storyStart:o.storyStart,realmId:o.realmId,startStep}};
}
/** @param {HigherCultivationState} state @param {ActionCommand} command @returns {HigherCultivationGate} */
export function previewHigherCultivation(state,command){
 if(!HIGHER_CULTIVATION_KINDS.includes(command.kind))fail('HIGHER_CULTIVATION_COMMAND_UNKNOWN');
 if(command.actorId!=='pc_001'||!manualOrReviewedV3(command)||(command.kind==='HIGHER_CULTIVATION_ENABLE'&&(command.origin!=='manual-ui'||Object.hasOwn(command,'gmSchema'))))fail('HIGHER_CULTIVATION_PLAYER_REQUIRED');
 if(!exact(command.payload,[]))fail('HIGHER_CULTIVATION_PAYLOAD_INVALID');
 requireBase(state);const p=state.actors.pc_001;
 if(!p.alive||p.hp<1)fail('ACTOR_INCAPACITATED');
 if(!int(p.meridianIntegrity,0,100)||!int(p.cultivationProgress,0,100))fail('HIGHER_CULTIVATION_STATE_INVALID');
 if(state.rpgProgression?.seclusion||state.sourceCombat?.bind||state.sourceStatuses?.burn||state.sourceStatuses?.frost)fail('HIGHER_CULTIVATION_ACTIVE_CONFLICT');
 const revision=safeAdd(state.revision,1);
 if(command.kind==='HIGHER_CULTIVATION_ENABLE'){
  if(state.higherCultivation)fail('HIGHER_CULTIVATION_ALREADY_ENABLED');
  if(p.realmId!=='Dao Seeking')fail('HIGHER_CULTIVATION_DAO_PEAK_REQUIRED');
  return {kind:command.kind,tick:state.logicalTick,revision,fromStep:0,nextStep:0,requirements:null};
 }
 if(!state.higherCultivation)fail('HIGHER_CULTIVATION_NOT_ENABLED');assertHigherCultivation(state);
 const h=state.higherCultivation,req=requirementsAt(h.step),r=state.rpgProgression;
 if(!req)fail('HIGHER_CULTIVATION_CAP');if(!r)fail('HIGHER_CULTIVATION_DAO_PEAK_REQUIRED');
 if(!effectiveSkillNames(state).includes('Meditation'))fail('HIGHER_CULTIVATION_SKILLS_REQUIRED');
 if(h.attempts>=HIGHER_CULTIVATION_POLICY.maxAttempts)fail('HIGHER_CULTIVATION_ATTEMPT_CAP');
 if(learned(state,'Qi Circulation')<req.qiCirculation||learned(state,'Meditation')<req.meditation)fail('HIGHER_CULTIVATION_PRACTICE_REQUIRED');
 if(p.maxQi<req.qi||p.qi<req.qi||p.cultivationProgress<req.progress||p.meridianIntegrity<req.meridian||r.willpower<req.willpower)fail('HIGHER_CULTIVATION_PRECONDITION_FAILED');
 const stones=state.wallets.pc_001?.spirit_stones;if(!int(stones,0,Number.MAX_SAFE_INTEGER)||stones<req.fee)fail('HIGHER_CULTIVATION_FUNDS_REQUIRED');
 safeAdd(h.attempts,1);safeAdd(h.feesSpent,req.fee);if(req.major)safeAdd(h.attemptsByTier[req.tier],1);
 return {kind:command.kind,tick:safeAdd(state.logicalTick,HIGHER_CULTIVATION_POLICY.ticks),revision,fromStep:h.step,nextStep:h.step+1,requirements:req};
}
/** @param {Pick<HigherCultivationState,'higherCultivation'>} state @param {Pick<ActionCommand,'kind'>} command */
export function higherCultivationRequiresRoll(state,command){return command.kind==='HIGHER_CULTIVATION_ADVANCE'&&!!state.higherCultivation&&state.higherCultivation.step<24&&state.higherCultivation.step%4===0;}
/** @param {HigherCultivationState} draft @param {ActionCommand} command @param {HigherCultivationGate} gate @param {{face:number}|null} dice */
export function applyHigherCultivation(draft,command,gate,dice=null){
 const checked=previewHigherCultivation(draft,command);if(!gate||canonical(checked)!==canonical(gate))fail('HIGHER_CULTIVATION_GATE_INVALID');
 const req=checked.requirements;
 if(req?.major){if(!dice||!int(dice.face,1,20))fail('HIGHER_CULTIVATION_ROLL_REQUIRED');}
 else if(dice!==null)fail('HIGHER_CULTIVATION_ROLL_UNEXPECTED');
 if(command.kind==='HIGHER_CULTIVATION_ENABLE'){
  draft.higherCultivation={format:HIGHER_CULTIVATION_FORMAT,policy:HIGHER_CULTIVATION_POLICY_ID,sourceHash:SOURCE_SHA256,enabledRevision:checked.revision,enabledTick:checked.tick,step:0,attempts:0,attemptsByTier:[0,0,0,0,0,0],feesSpent:0,lastAttempt:null};
  return 'Enabled higher cultivation from Dao Seeking Peak; no realm, resource, item or travel grant';
 }
 const h=draft.higherCultivation;if(!h||!req)fail('HIGHER_CULTIVATION_NOT_ENABLED');
 const p=draft.actors.pc_001,success=!req.major||!!dice&&dice.face>=HIGHER_CULTIVATION_POLICY.successMin;
 rpgSpendResources(draft,{Qi:req.qiCost,Willpower:req.willpower});
 if(req.fee)draft.wallets.pc_001.spirit_stones-=req.fee;
 h.attempts++;h.feesSpent+=req.fee;if(req.major)h.attemptsByTier[req.tier]++;
 draft.logicalTick=checked.tick;
 if(success){h.step=checked.nextStep;p.realmId=req.realm;p.cultivationProgress=0;}
 else {p.hp=Math.max(0,p.hp-Math.max(1,Math.floor(p.maxHp*HIGHER_CULTIVATION_POLICY.failHpPercent/100)));p.alive=p.hp>0;p.meridianIntegrity=Math.max(0,p.meridianIntegrity-HIGHER_CULTIVATION_POLICY.failMeridian);}
 h.lastAttempt={revision:checked.revision,tick:checked.tick,fromStep:checked.fromStep,toStep:h.step,result:success?'success':'failure',face:req.major?dice?.face??null:null};
 return `${req.major?'Major breakthrough':'Higher substage refinement'} ${success?'succeeded':'failed'}: ${success?req.label:stageAt(h.step).label}; ${req.qiCost} Qi, ${req.willpower} Willpower${req.fee?`, ${req.fee} Spirit Stones`:''} spent${success?'':'; 10% maximum HP and 10 meridian injury'}`;
}
/** Owned presentation; action gates remain authoritative at dispatch time.
 * @param {HigherCultivationState} state */
export function higherCultivationView(state){
 const h=state.higherCultivation,stage=h?higherCultivationStage(state):null,next=h?requirementsAt(h.step):null;
 const options=(h?['HIGHER_CULTIVATION_ADVANCE']:['HIGHER_CULTIVATION_ENABLE']).map(kind=>{let gate=null,reason='';try{gate=previewHigherCultivation(state,{kind,actorId:'pc_001',origin:'manual-ui',payload:{}});}catch(error){reason=error instanceof Error?error.message:String(error);}return {kind,ready:!reason,reason,gate};});
 return {enabled:!!h,stage,next,attempts:h?.attempts??0,feesSpent:h?.feesSpent??0,options};
}
export function verifyHigherCultivationMappings(){
 let previous='Dao Seeking';for(const name of HIGHER_REALMS){const t=REGISTRY.traits[name];if(!t||!t.unlockedBy.includes(previous))fail('HIGHER_CULTIVATION_MAPPING_DRIFT');previous=name;}
 return {realms:HIGHER_REALMS.length,steps:24,sourceHash:SOURCE_SHA256};
}
