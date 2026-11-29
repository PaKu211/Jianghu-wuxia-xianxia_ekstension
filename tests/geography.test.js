import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {areaNeighbors,isAreaAdjacent,routeWithinLocation,visibleMap,closestPlottedLocations} from '../src/world/geography.js';
import {CampaignRepository,MemoryStorage} from '../src/core/repository.js';
import {initialState} from '../src/core/rulesets.js';
import {apply,preview} from '../src/core/kernel.js';
const geography=JSON.parse(fs.readFileSync(new URL('../worldpack/geography.json',import.meta.url),'utf8'));
const audit=JSON.parse(fs.readFileSync(new URL('../worldpack/geography-audit.json',import.meta.url),'utf8'));
const command=(s,id,toArea)=>({commandId:id,campaignId:s.campaignId,branchId:s.branchId,expectedRevision:s.revision,actorId:'pc_001',kind:'MOVE_AREA',payload:{toArea},origin:'manual-ui'});

test('MAP-T01 geography faithfully indexes 48 regions, 354 locations, 588 areas',()=>{
 assert.equal(Object.keys(geography.regions).length,48);assert.equal(Object.keys(geography.locations).length,354);
 assert.equal(audit.areaCount,588);assert.equal(audit.validDirectedEdges,830);assert.deepEqual(audit.danglingPaths,[]);
});
test('MAP-T02 all locations have authored source region and numeric coordinates',()=>{
 for(const loc of Object.values(geography.locations)){
  assert.ok(geography.regions[loc.region],loc.id);
  assert.ok(Number.isFinite(loc.x)&&Number.isFinite(loc.y),loc.id);
  assert.equal(loc.realm,geography.regions[loc.region].realm);
 }
});
test('MAP-T03 realm filters are separated and eight unknown sites are not visible initially',()=>{
 const counts=['Mortal Realm','Earth Realm','Heaven Realm'].map(realm=>visibleMap(geography,realm).regions.length);
 assert.deepEqual(counts,[16,16,16]);
 const all=['Mortal Realm','Earth Realm','Heaven Realm'].flatMap(r=>visibleMap(geography,r).locations);
 assert.equal(all.length,346);
 assert.ok(all.every(l=>l.known));assert.equal(new Set(all.map(l=>l.id)).size,346);
});
test('MAP-T04 internal graph preserves the source-directed passages',()=>{
 assert.deepEqual(areaNeighbors('Azure Summit','Cloud Monastery'),['Meditation Peak']);
 assert.deepEqual(areaNeighbors('Azure Summit','Meditation Peak'),['Cloud Monastery','Spirit Vein Shrine']);
 assert.equal(isAreaAdjacent('Azure Summit','Cloud Monastery','Spirit Vein Shrine'),false);
 assert.equal(isAreaAdjacent('Azure Summit','Cloud Monastery','Meditation Peak'),true);
 assert.deepEqual(routeWithinLocation('Azure Summit','Cloud Monastery','Spirit Vein Shrine'),['Cloud Monastery','Meditation Peak','Spirit Vein Shrine']);
});
test('MAP-T05 unknown locations and disconnected areas have no fabricated routes',()=>{
 assert.equal(routeWithinLocation('Jade River Crossing','foo','bar'),null);
 assert.equal(routeWithinLocation('not-real','foo','bar'),null);
 assert.equal(routeWithinLocation('Azure Summit','Cloud Monastery','not-real'),null);
 assert.equal(isAreaAdjacent('Azure Summit','Cloud Monastery','Other'),false);
});
test('MAP-T06 proximity does not represent a traversable travel link',()=>{
 const near=closestPlottedLocations(geography,'Azure Summit',5);
 assert.equal(near.length,5);assert.ok(near.every(p=>p.coordinateDistance>=0));
 assert.equal(closestPlottedLocations(geography,'nonexistent').length,0);
});
test('MAP-T07 start location/area are canon names, not prior fictitious courtyard',async()=>{
 const state=await initialState();assert.equal(state.actors.pc_001.locationId,'Amber Brew Village');
 assert.equal(state.actors.pc_001.areaId,'Market Square');
 assert.ok(geography.locations[state.actors.pc_001.locationId]);
 assert.ok(geography.locations[state.actors.pc_001.locationId].areas[state.actors.pc_001.areaId]);
});
test('MAP-T08 legal move spends one turn and moves only acting PC',async()=>{
 const state=await initialState(),r=await apply(state,command(state,'move-1','Brew House'));
 assert.equal(r.ok,true);assert.equal(r.nextState.actors.pc_001.areaId,'Brew House');
 assert.equal(r.nextState.logicalTick,state.logicalTick+1);assert.equal(state.actors.pc_001.areaId,'Market Square');
 assert.equal(r.nextState.actors.npc_001.areaId,'Market Square');
});
test('MAP-T09 illegal teleport to nonadjacent area rejects without spending a tick',async()=>{
 const state=await initialState(),r=await apply(state,command(state,'move-1','Spirit Vein Shrine'));
 assert.equal(r.ok,false);assert.equal(r.code,'AREA_NOT_CONNECTED');assert.deepEqual(r.nextState,state);
});
test('MAP-T10 non-existent destination and malformed area are rejected',async()=>{
 const s=await initialState();
 for(const place of ['Bogus','',null,777,'x'.repeat(121)]){
  const c=command(s,'bad-move',place);assert.equal(preview(s,c).ok,false);
 }
});
test('MAP-T11 location move is replayable and idempotent',async()=>{
 const repo=new CampaignRepository(new MemoryStorage());const s=(await repo.create()).state;
 const cmd=command(s,'move-repeat','Brew House');const a=await repo.dispatch(cmd);
 assert.equal(a.ok,true);const b=await repo.dispatch(cmd);assert.equal(b.duplicate,true);
 assert.equal((await repo.read()).state.logicalTick,1);
 const verified=await repo.verifyReplay();assert.equal(verified.ok,true);
});
test('MAP-T12 obsolete save without areaId fails closed on movement but still loads',async()=>{
 const state=await initialState();delete state.actors.pc_001.areaId;
 const res=await apply(state,command(state,'old-save-move','Brew House'));
 assert.equal(res.ok,false);assert.equal(res.code,'AREA_NOT_CONNECTED');
});

test('MAP-T13 source-pinned geography hash rejects changed maps, not silent movement',async()=>{
 const state=await initialState();state.worldMapHash='f'.repeat(64);
 const r=await apply(state,command(state,'stale-map','Brew House'));
 assert.equal(r.ok,false);assert.equal(r.code,'WORLD_MAP_HASH_MISMATCH');assert.deepEqual(r.nextState,state);
});
