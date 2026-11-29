/** Source-backed public atmospheric triggers, mapped to Jianghu's logical clock.
 * Fixed threshold cadence (no source script execution), no retroactive firing,
 * no encounter, quest, reward, storage flag, or private lore side effects. */
import {canonical} from '../core/crypto.js';
import {exactKeys as exact,integer} from './world-contracts.js';
/** @typedef {import('./world-contracts.js').AmbientState} AmbientState */
/** @typedef {import('./world-contracts.js').WorldCommand} WorldCommand */
export const AMBIENT_TRIGGERS=Object.freeze([
 {id:'Seasonal Festival',first:200,period:200,hint:'Seasonal festival opportunity; optional social scene.'},
 {id:'Tournament Announcement',first:400,period:0,hint:'Heavenly Tournament announcement; registration is not implemented.'},
 {id:'Beast Tide Warning',first:500,period:0,hint:'Rumors of increased beast activity near the Black Tortoise Wastes border.'},
 {id:'Bounty Offered',first:600,period:100,hint:'Rumors of a bounty opportunity; no contract or reward is created.'}
].map(row=>Object.freeze(row)));
/** @param {number} enabledAt @param {number} tick */
export function ambientSchedule(enabledAt,tick){
 /** @type {Record<string,import('./world-contracts.js').AmbientRow>} */
 const result={};for(const r of AMBIENT_TRIGGERS){
  if(!r.period){if(enabledAt<r.first&&tick>=r.first)result[r.id]={count:1,lastTick:r.first};continue;}
  const firstIndex=Math.max(0,Math.floor((enabledAt-r.first)/r.period)+1),lastIndex=Math.floor((tick-r.first)/r.period);
  if(lastIndex>=firstIndex)result[r.id]={count:lastIndex-firstIndex+1,lastTick:r.first+lastIndex*r.period};
 }return result;
}
/** @param {AmbientState} s */
export function assertAmbientEvents(s){const x=s.ambientEvents;if(x===undefined)return;
 if(!s.worldLife||!exact(x,['version','enabledAt','fired'])||x.version!==1||!integer(x.enabledAt)||x.enabledAt<s.worldLife.enabledAt||x.enabledAt>s.logicalTick||canonical(x.fired)!==canonical(ambientSchedule(x.enabledAt,s.logicalTick)))throw Error('AMBIENT_EVENT_STATE_INVALID');
}
/** @param {AmbientState} s @param {WorldCommand} c */
export function previewAmbientEnable(s,c){if(c.actorId!=='pc_001'||c.origin!=='manual-ui')throw Error('AMBIENT_EVENT_PLAYER_REQUIRED');if(!exact(c.payload,[]))throw Error('AMBIENT_EVENT_PAYLOAD_INVALID');if(!s.worldLife)throw Error('AMBIENT_EVENT_WORLD_LIFE_REQUIRED');if(s.ambientEvents)throw Error('AMBIENT_EVENT_ALREADY_ENABLED');}
/** @param {AmbientState} d */
export function enableAmbientEvents(d){previewAmbientEnable(d,{actorId:'pc_001',origin:'manual-ui',payload:{}});d.ambientEvents={version:1,enabledAt:d.logicalTick,fired:{}};return 'Enabled public timed event pilot; future thresholds only';}
/** @param {AmbientState} before @param {AmbientState} d */
export function advanceAmbientEvents(before,d){const prior=before.ambientEvents;if(!prior)return '';if(!d.ambientEvents)throw Error('AMBIENT_EVENT_STATE_INVALID');const fired=ambientSchedule(prior.enabledAt,d.logicalTick);d.ambientEvents.fired=fired;const names=Object.keys(fired).filter(k=>fired[k].count!==(prior.fired[k]?.count??0));return names.length?'; Public opportunities due: '+names.join(', '):'';}
/** @param {AmbientState|null|undefined} s */
export function ambientEventsView(s){if(!s?.ambientEvents)return [];const fired=s.ambientEvents.fired;return AMBIENT_TRIGGERS.filter(r=>Object.hasOwn(fired,r.id)).map(r=>({id:r.id,hint:r.hint,...fired[r.id]})).sort((a,b)=>b.lastTick-a.lastTick||a.id.localeCompare(b.id));}
/** @param {AmbientState|null|undefined} s */
export function ambientEventsHint(s){return ambientEventsView(s).slice(0,2).map(r=>`Public opportunity t${r.lastTick}: ${r.hint}`).join(' ');}
