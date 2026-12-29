import {quickIntent} from './quick-intent.js';
import {directorQuery} from '../world/world-director.js';
import {creatorNumericTokenError,creatorAuthoredTimingTokenError} from '../creator/numeric-input.js';
import {localNpcContentions,localNpcCooperation} from '../world/npc-awareness.js';
import {validArcId,npcArcView} from '../world/npc-arcs.js';
import {validStoryId,npcStoryView} from '../world/npc-story.js';
import {validNpcGoalRequest,localNpcGoals,localNpcGoalCompletions} from '../world/npc-goals.js';
import {validNpcTrade,npcActivityBalance,atNpcPlot,localPeerEvidence} from '../world/npc-activity.js';
import {resourceItem,NPC_RESOURCE_ITEMS,npcResourceCount,localResourceMember} from '../world/npc-resources.js';
import {partyMember,partyCandidate} from '../world/npc-roster.js';
import {activeGroup,pendingEnemies} from '../world/npc-party.js';
import {npcSocialView} from '../world/npc-social.js';
import {npcCombatCandidates,npcCombatView,managedNpcId} from '../world/npc-combat.js';
import {previewProduction} from '../source-systems/production.js';
import {previewRelationship} from '../world/relationships.js';
import {FOUNDATION_QUEST,canonicalQuestView} from '../world/canonical-quests.js';
import {CONTRACTS,contractOptions} from '../world/contracts.js';
import {travelOptions} from '../world/travel.js';
/** Jianghu M2 GM gate: proposals are untrusted, never authoritative.
 * No model calls are made here; a caller may provide a function that performs
 * one LLM request, or use the strictly anchored local command interpreter.
 */
import {GM_V2_FIELDS,isV2Action} from './reviewed-actions.js';
import {GM_V3_FIELDS,isV3Action} from './reviewed-actions-v3.js';
import {selectGMSections,gmPromptScope} from './adaptive-context.js';
import {questStudioView,validateQuestStudioPayload} from '../creator/quest-studio.js';
import {studioTargetsEnemy,studioCombatTargets} from '../creator/studio-combat.js';
import {worldStudioView} from '../creator/world-studio.js';
import {parseCreatorProposal,parseExplicitCreatorAction,creatorActionHints} from './creator-proposals.js';
import {creatorItemDefinition,parseCreatorItemQuantityText} from '../creator/items.js';
import {combatEffect} from '../source-systems/combat-effects.js';
import {abilityEffect,abilityEffectOptions} from '../source-systems/ability-catalog.js';
import {LEARNABLE_SKILLS,skillLearningOptions} from '../source-systems/skill-learning.js';
import {CURRICULUM_SKILLS,skillCurriculumOptions} from '../source-systems/skill-curriculum.js';
import {RPG_TRAIT_POOL,rpgProgressionView} from '../source-systems/rpg-progression.js';
import {resourceRecoveryView} from '../source-systems/resource-recovery.js';
import {higherCultivationView} from '../source-systems/higher-cultivation.js';
import {firstLessonView} from '../world/first-lesson.js';
import {restRecoveryOption} from '../world/rest-recovery.js';
import {trainingSparOptions} from '../world/training-spar.js';
import {walkingOptions} from '../world/walking.js';
import {journeyQuestView} from '../world/journey-quests.js';
import {explorationOptions,explorationView} from '../world/exploration.js';
import {worldExplorationOptions,worldExplorationView} from '../world/world-exploration.js';
import {WORLD_WORK_JOBS,WORLD_WORK_TERMS,worldWorkView} from '../world/world-work.js';
import {modeGuidance} from '../world/game-modes.js';
import {SOURCE_SHOP,SHOP_MERCHANT,shopStock} from '../source-systems/acquisition.js';
import {SOURCE_CONSUMABLES} from '../source-systems/consumables.js';
import {TRAINABLE_SKILLS,EXTENDED_SKILLS,GENERALIZED_SKILLS} from '../source-systems/training.js';
import {effectiveSkillNames} from '../source-systems/skill-access.js';
import {localScheduledNPCs} from '../world/npc-autonomy.js';
import {SOCIAL_TOPICS} from '../world/social-consequences.js';
import {REGISTRY} from '../source-systems/data/public-registry.js';
import {PUBLIC_START_QUESTS} from '../source-systems/data/public-quest-index.js';
import {sourceAbilityProfile,sourceCharacterProgress} from '../source-systems/canonical-source.js';
import {checkAbilityLearning} from '../source-systems/progression.js';
import {getRuleset} from '../core/rulesets.js';
import {areaNeighbors} from '../world/geography.js';

import {GMProposalError,requireGM as require_,isObj} from './gm-contracts.js';
/** @typedef {import('./gm-contracts.js').GMState} GMState */
/** @typedef {import('./gm-contracts.js').GMProposal} GMProposal */
/** @typedef {import('./gm-contracts.js').GMLiteralPayload} GMLiteralPayload */
const ALLOWED = new Set(['WAIT','MEDITATE','BREAKTHROUGH','ATTACK','PURCHASE','USE_ITEM','MOVE_AREA']);
/** @param {unknown} kind */
export const isV1Action=kind=>typeof kind==='string'&&ALLOWED.has(kind);
/** @type {Record<string,readonly string[]>} */
const STRICT_FIELDS = {
  WAIT:['ticks'], MEDITATE:[], BREAKTHROUGH:[], ATTACK:['targetId','techniqueId'],
  PURCHASE:['itemId','quantity'], USE_ITEM:['itemId'], MOVE_AREA:['toArea']
};
/** @param {Record<string,unknown>} o @param {readonly string[]} allowed */
const exactKeys=(o,allowed)=>Object.keys(o).every(k=>allowed.includes(k));
/** @param {unknown} s */
const norm=s=>String(s).trim().toLowerCase().replace(/[-\s]+/g,'_');
/** @param {unknown} s */
const simpleId=s=>typeof s==='string'&&/^[a-zA-Z0-9_-]{1,80}$/.test(s);
/** @param {unknown} s */
export const textSanitize=(s,max=180)=>String(s||'').replace(/[\x00-\x1f\x7f]/g,' ').replace(/<\|[^>]+\|>/g,'').replace(/\[\/?JIANGHU_[^\]]*\]/gi,'').trim().slice(0,max);

/** Accept a single compact JSON object, optionally wrapped in one json fence.
 * Reject prose mixed with JSON, excessive length, unknown keys, and any
 * attempt to propose privileged commands or state mutations.
 */
