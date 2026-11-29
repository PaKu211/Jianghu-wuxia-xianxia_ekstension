import {peerAgreementsView,npcTradePill,NPC_AGREEMENT_LIFETIME} from './npc-activity.js';
/** Evidence-driven, opt-in story journal. This module never moves goods, pays
 * rewards, changes NPCs or executes model text. Existing reducers own effects. */
import {exactKeys as exact,integer as int} from './world-contracts.js';
import {regionalMarketView,FARM,MARKET,FARMER,MERCHANT,TRANSIT_TICKS} from './regional-market.js';
import {regionalAgricultureView,regionalFoodBalance,FOOD_CYCLE,ADOPTION_YIELDS} from './regional-agriculture.js';
import {BLIGHT_QUEST,BLIGHT_LOCATION,BLIGHT_AREA,BLIGHT_FARMER} from './quest-resolution.js';
import {localScheduledNPCs} from './npc-autonomy.js';
import {hasActiveTrainingConflict} from './rest-recovery.js';
import {abilityMovementBlocked} from '../source-systems/ability-catalog.js';
import {AUTHORED_EVENT_CATALOG} from './authored-event-catalog.js';
import {sameCombatArea} from '../source-systems/combat-location.js';
import {socialObjectiveLocal,socialObjectiveReadiness} from './npc-social.js';
import {PUBLIC_NPC_COMBAT} from './npc-combat-index.js';
export const STORY_KINDS=Object.freeze(['PROCEDURAL_STORY_ENABLE','PROCEDURAL_STORY_PAUSE','PROCEDURAL_STORY_ACCEPT','PROCEDURAL_STORY_DISMISS','PROCEDURAL_STORY_OBSERVE','STORY_DESIGNER_MODE','STORY_DESIGNER_PUBLISH','STORY_CAUSAL_ENABLE','STORY_ACTIONABLE_ENABLE','STORY_NEGOTIATED_ENABLE']);
export const STORY_CAP=12, STORY_INTERVAL=96, OFFER_TICKS=192, ARC_TICKS=1920;
export const STORY_TEMPLATES=Object.freeze({
 freight:Object.freeze({title:'Grain on the road',site:FARM,destination:MARKET}),
 sale:Object.freeze({title:'A merchant\u2019s bargain',site:MARKET,destination:MARKET}),
 blight:Object.freeze({title:'A harvest worth saving',site:BLIGHT_LOCATION,destination:BLIGHT_LOCATION})
});
/** @typedef {keyof typeof STORY_TEMPLATES} StoryKind */
/** @typedef {{revision:number,tick:number}} Stamp */
/** @typedef {{a:number,b:number}} Epoch */
/** @typedef {{revision:number,tick:number,quantity:number,counter:number,dueTick:number}} Step */
/** @typedef {{kind:'arrival',quantity:number}|{kind:'sale',quantity:number,unitPrice:number,paid:number}|{kind:'harvest',choice:keyof typeof ADOPTION_YIELDS,activeTick:number,stock:number,yieldPerCycle:number}} Outcome */
/** @typedef {{id:string,kind:StoryKind,epoch:Epoch,quantity:number,created:Stamp,accepted:Stamp|null,step:Step|null,closed:Stamp|null,outcome:Outcome|null,status:'offered'|'accepted'|'completed'|'dismissed'|'expired',framing?:string}} StoryRecord */
/** @typedef {{id:string,receiptIndex:number,created:Stamp,accepted:Stamp|null,closed:Stamp|null,status:StoryRecord['status'],framing:string}} SocialStory */
/** @typedef {{kind:'trade',parentId:string,parentClosedRevision:number,receiptIndex:number}|{kind:'news',eventId:string,sourceRevision:number,source:'report'|'eyewitness'|'source-check',parentId:string|null,parentClosedRevision:number|null}} CausalEvidence */
/** @typedef {{id:string,evidence:CausalEvidence,created:Stamp,accepted:Stamp|null,closed:Stamp|null,status:StoryRecord['status'],framing:string}} CausalStory */
/** @typedef {{enabled:Stamp,lastParentRevision:number,lastTradeIndex:number,lastNewsRevision:number,lastNewsParentRevision:number,records:CausalStory[]}} CausalLedger */
/** @typedef {{kind:'reconcile',npcId:string,sourceRevision:number,hostileCount:number,apologyCount:number}|{kind:'mediate',npcId:string,sourceRevision:number,witnessId:string}} ActionEvidence */
/** @typedef {{id:string,evidence:ActionEvidence,created:Stamp,accepted:Stamp|null,closed:Stamp|null,status:StoryRecord['status']|'interrupted',framing:string,parentId:string|null}} ActionStory */
/** @typedef {{enabled:Stamp,lastSourceRevision:number,records:ActionStory[]}} ActionLedger */
/** @typedef {import('./npc-combat-contracts.js').NpcPeerAgreement} Agreement */
/** @typedef {Omit<Agreement,'status'|'closed'>} AgreementEvidence */
/** @typedef {{revision:number,tick:number,reason:string,status:Exclude<Agreement['status'],'offered'>}} AgreementOutcome */
/** @typedef {{id:string,evidence:AgreementEvidence,created:Stamp,accepted:Stamp|null,closed:Stamp|null,status:ActionStory['status'],framing:string,parentId:string|null,outcome:AgreementOutcome|null}} NegotiatedStory */
/** @typedef {{enabled:Stamp,lastProposalRevision:number,records:NegotiatedStory[]}} NegotiatedLedger */
/** @typedef {{enabled:Stamp,manual:boolean,lastSocialIndex:number,social:SocialStory[],causal?:CausalLedger,actionable?:ActionLedger,negotiated?:NegotiatedLedger}} DesignerLedger */
/** @typedef {{version:1,enabled:Stamp,paused:boolean,lastOfferTick:number,epochs:Record<StoryKind,Epoch>,records:StoryRecord[],designer?:DesignerLedger}} StoryLedger */
/** @typedef {{candidateId:string,template:StoryKind|'contention'|'cooperation'|'event-news'|'reconciliation'|'faction-mediation'|'negotiation',locationId:string,areaId:string|null,npcIds:string[],description:string,defaultFraming:string}} StoryCandidate */
/** @typedef {{campaignId:string,branchId:string,revision:number,eventHeadHash:string,candidateId:string,template:StoryCandidate['template'],framing:string}} DesignerProposal */
/** @typedef {{kind:'PROCEDURAL_STORY_ENABLE'|'STORY_CAUSAL_ENABLE'|'STORY_ACTIONABLE_ENABLE'|'STORY_NEGOTIATED_ENABLE',payload:Record<string,never>}|{kind:'PROCEDURAL_STORY_PAUSE',payload:{paused:boolean}}|{kind:'PROCEDURAL_STORY_ACCEPT'|'PROCEDURAL_STORY_DISMISS'|'PROCEDURAL_STORY_OBSERVE',payload:{storyId:string}}|{kind:'STORY_DESIGNER_MODE',payload:{manual:boolean}}|{kind:'STORY_DESIGNER_PUBLISH',payload:DesignerProposal}} StoryAction */
/** @typedef {import('./regional-market.js').MarketState & import('./game-modes.js').GameModeState & {proceduralStory?:StoryLedger,authoredEventRuntime?:import('./authored-event-runtime.js').AuthoredEventLedger}} StoryState */
/** @typedef {import('../core/event-contracts.js').GameCommand} Command */
/** @param {string} code @returns {never} */ function fail(code){throw Error(code);}
/** @param {StoryRecord|SocialStory|CausalStory|ActionStory|NegotiatedStory} r */ const open=r=>r.status==='offered'||r.status==='accepted';
/** @param {StoryState} s */ const supported=s=>!!s.regionalAgriculture&&!!s.worldExploration&&s.npcMemory?.version===2;
/** @param {StoryState} s */ const stamp=s=>({revision:s.revision+1,tick:s.logicalTick});
/** @param {StoryState} s */ const calm=s=>{const p=s.actors.pc_001;return !!p?.alive&&p.hp*2>p.maxHp&&(!p.maxQi||p.qi*4>p.maxQi)&&p.meridianIntegrity>=70&&!s.npcCombat?.active&&!s.sourceCombat?.bind&&!s.sourceStatuses?.burn&&!s.sourceStatuses?.frost&&!s.rpgProgression?.seclusion&&!hasActiveTrainingConflict(s)&&!abilityMovementBlocked(s,'pc_001');};
/** @param {StoryState} s */ const trial=s=>s.questResolution?.records.find(r=>r.questId===BLIGHT_QUEST)?.trial;
/** @param {StoryState} s */ const farmerHere=s=>s.actors.pc_001?.locationId===BLIGHT_LOCATION&&s.actors.pc_001?.areaId===BLIGHT_AREA&&localScheduledNPCs(s,{limit:32}).some(n=>n.name===BLIGHT_FARMER)&&!!s.npcMemory?.contacts?.[BLIGHT_FARMER]?.visits;
/** @param {Epoch} a @param {Epoch} b */ const newer=(a,b)=>a.a>=b.a&&a.b>=b.b&&(a.a>b.a||a.b>b.b);
/** @param {StoryState} s @param {StoryKind} kind */
function maxEpoch(s,kind){const m=s.regionalMarket;return kind==='freight'?{a:m?.diverted??0,b:0}:kind==='sale'?{a:m?.farmBought??0,b:m?.bought??0}:{a:1,b:0};}
/** No remote capacity, treasury or hidden NPC state consulted for an offer.
 * @param {StoryState} s @param {StoryKind} kind */
