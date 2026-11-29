/** Opt-in evidence-based social and area awareness. No invented friendship,
 * psychic knowledge, movement, items or rewards. */
import {sameCombatArea} from '../source-systems/combat-location.js';
import {REALMS} from '../core/realms.js';
import {activeGroup,pendingEnemies,npcEngaged} from './npc-party.js';
import {unresolvedNpcHostility} from './npc-social.js';
import {exactKeys as exact,boundedInteger as int} from '../source-systems/gameplay-contracts.js';
import {NPC_ACTIVITY_TERMS as T,peerFamiliarity,atNpcPlot} from './npc-activity.js';
/** @typedef {import('../core/kernel.js').KernelState} State */
/** @typedef {Pick<State,'actors'|'npcCombat'|'logicalTick'>} View */
/** @typedef {import('./npc-combat-contracts.js').NpcPersonality} Personality */
export const NPC_AWARENESS_POLICY='jianghu-npc-awareness-v1';
export const NPC_CONTENTION_LIMIT=512;
/** @param {State} s */
export function assertNpcAwareness(s){
 const l=s.npcCombat,i=l?.goals?.intelligence,x=i?.awareness;if(x===undefined)return;
 if(!x||!i||!l?.activity||!exact(x,['policy','enabledRevision','enabledTick','contentions'])||x.policy!==NPC_AWARENESS_POLICY||!int(x.enabledRevision,i.enabledRevision+1,s.revision)||!int(x.enabledTick,i.enabledTick,s.logicalTick)||!Array.isArray(x.contentions)||x.contentions.length>NPC_CONTENTION_LIMIT)throw Error('NPC_AWARENESS_STATE_INVALID');
 let last=x.enabledTick;const seen=new Set(),counts=new Map();
 for(const r of x.contentions){
  const a=l.activity.records[r?.workerId],b=l.activity.records[r?.holderId];
  if(!exact(r,['tick','workerId','holderId','holderHarvestTick','observed'])||!int(r.tick,Math.max(last,x.enabledTick+1),s.logicalTick)||typeof r.workerId!=='string'||typeof r.holderId!=='string'||r.workerId===r.holderId||!Object.hasOwn(l.activity.records,r.workerId)||!Object.hasOwn(l.activity.records,r.holderId)||!a||!b||r.tick<=a.enrolledTick||!int(r.holderHarvestTick,b.enrolledTick+1,r.tick)||r.holderHarvestTick!==r.tick||b.lastHarvestTick===null||b.lastHarvestTick<r.holderHarvestTick||typeof r.observed!=='boolean'||seen.has(`${r.tick}:${r.workerId}`))throw Error('NPC_CONTENTION_INVALID');
  const count=(counts.get(r.workerId)??0)+1;if(count>a.windows||b.harvested<1)throw Error('NPC_CONTENTION_INVALID');counts.set(r.workerId,count);
  seen.add(`${r.tick}:${r.workerId}`);last=r.tick;
 }
}
/** A quota miss records one same-tick peer harvest; not a claim of malicious
 * intent. Called only after ordinary vitals and custody gates pass.
 * @param {State} s @param {State} before @param {string} id @param {number} tick */
export function recordNpcContention(s,before,id,tick){
 const l=s.npcCombat,x=l?.goals?.intelligence?.awareness,activity=l?.activity;if(!x||!activity||tick<=x.enabledTick||x.contentions.length>=NPC_CONTENTION_LIMIT)return;
 const a=s.actors[id];
 const holders=Object.entries(activity.records).filter(([other,r])=>other!==id&&r.lastHarvestTick===tick&&s.actors[other]?.alive&&atNpcPlot(s.actors[other])&&sameCombatArea(a,s.actors[other])).sort(([a,p],[b,q])=>(q.lastHarvestTick??0)-(p.lastHarvestTick??0)||(a<b?-1:a>b?1:0));
 if(!holders.length)return;const [holderId,h]=holders[0];if(h.lastHarvestTick===null)return;
 const pc=s.actors.pc_001,old=before.actors.pc_001;
 x.contentions.push({tick,workerId:id,holderId,holderHarvestTick:h.lastHarvestTick,observed:!!pc.alive&&!!old.alive&&!before.npcCombat?.active&&!l?.active&&sameCombatArea(pc,old)&&sameCombatArea(pc,a)});
}
/** Local exposure to a present hostile fight or own unresolved conflict.
 * Abstract encounter area, not line of sight. No remote knowledge.
 * @param {View} s @param {string} id @param {Personality|undefined} personality */
