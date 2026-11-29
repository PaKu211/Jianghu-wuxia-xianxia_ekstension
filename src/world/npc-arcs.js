/** Player-curated groupings of observed story threads. No independent quest,
 * reward, world mutation, or claim of a causal link between member threads. */
import {exactKeys as exact,boundedInteger as int} from '../source-systems/gameplay-contracts.js';
import {safeAdd} from '../core/crypto.js';
/** @typedef {import('../core/kernel.js').KernelState} State */
/** @typedef {import('../core/event-contracts.js').GameCommand} Command */
/** @typedef {import('./npc-combat-contracts.js').NpcStoryLedger} Story */
/** @typedef {import('./npc-combat-contracts.js').NpcStoryArc} Arc */
/** @typedef {import('./npc-combat-contracts.js').NpcStoryThread} Thread */
export const NPC_ARC_KINDS=Object.freeze(['NPC_ARC_ENABLE','NPC_ARC_CREATE','NPC_ARC_ATTACH','NPC_ARC_ABANDON']);
export const NPC_ARC_LIMIT=32;
export const NPC_ARC_MEMBER_LIMIT=4;
/** @param {string} code @returns {never} */function fail(code){throw Error(code);}
/** @param {unknown} id */
export function validArcId(id){return typeof id==='string'&&/^arc:[1-9][0-9]*$/.test(id)&&Number.isSafeInteger(Number(id.slice(4)));}
/** @param {Story} story @param {Arc} arc @returns {'open'|'resolved'|'mixed'|'interrupted'} */
function outcome(story,arc){const threads=arc.members.map(m=>story.threads[m.threadId]);if(threads.some(t=>t.status==='open'))return 'open';const resolved=threads.filter(t=>t.status==='resolved').length;return resolved===threads.length?'resolved':resolved>0?'mixed':'interrupted';}
/** @param {Story} story */
function available(story){const used=new Set(Object.values(story.arcs?.records??{}).flatMap(a=>a.members.map(m=>m.threadId)));return Object.entries(story.threads).filter(([id,t])=>t.status==='open'&&!used.has(id)).map(([id])=>id).sort();}
/** @param {State} s */
export function assertNpcArcs(s){const story=s.npcCombat?.story,x=story?.arcs;if(x===undefined){if(story&&Object.hasOwn(story,'arcs'))fail('NPC_ARC_STATE_INVALID');return;}
 if(!story||!exact(x,['policy','enabledRevision','enabledTick','records'])||x.policy!=='jianghu-story-arcs-v1'||!int(x.enabledRevision,story.enabledRevision+1,s.revision)||!int(x.enabledTick,story.enabledTick,s.logicalTick)||!x.records||Object.getPrototypeOf(x.records)!==Object.prototype||Object.keys(x.records).length>NPC_ARC_LIMIT)fail('NPC_ARC_STATE_INVALID');
 const used=new Set();
 for(const [id,a] of Object.entries(x.records)){
  if(!exact(a,['createdRevision','createdTick','members','status','closedRevision','closedTick'])||!validArcId(id)||id!==`arc:${a.createdRevision}`||!int(a.createdRevision,x.enabledRevision+1,s.revision)||!int(a.createdTick,x.enabledTick,s.logicalTick)||!Array.isArray(a.members)||a.members.length<2||a.members.length>NPC_ARC_MEMBER_LIMIT||!['open','resolved','mixed','interrupted','abandoned'].includes(a.status))fail('NPC_ARC_RECORD_INVALID');
  let last=a.createdRevision,lastTick=a.createdTick;
  /** @type {Thread[]} */const threads=[];
  for(const [i,m] of a.members.entries()){
   if(!exact(m,['threadId','joinedRevision','joinedTick'])||typeof m.threadId!=='string'||!Object.hasOwn(story.threads,m.threadId)||used.has(m.threadId)||!int(m.joinedRevision,i<2?a.createdRevision:last+1,i<2?a.createdRevision:s.revision)||!int(m.joinedTick,lastTick,s.logicalTick)||(i<2&&m.joinedTick!==a.createdTick))fail('NPC_ARC_MEMBER_INVALID');
   const t=story.threads[m.threadId];if(t.openedRevision>=m.joinedRevision||t.openedTick>m.joinedTick||(t.closedRevision!==null&&(t.closedRevision<=m.joinedRevision||(t.closedTick??-1)<m.joinedTick)))fail('NPC_ARC_MEMBER_INVALID');
   // An attachment is valid only if at least one earlier member was open then.
   if(i>=2&&!threads.some(p=>p.closedRevision===null||p.closedRevision>m.joinedRevision))fail('NPC_ARC_MEMBER_INVALID');
   if(i===1&&a.members[0].threadId>=m.threadId)fail('NPC_ARC_MEMBER_INVALID');
   used.add(m.threadId);threads.push(t);last=m.joinedRevision;lastTick=m.joinedTick;
  }
  if(a.status==='open'){if(a.closedRevision!==null||a.closedTick!==null||outcome(story,a)!=='open')fail('NPC_ARC_CLOSURE_INVALID');continue;}
  if(!int(a.closedRevision,last+1,s.revision)||!int(a.closedTick,lastTick,s.logicalTick))fail('NPC_ARC_CLOSURE_INVALID');
  if(a.status==='abandoned'){if(!threads.some(t=>t.closedRevision===null||t.closedRevision>/** @type {number} */(a.closedRevision)))fail('NPC_ARC_CLOSURE_INVALID');}
  else if(outcome(story,a)!==a.status||a.closedRevision!==Math.max(...threads.map(t=>t.closedRevision??-1))||a.closedTick!==Math.max(...threads.map(t=>t.closedTick??-1)))fail('NPC_ARC_CLOSURE_INVALID');
 }
}
/** @param {State} s @param {Command} c */
export function previewNpcArcs(s,c){const l=s.npcCombat,story=l?.story,x=story?.arcs,d=c.payload;
 if(!story||l?.active||!s.actors.pc_001.alive)fail('NPC_ARC_ACTION_INVALID');
 if(c.kind==='NPC_ARC_ENABLE'){if(c.origin!=='manual-ui'||Object.hasOwn(c,'gmSchema')||!exact(d,[])||x)fail('NPC_ARC_ENABLE_INVALID');return;}
 if(!x)fail('NPC_ARC_NOT_ENABLED');
 if(c.kind==='NPC_ARC_CREATE'){
  if(!exact(d,['firstThreadId','secondThreadId'])||typeof d.firstThreadId!=='string'||typeof d.secondThreadId!=='string'||d.firstThreadId===d.secondThreadId)fail('NPC_ARC_ACTION_INVALID');
  if(Object.keys(x.records).length>=NPC_ARC_LIMIT)fail('NPC_ARC_LIMIT');
  const ids=available(story);if(!ids.includes(d.firstThreadId)||!ids.includes(d.secondThreadId))fail('NPC_ARC_THREAD_UNAVAILABLE');return;
 }
 if(!exact(d,c.kind==='NPC_ARC_ATTACH'?['arcId','threadId']:['arcId'])||!validArcId(d.arcId))fail('NPC_ARC_ACTION_INVALID');
 const a=x.records[String(d.arcId)];if(!a||a.status!=='open')fail('NPC_ARC_NOT_OPEN');
 if(c.kind==='NPC_ARC_ATTACH'){if(a.members.length>=NPC_ARC_MEMBER_LIMIT)fail('NPC_ARC_MEMBER_LIMIT');if(typeof d.threadId!=='string'||!available(story).includes(d.threadId))fail('NPC_ARC_THREAD_UNAVAILABLE');}
}
/** @param {State} s @param {Command} c */
export function applyNpcArcs(s,c){const story=s.npcCombat?.story;if(!story)fail('NPC_ARC_NOT_ENABLED');const revision=safeAdd(s.revision,1),tick=s.logicalTick;
 if(c.kind==='NPC_ARC_ENABLE'){story.arcs={policy:'jianghu-story-arcs-v1',enabledRevision:revision,enabledTick:tick,records:{}};return 'Story arcs enabled; no time or reward';}
 const x=story.arcs;if(!x)fail('NPC_ARC_NOT_ENABLED');
 /** @param {string} threadId */const member=threadId=>({threadId,joinedRevision:revision,joinedTick:tick});
 if(c.kind==='NPC_ARC_CREATE'){const id=`arc:${revision}`;x.records[id]={createdRevision:revision,createdTick:tick,members:[String(c.payload.firstThreadId),String(c.payload.secondThreadId)].sort().map(member),status:'open',closedRevision:null,closedTick:null};return `Created ${id} from two tracked threads; no time or reward`;}
 const a=x.records[String(c.payload.arcId)];if(c.kind==='NPC_ARC_ATTACH'){a.members.push(member(String(c.payload.threadId)));return `Attached tracked thread to ${c.payload.arcId}; no time or reward`;}
 a.status='abandoned';a.closedRevision=revision;a.closedTick=tick;return `Abandoned ${c.payload.arcId}; member threads unchanged`;
}
/** Called only after underlying thread closure; never inspects offscreen facts.
 * @param {State} s */
