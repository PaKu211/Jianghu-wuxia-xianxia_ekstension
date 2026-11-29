/** Branch-local companion custody. Transfers conserve source inventory; consumed
 * items remain debited. No wallet, equipment, kill or creator reward authority. */
import {REGISTRY} from '../source-systems/data/public-registry.js';
import {consumableEffect} from '../source-systems/consumables.js';
import {safeAdd} from '../core/crypto.js';
import {exactKeys as exact,boundedInteger as int} from '../source-systems/gameplay-contracts.js';
import {sameCombatArea} from '../source-systems/combat-location.js';
import {partyMember} from './npc-roster.js';
import {npcStats,trainingRealm} from './npc-cultivation.js';
/** @typedef {import('../core/kernel.js').KernelState} State */
/** @typedef {import('../core/event-contracts.js').GameCommand} Command */
/** @typedef {import('../core/event-contracts.js').RollReceipt} RollReceipt */
/** @typedef {import('./npc-combat-contracts.js').NpcResourceLedger} Ledger */
export const NPC_RESOURCE_KINDS=Object.freeze(['NPC_RESOURCES_ENABLE','NPC_RESOURCE_GIVE','NPC_RESOURCE_RETURN','NPC_RESOURCE_USE','NPC_FOUNDATION_ATTEMPT','NPC_BEAST_HEAL']);
export const NPC_RESOURCE_POLICY='jianghu-npc-resources-v1';
export const FOUNDATION_PILL='Meridian Opening Pill';
// Narrow source-backed slice: exact Vitality bonus, not a human consumable.
export const BEAST_HEALING_PILL='Beast Healing Pill';
export const BEAST_HEALING_HP=20;
const beastPill=REGISTRY.itemTypes[BEAST_HEALING_PILL];
if(beastPill?.category!=='Pill'||beastPill.slot||!beastPill.bonuses.some(b=>b.type==='resource'&&b.variable==='Vitality'&&b.value===BEAST_HEALING_HP))throw Error('BEAST_HEALING_CATALOG_DRIFT');
/** Only the mechanically bonded, persistent hawk has verified beast identity.
 * Creator names and roles cannot manufacture this provenance.
 * @param {State} s @param {string} id */
export function verifiedBeastBond(s,id){const r=s.eventProgression?.records.find(r=>r.eventId==='nq_beasthall_wander');return !!r&&r.phase==='completed'&&r.terminal?.reason==='bonded'&&r.terminal.npcId===id;}
/** @param {State} s @param {string} id */
export function beastHealingReady(s,id){const x=s.npcCombat?.resources,a=s.actors[id];return !!x&&!s.npcCombat?.active&&verifiedBeastBond(s,id)&&localResourceMember(s,id)&&!!a&&a.hp<a.maxHp&&(s.sourceSystems?.inventory[BEAST_HEALING_PILL]??0)>0&&(Object.hasOwn(x.holdings,id)||Object.keys(x.holdings).length<64)&&(x.holdings[id]?.[BEAST_HEALING_PILL]?.received??0)<LIMIT;}

