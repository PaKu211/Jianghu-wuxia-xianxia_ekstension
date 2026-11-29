/** M9.4: mechanical evidence pilot, not a general story predicate evaluator.
 * Only an actual PC breakthrough committed after acceptance can complete this quest. */
import {REGISTRY} from '../source-systems/data/public-registry.js';
import {PUBLIC_START_QUESTS} from '../source-systems/data/public-quest-index.js';
import {playerAction} from '../ai/reviewed-actions.js';
import {safeAdd} from '../core/crypto.js';
import {HIGHER_CULTIVATION_FORMAT,higherCultivationValid} from '../source-systems/higher-cultivation.js';
export const FOUNDATION_QUEST='Breakthrough - Foundation Establishment';
export const QUEST_KINDS=Object.freeze(['CANON_QUEST_ACCEPT']);
import {exactKeys as exact,integer as int} from './world-contracts.js';
/** @typedef {import('./world-contracts.js').QuestState} QuestState */
/** @typedef {import('./world-contracts.js').WorldCommand} WorldCommand */
/** @typedef {import('./world-contracts.js').QuestGate} QuestGate */
/** @param {QuestState|null|undefined} s @returns {s is QuestState & {sourceSystems:NonNullable<QuestState['sourceSystems']>}} */
const eligible=s=>!!(s?.rulesetId==='murim-starter'&&s.sourceSystems&&Object.hasOwn(PUBLIC_START_QUESTS,FOUNDATION_QUEST)&&REGISTRY.storyStarts[s.sourceSystems.storyStart]?.startingQuests.includes(FOUNDATION_QUEST));
/** A completed Foundation outcome remains true after an earned continuation.
 * Preserve the legacy realm check exactly when no higher path is needed. For
 * new realms, require the complete higher validator and an activation after
 * this quest's completion; an authored advanced genesis is not earned proof.
 * The public quest projection is narrow, so the guarded new-ledger branch
 * delegates validation of the full state to the existing higher-path guard.
 * @param {QuestState} s @param {import('./world-contracts.js').QuestLedger} q */
function completedRealmValid(s,q){
 if(['Foundation Establishment','Core Formation','Nascent Soul','Spirit Severing','Dao Seeking'].includes(s.actors.pc_001.realmId))return true;
 const higherState=/** @type {QuestState & import('../source-systems/higher-cultivation.js').HigherCultivationState} */(s),h=higherState.higherCultivation;
 return !!(h&&h.format===HIGHER_CULTIVATION_FORMAT&&h.step>0&&q.completedRevision!==null&&q.completedTick!==null&&h.enabledRevision>q.completedRevision&&h.enabledTick>=q.completedTick&&higherCultivationValid(higherState));
}
/** @param {QuestState} s */
export function assertCanonicalQuest(s){
 const q=s.canonicalQuest;if(q===undefined)return;
 /** @returns {never} */
 function bad(){throw Error('CANON_QUEST_STATE_INVALID');}
 if(!eligible(s)||!exact(q,['version','acceptedRevision','acceptedTick','firstAttemptRevision','firstAttemptTick','completedRevision','completedTick'])||q.version!==1||!int(q.acceptedRevision,2,s.revision)||!int(q.acceptedTick,0,s.logicalTick))bad();
 if(q.firstAttemptRevision===null){if(q.firstAttemptTick!==null||q.completedRevision!==null||q.completedTick!==null)bad();}
 else if(!int(q.firstAttemptRevision,q.acceptedRevision+1,s.revision)||!int(q.firstAttemptTick,q.acceptedTick+1,s.logicalTick))bad();
 if(q.completedRevision===null){if(q.completedTick!==null||s.actors.pc_001.realmId!=='Qi Condensation')bad();}
 else if(q.firstAttemptRevision===null||q.firstAttemptTick===null||!int(q.completedRevision,q.firstAttemptRevision,s.revision)||!int(q.completedTick,q.firstAttemptTick,s.logicalTick)||!completedRealmValid(s,q))bad();
}
/** @param {QuestState} s @param {WorldCommand} c @returns {QuestGate} */
export function previewCanonicalQuest(s,c){
 if(c.actorId!=='pc_001'||!playerAction(c))throw Error('CANON_QUEST_PLAYER_REQUIRED');
 if(!exact(c.payload,['questId'])||c.payload.questId!==FOUNDATION_QUEST)throw Error('CANON_QUEST_UNSUPPORTED');
 if(!eligible(s)||!Object.hasOwn(s.sourceSystems.tracked,FOUNDATION_QUEST))throw Error('CANON_QUEST_TRACK_REQUIRED');
 if(s.canonicalQuest)throw Error('CANON_QUEST_ALREADY_ACCEPTED');
 if(s.actors.pc_001.realmId!=='Qi Condensation')throw Error('CANON_QUEST_REALM_REQUIRED');
 return {revision:safeAdd(s.revision,1),tick:s.logicalTick};
}
/** @param {QuestState} d @param {QuestGate} g */
export function acceptCanonicalQuest(d,g){const expected=previewCanonicalQuest(d,{actorId:'pc_001',origin:'manual-ui',payload:{questId:FOUNDATION_QUEST}});if(!g||g.revision!==expected.revision||g.tick!==expected.tick)throw Error('CANON_QUEST_GATE_INVALID');d.canonicalQuest={version:1,acceptedRevision:g.revision,acceptedTick:g.tick,firstAttemptRevision:null,firstAttemptTick:null,completedRevision:null,completedTick:null};return 'Accepted canon quest: '+FOUNDATION_QUEST;}
/** @param {QuestState} before @param {QuestState} d @param {WorldCommand} c */
export function advanceCanonicalQuest(before,d,c){
 const q=d.canonicalQuest;
 if(!before.canonicalQuest||!q||q.completedRevision!==null||c.kind!=='BREAKTHROUGH'||c.actorId!=='pc_001')return '';
 const rev=safeAdd(before.revision,1);
 if(q.firstAttemptRevision===null){q.firstAttemptRevision=rev;q.firstAttemptTick=d.logicalTick;}
 if(before.actors.pc_001.realmId==='Qi Condensation'&&d.actors.pc_001.realmId==='Foundation Establishment'){
  q.completedRevision=rev;q.completedTick=d.logicalTick;
  return '; Canon quest completed: '+FOUNDATION_QUEST+' (no authored reward)';
 }
 return '; Canon quest: breakthrough begun; completion pending';
}
/** @param {QuestState|null|undefined} s */
export function canonicalQuestView(s){
 if(!eligible(s))return null;const q=s.canonicalQuest;
 const tracked=Object.hasOwn(s.sourceSystems.tracked,FOUNDATION_QUEST);
 const phase=q?.completedRevision!=null?'COMPLETED':q?.firstAttemptRevision!=null?'OPEN_MERIDIANS':q?'PREPARE':tracked?'TRACKED':'UNTRACKED';
 let reason='';try{previewCanonicalQuest(s,{actorId:'pc_001',origin:'manual-ui',payload:{questId:FOUNDATION_QUEST}});}catch(e){reason=e instanceof Error?e.message:String(e);}
 return {questId:FOUNDATION_QUEST,phase,tracked,ready:!reason&&s.actors.pc_001.alive,reason,completedRevision:q?.completedRevision??null};
}
/** @param {QuestState|null|undefined} s */
export function canonicalQuestHint(s){const v=canonicalQuestView(s);if(!s?.canonicalQuest||!v)return '';return `Canon quest ${FOUNDATION_QUEST}: ${v.phase}; ${v.phase==='COMPLETED'?'verified breakthrough, no reward':'actual PC breakthrough required'}.`;}
