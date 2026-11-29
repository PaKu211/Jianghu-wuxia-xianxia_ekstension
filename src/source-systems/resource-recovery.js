/** Explicit source recovery policy. HP/Qi only; Willpower remains owned by
 * rpg-progression. Source prose is reference material, never evaluated code. */
import {canonical,safeAdd} from '../core/crypto.js';
import {SOURCE_SHA256} from './data/public-registry.js';
import {exactKeys as exact,boundedInteger as integer} from './gameplay-contracts.js';
import {RPG_FORMAT} from './rpg-progression.js';
import {abilityEffect,abilityQiBlocked} from './ability-catalog.js';
import {RECOVERY_SHELTERS} from '../world/rest-recovery.js';
import {AREA_RULES_SHA256} from '../world/area-rules.js';
import {manualOrReviewedV3} from '../ai/reviewed-actions-v3.js';

export const RESOURCE_RECOVERY_KINDS=Object.freeze(['RESOURCE_RECOVERY_ENABLE','RESOURCE_FULL_REST','RESOURCE_CONSUME_STONE']);
export const RESOURCE_RECOVERY_FORMAT='jianghu-resource-recovery-v1';
export const RESOURCE_RECOVERY_POLICY='jianghu-resource-policy-v1';
export const RESOURCE_RECOVERY_TERMS=Object.freeze({hpPerTick:1,qiPerTick:10,hpRestMultiplier:2,qiRestMultiplier:3,fullRestTicks:16,stonePrice:1,stoneQi:30,stoneTicks:1,secondWindHp:10,secondWindQi:20});
export const RESOURCE_RECOVERY_SHELTERS=RECOVERY_SHELTERS;
const victoryKinds=new Set(['ATTACK','COMBAT_CAST','COMBAT_EQUIPPED_ATTACK','ABILITY_EXECUTE','STUDIO_CAST_TARGET']);
const restKinds=new Set(['REST_RECOVER','RESOURCE_FULL_REST']);
/** @typedef {{revision:number,tick:number,locationId:string,areaId:string}} FullRestReceipt */
/** @typedef {{revision:number,tick:number,qi:number}} StoneReceipt */
/** @typedef {{revision:number,tick:number,targetId:string,hp:number,qi:number}} SecondWindReceipt */
/** @typedef {{format:string,policy:string,sourceHash:string,enabledRevision:number,enabledTick:number,lastSettledRevision:number,lastSettledTick:number,fullRests:number,stonesConsumed:number,victories:number,hpRecovered:number,qiRecovered:number,lastRest:FullRestReceipt|null,lastStone:StoneReceipt|null,lastVictory:SecondWindReceipt|null}} ResourceRecoveryLedger */
/** @typedef {{revision:number,logicalTick:number,rulesetId:string,worldMapHash?:string,actors:Record<string,import('../core/event-contracts.js').ActorState>,wallets:Record<string,Record<string,number>>,sourceSystems?:{format:string},rpgProgression?:Pick<import('./rpg-contracts.js').RpgProgressionLedger,'format'|'enabledRevision'|'enabledTick'|'willpower'|'maxWillpower'>,sourceCombat?:{bind?:unknown},sourceStatuses?:{burn?:unknown,frost?:unknown},abilityEffects?:import('./ability-catalog.js').AbilityEffectsLedger,resourceRecovery?:ResourceRecoveryLedger,npcCombat?:import('../world/npc-combat-contracts.js').NpcCombatLedger}} ResourceRecoveryState */
/** @typedef {import('./gameplay-contracts.js').ActionCommand} RecoveryCommand */
/** @typedef {{kind:string,tick:number,revision:number,price:number,qi:number,locationId:string,areaId:string}} ResourceRecoveryGate */
/** @param {string} code @returns {never} */
function fail(code){throw Error(code);}
/** @param {unknown} n @param {number} min @param {number} max */
const int=(n,min=0,max=Number.MAX_SAFE_INTEGER)=>integer(n,min,max);
const ledgerKeys=['format','policy','sourceHash','enabledRevision','enabledTick','lastSettledRevision','lastSettledTick','fullRests','stonesConsumed','victories','hpRecovered','qiRecovered','lastRest','lastStone','lastVictory'];

/** Full rest is unavailable during an explicit ongoing encounter. Ordinary
 * passive HP recovery is not a treatment for burn/frost or meridian damage.
 * @param {Pick<ResourceRecoveryState,'sourceCombat'|'sourceStatuses'|'abilityEffects'>} state */
export function resourceRecoveryConflict(state){return !!(state.sourceCombat?.bind||state.sourceStatuses?.burn||state.sourceStatuses?.frost||state.abilityEffects?.active.bind||state.abilityEffects?.active.silence);}

