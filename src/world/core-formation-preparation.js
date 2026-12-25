/** Dedicated Journey receipt for preparing qi and the dantian at Mount
 * Zhongyue before Core Formation compression. Compression and soul resistance
 * remain unsupported. */
import {canonical,safeAdd} from '../core/crypto.js';
import {exactKeys as exact,integer as int} from './world-contracts.js';
import {SOURCE_SHA256} from '../source-systems/data/public-registry.js';
import {AREA_RULES_SHA256} from './area-rules.js';

export const CORE_FORMATION_PREPARATION_ID='core-formation-breakthrough';
export const CORE_FORMATION_PREPARATION_LOCATION='Mount Zhongyue';
export const CORE_FORMATION_PREPARATION_POLICY='core-formation-preparation-v1';
export const CORE_FORMATION_PREPARATION_TICKS=4;
export const CORE_FORMATION_PREPARATION_KINDS=Object.freeze(['CORE_FORMATION_PREPARE']);
const JOURNEY_OBJECTIVE='prepare_for_compression';
const CULTIVATION_STEP=3;
const CULTIVATION_REALM='Foundation Establishment';
const CULTIVATION_FORMATS=new Set(['jianghu-mortal-cultivation-v1','jianghu-mortal-cultivation-v2']);

/** @typedef {{revision:number,tick:number,fromTick:number,locationId:typeof CORE_FORMATION_PREPARATION_LOCATION,journeyAcceptedRevision:number,cultivationFormat:string,cultivationStep:number,cultivationLastAdvanceTick:number,realm:typeof CULTIVATION_REALM}} PreparationReceipt */
/** @typedef {{version:1,policy:typeof CORE_FORMATION_PREPARATION_POLICY,sourceHash:string,mapHash:string,journeyAcceptedRevision:number,receipt:PreparationReceipt}} CoreFormationPreparationLedger */
/** @typedef {import('../core/kernel.js').KernelState & {coreFormationPreparation?:CoreFormationPreparationLedger}} State */
/** @typedef {import('../core/event-contracts.js').GameCommand} Command */
/** @typedef {{kind:'CORE_FORMATION_PREPARE',revision:number,tick:number,fromTick:number,locationId:typeof CORE_FORMATION_PREPARATION_LOCATION,journeyAcceptedRevision:number,cultivationFormat:string,cultivationStep:number,cultivationLastAdvanceTick:number,realm:typeof CULTIVATION_REALM}} Gate */

/** @param {State} s */
function activeJourney(s){
 const row=s.journeyQuests?.records[CORE_FORMATION_PREPARATION_ID];
 if(!row||row.acceptedRevision>s.revision||row.completedRevision!==null||row.claimedRevision!==null)
  throw Error('CORE_FORMATION_PREPARATION_JOURNEY_REQUIRED');
 return row;
}

/** @param {State} s @param {Command} c @returns {Gate} */
export function previewCoreFormationPreparation(s,c){
 if(!CORE_FORMATION_PREPARATION_KINDS.includes(c.kind)||c.actorId!=='pc_001'||
  c.origin!=='manual-ui'||Object.hasOwn(c,'gmSchema'))
  throw Error('CORE_FORMATION_PREPARATION_PLAYER_REQUIRED');
 if(!exact(c.payload,[]))throw Error('CORE_FORMATION_PREPARATION_PAYLOAD_INVALID');
 if(s.rulesetId!=='murim-starter'||s.worldMapHash!==AREA_RULES_SHA256||
  s.sourceSystems?.format!=='jianghu-main-source-v4')
  throw Error('CORE_FORMATION_PREPARATION_PROFILE_REQUIRED');
 const pc=s.actors.pc_001,cultivation=s.sourceCultivation;
 if(!pc?.alive||pc.hp<1)throw Error('ACTOR_INCAPACITATED');
 if(s.npcCombat?.active||s.sourceCombat?.bind)throw Error('CORE_FORMATION_PREPARATION_BUSY');
 if(!cultivation||cultivation.step!==CULTIVATION_STEP||pc.realmId!==CULTIVATION_REALM||
  !CULTIVATION_FORMATS.has(cultivation.format)||s.higherCultivation)
  throw Error('CORE_FORMATION_PREPARATION_STAGE_REQUIRED');
 if(pc.locationId!==CORE_FORMATION_PREPARATION_LOCATION)
  throw Error('CORE_FORMATION_PREPARATION_SITE_REQUIRED');
 if(s.coreFormationPreparation)throw Error('CORE_FORMATION_PREPARATION_ALREADY_RECORDED');
 const row=activeJourney(s);
 return {kind:'CORE_FORMATION_PREPARE',revision:safeAdd(s.revision,1),
  tick:safeAdd(s.logicalTick,CORE_FORMATION_PREPARATION_TICKS),fromTick:s.logicalTick,
  locationId:CORE_FORMATION_PREPARATION_LOCATION,journeyAcceptedRevision:row.acceptedRevision,
  cultivationFormat:cultivation.format,cultivationStep:CULTIVATION_STEP,
  cultivationLastAdvanceTick:cultivation.lastAdvanceTick,realm:CULTIVATION_REALM};
}

