import {rpgCombatModifiers} from './rpg-progression.js';
import {abilityCombatModifiers,abilityQiBlocked,absorbAbilityDefense} from './ability-catalog.js';
import {sameCombatArea} from './combat-location.js';
import {REGISTRY} from './data/public-registry.js';
import {playerAction} from '../ai/reviewed-actions.js';
import {bladeCastAllowed,disciplineSummary,SWORD_STRIKE_NAMES} from './equipment-discipline.js';
import {TYPED_EFFECTS,typedEffect,applyTypedStatus,typedStatusSummary} from './typed-effects.js';
import {powerModifiers,powerRawDamage,powerHpDamage,powerHit} from './combat-power.js';
/** M7.5 data-driven, bounded combat effects. v1 Ward/Burst semantics are frozen.
 * Mappings are local balance, not upstream effect formulas. No arbitrary scripts. */
import {safeAdd} from '../core/crypto.js';
import {sourceAbilityProfile} from './ability-profile.js';
import {checkAbilityUse} from './source-rules.js';
export const COMBAT_FORMAT='jianghu-source-combat-v1';
export const COMBAT_FORMAT_V2='jianghu-source-combat-v2';
export const COMBAT_PILOT=Object.freeze({wardCapacity:12,wardTicks:5,burstBonus:8,burstMeridianLoss:8});
import {exactKeys as exact,boundedInteger as integer} from './gameplay-contracts.js';
/** @typedef {{kind:'barrier',target:'self',duration:number,capacity:number}|{kind:'resistance',target:'self',duration:number,reduction:number}|{kind:'heal',target:'self',hp:number,meridian:number}|{kind:'immobilize',target:'enemy',duration:number}|{kind:'strike',target:'enemy',bonus:number,meridian:number,masterySkill?:string,requiresPower?:boolean}|import('./gameplay-contracts.js').TypedEffect} CombatEffect */
/** @typedef {{castTick:number,expiresAt:number}} TimedEffect */
/** @typedef {{format:typeof COMBAT_FORMAT,ward:TimedEffect|null,reinforcement?:never,bind?:never}|{format:typeof COMBAT_FORMAT_V2,ward:TimedEffect|null,reinforcement:TimedEffect|null,bind:(TimedEffect&{targetId:string})|null}} CombatLedger */
/** @typedef {import('./ability-profile.js').ProfileState & import('./gameplay-contracts.js').StatusState & {sourceCombat?:CombatLedger,abilityEffects?:import('./ability-catalog.js').AbilityEffectsLedger}} CombatState */
/** @typedef {{gate:Extract<import('./source-rules.js').AbilityGate,{ok:true}>,impactTick:number}} CastGate */
/** @typedef {{techniques:{basic_sword:{hitThreshold:number,baseDamage:number}}}} CastRules */
/** @typedef {import('./gameplay-contracts.js').ActionCommand} ActionCommand */
const own=Object.hasOwn;
/** @param {string} code @returns {never} */
function fail(code){throw Error(code);}
export const COMBAT_EFFECTS=Object.freeze(Object.fromEntries(Object.entries(/** @satisfies {Record<string,CombatEffect>} */ ({
 'Qi Ward':{kind:'barrier',target:'self',duration:5,capacity:12},
 'Qi Burst':{kind:'strike',target:'enemy',bonus:8,meridian:8},
 'Qi Reinforcement':{kind:'resistance',target:'self',duration:3,reduction:3},
 'Qi Healing Circulation':{kind:'heal',target:'self',hp:16,meridian:8},
 'Ice Prison Bind':{kind:'immobilize',target:'enemy',duration:4},
})).map(([k,v])=>[k,Object.freeze(v)])));
const reinforcementEffect=COMBAT_EFFECTS['Qi Reinforcement'];
if(reinforcementEffect.kind!=='resistance')throw Error('COMBAT_MAPPING_DRIFT');
const REINFORCEMENT_REDUCTION=reinforcementEffect.reduction;
export const COMBAT_ABILITIES=Object.freeze(Object.keys(COMBAT_EFFECTS));
// Preserve the original five-name export for M7.5 clients and golden fixtures.
// M8.2A adds mappings through the same bounded resolver, not new bespoke commands.
export const EXPANDED_COMBAT_EFFECTS=Object.freeze(Object.fromEntries(Object.entries(/** @satisfies {Record<string,CombatEffect>} */ ({
 'Qi Infusion Strike':{kind:'strike',target:'enemy',bonus:7,meridian:0},
 'Qi Circulation - Emergency Meridian Reset':{kind:'heal',target:'self',hp:0,meridian:4},
})).map(([k,v])=>[k,Object.freeze(v)])));
export const ALL_COMBAT_ABILITIES=Object.freeze([...COMBAT_ABILITIES,...Object.keys(EXPANDED_COMBAT_EFFECTS)]);
export const SUPPORTED_COMBAT_ABILITIES=Object.freeze([...ALL_COMBAT_ABILITIES,...Object.keys(TYPED_EFFECTS)]);
// M9.7 bounded physical strike profiles. Exact source names and prerequisites;
// bonuses are local, no knockback, bone fractures or implicit equipment bonuses.
export const GENERALIZED_STRIKES=Object.freeze(Object.fromEntries(Object.entries(/** @satisfies {Record<string,CombatEffect>} */ ({
 'Basic Iron Fist':{kind:'strike',target:'enemy',bonus:3,meridian:0,masterySkill:'Fist Technique',requiresPower:true},
 'Stone Palm Strike':{kind:'strike',target:'enemy',bonus:5,meridian:0,masterySkill:'Body Tempering',requiresPower:true},
 'Mountain-Crushing Palm':{kind:'strike',target:'enemy',bonus:12,meridian:0,masterySkill:'Fist Technique',requiresPower:true},
})).map(([name,e])=>{if(!Object.hasOwn(REGISTRY.abilities,name)||!REGISTRY.abilities[name].requirements.some(r=>r.type==='skill'&&r.variable===e.masterySkill))throw Error('GENERALIZED_STRIKE_MAPPING_DRIFT');return [name,Object.freeze(e)];})));
/** E1: direct single-target component only; no multi-target, range or combo mechanics.
 * Source bonus, prerequisites, cooldown and Qi cost remain registry-driven. */
