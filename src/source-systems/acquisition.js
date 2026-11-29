import {playerAction} from '../ai/reviewed-actions.js';
/** M8.2B: fixed, finite local retail pilot. Authored NPC and item identity;
 * price and stock are Jianghu policy, not upstream authored shop inventory. */
import {REGISTRY,SOURCE_SHA256} from './data/public-registry.js';
import {localScheduledNPCs,npcPositionAt} from '../world/npc-autonomy.js';
import {AREA_RULES_SHA256} from '../world/area-rules.js';
import {safeAdd} from '../core/crypto.js';
import {exactKeys as exact,boundedInteger as int} from './gameplay-contracts.js';
/** @typedef {{merchant:string,itemId:string,quantity:number,total:number,tick:number}} PurchaseRow */
/** @typedef {{format:'jianghu-source-acquisition-v1',sourceHash:string,purchases:PurchaseRow[]}} PurchaseLedger */
/** @typedef {{format:'jianghu-source-acquisition-v2',sourceHash:string,records:number,counts:Record<string,number>,cycle:number,cycleBought:Record<string,number>,lastTick:number|null,productionRevenue:number}} CompactLedger */
/** @typedef {import('../world/npc-autonomy.js').NPCState & {rulesetId:string,worldMapHash?:string,actors:Record<string,import('../core/event-contracts.js').ActorState>,wallets:Record<string,Record<string,number>>,sourceSystems?:{inventory:Record<string,number>},worldLife?:object,sourceShopRestock?:{version:number,enabledAt:number},sourceAcquisition?:PurchaseLedger|CompactLedger,productionEconomy?:{enabledAt:number},socialEvidence?:{contacts?:Record<string,{lastTopic:string,lastResponse:string}>}}} ShopState */
/** @typedef {import('./gameplay-contracts.js').ActionCommand} ActionCommand */
/** @typedef {{total:number,tick:number}} PurchaseGate */
export const SHOP_FORMAT='jianghu-source-acquisition-v1';
export const COMPACT_SHOP_FORMAT='jianghu-source-acquisition-v2';
export const SHOP_MERCHANT='Noh Su-Ah';
export const SHOP_LOCATION='Spirit Herb Market';
export const SHOP_AREA='Main Market';
export const SHOP_CURRENCY='spirit_stones';
export const SOURCE_SHOP=Object.freeze(Object.fromEntries(Object.entries({'Healing Qi Pill':[15,6],'Qi Recovery Pill':[25,5],'Spirit Gathering Pill':[40,4]}).map(([name,[price,stock]])=>{
 if(REGISTRY.itemTypes[name]?.category!=='Pill')throw Error('SOURCE_SHOP_MAPPING_DRIFT');
 return [name,Object.freeze({price,stock})];
})));
/** @param {unknown} name */
const listing=name=>typeof name==='string'&&Object.hasOwn(SOURCE_SHOP,name)?SOURCE_SHOP[name]:null;
const vendor=npcPositionAt(SHOP_MERCHANT,0);
if(vendor?.role!=='Alchemist'||vendor.locationId!==SHOP_LOCATION||vendor.homeArea!==SHOP_AREA||REGISTRY.settings.currency!=='Spirit Stones')throw Error('SOURCE_SHOP_MAPPING_DRIFT');
/** Opt-in local replenishment policy; pre-activation stock carries into the first cycle.
 * No retroactive grants, dynamic price, or canon production claims. */
