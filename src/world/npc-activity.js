import {recordNpcContention,peerSocialPreference,npcEnvironmentalRisk} from './npc-awareness.js';
import {npcGoalDecision} from './npc-goals.js';
/** Opt-in bounded offscreen livelihood. Authored gathering site, local NPC plot
 * quota (separate from the historical player plot), funded local exchange, no free currency or item edits. */
import {safeAdd} from '../core/crypto.js';
import {exactKeys as exact,boundedInteger as int} from '../source-systems/gameplay-contracts.js';
import {sameCombatArea} from '../source-systems/combat-location.js';
import {partyMember} from './npc-roster.js';
import {npcEngaged} from './npc-party.js';
import {npcResourceCount,localResourceMember,previewNpcResources,applyNpcResources} from './npc-resources.js';
import {recoverNpc} from './npc-cultivation.js';
import {SOURCE_SHOP} from '../source-systems/acquisition.js';
import {HERB,HARVEST_COST,SELL_PRICE} from '../source-systems/production.js';
/** @typedef {import('../core/kernel.js').KernelState} State */
/** @typedef {import('../core/event-contracts.js').GameCommand} Command */
/** @typedef {import('./npc-combat-contracts.js').NpcActivityRecord} Activity */
export const NPC_ACTIVITY_KINDS=Object.freeze(['NPC_ACTIVITY_ENABLE','NPC_MARKET_ENABLE','NPC_ACTIVITY_START','NPC_ACTIVITY_PAUSE','NPC_ACTIVITY_TRADE','NPC_AGREEMENTS_ENABLE','NPC_AGREEMENTS_ARCHIVE_ENABLE','NPC_AGREEMENT_OFFER','NPC_AGREEMENT_RESOLVE','NPC_AGREEMENT_CANCEL']);
export const NPC_ACTIVITY_POLICY='jianghu-npc-activity-v1';
export const NPC_ACTIVITY_TERMS=Object.freeze({location:'Amber Brew Village',area:'Spring Path',item:HERB,ticks:16,epochTicks:32,quota:2,target:3,cost:HARVEST_COST,lifetime:4096,herbPrice:SELL_PRICE});
const T=NPC_ACTIVITY_TERMS;
export const NPC_MARKET_INTERVAL=16,NPC_MARKET_LIMIT=512;
/** @typedef {import("./npc-combat-contracts.js").NpcPeerMarket} Market */
/** @param {string} code @returns {never} */function fail(code){throw Error(code);}
/** @param {unknown} o */const record=o=>!!o&&typeof o==='object'&&Object.getPrototypeOf(o)===Object.prototype;
/** @param {{locationId:string,areaId?:string}|undefined} a */export const atNpcPlot=a=>a?.locationId===T.location&&a.areaId===T.area;
/** @param {unknown} item */export const npcTradePill=item=>typeof item==='string'&&Object.hasOwn(SOURCE_SHOP,item);
/** Personal stones are derived from funded trade receipts, not a free grant.
 * @param {Activity|undefined} r @param {Market} [market] @param {string} [id] */export function npcActivityBalance(r,market,id){if(!r)return 0;return r.herbsSold*T.herbPrice-Object.entries(r.pillsBought).reduce((n,[item,q])=>safeAdd(n,q*SOURCE_SHOP[item].price),0)+peerNet(market,id);}
/** @param {Market|undefined} market @param {string|undefined} id */
function peerNet(market,id){return paidTrades(market).reduce((n,r)=>{const next=n+(r.seller===id?SOURCE_SHOP[r.itemId].price:r.buyer===id?-SOURCE_SHOP[r.itemId].price:0)*(r.count??1);if(!Number.isSafeInteger(next))fail('NPC_MARKET_BALANCE_OVERFLOW');return next;},0);}
/** @param {unknown} direction @param {unknown} item */export function validNpcTrade(direction,item){return direction==='buy_herb'?item===HERB:direction==='sell_pill'&&npcTradePill(item);}
/** Gross NPC production enters the source reconstruction before signed edits and
 * production/consumption. Custody later debits all received-minus-returned. This
 * permits a returned earned herb to be crafted/sold/edited, not counted twice.
 * @param {import('./npc-combat-contracts.js').NpcCombatProjection} s @param {Record<string,number>} expected */