export const SWORD_STRIKES=Object.freeze(Object.fromEntries(SWORD_STRIKE_NAMES.map(name=>{
 const a=REGISTRY.abilities[name];
 if(!a||!a.requirements.some(r=>r.type==='skill'&&r.variable==='Sword Art')||!a.requirements.some(r=>r.type==='resource'&&r.variable==='Qi')||!Number.isSafeInteger(a.bonus)||a.bonus<1||a.bonus>12)throw Error('SWORD_STRIKE_MAPPING_DRIFT');
 return [name,Object.freeze(/** @satisfies {CombatEffect} */ ({kind:'strike',target:'enemy',bonus:a.bonus,meridian:0,masterySkill:'Sword Art',requiresPower:true}))];
})));
export const CURRENT_COMBAT_ABILITIES=Object.freeze([...SUPPORTED_COMBAT_ABILITIES,...Object.keys(GENERALIZED_STRIKES),...Object.keys(SWORD_STRIKES)]);
/** @param {unknown} name @returns {CombatEffect|null} */
export function combatEffect(name){return typeof name==='string'?(own(COMBAT_EFFECTS,name)?COMBAT_EFFECTS[name]:own(EXPANDED_COMBAT_EFFECTS,name)?EXPANDED_COMBAT_EFFECTS[name]:own(GENERALIZED_STRIKES,name)?GENERALIZED_STRIKES[name]:own(SWORD_STRIKES,name)?SWORD_STRIKES[name]:typedEffect(name)):null;}
/** @param {unknown} name */
export function combatRequiresRoll(name){return combatEffect(name)?.target==='enemy';}
export {sameCombatArea};
/** @param {CombatState} state @param {TimedEffect} w @param {string} name @param {string[]} fields */
function validTimed(state,w,name,fields){
 const e=combatEffect(name);if(!e||!('duration' in e))return false;
 return exact(w,fields)&&state.actors.pc_001?.alive&&state.sourceSystems?.learnedAbilities.includes(name)&&
 integer(w.castTick,1,state.logicalTick)&&integer(w.expiresAt,1,Number.MAX_SAFE_INTEGER)&&
 w.expiresAt===safeAdd(w.castTick,e.duration)&&w.expiresAt>state.logicalTick&&state.sourceSystems.lastUsed[name]===w.castTick;
}
/** @param {CombatState} state */
export function assertCombatState(state){
 const x=state.sourceCombat;if(x===undefined)return;
 const v2=x?.format===COMBAT_FORMAT_V2;
 if(!state.sourceSystems||!exact(x,v2?['format','ward','reinforcement','bind']:['format','ward'])||(!v2&&x.format!==COMBAT_FORMAT))fail('COMBAT_STATE_INVALID');
 if(x.ward!==null&&!validTimed(state,x.ward,'Qi Ward',['castTick','expiresAt']))fail('COMBAT_STATE_INVALID');
 if(!v2)return;
 if(x.reinforcement!==null&&!validTimed(state,x.reinforcement,'Qi Reinforcement',['castTick','expiresAt']))fail('COMBAT_STATE_INVALID');
 if(x.bind!==null&&(!validTimed(state,x.bind,'Ice Prison Bind',['targetId','castTick','expiresAt'])||typeof x.bind.targetId!=='string'||x.bind.targetId==='pc_001'||!own(state.actors,x.bind.targetId)||!state.actors[x.bind.targetId].alive))fail('COMBAT_STATE_INVALID');
}
/** @param {CombatState} state @param {ActionCommand} command @returns {CastGate} */
export function previewCombatCast(state,command){
 const d=command.payload, effect=combatEffect(d.name);
 if(command.actorId!=='pc_001'||!playerAction(command))fail('COMBAT_REQUIRES_PLAYER_ACTION');
 if(!effect||typeof d.name!=='string')fail('COMBAT_EFFECT_NOT_SUPPORTED');
 if('requiresPower' in effect&&effect.requiresPower&&!state.sourcePower)fail('GENERALIZED_COMBAT_POWER_REQUIRED');
 if(effect.kind==='typed-strike'&&!state.sourcePower)fail('TYPED_COMBAT_POWER_REQUIRED');
 if(!exact(d,effect.target==='self'?['name']:['name','targetId']))fail('COMBAT_PAYLOAD_INVALID');
 if(!state.sourceSystems)fail('SOURCE_NOT_ATTACHED');
 if(!bladeCastAllowed(state,d.name))fail('SOURCE_BLADE_NOT_EQUIPPED');
 const impactTick=safeAdd(state.logicalTick,1);
 const gate=checkAbilityUse(sourceAbilityProfile(state),d.name,{tick:impactTick});
 if(!gate.ok)fail(gate.code);
 if(Object.keys(gate.costs).some(k=>k!=='Qi'))fail('SOURCE_UNMAPPED_RESOURCE');
 if((gate.costs.Qi??0)>0&&abilityQiBlocked(state,command.actorId))fail('ABILITY_QI_BLOCKED');
 if('duration' in effect&&effect.duration)safeAdd(impactTick,effect.duration);
 if(effect.target==='enemy'){
  if(typeof d.targetId!=='string'||!own(state.actors,d.targetId)||d.targetId===command.actorId||!state.actors[d.targetId].alive)fail('INVALID_TARGET');
  if(!sameCombatArea(state.actors.pc_001,state.actors[d.targetId]))fail('OUT_OF_RANGE');
 }
 return {gate,impactTick};
}
/** @param {TimedEffect|null|undefined} effect @param {number} tick */
function active(effect,tick){return !!effect&&tick<=effect.expiresAt;}
/** @param {CombatState} state @param {string} actorId */
export function isCombatImmobilized(state,actorId){return state.sourceCombat?.bind?.targetId===actorId&&active(state.sourceCombat.bind,safeAdd(state.logicalTick,1));}
/** Resistance is applied before a hit-only, single-use ward. Only ATTACK uses this
 * pathway at present. Keep the old return shape for legacy callers. */