export const NPC_RESOURCE_ITEMS=Object.freeze(['Healing Qi Pill','Qi Recovery Pill','Spirit Gathering Pill',FOUNDATION_PILL,'Spirit Herb Bundle','Spirit Vein Ore','Raw Beast Core']);
export const FOUNDATION_TERMS=Object.freeze({qi:60,meridian:90,minHp:16,successMin:11,failHp:15,failMeridian:10,retryTicks:8});
const LIMIT=100_000_000;
if(NPC_RESOURCE_ITEMS.some(n=>!Object.hasOwn(REGISTRY.itemTypes,n))||REGISTRY.itemTypes[FOUNDATION_PILL].category!=='Pill')throw Error('NPC_RESOURCE_CATALOG_DRIFT');
/** @param {string} code @returns {never} */function fail(code){throw Error(code);}
/** @param {unknown} x */const record=x=>!!x&&typeof x==='object'&&Object.getPrototypeOf(x)===Object.prototype;
/** @param {unknown} x @returns {x is string} */export const resourceItem=x=>typeof x==='string'&&NPC_RESOURCE_ITEMS.includes(x);
/** @param {Ledger|undefined} l @param {string} id @param {string} item */
export function npcResourceCount(l,id,item){const r=l?.holdings[id]?.[item];return r?r.received-r.returned-r.consumed:0;}
/** @param {State} s @param {string} id */
export function localResourceMember(s,id){const l=s.npcCombat,a=s.actors[id],p=s.actors.pc_001;return !!l?.bindings[id]&&l.bindings[id].kind==='custom'&&partyMember(l,id)&&!!a?.alive&&!!p?.alive&&sameCombatArea(p,a)&&(l.tactics?.memory[id]?.hostile??0)<=(l.social?.apologies[id]?.count??0);}
/** @param {import('./npc-combat-contracts.js').NpcCombatProjection} s @param {Record<string,number>} expected */
export function subtractNpcCustody(s,expected){
 // A returned harvest may finance a different owner's transfer. Sum first so
 // validation cannot depend on object insertion order or intermediate deficits.
 if(s.npcCombat?.activity){
  /** @type {Record<string,number>} */const totals={};
  for(const rows of Object.values(s.npcCombat.resources?.holdings??{}))for(const [item,r] of Object.entries(rows))totals[item]=safeAdd(totals[item]??0,r.received-r.returned);
  for(const [item,debit] of Object.entries(totals)){const n=safeAdd(expected[item]??0,-debit);if(n<0)fail('NPC_RESOURCE_INVENTORY_DRIFT');if(n===0)delete expected[item];else expected[item]=n;}return;
 }
 for(const rows of Object.values(s.npcCombat?.resources?.holdings??{}))for(const [item,r] of Object.entries(rows)){
  const next=safeAdd(expected[item]??0,r.returned-r.received);if(next<0)fail('NPC_RESOURCE_INVENTORY_DRIFT');if(next===0)delete expected[item];else expected[item]=next;
 }
}
/** @param {State} s */
export function assertNpcResources(s){
 const l=s.npcCombat,x=l?.resources;if(x===undefined)return;
 if(!l?.cultivation||!exact(x,['policy','enabledRevision','enabledTick','holdings','foundation'])||x.policy!==NPC_RESOURCE_POLICY||!int(x.enabledRevision,l.cultivation.enabledRevision+1,s.revision)||!int(x.enabledTick,l.cultivation.enabledTick,s.logicalTick)||!record(x.holdings)||!record(x.foundation)||Object.keys(x.holdings).length>64||Object.keys(x.foundation).length>64)fail('NPC_RESOURCE_STATE_INVALID');
 for(const [id,rows] of Object.entries(x.holdings)){
  if(!Object.hasOwn(l.bindings,id)||l.bindings[id].kind!=='custom'||!record(rows)||Object.keys(rows).length<1||Object.keys(rows).length>NPC_RESOURCE_ITEMS.length+(Object.hasOwn(rows,BEAST_HEALING_PILL)?1:0))fail('NPC_RESOURCE_HOLDING_INVALID');
  for(const [item,r] of Object.entries(rows)){
   if(!exact(r,['received','returned','consumed'])||!int(r.received,1,LIMIT)||!int(r.returned,0,r.received)||!int(r.consumed,0,r.received-r.returned))fail('NPC_RESOURCE_HOLDING_INVALID');
   if(item===BEAST_HEALING_PILL){if(!verifiedBeastBond(s,id)||r.returned!==0||r.received!==r.consumed||r.received>s.revision-x.enabledRevision)fail('BEAST_HEALING_RECEIPT_INVALID');continue;}
   if(!resourceItem(item)||(!consumableEffect(item)&&item!==FOUNDATION_PILL&&r.consumed!==0)||(item===FOUNDATION_PILL&&r.consumed!==(x.foundation[id]?.attempts??0)))fail('NPC_RESOURCE_HOLDING_INVALID');
  }
 }
 for(const [id,r] of Object.entries(x.foundation)){
  const t=l.cultivation.records[id],pill=x.holdings[id]?.[FOUNDATION_PILL],d=r.roll;
  if(!t||t.baseLevel>25||t.level<25||!pill||!exact(r,['attempts','revision','tick','success','roll'])||!int(r.attempts,1,Math.min(LIMIT,s.revision-x.enabledRevision))||pill.consumed!==r.attempts||!int(r.revision,Math.max(x.enabledRevision,t.enrolledRevision)+r.attempts,s.revision)||!int(r.tick,x.enabledTick+1+(r.attempts-1)*FOUNDATION_TERMS.retryTicks,s.logicalTick)||typeof r.success!=='boolean'||r.success!==(t.level>=26)||!d||!exact(d,['sides','drawIndex','attempt','digestHex','u32','face'])||d.sides!==20||d.drawIndex!==0||!int(d.attempt,0,99)||!int(d.u32,0,4294967279)||typeof d.digestHex!=='string'||!(/^[a-f0-9]{64}$/).test(d.digestHex)||Number.parseInt(d.digestHex.slice(0,8),16)!==d.u32||d.face!==1+d.u32%20||r.success!==(d.face>=FOUNDATION_TERMS.successMin))fail('NPC_FOUNDATION_RECEIPT_INVALID');
 }
}
/** @param {State} s @param {Command} c */
export function previewNpcResources(s,c){
 const l=s.npcCombat,x=l?.resources,d=c.payload,p=s.actors.pc_001;
 if(c.kind==='NPC_RESOURCES_ENABLE'){if(c.origin!=='manual-ui'||Object.hasOwn(c,'gmSchema')||!l?.cultivation||l.active||x||!p.alive||!exact(d,[]))fail('NPC_RESOURCE_ENABLE_INVALID');return;}
 if(!l||!x||l.active||typeof d.npcId!=='string'||!localResourceMember(s,d.npcId)||!s.sourceSystems)fail('NPC_RESOURCE_LOCAL_MEMBER_REQUIRED');
 const id=d.npcId,a=s.actors[id];
 if(c.kind==='NPC_BEAST_HEAL'){
  if(c.origin!=='manual-ui'||Object.hasOwn(c,'gmSchema')||!exact(d,['npcId']))fail('BEAST_HEALING_MANUAL_REQUIRED');
  if(!verifiedBeastBond(s,id))fail('BEAST_HEALING_VERIFIED_BOND_REQUIRED');
  if(!beastHealingReady(s,id))fail('BEAST_HEALING_UNAVAILABLE');
  safeAdd(s.logicalTick,1);return;
 }
 if(c.kind==='NPC_FOUNDATION_ATTEMPT'){
  const t=l.cultivation?.records[id],last=x.foundation[id],r=FOUNDATION_TERMS;
  if(!exact(d,['npcId'])||!t||t.baseLevel>25||t.level!==25||t.progress!==0||last?.success||a.qi<r.qi||a.hp<r.minHp||a.meridianIntegrity<r.meridian)fail('NPC_FOUNDATION_REQUIREMENTS');
  if(last&&s.logicalTick+1-last.tick<r.retryTicks)fail('NPC_FOUNDATION_COOLDOWN');
  if(npcResourceCount(x,id,FOUNDATION_PILL)<1)fail('NPC_FOUNDATION_PILL_REQUIRED');safeAdd(s.logicalTick,1);return;
 }
 const item=d.itemId;if(!resourceItem(item))fail('NPC_RESOURCE_ITEM_UNSUPPORTED');
 if(c.kind==='NPC_RESOURCE_USE'){
  const e=consumableEffect(item);if(!exact(d,['npcId','itemId'])||!e||npcResourceCount(x,id,item)<1||a[e.field]>=a[e.cap])fail('NPC_RESOURCE_USE_INVALID');return;
 }
 if(!exact(d,['npcId','itemId','quantity'])||!int(d.quantity,1,1000))fail('NPC_RESOURCE_QUANTITY_INVALID');
 if(c.kind==='NPC_RESOURCE_GIVE'){
  if((s.sourceSystems.inventory[item]??0)<d.quantity)fail('NPC_RESOURCE_NOT_OWNED');
  if(!Object.hasOwn(x.holdings,id)&&Object.keys(x.holdings).length>=64)fail('NPC_RESOURCE_OWNER_LIMIT');
  if((x.holdings[id]?.[item]?.received??0)+d.quantity>LIMIT)fail('NPC_RESOURCE_LIMIT');
 }else if(c.kind==='NPC_RESOURCE_RETURN'){
  if(npcResourceCount(x,id,item)<d.quantity)fail('NPC_RESOURCE_NOT_OWNED');safeAdd(s.sourceSystems.inventory[item]??0,d.quantity);
 }else fail('NPC_RESOURCE_UNKNOWN');
}
/** @param {State} s @param {string} id @param {string} item */
function usePill(s,id,item){const x=s.npcCombat?.resources,a=s.actors[id],e=consumableEffect(item);if(!x||!e||npcResourceCount(x,id,item)<1||a[e.field]>=a[e.cap])return 0;const restored=Math.min(e.amount,a[e.cap]-a[e.field]);x.holdings[id][item].consumed++;a[e.field]+=restored;return restored;}
/** Only spend a supported pill if it can enable the current earned practice.
 * No hidden transfer, no consumption while paused/dead/travelling or at cap.
 * @param {State} s @param {string} id @param {boolean} mortal */