export const RESTOCK_INTERVAL=64, RESTOCK_LEDGER_CAP=256;
/** @param {ShopState} state */
export function assertShopRestock(state){const x=state.sourceShopRestock;if(x===undefined)return;if(!exact(x,['version','enabledAt'])||x.version!==1||!int(x.enabledAt,1,state.logicalTick)||!state.sourceSystems||!state.worldLife||state.rulesetId!=='murim-starter'||state.worldMapHash!==AREA_RULES_SHA256)throw Error('SOURCE_SHOP_RESTOCK_STATE_INVALID');}
/** @param {ShopState} state @param {ActionCommand} command */
export function previewShopRestock(state,command){if(command.actorId!=='pc_001'||command.origin!=='manual-ui')throw Error('SOURCE_SHOP_RESTOCK_MANUAL_REQUIRED');if(!exact(command.payload,[]))throw Error('SOURCE_SHOP_RESTOCK_PAYLOAD_INVALID');if(state.sourceShopRestock)throw Error('SOURCE_SHOP_RESTOCK_ALREADY_ENABLED');if(!state.sourceSystems||!state.worldLife||state.rulesetId!=='murim-starter'||state.worldMapHash!==AREA_RULES_SHA256)throw Error('SOURCE_SHOP_RESTOCK_PREREQUISITE');return safeAdd(state.logicalTick,1);}
/** @param {ShopState} draft @param {number} tick */
export function enableShopRestock(draft,tick){draft.logicalTick=tick;draft.sourceShopRestock={version:1,enabledAt:tick};return 'Enabled local pill shop replenishment every 64 ticks; previous purchases retained';}
/** @param {ShopState} state @param {number} tick */
function stockCycle(state,tick){return state.sourceShopRestock?Math.max(0,Math.floor((tick-state.sourceShopRestock.enabledAt)/RESTOCK_INTERVAL)):0;}
/** @param {ShopState} s @returns {s is ShopState & {sourceAcquisition:CompactLedger}} */
const compact=s=>s.sourceAcquisition?.format===COMPACT_SHOP_FORMAT;
const emptyCounts=()=>Object.fromEntries(Object.keys(SOURCE_SHOP).map(k=>[k,0]));
/** @param {ShopState} state */
export function restockStatus(state){const x=state.sourceShopRestock;if(!x)return null;const cycle=stockCycle(state,state.logicalTick);return {cycle,ticksUntilRestock:RESTOCK_INTERVAL-(state.logicalTick-x.enabledAt)%RESTOCK_INTERVAL,purchaseRecords:compact(state)?state.sourceAcquisition.records:legacyRows(state).length,cap:compact(state)?null:RESTOCK_LEDGER_CAP,...(compact(state)?{compact:true}:{})};}
/** @param {ShopState} state @param {ActionCommand} command */
export function previewShopCompact(state,command){
 if(command.actorId!=='pc_001'||command.origin!=='manual-ui')throw Error('SOURCE_SHOP_COMPACT_MANUAL_REQUIRED');
 if(!exact(command.payload,[]))throw Error('SOURCE_SHOP_COMPACT_PAYLOAD_INVALID');
 if(!state.sourceShopRestock)throw Error('SOURCE_SHOP_COMPACT_PREREQUISITE');
 if(compact(state))throw Error('SOURCE_SHOP_COMPACT_ALREADY_ENABLED');
}
/** @param {ShopState} state */
function legacyRows(state){return state.sourceAcquisition?.format===SHOP_FORMAT?state.sourceAcquisition.purchases:[];}
/** @returns {CompactLedger} */
function newCompact(){return {format:COMPACT_SHOP_FORMAT,sourceHash:SOURCE_SHA256,records:0,counts:emptyCounts(),cycle:0,cycleBought:emptyCounts(),lastTick:null,productionRevenue:0};}
/** @param {ShopState} state @param {CompactLedger} ledger @param {PurchaseRow} row */
function accumulate(state,ledger,row){
 const cycle=stockCycle(state,row.tick-1);
 if(cycle!==ledger.cycle){ledger.cycle=cycle;ledger.cycleBought=emptyCounts();}
 ledger.records=safeAdd(ledger.records,1);ledger.lastTick=row.tick;
 ledger.counts[row.itemId]=safeAdd(ledger.counts[row.itemId],row.quantity);
 ledger.cycleBought[row.itemId]=safeAdd(ledger.cycleBought[row.itemId],row.quantity);
 if(state.productionEconomy&&row.tick>state.productionEconomy.enabledAt)ledger.productionRevenue=safeAdd(ledger.productionRevenue,row.total);
}
/** @param {ShopState} draft */
export function compactShop(draft){const ledger=newCompact();for(const row of legacyRows(draft))accumulate(draft,ledger,row);draft.sourceAcquisition=ledger;return 'Compacted retail purchase ledger; historical events retained; inventory and merchant revenue preserved';}
/** @param {ShopState} state */
export function retailProductionRevenue(state){const production=state.productionEconomy;if(!production)return 0;return compact(state)?state.sourceAcquisition.productionRevenue:legacyRows(state).filter(r=>r.tick>production.enabledAt).reduce((n,r)=>safeAdd(n,r.total),0);}
/** @param {ShopState & {sourceAcquisition:CompactLedger}} state @param {Record<string,number>} expected */
function addCompact(state,expected){
 const l=state.sourceAcquisition,keys=Object.keys(SOURCE_SHOP),bad=()=>{throw Error('SOURCE_SHOP_STATE_INVALID');};
 if(!state.sourceShopRestock||!exact(l,['format','sourceHash','records','counts','cycle','cycleBought','lastTick','productionRevenue'])||!exact(l.counts,keys)||!exact(l.cycleBought,keys)||!int(l.records,0,state.logicalTick)||!int(l.cycle,0,stockCycle(state,state.logicalTick))||!int(l.productionRevenue,0,Number.MAX_SAFE_INTEGER))bad();
 if(l.records===0?(l.lastTick!==null||l.cycle!==0):(!int(l.lastTick,l.records,state.logicalTick)||stockCycle(state,l.lastTick-1)!==l.cycle||npcPositionAt(SHOP_MERCHANT,l.lastTick-1,{seed:state.seed})?.areaId!==SHOP_AREA))bad();
 let qty=0,total=0,current=0;
 for(const k of keys){const n=l.counts[k],c=l.cycleBought[k],item=SOURCE_SHOP[k];
  if(!int(n,0,Number.MAX_SAFE_INTEGER)||!int(c,0,Math.min(n,item.stock))||Math.ceil((n-c)/item.stock)>l.cycle)bad();
  qty=safeAdd(qty,n);current=safeAdd(current,c);total=safeAdd(total,n*item.price);
  if(n)expected[k]=safeAdd(expected[k]||0,n);
 }
 if(l.records>qty||Math.ceil(qty/3)>l.records||(l.records>0&&current===0)||l.productionRevenue>total||l.productionRevenue%5!==0||((!state.productionEconomy||l.lastTick===null||l.lastTick<=state.productionEconomy.enabledAt)&&l.productionRevenue!==0))bad();
}
/** Bounded purchase history. Reconstruct all inventory grants before consuming;
 * validate each epoch's stock separately, including original finite purchases. */
