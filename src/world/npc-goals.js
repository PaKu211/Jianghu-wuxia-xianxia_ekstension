import {NPC_AWARENESS_POLICY,assertNpcAwareness,npcEnvironmentalRisk} from './npc-awareness.js';
/** Optional goals coordinate already-enrolled activities; no free items,
 * progression, travel, combat or changes to canon personality. */
import {exactKeys as exact,boundedInteger as int} from '../source-systems/gameplay-contracts.js';
import {safeAdd} from '../core/crypto.js';
import {sameCombatArea} from '../source-systems/combat-location.js';
import {npcResourceCount,localResourceMember} from './npc-resources.js';
import {atNpcPlot,NPC_ACTIVITY_TERMS} from './npc-activity.js';
import {trainingComplete,trainingCap,SESSION_LIMIT} from './npc-cultivation.js';
import {npcEngaged} from './npc-party.js';
/** @typedef {import('../core/kernel.js').KernelState} State */
/** @typedef {import('../core/event-contracts.js').GameCommand} Command */
/** @typedef {import('./npc-combat-contracts.js').NpcCombatLedger} Combat */
/** @typedef {import('./npc-combat-contracts.js').NpcGoal} Goal */
/** @typedef {import('./npc-combat-contracts.js').NpcPersonality} Personality */
/** @typedef {Pick<State,'actors'|'npcCombat'|'logicalTick'>} View */
export const NPC_GOAL_KINDS=Object.freeze(['NPC_GOALS_ENABLE','NPC_GOAL_SET','NPC_SOCIAL_INTELLIGENCE_ENABLE','NPC_AWARENESS_ENABLE']);
export const NPC_GOAL_LIMIT=64;
export const NPC_COMPLETION_LIMIT=512;
/** @param {unknown} mode @param {unknown} target */
export function validNpcGoal(mode,target){return mode==='legacy'||mode==='rest'?target===0:mode==='gather'?int(target,1,3):mode==='cultivate'||mode==='balanced'?int(target,3,40):false;}
/** Versioned, bounded temperament policy. HP/Qi thresholds are ratios (not
 * grants), meridian is a percentage. NPCs wait for ordinary recovery. */
export const NPC_PERSONALITY_POLICY='jianghu-npc-personality-v1';
export const NPC_PERSONALITIES=Object.freeze({
 ambitious:Object.freeze({levels:3,hp:25,qi:10,meridian:70}),
 industrious:Object.freeze({levels:2,hp:50,qi:25,meridian:80}),
 cautious:Object.freeze({levels:1,hp:75,qi:50,meridian:90})
});
/** @param {unknown} value @returns {value is Personality} */
export function validNpcPersonality(value){return typeof value==='string'&&Object.hasOwn(NPC_PERSONALITIES,value);}
/** @param {unknown} mode @param {unknown} target */
export function validNpcGoalRequest(mode,target){return validNpcGoal(mode,target)||(typeof mode==='string'&&mode.startsWith('auto-')&&validNpcPersonality(mode.slice(5))&&target===0);}
/** Select an actual objective from existing assignments, not model outcomes.
 * Keep its revision identity until a new selection is explicitly requested.
 * @param {View} s @param {string} id @param {Personality} personality @returns {Pick<Goal,'mode'|'target'|'personality'|'personalityPolicy'>} */
