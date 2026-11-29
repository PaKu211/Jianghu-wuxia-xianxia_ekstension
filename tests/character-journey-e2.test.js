import test from 'node:test';
import assert from 'node:assert/strict';
import {initialState} from '../src/core/rulesets.js';
import {apply,replay} from '../src/core/kernel.js';
import {CampaignRepository,MemoryStorage} from '../src/core/repository.js';
import {clone,hashObject} from '../src/core/crypto.js';
import {AREA_PATHS} from '../src/world/area-rules.js';
import {listCharacterStarts,getCharacterStart} from '../src/source-systems/character-starts.js';
import {previewCharacterDeparture,applyCharacterDeparture,assertCharacterJourney,characterDepartureOption,verifyCharacterDepartureAreas,CHARACTER_DEPARTURE_AREAS} from '../src/world/character-journey.js';
import {command} from '../scripts/typed_fixture.mjs';

const attrs={body:13,agility:13,endurance:13,spirit:13,comprehension:13,presence:11};
function creation(name){const s=getCharacterStart(name);return {storyStart:name,displayName:'Travel Apprentice',traits:[...s.requiredTraits],skills:[],attributes:{...attrs},locationId:s.locationId,areaId:s.areaId};}
async function go(s,kind,payload={},over={}){const r=await apply(s,{...command(s,kind,payload),...over});assert.ok(r.ok,`${kind}: ${r.code}`);return r;}
async function step(s,kind,payload={},over={}){return (await go(s,kind,payload,over)).nextState;}
async function created(name='White Jade Initiate'){return step(await initialState(),'CHARACTER_CREATE',creation(name));}
function areaPath(location,from,to){const q=[[from]],seen=new Set([from]);for(let i=0;i<q.length;i++){const path=q[i],at=path.at(-1);if(at===to)return path;for(const n of AREA_PATHS[location][at])if(!seen.has(n)){seen.add(n);q.push([...path,n]);}}throw Error('No authored departure path');}
async function deny(s,kind,payload,code,over={}){const before=await hashObject(s),r=await apply(s,{...command(s,kind,payload),...over});assert.equal(r.ok,false);assert.equal(r.code,code);assert.equal(r.events.length,0);assert.equal(await hashObject(r.nextState),before);}

test('E2 departure visits all22 authored origin paths, preserves funds/NPCs and replays each journey',async()=>{
 assert.deepEqual(verifyCharacterDepartureAreas(),{origins:22,locations:17,ticks:32});
 let tested=0;
 for(const preset of listCharacterStarts()){
  if(preset.locationId==='Amber Brew Village')continue;
  let s=await created(preset.name);
  for(const area of areaPath(preset.locationId,preset.areaId,CHARACTER_DEPARTURE_AREAS[preset.locationId]).slice(1))s=await step(s,'MOVE_AREA',{toArea:area});
  assert.equal(characterDepartureOption(s).ready,true,preset.name);
  const r=await go(s,'CHARACTER_DEPART'),next=r.nextState;
  assert.equal(next.actors.pc_001.locationId,'Amber Brew Village',preset.name);assert.equal(next.actors.pc_001.areaId,'Market Square',preset.name);
  assert.equal(next.logicalTick,s.logicalTick+32,preset.name);
  assert.deepEqual(next.wallets,s.wallets,preset.name);assert.deepEqual(next.inventories,s.inventories,preset.name);
  assert.deepEqual(next.actors.npc_001,s.actors.npc_001,preset.name);assert.deepEqual(next.sourceSystems,s.sourceSystems,preset.name);
  assert.deepEqual(next.characterStart,s.characterStart,preset.name);assert.equal(next.worldTravel,undefined,preset.name);
  assertCharacterJourney(next);assert.deepEqual(await replay(s,r.events),next,preset.name);assert.equal(characterDepartureOption(next),null);
  tested++;
 }
 assert.equal(tested,22);
});

test('E2 departure requires explicit manual creation, correct area, no prior transit and one-time use',async()=>{
 const legacy=await initialState();assert.equal(characterDepartureOption(legacy),null);
 await deny(legacy,'CHARACTER_DEPART',{},'CHARACTER_DEPART_CREATION_REQUIRED');
 const home=await created('Hearth and Home');assert.equal(characterDepartureOption(home),null);await deny(home,'CHARACTER_DEPART',{},'CHARACTER_DEPART_NOT_AVAILABLE');
 let s=await created('A Seat at the Table');assert.equal(characterDepartureOption(s).reason,'CHARACTER_DEPART_AREA_REQUIRED');
 await deny(s,'CHARACTER_DEPART',{},'CHARACTER_DEPART_AREA_REQUIRED');
 s=await step(s,'MOVE_AREA',{toArea:'Tea Square'});
 await deny(s,'CHARACTER_DEPART',{to:'Heaven Realm'},'CHARACTER_DEPART_PAYLOAD_INVALID');
 await deny(s,'CHARACTER_DEPART',{},'CHARACTER_DEPART_REQUIRES_PLAYER',{origin:'gm'});
 await deny(s,'CHARACTER_DEPART',{},'CHARACTER_DEPART_REQUIRES_PLAYER',{actorId:'npc_001'});
 const traveled=await step(s,'TRAVEL_LOCATION',{toLocation:'Heavenly Market City'});
 await deny(traveled,'CHARACTER_DEPART',{},'CHARACTER_DEPART_AFTER_TRAVEL');
 assert.equal(characterDepartureOption(traveled).ready,false);
 const left=await step(s,'CHARACTER_DEPART');await deny(left,'CHARACTER_DEPART',{},'CHARACTER_DEPART_ALREADY_USED');
});

