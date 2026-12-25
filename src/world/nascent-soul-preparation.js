/** Dedicated Journey receipt for preparing a Core Formation qi core at the
 * authored Heaven-Piercing Peak site. Hatching and tribulation remain unsupported. */
import {canonical,safeAdd} from '../core/crypto.js';
import {exactKeys as exact,integer as int} from './world-contracts.js';
import {SOURCE_SHA256} from '../source-systems/data/public-registry.js';
import {AREA_RULES_SHA256} from './area-rules.js';

export const NASCENT_SOUL_CORE_PREPARATION_ID='nascent-soul-core-preparation';
export const NASCENT_SOUL_CORE_PREPARATION_LOCATION='Heaven-Piercing Peak';
export const NASCENT_SOUL_CORE_PREPARATION_POLICY='nascent-soul-core-preparation-v1';
export const NASCENT_SOUL_CORE_PREPARATION_TICKS=4;
export const NASCENT_SOUL_CORE_PREPARATION_KINDS=Object.freeze(['NASCENT_SOUL_CORE_PREPARE']);
const JOURNEY_OBJECTIVE='prepare_the_core';
const CULTIVATION_STEP=7;
const CULTIVATION_REALM='Core Formation';
const CULTIVATION_FORMATS=new Set(['jianghu-mortal-cultivation-v1','jianghu-mortal-cultivation-v2']);

/** @typedef {{revision:number,tick:number,fromTick:number,locationId:typeof NASCENT_SOUL_CORE_PREPARATION_LOCATION,journeyAcceptedRevision:number,cultivationFormat:string,cultivationStep:number,cultivationLastAdvanceTick:number,realm:typeof CULTIVATION_REALM}} PreparationReceipt */
/** @typedef {{version:1,policy:typeof NASCENT_SOUL_CORE_PREPARATION_POLICY,sourceHash:string,mapHash:string,journeyAcceptedRevision:number,receipt:PreparationReceipt}} NascentSoulPreparationLedger */
/** @typedef {import('../core/kernel.js').KernelState & {nascentSoulPreparation?:NascentSoulPreparationLedger}} State */
/** @typedef {import('../core/event-contracts.js').GameCommand} Command */
/** @typedef {{kind:'NASCENT_SOUL_CORE_PREPARE',revision:number,tick:number,fromTick:number,locationId:typeof NASCENT_SOUL_CORE_PREPARATION_LOCATION,journeyAcceptedRevision:number,cultivationFormat:string,cultivationStep:number,cultivationLastAdvanceTick:number,realm:typeof CULTIVATION_REALM}} Gate */

/** @param {State} s */
function activeJourney(s){
 const row=s.journeyQuests?.records[NASCENT_SOUL_CORE_PREPARATION_ID];
 if(!row||row.acceptedRevision>s.revision||row.completedRevision!==null||row.claimedRevision!==null)
  throw Error('NASCENT_SOUL_CORE_JOURNEY_REQUIRED');
 return row;
}

/** @param {State} s @param {Command} c @returns {Gate} */
export function previewNascentSoulPreparation(s,c){
 if(!NASCENT_SOUL_CORE_PREPARATION_KINDS.includes(c.kind)||c.actorId!=='pc_001'||
  c.origin!=='manual-ui'||Object.hasOwn(c,'gmSchema'))
  throw Error('NASCENT_SOUL_CORE_PLAYER_REQUIRED');
 if(!exact(c.payload,[]))throw Error('NASCENT_SOUL_CORE_PAYLOAD_INVALID');
 if(s.rulesetId!=='murim-starter'||s.worldMapHash!==AREA_RULES_SHA256||
  s.sourceSystems?.format!=='jianghu-main-source-v4')
  throw Error('NASCENT_SOUL_CORE_PROFILE_REQUIRED');
 const pc=s.actors.pc_001,cultivation=s.sourceCultivation;
 if(!pc?.alive||pc.hp<1)throw Error('ACTOR_INCAPACITATED');
 if(s.npcCombat?.active||s.sourceCombat?.bind)throw Error('NASCENT_SOUL_CORE_BUSY');
 if(!cultivation||cultivation.step!==CULTIVATION_STEP||pc.realmId!==CULTIVATION_REALM||
  !CULTIVATION_FORMATS.has(cultivation.format)||s.higherCultivation)
  throw Error('NASCENT_SOUL_CORE_STAGE_REQUIRED');
 if(pc.locationId!==NASCENT_SOUL_CORE_PREPARATION_LOCATION)
  throw Error('NASCENT_SOUL_CORE_SITE_REQUIRED');
 if(s.nascentSoulPreparation)throw Error('NASCENT_SOUL_CORE_ALREADY_PREPARED');
 const row=activeJourney(s);
 return {kind:'NASCENT_SOUL_CORE_PREPARE',revision:safeAdd(s.revision,1),
  tick:safeAdd(s.logicalTick,NASCENT_SOUL_CORE_PREPARATION_TICKS),fromTick:s.logicalTick,
  locationId:NASCENT_SOUL_CORE_PREPARATION_LOCATION,journeyAcceptedRevision:row.acceptedRevision,
  cultivationFormat:cultivation.format,cultivationStep:CULTIVATION_STEP,
  cultivationLastAdvanceTick:cultivation.lastAdvanceTick,realm:CULTIVATION_REALM};
}

