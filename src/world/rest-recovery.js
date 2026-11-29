import {manualOrReviewedV3} from '../ai/reviewed-actions-v3.js';
/** E3: slow, free recovery at selected authored locations. Shelter safety and
 * numerical healing are explicit local playability rules, not source powers.
 * Rest never resurrects, grants Qi/experience, or changes realm/traits.
 */
import {canonical,safeAdd} from '../core/crypto.js';
import {AREA_PATHS,AREA_RULES_SHA256} from './area-rules.js';
import {exactKeys as exact,integer as int} from './world-contracts.js';

export const REST_RECOVERY_FORMAT='jianghu-rest-recovery-v1';
export const REST_RECOVERY_TICKS=16;
export const REST_RECOVERY_HP=20;
export const REST_RECOVERY_MERIDIAN=10;
/** These names are authored; free access to a quiet resting spot is local policy.
 * @type {Readonly<Record<string,string>>} */
export const RECOVERY_SHELTERS=Object.freeze({
 'Amber Brew Village':'cottage','White Jade Academy':'Meditation Gardens',
 'Cloud Bridge Pavilion':'Guest Lodging',"Wayfarer's Rest Inn":'Guest Rooms',
 'Heavenly Market City':'teahouse','Black Anvil Roadhouse':'Tavern Room',
 'Moonveil Teahouse':'Main Hall','Spirit Beast Sanctuary':'infirmary',
 'Spirit Grain Farm':'farmhouse','Azure Summit':'Cloud Monastery'
});
/** @typedef {{format:string,sessions:number,lastRevision:number,lastTick:number,hpRecovered:number,meridianRecovered:number}} RestRecoveryLedger */
/** @typedef {import('../core/event-contracts.js').CampaignStateCore & {worldMapHash?:string,restRecovery?:RestRecoveryLedger,sourceCombat?:import('../source-systems/combat-effects.js').CombatLedger,sourceStatuses?:import('../source-systems/gameplay-contracts.js').StatusLedger}} RestRecoveryState */
/** @typedef {{tick:number,hp:number,meridian:number,locationId:string,areaId:string}} RestRecoveryGate */
/** @param {string} code @returns {never} */
function fail(code){throw Error(code);}
/** @param {Pick<RestRecoveryState,'sourceCombat'|'sourceStatuses'>} state */
export function hasActiveTrainingConflict(state){return !!(state.sourceCombat?.bind||state.sourceStatuses?.burn||state.sourceStatuses?.frost);}
/** @param {RestRecoveryState} state */
export function assertRestRecovery(state){
 const r=state.restRecovery;if(r===undefined)return;
 if(state.rulesetId!=='murim-starter'||state.worldMapHash!==AREA_RULES_SHA256||
  !exact(r,['format','sessions','lastRevision','lastTick','hpRecovered','meridianRecovered'])||r.format!==REST_RECOVERY_FORMAT||
  !int(r.sessions,1,state.revision)||!int(r.lastRevision,r.sessions,state.revision)||
  !int(r.lastTick,REST_RECOVERY_TICKS,state.logicalTick)||r.sessions>Math.floor(r.lastTick/REST_RECOVERY_TICKS)||
  !int(r.hpRecovered)||!int(r.meridianRecovered)||r.hpRecovered/REST_RECOVERY_HP>r.sessions||
  r.meridianRecovered/REST_RECOVERY_MERIDIAN>r.sessions||r.hpRecovered+r.meridianRecovered<r.sessions)fail('REST_RECOVERY_STATE_INVALID');
}
/** @param {RestRecoveryState} state @param {import('./world-contracts.js').WorldCommand} command @returns {RestRecoveryGate} */
export function previewRestRecovery(state,command){
 if(command.kind!=='REST_RECOVER')fail('REST_RECOVERY_COMMAND_UNKNOWN');
 if(command.actorId!=='pc_001'||!manualOrReviewedV3(command))fail('REST_RECOVERY_REQUIRES_PLAYER');
 if(!exact(command.payload,[]))fail('REST_RECOVERY_PAYLOAD_INVALID');
 if(state.rulesetId!=='murim-starter'||state.worldMapHash!==AREA_RULES_SHA256)fail('REST_RECOVERY_RULESET_UNSUPPORTED');
 assertRestRecovery(state);
 const pc=state.actors.pc_001;
 if(!pc?.alive||pc.hp===0)fail('ACTOR_INCAPACITATED');
 if(!Object.hasOwn(RECOVERY_SHELTERS,pc.locationId)||pc.areaId!==RECOVERY_SHELTERS[pc.locationId])fail('REST_RECOVERY_SHELTER_REQUIRED');
 if(hasActiveTrainingConflict(state))fail('REST_RECOVERY_ACTIVE_ENCOUNTER');
 const hp=Math.min(REST_RECOVERY_HP,pc.maxHp-pc.hp),meridian=Math.min(REST_RECOVERY_MERIDIAN,100-pc.meridianIntegrity);
 if(hp===0&&meridian===0)fail('REST_RECOVERY_NO_EFFECT');
 return {tick:safeAdd(state.logicalTick,REST_RECOVERY_TICKS),hp,meridian,locationId:pc.locationId,areaId:pc.areaId};
}
/** @param {RestRecoveryState} draft @param {RestRecoveryGate} gate */
export function applyRestRecovery(draft,gate){
 const verified=previewRestRecovery(draft,{actorId:'pc_001',origin:'manual-ui',kind:'REST_RECOVER',payload:{}});
 if(canonical(gate)!==canonical(verified))fail('REST_RECOVERY_GATE_INVALID');
 const old=draft.restRecovery,pc=draft.actors.pc_001;
 const next={format:REST_RECOVERY_FORMAT,sessions:safeAdd(old?.sessions??0,1),lastRevision:safeAdd(draft.revision,1),
  lastTick:verified.tick,hpRecovered:safeAdd(old?.hpRecovered??0,verified.hp),meridianRecovered:safeAdd(old?.meridianRecovered??0,verified.meridian)};
 pc.hp+=verified.hp;pc.meridianIntegrity+=verified.meridian;draft.logicalTick=verified.tick;draft.restRecovery=next;
 return `Rested safely at ${verified.locationId} / ${verified.areaId}: ${REST_RECOVERY_TICKS} ticks, restored ${verified.hp} HP and ${verified.meridian} meridian; no fee, Qi or experience`;
}
/** @param {RestRecoveryState|null|undefined} state */
export function restRecoveryOption(state){
 if(!state)return null;
 const pc=state.actors.pc_001,area=RECOVERY_SHELTERS[pc?.locationId];
 let reason='';try{previewRestRecovery(state,{actorId:'pc_001',origin:'manual-ui',kind:'REST_RECOVER',payload:{}});}catch(e){reason=e instanceof Error?e.message:'REST_RECOVERY_UNAVAILABLE';}
 return {locationId:pc?.locationId,areaId:area??null,ticks:REST_RECOVERY_TICKS,hp:REST_RECOVERY_HP,meridian:REST_RECOVERY_MERIDIAN,ready:!reason,reason};
}
/** Mapping validation is explicit so importing the kernel stays lazy. */
export function verifyRecoveryShelters(){
 const paths=/** @type {Record<string,Record<string,string[]>>} */(AREA_PATHS);
 for(const [location,area] of Object.entries(RECOVERY_SHELTERS))if(!paths[location]?.[area])fail('REST_RECOVERY_MAPPING_DRIFT');
 return {shelters:Object.keys(RECOVERY_SHELTERS).length,ticks:REST_RECOVERY_TICKS};
}
