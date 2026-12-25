/** Bounded plot-local detection and disposition for the Qi Parasite quest.
 * This records one local qi-parasite signature and the player's chosen
 * disposition; it does not simulate eradication, study results, crop recovery,
 * rewards, or regional spread. */
import {safeAdd} from '../core/crypto.js';
import {exactKeys as exact,integer as int} from './world-contracts.js';
import {SOURCE_SHA256} from '../source-systems/data/public-registry.js';
import {AREA_RULES_SHA256,AREA_PATHS} from './area-rules.js';

export const SPIRIT_FARMING_PARASITE_KINDS=Object.freeze([
 'SPIRIT_FARMING_PARASITE_PROBE','SPIRIT_FARMING_PARASITE_DECIDE'
]);
export const SPIRIT_FARMING_PARASITE_POLICY='spirit-farming-qi-parasite-local-v1';
export const SPIRIT_FARMING_PARASITE_QUEST='Spirit Farming - The Qi Parasite';
export const SPIRIT_FARMING_PARASITE_PREPARATION_ID='qi-parasite-preparation';
export const SPIRIT_FARMING_PARASITE_JOURNEY_ID='qi-parasite-local-investigation';
export const SPIRIT_FARMING_PARASITE_LOCATION='Spirit Grain Farmlands';
export const SPIRIT_FARMING_PARASITE_AREA='Depleted Zone';
export const SPIRIT_FARMING_PARASITE_ACTION_TICKS=4;

const FINDING='qi-parasite-signature';
const CHOICES=Object.freeze(['eradicate','preserve-for-study']);
const PROBE_OBJECTIVE='find_the_parasites';
const DISPOSITION_OBJECTIVE='decide_their_fate';
const PREPARATION_TICKS=SPIRIT_FARMING_PARASITE_ACTION_TICKS;

if(!AREA_PATHS[SPIRIT_FARMING_PARASITE_LOCATION]?.[SPIRIT_FARMING_PARASITE_AREA])
 throw Error('SPIRIT_FARMING_PARASITE_LOCATION_DRIFT');

/** @typedef {{revision:number,tick:number,locationId:string,areaId:string,finding:'qi-parasite-signature'}} ParasiteProbe */
/** @typedef {{revision:number,tick:number,locationId:string,areaId:string,choice:'eradicate'|'preserve-for-study'}} ParasiteDisposition */
/** @typedef {{version:1,policy:typeof SPIRIT_FARMING_PARASITE_POLICY,sourceHash:string,mapHash:string,preparationClaimedRevision:number,journeyAcceptedRevision:number,probe:ParasiteProbe,disposition:ParasiteDisposition|null}} SpiritFarmingParasiteLedger */
/** @typedef {import('../core/kernel.js').KernelState & {qiParasiteCase?:SpiritFarmingParasiteLedger}} SpiritFarmingParasiteState */
/** @typedef {import('../core/event-contracts.js').GameCommand} Command */
/** @typedef {{kind:string,revision:number,tick:number,choice?:'eradicate'|'preserve-for-study'}} SpiritFarmingParasiteGate */

/** @param {string} code @returns {never} */
function fail(code){throw Error(code);}

/** @param {SpiritFarmingParasiteState} s */
function profile(s){
 if(s.rulesetId!=='murim-starter'||s.worldMapHash!==AREA_RULES_SHA256||
  s.sourceSystems?.format!=='jianghu-main-source-v4')fail('QI_PARASITE_PROFILE_REQUIRED');
 const pc=s.actors.pc_001;
 if(!pc?.alive||pc.hp<1)fail('ACTOR_INCAPACITATED');
 if(s.npcCombat?.active||s.sourceCombat?.bind||s.rpgProgression?.seclusion)
  fail('QI_PARASITE_SCENE_BUSY');
}

