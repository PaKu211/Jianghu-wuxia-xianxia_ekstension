/** A player-only receipt for a local response choice after Jina's paid reading.
 * It records no calendar/deadline, prophecy content, event, or resulting
 * outcome, so it does not prove the source's month-end objective. */
import {canonical,safeAdd} from '../core/crypto.js';
import {SOURCE_SHA256} from '../source-systems/data/public-registry.js';
import {AREA_RULES_SHA256} from './area-rules.js';
import {exactKeys as exact,integer as int} from './world-contracts.js';
import {FORTUNE_TELLER_READING_ID} from './fortune-teller-reading.js';

export const FORTUNE_TELLER_PROPHECY_CHOICES=Object.freeze(['prevent','fulfill','disprove']);
export const FORTUNE_TELLER_PROPHECY_FACTS='local-response-choice-v1';
export const FORTUNE_TELLER_PROPHECY_POLICY='fortune-teller-prophecy-choice-v1';
export const FORTUNE_TELLER_PROPHECY_KINDS=Object.freeze(['FORTUNE_TELLER_PROPHECY_CHOOSE']);

/** @typedef {typeof FORTUNE_TELLER_PROPHECY_CHOICES[number]} FortuneTellerProphecyChoice */
/** @typedef {{revision:number,tick:number,fromTick:number,journeyAcceptedRevision:number,
 * readingRevision:number,readingTick:number,choice:FortuneTellerProphecyChoice,
 * factsId:typeof FORTUNE_TELLER_PROPHECY_FACTS}} FortuneTellerProphecyChoiceReceipt */
/** @typedef {{version:1,policy:typeof FORTUNE_TELLER_PROPHECY_POLICY,sourceHash:string,mapHash:string,
 * journeyAcceptedRevision:number,receipt:FortuneTellerProphecyChoiceReceipt}} FortuneTellerProphecyChoiceLedger */
/** @typedef {import('../core/kernel.js').KernelState & {
 * fortuneTellerReading?:import('./fortune-teller-reading.js').FortuneTellerReadingLedger,
 * fortuneTellerProphecy?:FortuneTellerProphecyChoiceLedger,
 * journeyQuests?:{records:Record<string,{acceptedRevision:number,acceptedTick:number,
 * evidence:{objectiveId:string,kind:string,revision:number,tick:number,
 * readingRevision?:number,readingTick?:number,choice?:string}[],
 * completedRevision:number|null,claimedRevision:number|null}>}}} State */
/** @typedef {import('../core/event-contracts.js').GameCommand} Command */
/** @typedef {{kind:'FORTUNE_TELLER_PROPHECY_CHOOSE',revision:number,fromTick:number,tick:number,
 * journeyAcceptedRevision:number,readingRevision:number,readingTick:number,
 * choice:FortuneTellerProphecyChoice,factsId:typeof FORTUNE_TELLER_PROPHECY_FACTS}} Gate */

/** @param {unknown} value @returns {value is FortuneTellerProphecyChoice} */
const validChoice=value=>typeof value==='string'&&
 FORTUNE_TELLER_PROPHECY_CHOICES.includes(/** @type {FortuneTellerProphecyChoice} */(value));

/** @param {State} state @param {Command} command @returns {Gate} */
export function previewFortuneTellerProphecyChoice(state,command){
 if(!FORTUNE_TELLER_PROPHECY_KINDS.includes(command.kind)||command.actorId!=='pc_001'||
  command.origin!=='manual-ui'||Object.hasOwn(command,'gmSchema'))
  throw Error('FORTUNE_TELLER_PROPHECY_PLAYER_REQUIRED');
 if(!exact(command.payload,['choice']))throw Error('FORTUNE_TELLER_PROPHECY_PAYLOAD_INVALID');
 if(!validChoice(command.payload.choice))throw Error('FORTUNE_TELLER_PROPHECY_CHOICE_INVALID');
 if(state.rulesetId!=='murim-starter'||state.worldMapHash!==AREA_RULES_SHA256||
  state.sourceSystems?.format!=='jianghu-main-source-v4')
  throw Error('FORTUNE_TELLER_PROPHECY_PROFILE_REQUIRED');
 const pc=state.actors.pc_001;
 if(!pc?.alive||pc.hp<1)throw Error('ACTOR_INCAPACITATED');
 if(state.npcCombat?.active||state.sourceCombat?.bind)
  throw Error('FORTUNE_TELLER_PROPHECY_BUSY');
 const row=state.journeyQuests?.records[FORTUNE_TELLER_READING_ID];
 if(state.fortuneTellerProphecy||row?.evidence.some(e=>e.objectiveId==='record_local_response_choice'))
  throw Error('FORTUNE_TELLER_PROPHECY_ALREADY_RECORDED');
 if(!row||row.completedRevision!==null||row.claimedRevision!==null)
  throw Error('FORTUNE_TELLER_PROPHECY_JOURNEY_REQUIRED');
 const reading=state.fortuneTellerReading?.receipt,evidence=row.evidence[0];
 if(!reading||row.evidence.length!==1||row.acceptedRevision!==reading.journeyAcceptedRevision||
  evidence?.objectiveId!=='ask_jina_for_a_reading'||evidence.kind!=='FORTUNE_TELLER_READING'||
  evidence.revision!==reading.revision||evidence.tick!==reading.tick)
  throw Error('FORTUNE_TELLER_PROPHECY_READING_REQUIRED');
 return {kind:'FORTUNE_TELLER_PROPHECY_CHOOSE',revision:safeAdd(state.revision,1),
  fromTick:state.logicalTick,tick:safeAdd(state.logicalTick,1),
  journeyAcceptedRevision:row.acceptedRevision,readingRevision:reading.revision,
  readingTick:reading.tick,choice:command.payload.choice,factsId:FORTUNE_TELLER_PROPHECY_FACTS};
}

