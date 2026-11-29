import {WORLD_EXPEDITION_LOCATIONS} from '../world/world-expedition-map.js';
import {AREA_PATHS} from '../world/area-rules.js';
/** Same explicit area; whole-location encounters only for the reserved NPC
 * projection at verified locations with no area map. Legacy actors unchanged.
 * @param {{id?:string,areaId?:string,locationId:string}|null|undefined} a
 * @param {{id?:string,areaId?:string,locationId:string}|null|undefined} b */
export function sameCombatArea(a,b){
 if(!a||!b||a.locationId!==b.locationId||a.areaId!==b.areaId)return false;
 if(typeof a.areaId==='string'&&a.areaId.length>0)return true;
 const l=WORLD_EXPEDITION_LOCATIONS[a.locationId];
 return a.areaId===undefined&&(a.id?.startsWith('encnpc_')||b.id?.startsWith('encnpc_'))===true&&l?.entryArea===null&&Object.keys((/** @type {Record<string,Record<string,unknown>>} */(AREA_PATHS))[a.locationId]??{}).length===0;
}
