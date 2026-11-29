import {npcEnvironmentalRisk} from './npc-awareness.js';
import {npcGoalDecision,npcGoalRisk,npcGoalStatus,advanceNpcSuccession} from './npc-goals.js';
import {advanceNpcActivities,marketParticipants,peerMarketTrade,NPC_MARKET_INTERVAL,NPC_ACTIVITY_TERMS} from './npc-activity.js';
import {advanceNpcCultivator,recoverNpc,TRAINING_INTERVAL} from './npc-cultivation.js';
import {npcLoadout} from './npc-roster.js';
import {activeGroup,npcEngaged} from './npc-party.js';
/** Versioned NPC policy. The roster supplies known ability assignments, Qi
 * costs and cooldowns. A named ability is only its declared bounded component.
 * No model-authored results, no clock/IO, no regeneration of reward entitlement. */
import {NPC_TACTIC_PROFILES} from './npc-tactics-index.js';
import {PUBLIC_NPC_COMBAT} from './npc-combat-index.js';
import {AUTHORED_PRESENCE} from './living-index.js';
import {exactKeys as exact,boundedInteger as int} from '../source-systems/gameplay-contracts.js';
import {safeAdd} from '../core/crypto.js';
import {REALMS} from '../core/realms.js';
/** @typedef {import('../core/kernel.js').KernelState} State */
/** @typedef {import('./npc-combat-contracts.js').NpcCombatLedger} Combat */
/** @typedef {import('./npc-combat-contracts.js').NpcTacticsLedger} Tactics */
/** @typedef {import('./npc-combat-contracts.js').NpcTacticDecision} Decision */
/** @typedef {import('./npc-combat-contracts.js').NpcOutcome} Outcome */
/** @typedef {import('./npc-combat-contracts.js').NpcEncounter} Encounter */
export const NPC_TACTICS_POLICY='jianghu-npc-tactics-v1';
const factionById=new Map(AUTHORED_PRESENCE.npcs.map((r,i)=>['encnpc_a_'+String(i).padStart(3,'0'),r[4]]));
const idByName=new Map(Object.entries(PUBLIC_NPC_COMBAT).map(([id,row])=>[row[0],id]));
/** @param {Combat|undefined} l @param {string} id @param {string} name */
const allowed=(l,id,name)=>npcLoadout(l,id).includes(name)&&Object.hasOwn(NPC_TACTIC_PROFILES,name);
/** @param {number} bonus */
const guardCapacity=bonus=>bonus*2;
/** @param {number} bonus */
const healAmount=bonus=>bonus*2;
/** @param {string} code @returns {never} */
function fail(code){throw Error(code);}
/** @param {State} s */
export function enableNpcTactics(s){if(!s.npcCombat)fail('NPC_TACTICS_REQUIRED');s.npcCombat.tactics={policy:NPC_TACTICS_POLICY,enabledRevision:safeAdd(s.revision,1),cooldowns:{},guard:null,lastDecision:null,memory:{}};}
/** @param {State} s */
export function assertNpcTactics(s){
 const l=s.npcCombat,x=l?.tactics;if(x===undefined)return;if(!l||!exact(x,['policy','enabledRevision','cooldowns','guard','lastDecision','memory'])||x.policy!==NPC_TACTICS_POLICY||!int(x.enabledRevision,l.enabledRevision+1,s.revision)||!x.cooldowns||!x.memory||Object.getPrototypeOf(x.cooldowns)!==Object.prototype||Object.getPrototypeOf(x.memory)!==Object.prototype||Object.keys(x.cooldowns).length>Object.keys(l.bindings).length||Object.keys(x.memory).length>Object.keys(l.bindings).length)fail('NPC_TACTICS_STATE_INVALID');
 for(const [id,rows] of Object.entries(x.cooldowns)){
  if(!Object.hasOwn(l.bindings,id)||!rows||Object.getPrototypeOf(rows)!==Object.prototype||Object.keys(rows).length<1||Object.keys(rows).length>npcLoadout(l,id).length)fail('NPC_TACTICS_COOLDOWN_INVALID');
  for(const [name,tick] of Object.entries(rows))if(!allowed(l,id,name)||!int(tick,NPC_TACTIC_PROFILES[name][2],Number.MAX_SAFE_INTEGER)||tick-NPC_TACTIC_PROFILES[name][2]>s.logicalTick)fail('NPC_TACTICS_COOLDOWN_INVALID');
 }
 const g=x.guard;if(g!==null&&(!exact(g,['npcId','ability','capacity','expiresAt'])||l.active?.npcId!==g.npcId||!allowed(l,g.npcId,g.ability)||NPC_TACTIC_PROFILES[g.ability][0]!=='guard'||g.capacity!==guardCapacity(NPC_TACTIC_PROFILES[g.ability][3])||!int(g.expiresAt,s.logicalTick+1,s.logicalTick+1)))fail('NPC_TACTICS_GUARD_INVALID');
 for(const [id,m] of Object.entries(x.memory))if(!Object.hasOwn(l.bindings,id)||!exact(m,['duels','hostile','firstKills','lastRevision','lastOutcome','lastStakes'])||!int(m.duels,0,s.revision)||!int(m.hostile,0,s.revision)||m.duels+m.hostile<1||m.duels+m.hostile>m.lastRevision-x.enabledRevision||!int(m.firstKills,0,1)||m.firstKills>m.hostile||(m.firstKills===1&&(!l.rewards[id]||l.rewards[id].revision<=x.enabledRevision))||!int(m.lastRevision,x.enabledRevision+1,s.revision)||!['kill','yield','defeat','retreat'].includes(m.lastOutcome)||!['duel','hostile'].includes(m.lastStakes)||(m.lastStakes==='duel'&&(m.duels<1||m.lastOutcome==='kill'))||(m.lastStakes==='hostile'&&m.hostile<1))fail('NPC_TACTICS_MEMORY_INVALID');
 for(const [id,r] of Object.entries(l.rewards))if(r.revision>x.enabledRevision&&x.memory[id]?.firstKills!==1)fail('NPC_TACTICS_MEMORY_INVALID');
 const d=x.lastDecision;if(d!==null){
  if(!exact(d,['npcId','revision','tick','kind','ability','qiCost','damage','healed'])||!Object.hasOwn(l.bindings,d.npcId)||!int(d.revision,x.enabledRevision+1,s.revision)||!int(d.tick,1,s.logicalTick)||!['strike','technique','guard','heal','yield','blocked'].includes(d.kind)||!int(d.damage,0,Number.MAX_SAFE_INTEGER)||!int(d.healed,0,s.actors[d.npcId].maxHp))fail('NPC_TACTICS_DECISION_INVALID');
  const r=l.lastReply;if(!r||r.npcId!==d.npcId||r.revision!==d.revision||r.damage!==d.damage||r.action!==(d.kind==='strike'||d.kind==='technique'?'strike':d.kind==='blocked'?'blocked':'none'))fail('NPC_TACTICS_REPLY_MISMATCH');
  const named=['technique','guard','heal'].includes(d.kind);
  if(named){if(typeof d.ability!=='string'||!allowed(l,d.npcId,d.ability))fail('NPC_TACTICS_DECISION_INVALID');const [kind,cost,cooldown,bonus]=NPC_TACTIC_PROFILES[d.ability];if(d.qiCost!==cost||x.cooldowns[d.npcId]?.[d.ability]!==safeAdd(d.tick,cooldown)||(d.kind==='technique'?!['physical','qi'].includes(kind):kind!==d.kind)||(d.kind==='heal'?(d.healed<1||d.healed>healAmount(bonus)):d.healed!==0)||(d.kind!=='technique'&&d.damage!==0))fail('NPC_TACTICS_DECISION_INVALID');}
  else if(d.ability!==null||d.qiCost!==0||d.healed!==0||(d.kind!=='strike'&&d.damage!==0))fail('NPC_TACTICS_DECISION_INVALID');
 }
}
/** Read-only tactical selection. Authored assignment establishes competence;
 * PC-specific skill/equipment requirements are not applied to NPC proxies.
 * @param {State} s @param {string} id @param {boolean} qiBlocked */
