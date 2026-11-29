/** M8.2D2 typed effect pilot. Source names/prerequisites/costs are authored;
 * numerical effects, duration and settlement order are explicit local policy. */
import {safeAdd} from '../core/crypto.js';
import {powerModifiers} from './combat-power.js';
import {exactKeys as exact} from './gameplay-contracts.js';
/** @typedef {import('./gameplay-contracts.js').TypedEffect} TypedEffect */
/** @typedef {import('./gameplay-contracts.js').StatusState} StatusState */
/** @typedef {import('./gameplay-contracts.js').StatusSlot} StatusSlot */
export const STATUS_FORMAT='jianghu-typed-status-v1';
/** @type {Readonly<Record<string,TypedEffect>>} */
export const TYPED_EFFECTS=Object.freeze(Object.fromEntries(Object.entries(/** @satisfies {Record<string,TypedEffect>} */ ({
 'Flame Palm Strike':{kind:'typed-strike',target:'enemy',damageType:'fire',bonus:6,meridian:0,status:'burn',duration:3,amount:3,field:'hp',masterySkill:'Fist Technique'},
 'Flame Blade - Azure Lotus':{kind:'typed-strike',target:'enemy',damageType:'fire',bonus:10,meridian:0,status:'burn',duration:3,amount:3,field:'hp',masterySkill:'Sword Art'},
 'Ice Blade - Frozen Star Slash':{kind:'typed-strike',target:'enemy',damageType:'ice',bonus:10,meridian:0,status:'frost',duration:3,amount:2,field:'meridianIntegrity',masterySkill:'Sword Art'},
})).map(([name,e])=>[name,Object.freeze(e)])));
/** @type {readonly StatusSlot[]} */
const slots=Object.freeze(['burn','frost']);
// Several abilities may share the same status slot. The originating ability is
// part of the record; duration/amount still come only from the registry.
function fail(){throw Error('TYPED_STATUS_INVALID');}
/** @param {unknown} name */
export function typedEffect(name){return typeof name==='string'&&Object.hasOwn(TYPED_EFFECTS,name)?TYPED_EFFECTS[name]:null;}
/** @param {StatusState} state */
export function assertTypedStatuses(state){
 const x=state.sourceStatuses;if(x===undefined)return;
 if(!state.sourcePower||!state.sourceSystems||!exact(x,['format',...slots])||x.format!==STATUS_FORMAT)return fail();
 for(const slot of slots){const row=x[slot];if(row===null)continue;const e=typedEffect(row?.ability);
  if(!exact(row,['ability','targetId','castTick','expiresAt'])||!e||e.status!==slot||typeof row.targetId!=='string'||row.targetId==='pc_001'||!Object.hasOwn(state.actors,row.targetId)||!state.actors[row.targetId].alive||!state.actors.pc_001.alive||state.actors.pc_001.locationId!==state.actors[row.targetId].locationId||state.actors.pc_001.areaId!==state.actors[row.targetId].areaId||!state.sourceSystems.learnedAbilities.includes(row.ability)||!Number.isSafeInteger(row.castTick)||row.castTick<1||row.castTick>state.logicalTick||!Number.isSafeInteger(row.expiresAt)||row.expiresAt!==safeAdd(row.castTick,e.duration)||row.expiresAt<=state.logicalTick||!Number.isSafeInteger(state.sourceSystems.lastUsed[row.ability])||state.sourceSystems.lastUsed[row.ability]<row.castTick)return fail();
 }
}
/** @param {StatusState} draft @param {string} ability @param {TypedEffect} e @param {string} targetId @param {{gap:number}} power */
export function applyTypedStatus(draft,ability,e,targetId,power){
 if(power.gap<0||!Object.hasOwn(draft.actors,targetId)||!draft.actors[targetId]?.alive)return false;
 draft.sourceStatuses??={format:STATUS_FORMAT,burn:null,frost:null};
 draft.sourceStatuses[e.status]={ability,targetId,castTick:draft.logicalTick,expiresAt:safeAdd(draft.logicalTick,e.duration)};
 return true;
}
/** Action first, then settle each surviving slot in fixed order. Recast replaces
 * its slot before settlement; no tick on cast. Bounded arithmetic for long waits.
 * Periodic damage is spiritual, not a new ATTACK/roll; old wards untouched. */
/** @param {{logicalTick:number}} before @param {StatusState} draft */
export function settleTypedStatuses(before,draft){
 const x=draft.sourceStatuses;if(!x)return '';
 const parts=[],schedule=[];
 for(const slot of slots){const row=x[slot];if(!row)continue;const target=draft.actors[row.targetId],e=typedEffect(row?.ability);
  if(!draft.actors.pc_001.alive||!target?.alive){x[slot]=null;continue;}
  const caster=draft.actors.pc_001;
  if(caster.locationId!==target.locationId||caster.areaId!==target.areaId){x[slot]=null;parts.push(`${slot} cleared: combatants separated`);continue;}
  if(!e)throw Error('TYPED_STATUS_INVALID');
  const power=powerModifiers(draft,'pc_001',row.targetId,e.masterySkill);
  if(power.gap<0){x[slot]=null;parts.push(`${slot} cleared: higher realm resisted`);continue;}
  const start=Math.max(before.logicalTick,row.castTick),end=Math.min(draft.logicalTick,row.expiresAt);
  // At most three entries per slot, even when a WAIT spans many ticks.
  for(let t=start;t<end;) {t=safeAdd(t,1);schedule.push({tick:t,slot});}
 }
 schedule.sort((a,b)=>a.tick-b.tick||slots.indexOf(a.slot)-slots.indexOf(b.slot));
 /** @type {Partial<Record<StatusSlot,{loss:number,ticks:number}>>} */
 const totals={};
 for(const {slot} of schedule){const row=x[slot];if(!row)throw Error('TYPED_STATUS_INVALID');const e=typedEffect(row.ability),target=draft.actors[row.targetId];if(!e)throw Error('TYPED_STATUS_INVALID');if(!target.alive)continue;
  const loss=Math.min(target[e.field],e.amount);target[e.field]-=loss;target.alive=target.hp>0;
  const total=totals[slot]??={loss:0,ticks:0};total.loss+=loss;total.ticks++;
 }
 for(const slot of slots){const row=x[slot];if(!row)continue;const e=typedEffect(row.ability),total=totals[slot];if(!e)throw Error('TYPED_STATUS_INVALID');
  if(total)parts.push(`${slot} ${row.targetId}: ${total.loss} ${e.field==='hp'?'HP':'meridian'} over ${total.ticks} tick(s)`);
  if(!draft.actors[row.targetId].alive||draft.logicalTick>=row.expiresAt)x[slot]=null;
 }

 return parts.length?' [Status: '+parts.join('; ')+']':'';
}
/** @param {Pick<StatusState,"sourceStatuses">} state */
export function typedStatusSummary(state){return slots.flatMap(slot=>{const row=state.sourceStatuses?.[slot];return row?[`${slot==='burn'?'Fire burn':'Ice frost'}: ${row.targetId}, expires t${row.expiresAt}`]:[];});}
