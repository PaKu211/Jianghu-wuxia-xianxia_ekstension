import test from 'node:test';
import assert from 'node:assert/strict';
import {CampaignRepository,MemoryStorage} from '../src/core/repository.js';
import {apply,replay} from '../src/core/kernel.js';
import {clone,hashObject} from '../src/core/crypto.js';
import {readyRepository,dispatch,command,hitId} from './fixtures/ability-v1.mjs';

test('ACINT-01 real learned cast, deterministic replay, save V1/V2 and pre-enable fork',async()=>{
 const {repo,state,beforeEnable}=await readyRepository();
 assert.equal(state.sourceSystems.learnedAbilities.includes('Binding Chain Snare'),true);
 const cast=await dispatch(repo,'ABILITY_EXECUTE',{name:'Binding Chain Snare',targetId:'npc_001'},{commandId:await hitId(state)});
 assert.equal(cast.nextState.abilityEffects.active.bind.targetId,'npc_001');
 assert.equal(cast.nextState.actors.pc_001.qi,state.actors.pc_001.qi-20);
 assert.deepEqual(await replay(state,cast.events),cast.nextState);
 assert.equal((await repo.verifyReplay()).stateHash,cast.stateHash);
 for(const format of ['v1','v2']){
  const restored=new CampaignRepository(new MemoryStorage());
  const imported=await restored.importBundle(await repo.exportBundle('branch-main',{format}));assert.equal(imported.stateHash,cast.stateHash);
  assert.equal((await restored.verifyReplay()).stateHash,cast.stateHash);
  const next=await dispatch(restored,'WAIT',{ticks:3});assert.deepEqual(next.nextState.abilityEffects.active,{});
 }
 const fork=await repo.fork({fromRevision:beforeEnable,newBranchId:'pre-ability-components'});
 assert.equal(fork.state.abilityEffects,undefined);assert.equal((await repo.read()).stateHash,cast.stateHash);
});

test('ACINT-02 action deduplication, cooldown denial, wrong provenance leave repository unchanged',async()=>{
 const {repo,state}=await readyRepository(),c={...command(state,'ABILITY_EXECUTE',{name:'Binding Chain Snare',targetId:'npc_001'}),commandId:await hitId(state)};
 const first=await repo.dispatch(c);assert.equal(first.ok,true,first.code);const after=await repo.read();
 const duplicate=await repo.dispatch(c);assert.equal(duplicate.ok,true);assert.equal(duplicate.duplicate,true);assert.equal(duplicate.revision,first.revision);assert.equal((await repo.read()).stateHash,after.stateHash);
 const cooldown=await repo.dispatch(command(after.state,'ABILITY_EXECUTE',{name:'Binding Chain Snare',targetId:'npc_001'}));assert.equal(cooldown.ok,false);assert.equal(cooldown.code,'ABILITY_COOLDOWN');
 const forged=await repo.dispatch({...command(after.state,'ABILITY_EXECUTE',{name:'Defensive Qi Circulation'}),origin:'gm-reviewed',gmSchema:2});assert.equal(forged.ok,false);assert.equal((await repo.read()).stateHash,after.stateHash);
});

test('ACINT-03 reviewed V3 reaches the same reducer and payload-patch forgery fails semantic replay',async()=>{
 const {state}=await readyRepository(),c={...command(state,'ABILITY_EXECUTE',{name:'Defensive Qi Circulation'}),origin:'gm-reviewed',gmSchema:3};
 const out=await apply(state,c);assert.equal(out.ok,true,out.code);assert.ok(out.nextState.abilityEffects.active.resistance);
 assert.deepEqual(await replay(state,out.events),out.nextState);
 const forged=clone(out.events[0]);
 forged.payload.changes.push({op:'set',path:['wallets','pc_001','spirit_stones'],value:999999});
 delete forged.eventHash;forged.eventHash=await hashObject(forged);
 await assert.rejects(replay(state,[forged]));
});

test('ACINT-04 resource shortage and extra payload fields never commit a journal record',async()=>{
 const {repo}=await readyRepository();let state=(await repo.read()).state;
 // Drain legal Qi through repeated source casts, separated by actual cooldown ticks.
 for(let i=0;(await repo.read()).state.actors.pc_001.qi>=20;i++){assert.ok(i<10);await dispatch(repo,'ABILITY_EXECUTE',{name:'Binding Chain Snare',targetId:'npc_001'});await dispatch(repo,'WAIT',{ticks:3});}
 state=(await repo.read()).state;const before=await hashObject(state);
 const out=await repo.dispatch(command(state,'ABILITY_EXECUTE',{name:'Binding Chain Snare',targetId:'npc_001'}));assert.equal(out.ok,false);assert.equal(out.code,'ABILITY_REQUIREMENT_UNMET');assert.equal((await repo.read()).stateHash,before);
 const malformed=await repo.dispatch(command(state,'ABILITY_EXECUTE',{name:'Defensive Qi Circulation',amount:999}));assert.equal(malformed.ok,false);assert.equal(malformed.code,'ABILITY_PAYLOAD_INVALID');assert.equal((await repo.read()).stateHash,before);
});