/** @param {CombatState} draft @param {string} targetId @param {number} damage @param {number} impactTick */
export function absorbWard(draft,targetId,damage,impactTick){
 const x=draft.sourceCombat;
 if(targetId!=='pc_001'||!x)return {damage,absorbed:0};
 const reduced=active(x.reinforcement,impactTick)?Math.min(damage,REINFORCEMENT_REDUCTION):0;
 damage-=reduced;
 let absorbed=0;
 if(damage>0&&active(x.ward,impactTick)){absorbed=Math.min(damage,COMBAT_PILOT.wardCapacity);x.ward=null;}
 return {damage:damage-absorbed,absorbed,...(reduced?{reduced}:{})};
}
/** @param {CombatState} draft */
export function expireCombatEffects(draft){
 const x=draft.sourceCombat;if(!x)return;
 const dead=!draft.actors.pc_001.alive;
 if(x.ward&&(draft.logicalTick>=x.ward.expiresAt||dead))x.ward=null;
 if(x.format===COMBAT_FORMAT_V2){
  if(x.reinforcement&&(draft.logicalTick>=x.reinforcement.expiresAt||dead))x.reinforcement=null;
  if(x.bind&&(draft.logicalTick>=x.bind.expiresAt||dead||!draft.actors[x.bind.targetId]?.alive))x.bind=null;
 }
}
/** @param {CombatState} draft @param {ActionCommand} command @param {CastGate} verified @param {{face:number}|null} dice @param {CastRules} rules */
export function applyCombatCast(draft,command,verified,dice,rules){
 const d=command.payload,a=draft.actors.pc_001,effect=combatEffect(d.name);
 if(!effect||typeof d.name!=='string')fail('COMBAT_EFFECT_NOT_SUPPORTED');
 if(!draft.sourceSystems)fail('SOURCE_NOT_ATTACHED');
 if(effect.target==='enemy'&&(!dice||!integer(dice.face,1,20)||typeof d.targetId!=='string'||!own(draft.actors,d.targetId)||d.targetId==='pc_001'||!draft.actors[d.targetId].alive))fail('COMBAT_ROLL_OR_TARGET_INVALID');
 draft.sourceCombat??={format:COMBAT_FORMAT,ward:null};
 if(!['barrier','strike','typed-strike'].includes(effect.kind)&&draft.sourceCombat.format===COMBAT_FORMAT)draft.sourceCombat={...draft.sourceCombat,format:COMBAT_FORMAT_V2,reinforcement:null,bind:null};
 const x=draft.sourceCombat,cost=verified.gate.costs.Qi||0;
 a.qi-=cost;
 draft.logicalTick=verified.impactTick;
 draft.sourceSystems.lastUsed[d.name]=draft.logicalTick;
 /** @param {number} duration */
 const timed=duration=>({castTick:draft.logicalTick,expiresAt:safeAdd(draft.logicalTick,duration)});
 if(effect.kind==='barrier'){
  x.ward=timed(effect.duration);
  return `Qi Ward: barrier ${effect.capacity} HP, one hit, expires tick ${x.ward.expiresAt}; Qi cost ${cost}`;
 }
 if(effect.kind==='resistance'){
  if(x.format!==COMBAT_FORMAT_V2)fail('COMBAT_STATE_INVALID');
  x.reinforcement=timed(effect.duration);
  return `${d.name}: reduces incoming attack damage by ${effect.reduction}, expires tick ${x.reinforcement.expiresAt}; Qi cost ${cost}`;
 }
 if(effect.kind==='heal'){
  const hp=Math.min(a.maxHp-a.hp,effect.hp),meridian=Math.min(100-a.meridianIntegrity,effect.meridian);
  a.hp+=hp;a.meridianIntegrity+=meridian;
  return `${d.name}: restored ${hp} HP and ${meridian} meridian; Qi cost ${cost}`;
 }
 if(!dice||typeof d.targetId!=='string')fail('COMBAT_ROLL_OR_TARGET_INVALID');
 const target=draft.actors[d.targetId],skill=rules.techniques.basic_sword,mastery=a.masteryByTechnique.basic_sword||0;
 const attackMods=rpgCombatModifiers(draft,'pc_001'),defenseMods=rpgCombatModifiers(draft,d.targetId);
 const effects=abilityCombatModifiers(draft,'pc_001',d.targetId,verified.impactTick);
 const basePower=powerModifiers(draft,'pc_001',d.targetId,('masterySkill' in effect?effect.masterySkill:undefined)??'Qi Circulation');
 const power={...basePower,hit:basePower.hit+attackMods.hit-defenseMods.defense+effects.hit-effects.defense};
 const score=a.attackRating+Math.floor(mastery/20)+dice.face-target.defenseRating+power.hit;
 if((draft.sourcePower||draft.rpgProgression||draft.abilityEffects)?!powerHit(a,target,mastery,dice.face,skill.hitThreshold,power):score<skill.hitThreshold)return `${d.name} missed ${target.displayName}; Qi cost ${cost}`;
 if(effect.kind==='immobilize'){
  if(draft.sourcePower&&power.gap<0)return `${d.name}: higher realm resisted bind; Qi cost ${cost}`;
  if(x.format!==COMBAT_FORMAT_V2)fail('COMBAT_STATE_INVALID');
  x.bind={targetId:d.targetId,...timed(effect.duration)};
  return `${d.name} bound ${target.displayName}: movement blocked until tick ${x.bind.expiresAt}; Qi cost ${cost}`;
 }
 const physical=effect.kind==='strike'&&'masterySkill' in effect&&['Sword Art','Fist Technique','Body Tempering'].includes(effect.masterySkill??'');
 const base=skill.baseDamage+Math.floor(mastery/10)-target.armorRating+effect.bonus+(physical?attackMods.physicalDamage:attackMods.qiDamage)-defenseMods.armor;
 const damage=draft.sourcePower?powerRawDamage(base,power):Math.max(1,base);
 const expanded=absorbAbilityDefense(draft,d.targetId,damage,verified.impactTick,effect.kind==='typed-strike'?effect.damageType:physical?'physical':'qi');
 const dealt=draft.sourcePower?powerHpDamage(expanded.damage,target,power):Math.min(target.hp,expanded.damage),meridianLoss=draft.sourcePower&&power.gap<0?0:Math.min(target.meridianIntegrity,effect.meridian);
 target.hp-=dealt;target.alive=target.hp>0;target.meridianIntegrity-=meridianLoss;
 if(effect.kind==='typed-strike'){
  const applied=dealt>0&&applyTypedStatus(draft,d.name,effect,d.targetId,power);
  // Source Ice Prison Bind explicitly notes fire Qi melts it faster. Local
  // pilot resolves a penetrating non-upward fire hit as a complete thaw.
  const thaw=dealt>0&&power.gap>=0&&effect.damageType==='fire'&&x.bind?.targetId===d.targetId;
  if(thaw)x.bind=null;
  return `${d.name} hit ${target.displayName}: ${dealt} ${effect.damageType} HP damage; Qi cost ${cost}; ${applied?effect.status+' applied':'no status applied'}${thaw?'; Ice Prison Bind thawed':''} [realm gap ${power.gap}]`;
 }
 return `${d.name} hit ${target.displayName}: ${dealt} HP, ${meridianLoss} meridian loss; Qi cost ${cost}${draft.sourcePower?` [realm gap ${power.gap}; earned ${('masterySkill' in effect?effect.masterySkill:undefined)??'Qi Circulation'} ${power.masteryLevel}${power.gap<0?'; upward defeat blocked':''}]`:''}`;
}
/** Only compact, public, state-derived effect labels for narrator/UI. */
/** @param {CombatState} state */
export function combatExtraSummary(state){const x=state.sourceCombat;const discipline=disciplineSummary(state);const extra=[...typedStatusSummary(state),...(discipline?[discipline]:[])];if(!x||x.format!==COMBAT_FORMAT_V2)return extra;
 return [...(x.reinforcement?[`Reinforcement: -3 incoming attack damage, expires t${x.reinforcement.expiresAt}`]:[]),...(x.bind?[`Ice Bind: ${x.bind.targetId} movement blocked, expires t${x.bind.expiresAt}`]:[]),...extra];
}