export function addNpcHarvest(s,expected){
 const x=s.npcCombat?.activity;if(!x)return;
 for(const r of Object.values(x.records)){if(!int(r.harvested,0,T.lifetime))fail('NPC_ACTIVITY_RECORD_INVALID');if(r.harvested)expected[HERB]=safeAdd(expected[HERB]??0,r.harvested);}
}
/** @param {State} s */export function assertNpcActivity(s){
 const l=s.npcCombat,x=l?.activity;if(x===undefined)return;
 if(!l?.resources||!exact(x,['policy','enabledRevision','enabledTick','records','pool',...(Object.hasOwn(x,'market')?['market']:[])])||x.policy!==NPC_ACTIVITY_POLICY||!int(x.enabledRevision,l.resources.enabledRevision+1,s.revision)||!int(x.enabledTick,l.resources.enabledTick,s.logicalTick)||!record(x.records)||Object.keys(x.records).length>64)fail('NPC_ACTIVITY_STATE_INVALID');
 assertPeerMarket(s);
 let latest=-1,used=0;
 for(const [id,r] of Object.entries(x.records)){
  if(l.bindings[id]?.kind!=='custom'||!s.actors[id]||!exact(r,['active','enrolledRevision','enrolledTick','changedRevision','changedTick','credit','windows','harvested','lastHarvestTick','epochHarvests','herbsSold','pillsBought'])||typeof r.active!=='boolean'||!int(r.enrolledRevision,x.enabledRevision+1,s.revision)||!int(r.enrolledTick,x.enabledTick,s.logicalTick)||!int(r.changedRevision,r.enrolledRevision,s.revision)||!int(r.changedTick,r.enrolledTick,s.logicalTick)||(r.changedRevision===r.enrolledRevision&&(!r.active||r.changedTick!==r.enrolledTick))||!int(r.windows,0,Math.floor((s.logicalTick-r.enrolledTick)/T.ticks))||!int(r.credit,0,T.ticks-1)||r.windows*T.ticks+r.credit>s.logicalTick-r.enrolledTick||!int(r.harvested,0,Math.min(T.lifetime,r.windows))||r.harvested>(l.resources.holdings[id]?.[HERB]?.received??0)||(r.harvested===T.lifetime&&r.credit!==0))fail('NPC_ACTIVITY_RECORD_INVALID');
  if(!int(r.herbsSold,0,Math.min(r.harvested,l.resources.holdings[id]?.[HERB]?.returned??0))||!record(r.pillsBought)||Object.keys(r.pillsBought).length>Object.keys(SOURCE_SHOP).length||Object.entries(r.pillsBought).some(([item,q])=>!npcTradePill(item)||!int(q,1,l.resources?.holdings[id]?.[item]?.received??0))||!int(npcActivityBalance(r,x.market,id),0,r.herbsSold*T.herbPrice+Math.max(0,peerNet(x.market,id))))fail('NPC_ACTIVITY_TRADE_INVALID');
  if(r.harvested===0){if(r.lastHarvestTick!==null||r.epochHarvests!==0)fail('NPC_ACTIVITY_RECEIPT_INVALID');continue;}
  if(r.lastHarvestTick===null||!int(r.lastHarvestTick,r.enrolledTick+r.harvested*T.ticks,s.logicalTick)||!int(r.epochHarvests,1,Math.min(T.quota,r.harvested)))fail('NPC_ACTIVITY_RECEIPT_INVALID');
  const e=Math.floor((r.lastHarvestTick-1)/T.epochTicks);if(e>latest){latest=e;used=0;}if(e===latest)used+=r.epochHarvests;
 }
 if(latest<0?x.pool!==null:!x.pool||!exact(x.pool,['epoch','used'])||x.pool.epoch!==latest||x.pool.used!==used||!int(used,1,T.quota))fail('NPC_ACTIVITY_POOL_INVALID');
}
/** @param {State} s @param {Command} c */export function previewNpcActivity(s,c){
 const l=s.npcCombat,x=l?.activity,d=c.payload;
 if(AGREEMENT_KINDS.includes(c.kind)){previewAgreement(s,c);return;}
 if(c.kind==='NPC_MARKET_ENABLE'){if(c.origin!=='manual-ui'||Object.hasOwn(c,'gmSchema')||!x||x.market||l?.active||!s.actors.pc_001.alive||!exact(d,[]))fail('NPC_MARKET_ENABLE_INVALID');return;}
 if(c.kind==='NPC_ACTIVITY_ENABLE'){if(c.origin!=='manual-ui'||Object.hasOwn(c,'gmSchema')||!l?.resources||l.active||x||!s.actors.pc_001.alive||!exact(d,[]))fail('NPC_ACTIVITY_ENABLE_INVALID');return;}
 if(!l||!x||l.active||!exact(d,c.kind==='NPC_ACTIVITY_TRADE'?['npcId','direction','itemId','quantity']:['npcId'])||typeof d.npcId!=='string'||l.bindings[d.npcId]?.kind!=='custom')fail('NPC_ACTIVITY_PAYLOAD_INVALID');
 const id=d.npcId,r=x.records[id];
 if(c.kind==='NPC_ACTIVITY_TRADE'){
  if(!r||!localResourceMember(s,id)||!validNpcTrade(d.direction,d.itemId)||!int(d.quantity,1,1000))fail('NPC_ACTIVITY_TRADE_INVALID');
  const buying=d.direction==='buy_herb',item=String(d.itemId),q=d.quantity,price=buying?T.herbPrice:SOURCE_SHOP[item].price,total=q*price;
  if(buying){if(r.herbsSold+q>r.harvested)fail('NPC_ACTIVITY_EARNED_HERB_REQUIRED');if((s.wallets.pc_001.spirit_stones??0)<total)fail('NPC_ACTIVITY_PLAYER_FUNDS');}
  else{if(npcActivityBalance(r,x.market,id)<total)fail('NPC_ACTIVITY_NPC_FUNDS');safeAdd(s.wallets.pc_001.spirit_stones??0,total);}
  previewNpcResources(s,{...c,kind:buying?'NPC_RESOURCE_RETURN':'NPC_RESOURCE_GIVE',payload:{npcId:id,itemId:item,quantity:q}});return;
 }
 if(c.kind==='NPC_ACTIVITY_START'){if(!localResourceMember(s,id)||!atNpcPlot(s.actors[id])||s.actors[id].maxQi<T.cost||r?.active||(r?.harvested??0)>=T.lifetime||(!r&&Object.keys(x.records).length>=64))fail('NPC_ACTIVITY_START_INVALID');}
 else if(!r?.active)fail('NPC_ACTIVITY_PAUSE_INVALID');
}
/** @param {State} s @param {Command} c */export function applyNpcActivity(s,c){
 if(AGREEMENT_KINDS.includes(c.kind))return applyAgreement(s,c);
 const l=s.npcCombat;if(!l)fail('NPC_ACTIVITY_STATE_INVALID');const revision=safeAdd(s.revision,1),tick=s.logicalTick;
 if(c.kind==='NPC_ACTIVITY_ENABLE'){l.activity={policy:NPC_ACTIVITY_POLICY,enabledRevision:revision,enabledTick:tick,records:{},pool:null};return 'Enabled NPC livelihood; no resource granted';}
 const x=l.activity;if(!x)fail('NPC_ACTIVITY_STATE_INVALID');
 if(c.kind==='NPC_MARKET_ENABLE'){x.market={policy:'jianghu-npc-peer-market-v1',enabledRevision:revision,enabledTick:tick,receipts:[]};return 'Enabled autonomous peer pill exchange; no inventory or currency granted';}
 const d=c.payload,id=String(d.npcId),active=c.kind==='NPC_ACTIVITY_START';
 if(c.kind==='NPC_ACTIVITY_TRADE'){
  const r=x.records[id],buying=d.direction==='buy_herb',item=String(d.itemId),q=Number(d.quantity),total=q*(buying?T.herbPrice:SOURCE_SHOP[item].price);
  applyNpcResources(s,{...c,kind:buying?'NPC_RESOURCE_RETURN':'NPC_RESOURCE_GIVE',payload:{npcId:id,itemId:item,quantity:q}},null);
  if(buying)r.herbsSold=safeAdd(r.herbsSold,q);else r.pillsBought[item]=safeAdd(r.pillsBought[item]??0,q);
  s.wallets.pc_001.spirit_stones=safeAdd(s.wallets.pc_001.spirit_stones??0,buying?-total:total);
  return `${buying?'Purchased earned herbs from':'Sold recovery pills to'} ${l.bindings[id].name}: ${q} ${item} for ${total} Spirit Stones; NPC balance ${npcActivityBalance(r,x.market,id)}`;
 }
 const r=x.records[id]??={active,enrolledRevision:revision,enrolledTick:tick,changedRevision:revision,changedTick:tick,credit:0,windows:0,harvested:0,lastHarvestTick:null,epochHarvests:0,herbsSold:0,pillsBought:{}};
 r.active=active;r.changedRevision=revision;r.changedTick=tick;return `${active?'Assigned':'Paused'} herb livelihood for ${l.bindings[id].name}; no time or resources granted`;
}
/** @param {State} s @param {string} id @param {Activity} r */function needsHerb(s,id,r){return r.harvested<T.lifetime&&npcResourceCount(s.npcCombat?.resources,id,HERB)<T.target;}
/** @param {State} s @param {string} id @param {Activity} r @param {number} tick @param {State} before */function harvest(s,id,r,tick,before){
 const l=s.npcCombat,x=l?.activity,resources=l?.resources,a=s.actors[id];if(!x||!resources||!needsHerb(s,id,r)||a.qi<T.cost||a.hp<=2||a.meridianIntegrity<70)return false;
 const epoch=Math.floor((tick-1)/T.epochTicks);
 if(!Object.hasOwn(resources.holdings,id)&&Object.keys(resources.holdings).length>=64)return false;
 if((resources.holdings[id]?.[HERB]?.received??0)>=100_000_000)return false;
 if(x.pool?.epoch===epoch&&x.pool.used>=T.quota){recordNpcContention(s,before,id,tick);return false;}
 const rows=resources.holdings[id]??={},h=rows[HERB]??={received:0,returned:0,consumed:0};if(h.received>=100_000_000)return false;
 a.qi-=T.cost;h.received=safeAdd(h.received,1);r.harvested++;r.epochHarvests=r.lastHarvestTick!==null&&Math.floor((r.lastHarvestTick-1)/T.epochTicks)===epoch?r.epochHarvests+1:1;r.lastHarvestTick=tick;
 x.pool={epoch,used:x.pool?.epoch===epoch?x.pool.used+1:1};return true;
}
/** Process work boundaries globally in tick order, with rotating stable tie
 * order. Workers get ordinary recovery exactly once and no simultaneous practice.
 * Nonparticipants retain historical recovery/training. No travel or combat credit.
 * @param {State} before @param {State} after @param {Set<string>} [blocked] */
