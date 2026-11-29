/** Explicit player adjudication for unsupported authored narrative predicates.
 * A record is NOT engine proof, canonical completion, event execution or a reward. */
import {PUBLIC_QUEST_CONDITION_TYPES} from './quest-condition-index.js';
import {REGISTRY} from '../source-systems/data/public-registry.js';
import {FOUNDATION_QUEST} from './canonical-quests.js';
import {safeAdd} from '../core/crypto.js';
export const NARRATIVE_KINDS=Object.freeze(['NARRATIVE_QUEST_ATTEST','NARRATIVE_QUEST_RETRACT']);
import {plainRecord as obj,exactKeys as exact} from './world-contracts.js';
/** @typedef {import('./world-contracts.js').QuestState} QuestState */
/** @typedef {import('./world-contracts.js').WorldCommand} WorldCommand */
/** @typedef {import('./world-contracts.js').NarrativeGate} NarrativeGate */
/** @param {unknown} n @returns {n is string} */
const noteOk=n=>typeof n==='string'&&n.length>0&&n.length<=160&&n===n.trim()&&!/[\x00-\x1f\x7f]/.test(n);
/** @param {QuestState|null|undefined} s @param {unknown} id @returns {s is QuestState & {sourceSystems:NonNullable<QuestState['sourceSystems']>}} */
const supported=(s,id)=>!!(s?.sourceSystems&&typeof id==='string'&&id!==FOUNDATION_QUEST&&Object.hasOwn(PUBLIC_QUEST_CONDITION_TYPES,id)&&REGISTRY.storyStarts[s.sourceSystems.storyStart]?.startingQuests.includes(id));
/** @param {QuestState} s */
export function assertNarrativeAdjudication(s){const x=s.narrativeAdjudication;if(x===undefined)return;
 /** @returns {never} */
 function bad(){throw Error('NARRATIVE_ADJUDICATION_STATE_INVALID');}
 if(!s.sourceSystems||!exact(x,['version','records'])||x.version!==1||!obj(x.records)||Object.keys(x.records).length>62)bad();
 for(const [id,r] of Object.entries(x.records)){if(!supported(s,id)||!exact(r,['revision','tick','note'])||!Number.isSafeInteger(r.revision)||r.revision<2||r.revision>s.revision||!Number.isSafeInteger(r.tick)||r.tick<0||r.tick>s.logicalTick||!noteOk(r.note))bad();}
}
/** @param {QuestState} s @param {WorldCommand} c @returns {NarrativeGate} */
export function previewNarrativeAdjudication(s,c){if(c.actorId!=='pc_001'||c.origin!=='manual-ui')throw Error('NARRATIVE_PLAYER_ONLY');
 if(!NARRATIVE_KINDS.includes(c.kind??''))throw Error('NARRATIVE_ACTION_INVALID');
 const attest=c.kind==='NARRATIVE_QUEST_ATTEST',p=c.payload;if(!exact(p,attest?['questId','note']:['questId'])||typeof p.questId!=='string'||!supported(s,p.questId))throw Error('NARRATIVE_QUEST_UNSUPPORTED');
 const existing=Object.hasOwn(s.narrativeAdjudication?.records??{},p.questId);
 if(attest){if(!Object.hasOwn(s.sourceSystems.tracked,p.questId))throw Error('NARRATIVE_TRACK_REQUIRED');if(existing)throw Error('NARRATIVE_ALREADY_ATTESTED');if(!noteOk(p.note))throw Error('NARRATIVE_NOTE_INVALID');}
 else if(!existing)throw Error('NARRATIVE_NOT_ATTESTED');
 return {revision:safeAdd(s.revision,1),id:p.questId,attest};
}
/** @param {QuestState} d @param {WorldCommand} c @param {NarrativeGate} g */
export function applyNarrativeAdjudication(d,c,g){const expected=previewNarrativeAdjudication(d,c);if(!g||g.id!==expected.id||g.attest!==expected.attest||g.revision!==expected.revision)throw Error('NARRATIVE_GATE_INVALID');const note=c.payload.note;if(g.attest&&!noteOk(note))throw Error('NARRATIVE_NOTE_INVALID');const x=d.narrativeAdjudication??(d.narrativeAdjudication={version:1,records:{}});
 if(g.attest){x.records[g.id]={revision:g.revision,tick:d.logicalTick,note:/** @type {string} */(note)};return `Player-attested narrative resolution: ${g.id} (unverified; no reward)`;}
 delete x.records[g.id];return `Retracted player-attested resolution: ${g.id}`;
}
/** @param {QuestState|null|undefined} s @param {unknown} id */
export function narrativeQuestView(s,id){if(typeof id!=='string'||!supported(s,id))return null;const row=s.narrativeAdjudication?.records?.[id];return {id,type:PUBLIC_QUEST_CONDITION_TYPES[/** @type {keyof typeof PUBLIC_QUEST_CONDITION_TYPES} */(id)],tracked:Object.hasOwn(s.sourceSystems.tracked,id),attested:!!row,note:row?.note??''};}
/** @param {QuestState|null|undefined} s */
export function narrativeQuestHint(s){const ids=Object.keys(s?.narrativeAdjudication?.records??{}).filter(id=>Object.hasOwn(s?.sourceSystems?.tracked??{},id)).sort().slice(0,3);return ids.length?`Player-attested story resolution, not engine proof: ${ids.join('; ')}. No mechanical rewards or event completion.`:'';}