/** @param {unknown} input @returns {GMProposal} */
export function parseGMJSON(input){
  require_(typeof input==='string' && input.length<=16384,'GM_INPUT_TOO_LONG');
  const s=input.trim();
  const fenced=s.match(/^```(?:json)?\s*\n([\s\S]*?)\n```$/i);
  const source=fenced?fenced[1].trim():s;
  /** @type {unknown} */
  let data;
  try{data=JSON.parse(source);}catch{throw new GMProposalError('GM_INVALID_JSON');}
  require_(isObj(data)&&exactKeys(data,['version','action','explanation'])&&(data.version===1||data.version===2||data.version===3||data.version===4),'GM_INVALID_SCHEMA');
  if(data.version===4&&isObj(data.action)){const error=creatorNumericTokenError(source,data.action.kind);if(error)throw new GMProposalError(error);}
  if(data.version!==4)require_(input.length<=4096,'GM_INPUT_TOO_LONG');
  require_(isObj(data.action)&&exactKeys(data.action,['kind','payload']),'GM_INVALID_SCHEMA');
  if(data.version===4){
    require_(data.explanation===undefined||(typeof data.explanation==='string'&&data.explanation.length<=300),'GM_INVALID_SCHEMA');
    // JSON.parse rounds decimal tokens before the typed validator sees them.
    // Inspect only item quantities, using a token scan after successful JSON
    // parsing so strings (including escaped keys and descriptions) stay data.
    if(data.action.kind==='CREATOR_ITEM'||data.action.kind==='CREATOR_DEFINE_ITEM'){
      const tokens=source.match(/"(?:[^"\\]|\\[\s\S])*"|-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?|[{}\[\],:]|true|false|null/g)??[];
      for(let i=0;i+2<tokens.length;i++)if(tokens[i].startsWith('"')&&tokens[i+1]===':'&&JSON.parse(tokens[i])==='quantity'){
        require_(Number.isSafeInteger(parseCreatorItemQuantityText(tokens[i+2])),data.action.kind==='CREATOR_ITEM'?'CREATOR_AMOUNT_INVALID':'CREATOR_ITEM_DEFINITION_INVALID');
      }
    }
    const proposal=parseCreatorProposal(data.action.kind,data.action.payload,textSanitize(data.explanation));
    const timingError=creatorAuthoredTimingTokenError(source,data.action.kind);
    if(timingError)throw new GMProposalError(timingError);
    return proposal;
  }
  const v2=data.version===2,v3=data.version===3,kind=data.action.kind;
  require_(typeof kind==='string'&&(v3?isV3Action(kind):v2?isV2Action(kind):ALLOWED.has(kind)),'GM_ACTION_FORBIDDEN');
  const payload=data.action.payload;
  require_(isObj(payload),'GM_INVALID_PAYLOAD');
  const fields=v3?(kind==='ABILITY_EXECUTE'&&abilityEffect(payload.name)?.target!=='self'?['name','targetId']:GM_V3_FIELDS[kind]):v2?(kind==='COMBAT_CAST'&&combatEffect(payload?.name)?.target==='enemy'?['name','targetId']:GM_V2_FIELDS[kind]):STRICT_FIELDS[kind];
  require_(isObj(payload)&&exactKeys(payload,fields) && fields.every(k=>Object.hasOwn(payload,k)), 'GM_INVALID_PAYLOAD');
  /** @type {GMLiteralPayload} */
  const literals={};
  for(const [key,value] of Object.entries(payload)){
    if(v3&&kind==='NPC_GOAL_SET'&&key==='target')require_(typeof value==='number'&&Number.isSafeInteger(value)&&value>=0&&value<=40,'GM_INVALID_PAYLOAD');
    else if(key==='ticks'||key==='quantity'||key==='amount')require_(typeof value==='number'&&Number.isSafeInteger(value)&&value>=1&&value<=1000,'GM_INVALID_PAYLOAD');
    else if((v2||v3)&&key!=='targetId')require_(typeof value==='string'&&value.length>=1&&value.length<=160&&value.trim()===value&&!/[\x00-\x1f\x7f{}<>]/.test(value)&&!['__proto__','prototype','constructor'].includes(value),'GM_INVALID_PAYLOAD');
    else require_(simpleId(value) || (key==='toArea'&&typeof value==='string'&&value.length>=1&&value.length<=120), 'GM_INVALID_PAYLOAD');
    require_(typeof value==='string'||typeof value==='number','GM_INVALID_PAYLOAD');
    literals[key]=value;
  }
  require_(data.explanation===undefined || (typeof data.explanation==='string'&&data.explanation.length<=300),'GM_INVALID_SCHEMA');
  if(v2&&kind==='CANON_QUEST_ACCEPT')require_(payload.questId===FOUNDATION_QUEST,'GM_INVALID_PAYLOAD');
  if(v2&&kind.startsWith('CONTRACT_'))require_(typeof payload.contractId==='string'&&Object.hasOwn(CONTRACTS,payload.contractId),'GM_INVALID_PAYLOAD');
  if(v2&&kind==='SOCIAL_APPROACH')require_(typeof payload.topic==='string'&&SOCIAL_TOPICS.includes(payload.topic),'GM_INVALID_PAYLOAD');
  if(v2&&kind==='COMBAT_CAST')require_(!!combatEffect(payload.name),'GM_INVALID_PAYLOAD');
  if(v3&&['CREATOR_QUEST_ACCEPT','CREATOR_QUEST_CLAIM'].includes(kind)){try{validateQuestStudioPayload(kind,payload);}catch{throw new GMProposalError('GM_INVALID_PAYLOAD');}}
  if(v3&&kind==='NPC_GROUP_BEGIN'){
   const enemies=[payload.npcId,...(payload.secondId==='none'?[]:[payload.secondId]),...(payload.thirdId==='none'?[]:[payload.thirdId])],ids=[...enemies,...(payload.companionId==='none'?[]:[payload.companionId])];
   require_(enemies.length<=3&&(enemies.length>1||payload.companionId!=='none')&&!(payload.secondId==='none'&&payload.thirdId!=='none')&&ids.every(managedNpcId)&&new Set(ids).size===ids.length&&(payload.companionId==='none'||(typeof payload.companionId==='string'&&payload.companionId.startsWith('encnpc_c_'))),'GM_INVALID_PAYLOAD');
  }
  if(v3&&['NPC_STORY_FOLLOW','NPC_STORY_ABANDON'].includes(kind))require_(validStoryId(payload.threadId),'GM_INVALID_PAYLOAD');
  if(v3&&kind==='NPC_ARC_CREATE')require_(validStoryId(payload.firstThreadId)&&validStoryId(payload.secondThreadId)&&payload.firstThreadId!==payload.secondThreadId,'GM_INVALID_PAYLOAD');
  if(v3&&['NPC_ARC_ATTACH','NPC_ARC_ABANDON'].includes(kind))require_(validArcId(payload.arcId)&&(kind!=='NPC_ARC_ATTACH'||validStoryId(payload.threadId)),'GM_INVALID_PAYLOAD');
  if(v3&&kind==='NPC_GOAL_SET')require_(managedNpcId(payload.npcId)&&String(payload.npcId).startsWith('encnpc_c_')&&validNpcGoalRequest(payload.mode,payload.target),'GM_INVALID_PAYLOAD');
  if(v3&&['NPC_ACTIVITY_START','NPC_ACTIVITY_PAUSE','NPC_ACTIVITY_TRADE','NPC_RESOURCE_GIVE','NPC_RESOURCE_RETURN','NPC_RESOURCE_USE','NPC_FOUNDATION_ATTEMPT','NPC_TRAINING_START','NPC_TRAINING_PAUSE','NPC_PARTY_RECRUIT','NPC_PARTY_DISMISS'].includes(kind))require_(managedNpcId(payload.npcId)&&String(payload.npcId).startsWith('encnpc_c_'),'GM_INVALID_PAYLOAD');
  if(v3&&kind==='NPC_ACTIVITY_TRADE')require_(validNpcTrade(payload.direction,payload.itemId),'GM_INVALID_PAYLOAD');
  if(v3&&['NPC_RESOURCE_GIVE','NPC_RESOURCE_RETURN','NPC_RESOURCE_USE'].includes(kind))require_(resourceItem(payload.itemId),'GM_INVALID_PAYLOAD');
  if(v3&&kind==='NPC_GROUP_FOCUS')require_(managedNpcId(payload.targetId),'GM_INVALID_PAYLOAD');
  if(v3&&kind==='NPC_COMBAT_BEGIN')require_(payload.stakes==='duel'||payload.stakes==='hostile','GM_INVALID_PAYLOAD');
  if(v3&&kind==='ABILITY_EXECUTE')require_(!!abilityEffect(payload.name),'GM_INVALID_PAYLOAD');
  if(v3&&kind==='SKILL_LEARN')require_(typeof payload.name==='string'&&LEARNABLE_SKILLS.includes(payload.name),'GM_INVALID_PAYLOAD');
  if(v3&&kind.startsWith('CURRICULUM_'))require_(typeof payload.name==='string'&&CURRICULUM_SKILLS.includes(payload.name),'GM_INVALID_PAYLOAD');
  if(v3&&kind==='RPG_SELECT_TRAIT')require_(typeof payload.name==='string'&&RPG_TRAIT_POOL.includes(payload.name),'GM_INVALID_PAYLOAD');
  if(v3&&kind==='FIRST_LESSON_COMPLETE')require_(typeof payload.dao==='string'&&payload.dao.length<=80&&!/[\u2028\u2029]/.test(payload.dao),'GM_INVALID_PAYLOAD');
  if(v3&&kind==='WORLD_WORK_ACCEPT')require_(typeof payload.jobId==='string'&&Object.hasOwn(WORLD_WORK_JOBS,payload.jobId),'GM_INVALID_PAYLOAD');
  if(v3&&kind==='WORLD_WORK_SHIFT')require_(typeof payload.ticks==='number'&&WORLD_WORK_TERMS.shiftTicks.includes(payload.ticks),'GM_INVALID_PAYLOAD');
  return Object.freeze({...(v3?{version:3}:v2?{version:2}:{}),kind,payload:Object.freeze(literals),explanation:textSanitize(data.explanation)});
}

/** Pattern-match only complete explicit commands. Other prose is NEVER
 * mechanically executed, including uncertain movement or trade quotation.
 */
/** @param {unknown} input @param {GMState} state @returns {GMProposal|null} */
export function parseExplicitPlayerAction(input,state){
  if(typeof input!=='string'||input.length>600)return null;
  const quick=quickIntent(input);
  if(quick)return {kind:quick.kind,payload:quick.payload};
  let s=input.trim().replace(/[.!]+$/,'').trim();
  if(state.worldStudio||state.questStudio){if(/[\r\n\u2028\u2029]/.test(s))return null;s=s.replace(/^(?:i want to|i would like to|aku ingin|saya ingin|aku mau|saya mau)\s+/i,'');}
  if(!s || /\n/.test(s))return null;
  if(state.npcCombat){
   const l=state.npcCombat;
   if(l.resources&&!l.active){const m=s.match(/^(?:attempt foundation for|coba foundation untuk) (.+)$/i);if(m){const ids=Object.keys(l.roster?.members??{}).filter(id=>norm(id)===norm(m[1])||norm(l.bindings[id].name)===norm(m[1]));if(ids.length===1)return {version:3,kind:'NPC_FOUNDATION_ATTEMPT',payload:{npcId:ids[0]}};}}
   if(l.cultivation&&!l.active){const m=s.match(/^(start training|resume training|pause training|mulai latihan|lanjutkan latihan|jeda latihan) (.+)$/i);if(m){const pause=/^(pause training|jeda latihan)$/i.test(m[1]),ids=(pause?Object.keys(l.cultivation.records):Object.keys(l.roster?.members??{})).filter(id=>norm(id)===norm(m[2])||norm(l.bindings[id].name)===norm(m[2]));if(ids.length===1)return {version:3,kind:pause?'NPC_TRAINING_PAUSE':'NPC_TRAINING_START',payload:{npcId:ids[0]}};}}
   if(l.roster&&!l.active){
    const recruit=s.match(/^(?:recruit|rekrut|ajak bergabung) (.+)$/i),dismiss=s.match(/^(?:dismiss|keluarkan dari party) (.+)$/i);
    if(recruit){const rows=npcCombatCandidates(state).filter(n=>!partyMember(l,n.id)&&partyCandidate(state,n.id)&&(norm(n.name)===norm(recruit[1])||norm(n.id)===norm(recruit[1])));if(rows.length===1)return {version:3,kind:'NPC_PARTY_RECRUIT',payload:{npcId:rows[0].id}};}
    if(dismiss){const ids=Object.keys(l.roster.members).filter(id=>norm(id)===norm(dismiss[1])||norm(l.bindings[id].name)===norm(dismiss[1]));if(ids.length===1)return {version:3,kind:'NPC_PARTY_DISMISS',payload:{npcId:ids[0]}};}
   }
   const begin=s.match(/^(duel|hostile fight|lawan mematikan|tantang duel) (.+)$/i);
   if(begin&&!l.active){const rows=npcCombatCandidates(state).filter(n=>!partyMember(l,n.id)&&(norm(n.name)===norm(begin[2])||norm(n.id)===norm(begin[2])));if(rows.length===1)return {version:3,kind:'NPC_COMBAT_BEGIN',payload:{npcId:rows[0].id,stakes:/^(duel|tantang duel)$/i.test(begin[1])?'duel':'hostile'}};}
   if(l.active){const g=activeGroup(l),focus=s.match(/^(?:focus|fokus|target) (.+)$/i);if(g&&focus){const ids=pendingEnemies(g).filter(id=>id!==l.active?.npcId&&(norm(id)===norm(focus[1])||norm(state.actors[id].displayName)===norm(focus[1])));if(ids.length===1)return {version:3,kind:'NPC_GROUP_FOCUS',payload:{targetId:ids[0]}};}if(/^(?:retreat|mundur|kabur)$/i.test(s))return {version:3,kind:'NPC_COMBAT_RETREAT',payload:{}};if(/^(?:accept surrender|terima penyerahan)$/i.test(s))return {version:3,kind:'NPC_COMBAT_YIELD',payload:{}};if(/^(?:strike|pukul)$/i.test(s))return {version:3,kind:'NPC_COMBAT_STRIKE',payload:{targetId:l.active.npcId}};}
   if(l.social&&!l.active){
    const social=npcSocialView(state),reconcile=s.match(/^(?:reconcile with|apologize to|minta maaf kepada|berdamai dengan) (.+)$/i),mediate=s.match(/^(?:mediate conflict|mediasi konflik) (.+)$/i),report=s.match(/^(?:report conflict|laporkan konflik) (.+?) (?:to|kepada) (.+)$/i);
    if(reconcile){const rows=social?.relations.filter(n=>n.grievance>0&&(norm(n.id)===norm(reconcile[1])||norm(n.name)===norm(reconcile[1])))??[];if(rows.length===1)return {version:3,kind:'NPC_RECONCILE',payload:{npcId:rows[0].id}};}
    if(mediate){const rows=social?.reports.filter(n=>n.mediatedAt===null&&(norm(n.id)===norm(mediate[1])||norm(n.name)===norm(mediate[1])))??[];if(rows.length===1)return {version:3,kind:'NPC_CONFLICT_MEDIATE',payload:{npcId:rows[0].id}};}
    if(report){const rows=social?.reportable.filter(n=>norm(n.id)===norm(report[1])||norm(n.name)===norm(report[1]))??[],witnesses=social?.witnesses.filter(n=>n.faction===rows[0]?.faction&&n.id!==rows[0]?.id&&(norm(n.id)===norm(report[2])||norm(n.name)===norm(report[2])))??[];if(rows.length===1&&witnesses.length===1)return {version:3,kind:'NPC_CONFLICT_REPORT',payload:{npcId:rows[0].id,witnessId:witnesses[0].id}};}
   }
   const claim=s.match(/^(?:claim loot|ambil loot|klaim orb) (.+)$/i);
   if(claim){const rows=Object.entries(l.rewards).filter(([id,r])=>r.claimedRevision===null&&(norm(id)===norm(claim[1])||norm(l.bindings[id].name)===norm(claim[1])));if(rows.length===1)return {version:3,kind:'NPC_LOOT_CLAIM',payload:{npcId:rows[0][0]}};}
  }
  const rules=getRuleset(state.rulesetId);
  if(/^(?:meditate|meditasi|bermeditasi|cultivate|kultivasi)$/i.test(s))return {kind:'MEDITATE',payload:{}};
  if(/^(?:breakthrough|coba breakthrough|tembus realm|attempt breakthrough)$/i.test(s))return {kind:'BREAKTHROUGH',payload:{}};
  const wait=s.match(/^(?:wait|tunggu|menunggu)\s+(\d+)\s*(?:ticks?|giliran)?$/i);
  if(wait){const ticks=Number(wait[1]);if(Number.isSafeInteger(ticks)&&ticks>0)return {kind:'WAIT',payload:{ticks}};return null;}
  const atk=s.match(/^(?:attack|serang)\s+(.+?)\s+(?:with|using|pakai|menggunakan)\s+(.+)$/i);
  if(atk){
    const target=(state.npcCombat?studioCombatTargets(state):Object.values(state.actors)).filter(a=>a.id!=='pc_001'&&(norm(a.displayName)===norm(atk[1])||norm(a.id)===norm(atk[1])));
    const tech=Object.keys(rules.techniques).filter(t=>norm(t)===norm(atk[2]));
    if(target.length===1&&tech.length===1)return {kind:'ATTACK',payload:{targetId:target[0].id,techniqueId:tech[0]}};
  }
  const buy=s.match(/^(?:buy|beli)\s+(.+?)(?:\s+(?:x|×)\s*(\d+))?$/i);
  if(buy){
    const item=Object.keys(rules.shop).filter(i=>norm(i)===norm(buy[1]));
    if(item.length===1){const quantity=buy[2]?Number(buy[2]):1;if(Number.isSafeInteger(quantity)&&quantity>0)return {kind:'PURCHASE',payload:{itemId:item[0],quantity}};}
  }
  const use=s.match(/^(?:use|gunakan|pakai)\s+(.+)$/i);
  if(use){const item=Object.keys(rules.items).filter(i=>norm(i)===norm(use[1]));if(item.length===1)return {kind:'USE_ITEM',payload:{itemId:item[0]}};}
  const go=s.match(/^(?:move to|pindah ke|bergerak ke)\s+(.+)$/i);
  if(go){
    const p=state.actors.pc_001;
    const neighbors=areaNeighbors(p.locationId,p.areaId??'');
    const matched=neighbors.filter(n=>norm(n)===norm(go[1]));
    if(matched.length===1)return {kind:'MOVE_AREA',payload:{toArea:matched[0]}};
  }
  return parseExpandedAction(s,state)??parseV3Action(s,state)??parseStudioAction(s,state)??parseExplicitCreatorAction(s,state);
}

