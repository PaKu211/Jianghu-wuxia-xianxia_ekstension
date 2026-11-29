/**
 * Public artwork from The Sealed Heavens Codex.
 * Region path pattern and representative assets verified against live #/map.
 * These are REMOTE already-WebP assets, not downloaded or recompressed binaries.
 * Strict public-only IDs: the caller must look up names in the public asset manifest.
 */
const ORIGIN = 'https://thesealedheavens.pages.dev';
/** @param {unknown} name @param {import('./image-assets.js').AtlasAssets|null|undefined} publicManifest */
export function officialRegionArt(name,publicManifest){
  if(typeof name!=='string' || !Object.hasOwn(publicManifest?.regions||{},name))return null;
  const slug=name.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
  if(!slug || slug.length>110)return null;
  return `${ORIGIN}/img/rgn/${slug}.webp`;
}
/** @param {unknown} name @param {import('./image-assets.js').AtlasAssets|null|undefined} publicManifest */
export function officialLocationArt(name,publicManifest){
  if(typeof name!=='string' || !Object.hasOwn(publicManifest?.locations||{},name))return null;
  const slug=name.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
  if(!slug || slug.length>110)return null;
  return `${ORIGIN}/img/loc/${slug}.webp`;
}
