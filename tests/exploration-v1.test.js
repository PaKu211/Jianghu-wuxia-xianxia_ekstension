import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {initialState} from '../src/core/rulesets.js';
import {apply,replay,assertState} from '../src/core/kernel.js';
import {canonical,clone,hashObject} from '../src/core/crypto.js';
import {CampaignRepository,MemoryStorage} from '../src/core/repository.js';
import {getCharacterStart} from '../src/source-systems/character-starts.js';
import {routeWithinLocation} from '../src/world/geography.js';
import {EXPLORATION_LOCATIONS,EXPLORATION_LINKS,EXPEDITION_GATEWAYS,previewExploration,applyExploration,assertExploration,explorationOptions,explorationView,planExpedition} from '../src/world/exploration.js';

const attributes={body:13,agility:13,endurance:13,spirit:13,comprehension:13,presence:11};
const cmd=(s,kind,payload={},over={})=>({campaignId:s.campaignId,branchId:s.branchId,commandId:`exp_${s.revision}_${kind}`,actorId:'pc_001',origin:'manual-ui',expectedRevision:s.revision,kind,payload,...over});
async function setup(repo=null){
 const genesis=repo?(await repo.create()).state:await initialState(),events=[];let state=genesis;
 const run=async(kind,payload={},over={})=>{const command=cmd(state,kind,payload,over),result=repo?await repo.dispatch(command):await apply(state,command);assert.ok(result.ok,`${kind}: ${result.code}`);state=result.nextState;events.push(...result.events);return result;};
 const p=getCharacterStart('Hearth and Home');await run('CHARACTER_CREATE',{storyStart:p.name,displayName:'Expedition witness',traits:[...p.requiredTraits,...p.suggestedTraits],skills:['Commerce'],attributes,locationId:p.locationId,areaId:p.areaId});
 return {genesis,events,run,get state(){return state;}};
}
async function moveTo(f,toArea){const pc=f.state.actors.pc_001,route=routeWithinLocation(pc.locationId,pc.areaId,toArea);assert.ok(route,`${pc.locationId} / ${pc.areaId} → ${toArea}`);for(const toArea of route.slice(1))await f.run('MOVE_AREA',{toArea});}
async function travelTo(f,to){const path=planExpedition(f.state.actors.pc_001.locationId,to);assert.ok(path);for(const toLocation of path.path.slice(1)){await moveTo(f,EXPLORATION_LOCATIONS[f.state.actors.pc_001.locationId].entryArea);await f.run('EXPEDITION_TRAVEL',{toLocation});}return path;}
async function deny(state,kind,payload,code,over={}){const before=canonical(state),result=await apply(state,cmd(state,kind,payload,over));assert.equal(result.ok,false);assert.equal(result.code,code);assert.equal(canonical(state),before);assert.equal(canonical(result.nextState),before);assert.deepEqual(result.events,[]);}

test('EXP-01 all entry points are known source geography; cross-region routes are explicit',async()=>{
 const geography=JSON.parse(await readFile(new URL('../worldpack/geography.json',import.meta.url),'utf8'));
 assert.equal(Object.keys(EXPLORATION_LOCATIONS).length,25);
 for(const [name,row] of Object.entries(EXPLORATION_LOCATIONS)){
  const source=geography.locations[name];assert.equal(source.known,true);assert.equal(source.realm,'Mortal Realm');assert.ok(Object.hasOwn(source.areas,row.entryArea));
  for(const field of ['realm','region','x','y'])assert.equal(row[field],source[field]);assert.ok(Object.isFrozen(row));
 }
 const gateways=new Set(EXPEDITION_GATEWAYS.map(row=>JSON.stringify([row.from,row.to].sort())));
 for(const link of EXPLORATION_LINKS){assert.ok(Object.isFrozen(link));assert.ok(link.ticks>=8&&link.ticks<=96);if(link.kind==='regional')assert.equal(EXPLORATION_LOCATIONS[link.from].region,EXPLORATION_LOCATIONS[link.to].region);if(link.kind==='border-itinerary')assert.ok(gateways.has(JSON.stringify([link.from,link.to].sort())));}
 for(const name of Object.keys(EXPLORATION_LOCATIONS))assert.ok(planExpedition('Amber Brew Village',name),`Reachable: ${name}`);
 assert.equal(planExpedition('Amber Brew Village','Unknown heaven'),null);
});

