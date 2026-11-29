/** Opt-in freight and retail pilot. Captures only FUTURE gross Central Plains
 * overflow before spoilage; existing food reserve is never drained. Grain lots
 * are a new engine commodity, not a canonical consumable or brewing ingredient.
 * One shipment, one route, compact lifetime custody/money accounting. */
import {exactKeys as exact,integer as int} from './world-contracts.js';
import {safeAdd} from '../core/crypto.js';
import {regionalFoodBalance} from './regional-agriculture.js';
import {WORLD_EXPEDITION_LOCATIONS as LOCATIONS} from './world-expedition-map.js';
import {WORLD_EXPEDITION_LINKS as LINKS} from './world-expedition-network.js';
import {localScheduledNPCs,npcPositionAt} from './npc-autonomy.js';
import {socialConflictBlocks,unresolvedNpcHostility} from './npc-social.js';
import {hasActiveTrainingConflict} from './rest-recovery.js';
import {abilityMovementBlocked} from '../source-systems/ability-catalog.js';
export const MARKET_KINDS=Object.freeze(['REGIONAL_MARKET_ENABLE','REGIONAL_MARKET_PAUSE','REGIONAL_GRAIN_DISPATCH','REGIONAL_GRAIN_FARM_BUY','REGIONAL_GRAIN_BUY','REGIONAL_GRAIN_SELL']);
export const MARKET_POLICY='central-plains-grain-v1', GRAIN_LOT='Market Grain Lot';
export const GRAIN_ROUTE=Object.freeze(['Spirit Grain Farm','Spirit Grain Farmlands','Spirit Herb Market','Grain Market Town']);
export const FARM=GRAIN_ROUTE[0], MARKET=GRAIN_ROUTE[3], FARMER='Grain Master Bo-Ri', MERCHANT='Grain Master Ho Taek';
export const FARM_CAP=12, MARKET_CAP=16, CARGO_CAP=24, SHIPMENT_CAP=8, TRANSIT_TICKS=102, FARM_PRICE=2, MARKET_OPENING_CASH=24;
const routeTicks=GRAIN_ROUTE.slice(1).reduce((n,to,i)=>n+(LINKS.find(e=>e.from===GRAIN_ROUTE[i]&&e.to===to||e.to===GRAIN_ROUTE[i]&&e.from===to)?.ticks??NaN),0);
if(routeTicks!==TRANSIT_TICKS||GRAIN_ROUTE.some(n=>LOCATIONS[n]?.region!=='Central Plains'||LOCATIONS[n]?.realm!=='Mortal Realm')||npcPositionAt(FARMER,0)?.locationId!==FARM||npcPositionAt(MERCHANT,0)?.locationId!==MARKET)throw Error('REGIONAL_MARKET_CATALOG_DRIFT');
/** @typedef {{kind:'REGIONAL_MARKET_ENABLE',payload:Record<string,never>}|{kind:'REGIONAL_MARKET_PAUSE',payload:{paused:boolean}}|{kind:'REGIONAL_GRAIN_DISPATCH',payload:{quantity:number}}|{kind:'REGIONAL_GRAIN_FARM_BUY'|'REGIONAL_GRAIN_BUY'|'REGIONAL_GRAIN_SELL',payload:{quantity:number,unitPrice:number}}} MarketAction */
/** @typedef {{quantity:number,departedTick:number,arrivalTick:number}} Shipment */
/** @typedef {{version:1,policy:typeof MARKET_POLICY,enabled:{revision:number,tick:number,overflow:number},paused:boolean,diverted:number,dispatched:number,arrived:number,shipments:number,shipment:Shipment|null,farmBought:number,farmRevenue:number,bought:number,returned:number,revenue:number,refunds:number}} MarketLedger */
/** @typedef {import('./regional-agriculture.js').AgricultureState & import('./npc-autonomy.js').NPCState & import('./rest-recovery.js').RestRecoveryState & {regionalMarket?:MarketLedger}} MarketState */
/** @typedef {import('../core/event-contracts.js').GameCommand} Command */
/** @param {string} code @returns {never} */
function fail(code){throw Error(code);}
/** @param {MarketState} s */
function supported(s){return !!s.regionalAgriculture&&s.npcMemory?.version===2&&!!s.worldExploration&&s.sourceSystems?.format==='jianghu-main-source-v4'&&s.rulesetId==='murim-starter';}
/** @param {MarketState} s */
function overflow(s){return s.regionalAgriculture?regionalFoodBalance(s.regionalAgriculture,'Central Plains').waste:0;}
/** @param {MarketLedger} x */
export function grainCustody(x){const netMarket=x.bought-x.returned,cargo=safeAdd(x.farmBought,netMarket),transit=x.dispatched-x.arrived;return {farm:x.diverted-x.dispatched-x.farmBought,transit,market:x.arrived-netMarket,cargo,cash:safeAdd(MARKET_OPENING_CASH,x.revenue-x.refunds),farmCash:x.farmRevenue};}
/** Price is a bounded engine quote, not the price of any authored item.
 * No rounding or hidden random effect; buyback has a two-stone spread.
 * @param {number} stock */
