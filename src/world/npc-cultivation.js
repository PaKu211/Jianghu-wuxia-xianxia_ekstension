import {prepareNpcPractice} from './npc-resources.js';
/** Optional autonomous low-realm cultivation. Authored NPC anchors remain immutable.
 * Training is earned from elapsed world time, not model-selected outcomes. */
import {REALMS} from '../core/realms.js';
import {safeAdd} from '../core/crypto.js';
import {roll} from '../core/rng.js';
import {exactKeys as exact,boundedInteger as int} from '../source-systems/gameplay-contracts.js';
import {sameCombatArea} from '../source-systems/combat-location.js';
import {customLevel,partyMember} from './npc-roster.js';
/** @typedef {import('../core/kernel.js').KernelState} State */
/** @typedef {import('../core/event-contracts.js').GameCommand} Command */
/** @typedef {import('../core/event-contracts.js').ActorState} Actor */
/** @typedef {import('./npc-combat-contracts.js').NpcBinding} Binding */
/** @typedef {import('./npc-combat-contracts.js').NpcTraining} Training */
export const NPC_TRAINING_KINDS=Object.freeze(['NPC_TRAINING_ENABLE','NPC_TRAINING_START','NPC_TRAINING_PAUSE']);
export const NPC_TRAINING_POLICY='jianghu-npc-training-v1';
export const TRAINING_INTERVAL=8;
export const SESSION_LIMIT=512;
/** @param {number} level */
export const trainingRealm=level=>REALMS[level<=10?0:level<=25?1:2];
/** @param {number} base */
export const trainingCap=(base,advanced=false)=>base<=25&&!advanced?25:40;
/** @param {Binding} b */
export function npcStats(b){return {maxHp:(35+3*b.level)*b.multiplier,maxQi:b.realmId==='Uncultivated'?0:30+2*b.level,attackRating:8+Math.floor(b.level/10),defenseRating:6+Math.floor(b.level/12),armorRating:Math.floor(b.level/16),masteryByTechnique:{basic_sword:Math.min(100,b.level)}};}
/** @param {Training} t */
export const trainingComplete=t=>t.level>=trainingCap(t.baseLevel,t.level>=26)||t.sessions>=SESSION_LIMIT;
/** @param {unknown} value */
const record=value=>!!value&&typeof value==='object'&&Object.getPrototypeOf(value)===Object.prototype;
/** @param {string} code @returns {never} */
function fail(code){throw Error(code);}
/** @param {State} s @param {string} id */
function baseLevel(s,id){const profile=s.npcCombat?.roster?.profiles[id];return profile?customLevel(profile.realmId):3;}
/** @param {State} s */
export function assertNpcTraining(s){
 const l=s.npcCombat,x=l?.cultivation;if(x===undefined)return;
 if(!l?.roster||!exact(x,['policy','enabledRevision','enabledTick','records'])||x.policy!==NPC_TRAINING_POLICY||!int(x.enabledRevision,l.roster.enabledRevision+1,s.revision)||!int(x.enabledTick,0,s.logicalTick)||!record(x.records)||Object.keys(x.records).length>64)fail('NPC_TRAINING_STATE_INVALID');
 for(const [id,t] of Object.entries(x.records)){
  const a=s.actors[id],b=l.bindings[id],base=baseLevel(s,id),advanced=base<=25&&l.resources?.foundation[id]?.success===true;
  if(!b||b.kind!=='custom'||!a||!exact(t,['baseLevel','level','progress','sessions','windows','credit','failures','enrolledRevision','enrolledTick','changedRevision','changedTick','active','lastSessionTick','lastBreakthrough'])||!int(base,3,26)||t.baseLevel!==base||!int(t.level,base,trainingCap(base,advanced))||b.level!==t.level||b.realmId!==trainingRealm(t.level)||a.cultivationProgress!==t.progress||![0,25,50,75].includes(t.progress)||!int(t.sessions,0,SESSION_LIMIT)||!int(t.windows,t.sessions,Math.floor((s.logicalTick-t.enrolledTick)/TRAINING_INTERVAL))||!int(t.credit,0,TRAINING_INTERVAL-1)||t.windows*TRAINING_INTERVAL+t.credit>s.logicalTick-t.enrolledTick||(trainingComplete(t)&&t.credit!==0)||!int(t.failures,0,SESSION_LIMIT/4)||typeof t.active!=='boolean'||!int(t.enrolledRevision,x.enabledRevision+1,s.revision)||!int(t.enrolledTick,x.enabledTick,s.logicalTick)||!int(t.changedRevision,t.enrolledRevision,s.revision)||!int(t.changedTick,t.enrolledTick,s.logicalTick)||(t.changedRevision===t.enrolledRevision&&(t.changedTick!==t.enrolledTick||!t.active))||t.sessions!==(t.level-base+t.failures-(advanced?1:0))*4+t.progress/25||(t.level===trainingCap(base,advanced)&&t.progress!==0)||(base>10&&t.failures!==0))fail('NPC_TRAINING_RECORD_INVALID');
  if(t.sessions===0?t.lastSessionTick!==null:!int(t.lastSessionTick,t.enrolledTick+t.sessions*TRAINING_INTERVAL,s.logicalTick))fail('NPC_TRAINING_SESSION_INVALID');
  const crossed=base<=10&&t.level>=11,attempts=t.failures+(crossed?1:0),r=t.lastBreakthrough;
  if(attempts===0?r!==null:!r||!exact(r,['tick','revision','success','roll'])||!int(r.tick,t.enrolledTick+((crossed?11:10)-base+t.failures)*4*TRAINING_INTERVAL,t.lastSessionTick??0)||!int(r.revision,t.enrolledRevision+1,s.revision)||r.success!==crossed||!r.roll||!exact(r.roll,['sides','drawIndex','attempt','digestHex','u32','face'])||r.roll.sides!==20||r.roll.drawIndex!==0||!int(r.roll.attempt,0,99)||!int(r.roll.u32,0,4294967279)||typeof r.roll.digestHex!=='string'||!(/^[a-f0-9]{64}$/).test(r.roll.digestHex)||Number.parseInt(r.roll.digestHex.slice(0,8),16)!==r.roll.u32||r.roll.face!==1+r.roll.u32%20||r.success!==(r.roll.face>=11)||(!crossed&&t.level!==10))fail('NPC_TRAINING_BREAKTHROUGH_INVALID');
 }
}
/** @param {State} s @param {Command} c */
export function previewNpcTraining(s,c){
 const l=s.npcCombat,x=l?.cultivation,d=c.payload;
 if(c.kind==='NPC_TRAINING_ENABLE'){if(c.origin!=='manual-ui'||Object.hasOwn(c,'gmSchema')||!l?.roster||l.active||x||!exact(d,[]))fail('NPC_TRAINING_ENABLE_INVALID');return;}
 if(!l||!x||l.active||!exact(d,['npcId'])||typeof d.npcId!=='string'||!Object.hasOwn(l.bindings,d.npcId))fail('NPC_TRAINING_INACTIVE_REQUIRED');
 const id=d.npcId,b=l.bindings[id],a=s.actors[id],t=x.records[id];
 if(b.kind!=='custom'||!a)fail('NPC_TRAINING_CUSTOM_REQUIRED');
 if(c.kind==='NPC_TRAINING_START'){
  if(!a.alive||!sameCombatArea(s.actors.pc_001,a)||!partyMember(l,id)||(b.level>26&&!t)||t?.active||t&&trainingComplete(t)||(!t&&Object.keys(x.records).length>=64))fail('NPC_TRAINING_START_INVALID');
 }else if(!t?.active||trainingComplete(t))fail('NPC_TRAINING_PAUSE_INVALID');
}
/** @param {State} s @param {Command} c */
export function applyNpcTraining(s,c){
 const l=s.npcCombat;if(!l)fail('NPC_TRAINING_INACTIVE_REQUIRED');const rev=safeAdd(s.revision,1),tick=s.logicalTick;
 if(c.kind==='NPC_TRAINING_ENABLE'){l.cultivation={policy:NPC_TRAINING_POLICY,enabledRevision:rev,enabledTick:tick,records:{}};return 'Autonomous low-realm NPC cultivation enabled; no training or rewards granted';}
 const x=l.cultivation;if(!x)fail('NPC_TRAINING_INACTIVE_REQUIRED');const id=String(c.payload.npcId),base=baseLevel(s,id),start=c.kind==='NPC_TRAINING_START';
 const t=x.records[id]??={baseLevel:base,level:base,progress:0,sessions:0,windows:0,credit:0,failures:0,enrolledRevision:rev,enrolledTick:tick,changedRevision:rev,changedTick:tick,active:start,lastSessionTick:null,lastBreakthrough:null};
 t.active=start;t.changedRevision=rev;t.changedTick=tick;return `${start?'Started/resumed':'Paused'} autonomous cultivation: ${l.bindings[id].name}; no time elapsed`;
}
/** Exactly the historical recovery arithmetic for a given number of 4-tick periods.
 * @param {Actor} a @param {number} periods */
