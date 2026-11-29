import {exactKeys as exact,boundedInteger as int} from './gameplay-contracts.js';
import {productionFailure} from './production-contracts.js';
/** @typedef {import('./production-contracts.js').ProductionState} ProductionState */
/** @typedef {import('./production-contracts.js').ActionCommand} ActionCommand */
import {playerAction} from '../ai/reviewed-actions.js';
import {assertSupply,refinedStock,refinedPrice,playerRefinedRevenue,previewSupply,applySupply,procureSupply} from './faction-supply.js';
/** M9.6 local recipe and funded barter pilot; no upstream recipe claims. */
import {REGISTRY} from './data/public-registry.js';
import {safeAdd} from '../core/crypto.js';
import {skillProgress} from './training.js';
import {effectiveSkillNames} from './skill-access.js';
import {npcGoalAt} from '../world/life.js';
import {localScheduledNPCs} from '../world/npc-autonomy.js';
import {SHOP_MERCHANT,SHOP_LOCATION,SHOP_AREA,retailProductionRevenue} from './acquisition.js';
import {AREA_RULES_SHA256} from '../world/area-rules.js';
export const PRODUCTION_KINDS=Object.freeze(['PRODUCTION_ENABLE','HERB_GATHER','PILL_CRAFT','HERB_SELL','PRODUCED_PILL_BUY','FACTION_SUPPLY_ENABLE','FACTION_SUPPLY_CONTRIBUTE']);
export const HERB='Spirit Herb Bundle', PILL='Healing Qi Pill', CAULDRON='Alchemy Cauldron';
export const HARVEST_COST=5, HARVEST_TICKS=4, HARVEST_COOLDOWN=16, CRAFT_COST=10, CRAFT_TICKS=8, SELL_PRICE=3, PRODUCED_PRICE=12, MERCHANT_CAPACITY=8;
const MAX=1_000_000;
if(REGISTRY.itemTypes[HERB]?.category!=='Consumable'||REGISTRY.itemTypes[PILL]?.category!=='Pill'||REGISTRY.itemTypes[CAULDRON]?.slot!=='tool'||!Object.hasOwn(REGISTRY.skills,'Alchemy'))throw Error('PRODUCTION_MAPPING_DRIFT');
/** @param {ProductionState} s */
function revenue(s){return safeAdd(retailProductionRevenue(s),safeAdd(playerRefinedRevenue(s),s.factionTreasury?.spent??0));}
/** @param {ProductionState} s */
export function productionView(s){const x=s?.productionEconomy;if(!x)return null;return {...x,merchantReserve:revenue(s)-x.sold*SELL_PRICE,pendingHerbs:x.sold-x.produced,producedStock:refinedStock(s),producedPrice:refinedPrice(s),harvestReadyAt:x.lastGather===null?x.enabledAt:safeAdd(x.lastGather,HARVEST_COOLDOWN)};}
/** @param {ProductionState} s */
export function assertProduction(s){const x=s.productionEconomy;assertSupply(s);if(x===undefined)return;
 if(!s.sourceSystems||!s.worldLife||s.rulesetId!=='murim-starter'||s.worldMapHash!==AREA_RULES_SHA256||!exact(x,['version','enabledAt','gathered','crafted','sold','lastGather','lastSale','produced','bought'])||x.version!==1||!int(x.enabledAt,s.worldLife.enabledAt,s.logicalTick)||!int(x.gathered,0,MAX)||!int(x.crafted,0,MAX)||!int(x.sold,0,MAX)||!int(x.produced,0,x.sold)||!int(x.bought,0,x.produced)||x.sold-x.bought-(s.factionTreasury?.supplies??0)>MERCHANT_CAPACITY||x.sold*SELL_PRICE>revenue(s))productionFailure('PRODUCTION_STATE_INVALID');
 if(x.gathered===0?x.lastGather!==null:!int(x.lastGather,x.enabledAt+HARVEST_TICKS+(x.gathered-1)*(HARVEST_COOLDOWN+HARVEST_TICKS),s.logicalTick))productionFailure('PRODUCTION_STATE_INVALID');
 if(x.sold===0?x.lastSale!==null:!int(x.lastSale,x.enabledAt+1+(x.sold-1)*9,s.logicalTick))productionFailure('PRODUCTION_STATE_INVALID');
 if(x.crafted&&(!effectiveSkillNames(s).includes('Alchemy')||skillProgress(s.sourceSystems.training?.Alchemy?.sessions??0).level<1))productionFailure('PRODUCTION_STATE_INVALID');
 if(x.gathered*HARVEST_TICKS+x.crafted*CRAFT_TICKS+x.sold+x.bought>s.logicalTick-x.enabledAt)productionFailure('PRODUCTION_STATE_INVALID');
}
// Called after acquired items, before pill consumption. Includes legitimate starter herbs.
/** @param {ProductionState} s @param {Record<string,number>} expected */
export function applyProductionInventory(s,expected){const x=s.productionEconomy;if(!x)return;assertProduction(s);const available=safeAdd(expected[HERB]??0,x.gathered);const used=safeAdd(x.crafted,x.sold);if(used>available)throw Error('PRODUCTION_STATE_INVALID');const pills=x.crafted||x.bought?safeAdd(expected[PILL]??0,safeAdd(x.crafted,x.bought)):0;if(available-used)expected[HERB]=available-used;else delete expected[HERB];if(x.crafted||x.bought)expected[PILL]=pills;}
/** @param {ProductionState} s @param {ActionCommand} c */
export function previewProduction(s,c){if(c.kind.startsWith('FACTION_SUPPLY_'))return previewSupply(s,c);if(c.actorId!=='pc_001'||!playerAction(c))throw Error('PRODUCTION_MANUAL_REQUIRED');if(!exact(c.payload,[]))throw Error('PRODUCTION_PAYLOAD_INVALID');
 if(!s.sourceSystems||!s.worldLife||s.rulesetId!=='murim-starter'||s.worldMapHash!==AREA_RULES_SHA256)throw Error('PRODUCTION_PREREQUISITE');
 const x=s.productionEconomy,pc=s.actors.pc_001,inv=s.sourceSystems.inventory;
 if(c.kind==='PRODUCTION_ENABLE'){if(x)throw Error('PRODUCTION_ALREADY_ENABLED');return s.logicalTick;}
 if(!x)throw Error('PRODUCTION_NOT_ENABLED');
 if(c.kind==='HERB_GATHER'){
  if(pc.locationId!=='Amber Brew Village'||pc.areaId!=='Spring Path')throw Error('PRODUCTION_GATHER_LOCATION');
  if(x.gathered>=MAX)throw Error('PRODUCTION_CAPACITY');if(x.lastGather!==null&&s.logicalTick-x.lastGather<HARVEST_COOLDOWN)throw Error('PRODUCTION_GATHER_COOLDOWN');if(pc.qi<HARVEST_COST)throw Error('PRODUCTION_QI');return safeAdd(s.logicalTick,HARVEST_TICKS);
 }
 if(c.kind==='PILL_CRAFT'){
  if(!(inv[HERB]>0))throw Error('PRODUCTION_HERB_REQUIRED');
  if(x.crafted>=MAX)throw Error('PRODUCTION_CAPACITY');
  if(pc.locationId!=='Amber Brew Village'||pc.areaId!=='Spring Path')throw Error('PRODUCTION_CRAFT_LOCATION');
  if(skillProgress(s.sourceSystems.training?.Alchemy?.sessions??0).level<1)throw Error('PRODUCTION_ALCHEMY_REQUIRED');
  if(!inv[CAULDRON]||s.sourceSystems.equipped.tool!==CAULDRON)throw Error('PRODUCTION_CAULDRON_REQUIRED');
  if(pc.qi<CRAFT_COST)throw Error('PRODUCTION_QI');return safeAdd(s.logicalTick,CRAFT_TICKS);
 }
 if(pc.locationId!==SHOP_LOCATION||pc.areaId!==SHOP_AREA||!localScheduledNPCs(s,{limit:32}).some(n=>n.name===SHOP_MERCHANT))throw Error('PRODUCTION_MERCHANT_NOT_PRESENT');
 if(!s.npcMemory?.contacts?.[SHOP_MERCHANT]?.visits||s.socialEvidence?.contacts?.[SHOP_MERCHANT]?.lastTopic!=='trade'||s.socialEvidence?.contacts?.[SHOP_MERCHANT]?.lastResponse!=='WILL_DISCUSS')throw Error('PRODUCTION_TRADE_REQUIRED');
 if(c.kind==='PRODUCED_PILL_BUY'){if(refinedStock(s)<=0)throw Error('PRODUCTION_NO_STOCK');if(s.wallets.pc_001.spirit_stones<refinedPrice(s))throw Error('PRODUCTION_PLAYER_FUNDS');return safeAdd(s.logicalTick,1);}
 if(!(inv[HERB]>0))throw Error('PRODUCTION_HERB_REQUIRED');
 if(x.sold>=MAX||x.sold-x.bought-(s.factionTreasury?.supplies??0)>=MERCHANT_CAPACITY)throw Error('PRODUCTION_CAPACITY');
 if(x.lastSale!==null&&s.logicalTick-x.lastSale<8)throw Error('PRODUCTION_SALE_COOLDOWN');
 if(revenue(s)-x.sold*SELL_PRICE<SELL_PRICE)throw Error('PRODUCTION_MERCHANT_FUNDS');
 safeAdd(s.wallets.pc_001.spirit_stones,SELL_PRICE);return safeAdd(s.logicalTick,1);
}
/** @param {ProductionState} d @param {ActionCommand} c @param {number} tick */
export function applyProduction(d,c,tick){if(c.kind.startsWith('FACTION_SUPPLY_'))return applySupply(d,c,tick);if(c.kind==='PRODUCTION_ENABLE'){if(tick!==d.logicalTick||d.productionEconomy)throw Error('PRODUCTION_ENABLE_INVALID');d.productionEconomy={version:1,enabledAt:tick,gathered:0,crafted:0,sold:0,lastGather:null,lastSale:null,produced:0,bought:0};return 'Enabled local gathering, alchemy and funded herb trade';}
 const x=d.productionEconomy;if(!x||!d.sourceSystems)throw Error('PRODUCTION_NOT_ENABLED');const inv=d.sourceSystems.inventory,pc=d.actors.pc_001;
 const expectedTick=safeAdd(d.logicalTick,c.kind==='HERB_GATHER'?HARVEST_TICKS:c.kind==='PILL_CRAFT'?CRAFT_TICKS:1);if(tick!==expectedTick)throw Error('PRODUCTION_TICK_INVALID');
 // Compute all potentially failing arithmetic before changing the draft.
 const nextHerb=c.kind==='HERB_GATHER'?safeAdd(inv[HERB]??0,1):0;
 const nextPill=['PILL_CRAFT','PRODUCED_PILL_BUY'].includes(c.kind)?safeAdd(inv[PILL]??0,1):0;
 const buyPrice=c.kind==='PRODUCED_PILL_BUY'?refinedPrice(d):0;
 const nextRevenue=buyPrice&&d.factionTreasury?safeAdd(d.factionTreasury.playerRevenue,buyPrice):0;
 const nextWallet=c.kind==='HERB_SELL'?safeAdd(d.wallets.pc_001.spirit_stones,SELL_PRICE):0;
 d.logicalTick=tick;
 if(c.kind==='HERB_GATHER'){x.gathered++;x.lastGather=tick;pc.qi-=HARVEST_COST;inv[HERB]=nextHerb;return 'Gathered one Spirit Herb Bundle at Spring Path';}
 if(c.kind==='PRODUCED_PILL_BUY'){const price=buyPrice;x.bought++;if(d.factionTreasury)d.factionTreasury.playerRevenue=nextRevenue;d.wallets.pc_001.spirit_stones-=price;inv[PILL]=nextPill;return `Bought one merchant-refined Healing Qi Pill for ${price} Spirit Stones`;}
 if(--inv[HERB]===0)delete inv[HERB];
 if(c.kind==='PILL_CRAFT'){x.crafted++;pc.qi-=CRAFT_COST;inv[PILL]=nextPill;return 'Refined one Healing Qi Pill (local recipe)';}
 x.sold++;x.lastSale=tick;d.wallets.pc_001.spirit_stones=nextWallet;return 'Sold one Spirit Herb Bundle for 3 Spirit Stones from recorded shop receipts';
}

