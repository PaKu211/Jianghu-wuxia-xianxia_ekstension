/** A paid, source-specific Jina reading receipt.
 * It records delivery of the requested service only; no prophecy text,
 * deadline, player response, or authored event is stored. */
import {canonical,safeAdd} from '../core/crypto.js';
import {SOURCE_SHA256} from '../source-systems/data/public-registry.js';
import {AREA_RULES_SHA256} from './area-rules.js';
import {exactKeys as exact,integer as int} from './world-contracts.js';
import {localScheduledNPCs,npcPositionAt} from './npc-autonomy.js';

export const FORTUNE_TELLER_READING_ID='fortune-teller-prophecy-reading';
export const FORTUNE_TELLER_READING_NPC='Fortune Teller Jina';
export const FORTUNE_TELLER_READING_LOCATION='Lantern Night Market';
export const FORTUNE_TELLER_READING_AREA='Fortune Lane';
export const FORTUNE_TELLER_READING_FEE=5;
export const FORTUNE_TELLER_READING_FACTS='paid-reading-delivered-v1';
export const FORTUNE_TELLER_READING_POLICY='fortune-teller-reading-v1';
export const FORTUNE_TELLER_READING_KINDS=Object.freeze(['FORTUNE_TELLER_READING']);

/** @typedef {{revision:number,tick:number,fromTick:number,journeyAcceptedRevision:number,
 * contactTick:number,npc:typeof FORTUNE_TELLER_READING_NPC,
 * locationId:typeof FORTUNE_TELLER_READING_LOCATION,areaId:typeof FORTUNE_TELLER_READING_AREA,
 * amount:number,balanceBefore:number,balanceAfter:number,
 * factsId:typeof FORTUNE_TELLER_READING_FACTS}} FortuneTellerReadingReceipt */
/** @typedef {{version:1,policy:typeof FORTUNE_TELLER_READING_POLICY,sourceHash:string,mapHash:string,
 * journeyAcceptedRevision:number,receipt:FortuneTellerReadingReceipt}} FortuneTellerReadingLedger */
/** @typedef {import('../core/kernel.js').KernelState & {fortuneTellerReading?:FortuneTellerReadingLedger,
 * journeyQuests?:{records:Record<string,{acceptedRevision:number,acceptedTick:number,
 * evidence:{kind:string,revision:number,tick:number}[],completedRevision:number|null,claimedRevision:number|null}>},
 * npcMemory?:{version:number,contacts:Record<string,{lastSeenTick:number}>}}} State */
/** @typedef {import('../core/event-contracts.js').GameCommand} Command */
/** @typedef {{kind:'FORTUNE_TELLER_READING',revision:number,fromTick:number,tick:number,
 * journeyAcceptedRevision:number,contactTick:number,npc:typeof FORTUNE_TELLER_READING_NPC,
 * locationId:typeof FORTUNE_TELLER_READING_LOCATION,areaId:typeof FORTUNE_TELLER_READING_AREA,
 * amount:number,balanceBefore:number,balanceAfter:number,
 * factsId:typeof FORTUNE_TELLER_READING_FACTS}} Gate */