export function recoverNpc(a,periods){
 if(periods<=0)return false;
 const hp=Math.min(a.maxHp-a.hp,Math.min(periods,a.maxHp)*Math.max(1,Math.floor(a.maxHp/20))),qi=Math.min(a.maxQi-a.qi,Math.min(periods,a.maxQi)*Math.max(1,Math.floor(a.maxQi/10))),meridian=Math.min(100-a.meridianIntegrity,Math.min(periods,100)*2);
 a.hp+=hp;a.qi+=qi;a.meridianIntegrity+=meridian;return !!(hp||qi||meridian);
}
/** Run only for a living, unengaged actor. Interleave old recovery with each
 * actual earned practice boundary so WAIT partitions do not grant extra resources.
 * @param {State} before @param {State} after @param {string} id */
export async function advanceNpcCultivator(before,after,id){
 const l=after.npcCombat,a=after.actors[id],b=l?.bindings[id],t=l?.cultivation?.records[id];
 let cursor=before.logicalTick,recovered=false,sessions=0,levels=0,failures=0,pills=0;
 const end=after.logicalTick,old=before.actors.pc_001,p=after.actors.pc_001;
 const travelling=partyMember(l,id)&&sameCombatArea(old,before.actors[id])&&!sameCombatArea(old,p);
 if(!l||!b||!t||!before.npcCombat?.cultivation?.records[id]?.active||!t.active||trainingComplete(t)||travelling)return {recovered:recoverNpc(a,Math.floor(end/4)-Math.floor(cursor/4)),sessions,levels,failures,pills};
 // Credit only genuinely eligible elapsed time, including sub-recovery intervals.
 // Keep partial practice across pause/travel/engagement without crediting those gaps.
 while(end-cursor>=TRAINING_INTERVAL-t.credit&&!trainingComplete(t)){
  const tick=safeAdd(cursor,TRAINING_INTERVAL-t.credit);
  recovered=recoverNpc(a,Math.floor(tick/4)-Math.floor(cursor/4))||recovered;cursor=tick;
  t.credit=0;t.windows=safeAdd(t.windows,1);
  const mortal=t.level<=10;
  pills+=prepareNpcPractice(after,id,mortal);
  if(a.meridianIntegrity<70||a.hp<=2||(!mortal&&a.qi<10))continue;
  if(mortal)a.hp-=2;else a.qi-=10;
  t.sessions++;sessions++;t.progress+=25;t.lastSessionTick=tick;
  if(t.progress===100){
   t.progress=0;
   if(t.level===10){
    const dice=await roll({seed:after.seed,branchId:after.branchId,commandId:`nc_${id}_${tick}`});const success=dice.face>=11;
    t.lastBreakthrough={tick,revision:safeAdd(after.revision,1),success,roll:dice};
    if(!success){a.hp=Math.max(1,a.hp-15);a.meridianIntegrity=Math.max(0,a.meridianIntegrity-10);t.failures++;failures++;a.cultivationProgress=0;continue;}
   }
   const breakthrough=t.level===10; t.level++;levels++;b.level=t.level;b.realmId=trainingRealm(t.level);a.realmId=b.realmId;
   Object.assign(a,npcStats(b));if(breakthrough){a.hp=a.maxHp;a.qi=a.maxQi;a.meridianIntegrity=100;}
  }
  a.cultivationProgress=t.progress;
 }
 if(!trainingComplete(t))t.credit=safeAdd(t.credit,end-cursor);
 recovered=recoverNpc(a,Math.floor(end/4)-Math.floor(cursor/4))||recovered;
 return {recovered,sessions,levels,failures,pills};
}
