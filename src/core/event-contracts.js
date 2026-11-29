// @ts-check
import {canonical,clone,sha256} from './crypto.js';

/** @typedef {{id:string,displayName:string,alive:boolean,hp:number,maxHp:number,qi:number,maxQi:number,meridianIntegrity:number,cultivationProgress:number,realmId:string,masteryByTechnique:Record<string,number>,attackRating:number,defenseRating:number,armorRating:number,locationId:string,areaId?:string}} ActorState */
/** @typedef {{capacity:number,items:Record<string,number>}} InventoryState */
/** Stable required fields shared by legacy and current campaigns. Optional feature ledgers remain outside this contract until individually migrated.
 * @typedef {{schemaVersion:1,campaignId:string,branchId:string,rulesetId:string,rulesetVersion:string,rulesetHash:string,seed:string,revision:number,logicalTick:number,eventHeadHash:string,actors:Record<string,ActorState>,wallets:Record<string,Record<string,number>>,inventories:Record<string,InventoryState>,npcCombat?:import('../world/npc-combat-contracts.js').NpcCombatLedger}} CampaignStateCore */
/** @typedef {{commandId:string,campaignId:string,branchId:string,actorId:string,origin:string,expectedRevision:number,kind:string,payload:Record<string,unknown>,gmSchema?:2|3|4}} GameCommand */
/** @typedef {{path:string[],op:'set',value:unknown}|{path:string[],op:'remove'}} StatePatch */
/** @typedef {Awaited<ReturnType<typeof import('./rng.js').roll>>} RollReceipt */
/** @typedef {{actorId:string,payload:Record<string,unknown>,gmSchema?:2|3|4}} ReplayCommand */
/** @typedef {{changes:StatePatch[],summary:string,origin:string,sourceCommand?:Record<string,unknown>,combatCommand?:ReplayCommand}} EventPayload */
/** @typedef {{eventId:string,commandId:string,sequence:number,branchId:string,turnIndex:number,kind:string,payload:EventPayload,rollReceipt:RollReceipt|null,prevHash:string,beforeHash:string}} EventBody */
/** @typedef {EventBody & {eventHash:string}} GameEvent */
/** @template S @typedef {{ok:true,code:'COMMITTED',revision:number,events:GameEvent[],receipt:{summary:string,dice:RollReceipt|null,stateHash:string},nextState:S,stateHash:string}|{ok:false,code:string,revision:number,events:[],nextState:S,receipt:null}} CommandResult */

/** Hash exactly the historical unhashed wire body; no new fields or schema migration.
 * @param {EventBody} body @returns {Promise<GameEvent>} */
export async function sealEvent(body){
  const encoded=canonical(body);
  /** @type {EventBody} */ const snapshot=clone(body);
  return {...snapshot,eventHash:await sha256(encoded)};
}
