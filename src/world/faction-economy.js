/** M3.3: player-initiated, source-gated transactions and bounded evidence of
 * faction patronage. This is an engine simulation, never an authored faction
 * balance, NPC affection, Face trait, territorial control or canon politics.
 * No LLM, network, wall-clock, or randomly generated faction names/prices.
 */
import {FACTION_AUTHORITY,FACTION_INDEX_SHA256} from './faction-index.js';
import {localScheduledNPCs} from './npc-autonomy.js';
import {LOCATION_REGIONS} from './area-rules.js';
import {AUTHORED_PRESENCE} from './living-index.js';

export const ECONOMY_HISTORY_LIMIT=12;
export const FACTION_GIFT_COOLDOWN=8;
export const FACTION_SUPPORT_CAP=30;
const KNOWN_FACTIONS=new Set(FACTION_AUTHORITY.factions.map(([name])=>name));
const MAX_STONES_PER_GIFT=1000;
const currencies=new Set(['spirit_stones','copper']);
/** @typedef {'spirit_stones'|'copper'} Currency */
/** @typedef {{kind:'PURCHASE',tick:number,currency:Currency,amount:number,itemId:string,quantity:number}|{kind:'GIFT_SPIRIT_STONES',tick:number,currency:'spirit_stones',amount:number,npc:string,faction:string}} Transaction */
/** @typedef {{version:number,indexHash:string,spent:Record<Currency,number>,transactions:Transaction[]}} EconomyLedger */
/** @typedef {{support:number,gifts:number,stonesGifted:number,lastGiftTick:number}} PatronageRow */
/** @typedef {{version:number,indexHash:string,records:Record<string,PatronageRow>}} Patronage */
/** @typedef {import('./npc-autonomy.js').NPCState & {wallets?:Record<string,Record<string,number>>,economyLedger?:EconomyLedger,factionPatronage?:Patronage}} EconomyState */
/** @param {unknown} obj */
const isRecord=obj=>obj!==null&&typeof obj==='object'&&!Array.isArray(obj)&&Object.getPrototypeOf(obj)===Object.prototype;
/** @param {unknown} obj @param {string[]} allowed */
const strict=(obj,allowed)=>isRecord(obj)&&obj!==null&&typeof obj==='object'&&Object.keys(obj).every(k=>allowed.includes(k));
/** @param {unknown} n @param {number} max @returns {n is number} */
const num=(n,max=Number.MAX_SAFE_INTEGER)=>typeof n==='number'&&Number.isSafeInteger(n)&&n>=0&&n<=max;