test('EXP-02 activation is explicit, freezes policy and never grants resources',async()=>{
 const f=await setup();await f.run('WAIT',{ticks:4});assert.equal(f.state.exploration,undefined);
 const before=f.state,g=previewExploration(before,cmd(before,'EXPEDITION_ENABLE'));
 assert.throws(()=>applyExploration(clone(before),cmd(before,'EXPEDITION_ENABLE'),{...g,arrivalTick:g.arrivalTick+1}),/EXPLORATION_GATE_INVALID/);
 await deny(before,'EXPEDITION_ENABLE',{},'EXPLORATION_PLAYER_REQUIRED',{origin:'ai-model'});
 await deny(before,'EXPEDITION_ENABLE',{},'GM_SCHEMA_FORBIDDEN',{origin:'gm-reviewed',gmSchema:3});
 assert.throws(()=>previewExploration(before,cmd(before,'EXPEDITION_ENABLE',{}, {origin:'gm-reviewed',gmSchema:3})),/EXPLORATION_PLAYER_REQUIRED/);
 await deny(before,'EXPEDITION_ENABLE',{reward:5},'EXPLORATION_PAYLOAD_INVALID');
 await f.run('EXPEDITION_ENABLE');assert.deepEqual(f.state.actors,before.actors);assert.deepEqual(f.state.wallets,before.wallets);assert.deepEqual(f.state.inventories,before.inventories);assert.equal(f.state.logicalTick,before.logicalTick);
 assert.equal(f.state.exploration.trips,0);assert.equal(explorationView(f.state).enabled,true);
 await deny(f.state,'EXPEDITION_ENABLE',{},'EXPLORATION_ALREADY_ENABLED');
});

test('EXP-03 real round trip reaches academy and both seclusion caves through gated local routes',async()=>{
 const f=await setup();await f.run('EXPEDITION_ENABLE');const wallet=clone(f.state.wallets),qi=f.state.actors.pc_001.qi,inventory=clone(f.state.sourceSystems.inventory);
 for(const destination of ['White Jade Academy','Stillwind Seclusion Cave','Jade Vein Seclusion','Amber Brew Village']){
  await travelTo(f,destination);assert.equal(f.state.actors.pc_001.locationId,destination);assertExploration(f.state);assertState(f.state);
  if(destination==='Stillwind Seclusion Cave')await moveTo(f,'meditation-chamber');
  if(destination==='Jade Vein Seclusion')await moveTo(f,'flowing-chamber');
 }
 assert.deepEqual(f.state.wallets,wallet);assert.equal(f.state.actors.pc_001.qi,qi);assert.deepEqual(f.state.sourceSystems.inventory,inventory);
 assert.deepEqual(await replay(f.genesis,f.events),f.state);
});

test('EXP-04 paid, walking and expedition receipts coexist and newest arrival controls location',async()=>{
 const f=await setup();await f.run('EXPEDITION_ENABLE');await moveTo(f,'Market Square');
 await f.run('TRAVEL_LOCATION',{toLocation:'Spirit Herb Market'});
 await travelTo(f,'White Jade Academy');await travelTo(f,'Spirit Herb Market');
 await f.run('WALK_LOCATION',{toLocation:'Amber Brew Village'});
 await f.run('EXPEDITION_TRAVEL',{toLocation:'Verdant Exchange'});
 assertState(f.state);assert.ok(f.state.worldWalking);assert.ok(f.state.exploration.lastTrip);
 assert.deepEqual(await replay(f.genesis,f.events),f.state);
});

test('EXP-05 surveys produce bounded evidence, obey cooldown and expose no reward or secret',async()=>{
 const f=await setup();await f.run('EXPEDITION_ENABLE');const wallet=clone(f.state.wallets),inventory=clone(f.state.sourceSystems.inventory);
 await f.run('EXPEDITION_SURVEY',{}, {origin:'gm-reviewed',gmSchema:3});const key=JSON.stringify([f.state.actors.pc_001.locationId,f.state.actors.pc_001.areaId]);
 assert.equal(f.state.exploration.surveys[key].count,1);await deny(f.state,'EXPEDITION_SURVEY',{},'EXPLORATION_SURVEY_COOLDOWN');
 await f.run('WAIT',{ticks:8});await f.run('EXPEDITION_SURVEY');assert.equal(f.state.exploration.surveys[key].count,2);
 assert.deepEqual(f.state.wallets,wallet);assert.deepEqual(f.state.sourceSystems.inventory,inventory);assert.equal(f.state.exploration.trips,0);assertState(f.state);
 const before=canonical(f.state);explorationOptions(f.state);explorationView(f.state);assert.equal(canonical(f.state),before);
});

