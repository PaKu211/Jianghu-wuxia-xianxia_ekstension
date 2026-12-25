/** Bounded, opt-in multi-actor encounter state. Existing solo wire format is unchanged. */
import {exactKeys as exact,boundedInteger as int} from '../source-systems/gameplay-contracts.js';
import {sameCombatArea} from '../source-systems/combat-location.js';
import {NPC_TACTIC_PROFILES} from './npc-tactics-index.js';
import {npcLoadout} from './npc-roster.js';
/** @typedef {import('./npc-combat-contracts.js').NpcCombatLedger} Ledger */
/** @typedef {import('../core/kernel.js').KernelState} State */
/** @typedef {import('./npc-combat-contracts.js').NpcGroupEncounter} Group */
export const NPC_GROUP_KINDS=Object.freeze(['NPC_GROUP_ENABLE','NPC_GROUP_BEGIN','NPC_GROUP_FOCUS']);
export const NPC_GROUP_POLICY='jianghu-npc-group-v1';
/** @param {Ledger|undefined} l */
export function activeGroup(l){const g=l?.party?.encounter;return g?.status==='active'?g:null;}
/** @param {Group} g */
export const pendingEnemies=g=>g.enemyIds.filter(id=>!Object.hasOwn(g.outcomes,id));
/** @param {Ledger|undefined} l @param {string} id */
export function npcEngaged(l,id){const g=activeGroup(l);return g?pendingEnemies(g).includes(id)||g.companionId===id:l?.active?.npcId===id;}
/** Independent stable per-slot draws; legacy solo uses 0..5. @param {Group} g @param {string} id */
export function groupDraw(g,id){return id===g.companionId?40:10+8*g.enemyIds.indexOf(id);}
/** @param {unknown} v */
const record=v=>!!v&&typeof v==='object'&&Object.getPrototypeOf(v)===Object.prototype;
/** @param {string} code @returns {never} */
function fail(code){throw Error(code);}
/** @param {State} s */
export function assertNpcGroup(s){
 const l=s.npcCombat,x=l?.party;if(x===undefined)return;
 if(!l?.tactics||!exact(x,['policy','enabledRevision','encounter'])||x.policy!==NPC_GROUP_POLICY||!int(x.enabledRevision,l.tactics.enabledRevision+1,s.revision))fail('NPC_GROUP_STATE_INVALID');
 const g=x.encounter;if(g===null)return;
  if(!exact(g,['enemyIds','companionId','startedRevision','status','rounds','outcomes','guards','lastRound'])||!Array.isArray(g.enemyIds)||g.enemyIds.length<1||g.enemyIds.length>3||(g.enemyIds.length===1&&g.companionId===null)||new Set(g.enemyIds).size!==g.enemyIds.length||g.enemyIds.some((id,i)=>typeof id!=='string'||!Object.hasOwn(l.bindings,id)||(i>0&&g.enemyIds[i-1]>=id))||!(g.companionId===null||(typeof g.companionId==='string'&&Object.hasOwn(l.bindings,g.companionId)&&l.bindings[g.companionId].kind==='custom'&&!g.enemyIds.includes(g.companionId)))||!int(g.startedRevision,x.enabledRevision+1,s.revision)||!int(g.rounds,0,s.revision-g.startedRevision)||!['active','victory','retreat','defeat'].includes(g.status)||!record(g.outcomes)||!record(g.guards))fail('NPC_GROUP_ENCOUNTER_INVALID');
 const pending=pendingEnemies(g),pc=s.actors.pc_001;
 if(g.status==='active'){
  if(!l.active||l.active.stakes!=='hostile'||l.active.startedRevision!==g.startedRevision||l.active.rounds!==g.rounds||!pending.includes(l.active.npcId)||!pending.length||!pc.alive||l.tactics.guard||pending.some(id=>!s.actors[id]?.alive||!sameCombatArea(pc,s.actors[id]))||(g.companionId!==null&&(!s.actors[g.companionId]||!sameCombatArea(pc,s.actors[g.companionId]))))fail('NPC_GROUP_ACTIVE_INVALID');
 }else if(pending.length||Object.keys(g.guards).length||l.active?.startedRevision===g.startedRevision)fail('NPC_GROUP_SETTLEMENT_INVALID');
 for(const [id,o] of Object.entries(g.outcomes)){
  if(!g.enemyIds.includes(id)||!l.tactics.memory[id]||l.tactics.memory[id].lastRevision<o.revision||(l.tactics.memory[id].lastRevision===o.revision&&(l.tactics.memory[id].lastOutcome!==o.outcome||l.tactics.memory[id].lastStakes!=='hostile'))||!exact(o,['npcId','encounterRevision','revision','tick','outcome','rewardCreated'])||o.npcId!==id||o.encounterRevision!==g.startedRevision||!int(o.revision,g.startedRevision+1,s.revision)||!int(o.tick,0,s.logicalTick)||!['kill','yield','defeat','retreat'].includes(o.outcome)||typeof o.rewardCreated!=='boolean'||(o.rewardCreated&&(o.outcome!=='kill'||l.rewards[id]?.revision!==o.revision||l.rewards[id]?.encounterRevision!==g.startedRevision))||(l.rewards[id]?.encounterRevision===g.startedRevision&&!o.rewardCreated))fail('NPC_GROUP_OUTCOME_INVALID');
 }
 if((g.status==='victory'||g.status==='active')&&Object.values(g.outcomes).some(o=>!['kill','yield'].includes(o.outcome)))fail('NPC_GROUP_SETTLEMENT_INVALID');
 if(g.status==='retreat'&&!Object.values(g.outcomes).some(o=>o.outcome==='retreat')||g.status==='defeat'&&Object.values(g.outcomes).some(o=>o.outcome==='retreat'))fail('NPC_GROUP_SETTLEMENT_INVALID');
 for(const [id,r] of Object.entries(l.rewards))if(r.encounterRevision===g.startedRevision&&!g.outcomes[id]?.rewardCreated)fail('NPC_GROUP_OUTCOME_INVALID');
 for(const [id,r] of Object.entries(g.guards))if((!pending.includes(id)&&!(id===g.companionId&&s.actors[id]?.alive&&npcLoadout(l,id).length))||!exact(r,['npcId','ability','capacity','expiresAt'])||r.npcId!==id||!npcLoadout(l,id).includes(r.ability)||NPC_TACTIC_PROFILES[r.ability]?.[0]!=='guard'||r.capacity!==NPC_TACTIC_PROFILES[r.ability][3]*2||r.expiresAt!==s.logicalTick+1)fail('NPC_GROUP_GUARD_INVALID');
 const last=g.lastRound;if(g.rounds===0?last!==null:!last)fail('NPC_GROUP_ROUND_INVALID');
 if(last){
  if(!exact(last,['revision','tick','actions'])||!int(last.revision,g.startedRevision+1,s.revision)||!int(last.tick,1,s.logicalTick)||!Array.isArray(last.actions)||last.actions.length>4||new Set(last.actions.map(a=>a.attackerId)).size!==last.actions.length)fail('NPC_GROUP_ROUND_INVALID');
  let order=-1;
  for(const a of last.actions){
   const ally=a.attackerId===g.companionId,slot=ally?0:1+g.enemyIds.indexOf(a.attackerId),named=['technique','guard','heal'].includes(a.kind),attack=['strike','technique'].includes(a.kind);
   if(!exact(a,['attackerId','targetId','kind','ability','qiCost','damage','healed','roll'])||(!ally&&!g.enemyIds.includes(a.attackerId))||slot<=order||(!ally&&g.outcomes[a.attackerId]&&g.outcomes[a.attackerId].revision<last.revision)||!['strike','technique','guard','heal','yield','blocked'].includes(a.kind)||(ally?(!['strike','blocked','technique','guard','heal'].includes(a.kind)||(attack||a.kind==='blocked'?!g.enemyIds.includes(a.targetId):a.targetId!==a.attackerId)):(attack?!(a.targetId==='pc_001'||a.targetId===g.companionId):a.targetId!==a.attackerId))||!int(a.damage,0,Number.MAX_SAFE_INTEGER)||!int(a.healed,0,s.actors[a.attackerId].maxHp)||!int(a.qiCost,0,s.actors[a.attackerId].maxQi)||(attack?(!a.roll||a.roll.sides!==20||a.roll.drawIndex!==groupDraw(g,a.attackerId)||!int(a.roll.face,1,20)):a.roll!==null||a.damage!==0))fail('NPC_GROUP_ACTION_INVALID');
   if(named){const p=a.ability===null?null:NPC_TACTIC_PROFILES[a.ability];if(!p||(l.roster?.profiles[a.attackerId]&&l.roster.profiles[a.attackerId].revision>=g.startedRevision)||!npcLoadout(l,a.attackerId).includes(a.ability??'')||a.qiCost!==p[1]||(a.kind==='technique'?!['physical','qi'].includes(p[0]):a.kind!==p[0])||(a.kind==='heal'?a.healed<1||a.healed>p[3]*2:a.healed!==0))fail('NPC_GROUP_ACTION_INVALID');}else if(a.ability!==null||a.qiCost!==0||a.healed!==0)fail('NPC_GROUP_ACTION_INVALID');
   order=slot;
  }
 }
 for(const [id,r] of Object.entries(g.guards))if(!last||last.tick!==s.logicalTick||!last.actions.some(a=>a.attackerId===id&&a.kind==='guard'&&a.ability===r.ability))fail('NPC_GROUP_GUARD_INVALID');
}
