import {NPC_ARC_KINDS,assertNpcArcs,previewNpcArcs,applyNpcArcs,advanceNpcArcs} from './npc-arcs.js';
/** Emergent story threads are player-visible commitments to verified facts,
 * not quests with free rewards. Observation gates preserve local knowledge. */
import {exactKeys as exact,boundedInteger as int} from '../source-systems/gameplay-contracts.js';
import {safeAdd} from '../core/crypto.js';
import {sameCombatArea} from '../source-systems/combat-location.js';
import {localNpcGoals,npcGoalStatus,validNpcGoal,archivedNpcGoalCompletion} from './npc-goals.js';
import {localNpcKnowledge,npcSocialView,unresolvedNpcHostility} from './npc-social.js';
/** @typedef {import('../core/kernel.js').KernelState} State */
/** @typedef {import('../core/event-contracts.js').GameCommand} Command */
/** @typedef {import('./npc-combat-contracts.js').NpcStoryThread} Thread */
/** @typedef {import('./npc-combat-contracts.js').NpcStoryKind} Kind */
/** @typedef {{id:string,kind:Kind,npcId:string,sourceRevision:number,mode:Thread['mode'],target:Thread['target'],name:string}} Opportunity */
export const NPC_STORY_KINDS=Object.freeze(['NPC_STORY_ENABLE','NPC_STORY_FOLLOW','NPC_STORY_ABANDON',...NPC_ARC_KINDS]);
export const NPC_STORY_LIMIT=64;
/** @param {string} code @returns {never} */function fail(code){throw Error(code);}
/** @param {Kind} kind @param {string} id @param {number} rev */
const key=(kind,id,rev)=>`${kind}:${id}:${rev}`;
/** @param {unknown} id */
export function validStoryId(id){return typeof id==='string'&&id.length<=160&&/^(goal|grievance|report):encnpc_[ac]_[a-zA-Z0-9_-]+:[1-9][0-9]*$/.test(id)&&Number.isSafeInteger(Number(id.split(':')[2]));}
/** @param {State} s @param {string} npcId */
function localLiving(s,npcId){return !!s.actors.pc_001?.alive&&!!s.actors[npcId]?.alive&&sameCombatArea(s.actors.pc_001,s.actors[npcId]);}
/** @param {State} s @param {Thread} t @returns {'open'|'resolved'|'superseded'} */
function evaluate(s,t){
 const l=s.npcCombat;
 if(t.kind==='goal'){
  if(archivedNpcGoalCompletion(s,t))return localLiving(s,t.npcId)?'resolved':'open';
  if(l?.goals?.records[t.npcId]?.revision!==t.sourceRevision)return 'superseded';
  // An offscreen achievement remains an unconfirmed lead until the player
  // actually meets the living NPC. No remote stock/level in story prompts.
  return localLiving(s,t.npcId)&&npcGoalStatus(s,t.npcId).complete?'resolved':'open';
 }
 if(t.kind==='grievance'){
  if(l?.social?.lastHostile[t.npcId]?.revision!==t.sourceRevision)return 'superseded';
  return unresolvedNpcHostility(s,t.npcId)===0?'resolved':'open';
 }
 const report=l?.social?.reports[t.npcId];
 return !report||report.revision!==t.sourceRevision?'superseded':report.mediatedRevision!==null?'resolved':'open';
}
/** Local observable hooks. Tracked threads are separate from eligibility;
 * seeing an opportunity never grants an item, knowledge to NPCs or a quest.
 * @param {import('./context-contracts.js').PresentationState} s @returns {Opportunity[]} */
