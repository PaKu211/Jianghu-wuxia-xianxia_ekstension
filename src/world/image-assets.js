/**
 * Metadata from the author's JSON: paths are relative uploads/... keys.
 * We only display *verified, bundled* local assets, never make up a CDN URL.
 * Missing binary images gracefully fall back to lightweight generated terrain.
 */
/** @typedef {{localPath?:unknown,siteUrl?:unknown,sourcePath?:unknown}} AtlasAsset */
/** @typedef {{format:string,regions:Record<string,AtlasAsset>,locations:Record<string,AtlasAsset>}} AtlasAssets */
/** @type {AtlasAssets} */
const EMPTY = Object.freeze({format:'jianghu-image-assets-v1',regions:{},locations:{}});
/** @type {Promise<AtlasAssets>|undefined} */
let cached;
export function loadAtlasAssets(){
  if(!cached){
    cached=fetch(new URL('../../worldpack/image-assets.json',import.meta.url))
      .then(res=>res.ok?res.json():EMPTY)
      .then(payload=>payload?.format==='jianghu-image-assets-v1'?payload:EMPTY)
      .catch(()=>EMPTY);
  }
  return cached;
}
/** @param {AtlasAsset|null|undefined} entry */
export function localImageUrl(entry){
  if(typeof entry?.localPath !== 'string')return null;
  const parts=entry.localPath.split('/');
  if(parts.length!==3 || parts[0]!=='images' || !['regions','locations'].includes(parts[1]) ||
     !/^[a-f0-9-]{12,}\.(webp|png|jpg|jpeg)$/.test(parts[2]))return null;
  return new URL('../../worldpack/'+entry.localPath,import.meta.url).href;
}

/** Only map paintings directly verified in the Codex atlas DOM are permitted. */
/** @param {AtlasAsset|null|undefined} entry */
export function officialRegionImageUrl(entry){
  if(typeof entry?.siteUrl !== 'string') return null;
  try {
    const u = new URL(entry.siteUrl);
    if (u.origin !== 'https://thesealedheavens.pages.dev' ||
        !/^\/img\/rgn\/[a-z0-9-]+\.webp$/.test(u.pathname) ||
        u.search || u.hash || u.username || u.password) return null;
    return u.href;
  } catch { return null; }
}
/** The bundled image, when available, saves repeated network traffic; otherwise official WebP. */
/** @param {AtlasAsset|null|undefined} entry */
export function regionImageUrl(entry){
  return localImageUrl(entry) || officialRegionImageUrl(entry);
}