export function advanceNpcActivities(before,after,blocked=new Set()){
 const l=after.npcCombat,x=l?.activity,old=before.npcCombat?.activity,handled=new Set(),recovered=new Set();let harvested=0;
 if(!l||!x||!old||after.logicalTick<=before.logicalTick)return {handled,recovered,harvested};
 const end=after.logicalTick,start=before.logicalTick,pc=before.actors.pc_001;
 /** @type {{id:string,r:Activity,cursor:number}[]} */const workers=[];
 for(const id of Object.keys(x.records).sort()){
  const r=x.records[id],a=after.actors[id],b=before.actors[id];if(!r.active||!old.records[id]?.active||!a?.alive||!b?.alive||npcEngaged(l,id)||npcEngaged(before.npcCombat,id))continue;
  const goal=npcGoalDecision(after,id);if(blocked.has(id))continue;if(goal!=='legacy'&&goal!=='gather')continue;
  handled.add(id);
  const moving=partyMember(l,id)&&sameCombatArea(pc,b)&&!sameCombatArea(pc,after.actors.pc_001);
  const advancing=before.npcCombat?.resources?.foundation[id]?.attempts!==l.resources?.foundation[id]?.attempts;
  if(!moving&&!advancing&&atNpcPlot(b)&&atNpcPlot(a)&&needsHerb(after,id,r))workers.push({id,r,cursor:start});
  else if(recoverNpc(a,Math.floor(end/4)-Math.floor(start/4)))recovered.add(id);
 }
 // Events are spaced at least 16 ticks per worker. Empty/fully stocked workers
 // are removed from the queue; no per-tick iteration or extra recovery.
 while(workers.length){
  const tick=Math.min(...workers.map(w=>w.cursor+T.ticks-w.r.credit));if(tick>end)break;
  const ready=workers.filter(w=>w.cursor+T.ticks-w.r.credit===tick);const offset=Math.floor((tick-1)/T.epochTicks)%ready.length;
  for(const w of [...ready.slice(offset),...ready.slice(0,offset)]){
   const a=after.actors[w.id];if(recoverNpc(a,Math.floor(tick/4)-Math.floor(w.cursor/4)))recovered.add(w.id);w.cursor=tick;w.r.credit=0;w.r.windows=safeAdd(w.r.windows,1);
   if(harvest(after,w.id,w.r,tick,before))harvested++;
   if(!needsHerb(after,w.id,w.r)){if(recoverNpc(a,Math.floor(end/4)-Math.floor(tick/4)))recovered.add(w.id);workers.splice(workers.indexOf(w),1);}
  }
 }
 for(const w of workers){w.r.credit=safeAdd(w.r.credit,end-w.cursor);if(recoverNpc(after.actors[w.id],Math.floor(end/4)-Math.floor(w.cursor/4)))recovered.add(w.id);}
 return {handled,recovered,harvested};
}

