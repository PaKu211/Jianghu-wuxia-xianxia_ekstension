import assert from 'node:assert/strict';
import {initialState} from '../src/core/rulesets.js';
import {apply,replay,assertState} from '../src/core/kernel.js';
import {canonical,clone,hashObject} from '../src/core/crypto.js';
import {getCharacterStart} from '../src/source-systems/character-starts.js';
import {authoredEventsView,authoredNewsRoute} from '../src/world/authored-event-runtime.js';
import {AUTHORED_EVENT_CATALOG} from '../src/world/authored-event-catalog.js';
import {WORLD_EXPEDITION_LOCATIONS as locations,planWorldExpedition} from '../src/world/world-exploration.js';
import {routeWithinLocation} from '../src/world/geography.js';
import {worldDirectorHints} from '../src/world/world-director.js';
const WOK='harvest-moon-heavens-wok',EMBASSY='beast-court-embassy',LAKE='the-mirror-lake-cracks';
async function run(syntheticEarth=false){let s=await initialState({campaignId:syntheticEarth?'earth-authored-stress':'mortal-authored-stress'}),genesis=clone(s),events=[],denials=0,projections=0;
 async function go(kind,payload={},ok=true){const before=canonical(s),r=await apply(s,{kind,payload,commandId:`stress_${s.revision}_${kind}_${denials}`,campaignId:s.campaignId,branchId:s.branchId,actorId:'pc_001',origin:'manual-ui',expectedRevision:s.revision});assert.equal(r.ok,ok,kind+': '+r.code);assert.equal(canonical(s),before);if(!ok){denials++;assert.equal(canonical(r.nextState),before);return;}s=r.nextState;events.push(...r.events);assertState(s);assert.ok((s.authoredEventRuntime?.openings.length??0)<=AUTHORED_EVENT_CATALOG.length);}
 const p=getCharacterStart('A Seat at the Table');await go('CHARACTER_CREATE',{storyStart:p.name,displayName:'World witness',traits:p.requiredTraits,skills:[],attributes:{body:13,agility:13,endurance:13,spirit:13,comprehension:13,presence:11},locationId:p.locationId,areaId:p.areaId});
 if(syntheticEarth){await go('WAIT',{ticks:1});s=clone(s);s.actors.pc_001.locationId='Pale Mirror Lake';s.actors.pc_001.areaId='Crystal Dock';assertState(s);genesis=clone(s);events=[];}
 const assets=clone(s);await go('WORLD_EXPEDITION_ENABLE');await go('AUTHORED_EVENTS_ENABLE');await go('WORLD_OPPORTUNITIES_ENABLE');
 async function move(area){const p=s.actors.pc_001;if(area===null){assert.equal(p.areaId,undefined);return;}for(const toArea of routeWithinLocation(p.locationId,p.areaId,area).slice(1))await go('MOVE_AREA',{toArea});}
 async function travel(to){const plan=planWorldExpedition(s.actors.pc_001.locationId,to);assert.ok(plan);for(const next of plan.path.slice(1)){await move(locations[s.actors.pc_001.locationId].entryArea);await go('WORLD_EXPEDITION_TRAVEL',{toLocation:next});}}
 async function event(id,observe){const d=AUTHORED_EVENT_CATALOG.find(d=>d.id===id);await travel(d.location);if(!s.authoredEventRuntime.openings.some(r=>r.id===id)){await go('WAIT',{ticks:Math.max(1,d.first-s.logicalTick)});}const row=s.authoredEventRuntime.openings.find(r=>r.id===id);assert.ok(row);if(observe){await move(d.area);await go('AUTHORED_EVENT_OBSERVE',{eventId:id});}else await go('AUTHORED_EVENT_DISMISS',{eventId:id});
  const targets=Object.keys(locations).filter(n=>authoredNewsRoute(id,n)).sort();for(const loc of targets){await travel(loc);const route=authoredNewsRoute(id,loc),remaining=route.delay-(s.logicalTick-row.startedTick);if(remaining>0)await go('WAIT',{ticks:remaining});assert.equal(authoredEventsView(s).rows.find(r=>r.id===id).newsAvailable,true);await go('AUTHORED_EVENT_READ_NEWS',{eventId:id});await go('AUTHORED_EVENT_READ_NEWS',{eventId:id},false);}
  assert.equal(s.authoredEventRuntime.openings.find(r=>r.id===id).news.length,targets.length);
 }
 if(syntheticEarth)await event(LAKE,true);else{await event(WOK,true);await event(EMBASSY,false);}
 for(let i=0;i<160;i++){
  if(i%10===0)await go('AUTHORED_EVENTS_PAUSE',{paused:!s.authoredEventRuntime.paused});
  await go('WAIT',{ticks:1+(i*31)%200});
  const before=canonical(s);for(const focus of ['all','story','social','economy','explore']){assert.deepEqual(worldDirectorHints(s,{focus}),worldDirectorHints(s,{focus}));projections+=2;}assert.equal(canonical(s),before);
 }
 assert.deepEqual(await replay(genesis,events),s);for(const k of ['wallets','inventories'])assert.deepEqual(s[k],assets[k]);assert.deepEqual(s.sourceSystems.inventory,assets.sourceSystems.inventory);assert.deepEqual(s.sourceSystems.tracked,assets.sourceSystems.tracked);
 return {syntheticEarth,commits:events.length,denials,ticks:s.logicalTick,events:s.authoredEventRuntime.openings.map(r=>({id:r.id,status:r.status,news:r.news.length})),projections,notch:s.authoredEventRuntime.notch,head:await hashObject(s)};
}
const a=[await run(),await run(true)],b=[await run(),await run(true)];assert.deepEqual(a,b);console.log(JSON.stringify({pass:true,repeatedRuns:2,campaignsPerRun:2,results:a,identical:true,fullReplay:true,noExtraAssets:true},null,2));