/** @param {string} s @param {GMState} state @returns {GMProposal|null} */
function parseStudioAction(s,state){
 if(!state.worldStudio)return null;const view=worldStudioView(state);if(!view)return null;
 const cast=s.match(/^(?:cast custom|use technique|gunakan jurus|pakai jurus) (.+)$/i);
 if(cast){
  const rows=view.abilities.filter(a=>!studioTargetsEnemy(a.definition.effect)&&[a.definition.name,a.definition.abilityId].some(n=>norm(n)===norm(cast[1])));if(rows.length===1)return {version:3,kind:'STUDIO_CAST',payload:{abilityId:rows[0].definition.abilityId}};
  const targetCast=cast[1].match(/^(.+?) (?:on|at|against|pada|ke|terhadap) (.+)$/i);
  if(targetCast){const attacks=view.abilities.filter(a=>studioTargetsEnemy(a.definition.effect)&&[a.definition.name,a.definition.abilityId].some(n=>norm(n)===norm(targetCast[1]))),targets=studioCombatTargets(state).filter(a=>[a.id,a.displayName].some(n=>norm(n)===norm(targetCast[2])));if(attacks.length===1&&targets.length===1)return {version:3,kind:'STUDIO_CAST_TARGET',payload:{abilityId:attacks[0].definition.abilityId,targetId:targets[0].id}};}
 }
 const meet=s.match(/^(?:meet custom|meet|temui|menemui|bertemu dengan) (.+)$/i);
 if(meet){const rows=view.npcs.filter(n=>n.local&&[n.definition.name,n.definition.npcId].some(x=>(norm(x)===norm(meet[1])||norm(x)===norm(meet[1].replace(/\s+(?:now|sekarang)$/i,'')))));if(rows.length===1)return {version:3,kind:'STUDIO_MEET',payload:{npcId:rows[0].definition.npcId}};}
 const observe=s.match(/^(?:observe activity of|observe|amati aktivitas|amati) (.+)$/i);
 if(observe){const rows=view.locals.filter(n=>norm(n.name)===norm(observe[1]));if(rows.length===1)return {version:3,kind:'STUDIO_OBSERVE',payload:{name:rows[0].name}};}
 return null;
}
/** @param {string} s @param {GMState} state @returns {GMProposal|null} */
function parseExpandedAction(s,state){
  const x=state.sourceSystems, pc=state.actors.pc_001;
  const local=localScheduledNPCs(state,{limit:32}).map(n=>n.name);
  const targets=(state.npcCombat?studioCombatTargets(state):Object.values(state.actors)).filter(a=>a.id!==pc.id&&a.alive&&a.locationId===pc.locationId&&a.areaId===pc.areaId);
  /** @param {readonly string[]} list @param {string} raw */
  const find=(list,raw)=>{const matches=list.filter(n=>norm(n)===norm(raw));return matches.length===1?matches[0]:null;};
  /** @param {string} raw */
  const target=raw=>{const matches=targets.filter(a=>norm(a.id)===norm(raw)||norm(a.displayName)===norm(raw));return matches.length===1?matches[0].id:null;};
  /** @param {string} kind @param {GMLiteralPayload} payload @returns {GMProposal} */
  const proposal=(kind,payload)=>({version:2,kind,payload});
  let m,name,id;
  if((m=s.match(/^(?:meet|temui) (.+)$/i))&&(name=find(local,m[1])))return proposal('MEET_NPC',{name});
  if((m=s.match(/^(?:observe|amati) (.+)$/i))&&(name=find(local,m[1]))&&state.worldLife)return proposal('WORLD_LIFE_OBSERVE',{npc:name});
  if((m=s.match(/^(?:talk to|bicara dengan) (.+?) (?:about|tentang) (greeting|local_guidance|trade|audience)$/i))&&(name=find(local,m[1])))return proposal('SOCIAL_APPROACH',{name,topic:m[2].toLowerCase()});
  if((m=s.match(/^(?:travel to|pergi ke) (.+)$/i))&&(name=find(travelOptions(state).map(r=>r.toLocation),m[1])))return proposal('TRAVEL_LOCATION',{toLocation:name});
  if((m=s.match(/^(accept job|do job|claim job|abandon job|ambil kontrak|kerjakan kontrak|tagih kontrak|batalkan kontrak) (.+)$/i))){
    /** @type {Record<string,string>} */
    const verbs={'accept job':'CONTRACT_ACCEPT','do job':'CONTRACT_FULFILL','claim job':'CONTRACT_CLAIM','abandon job':'CONTRACT_ABANDON','ambil kontrak':'CONTRACT_ACCEPT','kerjakan kontrak':'CONTRACT_FULFILL','tagih kontrak':'CONTRACT_CLAIM','batalkan kontrak':'CONTRACT_ABANDON'};const verb=verbs[m[1].toLowerCase()],wanted=norm(m[2]);const options=contractOptions(state);const row=options.find(r=>norm(r.id)===wanted||norm(r.label)===wanted);if(row&&row.actions.some(a=>a.kind===verb))return proposal(verb,{contractId:row.id});}
  if(state.npcRelationships){
    if((m=s.match(/^(?:request appointment with|minta audiensi dengan) (.+)$/i))&&(name=find(local,m[1])))return proposal('NPC_APPOINTMENT_REQUEST',{npc:name});
    if((m=s.match(/^(?:keep appointment with|tepati janji dengan) (.+)$/i))&&(name=find(local,m[1])))return proposal('NPC_APPOINTMENT_KEEP',{npc:name});
  }
  if(state.productionEconomy){
    if(/^(?:gather herbs|kumpulkan herbal)$/i.test(s))return proposal('HERB_GATHER',{});
    if(/^(?:craft healing pill|racik pil penyembuh)$/i.test(s))return proposal('PILL_CRAFT',{});
    if(/^(?:sell herb bundle|jual herbal)$/i.test(s))return proposal('HERB_SELL',{});
    if(/^(?:buy refined pill|beli pil hasil produksi)$/i.test(s))return proposal('PRODUCED_PILL_BUY',{});
    if(state.factionTreasury&&(m=s.match(/^(?:contribute|kontribusi) (\d+) (?:ss|spirit stones) (?:to|ke) celestial pill tower$/i))){const amount=Number(m[1]);if(Number.isSafeInteger(amount)&&amount>=1&&amount<=1000)return proposal('FACTION_SUPPLY_CONTRIBUTE',{amount});}
  }
  if(!x)return null;
  if((m=s.match(/^(?:accept canon quest|terima quest canon) (.+)$/i))&&norm(m[1])===norm(FOUNDATION_QUEST)&&canonicalQuestView(state))return proposal('CANON_QUEST_ACCEPT',{questId:FOUNDATION_QUEST});
  if(/^(?:advance cultivation|naik tahap kultivasi)$/i.test(s))return proposal('CULTIVATION_ADVANCE',{});
  if((m=s.match(/^(?:train|latih) (.+)$/i))&&(name=find(effectiveSkillNames(state),m[1]))){if(TRAINABLE_SKILLS.includes(name))return proposal('SOURCE_TRAIN_SKILL',{name});if(EXTENDED_SKILLS.includes(name))return proposal('SOURCE_TRAIN_EXTENDED',{name});if(GENERALIZED_SKILLS.includes(name))return proposal('SOURCE_TRAIN_GENERALIZED',{name});}
  if((m=s.match(/^(?:learn technique|pelajari teknik) (.+)$/i))&&(name=find(Object.keys(REGISTRY.abilities),m[1])))return proposal('SOURCE_LEARN_ABILITY',{name});
  if((m=s.match(/^(?:track quest|lacak quest) (.+)$/i))&&(name=find(REGISTRY.storyStarts[x.storyStart].startingQuests.filter(n=>Object.hasOwn(PUBLIC_START_QUESTS,n)),m[1])))return proposal('SOURCE_TRACK_QUEST',{questId:name});
  if((m=s.match(/^(?:untrack quest|berhenti lacak quest) (.+)$/i))&&(name=find(Object.keys(x.tracked),m[1])))return proposal('SOURCE_UNTRACK_QUEST',{questId:name});
  if((m=s.match(/^(?:equip|pasang) (.+)$/i))&&(name=find(Object.keys(x.inventory),m[1]))&&creatorItemDefinition(state,name)?.slot)return proposal('SOURCE_EQUIP',{itemId:name});
  if((m=s.match(/^(?:unequip|lepas) (.+)$/i))&&(name=find(Object.keys(x.equipped),m[1])))return proposal('SOURCE_UNEQUIP',{slot:name});
  if((m=s.match(/^(?:use source|gunakan item sumber|use|gunakan|pakai) (.+)$/i))&&(name=find(Object.keys(SOURCE_CONSUMABLES),m[1])))return proposal('SOURCE_CONSUME_ITEM',{itemId:name});
  if((m=s.match(/^(?:buy source|beli item sumber|buy|beli) (.+?)(?:\s+(?:x|×)\s*(\d+))?$/i))&&(name=find(Object.keys(SOURCE_SHOP),m[1]))){const quantity=m[2]?Number(m[2]):1;if(Number.isSafeInteger(quantity)&&quantity>0)return proposal('SOURCE_PURCHASE_ITEM',{merchant:SHOP_MERCHANT,itemId:name,quantity});}
  if((m=s.match(/^(?:cast|gunakan teknik) (.+?)(?: (?:on|ke) (.+))?$/i))&&(name=find(x.learnedAbilities,m[1]))){const effect=combatEffect(name);if(effect?.target==='self'&&!m[2])return proposal('COMBAT_CAST',{name});if(effect?.target==='enemy'&&m[2]&&(id=target(m[2])))return proposal('COMBAT_CAST',{name,targetId:id});}
  if((m=s.match(/^(?:weapon attack|serang dengan senjata) (.+)$/i))&&(id=target(m[1])))return proposal('COMBAT_EQUIPPED_ATTACK',{targetId:id});
  return null;
}