test('EXP-06 wrong departure, remote jumps and forged gates fail atomically',async()=>{
 const f=await setup();await f.run('EXPEDITION_ENABLE');
 await deny(f.state,'EXPEDITION_TRAVEL',{toLocation:'Spirit Herb Market'},'EXPLORATION_DEPARTURE_AREA_REQUIRED');
 await moveTo(f,'Market Square');
 await deny(f.state,'EXPEDITION_TRAVEL',{toLocation:'Jade Vein Seclusion'},'EXPLORATION_ROUTE_UNSUPPORTED');
 await deny(f.state,'EXPEDITION_TRAVEL',{toLocation:'The Hollow Throne'},'EXPLORATION_PAYLOAD_INVALID');
 await deny(f.state,'EXPEDITION_TRAVEL',{toLocation:'Spirit Herb Market',ticks:1},'EXPLORATION_PAYLOAD_INVALID');
 const command=cmd(f.state,'EXPEDITION_TRAVEL',{toLocation:'Spirit Herb Market'}),gate=previewExploration(f.state,command),before=canonical(f.state);
 for(const patch of [{toArea:'Rare Auction'},{arrivalTick:gate.arrivalTick-1},{routeKind:'teleport'},{revision:gate.revision+1}])assert.throws(()=>applyExploration(f.state,command,{...gate,...patch}),/EXPLORATION_GATE_INVALID/);
 assert.equal(canonical(f.state),before);
 const limit=clone(f.state);limit.revision=Number.MAX_SAFE_INTEGER;assert.throws(()=>previewExploration(limit,command),/INVALID_INTEGER/);
});

test('EXP-07 malformed counters and rehashed travel edits fail state or semantic validation',async()=>{
 const f=await setup();await f.run('EXPEDITION_ENABLE');await moveTo(f,'Market Square');const before=f.state,result=await f.run('EXPEDITION_TRAVEL',{toLocation:'Spirit Herb Market'});
 for(const edit of [x=>x.totalTravelTicks++,x=>x.visited['Spirit Herb Market'].visits++,x=>x.lastTrip.to='White Jade Academy',x=>x.sourceHash='forged',x=>x.surveys.bad={location:'x',area:'y',count:1,lastRevision:1,lastTick:1}]){const state=clone(f.state);edit(state.exploration);assert.throws(()=>assertExploration(state));}
 for(const edit of [e=>delete e.payload.combatCommand,e=>e.payload.changes.push({path:['actors','pc_001','locationId'],op:'set',value:'White Jade Academy'}),e=>e.payload.changes.push({path:['wallets','pc_001','spirit_stones'],op:'set',value:9999})]){const event=clone(result.events[0]);edit(event);delete event.eventHash;event.eventHash=await hashObject(event);await assert.rejects(replay(before,[event]));}
});

test('EXP-08 repository duplicate, V1/V2 import, fork and continuation preserve expedition evidence',async()=>{
 const repo=new CampaignRepository(new MemoryStorage()),f=await setup(repo);const beforeEnable=f.state.revision;await f.run('EXPEDITION_ENABLE');await moveTo(f,'Market Square');
 const command=cmd(f.state,'EXPEDITION_TRAVEL',{toLocation:'Spirit Herb Market'}),result=await repo.dispatch(command);assert.ok(result.ok,result.code);assert.equal((await repo.dispatch(command)).duplicate,true);
 const head=await repo.read();assert.equal((await repo.verifyReplay()).stateHash,head.stateHash);
 for(const format of ['v1','v2']){const target=new CampaignRepository(new MemoryStorage());assert.equal((await target.importBundle(await repo.exportBundle('branch-main',{format}))).stateHash,head.stateHash);assert.equal((await target.verifyReplay()).stateHash,head.stateHash);const s=(await target.read()).state,r=await target.dispatch(cmd(s,'EXPEDITION_SURVEY'));assert.ok(r.ok,r.code);}
 const fork=await repo.fork({fromRevision:beforeEnable,newBranchId:'before-expeditions'});assert.equal(fork.state.exploration,undefined);
});
