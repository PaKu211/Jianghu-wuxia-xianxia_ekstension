/** World Studio v1: deterministic activity accounting and branch-local creative
 * content. No executable user text, source record mutations or implicit rewards. */
import {canonical,clone,safeAdd} from '../core/crypto.js';
import {AUTHORED_PRESENCE,LIVING_INDEX_SHA256} from '../world/living-index.js';
import {localScheduledNPCs,isPublicNPC} from '../world/npc-autonomy.js';
import {WORLD_EXPEDITION_LOCATIONS} from '../world/world-expedition-map.js';
import {AREA_PATHS} from '../world/area-rules.js';
import {REGISTRY,SOURCE_SHA256} from '../source-systems/data/public-registry.js';
import {abilityQiBlocked,abilityCombatModifiers,absorbAbilityDefense} from '../source-systems/ability-catalog.js';
import {powerModifiers,powerHit,powerRawDamage,powerHpDamage} from '../source-systems/combat-power.js';
import {rpgCombatModifiers} from '../source-systems/rpg-progression.js';
import {studioTargetsEnemy,studioCombatTargets,setStudioStatus,expireStudioCombat,STUDIO_TARGET_EFFECTS,STUDIO_COMBAT_DURATION} from './studio-combat.js';
import {manualOrReviewedV3} from '../ai/reviewed-actions-v3.js';
import {reviewedV4} from '../ai/reviewed-actions-v4.js';
export const STUDIO_KINDS=Object.freeze(['STUDIO_ENABLE','STUDIO_OBSERVE','CREATOR_DEFINE_NPC','STUDIO_MEET','CREATOR_DEFINE_ABILITY','STUDIO_CAST','STUDIO_CAST_TARGET']);
export const STUDIO_FORMAT='jianghu-world-studio-v1';
export const STUDIO_LIMIT=64;
const STUDIO_EFFECTS=Object.freeze(['restore_hp','restore_meridians','restore_qi','restore_willpower','ward',...STUDIO_TARGET_EFFECTS]);
/** @typedef {{npcId:string,name:string,role:string,description:string}} NPCDefinition */
/** @typedef {{abilityId:string,name:string,description:string,effect:'restore_hp'|'restore_meridians'|'restore_qi'|'restore_willpower'|'damage_physical'|'damage_qi'|'drain_qi'|'damage_meridians'|'ward'|'weaken',amount:number,qiCost:number,cooldown:number}} TechniqueDefinition */
/** @typedef {{definition:NPCDefinition,locationId:string,areaId:string|null,createdTick:number,createdRevision:number,editedRevision:number,meetings:number,lastMeetingTick:number|null,activityTick:number,activityBase:Activity}} CustomNPC */
/** @typedef {{definition:TechniqueDefinition,createdRevision:number,editedRevision:number,uses:number,lastCastTick:number|null,readyTick:number}} CustomAbility */
/** @typedef {{work:number,training:number,rest:number}} Activity */
/** @typedef {{tick:number,revision:number,activity:Activity}} Observation */
/** @typedef {{format:string,sourceHash:string,indexHash:string,enabledTick:number,enabledRevision:number,npcs:Record<string,CustomNPC>,abilities:Record<string,CustomAbility>,observations:Record<string,Observation>,combat?:import('./studio-combat.js').StudioCombat}} StudioLedger */
/** @typedef {import('../world/npc-autonomy.js').NPCState & import('../source-systems/ability-catalog.js').AbilityState & import('../creator/creator-tools.js').CreatorState & import('../world/npc-combat-contracts.js').NpcCombatProjection & {worldStudio?:StudioLedger,revision:number,seed:string}} StudioState */
/** @typedef {import('../source-systems/gameplay-contracts.js').ActionCommand} Command */
/** @param {string} code @returns {never} */
function fail(code){throw Error(code);}
/** @param {unknown} x @returns {x is Record<string,unknown>} */
const plain=x=>!!x&&typeof x==='object'&&!Array.isArray(x)&&Object.getPrototypeOf(x)===Object.prototype;
/** @param {unknown} x @param {string[]} keys @returns {x is Record<string,unknown>} */
const exact=(x,keys)=>plain(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
/** @param {unknown} x @param {number} lo @param {number} hi @returns {x is number} */
const int=(x,lo=0,hi=Number.MAX_SAFE_INTEGER)=>typeof x==='number'&&Number.isSafeInteger(x)&&!Object.is(x,-0)&&x>=lo&&x<=hi;
/** @param {unknown} x @returns {x is string} */
const id=x=>typeof x==='string'&&/^[a-z][a-z0-9-]{2,47}$/.test(x)&&!['constructor','prototype'].includes(x);
/** @param {unknown} x @param {number} max @param {boolean} [empty] @returns {x is string} */
const text=(x,max,empty=false)=>typeof x==='string'&&x.length<=max&&(empty||x.trim().length>0)&&x===x.trim()&&!/[\x00-\x1f\x7f\u2028\u2029]/.test(x);
const authored=new Map(AUTHORED_PRESENCE.npcs.map(n=>[n[0],n]));
const authoredNames=new Set([...authored.keys()].map(n=>n.normalize('NFKC').toLowerCase()));
/** @type {Set<string>|undefined} */let canonicalAbilities;
function abilityNames(){return canonicalAbilities??=new Set(Object.keys(REGISTRY.abilities).map(n=>n.normalize('NFKC').toLowerCase()));}
/** @param {string} x */const norm=x=>x.normalize('NFKC').toLowerCase();
/** @param {unknown} kind @param {unknown} p */
export function validateStudioDefinition(kind,p){
 if(kind==='CREATOR_DEFINE_NPC'){
  if(!exact(p,['npcId','name','role','description'])||!id(p.npcId)||!text(p.name,80)||authoredNames.has(norm(p.name))||!text(p.role,80)||!text(p.description,600,true))fail('STUDIO_NPC_DEFINITION_INVALID');
 }else if(kind==='CREATOR_DEFINE_ABILITY'){
  if(!exact(p,['abilityId','name','description','effect','amount','qiCost','cooldown'])||!id(p.abilityId)||!text(p.name,80)||abilityNames().has(norm(p.name))||!text(p.description,600,true)||typeof p.effect!=='string'||!STUDIO_EFFECTS.includes(p.effect)||!int(p.amount,1,1000000)||!int(p.qiCost,0,1000000)||!int(p.cooldown,1,1000)||(p.effect==='restore_qi'&&p.qiCost!==0)||(p.effect==='weaken'&&p.amount>12))fail('STUDIO_ABILITY_DEFINITION_INVALID');
 }else fail('STUDIO_DEFINITION_INVALID');
}
/** Return a campaign-policy estimate of completed activity since activation,
 * not a claim of authored cultivation or income. Four 8-tick slots repeat;
 * fixed phase and arithmetic count, no elapsed-time iteration.
 * @param {string} role @param {string} name @param {string} seed @param {number} start @param {number} now @returns {Activity} */
export function activitySince(role,name,seed,start,now){
 if(!int(start)||!int(now,start))fail('STUDIO_TIME_INVALID');
 let h=2166136261;for(const c of `${seed}|${name}`)h=Math.imul(h^c.charCodeAt(0),16777619);
 const phase=(h>>>0)%4,training=/Disciple|Martial|Cultivator|Elder|Soldier|Guard|Monk|Acolyte/i.test(role);
 /** @type {(keyof Activity)[]} */const cycle=training?['training','work','training','rest']:['work','work','training','rest'];
 const epochs=Math.floor((now-start)/8),whole=Math.floor(epochs/4),extra=epochs%4;
 /** @type {Activity} */const total={work:0,training:0,rest:0};
 for(let i=0;i<4;i++)total[cycle[(i+phase)%4]]+=whole+(i<extra?1:0);
 return total;
}
/** @param {string} location @param {string|null} area */
function validPlace(location,area){
 if(typeof location!=='string'||!Object.hasOwn(WORLD_EXPEDITION_LOCATIONS,location))return false;
 const paths=(/** @type {Record<string,Record<string,unknown>>} */(AREA_PATHS))[location]??{};
 return area===null?Object.keys(paths).length===0:typeof area==='string'&&Object.hasOwn(paths,area);
}
/** @param {CustomNPC} n @param {string} seed @param {number} tick @returns {Activity} */
function customActivity(n,seed,tick){
 const a=activitySince(n.definition.role,n.definition.npcId,seed,n.activityTick,tick);
 return {work:safeAdd(n.activityBase.work,a.work),training:safeAdd(n.activityBase.training,a.training),rest:safeAdd(n.activityBase.rest,a.rest)};
}
/** @param {unknown} a @param {number} max */
function validActivity(a,max){return exact(a,['work','training','rest'])&&int(a.work,0,max)&&int(a.training,0,max)&&int(a.rest,0,max)&&a.work+a.training+a.rest<=max;}
/** @param {StudioState} state */
export function assertWorldStudio(state){
 const x=state.worldStudio;if(x===undefined)return;
 if(!state.sourceSystems||!plain(x)||!exact(x,['format','sourceHash','indexHash','enabledTick','enabledRevision','npcs','abilities','observations',...(Object.hasOwn(x,'combat')?['combat']:[])])||x.format!==STUDIO_FORMAT||x.sourceHash!==SOURCE_SHA256||x.indexHash!==LIVING_INDEX_SHA256||!int(x.enabledTick,0,state.logicalTick)||!int(x.enabledRevision,1,state.revision)||!plain(x.npcs)||!plain(x.abilities)||!plain(x.observations)||Object.keys(x.npcs).length>STUDIO_LIMIT||Object.keys(x.abilities).length>STUDIO_LIMIT||Object.keys(x.observations).length>authored.size)fail('STUDIO_STATE_INVALID');
 const names=new Set();
 for(const [key,n] of Object.entries(x.npcs)){
  if(!exact(n,['definition','locationId','areaId','createdTick','createdRevision','editedRevision','meetings','lastMeetingTick','activityTick','activityBase']))fail('STUDIO_STATE_INVALID');
  validateStudioDefinition('CREATOR_DEFINE_NPC',n.definition);
  if(key!==n.definition.npcId||names.has(norm(n.definition.name))||!validPlace(n.locationId,n.areaId)||!int(n.createdTick,x.enabledTick,state.logicalTick)||!int(n.createdRevision,x.enabledRevision,state.revision)||!int(n.editedRevision,n.createdRevision,state.revision)||!int(n.activityTick,n.createdTick,state.logicalTick)||!validActivity(n.activityBase,Math.floor((n.activityTick-n.createdTick)/8))||!int(n.meetings,0,state.revision-n.createdRevision)||!(n.meetings===0?n.lastMeetingTick===null:int(n.lastMeetingTick,n.createdTick+1,state.logicalTick)))fail('STUDIO_STATE_INVALID');
  names.add(norm(n.definition.name));
 }
 names.clear();
 for(const [key,a] of Object.entries(x.abilities)){
  if(!exact(a,['definition','createdRevision','editedRevision','uses','lastCastTick','readyTick']))fail('STUDIO_STATE_INVALID');
  validateStudioDefinition('CREATOR_DEFINE_ABILITY',a.definition);
  if(key!==a.definition.abilityId||names.has(norm(a.definition.name))||!int(a.createdRevision,x.enabledRevision,state.revision)||!int(a.editedRevision,a.createdRevision,state.revision)||!int(a.uses,0,state.revision-a.createdRevision)||!int(a.readyTick)||!(a.uses===0?a.lastCastTick===null&&a.readyTick===0:int(a.lastCastTick,x.enabledTick+1,state.logicalTick)&&a.readyTick>=a.lastCastTick&&a.readyTick-a.lastCastTick<=1000))fail('STUDIO_STATE_INVALID');
  names.add(norm(a.definition.name));
 }
 if(Object.hasOwn(x,'combat')){
  const c=x.combat;if(!state.sourcePower||!plain(c)||Object.keys(c).length<1||Object.keys(c).length>2||Object.keys(c).some(k=>!['ward','weaken'].includes(k))||!state.actors.pc_001.alive)fail('STUDIO_COMBAT_STATE_INVALID');
  for(const [slot,row] of Object.entries(c)){
   if(!exact(row,['abilityId','targetId','amount','castTick','expiresAt'])||!id(row.abilityId)||!Object.hasOwn(x.abilities,row.abilityId)||typeof row.targetId!=='string'||!Object.hasOwn(state.actors,row.targetId)||!state.actors[row.targetId].alive||(slot==='ward'?row.targetId!=='pc_001':row.targetId==='pc_001')||!int(row.amount,1,slot==='weaken'?12:1000000)||!int(row.castTick,x.enabledTick+1,state.logicalTick)||!int(row.expiresAt,state.logicalTick+1)||row.expiresAt-row.castTick!==STUDIO_COMBAT_DURATION)fail('STUDIO_COMBAT_STATE_INVALID');
   const a=x.abilities[row.abilityId];if(a.lastCastTick===null||a.lastCastTick<row.castTick)fail('STUDIO_COMBAT_STATE_INVALID');
  }
 }
 for(const [name,o] of Object.entries(x.observations)){
  const n=authored.get(name);
  if(!n||!exact(o,['tick','revision','activity'])||!int(o.tick,x.enabledTick,state.logicalTick)||!int(o.revision,x.enabledRevision+1,state.revision)||canonical(o.activity)!==canonical(activitySince(n[1],name,state.seed,x.enabledTick,o.tick)))fail('STUDIO_STATE_INVALID');
 }
}
/** @param {StudioState} state @param {Command} command */
export function previewWorldStudio(state,command){
 const {kind,payload:p}=command,pc=state.actors.pc_001,x=state.worldStudio;
 if(command.actorId!=='pc_001'||!state.sourceSystems||!pc)fail('STUDIO_PROFILE_REQUIRED');
 assertWorldStudio(state);
 const define=kind==='CREATOR_DEFINE_NPC'||kind==='CREATOR_DEFINE_ABILITY';
 const manual=command.origin==='manual-ui'&&!Object.hasOwn(command,'gmSchema');
 if(define){if(!manual&&!(reviewedV4(command)&&state.creatorTools&&state.creatorTools.agentMode!=='off'))fail('STUDIO_PERMISSION_REQUIRED');validateStudioDefinition(kind,p);}
 else if(kind==='STUDIO_ENABLE'){if(!manual||!exact(p,[])||x)fail('STUDIO_ENABLE_INVALID');return;}
 else if(!manualOrReviewedV3(command))fail('STUDIO_PERMISSION_REQUIRED');
 if(!x)fail('STUDIO_NOT_ENABLED');
 if(kind==='CREATOR_DEFINE_NPC'){
  const d=/** @type {NPCDefinition} */(/** @type {unknown} */(p));const old=x.npcs[d.npcId];
  if(!old&&Object.keys(x.npcs).length>=STUDIO_LIMIT)fail('STUDIO_LIMIT');
  if(Object.values(x.npcs).some(n=>n.definition.npcId!==d.npcId&&norm(n.definition.name)===norm(d.name)))fail('STUDIO_NAME_EXISTS');
  if(!old&&!validPlace(pc.locationId,pc.areaId??null))fail('STUDIO_LOCATION_UNSUPPORTED');
  return;
 }
 if(kind==='CREATOR_DEFINE_ABILITY'){
  const d=/** @type {TechniqueDefinition} */(/** @type {unknown} */(p));
  if(!Object.hasOwn(x.abilities,d.abilityId)&&Object.keys(x.abilities).length>=STUDIO_LIMIT)fail('STUDIO_LIMIT');
  if(Object.values(x.abilities).some(a=>a.definition.abilityId!==d.abilityId&&norm(a.definition.name)===norm(d.name)))fail('STUDIO_NAME_EXISTS');
  return;
 }
 if(!pc.alive||pc.hp===0)fail('ACTOR_INCAPACITATED');
 safeAdd(state.logicalTick,1);
 if(kind==='STUDIO_OBSERVE'){
  if(!exact(p,['name'])||typeof p.name!=='string'||!isPublicNPC(p.name)||!localScheduledNPCs(state,{limit:32}).some(n=>n.name===p.name))fail('STUDIO_NPC_NOT_PRESENT');
  if(x.observations[p.name]?.tick===state.logicalTick)fail('STUDIO_ALREADY_OBSERVED');
 }else if(kind==='STUDIO_MEET'){
  if(!exact(p,['npcId'])||!id(p.npcId))fail('STUDIO_PAYLOAD_INVALID');const n=x.npcs[p.npcId];
  if(!n||n.locationId!==pc.locationId||n.areaId!==(pc.areaId??null)||state.actors['encnpc_c_'+p.npcId]?.alive===false)fail('STUDIO_NPC_NOT_PRESENT');
  safeAdd(n.meetings,1);
 }else if(kind==='STUDIO_CAST'||kind==='STUDIO_CAST_TARGET'){
  if(!exact(p,kind==='STUDIO_CAST_TARGET'?['abilityId','targetId']:['abilityId'])||!id(p.abilityId))fail('STUDIO_PAYLOAD_INVALID');const a=x.abilities[p.abilityId];
  if(!a)fail('STUDIO_ABILITY_UNKNOWN');if(state.logicalTick<a.readyTick)fail('STUDIO_COOLDOWN');
  if(pc.qi<a.definition.qiCost)fail('RPG_RESOURCE_INSUFFICIENT');
  // A zero-Qi technique is an explicitly authored mundane recovery action.
  if(a.definition.qiCost>0&&abilityQiBlocked(state,'pc_001'))fail('ABILITY_QI_BLOCKED');
  const e=a.definition.effect;
  if(studioTargetsEnemy(e)!==(kind==='STUDIO_CAST_TARGET'))fail('STUDIO_TARGET_REQUIRED');
  if(studioTargetsEnemy(e)||e==='ward'){
   if(!state.sourcePower)fail('STUDIO_COMBAT_POWER_REQUIRED');
   if(kind==='STUDIO_CAST_TARGET'&&(typeof p.targetId!=='string'||!studioCombatTargets(state).some(t=>t.id===p.targetId)))fail('STUDIO_COMBAT_TARGET_INVALID');
   if(e!=='damage_physical'&&(pc.realmId==='Uncultivated'||abilityQiBlocked(state,'pc_001')))fail('ABILITY_QI_BLOCKED');
   if(e==='ward'||e==='weaken')safeAdd(safeAdd(state.logicalTick,1),STUDIO_COMBAT_DURATION);
  }
  if(e==='restore_qi'&&abilityQiBlocked(state,'pc_001',true))fail('ABILITY_QI_RECOVERY_BLOCKED');
  if(e==='restore_willpower'&&!state.rpgProgression)fail('STUDIO_RPG_REQUIRED');
  if(e==='restore_hp'?pc.hp>=pc.maxHp:e==='restore_meridians'?pc.meridianIntegrity>=100:e==='restore_qi'?pc.qi>=pc.maxQi:e==='restore_willpower'&&state.rpgProgression&&state.rpgProgression.willpower>=state.rpgProgression.maxWillpower)fail('STUDIO_NO_EFFECT');
  safeAdd(safeAdd(state.logicalTick,1),a.definition.cooldown);safeAdd(a.uses,1);
 }else fail('STUDIO_PAYLOAD_INVALID');
}
/** @param {StudioState} draft @param {Command} command @param {{face:number}|null} [dice] @param {number} [hitThreshold] */
export function applyWorldStudio(draft,command,dice=null,hitThreshold=12){
 previewWorldStudio(draft,command);
 const {kind,payload:p}=command,revision=safeAdd(draft.revision,1),pc=draft.actors.pc_001;
 if(kind==='STUDIO_ENABLE'){
  draft.worldStudio={format:STUDIO_FORMAT,sourceHash:SOURCE_SHA256,indexHash:LIVING_INDEX_SHA256,enabledTick:draft.logicalTick,enabledRevision:revision,npcs:{},abilities:{},observations:{}};return 'World Studio enabled; simulated activity begins now';
 }
 const x=draft.worldStudio;if(!x)fail('STUDIO_NOT_ENABLED');
 if(kind==='CREATOR_DEFINE_NPC'){
  /** @type {NPCDefinition} */const d=clone(p),old=x.npcs[d.npcId];
  x.npcs[d.npcId]=old?{...old,definition:d,editedRevision:revision,...(old.definition.role!==d.role?{activityBase:customActivity(old,draft.seed,draft.logicalTick),activityTick:draft.logicalTick}:{})}:{definition:d,locationId:pc.locationId,areaId:pc.areaId??null,createdTick:draft.logicalTick,createdRevision:revision,editedRevision:revision,meetings:0,lastMeetingTick:null,activityTick:draft.logicalTick,activityBase:{work:0,training:0,rest:0}};
  const bound=draft.npcCombat?.bindings['encnpc_c_'+d.npcId];if(bound){bound.name=d.name;draft.actors['encnpc_c_'+d.npcId].displayName=d.name;}
  return `Creator NPC ${d.name} saved at its local anchor; custom, noncanonical`;
 }
 if(kind==='CREATOR_DEFINE_ABILITY'){
  /** @type {TechniqueDefinition} */const d=clone(p),old=x.abilities[d.abilityId];
  x.abilities[d.abilityId]=old?{...old,definition:d,editedRevision:revision}:{definition:d,createdRevision:revision,editedRevision:revision,uses:0,lastCastTick:null,readyTick:0};
  return `Creator technique ${d.name} saved; ${d.effect}, amount ${d.amount}, Qi ${d.qiCost}`;
 }
 if(kind==='STUDIO_CAST_TARGET'&&(!dice||!int(dice.face,1,20)))fail('STUDIO_ROLL_REQUIRED');
 const tick=draft.logicalTick;draft.logicalTick=safeAdd(tick,1);
 if(kind==='STUDIO_OBSERVE'){
  const name=/** @type {string} */(p.name),n=authored.get(name);if(!n)fail('STUDIO_NPC_NOT_PRESENT');
  const activity=activitySince(n[1],name,draft.seed,x.enabledTick,tick);x.observations[name]={tick,revision,activity};
  return `Observed ${name}: simulated shifts since activation, work ${activity.work}, training ${activity.training}, rest ${activity.rest}`;
 }
 if(kind==='STUDIO_MEET'){
  const n=x.npcs[/** @type {string} */(p.npcId)];n.meetings=safeAdd(n.meetings,1);n.lastMeetingTick=draft.logicalTick;
  return `Met custom NPC ${n.definition.name}; ${n.meetings} recorded encounter(s)`;
 }
 const a=x.abilities[/** @type {string} */(p.abilityId)],d=a.definition;
 pc.qi-=d.qiCost;
 if(kind==='STUDIO_CAST_TARGET'||d.effect==='ward'){
  a.uses=safeAdd(a.uses,1);a.lastCastTick=draft.logicalTick;a.readyTick=safeAdd(draft.logicalTick,d.cooldown);
  if(d.effect==='ward'){setStudioStatus(draft,'ward',d.abilityId,'pc_001',d.amount);return `Custom ward ${d.name}: absorbs up to ${d.amount} damage on one hit; ${STUDIO_COMBAT_DURATION} ticks; spent ${d.qiCost} Qi`;}
  if(!dice||typeof p.targetId!=='string')fail('STUDIO_ROLL_REQUIRED');
  const targetId=p.targetId,target=draft.actors[targetId],physical=d.effect==='damage_physical';
  const mods=rpgCombatModifiers(draft,'pc_001'),def=rpgCombatModifiers(draft,targetId),effects=abilityCombatModifiers(draft,'pc_001',targetId,draft.logicalTick);
  const realm=powerModifiers(draft,'pc_001',targetId,physical?'Fist Technique':'Qi Circulation');
  const power={...realm,hit:realm.hit+mods.hit-def.defense+effects.hit-effects.defense};
  const mastery=pc.masteryByTechnique.basic_sword??0;
  const prefix=`Custom technique ${d.name} against ${target.displayName}; spent ${d.qiCost} Qi`;
  if(!powerHit(pc,target,mastery,dice.face,hitThreshold,power))return prefix+'; missed';
  if(d.effect==='damage_physical'||d.effect==='damage_qi'){
   const base=d.amount+Math.floor(mastery/10)-target.armorRating+(physical?mods.physicalDamage:mods.qiDamage)-def.armor;
   const raw=powerRawDamage(base,power),defended=absorbAbilityDefense(draft,targetId,raw,draft.logicalTick,physical?'physical':'qi');
   const dealt=powerHpDamage(defended.damage,target,power);target.hp-=dealt;target.alive=target.hp>0;
   return prefix+`; hit for ${dealt} HP [realm gap ${power.gap}]`;
  }
  if(power.gap<0)return prefix+'; higher realm resisted the effect';
  if(d.effect==='weaken'){setStudioStatus(draft,'weaken',d.abilityId,targetId,d.amount);return prefix+`; weakened hit and defense by ${d.amount} for ${STUDIO_COMBAT_DURATION} ticks`;}
  const field=d.effect==='drain_qi'?'qi':'meridianIntegrity',loss=Math.min(target[field],d.amount);target[field]-=loss;
  return prefix+`; drained ${loss} ${field}`;
 }
 const field=d.effect==='restore_hp'?'hp':d.effect==='restore_meridians'?'meridianIntegrity':d.effect==='restore_qi'?'qi':'willpower';
 let delta;
 if(field==='willpower'){const r=draft.rpgProgression;if(!r)fail('STUDIO_RPG_REQUIRED');delta=Math.min(r.maxWillpower-r.willpower,d.amount);r.willpower+=delta;}
 else{const cap=field==='hp'?pc.maxHp:field==='qi'?pc.maxQi:100;delta=Math.min(cap-pc[field],d.amount);pc[field]+=delta;}
 a.uses=safeAdd(a.uses,1);a.lastCastTick=draft.logicalTick;a.readyTick=safeAdd(draft.logicalTick,d.cooldown);
 return `Used custom technique ${d.name}; restored ${delta} ${field}, spent ${d.qiCost} Qi; ready at tick ${a.readyTick}`;
}
/** Record the public NPC's pre-action snapshot only on an authoritative
 * MEET_NPC commit. No automatic changes for unrelated actions.
 * @param {StudioState} before @param {StudioState} draft @param {Command} command */
export function advanceWorldStudio(before,draft,command){
 expireStudioCombat(draft);
 if(!before.worldStudio||!draft.worldStudio||command.kind!=='MEET_NPC'||command.actorId!=='pc_001')return '';
 const name=command.payload.name;if(typeof name!=='string')return '';const n=authored.get(name);if(!n)return '';
 const tick=before.logicalTick;draft.worldStudio.observations[name]={tick,revision:safeAdd(before.revision,1),activity:activitySince(n[1],name,before.seed,before.worldStudio.enabledTick,tick)};
 return '';
}
/** @param {StudioState|null|undefined} state */
export function worldStudioView(state){
 if(!state?.worldStudio)return null;const x=state.worldStudio,pc=state.actors.pc_001;
 const locals=localScheduledNPCs(state,{limit:32}).map(n=>({name:n.name,role:n.role,activity:activitySince(n.role,n.name,state.seed,x.enabledTick,state.logicalTick),observed:x.observations[n.name]??null}));
 const npcs=Object.values(x.npcs).map(n=>({...n,local:n.locationId===pc.locationId&&n.areaId===(pc.areaId??null)&&(!Object.hasOwn(state.npcCombat?.bindings??{},'encnpc_c_'+n.definition.npcId)||state.actors['encnpc_c_'+n.definition.npcId]?.alive),activity:customActivity(n,state.seed,state.logicalTick)}));
 const abilities=Object.values(x.abilities);return {locals,npcs,abilities};
}