export function selectNpcObjective(s,id,personality){
 const l=s.npcCombat,a=s.actors[id],t=l?.cultivation?.records[id],w=l?.activity?.records[id];
 const stock=npcResourceCount(l?.resources,id,NPC_ACTIVITY_TERMS.item);
 const work=!!a&&!!w?.active&&w.harvested<NPC_ACTIVITY_TERMS.lifetime&&atNpcPlot(a)&&stock<NPC_ACTIVITY_TERMS.target;
 const train=!!t?.active&&!trainingComplete(t);
 const profile={personality,personalityPolicy:/** @type {const} */('jianghu-npc-personality-v1')};
 // Ambition may produce a real, blocked Foundation objective. It never
 // performs or finances the existing explicit material-gated attempt.
 if(personality==='ambitious'&&t?.active&&t.level===25&&t.baseLevel<=25&&t.sessions<SESSION_LIMIT)return {mode:'cultivate',target:26,...profile};
 const target=train?Math.min(trainingCap(t.baseLevel,t.level>=26),t.level+NPC_PERSONALITIES[personality].levels):0;
 if(train&&(personality==='ambitious'||!work))return {mode:'cultivate',target,...profile};
 if(train&&work)return {mode:'balanced',target,...profile};
 if(work)return {mode:'gather',target:personality==='ambitious'?Math.min(3,stock+1):3,...profile};
 return {mode:'rest',target:0,...profile};
}
/** @param {View} s @param {string} id @param {Goal} g */
export function npcGoalRisk(s,id,g){
 const a=s.actors[id],policy=g.personality?NPC_PERSONALITIES[g.personality]:null;
 if(!a?.alive||!policy)return [];
 /** @type {string[]} */const out=[];
 if(a.hp*100<a.maxHp*policy.hp)out.push('risk-hp');
 if(a.maxQi>0&&a.qi*100<a.maxQi*policy.qi)out.push('risk-qi');
 if(a.meridianIntegrity<policy.meridian)out.push('risk-meridian');
 return [...out,...npcEnvironmentalRisk(s,id,g.personality)];
}
/** @param {View} s @param {string} id @param {unknown} mode @param {unknown} target @returns {Pick<Goal,'mode'|'target'|'personality'|'personalityPolicy'>} */
function requestedGoal(s,id,mode,target){
 if(typeof mode==='string'&&mode.startsWith('auto-')){const personality=mode.slice(5);if(!validNpcPersonality(personality))fail('NPC_GOAL_SET_INVALID');return selectNpcObjective(s,id,personality);}
 return {mode:/** @type {Goal['mode']} */(mode),target:Number(target)};
}
/** @param {string} code @returns {never} */function fail(code){throw Error(code);}
/** @param {State} s */export function assertNpcGoals(s){
 const l=s.npcCombat,x=l?.goals;if(x===undefined)return;
 if(!l?.activity||!l.cultivation||!exact(x,['policy','enabledRevision','enabledTick','records',...(Object.hasOwn(x,'intelligence')?['intelligence']:[])])||x.policy!=='jianghu-npc-goals-v1'||!int(x.enabledRevision,l.activity.enabledRevision+1,s.revision)||!int(x.enabledTick,l.activity.enabledTick,s.logicalTick)||!x.records||Object.getPrototypeOf(x.records)!==Object.prototype||Object.keys(x.records).length>NPC_GOAL_LIMIT)fail('NPC_GOALS_STATE_INVALID');
 const i=x.intelligence;
 if(i!==undefined){
  if(!i||!exact(i,['policy','enabledRevision','enabledTick','completions',...(Object.hasOwn(i,'awareness')?['awareness']:[])])||i.policy!=='jianghu-npc-social-intelligence-v1'||!int(i.enabledRevision,x.enabledRevision+1,s.revision)||!int(i.enabledTick,x.enabledTick,s.logicalTick)||!Array.isArray(i.completions)||i.completions.length>NPC_COMPLETION_LIMIT)fail('NPC_INTELLIGENCE_STATE_INVALID');
  let lastTick=i.enabledTick,lastRev=i.enabledRevision;const seen=new Set();
  for(const c of i.completions){
   if(!exact(c,['npcId','mode','target','sourceRevision','sourceTick','completedRevision','completedTick'])||!Object.hasOwn(x.records,c.npcId)||!['gather','cultivate','balanced'].includes(c.mode)||!validNpcGoal(c.mode,c.target)||!int(c.completedRevision,lastRev,s.revision)||!int(c.completedTick,lastTick,s.logicalTick)||!int(c.sourceRevision,x.enabledRevision+1,c.completedRevision)||!int(c.sourceTick,x.enabledTick,c.completedTick)||(c.sourceRevision===c.completedRevision&&c.sourceTick===c.completedTick)||seen.has(`${c.npcId}:${c.sourceRevision}:${c.sourceTick}`))fail('NPC_COMPLETION_INVALID');
   seen.add(`${c.npcId}:${c.sourceRevision}:${c.sourceTick}`);lastTick=c.completedTick;lastRev=c.completedRevision;
  }
 }
 assertNpcAwareness(s);
 for(const [id,g] of Object.entries(x.records)){
  if(l.bindings[id]?.kind!=='custom'||!s.actors[id]||!exact(g,['mode','target','revision','tick',...(Object.hasOwn(g,'personality')?['personality','personalityPolicy']:[])])||(Object.hasOwn(g,'personality')&&(!validNpcPersonality(g.personality)||g.personalityPolicy!==NPC_PERSONALITY_POLICY||g.mode==='legacy'))||!validNpcGoal(g.mode,g.target)||!int(g.revision,x.enabledRevision+1,s.revision)||!int(g.tick,x.enabledTick,s.logicalTick))fail('NPC_GOAL_RECORD_INVALID');
 }
}
/** @param {State} s @param {Command} c */export function previewNpcGoals(s,c){
 const l=s.npcCombat,x=l?.goals,d=c.payload;
 if(c.kind==='NPC_AWARENESS_ENABLE'){if(c.origin!=='manual-ui'||Object.hasOwn(c,'gmSchema')||!x?.intelligence||x.intelligence.awareness||l?.active||!s.actors.pc_001.alive||!exact(d,[]))fail('NPC_AWARENESS_ENABLE_INVALID');return;}
 if(c.kind==='NPC_SOCIAL_INTELLIGENCE_ENABLE'){if(c.origin!=='manual-ui'||Object.hasOwn(c,'gmSchema')||!x||x.intelligence||l?.active||!exact(d,[]))fail('NPC_INTELLIGENCE_ENABLE_INVALID');return;}
 if(c.kind==='NPC_GOALS_ENABLE'){if(c.origin!=='manual-ui'||Object.hasOwn(c,'gmSchema')||!l?.activity||l.active||x||!exact(d,[]))fail('NPC_GOALS_ENABLE_INVALID');return;}
 if(!l||!x||l.active||!exact(d,['npcId','mode','target'])||typeof d.npcId!=='string'||!validNpcGoalRequest(d.mode,d.target)||!localResourceMember(s,d.npcId))fail('NPC_GOAL_SET_INVALID');
 const old=x.records[d.npcId],next=requestedGoal(s,d.npcId,d.mode,d.target);if(!old&&Object.keys(x.records).length>=NPC_GOAL_LIMIT)fail('NPC_GOAL_LIMIT');if((!old&&d.mode==='legacy')||(old?.mode===next.mode&&old?.target===next.target&&old?.personality===next.personality))fail('NPC_GOAL_NO_CHANGE');
}
/** @param {State} s @param {Command} c */export function applyNpcGoals(s,c){
 const l=s.npcCombat;if(!l)fail('NPC_GOALS_STATE_INVALID');const revision=safeAdd(s.revision,1),tick=s.logicalTick;
 if(c.kind==='NPC_GOALS_ENABLE'){l.goals={policy:'jianghu-npc-goals-v1',enabledRevision:revision,enabledTick:tick,records:{}};return 'Enabled persistent NPC goals; existing assignments and resources unchanged';}
 const x=l.goals;if(!x)fail('NPC_GOALS_STATE_INVALID');
 if(c.kind==='NPC_AWARENESS_ENABLE'){if(!x.intelligence)fail('NPC_AWARENESS_ENABLE_INVALID');x.intelligence.awareness={policy:NPC_AWARENESS_POLICY,enabledRevision:revision,enabledTick:tick,contentions:[]};return 'Enabled local threat awareness and grounded peer competition; no time, resource or relationship grants';}
 if(c.kind==='NPC_SOCIAL_INTELLIGENCE_ENABLE'){x.intelligence={policy:'jianghu-npc-social-intelligence-v1',enabledRevision:revision,enabledTick:tick,completions:[]};return 'Enabled goal succession and peer trade familiarity; no time, items or relationship grants';}
 const id=String(c.payload.npcId),next=requestedGoal(s,id,c.payload.mode,c.payload.target);
 // Keep a legacy record as an explicit, replayable reset rather than erase it.
 x.records[id]={...next,revision,tick};return `Set ${l.bindings[id].name} goal: ${next.mode} ${next.target}${next.personality?' (NPC selected: '+next.personality+')':''}; no time, resource or advancement granted`;
}
/** A dormant opted-in personality may adopt a newly available objective
 * after a committed change (enrollment, return to plot, stock transfer).
 * Rest has no trackable story thread, so this cannot silently replace a
 * followed concrete objective. No elapsed credit for the new objective.
 * @param {State} s */
