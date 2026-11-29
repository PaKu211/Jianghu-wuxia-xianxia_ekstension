import {EQUIPMENT_POWER_FORMAT,disciplineActive} from './equipment-discipline.js';
/** M8.2D1: versioned opt-in realm hierarchy. Numerical rules are local balance.
 * The authored world requires extraordinary conditions for upward victories;
 * this pilot has none, so ordinary weaker attacks cannot defeat higher realms. */
import {effectiveTraining} from './skill-access.js';
import {REGISTRY,SOURCE_SHA256} from './data/public-registry.js';
import {skillProgress} from './training.js';
import {exactKeys as exact} from './gameplay-contracts.js';
/** @typedef {import('./gameplay-contracts.js').CombatPowerState} CombatPowerState */
/** @typedef {import('./gameplay-contracts.js').ActionCommand} ActionCommand */
/** @typedef {import('./gameplay-contracts.js').PowerModifiers} PowerModifiers */
/** @typedef {import('./gameplay-contracts.js').ActorState} ActorState */
// Freeze a separate versioned policy rather than modifying the legacy ruleset hash.
export const POWER_REALMS=Object.freeze(['Uncultivated','Qi Condensation','Foundation Establishment','Core Formation','Nascent Soul','Spirit Severing','Dao Seeking','Earth Immortal','Celestial Foundation','Saint Transformation','Heaven Immortal','Ascendant','True Immortal']);
export const POWER_FORMAT='jianghu-combat-power-v1';
export const POWER_POLICY=Object.freeze({hitPerRealm:2,hitCap:8,damagePerRealm:4,damageCap:24,masteryHitCap:4,masteryDamageCap:6});
/** @param {CombatPowerState} state */
function supported(state){return state.rulesetId==='murim-starter'&&state.sourceSystems?.format==='jianghu-main-source-v4'&&Object.values(state.actors).every(a=>POWER_REALMS.includes(a.realmId));}
/** @param {CombatPowerState} state */
export function assertPowerState(state){const p=state.sourcePower;if(p===undefined)return;if(!exact(p,['format','sourceHash'])||![POWER_FORMAT,EQUIPMENT_POWER_FORMAT].includes(p.format)||p.sourceHash!==SOURCE_SHA256||!supported(state))throw Error('COMBAT_POWER_STATE_INVALID');}
/** @param {CombatPowerState} state @param {ActionCommand} command */
export function previewPowerEnable(state,command){if(command.actorId!=='pc_001'||command.origin!=='manual-ui')throw Error('COMBAT_POWER_REQUIRES_PLAYER');if(!exact(command.payload,[]))throw Error('COMBAT_POWER_PAYLOAD_INVALID');if(state.sourcePower)throw Error('COMBAT_POWER_ALREADY_ENABLED');if(!supported(state))throw Error('COMBAT_POWER_PROFILE_REQUIRED');if(state.sourceCombat?.bind)throw Error('COMBAT_POWER_WAIT_FOR_BIND');}
/** @param {CombatPowerState} draft */
export function enablePower(draft){draft.sourcePower={format:POWER_FORMAT,sourceHash:SOURCE_SHA256};return 'Realm combat hierarchy enabled; no free stats, items or resources';}
/** @param {number} n @param {number} max */
const clamp=(n,max)=>Math.max(-max,Math.min(max,n));
/** @param {CombatPowerState} state @param {string} actorId @param {string} targetId @param {string} skillName @returns {PowerModifiers} */
export function powerModifiers(state,actorId,targetId,skillName){
 if(!state.sourcePower)return {gap:0,hit:0,damage:0,masteryLevel:0};
 const a=state.actors[actorId],t=state.actors[targetId];
 if(!state.sourceSystems||!Object.hasOwn(state.actors,actorId)||!Object.hasOwn(state.actors,targetId)||!a||!t||!POWER_REALMS.includes(a.realmId)||!POWER_REALMS.includes(t.realmId))throw Error('COMBAT_POWER_STATE_INVALID');
 const gap=POWER_REALMS.indexOf(a.realmId)-POWER_REALMS.indexOf(t.realmId),p=POWER_POLICY;
 const expanded=!!(state.skillCurriculum||state.rpgProgression||state.abilityEffects);
 const trained=expanded?effectiveTraining(state):state.sourceSystems?.training;
 const eligible=expanded?Object.hasOwn(REGISTRY.skills,skillName):['Sword Art','Qi Circulation','Fist Technique','Body Tempering'].includes(skillName);
 const masteryLevel=actorId==='pc_001'&&eligible?skillProgress(trained?.[skillName]?.sessions??0).level:0;
 return {gap,masteryLevel,hit:clamp(gap*p.hitPerRealm,p.hitCap)+Math.min(p.masteryHitCap,Math.floor(masteryLevel/10)),damage:clamp(gap*p.damagePerRealm,p.damageCap)+Math.min(p.masteryDamageCap,Math.floor(masteryLevel/5))};
}
// Apply before barriers; a nonpenetrating hit does not consume a ward. The final
// HP floor is applied after mitigation to avoid changing stronger/same realm damage.
/** @param {Pick<ActorState,"attackRating">} attacker @param {Pick<ActorState,"defenseRating">} target @param {number} mastery @param {number} face @param {number} threshold @param {Pick<PowerModifiers,"hit">} m */
export function powerHit(attacker,target,mastery,face,threshold,m){return BigInt(attacker.attackRating)+BigInt(Math.floor(mastery/20))+BigInt(face)-BigInt(target.defenseRating)+BigInt(m.hit)>=BigInt(threshold);}
/** @param {number} base @param {Pick<PowerModifiers,"gap"|"damage">} m */
export function powerRawDamage(base,m){return m.gap<=-2?0:Math.max(m.gap<0?0:1,base+m.damage);}
/** @param {number} damage @param {Pick<ActorState,"hp">} target @param {Pick<PowerModifiers,"gap">} m */
export function powerHpDamage(damage,target,m){return Math.min(damage,m.gap<0?Math.max(0,target.hp-1):target.hp);}
/** @param {Pick<CombatPowerState,"sourcePower">} state */
export function powerSummary(state){return state.sourcePower?'Realm combat hierarchy active; ordinary weaker attacks cannot defeat higher realms.':'';}

/** @param {CombatPowerState} state @param {ActionCommand} command */
export function previewDisciplineEnable(state,command){if(command.actorId!=='pc_001'||command.origin!=='manual-ui')throw Error('COMBAT_DISCIPLINE_REQUIRES_PLAYER');if(!exact(command.payload,[]))throw Error('COMBAT_DISCIPLINE_PAYLOAD_INVALID');if(!state.sourcePower)throw Error('COMBAT_DISCIPLINE_POWER_REQUIRED');if(disciplineActive(state))throw Error('COMBAT_DISCIPLINE_ALREADY_ENABLED');}
/** @param {CombatPowerState} draft */
export function enableDiscipline(draft){if(!draft.sourcePower)throw Error('COMBAT_DISCIPLINE_POWER_REQUIRED');draft.sourcePower={...draft.sourcePower,format:EQUIPMENT_POWER_FORMAT};return 'Equipment discipline enabled; sword casts require owned equipped sword, mapped armor reduces basic hits; no free stats or items';}
