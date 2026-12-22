/** Dedicated, player-confirmed briefing for Void Echo Seven's evacuation lead.
 * The receipt proves the refuge's stated needs only; it does not negotiate an
 * evacuation, stabilize a dimension, or complete the authored story. */
import {canonical,safeAdd} from '../core/crypto.js';
import {SOURCE_SHA256} from '../source-systems/data/public-registry.js';
import {AREA_RULES_SHA256} from './area-rules.js';
import {exactKeys as exact,integer as int} from './world-contracts.js';
import {localScheduledNPCs,npcPositionAt} from './npc-autonomy.js';

export const VOID_WALKER_BRIEFING_ID='void-walker-refuge-briefing';
export const VOID_WALKER_BRIEFING_NPC='Void Echo Seven';
export const VOID_WALKER_BRIEFING_LOCATION='Dimensional Breach Point';
export const VOID_WALKER_BRIEFING_FACTS='void-refuge-needs-v1';
export const VOID_WALKER_BRIEFING_TICKS=2;
export const VOID_WALKER_BRIEFING_POLICY='void-walker-refuge-briefing-v1';
export const VOID_WALKER_BRIEFING_KINDS=Object.freeze(['VOID_WALKER_REFUGE_BRIEFING']);

/** @typedef {{revision:number,tick:number,fromTick:number,journeyAcceptedRevision:number,
 * contactTick:number,npc:typeof VOID_WALKER_BRIEFING_NPC,
 * locationId:typeof VOID_WALKER_BRIEFING_LOCATION,factsId:typeof VOID_WALKER_BRIEFING_FACTS}} VoidWalkerBriefingReceipt */
/** @typedef {{version:1,policy:typeof VOID_WALKER_BRIEFING_POLICY,sourceHash:string,mapHash:string,
 * journeyAcceptedRevision:number,receipt:VoidWalkerBriefingReceipt}} VoidWalkerBriefingLedger */
/** @typedef {import('../core/kernel.js').KernelState & {voidWalkerBriefing?:VoidWalkerBriefingLedger,
 * journeyQuests?:{records:Record<string,{acceptedRevision:number,acceptedTick:number,
 * evidence:{kind:string,revision:number,tick:number}[],completedRevision:number|null,claimedRevision:number|null}>},
 * npcMemory?:{version:number,contacts:Record<string,{lastSeenTick:number}>}}} State */
/** @typedef {import('../core/event-contracts.js').GameCommand} Command */
/** @typedef {{kind:'VOID_WALKER_REFUGE_BRIEFING',revision:number,fromTick:number,tick:number,
 * journeyAcceptedRevision:number,contactTick:number,npc:typeof VOID_WALKER_BRIEFING_NPC,
 * locationId:typeof VOID_WALKER_BRIEFING_LOCATION,
 * factsId:typeof VOID_WALKER_BRIEFING_FACTS}} Gate */

/** @param {State} state @param {Command} command @returns {Gate} */
export function previewVoidWalkerBriefing(state,command){
 if(!VOID_WALKER_BRIEFING_KINDS.includes(command.kind)||command.actorId!=='pc_001'||
  command.origin!=='manual-ui'||Object.hasOwn(command,'gmSchema'))
  throw Error('VOID_WALKER_REFUGE_PLAYER_REQUIRED');
 if(!exact(command.payload,[]))throw Error('VOID_WALKER_REFUGE_PAYLOAD_INVALID');
 if(state.rulesetId!=='murim-starter'||state.worldMapHash!==AREA_RULES_SHA256||
  state.sourceSystems?.format!=='jianghu-main-source-v4')
  throw Error('VOID_WALKER_REFUGE_PROFILE_REQUIRED');
 const pc=state.actors.pc_001;
 if(!pc?.alive||pc.hp<1)throw Error('ACTOR_INCAPACITATED');
 if(state.npcCombat?.active||state.sourceCombat?.bind)throw Error('VOID_WALKER_REFUGE_BUSY');
 const row=state.journeyQuests?.records[VOID_WALKER_BRIEFING_ID];
 if(!row||row.completedRevision!==null||row.claimedRevision!==null)
  throw Error('VOID_WALKER_REFUGE_JOURNEY_REQUIRED');
 if(row.evidence.length)throw Error('VOID_WALKER_REFUGE_ALREADY_BRIEFED');
 if(pc.locationId!==VOID_WALKER_BRIEFING_LOCATION||pc.areaId!==undefined)
  throw Error('VOID_WALKER_REFUGE_SITE_REQUIRED');
 if(state.npcMemory?.version!==2)
  throw Error('VOID_WALKER_REFUGE_NETWORK_REQUIRED');
 const contact=state.npcMemory?.contacts?.[VOID_WALKER_BRIEFING_NPC];
 if(!contact||!int(contact.lastSeenTick,safeAdd(row.acceptedTick,1),state.logicalTick))
  throw Error('VOID_WALKER_REFUGE_CONTACT_REQUIRED');
 if(!localScheduledNPCs(state,{limit:32}).some(npc=>npc.name===VOID_WALKER_BRIEFING_NPC))
  throw Error('VOID_WALKER_REFUGE_NPC_UNAVAILABLE');
 const tick=safeAdd(state.logicalTick,VOID_WALKER_BRIEFING_TICKS);
 for(let at=state.logicalTick;at<=tick;at++){
  const npc=npcPositionAt(VOID_WALKER_BRIEFING_NPC,at,{seed:state.seed});
  if(npc?.locationId!==VOID_WALKER_BRIEFING_LOCATION||!!npc.areaId!==!!pc.areaId||
   (npc.areaId||undefined)!==(pc.areaId||undefined))
   throw Error('VOID_WALKER_REFUGE_WINDOW_REQUIRED');
 }
 return {kind:'VOID_WALKER_REFUGE_BRIEFING',revision:safeAdd(state.revision,1),
  fromTick:state.logicalTick,tick,journeyAcceptedRevision:row.acceptedRevision,
  contactTick:contact.lastSeenTick,npc:VOID_WALKER_BRIEFING_NPC,
  locationId:VOID_WALKER_BRIEFING_LOCATION,
  factsId:VOID_WALKER_BRIEFING_FACTS};
}

