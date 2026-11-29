import {socialConflictBlocks} from './npc-social.js';
import {npcCombatGrievance} from './npc-tactics.js';
import {reliabilityAt} from './relationships.js';
import {familiarityAt} from './life.js';
/** M3.4: local, player-initiated social *simulation* and evidence ledger.
 * A simulated invitation to discuss is NOT a statement about authored NPC
 * affection, political standing, membership, consent to a trade, or new lore.
 * No authored NPC secrets, LLM calls, world clock, or remote data is consulted.
 */
import {LIVING_INDEX_SHA256} from './living-index.js';
import {AREA_RULES_SHA256} from './area-rules.js';
import {localScheduledNPCs,isPublicNPC} from './npc-autonomy.js';

export const SOCIAL_COOLDOWN=4;
export const SOCIAL_HISTORY_LIMIT=16;
export const SOCIAL_CONTACT_LIMIT=64;
export const SOCIAL_COUNT_LIMIT=255;
export const SOCIAL_TOPICS=Object.freeze(['greeting','local_guidance','trade','audience']);
export const SOCIAL_RESPONSES=Object.freeze(['ACKNOWLEDGED','WILL_DISCUSS','DEFERRED','NOT_IN_ROLE','WILL_CONSIDER']);
const DISCUSS_GUIDANCE=new Set(['Jianghu Merchant','Independent Trader','Imperial Soldier','Wandering Martial Artist','Silk Caravan Master']);
const DISCUSS_TRADE=new Set(['Jianghu Merchant','Independent Trader','Silk Caravan Master','Alchemist','Mortal Craftsman']);
import {plainRecord as record,exactKeys as shape,integer as bounded} from './world-contracts.js';
/** @typedef {import('./social-contracts.js').SocialState} SocialState */
/** @typedef {import('./social-contracts.js').SocialTopic} SocialTopic */
/** @typedef {import('./social-contracts.js').SocialResponse} SocialResponse */
/** @typedef {import('./social-contracts.js').SocialNPC} SocialNPC */
/** @typedef {import('./social-contracts.js').SocialLedger} SocialLedger */
/** @param {unknown} x @param {number} [max] */
const integer=(x,max=Number.MAX_SAFE_INTEGER)=>bounded(x,0,max);
/** @param {unknown} x @returns {x is SocialTopic} */
const validTopic=x=>typeof x==='string'&&SOCIAL_TOPICS.includes(x);
/** @type {Record<SocialTopic,string[]>} */
const responsesByTopic={greeting:['ACKNOWLEDGED'],local_guidance:['WILL_DISCUSS','DEFERRED'],trade:['WILL_DISCUSS','NOT_IN_ROLE'],audience:['WILL_CONSIDER','DEFERRED']};
/** @param {unknown} topic @param {unknown} response */
const validPair=(topic,response)=>validTopic(topic)&&typeof response==='string'&&responsesByTopic[topic].includes(response);

/** @returns {SocialLedger} */
export function emptySocialEvidence(){return {version:1,indexHash:LIVING_INDEX_SHA256,mapHash:AREA_RULES_SHA256,contacts:{},recent:[]};}
/** Validate loaded/imported state strictly, including hidden extra fields. */
/** @param {SocialLedger|undefined} value @param {number} logicalTick */
export function validateSocialEvidence(value,logicalTick){
  if(value===undefined)return true; // all earlier releases can migrate on next success
  if(!shape(value,['version','indexHash','mapHash','contacts','recent'])||
    value.version!==1||value.indexHash!==LIVING_INDEX_SHA256||value.mapHash!==AREA_RULES_SHA256||
    !record(value.contacts)||!Array.isArray(value.recent)||value.recent.length>SOCIAL_HISTORY_LIMIT||!integer(logicalTick)||
    Object.keys(value.contacts).length>SOCIAL_CONTACT_LIMIT)throw Error('SOCIAL_EVIDENCE_INVALID');
  for(const [name,row] of Object.entries(value.contacts)){
    if(!isPublicNPC(name)||!shape(row,['approaches','lastTick','lastTopic','lastResponse'])||
      !integer(row.approaches,SOCIAL_COUNT_LIMIT)||row.approaches<1||!integer(row.lastTick)||row.lastTick>logicalTick||
      !validPair(row.lastTopic,row.lastResponse))throw Error('SOCIAL_EVIDENCE_INVALID');
  }
  let previous=-1;
  /** @type {Map<string,{count:number,lastTick:number,topic:SocialTopic,response:SocialResponse}>} */
  const perNpc=new Map();
  for(const row of value.recent){
    if(!shape(row,['name','tick','topic','response'])||!isPublicNPC(row.name)||
      !integer(row.tick)||row.tick>logicalTick||row.tick<previous||
      !validPair(row.topic,row.response)||!Object.hasOwn(value.contacts,row.name))throw Error('SOCIAL_EVIDENCE_INVALID');
    const current=perNpc.get(row.name)??{count:0,lastTick:-1,topic:row.topic,response:row.response};
    if(row.tick<=current.lastTick||row.tick-current.lastTick<SOCIAL_COOLDOWN && current.lastTick>=0)throw Error('SOCIAL_EVIDENCE_INVALID');
    current.count++;current.lastTick=row.tick;current.topic=row.topic;current.response=row.response;perNpc.set(row.name,current);previous=row.tick;
  }
  for(const [name,row] of Object.entries(value.contacts)){
    const recent=perNpc.get(name);
    if(recent && (row.approaches<recent.count||row.lastTick!==recent.lastTick||
      row.lastTopic!==recent.topic||
      row.lastResponse!==recent.response))throw Error('SOCIAL_EVIDENCE_INVALID');
  }
  return true;
}
/** Social approaches can only address a currently simulated co-located NPC who
 * was already MET by the player; provenance must be explicit manual UI. */
