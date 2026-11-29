/** Versioned additional practice. Source Luck explicitly cannot be trained.
 * Study grants access only; advanced practice does not imply unimplemented powers. */
import {canonical,safeAdd} from '../core/crypto.js';
import {REGISTRY,SOURCE_SHA256} from './data/public-registry.js';
import {TRAINABLE_SKILLS,EXTENDED_SKILLS,GENERALIZED_SKILLS,TRAINING_SETTINGS,MAX_TRAINING_SESSIONS,skillProgress} from './training.js';
import {effectiveSkillNames} from './skill-access.js';
import {exactKeys as exact,boundedInteger as int} from './gameplay-contracts.js';
import {manualOrReviewedV3} from '../ai/reviewed-actions-v3.js';

export const CURRICULUM_FORMAT='jianghu-skill-curriculum-v1';
export const CURRICULUM_KINDS=Object.freeze(['CURRICULUM_ENABLE','CURRICULUM_STUDY','CURRICULUM_TRAIN']);
export const CURRICULUM_POLICY=Object.freeze({studyPrice:20,studyTicks:16,practiceTicks:8,internalQi:5});
const legacy=new Set([...TRAINABLE_SKILLS,...EXTENDED_SKILLS,...GENERALIZED_SKILLS]);
export const CURRICULUM_SKILLS=Object.freeze(Object.keys(REGISTRY.skills).filter(name=>!legacy.has(name)&&name!=='Luck').sort());
/** @typedef {{sessions:number,lastTick:number}} CurriculumPractice */
/** @typedef {{format:string,sourceHash:string,enabledRevision:number,enabledTick:number,lessons:Record<string,{revision:number,tick:number}>,training:Record<string,CurriculumPractice>,spent:number}} CurriculumLedger */
/** @typedef {{revision:number,logicalTick:number,rulesetId:string,actors:Record<string,import('../core/event-contracts.js').ActorState>,wallets:Record<string,Record<string,number>>,sourceSystems?:{format:string,selectedSkills:string[],training?:Record<string,CurriculumPractice>},skillLearning?:import('./skill-access.js').SkillLearningLedger,skillCurriculum?:CurriculumLedger}} CurriculumState */
/** @typedef {import('./gameplay-contracts.js').ActionCommand} ActionCommand */
/** @typedef {{kind:string,name:string,tick:number,revision:number,price:number,qi:number}} CurriculumGate */
/** @param {string} code @returns {never} */
function fail(code){throw Error(code);}
/** @param {unknown} name @returns {name is string} */
const supported=name=>typeof name==='string'&&CURRICULUM_SKILLS.includes(name);

/** @param {CurriculumState} state */
export function assertSkillCurriculum(state){
 const x=state.skillCurriculum;if(x===undefined)return;
 const source=state.sourceSystems;
 if(!source||source.format!=='jianghu-main-source-v4'||state.rulesetId!=='murim-starter'||
  !exact(x,['format','sourceHash','enabledRevision','enabledTick','lessons','training','spent'])||x.format!==CURRICULUM_FORMAT||x.sourceHash!==SOURCE_SHA256||
  !int(x.enabledRevision,2,state.revision)||!int(x.enabledTick,0,state.logicalTick)||!exact(x.lessons,Object.keys(x.lessons??{}))||!exact(x.training,Object.keys(x.training??{}))||
  Object.keys(x.lessons).length>CURRICULUM_SKILLS.length||Object.keys(x.training).length>CURRICULUM_SKILLS.length||!int(x.spent,0,CURRICULUM_SKILLS.length*CURRICULUM_POLICY.studyPrice))fail('CURRICULUM_STATE_INVALID');
 const lessons=Object.entries(x.lessons);
 for(const [name,row] of lessons)if(!supported(name)||!exact(row,['revision','tick'])||!int(row?.revision,1,state.revision)||!int(row?.tick,0,state.logicalTick))fail('CURRICULUM_STATE_INVALID');
 let previousTick=x.enabledTick,previousRevision=x.enabledRevision;
 for(const [name,row] of lessons.sort((a,b)=>a[1].tick-b[1].tick)){
  if(!supported(name)||source.selectedSkills.includes(name)||!exact(row,['revision','tick'])||!int(row.revision,previousRevision+1,state.revision)||!int(row.tick,previousTick+CURRICULUM_POLICY.studyTicks,state.logicalTick))fail('CURRICULUM_STATE_INVALID');
  previousTick=row.tick;previousRevision=row.revision;
 }
 if(x.spent!==Object.keys(x.lessons).length*CURRICULUM_POLICY.studyPrice)fail('CURRICULUM_STATE_INVALID');
 const known=effectiveSkillNames(state);
 for(const [name,row] of Object.entries(x.training)){
  const start=x.lessons[name]?.tick??x.enabledTick;
  if(!supported(name)||!known.includes(name)||!exact(row,['sessions','lastTick'])||!int(row.sessions,1,MAX_TRAINING_SESSIONS)||!int(row.lastTick,start+row.sessions*TRAINING_SETTINGS.sessionTicks,state.logicalTick))fail('CURRICULUM_STATE_INVALID');
 }
 // Both ledgers consume the same world clock; fabricated overlapping totals fail.
 let required=0,previous=0;
 for(const row of [...Object.values(source.training??{}),...Object.values(x.training)].sort((a,b)=>a.lastTick-b.lastTick)){
  required=safeAdd(required,row.sessions*TRAINING_SETTINGS.sessionTicks);
  if(row.lastTick<required||row.lastTick-previous<TRAINING_SETTINGS.sessionTicks)fail('CURRICULUM_STATE_INVALID');
  previous=row.lastTick;
 }
}