/** Validate a bounded peer trade ledger against canonical custody. Full historical
 * eligibility and exact choices are additionally enforced by semantic replay.
 * @param {State} s */
function assertPeerMarket(s){
 const x=s.npcCombat?.activity,m=x?.market,h=s.npcCombat?.resources?.holdings,intelligence=s.npcCombat?.goals?.intelligence;if(m===undefined)return;
 if(!x||!h||!exact(m,['policy','enabledRevision','enabledTick','receipts',...(Object.hasOwn(m,'agreements')?['agreements']:[])])||m.policy!=='jianghu-npc-peer-market-v1'||!int(m.enabledRevision,x.enabledRevision+1,s.revision)||!int(m.enabledTick,x.enabledTick,s.logicalTick)||!Array.isArray(m.receipts)||m.receipts.length>NPC_MARKET_LIMIT)fail('NPC_MARKET_STATE_INVALID');
 /** @type {Record<string,Record<string,number>>} */ const bought={};
 /** @type {Record<string,Record<string,number>>} */ const sold={};let last=m.enabledTick;
 for(const r of m.receipts){
  if(!exact(r,['tick','buyer','seller','itemId','locationId','areaId',...(intelligence&&r.tick>intelligence.enabledTick?['observed']:[])])||(intelligence&&r.tick>intelligence.enabledTick&&typeof r.observed!=='boolean')||!int(r.tick,last+1,s.logicalTick)||r.tick%NPC_MARKET_INTERVAL!==0||typeof r.buyer!=='string'||typeof r.seller!=='string'||r.buyer===r.seller||!Object.hasOwn(x.records,r.buyer)||!Object.hasOwn(x.records,r.seller)||!npcTradePill(r.itemId)||!int(r.tick,Math.max(x.records[r.buyer].enrolledTick,x.records[r.seller].enrolledTick)+1,s.logicalTick)||typeof r.locationId!=='string'||!r.locationId||!(r.areaId===null||typeof r.areaId==='string'&&r.areaId.length>0))fail('NPC_MARKET_RECEIPT_INVALID');
  last=r.tick;const b=bought[r.buyer]??={},a=sold[r.seller]??={};b[r.itemId]=(b[r.itemId]??0)+1;a[r.itemId]=(a[r.itemId]??0)+1;
 }
 assertAgreements(s);
 for(const r of agreementTrades(m)){const b=bought[r.buyer]??={},a=sold[r.seller]??={};b[r.itemId]=safeAdd(b[r.itemId]??0,r.count??1);a[r.itemId]=safeAdd(a[r.itemId]??0,r.count??1);}
 for(const [id,items] of Object.entries(bought))for(const [item,n] of Object.entries(items))if(n+(x.records[id].pillsBought[item]??0)>(h[id]?.[item]?.received??0))fail('NPC_MARKET_CUSTODY_INVALID');
 for(const [id,items] of Object.entries(sold))for(const [item,n] of Object.entries(items))if(n>(h[id]?.[item]?.returned??0))fail('NPC_MARKET_CUSTODY_INVALID');
}
/** IDs whose true start/end location is stationary; travel and engagement
 * cannot produce fictional trades at either endpoint. Offscreen is allowed.
 * @param {State} before @param {State} after */