export function chooseNpcTactic(s,id,qiBlocked){
 const a=s.actors[id],p=s.actors.pc_001,l=s.npcCombat,x=l?.tactics;
 if(!x||!l?.active||l.active.npcId!==id)fail('NPC_TACTICS_REQUIRED');
 const gap=REALMS.indexOf(a.realmId)-REALMS.indexOf(p.realmId);
 // A wounded, clearly outmatched opponent yields instead of feeding the fight.
 // Explicitly hostile only; duel thresholds are still enforced by settlement.
 if(l.active.stakes==='hostile'&&gap<=-2&&a.hp<=Math.ceil(a.maxHp/2))return {kind:/** @type {const} */('yield'),ability:null};
 if(qiBlocked||a.maxQi===0||a.meridianIntegrity===0)return {kind:/** @type {const} */('strike'),ability:null};
 const ready=npcLoadout(l,id).filter(n=>a.qi>=NPC_TACTIC_PROFILES[n][1]&&s.logicalTick>=(x.cooldowns[id]?.[n]??0));
 // Stable tie breaks by generated name order, not locale-dependent sort.
 const healing=ready.filter(n=>NPC_TACTIC_PROFILES[n][0]==='heal'&&a.maxHp-a.hp>=healAmount(NPC_TACTIC_PROFILES[n][3])&&a.hp*2<=a.maxHp).sort((a,b)=>NPC_TACTIC_PROFILES[b][3]-NPC_TACTIC_PROFILES[a][3]);
 if(healing.length)return {kind:/** @type {const} */('heal'),ability:healing[0]};
 const guard=ready.filter(n=>NPC_TACTIC_PROFILES[n][0]==='guard').sort((a,b)=>NPC_TACTIC_PROFILES[b][3]-NPC_TACTIC_PROFILES[a][3]);
 if(guard.length&&gap<=0&&a.hp*3<=a.maxHp*2&&!x.guard)return {kind:/** @type {const} */('guard'),ability:guard[0]};
 // Probe first; reserve the strongest move for longer bouts / wounded fighters.
 const attacks=ready.filter(n=>['physical','qi'].includes(NPC_TACTIC_PROFILES[n][0]));
 if(attacks.length&&gap>=-1&&l.active.rounds>=2){attacks.sort((a,b)=>l.active&&l.active.rounds<=3&&s.actors[id].hp*2>s.actors[id].maxHp?NPC_TACTIC_PROFILES[a][1]-NPC_TACTIC_PROFILES[b][1]||NPC_TACTIC_PROFILES[b][3]-NPC_TACTIC_PROFILES[a][3]:NPC_TACTIC_PROFILES[b][3]-NPC_TACTIC_PROFILES[a][3]||NPC_TACTIC_PROFILES[a][1]-NPC_TACTIC_PROFILES[b][1]);return {kind:/** @type {const} */('technique'),ability:attacks[0]};}
 return {kind:/** @type {const} */('strike'),ability:null};
}
/** @param {State} s @param {string} id @param {Decision['kind']} kind @param {string|null} ability @param {number} revision @param {boolean} [recordReply] */
export function startNpcDecision(s,id,kind,ability,revision,recordReply=true){
 const x=s.npcCombat?.tactics;if(!x)fail('NPC_TACTICS_REQUIRED');
 const a=s.actors[id];let qiCost=0,healed=0;
 if(ability!==null){const [type,cost,cooldown,bonus]=NPC_TACTIC_PROFILES[ability];if(!allowed(s.npcCombat,id,ability)||a.qi<cost||(x.cooldowns[id]?.[ability]??0)>s.logicalTick)fail('NPC_TACTICS_ILLEGAL_CAST');a.qi-=cost;qiCost=cost;(x.cooldowns[id]??={})[ability]=safeAdd(s.logicalTick,cooldown);
  if(type==='guard')x.guard={npcId:id,ability,capacity:guardCapacity(bonus),expiresAt:safeAdd(s.logicalTick,1)};
  if(type==='heal'){healed=Math.min(a.maxHp-a.hp,healAmount(bonus));a.hp+=healed;}
 }
 const decision={npcId:id,revision,tick:s.logicalTick,kind,ability,qiCost,damage:0,healed};if(recordReply)x.lastDecision=decision;return decision;
}
/** One hit, next tick only. Shared incoming damage path, not periodic hazards.
 * @param {{npcCombat?:Combat}} s @param {string} targetId @param {number} damage @param {number} tick */
