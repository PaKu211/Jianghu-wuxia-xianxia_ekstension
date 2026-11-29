/**
 * The authored world uses TWO coordinate systems:
 *   region.x ∈ {-1,0,1,2} and region.y = realm offset + row (0..11),
 *   location.x/y are region-local offsets (generally -45..45).
 * Treating these as one coordinate system collapses the region grid into the
 * middle of location markers. Keep the projection pure and testable.
 */
export const ATLAS_SIZE = 960;
export const REGION_SIZE = 240;
export const REGION_PADDING = 17;
export const REALM_ORDER = Object.freeze(['Mortal Realm','Earth Realm','Heaven Realm']);

/** @typedef {{x:number,y:number}} Coordinate */
/** @typedef {Coordinate & {id:string,name:string,realm:string,known:boolean}} Region */
/** @typedef {Coordinate & {id:string,name:string,realm:string,region:string,known:boolean,complexityType?:string,hasCast?:boolean}} Location */
/** @typedef {{regions:Record<string,Region>,locations:Record<string,Location>}} Geography */
/** @typedef {Coordinate & {column:number,row:number}} RegionPoint */
/** @typedef {Coordinate & {regionId:string}} LocationPoint */
/** @typedef {Region & {point:RegionPoint}} AtlasRegion */
/** @typedef {Location & {point:LocationPoint}} AtlasLocation */
/** @typedef {{regions:AtlasRegion[],locations:AtlasLocation[],byRegion:Map<string,AtlasLocation[]>}} Atlas */
/** @param {Coordinate|null|undefined} region */
export function projectRegion(region) {
  if (!region || !Number.isInteger(region.x) || !Number.isInteger(region.y)) return null;
  const column = region.x + 1;
  const row = 3 - (((region.y % 4) + 4) % 4);
  if (column < 0 || column > 3 || row < 0 || row > 3) return null;
  return { x: (column + 0.5) * REGION_SIZE, y: (row + 0.5) * REGION_SIZE, column, row };
}

/** @param {Location|null|undefined} location @param {Record<string,Region>|null|undefined} regions */
export function projectLocation(location, regions) {
  if (!location || !Number.isFinite(location.x) || !Number.isFinite(location.y)) return null;
  const region = regions?.[location.region];
  if (!region || location.realm !== region.realm) return null;
  const center = projectRegion(region);
  if (!center) return null;
  // +/-50 authored units map to a tile's +/-103 pixels, with 17 px margin.
  const scale = (REGION_SIZE / 2 - REGION_PADDING) / 50;
  return { x: center.x + Math.max(-50, Math.min(50, location.x)) * scale,
    y: center.y - Math.max(-50, Math.min(50, location.y)) * scale,
    regionId: region.id };
}

/** @param {Geography|null|undefined} geo @param {string} realm @returns {Atlas} */
export function realmAtlas(geo, realm) {
  const regions = Object.values(geo?.regions || {}).filter(r=>r.known && r.realm===realm)
    .flatMap(r=>{const point=projectRegion(r);return point?[{...r,point}]:[];})
    .sort((a,b)=>a.point.row-b.point.row || a.point.column-b.point.column);
  /** @type {Map<string,AtlasLocation[]>} */
  const byRegion = new Map(regions.map(r=>[r.id,[]]));
  const locations = [];
  for (const loc of Object.values(geo?.locations || {})) {
    const group=byRegion.get(loc.region);
    if (!loc.known || !group) continue;
    const point = projectLocation(loc, geo?.regions);
    if (!point) continue;
    const entry = {...loc,point};
    locations.push(entry);group.push(entry);
  }
  locations.sort((a,b)=>a.name.localeCompare(b.name));
  for (const group of byRegion.values()) group.sort((a,b)=>a.name.localeCompare(b.name));
  return {regions,locations,byRegion};
}

/** Show one aggregate marker for crowded region tiles at overview zoom.
 * @param {Atlas} atlas */
export function atlasMarkers(atlas, {zoom=1,selectedRegion='',search='',filter='all'}={}) {
  const q=String(search).trim().toLocaleLowerCase();
  const individual=[],clusters=[];
  for(const region of atlas.regions) {
    const entries = (atlas.byRegion.get(region.id)||[]).filter(l=> {
      const category=String(l.complexityType||'simple');
      const allowed=filter==='all' || (filter==='wilds'&&category==='wilderness') || (filter==='settlements'&&category!=='wilderness') || (filter==='cast'&&l.hasCast);
      return allowed && (!q || l.name.toLocaleLowerCase().includes(q) || region.name.toLocaleLowerCase().includes(q));
    });
    if (!entries.length)continue;
    if (!q && zoom<1.75 && region.id!==selectedRegion && entries.length>11) {
      clusters.push({regionId:region.id,count:entries.length,point:{x:region.point.x+57,y:region.point.y-56}});
    } else individual.push(...entries);
  }
  return {individual,clusters};
}

/** @param {unknown} name */
export function wrapRegionLabel(name, maxCharacters=17, maxLines=3){
  const chunks=[],words=String(name).trim().split(/\s+/).filter(Boolean);
  for(const word of words){
    const last=chunks.length-1;
    if(last>=0 && chunks[last].length+word.length+1<=maxCharacters)chunks[last]+=' '+word;
    else chunks.push(word);
  }
  if(chunks.length<=maxLines)return chunks;
  return [...chunks.slice(0,maxLines-1),chunks.slice(maxLines-1).join(' ')];
}

/** @param {number} zoom @param {number} tx @param {number} ty */
export function clampAtlasTransform(zoom,tx,ty,viewport=ATLAS_SIZE){
  const z=Math.max(1,Math.min(7,Number(zoom)||1));
  const size=viewport*z;
  return {zoom:z,tx:Math.max(viewport-size,Math.min(0,Number(tx)||0)),ty:Math.max(viewport-size,Math.min(0,Number(ty)||0))};
}

/** @param {number} zoom @param {number} tx @param {number} ty @param {number} factor */
export function zoomAt(zoom,tx,ty,factor,x=ATLAS_SIZE/2,y=ATLAS_SIZE/2){
  const prev=clampAtlasTransform(zoom,tx,ty);
  const nextZoom=Math.max(1,Math.min(7,prev.zoom*factor));
  const ratio=nextZoom/prev.zoom;
  return clampAtlasTransform(nextZoom, x-(x-prev.tx)*ratio, y-(y-prev.ty)*ratio);
}