export function marketParticipants(before,after){
 const l=after.npcCombat,x=l?.activity,m=x?.market,old=before.npcCombat?.activity;
 if(!l||!x||!m||!old?.market||m.receipts.length>=NPC_MARKET_LIMIT)return [];
 const pc=before.actors.pc_001;
 const ids=Object.keys(x.records).filter(id=>{const a=after.actors[id],b=before.actors[id];return !!old.records[id]&&a?.alive&&b?.alive&&sameCombatArea(a,b)&&!npcEngaged(l,id)&&!npcEngaged(before.npcCombat,id)&&!(partyMember(l,id)&&sameCombatArea(pc,b)&&!sameCombatArea(pc,after.actors.pc_001))&&before.npcCombat?.resources?.foundation[id]?.attempts===l.resources?.foundation[id]?.attempts;}).sort();
 // No surplus can appear from work or practice alone. Avoid slicing long
 // waits when no co-located eligible pair can trade at all.
 return ids.some(id=>ids.some(other=>other!==id&&sameCombatArea(after.actors[id],after.actors[other]))&&Object.keys(SOURCE_SHOP).some(item=>npcResourceCount(l.resources,id,item)>=2))?ids:[];
}
/** Single funded bilateral trade per boundary; stable rotating buyer order.
 * Seller retains a reserve of one. Buyer must need a recovery reserve for
 * work/training or injury, and never pays without real owned stock.
 * @param {State} s @param {string[]} ids @param {number} tick @param {State} [before] */
export function peerMarketTrade(s,ids,tick,before){
 const l=s.npcCombat,x=l?.activity,m=x?.market,h=l?.resources;if(!l||!x||!m||!h||ids.length<2||m.receipts.length>=NPC_MARKET_LIMIT)return false;
 const offset=Math.floor(tick/NPC_MARKET_INTERVAL)%ids.length,ordered=[...ids.slice(offset),...ids.slice(0,offset)];
 for(const buyer of ordered){if(npcEnvironmentalRisk(s,buyer,l.goals?.records[buyer]?.personality).length||(before?.npcCombat?.active?.stakes==='hostile'&&npcEnvironmentalRisk(before,buyer,l.goals?.records[buyer]?.personality).length))continue;const a=s.actors[buyer],training=l.cultivation?.records[buyer],working=x.records[buyer].active,goal=npcGoalDecision(s,buyer);
  if(!(goal==='legacy'?(working||training?.active):goal==='gather'||goal==='train')&&a.hp===a.maxHp&&a.qi===a.maxQi)continue;
  // Prefer healing when hurt, otherwise Qi recovery; reserve only one pill of
  // each category (Qi Recovery and Spirit Gathering are alternatives).
  const choices=a.hp<a.maxHp?['Healing Qi Pill','Qi Recovery Pill','Spirit Gathering Pill']:['Qi Recovery Pill','Spirit Gathering Pill','Healing Qi Pill'];
  for(const item of choices){
   if(npcResourceCount(h,buyer,item)>0||(item!=='Healing Qi Pill'&&['Qi Recovery Pill','Spirit Gathering Pill'].some(k=>npcResourceCount(h,buyer,k)>0))||npcActivityBalance(x.records[buyer],m,buyer)<SOURCE_SHOP[item].price||(!Object.hasOwn(h.holdings,buyer)&&Object.keys(h.holdings).length>=64)||(h.holdings[buyer]?.[item]?.received??0)>=100_000_000)continue;
   const eligible=ordered.filter(id=>id!==buyer&&sameCombatArea(a,s.actors[id])&&npcResourceCount(h,id,item)>=2&&!npcEnvironmentalRisk(s,id,l.goals?.records[id]?.personality).length&&!(before?.npcCombat?.active?.stakes==='hostile'&&npcEnvironmentalRisk(before,id,l.goals?.records[id]?.personality).length));
   if(l.goals?.intelligence)eligible.sort((p,q)=>peerSocialPreference(s,buyer,q)-peerSocialPreference(s,buyer,p));
   const seller=eligible[0];if(!seller)continue;
   // Both counters are custody legs. Their aggregate cancels; player stock
   // and wallet are untouched. Receipts preserve who funded whom.
   const rows=h.holdings[buyer]??={},dest=rows[item]??={received:0,returned:0,consumed:0};dest.received++;h.holdings[seller][item].returned++;
   const pc=s.actors.pc_001,oldPc=before?.actors.pc_001;
   const observation=l.goals?.intelligence&&tick>l.goals.intelligence.enabledTick?{observed:!!oldPc?.alive&&!!pc.alive&&!before?.npcCombat?.active&&!l.active&&sameCombatArea(oldPc,pc)&&sameCombatArea(pc,a)}:{};
   m.receipts.push({tick,buyer,seller,itemId:item,locationId:a.locationId,areaId:a.areaId??null,...observation});return true;
  }
 }
 return false;
}

/** Repeated actual exchanges, capped for ordering; not friendship/allegiance.
 * Each participant knows its own trades, regardless of player observation.
 * @param {Market|undefined} market @param {string} a @param {string} b */
