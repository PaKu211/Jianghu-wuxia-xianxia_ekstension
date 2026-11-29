/** @typedef {{id:string,title:string,text:string}} CatalogDocument */
/** @typedef {Record<string,CatalogDocument[]>} Catalog */
/** @typedef {CatalogDocument & {kind:string,rank:number}} CatalogHit */
/** @type {Promise<Catalog>|null|undefined} */
let catalogPromise;
export async function loadWorldCatalog(){
  if(!catalogPromise){
    const path = new URL('../../worldpack/catalog.json',import.meta.url);
    catalogPromise=fetch(path).then(r=>{if(!r.ok)throw new Error(`WORLDPACK_HTTP_${r.status}`);return r.json();}).catch(e=>{catalogPromise=null;throw e;});
  }
  return catalogPromise;
}
/** @param {unknown} value @returns {value is CatalogDocument} */
function isCatalogDocument(value){
  if(!value||typeof value!=='object')return false;
  return 'id' in value&&typeof value.id==='string'&&'title' in value&&typeof value.title==='string'&&'text' in value&&typeof value.text==='string';
}
/** @param {unknown} catalog @param {unknown} term @param {number} [limit] @returns {CatalogHit[]} */
export function searchPublicCatalog(catalog,term,limit=12){
  const q=String(term).trim().toLowerCase();if(q.length<2||!catalog||typeof catalog!=='object'||Array.isArray(catalog))return [];
  /** @type {CatalogHit[]} */
  const hits=[];
  // Keep only the best K hits for normal UI searches. Equal-ranked hits retain
  // traversal order, matching stable Array.sort even for repeated titles.
  const bounded=Number.isSafeInteger(limit)&&limit>0&&limit<=64;
  const compare=(/** @type {CatalogHit} */ a,/** @type {CatalogHit} */ b)=>a.rank-b.rank||a.title.localeCompare(b.title);
  for(const [kind,items] of Object.entries(catalog)){if(!Array.isArray(items))continue;for(const doc of items){
    if(!isCatalogDocument(doc))continue;
    const name=doc.title.toLowerCase(),hit=name.includes(q)||doc.text.toLowerCase().includes(q);
    if(hit){
      const row={...doc,kind,rank:name===q?0:name.startsWith(q)?1:name.includes(q)?2:3};
      if(!bounded){hits.push(row);continue;}
      if(hits.length===limit&&compare(row,hits[hits.length-1])>=0)continue;
      let low=0,high=hits.length;
      while(low<high){const mid=(low+high)>>>1;if(compare(row,hits[mid])<0)high=mid;else low=mid+1;}
      hits.splice(low,0,row);if(hits.length>limit)hits.pop();
    }
  }
  }
  if(!bounded)hits.sort(compare);
  return hits.slice(0,limit);
}

/** Trusted caller contract, with the same runtime checks as the JSON boundary.
 * @param {Catalog} catalog @param {unknown} term @param {number} [limit] @returns {CatalogHit[]} */
export function searchCatalog(catalog,term,limit=12){return searchPublicCatalog(catalog,term,limit);}