export function advanceDormantNpcObjectives(s){
 const l=s.npcCombat;if(!l?.goals||l.active)return '';
 let selected=0;
 for(const [id,g] of Object.entries(l.goals.records)){
  if(g.mode!=='rest'||!g.personality||!s.actors[id]?.alive||npcEngaged(l,id))continue;
  const next=selectNpcObjective(s,id,g.personality);if(next.mode==='rest')continue;
  l.goals.records[id]={...next,revision:safeAdd(s.revision,1),tick:s.logicalTick};selected++;
 }
 return selected?`; ${selected} dormant NPC(s) adopted an available objective; no elapsed credit or reward`:'';
}
/** Archive actual completed personality goals before selecting successors. Called at
 * natural practice/work boundaries and at commit end; no elapsed credit is given
 * to the new goal. Intermediate objectives in a single command share its revision
 * but have distinct ticks. Followed story threads can only refer to committed goals.
 * @param {State} s */
export function advanceNpcSuccession(s){
 const l=s.npcCombat,x=l?.goals,i=x?.intelligence;if(!l||!x||!i)return 0;
 let n=0;const revision=safeAdd(s.revision,1),tick=s.logicalTick;
 for(const id of Object.keys(x.records).sort()){
  if(i.completions.length>=NPC_COMPLETION_LIMIT)break;
  const g=x.records[id];if(!g.personality||!s.actors[id]?.alive||npcEngaged(l,id)||!npcGoalStatus(s,id).complete)continue;
  const next=selectNpcObjective(s,id,g.personality);
  if(next.mode===g.mode&&next.target===g.target)continue;
  i.completions.push({npcId:id,mode:g.mode,target:g.target,sourceRevision:g.revision,sourceTick:g.tick,completedRevision:revision,completedTick:tick});
  x.records[id]={...next,revision,tick};n++;
 }
 return n;
}
/** A followed goal may have been completed offscreen and then succeeded by a
 * different objective. Its actual outcome remains independent of the current goal.
 * @param {Pick<State,'npcCombat'>} s @param {import('./npc-combat-contracts.js').NpcStoryThread} t */
