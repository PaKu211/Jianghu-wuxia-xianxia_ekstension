import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {planAtlasLine} from '../src/world/route-planner.js';
const geo=JSON.parse(fs.readFileSync(new URL('../worldpack/geography.json',import.meta.url),'utf8'));

test('ROAD-01 planner uses known map coordinates and labels non-authoritative straight line',()=>{
 const points=Object.values(geo.locations).filter(l=>l.known && l.realm==='Mortal Realm');
 const a=points[0],b=points.find(l=>l.region!==a.region);
 const out=planAtlasLine(geo,a.id,b.id);
 assert.equal(out.ok,true);assert.equal(out.realm,'Mortal Realm');
 assert.equal(out.routeVerified,false);assert.equal(out.travelTime,null);
 assert.ok(Number.isFinite(out.atlasUnits) && out.atlasUnits>0);
 assert.deepEqual(out,planAtlasLine(geo,a.id,b.id));
});
test('ROAD-02 undiscovered sites cannot be revealed by planner',()=>{
 const known=Object.values(geo.locations).find(l=>l.known);
 const hidden=Object.values(geo.locations).find(l=>!l.known);
 assert.ok(hidden);
 assert.deepEqual(planAtlasLine(geo,known.id,hidden.id),{ok:false,reason:'UNKNOWN_LOCATION'});
});
test('ROAD-03 cross realm transitions are never fabricated',()=>{
 const mortal=Object.values(geo.locations).find(l=>l.known && l.realm==='Mortal Realm');
 const heaven=Object.values(geo.locations).find(l=>l.known && l.realm==='Heaven Realm');
 assert.deepEqual(planAtlasLine(geo,mortal.id,heaven.id),{ok:false,reason:'CROSS_REALM_NOT_AUTHORED'});
});
test('ROAD-04 missing and same endpoint do not create zero-cost paths',()=>{
 const a=Object.values(geo.locations).find(l=>l.known);
 assert.deepEqual(planAtlasLine(geo,a.id,a.id),{ok:false,reason:'SAME_LOCATION'});
 assert.deepEqual(planAtlasLine(geo,a.id,''),{ok:false,reason:'MISSING_ENDPOINT'});
 assert.deepEqual(planAtlasLine(geo,a.id,'_invented'),{ok:false,reason:'UNKNOWN_LOCATION'});
});