export function absorbNpcTacticalGuard(s,targetId,damage,tick){const x=s.npcCombat?.tactics,group=activeGroup(s.npcCombat),g=group?group.guards[targetId]:x?.guard;if(!x||!g||targetId!==g.npcId||damage<=0||tick!==g.expiresAt)return 0;if(group)delete group.guards[targetId];else x.guard=null;return Math.min(damage,g.capacity);}
/** @param {State} s @param {Encounter} a @param {Outcome} o */
export function rememberNpcOutcome(s,a,o){const x=s.npcCombat?.tactics;if(!x)return;const m=x.memory[o.npcId]??={duels:0,hostile:0,firstKills:0,lastRevision:0,lastOutcome:o.outcome,lastStakes:a.stakes};if(a.stakes==='duel')m.duels=safeAdd(m.duels,1);else m.hostile=safeAdd(m.hostile,1);if(o.rewardCreated)m.firstKills=1;m.lastRevision=o.revision;m.lastOutcome=o.outcome;m.lastStakes=a.stakes;x.guard=null;}
/** Recovery in elapsed abstract ticks. With the market enabled, split at its
 * boundaries so purchases can influence subsequent practice without depending
 * on the user's WAIT partition. Accumulate facts once, not one log per slice.
 * @param {State} before @param {State} after */