export function archivedNpcGoalCompletion(s,t){
 return s.npcCombat?.goals?.intelligence?.completions.some(c=>c.npcId===t.npcId&&c.sourceRevision===t.sourceRevision&&c.mode===t.mode&&c.target===t.target&&c.completedRevision>t.openedRevision)??false;
}
/** Read-only motivation decision. Stock goals are renewable, level goals are
 * capped by the existing progression gates. Explicit pause always wins.
 * @param {View} s @param {string} id */
export function npcGoalDecision(s,id){
 const l=s.npcCombat,g=l?.goals?.records[id];if(!g||g.mode==='legacy')return 'legacy';
 const a=s.actors[id],t=l?.cultivation?.records[id],w=l?.activity?.records[id];
 if(!a?.alive||npcEngaged(l,id)||g.mode==='rest'||npcGoalRisk(s,id,g).length)return 'rest';
 const stock=npcResourceCount(l?.resources,id,NPC_ACTIVITY_TERMS.item),work=!!w?.active&&w.harvested<NPC_ACTIVITY_TERMS.lifetime&&atNpcPlot(a)&&stock<(g.mode==='gather'?g.target:NPC_ACTIVITY_TERMS.target);
 const train=!!t?.active&&!trainingComplete(t)&&t.level<g.target;
 if(g.mode==='gather')return work?'gather':'rest';
 if(g.mode==='balanced'&&work)return 'gather';
 return train?'train':'rest';
}
/** Explain a decision without changing scheduling or authoritative state.
 * A target can be incomplete even when the NPC is resting. Expose the
 * unmet prerequisites rather than asking the model to invent progress.
 * @param {View} s @param {string} id */