export function grainPrices(stock){const ask=stock<=2?6:stock>=8?4:5;return {ask,bid:ask-2};}
/** @param {MarketState} s */
export function assertRegionalMarket(s){
 const x=s.regionalMarket;if(x===undefined)return;
 if(!supported(s)||!exact(x,['version','policy','enabled','paused','diverted','dispatched','arrived','shipments','shipment','farmBought','farmRevenue','bought','returned','revenue','refunds'])||x.version!==1||x.policy!==MARKET_POLICY||!exact(x.enabled,['revision','tick','overflow'])||!s.regionalAgriculture||!int(x.enabled.revision,s.regionalAgriculture.enabled.revision+1,s.revision)||!int(x.enabled.tick,s.regionalAgriculture.enabled.tick,s.logicalTick)||!int(x.enabled.overflow,0,overflow(s))||typeof x.paused!=='boolean'||!int(x.diverted,0,overflow(s)-x.enabled.overflow)||!int(x.dispatched,0,x.diverted)||!int(x.arrived,0,x.dispatched)||!int(x.shipments,Math.ceil(x.dispatched/SHIPMENT_CAP),x.dispatched)||!int(x.farmBought,0,x.diverted-x.dispatched)||!int(x.farmRevenue)||BigInt(x.farmRevenue)!==BigInt(x.farmBought)*BigInt(FARM_PRICE)||!int(x.bought)||!int(x.returned)||BigInt(x.returned)>BigInt(x.bought)+BigInt(x.farmBought)||!int(x.revenue)||!int(x.refunds)||BigInt(x.refunds)>BigInt(x.revenue)+BigInt(MARKET_OPENING_CASH))fail('REGIONAL_MARKET_STATE_INVALID');
 const age=s.revision-x.enabled.revision,elapsed=s.logicalTick-x.enabled.tick;
 if(x.shipments>age||x.shipments>Math.floor(elapsed/TRANSIT_TICKS)+1||BigInt(x.bought)+BigInt(x.returned)+BigInt(x.farmBought)>BigInt(SHIPMENT_CAP)*BigInt(Math.min(age,elapsed)))fail('REGIONAL_MARKET_STATE_INVALID');
 const b=grainCustody(x);
 if(!int(b.farm,0,FARM_CAP)||!int(b.market,0,MARKET_CAP)||!int(b.cargo,0,CARGO_CAP)||!int(b.transit,0,SHIPMENT_CAP)||b.market+b.transit>MARKET_CAP||!int(b.cash)||BigInt(x.revenue)<4n*BigInt(x.bought)||BigInt(x.revenue)>6n*BigInt(x.bought)||BigInt(x.refunds)<2n*BigInt(x.returned)||BigInt(x.refunds)>4n*BigInt(x.returned))fail('REGIONAL_MARKET_STATE_INVALID');
 if(x.shipment===null){if(b.transit!==0)fail('REGIONAL_MARKET_STATE_INVALID');}
 else if(!exact(x.shipment,['quantity','departedTick','arrivalTick'])||!int(x.shipment.quantity,1,SHIPMENT_CAP)||x.shipment.quantity!==b.transit||!int(x.shipment.departedTick,x.enabled.tick,s.logicalTick)||!int(x.shipment.arrivalTick,s.logicalTick+1)||x.shipment.arrivalTick-x.shipment.departedTick!==TRANSIT_TICKS)fail('REGIONAL_MARKET_STATE_INVALID');
 if(x.enabled.revision===s.revision&&(x.enabled.tick!==s.logicalTick||x.enabled.overflow!==overflow(s)||x.paused||x.diverted||x.dispatched||x.arrived||x.farmBought||x.farmRevenue||x.bought||x.returned||x.revenue||x.refunds))fail('REGIONAL_MARKET_STATE_INVALID');
}
/** @param {MarketState} s @param {string} name @param {string} site */
function contact(s,name,site){return s.actors.pc_001?.locationId===site&&localScheduledNPCs(s,{limit:32}).some(n=>n.name===name)&&!!s.npcMemory?.contacts?.[name]?.visits;}
/** Existing hostility and local faction-knowledge policy also applies to
 * named grain traders. No new relationship or remote knowledge is invented.
 * @param {MarketState} s @param {string} name */