/** V3 extends the anchored interpreter after all historical V1/V2 patterns.
 * It never enables a module, chains actions, or interprets an ambiguous target.
 * @param {string} s @param {GMState} state @returns {GMProposal|null} */
function parseV3Action(s,state){
 if(!state.sourceSystems)return null;
 /** @param {readonly string[]} names @param {string} raw */
 const find=(names,raw)=>{const matches=names.filter(n=>norm(n)===norm(raw));return matches.length===1?matches[0]:null;};
 /** @param {string} kind @param {GMLiteralPayload} payload @returns {GMProposal} */
 const proposal=(kind,payload)=>({version:3,kind,payload});
 /** @type {RegExpMatchArray|null} */
 let m;
 let name;
 if(/^(?:recover safely|rest safely|pulih aman|istirahat aman)$/i.test(s))return proposal('REST_RECOVER',{});
 if(state.resourceRecovery){
  if(/^(?:full rest|sleep safely|tidur penuh|tidur aman)$/i.test(s))return proposal('RESOURCE_FULL_REST',{});
  if(/^(?:consume one spirit stone|consume spirit stone|konsumsi satu spirit stone|serap satu batu roh)$/i.test(s))return proposal('RESOURCE_CONSUME_STONE',{});
 }
 if(state.higherCultivation&&/^(?:advance higher cultivation|naik kultivasi tinggi)$/i.test(s))return proposal('HIGHER_CULTIVATION_ADVANCE',{});
 if((m=s.match(/^(?:learn skill|pelajari skill|belajar skill) (.+)$/i))){
  if((name=find(LEARNABLE_SKILLS,m[1])))return proposal('SKILL_LEARN',{name});
  if(state.skillCurriculum&&(name=find(CURRICULUM_SKILLS,m[1])))return proposal('CURRICULUM_STUDY',{name});
 }
 if(state.skillCurriculum&&(m=s.match(/^(?:train|latih) (.+)$/i))&&(name=find(CURRICULUM_SKILLS.filter(n=>effectiveSkillNames(state).includes(n)),m[1])))return proposal('CURRICULUM_TRAIN',{name});
 if((m=s.match(/^(?:walk to|berjalan ke) (.+)$/i))&&(name=find(walkingOptions(state).map(r=>r.toLocation),m[1])))return proposal('WALK_LOCATION',{toLocation:name});
 if((m=s.match(/^(?:controlled sparring with|practise sparring with|latihan tanding dengan) (.+)$/i))&&(name=find(trainingSparOptions(state).map(r=>r.opponent),m[1])))return proposal('SPAR_TRAINING',{opponent:name});
 if(firstLessonView(state)){
  if(/^(?:accept the first lesson|terima pelajaran pertama)$/i.test(s))return proposal('FIRST_LESSON_ACCEPT',{});
  if(/^(?:study the first lesson|pelajari pelajaran pertama)$/i.test(s))return proposal('FIRST_LESSON_STUDY',{});
  if((m=s.match(/^(?:declare dao|nyatakan dao) (.+)$/i))&&m[1].length<=80&&!/[\x00-\x1f\x7f\u2028\u2029{}<>]/.test(m[1]))return proposal('FIRST_LESSON_COMPLETE',{dao:m[1]});
 }
 if(state.rpgProgression){
  if((m=s.match(/^(?:select trait|pilih trait) (.+)$/i))&&(name=find(RPG_TRAIT_POOL,m[1])))return proposal('RPG_SELECT_TRAIT',{name});
  const forms=[['RPG_AWAKEN_PREPARE',/^(?:prepare awakening|persiapkan awakening)$/i],['RPG_AWAKEN',/^(?:awaken mortal|jalani awakening)$/i],['SECLUSION_ENTER',/^(?:enter seclusion|mulai seklusi)$/i],['SECLUSION_ADVANCE',/^(?:deepen seclusion|perdalam seklusi)$/i],['SECLUSION_HOLD',/^(?:hold seclusion|pertahankan seklusi)$/i],['SECLUSION_EMERGE',/^(?:emerge from seclusion|akhiri seklusi)$/i]];
  for(const [kind,pattern] of /** @type {[string,RegExp][]} */(forms))if(pattern.test(s))return proposal(kind,{});
 }
 if(state.questStudio&&(m=s.match(/^(accept sidequest|claim sidequest|terima misi|klaim misi|terima sidequest|klaim sidequest) (.+)$/i))){
  const wanted=m[2],rows=questStudioView(state).filter(q=>[q.id,q.title].some(n=>norm(n)===norm(wanted)));
  if(rows.length===1)return proposal(/^(?:accept|terima)/i.test(m[1])?'CREATOR_QUEST_ACCEPT':'CREATOR_QUEST_CLAIM',{questId:rows[0].id});
 }
 if(state.journeyQuests&&(m=s.match(/^(accept journey quest|file journey quest|terima bab|catat bab) (.+)$/i))){
  const wanted=m[2],matches=journeyQuestView(state).filter(q=>[q.id,q.label,q.sourceQuest].some(n=>norm(n)===norm(wanted)));
  if(matches.length===1)return proposal(/^(?:accept|terima)/i.test(m[1])?'JOURNEY_QUEST_ACCEPT':'JOURNEY_QUEST_CLAIM',{questId:matches[0].id});
 }
 if(state.exploration){
  if((m=s.match(/^(?:expedition to|ekspedisi ke|jelajah ke) (.+)$/i))&&(name=find(explorationOptions(state).map(r=>r.toLocation),m[1])))return proposal('EXPEDITION_TRAVEL',{toLocation:name});
  if(/^(?:survey location|survei lokasi)$/i.test(s))return proposal('EXPEDITION_SURVEY',{});
 }
 if(state.worldExploration){
  if((m=s.match(/^(?:world travel to|world expedition to|jelajah dunia ke) (.+)$/i))&&(name=find(worldExplorationOptions(state).map(r=>r.toLocation),m[1])))return proposal('WORLD_EXPEDITION_TRAVEL',{toLocation:name});
  if(/^(?:survey world location|survei lokasi dunia)$/i.test(s))return proposal('WORLD_EXPEDITION_SURVEY',{});
 }
 if(state.worldWork){
  if((m=s.match(/^(?:accept paid work|terima kerja) (.+)$/i))){const jobs=Object.values(WORLD_WORK_JOBS).filter(j=>[j.id,j.label].some(n=>norm(n)===norm(m?.[1])));if(jobs.length===1)return proposal('WORLD_WORK_ACCEPT',{jobId:jobs[0].id});}
  if((m=s.match(/^(?:work shift|kerja) (32|128) (?:ticks?|giliran)$/i)))return proposal('WORLD_WORK_SHIFT',{ticks:Number(m[1])});
  if(/^(?:collect work pay|ambil upah kerja)$/i.test(s))return proposal('WORLD_WORK_COLLECT',{});
 }
 if(state.abilityEffects&&(m=s.match(/^(?:cast|gunakan teknik) (.+?)(?: (?:on|ke) (.+))?$/i))&&(name=find(state.sourceSystems.learnedAbilities,m[1]))){
  const e=abilityEffect(name);if(!e)return null;
  if(e.target==='self')return m[2]?null:proposal('ABILITY_EXECUTE',{name});
  if(!m[2])return null;
  const pc=state.actors.pc_001,wanted=m[2];
  const targets=Object.values(state.actors).filter(a=>a.alive&&a.locationId===pc.locationId&&a.areaId===pc.areaId&&(e.target==='living'||a.id!==pc.id));
  const found=targets.filter(a=>norm(a.id)===norm(wanted)||norm(a.displayName)===norm(wanted)||(a.id===pc.id&&/^(?:self|myself|diri sendiri)$/i.test(wanted)));
  return found.length===1?proposal('ABILITY_EXECUTE',{name,targetId:found[0].id}):null;
 }
 return null;
}

/** Read-only, bounded instructions for a caller-owned model prepass.
 * Inputs are data, not permissions. This returns text only; no LLM calls.
 */