/** @param {unknown} name */
export const knownFaction=(name)=>typeof name==='string'&&KNOWN_FACTIONS.has(name);
/** @returns {EconomyLedger} */
export function emptyEconomyLedger(){return {version:1,indexHash:FACTION_INDEX_SHA256,spent:{spirit_stones:0,copper:0},transactions:[]};}
/** @returns {Patronage} */
export function emptyFactionPatronage(){return {version:1,indexHash:FACTION_INDEX_SHA256,records:{}};}
/** @param {EconomyLedger|undefined} value @param {number} logicalTick */
export function validateEconomyLedger(value,logicalTick){
  if(value===undefined)return true; // Old pre-M3.3 campaign, migrated on next committed action.
  if(!strict(value,['version','indexHash','spent','transactions'])||value.version!==1||
    value.indexHash!==FACTION_INDEX_SHA256||!strict(value.spent,['spirit_stones','copper'])||
    !num(value.spent.spirit_stones)||!num(value.spent.copper)||
    !Array.isArray(value.transactions)||value.transactions.length>ECONOMY_HISTORY_LIMIT||!num(logicalTick))throw Error('ECONOMY_LEDGER_INVALID');
  const recent={spirit_stones:0,copper:0};
  let previous=-1;
  for(const tx of value.transactions){
    if(!strict(tx,['kind','tick','currency','amount','itemId','quantity','npc','faction'])||
      !['PURCHASE','GIFT_SPIRIT_STONES'].includes(tx.kind)||!num(tx.tick)||tx.tick>logicalTick||tx.tick<previous||
      !currencies.has(tx.currency)||!num(tx.amount)||tx.amount<1)throw Error('ECONOMY_LEDGER_INVALID');
    previous=tx.tick;
    if(tx.kind==='PURCHASE'){
      if(Object.keys(tx).some(k=>['npc','faction'].includes(k))||typeof tx.itemId!=='string'||!/^[-a-z0-9_]{1,80}$/i.test(tx.itemId)||!num(tx.quantity,100)||tx.quantity<1)throw Error('ECONOMY_LEDGER_INVALID');
    } else if(tx.currency!=='spirit_stones'||typeof tx.npc!=='string'||tx.npc.length>120||
      typeof tx.faction!=='string'||tx.faction.length>120||
      (tx.faction!==''&&!knownFaction(tx.faction))||tx.amount>MAX_STONES_PER_GIFT||
      Object.keys(tx).some(k=>['itemId','quantity'].includes(k)))throw Error('ECONOMY_LEDGER_INVALID');
    const next=recent[tx.currency]+tx.amount;
    if(!num(next))throw Error('ECONOMY_LEDGER_INVALID');
    recent[tx.currency]=next;
  }
  if(recent.spirit_stones>value.spent.spirit_stones||recent.copper>value.spent.copper)throw Error('ECONOMY_LEDGER_INVALID');
  return true;
}
/** @param {Patronage|undefined} value @param {number} logicalTick */
export function validateFactionPatronage(value,logicalTick){
  if(value===undefined)return true;
  if(!strict(value,['version','indexHash','records'])||value.version!==1||
    value.indexHash!==FACTION_INDEX_SHA256||!isRecord(value.records)||!num(logicalTick))throw Error('FACTION_PATRONAGE_INVALID');
  if(Object.keys(value.records).length>KNOWN_FACTIONS.size)throw Error('FACTION_PATRONAGE_INVALID');
  for(const [name,row] of Object.entries(value.records)){
    if(!knownFaction(name)||!strict(row,['support','gifts','stonesGifted','lastGiftTick'])||
      !num(row.support,FACTION_SUPPORT_CAP)||!num(row.gifts)||row.gifts<1||
      !num(row.stonesGifted)||row.stonesGifted<row.gifts||
      !num(row.lastGiftTick)||row.lastGiftTick>logicalTick)throw Error('FACTION_PATRONAGE_INVALID');
  }
  return true;
}
/** A donation must be explicitly made by the player, to a source-known NPC
 * currently projected into the SAME AREA. Never assumes an NPC accepted a
 * bargain, that a sect won territory, or that any NPC changed affection.
 */
