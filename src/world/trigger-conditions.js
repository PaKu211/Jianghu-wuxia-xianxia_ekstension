/** Closed interpreter for reviewed predicates. Never executes source code or story text. */
import {exactKeys as exact,integer as int} from './world-contracts.js';
import {WORLD_EXPEDITION_LOCATIONS} from './world-expedition-map.js';
/** @typedef {{type:'party-location'|'party-region',operator:'equals',value:string}|{type:'game-tick',operator:'greaterThanOrEqual',value:number}} TriggerCondition */
/** @typedef {{location:string,region:string,tick:number}} TriggerFrame */
const regions=new Set(Object.values(WORLD_EXPEDITION_LOCATIONS).map(r=>r.region));
/** @param {unknown} c @returns {c is TriggerCondition} */
export function isTriggerCondition(c){
 if(!exact(c,['type','operator','value'])||!c||typeof c!=='object')return false;
 const r=/** @type {Record<string,unknown>} */(c);
 if(r.type==='game-tick')return r.operator==='greaterThanOrEqual'&&int(r.value);
 if(r.operator!=='equals'||typeof r.value!=='string')return false;
 return r.type==='party-location'?Object.hasOwn(WORLD_EXPEDITION_LOCATIONS,r.value):r.type==='party-region'&&regions.has(r.value);
}
/** @param {readonly unknown[]} conditions @param {TriggerFrame} frame */
export function matchesTriggerConditions(conditions,frame){
 // Validate every condition before evaluating, even if an earlier one is false.
 if(!Array.isArray(conditions)||conditions.length<1||conditions.length>8)throw Error('TRIGGER_CONDITION_UNSUPPORTED');
 const checked=Array.from(conditions);if(!checked.every(isTriggerCondition))throw Error('TRIGGER_CONDITION_UNSUPPORTED');
 if(!int(frame.tick)||!Object.hasOwn(WORLD_EXPEDITION_LOCATIONS,frame.location)||WORLD_EXPEDITION_LOCATIONS[frame.location].region!==frame.region)return false;
 return checked.every(c=>c.type==='game-tick'?frame.tick>=c.value:c.type==='party-location'?frame.location===c.value:frame.region===c.value);
}
/** @param {string} location @param {number} tick @returns {TriggerFrame} */
export function triggerFrame(location,tick){return {location,tick,region:WORLD_EXPEDITION_LOCATIONS[location]?.region??''};}