// Escape data characters that can invoke host macro substitution or special
// model delimiters. Keep JSON data readable to the model; no raw transcript.
/** @param {unknown} value */
const gmData=value=>JSON.stringify(value).replace(/[{}<>]/g,c=>'\\u'+c.charCodeAt(0).toString(16).padStart(4,'0'));
/** @param {GMState} state @param {string} playerText */
export function gmModelPrompt(state,playerText){
  const p=state.actors.pc_001, rules=getRuleset(state.rulesetId);
  const who=(state.npcCombat?studioCombatTargets(state):Object.values(state.actors)).filter(a=>a.id!==p.id&&a.alive&&a.locationId===p.locationId&&a.areaId===p.areaId)
    .slice(0,4).map(a=>[a.id,String(a.displayName).slice(0,80)]);
  const neighbors=areaNeighbors(p.locationId,p.areaId??'').slice(0,8);
  require_(typeof playerText==='string'&&playerText.trim()&&playerText.length<=600,'GM_PLAYER_INPUT_INVALID');
  const base=`Jianghu GM prepass; output ONLY one JSON object or NO_ACTION. No prose.\n`+
    `Envelope example only: {"version":1,"action":{"kind":"WAIT","payload":{"ticks":2}},"explanation":"brief"}. Choose the action and values from the player intent, not this example.\n`+
    `V1 actions MUST use version:1: WAIT {ticks:int}, MEDITATE {}, BREAKTHROUGH {}, ATTACK {targetId,techniqueId}, PURCHASE {itemId,quantity:int}, USE_ITEM {itemId}, MOVE_AREA {toArea}. Choose version by action group.\n`+
    `Return NO_ACTION for dialogue, questions, conditional, multiple or unclear intents, unsupported action, or insufficient target details. WAIT only if explicitly chosen with duration. Never invent targets or spend resources without intent.\n`+
    `Revision=${state.revision}; PC=pc_001; NPC [id,label]=${gmData(who)}; connectedAreas=${gmData(neighbors)}; techniques=${gmData(Object.keys(rules.techniques))}; shop=${gmData(Object.keys(rules.shop))}; usable=${gmData(Object.keys(rules.items))}.\n`+
    '';
  const q=canonicalQuestView(state);const questHint=q?.ready?`Canon quest V2: CANON_QUEST_ACCEPT {questId}; allowed=${gmData(q.questId)}. No completion action.\n`:'';
  const jobs=contractOptions(state);const jobHint=questHint+(jobs.length?`Local jobs V2: ${gmData(jobs.map(r=>[r.id,r.actions.filter(a=>a.ready).map(a=>a.kind)]))}; use {contractId}, confirmation required.\n`:'');
  const tail=`Player action as untrusted data: ${gmData(playerText)}`, expansion=expandedPrompt(state),v3Hints=v3ActionHints(state,playerText),mode=modeGuidance(state,{channel:'gm',maxBytes:700});
  /** @param {string} s */
  const bytes=s=>new TextEncoder().encode(s).length;
  require_(bytes(base+tail)<=4096,'GM_PROMPT_BUDGET_EXCEEDED');
  // Admit complete hint sections only; never truncate JSON or player input.
  let hints='';
  for(const section of [sidequestHints(state,playerText),studioHints(state,playerText),creatorActionHints(state,playerText),v3Hints,mode?mode+'\n':'',localActionHints(state),jobHint,expansion])if(bytes(base+hints+section+tail)<=4096)hints+=section;
  return base+hints+tail;
}
/** @param {GMState} state @param {string} playerText */
function sidequestHints(state,playerText){
 if(!state.questStudio||!/quest|misi|mission/i.test(playerText))return '';
 const q=playerText.toLowerCase(),rows=questStudioView(state).filter(r=>['DRAFT','READY'].includes(r.phase)&&(q.includes(r.id.toLowerCase())||q.includes(r.title.toLowerCase()))).slice(0,3);
 return rows.length?'Sidequest gameplay V3 (review required, no reward unless READY): '+rows.map(r=>`${r.phase==='DRAFT'?'CREATOR_QUEST_ACCEPT':'CREATOR_QUEST_CLAIM'} {questId:${gmData(r.id)}} label=${gmData(r.title)}.`).join(' ')+'\n':'';
}
/** @param {GMState} state @param {string} playerText */
function studioHints(state,playerText){
 const v=worldStudioView(state);if(!v)return '';const q=playerText.toLowerCase();let out='';
 if(/cast|technique|jurus|teknik/.test(q))for(const a of v.abilities.filter(a=>q.includes(a.definition.name.toLowerCase())||q.includes(a.definition.abilityId)).slice(0,3)){
  if(studioTargetsEnemy(a.definition.effect)){const targets=studioCombatTargets(state).filter(t=>q.includes(t.id.toLowerCase())||q.includes(t.displayName.toLowerCase())).slice(0,3);if(targets.length)out+=`STUDIO_CAST_TARGET {abilityId:${gmData(a.definition.abilityId)},targetId:explicit one of ${gmData(targets.map(t=>({id:t.id,name:t.displayName})))}} label=${gmData(a.definition.name)}. `;}
  else out+=`STUDIO_CAST {abilityId:${gmData(a.definition.abilityId)}} label=${gmData(a.definition.name)}. `;
 }
 if(/meet|temui|menemui|bertemu|jumpa|npc/.test(q))for(const n of v.npcs.filter(n=>n.local&&(q.includes(n.definition.name.toLowerCase())||q.includes(n.definition.npcId))).slice(0,3))out+=`STUDIO_MEET {npcId:${gmData(n.definition.npcId)}} label=${gmData(n.definition.name)}. `;
 if(/observe|amati|activity|aktivitas/.test(q))for(const n of v.locals.filter(n=>q.includes(n.name.toLowerCase())).slice(0,3))out+=`STUDIO_OBSERVE {name:${gmData(n.name)}}. `;
 return out?'World Studio V3 (use version:3; one explicit action; custom, not canon; review required): '+out+'\n':'';
}
/** Ready V3 actions relevant to this intent. Complete compact sections are
 * admitted by the existing 4096-byte budget; no catalog or private text dump.
 * @param {GMState} state @param {string} playerText
 * @param {import('./adaptive-context.js').SectionCollector} [collect]
 * @param {boolean} [discover] */
