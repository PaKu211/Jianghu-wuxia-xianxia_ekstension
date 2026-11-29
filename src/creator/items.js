/** Campaign-local item definitions and inventory adjustments. Canonical source
 * data stays immutable; authored items travel with the save and event history. */
import {REGISTRY} from '../source-systems/data/public-registry.js';
import {exactKeys as exact,boundedInteger as int} from '../source-systems/gameplay-contracts.js';

/** @typedef {import('../source-systems/data/registry-contracts.js').ItemType} ItemDefinition */
/** @typedef {{name:string,description:string,category:'Custom',slot:string,bonuses:{type:'attribute'|'skill'|'resource'|'stat',variable:string,value:number}[]}} CustomItem */
/** @typedef {{format:'jianghu-creator-tools-v1',enabledRevision:number,changedRevision:number,agentMode:'off'|'review'|'auto',editCount:number,inventoryAdjustments:Record<string,number>,customItems:Record<string,CustomItem>}} CreatorLedger */
/** @typedef {{creatorTools?:CreatorLedger}} CreatorItemState */
export const CREATOR_FORMAT='jianghu-creator-tools-v1';
export const CREATOR_CUSTOM_ITEM_LIMIT=256;
/** Parse an item quantity before IEEE-754 rounding can hide a fraction.
 * Exact integer decimal/exponent forms remain valid (e.g. 1.0, 1e2).
 * @param {string} text @returns {number} */
export function parseCreatorItemQuantityText(text){
 const raw=text.trim(),m=/^(?:(\d+)(?:\.(\d+))?|\.(\d+))(?:[eE]([+-]?\d+))?$/.exec(raw);
 if(!m)return NaN;
 const n=Number(raw);if(!Number.isSafeInteger(n)||n<0)return NaN;
 const fraction=m[2]??m[3]??'',digits=(m[1]??'')+fraction;
 if(!/[1-9]/.test(digits))return 0;
 const exponent=Number(m[4]??'0');if(!Number.isSafeInteger(exponent))return NaN;
 const scale=fraction.length-exponent;
 if(scale>0&&(scale>digits.length||/[1-9]/.test(digits.slice(-scale))))return NaN;
 return n;
}
export const CREATOR_ITEM_SLOTS=Object.freeze([...new Set(Object.values(REGISTRY.itemTypes).map(x=>x.slot).filter(/** @returns {x is string} */x=>typeof x==='string'&&x.length>0))].sort());
export const CREATOR_BONUS_VARIABLES=Object.freeze({attribute:Object.freeze([...REGISTRY.settings.attributeNames]),skill:Object.freeze(Object.keys(REGISTRY.skills)),resource:Object.freeze(['Vitality','Qi','Willpower']),stat:Object.freeze(['damage','armor'])});
const forbidden=new Set(['__proto__','constructor','prototype']);
/** @param {string} code @returns {never} */
function fail(code){throw Error(code);}
/** @param {unknown} x @returns {x is Record<string,unknown>} */
const object=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
/** @param {unknown} x @returns {x is string} */
export function creatorItemNameValid(x){return typeof x==='string'&&x.length>0&&x.length<=80&&x.trim()===x&&!/[\x00-\x1f\x7f]/.test(x)&&!forbidden.has(x);}
/** @param {unknown} bonuses @returns {asserts bonuses is CustomItem['bonuses']} */
export function validateCreatorBonuses(bonuses){
 if(!Array.isArray(bonuses)||bonuses.length>32)fail('CREATOR_ITEM_BONUSES_INVALID');
 const seen=new Set();
 for(const b of bonuses){
  if(!exact(b,['type','variable','value'])||!object(b)||typeof b.type!=='string'||!Object.hasOwn(CREATOR_BONUS_VARIABLES,b.type)||typeof b.variable!=='string'||!int(b.value,Number.MIN_SAFE_INTEGER,Number.MAX_SAFE_INTEGER))fail('CREATOR_ITEM_BONUSES_INVALID');
  const type=/** @type {keyof typeof CREATOR_BONUS_VARIABLES} */(b.type),variables=CREATOR_BONUS_VARIABLES[type];
  if(!variables.includes(b.variable)||(type==='stat'&&b.value<0)||seen.has(type+':'+b.variable))fail('CREATOR_ITEM_BONUSES_INVALID');
  seen.add(type+':'+b.variable);
 }
}
/** @param {unknown} x @param {string} itemId @returns {asserts x is CustomItem} */
export function validateCustomItem(x,itemId){
 if(!creatorItemNameValid(itemId)||Object.hasOwn(REGISTRY.itemTypes,itemId)||!exact(x,['name','description','category','slot','bonuses'])||!object(x)||x.name!==itemId||x.category!=='Custom'||typeof x.description!=='string'||x.description.length>2000||x.description.includes('\0')||typeof x.slot!=='string'||(x.slot!==''&&!CREATOR_ITEM_SLOTS.includes(x.slot)))fail('CREATOR_ITEM_DEFINITION_INVALID');
 validateCreatorBonuses(x.bonuses);
}
/** @param {CreatorItemState} state @param {unknown} name @returns {ItemDefinition|null} */
export function creatorItemDefinition(state,name){
 if(typeof name!=='string')return null;
 if(Object.hasOwn(REGISTRY.itemTypes,name))return REGISTRY.itemTypes[name];
 return state.creatorTools&&Object.hasOwn(state.creatorTools.customItems,name)?state.creatorTools.customItems[name]:null;
}
/** Structural item validation is also used by standalone source-state readers.
 * @param {CreatorLedger} ledger */
export function assertCreatorItemData(ledger){
 if(!object(ledger.customItems)||Object.keys(ledger.customItems).length>CREATOR_CUSTOM_ITEM_LIMIT||!object(ledger.inventoryAdjustments)||Object.keys(ledger.inventoryAdjustments).length>Object.keys(REGISTRY.itemTypes).length+CREATOR_CUSTOM_ITEM_LIMIT)fail('CREATOR_ITEM_STATE_INVALID');
 for(const [name,item] of Object.entries(ledger.customItems))validateCustomItem(item,name);
 for(const [name,n] of Object.entries(ledger.inventoryAdjustments))if(forbidden.has(name)||(!Object.hasOwn(REGISTRY.itemTypes,name)&&!Object.hasOwn(ledger.customItems,name))||!int(n,Number.MIN_SAFE_INTEGER,Number.MAX_SAFE_INTEGER)||n===0)fail('CREATOR_ITEM_STATE_INVALID');
}
/** Aggregate adjustments are applied before production/consumption so gifted
 * ingredients and pills participate in the ordinary mechanics. Temporary signed
 * balances are permitted here; the final source inventory must be nonnegative.
 * @param {CreatorItemState} state @param {Record<string,number>} expected */
export function applyCreatorInventory(state,expected){
 const ledger=state.creatorTools;if(!ledger)return;assertCreatorItemData(ledger);
 for(const [name,delta] of Object.entries(ledger.inventoryAdjustments)){
  const next=(Object.hasOwn(expected,name)?expected[name]:0)+delta;if(!Number.isSafeInteger(next))fail('CREATOR_NUMERIC_OVERFLOW');
  if(next===0)delete expected[name];else expected[name]=next;
 }
}
