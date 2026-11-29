import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {searchCatalog} from '../src/world/browser.js';
import {routeWithinLocation,areaNeighbors} from '../src/world/geography.js';
import {AREA_PATHS} from '../src/world/area-rules.js';

function reference(catalog,term,limit=12){
 const q=String(term).trim().toLowerCase();if(q.length<2)return [];
 const hits=[];for(const [kind,items] of Object.entries(catalog))for(const doc of items){const name=doc.title.toLowerCase();if(name.includes(q)||doc.text.toLowerCase().includes(q))hits.push({...doc,kind,rank:name===q?0:name.startsWith(q)?1:name.includes(q)?2:3});}
 hits.sort((a,b)=>a.rank-b.rank||a.title.localeCompare(b.title));return hits.slice(0,limit);
}
test('G10.3E bounded catalog search preserves full-sort results on public data',()=>{
 const catalog=JSON.parse(fs.readFileSync(new URL('../worldpack/context-index.json',import.meta.url),'utf8'));
 for(const query of ['qi','the','spirit','jade','palm','a','Ferry Captain Yoon','Foundation','sword','無','', '  fire  '])for(const limit of [0,1,2,10,12,64,65,-1,2.5])assert.deepEqual(searchCatalog(catalog,query,limit),reference(catalog,query,limit),`${query}/${limit}`);
});
test('G10.3E equal-ranked equal-title results preserve source order at cutoff',()=>{
 const row=i=>({id:String(i),title:'Jade',text:'Jade'});const catalog={first:[row(0),row(1),row(2)],second:[row(3),row(4)]};
 assert.deepEqual(searchCatalog(catalog,'jade',3),reference(catalog,'jade',3));
 assert.deepEqual(searchCatalog(catalog,'jade',1).map(x=>x.id),['0']);
});
test('G10.3E typed route preserves authored directed adjacency',()=>{
 for(const [loc,areas] of Object.entries(AREA_PATHS))for(const [from,edges] of Object.entries(areas)){
 assert.deepEqual(areaNeighbors(loc,from),edges);assert.deepEqual(routeWithinLocation(loc,from,from),[from]);
 for(const to of edges)if(Object.hasOwn(areas,to))assert.deepEqual(routeWithinLocation(loc,from,to),from===to?[from]:[from,to]);
 }
 assert.equal(routeWithinLocation('constructor','x','y'),null);
});
