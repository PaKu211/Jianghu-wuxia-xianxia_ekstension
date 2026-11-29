import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {ATLAS_SIZE,REGION_SIZE,projectRegion,projectLocation,realmAtlas,atlasMarkers,wrapRegionLabel,clampAtlasTransform,zoomAt} from '../src/world/map-layout.js';
const geo=JSON.parse(readFileSync(new URL('../worldpack/geography.json',import.meta.url),'utf8'));
const realms=['Mortal Realm','Earth Realm','Heaven Realm'];

test('ATLAS-01 each realm projects to exactly one authored 4-by-4 grid',()=>{
 for(const realm of realms){
  const a=realmAtlas(geo,realm);assert.equal(a.regions.length,16);
  const cells=new Set(a.regions.map(r=>`${r.point.row}:${r.point.column}`));assert.equal(cells.size,16);
  for(const r of a.regions){assert.ok(r.point.x>=0&&r.point.x<=ATLAS_SIZE);assert.ok(r.point.y>=0&&r.point.y<=ATLAS_SIZE);}
 }
});
test('ATLAS-02 all known locations appear INSIDE their own region tile',()=>{
 for(const realm of realms){
  const a=realmAtlas(geo,realm);
  for(const loc of a.locations){
   const parent=a.regions.find(r=>r.id===loc.region);
   assert.ok(parent,loc.id);assert.ok(Math.abs(loc.point.x-parent.point.x)<=REGION_SIZE/2-16,loc.id);
   assert.ok(Math.abs(loc.point.y-parent.point.y)<=REGION_SIZE/2-16,loc.id);
  }
 }
});
test('ATLAS-03 marker visibility excludes eight unknown locations',()=>{
 const all=realms.flatMap(r=>realmAtlas(geo,r).locations);
 assert.equal(all.length,346);assert.equal(new Set(all.map(l=>l.id)).size,346);
 assert.ok(all.every(l=>l.known));
});
test('ATLAS-04 Central Plains markers declutter in overview and expand on selection or zoom',()=>{
 const a=realmAtlas(geo,'Mortal Realm');const count=a.byRegion.get('Central Plains').length;
 assert.ok(count>11);
 const overview=atlasMarkers(a,{zoom:1});assert.ok(overview.clusters.some(c=>c.regionId==='Central Plains'&&c.count===count));
 const selected=atlasMarkers(a,{zoom:1,selectedRegion:'Central Plains'});
 assert.equal(selected.individual.filter(l=>l.region==='Central Plains').length,count);
 const close=atlasMarkers(a,{zoom:2});assert.equal(close.individual.filter(l=>l.region==='Central Plains').length,count);
});
test('ATLAS-05 searching cannot expose hidden locations or return another realm',()=>{
 const a=realmAtlas(geo,'Earth Realm');const v=atlasMarkers(a,{search:'Abyssal'});
 assert.ok(v.individual.length>0);assert.ok(v.individual.every(l=>l.known&&l.realm==='Earth Realm'));
 assert.equal(v.clusters.length,0);
});
test('ATLAS-06 transform keeps viewport filled while panning, zoom point anchored',()=>{
 const a=zoomAt(1,0,0,2,240,240);assert.deepEqual(a,{zoom:2,tx:-240,ty:-240});
 const b=clampAtlasTransform(2,100,-99999);assert.deepEqual(b,{zoom:2,tx:0,ty:-960});
 const c=zoomAt(2,-240,-240,0.5,240,240);assert.deepEqual(c,{zoom:1,tx:0,ty:0});
});
test('ATLAS-07 region labels wrap naturally without truncating names',()=>{
 assert.equal(wrapRegionLabel('The Thousand Sails Archipelago',17).join(' '),'The Thousand Sails Archipelago');
 assert.ok(wrapRegionLabel('The Thousand Sails Archipelago',17).length<=3);
});
test('ATLAS-08 invalid and mismatched geographic entries fail closed',()=>{
 assert.equal(projectRegion({x:11,y:5}),null);
 assert.equal(projectLocation({x:0,y:0,realm:'Heaven Realm',region:'Central Plains'},geo.regions),null);
});
