import {creatorItemDefinition} from '../creator/items.js';
/** M8.2D3: opt-in local policy; no new item grants or mutable equipment stats. */
import {REGISTRY} from './data/public-registry.js';
import {projectEquipmentBonuses} from './source-rules.js';
/** @typedef {import('../core/event-contracts.js').ActorState} ActorState */
/** @typedef {{creatorTools?:import('../creator/items.js').CreatorLedger,sourcePower?:{format:string},sourceSystems?:{inventory:Record<string,number>,equipped:Record<string,string>},rpgProgression?:{format:string},actors:Record<string,ActorState>}} EquipmentState */
/** @typedef {{name:string,slot?:string|null,tier?:string,bonuses:readonly {type:string,variable:string,value:number}[]}} EquipmentItem */
/** @type {Record<string,EquipmentItem>} */
const items=REGISTRY.itemTypes;
export const EQUIPMENT_POWER_FORMAT='jianghu-combat-power-v2';
/** @param {Pick<EquipmentState,"sourcePower">} s */
export const disciplineActive=s=>s.sourcePower?.format===EQUIPMENT_POWER_FORMAT;
export const DIVINE_BLADE='God-Bone Executioner Blade';
export const BLADE_CASTS=Object.freeze(['Flame Blade - Azure Lotus','Ice Blade - Frozen Star Slash']);
// New sword techniques require an actual owned blade in BOTH power modes.
export const SWORD_STRIKE_NAMES=Object.freeze(['Sword Qi Slash','Sword Art - Crescent Moon Slash','Plum Blossom First Form Morning Dew','Plum Blossom Second Form Wind Through Branches']);
export const ARMOR_POLICY=Object.freeze({'Mortal Iron Chainmail':2,'Imperial Scale Armor':6,'Crimson Scale Armor':4});
/** @param {EquipmentState} s @param {string} slot */
export function ownedEquipped(s,slot){const x=s.sourceSystems,n=x?.equipped?.[slot];if(!x||typeof n!=='string'||!Object.hasOwn(x.inventory,n)||x.inventory[n]<1 )return null;const item=creatorItemDefinition(s,n);return item?.slot===slot?item:null;}
/** @param {EquipmentState} s */
export function equippedSword(s){const item=ownedEquipped(s,'weapon');return item?.bonuses.some(b=>b.type==='skill'&&b.variable==='Sword Art'&&Number.isSafeInteger(b.value)&&b.value>0)?item:null;}
/** @param {EquipmentState} s @param {string} name */
export function bladeCastAllowed(s,name){return SWORD_STRIKE_NAMES.includes(name)?!!equippedSword(s):!disciplineActive(s)||!BLADE_CASTS.includes(name)||!!equippedSword(s);}
/** @param {EquipmentState} s @param {string} targetId */
export function sourceArmor(s,targetId){if(!disciplineActive(s)||targetId!=='pc_001')return 0;const item=ownedEquipped(s,'body');return item&&Object.hasOwn(ARMOR_POLICY,item.name)?ARMOR_POLICY[/** @type {keyof typeof ARMOR_POLICY} */(item.name)]:0;}
/** A divine blade is not currently obtainable through canonical gameplay. The
 * evidence evaluator is intentionally advisory until artifact acquisition and
 * attunement exist. It never changes hit/damage or authorizes a victory. */
/** @param {EquipmentState} s @param {string} actorId @param {string} targetId */
export function extraordinaryEvidence(s,actorId,targetId){
 const a=s.actors[actorId],t=s.actors[targetId],item=actorId==='pc_001'?ownedEquipped(s,'weapon'):null;
 const divine=!!(item?.name===DIVINE_BLADE&&item.tier==='divine');
 const compromised=!!(t?.alive&&BigInt(t.hp)*4n<=BigInt(t.maxHp)&&t.meridianIntegrity<=30);
 const local=!!(a?.alive&&t?.alive&&actorId!==targetId&&a.locationId===t.locationId&&typeof a.areaId==='string'&&a.areaId.length>0&&a.areaId===t.areaId);
 return {divine,compromised,local,count:local?Number(divine)+Number(compromised):0,authorized:false};
}
/** @param {EquipmentState} s */
export function disciplineSummary(s){
 if(!disciplineActive(s))return '';
 const sword=equippedSword(s),x=s.sourceSystems;
 if(s.rpgProgression&&x){const stats=projectEquipmentBonuses(x.inventory,x.equipped,s.creatorTools?.customItems).bonuses.stat;return `Equipment discipline: ${sword?'sword '+sword.name:'no compatible sword'}; source equipment armor ${stats.armor??0}, physical damage ${stats.damage??0}; RPG attribute modifiers apply separately; upward defeat still blocked.`;}
 return `Equipment discipline: ${sword?'sword '+sword.name:'no compatible sword'}; armor reduction ${sourceArmor(s,'pc_001')}; upward defeat still blocked.`;
}
