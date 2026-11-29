/** Branch-local quest-init effects. Authored story completion and reward remain unsupported.
 * Only reviewed source predicates and fixed effects can run. Preparation is evidence,
 * not completion of the source objective. No arbitrary scripts, prose adjudication or AI calls. */
import {TRIGGER_QUEST_CATALOG,TRIGGER_QUEST_CATALOG_HASH,TRIGGER_QUEST_EXPANSION,TRIGGER_QUEST_EXPANDED_HASH,TRIGGER_QUEST_EXPEDITIONS,TRIGGER_QUEST_EXPEDITION_HASH,TRIGGER_QUEST_FIELD_HASH,TRIGGER_QUEST_FIELD_EVENTS} from './trigger-quest-catalog.js';
import {fieldEventCompletedBefore} from './quest-field-event.js';
import {isTriggerCondition,matchesTriggerConditions,triggerFrame} from './trigger-conditions.js';
import {AREA_RULES_SHA256,AREA_PATHS} from './area-rules.js';
import {WORLD_EXPEDITION_LOCATIONS} from './world-expedition-map.js';
import {exactKeys as exact,integer as int} from './world-contracts.js';
import {safeAdd} from '../core/crypto.js';
import {playerAction} from '../ai/reviewed-actions.js';
export const TRIGGER_QUEST_KINDS=Object.freeze(['TRIGGER_QUESTS_ENABLE','TRIGGER_QUESTS_EXPAND','TRIGGER_QUESTS_EXPEDITIONS','TRIGGER_QUESTS_FIELD_EVENTS','TRIGGER_QUESTS_PAUSE','TRIGGER_QUEST_ACCEPT','TRIGGER_QUEST_DISMISS','TRIGGER_QUEST_ABANDON']);
/** @typedef {import('./trigger-quest-catalog.js').TriggerQuestRule} Rule */
/** @typedef {import('./trigger-quest-catalog.js').Preparation} Preparation */
/** @typedef {{revision:number,tick:number}} Stamp */
/** @typedef {{index:number,kind:'MEET_NPC'|'SOCIAL_APPROACH'|'EXPEDITION_SURVEY'|'WORLD_EXPEDITION_SURVEY',revision:number,tick:number}} Proof */
/** @typedef {{questId:string,triggerId:string,offered:Stamp & {location:string},status:'offered'|'accepted'|'prepared'|'dismissed'|'abandoned',accepted:Stamp|null,closed:Stamp|null,evidence:Proof[]}} QuestRow */
/** @typedef {{version:1,catalogHash:string,enabled:Stamp,paused:boolean,records:QuestRow[],expanded?:Stamp,expeditions?:Stamp,fieldEvents?:Stamp}} TriggerQuestLedger */
/** @typedef {import('./authored-event-runtime.js').RuntimeState & import('./journey-quests.js').JourneyQuestState & {gameMode?:{name:string},triggerQuests?:TriggerQuestLedger}} TriggerQuestState */
/** @typedef {import('../core/event-contracts.js').GameCommand} Command */
/** @type {Map<string,Rule>} */const rules=new Map();
/** @type {Record<string,Record<string,readonly string[]>>} */const paths=AREA_PATHS;
const legacyIds=new Set(TRIGGER_QUEST_CATALOG.map(r=>r.quest.id));
const expandedRules=Object.freeze([...TRIGGER_QUEST_CATALOG,...TRIGGER_QUEST_EXPANSION]);
const expeditionIds=new Set(TRIGGER_QUEST_EXPEDITIONS.map(r=>r.quest.id));
const expeditionRules=Object.freeze([...expandedRules,...TRIGGER_QUEST_EXPEDITIONS]);
const fieldIds=new Set(TRIGGER_QUEST_FIELD_EVENTS.map(r=>r.quest.id));
const allRules=Object.freeze([...expeditionRules,...TRIGGER_QUEST_FIELD_EVENTS]);
/** @param {Rule} r @param {TriggerQuestState} s @param {number} rev */
const eventGuards=(r,s,rev)=>!(r.blockedByCompletedEvents??[]).some(id=>fieldEventCompletedBefore(/** @type {import('./quest-resolution.js').ResolutionState} */(s),id,rev));
for(const r of allRules){
 if(rules.has(r.quest.id)||!r.conditions.length||!r.conditions.every(isTriggerCondition)||r.effects.length!==1||!exact(r.effects[0],['type','operator','value'])||r.effects[0].type!=='quest-init'||r.effects[0].operator!=='set'||r.effects[0].value!==r.quest.id||!Object.hasOwn(WORLD_EXPEDITION_LOCATIONS,r.quest.location)||r.quest.preparation.length<1||r.quest.preparation.length>4)throw Error('TRIGGER_QUEST_CATALOG_INVALID');
 for(const o of r.quest.preparation){if(!Object.hasOwn(WORLD_EXPEDITION_LOCATIONS,o.location)||(o.kind==='survey'&&(o.area===null?WORLD_EXPEDITION_LOCATIONS[o.location].entryArea!==null:!Object.hasOwn(paths[o.location]??{},o.area))))throw Error('TRIGGER_QUEST_PREPARATION_INVALID');}
 rules.set(r.quest.id,r);
}
/** @param {TriggerQuestState} s */
const supported=s=>s.rulesetId==='murim-starter'&&s.worldMapHash===AREA_RULES_SHA256&&s.sourceSystems?.format==='jianghu-main-source-v4';
/** @param {TriggerQuestState} s */
function calm(s){const p=s.actors.pc_001;return !!p?.alive&&p.hp*2>p.maxHp&&(!p.maxQi||p.qi*4>p.maxQi)&&p.meridianIntegrity>=70&&!s.npcCombat?.active&&!s.sourceCombat?.bind&&!s.sourceStatuses?.burn&&!s.sourceStatuses?.frost&&!s.abilityEffects?.active?.bind;}
/** @param {TriggerQuestState} s @param {Stamp} r @param {number} rev @param {number} tick */
const stamp=(s,r,rev,tick)=>exact(r,['revision','tick'])&&int(r.revision,rev,s.revision)&&int(r.tick,tick,s.logicalTick);
/** @param {Preparation} o @param {string} kind */
const validKind=(o,kind)=>o.kind==='contact'?['MEET_NPC','SOCIAL_APPROACH'].includes(kind):o.area===null?kind==='WORLD_EXPEDITION_SURVEY':['EXPEDITION_SURVEY','WORLD_EXPEDITION_SURVEY'].includes(kind);
/** @param {TriggerQuestState} s */
export function assertTriggerQuests(s){
 const x=s.triggerQuests;if(x===undefined)return;
 /** @returns {never} */function bad(){throw Error('TRIGGER_QUEST_STATE_INVALID');}
 if(!supported(s)||!exact(x,['version','catalogHash','enabled','paused','records',...(x.expanded?['expanded']:[]),...(x.expeditions?['expeditions']:[]),...(x.fieldEvents?['fieldEvents']:[])])||x.version!==1||x.catalogHash!==(x.fieldEvents?TRIGGER_QUEST_FIELD_HASH:x.expeditions?TRIGGER_QUEST_EXPEDITION_HASH:x.expanded?TRIGGER_QUEST_EXPANDED_HASH:TRIGGER_QUEST_CATALOG_HASH)||!stamp(s,x.enabled,1,0)||x.expanded!==undefined&&(!s.worldExploration||!stamp(s,x.expanded,x.enabled.revision,x.enabled.tick)||x.expanded.revision===x.enabled.revision&&x.expanded.tick!==x.enabled.tick)||x.expeditions!==undefined&&(!x.expanded||!stamp(s,x.expeditions,x.expanded.revision+1,x.expanded.tick))||x.fieldEvents!==undefined&&(!x.expeditions||!stamp(s,x.fieldEvents,x.expeditions.revision+1,x.expeditions.tick))||typeof x.paused!=='boolean'||!Array.isArray(x.records)||x.records.length>(x.fieldEvents?rules.size:x.expeditions?expeditionRules.length:x.expanded?expandedRules.length:legacyIds.size))bad();
 const ids=new Set();let prevRev=x.enabled.revision,prevTick=x.enabled.tick;
 for(const r of x.records){
  if(!exact(r,['questId','triggerId','offered','status','accepted','closed','evidence'])||typeof r.questId!=='string'||ids.has(r.questId))bad();
  const rule=rules.get(r.questId);if(!rule||r.triggerId!==rule.id||!exact(r.offered,['revision','tick','location'])||!legacyIds.has(r.questId)&&(!x.expanded||r.offered.revision<=x.expanded.revision||r.offered.tick<=x.expanded.tick)||expeditionIds.has(r.questId)&&(!x.expeditions||r.offered.revision<=x.expeditions.revision||r.offered.tick<=x.expeditions.tick)||fieldIds.has(r.questId)&&(!x.fieldEvents||r.offered.revision<=x.fieldEvents.revision||r.offered.tick<=x.fieldEvents.tick||!eventGuards(rule,s,r.offered.revision))||typeof r.offered.location!=='string'||!int(r.offered.revision,x.enabled.revision+1,s.revision)||!int(r.offered.tick,x.enabled.tick+1,s.logicalTick)||r.offered.revision<prevRev||r.offered.tick<prevTick||(r.offered.revision===prevRev)!==(r.offered.tick===prevTick)||!matchesTriggerConditions(rule.conditions,triggerFrame(r.offered.location,r.offered.tick))||!['offered','accepted','prepared','dismissed','abandoned'].includes(r.status)||!Array.isArray(r.evidence)||r.evidence.length>rule.quest.preparation.length)bad();
  // Every accepted/closed transition is later than the offer, even at the same tick.
  if(r.status==='offered'||r.status==='dismissed'){if(r.accepted!==null||r.evidence.length|| (r.status==='offered'?r.closed!==null:!r.closed||!stamp(s,r.closed,r.offered.revision+1,r.offered.tick)))bad();}
  else{
   if(!r.accepted||!stamp(s,r.accepted,r.offered.revision+1,r.offered.tick))bad();
   let rev=r.accepted.revision,tick=r.accepted.tick;const indices=new Set();
   for(const e of r.evidence){if(!exact(e,['index','kind','revision','tick'])||!int(e.index,0,rule.quest.preparation.length-1)||indices.has(e.index)||!validKind(rule.quest.preparation[e.index],e.kind)||!int(e.revision,rev+1,s.revision)||!int(e.tick,tick+1,s.logicalTick))bad();
    const o=rule.quest.preparation[e.index];
    if(o.kind==='survey'){const field=e.kind==='WORLD_EXPEDITION_SURVEY'?'worldExploration':'exploration',last=s[field]?.surveys?.[JSON.stringify([o.location,o.area])];if(!last||last.lastRevision<e.revision||last.lastTick<e.tick)bad();}
    indices.add(e.index);rev=e.revision;tick=e.tick;
   }
   const full=r.evidence.length===rule.quest.preparation.length;
   if(r.status==='prepared'){if(!full||!r.closed||!stamp(s,r.closed,rev,tick)||r.closed.revision!==rev||r.closed.tick!==tick)bad();}
   else if(full|| (r.status==='accepted'?r.closed!==null:!r.closed||!stamp(s,r.closed,rev+1,tick)))bad();
  }
  ids.add(r.questId);prevRev=r.offered.revision;prevTick=r.offered.tick;
 }
}
/** @param {TriggerQuestState} s @param {Command} c */
export function previewTriggerQuest(s,c){
 if(!TRIGGER_QUEST_KINDS.includes(c.kind)||c.actorId!=='pc_001'||c.origin!=='manual-ui'||Object.hasOwn(c,'gmSchema'))throw Error('TRIGGER_QUEST_PLAYER_REQUIRED');
 if(!supported(s))throw Error('TRIGGER_QUEST_PROFILE_REQUIRED');
 const x=s.triggerQuests,p=c.payload;
 if(c.kind==='TRIGGER_QUESTS_ENABLE'){if(x||!exact(p,[]))throw Error('TRIGGER_QUEST_ENABLE_INVALID');return;}
 if(c.kind==='TRIGGER_QUESTS_EXPAND'){if(x?.expanded||!exact(p,[]))throw Error('TRIGGER_QUEST_EXPAND_INVALID');if(!s.worldExploration)throw Error('TRIGGER_QUEST_EXPAND_WORLD_REQUIRED');return;}
 if(!x)throw Error('TRIGGER_QUEST_NOT_ENABLED');
 if(c.kind==='TRIGGER_QUESTS_EXPEDITIONS'){if(!x.expanded||x.expeditions||!exact(p,[]))throw Error('TRIGGER_QUEST_EXPEDITIONS_INVALID');return;}
 if(c.kind==='TRIGGER_QUESTS_FIELD_EVENTS'){if(!x.expeditions||x.fieldEvents||!exact(p,[]))throw Error('TRIGGER_QUEST_FIELD_ENABLE_INVALID');return;}
 if(c.kind==='TRIGGER_QUESTS_PAUSE'){if(!exact(p,['paused'])||typeof p.paused!=='boolean'||p.paused===x.paused)throw Error('TRIGGER_QUEST_PAUSE_INVALID');return;}
 if(!exact(p,['questId'])||typeof p.questId!=='string')throw Error('TRIGGER_QUEST_PAYLOAD_INVALID');
 const r=x.records.find(r=>r.questId===p.questId);if(!r)throw Error('TRIGGER_QUEST_UNKNOWN');
 if(c.kind==='TRIGGER_QUEST_ABANDON'){if(r.status!=='accepted')throw Error('TRIGGER_QUEST_NOT_ACCEPTED');return;}
 if(r.status!=='offered')throw Error('TRIGGER_QUEST_NOT_OFFERED');
 if(c.kind==='TRIGGER_QUEST_ACCEPT'&&!calm(s))throw Error('TRIGGER_QUEST_SCENE_BUSY');
}
/** @param {TriggerQuestState} s @param {Command} c */
export function applyTriggerQuest(s,c){
 previewTriggerQuest(s,c);const at={revision:safeAdd(s.revision,1),tick:s.logicalTick};
 if(c.kind==='TRIGGER_QUESTS_ENABLE'){s.triggerQuests={version:1,catalogHash:TRIGGER_QUEST_CATALOG_HASH,enabled:at,paused:false,records:[]};return 'Enabled reviewed authored quest triggers (optional offers, preparation only)';}
 if(c.kind==='TRIGGER_QUESTS_EXPAND'){const x=s.triggerQuests??(s.triggerQuests={version:1,catalogHash:TRIGGER_QUEST_EXPANDED_HASH,enabled:at,paused:false,records:[]});x.catalogHash=TRIGGER_QUEST_EXPANDED_HASH;x.expanded=at;return 'Enabled expanded authored quest preparation (four additional reviewed quests; no automatic rewards)';}
 const x=/** @type {TriggerQuestLedger} */(s.triggerQuests);
 if(c.kind==='TRIGGER_QUESTS_EXPEDITIONS'){x.catalogHash=TRIGGER_QUEST_EXPEDITION_HASH;x.expeditions=at;return 'Enabled reviewed multi-objective expeditions (opt-in, no automatic reward)';}
 if(c.kind==='TRIGGER_QUESTS_FIELD_EVENTS'){x.catalogHash=TRIGGER_QUEST_FIELD_HASH;x.fieldEvents=at;return 'Enabled reviewed field events (optional Beast Tide opening; no initiation or automatic reward)';}
 if(c.kind==='TRIGGER_QUESTS_PAUSE'){x.paused=/** @type {boolean} */(c.payload.paused);return x.paused?'Paused new quest offers':'Resumed new quest offers';}
 const r=/** @type {QuestRow} */(x.records.find(r=>r.questId===c.payload.questId));
 if(c.kind==='TRIGGER_QUEST_ACCEPT'){r.status='accepted';r.accepted=at;return 'Accepted optional quest preparation: '+r.questId;}
 r.status=c.kind==='TRIGGER_QUEST_DISMISS'?'dismissed':'abandoned';r.closed=at;return 'Closed optional quest preparation: '+r.questId+'; no authored resolution';
}
/** @param {Preparation} o @param {TriggerQuestState} before @param {TriggerQuestState} after @param {Command} c */
function proves(o,before,after,c){
 if(!validKind(o,c.kind)||after.actors.pc_001.locationId!==o.location)return false;
 if(o.kind==='contact')return c.payload.name===o.name&&(c.kind==='MEET_NPC'?after.npcMemory?.contacts?.[o.name]?.lastSeenTick===after.logicalTick&&(before.npcMemory?.contacts?.[o.name]?.lastSeenTick??-1)<after.logicalTick:after.socialEvidence?.contacts?.[o.name]?.lastTick===after.logicalTick&&(before.socialEvidence?.contacts?.[o.name]?.lastTick??-1)<after.logicalTick);
 const key=JSON.stringify([o.location,o.area]),field=c.kind==='WORLD_EXPEDITION_SURVEY'?'worldExploration':'exploration',a=before[field]?.surveys?.[key],b=after[field]?.surveys?.[key];
 return (after.actors.pc_001.areaId??null)===o.area&&!!b&&b.count===(a?.count??0)+1&&b.lastRevision===safeAdd(before.revision,1)&&b.lastTick===after.logicalTick;
}
/** @param {TriggerQuestState} before @param {TriggerQuestState} s @param {Command} c */
export function advanceTriggerQuests(before,s,c){
 const x=s.triggerQuests;if(!before.triggerQuests||!x||c.actorId!=='pc_001'||!playerAction(c)||c.kind.startsWith('CREATOR_')||c.kind==='ADMIN_GRANT'||TRIGGER_QUEST_KINDS.includes(c.kind)||s.logicalTick<=before.logicalTick)return '';
 const at={revision:safeAdd(s.revision,1),tick:s.logicalTick},notes=[];
 for(const r of x.records){if(r.status!=='accepted')continue;const d=/** @type {Rule} */(rules.get(r.questId));const index=d.quest.preparation.findIndex((o,i)=>!r.evidence.some(e=>e.index===i)&&proves(o,before,s,c));
  if(index<0)continue;r.evidence.push({index,kind:/** @type {Proof['kind']} */(c.kind),...at});
  if(r.evidence.length===d.quest.preparation.length){r.status='prepared';r.closed=at;notes.push('Preparation recorded: '+r.questId+' (not authored completion; no reward)');}
 }
 if(!x.paused&&calm(s)&&s.gameMode?.name!=='☕ Lotus Hearth'){
  const location=s.actors.pc_001.locationId,frame=triggerFrame(location,s.logicalTick);
  for(const rule of x.fieldEvents?allRules:x.expeditions?expeditionRules:x.expanded?expandedRules:TRIGGER_QUEST_CATALOG){if(!matchesTriggerConditions(rule.conditions,frame)||!eventGuards(rule,s,at.revision))continue;
   for(const effect of rule.effects){if(effect.type!=='quest-init'||effect.operator!=='set'||effect.value!==rule.quest.id)throw Error('TRIGGER_EFFECT_UNSUPPORTED');
    if(x.records.some(r=>r.questId===effect.value))continue;
    x.records.push({questId:effect.value,triggerId:rule.id,offered:{...at,location},status:'offered',accepted:null,closed:null,evidence:[]});notes.push('Optional authored quest offer: '+effect.value);
   }
  }
 }
 return notes.length?'; '+notes.join('; '):'';
}
/** @param {TriggerQuestState} s */
export function triggerQuestsView(s){
 const x=s.triggerQuests,location=s.actors.pc_001?.locationId;
 const rows=(x?.records??[]).map(r=>{const q=/** @type {Rule} */(rules.get(r.questId)).quest;return {id:r.questId,location:q.location,discoveredAt:r.offered.location,offeredTick:r.offered.tick,status:r.status,hint:q.hint,local:location===r.offered.location||location===q.location,objectives:q.preparation.map((o,i)=>({...o,done:r.evidence.some(e=>e.index===i)}))};});
 return {enabled:!!x,paused:x?.paused??false,rows};
}