/** @param {SocialState} state @param {unknown} name @param {unknown} topic */
export function checkSocialApproach(state,name,topic){
  if(typeof name!=='string'||name.length<1||name.length>120||!validTopic(topic))throw Error('SOCIAL_APPROACH_INVALID');
  if(!isPublicNPC(name))throw Error('SOCIAL_UNKNOWN_NPC');
  const npc=localScheduledNPCs(state,{limit:32}).find(n=>n.name===name);
  if(!npc)throw Error('SOCIAL_NPC_NOT_PRESENT');
  if(!state.npcMemory?.contacts?.[name]?.visits)throw Error('SOCIAL_MEETING_REQUIRED');
  const evidence=state.socialEvidence??emptySocialEvidence();
  validateSocialEvidence(evidence,state.logicalTick);
  const existing=evidence.contacts[name];
  if(!existing&&Object.keys(evidence.contacts).length>=SOCIAL_CONTACT_LIMIT)throw Error('SOCIAL_CONTACT_CAPACITY');
  if(existing&&existing.approaches>=SOCIAL_COUNT_LIMIT)throw Error('SOCIAL_APPROACH_LIMIT');
  if(existing&&state.logicalTick-existing.lastTick<SOCIAL_COOLDOWN)throw Error('SOCIAL_COOLDOWN');
  return npc;
}
/** Deterministic policy gates only *conversation opportunities*, no goods,
 * approval, named direction, quest, or persistent relationship is generated. */
/** @param {SocialState} state @param {SocialNPC|null|undefined} npc @param {unknown} topic @returns {SocialResponse} */
export function simulateSocialResponse(state,npc,topic){
  if(!validTopic(topic)||!npc||!isPublicNPC(npc.name))throw Error('SOCIAL_APPROACH_INVALID');
  if(topic==='greeting')return 'ACKNOWLEDGED';
  if((npcCombatGrievance(state,npc.name)>0||socialConflictBlocks(state,npc.name))&&(topic==='audience'||topic==='local_guidance'))return 'DEFERRED';
  if(topic==='local_guidance')return DISCUSS_GUIDANCE.has(npc.role)?'WILL_DISCUSS':'DEFERRED';
  if(topic==='trade')return DISCUSS_TRADE.has(npc.role)?'WILL_DISCUSS':'NOT_IN_ROLE';
  const reliability=reliabilityAt(state,npc.name);
  if(reliability<0)return 'DEFERRED';
  if(reliability>=2)return 'WILL_CONSIDER';
  const visits=state.npcMemory?.contacts?.[npc.name]?.visits??0;
  const support=npc.faction ? state.factionPatronage?.records?.[npc.faction]?.support??0 : 0;
  return visits>=3||support>=2||familiarityAt(state,npc.name)>=3?'WILL_CONSIDER':'DEFERRED';
}
/** Atomic evidence output stored by the existing event-sourced kernel. */
/** @param {SocialState} state @param {SocialNPC} npc @param {SocialTopic} topic @param {number} nextTick */
export function recordSocialApproach(state,npc,topic,nextTick){
  if(!integer(nextTick)||nextTick!==state.logicalTick+1||!npc||!isPublicNPC(npc.name))throw Error('SOCIAL_APPROACH_INVALID');
  const eligible=checkSocialApproach(state,npc.name,topic);
  const response=simulateSocialResponse(state,eligible,topic);
  const before=state.socialEvidence??emptySocialEvidence();
  const existing=before.contacts[npc.name];
  const newContact={approaches:(existing?.approaches??0)+1,lastTick:nextTick,lastTopic:topic,lastResponse:response};
  const evidence={...before,contacts:{...before.contacts,[npc.name]:newContact},
    recent:[...before.recent,{name:npc.name,tick:nextTick,topic,response}].slice(-SOCIAL_HISTORY_LIMIT)};
  validateSocialEvidence(evidence,nextTick);
  return {evidence,response};
}
/** Prompt/UI hint is *simulated and observational*, never asserted allegiance. */
/** @param {SocialState|null|undefined} state @param {{limit?:number}} options */
export function localSocialEvidence(state,{limit=2}={}){
  const evidence=state?.socialEvidence;
  if(!evidence)return [];
  const allowed=new Set(localScheduledNPCs(state,{limit:32}).map(row=>row.name));
  const length=Math.min(5,Math.max(0,Number.isFinite(limit)?Math.floor(limit):2));
  if(length===0)return [];
  return evidence.recent.filter(e=>allowed.has(e.name)).slice(-length).map(x=>({...x}));
}