/** @param {ResourceRecoveryState} state */
export function assertResourceRecovery(state){
 const x=state.resourceRecovery;if(x===undefined)return;
 const r=state.rpgProgression;
 if(state.rulesetId!=='murim-starter'||state.worldMapHash!==AREA_RULES_SHA256||state.sourceSystems?.format!=='jianghu-main-source-v4'||!r||r.format!==RPG_FORMAT||
  !exact(x,ledgerKeys)||x.format!==RESOURCE_RECOVERY_FORMAT||x.policy!==RESOURCE_RECOVERY_POLICY||x.sourceHash!==SOURCE_SHA256||
  !int(x.enabledRevision,r.enabledRevision+1,state.revision)||!int(x.enabledTick,r.enabledTick,state.logicalTick)||x.lastSettledRevision!==state.revision||x.lastSettledTick!==state.logicalTick||
  ![x.fullRests,x.stonesConsumed,x.victories].every(n=>int(n,0,state.revision-x.enabledRevision))||!int(x.hpRecovered)||!int(x.qiRecovered))fail('RESOURCE_RECOVERY_STATE_INVALID');
 const actions=safeAdd(safeAdd(x.fullRests,x.stonesConsumed),x.victories),shortTicks=safeAdd(x.stonesConsumed,x.victories),elapsed=state.logicalTick-x.enabledTick;
 if(actions>state.revision-x.enabledRevision||shortTicks>elapsed||x.fullRests>Math.floor((elapsed-shortTicks)/RESOURCE_RECOVERY_TERMS.fullRestTicks))fail('RESOURCE_RECOVERY_STATE_INVALID');
 /** @param {{revision:number,tick:number}|null} row @param {number} minTicks */
 const validReceipt=(row,minTicks)=>!!row&&int(row.revision,x.enabledRevision+1,state.revision)&&int(row.tick,x.enabledTick+minTicks,state.logicalTick);
 if(x.fullRests===0){if(x.lastRest!==null)fail('RESOURCE_RECOVERY_STATE_INVALID');}
 else{const q=x.lastRest;if(!validReceipt(q,RESOURCE_RECOVERY_TERMS.fullRestTicks)||!q||!exact(q,['revision','tick','locationId','areaId'])||!Object.hasOwn(RECOVERY_SHELTERS,q.locationId)||RECOVERY_SHELTERS[q.locationId]!==q.areaId)fail('RESOURCE_RECOVERY_STATE_INVALID');}
 if(x.stonesConsumed===0){if(x.lastStone!==null)fail('RESOURCE_RECOVERY_STATE_INVALID');}
 else{const q=x.lastStone;if(!validReceipt(q,RESOURCE_RECOVERY_TERMS.stoneTicks)||!q||!exact(q,['revision','tick','qi'])||!int(q.qi,1,RESOURCE_RECOVERY_TERMS.stoneQi))fail('RESOURCE_RECOVERY_STATE_INVALID');}
 if(x.victories===0){if(x.lastVictory!==null)fail('RESOURCE_RECOVERY_STATE_INVALID');}
 else{const q=x.lastVictory,t=q&&state.actors[q.targetId];if(!validReceipt(q,1)||!q||!exact(q,['revision','tick','targetId','hp','qi'])||q.targetId==='pc_001'||!Object.hasOwn(state.actors,q.targetId)||!t||((t.alive||t.hp!==0)&&state.npcCombat?.rewards[q.targetId]?.revision!==q.revision)||!int(q.hp,0,RESOURCE_RECOVERY_TERMS.secondWindHp)||!int(q.qi,0,RESOURCE_RECOVERY_TERMS.secondWindQi))fail('RESOURCE_RECOVERY_STATE_INVALID');}
}