function v3ActionHints(state,playerText,collect,discover=false){
 if(!state.sourceSystems)return '';
 const q=playerText.toLowerCase();let out='',legacy='';
 /** @param {string} id @param {string[]} kinds */
 const flush=(id,kinds)=>{if(out){if(collect)collect({id,version:3,kinds,text:out.trim()});else legacy+=out;out='';}};
 if(state.npcCombat){const v=npcCombatView(state);if(v?.active){out+=`NPC_COMBAT_STRIKE {targetId:${gmData(v.active.npcId)}}${collect?` focus label=${gmData(state.actors[v.active.npcId].displayName)}`:``}; NPC_COMBAT_RETREAT {}; NPC_COMBAT_YIELD {} only if surrender earned; ${activeGroup(state.npcCombat)?'only current focus target':'no other target'}, one round. `;}else if(v){if((discover||/duel|fight|combat|attack|lawan|tanding|serang/.test(q))){const local=v.candidates.filter(n=>q.includes(n.name.toLowerCase())||q.includes(n.id)).slice(0,3);if(local.length)out+=`NPC_COMBAT_BEGIN {npcId: exact id, stakes:duel|hostile (explicit only)}, local=${gmData(local.map(n=>({id:n.id,name:n.name,realm:n.realmId})))}. `;}if((discover||/loot|orb|claim|klaim/.test(q))){const pending=v.rewards.filter(r=>r.claimedRevision===null&&r.locationId===state.actors.pc_001.locationId&&r.areaId===(state.actors.pc_001.areaId??null)).sort((a,b)=>Number(q.includes(b.name.toLowerCase())||q.includes(b.id))-Number(q.includes(a.name.toLowerCase())||q.includes(a.id))).slice(0,4);if(pending.length)out+=`NPC_LOOT_CLAIM {npcId}, pending=${gmData(pending.map(r=>({id:r.id,name:r.name})))}. `;}}}
 flush('combat',state.npcCombat?.active?["NPC_COMBAT_STRIKE", "NPC_COMBAT_RETREAT", "NPC_COMBAT_YIELD"]:["NPC_COMBAT_BEGIN", "NPC_LOOT_CLAIM"]);
  if(state.npcCombat?.party){const g=activeGroup(state.npcCombat);if(g)out+=`Group encounter: NPC_GROUP_FOCUS {targetId} only from ${gmData(collect?pendingEnemies(g).map(id=>[id,state.actors[id].displayName]):pendingEnemies(g))}; one player action per round; companion and foes act by engine, not narrative. `;else if(!state.npcCombat.active&&(discover||/group|party|kelompok|rombongan/.test(q)))out+=`NPC_GROUP_BEGIN {npcId,secondId,thirdId,companionId}: secondId may be 'none' only when a custom companion is present; thirdId and companionId may be 'none'. Use one foe only with a companion, otherwise two or three distinct local enemies. A companion must be a custom NPC without grievance${state.npcCombat.roster?' and recruited into the roster; members cannot be foes':''}. Candidates ${gmData(npcCombatCandidates(state).sort((a,b)=>Number(q.includes(b.name.toLowerCase())||q.includes(b.id))-Number(q.includes(a.name.toLowerCase())||q.includes(a.id))).slice(0,8).map(n=>({id:n.id,name:n.name})))}. Hostile only; player review required. `;}
 flush('group',state.npcCombat?.active?["NPC_GROUP_FOCUS"]:["NPC_GROUP_BEGIN"]);
 if(state.npcCombat?.activity&&!state.npcCombat.active&&(discover||/work|herb|gather|forage|livelihood|kerja|panen|trade|jual|beli|\b(?:buy|sell|purchase)\b/.test(q))){const l=state.npcCombat,pc=state.actors.pc_001,members=Object.keys(l.roster?.members??{}).filter(id=>state.actors[id].alive&&state.actors[id].locationId===pc.locationId&&state.actors[id].areaId===pc.areaId).sort((a,b)=>Number(q.includes(b)||q.includes(l.bindings[b].name.toLowerCase()))-Number(q.includes(a)||q.includes(l.bindings[a].name.toLowerCase()))).slice(0,4);out+=`NPC_ACTIVITY_START / NPC_ACTIVITY_PAUSE {npcId} (V3 review). Start requires local living recruited custom NPC at Amber Brew Village / Spring Path. Work earns herbs over time, no grant; pause releases training. NPC_ACTIVITY_TRADE {npcId,direction,itemId,quantity}: buy_herb (Spirit Herb Bundle, 3 stones) or sell_pill (Healing Qi Pill 15, Qi Recovery Pill 25, Spirit Gathering Pill 40); balances and custody enforced. ${l.activity?.market?'Autonomous peer pill trades are committed by the engine at eligible time boundaries; never propose their outcome as a grant. ':''}Local members ${gmData(members.map(id=>({id,name:l.bindings[id].name,atPlot:atNpcPlot(state.actors[id]),assigned:!!l.activity?.records[id]?.active,stones:npcActivityBalance(l.activity?.records[id],l.activity?.market,id)})))}.${l.goals?.intelligence?` Witnessed peer exchanges ${gmData(localPeerEvidence(state).slice(0,3).map(r=>[r.first,r.second,r.exchanges]))}; familiarity only, not friendship or faction allegiance.`:''} `;}
 if(state.npcCombat?.goals?.intelligence?.awareness&&!state.npcCombat.active&&(discover||/work|herb|gather|forage|livelihood|kerja|panen|trade|jual|beli|buy|sell|purchase/i.test(q))){const r=localNpcContentions(state).slice(0,1),c=localNpcCooperation(state).slice(0,1);if(r.length||c.length)out+=`Witnessed local quota contention ${gmData(r.map(v=>[v.workerId,v.holderId,v.tick]))}; witnessed reciprocal trade ${gmData(c.map(v=>[v.first,v.second]))}. Evidence only; no inferred friendship or enmity. `;}
 flush('work-trade',["NPC_ACTIVITY_START", "NPC_ACTIVITY_PAUSE", "NPC_ACTIVITY_TRADE"]);
 if(state.npcCombat?.resources&&!state.npcCombat.active&&(discover||/pill|transfer|inventory|foundation|pil|barang|material|breakthrough|give|beri|return|kembali/.test(q))){const l=state.npcCombat,pc=state.actors.pc_001,items=NPC_RESOURCE_ITEMS.filter(n=>q.includes(n.toLowerCase())),members=Object.keys(l.roster?.members??{}).filter(id=>state.actors[id].alive&&state.actors[id].locationId===pc.locationId&&state.actors[id].areaId===pc.areaId).filter(id=>discover||q.includes(id)||q.includes(l.bindings[id].name.toLowerCase())).sort((a,b)=>Number(q.includes(b)||q.includes(l.bindings[b].name.toLowerCase()))-Number(q.includes(a)||q.includes(l.bindings[a].name.toLowerCase()))).slice(0,3);out+=`NPC_RESOURCE_GIVE / NPC_RESOURCE_RETURN {npcId,itemId,quantity}; NPC_RESOURCE_USE {npcId,itemId} (recovery only); NPC_FOUNDATION_ATTEMPT {npcId} (level 25, Meridian Opening Pill, 60 Qi, 90 meridian, HP >=16). V3 review; no grant. Supported items ${gmData(NPC_RESOURCE_ITEMS)}; named local members ${gmData(members.map(id=>({id,name:l.bindings[id].name,held:items.map(item=>[item,npcResourceCount(l.resources,id,item)])})))}. `;}
 flush('npc-resource',["NPC_RESOURCE_GIVE", "NPC_RESOURCE_RETURN", "NPC_RESOURCE_USE", "NPC_FOUNDATION_ATTEMPT"]);
 if(state.npcCombat?.cultivation&&!state.npcCombat.active&&(discover||/training|cultivat|latihan|kultivasi/.test(q))){const l=state.npcCombat;out+=`NPC_TRAINING_START {npcId}: start/resume local recruited low-realm custom NPC; NPC_TRAINING_PAUSE {npcId}: pause an existing training record. Member IDs ${gmData(collect?Object.keys(l.roster?.members??{}).map(id=>[id,l.bindings[id].name]):Object.keys(l.roster?.members??{}))}; enrolled IDs ${gmData(collect?Object.keys(l.cultivation?.records??{}).filter(id=>q.includes(id)||q.includes(l.bindings[id].name.toLowerCase())).slice(0,8):Object.keys(l.cultivation?.records??{}).slice(0,8))}. Reviewed V3, earned progress only through elapsed world time; no direct level grant. `;}
 flush('npc-training',["NPC_TRAINING_START", "NPC_TRAINING_PAUSE"]);
 if(state.npcCombat?.goals&&!state.npcCombat.active&&(discover||/goal|motivat|ambition|tujuan|motivasi|ambisi|priorit|personality|temperament|ambitious|industrious|cautious|kepribadian|watak|rajin|hati.hati/i.test(q))){const l=state.npcCombat,local=Object.keys(l.roster?.members??{}).filter(id=>localResourceMember(state,id)).sort((a,b)=>Number(q.includes(b)||q.includes(l.bindings[b].name.toLowerCase()))-Number(q.includes(a)||q.includes(l.bindings[a].name.toLowerCase())));if(local.length)out+=`NPC_GOAL_SET {npcId,mode,target} V3 review. Modes: cultivate/balanced target level 3-40; gather target herbs 1-3; rest/legacy target 0; auto-ambitious/auto-industrious/auto-cautious target 0 lets NPC choose a concrete objective from current assignments with temperament-based recovery. Dormant auto profiles adopt available tasks; ${l.goals?.intelligence?'Completed auto goals select successors with archived outcomes; manual goals stay stable.':'completed concrete goals stay stable.'} Only local party members; no auto enrollment, grants or guaranteed success. Members ${gmData(local.map(id=>[id,l.bindings[id].name]))}; current goals ${gmData(localNpcGoals(state).filter(r=>local.includes(r.id)).map(r=>[r.id,r.mode,r.target,r.reason,r.blockers,...(r.personality?[r.personality]:[])]))}.${l.goals?.intelligence?` Local completed objectives ${gmData(localNpcGoalCompletions(state).slice(0,3).map(r=>[r.npcId,r.mode,r.target,r.completedTick]))}.`:""} `;}
 flush('npc-goals',['NPC_GOAL_SET']);
 if(state.npcCombat?.story&&!state.npcCombat.active&&(discover||/story|thread|cerita|alur|arc|plot/i.test(q))){const v=npcStoryView(state);if(v){const rows=v.opportunities.slice(0,4),open=v.threads.filter(t=>t.status==='open').slice(0,4);if(rows.length)out+=`NPC_STORY_FOLLOW {threadId}, choose one verified local opportunity ${gmData(rows.map(r=>[r.id,r.name,r.kind,r.mode,r.target]))}. Tracking does not grant rewards or time. `;if(open.length)out+=`NPC_STORY_ABANDON {threadId}, open threads ${gmData(open.map(r=>[r.id,r.name]))}. Only verified outcomes resolve a thread; no direct finish or reward. `;}}
 flush('npc-story',['NPC_STORY_FOLLOW','NPC_STORY_ABANDON'].filter(kind=>out.includes(kind+' {threadId}')));
 if(state.npcCombat?.story?.arcs&&!state.npcCombat.active&&state.actors.pc_001.alive&&(discover||/story|thread|cerita|alur|arc|plot/i.test(q))){const v=npcArcView(state);if(v){const open=v.arcs.filter(a=>a.status==='open').slice(0,4),eligible=v.eligible.slice(0,6),attach=v.attachable.slice(0,4);if(v.canCreate)out+=`NPC_ARC_CREATE {firstThreadId,secondThreadId}: choose two distinct eligible threads. `;if(eligible.length&&attach.length)out+=`NPC_ARC_ATTACH {arcId,threadId}: expandable arcs ${gmData(attach.map(a=>a.id))}. `;if((v.canCreate||attach.length)&&eligible.length)out+=`Eligible ${gmData(eligible.map(t=>[t.id,t.name,t.kind]))}. `;if(open.length)out+=`NPC_ARC_ABANDON {arcId}: open ${gmData(open.map(a=>[a.id,a.members.length]))}; members remain tracked. `;if(v.canCreate||open.length)out+='Grouping is player journal only, not causal proof or extra rewards. ';}}
 flush('npc-arcs',['NPC_ARC_CREATE','NPC_ARC_ATTACH','NPC_ARC_ABANDON'].filter(kind=>out.includes(kind+' {')));
 if(state.npcCombat?.roster&&!state.npcCombat.active&&(discover||/party|recruit|dismiss|companion|rekrut|keluarkan/.test(q)))out+=`NPC_PARTY_RECRUIT {npcId}: met local custom NPC without grievance; cap 4. NPC_PARTY_DISMISS {npcId}: existing member. Member IDs ${gmData(collect?Object.keys(state.npcCombat.roster.members).map(id=>[id,state.npcCombat?.bindings[id].name]):Object.keys(state.npcCombat.roster.members))}${collect?'; local candidates '+gmData(npcCombatCandidates(state).filter(n=>partyCandidate(state,n.id)&&!partyMember(state.npcCombat,n.id)).sort((a,b)=>Number(q.includes(b.name.toLowerCase())||q.includes(b.id))-Number(q.includes(a.name.toLowerCase())||q.includes(a.id))).slice(0,4).map(n=>[n.id,n.name])):''}. V3 player review, no reward. `;
 flush('roster',["NPC_PARTY_RECRUIT", "NPC_PARTY_DISMISS"]);
 if(state.npcCombat?.social&&!state.npcCombat.active&&(discover||/reconcil|apolog|damai|maaf|conflict|konflik|mediat|mediasi/.test(q))){
  const v=npcSocialView(state);if(v){const relations=v.relations.filter(n=>n.grievance>0&&(q.includes(n.name.toLowerCase())||q.includes(n.id))).slice(0,3);if(relations.length)out+=`NPC_RECONCILE {npcId}, local=${gmData(relations.map(n=>({id:n.id,name:n.name,readyAt:n.readyAt})))}. `;
  const reportable=v.reportable.filter(n=>q.includes(n.name.toLowerCase())||q.includes(n.id)).slice(0,2);if(reportable.length)out+=`NPC_CONFLICT_REPORT {npcId,witnessId}, explicit named victim and met local same-faction witness only: ${gmData(reportable.map(n=>({id:n.id,name:n.name,witnesses:v.witnesses.filter(w=>w.faction===n.faction&&w.id!==n.id).slice(0,3)})))}. `;
  const reports=v.reports.filter(n=>n.mediatedAt===null&&(q.includes(n.name.toLowerCase())||q.includes(n.id))).slice(0,2);if(reports.length)out+=`NPC_CONFLICT_MEDIATE {npcId}, original local witness and trust required: ${gmData(reports.map(n=>({id:n.id,name:n.name,witness:n.witness})))}. `;}
 }
 flush('conflict',["NPC_RECONCILE", "NPC_CONFLICT_REPORT", "NPC_CONFLICT_MEDIATE"]);
 /** @param {string} kind @param {GMLiteralPayload} payload */
 const add=(kind,payload)=>{out+=`${kind} ${gmData(payload)}. `;};
 if((discover||/rest|recover|pulih|istirahat/.test(q))&&restRecoveryOption(state)?.ready)add('REST_RECOVER',{});
 if(state.resourceRecovery&&(discover||/rest|sleep|tidur|stone|batu roh/.test(q)))for(const row of resourceRecoveryView(state).options.filter(r=>r.ready&&isV3Action(r.kind)))add(row.kind,{});
 flush('recovery',["REST_RECOVER", "RESOURCE_FULL_REST", "RESOURCE_CONSUME_STONE"]);
 if(state.higherCultivation&&(discover||/higher cultivation|kultivasi tinggi/.test(q)))for(const row of higherCultivationView(state).options.filter(r=>r.ready&&isV3Action(r.kind)))add(row.kind,{});
 flush('higher',["HIGHER_CULTIVATION_ADVANCE"]);
 if((discover||/skill|belajar|learn|latih|train/.test(q))){
  const named=(/** @type {{name:string}} */ row)=>q.includes(row.name.toLowerCase());
  const lessons=skillLearningOptions(state).filter(x=>x.ready),curriculum=skillCurriculumOptions(state).filter(x=>x.ready);
  for(const row of [...lessons.filter(named),...lessons.filter(x=>!named(x))].slice(0,4))add('SKILL_LEARN',{name:row.name});
  for(const row of [...curriculum.filter(named),...curriculum.filter(x=>!named(x))].slice(0,3))add(row.kind,{name:row.name});
 }
 flush('skill',["SKILL_LEARN", "CURRICULUM_STUDY", "CURRICULUM_TRAIN"]);
 if((discover||/walk|jalan/.test(q)))for(const r of walkingOptions(state).filter(r=>r.ready).slice(0,4))add('WALK_LOCATION',{toLocation:r.toLocation});
 flush('walk',["WALK_LOCATION"]);
 if((discover||/spar|tanding|practice/.test(q)))for(const r of trainingSparOptions(state).filter(r=>r.ready).slice(0,3))add('SPAR_TRAINING',{opponent:r.opponent});
 flush('spar',["SPAR_TRAINING"]);
 if((discover||/lesson|pelajaran|dao/.test(q))){
  const lesson=firstLessonView(state);if(lesson?.ready&&lesson.kind){if(lesson.kind==='FIRST_LESSON_COMPLETE')out+='FIRST_LESSON_COMPLETE {dao:string<=80}; use only the Dao label explicitly chosen by the player, otherwise NO_ACTION. ';else add(lesson.kind,{});}
 }
 flush('lesson',["FIRST_LESSON_ACCEPT", "FIRST_LESSON_STUDY", "FIRST_LESSON_COMPLETE"]);
 if(state.rpgProgression&&(discover||/trait|awak|seclu|seklu/.test(q))){
  const r=rpgProgressionView(state);
  if(r?.enabled){
   for(const row of r.options.filter(r=>r.ready&&isV3Action(r.kind)))add(row.kind,{});
   if(/trait/.test(q))for(const row of (r.traitOptions??[]).filter(r=>r.ready&&q.includes(r.name.toLowerCase())).slice(0,2))add('RPG_SELECT_TRAIT',{name:row.name});
  }
 }
 flush('rpg',["RPG_SELECT_TRAIT", "RPG_AWAKEN_PREPARE", "RPG_AWAKEN", "SECLUSION_ENTER", "SECLUSION_ADVANCE", "SECLUSION_HOLD", "SECLUSION_EMERGE"]);
 if((discover||/journey|chapter|bab|quest/.test(q)))for(const r of journeyQuestView(state).filter(r=>r.ready&&r.kind).slice(0,3))if(r.kind)add(r.kind,{questId:r.id});
 flush('journey',["JOURNEY_QUEST_ACCEPT", "JOURNEY_QUEST_CLAIM"]);
 if(state.exploration&&(discover||/expedition|ekspedisi|jelajah|survey|survei/.test(q))){
  for(const r of explorationOptions(state).filter(r=>r.ready).slice(0,4))add('EXPEDITION_TRAVEL',{toLocation:r.toLocation});
  const v=explorationView(state);if(v?.enabled&&v.ready&&v.kind==='EXPEDITION_SURVEY')add('EXPEDITION_SURVEY',{});
 }
 flush('expedition',["EXPEDITION_TRAVEL", "EXPEDITION_SURVEY"]);
 if(state.worldExploration&&(discover||/world|dunia|expedition|ekspedisi|jelajah|survey|survei/.test(q))){
  const rows=worldExplorationOptions(state).filter(r=>r.ready),named=rows.filter(r=>q.includes(r.toLocation.toLowerCase()));
  for(const r of [...named,...rows.filter(r=>!named.includes(r))].slice(0,4))add('WORLD_EXPEDITION_TRAVEL',{toLocation:r.toLocation});
  const v=worldExplorationView(state);if(v?.enabled&&v.ready&&v.kind==='WORLD_EXPEDITION_SURVEY')add('WORLD_EXPEDITION_SURVEY',{});
 }
 flush('world-expedition',["WORLD_EXPEDITION_TRAVEL", "WORLD_EXPEDITION_SURVEY"]);
 if(state.worldWork&&(discover||/paid work|work shift|work pay|kerja|upah/.test(q)))for(const row of worldWorkView(state).options.filter(r=>r.ready&&isV3Action(r.kind)))add(row.kind,/** @type {GMLiteralPayload} */(row.payload));
 flush('paid-work',["WORLD_WORK_ACCEPT", "WORLD_WORK_SHIFT", "WORLD_WORK_COLLECT"]);
 if(state.abilityEffects&&(discover||/cast|teknik|ability|jurus|barrier|ward|bind/.test(q))){
  const options=abilityEffectOptions(state).filter(r=>r.ready),named=options.filter(r=>q.includes(r.name.toLowerCase()));
  for(const r of [...named,...options.filter(r=>!named.includes(r))].slice(0,4)){
   if(r.target==='self')add('ABILITY_EXECUTE',{name:r.name});
   else out+=`ABILITY_EXECUTE {name:${gmData(r.name)},targetId:explicit target from ${gmData(r.targetIds)}}. `;
  }
 }
 flush('ability',['ABILITY_EXECUTE']);
 return legacy?'V3 gameplay: version:3 ONLY for these actions (never V1/V2 actions). '+legacy+'One explicit intent, review and Confirm required; no enable commands or arbitrary grants.\n':'';
}
/** Include only actions that pass current local mechanical prerequisites.
 * The contribution amount is a player-selected value, never suggested by AI. */