/** @param {SpiritFarmingParasiteState} s */
function journey(s){
 const row=s.journeyQuests?.records[SPIRIT_FARMING_PARASITE_JOURNEY_ID];
 if(!row||row.acceptedRevision>s.revision||row.completedRevision!==null||row.claimedRevision!==null)
  fail('QI_PARASITE_JOURNEY_REQUIRED');
 const preparation=s.journeyQuests?.records[SPIRIT_FARMING_PARASITE_PREPARATION_ID];
 if(!preparation||preparation.completedRevision===null||preparation.claimedRevision===null||
  row.acceptedRevision<=preparation.claimedRevision)
  fail('QI_PARASITE_PREPARATION_REQUIRED');
 return {row,preparation};
}

/** @param {SpiritFarmingParasiteState} s */
function requireAtSite(s){
 const pc=s.actors.pc_001;
 if(pc.locationId!==SPIRIT_FARMING_PARASITE_LOCATION||
  pc.areaId!==SPIRIT_FARMING_PARASITE_AREA)fail('QI_PARASITE_SITE_REQUIRED');
}

/** @param {SpiritFarmingParasiteState} s */
export function assertSpiritFarmingParasite(s){
 const x=s.qiParasiteCase;
 if(x===undefined)return;
 const row=s.journeyQuests?.records[SPIRIT_FARMING_PARASITE_JOURNEY_ID];
 const preparation=s.journeyQuests?.records[SPIRIT_FARMING_PARASITE_PREPARATION_ID];
 if(!row||!preparation||!Array.isArray(row.evidence)||
  preparation.completedRevision===null||preparation.claimedRevision===null||
  row.acceptedRevision<=preparation.claimedRevision||
  !exact(x,['version','policy','sourceHash','mapHash','preparationClaimedRevision','journeyAcceptedRevision','probe','disposition'])||
  x.version!==1||x.policy!==SPIRIT_FARMING_PARASITE_POLICY||x.sourceHash!==SOURCE_SHA256||
  x.mapHash!==AREA_RULES_SHA256||x.preparationClaimedRevision!==preparation.claimedRevision||
  x.journeyAcceptedRevision!==row.acceptedRevision)fail('QI_PARASITE_STATE_INVALID');
 const probe=x.probe;
 if(!exact(probe,['revision','tick','locationId','areaId','finding'])||
  !int(probe.revision,row.acceptedRevision+1,s.revision)||
  !int(probe.tick,row.acceptedTick+PREPARATION_TICKS,s.logicalTick)||
  probe.locationId!==SPIRIT_FARMING_PARASITE_LOCATION||
  probe.areaId!==SPIRIT_FARMING_PARASITE_AREA||probe.finding!==FINDING)
  fail('QI_PARASITE_STATE_INVALID');
 if(x.disposition!==null){
  const disposition=x.disposition;
  if(!exact(disposition,['revision','tick','locationId','areaId','choice'])||
   !int(disposition.revision,probe.revision+1,s.revision)||
   !int(disposition.tick,probe.tick+SPIRIT_FARMING_PARASITE_ACTION_TICKS,s.logicalTick)||
   disposition.locationId!==SPIRIT_FARMING_PARASITE_LOCATION||
   disposition.areaId!==SPIRIT_FARMING_PARASITE_AREA||
   !CHOICES.includes(disposition.choice))fail('QI_PARASITE_STATE_INVALID');
 }
 const evidence=row.evidence;
 if(x.disposition===null){
  if(evidence.length!==1||evidence[0]?.objectiveId!==PROBE_OBJECTIVE||
   evidence[0].kind!=='SPIRIT_FARMING_PARASITE_PROBE'||evidence[0].revision!==probe.revision||
   evidence[0].tick!==probe.tick||row.completedRevision!==null||row.completedTick!==null)
   fail('QI_PARASITE_STATE_INVALID');
 }else if(evidence.length!==2||evidence[0]?.objectiveId!==PROBE_OBJECTIVE||
  evidence[0].kind!=='SPIRIT_FARMING_PARASITE_PROBE'||evidence[0].revision!==probe.revision||
  evidence[0].tick!==probe.tick||evidence[1]?.objectiveId!==DISPOSITION_OBJECTIVE||
  evidence[1].kind!=='SPIRIT_FARMING_PARASITE_DECIDE'||
  evidence[1].revision!==x.disposition.revision||evidence[1].tick!==x.disposition.tick||
  row.completedRevision!==x.disposition.revision||row.completedTick!==x.disposition.tick)
  fail('QI_PARASITE_STATE_INVALID');
}