/** @param {State} s */
export function assertCoreFormationPreparation(s){
 const ledger=s.coreFormationPreparation;if(ledger===undefined)return;
 const row=s.journeyQuests?.records[CORE_FORMATION_PREPARATION_ID],
  cultivation=s.sourceCultivation,receipt=ledger.receipt,pc=s.actors.pc_001;
 if(s.rulesetId!=='murim-starter'||s.worldMapHash!==AREA_RULES_SHA256||
  s.sourceSystems?.format!=='jianghu-main-source-v4'||!row||!Array.isArray(row.evidence)||!cultivation||
  !exact(ledger,['version','policy','sourceHash','mapHash','journeyAcceptedRevision','receipt'])||
  ledger.version!==1||ledger.policy!==CORE_FORMATION_PREPARATION_POLICY||
  ledger.sourceHash!==SOURCE_SHA256||ledger.mapHash!==AREA_RULES_SHA256||
  ledger.journeyAcceptedRevision!==row.acceptedRevision||
  row.acceptedRevision>=receipt?.revision||!exact(receipt,['revision','tick','fromTick','locationId',
   'journeyAcceptedRevision','cultivationFormat','cultivationStep','cultivationLastAdvanceTick','realm'])||
  receipt.journeyAcceptedRevision!==row.acceptedRevision||
  receipt.locationId!==CORE_FORMATION_PREPARATION_LOCATION||
  receipt.realm!==CULTIVATION_REALM||receipt.cultivationStep!==CULTIVATION_STEP||
  !CULTIVATION_FORMATS.has(receipt.cultivationFormat)||receipt.cultivationFormat!==cultivation.format||
  !int(receipt.revision,row.acceptedRevision+1,s.revision)||
  !int(receipt.fromTick,row.acceptedTick,s.logicalTick)||
  receipt.tick!==receipt.fromTick+CORE_FORMATION_PREPARATION_TICKS||
  !int(receipt.cultivationLastAdvanceTick,0,receipt.fromTick)||
  !int(cultivation.step,CULTIVATION_STEP)||!int(cultivation.lastAdvanceTick,0,s.logicalTick)||
  (cultivation.step===CULTIVATION_STEP
   ?cultivation.lastAdvanceTick!==receipt.cultivationLastAdvanceTick||pc.realmId!==CULTIVATION_REALM
   :cultivation.lastAdvanceTick<=receipt.tick||pc.realmId===CULTIVATION_REALM))
  throw Error('CORE_FORMATION_PREPARATION_STATE_INVALID');
 const evidence=row.evidence.find(item=>item.objectiveId===JOURNEY_OBJECTIVE);
 if(evidence?.kind!=='CORE_FORMATION_PREPARE'||evidence.revision!==receipt.revision||
  evidence.tick!==receipt.tick)
  throw Error('CORE_FORMATION_PREPARATION_STATE_INVALID');
}

/** @param {State} s @param {Command} c @param {Gate} gate */
export function applyCoreFormationPreparation(s,c,gate){
 const verified=previewCoreFormationPreparation(s,c);
 if(!gate||canonical(gate)!==canonical(verified))throw Error('CORE_FORMATION_PREPARATION_GATE_INVALID');
 const receipt={revision:gate.revision,tick:gate.tick,fromTick:gate.fromTick,
  locationId:gate.locationId,journeyAcceptedRevision:gate.journeyAcceptedRevision,
  cultivationFormat:gate.cultivationFormat,cultivationStep:gate.cultivationStep,
  cultivationLastAdvanceTick:gate.cultivationLastAdvanceTick,realm:gate.realm};
 s.coreFormationPreparation={version:1,policy:CORE_FORMATION_PREPARATION_POLICY,
  sourceHash:SOURCE_SHA256,mapHash:AREA_RULES_SHA256,
  journeyAcceptedRevision:gate.journeyAcceptedRevision,receipt};
 s.logicalTick=gate.tick;
 return 'Recorded local qi and dantian preparation at Mount Zhongyue; no core compression, soul resistance, cultivation advance, or reward granted';
}
