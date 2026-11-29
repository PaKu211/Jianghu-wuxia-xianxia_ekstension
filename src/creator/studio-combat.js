/** Combat Studio v1: immutable effect snapshots. Existing World Studio histories
 * have no combat property; expiry and defense are no-ops on those histories. */
import {safeAdd} from '../core/crypto.js';
import {sameCombatArea} from '../source-systems/combat-location.js';
export const STUDIO_COMBAT_DURATION=4;
export const STUDIO_TARGET_EFFECTS=Object.freeze(['damage_physical','damage_qi','drain_qi','damage_meridians','weaken']);
/** @typedef {{abilityId:string,targetId:string,amount:number,castTick:number,expiresAt:number}} StudioStatus */
/** @typedef {{ward?:StudioStatus,weaken?:StudioStatus}} StudioCombat */
/** @typedef {{worldStudio?:{combat?:StudioCombat}}} StudioCombatState */
/** @param {unknown} effect */
export const studioTargetsEnemy=effect=>typeof effect==='string'&&STUDIO_TARGET_EFFECTS.includes(effect);
/** @param {StudioStatus|undefined} row @param {number} tick */
const active=(row,tick)=>!!row&&tick<=row.expiresAt;
/** @param {StudioCombatState} state @param {string} actorId @param {string} targetId @param {number} tick */
export function studioCombatModifiers(state,actorId,targetId,tick){
 const row=state.worldStudio?.combat?.weaken;
 return {hit:row&&active(row,tick)&&row.targetId===actorId?-row.amount:0,defense:row&&active(row,tick)&&row.targetId===targetId?-row.amount:0};
}
/** One hit consumes a ward, even if damage is smaller than capacity. Misses
 * and zero damage do not consume it. @param {StudioCombatState} draft @param {string} targetId @param {number} damage @param {number} tick */
export function absorbStudioWard(draft,targetId,damage,tick){
 const ledger=draft.worldStudio?.combat,row=ledger?.ward;
 if(!ledger||!row||!active(row,tick)||row.targetId!==targetId||damage<=0)return 0;
 delete ledger.ward;return Math.min(damage,row.amount);
}
/** @param {import('./world-studio.js').StudioState} draft */
export function expireStudioCombat(draft){
 const x=draft.worldStudio,combat=x?.combat;if(!x||!combat)return;
 for(const slot of /** @type {const} */(['ward','weaken'])){
  const row=combat[slot];if(row&&(!draft.actors.pc_001.alive||!draft.actors[row.targetId]?.alive||draft.logicalTick>=row.expiresAt))delete combat[slot];
 }
 if(Object.keys(combat).length===0)delete x.combat;
}
/** @param {import('./world-studio.js').StudioState} draft @param {'ward'|'weaken'} slot @param {string} abilityId @param {string} targetId @param {number} amount */
export function setStudioStatus(draft,slot,abilityId,targetId,amount){
 const x=draft.worldStudio;if(!x)throw Error('STUDIO_NOT_ENABLED');
 x.combat??={};x.combat[slot]={abilityId,targetId,amount,castTick:draft.logicalTick,expiresAt:safeAdd(draft.logicalTick,STUDIO_COMBAT_DURATION)};
}
/** @param {Pick<import('./world-studio.js').StudioState,'actors'|'npcCombat'>} state */
export function studioCombatTargets(state){return Object.values(state.actors).filter(a=>a.id!=='pc_001'&&a.alive&&(!state.npcCombat?.active||state.npcCombat.active.npcId===a.id)&&(!Object.hasOwn(state.npcCombat?.bindings??{},a.id)||state.npcCombat?.active?.npcId===a.id)&&sameCombatArea(state.actors.pc_001,a));}