/** @param {State} state */
export function assertFortuneTellerProphecyChoice(state){
 const ledger=state.fortuneTellerProphecy;
 if(ledger===undefined)return;
 const row=state.journeyQuests?.records[FORTUNE_TELLER_READING_ID],
  reading=state.fortuneTellerReading?.receipt,receipt=ledger.receipt,
  readingEvidence=Array.isArray(row?.evidence)?row.evidence[0]:undefined,
  choiceEvidence=Array.isArray(row?.evidence)?row.evidence[1]:undefined;
 if(state.rulesetId!=='murim-starter'||state.worldMapHash!==AREA_RULES_SHA256||
  state.sourceSystems?.format!=='jianghu-main-source-v4'||!row||!reading||!receipt||
  !exact(ledger,['version','policy','sourceHash','mapHash','journeyAcceptedRevision','receipt'])||
  ledger.version!==1||ledger.policy!==FORTUNE_TELLER_PROPHECY_POLICY||
  ledger.sourceHash!==SOURCE_SHA256||ledger.mapHash!==AREA_RULES_SHA256||
  ledger.journeyAcceptedRevision!==row.acceptedRevision||
  !exact(receipt,['revision','tick','fromTick','journeyAcceptedRevision','readingRevision',
   'readingTick','choice','factsId'])||
  receipt.journeyAcceptedRevision!==row.acceptedRevision||
  !int(receipt.revision,reading.revision+1,state.revision)||
  !int(receipt.fromTick,reading.tick,state.logicalTick)||
  receipt.tick!==safeAdd(receipt.fromTick,1)||receipt.tick>state.logicalTick||
  receipt.readingRevision!==reading.revision||receipt.readingTick!==reading.tick||
  !validChoice(receipt.choice)||receipt.factsId!==FORTUNE_TELLER_PROPHECY_FACTS||
  !readingEvidence||!exact(readingEvidence,['objectiveId','kind','revision','tick','fromTick',
   'journeyAcceptedRevision','contactTick','npc','locationId','areaId','amount',
   'balanceBefore','balanceAfter','factsId'])||
  readingEvidence.objectiveId!=='ask_jina_for_a_reading'||
  readingEvidence.kind!=='FORTUNE_TELLER_READING'||
  readingEvidence.revision!==reading.revision||readingEvidence.tick!==reading.tick||
  !choiceEvidence||!exact(choiceEvidence,['objectiveId','kind','revision','tick','fromTick',
   'journeyAcceptedRevision','readingRevision','readingTick','choice','factsId'])||
  choiceEvidence.objectiveId!=='record_local_response_choice'||
  choiceEvidence.kind!=='FORTUNE_TELLER_PROPHECY_CHOOSE'||
  choiceEvidence.revision!==receipt.revision||choiceEvidence.tick!==receipt.tick||
  choiceEvidence.fromTick!==receipt.fromTick||
  choiceEvidence.journeyAcceptedRevision!==receipt.journeyAcceptedRevision||
  choiceEvidence.readingRevision!==receipt.readingRevision||
  choiceEvidence.readingTick!==receipt.readingTick||choiceEvidence.choice!==receipt.choice||
  choiceEvidence.factsId!==receipt.factsId||row.evidence.length!==2)
  throw Error('FORTUNE_TELLER_PROPHECY_STATE_INVALID');
}

/** @param {State} state @param {Command} command @param {Gate} gate */
export function applyFortuneTellerProphecyChoice(state,command,gate){
 const verified=previewFortuneTellerProphecyChoice(state,command);
 if(!gate||canonical(gate)!==canonical(verified))
  throw Error('FORTUNE_TELLER_PROPHECY_GATE_INVALID');
 const receipt={revision:gate.revision,tick:gate.tick,fromTick:gate.fromTick,
  journeyAcceptedRevision:gate.journeyAcceptedRevision,readingRevision:gate.readingRevision,
  readingTick:gate.readingTick,choice:gate.choice,factsId:gate.factsId};
 state.fortuneTellerProphecy={version:1,policy:FORTUNE_TELLER_PROPHECY_POLICY,
  sourceHash:SOURCE_SHA256,mapHash:AREA_RULES_SHA256,
  journeyAcceptedRevision:gate.journeyAcceptedRevision,receipt};
 state.logicalTick=gate.tick;
 return `Recorded the local choice to ${gate.choice} Jina’s unspecified prophecy; no prophecy content, month-end timing, event, or resulting outcome is established`;
}