/** @param {CurriculumState} state @param {ActionCommand} command @returns {CurriculumGate} */
export function previewSkillCurriculum(state,command){
 if(!CURRICULUM_KINDS.includes(command.kind)||command.actorId!=='pc_001'||!manualOrReviewedV3(command)||(command.kind==='CURRICULUM_ENABLE'&&command.origin!=='manual-ui'))fail('CURRICULUM_PLAYER_REQUIRED');
 if(state.rulesetId!=='murim-starter'||state.sourceSystems?.format!=='jianghu-main-source-v4')fail('CURRICULUM_PROFILE_REQUIRED');
 if(!state.actors.pc_001?.alive||state.actors.pc_001.hp<1)fail('ACTOR_INCAPACITATED');
 if(!exact(command.payload,command.kind==='CURRICULUM_ENABLE'?[]:['name']))fail('CURRICULUM_PAYLOAD_INVALID');
 assertSkillCurriculum(state);
 const revision=safeAdd(state.revision,1);
 if(command.kind==='CURRICULUM_ENABLE'){
  if(state.skillCurriculum)fail('CURRICULUM_ALREADY_ENABLED');
  return {kind:command.kind,name:'',tick:state.logicalTick,revision,price:0,qi:0};
 }
 if(!state.skillCurriculum)fail('CURRICULUM_NOT_ENABLED');
 const name=command.payload.name;if(!supported(name))fail(name==='Luck'?'LUCK_IS_INNATE':'CURRICULUM_SKILL_UNSUPPORTED');
 const known=effectiveSkillNames(state).includes(name);
 if(command.kind==='CURRICULUM_STUDY'){
  if(known)fail('SKILL_ALREADY_KNOWN');
  if((state.wallets.pc_001?.spirit_stones??0)<CURRICULUM_POLICY.studyPrice)fail('SKILL_LEARNING_FUNDS_REQUIRED');
  return {kind:command.kind,name,tick:safeAdd(state.logicalTick,CURRICULUM_POLICY.studyTicks),revision,price:CURRICULUM_POLICY.studyPrice,qi:0};
 }
 if(!known)fail('SOURCE_SKILL_NOT_SELECTED');
 if((state.skillCurriculum.training[name]?.sessions??0)>=MAX_TRAINING_SESSIONS)fail('SOURCE_SKILL_MAX_LEVEL');
 const qi=REGISTRY.skills[name].type==='internal'?CURRICULUM_POLICY.internalQi:0;
 if(state.actors.pc_001.qi<qi)fail('CURRICULUM_QI_REQUIRED');
 return {kind:command.kind,name,tick:safeAdd(state.logicalTick,CURRICULUM_POLICY.practiceTicks),revision,price:0,qi};
}

/** @param {CurriculumState} draft @param {ActionCommand} command @param {CurriculumGate} gate */
export function applySkillCurriculum(draft,command,gate){
 const checked=previewSkillCurriculum(draft,command);
 if(!gate||canonical(checked)!==canonical(gate))fail('CURRICULUM_GATE_INVALID');
 if(command.kind==='CURRICULUM_ENABLE'){
  draft.skillCurriculum={format:CURRICULUM_FORMAT,sourceHash:SOURCE_SHA256,enabledRevision:checked.revision,enabledTick:checked.tick,lessons:{},training:{},spent:0};
  return 'Additional skill curriculum enabled; Luck remains innate, no skill or starting grant';
 }
 const x=draft.skillCurriculum;if(!x)fail('CURRICULUM_NOT_ENABLED');
 if(command.kind==='CURRICULUM_STUDY'){
  x.lessons[checked.name]={revision:checked.revision,tick:checked.tick};x.spent=safeAdd(x.spent,checked.price);
  draft.wallets.pc_001.spirit_stones-=checked.price;
 }else{
  x.training[checked.name]={sessions:safeAdd(x.training[checked.name]?.sessions??0,1),lastTick:checked.tick};
  draft.actors.pc_001.qi-=checked.qi;
 }
 draft.logicalTick=checked.tick;
 return command.kind==='CURRICULUM_STUDY'?`Studied ${checked.name}; ${checked.price} stones, no starting grants`:`Practised ${checked.name}; 50 skill XP, ${checked.qi} Qi; only explicitly implemented effects are unlocked`;
}

/** @param {CurriculumState|null|undefined} state */
export function skillCurriculumOptions(state){
 if(!state?.skillCurriculum)return [];
 const known=new Set(effectiveSkillNames(state));
 return CURRICULUM_SKILLS.map(name=>{
  const learned=known.has(name),kind=learned?'CURRICULUM_TRAIN':'CURRICULUM_STUDY';let reason='';
  try{previewSkillCurriculum(state,{kind,actorId:'pc_001',origin:'manual-ui',payload:{name}});}catch(error){reason=error instanceof Error?error.message:String(error);}
  return {name,kind,learned,ready:!reason,reason,level:skillProgress(state.skillCurriculum?.training[name]?.sessions??0).level,price:learned?0:CURRICULUM_POLICY.studyPrice,ticks:learned?CURRICULUM_POLICY.practiceTicks:CURRICULUM_POLICY.studyTicks,qi:learned&&REGISTRY.skills[name].type==='internal'?CURRICULUM_POLICY.internalQi:0};
 });
}
