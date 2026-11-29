/** M3.5: player offer ledger. A price comparison is NOT NPC acceptance,
 * resource transfer, faction opinion, or canon merchant price. */
import {LIVING_INDEX_SHA256} from './living-index.js';
import {localScheduledNPCs,isPublicNPC,npcPositionAt} from './npc-autonomy.js';
import {getRuleset} from '../core/rulesets.js';
import {plainRecord as rec,exactKeys as exact,integer as int} from './world-contracts.js';
/** @typedef {import('./transit-contracts.js').NegotiationState} NegotiationState */
/** @typedef {import('./transit-contracts.js').NegotiationLedger} NegotiationLedger */
/** @typedef {import('./transit-contracts.js').TradeOffer} TradeOffer */
/** @param {string} rulesetId @param {unknown} itemId */
function listingFor(rulesetId,itemId){
 const shop=getRuleset(rulesetId).shop;
 return typeof itemId==='string'&&Object.hasOwn(shop,itemId)?shop[/** @type {keyof typeof shop} */(itemId)]:undefined;
}
export const OFFER_LIMIT=12;
export const OFFER_COOLDOWN=4;
const TRADE_ROLES=new Set(['Jianghu Merchant','Independent Trader','Silk Caravan Master','Alchemist','Mortal Craftsman']);
/** @returns {NegotiationLedger} */
export function emptyNegotiationEvidence(){return {version:1,indexHash:LIVING_INDEX_SHA256,contacts:{},recent:[]};}
/** @param {NegotiationLedger|undefined} evidence @param {number} tick @param {string} rulesetId */
export function validateNegotiationEvidence(evidence,tick,rulesetId){
  if(evidence===undefined)return true;
  if(!exact(evidence,['version','indexHash','contacts','recent'])||evidence.version!==1||evidence.indexHash!==LIVING_INDEX_SHA256||
    !rec(evidence.contacts)||Object.keys(evidence.contacts).length>64||!Array.isArray(evidence.recent)||evidence.recent.length>OFFER_LIMIT||!int(tick))throw Error('NEGOTIATION_EVIDENCE_INVALID');
  const rules=getRuleset(rulesetId);
  for(const [name,row] of Object.entries(evidence.contacts)){
    if(!isPublicNPC(name)||!exact(row,['offers','lastTick'])||!int(row.offers)||!row.offers||row.offers>255||!int(row.lastTick)||row.lastTick>tick)throw Error('NEGOTIATION_EVIDENCE_INVALID');
  }
  let prev=-1;
  for(const row of evidence.recent){
    const itemId=row?.itemId;const listing=typeof itemId==='string'&&Object.hasOwn(rules.shop,itemId)?rules.shop[/** @type {keyof typeof rules.shop} */(itemId)]:undefined;
    if(!exact(row,['name','itemId','quantity','offer','referenceTotal','tick','status'])||!isPublicNPC(row.name)||!TRADE_ROLES.has(npcPositionAt(row.name,row.tick)?.role??'')||
      !Object.hasOwn(evidence.contacts,row.name)||!int(row.tick)||row.tick>tick||row.tick<prev||
      !listing||listing.currency!=='spirit_stones'||!int(row.quantity)||row.quantity<1||row.quantity>10||
      !int(row.offer)||row.offer<1||row.offer>3000||row.referenceTotal!==listing.price*row.quantity||
      !['BELOW_REFERENCE','AT_OR_ABOVE_REFERENCE'].includes(row.status)||
      row.status!==(row.offer<row.referenceTotal?'BELOW_REFERENCE':'AT_OR_ABOVE_REFERENCE'))throw Error('NEGOTIATION_EVIDENCE_INVALID');
    prev=row.tick;
  }
  return true;
}
/** @param {NegotiationState} state @param {TradeOffer} data */
export function checkTradeOffer(state,{name,itemId,quantity,offer}){
  if(typeof name!=='string'||name.length>120||typeof itemId!=='string'||itemId.length>80||
    !int(quantity)||quantity<1||quantity>10||!int(offer)||offer<1||offer>3000)throw Error('OFFER_INVALID');
  const npc=localScheduledNPCs(state,{limit:32}).find(n=>n.name===name);
  if(!npc||!TRADE_ROLES.has(npc.role))throw Error('OFFER_MERCHANT_NOT_PRESENT');
  if(!state.npcMemory?.contacts?.[name]?.visits)throw Error('OFFER_MEETING_REQUIRED');
  if(state.socialEvidence?.contacts?.[name]?.lastTopic!=='trade'||state.socialEvidence?.contacts?.[name]?.lastResponse!=='WILL_DISCUSS')throw Error('OFFER_TRADE_DISCUSSION_REQUIRED');
  const listing=listingFor(state.rulesetId,itemId);
  if(!listing||listing.currency!=='spirit_stones')throw Error('OFFER_ITEM_NOT_LISTED');
  if(!Number.isSafeInteger(state.wallets?.pc_001?.spirit_stones)||offer>state.wallets.pc_001.spirit_stones)throw Error('OFFER_FUNDS_NOT_AVAILABLE');
  const evidence=state.negotiationEvidence??emptyNegotiationEvidence();
  validateNegotiationEvidence(evidence,state.logicalTick,state.rulesetId);
  const prior=evidence.contacts[name];
  if(!prior&&Object.keys(evidence.contacts).length>=64)throw Error('OFFER_CONTACT_CAP');
  if(prior&&prior.offers>=255)throw Error('OFFER_COUNT_LIMIT');
  if(prior&&state.logicalTick-prior.lastTick<OFFER_COOLDOWN)throw Error('OFFER_COOLDOWN');
  return {npc,referenceTotal:listing.price*quantity};
}
/** @param {NegotiationState} state @param {TradeOffer} data @param {number} nextTick */
export function recordTradeOffer(state,data,nextTick){
  if(!int(nextTick)||nextTick!==state.logicalTick+1)throw Error('OFFER_INVALID');
  const {referenceTotal}=checkTradeOffer(state,data);
  const before=state.negotiationEvidence??emptyNegotiationEvidence();
  const old=before.contacts[data.name];
  /** @type {import('./transit-contracts.js').OfferStatus} */
  const status=data.offer<referenceTotal?'BELOW_REFERENCE':'AT_OR_ABOVE_REFERENCE';
  /** @type {NegotiationLedger} */
  const evidence={...before,contacts:{...before.contacts,[data.name]:{offers:(old?.offers??0)+1,lastTick:nextTick}},
    recent:[...before.recent,{name:data.name,itemId:data.itemId,quantity:data.quantity,
      offer:data.offer,referenceTotal,tick:nextTick,status}].slice(-OFFER_LIMIT)};
  validateNegotiationEvidence(evidence,nextTick,state.rulesetId);
  return {evidence,status,referenceTotal};
}
/** @param {NegotiationState} state */
export function localTradeOffers(state,{limit=2}={}){
  const size=Math.max(0,Math.min(5,Number.isFinite(limit)?Math.floor(limit):2));
  if(!size)return [];
  const nearby=new Set(localScheduledNPCs(state,{limit:32}).map(n=>n.name));
  return (state.negotiationEvidence?.recent??[]).filter(r=>nearby.has(r.name)).slice(-size).map(x=>({...x}));
}