/** @param {ResourceRecoveryState} state @param {RecoveryCommand} command @returns {ResourceRecoveryGate} */
export function previewResourceRecovery(state,command){
 if(!RESOURCE_RECOVERY_KINDS.includes(command.kind))fail('RESOURCE_RECOVERY_COMMAND_UNKNOWN');
 const enable=command.kind==='RESOURCE_RECOVERY_ENABLE';
 if(command.actorId!=='pc_001'||(enable?(command.origin!=='manual-ui'||Object.hasOwn(command,'gmSchema')):!manualOrReviewedV3(command)))fail('RESOURCE_RECOVERY_PLAYER_REQUIRED');
 if(!exact(command.payload,[]))fail('RESOURCE_RECOVERY_PAYLOAD_INVALID');
 if(state.rulesetId!=='murim-starter'||state.worldMapHash!==AREA_RULES_SHA256||state.sourceSystems?.format!=='jianghu-main-source-v4')fail('RESOURCE_RECOVERY_PROFILE_REQUIRED');
 const p=state.actors.pc_001,r=state.rpgProgression;
 if(!p?.alive||p.hp<1)fail('ACTOR_INCAPACITATED');
 if(!r||r.format!==RPG_FORMAT)fail('RESOURCE_RECOVERY_RPG_REQUIRED');
 assertResourceRecovery(state);
 const gate={kind:command.kind,tick:state.logicalTick,revision:safeAdd(state.revision,1),price:0,qi:0,locationId:p.locationId,areaId:p.areaId??''};
 if(enable){if(state.resourceRecovery)fail('RESOURCE_RECOVERY_ALREADY_ENABLED');return gate;}
 if(!state.resourceRecovery)fail('RESOURCE_RECOVERY_NOT_ENABLED');
 if(command.kind==='RESOURCE_CONSUME_STONE'){
  if(abilityQiBlocked(state,'pc_001',true))fail('RESOURCE_RECOVERY_QI_SEALED');
  if(p.qi>=p.maxQi)fail('RESOURCE_RECOVERY_NO_EFFECT');
  if((state.wallets.pc_001?.spirit_stones??0)<RESOURCE_RECOVERY_TERMS.stonePrice)fail('RESOURCE_RECOVERY_STONE_REQUIRED');
  gate.price=RESOURCE_RECOVERY_TERMS.stonePrice;gate.qi=Math.min(RESOURCE_RECOVERY_TERMS.stoneQi,p.maxQi-p.qi);gate.tick=safeAdd(state.logicalTick,RESOURCE_RECOVERY_TERMS.stoneTicks);return gate;
 }
 if(!Object.hasOwn(RECOVERY_SHELTERS,p.locationId)||RECOVERY_SHELTERS[p.locationId]!==p.areaId)fail('RESOURCE_RECOVERY_SHELTER_REQUIRED');
 if(resourceRecoveryConflict(state))fail('RESOURCE_RECOVERY_ACTIVE_CONFLICT');
 if(p.hp>=p.maxHp&&p.qi>=p.maxQi&&r.willpower>=r.maxWillpower)fail('RESOURCE_RECOVERY_NO_EFFECT');
 gate.tick=safeAdd(state.logicalTick,RESOURCE_RECOVERY_TERMS.fullRestTicks);return gate;
}

/** Reducer validates all costs/counters before mutation. Recovery is settled
 * separately so a repeated post-action call cannot refill resources again.
 * @param {ResourceRecoveryState} draft @param {RecoveryCommand} command @param {ResourceRecoveryGate} gate */
export function applyResourceRecovery(draft,command,gate){
 const checked=previewResourceRecovery(draft,command);
 if(!gate||canonical(checked)!==canonical(gate))fail('RESOURCE_RECOVERY_GATE_INVALID');
 if(command.kind==='RESOURCE_RECOVERY_ENABLE'){
  draft.resourceRecovery={format:RESOURCE_RECOVERY_FORMAT,policy:RESOURCE_RECOVERY_POLICY,sourceHash:SOURCE_SHA256,enabledRevision:checked.revision,enabledTick:checked.tick,lastSettledRevision:checked.revision,lastSettledTick:checked.tick,fullRests:0,stonesConsumed:0,victories:0,hpRecovered:0,qiRecovered:0,lastRest:null,lastStone:null,lastVictory:null};
  return 'Enabled source resource recovery: passive HP/Qi, explicit full rest, Spirit Stone consumption and verified second wind; no immediate refill';
 }
 const x=draft.resourceRecovery;if(!x)fail('RESOURCE_RECOVERY_NOT_ENABLED');
 if(command.kind==='RESOURCE_CONSUME_STONE'){
  const count=safeAdd(x.stonesConsumed,1),total=safeAdd(x.qiRecovered,checked.qi),qi=safeAdd(draft.actors.pc_001.qi,checked.qi);
  draft.wallets.pc_001.spirit_stones-=checked.price;draft.actors.pc_001.qi=qi;
  x.stonesConsumed=count;x.qiRecovered=total;x.lastStone={revision:checked.revision,tick:checked.tick,qi:checked.qi};draft.logicalTick=checked.tick;
  return `Consumed one Spirit Stone for ${checked.qi} Qi; wallet stone spent once`;
 }
 const count=safeAdd(x.fullRests,1);
 x.fullRests=count;x.lastRest={revision:checked.revision,tick:checked.tick,locationId:checked.locationId,areaId:checked.areaId};draft.logicalTick=checked.tick;
 return `Completed full rest at ${checked.locationId} / ${checked.areaId} over ${RESOURCE_RECOVERY_TERMS.fullRestTicks} ticks`;
}

