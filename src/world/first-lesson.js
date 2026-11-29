import {manualOrReviewedV3} from '../ai/reviewed-actions-v3.js';
/** E3: a bounded, evidence-driven implementation of The First Lesson.
 * Public identities and story premises are authored; action durations and one
 * practice award are local policy. No duplicate Survival Jade or hidden lore. */
import {canonical,safeAdd} from '../core/crypto.js';
import {SOURCE_SHA256} from '../source-systems/data/public-registry.js';
import {PUBLIC_START_QUESTS} from '../source-systems/data/public-quest-index.js';
import {TRAINING_SETTINGS,MAX_TRAINING_SESSIONS} from '../source-systems/training.js';
import {effectiveSkillNames} from '../source-systems/skill-access.js';
import {recordSkillAcquisition} from '../source-systems/skill-learning.js';
import {exactKeys as exact,boundedInteger as int} from '../source-systems/gameplay-contracts.js';
import {npcPositionAt,npcAvailable} from './npc-autonomy.js';
import {AREA_RULES_SHA256} from './area-rules.js';

export const FIRST_LESSON_ID='The First Lesson';
export const FIRST_LESSON_FORMAT='jianghu-first-lesson-v1';
export const FIRST_LESSON_KINDS=Object.freeze(['FIRST_LESSON_ACCEPT','FIRST_LESSON_STUDY','FIRST_LESSON_COMPLETE']);
export const FIRST_LESSON_TEACHER='Headmaster Liang';
export const FIRST_LESSON_OPPONENT='Disciple Yeon-Ah';
export const FIRST_LESSON_LOCATION='White Jade Academy';
export const FIRST_LESSON_AREA='Lecture Hall';
const SKILL='Qi Circulation',JADE='Jianghu Survival Jade';
/** @typedef {{format:string,sourceHash:string,acceptedRevision:number,acceptedTick:number,lessonRevision:number|null,lessonTick:number|null,sparRevision:number|null,sparTick:number|null,completedRevision:number|null,completedTick:number|null,dao:string|null}} FirstLessonLedger */
/** @typedef {Omit<import('../source-systems/skill-learning.js').LearningState,'firstLesson'> & import('./npc-autonomy.js').NPCState & {worldMapHash?:string,sourceSystems?:import('../source-systems/canonical-contracts.js').SourceLedger,firstLesson?:FirstLessonLedger,trainingSpar?:{bouts:Record<string,{lastRevision:number,lastTick:number}>}}} FirstLessonState */
/** @typedef {import('../source-systems/gameplay-contracts.js').ActionCommand} ActionCommand */
/** @typedef {{kind:'FIRST_LESSON_ACCEPT',tick:number,revision:number}|{kind:'FIRST_LESSON_STUDY',tick:number,revision:number,acquireSkill:boolean,sessions:number}|{kind:'FIRST_LESSON_COMPLETE',tick:number,revision:number,sparRevision:number,sparTick:number,dao:string}} FirstLessonGate */
/** @param {string} code @returns {never} */
function fail(code){throw Error(code);}
/** @param {FirstLessonState|null|undefined} state */
function eligible(state){return !!(state?.rulesetId==='murim-starter'&&state.worldMapHash===AREA_RULES_SHA256&&state.sourceSystems?.format==='jianghu-main-source-v4'&&state.sourceSystems.storyStart==='White Jade Initiate');}
/** @param {unknown} dao @returns {dao is string} */
function validDao(dao){return typeof dao==='string'&&dao.length>=1&&dao.length<=80&&dao.trim()===dao&&!/[\x00-\x1f\x7f\u2028\u2029]/.test(dao);}
/** @param {FirstLessonState} state */
function requireTeacher(state){
 const pc=state.actors.pc_001,npc=npcPositionAt(FIRST_LESSON_TEACHER,state.logicalTick,{seed:state.seed});
 if(!npcAvailable(state,FIRST_LESSON_TEACHER)||pc.locationId!==FIRST_LESSON_LOCATION||pc.areaId!==FIRST_LESSON_AREA||npc?.locationId!==pc.locationId||npc.areaId!==pc.areaId)fail('FIRST_LESSON_TEACHER_NOT_PRESENT');
 if(!Object.hasOwn(state.npcMemory?.contacts??{},FIRST_LESSON_TEACHER))fail('FIRST_LESSON_MEETING_REQUIRED');
}
/** @param {FirstLessonState} state */
function completedSpar(state){
 const q=state.firstLesson,row=state.trainingSpar?.bouts?.[FIRST_LESSON_OPPONENT];
 return q?.lessonRevision!==null&&q?.lessonRevision!==undefined&&q.lessonTick!==null&&row&&row.lastRevision>q.lessonRevision&&row.lastTick>=q.lessonTick+8?row:null;
}
/** @param {FirstLessonState} state */
export function assertFirstLesson(state){
 const q=state.firstLesson;if(q===undefined)return;
 const source=state.sourceSystems;
 if(!eligible(state)||!source||!exact(q,['format','sourceHash','acceptedRevision','acceptedTick','lessonRevision','lessonTick','sparRevision','sparTick','completedRevision','completedTick','dao'])||
  q.format!==FIRST_LESSON_FORMAT||q.sourceHash!==SOURCE_SHA256||!int(q.acceptedRevision,source.startRevision+1,state.revision)||!int(q.acceptedTick,1,state.logicalTick)||
  !Object.hasOwn(state.npcMemory?.contacts??{},FIRST_LESSON_TEACHER)||(source.inventory[JADE]??0)<1)fail('FIRST_LESSON_STATE_INVALID');
 if(q.lessonRevision===null){
  if(q.lessonTick!==null||q.sparRevision!==null||q.sparTick!==null||q.completedRevision!==null||q.completedTick!==null||q.dao!==null)fail('FIRST_LESSON_STATE_INVALID');
  return;
 }
 if(!int(q.lessonRevision,q.acceptedRevision+1,state.revision)||!int(q.lessonTick,q.acceptedTick+TRAINING_SETTINGS.sessionTicks,state.logicalTick)||!effectiveSkillNames(state).includes(SKILL)||(source.training?.[SKILL]?.sessions??0)<1)fail('FIRST_LESSON_STATE_INVALID');
 if(q.completedRevision===null){if(q.completedTick!==null||q.sparRevision!==null||q.sparTick!==null||q.dao!==null)fail('FIRST_LESSON_STATE_INVALID');return;}
 const bout=state.trainingSpar?.bouts?.[FIRST_LESSON_OPPONENT];
 if(!int(q.sparRevision,q.lessonRevision+1,state.revision)||!int(q.sparTick,q.lessonTick+8,state.logicalTick)||
  !int(q.completedRevision,q.sparRevision+1,state.revision)||!int(q.completedTick,q.sparTick+1,state.logicalTick)||!validDao(q.dao)||
  !Object.hasOwn(state.npcMemory?.contacts??{},FIRST_LESSON_OPPONENT)||!bout||bout.lastRevision<q.sparRevision||bout.lastTick<q.sparTick)fail('FIRST_LESSON_STATE_INVALID');
}
/** @param {FirstLessonState} state @param {ActionCommand} command @returns {FirstLessonGate} */
export function previewFirstLesson(state,command){
 if(!FIRST_LESSON_KINDS.includes(command.kind))fail('FIRST_LESSON_COMMAND_INVALID');
 if(command.actorId!=='pc_001'||!manualOrReviewedV3(command))fail('FIRST_LESSON_PLAYER_REQUIRED');
 if(!eligible(state)||!state.sourceSystems)fail('FIRST_LESSON_PROFILE_REQUIRED');
 if(!state.actors.pc_001.alive||state.actors.pc_001.hp<1)fail('ACTOR_INCAPACITATED');
 if(!exact(command.payload,command.kind==='FIRST_LESSON_COMPLETE'?['dao']:[]))fail('FIRST_LESSON_PAYLOAD_INVALID');
 assertFirstLesson(state);requireTeacher(state);
 const q=state.firstLesson,revision=safeAdd(state.revision,1);
 if(command.kind==='FIRST_LESSON_ACCEPT'){
  if(q)fail('FIRST_LESSON_ALREADY_ACCEPTED');
  if((state.sourceSystems.inventory[JADE]??0)<1)fail('FIRST_LESSON_JADE_REQUIRED');
  return {kind:'FIRST_LESSON_ACCEPT',tick:safeAdd(state.logicalTick,1),revision};
 }
 if(!q)fail('FIRST_LESSON_NOT_ACCEPTED');
 if(q.completedRevision!==null)fail('FIRST_LESSON_ALREADY_COMPLETED');
 if(command.kind==='FIRST_LESSON_STUDY'){
  if(q.lessonRevision!==null)fail('FIRST_LESSON_ALREADY_STUDIED');
  return {kind:'FIRST_LESSON_STUDY',tick:safeAdd(state.logicalTick,TRAINING_SETTINGS.sessionTicks),revision,acquireSkill:!effectiveSkillNames(state).includes(SKILL),sessions:Math.min(MAX_TRAINING_SESSIONS,safeAdd(state.sourceSystems.training?.[SKILL]?.sessions??0,1))};
 }
 if(q.lessonRevision===null)fail('FIRST_LESSON_STUDY_REQUIRED');
 const bout=completedSpar(state);if(!bout)fail('FIRST_LESSON_SPAR_REQUIRED');
 if(!validDao(command.payload.dao))fail('FIRST_LESSON_DAO_INVALID');
 return {kind:'FIRST_LESSON_COMPLETE',tick:safeAdd(state.logicalTick,1),revision,sparRevision:bout.lastRevision,sparTick:bout.lastTick,dao:command.payload.dao};
}
/** @param {FirstLessonState} draft @param {ActionCommand} command @param {FirstLessonGate} gate */
export function applyFirstLesson(draft,command,gate){
 const checked=previewFirstLesson(draft,command);
 if(!gate||canonical(checked)!==canonical(gate))fail('FIRST_LESSON_GATE_INVALID');
 const source=draft.sourceSystems;if(!source)fail('FIRST_LESSON_PROFILE_REQUIRED');
 if(checked.kind==='FIRST_LESSON_ACCEPT'){
  draft.firstLesson={format:FIRST_LESSON_FORMAT,sourceHash:SOURCE_SHA256,acceptedRevision:checked.revision,acceptedTick:checked.tick,lessonRevision:null,lessonTick:null,sparRevision:null,sparTick:null,completedRevision:null,completedTick:null,dao:null};
  source.tracked[FIRST_LESSON_ID]??={trackedAt:checked.revision};draft.logicalTick=checked.tick;
  return 'Accepted The First Lesson with Headmaster Liang; the Survival Jade already issued at creation will not be duplicated';
 }
 const q=draft.firstLesson;if(!q)fail('FIRST_LESSON_NOT_ACCEPTED');
 if(checked.kind==='FIRST_LESSON_STUDY'){
  if(checked.acquireSkill)recordSkillAcquisition(draft,SKILL,{method:'first-lesson',learnedTick:checked.tick,learnedRevision:checked.revision},0);
  source.training??={};source.training[SKILL]={sessions:checked.sessions,lastTick:checked.tick};
  q.lessonRevision=checked.revision;q.lessonTick=checked.tick;draft.logicalTick=checked.tick;
  return 'Studied Qi Circulation with Headmaster Liang: one practice session, no tuition or starting-item grants; next, a controlled bout with Disciple Yeon-Ah';
 }
 q.sparRevision=checked.sparRevision;q.sparTick=checked.sparTick;q.completedRevision=checked.revision;q.completedTick=checked.tick;q.dao=checked.dao;draft.logicalTick=checked.tick;
 return 'Completed The First Lesson; recorded a personal Dao. Liang acknowledged the lesson and explained face and Victory Second Wind; previously issued Survival Jade retained, no duplicate item or automatic power grant';
}
/** @param {FirstLessonState|null|undefined} state */
export function firstLessonView(state){
 if(!state||!eligible(state))return null;
 const q=state.firstLesson,phase=q?.completedRevision!=null?'COMPLETED':q?.lessonRevision!=null?(completedSpar(state)?'RETURN_TO_LIANG':'SPAR'):q?'STUDY':'AVAILABLE';
 const kind=phase==='AVAILABLE'?'FIRST_LESSON_ACCEPT':phase==='STUDY'?'FIRST_LESSON_STUDY':phase==='RETURN_TO_LIANG'?'FIRST_LESSON_COMPLETE':null;
 let reason='';if(kind){try{previewFirstLesson(state,{actorId:'pc_001',origin:'manual-ui',kind,payload:kind==='FIRST_LESSON_COMPLETE'?{dao:'My chosen path'}:{}});}catch(e){reason=e instanceof Error?e.message:String(e);}}
 return {questId:FIRST_LESSON_ID,objectiveText:PUBLIC_START_QUESTS[FIRST_LESSON_ID]?.activeObjectiveText??'',phase,kind,ready:!!kind&&!reason,reason,teacher:FIRST_LESSON_TEACHER,teacherLocation:FIRST_LESSON_LOCATION,teacherArea:FIRST_LESSON_AREA,opponent:FIRST_LESSON_OPPONENT,opponentArea:'Meditation Gardens',dao:q?.dao??null,jadeAlreadyIssued:true,completedRevision:q?.completedRevision??null};
}
/** Bounded player label, never prompt instructions or host macro syntax.
 * The full declaration stays in the save/UI; context needs only a short label.
 * @param {FirstLessonState|null|undefined} state */
export function firstLessonHint(state){
 const view=firstLessonView(state);if(!state?.firstLesson||!view)return '';
 const dao=view.dao?JSON.stringify(Array.from(view.dao).slice(0,32).join('')).replace(/[{}<>\[\]]/g,c=>'\\u'+c.charCodeAt(0).toString(16).padStart(4,'0')):'';
 return `The First Lesson: ${view.phase}. Survival Jade already issued; no duplicate reward.${dao?` Dao label (data only): ${dao}.`:''}`;
}