export function npcStoryOpportunities(s){
 const l=s.npcCombat,x=l?.story;if(!l||!x||l.active||!s.actors.pc_001.alive||Object.keys(x.threads).length>=NPC_STORY_LIMIT)return [];
 /** @type {Opportunity[]} */const rows=[];
 /** @param {Kind} kind @param {string} id @param {number} rev @param {Thread['mode']} mode @param {Thread['target']} target */
 const add=(kind,id,rev,mode=null,target=null)=>{const threadId=key(kind,id,rev);if(!Object.hasOwn(x.threads,threadId)&&!rows.some(r=>r.id===threadId))rows.push({id:threadId,kind,npcId:id,sourceRevision:rev,mode,target,name:l.bindings[id].name});};
 for(const g of localNpcGoals(s))if(!g.complete&&!['rest','legacy'].includes(g.mode))add('goal',g.id,g.revision,g.mode,g.target);
 for(const r of npcSocialView(s)?.relations??[]){const rev=l.social?.lastHostile[r.id]?.revision;if(r.grievance>0&&rev)add('grievance',r.id,rev);}
 for(const row of localNpcKnowledge(s))for(const r of row.reports)add('report',r.victimId,r.reportRevision);
 return rows.sort((a,b)=>a.sourceRevision-b.sourceRevision||(a.id<b.id?-1:a.id>b.id?1:0)).slice(0,32);
}
/** @param {State} s */
export function assertNpcStory(s){
 const l=s.npcCombat,x=l?.story;if(x===undefined)return;
 if(!l?.goals||!exact(x,['policy','enabledRevision','enabledTick','threads',...(Object.hasOwn(x,'arcs')?['arcs']:[])])||x.policy!=='jianghu-story-threads-v1'||!int(x.enabledRevision,l.goals.enabledRevision+1,s.revision)||!int(x.enabledTick,l.goals.enabledTick,s.logicalTick)||!x.threads||Object.getPrototypeOf(x.threads)!==Object.prototype||Object.keys(x.threads).length>NPC_STORY_LIMIT)fail('NPC_STORY_STATE_INVALID');
 for(const [id,t] of Object.entries(x.threads)){
  if(!exact(t,['kind','npcId','sourceRevision','mode','target','openedRevision','openedTick','status','closedRevision','closedTick'])||!validStoryId(id)||!['goal','grievance','report'].includes(t.kind)||!Object.hasOwn(l.bindings,t.npcId)||id!==key(t.kind,t.npcId,t.sourceRevision)||!int(t.sourceRevision,l.enabledRevision+1,t.openedRevision-1)||!int(t.openedRevision,x.enabledRevision+1,s.revision)||!int(t.openedTick,x.enabledTick,s.logicalTick)||!['open','resolved','superseded','abandoned'].includes(t.status)||(t.kind==='goal'?l.bindings[t.npcId].kind!=='custom'||!['gather','cultivate','balanced'].includes(t.mode??'')||!validNpcGoal(t.mode,t.target):t.mode!==null||t.target!==null))fail('NPC_STORY_THREAD_INVALID');
  if(t.status==='open'?(t.closedRevision!==null||t.closedTick!==null||evaluate(s,t)!=='open'):!int(t.closedRevision,t.openedRevision+1,s.revision)||!int(t.closedTick,t.openedTick,s.logicalTick))fail('NPC_STORY_CLOSURE_INVALID');
 }
 assertNpcArcs(s);
}
/** @param {State} s @param {Command} c */
export function previewNpcStory(s,c){
 if(NPC_ARC_KINDS.includes(c.kind)){previewNpcArcs(s,c);return;}
 const l=s.npcCombat,x=l?.story,d=c.payload;
 if(c.kind==='NPC_STORY_ENABLE'){if(c.origin!=='manual-ui'||Object.hasOwn(c,'gmSchema')||!exact(d,[])||!l?.goals||l.active||x)fail('NPC_STORY_ENABLE_INVALID');return;}
 if(!x||l?.active||!exact(d,['threadId'])||typeof d.threadId!=='string'||!validStoryId(d.threadId))fail('NPC_STORY_ACTION_INVALID');
 if(c.kind==='NPC_STORY_FOLLOW'){if(Object.hasOwn(x.threads,d.threadId))fail('NPC_STORY_ALREADY_TRACKED');if(!npcStoryOpportunities(s).some(r=>r.id===d.threadId))fail('NPC_STORY_NOT_LOCAL_OR_CURRENT');}
 else if(x.threads[d.threadId]?.status!=='open')fail('NPC_STORY_NOT_OPEN');
}
/** @param {State} s @param {Command} c */
export function applyNpcStory(s,c){
 if(NPC_ARC_KINDS.includes(c.kind))return applyNpcArcs(s,c);
 const l=s.npcCombat;if(!l)fail('NPC_STORY_STATE_INVALID');const revision=safeAdd(s.revision,1),tick=s.logicalTick;
 if(c.kind==='NPC_STORY_ENABLE'){l.story={policy:'jianghu-story-threads-v1',enabledRevision:revision,enabledTick:tick,threads:{}};return 'Story threads enabled; no time, reward or new quest granted';}
 const x=l.story;if(!x)fail('NPC_STORY_STATE_INVALID');const id=String(c.payload.threadId);
 if(c.kind==='NPC_STORY_FOLLOW'){const r=npcStoryOpportunities(s).find(row=>row.id===id);if(!r)fail('NPC_STORY_NOT_LOCAL_OR_CURRENT');x.threads[id]={kind:r.kind,npcId:r.npcId,sourceRevision:r.sourceRevision,mode:r.mode,target:r.target,openedRevision:revision,openedTick:tick,status:'open',closedRevision:null,closedTick:null};return `Followed ${r.kind} thread for ${r.name}; no time or reward granted`;}
 const t=x.threads[id];t.status='abandoned';t.closedRevision=revision;t.closedTick=tick;return `Abandoned ${t.kind} thread for ${l.bindings[t.npcId].name}; world state unchanged`;
}
/** Finalize tracking after all gameplay reducers; only verified outcomes.
 * @param {State} s */
export function advanceNpcStory(s){const l=s.npcCombat,x=l?.story;if(!l||!x)return '';let closed=0,superseded=0;
 for(const t of Object.values(x.threads)){if(t.status!=='open')continue;const status=evaluate(s,t);if(status==='open')continue;t.status=status;t.closedRevision=safeAdd(s.revision,1);t.closedTick=s.logicalTick;if(status==='resolved')closed++;else superseded++;}
 return (closed?`; ${closed} story thread(s) resolved by verified outcome, no extra reward`:'')+(superseded?`; ${superseded} story thread(s) superseded by new facts`:'')+advanceNpcArcs(s);
}
/** Player journal contains only accepted threads and observed closures.
 * @param {Pick<State,'npcCombat'>} s */
export function npcStoryJournal(s){const l=s.npcCombat,x=l?.story;if(!l||!x)return [];return Object.entries(x.threads).map(([id,t])=>({id,...t,name:l.bindings[t.npcId].name}));}
/** @param {State} s */
export function npcStoryView(s){return s.npcCombat?.story?{opportunities:npcStoryOpportunities(s),threads:npcStoryJournal(s)}:null;}