/** @param {State} state */
export function assertVoidWalkerBriefing(state){
 const ledger=state.voidWalkerBriefing;
 if(ledger===undefined)return;
 const row=state.journeyQuests?.records[VOID_WALKER_BRIEFING_ID],
  receipt=ledger.receipt,contact=state.npcMemory?.contacts?.[VOID_WALKER_BRIEFING_NPC],
  evidence=Array.isArray(row?.evidence)?row.evidence[0]:undefined;
 if(state.rulesetId!=='murim-starter'||state.worldMapHash!==AREA_RULES_SHA256||
  state.sourceSystems?.format!=='jianghu-main-source-v4'||!row||!receipt||
  state.npcMemory?.version!==2||!Array.isArray(row.evidence)||
  !exact(ledger,['version','policy','sourceHash','mapHash','journeyAcceptedRevision','receipt'])||
  ledger.version!==1||ledger.policy!==VOID_WALKER_BRIEFING_POLICY||
  ledger.sourceHash!==SOURCE_SHA256||ledger.mapHash!==AREA_RULES_SHA256||
  ledger.journeyAcceptedRevision!==row.acceptedRevision||
  !exact(receipt,['revision','tick','fromTick','journeyAcceptedRevision','contactTick','npc','locationId','factsId'])||
  receipt.journeyAcceptedRevision!==row.acceptedRevision||
  !int(receipt.revision,row.acceptedRevision+1,state.revision)||
  !int(receipt.fromTick,row.acceptedTick,state.logicalTick)||
  receipt.tick!==safeAdd(receipt.fromTick,VOID_WALKER_BRIEFING_TICKS)||
  receipt.tick>state.logicalTick||
  !int(receipt.contactTick,row.acceptedTick+1,receipt.fromTick)||
  !contact||contact.lastSeenTick<receipt.contactTick||
  receipt.npc!==VOID_WALKER_BRIEFING_NPC||
  receipt.locationId!==VOID_WALKER_BRIEFING_LOCATION||
  receipt.factsId!==VOID_WALKER_BRIEFING_FACTS||
  !evidence||!exact(evidence,['objectiveId','kind','revision','tick','fromTick',
   'journeyAcceptedRevision','contactTick','npc','locationId','factsId'])||
  evidence.objectiveId!=='meet_void_echo_seven'||
  evidence.revision!==receipt.revision||evidence.tick!==receipt.tick||
  evidence.fromTick!==receipt.fromTick||
  evidence.journeyAcceptedRevision!==receipt.journeyAcceptedRevision||
  evidence.contactTick!==receipt.contactTick||evidence.npc!==receipt.npc||
  evidence.locationId!==receipt.locationId||evidence.factsId!==receipt.factsId||
  row.evidence.length!==1)
  throw Error('VOID_WALKER_REFUGE_STATE_INVALID');
 for(let at=receipt.contactTick;at<=receipt.tick;at++){
  const npc=npcPositionAt(VOID_WALKER_BRIEFING_NPC,at,{seed:state.seed});
  if(npc?.locationId!==VOID_WALKER_BRIEFING_LOCATION||npc.areaId)
   throw Error('VOID_WALKER_REFUGE_STATE_INVALID');
 }
}

/** @param {State} state @param {Command} command @param {Gate} gate */
export function applyVoidWalkerBriefing(state,command,gate){
 const verified=previewVoidWalkerBriefing(state,command);
 if(!gate||canonical(gate)!==canonical(verified))
  throw Error('VOID_WALKER_REFUGE_GATE_INVALID');
 const receipt={revision:gate.revision,tick:gate.tick,fromTick:gate.fromTick,
  journeyAcceptedRevision:gate.journeyAcceptedRevision,contactTick:gate.contactTick,
  npc:gate.npc,locationId:gate.locationId,factsId:gate.factsId};
 state.voidWalkerBriefing={version:1,policy:VOID_WALKER_BRIEFING_POLICY,
  sourceHash:SOURCE_SHA256,mapHash:AREA_RULES_SHA256,
  journeyAcceptedRevision:gate.journeyAcceptedRevision,receipt};
 state.logicalTick=gate.tick;
 return 'Void Echo Seven explains that six of seventeen Void Walker dimensions have already fallen and the refuge is collapsing. Mass evacuation would ease pressure inside the pockets but accelerate the greater Formation’s collapse; an alternative needs power, knowledge, or materials capable of stabilizing or creating dimensional space at refuge scale. No terms or outcome were chosen.';
}