/** Work at absolute eight-tick boundaries. New sales become inputs only on a later action.
 * Max action duration in starter rules is 1000 ticks; no unbounded elapsed loop. */
/** @param {ProductionState} before @param {ProductionState} draft */
export function advanceProduction(before,draft){const x=draft.productionEconomy;if(!before.productionEconomy||!x)return '';let pending=before.productionEconomy.sold-before.productionEconomy.produced, produced=0;
 let procured=0,available=before.factionTreasury?before.factionTreasury.donated-before.factionTreasury.spent:0;
 for(let epoch=Math.floor(before.logicalTick/8)+1,end=Math.floor(draft.logicalTick/8);epoch<=end&&(pending>0||(available>=9&&draft.factionTreasury&&draft.factionTreasury.supplies<8&&refinedStock(draft)>0));epoch++){const g=npcGoalAt(SHOP_MERCHANT,epoch*8,draft.seed);if(g?.goal==='WORK'&&g.areaId===SHOP_AREA){if(pending>0){pending--;produced++;x.produced++;}if(before.factionTreasury){const price=procureSupply(draft,available);if(price){available-=price;procured++;}}}}
 if(!produced&&!procured)return '';
 const pc=draft.actors.pc_001;
 return pc.locationId===SHOP_LOCATION&&pc.areaId===SHOP_AREA&&localScheduledNPCs(draft,{limit:32}).some(n=>n.name===SHOP_MERCHANT)?(produced?`; local alchemist production: ${produced} healing pill(s) refined from purchased herbs`:'')+(procured?`; local faction supply purchased ${procured} refined pill(s)`:''):'';
}
