/** M9.1 versioned, deliberately bounded GM proposal contract. This marker is
 * provenance, not an authentication mechanism. The trusted UI stages and
 * confirms; reducers still enforce all state prerequisites. */
import {reviewedV3} from './reviewed-actions-v3.js';
export const GM_V2_FIELDS=Object.freeze(Object.fromEntries(Object.entries({
  NPC_APPOINTMENT_REQUEST:['npc'], NPC_APPOINTMENT_KEEP:['npc'],
  HERB_GATHER:[], PILL_CRAFT:[], HERB_SELL:[], PRODUCED_PILL_BUY:[], FACTION_SUPPLY_CONTRIBUTE:['amount'],
  CANON_QUEST_ACCEPT:['questId'],
  CONTRACT_ACCEPT:['contractId'], CONTRACT_FULFILL:['contractId'], CONTRACT_CLAIM:['contractId'], CONTRACT_ABANDON:['contractId'],
  TRAVEL_LOCATION:['toLocation'], MEET_NPC:['name'], SOCIAL_APPROACH:['name','topic'], WORLD_LIFE_OBSERVE:['npc'],
  SOURCE_PURCHASE_ITEM:['merchant','itemId','quantity'], SOURCE_CONSUME_ITEM:['itemId'],
  SOURCE_EQUIP:['itemId'], SOURCE_UNEQUIP:['slot'], SOURCE_TRAIN_SKILL:['name'],
  SOURCE_TRAIN_EXTENDED:['name'], SOURCE_TRAIN_GENERALIZED:['name'], SOURCE_LEARN_ABILITY:['name'],
  SOURCE_TRACK_QUEST:['questId'], SOURCE_UNTRACK_QUEST:['questId'],
  CULTIVATION_ADVANCE:[], COMBAT_CAST:['name'], COMBAT_EQUIPPED_ATTACK:['targetId']
}).map(([k,v])=>[k,Object.freeze(v)])));
/** @param {unknown} kind */
export const isV2Action=kind=>typeof kind==='string'&&Object.hasOwn(GM_V2_FIELDS,kind);
/** @typedef {{origin?:unknown,actorId?:unknown,gmSchema?:unknown,kind?:unknown}} ActionProvenance */
/** @param {ActionProvenance|null|undefined} command */
export const reviewedV2=command=>command?.origin==='gm-reviewed'&&command.actorId==='pc_001'&&command.gmSchema===2&&isV2Action(command.kind);
/** @param {ActionProvenance|null|undefined} command */
export const playerAction=command=>command?.origin==='manual-ui'||reviewedV2(command)||reviewedV3(command);
