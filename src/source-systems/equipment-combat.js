import {playerAction} from '../ai/reviewed-actions.js';
import {disciplineActive,equippedSword} from './equipment-discipline.js';
/** M8.2A explicit weapon attack; legacy ATTACK formulas remain unchanged. */
import {REGISTRY} from './data/public-registry.js';
import {sameCombatArea} from './combat-location.js';
/** @typedef {import('./equipment-discipline.js').EquipmentState} EquipmentState */
/** @typedef {import('../ai/reviewed-actions.js').ActionProvenance & {payload:Record<string,unknown>}} EquipmentCommand */
const weapons={'Iron Practice Sword':1,'Plum Blossom Sword':2};
export const EQUIPPED_WEAPONS=Object.freeze({...weapons});
/** @param {EquipmentState} state */
export function weaponDamageBonus(state){
 if(disciplineActive(state)){const item=equippedSword(state);if(!item)return null;return {name:item.name,bonus:Math.min(4,item.bonuses.filter(b=>b.type==='skill'&&b.variable==='Sword Art').reduce((n,b)=>n+b.value,0))};}
 const x=state.sourceSystems,name=x?.equipped?.weapon;
 if(!x||typeof name!=='string'||!Object.hasOwn(EQUIPPED_WEAPONS,name)||!Object.hasOwn(x.inventory,name)||x.inventory[name]<1)return null;
 const key=/** @type {keyof typeof EQUIPPED_WEAPONS} */(name);
 const item=REGISTRY.itemTypes[key],bonus=EQUIPPED_WEAPONS[key];
 if(item.slot!=='weapon'||!item.bonuses.some(b=>b.type==='skill'&&b.variable==='Sword Art'&&b.value===bonus))throw Error('SOURCE_WEAPON_MAPPING_DRIFT');
 return {name,bonus};
}
/** @param {EquipmentState} state @param {EquipmentCommand} command */
export function previewEquippedAttack(state,command){
 if(command.actorId!=='pc_001'||!playerAction(command))throw Error('SOURCE_WEAPON_REQUIRES_PLAYER');
 const d=command.payload;
 if(Object.keys(d).length!==1||!Object.hasOwn(d,'targetId')||typeof d.targetId!=='string')throw Error('SOURCE_WEAPON_PAYLOAD_INVALID');
 const weapon=weaponDamageBonus(state);
 if(!weapon)throw Error('SOURCE_WEAPON_NOT_EQUIPPED');
 const target=Object.hasOwn(state.actors,d.targetId)?state.actors[d.targetId]:null;
 if(!target?.alive||d.targetId==='pc_001')throw Error('INVALID_TARGET');
 if(!sameCombatArea(state.actors.pc_001,target))throw Error('OUT_OF_RANGE');
 return weapon;
}