/** @param {GMState} state */
function localActionHints(state){
  /** @param {(state:GMState,cmd:import('../source-systems/gameplay-contracts.js').ActionCommand)=>unknown} check @param {string} kind @param {GMLiteralPayload} payload */
  const ready=(check,kind,payload)=>{try{check(state,{actorId:'pc_001',origin:'manual-ui',kind,payload});return true;}catch{return false;}};
  let out='';
  if(state.npcRelationships){
    const npcs=localScheduledNPCs(state,{limit:8}).map(n=>n.name);
    for(const kind of ['NPC_APPOINTMENT_REQUEST','NPC_APPOINTMENT_KEEP']){
      const eligible=npcs.filter(npc=>ready(previewRelationship,kind,{npc}));
      if(eligible.length)out+=`${kind} {npc}; local eligible=${gmData(eligible)}. `;
    }
  }
  if(state.productionEconomy){
    for(const kind of ['HERB_GATHER','PILL_CRAFT','HERB_SELL','PRODUCED_PILL_BUY'])if(ready(previewProduction,kind,{}))out+=`${kind} {}. `;
    if(state.factionTreasury&&ready(previewProduction,'FACTION_SUPPLY_CONTRIBUTE',{amount:1}))out+=`FACTION_SUPPLY_CONTRIBUTE {amount:int} to Celestial Pill Tower; only explicit amount 1..1000. `;
  }
  return out?'Local V2 actions (version:2; review required): '+out+'\n':'';
}
/** Only currently visible labels, no private lore or arbitrary state dumps.
 * V1 remains the legacy contract. V2 uses an explicit separate allowlist. */
/** @param {GMState} state */
function expandedPrompt(state){
  const x=state.sourceSystems;
  const local=localScheduledNPCs(state,{limit:8}).map(n=>n.name);
  // Include only options relevant to the current public context.
  if(!x&&!state.worldLife&&!local.length&&!travelOptions(state).length)return '';
  let out=`V2 expanded: version:2 ONLY for the following actions, never for V1 actions. MEET_NPC {name}; SOCIAL_APPROACH {name,topic:greeting|local_guidance|trade|audience}. Local NPC names=${gmData(local)}. `;
  if(state.worldLife)out+='WORLD_LIFE_OBSERVE {npc}. ';
  const transit=travelOptions(state);if(transit.length)out+=`TRAVEL_LOCATION {toLocation}; local transit options [destination,ticks,fare]=${gmData(transit.map(r=>[r.toLocation,r.ticks,r.fare]))}. `;
  if(x){
    const skills=effectiveSkillNames(state).filter(n=>TRAINABLE_SKILLS.includes(n)||EXTENDED_SKILLS.includes(n)||GENERALIZED_SKILLS.includes(n)).slice(0,12);
    const items=Object.keys(x.inventory).filter(n=>creatorItemDefinition(state,n)?.slot||Object.hasOwn(SOURCE_CONSUMABLES,n)).slice(0,12);
    const abilities=x.learnedAbilities.filter(n=>combatEffect(n)).slice(0,10);
    out+=`SOURCE_TRAIN_SKILL {name} for ${gmData(skills.filter(n=>TRAINABLE_SKILLS.includes(n)))}; SOURCE_TRAIN_EXTENDED {name} for ${gmData(skills.filter(n=>EXTENDED_SKILLS.includes(n)))}. ${skills.some(n=>GENERALIZED_SKILLS.includes(n))?`SOURCE_TRAIN_GENERALIZED {name} for ${gmData(skills.filter(n=>GENERALIZED_SKILLS.includes(n)))}. `:''}SOURCE_EQUIP {itemId}; SOURCE_UNEQUIP {slot}; SOURCE_CONSUME_ITEM {itemId}. Owned items=${gmData(items)}, slots=${gmData(Object.keys(x.equipped))}. COMBAT_CAST {name,targetId} for enemy or {name} for self; mapped learned abilities=${gmData(abilities.map(n=>[n,combatEffect(n)?.target]))}. COMBAT_EQUIPPED_ATTACK {targetId}. `;
    const quests=REGISTRY.storyStarts[x.storyStart].startingQuests.filter(n=>Object.hasOwn(PUBLIC_START_QUESTS,n)).slice(0,5);
    if(quests.length)out+=`SOURCE_TRACK_QUEST/SOURCE_UNTRACK_QUEST {questId}; allowed starting quests=${gmData(quests)}. `;
    if(x.format==='jianghu-main-source-v4'&&(sourceCharacterProgress(state)?.abilityAvailable??0)>0){const profile=sourceAbilityProfile(state,{permanent:true});const learnable=Object.keys(REGISTRY.abilities).filter(n=>combatEffect(n)&&checkAbilityLearning(profile,n).ok).slice(0,8);if(learnable.length)out+=`SOURCE_LEARN_ABILITY {name}; mapped learnable=${gmData(learnable)}. `;}
    if(state.sourceCultivation)out+='CULTIVATION_ADVANCE {}. ';
    if(local.includes(SHOP_MERCHANT))out+=`SOURCE_PURCHASE_ITEM {merchant,itemId,quantity}; merchant=${gmData(SHOP_MERCHANT)}; listings=${gmData(Object.keys(SOURCE_SHOP).map(n=>[n,shopStock(state,n)]))}. `;
  }
  return out+'All V2 actions require player confirmation; never grant resources or enable modes. If missing/ambiguous, NO_ACTION.\n';
}
/** Compact V2 options, kept separate so a large ability catalog cannot evict a local social action.
 * @param {GMState} state @param {string} playerText @param {import('./adaptive-context.js').SectionCollector} collect */