/** @param {State} state @param {Command} command @returns {Gate} */
export function previewFortuneTellerReading(state,command){
 if(!FORTUNE_TELLER_READING_KINDS.includes(command.kind)||command.actorId!=='pc_001'||
  command.origin!=='manual-ui'||Object.hasOwn(command,'gmSchema'))
  throw Error('FORTUNE_TELLER_READING_PLAYER_REQUIRED');
 if(!exact(command.payload,[]))throw Error('FORTUNE_TELLER_READING_PAYLOAD_INVALID');
 if(state.rulesetId!=='murim-starter'||state.worldMapHash!==AREA_RULES_SHA256||
  state.sourceSystems?.format!=='jianghu-main-source-v4')
  throw Error('FORTUNE_TELLER_READING_PROFILE_REQUIRED');
 const pc=state.actors.pc_001;
 if(!pc?.alive||pc.hp<1)throw Error('ACTOR_INCAPACITATED');
 if(state.npcCombat?.active||state.sourceCombat?.bind)throw Error('FORTUNE_TELLER_READING_BUSY');
 const row=state.journeyQuests?.records[FORTUNE_TELLER_READING_ID];
 if(!row||row.completedRevision!==null||row.claimedRevision!==null)
  throw Error('FORTUNE_TELLER_READING_JOURNEY_REQUIRED');
 if(row.evidence.length)throw Error('FORTUNE_TELLER_READING_ALREADY_RECORDED');
 if(pc.locationId!==FORTUNE_TELLER_READING_LOCATION||pc.areaId!==FORTUNE_TELLER_READING_AREA)
  throw Error('FORTUNE_TELLER_READING_SITE_REQUIRED');
 if(state.npcMemory?.version!==2)throw Error('FORTUNE_TELLER_READING_NETWORK_REQUIRED');
 const contact=state.npcMemory.contacts[FORTUNE_TELLER_READING_NPC];
 if(!contact||!int(contact.lastSeenTick,row.acceptedTick+1,state.logicalTick))
  throw Error('FORTUNE_TELLER_READING_CONTACT_REQUIRED');
 const present=localScheduledNPCs(state,{limit:32}).some(npc=>
  npc.name===FORTUNE_TELLER_READING_NPC&&npc.locationId===pc.locationId&&npc.areaId===pc.areaId);
 if(!present)throw Error('FORTUNE_TELLER_READING_NPC_UNAVAILABLE');
 for(let tick=state.logicalTick;tick<=safeAdd(state.logicalTick,1);tick++){
  const npc=npcPositionAt(FORTUNE_TELLER_READING_NPC,tick,{seed:state.seed});
  if(npc?.locationId!==pc.locationId||npc.areaId!==pc.areaId)
   throw Error('FORTUNE_TELLER_READING_WINDOW_REQUIRED');
 }
 const balance=state.wallets?.pc_001?.spirit_stones??0;
 if(!int(balance,0)||balance<FORTUNE_TELLER_READING_FEE)
  throw Error('FORTUNE_TELLER_READING_FUNDS_REQUIRED');
 return {kind:'FORTUNE_TELLER_READING',revision:safeAdd(state.revision,1),
  fromTick:state.logicalTick,tick:safeAdd(state.logicalTick,1),
  journeyAcceptedRevision:row.acceptedRevision,contactTick:contact.lastSeenTick,
  npc:FORTUNE_TELLER_READING_NPC,locationId:FORTUNE_TELLER_READING_LOCATION,
  areaId:FORTUNE_TELLER_READING_AREA,amount:FORTUNE_TELLER_READING_FEE,
  balanceBefore:balance,balanceAfter:balance-FORTUNE_TELLER_READING_FEE,
  factsId:FORTUNE_TELLER_READING_FACTS};
}