/** @param {State} s */
export function assertNascentSoulPreparation(s){
 const ledger=s.nascentSoulPreparation;if(ledger===undefined)return;
 const row=s.journeyQuests?.records[NASCENT_SOUL_CORE_PREPARATION_ID],
  cultivation=s.sourceCultivation,receipt=ledger.receipt;
 if(s.rulesetId!=='murim-starter'||s.worldMapHash!==AREA_RULES_SHA256||
  s.sourceSystems?.format!=='jianghu-main-source-v4'||!row||!cultivation||
  !exact(ledger,['version','policy','sourceHash','mapHash','journeyAcceptedRevision','receipt'])||
  ledger.version!==1||ledger.policy!==NASCENT_SOUL_CORE_PREPARATION_POLICY||
  ledger.sourceHash!==SOURCE_SHA256||ledger.mapHash!==AREA_RULES_SHA256||
  ledger.journeyAcceptedRevision!==row.acceptedRevision||
  row.acceptedRevision>=receipt?.revision||!exact(receipt,['revision','tick','fromTick','locationId',
   'journeyAcceptedRevision','cultivationFormat','cultivationStep','cultivationLastAdvanceTick','realm'])||
  receipt.journeyAcceptedRevision!==row.acceptedRevision||
  receipt.locationId!==NASCENT_SOUL_CORE_PREPARATION_LOCATION||
  receipt.realm!==CULTIVATION_REALM||receipt.cultivationStep!==CULTIVATION_STEP||
  !CULTIVATION_FORMATS.has(receipt.cultivationFormat)||
  receipt.cultivationFormat!==cultivation.format||
  !int(receipt.revision,row.acceptedRevision+1,s.revision)||
  !int(receipt.fromTick,row.acceptedTick,s.logicalTick)||
  receipt.tick!==receipt.fromTick+NASCENT_SOUL_CORE_PREPARATION_TICKS||
  !int(receipt.cultivationLastAdvanceTick,0,receipt.fromTick)||
  !int(cultivation.step,CULTIVATION_STEP)||!int(cultivation.lastAdvanceTick,0,s.logicalTick)||
  (cultivation.step===CULTIVATION_STEP
   ?cultivation.lastAdvanceTick!==receipt.cultivationLastAdvanceTick
   :cultivation.lastAdvanceTick<=receipt.tick))
  throw Error('NASCENT_SOUL_CORE_STATE_INVALID');
 const evidence=row.evidence.find(item=>item.objectiveId===JOURNEY_OBJECTIVE);
 if(evidence?.kind!=='NASCENT_SOUL_CORE_PREPARE'||evidence.revision!==receipt.revision||
  evidence.tick!==receipt.tick)
  throw Error('NASCENT_SOUL_CORE_STATE_INVALID');
}

/** @param {State} s @param {Command} c @param {Gate} gate */
export function applyNascentSoulPreparation(s,c,gate){
 const verified=previewNascentSoulPreparation(s,c);
 if(!gate||canonical(gate)!==canonical(verified))throw Error('NASCENT_SOUL_CORE_GATE_INVALID');
 const receipt={revision:gate.revision,tick:gate.tick,fromTick:gate.fromTick,
  locationId:gate.locationId,journeyAcceptedRevision:gate.journeyAcceptedRevision,
  cultivationFormat:gate.cultivationFormat,cultivationStep:gate.cultivationStep,
  cultivationLastAdvanceTick:gate.cultivationLastAdvanceTick,realm:gate.realm};
 s.nascentSoulPreparation={version:1,policy:NASCENT_SOUL_CORE_PREPARATION_POLICY,
  sourceHash:SOURCE_SHA256,mapHash:AREA_RULES_SHA256,
  journeyAcceptedRevision:gate.journeyAcceptedRevision,receipt};
 s.logicalTick=gate.tick;
 return 'Recorded local qi-core preparation at Heaven-Piercing Peak; no hatching, tribulation, cultivation advance, or reward granted';
}