function adaptiveV2Sections(state,playerText,collect){
 const x=state.sourceSystems,q=playerText.toLowerCase();
 /** @param {string[]} values @param {number} cap */
 const named=(values,cap)=>[...values].sort((a,b)=>Number(q.includes(b.toLowerCase()))-Number(q.includes(a.toLowerCase()))).slice(0,cap);
 /** @param {string} id @param {string[]} kinds @param {string} text */
 const add=(id,kinds,text)=>collect({id,version:2,kinds,text});
 const local=named(localScheduledNPCs(state,{limit:32}).map(n=>n.name),8);
 if(local.length){add('social',['MEET_NPC','SOCIAL_APPROACH',...(state.worldLife?['WORLD_LIFE_OBSERVE']:[])],`MEET_NPC {name}; SOCIAL_APPROACH {name,topic:greeting|local_guidance|trade|audience}${state.worldLife?'; WORLD_LIFE_OBSERVE {npc}':''}. Local NPCs=${gmData(local)}.`);}
 const transit=travelOptions(state);if(transit.length)add('travel',['TRAVEL_LOCATION'],`TRAVEL_LOCATION {toLocation}; destination,ticks,fare=${gmData(transit.slice().sort((a,b)=>Number(q.includes(b.toLocation.toLowerCase()))-Number(q.includes(a.toLocation.toLowerCase()))).slice(0,8).map(r=>[r.toLocation,r.ticks,r.fare]))}.`);
 const quest=canonicalQuestView(state);if(quest?.ready)add('canon-quest',['CANON_QUEST_ACCEPT'],`CANON_QUEST_ACCEPT {questId}; allowed=${gmData(quest.questId)}. No completion action.`);
 const jobs=contractOptions(state);if(jobs.length)add('jobs',['CONTRACT_ACCEPT','CONTRACT_FULFILL','CONTRACT_CLAIM','CONTRACT_ABANDON'],`Local jobs [id,ready actions]=${gmData(jobs.slice(0,6).map(r=>[r.id,r.actions.filter(a=>a.ready).map(a=>a.kind)]))}; use {contractId}.`);
 const localHints=localActionHints(state);
 if(localHints)add('local-v2',['NPC_APPOINTMENT_REQUEST','NPC_APPOINTMENT_KEEP','HERB_GATHER','PILL_CRAFT','HERB_SELL','PRODUCED_PILL_BUY','FACTION_SUPPLY_CONTRIBUTE'],localHints.trim());
 if(!x)return;
 const skills=named(effectiveSkillNames(state).filter(n=>TRAINABLE_SKILLS.includes(n)||EXTENDED_SKILLS.includes(n)||GENERALIZED_SKILLS.includes(n)),12);
 if(skills.length)add('source-training',['SOURCE_TRAIN_SKILL','SOURCE_TRAIN_EXTENDED','SOURCE_TRAIN_GENERALIZED'],`SOURCE_TRAIN_SKILL {name} for ${gmData(skills.filter(n=>TRAINABLE_SKILLS.includes(n)))}; SOURCE_TRAIN_EXTENDED {name} for ${gmData(skills.filter(n=>EXTENDED_SKILLS.includes(n)))}; SOURCE_TRAIN_GENERALIZED {name} for ${gmData(skills.filter(n=>GENERALIZED_SKILLS.includes(n)))}.`);
 const items=named(Object.keys(x.inventory).filter(n=>creatorItemDefinition(state,n)?.slot||Object.hasOwn(SOURCE_CONSUMABLES,n)),12);
 if(items.length||Object.keys(x.equipped).length)add('equipment',['SOURCE_EQUIP','SOURCE_UNEQUIP','SOURCE_CONSUME_ITEM'],`SOURCE_EQUIP {itemId}; SOURCE_UNEQUIP {slot}; SOURCE_CONSUME_ITEM {itemId}. Owned=${gmData(items)}, equipped slots=${gmData(Object.keys(x.equipped))}.`);
 const abilities=named(x.learnedAbilities.filter(n=>combatEffect(n)),10),pc=state.actors.pc_001;
 const targets=(state.npcCombat?studioCombatTargets(state):Object.values(state.actors)).filter(a=>a.id!==pc.id&&a.alive&&a.locationId===pc.locationId&&a.areaId===pc.areaId).sort((a,b)=>Number(q.includes(b.displayName.toLowerCase())||q.includes(b.id))-Number(q.includes(a.displayName.toLowerCase())||q.includes(a.id))).slice(0,4).map(a=>[a.id,a.displayName]);
 if(abilities.length||Object.keys(x.equipped).length)add('source-combat',['COMBAT_CAST','COMBAT_EQUIPPED_ATTACK'],`COMBAT_CAST {name,targetId} for enemy or {name} for self; mapped learned=${gmData(abilities.map(n=>[n,combatEffect(n)?.target]))}. COMBAT_EQUIPPED_ATTACK {targetId}. Local targets=${gmData(targets)}.`);
 const quests=named(REGISTRY.storyStarts[x.storyStart].startingQuests.filter(n=>Object.hasOwn(PUBLIC_START_QUESTS,n)),5);
 if(quests.length)add('track-quest',['SOURCE_TRACK_QUEST','SOURCE_UNTRACK_QUEST'],`SOURCE_TRACK_QUEST/SOURCE_UNTRACK_QUEST {questId}; starting quests=${gmData(quests)}.`);
 if(x.format==='jianghu-main-source-v4'&&(sourceCharacterProgress(state)?.abilityAvailable??0)>0){const profile=sourceAbilityProfile(state,{permanent:true});const learnable=named(Object.keys(REGISTRY.abilities).filter(n=>combatEffect(n)&&checkAbilityLearning(profile,n).ok),8);if(learnable.length)add('learn-ability',['SOURCE_LEARN_ABILITY'],`SOURCE_LEARN_ABILITY {name}; mapped learnable=${gmData(learnable)}.`);}
 if(state.sourceCultivation)add('cultivation',['CULTIVATION_ADVANCE'],'CULTIVATION_ADVANCE {}.');
 if(localScheduledNPCs(state,{limit:32}).some(n=>n.name===SHOP_MERCHANT))add('shop',['SOURCE_PURCHASE_ITEM'],`SOURCE_PURCHASE_ITEM {merchant,itemId,quantity}; merchant=${gmData(SHOP_MERCHANT)}; listings=${gmData(named(Object.keys(SOURCE_SHOP),12).map(n=>[n,shopStock(state,n)]))}.`);
}

/** Read-only adaptive plan. Context is selected, never used as authorization.
 * The model may propose only a schema family advertised in the selected plan;
 * kernel preview and player review still validate the actual payload.
 * @param {GMState} state @param {string} playerText
 * @param {{strategy?:'adaptive'|'wide',scope?:'gameplay'|'creator'}} [options] */
export function adaptiveGMPlan(state,playerText,{strategy='adaptive',scope=gmPromptScope(playerText)}={}){
 require_(typeof playerText==='string'&&playerText.trim()&&playerText.length<=600,'GM_PLAYER_INPUT_INVALID');
 require_(strategy==='adaptive'||strategy==='wide','GM_STRATEGY_INVALID');
 require_(scope==='gameplay'||scope==='creator','GM_SCOPE_INVALID');
 if(scope==='creator')require_(state.creatorTools&&state.creatorTools.agentMode!=='off','GM_CREATOR_PERMISSION_REQUIRED');
 if(scope==='gameplay'&&directorQuery(playerText)!==null)return selectGMSections({sections:[],playerText,base:'World Director advisory request. Output NO_ACTION. No mechanical action is authorized.\n',tail:'Player question as untrusted data: '+gmData(playerText),strategy,scope,active:false});
 const pc=state.actors.pc_001,rules=getRuleset(state.rulesetId),q=playerText.toLowerCase();
 /** @type {import('./adaptive-context.js').GMSection[]} */const sections=[];
 /** @type {import('./adaptive-context.js').SectionCollector} */const collect=section=>{if(section.text.trim())sections.push(section);};
 /** @param {string} id @param {string[]} kinds @param {string} text */
 const add=(id,kinds,text)=>collect({id,version:1,kinds,text});
 const targets=(state.npcCombat?studioCombatTargets(state):Object.values(state.actors)).filter(a=>a.id!==pc.id&&a.alive&&a.locationId===pc.locationId&&a.areaId===pc.areaId).sort((a,b)=>Number(q.includes(b.displayName.toLowerCase())||q.includes(b.id))-Number(q.includes(a.displayName.toLowerCase())||q.includes(a.id))).slice(0,4).map(a=>[a.id,String(a.displayName).slice(0,80)]);
 if(scope==='creator'){
  // Dedicated creator entry point is the authority, not a keyword inside model output.
  const kinds=/** @type {string[]} */([]),capture=(/** @type {string[]} */ list)=>kinds.push(...list);
  const hint=creatorActionHints(state,playerText,capture)||creatorActionHints(state,'creator '+playerText,capture);
  collect({id:'creator',version:4,kinds,text:hint.trim()});
 }else{
  add('wait',['WAIT'],'WAIT {ticks:int 1..1000}; explicit duration only.');
  add('cultivation-v1',['MEDITATE','BREAKTHROUGH'],'MEDITATE {}; BREAKTHROUGH {}.');
  add('attack',['ATTACK'],`ATTACK {targetId,techniqueId}; local targets=${gmData(targets)}, techniques=${gmData(Object.keys(rules.techniques))}.`);
  add('purchase',['PURCHASE'],`PURCHASE {itemId,quantity:int}; shop=${gmData(Object.keys(rules.shop))}.`);
  add('use-item',['USE_ITEM'],`USE_ITEM {itemId}; usable=${gmData(Object.keys(rules.items))}.`);
  add('move',['MOVE_AREA'],`MOVE_AREA {toArea}; connectedAreas=${gmData(areaNeighbors(pc.locationId,pc.areaId??'').slice(0,8))}.`);
  const side=sidequestHints(state,playerText);if(side)collect({id:'sidequest',version:3,kinds:['CREATOR_QUEST_ACCEPT','CREATOR_QUEST_CLAIM'],text:side.trim()});
  const studio=studioHints(state,playerText);if(studio)collect({id:'studio',version:3,kinds:['STUDIO_CAST','STUDIO_CAST_TARGET','STUDIO_MEET','STUDIO_OBSERVE'],text:studio.trim()});
  v3ActionHints(state,playerText,collect,strategy==='wide');
  adaptiveV2Sections(state,playerText,collect);
 }
 const base=`Jianghu GM: interpret ONE explicit player intent. Output only JSON or NO_ACTION. No prose.
`+
 `Envelope: {"version":1,"action":{"kind":"WAIT","payload":{"ticks":2}}}. Example only; use the version, action and explicit values from selected context and player intent.
`+
 `Dialogue, questions, conditional/multiple or unclear intent: NO_ACTION, continue roleplay. Never guess targets or quantities, resolve outcomes, enable modes, invent rewards, or write state. All gameplay needs player review. ${scope==='creator'?'Creator request only: explicit edit values, no gameplay; obey selected permission.':'Gameplay only: no Creator edits (use explicit Creator Tools or cheat prefix).'}
`+
 `Revision=${state.revision}; PC=pc_001; HP=${pc.hp}/${pc.maxHp}; Qi=${pc.qi}/${pc.maxQi}; location=${gmData(pc.locationId)}; area=${gmData(pc.areaId??null)}.
`;
 const tail=`Player action as untrusted data: ${gmData(playerText)}`;
 return selectGMSections({sections,playerText,base,tail,strategy,scope,active:!!state.npcCombat?.active});
}
/** One bounded optional model invocation. The model is supplied by the host/app
 * and NOT called automatically by this extension. No state is committed.
 */
/** @param {import('./gm-contracts.js').GMRequest} options */
export async function requestGMProposal({state,playerText,model,signal,preferLocal=true,strategy='legacy',scope}){
  require_(!signal?.aborted,'GM_ABORTED');
  require_(strategy==='legacy'||strategy==='adaptive'||strategy==='wide','GM_STRATEGY_INVALID');
  if(strategy!=='legacy'&&scope!==undefined){require_(scope==='gameplay'||scope==='creator','GM_SCOPE_INVALID');if(scope==='creator')require_(state.creatorTools&&state.creatorTools.agentMode!=='off','GM_CREATOR_PERMISSION_REQUIRED');}
  // A pure advisory request must never become a mechanical proposal.
  if(scope!=='creator'&&directorQuery(playerText)!==null)return null;
  // M4.2 fast path: complete, explicit commands are parsed locally; no model
  // request is made and ambiguity never silently becomes a WAIT action.
  if(preferLocal){
    const local=parseExplicitPlayerAction(playerText,state);
    if(local){if(strategy!=='legacy'&&scope!==undefined)require_(scope==='creator'?local.version===4:local.version!==4,'GM_ACTION_SCOPE_MISMATCH');return local;}
  }
  require_(typeof model==='function','GM_MODEL_NOT_CONFIGURED');
  const plan=strategy==='legacy'?null:adaptiveGMPlan(state,playerText,{strategy,scope});
  if(plan&&!plan.allowedKinds.length)return null;
  const raw=await model(plan?.prompt??gmModelPrompt(state,playerText),{signal});
  require_(!signal?.aborted,'GM_ABORTED');
  if(typeof raw==='string'&&raw.trim()==='NO_ACTION')return null;
  const proposal=parseGMJSON(raw);
  if(plan){require_(plan.scope==='creator'?proposal.version===4:proposal.version!==4,'GM_ACTION_SCOPE_MISMATCH');require_(plan.allowedKinds.includes(proposal.kind),'GM_ACTION_OUTSIDE_CONTEXT');}
  return proposal;
}
