import { AREA_PATHS } from './area-rules.js';

/** @typedef {import('./map-layout.js').Region & {summary?:string,factions?:string[]}} PublicRegion */
/** @typedef {import('./map-layout.js').Location & {summary?:string,factions?:string[],areas?:Record<string,{paths:string[],summary?:string}>}} PublicLocation */
/** @typedef {{regions:Record<string,PublicRegion>,locations:Record<string,PublicLocation>}} PublicGeography */
/** @type {Promise<PublicGeography>|null|undefined} */
let geographyPromise;
/** @type {Record<string,Record<string,string[]>>} */
const paths=AREA_PATHS;
export function loadGeography(){
  if(!geographyPromise){
    geographyPromise=fetch(new URL('../../worldpack/geography.json',import.meta.url))
      .then(res=>{if(!res.ok)throw new Error(`GEOGRAPHY_HTTP_${res.status}`);return res.json();})
      .catch(error=>{geographyPromise=null;throw error;});
  }
  return geographyPromise;
}
/** Area edges are authored and directed; never infer a bidirectional passage. */
/** @param {string} locationId @param {string} areaId */
export function areaNeighbors(locationId,areaId){
  const areas=Object.hasOwn(paths,locationId)?paths[locationId]:null;
  if(!areas||!Object.hasOwn(areas,areaId))return [];
  return [...areas[areaId]];
}
/** @param {string} locationId @param {unknown} from @param {unknown} to */
export function isAreaAdjacent(locationId,from,to){
  return typeof from==='string' && typeof to==='string' && areaNeighbors(locationId,from).includes(to);
}
/** BFS explores only the edges explicitly provided by the source world. */
/** @param {string} locationId @param {unknown} from @param {unknown} to */
export function routeWithinLocation(locationId,from,to){
  if(typeof from!=='string'||typeof to!=='string')return null;
  if(!Object.hasOwn(paths,locationId))return null;
  if(!Object.hasOwn(paths[locationId],from)||!Object.hasOwn(paths[locationId],to))return null;
  if(from===to)return [from];
  const queue=[from];
  /** @type {Map<string,string|null>} */ const previous=new Map([[from,null]]);
  for(let i=0;i<queue.length;i++){
    const curr=queue[i];
    for(const next of areaNeighbors(locationId,curr)){
      if(previous.has(next))continue;
      previous.set(next,curr);
      if(next===to){
        const out=[];
        /** @type {string|null} */ let ptr=next;
        while(ptr!==null){out.push(ptr);ptr=previous.get(ptr)??null;}
        return out.reverse();
      }
      queue.push(next);
    }
  }
  return null;
}
/** Only initially known locations are included in the public map. */
/** @param {PublicGeography|null|undefined} geo */
export function visibleMap(geo,realm='Mortal Realm',search=''){
  const needle=String(search).trim().toLocaleLowerCase();
  const regions=Object.values(geo?.regions||{}).filter(r=>r.known&&r.realm===realm);
  const knownRegions=new Set(regions.map(r=>r.id));
  const locations=Object.values(geo?.locations||{}).filter(l=>l.known&&knownRegions.has(l.region)&&(!needle||l.name.toLocaleLowerCase().includes(needle)||l.region.toLocaleLowerCase().includes(needle)));
  return {regions,locations};
}
/** Coordinate proximity is NOT proof of a navigable overland route. */
/** @param {PublicGeography|null|undefined} geo @param {string} locationId */
export function closestPlottedLocations(geo,locationId,count=5){
  const base=geo?.locations?.[locationId];if(!base||!base.known)return [];
  return Object.values(geo.locations).filter(o=>o.known&&o.realm===base.realm&&o.id!==locationId)
    .map(o=>({...o,coordinateDistance:Math.hypot(o.x-base.x,o.y-base.y)}))
    .sort((a,b)=>a.coordinateDistance-b.coordinateDistance||a.id.localeCompare(b.id))
    .slice(0,Math.max(0,Math.min(20,count)));
}
