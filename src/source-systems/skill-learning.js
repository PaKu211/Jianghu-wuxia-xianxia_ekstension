import {manualOrReviewedV3} from '../ai/reviewed-actions-v3.js';
/** E3: paid access to the explicitly supported practice set. Numerical lesson
 * terms are local policy; no trainer, source starting grants or XP is invented. */
import {canonical,safeAdd} from '../core/crypto.js';
import {SOURCE_SHA256} from './data/public-registry.js';
import {TRAINABLE_SKILLS,EXTENDED_SKILLS,GENERALIZED_SKILLS,TRAINING_SETTINGS} from './training.js';
import {effectiveSkillNames} from './skill-access.js';
import {exactKeys as exact,boundedInteger as int} from './gameplay-contracts.js';

export const SKILL_LEARNING_FORMAT='jianghu-skill-learning-v1';
export const SKILL_LEARNING_POLICY='jianghu-paid-study-v1';
export const SKILL_LEARNING_TERMS=Object.freeze({price:20,ticks:16});
export const LEARNABLE_SKILLS=Object.freeze([...TRAINABLE_SKILLS,...EXTENDED_SKILLS,...GENERALIZED_SKILLS]);
/** @typedef {import('./skill-access.js').SkillLearningLedger} SkillLearningLedger */
/** @typedef {{revision:number,logicalTick:number,rulesetId:string,actors:Record<string,import('../core/event-contracts.js').ActorState>,wallets:Record<string,Record<string,number>>,sourceSystems?:{format:string,selectedSkills:string[],startRevision?:number,storyStart?:string,training?:Record<string,{sessions:number,lastTick:number}>},skillLearning?:SkillLearningLedger,firstLesson?:{lessonTick:number|null,lessonRevision:number|null}}} LearningState */
/** @typedef {import('./gameplay-contracts.js').ActionCommand} ActionCommand */
/** @typedef {{name:string,price:number,ticks:number,tick:number,revision:number}} SkillLearningGate */
/** @param {string} code @returns {never} */
function fail(code){throw Error(code);}
/** @param {unknown} name @returns {name is string} */
const supported=name=>typeof name==='string'&&LEARNABLE_SKILLS.includes(name);
/** @param {LearningState} state */
export function assertSkillLearning(state){
 const x=state.skillLearning;if(x===undefined)return;
 const source=state.sourceSystems;
 if(!source||source.format!=='jianghu-main-source-v4'||state.rulesetId!=='murim-starter'||
  !exact(x,['format','policy','sourceHash','lessons','spent'])||x.format!==SKILL_LEARNING_FORMAT||x.policy!==SKILL_LEARNING_POLICY||x.sourceHash!==SOURCE_SHA256||
  !x.lessons||typeof x.lessons!=='object'||Array.isArray(x.lessons)||Object.keys(x.lessons).length<1||Object.keys(x.lessons).length>LEARNABLE_SKILLS.length||!int(x.spent,0,LEARNABLE_SKILLS.length*SKILL_LEARNING_TERMS.price))fail('SKILL_LEARNING_STATE_INVALID');
 let paid=0,previousTick=0,previousRevision=0;
 for(const [name,row] of Object.entries(x.lessons).sort((a,b)=>a[1].learnedTick-b[1].learnedTick)){
  if(!supported(name)||source.selectedSkills.includes(name)||!exact(row,['learnedTick','learnedRevision','method'])||
   !['paid-study','first-lesson'].includes(row.method)||!int(row.learnedRevision,(source.startRevision??1)+1,state.revision)||
   !int(row.learnedTick,1,state.logicalTick)||row.learnedRevision<=previousRevision)fail('SKILL_LEARNING_STATE_INVALID');
  const tutorial=row.method==='first-lesson',ticks=tutorial?TRAINING_SETTINGS.sessionTicks:SKILL_LEARNING_TERMS.ticks;
  if(row.learnedTick-previousTick<ticks)fail('SKILL_LEARNING_STATE_INVALID');
  if(tutorial&&(name!=='Qi Circulation'||source.storyStart!=='White Jade Initiate'||state.firstLesson?.lessonTick!==row.learnedTick||state.firstLesson?.lessonRevision!==row.learnedRevision))fail('SKILL_LEARNING_STATE_INVALID');
  if(!tutorial)paid++;
  const training=source.training?.[name];
  if(training&&training.lastTick-row.learnedTick<(training.sessions-(tutorial?1:0))*TRAINING_SETTINGS.sessionTicks)fail('SKILL_LEARNING_STATE_INVALID');
  previousTick=row.learnedTick;previousRevision=row.learnedRevision;
 }
 if(x.spent!==paid*SKILL_LEARNING_TERMS.price)fail('SKILL_LEARNING_STATE_INVALID');
}
/** @param {LearningState} state @param {ActionCommand} command @returns {SkillLearningGate} */
export function previewSkillLearning(state,command){
 if(command.kind!=='SKILL_LEARN')fail('SKILL_LEARNING_COMMAND_INVALID');
 if(command.actorId!=='pc_001'||!manualOrReviewedV3(command))fail('SKILL_LEARNING_PLAYER_REQUIRED');
 if(!exact(command.payload,['name'])||!supported(command.payload.name))fail('SKILL_LEARNING_UNSUPPORTED');
 if(state.rulesetId!=='murim-starter'||state.sourceSystems?.format!=='jianghu-main-source-v4')fail('SKILL_LEARNING_PROFILE_REQUIRED');
 if(!state.actors.pc_001?.alive||state.actors.pc_001.hp<1)fail('ACTOR_INCAPACITATED');
 assertSkillLearning(state);
 const name=command.payload.name;
 if(effectiveSkillNames(state).includes(name))fail('SKILL_ALREADY_KNOWN');
 if((state.wallets.pc_001?.spirit_stones??0)<SKILL_LEARNING_TERMS.price)fail('SKILL_LEARNING_FUNDS_REQUIRED');
 return {name,price:SKILL_LEARNING_TERMS.price,ticks:SKILL_LEARNING_TERMS.ticks,tick:safeAdd(state.logicalTick,SKILL_LEARNING_TERMS.ticks),revision:safeAdd(state.revision,1)};
}
/** Internal shared insertion; caller must validate its authoritative action.
 * The academy caller is the only zero-price policy and records its own receipt.
 * @param {LearningState} state @param {string} name @param {import('./skill-access.js').SkillLearningRow} row @param {number} price */