export function prepareNpcPractice(s,id,mortal){
 const a=s.actors[id],x=s.npcCombat?.resources;if(!x||a.meridianIntegrity<70)return 0;
 let used=0;
 if(a.hp<=2&&(mortal||a.qi>=10)&&usePill(s,id,'Healing Qi Pill'))used++;
 if(!mortal&&a.hp>2&&a.qi<10){for(const item of ['Qi Recovery Pill','Spirit Gathering Pill'])if(usePill(s,id,item)){used++;break;}}
 return used;
}
/** @param {State} s @param {Command} c @param {RollReceipt|null} dice */
export function applyNpcResources(s,c,dice){
 const l=s.npcCombat;if(!l)fail('NPC_RESOURCE_STATE_INVALID');const rev=safeAdd(s.revision,1),d=c.payload;
 if(c.kind==='NPC_RESOURCES_ENABLE'){l.resources={policy:NPC_RESOURCE_POLICY,enabledRevision:rev,enabledTick:s.logicalTick,holdings:{},foundation:{}};return 'NPC resource custody enabled; no items granted';}
 const x=l.resources,source=s.sourceSystems;if(!x||!source)fail('NPC_RESOURCE_STATE_INVALID');const id=String(d.npcId),a=s.actors[id];
 if(c.kind==='NPC_BEAST_HEAL'){
  previewNpcResources(s,c);
  const restored=Math.min(BEAST_HEALING_HP,a.maxHp-a.hp),rows=x.holdings[id]??={},r=rows[BEAST_HEALING_PILL]??={received:0,returned:0,consumed:0};
  r.received=safeAdd(r.received,1);r.consumed=safeAdd(r.consumed,1);
  if(--source.inventory[BEAST_HEALING_PILL]===0)delete source.inventory[BEAST_HEALING_PILL];
  a.hp+=restored;s.logicalTick=safeAdd(s.logicalTick,1);
  return `Used one Beast Healing Pill on bonded companion ${a.displayName}: restored ${restored} HP; no Qi, meridian, or quest grant`;
 }
 if(c.kind==='NPC_FOUNDATION_ATTEMPT'){
  const t=l.cultivation?.records[id],b=l.bindings[id],r=FOUNDATION_TERMS;if(!dice||!t)fail('NPC_FOUNDATION_ROLL_REQUIRED');
  const success=dice.face>=r.successMin,attempts=safeAdd(x.foundation[id]?.attempts??0,1);s.logicalTick=safeAdd(s.logicalTick,1);a.qi-=r.qi;x.holdings[id][FOUNDATION_PILL].consumed++;
  x.foundation[id]={attempts,revision:rev,tick:s.logicalTick,success,roll:dice};
  if(success){t.level=26;t.active=false;t.credit=0;t.changedRevision=rev;t.changedTick=s.logicalTick;b.level=26;b.realmId=trainingRealm(26);a.realmId=b.realmId;Object.assign(a,npcStats(b));a.hp=a.maxHp;a.qi=a.maxQi;a.meridianIntegrity=100;}
  else{a.hp=Math.max(1,a.hp-r.failHp);a.meridianIntegrity=Math.max(0,a.meridianIntegrity-r.failMeridian);}
  return `Foundation attempt: ${b.name} ${success?'succeeded; resume training to level 40':'failed; pill and Qi spent, injury recorded'}`;
 }
 const item=String(d.itemId);
 if(c.kind==='NPC_RESOURCE_USE')return `${a.displayName} consumed ${item}, restored ${usePill(s,id,item)} resource`;
 const q=Number(d.quantity),rows=x.holdings[id]??={},r=rows[item]??={received:0,returned:0,consumed:0};
 const give=c.kind==='NPC_RESOURCE_GIVE';if(give)r.received=safeAdd(r.received,q);else r.returned=safeAdd(r.returned,q);
 const qty=safeAdd(source.inventory[item]??0,give?-q:q);if(qty===0)delete source.inventory[item];else source.inventory[item]=qty;
 return `${give?'Transferred to':'Returned by'} ${a.displayName}: ${q} ${item}; no item grant`;
}