export function peerFamiliarity(market,a,b){return Math.min(8,paidTrades(market).filter(r=>r.buyer===a&&r.seller===b||r.buyer===b&&r.seller===a).reduce((n,r)=>Math.min(8,n+(r.count??1)),0));}
/** Only player-witnessed exchanges between currently local living NPCs enter
 * shared narration. Offscreen relationships affect choices, not player knowledge.
 * @param {Pick<State,'actors'|'npcCombat'>} s */
export function localPeerEvidence(s){
 const l=s.npcCombat,pc=s.actors.pc_001;if(!l?.goals?.intelligence||!pc?.alive)return [];
 /** @type {Map<string,{first:string,second:string,firstName:string,secondName:string,exchanges:number,lastTick:number}>} */const pairs=new Map();
 for(const r of l.activity?.market?.receipts??[]){if(r.observed!==true||!s.actors[r.buyer]?.alive||!s.actors[r.seller]?.alive||!sameCombatArea(pc,s.actors[r.buyer])||!sameCombatArea(pc,s.actors[r.seller]))continue;
  const [first,second]=[r.buyer,r.seller].sort(),key=first+':'+second;
  const row=pairs.get(key)??{first,second,firstName:l.bindings[first].name,secondName:l.bindings[second].name,exchanges:0,lastTick:r.tick};row.exchanges++;row.lastTick=r.tick;pairs.set(key,row);
 }
 return [...pairs.values()].sort((a,b)=>b.lastTick-a.lastTick||(a.first<b.first?-1:a.first>b.first?1:0)).slice(0,16);
}

/** Optional player-brokered, bilateral one-pill agreements. No forced trade,
 * friendship, player payment or invented conflict. The durable settlement rows
 * share the existing earned-stone and custody accounting, not a second wallet. */
const AGREEMENT_KINDS=['NPC_AGREEMENTS_ENABLE','NPC_AGREEMENTS_ARCHIVE_ENABLE','NPC_AGREEMENT_OFFER','NPC_AGREEMENT_RESOLVE','NPC_AGREEMENT_CANCEL'];
export const NPC_AGREEMENT_LIMIT=128,NPC_AGREEMENT_LIFETIME=96,NPC_AGREEMENT_RECENT=32;
/** @typedef {import('./npc-combat-contracts.js').NpcPeerAgreement} Agreement */
/** @param {Market|undefined} market @returns {{buyer:string,seller:string,itemId:string,count?:number}[]} */
function paidTrades(market){if(!market?.agreements)return market?.receipts??[];return [...market.receipts,...agreementTrades(market)];}
/** @param {Market|undefined} market @returns {{buyer:string,seller:string,itemId:string,count?:number}[]} */
function agreementTrades(market){return [...(market?.agreements?.archive?.trades??[]),...(market?.agreements?.records??[]).filter(r=>r.status==='completed')];}
/** Explicit, replayable compaction. Only closed rows are folded. No economic
 * leg is discarded: archived trade counts are directional and item-specific.
 * @param {NonNullable<Market['agreements']>} a @param {number} keep */