function signal(s,kind){const market=regionalMarketView(s),l=market.local,food=regionalAgricultureView(s).local;
 if(kind==='freight'&&l?.kind==='farm'&&l.contact&&!market.paused&&!l.shipmentBusy&&l.stock>0)return {epoch:maxEpoch(s,kind),quantity:l.stock};
 if(kind==='sale'&&l?.kind==='market'&&l.contact&&!market.paused&&market.cargo>0)return {epoch:maxEpoch(s,kind),quantity:market.cargo};
 if(kind==='blight'&&s.triggerQuests?.records.some(r=>r.questId===BLIGHT_QUEST&&['offered','accepted','prepared'].includes(r.status))&&!s.regionalAgriculture?.paused&&food?.region==='Everspring Basin'&&food.stock*4<=food.capacity&&!food.adopted&&!trial(s)?.verified&&farmerHere(s))return {epoch:maxEpoch(s,kind),quantity:food.stock};
 return null;
}
/** @param {StoryState} s @param {StoryRecord} r */
function canObserve(s,r){if(r.status!=='accepted'||!r.step||!calm(s))return false;
 if(r.kind==='freight'){const l=regionalMarketView(s).local;return l?.kind==='market'&&l.contact&&s.logicalTick>=r.step.dueTick&&(s.regionalMarket?.arrived??0)>=r.step.counter;}
 if(r.kind==='blight'){const a=s.regionalAgriculture?.adoption;return farmerHere(s)&&!!a&&a.receipt.revision===r.step.counter&&Math.floor((s.regionalAgriculture?.activeTicks??0)/FOOD_CYCLE)>Math.ceil(a.activeTick/FOOD_CYCLE);}
 return false;
}
/** @param {StoryRecord|SocialStory|CausalStory|ActionStory|NegotiatedStory} r @param {number} tick */ const expired=(r,tick)=>tick-(r.accepted?.tick??r.created.tick)>=(r.accepted?ARC_TICKS:OFFER_TICKS);
/** Only human-facing framing. Never include this text in narrator/GM context.
 * Reject markup, macro/control delimiters, newlines and invisible controls.
 * @param {unknown} value @returns {value is string} */