function willing(s,name){const id=Object.entries(s.npcCombat?.bindings??{}).find(([,b])=>b.kind==='authored'&&b.name===name)?.[0];return (!id||!unresolvedNpcHostility(s,id))&&!socialConflictBlocks(s,name);}
/** @param {MarketState} s @param {Command} c */
export function previewRegionalMarket(s,c){
 if(c.actorId!=='pc_001'||c.origin!=='manual-ui'||Object.hasOwn(c,'gmSchema'))fail('REGIONAL_MARKET_PLAYER_REQUIRED');
 if(!supported(s))fail('REGIONAL_MARKET_PREREQUISITES');
 if(!s.actors.pc_001?.alive||s.npcCombat?.active||s.sourceCombat?.bind||s.rpgProgression?.seclusion||hasActiveTrainingConflict(s)||abilityMovementBlocked(s,'pc_001'))fail('REGIONAL_MARKET_SCENE_BUSY');
 const p=c.payload,x=s.regionalMarket;
 if(c.kind==='REGIONAL_MARKET_ENABLE'){if(x||!exact(p,[]))fail('REGIONAL_MARKET_ENABLE_INVALID');return;}
 if(!x)fail('REGIONAL_MARKET_DISABLED');
 if(c.kind==='REGIONAL_MARKET_PAUSE'){if(!exact(p,['paused'])||typeof p.paused!=='boolean'||p.paused===x.paused)fail('REGIONAL_MARKET_PAUSE_INVALID');return;}
 if(x.paused)fail('REGIONAL_MARKET_PAUSED');
 const b=grainCustody(x);
 if(c.kind==='REGIONAL_GRAIN_DISPATCH'){
  if(!exact(p,['quantity'])||!int(p.quantity,1,SHIPMENT_CAP))fail('REGIONAL_MARKET_QUANTITY');
  if(!contact(s,FARMER,FARM))fail('REGIONAL_MARKET_FARM_CONTACT');
  if(!willing(s,FARMER))fail('REGIONAL_MARKET_HOSTILITY');
  if(x.shipment)fail('REGIONAL_MARKET_TRANSIT_BUSY');
  if(p.quantity>b.farm)fail('REGIONAL_MARKET_FARM_STOCK');
  if(p.quantity+b.market>MARKET_CAP)fail('REGIONAL_MARKET_DESTINATION_CAPACITY');
  safeAdd(s.logicalTick,TRANSIT_TICKS);safeAdd(x.dispatched,p.quantity);safeAdd(x.shipments,1);return;
 }
 if(!['REGIONAL_GRAIN_FARM_BUY','REGIONAL_GRAIN_BUY','REGIONAL_GRAIN_SELL'].includes(c.kind)||!exact(p,['quantity','unitPrice'])||!int(p.quantity,1,SHIPMENT_CAP)||!int(p.unitPrice,2,6))fail('REGIONAL_MARKET_QUOTE_INVALID');
 const farmBuy=c.kind==='REGIONAL_GRAIN_FARM_BUY';
 if(farmBuy?!contact(s,FARMER,FARM):!contact(s,MERCHANT,MARKET))fail(farmBuy?'REGIONAL_MARKET_FARM_CONTACT':'REGIONAL_MARKET_MERCHANT_CONTACT');
 if(!willing(s,farmBuy?FARMER:MERCHANT))fail('REGIONAL_MARKET_HOSTILITY');
 const wallet=s.wallets.pc_001?.spirit_stones,prices=grainPrices(b.market),buy=c.kind==='REGIONAL_GRAIN_BUY'||farmBuy;
 if(!int(wallet)||p.unitPrice!==(farmBuy?FARM_PRICE:buy?prices.ask:prices.bid))fail('REGIONAL_MARKET_QUOTE_CHANGED');
 const total=p.unitPrice*p.quantity;
 if(buy){if(p.quantity>(farmBuy?b.farm:b.market))fail(farmBuy?'REGIONAL_MARKET_FARM_STOCK':'REGIONAL_MARKET_STOCK');if(p.quantity+b.cargo>CARGO_CAP)fail('REGIONAL_MARKET_CARGO_CAPACITY');if(wallet<total)fail('REGIONAL_MARKET_FUNDS');if(farmBuy){safeAdd(x.farmBought,p.quantity);safeAdd(x.farmRevenue,total);}else{safeAdd(x.bought,p.quantity);safeAdd(x.revenue,total);safeAdd(b.cash,total);}}
 else{if(p.quantity>b.cargo)fail('REGIONAL_MARKET_CARGO_STOCK');if(p.quantity+b.market+b.transit>MARKET_CAP)fail('REGIONAL_MARKET_DESTINATION_CAPACITY');if(total>b.cash)fail('REGIONAL_MARKET_MERCHANT_FUNDS');safeAdd(wallet,total);safeAdd(x.returned,p.quantity);safeAdd(x.refunds,total);}
 safeAdd(s.logicalTick,1);
}
/** @param {MarketState} s @param {Command} c */
export function applyRegionalMarket(s,c){
 previewRegionalMarket(s,c);const p=c.payload;
 if(c.kind==='REGIONAL_MARKET_ENABLE'){s.regionalMarket={version:1,policy:MARKET_POLICY,enabled:{revision:safeAdd(s.revision,1),tick:s.logicalTick,overflow:overflow(s)},paused:false,diverted:0,dispatched:0,arrived:0,shipments:0,shipment:null,farmBought:0,farmRevenue:0,bought:0,returned:0,revenue:0,refunds:0};return 'Enabled Central Plains grain freight; empty physical stock; 24-stone market working purse (policy), no player asset grant.';}
 const x=/** @type {MarketLedger} */(s.regionalMarket);
 if(c.kind==='REGIONAL_MARKET_PAUSE'){x.paused=/** @type {boolean} */(p.paused);return x.paused?'Paused new grain capture and commerce; dispatched freight still arrives.':'Resumed grain capture and commerce (no retroactive capture).';}
 const quantity=/** @type {number} */(p.quantity);
 if(c.kind==='REGIONAL_GRAIN_DISPATCH'){x.dispatched=safeAdd(x.dispatched,quantity);x.shipments=safeAdd(x.shipments,1);x.shipment={quantity,departedTick:s.logicalTick,arrivalTick:safeAdd(s.logicalTick,TRANSIT_TICKS)};return `Dispatched ${quantity} market grain lot(s) to Grain Market Town; scheduled arrival t${x.shipment.arrivalTick}. No player reward.`;}
 const total=quantity*Number(p.unitPrice),farmBuy=c.kind==='REGIONAL_GRAIN_FARM_BUY',buy=c.kind==='REGIONAL_GRAIN_BUY'||farmBuy;
 if(buy){if(farmBuy){x.farmBought=safeAdd(x.farmBought,quantity);x.farmRevenue=safeAdd(x.farmRevenue,total);}else{x.bought=safeAdd(x.bought,quantity);x.revenue=safeAdd(x.revenue,total);}s.wallets.pc_001.spirit_stones-=total;}
 else{x.returned=safeAdd(x.returned,quantity);x.refunds=safeAdd(x.refunds,total);s.wallets.pc_001.spirit_stones=safeAdd(s.wallets.pc_001.spirit_stones,total);}
 s.logicalTick=safeAdd(s.logicalTick,1);
 return `${farmBuy?'Bought at farm':buy?'Bought at market':'Sold at market'} ${quantity} market grain lot(s) for ${total} Spirit Stones; trade-only cargo, not a source item.`;
}
/** Runs AFTER agricultural advancement. Only new overflow is captured, never
 * past spoilage. Arrival is independent of agricultural/market pause. No
 * automatic dispatch, trade, NPC movement or item grant. O(1) per commit.
 * @param {MarketState} before @param {MarketState} s */