export async function advanceNpcTactics(before,after){
 const ids=marketParticipants(before,after),start=before.logicalTick,end=after.logicalTick;
 const boundary=(Math.floor(start/NPC_MARKET_INTERVAL)+1)*NPC_MARKET_INTERVAL;
 const totals={recovered:new Set(/** @type {string[]} */([])),harvested:0,sessions:0,levels:0,failures:0,pills:0,trades:0};
 let cursor=start;
 try{
  // Reevaluate opted-in goals at the next possible work/practice completion
  // or market boundary, never once per WAIT or every elapsed tick. Historic
  // branches keep the original batching path. Recovery does not change stock
  // or level, and the normal activity gates still own all resource spending.
  const l=after.npcCombat,goals=l?.goals;
  if(goals&&Object.values(goals.records).some(g=>g.mode!=='legacy')&&before.npcCombat?.goals&&end>start){
   while(cursor<end){
    let delta=end-cursor;
    if(ids.length>=2)delta=Math.min(delta,NPC_MARKET_INTERVAL-cursor%NPC_MARKET_INTERVAL);
    // Temperament changes eligibility as ordinary recovery restores vitals.
    // Observe exactly the same recovery boundaries for long and split waits.
    if(Object.entries(goals.records).some(([id,g])=>g.personality&&g.mode!=='rest'&&!npcEngaged(l,id)&&npcGoalRisk(after,id,g).some(r=>['risk-hp','risk-qi','risk-meridian'].includes(r))&&!npcGoalStatus(after,id).complete))delta=Math.min(delta,4-cursor%4);
    for(const id of Object.keys(goals.records)){
     const decision=npcGoalDecision(after,id);
     if(decision==='gather')delta=Math.min(delta,NPC_ACTIVITY_TERMS.ticks-(l?.activity?.records[id].credit??0));
     else if(decision==='train')delta=Math.min(delta,TRAINING_INTERVAL-(l?.cultivation?.records[id].credit??0));
    }
    const tick=cursor+delta;after.logicalTick=tick;await advanceNpcTacticsInterval({...before,logicalTick:cursor},after,totals);
    if(ids.length>=2&&tick%NPC_MARKET_INTERVAL===0&&peerMarketTrade(after,ids,tick,before))totals.trades++;advanceNpcSuccession(after);cursor=tick;
   }
  }else if(ids.length>=2&&boundary<=end){for(let tick=boundary;tick<=end;tick+=NPC_MARKET_INTERVAL){after.logicalTick=tick;await advanceNpcTacticsInterval({...before,logicalTick:cursor},after,totals);if(peerMarketTrade(after,ids,tick,before))totals.trades++;cursor=tick;}}
  if(cursor<end||cursor===start){after.logicalTick=end;await advanceNpcTacticsInterval({...before,logicalTick:cursor},after,totals);}
 }finally{after.logicalTick=end;}
 const {recovered,harvested,sessions,levels,failures,pills,trades}=totals;
 return (harvested?`; ${harvested} herb bundle(s) earned by NPC livelihood`:'')+(recovered.size?`; ${recovered.size} bound NPC(s) recovered during downtime`:'')+(pills?`; ${pills} owned NPC recovery pill(s) consumed for practice`:'')+(sessions?`; NPC cultivation: ${sessions} practice session(s), ${levels} level(s), ${failures} failed breakthrough(s)`:'')+(trades?`; ${trades} funded autonomous NPC pill exchange(s)`:'');
}
/** @param {State} before @param {State} after @param {{recovered:Set<string>,harvested:number,sessions:number,levels:number,failures:number,pills:number,trades:number}} totals */
async function advanceNpcTacticsInterval(before,after,totals){
 const l=after.npcCombat,x=l?.tactics;if(!l||!x||!before.npcCombat?.tactics)return;
 if(x.guard&&x.guard.expiresAt<=after.logicalTick)x.guard=null;
 const periods=Math.floor(after.logicalTick/4)-Math.floor(before.logicalTick/4);if(periods<=0&&(!l.cultivation||after.logicalTick===before.logicalTick))return;
 // A closing round was still a hostile interval. Do not give a cautious
 // bystander a free work/practice tick just because settlement cleared active.
 const blocked=new Set(before.npcCombat?.active?.stakes==='hostile'?Object.keys(l.goals?.records??{}).filter(id=>npcEnvironmentalRisk(before,id,l.goals?.records[id]?.personality).length):[]);
 const activity=advanceNpcActivities(before,after,blocked);totals.harvested+=activity.harvested;for(const id of activity.recovered)totals.recovered.add(id);
 for(const id of Object.keys(l.bindings)){
  const a=after.actors[id];if(activity.handled.has(id)||!a.alive||npcEngaged(l,id)||npcEngaged(before.npcCombat,id))continue;
  const goal=npcGoalDecision(after,id);const advancing=before.npcCombat?.resources?.foundation[id]?.attempts!==l.resources?.foundation[id]?.attempts;
  if(!blocked.has(id)&&l.cultivation?.records[id]&&(goal==='legacy'||goal==='train'&&!advancing)){const r=await advanceNpcCultivator(before,after,id);if(r.recovered)totals.recovered.add(id);totals.sessions+=r.sessions;totals.levels+=r.levels;totals.failures+=r.failures;totals.pills+=r.pills;}
  else if(recoverNpc(a,periods))totals.recovered.add(id);
 }
}
/** First-hand disposition only; no gossip/omniscience. @param {{npcCombat?:Combat}} s @param {string} name */
export function npcCombatGrievance(s,name){const id=idByName.get(name);return id?Math.max(0,(s.npcCombat?.tactics?.memory[id]?.hostile??0)-(s.npcCombat?.social?.apologies[id]?.count??0)):0;}
/** World fact, not NPC knowledge or faction-wide reputation. Only first kill
 * entitlements earned after tactics was enabled. @param {{npcCombat?:Combat}} s */