/** @param {SpiritFarmingParasiteState} s @param {Command} c @returns {SpiritFarmingParasiteGate} */
export function previewSpiritFarmingParasite(s,c){
 if(!SPIRIT_FARMING_PARASITE_KINDS.includes(c.kind)||c.actorId!=='pc_001'||
  c.origin!=='manual-ui'||Object.hasOwn(c,'gmSchema'))fail('QI_PARASITE_PLAYER_REQUIRED');
 const expected=c.kind==='SPIRIT_FARMING_PARASITE_DECIDE'?['choice']:[];
 if(!exact(c.payload,expected))fail('QI_PARASITE_PAYLOAD_INVALID');
 profile(s);assertSpiritFarmingParasite(s);
 journey(s);const x=s.qiParasiteCase;
 requireAtSite(s);
 if(c.kind==='SPIRIT_FARMING_PARASITE_PROBE'){
  if(x)fail('QI_PARASITE_PROBE_UNAVAILABLE');
  return {kind:c.kind,revision:safeAdd(s.revision,1),
   tick:safeAdd(s.logicalTick,SPIRIT_FARMING_PARASITE_ACTION_TICKS)};
 }
 if(!x)fail('QI_PARASITE_PROBE_REQUIRED');
 if(x.disposition)fail('QI_PARASITE_DISPOSITION_UNAVAILABLE');
 const choice=c.payload.choice;
 if(typeof choice!=='string'||!CHOICES.includes(choice))fail('QI_PARASITE_CHOICE_INVALID');
 return {kind:c.kind,revision:safeAdd(s.revision,1),
  tick:safeAdd(s.logicalTick,SPIRIT_FARMING_PARASITE_ACTION_TICKS),
  choice:/** @type {'eradicate'|'preserve-for-study'} */(choice)};
}

/** @param {SpiritFarmingParasiteState & Record<string,unknown>} draft @param {Command} c */
export function applySpiritFarmingParasite(draft,c){
 const gate=previewSpiritFarmingParasite(draft,c);
 const {row,preparation}=journey(draft);
 const stamp={revision:gate.revision,tick:gate.tick,
  locationId:draft.actors.pc_001.locationId,areaId:draft.actors.pc_001.areaId??''};
 if(gate.kind==='SPIRIT_FARMING_PARASITE_PROBE'){
  draft.qiParasiteCase={version:1,policy:SPIRIT_FARMING_PARASITE_POLICY,
   sourceHash:SOURCE_SHA256,mapHash:AREA_RULES_SHA256,
    preparationClaimedRevision:/** @type {number} */(preparation.claimedRevision),
   journeyAcceptedRevision:row.acceptedRevision,
   probe:{...stamp,finding:FINDING},disposition:null};
  draft.logicalTick=gate.tick;
  return 'Recorded one local qi-parasite signature beneath the Depleted Zone; no organism, crop, or regional state changed';
 }
 const ledger=draft.qiParasiteCase;
 if(!ledger||!gate.choice)fail('QI_PARASITE_STATE_INVALID');
 ledger.disposition={...stamp,choice:gate.choice};
 draft.logicalTick=gate.tick;
 return `Recorded the local ${gate.choice} disposition; no eradication, study outcome, reward, crop recovery, or regional effect is simulated`;
}