/** @param {State} state */
export function assertFortuneTellerReading(state){
 const ledger=state.fortuneTellerReading;
 if(ledger===undefined)return;
 const row=state.journeyQuests?.records[FORTUNE_TELLER_READING_ID],
  receipt=ledger.receipt,contact=state.npcMemory?.contacts?.[FORTUNE_TELLER_READING_NPC],
  evidence=Array.isArray(row?.evidence)?row.evidence[0]:undefined;
 if(state.rulesetId!=='murim-starter'||state.worldMapHash!==AREA_RULES_SHA256||
  state.sourceSystems?.format!=='jianghu-main-source-v4'||!row||!receipt||
  state.npcMemory?.version!==2||
  !exact(ledger,['version','policy','sourceHash','mapHash','journeyAcceptedRevision','receipt'])||
  ledger.version!==1||ledger.policy!==FORTUNE_TELLER_READING_POLICY||
  ledger.sourceHash!==SOURCE_SHA256||ledger.mapHash!==AREA_RULES_SHA256||
  ledger.journeyAcceptedRevision!==row.acceptedRevision||
  !exact(receipt,['revision','tick','fromTick','journeyAcceptedRevision','contactTick','npc',
   'locationId','areaId','amount','balanceBefore','balanceAfter','factsId'])||
  receipt.journeyAcceptedRevision!==row.acceptedRevision||
  !int(receipt.revision,row.acceptedRevision+1,state.revision)||
  !int(receipt.fromTick,row.acceptedTick,state.logicalTick)||
  receipt.tick!==safeAdd(receipt.fromTick,1)||receipt.tick>state.logicalTick||
  !int(receipt.contactTick,row.acceptedTick+1,receipt.fromTick)||
  !contact||contact.lastSeenTick<receipt.contactTick||
  receipt.npc!==FORTUNE_TELLER_READING_NPC||
  receipt.locationId!==FORTUNE_TELLER_READING_LOCATION||
  receipt.areaId!==FORTUNE_TELLER_READING_AREA||
  receipt.amount!==FORTUNE_TELLER_READING_FEE||
  !int(receipt.balanceBefore,FORTUNE_TELLER_READING_FEE)||
  receipt.balanceAfter!==receipt.balanceBefore-FORTUNE_TELLER_READING_FEE||
  receipt.factsId!==FORTUNE_TELLER_READING_FACTS||
   !evidence||row.evidence.length<1||row.evidence.length>2||
   !exact(evidence,['objectiveId','kind','revision','tick','fromTick',
   'journeyAcceptedRevision','contactTick','npc','locationId','areaId','amount',
   'balanceBefore','balanceAfter','factsId'])||
  evidence.objectiveId!=='ask_jina_for_a_reading'||
  evidence.kind!=='FORTUNE_TELLER_READING'||evidence.revision!==receipt.revision||
  evidence.tick!==receipt.tick||evidence.fromTick!==receipt.fromTick||
  evidence.journeyAcceptedRevision!==receipt.journeyAcceptedRevision||
  evidence.contactTick!==receipt.contactTick||evidence.npc!==receipt.npc||
  evidence.locationId!==receipt.locationId||evidence.areaId!==receipt.areaId||
  evidence.amount!==receipt.amount||evidence.balanceBefore!==receipt.balanceBefore||
   evidence.balanceAfter!==receipt.balanceAfter||evidence.factsId!==receipt.factsId)
  throw Error('FORTUNE_TELLER_READING_STATE_INVALID');
 const atContact=npcPositionAt(FORTUNE_TELLER_READING_NPC,receipt.contactTick,{seed:state.seed});
 if(atContact?.locationId!==FORTUNE_TELLER_READING_LOCATION||
  atContact.areaId!==FORTUNE_TELLER_READING_AREA)
  throw Error('FORTUNE_TELLER_READING_STATE_INVALID');
 for(let tick=receipt.fromTick;tick<=receipt.tick;tick++){
  const npc=npcPositionAt(FORTUNE_TELLER_READING_NPC,tick,{seed:state.seed});
  if(npc?.locationId!==FORTUNE_TELLER_READING_LOCATION||
   npc.areaId!==FORTUNE_TELLER_READING_AREA)
   throw Error('FORTUNE_TELLER_READING_STATE_INVALID');
 }
}

/** @param {State} state @param {Command} command @param {Gate} gate */
export function applyFortuneTellerReading(state,command,gate){
 const verified=previewFortuneTellerReading(state,command);
 if(!gate||canonical(gate)!==canonical(verified))
  throw Error('FORTUNE_TELLER_READING_GATE_INVALID');
 const receipt={revision:gate.revision,tick:gate.tick,fromTick:gate.fromTick,
  journeyAcceptedRevision:gate.journeyAcceptedRevision,contactTick:gate.contactTick,
  npc:gate.npc,locationId:gate.locationId,areaId:gate.areaId,amount:gate.amount,
  balanceBefore:gate.balanceBefore,balanceAfter:gate.balanceAfter,factsId:gate.factsId};
 state.wallets.pc_001.spirit_stones=gate.balanceAfter;
 state.fortuneTellerReading={version:1,policy:FORTUNE_TELLER_READING_POLICY,
  sourceHash:SOURCE_SHA256,mapHash:AREA_RULES_SHA256,
  journeyAcceptedRevision:gate.journeyAcceptedRevision,receipt};
 state.logicalTick=gate.tick;
 return 'Paid five Spirit Stones for Fortune Teller Jina’s reading service; delivery only is recorded, with no prophecy text, deadline, response, or event';
}