export function npcFactionLosses(s){/** @type {Record<string,number>} */const result=Object.create(null);for(const [id,m] of Object.entries(s.npcCombat?.tactics?.memory??{})){const f=factionById.get(id);if(m.firstKills&&f)result[f]=(result[f]??0)+1;}return result;}

/** Companion chooses from its frozen profile, never surrenders as an enemy.
 * @param {State} s @param {string} id @param {string} target @param {number} rounds @param {boolean} qiBlocked */
export function chooseCompanionTactic(s,id,target,rounds,qiBlocked){
 const l=s.npcCombat,a=s.actors[id],t=s.actors[target],x=l?.tactics;
 if(qiBlocked||!a.maxQi||a.meridianIntegrity===0)return {kind:/** @type {const} */('strike'),ability:null};
 const ready=npcLoadout(l,id).filter(n=>a.qi>=NPC_TACTIC_PROFILES[n][1]&&s.logicalTick>=(x?.cooldowns[id]?.[n]??0));
 const best=(/** @type {string} */type)=>ready.filter(n=>NPC_TACTIC_PROFILES[n][0]===type).sort((a,b)=>NPC_TACTIC_PROFILES[b][3]-NPC_TACTIC_PROFILES[a][3]);
 const heals=best('heal').filter(n=>a.maxHp-a.hp>=healAmount(NPC_TACTIC_PROFILES[n][3]));
 if(heals.length&&a.hp*2<=a.maxHp)return {kind:/** @type {const} */('heal'),ability:heals[0]};
 const guards=best('guard');if(guards.length&&a.hp*3<=a.maxHp*2&&REALMS.indexOf(a.realmId)<=REALMS.indexOf(t.realmId)&&!activeGroup(l)?.guards[id])return {kind:/** @type {const} */('guard'),ability:guards[0]};
 const attacks=ready.filter(n=>['physical','qi'].includes(NPC_TACTIC_PROFILES[n][0])).sort((a,b)=>NPC_TACTIC_PROFILES[b][3]-NPC_TACTIC_PROFILES[a][3]);
 if(attacks.length&&rounds>=2&&REALMS.indexOf(a.realmId)>=REALMS.indexOf(t.realmId)-1)return {kind:/** @type {const} */('technique'),ability:attacks[0]};
 return {kind:/** @type {const} */('strike'),ability:null};
}