/** @param {ShopState} state @param {Record<string,number>} expected */
export function addAcquired(state,expected){
 const ledger=state.sourceAcquisition;
 if(ledger===undefined)return;
 if(!state.sourceSystems||state.rulesetId!=='murim-starter'||state.worldMapHash!==AREA_RULES_SHA256||!Object.hasOwn(state.wallets?.pc_001??{},SHOP_CURRENCY)||ledger?.sourceHash!==SOURCE_SHA256)throw Error('SOURCE_SHOP_STATE_INVALID');
 if(compact(state)){addCompact(state,expected);return;}
 if(!ledger||ledger.format!==SHOP_FORMAT||!exact(ledger,['format','sourceHash','purchases'])||!Array.isArray(ledger.purchases)||!int(ledger.purchases.length,1,state.sourceShopRestock?RESTOCK_LEDGER_CAP:15))throw Error('SOURCE_SHOP_STATE_INVALID');
 /** @type {Record<string,number>} */
 let bought={};let previous=-1,previousCycle=0;
 for(const row of ledger.purchases){
  const item=listing(row?.itemId);
  if(!exact(row,['merchant','itemId','quantity','total','tick'])||row.merchant!==SHOP_MERCHANT||!item||!int(row.quantity,1,3)||row.total!==item.price*row.quantity||!int(row.tick,1,state.logicalTick)||row.tick<=previous||npcPositionAt(SHOP_MERCHANT,row.tick-1,{seed:state.seed})?.areaId!==SHOP_AREA)throw Error('SOURCE_SHOP_STATE_INVALID');
  const cycle=stockCycle(state,row.tick-1);if(cycle!==previousCycle){bought={};previousCycle=cycle;}
  previous=row.tick;
  bought[row.itemId]=safeAdd(bought[row.itemId]||0,row.quantity);
  if(bought[row.itemId]>item.stock)throw Error('SOURCE_SHOP_STATE_INVALID');
  expected[row.itemId]=safeAdd(expected[row.itemId]||0,row.quantity);
 }
}
/** @param {ShopState} state @param {unknown} name */
export function shopStock(state,name){const item=listing(name);if(typeof name!=='string')return 0;if(compact(state))return item?item.stock-(state.sourceAcquisition.cycle===stockCycle(state,state.logicalTick)?state.sourceAcquisition.cycleBought[name]:0):0;return item?item.stock-legacyRows(state).filter(r=>r.itemId===name&&stockCycle(state,r.tick-1)===stockCycle(state,state.logicalTick)).reduce((n,r)=>n+r.quantity,0):0;}
/** @param {ShopState} state @param {ActionCommand} command @returns {PurchaseGate} */
export function previewSourcePurchase(state,command){
 if(command.actorId!=='pc_001'||!playerAction(command))throw Error('SOURCE_SHOP_REQUIRES_PLAYER');
 const d=command.payload;
 if(!exact(d,['merchant','itemId','quantity'])||d.merchant!==SHOP_MERCHANT||!int(d.quantity,1,3))throw Error('SOURCE_SHOP_PAYLOAD_INVALID');
 const item=listing(d.itemId);
 if(!item)throw Error('SOURCE_SHOP_ITEM_NOT_LISTED');
 if(!state.sourceSystems)throw Error('SOURCE_NOT_ATTACHED');
 if(state.worldMapHash!==AREA_RULES_SHA256)throw Error('WORLD_MAP_HASH_MISMATCH');
 if(state.rulesetId!=='murim-starter'||!Object.hasOwn(state.wallets?.pc_001??{},SHOP_CURRENCY))throw Error('SOURCE_SHOP_CURRENCY_UNSUPPORTED');
 const pc=state.actors.pc_001;
 if(pc.locationId!==SHOP_LOCATION||pc.areaId!==SHOP_AREA||!localScheduledNPCs(state,{limit:32}).some(n=>n.name===SHOP_MERCHANT))throw Error('SOURCE_SHOP_MERCHANT_NOT_PRESENT');
 if(!state.npcMemory?.contacts?.[SHOP_MERCHANT]?.visits)throw Error('SOURCE_SHOP_MEETING_REQUIRED');
 const social=state.socialEvidence?.contacts?.[SHOP_MERCHANT];
 if(social?.lastTopic!=='trade'||social.lastResponse!=='WILL_DISCUSS')throw Error('SOURCE_SHOP_DISCUSSION_REQUIRED');
 if(state.sourceShopRestock&&!compact(state)&&legacyRows(state).length>=RESTOCK_LEDGER_CAP)throw Error('SOURCE_SHOP_LEDGER_CAPACITY');
 if(shopStock(state,d.itemId)<d.quantity)throw Error('SOURCE_SHOP_STOCK_INSUFFICIENT');
 const total=item.price*d.quantity;
 if(state.wallets.pc_001[SHOP_CURRENCY]<total)throw Error('SOURCE_SHOP_FUNDS_INSUFFICIENT');
 return {total,tick:safeAdd(state.logicalTick,1)};
}
/** @param {ShopState} draft @param {ActionCommand} command @param {PurchaseGate} gate */
export function applySourcePurchase(draft,command,gate){
 const {itemId,quantity}=command.payload;
 const item=listing(itemId),inv=draft.sourceSystems?.inventory,wallet=draft.wallets.pc_001;
 if(typeof itemId!=='string'||!item||!int(quantity,1,3)||!inv||!wallet||!int(wallet[SHOP_CURRENCY],0,Number.MAX_SAFE_INTEGER)||gate.total!==item.price*quantity||gate.tick!==safeAdd(draft.logicalTick,1)||wallet[SHOP_CURRENCY]<gate.total)throw Error('SOURCE_SHOP_GATE_INVALID');
 const nextCount=safeAdd(inv[itemId]||0,quantity);
 const row={merchant:SHOP_MERCHANT,itemId,quantity,total:gate.total,tick:gate.tick};
 // Prepare the compact ledger separately: checked arithmetic must not debit funds on failure.
 if(compact(draft)){
  const ledger={...draft.sourceAcquisition,counts:{...draft.sourceAcquisition.counts},cycleBought:{...draft.sourceAcquisition.cycleBought}};
  accumulate(draft,ledger,row);draft.sourceAcquisition=ledger;
 }else{
  draft.sourceAcquisition??={format:SHOP_FORMAT,sourceHash:SOURCE_SHA256,purchases:[]};
  if(draft.sourceAcquisition.format!==SHOP_FORMAT)throw Error('SOURCE_SHOP_STATE_INVALID');draft.sourceAcquisition.purchases.push(row);
 }
 wallet[SHOP_CURRENCY]-=gate.total;inv[itemId]=nextCount;
 draft.logicalTick=gate.tick;
 return `Purchased ${quantity} ${itemId} from ${SHOP_MERCHANT} for ${gate.total} Spirit Stones (local retail policy)`;
}
