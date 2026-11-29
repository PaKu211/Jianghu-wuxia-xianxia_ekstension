/** Visual-only atlas planning. An Euclidean line is NOT a validated travel route. */
import {projectLocation} from './map-layout.js';

/** @param {import('./map-layout.js').Geography|null|undefined} geography @param {unknown} fromId @param {unknown} toId */
export function planAtlasLine(geography, fromId, toId) {
  if(typeof fromId!=='string' || typeof toId!=='string'||!fromId||!toId)return {ok:false,reason:'MISSING_ENDPOINT'};
  const from=geography?.locations?.[fromId],to=geography?.locations?.[toId];
  if(!from?.known || !to?.known)return {ok:false,reason:'UNKNOWN_LOCATION'};
  if(fromId===toId)return {ok:false,reason:'SAME_LOCATION'};
  if(from.realm!==to.realm)return {ok:false,reason:'CROSS_REALM_NOT_AUTHORED'};
  const a=projectLocation(from,geography?.regions),b=projectLocation(to,geography?.regions);
  if(!a||!b)return {ok:false,reason:'INVALID_COORDINATES'};
  const atlasUnits=Math.round(Math.hypot(a.x-b.x,a.y-b.y));
  return {ok:true,fromId,toId,realm:from.realm,from:a,to:b,atlasUnits,
    routeVerified:false, travelTime:null,travelCost:null};
}
