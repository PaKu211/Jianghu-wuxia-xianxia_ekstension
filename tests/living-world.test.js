import {test} from 'node:test';
import assert from 'node:assert/strict';
import {initialState} from '../src/core/rulesets.js';
import {apply,replay} from '../src/core/kernel.js';
import {CampaignRepository,MemoryStorage} from '../src/core/repository.js';
import {AUTHORED_PRESENCE} from '../src/world/living-index.js';
import {PULSE_INTERVAL,PULSE_HISTORY,emptyWorldPulse,advanceWorldPulse,localWorldPulse,validateWorldPulse,formatWorldPulse,LIVING_INDEX_SHA256} from '../src/world/living-world.js';
const command=(s,ticks=1,id='pulse-test')=>({commandId:id,campaignId:s.campaignId,branchId:s.branchId,expectedRevision:s.revision,actorId:'pc_001',origin:'manual-ui',kind:'WAIT',payload:{ticks}});
const initial=()=>initialState({campaignId:'world-pulse-campaign',startingLocationId:'Amber Brew Village'});
test('LW-T01 source index uses only public author NPC/known regions, no hiddenInfo',()=>{
 assert.equal(AUTHORED_PRESENCE.npcs.length,343);
 assert.equal(AUTHORED_PRESENCE.factionPresence.length,33);
 assert.match(LIVING_INDEX_SHA256,/^[0-9a-f]{64}$/);
 assert.ok(!JSON.stringify(AUTHORED_PRESENCE).includes('hiddenInfo'));
});
test('LW-T02 default pulse empty, clock bounded and pinned',async()=>{
 const s=await initial();assert.deepEqual(s.worldPulse,emptyWorldPulse());
 const r=await apply(s,command(s,7));assert.equal(r.ok,true);
 assert.equal(r.nextState.worldPulse.entries.length,0);assert.equal(r.nextState.worldPulse.lastPulseTick,0);
});
test('LW-T03 first authored pulse occurs exactly tick 8, safe local name',async()=>{
 const s=await initial();const r=await apply(s,command(s,8));assert.equal(r.ok,true);
 assert.equal(r.nextState.worldPulse.lastPulseTick,8);
 assert.equal(r.nextState.worldPulse.entries.length,1);
 const [pulse]=r.nextState.worldPulse.entries;
 assert.equal(pulse.tick,8);assert.equal(pulse.kind,'NPC_PRESENCE');
 assert.ok(['Brew Sister Yoon','Ferry Captain Yoon'].includes(pulse.name));
 assert.match(formatWorldPulse(pulse),/Local presence/);
 assert.deepEqual(await replay(s,r.events),r.nextState);
});
test('LW-T04 long wait catches up with bounded public-only history',async()=>{
 const s=await initial();const r=await apply(s,command(s,1000));assert.equal(r.ok,true);
 assert.equal(r.nextState.worldPulse.entries.length,PULSE_HISTORY);
 assert.equal(r.nextState.worldPulse.lastPulseTick,1000);
 assert.equal(r.nextState.worldPulse.entries[0].tick,1000);
 for(const e of r.nextState.worldPulse.entries)assert.ok(e.tick%PULSE_INTERVAL===0);
});
test('LW-T05 identical state, seed, branch and action reproduce same world pulse',async()=>{
 const a=await initial(),b=await initial();const first=await apply(a,command(a,48));const second=await apply(b,command(b,48));
 assert.deepEqual(first.nextState.worldPulse,second.nextState.worldPulse);
 assert.deepEqual(first.receipt,second.receipt);
});
test('LW-T06 no wallclock/fetch/model call during pulse',async()=>{
 const s=await initial(),before=globalThis.fetch;
 globalThis.fetch=()=>{throw new Error('FETCH_FORBIDDEN')};
 try {const r=await apply(s,command(s,8));assert.equal(r.ok,true);}finally {globalThis.fetch=before;}
});
test('LW-T07 no world events on invalid command or invalid state mutation',async()=>{
 const s=await initial();const r=await apply(s,command(s,2000));assert.equal(r.ok,false);
 assert.equal(r.code,'INVALID_INTEGER');assert.deepEqual(s.worldPulse,emptyWorldPulse());
});
test('LW-T08 other location pulses do not leak to local viewer',async()=>{
 const s=await initial();const other=structuredClone(s);
 other.worldPulse=advanceWorldPulse(s,{...s,logicalTick:8});
 other.actors.pc_001.locationId='Spirit Herb Market';
 assert.equal(localWorldPulse(other).length,0);
});
test('LW-T09 invalid imported pulse names and forged fields rejected',async()=>{
 const s=await initial(),r=await apply(s,command(s,8));const forged=structuredClone(r.nextState);
 forged.worldPulse.entries[0].name='Secret Unauthored God';
 assert.throws(()=>validateWorldPulse(forged.worldPulse),/WORLD_PULSE_INVALID/);
 forged.worldPulse.entries[0].name=r.nextState.worldPulse.entries[0].name;
 forged.worldPulse.entries[0].hiddenInfo='Never leak';
 assert.throws(()=>validateWorldPulse(forged.worldPulse),/WORLD_PULSE_INVALID/);
});
test('LW-T10 source mismatch fails closed before a commit',async()=>{
 const s=await initial();s.worldPulse.indexHash='a'.repeat(64);
 const r=await apply(s,command(s,8));
 assert.equal(r.ok,false);assert.equal(r.code,'WORLD_INDEX_HASH_MISMATCH');
});
test('LW-T11 legacy v0.6 state without pulse upgrades on next commit',async()=>{
 const s=await initial();delete s.worldPulse;
 const r=await apply(s,command(s,8));assert.equal(r.ok,true);
 assert.equal(r.nextState.worldPulse.entries.length,1);
 assert.deepEqual(await replay(s,r.events),r.nextState);
});
test('LW-T12 repository export/import/replay preserves authored pulse',async()=>{
 const a=new CampaignRepository(new MemoryStorage());const created=await a.create({campaignId:'world-pulse-campaign',startingLocationId:'Amber Brew Village'});
 const result=await a.dispatch(command(created.state,17));assert.equal(result.ok,true);
 assert.equal((await a.verifyReplay()).ok,true);
 const wrapped=await a.exportBundle();const b=new CampaignRepository(new MemoryStorage());
 const restored=await b.importBundle(wrapped);assert.deepEqual(restored.state.worldPulse,(await a.read()).state.worldPulse);
 assert.equal((await b.verifyReplay()).ok,true);
});
test('LW-T13 branch fork preserves history until independent future',async()=>{
 const repo=new CampaignRepository(new MemoryStorage());const created=await repo.create({campaignId:'world-pulse-campaign'});
 await repo.dispatch(command(created.state,16));const source=await repo.read();
 const fork=await repo.fork({fromRevision:1,newBranchId:'world-fork'});
 assert.deepEqual(fork.state.worldPulse,source.state.worldPulse);
 const result=await repo.dispatch(command(fork.state,8,'fork-step'));
 assert.equal(result.ok,true);assert.equal((await repo.read()).state.logicalTick,16);
 assert.equal((await repo.read('world-fork')).state.logicalTick,24);
 assert.equal((await repo.verifyReplay('world-fork')).ok,true);
});
test('LW-T14 invalid future tick and duplicated records rejected',async()=>{
 const s=await initial();const r=await apply(s,command(s,8));
 const forged=structuredClone(r.nextState.worldPulse);forged.entries.push(forged.entries[0]);
 assert.throws(()=>validateWorldPulse(forged),/WORLD_PULSE_INVALID/);
 forged.entries.pop();forged.lastPulseTick=0;
 assert.throws(()=>validateWorldPulse(forged),/WORLD_PULSE_INVALID/);
});
test('LW-T15 string summary uses no world-private hidden data',async()=>{
 const s=await initial();const r=await apply(s,command(s,8));
 for(const event of localWorldPulse(r.nextState)){
  const t=formatWorldPulse(event);assert.ok(t.length<200);assert.doesNotMatch(t,/hiddenInfo|private|secret/i);
 }
});