/** Saturated O(1) recovery avoids elapsed*rate overflow for very long waits.
 * Never reduces an action's resource gain when capacity has just increased.
 * @param {number} value @param {number} cap @param {number} ticks @param {number} rate */
function recovered(value,cap,ticks,rate){const need=Math.max(0,cap-value);if(!need||!ticks)return 0;return ticks>=Math.ceil(need/rate)?need:ticks*rate;}

/** Count sealed ticks in (before.logicalTick, draft.logicalTick], retaining a
 * status from the old state even if another settler has already expired it.
 * At most two intervals are merged; no turn-by-turn iteration is performed.
 * @param {Pick<ResourceRecoveryState,'logicalTick'|'abilityEffects'>} before @param {Pick<ResourceRecoveryState,'logicalTick'|'abilityEffects'>} draft */
export function resourceQiRecoveryTicks(before,draft){
 const from=before.logicalTick,to=draft.logicalTick,elapsed=to-from;if(!int(elapsed))fail('RESOURCE_RECOVERY_SETTLEMENT_ORDER');
 /** @type {{start:number,end:number}[]} */ const intervals=[];
 for(const row of [before.abilityEffects?.active.silence,draft.abilityEffects?.active.silence]){
  if(!row||row.targetId!=='pc_001'||!abilityEffect(row.name)?.blocksRecovery)continue;
  const start=Math.max(from,row.castTick-1),end=Math.min(to,row.expiresAt);if(end>start)intervals.push({start,end});
 }
 intervals.sort((a,b)=>a.start-b.start);let blocked=0,lastEnd=from;
 for(const row of intervals){blocked+=Math.max(0,row.end-Math.max(row.start,lastEnd));lastEnd=Math.max(lastEnd,row.end);}
 return Math.max(0,elapsed-blocked);
}

/** Call after typed status damage and before RPG settlement. This order keeps
 * deviation damage and major-breakthrough restoration under the RPG owner.
 * Only the PC gains this opt-in recovery. Death never reverses itself.
 * @param {ResourceRecoveryState} before @param {ResourceRecoveryState} draft @param {RecoveryCommand} command */
