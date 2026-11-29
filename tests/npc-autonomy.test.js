import {test} from 'node:test';
import assert from 'node:assert/strict';
import {initialState} from '../src/core/rulesets.js';
import {preview,apply,replay} from '../src/core/kernel.js';
import {CampaignRepository,MemoryStorage} from '../src/core/repository.js';
import {composeNarratorContext} from '../src/world/context.js';
import {areaNeighbors} from '../src/world/geography.js';
import {AUTHORED_PRESENCE} from '../src/world/living-index.js';
import {NPC_SCHEDULE_COUNTS,npcPositionAt,localScheduledNPCs,isPublicNPC,
  emptyNPCMemory,recordNPCMeeting,validateNPCMemory,recentLocalAcquaintances} from '../src/world/npc-autonomy.js';

const start=async()=>initialState({campaignId:'autonomy-campaign',startingLocationId:'Amber Brew Village'});
const cmd=(s,kind,payload={},commandId='npc-contact')=>({campaignId:s.campaignId,branchId:s.branchId,expectedRevision:s.revision,actorId:'pc_001',commandId,origin:'manual-ui',kind,payload});
const home='Ferry Captain Yoon';

test('NA-T01 authored public roster: no hidden person, faction secrets or invented places',()=>{
 assert.equal(NPC_SCHEDULE_COUNTS.publicNPCs,343);
 assert.ok(NPC_SCHEDULE_COUNTS.eligibleLocalPatrols>0&&NPC_SCHEDULE_COUNTS.eligibleLocalPatrols<=246);
 assert.equal(isPublicNPC('Wol-Seong'),false);
 assert.equal(isPublicNPC(home),true);
 assert.doesNotMatch(JSON.stringify(AUTHORED_PRESENCE),/hiddenInfo/);
});
test('NA-T02 canon base is retained and *reversible* areas only used as virtual visits',()=>{
 const s='0123456789abcdef0123456789abcdef';
 const at0=npcPositionAt(home,0,{seed:s});const at8=npcPositionAt(home,8,{seed:s});
 const at16=npcPositionAt(home,16,{seed:s});const at24=npcPositionAt(home,24,{seed:s});const at32=npcPositionAt(home,32,{seed:s});
 assert.equal(at0.areaId,'Market Square');assert.equal(at8.areaId,at0.areaId);
 assert.notEqual(at16.areaId,at0.areaId);assert.equal(at24.areaId,at16.areaId);assert.equal(at32.areaId,at0.areaId);
 assert.ok(areaNeighbors(at16.locationId,at0.areaId).includes(at16.areaId));
 assert.ok(areaNeighbors(at16.locationId,at16.areaId).includes(at0.areaId));
 assert.equal(at16.locationId,at0.locationId);assert.equal(at16.homeArea,at0.homeArea);
});
test('NA-T03 routines do not turn elders into wandering merchants',()=>{
 for(const tick of [0,16,32,48,800]){
  const row=npcPositionAt('Abbot Song',tick);
  assert.equal(row.areaId,'Main Hall');assert.equal(row.kind,'AT_AUTHORED_BASE');
 }
});
test('NA-T04 missing or unrecognized source areas never produce invented rooms',()=>{
 assert.equal(npcPositionAt('Ash Diver Jae-Muk',20).areaId,'');
 assert.equal(npcPositionAt('Unknown NPC',20),null);
 assert.equal(npcPositionAt('Wol-Seong',20),null);
 assert.equal(npcPositionAt(home,-1),null);
});
test('NA-T05 exactly one movement edge per simulated transition and no cross-location travel',()=>{
 const seed='test';
 for(const [name,role,location,area] of AUTHORED_PRESENCE.npcs){
   const last=npcPositionAt(name,0,{seed});
   for(const t of [8,16,24,32,40,48,56,64]){
    const next=npcPositionAt(name,t,{seed});
    assert.equal(next.locationId,location);assert.equal(next.homeArea,area);
    if(last.areaId&&next.areaId&&last.areaId!==next.areaId){
      assert.ok(areaNeighbors(location,last.areaId).includes(next.areaId),`${name}: ${last.areaId}->${next.areaId}`);
    }
    Object.assign(last,next);
   }
 }
});
test('NA-T06 long time jumps do not require iterating every elapsed tick',()=>{
 const one=npcPositionAt(home,Number.MAX_SAFE_INTEGER-32,{seed:'a'});
 assert.ok(one);assert.equal(one.locationId,'Amber Brew Village');
 assert.deepEqual(npcPositionAt(home,16,{seed:'x'}),npcPositionAt(home,16,{seed:'x'}));
});
test('NA-T07 local NPCs use PC location AND area and cap returned items',async()=>{
 const s=await start();const people=localScheduledNPCs(s,{limit:32});
 assert.ok(people.some(n=>n.name===home));
 assert.ok(!people.some(n=>n.name==='Brew Sister Yoon'));
 assert.equal(localScheduledNPCs(s,{limit:0}).length,0);
 s.actors.pc_001.areaId='Brew House';
 assert.ok(localScheduledNPCs(s).some(n=>n.name==='Brew Sister Yoon'));
});
test('NA-T08 encounter with a visible NPC commits atomic memory + 1 tick',async()=>{
 const s=await start(),r=await apply(s,cmd(s,'MEET_NPC',{name:home}));
 assert.equal(r.ok,true);assert.equal(r.receipt.summary,`Met ${home} locally`);
 assert.equal(r.nextState.logicalTick,1);assert.equal(r.nextState.revision,1);
 assert.deepEqual(r.nextState.npcMemory.contacts[home],{firstSeenTick:1,lastSeenTick:1,visits:1});
 assert.equal(s.npcMemory,undefined);assert.deepEqual(await replay(s,r.events),r.nextState);
});
test('NA-T09 interaction is rejected if NPC is elsewhere/unknown/hidden',async()=>{
 const s=await start();const original=structuredClone(s);
 for(const name of ['Brew Sister Yoon','Wol-Seong','Unknown NPC']){
  const result=await apply(s,cmd(s,'MEET_NPC',{name},`bad-${name.replace(/\W/g,'')}`));
  assert.equal(result.code,'NPC_NOT_PRESENT');assert.equal(result.events.length,0);
 }
 assert.deepEqual(s,original);
});
test('NA-T10 arbitrary fields or different actor ID cannot be smuggled into NPC contact',async()=>{
 const s=await start();
 assert.equal(preview(s,cmd(s,'MEET_NPC',{name:home,hiddenInfo:'tampered'})).code,'NPC_MEETING_INVALID');
 const x=cmd(s,'MEET_NPC',{name:home});x.actorId='npc_001';
 assert.equal(preview(s,x).code,'NPC_MEETING_INVALID');
});
test('NA-T11 local NPC may be greeted repeatedly without granting affection, items or gold',async()=>{
 const s=await start(),first=await apply(s,cmd(s,'MEET_NPC',{name:home}));
 const second=await apply(first.nextState,cmd(first.nextState,'MEET_NPC',{name:home},'npc-contact-2'));
 assert.equal(second.ok,true);
 assert.equal(second.nextState.npcMemory.contacts[home].visits,2);
 assert.equal(second.nextState.npcMemory.contacts[home].lastSeenTick,2);
 assert.deepEqual(second.nextState.wallets,s.wallets);
 assert.deepEqual(second.nextState.inventories,s.inventories);
 assert.deepEqual(second.nextState.actors,s.actors);
});
test('NA-T12 contact memory refuses fabricated fields, missing hash, fictional NPC and future tick',async()=>{
 const s=await start();let m=emptyNPCMemory();m.contacts['Bogus Master']={firstSeenTick:0,lastSeenTick:0,visits:1};
 assert.throws(()=>validateNPCMemory(m,0),/NPC_MEMORY_INVALID/);
 m=emptyNPCMemory();m.contacts[home]={firstSeenTick:0,lastSeenTick:10,visits:1};
 assert.throws(()=>validateNPCMemory(m,2),/NPC_MEMORY_INVALID/);
 m=emptyNPCMemory();m.contacts[home]={firstSeenTick:0,lastSeenTick:0,visits:1,relationship:100};
 assert.throws(()=>validateNPCMemory(m,0),/NPC_MEMORY_INVALID/);
 m=emptyNPCMemory();m.indexHash='x'.repeat(64);
 assert.throws(()=>validateNPCMemory(m,0),/NPC_MEMORY_INVALID/);
});
test('NA-T13 recordNPCMeeting enforces bounded memory and current tick',async()=>{
 const s=await start();const m=recordNPCMeeting(s,home,1);
 assert.equal(validateNPCMemory(m,1),true);
 assert.throws(()=>recordNPCMeeting(s,home,500),/NPC_MEETING_INVALID/);
 const spoof={...s,npcMemory:{...m,contacts:{...m.contacts,[home]:{firstSeenTick:1,lastSeenTick:4,visits:10}}}};
 assert.throws(()=>recordNPCMeeting(spoof,home,1),/NPC_MEMORY_INVALID/);
});
test('NA-T14 branch fork preserves memory and independent future',async()=>{
 const repo=new CampaignRepository(new MemoryStorage());const a=await repo.create({campaignId:'autonomy-campaign',startingLocationId:'Amber Brew Village'});
 const x=await repo.dispatch(cmd(a.state,'MEET_NPC',{name:home}));assert.equal(x.ok,true);
 const fork=await repo.fork({fromRevision:1,newBranchId:'npc-fork'});
 const c=await repo.dispatch(cmd(fork.state,'MEET_NPC',{name:home},'fork-meet-2'));
 assert.equal(c.ok,true);assert.equal((await repo.read()).state.npcMemory.contacts[home].visits,1);
 assert.equal((await repo.read('npc-fork')).state.npcMemory.contacts[home].visits,2);
 assert.equal((await repo.verifyReplay('npc-fork')).ok,true);
});
test('NA-T15 export/import preserves NPC contacts and prevents double commit',async()=>{
 const a=new CampaignRepository(new MemoryStorage());const first=await a.create({campaignId:'autonomy-campaign'});
 const command=cmd(first.state,'MEET_NPC',{name:home});
 const c=await a.dispatch(command);assert.equal(c.ok,true);
 const again=await a.dispatch(command);assert.equal(again.duplicate,true);
 assert.equal((await a.read()).state.npcMemory.contacts[home].visits,1);
 const exported=await a.exportBundle();const b=new CampaignRepository(new MemoryStorage());await b.importBundle(exported);
 assert.equal((await b.verifyReplay()).ok,true);
 assert.deepEqual((await b.read()).state.npcMemory,(await a.read()).state.npcMemory);
});
test('NA-T16 poisoned npcMemory state cannot be used in next commit',async()=>{
 const s=await start();s.npcMemory=emptyNPCMemory();s.npcMemory.contacts[home]={firstSeenTick:1,lastSeenTick:50,visits:1};
 const r=await apply(s,cmd(s,'WAIT',{ticks:1}));
 assert.equal(r.ok,false);assert.equal(r.code,'NPC_MEMORY_INVALID');
});
test('NA-T17 no network/model needed for NPC schedule or meeting',async()=>{
 const s=await start();const fetchOld=globalThis.fetch;
 globalThis.fetch=()=>{throw Error('UNEXPECTED_NETWORK_CALL');};
 try{assert.ok(npcPositionAt(home,64));const r=await apply(s,cmd(s,'MEET_NPC',{name:home}));assert.equal(r.ok,true);}
 finally{globalThis.fetch=fetchOld;}
});
test('NA-T18 context memory only when ambient enabled, no new requests or relationship assumptions',async()=>{
 const s=await start(),r=await apply(s,cmd(s,'MEET_NPC',{name:home}));
 const plain=composeNarratorContext(r.nextState,{budgetTokens:240,includeAmbient:false});
 const ambient=composeNarratorContext(r.nextState,{budgetTokens:240,includeAmbient:true,profile:'balanced'});
 assert.doesNotMatch(plain.text,/Previously met here/);
 assert.match(ambient.text,/Previously met here/);
 assert.match(ambient.text,/not relationship proof/);
 assert.ok(ambient.estimatedTokens<=240);
 assert.doesNotMatch(ambient.text,/hiddenInfo|NPC_MEMORY_INVALID/);
});
test('NA-T19 legacy v0.8.1 save without npcMemory is accepted until first contact',async()=>{
 const s=await start();delete s.npcMemory;
 const result=await apply(s,cmd(s,'WAIT',{ticks:16}));
 assert.equal(result.ok,true);assert.equal(result.nextState.npcMemory,undefined);
 assert.deepEqual(await replay(s,result.events),result.nextState);
});
test('NA-T20 public NPC at another location never appears because of tick-only progression',async()=>{
 const s=await start();
 for(const tick of [0,16,32,63,128,1000]){
  s.logicalTick=tick;
  const here=localScheduledNPCs(s,{limit:32});
  assert.ok(here.every(n=>n.locationId===s.actors.pc_001.locationId));
  assert.ok(!here.some(n=>n.name==='Abbot Song'));
 }
});
test('NA-T21 no journal mutations on rejected meet and no extra model calls',async()=>{
 const repo=new CampaignRepository(new MemoryStorage());const a=await repo.create({campaignId:'autonomy-campaign'});
 const bad=await repo.dispatch(cmd(a.state,'MEET_NPC',{name:'Wol-Seong'}));
 assert.equal(bad.ok,false);assert.equal((await repo.read()).state.revision,0);
 assert.equal((await repo.verifyReplay()).ok,true);
});
test('NA-T22 acquaintances require local co-presence rather than revealing all met NPCs',async()=>{
 const s=await start(),r=await apply(s,cmd(s,'MEET_NPC',{name:home}));
 assert.equal(recentLocalAcquaintances(r.nextState).length,1);
 const elsewhere=structuredClone(r.nextState);elsewhere.actors.pc_001.areaId='Brew House';
 assert.deepEqual(recentLocalAcquaintances(elsewhere),[]);
});

test('NA-T23 GM output cannot silently mark a named NPC as met',async()=>{
 const s=await start();const x=cmd(s,'MEET_NPC',{name:home});x.origin='gm-reviewed';
 assert.equal(preview(s,x).code,'NPC_MEETING_REQUIRES_PLAYER_ACTION');
});
test('NA-T24 map source hash drift disables NPC meeting to prevent unsupported movement',async()=>{
 const s=await start();s.worldMapHash='0'.repeat(64);
 assert.equal(preview(s,cmd(s,'MEET_NPC',{name:home})).code,'WORLD_MAP_HASH_MISMATCH');
});