/** @param {EconomyState} state @param {unknown} name @param {unknown} amount */
export function checkLocalGift(state,name,amount){
  if(typeof name!=='string'||name.length<1||name.length>120||!num(amount)||
    amount<1||amount>MAX_STONES_PER_GIFT)throw Error('GIFT_INVALID');
  const npc=localScheduledNPCs(state,{limit:32}).find(row=>row.name===name);
  if(!npc)throw Error('GIFT_RECIPIENT_NOT_PRESENT');
  const stones=state?.wallets?.pc_001?.spirit_stones??0;
  if(!num(stones)||stones<amount)throw Error('INSUFFICIENT_FUNDS');
  if(npc.faction && !knownFaction(npc.faction))throw Error('GIFT_FACTION_INVALID');
  if(npc.faction){
    const last=state.factionPatronage?.records?.[npc.faction]?.lastGiftTick;
    if(last!==undefined && state.logicalTick-last<FACTION_GIFT_COOLDOWN)throw Error('GIFT_FACTION_COOLDOWN');
  }
  return npc;
}
/** @param {EconomyLedger} ledger @param {Transaction} transaction @returns {EconomyLedger} */
function tallyExpense(ledger,transaction){
  validateEconomyLedger(ledger,transaction.tick);
  const spent=ledger.spent[transaction.currency]+transaction.amount;
  if(!num(spent))throw Error('ECONOMY_LEDGER_OVERFLOW');
  return {...ledger,spent:{...ledger.spent,[transaction.currency]:spent},
    transactions:[...ledger.transactions,transaction].slice(-ECONOMY_HISTORY_LIMIT)};
}
/** @param {EconomyState} state @param {{itemId:string,quantity:number,currency:Currency,amount:number}} purchase @param {number} tick */
export function recordPurchase(state,{itemId,quantity,currency,amount},tick){
  if(typeof itemId!=='string'||!/^[-a-z0-9_]{1,80}$/i.test(itemId)||
    !num(quantity,100)||quantity<1||!currencies.has(currency)||!num(amount)||amount<1)throw Error('PURCHASE_RECORD_INVALID');
  const ledger=state.economyLedger??emptyEconomyLedger();
  const next=tallyExpense(ledger,{kind:'PURCHASE',tick,currency,amount,itemId,quantity});
  validateEconomyLedger(next,tick);
  return next;
}
/** This measures recorded PLAYER support, not faction approval or the Face trait.
 * Values/thresholds are explicit starter-engine choices, not authored prices.
 */
/** @param {EconomyState} state @param {{name:string,faction:string}} npc @param {number} amount @param {number} tick */
export function recordGift(state,npc,amount,tick){
  const ledger=state.economyLedger??emptyEconomyLedger();
  const faction=npc.faction||'';
  const nextLedger=tallyExpense(ledger,{kind:'GIFT_SPIRIT_STONES',tick,currency:'spirit_stones',amount,npc:npc.name,faction});
  const before=state.factionPatronage??emptyFactionPatronage();
  validateFactionPatronage(before,state.logicalTick);
  let patronage=before;
  if(faction){
    const row=before.records[faction]??{support:0,gifts:0,stonesGifted:0,lastGiftTick:0};
    const increase=amount>=100?3:amount>=20?2:1;
    const gifted=row.stonesGifted+amount,gifts=row.gifts+1;
    if(!num(gifted)||!num(gifts))throw Error('FACTION_PATRONAGE_OVERFLOW');
    patronage={...before,records:{...before.records,[faction]:{
      support:Math.min(FACTION_SUPPORT_CAP,row.support+increase),gifts,stonesGifted:gifted,lastGiftTick:tick
    }}};
  }
  validateEconomyLedger(nextLedger,tick);
  validateFactionPatronage(patronage,tick);
  return {economyLedger:nextLedger,factionPatronage:patronage};
}
/** @param {EconomyState} state @param {{limit?:number}} options */
export function localFactionPatronage(state,{limit=3}={}){
  const location=state?.actors?.pc_001?.locationId;
  if(!location||!Object.hasOwn(LOCATION_REGIONS,location))return [];
  const region=LOCATION_REGIONS[/** @type {keyof typeof LOCATION_REGIONS} */(location)];
  if(!region)return [];
  const present=new Set();
  // A source faction is relevant only when its presence is authored in this region
  // or when a member is physically projected in the current area.
  for(const [sourceRegion,faction] of AUTHORED_PRESENCE.factionPresence){
    if(sourceRegion===region&&knownFaction(faction))present.add(faction);
  }
  // Faction list is small and STATIC: no NPC hiddenInfo access.
  for(const npc of localScheduledNPCs(state,{limit:32}))if(knownFaction(npc.faction))present.add(npc.faction);
  const records=state.factionPatronage?.records??{};
  return [...present].filter(name=>records[name]).sort().slice(0,Math.max(0,Math.min(5,limit)))
    .map(name=>({faction:name,...records[name]}));
}
