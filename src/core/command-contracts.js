// @ts-check
import {canonical,checked,safeId} from './crypto.js';
/** @typedef {import('./event-contracts.js').GameCommand} GameCommand */
/** @typedef {{WAIT:{ticks:number}, MEDITATE:Record<string,never>, BREAKTHROUGH:Record<string,never>, ATTACK:{targetId:string,techniqueId:string}, COMBAT_EQUIPPED_ATTACK:{targetId:string}, PURCHASE:{itemId:string,quantity:number}, USE_ITEM:{itemId:string}, MOVE_AREA:{toArea:string}, MEET_NPC:{name:string}, GIFT_SPIRIT_STONES:{name:string,amount:number}, SOCIAL_APPROACH:{name:string,topic:string}, SHARE_PUBLIC_REPORT:{name:string,pulseId:string}, NEGOTIATE_TRADE:{name:string,itemId:string,quantity:number,offer:number}, ADMIN_GRANT:{resource:'qi'|'hp'|'spirit_stones'|'copper',amount:number}}} CorePayloads */
/** @typedef {{[K in keyof CorePayloads]: Omit<GameCommand,'kind'|'payload'> & {kind:K,payload:CorePayloads[K]}}[keyof CorePayloads]} CoreCommand */
/** @param {unknown} value @returns {value is Record<string,unknown>} */
function record(value){return value!==null&&typeof value==='object'&&!Array.isArray(value);}
/** Capture the validated JSON wire envelope before the first asynchronous operation.
 * Subsystem payload semantics remain the responsibility of their existing reducers.
 * @param {unknown} input @returns {GameCommand} */
export function captureCommand(input){
  if(!record(input)||!record(input.payload)||typeof input.kind!=='string'||typeof input.origin!=='string')throw Error('INVALID_COMMAND');
  for(const key of ['commandId','campaignId','branchId','actorId'])safeId(input[key]);
  checked(input.expectedRevision);
  if(Object.hasOwn(input,'gmSchema')&&input.gmSchema!==2&&input.gmSchema!==3&&input.gmSchema!==4)throw Error('GM_SCHEMA_FORBIDDEN');
  // Canonical validates the complete JSON domain, including nested payload fields.
  // Parsing the canonical encoding produces an independent plain-data snapshot.
  return JSON.parse(canonical(input));
}
/** Typed construction for basic gameplay callers; no new runtime policy.
 * @template {CoreCommand} C @param {C} command @returns {C} */
export function coreCommand(command){return /** @type {C} */(captureCommand(command));}