export function recordSkillAcquisition(state,name,row,price){
 if(!supported(name)||effectiveSkillNames(state).includes(name)||!exact(row,['learnedTick','learnedRevision','method'])||
  !(row.method==='paid-study'?price===SKILL_LEARNING_TERMS.price:row.method==='first-lesson'&&name==='Qi Circulation'&&price===0))fail('SKILL_LEARNING_GATE_INVALID');
 const ledger=state.skillLearning??{format:SKILL_LEARNING_FORMAT,policy:SKILL_LEARNING_POLICY,sourceHash:SOURCE_SHA256,lessons:{},spent:0};
 const spent=safeAdd(ledger.spent,price);
 state.skillLearning={...ledger,lessons:{...ledger.lessons,[name]:{...row}},spent};
}
/** @param {LearningState} draft @param {ActionCommand} command @param {SkillLearningGate} gate */
export function applySkillLearning(draft,command,gate){
 const checked=previewSkillLearning(draft,command);
 if(!gate||canonical(gate)!==canonical(checked))fail('SKILL_LEARNING_GATE_INVALID');
 const wallet=draft.wallets.pc_001,nextBalance=wallet.spirit_stones-checked.price;
 recordSkillAcquisition(draft,checked.name,{learnedTick:checked.tick,learnedRevision:checked.revision,method:'paid-study'},checked.price);
 wallet.spirit_stones=nextBalance;draft.logicalTick=checked.tick;
 return `Learned ${checked.name}: paid ${checked.price} Spirit Stones for study materials over ${checked.ticks} ticks; access at earned level 0, no starting-item grants`;
}
/** @param {LearningState|null|undefined} state */
export function skillLearningOptions(state){
 if(!state||state.sourceSystems?.format!=='jianghu-main-source-v4'||state.rulesetId!=='murim-starter')return [];
 const known=new Set(effectiveSkillNames(state));
 return LEARNABLE_SKILLS.filter(name=>!known.has(name)).map(name=>{
  let reason='';try{previewSkillLearning(state,{kind:'SKILL_LEARN',actorId:'pc_001',origin:'manual-ui',payload:{name}});}catch(e){reason=e instanceof Error?e.message:String(e);}
  return {name,...SKILL_LEARNING_TERMS,ready:!reason,reason};
 });
}