test('E2 departure cannot bypass immobilization or spend a forged/stale direct gate',async()=>{
 let s=await created();s=await step(s,'WAIT',{ticks:1});
 const c={actorId:'pc_001',origin:'manual-ui',kind:'CHARACTER_DEPART',payload:{}};
 const bound=clone(s);bound.sourceCombat={format:'jianghu-source-combat-v2',ward:null,reinforcement:null,bind:{targetId:'pc_001',castTick:1,expiresAt:5}};
 assert.throws(()=>previewCharacterDeparture(bound,c),/COMBAT_IMMOBILIZED/);
 const gate=previewCharacterDeparture(s,c),before=clone(s);
 assert.throws(()=>applyCharacterDeparture(s,{...gate,to:'Heaven Realm'}),/CHARACTER_DEPART_GATE_INVALID/);assert.deepEqual(s,before);
 const later=await step(s,'WAIT',{ticks:1}),laterBefore=clone(later);
 assert.throws(()=>applyCharacterDeparture(later,gate),/CHARACTER_DEPART_GATE_INVALID/);assert.deepEqual(later,laterBefore);
 assert.throws(()=>previewCharacterDeparture(s,{...c,gmSchema:2}),/CHARACTER_DEPART_REQUIRES_PLAYER/);
 const dead=clone(s);dead.actors.pc_001.alive=false;dead.actors.pc_001.hp=0;
 assert.throws(()=>previewCharacterDeparture(dead,c),/CHARACTER_DEPART_PLAYER_INCAPACITATED/);
});

test('E2 journey receipt rejects altered route, timing, extra fields and absent creation provenance',async()=>{
 const s=await step(await created(),'CHARACTER_DEPART');assertCharacterJourney(s);
 for(const patch of [{format:'fake'},{from:'Heavenly Market City'},{to:'Heaven Realm'},{departureTick:-1},{arrivalTick:s.logicalTick+1},{arrivalTick:s.logicalTick-1},{extra:true}]){
  const bad=clone(s);Object.assign(bad.characterJourney,patch);assert.throws(()=>assertCharacterJourney(bad),/CHARACTER_JOURNEY_STATE_INVALID/);
 }
 const noOrigin=clone(s);delete noOrigin.characterStart;assert.throws(()=>assertCharacterJourney(noOrigin),/CHARACTER_JOURNEY_STATE_INVALID/);
 const unsigned={...s,characterJourney:undefined};assert.doesNotThrow(()=>assertCharacterJourney(unsigned));
});

test('E2 zero-stone and Uncultivated openings can depart without manufactured money or Qi',async()=>{
 const poor=await created();assert.equal(poor.wallets.pc_001.spirit_stones,0);
 const poorAfter=await step(poor,'CHARACTER_DEPART');assert.equal(poorAfter.wallets.pc_001.spirit_stones,0);
 const mortal=await created('Letters for a Living');assert.equal(mortal.wallets.pc_001.spirit_stones,7);assert.equal(mortal.actors.pc_001.qi,0);
 const next=await step(mortal,'CHARACTER_DEPART');assert.equal(next.wallets.pc_001.spirit_stones,7);assert.equal(next.actors.pc_001.qi,0);assert.equal(next.actors.pc_001.maxQi,0);
});

test('E2 departure exports/imports V1/V2, preserves branch origin and rejects a rehashed forged event',async()=>{
 const repo=new CampaignRepository(new MemoryStorage());await repo.create();
 async function dispatch(kind,payload={}){const s=(await repo.read()).state;const r=await repo.dispatch(command(s,kind,payload));assert.ok(r.ok,`${kind}: ${r.code}`);return r;}
 await dispatch('CHARACTER_CREATE',creation('White Jade Initiate'));const before=(await repo.read()).state;
 const departed=await dispatch('CHARACTER_DEPART');await dispatch('WAIT',{ticks:3});const head=await repo.read();
 assert.equal((await repo.verifyReplay()).stateHash,head.stateHash);
 for(const format of ['v1','v2']){const dest=new CampaignRepository(new MemoryStorage());assert.equal((await dest.importBundle(await repo.exportBundle('branch-main',{format}))).stateHash,head.stateHash);assert.equal((await dest.verifyReplay()).stateHash,head.stateHash);}
 const fork=await repo.fork({fromRevision:1,newBranchId:'before-departure'});assert.equal(fork.state.actors.pc_001.locationId,'White Jade Academy');assert.equal(fork.state.characterJourney,undefined);
 const fake=clone(departed.events[0]);fake.payload.changes.push({path:['wallets','pc_001','spirit_stones'],op:'set',value:500});delete fake.eventHash;fake.eventHash=await hashObject(fake);
 await assert.rejects(replay(before,[fake]));
});
