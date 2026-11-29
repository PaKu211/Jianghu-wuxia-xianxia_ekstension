import {playerAction} from '../ai/reviewed-actions.js';
/** M8.2A: immutable, source-backed consumable subset. No acquisition or AI authority. */
import {REGISTRY} from './data/public-registry.js';
import {safeAdd} from '../core/crypto.js';
import {exactKeys as exact} from './gameplay-contracts.js';
/** @typedef {import('./gameplay-contracts.js').ConsumableEffect} ConsumableEffect */
/** @typedef {import('./gameplay-contracts.js').ConsumableState} ConsumableState */
/** @typedef {import('./gameplay-contracts.js').ConsumableGate} ConsumableGate */
/** @typedef {import('./gameplay-contracts.js').ActionCommand} ActionCommand */
export const CONSUMABLE_FORMAT='jianghu-source-consumables-v1';
/** @type {Record<string,[string,ConsumableEffect["field"],ConsumableEffect["cap"],number]>} */
const mappings={'Healing Qi Pill':['Vitality','hp','maxHp',5],'Qi Recovery Pill':['Qi','qi','maxQi',15],'Spirit Gathering Pill':['Qi','qi','maxQi',20]};
/** @type {Readonly<Record<string,ConsumableEffect>>} */
export const SOURCE_CONSUMABLES=Object.freeze(Object.fromEntries(Object.entries(mappings).map(([name,[resource,field,cap,amount]])=>{
 const item=REGISTRY.itemTypes[name];
 if(item?.category!=='Pill'||item.slot||!item.bonuses.some(b=>b.type==='resource'&&b.variable===resource&&b.value===amount))throw Error('SOURCE_CONSUMABLE_MAPPING_DRIFT');
 return [name,Object.freeze({field,cap,amount})];
})));
/** @param {unknown} name */
export function consumableEffect(name){return typeof name==='string'&&Object.hasOwn(SOURCE_CONSUMABLES,name)?SOURCE_CONSUMABLES[name]:null;}
/** Called with the original grant plan, after currency redemption. */
/** @param {ConsumableState} state @param {Record<string,number>} expected */
export function subtractConsumed(state,expected){
 const ledger=state.sourceConsumables;if(ledger===undefined)return;
 if(!state.sourceSystems||!exact(ledger,['format','used'])||ledger.format!==CONSUMABLE_FORMAT||!ledger.used||typeof ledger.used!=='object'||Array.isArray(ledger.used)||Object.keys(ledger.used).length<1||Object.keys(ledger.used).length>Object.keys(SOURCE_CONSUMABLES).length)throw Error('SOURCE_CONSUMABLE_STATE_INVALID');
 for(const [name,n] of Object.entries(ledger.used)){
  if(!consumableEffect(name)||!Number.isSafeInteger(n)||n<1||!Object.hasOwn(expected,name)||n>expected[name])throw Error('SOURCE_CONSUMABLE_STATE_INVALID');
  expected[name]-=n;if(!expected[name])delete expected[name];
 }
}
/** @param {ConsumableState} state @param {ActionCommand} command @returns {ConsumableGate} */
export function previewConsumable(state,command){
 if(command.actorId!=='pc_001'||!playerAction(command))throw Error('SOURCE_CONSUMABLE_REQUIRES_PLAYER');
 if(!exact(command.payload,['itemId']))throw Error('SOURCE_CONSUMABLE_PAYLOAD_INVALID');
 const name=command.payload.itemId,effect=consumableEffect(name),x=state.sourceSystems;
 if(typeof name!=='string'||!effect)throw Error('SOURCE_CONSUMABLE_UNSUPPORTED');
 if(!x)throw Error('SOURCE_NOT_ATTACHED');
 if(!Object.hasOwn(x.inventory,name)||x.inventory[name]<1)throw Error('SOURCE_CONSUMABLE_NOT_OWNED');
 const a=state.actors.pc_001,restored=Math.min(effect.amount,a[effect.cap]-a[effect.field]);
 if(restored<=0)throw Error('SOURCE_CONSUMABLE_AT_CAP');
 return {effect,restored,tick:safeAdd(state.logicalTick,1)};
}
/** @param {ConsumableState} draft @param {ActionCommand} command @param {ConsumableGate} gate */
export function applyConsumable(draft,command,gate){
 const name=command.payload.itemId,x=draft.sourceSystems,a=draft.actors.pc_001;
 if(typeof name!=='string'||!x)throw Error('SOURCE_CONSUMABLE_STATE_INVALID');
 draft.sourceConsumables??={format:CONSUMABLE_FORMAT,used:{}};
 const used=draft.sourceConsumables.used;
 used[name]=safeAdd(used[name]||0,1);
 if(--x.inventory[name]===0)delete x.inventory[name];
 a[gate.effect.field]+=gate.restored;draft.logicalTick=gate.tick;
 return `Consumed ${name}: restored ${gate.restored} ${gate.effect.field==='hp'?'HP':'Qi'}`;
}