export function advanceResourceRecovery(before,draft,command){
 const x=draft.resourceRecovery;if(!x){if(before.resourceRecovery)fail('RESOURCE_RECOVERY_SETTLEMENT_ORDER');return '';}
 const revision=safeAdd(before.revision,1),elapsed=draft.logicalTick-before.logicalTick;
 if(!int(elapsed))fail('RESOURCE_RECOVERY_SETTLEMENT_ORDER');
 if(x.lastSettledRevision===revision&&x.lastSettledTick===draft.logicalTick)return '';
 if(!before.resourceRecovery||x.lastSettledRevision!==before.revision||x.lastSettledTick!==before.logicalTick)fail('RESOURCE_RECOVERY_SETTLEMENT_ORDER');
 const old=before.actors.pc_001,p=draft.actors.pc_001;let hp=p.hp,qi=p.qi,hpGain=0,qiGain=0,victories=x.victories,lastVictory=x.lastVictory;
 const notes=[];
 if(old.alive&&old.hp>0&&p.alive&&p.hp>0){
  // Time elapsed under the old capacities. Awakening's newly created Qi pool
  // is not retroactively filled by the sixteen ticks preceding awakening.
  const hpCap=Math.min(old.maxHp,p.maxHp),qiCap=Math.min(old.maxQi,p.maxQi),rest=restKinds.has(command.kind);
  const qiTicks=resourceQiRecoveryTicks(before,draft),a=recovered(hp,hpCap,elapsed,RESOURCE_RECOVERY_TERMS.hpPerTick*(rest?RESOURCE_RECOVERY_TERMS.hpRestMultiplier:1)),b=recovered(qi,qiCap,qiTicks,RESOURCE_RECOVERY_TERMS.qiPerTick*(rest?RESOURCE_RECOVERY_TERMS.qiRestMultiplier:1));
  hp+=a;qi+=b;hpGain+=a;qiGain+=b;if(a||b)notes.push(`Passive recovery: ${a} HP, ${b} Qi`);
  if(command.kind==='RESOURCE_FULL_REST'){
   const fullHp=Math.max(0,hpCap-hp),fullQi=qiTicks===elapsed?Math.max(0,qiCap-qi):0;
   hp+=fullHp;qi+=fullQi;hpGain+=fullHp;qiGain+=fullQi;
   notes.push(`Full rest restored remaining ${fullHp} HP and ${fullQi} Qi; Willpower settled by RPG`);
  }
  const g=draft.npcCombat?.party?.encounter,groupKill=g&&g.enemyIds.map(id=>g.outcomes[id]).find(o=>o?.revision===revision&&o.rewardCreated);
  const outcome=groupKill??draft.npcCombat?.lastOutcome,managedVictory=outcome?.revision===revision&&outcome.rewardCreated;
  const targetId=managedVictory?outcome.npcId:command.payload.targetId,prior=typeof targetId==='string'&&Object.hasOwn(before.actors,targetId)?before.actors[targetId]:null,target=typeof targetId==='string'&&Object.hasOwn(draft.actors,targetId)?draft.actors[targetId]:null;
  if(command.actorId==='pc_001'&&(managedVictory||(victoryKinds.has(command.kind)&&!(typeof targetId==='string'&&Object.hasOwn(draft.npcCombat?.bindings??{},targetId))))&&typeof targetId==='string'&&targetId!=='pc_001'&&prior?.alive&&prior.hp>0&&target&&!target.alive&&target.hp===0){
   const windHp=Math.min(RESOURCE_RECOVERY_TERMS.secondWindHp,Math.max(0,hpCap-hp));
   // A seal that still covers the impact tick also blocks the victory Qi gain.
   const qiImpactAllowed=resourceQiRecoveryTicks({...before,logicalTick:draft.logicalTick-1},draft)===1;
   const windQi=qiImpactAllowed?Math.min(RESOURCE_RECOVERY_TERMS.secondWindQi,Math.max(0,qiCap-qi)):0;
   hp+=windHp;qi+=windQi;hpGain+=windHp;qiGain+=windQi;victories=safeAdd(victories,1);lastVictory={revision,tick:draft.logicalTick,targetId,hp:windHp,qi:windQi};
   notes.push(`Verified second wind: ${windHp} HP, ${windQi} Qi; ${managedVictory?'loot handled by encounter ledger':'no experience or loot grant'}`);
  }
 }
 const totalHp=safeAdd(x.hpRecovered,hpGain),totalQi=safeAdd(x.qiRecovered,qiGain);
 p.hp=hp;p.qi=qi;x.hpRecovered=totalHp;x.qiRecovered=totalQi;x.victories=victories;x.lastVictory=lastVictory;x.lastSettledRevision=revision;x.lastSettledTick=draft.logicalTick;
 return notes.length?'; '+notes.join('; '):'';
}

/** @param {ResourceRecoveryState|null|undefined} state */
export function resourceRecoveryView(state){
 const x=state?.resourceRecovery,p=state?.actors.pc_001;
 const options=(x?RESOURCE_RECOVERY_KINDS.slice(1):RESOURCE_RECOVERY_KINDS.slice(0,1)).map(kind=>{
  let reason='';if(!state)reason='RESOURCE_RECOVERY_PROFILE_REQUIRED';else try{previewResourceRecovery(state,{kind,payload:{},actorId:'pc_001',origin:'manual-ui'});}catch(e){reason=e instanceof Error?e.message:String(e);}
  return {kind,payload:{},ready:!reason,reason,ticks:kind==='RESOURCE_FULL_REST'?RESOURCE_RECOVERY_TERMS.fullRestTicks:kind==='RESOURCE_CONSUME_STONE'?RESOURCE_RECOVERY_TERMS.stoneTicks:0,price:kind==='RESOURCE_CONSUME_STONE'?RESOURCE_RECOVERY_TERMS.stonePrice:0};
 });
 return {enabled:!!x,fullRests:x?.fullRests??0,stonesConsumed:x?.stonesConsumed??0,victories:x?.victories??0,hpRecovered:x?.hpRecovered??0,qiRecovered:x?.qiRecovered??0,shelter:{locationId:p?.locationId??'',areaId:p?RECOVERY_SHELTERS[p.locationId]??null:null},options,rates:{hp:RESOURCE_RECOVERY_TERMS.hpPerTick,qi:RESOURCE_RECOVERY_TERMS.qiPerTick,restHp:RESOURCE_RECOVERY_TERMS.hpPerTick*RESOURCE_RECOVERY_TERMS.hpRestMultiplier,restQi:RESOURCE_RECOVERY_TERMS.qiPerTick*RESOURCE_RECOVERY_TERMS.qiRestMultiplier},fullRestTicks:RESOURCE_RECOVERY_TERMS.fullRestTicks,stonePrice:RESOURCE_RECOVERY_TERMS.stonePrice,stoneQi:RESOURCE_RECOVERY_TERMS.stoneQi};
}