export function npcGoalStatus(s,id){
 const l=s.npcCombat,g=l?.goals?.records[id],a=s.actors[id],b=l?.bindings[id],t=l?.cultivation?.records[id],w=l?.activity?.records[id];
 const decision=npcGoalDecision(s,id),level=b?.level??0,stock=npcResourceCount(l?.resources,id,NPC_ACTIVITY_TERMS.item);
 const needsWork=!!g&&(g.mode==='gather'?stock<g.target:g.mode==='balanced'&&stock<NPC_ACTIVITY_TERMS.target);
 const needsTrain=!!g&&['cultivate','balanced'].includes(g.mode)&&level<g.target;
 const complete=!!g&&['cultivate','balanced','gather'].includes(g.mode)&&!needsWork&&!needsTrain;
 /** @type {string[]} */const blockers=[];
 if(!g||g.mode==='legacy')return {decision,complete,reason:'legacy',blockers};
 if(!a?.alive)return {decision,complete,reason:'dead',blockers:['dead']};
 if(npcEngaged(l,id))return {decision,complete,reason:'engaged',blockers:['engaged']};
 if(g.mode==='rest')return {decision,complete,reason:g.personality?'no-eligible-objective':'rest-requested',blockers};
 if(needsWork){
  if(!w)blockers.push('work-not-enrolled');
  else if(!w.active)blockers.push('work-paused');
  else if(w.harvested>=NPC_ACTIVITY_TERMS.lifetime)blockers.push('work-limit');
  else if(!atNpcPlot(a))blockers.push('away-from-plot');
 }
 if(needsTrain){
  if(!t)blockers.push('training-not-enrolled');
  else if(t.level===25&&trainingCap(t.baseLevel,t.level>=26)===25)blockers.push('foundation-required');
  else if(t.sessions>=SESSION_LIMIT||trainingComplete(t))blockers.push('training-limit');
  else if(!t.active)blockers.push('training-paused');
 }
 const risks=complete?[]:npcGoalRisk(s,id,g);blockers.push(...risks);
 return {decision,complete,reason:complete?'target-met':decision==='gather'?'gathering':decision==='train'?'training':risks.some(r=>r==='risk-known-hostility'||r==='risk-local-hostile-combat')?'risk-avoidance':risks.length?'risk-recovery':blockers.length?'blocked':'resting',blockers};
}
/** Local, bounded projection; no remote goal information or fabricated beliefs.
 * @param {View} s */
export function localNpcGoals(s){
 const l=s.npcCombat,p=s.actors.pc_001;if(!l?.goals||!p)return [];
 return Object.entries(l.goals.records).sort(([a],[b])=>a<b?-1:a>b?1:0).filter(([id])=>s.actors[id]?.alive&&sameCombatArea(p,s.actors[id])).map(([id,g])=>{
  const level=l.bindings[id].level,stock=npcResourceCount(l.resources,id,NPC_ACTIVITY_TERMS.item),m=l.tactics?.memory[id];
  return {id,name:l.bindings[id].name,...g,level,stock,...npcGoalStatus(s,id),ownDuels:m?.duels??0,ownHostile:m?.hostile??0};
 });
}

/** Completed objective evidence available only from currently local living NPCs.
 * The tick is when the completion was recognized, not a claim about pre-opt-in
 * history. The bounded view never reads other locations or dead NPCs.
 * @param {View} s */
export function localNpcGoalCompletions(s){
 const l=s.npcCombat,pc=s.actors.pc_001;if(!l?.goals?.intelligence||!pc?.alive)return [];
 return l.goals.intelligence.completions.filter(c=>s.actors[c.npcId]?.alive&&sameCombatArea(pc,s.actors[c.npcId])).slice(-16).reverse().map(c=>({...c,name:l.bindings[c.npcId].name}));
}