export function advanceRegionalMarket(before,s){
 const x=s.regionalMarket;if(!x||!before.regionalMarket)return;
 if(!before.regionalMarket.paused&&!x.paused){const fresh=overflow(s)-overflow(before);if(fresh<0)fail('REGIONAL_MARKET_OVERFLOW_DRIFT');x.diverted=safeAdd(x.diverted,Math.min(fresh,FARM_CAP-grainCustody(x).farm));}
 if(x.shipment&&x.shipment.arrivalTick<=s.logicalTick){x.arrived=safeAdd(x.arrived,x.shipment.quantity);x.shipment=null;}
}
/** Only local stock/prices and the player's own cargo. No distant private cash,
 * shipment or stock report; quote presence is not individual NPC knowledge.
 * @param {MarketState} s */
export function regionalMarketView(s){
 const x=s.regionalMarket,p=s.actors.pc_001;if(!x)return {enabled:false,paused:false,cargo:0,local:null};
 const b=grainCustody(x),farm=p?.locationId===FARM,market=p?.locationId===MARKET;
 const local=farm?{kind:/** @type {const} */('farm'),stock:b.farm,capacity:FARM_CAP,ask:FARM_PRICE,contact:contact(s,FARMER,FARM),shipmentBusy:!!x.shipment}:market?{kind:/** @type {const} */('market'),stock:b.market,capacity:MARKET_CAP,contact:contact(s,MERCHANT,MARKET),...grainPrices(b.market)}:null;
 return {enabled:true,paused:x.paused,cargo:b.cargo,local};
}