export function advanceNpcArcs(s){const story=s.npcCombat?.story;if(!story?.arcs)return '';let closed=0;for(const a of Object.values(story.arcs.records)){if(a.status!=='open')continue;const status=outcome(story,a);if(status==='open')continue;a.status=status;a.closedRevision=safeAdd(s.revision,1);a.closedTick=s.logicalTick;closed++;}return closed?`; ${closed} story arc(s) concluded from tracked outcomes; no extra reward`:'';}
/** Read-only player journal; does not expose new facts from the world.
 * @param {Pick<State,'npcCombat'>} s */
export function npcArcJournal(s){const l=s.npcCombat,story=l?.story;if(!l||!story?.arcs)return [];return Object.entries(story.arcs.records).map(([id,a])=>({id,...a,members:a.members.map(m=>{const t=story.threads[m.threadId];return {...m,name:l.bindings[t.npcId].name,kind:t.kind,status:t.status};})}));}
/** @param {Pick<State,'npcCombat'>} s */
export function npcArcView(s){const story=s.npcCombat?.story;if(!story?.arcs)return null;const arcs=npcArcJournal(s);const eligible=available(story).map(id=>({id,name:s.npcCombat?.bindings[story.threads[id].npcId].name??id,kind:story.threads[id].kind}));return {arcs,eligible,canCreate:arcs.length<NPC_ARC_LIMIT&&eligible.length>=2,attachable:arcs.filter(a=>a.status==='open'&&a.members.length<NPC_ARC_MEMBER_LIMIT)};}
