/** A bounded local soil-survey receipt for Cultivation - The Spirit Garden.
 * The equipped source tool measures soil qi density and contamination; this
 * pilot records only depleted qi density. It does not grow a garden or grant yield. */
import {safeAdd} from '../core/crypto.js';
import {exactKeys as exact,integer as int} from './world-contracts.js';
import {SOURCE_SHA256} from '../source-systems/data/public-registry.js';
import {AREA_RULES_SHA256} from './area-rules.js';

export const SPIRIT_GARDEN_KINDS=Object.freeze(['SPIRIT_GARDEN_SOIL_TEST']);
export const SPIRIT_GARDEN_POLICY='cultivation-spirit-garden-survey-v1';
export const SPIRIT_GARDEN_QUEST='Cultivation - The Spirit Garden';
export const SPIRIT_GARDEN_JOURNEY_ID='spirit-garden-soil-survey';
export const SPIRIT_GARDEN_LOCATION='Everspring Gardens';
export const SPIRIT_GARDEN_AREA='Garden of Ages';
export const SPIRIT_GARDEN_KIT='Qi Soil Testing Kit';
export const SPIRIT_GARDEN_SOIL_TEST_TICKS=4;

/** @typedef {{revision:number,tick:number,locationId:typeof SPIRIT_GARDEN_LOCATION,areaId:typeof SPIRIT_GARDEN_AREA,diagnosis:'depleted'}} SoilSurvey */
/** @typedef {{version:1,policy:typeof SPIRIT_GARDEN_POLICY,sourceHash:string,mapHash:string,journeyAcceptedRevision:number,survey:SoilSurvey}} SpiritGardenSurveyLedger */
/** @typedef {import('../core/kernel.js').KernelState & {spiritGardenSurvey?:SpiritGardenSurveyLedger}} SpiritGardenState */
/** @typedef {import('../core/event-contracts.js').GameCommand} Command */
/** @typedef {{kind:'SPIRIT_GARDEN_SOIL_TEST',revision:number,fromTick:number,tick:number,locationId:typeof SPIRIT_GARDEN_LOCATION,areaId:typeof SPIRIT_GARDEN_AREA,diagnosis:'depleted'}} SpiritGardenGate */

/** @param {string} code @returns {never} */
function fail(code){throw Error(code);}

/** @param {SpiritGardenState} s */
export function assertSpiritGardenSurvey(s){
 const x=s.spiritGardenSurvey;if(x===undefined)return;
 const row=s.journeyQuests?.records[SPIRIT_GARDEN_JOURNEY_ID],survey=x.survey;
 if(!row||!exact(x,['version','policy','sourceHash','mapHash','journeyAcceptedRevision','survey'])||
  x.version!==1||x.policy!==SPIRIT_GARDEN_POLICY||x.sourceHash!==SOURCE_SHA256||
  x.mapHash!==AREA_RULES_SHA256||x.journeyAcceptedRevision!==row.acceptedRevision||
  !exact(survey,['revision','tick','locationId','areaId','diagnosis'])||
  !int(survey.revision,row.acceptedRevision+1,s.revision)||
  !int(survey.tick,row.acceptedTick+SPIRIT_GARDEN_SOIL_TEST_TICKS,s.logicalTick)||
  survey.locationId!==SPIRIT_GARDEN_LOCATION||survey.areaId!==SPIRIT_GARDEN_AREA||
  survey.diagnosis!=='depleted')fail('SPIRIT_GARDEN_STATE_INVALID');
 const evidence=row.evidence;
 if(evidence.length!==1||evidence[0]?.objectiveId!=='survey_the_plot'||
  evidence[0].kind!=='SPIRIT_GARDEN_SOIL_TEST'||evidence[0].revision!==survey.revision||
  evidence[0].tick!==survey.tick||evidence[0].finding!==survey.diagnosis||
  row.completedRevision!==survey.revision||row.completedTick!==survey.tick)
  fail('SPIRIT_GARDEN_STATE_INVALID');
}

/** @param {SpiritGardenState} s */
function requireJourney(s){
 const row=s.journeyQuests?.records[SPIRIT_GARDEN_JOURNEY_ID];
 if(!row||row.completedRevision!==null||row.claimedRevision!==null)
  fail('SPIRIT_GARDEN_JOURNEY_REQUIRED');
 return row;
}

/** @param {SpiritGardenState} s @param {Command} c @returns {SpiritGardenGate} */
export function previewSpiritGardenSurvey(s,c){
 if(!SPIRIT_GARDEN_KINDS.includes(c.kind)||c.actorId!=='pc_001'||c.origin!=='manual-ui'||Object.hasOwn(c,'gmSchema'))
  fail('SPIRIT_GARDEN_PLAYER_REQUIRED');
 if(!exact(c.payload,[]))fail('SPIRIT_GARDEN_PAYLOAD_INVALID');
 if(s.rulesetId!=='murim-starter'||s.worldMapHash!==AREA_RULES_SHA256||
  s.sourceSystems?.format!=='jianghu-main-source-v4')fail('SPIRIT_GARDEN_PROFILE_REQUIRED');
 const pc=s.actors.pc_001;
 if(!pc?.alive||pc.hp<1)fail('ACTOR_INCAPACITATED');
 if(s.npcCombat?.active||s.sourceCombat?.bind)fail('SPIRIT_GARDEN_SCENE_BUSY');
 if(s.spiritGardenSurvey)fail('SPIRIT_GARDEN_SOIL_TEST_UNAVAILABLE');
 requireJourney(s);
 if(pc.locationId!==SPIRIT_GARDEN_LOCATION||pc.areaId!==SPIRIT_GARDEN_AREA)
  fail('SPIRIT_GARDEN_PLOT_REQUIRED');
 if((s.sourceSystems.inventory?.[SPIRIT_GARDEN_KIT]??0)<1||
  s.sourceSystems.equipped?.tool!==SPIRIT_GARDEN_KIT)fail('SPIRIT_GARDEN_SOIL_KIT_REQUIRED');
 return {kind:'SPIRIT_GARDEN_SOIL_TEST',revision:safeAdd(s.revision,1),
  fromTick:s.logicalTick,tick:safeAdd(s.logicalTick,SPIRIT_GARDEN_SOIL_TEST_TICKS),
  locationId:SPIRIT_GARDEN_LOCATION,areaId:SPIRIT_GARDEN_AREA,diagnosis:'depleted'};
}

/** @param {SpiritGardenState & Record<string,unknown>} draft @param {Command} c */
export function applySpiritGardenSurvey(draft,c){
 const gate=previewSpiritGardenSurvey(draft,c);
 const acceptedRevision=draft.journeyQuests?.records[SPIRIT_GARDEN_JOURNEY_ID]?.acceptedRevision;
 if(acceptedRevision===undefined)fail('SPIRIT_GARDEN_JOURNEY_REQUIRED');
 draft.spiritGardenSurvey={version:1,policy:SPIRIT_GARDEN_POLICY,sourceHash:SOURCE_SHA256,
  mapHash:AREA_RULES_SHA256,journeyAcceptedRevision:acceptedRevision,
  survey:{revision:gate.revision,tick:gate.tick,locationId:gate.locationId,
   areaId:gate.areaId,diagnosis:gate.diagnosis}};
 draft.logicalTick=gate.tick;
  return 'Measured and confirmed the local plot is depleted with the equipped Qi Soil Testing Kit; garden growth remains unresolved';
}
