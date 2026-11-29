/** Read-only public lore retrieval. Query tokenization is done once per request. */
const ALLOWED = Object.freeze(['regions','locations','factions','npcs','worldLore','abilities','itemTypes']);
/** @param {unknown} s */
export const lower=s=>String(s??'').toLocaleLowerCase();
/** @param {unknown} s */
export const terms=s=>(lower(s).match(/[\p{L}\p{N}]+/gu)||[]).filter(t=>t.length>=4);
/** @typedef {{id:string,title:string,text:string}} LoreItem */
/** @typedef {{category:string,item:LoreItem,titleLower:string,titleTerms:string[],order:number}} LoreRow */
/** @typedef {{items:LoreRow[],byTerm:Map<string,LoreRow[]>,byIdentity:Map<string,LoreRow>}} LoreLookup */
/** @typedef {{category:string,title:string,text:string}} LoreHit */
/** @type {WeakMap<object,LoreLookup>} */
const prepared=new WeakMap();
/** @param {unknown} index @returns {LoreLookup} */
export function prepareLoreLookup(index){
  if(!index || typeof index!=='object')return {items:[],byTerm:new Map(),byIdentity:new Map()};
  const cached=prepared.get(index);if(cached)return cached;
  const source=/** @type {Record<string,unknown>} */(index);
  /** @type {LoreLookup} */
  const result={items:[],byTerm:new Map(),byIdentity:new Map()};
  const {items,byTerm,byIdentity}=result;
  for(const category of ALLOWED){
    const entries=source[category];if(!Array.isArray(entries))continue;
    for(const item of entries){
      if(!item || typeof item.id!=='string' || typeof item.title!=='string' || typeof item.text!=='string')continue;
      /** @type {LoreRow} */
      const row={category,item,titleLower:lower(item.title),titleTerms:[...new Set(terms(item.title))],order:items.length};
      items.push(row);byIdentity.set(`${category}:${item.id}`,row);
      for(const term of row.titleTerms){let bucket=byTerm.get(term);if(!bucket){bucket=[];byTerm.set(term,bucket);}bucket.push(row);}
    }
  }
  prepared.set(index,result);return result;
}
/** @param {LoreRow} row @param {string} query @param {Set<string>} queryTerms */
function matched(row,query,queryTerms){
  if(row.titleLower.length<5)return false;
  if(query.includes(row.titleLower))return true;
  if(row.titleTerms.length<2)return false;
  const hit=row.titleTerms.filter(term=>queryTerms.has(term));
  return hit.length>=2 && hit.length/row.titleTerms.length>=0.6;
}
/** Return anchored place/region first, then query-matched public records by stable priority.
 * @param {unknown} index @param {{locationId?:string,regionId?:string,query?:string,maxItems?:number}} [options] @returns {LoreHit[]} */
export function selectPublicLore(index,{locationId='',regionId='',query='',maxItems=3}={}){
  const look=prepareLoreLookup(index),limit=Math.max(0,Math.min(5,maxItems));
  if(!limit)return [];
  /** @type {LoreHit[]} */ const results=[];
  /** @type {Set<LoreRow>} */ const seen=new Set();
  /** @param {LoreRow|undefined} row */
  const push=row=>{if(!row||results.length>=limit||seen.has(row))return;seen.add(row);results.push({category:row.category,title:row.item.title,text:row.item.text});};
  push(look.byIdentity.get(`locations:${locationId}`));
  push(look.byIdentity.get(`regions:${regionId}`));
  if(results.length>=limit)return results;
  const raw=String(query).slice(-800),needle=lower(raw);
  if(needle.length<5)return results;
  const queryTerms=new Set(terms(needle));
  /** @type {Set<LoreRow>} */ const candidateSet=new Set();
  for(const term of queryTerms){for(const row of look.byTerm.get(term)||[])candidateSet.add(row);}
  for(const row of [...candidateSet].sort((a,b)=>a.order-b.order)){
    if(matched(row,needle,queryTerms))push(row);
    if(results.length>=limit)return results;
  }
  return results;
}