export function validStoryFraming(value){return typeof value==='string'&&value.length>=1&&value.length<=240&&value===value.trim()&&/^[\p{L}\p{M}\p{N} .,!?;:'’“”()–—-]+$/u.test(value);}
/** @param {StoryState} s */
function socialReceipts(s){return s.npcCombat?.goals?.intelligence?.awareness?.contentions??[];}
/** @param {StoryState} s @param {number} index */
function localSocialReceipt(s,index){const r=socialReceipts(s)[index-1],p=s.actors.pc_001;return r?.observed&&p?.alive&&[r.workerId,r.holderId].every(id=>s.actors[id]?.alive&&sameCombatArea(p,s.actors[id]))?r:null;}
/** @param {StoryState} s */
function designerAvailable(s){const x=s.proceduralStory;return !!x?.designer?.manual&&!x.paused&&!x.records.some(open)&&!x.designer.social.some(open)&&!x.designer.causal?.records.some(open)&&!x.designer.actionable?.records.some(open)&&!x.designer.negotiated?.records.some(open)&&calm(s)&&s.gameMode?.name!=='☕ Lotus Hearth'&&s.logicalTick-x.lastOfferTick>=STORY_INTERVAL;}
/** @param {StoryState} s */
function tradeReceipts(s){return s.npcCombat?.activity?.market?.receipts??[];}
/** Historical proof, not a live friendship or grievance. @param {StoryState} s @param {Extract<CausalEvidence,{kind:'trade'}>} e */
function tradeEvidence(s,e){const parent=s.proceduralStory?.designer?.social.find(r=>r.id===e.parentId&&r.status==='completed'&&r.closed?.revision===e.parentClosedRevision),quota=parent&&socialReceipts(s)[parent.receiptIndex-1],trade=tradeReceipts(s)[e.receiptIndex-1];
 if(!parent?.closed||!quota?.observed||!trade?.observed||trade.tick<=parent.closed.tick||!((trade.buyer===quota.workerId&&trade.seller===quota.holderId)||(trade.seller===quota.workerId&&trade.buyer===quota.holderId)))return null;
 return {parent,quota,trade};}
/** Only previously read or witnessed authored openings. @param {StoryState} s @param {Extract<CausalEvidence,{kind:'news'}>} e */
function newsEvidence(s,e){const r=s.authoredEventRuntime?.openings.find(r=>r.id===e.eventId),d=AUTHORED_EVENT_CATALOG.find(d=>d.id===e.eventId);if(!r||!d)return null;
 if(e.source==='eyewitness'&&r.status==='observed'&&r.closedRevision===e.sourceRevision&&r.closedTick!==null)return {title:d.title,locationId:d.location,areaId:d.area,tick:r.closedTick,origin:d.location,via:d.location};
 if(e.source==='source-check'){const q=s.authoredEventRuntime?.investigation?.checks.find(q=>q.eventId===e.eventId&&q.revision===e.sourceRevision);if(q&&r.news.some(n=>n.revision===q.reportRevision))return {title:d.title,locationId:d.location,areaId:d.area,tick:q.tick,origin:d.location,via:d.location};}
 if(e.source==='report'){const n=r.news.find(n=>n.revision===e.sourceRevision);if(n)return {title:d.title,locationId:n.location,areaId:null,tick:n.tick,origin:d.location,via:n.via};}return null;}
/** @param {StoryState} s @param {Extract<CausalEvidence,{kind:'news'}>} e */
function newsParent(s,e){const root=s.proceduralStory?.designer?.causal?.records.find(r=>r.id===e.parentId&&r.status==='completed'&&r.closed?.revision===e.parentClosedRevision);if(!root?.closed||root.evidence.kind!=='news'||root.evidence.parentId!==null||root.evidence.eventId!==e.eventId||root.closed.revision>=e.sourceRevision)return null;
 if(e.source==='source-check'){const q=s.authoredEventRuntime?.investigation?.checks.find(q=>q.eventId===e.eventId&&q.revision===e.sourceRevision);if(root.evidence.source!=='report'||q?.reportRevision!==root.evidence.sourceRevision)return null;}
 const earlier=newsEvidence(s,root.evidence),later=newsEvidence(s,e);return earlier&&later&&earlier.locationId!==later.locationId&&later.tick>=root.closed.tick?root:null;}
/** @param {StoryState} s @param {CausalEvidence} e */
function causalLocal(s,e){const p=s.actors.pc_001;if(!p?.alive)return false;if(e.kind==='news'){const n=newsEvidence(s,e);return !!n&&p.locationId===n.locationId&&(n.areaId===null||p.areaId===n.areaId);}const t=tradeEvidence(s,e)?.trade;return !!t&&p.locationId===t.locationId&&(p.areaId??null)===t.areaId&&[t.buyer,t.seller].every(id=>s.actors[id]?.alive&&sameCombatArea(p,s.actors[id]));}
/** @param {CausalEvidence} e */
function causalId(e){return e.kind==='trade'?`cooperation:${e.parentClosedRevision}:${e.receiptIndex}`:`event-news:${e.sourceRevision}`;}
/** @param {StoryState} s @param {CausalEvidence} e */
function causalDetail(s,e){if(e.kind==='trade'){const t=tradeEvidence(s,e)?.trade;return t?`Act 2 after ${e.parentId}: witnessed funded ${t.itemId} exchange at t${t.tick}. ${t.buyer} bought from ${t.seller}. Same pair as the earlier quota observation; no claim that it caused the exchange. No reconciliation or friendship established.`:'Earlier exchange no longer retained.';}const n=newsEvidence(s,e);return n?`${e.parentId?'Act 2 after '+e.parentId+': ':''}${e.source==='source-check'?'Checked the same report at its source venue (provenance only, not independent testimony)':e.source==='report'?'Previously read report':'Firsthand opening observation'}: ${n.title}; source ${n.origin}, via ${n.via}, recorded in ${n.locationId} at t${n.tick}. No full event resolution or proof of additional rumors.`:'Earlier opening no longer retained.';}
/** Bounded fresh evidence, after activation; no reinterpretation of legacy history.
 * @param {StoryState} s @returns {CausalEvidence[]} */
function causalCandidates(s){const d=s.proceduralStory?.designer,c=d?.causal;if(!c)return [];
 /** @type {CausalEvidence[]} */const rows=[];const trades=tradeReceipts(s);
 for(const parent of [...(d?.social??[])].reverse()){if(parent.status!=='completed'||!parent.closed||parent.closed.revision<=Math.max(c.enabled.revision,c.lastParentRevision))continue;
  for(let i=trades.length;i>c.lastTradeIndex;i--){
   /** @type {CausalEvidence} */
   const e={kind:'trade',parentId:parent.id,parentClosedRevision:parent.closed.revision,receiptIndex:i};if(trades[i-1].tick<=parent.closed.tick)break;if(causalLocal(s,e)){rows.push(e);break;}}if(rows.length)break;
 }
 /** @type {CausalEvidence[]} */const news=[];
 for(const r of s.authoredEventRuntime?.openings??[]){if(r.status==='observed'&&r.closedRevision!==null)news.push({kind:'news',eventId:r.id,sourceRevision:r.closedRevision,source:'eyewitness',parentId:null,parentClosedRevision:null});for(const n of r.news)news.push({kind:'news',eventId:r.id,sourceRevision:n.revision,source:'report',parentId:null,parentClosedRevision:null});}
 for(const q of s.authoredEventRuntime?.investigation?.checks??[])news.push({kind:'news',eventId:q.eventId,sourceRevision:q.revision,source:'source-check',parentId:null,parentClosedRevision:null});
 for(const e of news.sort((a,b)=>(b.kind==='news'?b.sourceRevision:0)-(a.kind==='news'?a.sourceRevision:0))){if(e.kind==='news'&&e.sourceRevision>Math.max(c.enabled.revision,c.lastNewsRevision)&&causalLocal(s,e)){
  // A later, separately read report at another venue may continue a completed
  // root. Do not offer a child whose root would be evicted upon publication.
  for(const root of [...c.records].reverse()){if(root.status!=='completed'||!root.closed||root.closed.revision<=c.lastNewsParentRevision||root.evidence.kind!=='news'||root.evidence.parentId!==null||root.evidence.eventId!==e.eventId||c.records.length===STORY_CAP&&root===c.records[0])continue;
   const child={...e,parentId:root.id,parentClosedRevision:root.closed.revision};if(newsParent(s,child)){e.parentId=root.id;e.parentClosedRevision=root.closed.revision;break;}}
  if(e.source==='source-check'&&e.parentId===null)continue;
  rows.push(e);break;}}
 return rows;}
/** @param {StoryState} s @param {DesignerLedger} d */
function pruneCausal(s,d){if(d.causal)d.causal.records=d.causal.records.filter(r=>r.evidence.kind==='news'?(r.evidence.parentId===null||newsParent(s,r.evidence)):tradeEvidence(s,r.evidence));}
/** @param {StoryState} s @param {DesignerLedger} d @param {StoryCandidate} row @param {string} framing */
function publishCausal(s,d,row,framing){const c=d.causal,e=causalCandidates(s).find(e=>causalId(e)===row.candidateId);if(!c||!e)fail('STORY_CAUSAL_EVIDENCE_UNAVAILABLE');const at=stamp(s);if(e.kind==='trade'){c.lastParentRevision=e.parentClosedRevision;c.lastTradeIndex=e.receiptIndex;}else {c.lastNewsRevision=e.sourceRevision;if(e.parentClosedRevision!==null)c.lastNewsParentRevision=e.parentClosedRevision;}
 c.records.push({id:`story-${at.revision}`,evidence:e,created:at,accepted:null,closed:null,status:'offered',framing});if(c.records.length>STORY_CAP)c.records.shift();pruneCausal(s,d);}
/** @param {StoryState} s @param {DesignerLedger} d */
function assertCausal(s,d){const c=d.causal;if(c===undefined)return;const bad=()=>fail('STORY_CAUSAL_STATE_INVALID');
 /** @param {Stamp} a @param {number} minRev @param {number} minTick */const valid=(a,minRev,minTick)=>exact(a,['revision','tick'])&&int(a.revision,minRev,s.revision)&&int(a.tick,minTick,s.logicalTick);
 if(!exact(c,['enabled','lastParentRevision','lastTradeIndex','lastNewsRevision','lastNewsParentRevision','records'])||!valid(c.enabled,d.enabled.revision+1,d.enabled.tick)||!int(c.lastParentRevision,0,s.revision)||!int(c.lastTradeIndex,0,tradeReceipts(s).length)||!int(c.lastNewsRevision,0,s.revision)||!int(c.lastNewsParentRevision,0,s.revision)||!Array.isArray(c.records)||c.records.length>STORY_CAP||Boolean(c.lastParentRevision)!==Boolean(c.lastTradeIndex)||c.lastParentRevision!==0&&c.lastParentRevision<=c.enabled.revision||c.lastNewsRevision!==0&&c.lastNewsRevision<=c.enabled.revision||c.lastNewsParentRevision!==0&&(c.lastNewsParentRevision<=c.enabled.revision||c.lastNewsParentRevision>=c.lastNewsRevision))bad();
 let prev=c.enabled,lastParent=0,lastTrade=0,lastNews=0,lastNewsParent=0;
 for(const r of c.records){const e=r.evidence;if(!exact(r,['id','evidence','created','accepted','closed','status','framing'])||!valid(r.created,prev.revision+1,prev.tick)||r.id!==`story-${r.created.revision}`||!validStoryFraming(r.framing)||!['offered','accepted','completed','dismissed','expired'].includes(r.status))bad();
  if(e?.kind==='trade'){if(!exact(e,['kind','parentId','parentClosedRevision','receiptIndex'])||!int(e.parentClosedRevision,Math.max(c.enabled.revision,lastParent)+1,Math.min(c.lastParentRevision,r.created.revision-1))||!int(e.receiptIndex,lastTrade+1,c.lastTradeIndex))bad();const t=tradeEvidence(s,e);if(!t||t.trade.tick>r.created.tick)bad();lastParent=e.parentClosedRevision;lastTrade=e.receiptIndex;}
  else if(e?.kind==='news'){if(!exact(e,['kind','eventId','sourceRevision','source','parentId','parentClosedRevision'])||!['report','eyewitness','source-check'].includes(e.source)||!int(e.sourceRevision,Math.max(c.enabled.revision,lastNews)+1,Math.min(c.lastNewsRevision,r.created.revision-1)))bad();const n=newsEvidence(s,e);if(!n||n.tick>r.created.tick)bad();lastNews=e.sourceRevision;if(e.parentId===null){if(e.parentClosedRevision!==null||e.source==='source-check')bad();}else{if(typeof e.parentId!=='string'||!int(e.parentClosedRevision,Math.max(c.enabled.revision,lastNewsParent)+1,Math.min(c.lastNewsParentRevision,e.sourceRevision-1))||!newsParent(s,e))bad();lastNewsParent=/** @type {number} */(e.parentClosedRevision);}}else bad();
  if(r.accepted!==null&&(!valid(r.accepted,r.created.revision+1,r.created.tick)||expired({...r,accepted:null},r.accepted.tick)))bad();
  if((r.status==='accepted'||r.status==='completed')&&!r.accepted||r.status==='offered'&&r.accepted)bad();
  if(open(r)){if(r!==c.records.at(-1)||r.closed!==null||expired(r,s.logicalTick))bad();prev=r.created;}
  else{const close=r.closed;if(!close||!valid(close,(r.accepted??r.created).revision+1,(r.accepted??r.created).tick)||(r.status==='expired'?!expired(r,close.tick):expired(r,close.tick)))bad();prev=/** @type {Stamp} */(close);}
 }
 if(c.enabled.revision===s.revision&&(c.records.length||c.lastParentRevision||c.lastTradeIndex||c.lastNewsRevision||c.lastNewsParentRevision))bad();
}
/** @typedef {import('../core/kernel.js').KernelState} KernelState */
/** Current source receipt; no inference from trade or quota contention.
 * @param {StoryState} s @param {'reconcile'|'mediate'} kind @param {string} id @returns {ActionEvidence|null} */
function actionEvidence(s,kind,id){const l=s.npcCombat,x=l?.social;if(!l||!x||!Object.hasOwn(l.bindings,id))return null;
 if(kind==='reconcile'){const hostile=l.tactics?.memory[id]?.hostile??0,apology=x.apologies[id]?.count??0,rev=Math.max(x.lastHostile[id]?.revision??0,x.apologies[id]?.revision??0);return hostile>apology&&rev?{kind,npcId:id,sourceRevision:rev,hostileCount:hostile,apologyCount:apology}:null;}
 const r=x.reports[id];return r&&r.mediatedRevision===null?{kind,npcId:id,sourceRevision:r.revision,witnessId:r.witnessId}:null;
}
/** @param {ActionEvidence} e */const actionId=e=>`sa:${e.kind==='reconcile'?'r':'m'}:${e.sourceRevision}:${e.npcId}`;
/** @param {ActionEvidence} e */const actionTemplate=e=>e.kind==='reconcile'?'reconciliation':'faction-mediation';
/** @param {ActionEvidence} e */const actionTitle=e=>e.kind==='reconcile'?'A grievance to mend':'A chapter conflict to mediate';
/** @param {StoryState} s @param {ActionEvidence} e */
function actionCurrent(s,e){const now=actionEvidence(s,e.kind,e.npcId);return !!now&&now.sourceRevision===e.sourceRevision&&(e.kind==='mediate'?now.kind==='mediate'&&now.witnessId===e.witnessId:now.kind==='reconcile'&&now.hostileCount===e.hostileCount&&now.apologyCount===e.apologyCount);}
/** @param {StoryState} s @param {ActionEvidence} e */
function actionReadiness(s,e){return actionCurrent(s,e)?socialObjectiveReadiness(/** @type {KernelState} */(s),e.kind,e.npcId):null;}
/** @param {StoryState} s @returns {ActionEvidence[]} */
function actionCandidates(s){const a=s.proceduralStory?.designer?.actionable,l=s.npcCombat?.social;if(!a||!l)return [];
 /** @type {ActionEvidence[]} */const out=[];
 for(const [kind,ids] of /** @type {const} */([['reconcile',Object.keys(s.npcCombat?.tactics?.memory??{})],['mediate',Object.keys(l.reports)]])){for(const id of ids){const e=actionEvidence(s,kind,id);if(e&&e.sourceRevision>Math.max(a.enabled.revision,a.lastSourceRevision)&&actionReadiness(s,e))out.push(e);}}
 return out.sort((a,b)=>b.sourceRevision-a.sourceRevision).slice(0,2);
}
/** Display names from the public authored catalog only; custom descriptions
 * remain creator-controlled, not facts injected into model context.
 * @param {string} id */
const actionName=id=>Object.hasOwn(PUBLIC_NPC_COMBAT,id)?PUBLIC_NPC_COMBAT[id][0]:id;
/** A second act is justified by the exact apology receipt from a completed
 * root, and only while the remaining grievance is unchanged. No inference
 * from unrelated peer competition or news. @param {ActionEvidence} e @param {ActionStory} parent */
function actionFollows(e,parent){return e.kind==='reconcile'&&parent.evidence.kind==='reconcile'&&parent.parentId===null&&parent.status==='completed'&&parent.closed?.revision===e.sourceRevision&&e.npcId===parent.evidence.npcId&&e.hostileCount===parent.evidence.hostileCount&&e.apologyCount===parent.evidence.apologyCount+1;}
/** @param {StoryState} s @param {ActionEvidence} e */
function actionParent(s,e){const a=s.proceduralStory?.designer?.actionable;if(!a)return null;return a.records.find(r=>actionFollows(e,r)&&!(a.records.length===STORY_CAP&&r===a.records[0]))?.id??null;}
/** @param {ActionEvidence} e */
function actionDescription(e){return e.kind==='reconcile'?`Recorded direct grievance involving ${actionName(e.npcId)}; ${e.hostileCount-e.apologyCount} unresolved at offer. Existing reconciliation can consume one grievance, not erase combat history.`:`Recorded faction conflict concerning ${actionName(e.npcId)}; local report witness ${actionName(e.witnessId)}. Existing mediation requires delay and trust. No new faction-wide effect or reward.`;}
/** @param {StoryState} s @param {DesignerLedger} d @param {StoryCandidate} row @param {string} framing */
function publishAction(s,d,row,framing){const a=d.actionable,e=actionCandidates(s).find(e=>actionId(e)===row.candidateId);if(!a||!e)fail('STORY_ACTIONABLE_EVIDENCE_UNAVAILABLE');const at=stamp(s);a.lastSourceRevision=e.sourceRevision;a.records.push({id:`story-${at.revision}`,evidence:e,created:at,accepted:null,closed:null,status:'offered',framing,parentId:actionParent(s,e)});if(a.records.length>STORY_CAP)a.records.shift();a.records=a.records.filter(r=>r.parentId===null||a.records.some(p=>p.id===r.parentId&&actionFollows(r.evidence,p)));}
/** Validate historical receipts against monotonic underlying ledgers. Exact
 * transitions are additionally reconstructed by semantic replay.
 * @param {StoryState} s @param {DesignerLedger} d */
function assertActionable(s,d){const a=d.actionable;if(a===undefined)return;const bad=()=>fail('STORY_ACTIONABLE_STATE_INVALID'),l=s.npcCombat,x=l?.social;
 /** @param {Stamp} v @param {number} minRev @param {number} minTick */const valid=(v,minRev,minTick)=>exact(v,['revision','tick'])&&int(v.revision,minRev,s.revision)&&int(v.tick,minTick,s.logicalTick);
 if(!x||!l)fail('STORY_ACTIONABLE_STATE_INVALID');
 if(!d.causal||!exact(a,['enabled','lastSourceRevision','records'])||!valid(a.enabled,d.causal.enabled.revision+1,d.causal.enabled.tick)||a.enabled.revision<=x.enabledRevision||!int(a.lastSourceRevision,0,s.revision)||!Array.isArray(a.records)||a.records.length>STORY_CAP)bad();
 let prev=a.enabled,source=a.enabled.revision;
 for(const r of a.records){const e=r.evidence;if(!exact(r,['id','evidence','created','accepted','closed','status','framing','parentId'])||!valid(r.created,prev.revision+1,prev.tick)||r.id!==`story-${r.created.revision}`||!validStoryFraming(r.framing)||!['offered','accepted','completed','dismissed','expired','interrupted'].includes(r.status)||!e||typeof e.npcId!=='string'||!Object.hasOwn(l.bindings,e.npcId)||!int(e.sourceRevision,source+1,Math.min(a.lastSourceRevision,r.created.revision-1)))bad();
  if(r.parentId!==null&&(typeof r.parentId!=='string'||!a.records.some(p=>p.id===r.parentId&&p.created.revision<r.created.revision&&actionFollows(e,p))))bad();
  const id=e.npcId,ap=x.apologies[id],h=l.tactics?.memory[id]?.hostile??0;
  if(e.kind==='reconcile'){if(!exact(e,['kind','npcId','sourceRevision','hostileCount','apologyCount'])||!int(e.hostileCount,1,h)||!int(e.apologyCount,0,Math.min(e.hostileCount-1,ap?.count??0))||e.sourceRevision>Math.max(x.lastHostile[id]?.revision??0,ap?.revision??0))bad();}
  else if(e.kind==='mediate'){const report=x.reports[id];if(!exact(e,['kind','npcId','sourceRevision','witnessId'])||!report||e.sourceRevision!==report.revision||e.witnessId!==report.witnessId)bad();}else bad();
  if(r.accepted!==null&&(!valid(r.accepted,r.created.revision+1,r.created.tick)||expired({...r,accepted:null},r.accepted.tick)))bad();
  if((r.status==='accepted'||r.status==='completed')&&!r.accepted||r.status==='offered'&&r.accepted)bad();
  if(open(r)){if(r!==a.records.at(-1)||r.closed!==null||expired(r,s.logicalTick)||!actionCurrent(s,e))bad();prev=r.created;}
  else{const close=r.closed;if(!close)fail('STORY_ACTIONABLE_STATE_INVALID');if(!valid(close,(r.accepted??r.created).revision+1,(r.accepted??r.created).tick)||(r.status==='expired'?!expired(r,close.tick):expired(r,close.tick)))bad();
   if(r.status==='completed'){if(e.kind==='reconcile'){if(!ap||ap.count<=e.apologyCount||ap.revision<close.revision||ap.count===e.apologyCount+1&&(ap.revision!==close.revision||ap.tick!==close.tick))bad();}else{const report=x.reports[id];if(report.mediatedRevision!==close.revision||report.mediatedAt!==close.tick)bad();}}
   if(r.status==='interrupted'&&actionCurrent(s,e))bad();prev=/** @type {Stamp} */(close);}
  source=e.sourceRevision;
 }
 if(a.lastSourceRevision!==(a.records.length?source:0)||a.enabled.revision===s.revision&&a.records.length)bad();
}
/** A reviewed story binds the exact pending player proposal, not a promise to
 * trade. Refusal is a recorded outcome; a second act requires a new proposal.
 * @param {StoryState} s */
function agreements(s){return s.npcCombat?.activity?.market?.agreements;}
/** @param {StoryState} s @param {AgreementEvidence} e */
function agreementSource(s,e){return agreements(s)?.records.find(r=>r.id===e.id);}
/** @param {StoryState} s @param {AgreementEvidence} e */
function negotiationLocal(s,e){const p=s.actors.pc_001;return !!p?.alive&&p.locationId===e.locationId&&(p.areaId??null)===e.areaId&&[e.buyer,e.seller].every(id=>s.actors[id]?.alive&&sameCombatArea(p,s.actors[id]));}
/** @param {StoryState} s @param {AgreementEvidence} e */
function negotiationReady(s,e){if(!negotiationLocal(s,e)||s.logicalTick-e.tick>=NPC_AGREEMENT_LIFETIME||agreementSource(s,e)?.status!=='offered')return false;const p=peerAgreementsView(/** @type {KernelState} */(s)).participants;return p.some(r=>r.id===e.buyer)&&p.some(r=>r.id===e.seller);}
/** @param {AgreementEvidence} e @param {NegotiatedStory} p */
function negotiationFollows(e,p){return p.parentId===null&&p.status==='completed'&&p.outcome?.status==='refused'&&!!p.closed&&p.closed.revision<e.revision&&p.evidence.buyer===e.buyer&&p.evidence.seller===e.seller&&p.evidence.itemId===e.itemId;}
/** @param {StoryState} s @param {AgreementEvidence} e */
function negotiationParent(s,e){const n=s.proceduralStory?.designer?.negotiated;if(!n)return null;return [...n.records].reverse().find(p=>negotiationFollows(e,p)&&!n.records.some(r=>r.parentId===p.id)&&!(n.records.length===STORY_CAP&&p===n.records[0]))?.id??null;}
/** @param {StoryState} s */
function negotiationCandidate(s){const n=s.proceduralStory?.designer?.negotiated,r=agreements(s)?.records.at(-1);if(!n||!r||r.status!=='offered'||r.revision<=Math.max(n.enabled.revision,n.lastProposalRevision)||!negotiationReady(s,r))return null;
 const {status,closed,...e}=r;return {e,parentId:negotiationParent(s,e)};}
/** @param {AgreementEvidence} e */
function negotiationDetail(e){return `Player proposed one owned ${e.itemId} exchange: ${e.buyer} buying from ${e.seller}. Both NPCs may refuse; no trade, relationship or reward implied until actual resolution.`;}
/** @param {StoryState} s @param {DesignerLedger} d @param {StoryCandidate} row @param {string} framing */
function publishNegotiation(s,d,row,framing){const n=d.negotiated,c=negotiationCandidate(s);if(!n||!c||row.candidateId!==`negotiation:${c.e.revision}`)fail('STORY_NEGOTIATED_EVIDENCE_UNAVAILABLE');const at=stamp(s);n.lastProposalRevision=c.e.revision;n.records.push({id:`story-${at.revision}`,evidence:c.e,parentId:c.parentId,created:at,accepted:null,closed:null,status:'offered',framing,outcome:null});if(n.records.length>STORY_CAP)n.records.shift();n.records=n.records.filter(r=>r.parentId===null||n.records.some(p=>p.id===r.parentId&&negotiationFollows(r.evidence,p)));}
/** @param {StoryState} s @param {DesignerLedger} d */
function assertNegotiated(s,d){const n=d.negotiated;if(n===undefined)return;const a=agreements(s),bad=()=>fail('STORY_NEGOTIATED_STATE_INVALID');
 /** @param {Stamp} v @param {number} minRev @param {number} minTick */const valid=(v,minRev,minTick)=>exact(v,['revision','tick'])&&int(v.revision,minRev,s.revision)&&int(v.tick,minTick,s.logicalTick);
 if(!a||!exact(n,['enabled','lastProposalRevision','records'])||!valid(n.enabled,Math.max(d.enabled.revision,a.enabledRevision)+1,d.enabled.tick)||!int(n.lastProposalRevision,0,s.revision)||!Array.isArray(n.records)||n.records.length>STORY_CAP)bad();
 let previous=n.enabled,source=n.enabled.revision;const parents=new Set();
 for(const r of n.records){const e=r.evidence;
  if(!exact(r,['id','evidence','created','accepted','closed','status','framing','parentId','outcome'])||!valid(r.created,previous.revision+1,previous.tick)||r.id!==`story-${r.created.revision}`||!validStoryFraming(r.framing)||!['offered','accepted','completed','dismissed','expired','interrupted'].includes(r.status)||!exact(e,['id','buyer','seller','itemId','locationId','areaId','revision','tick'])||e.id!==`agreement-${e.revision}`||!int(e.revision,source+1,Math.min(n.lastProposalRevision,r.created.revision-1))||!int(e.tick,n.enabled.tick,r.created.tick)||r.created.tick-e.tick>=NPC_AGREEMENT_LIFETIME||typeof e.buyer!=='string'||typeof e.seller!=='string'||e.buyer===e.seller||![e.buyer,e.seller].every(id=>Object.hasOwn(s.npcCombat?.activity?.records??{},id))||!npcTradePill(e.itemId)||typeof e.locationId!=='string'||!e.locationId||!(e.areaId===null||typeof e.areaId==='string'&&e.areaId.length>0))bad();
  const original=agreementSource(s,e),archive=a?.archive;
  if(original){if(!Object.keys(e).every(key=>original[/** @type {keyof AgreementEvidence} */(key)]===e[/** @type {keyof AgreementEvidence} */(key)]))bad();}else if(!archive||archive.throughRevision<e.revision)bad();
  if(r.parentId!==null){if(typeof r.parentId!=='string'||parents.has(r.parentId)||!n.records.some(p=>p.id===r.parentId&&p.created.revision<r.created.revision&&negotiationFollows(e,p)))bad();parents.add(r.parentId);}
  if(r.accepted!==null&&(!valid(r.accepted,r.created.revision+1,r.created.tick)||expired({...r,accepted:null},r.accepted.tick)||r.accepted.tick-e.tick>=NPC_AGREEMENT_LIFETIME))bad();
  if((r.status==='accepted'||r.status==='completed')&&!r.accepted||r.status==='offered'&&r.accepted)bad();
  if(open(r)){if(r!==n.records.at(-1)||r.closed!==null||r.outcome!==null||original?.status!=='offered'||expired(r,s.logicalTick))bad();previous=r.created;}
  else {const close=r.closed;if(!close)fail('STORY_NEGOTIATED_STATE_INVALID');if(!valid(close,(r.accepted??r.created).revision+1,(r.accepted??r.created).tick)||(r.status==='expired'?!expired(r,close.tick):expired(r,close.tick)))bad();previous=close;
   const o=r.outcome;if(r.status==='completed'||r.status==='interrupted'){if(!o||!exact(o,['revision','tick','reason','status'])||o.revision!==close.revision||o.tick!==close.tick||!['completed','refused','interrupted','cancelled'].includes(o.status)||!(o.status==='completed'?o.reason==='accepted':o.status==='refused'?['unsafe','buyer-no-demand','buyer-stocked','buyer-funds','seller-reserve','custody-limit'].includes(o.reason):o.status==='interrupted'?o.reason==='interrupted':o.reason==='cancelled')||(o.status==='completed'||o.status==='refused')&&o.tick-e.tick>=NPC_AGREEMENT_LIFETIME)bad();
    if(o){if(original){if(original.status!==o.status||original.closed?.revision!==o.revision||original.closed.tick!==o.tick||original.closed.reason!==o.reason)bad();}else if(!archive||archive.throughRevision<o.revision||archive.counts[o.status]<1||o.status==='completed'&&!archive.trades.some(t=>t.buyer===e.buyer&&t.seller===e.seller&&t.itemId===e.itemId))bad();
     if(r.status==='completed'&&(!r.accepted||!['completed','refused'].includes(o.status))||r.status==='interrupted'&&r.accepted&&['completed','refused'].includes(o.status))bad();}
   }else if(o!==null)bad();
  }
  source=e.revision;
 }
 if(n.lastProposalRevision!==(n.records.length?source:0)||n.enabled.revision===s.revision&&n.records.length)bad();
}
/** Detached, bounded, local evidence. No remote stocks, hiddenInfo, or arbitrary state.
 * @param {StoryState} s @returns {StoryCandidate[]} */
export function storyDesignerCandidates(s){if(!designerAvailable(s))return [];
 const x=/** @type {StoryLedger} */(s.proceduralStory),p=s.actors.pc_001;
 /** @type {StoryCandidate[]} */const rows=[];
 const negotiation=negotiationCandidate(s);if(negotiation){const {e,parentId}=negotiation;rows.push({candidateId:`negotiation:${e.revision}`,template:'negotiation',locationId:p.locationId,areaId:p.areaId??null,npcIds:[e.buyer,e.seller],description:(parentId?'Act 2 after '+parentId+': ':'')+negotiationDetail(e),defaultFraming:parentId?'A bargain reconsidered':'Will they agree?'});}
 for(const e of actionCandidates(s))rows.push({candidateId:actionId(e),template:actionTemplate(e),locationId:p.locationId,areaId:p.areaId??null,npcIds:e.kind==='mediate'?[e.witnessId]:[e.npcId],description:(actionParent(s,e)?'Act 2 after '+actionParent(s,e)+': ':'')+actionDescription(e),defaultFraming:actionParent(s,e)?'Mending the remaining grievance':actionTitle(e)});
 for(const e of causalCandidates(s)){const t=e.kind==='trade'?tradeEvidence(s,e)?.trade:null;rows.push({candidateId:causalId(e),template:e.kind==='trade'?'cooperation':'event-news',locationId:p.locationId,areaId:p.areaId??null,npcIds:t?[t.buyer,t.seller]:[],description:causalDetail(s,e),defaultFraming:e.kind==='trade'?'A bargain after the harvest':e.source==='source-check'?'Tracing the report to its source':e.parentId?'Following the report':'A report worth remembering'});}
 for(const kind of /** @type {StoryKind[]} */(['blight','sale','freight'])){const e=signal(s,kind);if(!e||!newer(e.epoch,x.epochs[kind]))continue;
  rows.push({candidateId:`${kind}:${e.epoch.a}:${e.epoch.b}`,template:kind,locationId:p.locationId,areaId:p.areaId??null,npcIds:[kind==='freight'?FARMER:kind==='sale'?MERCHANT:BLIGHT_FARMER],description:kind==='freight'?`Observed ${e.quantity} freight lots at the farm.`:kind==='sale'?`Player owns ${e.quantity} cargo lots at the market.`:`Local food reserve ${e.quantity} abstract units. Existing blight quest available.`,defaultFraming:STORY_TEMPLATES[kind].title});
 }
 const receipts=socialReceipts(s),minimum=x.designer?.lastSocialIndex??0;
 // Bounded by NPC awareness's append-only 512 receipt cap; select at most 4.
 for(let i=receipts.length;i>minimum&&rows.length<7;i--){const r=localSocialReceipt(s,i);if(!r)continue;
  rows.push({candidateId:`contention:${i}`,template:'contention',locationId:p.locationId,areaId:p.areaId??null,npcIds:[r.workerId,r.holderId],description:`Witnessed same-tick quota contention at tick ${r.tick}. A worker missed a quota while another harvested. No malicious intent or hostility established.`,defaultFraming:'A shared herb plot'});if(rows.filter(q=>q.template==='contention').length>=4)break;
 }
 return rows.slice(0,7);
}
/** @param {StoryState} s @param {string} candidateId @param {string} framing @returns {DesignerProposal} */
export function makeDesignerProposal(s,candidateId,framing){const row=storyDesignerCandidates(s).find(r=>r.candidateId===candidateId);if(!row||!validStoryFraming(framing))fail('STORY_DESIGNER_PROPOSAL_INVALID');return {campaignId:s.campaignId,branchId:s.branchId,revision:s.revision,eventHeadHash:s.eventHeadHash,candidateId,template:row.template,framing};}
/** @param {StoryState} s @param {unknown} value @returns {StoryCandidate} */
export function validateDesignerProposal(s,value){if(!exact(value,['campaignId','branchId','revision','eventHeadHash','candidateId','template','framing']))fail('STORY_DESIGNER_SCHEMA_INVALID');
 const v=/** @type {DesignerProposal} */(value);if(v.campaignId!==s.campaignId||v.branchId!==s.branchId||v.revision!==s.revision||v.eventHeadHash!==s.eventHeadHash)fail('STORY_DESIGNER_STALE');
 if(!validStoryFraming(v.framing)||typeof v.candidateId!=='string'||v.candidateId.length>80)fail('STORY_DESIGNER_PROPOSAL_INVALID');
 const row=storyDesignerCandidates(s).find(r=>r.candidateId===v.candidateId&&r.template===v.template);if(!row)fail('STORY_DESIGNER_EVIDENCE_UNAVAILABLE');return row;
}
/** @param {StoryState} s @param {StoryLedger} x @param {StoryKind} kind @param {NonNullable<ReturnType<typeof signal>>} evidence @param {string=} framing */
function addEconomicOffer(s,x,kind,evidence,framing){const at=stamp(s);x.epochs[kind]={...evidence.epoch};x.lastOfferTick=s.logicalTick;x.records.push({id:`story-${at.revision}`,kind,...evidence,created:at,accepted:null,step:null,closed:null,outcome:null,status:'offered',...(framing!==undefined?{framing}:{})});if(x.records.length>STORY_CAP)x.records.shift();}
/** @param {StoryState} s @param {StoryLedger} x */
function assertDesigner(s,x){const d=x.designer;if(d===undefined)return;
 const bad=()=>fail('STORY_DESIGNER_STATE_INVALID');
 /** @param {Stamp} a @param {number} minRev @param {number} minTick */const valid=(a,minRev,minTick)=>exact(a,['revision','tick'])&&int(a.revision,minRev,s.revision)&&int(a.tick,minTick,s.logicalTick);
 if(!exact(d,['enabled','manual','lastSocialIndex','social',...(Object.hasOwn(d,'causal')?['causal']:[]),...(Object.hasOwn(d,'actionable')?['actionable']:[]),...(Object.hasOwn(d,'negotiated')?['negotiated']:[])])||!valid(d.enabled,x.enabled.revision+1,x.enabled.tick)||typeof d.manual!=='boolean'||!int(d.lastSocialIndex,0,socialReceipts(s).length)||!Array.isArray(d.social)||d.social.length>STORY_CAP)bad();
 let prev=d.enabled,idx=0;
 for(const r of d.social){const receipt=socialReceipts(s)[r?.receiptIndex-1];if(!exact(r,['id','receiptIndex','created','accepted','closed','status','framing'])||!int(r.receiptIndex,idx+1,d.lastSocialIndex)||!receipt?.observed||!valid(r.created,prev.revision+1,Math.max(prev.tick,receipt.tick))||r.id!==`story-${r.created.revision}`||!validStoryFraming(r.framing)||!['offered','accepted','completed','dismissed','expired'].includes(r.status))bad();
  if(r.accepted!==null&&(!valid(r.accepted,r.created.revision+1,r.created.tick)||r.accepted.tick-r.created.tick>=OFFER_TICKS))bad();
  if((r.status==='accepted'||r.status==='completed')&&!r.accepted||r.status==='offered'&&r.accepted)bad();
  if(open(r)){if(r!==d.social.at(-1)||r.closed!==null||expired(r,s.logicalTick))bad();prev=r.created;}else{const c=r.closed;if(!c||!valid(c,(r.accepted??r.created).revision+1,(r.accepted??r.created).tick)||(r.status==='expired'?!expired(r,c.tick):expired(r,c.tick)))bad();prev=/** @type {Stamp} */(c);}
  idx=r.receiptIndex;
 }
 if(idx!==d.lastSocialIndex||d.enabled.revision===s.revision&&(!d.manual||d.social.length))bad();
 assertCausal(s,d);assertActionable(s,d);assertNegotiated(s,d);
 // Retained histories share one pacing and concurrency contract.
 const merged=[...x.records,...d.social,...(d.causal?.records??[]),...(d.actionable?.records??[]),...(d.negotiated?.records??[])].sort((a,b)=>a.created.revision-b.created.revision);let last=x.enabled;
 for(const [i,r] of merged.entries()){if(r.created.revision<=last.revision||r.created.tick-last.tick<STORY_INTERVAL||i>0&&merged[i-1].closed===null||i>0&&r.created.revision<=(merged[i-1].closed?.revision??0))bad();last=r.created;}
 if(merged.filter(open).length>1||x.lastOfferTick!==last.tick)bad();
}
/** @param {StoryState} s */
export function assertProceduralStory(s){const x=s.proceduralStory;if(x===undefined)return;
 const bad=()=>fail('PROCEDURAL_STORY_STATE_INVALID');
 /** @param {Stamp} v @param {number} minRev @param {number} minTick */
 const valid=(v,minRev,minTick)=>exact(v,['revision','tick'])&&int(v.revision,minRev,s.revision)&&int(v.tick,minTick,s.logicalTick);
 /** @param {Epoch} e @param {Epoch} max */ const validEpoch=(e,max)=>exact(e,['a','b'])&&int(e.a,0,max.a)&&int(e.b,0,max.b);
 if(!supported(s)||!exact(x,['version','enabled','paused','lastOfferTick','epochs','records',...(Object.hasOwn(x,'designer')?['designer']:[])])||x.version!==1||!valid(x.enabled,1,0)||typeof x.paused!=='boolean'||!int(x.lastOfferTick,x.enabled.tick,s.logicalTick)||!exact(x.epochs,Object.keys(STORY_TEMPLATES))||!Array.isArray(x.records)||x.records.length>STORY_CAP)bad();
 for(const k of /** @type {StoryKind[]} */(Object.keys(STORY_TEMPLATES)))if(!validEpoch(x.epochs[k],maxEpoch(s,k)))bad();
 let prev=x.enabled,active=0,lastTick=x.enabled.tick;const seen={freight:{a:0,b:0},sale:{a:0,b:0},blight:{a:0,b:0}};
 for(const r of x.records){
  if(!exact(r,['id','kind','epoch','quantity','created','accepted','step','closed','outcome','status',...(Object.hasOwn(r,'framing')?['framing']:[])])||Object.hasOwn(r,'framing')&&(!validStoryFraming(r.framing)||!x.designer||r.created.revision<=x.designer.enabled.revision)||typeof r.kind!=='string'||!Object.hasOwn(STORY_TEMPLATES,r.kind)||!valid(r.created,prev.revision+1,prev.tick)||r.id!==`story-${r.created.revision}`||!validEpoch(r.epoch,x.epochs[r.kind])||!newer(r.epoch,seen[r.kind])||!int(r.quantity,r.kind==='blight'?0:1,r.kind==='freight'?12:r.kind==='sale'?24:20)||!['offered','accepted','completed','dismissed','expired'].includes(r.status))bad();
  if(r.created.tick-lastTick<STORY_INTERVAL)bad();seen[r.kind]=r.epoch;lastTick=r.created.tick;
  if(r.accepted!==null&&(!valid(r.accepted,r.created.revision+1,r.created.tick)||r.accepted.tick-r.created.tick>=OFFER_TICKS))bad();
  if((r.status==='accepted'||r.status==='completed')&&!r.accepted||r.status==='offered'&&(r.accepted||r.step))bad();
  if(r.step!==null){const t=r.step,a=r.accepted;if(!a||!exact(t,['revision','tick','quantity','counter','dueTick'])||!int(t.revision,a.revision+1,s.revision)||!int(t.tick,a.tick,s.logicalTick)||expired(r,t.tick)||!int(t.counter)||!int(t.dueTick)||!int(t.quantity,0,8))bad();
   if(r.kind==='freight'&&(!s.regionalMarket||!int(t.quantity,1,8)||t.dueTick-t.tick!==TRANSIT_TICKS||!int(t.counter,t.quantity,s.regionalMarket.dispatched)))bad();
   if(r.kind==='sale'&&(!s.regionalMarket||!int(t.quantity,1,8)||t.dueTick!==0||!int(t.counter,t.quantity,s.regionalMarket.returned)||r.status!=='completed'))bad();
   if(r.kind==='blight'&&(t.quantity!==0||t.dueTick!==0||t.counter!==t.revision||trial(s)?.verified?.revision!==t.revision||trial(s)?.verified?.tick!==t.tick))bad();
  }
  if(open(r)){if(r!==x.records.at(-1))bad();active++;if(r.closed!==null||expired(r,s.logicalTick))bad();prev=r.created;}
  else {const c=r.closed;if(!c||!valid(c,(r.accepted??r.created).revision+1,(r.accepted??r.created).tick)||r.step&&(c.revision<r.step.revision||c.tick<r.step.tick)|| (r.status==='expired'?!expired(r,c.tick):expired(r,c.tick)))bad();
   if(r.status==='completed'){if(!r.step||!c)bad();else if(r.kind==='sale'?(c.revision!==r.step.revision||c.tick!==r.step.tick):(c.revision<=r.step.revision||(r.kind==='freight'&&(c.tick<r.step.dueTick||(s.regionalMarket?.arrived??0)<r.step.counter))||(r.kind==='blight'&&(!s.regionalAgriculture?.adoption||s.regionalAgriculture.adoption.receipt.revision!==r.step.counter||Math.floor(s.regionalAgriculture.activeTicks/FOOD_CYCLE)<=Math.ceil(s.regionalAgriculture.adoption.activeTick/FOOD_CYCLE)))))bad();}
   prev=/** @type {Stamp} */(c);
  }
  if(r.status!=='completed'){if(r.outcome!==null)bad();}
  else {const o=r.outcome,t=r.step,c=r.closed;if(!o||!t||!c)bad();else if(r.kind==='freight'){
   if(o.kind!=='arrival'||!exact(o,['kind','quantity'])||o.quantity!==t.quantity)bad();
  }else if(r.kind==='sale'){
   if(o.kind!=='sale'||!exact(o,['kind','quantity','unitPrice','paid'])||o.quantity!==t.quantity||!int(o.unitPrice,2,4)||o.paid!==o.quantity*o.unitPrice||o.paid>(s.regionalMarket?.refunds??0))bad();
  }else {const a=s.regionalAgriculture;if(o.kind!=='harvest'||!a?.adoption||!exact(o,['kind','choice','activeTick','stock','yieldPerCycle'])||o.choice!==a.adoption.choice||!int(o.activeTick,0,Math.min(a.activeTicks,c.tick-a.enabled.tick))||Math.floor(o.activeTick/FOOD_CYCLE)<=Math.ceil(a.adoption.activeTick/FOOD_CYCLE))bad();
   else{const b=regionalFoodBalance({...a,activeTicks:o.activeTick},'Everspring Basin');if(o.stock!==b.stock||o.yieldPerCycle!==b.yieldPerCycle)bad();}
  }}
 }
 if(active>1||active&& !open(x.records[x.records.length-1])||(!x.designer&&x.lastOfferTick!==lastTick)||!x.records.length&&Object.values(x.epochs).some(e=>e.a||e.b))bad();
 for(const k of /** @type {StoryKind[]} */(Object.keys(STORY_TEMPLATES)))if(seen[k].a||seen[k].b){if(newer(x.epochs[k],seen[k]))bad();}
 if(x.enabled.revision===s.revision&&(x.records.length||x.paused||x.designer||Object.values(x.epochs).some(e=>e.a||e.b)))bad();
 assertDesigner(s,x);
}
/** @param {StoryState} s @param {Command} c */
export function previewProceduralStory(s,c){
 if(!STORY_KINDS.includes(c.kind)||c.actorId!=='pc_001'||c.origin!=='manual-ui'||Object.hasOwn(c,'gmSchema'))fail('PROCEDURAL_STORY_PLAYER_REQUIRED');
 if(!supported(s))fail('PROCEDURAL_STORY_PREREQUISITES');
 if(!calm(s))fail('PROCEDURAL_STORY_SCENE_BUSY');
 const x=s.proceduralStory,p=c.payload;
 if(c.kind==='PROCEDURAL_STORY_ENABLE'){if(x||!exact(p,[]))fail('PROCEDURAL_STORY_ENABLE_INVALID');return;}
 if(!x)fail('PROCEDURAL_STORY_DISABLED');
 if(c.kind==='STORY_NEGOTIATED_ENABLE'){if(!exact(p,[])||!x.designer?.manual||x.designer.negotiated||!agreements(s)||x.records.some(open)||x.designer.social.some(open)||x.designer.causal?.records.some(open)||x.designer.actionable?.records.some(open))fail('STORY_NEGOTIATED_ENABLE_INVALID');return;}
 if(c.kind==='STORY_ACTIONABLE_ENABLE'){if(!exact(p,[])||!x.designer?.manual||!x.designer.causal||x.designer.actionable||!s.npcCombat?.social||x.records.some(open)||x.designer.social.some(open)||x.designer.causal.records.some(open)||x.designer.negotiated?.records.some(open))fail('STORY_ACTIONABLE_ENABLE_INVALID');return;}
 if(c.kind==='STORY_CAUSAL_ENABLE'){if(!exact(p,[])||!x.designer?.manual||x.designer.causal||x.records.some(open)||x.designer.social.some(open)||x.designer.negotiated?.records.some(open))fail('STORY_CAUSAL_ENABLE_INVALID');return;}
 if(c.kind==='STORY_DESIGNER_MODE'){if(!exact(p,['manual'])||typeof p.manual!=='boolean'||(!x.designer&&!p.manual)||x.designer?.manual===p.manual)fail('STORY_DESIGNER_MODE_INVALID');return;}
 if(c.kind==='STORY_DESIGNER_PUBLISH'){validateDesignerProposal(s,p);return;}
 if(c.kind==='PROCEDURAL_STORY_PAUSE'){if(!exact(p,['paused'])||typeof p.paused!=='boolean'||x.paused===p.paused)fail('PROCEDURAL_STORY_PAUSE_INVALID');return;}
 if(!exact(p,['storyId'])||typeof p.storyId!=='string')fail('PROCEDURAL_STORY_PAYLOAD_INVALID');
 const negotiation=x.designer?.negotiated?.records.find(r=>r.id===p.storyId&&open(r));
 if(negotiation){if(c.kind==='PROCEDURAL_STORY_ACCEPT'&&(x.paused||negotiation.status!=='offered'||s.gameMode?.name==='☕ Lotus Hearth'||!negotiationReady(s,negotiation.evidence)))fail('PROCEDURAL_STORY_NOT_AVAILABLE');if(c.kind==='PROCEDURAL_STORY_OBSERVE')fail('STORY_ACTIONABLE_REAL_ACTION_REQUIRED');return;}
 const task=x.designer?.actionable?.records.find(r=>r.id===p.storyId&&open(r));
 if(task){if(c.kind==='PROCEDURAL_STORY_ACCEPT'&&(x.paused||task.status!=='offered'||s.gameMode?.name==='☕ Lotus Hearth'||!actionReadiness(s,task.evidence)))fail('PROCEDURAL_STORY_NOT_AVAILABLE');if(c.kind==='PROCEDURAL_STORY_OBSERVE')fail('STORY_ACTIONABLE_REAL_ACTION_REQUIRED');return;}
 const causal=x.designer?.causal?.records.find(r=>r.id===p.storyId&&open(r));
 if(causal){if(c.kind==='PROCEDURAL_STORY_ACCEPT'&&(x.paused||causal.status!=='offered'||s.gameMode?.name==='☕ Lotus Hearth'||!causalLocal(s,causal.evidence)))fail('PROCEDURAL_STORY_NOT_AVAILABLE');if(c.kind==='PROCEDURAL_STORY_OBSERVE'&&(causal.status!=='accepted'||!causalLocal(s,causal.evidence)))fail('PROCEDURAL_STORY_NOT_OBSERVABLE');return;}
 const social=x.designer?.social.find(r=>r.id===p.storyId&&open(r));
 if(social){if(c.kind==='PROCEDURAL_STORY_ACCEPT'&&(x.paused||social.status!=='offered'||s.gameMode?.name==='☕ Lotus Hearth'||!localSocialReceipt(s,social.receiptIndex)))fail('PROCEDURAL_STORY_NOT_AVAILABLE');if(c.kind==='PROCEDURAL_STORY_OBSERVE'&&(social.status!=='accepted'||!localSocialReceipt(s,social.receiptIndex)))fail('PROCEDURAL_STORY_NOT_OBSERVABLE');return;}
 const r=x.records.find(r=>r.id===p.storyId&&open(r));if(!r)fail('PROCEDURAL_STORY_NOT_OPEN');
 if(c.kind==='PROCEDURAL_STORY_ACCEPT'&&(x.paused||r.status!=='offered'||s.gameMode?.name==='☕ Lotus Hearth'||!signal(s,r.kind)))fail('PROCEDURAL_STORY_NOT_AVAILABLE');
 if(c.kind==='PROCEDURAL_STORY_OBSERVE'&&!canObserve(s,r))fail('PROCEDURAL_STORY_NOT_OBSERVABLE');
}
/** @param {StoryState} s @param {Command} c */
export function applyProceduralStory(s,c){previewProceduralStory(s,c);const at=stamp(s);
 if(c.kind==='PROCEDURAL_STORY_ENABLE'){s.proceduralStory={version:1,enabled:at,paused:false,lastOfferTick:s.logicalTick,epochs:{freight:{a:0,b:0},sale:{a:0,b:0},blight:{a:0,b:0}},records:[]};return 'Enabled optional evidence-driven story arcs';}
 const x=/** @type {StoryLedger} */(s.proceduralStory);
 if(c.kind==='STORY_NEGOTIATED_ENABLE'){/** @type {DesignerLedger} */(x.designer).negotiated={enabled:at,lastProposalRevision:0,records:[]};return 'Enabled optional negotiated story arcs; no trade or reward';}
 if(c.kind==='STORY_ACTIONABLE_ENABLE'){/** @type {DesignerLedger} */(x.designer).actionable={enabled:at,lastSourceRevision:0,records:[]};return 'Enabled optional actionable local social stories';}
 if(c.kind==='STORY_CAUSAL_ENABLE'){/** @type {DesignerLedger} */(x.designer).causal={enabled:at,lastParentRevision:0,lastTradeIndex:0,lastNewsRevision:0,lastNewsParentRevision:0,records:[]};return 'Enabled optional causal follow-ups and known authored reports';}
 if(c.kind==='STORY_DESIGNER_MODE'){if(!x.designer)x.designer={enabled:at,manual:true,lastSocialIndex:0,social:[]};else x.designer.manual=Boolean(c.payload.manual);return x.designer.manual?'Enabled reviewed story offers (manual or AI suggestions only)':'Returned to deterministic automatic economic offers';}
 if(c.kind==='STORY_DESIGNER_PUBLISH'){const row=validateDesignerProposal(s,c.payload),framing=String(c.payload.framing);if(row.template==='negotiation'){publishNegotiation(s,/** @type {DesignerLedger} */(x.designer),row,framing);x.lastOfferTick=s.logicalTick;}else if(row.template==='reconciliation'||row.template==='faction-mediation'){publishAction(s,/** @type {DesignerLedger} */(x.designer),row,framing);x.lastOfferTick=s.logicalTick;}else if(row.template==='cooperation'||row.template==='event-news'){publishCausal(s,/** @type {DesignerLedger} */(x.designer),row,framing);x.lastOfferTick=s.logicalTick;}else if(row.template==='contention'){const d=/** @type {DesignerLedger} */(x.designer),index=Number(row.candidateId.split(':')[1]);d.lastSocialIndex=index;d.social.push({id:`story-${at.revision}`,receiptIndex:index,created:at,accepted:null,closed:null,status:'offered',framing});if(d.social.length>STORY_CAP)d.social.shift();pruneCausal(s,d);x.lastOfferTick=s.logicalTick;}else {const e=signal(s,row.template);if(!e)fail('STORY_DESIGNER_EVIDENCE_UNAVAILABLE');addEconomicOffer(s,x,row.template,e,framing);}return 'Published reviewed optional story offer; no outcome or reward';}
 if(c.kind==='PROCEDURAL_STORY_PAUSE'){x.paused=Boolean(c.payload.paused);return x.paused?'Paused new story offers (accepted arcs can still progress)':'Resumed new story offers';}
 const negotiation=x.designer?.negotiated?.records.find(r=>r.id===c.payload.storyId&&open(r));if(negotiation){if(c.kind==='PROCEDURAL_STORY_ACCEPT'){negotiation.accepted=at;negotiation.status='accepted';return 'Accepted optional negotiated story; no trade yet';}negotiation.closed=at;negotiation.status='dismissed';return 'Dismissed negotiated story; ordinary agreement remains available';}
 const task=x.designer?.actionable?.records.find(r=>r.id===c.payload.storyId&&open(r));if(task){if(c.kind==='PROCEDURAL_STORY_ACCEPT'){task.accepted=at;task.status='accepted';return 'Accepted optional social objective '+task.id+'; no effect yet';}task.closed=at;task.status='dismissed';return 'Dismissed optional social objective; ordinary reconciliation remains available';}
 const causal=x.designer?.causal?.records.find(r=>r.id===c.payload.storyId&&open(r));if(causal){if(c.kind==='PROCEDURAL_STORY_ACCEPT'){causal.accepted=at;causal.status='accepted';return 'Accepted optional evidence review '+causal.id;}causal.closed=at;causal.status=c.kind==='PROCEDURAL_STORY_OBSERVE'?'completed':'dismissed';return causal.status==='completed'?'Reviewed recorded evidence; no new relationship, event resolution or reward':'Dismissed optional evidence review';}
 const social=x.designer?.social.find(r=>r.id===c.payload.storyId&&open(r));if(social){if(c.kind==='PROCEDURAL_STORY_ACCEPT'){social.accepted=at;social.status='accepted';return 'Accepted optional social observation '+social.id;}social.closed=at;social.status=c.kind==='PROCEDURAL_STORY_OBSERVE'?'completed':'dismissed';return social.status==='completed'?'Acknowledged witnessed quota evidence; no reconciliation, new relationship or reward implied':'Dismissed optional social observation';}
 const r=/** @type {StoryRecord} */(x.records.find(r=>r.id===c.payload.storyId));
 if(c.kind==='PROCEDURAL_STORY_ACCEPT'){r.accepted=at;r.status='accepted';return 'Accepted optional story '+r.id;}
 r.closed=at;r.status=c.kind==='PROCEDURAL_STORY_OBSERVE'?'completed':'dismissed';
 if(r.status==='completed'){if(r.kind==='freight')r.outcome={kind:'arrival',quantity:r.step?.quantity??0};else if(r.kind==='blight'&&s.regionalAgriculture?.adoption){const a=s.regionalAgriculture,adoption=s.regionalAgriculture.adoption,b=regionalFoodBalance(a,'Everspring Basin');r.outcome={kind:'harvest',choice:adoption.choice,activeTick:a.activeTicks,stock:b.stock,yieldPerCycle:b.yieldPerCycle};}}
 return r.status==='completed'?'Locally verified '+r.id+'; no additional payout or regional relief implied':'Dismissed '+r.id+'; ordinary gameplay remains available';
}
/** Only successful ordinary reducer transitions can advance accepted arcs.
 * A scheduled arrival is not a witnessed delivery; confirmation is local.
 * @param {StoryState} before @param {StoryState} s @param {Command} c */
export function advanceProceduralStory(before,s,c){const x=s.proceduralStory;if(!before.proceduralStory||!x||STORY_KINDS.includes(c.kind))return '';
 const r=x.records.find(open),at=stamp(s),social=x.designer?.social.find(open),causal=x.designer?.causal?.records.find(open);
 const negotiation=x.designer?.negotiated?.records.find(open);
 if(negotiation){if(expired(negotiation,s.logicalTick)){negotiation.closed=at;negotiation.status='expired';return '; Negotiated story expired';}
  const r=agreementSource(s,negotiation.evidence);if(r&&r.status!=='offered'&&r.closed){negotiation.closed=at;negotiation.outcome={...r.closed,status:r.status};negotiation.status=negotiation.status==='accepted'&&c.kind==='NPC_AGREEMENT_RESOLVE'&&c.origin==='manual-ui'&&c.payload.agreementId===r.id&&['completed','refused'].includes(r.status)?'completed':'interrupted';return '; Negotiated story '+negotiation.status+' ('+r.status+'); no additional effect or reward';}return '';
 }
 const task=x.designer?.actionable?.records.find(open);
 if(task){const e=task.evidence,id=e.npcId,at=stamp(s);
  if(expired(task,s.logicalTick)){task.closed=at;task.status='expired';return '; Optional social objective expired '+task.id;}
  if(!actionCurrent(s,e)){const a=s.npcCombat?.social?.apologies[id],r=s.npcCombat?.social?.reports[id];const success=task.status==='accepted'&&actionCurrent(before,e)&&c.actorId==='pc_001'&&['manual-ui','gm-reviewed'].includes(c.origin)&&c.payload.npcId===id&&(e.kind==='reconcile'?c.kind==='NPC_RECONCILE'&&a?.revision===at.revision&&a.count===e.apologyCount+1:c.kind==='NPC_CONFLICT_MEDIATE'&&r?.mediatedRevision===at.revision);
   task.closed=at;task.status=success?'completed':'interrupted';return success?'; Optional social objective completed by existing social reducer; no extra effect or reward':'; Optional social objective interrupted by changed evidence';}
  return '';
 }
 if(causal){if(expired(causal,s.logicalTick)){causal.closed=at;causal.status='expired';return '; Optional causal review expired '+causal.id;}return '';}
 if(social){if(expired(social,s.logicalTick)){social.closed=at;social.status='expired';return '; Optional social story expired '+social.id;}return '';}
 if(r){if(expired(r,s.logicalTick)){r.closed=at;r.status='expired';return '; Optional story expired '+r.id;}
  if(r.status==='accepted'&&!r.step&&c.actorId==='pc_001'&&c.origin==='manual-ui'){
   const m=s.regionalMarket,b=before.regionalMarket;
   if(r.kind==='freight'&&c.kind==='REGIONAL_GRAIN_DISPATCH'&&m?.shipment&&b&&m.dispatched>b.dispatched){const q=m.shipment.quantity;r.step={...at,quantity:q,counter:b.arrived+q,dueTick:m.shipment.arrivalTick};return '; Story freight dispatched; arrival not yet observed';}
   if(r.kind==='sale'&&c.kind==='REGIONAL_GRAIN_SELL'&&m&&b&&m.returned>b.returned){r.step={...at,quantity:m.returned-b.returned,counter:m.returned,dueTick:0};r.status='completed';r.closed=at;r.outcome={kind:'sale',quantity:r.step.quantity,unitPrice:Number(c.payload.unitPrice),paid:m.refunds-b.refunds};return '; Optional trade story completed by settled sale; no extra reward';}
   if(r.kind==='blight'&&c.kind==='QUEST_BLIGHT_VERIFY'&&trial(s)?.verified?.revision===at.revision&&!trial(before)?.verified){r.step={...at,quantity:0,counter:at.revision,dueTick:0};return '; Story local trial verified; review a later full harvest';}
  }return '';
 }
 if(x.designer?.manual||x.paused||!calm(s)||s.gameMode?.name==='☕ Lotus Hearth'||s.logicalTick<=before.logicalTick||s.logicalTick-x.lastOfferTick<STORY_INTERVAL)return '';
 for(const kind of /** @type {StoryKind[]} */(['blight','sale','freight'])){const evidence=signal(s,kind);if(!evidence||!newer(evidence.epoch,x.epochs[kind]))continue;
  addEconomicOffer(s,x,kind,evidence);return '; Optional evidence-driven story offered: '+STORY_TEMPLATES[kind].title;
 }return '';
}
/** A detached player journal: no source counters, remote stocks, cash or live
 * arrival status. Text is a fixed template, never untrusted model output.
 * @param {StoryState} s */
export function proceduralStoryView(s){const x=s.proceduralStory,r=x?.records.find(open),p=s.actors.pc_001;
 /** @param {StoryRecord} row */
 const describe=row=>({id:row.id,kind:row.kind,title:STORY_TEMPLATES[row.kind].title,status:row.status,...(row.framing!==undefined?{framing:row.framing}:{}),createdTick:row.created.tick,closedTick:row.closed?.tick??null,local:p?.locationId===(row.step?STORY_TEMPLATES[row.kind].destination:STORY_TEMPLATES[row.kind].site),detail:row.kind==='freight'?(row.step?`Dispatched ${row.step.quantity} lot(s); scheduled t${row.step.dueTick}. ${row.status==='completed'?'Arrival verified locally; delivery of trade-only cargo, not famine relief.':'No witnessed arrival yet.'}`:`Observed ${row.quantity} prepared freight lot(s) at the farm. Optional dispatch through grain market controls; destination capacity not promised.`):row.kind==='sale'?(row.step?`Settled sale of ${row.step.quantity} owned lot(s)${row.outcome?.kind==='sale'?` for ${row.outcome.paid} Spirit Stones from the market purse`:''}. No extra payout.`:`Own cargo observed (${row.quantity} lot(s)); consider a funded sale through grain market controls.`):(row.step?`Local blight trial verified. ${row.status==='completed'?row.outcome?.kind==='harvest'?`Full later harvest reviewed: ${row.outcome.yieldPerCycle} abstract food units produced per cycle; reserve ${row.outcome.stock} at observation.`:'Subsequent full harvest policy reviewed locally.':'Review a full harvest after adoption.'} No basin-wide relief implied.`:`Local food reserve was ${row.quantity} abstract units; consider the existing Spirit Grain Blight quest.`)});
 /** @param {SocialStory} row */
 const describeSocial=row=>({id:row.id,kind:/** @type {const} */('contention'),title:'A shared herb plot',status:row.status,framing:row.framing,createdTick:row.created.tick,closedTick:row.closed?.tick??null,local:!!localSocialReceipt(s,row.receiptIndex),detail:`Previously witnessed same-tick quota contention at t${socialReceipts(s)[row.receiptIndex-1]?.tick}. ${row.status==='completed'?'Player acknowledged the observation.':'Optional local review of the observation.'} No hostility, reconciliation, new relationship or reward established.`});
 /** @param {CausalStory} row */
 const describeCausal=row=>({id:row.id,kind:row.evidence.kind==='trade'?'cooperation':'event-news',title:row.evidence.kind==='trade'?'A bargain after the harvest':row.evidence.source==='source-check'?'Tracing the report to its source':row.evidence.parentId?'Following the report':'A report worth remembering',status:row.status,framing:row.framing,createdTick:row.created.tick,closedTick:row.closed?.tick??null,local:causalLocal(s,row.evidence),detail:causalDetail(s,row.evidence),parentId:row.evidence.parentId});
 /** @param {ActionStory} row */
 const describeAction=row=>({id:row.id,kind:actionTemplate(row.evidence),title:row.parentId?'Mending the remaining grievance':actionTitle(row.evidence),status:row.status,framing:row.framing,parentId:row.parentId,createdTick:row.created.tick,closedTick:row.closed?.tick??null,local:socialObjectiveLocal(/** @type {KernelState} */(s),row.evidence.kind,row.evidence.npcId),detail:(row.parentId?'Act 2 after '+row.parentId+': ':'')+actionDescription(row.evidence)+(row.status==='completed'?(row.evidence.kind==='reconcile'?` One grievance reconciled; ${row.evidence.hostileCount-row.evidence.apologyCount-1} remained at completion.`:' Existing reported conflict mediated.') : row.status==='interrupted'?' Evidence changed before objective completion.':' Complete only via the existing social action, not journal observation.')+' No extra reward.'});
 /** @param {NegotiatedStory} row */
 const describeNegotiation=row=>({id:row.id,kind:/** @type {const} */('negotiation'),title:row.parentId?'A bargain reconsidered':'Will they agree?',status:row.status,framing:row.framing,parentId:row.parentId,createdTick:row.created.tick,closedTick:row.closed?.tick??null,local:negotiationLocal(s,row.evidence),detail:(row.parentId?'Act 2 after '+row.parentId+': ':'')+(row.outcome?`Actual decision for ${row.evidence.itemId}: ${row.outcome.status} (${row.outcome.reason}). ${row.outcome.status==='completed'?'One paid exchange occurred.':'No transfer.'} No additional relationship or reward.`:negotiationDetail(row.evidence))});
 const negotiation=x?.designer?.negotiated?.records.find(open),negotiationCanAct=negotiation?negotiationReady(s,negotiation.evidence):false;
 const task=x?.designer?.actionable?.records.find(open),ready=task?actionReadiness(s,task.evidence):null;
 const causal=x?.designer?.causal?.records.find(open);
 const social=x?.designer?.social.find(open),local=social?!!localSocialReceipt(s,social.receiptIndex):false;
 const active=r?{...describe(r),canAccept:!x?.paused&&r.status==='offered'&&calm(s)&&s.gameMode?.name!=='☕ Lotus Hearth'&&!!signal(s,r.kind),canObserve:canObserve(s,r)}:social?{...describeSocial(social),canAccept:local&&!x?.paused&&social.status==='offered'&&calm(s)&&s.gameMode?.name!=='☕ Lotus Hearth',canObserve:local&&social.status==='accepted'&&calm(s)}:causal?{...describeCausal(causal),canAccept:causalLocal(s,causal.evidence)&&!x?.paused&&causal.status==='offered'&&calm(s)&&s.gameMode?.name!=='☕ Lotus Hearth',canObserve:causalLocal(s,causal.evidence)&&causal.status==='accepted'&&calm(s)}:task?{...describeAction(task),canAccept:!!ready&&!x?.paused&&task.status==='offered'&&calm(s)&&s.gameMode?.name!=='☕ Lotus Hearth',canObserve:false,action:task.status==='accepted'&&calm(s)?ready?.action??null:null,blocked:ready?.blocked??null}:negotiation?{...describeNegotiation(negotiation),canAccept:negotiationCanAct&&!x?.paused&&negotiation.status==='offered'&&calm(s)&&s.gameMode?.name!=='☕ Lotus Hearth',canObserve:false,action:negotiation.status==='accepted'&&negotiationCanAct&&calm(s)?{kind:'NPC_AGREEMENT_RESOLVE',payload:{agreementId:negotiation.evidence.id}}:null,blocked:null}:null;
 const history=[...(x?.records??[]).filter(row=>!open(row)).map(describe),...(x?.designer?.social??[]).filter(row=>!open(row)).map(describeSocial),...(x?.designer?.causal?.records??[]).filter(row=>!open(row)).map(describeCausal),...(x?.designer?.actionable?.records??[]).filter(row=>!open(row)).map(describeAction),...(x?.designer?.negotiated?.records??[]).filter(row=>!open(row)).map(describeNegotiation)].sort((a,b)=>Number(a.id.slice(6))-Number(b.id.slice(6))).slice(-6);
 return {enabled:!!x,paused:x?.paused??false,active,history};
}