export function npcEnvironmentalRisk(s,id,personality){
 const l=s.npcCombat,a=s.actors[id],p=s.actors.pc_001;
 if(!l?.goals?.intelligence?.awareness||!personality||!a?.alive||!p?.alive||npcEngaged(l,id)||!sameCombatArea(a,p))return [];
 const threshold=personality==='cautious'?-12:personality==='industrious'?0:2;
 const level=REALMS.indexOf(a.realmId),dangerous=(/** @type {string} */ actorId)=>{const t=s.actors[actorId];return !!t?.alive&&sameCombatArea(a,t)&&REALMS.indexOf(t.realmId)-level>=threshold;};
 /** @type {string[]} */const risks=[];
 if(unresolvedNpcHostility(s,id)>0&&dangerous('pc_001'))risks.push('risk-known-hostility');
 if(l.active?.stakes==='hostile'){
  const g=activeGroup(l),enemies=g?pendingEnemies(g):[l.active.npcId];
  if(dangerous('pc_001')||enemies.some(dangerous))risks.push('risk-local-hostile-combat');
 }
 return risks;
}
/** Actual two-way exchange is a cooperation signal, not friendship. Quota
 * contests count against the buyer's preference for a holder (directional).
 * Even a contested peer is eligible when no other seller is available.
 * @param {View} s @param {string} buyer @param {string} seller */
export function peerSocialPreference(s,buyer,seller){
 const l=s.npcCombat,m=l?.activity?.market,x=l?.goals?.intelligence?.awareness,rows=m?.receipts??[];
 const familiar=peerFamiliarity(m,buyer,seller);if(!x)return familiar;
 const reciprocal=rows.some(r=>r.buyer===buyer&&r.seller===seller)&&rows.some(r=>r.buyer===seller&&r.seller===buyer);
 const contests=Math.min(4,x.contentions.filter(r=>r.workerId===buyer&&r.holderId===seller).length);
 return 2*familiar+(reciprocal?2:0)-contests;
}
/** Only witnessed contention between currently local living workers.
 * @param {View} s */
export function localNpcContentions(s){
 const l=s.npcCombat,p=s.actors.pc_001,x=l?.goals?.intelligence?.awareness;if(!x||!p?.alive)return [];
 return x.contentions.filter(r=>r.observed&&[r.workerId,r.holderId].every(id=>s.actors[id]?.alive&&sameCombatArea(p,s.actors[id]))).slice(-8).reverse().map(r=>({...r,workerName:l.bindings[r.workerId].name,holderName:l.bindings[r.holderId].name}));
}

/** A local player-facing relationship view requires witnessed exchange in both directions.
 * Offscreen receipts may influence the participants, but cannot be projected here.
 * @param {View} s */
export function localNpcCooperation(s){
 const l=s.npcCombat,p=s.actors.pc_001;if(!l?.goals?.intelligence?.awareness||!p?.alive)return [];
 const rows=(l.activity?.market?.receipts??[]).filter(r=>r.observed&&[r.buyer,r.seller].every(id=>s.actors[id]?.alive&&sameCombatArea(p,s.actors[id])));
 const pairs=new Map();
 for(const r of rows){if(r.buyer>=r.seller||!rows.some(q=>q.buyer===r.seller&&q.seller===r.buyer))continue;const key=r.buyer+':'+r.seller;pairs.set(key,{first:r.buyer,second:r.seller,firstName:l.bindings[r.buyer].name,secondName:l.bindings[r.seller].name});}
 return [...pairs.values()].slice(-8);
}