function compactAgreements(a,keep){const archive=a.archive;if(!archive)return;
 while(a.records.length>keep){const r=a.records[0];if(!r.closed||r.status==='offered')fail('NPC_AGREEMENT_ARCHIVE_OPEN');
  archive.counts[r.status]=safeAdd(archive.counts[r.status],1);
  if(r.status==='completed'){const row=archive.trades.find(t=>t.buyer===r.buyer&&t.seller===r.seller&&t.itemId===r.itemId);
   if(row)row.count=safeAdd(row.count,1);else archive.trades.push({buyer:r.buyer,seller:r.seller,itemId:r.itemId,count:1});}
  archive.throughRevision=r.closed.revision;archive.throughTick=r.closed.tick;a.records.shift();
 }
}
/** @param {State} s @param {NonNullable<Market['agreements']>} a */
function assertAgreementArchive(s,a){const z=a.archive;if(z===undefined)return;
 if(!exact(z,['version','enabledRevision','throughRevision','throughTick','counts','trades'])||z.version!==1||!int(z.enabledRevision,a.enabledRevision+1,s.revision)||!int(z.throughRevision,a.enabledRevision,s.revision)||!int(z.throughTick,a.enabledTick,s.logicalTick)||!exact(z.counts,['completed','refused','interrupted','cancelled'])||!Object.values(z.counts).every(n=>int(n,0,Math.floor((z.throughRevision-a.enabledRevision)/2)))||!Array.isArray(z.trades)||z.trades.length>64*63*Object.keys(SOURCE_SHOP).length)fail('NPC_AGREEMENT_ARCHIVE_INVALID');
 const total=Object.values(z.counts).reduce((n,q)=>safeAdd(n,q),0);
 if(total>Math.floor((z.throughRevision-a.enabledRevision)/2)||(total===0&&(z.throughRevision!==a.enabledRevision||z.throughTick!==a.enabledTick))||(total>0&&z.throughRevision<=a.enabledRevision))fail('NPC_AGREEMENT_ARCHIVE_INVALID');
 const seen=new Set();let completed=0;const members=s.npcCombat?.activity?.records??{};
 for(const r of z.trades){if(!exact(r,['buyer','seller','itemId','count'])||typeof r.buyer!=='string'||typeof r.seller!=='string'||r.buyer===r.seller||!Object.hasOwn(members,r.buyer)||!Object.hasOwn(members,r.seller)||!npcTradePill(r.itemId)||!int(r.count,1,100_000_000))fail('NPC_AGREEMENT_ARCHIVE_INVALID');
  const key=JSON.stringify([r.buyer,r.seller,r.itemId]);if(seen.has(key))fail('NPC_AGREEMENT_ARCHIVE_INVALID');seen.add(key);completed=safeAdd(completed,r.count);
 }
 if(completed!==z.counts.completed)fail('NPC_AGREEMENT_ARCHIVE_INVALID');
}
/** @param {State} s */
function agreementCalm(s){const p=s.actors.pc_001;return !!p?.alive&&p.hp*2>p.maxHp&&!s.npcCombat?.active&&!s.rpgProgression?.seclusion&&!s.sourceCombat?.bind&&!s.sourceStatuses?.burn&&!s.sourceStatuses?.frost&&!s.abilityEffects?.active?.bind;}
/** @param {State} s @param {string} id */
function agreementMember(s,id){return Object.hasOwn(s.npcCombat?.activity?.records??{},id)&&localResourceMember(s,id)&&!npcEngaged(s.npcCombat,id);}
/** @param {State} s @param {Agreement} r */
function agreementDecision(s,r){
 const l=s.npcCombat,x=l?.activity,m=x?.market,h=l?.resources,p=s.actors.pc_001;
 if(!x||!m||!h||!agreementMember(s,r.buyer)||!agreementMember(s,r.seller)||p.locationId!==r.locationId||(p.areaId??null)!==r.areaId||s.logicalTick-r.tick>=NPC_AGREEMENT_LIFETIME)return 'interrupted';
 if(npcEnvironmentalRisk(s,r.buyer,l.goals?.records[r.buyer]?.personality).length||npcEnvironmentalRisk(s,r.seller,l.goals?.records[r.seller]?.personality).length)return 'unsafe';
 const buyer=s.actors[r.buyer],goal=npcGoalDecision(s,r.buyer),working=x.records[r.buyer].active,training=l.cultivation?.records[r.buyer]?.active;
 if(!(goal==='legacy'?(working||training):goal==='gather'||goal==='train')&&buyer.hp===buyer.maxHp&&buyer.qi===buyer.maxQi)return 'buyer-no-demand';
 if(npcResourceCount(h,r.buyer,r.itemId)>0||(r.itemId!=='Healing Qi Pill'&&['Qi Recovery Pill','Spirit Gathering Pill'].some(k=>npcResourceCount(h,r.buyer,k)>0)))return 'buyer-stocked';
 if(npcActivityBalance(x.records[r.buyer],m,r.buyer)<SOURCE_SHOP[r.itemId].price)return 'buyer-funds';
 if(npcResourceCount(h,r.seller,r.itemId)<2)return 'seller-reserve';
 if((!Object.hasOwn(h.holdings,r.buyer)&&Object.keys(h.holdings).length>=64)||(h.holdings[r.buyer]?.[r.itemId]?.received??0)>=100_000_000)return 'custody-limit';
 return 'accepted';
}
/** @param {State} s */
function assertAgreements(s){const m=s.npcCombat?.activity?.market,a=m?.agreements;if(a===undefined)return;
 if(!m||!exact(a,['enabledRevision','enabledTick','records',...(Object.hasOwn(a,'archive')?['archive']:[])])||!int(a.enabledRevision,m.enabledRevision+1,s.revision)||!int(a.enabledTick,m.enabledTick,s.logicalTick)||!Array.isArray(a.records)||a.records.length>(a.archive?NPC_AGREEMENT_RECENT:NPC_AGREEMENT_LIMIT))fail('NPC_AGREEMENT_STATE_INVALID');
 assertAgreementArchive(s,a);
 let rev=a.archive?.throughRevision??a.enabledRevision,tick=a.archive?.throughTick??a.enabledTick;
 for(const [i,r] of a.records.entries()){
  if(!exact(r,['id','buyer','seller','itemId','locationId','areaId','revision','tick','status','closed'])||r.id!=='agreement-'+r.revision||!int(r.revision,rev+1,s.revision)||!int(r.tick,tick,s.logicalTick)||typeof r.buyer!=='string'||typeof r.seller!=='string'||r.buyer===r.seller||!Object.hasOwn(s.npcCombat?.activity?.records??{},r.buyer)||!Object.hasOwn(s.npcCombat?.activity?.records??{},r.seller)||!npcTradePill(r.itemId)||typeof r.locationId!=='string'||!r.locationId||!(r.areaId===null||typeof r.areaId==='string'&&r.areaId.length>0)||!['offered','completed','refused','interrupted','cancelled'].includes(r.status))fail('NPC_AGREEMENT_RECEIPT_INVALID');
  if(r.status==='offered'){if(r.closed!==null||i!==a.records.length-1)fail('NPC_AGREEMENT_RECEIPT_INVALID');rev=r.revision;tick=r.tick;continue;}
  const c=r.closed;if(!c||!exact(c,['revision','tick','reason'])||!int(c.revision,r.revision+1,s.revision)||!int(c.tick,r.tick,s.logicalTick)||!(r.status==='completed'?c.reason==='accepted'&&c.tick-r.tick<NPC_AGREEMENT_LIFETIME:r.status==='refused'?['unsafe','buyer-no-demand','buyer-stocked','buyer-funds','seller-reserve','custody-limit'].includes(c.reason)&&c.tick-r.tick<NPC_AGREEMENT_LIFETIME:r.status==='interrupted'?c.reason==='interrupted':c.reason==='cancelled'))fail('NPC_AGREEMENT_RECEIPT_INVALID');rev=c.revision;tick=c.tick;
 }
}
/** @param {State} s @param {Command} c */
function previewAgreement(s,c){const m=s.npcCombat?.activity?.market,a=m?.agreements,d=c.payload;
 if(c.origin!=='manual-ui'||Object.hasOwn(c,'gmSchema')||c.actorId!=='pc_001'||!agreementCalm(s)||!m)fail('NPC_AGREEMENT_PLAYER_REQUIRED');
 if(c.kind==='NPC_AGREEMENTS_ENABLE'){if(a||!exact(d,[]))fail('NPC_AGREEMENT_ENABLE_INVALID');return;}
 if(!a)fail('NPC_AGREEMENT_NOT_ENABLED');const open=a.records.at(-1);
 if(c.kind==='NPC_AGREEMENTS_ARCHIVE_ENABLE'){if(a.archive||open?.status==='offered'||!exact(d,[]))fail('NPC_AGREEMENT_ARCHIVE_ENABLE_INVALID');return;}
 if(c.kind==='NPC_AGREEMENT_OFFER'){
  if(open?.status==='offered'||(!a.archive&&a.records.length>=NPC_AGREEMENT_LIMIT)||!exact(d,['buyer','seller','itemId'])||typeof d.buyer!=='string'||typeof d.seller!=='string'||d.buyer===d.seller||!npcTradePill(d.itemId)||!agreementMember(s,d.buyer)||!agreementMember(s,d.seller))fail('NPC_AGREEMENT_OFFER_INVALID');return;
 }
 if(!exact(d,['agreementId'])||open?.status!=='offered'||d.agreementId!==open.id)fail('NPC_AGREEMENT_UNKNOWN');
}
/** @param {State} s @param {Command} c */
function applyAgreement(s,c){previewAgreement(s,c);const m=/** @type {Market} */(s.npcCombat?.activity?.market),rev=safeAdd(s.revision,1),tick=s.logicalTick,p=s.actors.pc_001;
 if(c.kind==='NPC_AGREEMENTS_ENABLE'){m.agreements={enabledRevision:rev,enabledTick:tick,records:[]};return 'Enabled optional bilateral peer agreements; no assets granted';}
 const a=/** @type {NonNullable<Market['agreements']>} */(m.agreements),d=c.payload;
 if(c.kind==='NPC_AGREEMENTS_ARCHIVE_ENABLE'){a.archive={version:1,enabledRevision:rev,throughRevision:a.enabledRevision,throughTick:a.enabledTick,counts:{completed:0,refused:0,interrupted:0,cancelled:0},trades:[]};compactAgreements(a,NPC_AGREEMENT_RECENT);return 'Enabled rolling agreement archive; accounting preserved, no transfer';}
 if(c.kind==='NPC_AGREEMENT_OFFER'){compactAgreements(a,NPC_AGREEMENT_RECENT-1);a.records.push({id:'agreement-'+rev,buyer:String(d.buyer),seller:String(d.seller),itemId:String(d.itemId),locationId:p.locationId,areaId:p.areaId??null,revision:rev,tick,status:'offered',closed:null});return 'Proposed one paid peer pill exchange; neither party has consented yet';}
 const r=/** @type {Agreement} */(a.records.at(-1)),reason=c.kind==='NPC_AGREEMENT_CANCEL'?'cancelled':agreementDecision(s,r);
 if(reason==='accepted'){
  const h=/** @type {NonNullable<NonNullable<State['npcCombat']>['resources']>} */(s.npcCombat?.resources),rows=h.holdings[r.buyer]??={},dest=rows[r.itemId]??={received:0,returned:0,consumed:0};dest.received=safeAdd(dest.received,1);h.holdings[r.seller][r.itemId].returned=safeAdd(h.holdings[r.seller][r.itemId].returned,1);
 }
 r.status=reason==='accepted'?'completed':reason==='cancelled'?'cancelled':reason==='interrupted'?'interrupted':'refused';r.closed={revision:rev,tick,reason};return 'Peer agreement '+r.status+' ('+reason+'); '+(r.status==='completed'?'one owned pill exchanged for earned stones':'no transfer');
}
/** Detached local participant list and player-authored proposal history.
 * @param {State} s */
export function peerAgreementsView(s){const a=s.npcCombat?.activity?.market?.agreements;
 const participants=a&&agreementCalm(s)?Object.keys(s.npcCombat?.activity?.records??{}).filter(id=>agreementMember(s,id)).sort().map(id=>({id,name:s.actors[id].displayName})):[];
 const last=a?.records.at(-1);return {enabled:!!a,participants,remaining:a?.archive?null:NPC_AGREEMENT_LIMIT-(a?.records.length??0),...(a?.archive?{archive:{retained:a.records.length,archived:Object.values(a.archive.counts).reduce((n,q)=>safeAdd(n,q),0),completed:a.archive.counts.completed}}:{}),active:last?.status==='offered'?{...last}:null,history:(a?.records??[]).filter(r=>r.status!=='offered').slice(-6).map(r=>({...r,closed:r.closed?{...r.closed}:null}))};
}
