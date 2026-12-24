import test from 'node:test';
import assert from 'node:assert/strict';
import {CampaignRepository,MemoryStorage} from '../src/core/repository.js';
import {apply,replay} from '../src/core/kernel.js';
import {clone,hashObject} from '../src/core/crypto.js';
import {sourceCharacterProgress} from '../src/source-systems/canonical-source.js';
import {ABILITY_EFFECTS_POLICY,ABILITY_EFFECTS_POLICY_V2,ABILITY_EFFECTS_POLICY_V3,ABILITY_EFFECTS_POLICY_V4,ABILITY_EFFECTS_POLICY_V5,ABILITY_EFFECTS_POLICY_V6,ABILITY_EFFECTS_POLICY_V7,ABILITY_EFFECTS_POLICY_V8,ABILITY_EFFECTS_POLICY_V9,ABILITY_EFFECTS_POLICY_V10,ABILITY_EFFECTS_POLICY_V11,ABILITY_EFFECTS_POLICY_V12,ABILITY_EFFECTS_POLICY_V13,ABILITY_EFFECTS_POLICY_V14,ABILITY_EFFECTS_POLICY_V15,ABILITY_EFFECTS_POLICY_V16,ABILITY_EFFECTS_POLICY_V17,ABILITY_EFFECTS_POLICY_V18,ABILITY_EFFECTS_POLICY_V19,ABILITY_EFFECTS_POLICY_V20,ABILITY_EFFECTS_POLICY_V21,ABILITY_EFFECTS_POLICY_V22,ABILITY_EFFECTS_POLICY_V23,ABILITY_EFFECTS_POLICY_V24,ABILITY_EFFECTS_POLICY_V25,ABILITY_EFFECTS_POLICY_V26,ABILITY_EFFECTS_POLICY_V27,ABILITY_EFFECTS_POLICY_V28,ABILITY_EFFECTS_POLICY_V29,ABILITY_EFFECTS_POLICY_V30,ABILITY_EFFECTS_POLICY_V31,ABILITY_EFFECTS_POLICY_V32,ABILITY_EFFECTS_POLICY_V33,ABILITY_EFFECTS_POLICY_V34,ABILITY_EFFECTS_POLICY_V35,ABILITY_EFFECTS_POLICY_V36,ABILITY_EFFECTS_POLICY_V37,ABILITY_EFFECTS_POLICY_V38,ABILITY_EFFECTS_POLICY_V39,ABILITY_EFFECTS_POLICY_V40,ABILITY_EFFECTS_POLICY_V41,ABILITY_EFFECTS_POLICY_V42,ABILITY_EFFECTS_POLICY_V43,ABILITY_EFFECTS_POLICY_V44,ABILITY_EFFECTS_POLICY_V45} from '../src/source-systems/ability-catalog.js';
import {ABILITY_EFFECTS_POLICY_V46} from '../src/source-systems/ability-catalog.js';
import {ABILITY_EFFECTS_POLICY_V47} from '../src/source-systems/ability-catalog.js';
import {ABILITY_EFFECTS_POLICY_V48} from '../src/source-systems/ability-catalog.js';
import {ABILITY_EFFECTS_POLICY_V49,ABILITY_EFFECTS_POLICY_V50} from '../src/source-systems/ability-catalog.js';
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

test('ACINT-05 explicit policy upgrade preserves v1 replay and journals bounded Qi recovery',async()=>{
 const {repo,state}=await readyRepository();
 assert.equal(state.abilityEffects.policy,ABILITY_EFFECTS_POLICY);
 const oldCast=await dispatch(repo,'ABILITY_EXECUTE',{name:'Binding Chain Snare',targetId:'npc_001'});
 assert.deepEqual(await replay(state,oldCast.events),oldCast.nextState);
 const upgrade=await dispatch(repo,'ABILITY_EFFECTS_UPGRADE',{policy:ABILITY_EFFECTS_POLICY_V2});
 assert.equal(upgrade.nextState.abilityEffects.policy,ABILITY_EFFECTS_POLICY_V2);
 assert.equal(upgrade.nextState.logicalTick,oldCast.nextState.logicalTick,'policy upgrade does not advance gameplay time');
 assert.deepEqual(await replay(oldCast.nextState,upgrade.events),upgrade.nextState);
 const qiBefore=upgrade.nextState.actors.pc_001.qi;
 const heal=await dispatch(repo,'ABILITY_EXECUTE',{name:'Qi Pulse Heal',targetId:'pc_001'});
 assert.equal(heal.nextState.actors.pc_001.qi,qiBefore-15,'source cost 20 is offset by a bounded 5 Qi self-refill');
 assert.deepEqual(await replay(upgrade.nextState,heal.events),heal.nextState);
 assert.equal((await repo.verifyReplay()).stateHash,heal.stateHash);
 for(const format of ['v1','v2']){
  const restored=new CampaignRepository(new MemoryStorage());
  const imported=await restored.importBundle(await repo.exportBundle('branch-main',{format}));
  assert.equal(imported.stateHash,heal.stateHash);
  assert.equal((await restored.verifyReplay()).stateHash,heal.stateHash);
  }
 });

test('ACINT-06 v2-to-v3 policy upgrade is journaled, no-time, replayable, and save-stable',async()=>{
  const direct=await readyRepository();
  const directUpgrade=await dispatch(direct.repo,'ABILITY_EFFECTS_UPGRADE',{policy:ABILITY_EFFECTS_POLICY_V3});
  assert.equal(directUpgrade.nextState.abilityEffects.policy,ABILITY_EFFECTS_POLICY_V3);
  assert.equal(directUpgrade.nextState.logicalTick,direct.state.logicalTick);
  assert.deepEqual(await replay(direct.state,directUpgrade.events),directUpgrade.nextState);
  assert.equal((await direct.repo.verifyReplay()).stateHash,directUpgrade.stateHash);

  const {repo,state}=await readyRepository();
  const oldCast=await dispatch(repo,'ABILITY_EXECUTE',{name:'Binding Chain Snare',targetId:'npc_001'});
  const v2=await dispatch(repo,'ABILITY_EFFECTS_UPGRADE',{policy:ABILITY_EFFECTS_POLICY_V2});
  const beforeV3=v2.nextState;
  const v3=await dispatch(repo,'ABILITY_EFFECTS_UPGRADE',{policy:ABILITY_EFFECTS_POLICY_V3});
  assert.equal(beforeV3.abilityEffects.policy,ABILITY_EFFECTS_POLICY_V2);
  assert.equal(v3.nextState.abilityEffects.policy,ABILITY_EFFECTS_POLICY_V3);
  assert.equal(v3.nextState.logicalTick,beforeV3.logicalTick);
  assert.deepEqual(await replay(state,[...oldCast.events,...v2.events,...v3.events]),v3.nextState);
  const qiBefore=v3.nextState.actors.pc_001.qi;
  const heal=await dispatch(repo,'ABILITY_EXECUTE',{name:'Qi Pulse Heal',targetId:'pc_001'});
  assert.equal(heal.nextState.actors.pc_001.qi,qiBefore-15);
  assert.deepEqual(await replay(v3.nextState,heal.events),heal.nextState);
  assert.equal((await repo.verifyReplay()).stateHash,heal.stateHash);
  for(const format of ['v1','v2']){
   const restored=new CampaignRepository(new MemoryStorage());
   await restored.importBundle(await repo.exportBundle('branch-main',{format}));
   assert.equal((await restored.read()).stateHash,heal.stateHash);
   assert.equal((await restored.verifyReplay()).stateHash,heal.stateHash);
  }
 });

test('ACINT-07 direct v1 and cumulative v1-v27 upgrades to v28 preserve replay and save behavior',async()=>{
   const direct=await readyRepository();
   const directUpgrade=await dispatch(direct.repo,'ABILITY_EFFECTS_UPGRADE',{policy:ABILITY_EFFECTS_POLICY_V28});
   assert.equal(directUpgrade.nextState.abilityEffects.policy,ABILITY_EFFECTS_POLICY_V28);
  assert.equal(directUpgrade.nextState.logicalTick,direct.state.logicalTick);
  assert.deepEqual(await replay(direct.state,directUpgrade.events),directUpgrade.nextState);
  assert.equal((await direct.repo.verifyReplay()).stateHash,directUpgrade.stateHash);

  const {repo,state}=await readyRepository();
  const oldCast=await dispatch(repo,'ABILITY_EXECUTE',{name:'Binding Chain Snare',targetId:'npc_001'});
  const v2=await dispatch(repo,'ABILITY_EFFECTS_UPGRADE',{policy:ABILITY_EFFECTS_POLICY_V2});
  const v3=await dispatch(repo,'ABILITY_EFFECTS_UPGRADE',{policy:ABILITY_EFFECTS_POLICY_V3});
  const v4=await dispatch(repo,'ABILITY_EFFECTS_UPGRADE',{policy:ABILITY_EFFECTS_POLICY_V4});
  const v5=await dispatch(repo,'ABILITY_EFFECTS_UPGRADE',{policy:ABILITY_EFFECTS_POLICY_V5});
  const v6=await dispatch(repo,'ABILITY_EFFECTS_UPGRADE',{policy:ABILITY_EFFECTS_POLICY_V6});
   const v7=await dispatch(repo,'ABILITY_EFFECTS_UPGRADE',{policy:ABILITY_EFFECTS_POLICY_V7});
   const v8=await dispatch(repo,'ABILITY_EFFECTS_UPGRADE',{policy:ABILITY_EFFECTS_POLICY_V8});
   const v9=await dispatch(repo,'ABILITY_EFFECTS_UPGRADE',{policy:ABILITY_EFFECTS_POLICY_V9});
    const v10=await dispatch(repo,'ABILITY_EFFECTS_UPGRADE',{policy:ABILITY_EFFECTS_POLICY_V10});
    const v11=await dispatch(repo,'ABILITY_EFFECTS_UPGRADE',{policy:ABILITY_EFFECTS_POLICY_V11});
    const v12=await dispatch(repo,'ABILITY_EFFECTS_UPGRADE',{policy:ABILITY_EFFECTS_POLICY_V12});
    const v13=await dispatch(repo,'ABILITY_EFFECTS_UPGRADE',{policy:ABILITY_EFFECTS_POLICY_V13});
    const v14=await dispatch(repo,'ABILITY_EFFECTS_UPGRADE',{policy:ABILITY_EFFECTS_POLICY_V14});
     const v15=await dispatch(repo,'ABILITY_EFFECTS_UPGRADE',{policy:ABILITY_EFFECTS_POLICY_V15});
     const v16=await dispatch(repo,'ABILITY_EFFECTS_UPGRADE',{policy:ABILITY_EFFECTS_POLICY_V16});
     const v17=await dispatch(repo,'ABILITY_EFFECTS_UPGRADE',{policy:ABILITY_EFFECTS_POLICY_V17});
     const v18=await dispatch(repo,'ABILITY_EFFECTS_UPGRADE',{policy:ABILITY_EFFECTS_POLICY_V18});
     const v19=await dispatch(repo,'ABILITY_EFFECTS_UPGRADE',{policy:ABILITY_EFFECTS_POLICY_V19});
     const v20=await dispatch(repo,'ABILITY_EFFECTS_UPGRADE',{policy:ABILITY_EFFECTS_POLICY_V20});
     const v21=await dispatch(repo,'ABILITY_EFFECTS_UPGRADE',{policy:ABILITY_EFFECTS_POLICY_V21});
       const v22=await dispatch(repo,'ABILITY_EFFECTS_UPGRADE',{policy:ABILITY_EFFECTS_POLICY_V22});
        const v23=await dispatch(repo,'ABILITY_EFFECTS_UPGRADE',{policy:ABILITY_EFFECTS_POLICY_V23});
        const v24=await dispatch(repo,'ABILITY_EFFECTS_UPGRADE',{policy:ABILITY_EFFECTS_POLICY_V24});
         const v25=await dispatch(repo,'ABILITY_EFFECTS_UPGRADE',{policy:ABILITY_EFFECTS_POLICY_V25});
         assert.equal(v25.nextState.abilityEffects.policy,ABILITY_EFFECTS_POLICY_V25);
         assert.equal(v25.nextState.logicalTick,v24.nextState.logicalTick);
         const v26=await dispatch(repo,'ABILITY_EFFECTS_UPGRADE',{policy:ABILITY_EFFECTS_POLICY_V26});
         assert.equal(v26.nextState.abilityEffects.policy,ABILITY_EFFECTS_POLICY_V26);
         assert.equal(v26.nextState.logicalTick,v25.nextState.logicalTick);
         const v27=await dispatch(repo,'ABILITY_EFFECTS_UPGRADE',{policy:ABILITY_EFFECTS_POLICY_V27});
         assert.equal(v27.nextState.abilityEffects.policy,ABILITY_EFFECTS_POLICY_V27);
         assert.equal(v27.nextState.logicalTick,v26.nextState.logicalTick);
         const v28=await dispatch(repo,'ABILITY_EFFECTS_UPGRADE',{policy:ABILITY_EFFECTS_POLICY_V28});
         assert.equal(v28.nextState.abilityEffects.policy,ABILITY_EFFECTS_POLICY_V28);
         assert.equal(v28.nextState.logicalTick,v27.nextState.logicalTick);
         assert.deepEqual(await replay(state,[...oldCast.events,...v2.events,...v3.events,...v4.events,...v5.events,...v6.events,...v7.events,...v8.events,...v9.events,...v10.events,...v11.events,...v12.events,...v13.events,...v14.events,...v15.events,...v16.events,...v17.events,...v18.events,...v19.events,...v20.events,...v21.events,...v22.events,...v23.events,...v24.events,...v25.events,...v26.events,...v27.events,...v28.events]),v28.nextState);
         const qiBefore=v28.nextState.actors.pc_001.qi;
   const heal=await dispatch(repo,'ABILITY_EXECUTE',{name:'Qi Pulse Heal',targetId:'pc_001'});
   assert.equal(heal.nextState.actors.pc_001.qi,qiBefore-15);
         assert.deepEqual(await replay(state,[...oldCast.events,...v2.events,...v3.events,...v4.events,...v5.events,...v6.events,...v7.events,...v8.events,...v9.events,...v10.events,...v11.events,...v12.events,...v13.events,...v14.events,...v15.events,...v16.events,...v17.events,...v18.events,...v19.events,...v20.events,...v21.events,...v22.events,...v23.events,...v24.events,...v25.events,...v26.events,...v27.events,...v28.events,...heal.events]),heal.nextState);
   assert.equal((await repo.verifyReplay()).stateHash,heal.stateHash);
   for(const format of ['v1','v2']){
    const restored=new CampaignRepository(new MemoryStorage());
    await restored.importBundle(await repo.exportBundle('branch-main',{format}));
    assert.equal((await restored.read()).stateHash,heal.stateHash);
    assert.equal((await restored.verifyReplay()).stateHash,heal.stateHash);
   }
  });

test('ACINT-08 direct v1 and v28-to-v29 upgrades are journaled, replayable and save-stable',async()=>{
 const policy=ABILITY_EFFECTS_POLICY_V29;
 const direct=await readyRepository();
 const directUpgrade=await dispatch(direct.repo,'ABILITY_EFFECTS_UPGRADE',{policy});
 assert.equal(directUpgrade.nextState.abilityEffects.policy,policy);
 assert.equal(directUpgrade.nextState.logicalTick,direct.state.logicalTick);
 assert.deepEqual(await replay(direct.state,directUpgrade.events),directUpgrade.nextState);
 assert.equal((await direct.repo.verifyReplay()).stateHash,directUpgrade.stateHash);
 for(const format of ['v1','v2']){
  const restored=new CampaignRepository(new MemoryStorage());
  await restored.importBundle(await direct.repo.exportBundle('branch-main',{format}));
  assert.equal((await restored.read()).stateHash,directUpgrade.stateHash);
  assert.equal((await restored.verifyReplay()).stateHash,directUpgrade.stateHash);
 }

 const cumulative=await readyRepository();
 const v28=await dispatch(cumulative.repo,'ABILITY_EFFECTS_UPGRADE',{policy:ABILITY_EFFECTS_POLICY_V28});
 const v29=await dispatch(cumulative.repo,'ABILITY_EFFECTS_UPGRADE',{policy});
 assert.equal(v28.nextState.logicalTick,cumulative.state.logicalTick);
 assert.equal(v29.nextState.abilityEffects.policy,policy);
 assert.equal(v29.nextState.logicalTick,v28.nextState.logicalTick);
 assert.deepEqual(await replay(cumulative.state,[...v28.events,...v29.events]),v29.nextState);
 assert.equal((await cumulative.repo.verifyReplay()).stateHash,v29.stateHash);
 });

test('ACINT-09 direct v1 and v29-to-v30 upgrades are journaled, replayable and save-stable',async()=>{
 const policy=ABILITY_EFFECTS_POLICY_V30;
 const direct=await readyRepository();
 const directUpgrade=await dispatch(direct.repo,'ABILITY_EFFECTS_UPGRADE',{policy});
 assert.equal(directUpgrade.nextState.abilityEffects.policy,policy);
 assert.equal(directUpgrade.nextState.logicalTick,direct.state.logicalTick);
 assert.deepEqual(await replay(direct.state,directUpgrade.events),directUpgrade.nextState);
 assert.equal((await direct.repo.verifyReplay()).stateHash,directUpgrade.stateHash);
 for(const format of ['v1','v2']){
  const restored=new CampaignRepository(new MemoryStorage());
  await restored.importBundle(await direct.repo.exportBundle('branch-main',{format}));
  assert.equal((await restored.read()).stateHash,directUpgrade.stateHash);
  assert.equal((await restored.verifyReplay()).stateHash,directUpgrade.stateHash);
 }

 const cumulative=await readyRepository();
 const v29=await dispatch(cumulative.repo,'ABILITY_EFFECTS_UPGRADE',{policy:ABILITY_EFFECTS_POLICY_V29});
 const v30=await dispatch(cumulative.repo,'ABILITY_EFFECTS_UPGRADE',{policy});
 assert.equal(v29.nextState.logicalTick,cumulative.state.logicalTick);
 assert.equal(v30.nextState.abilityEffects.policy,policy);
 assert.equal(v30.nextState.logicalTick,v29.nextState.logicalTick);
 assert.deepEqual(await replay(cumulative.state,[...v29.events,...v30.events]),v30.nextState);
 assert.equal((await cumulative.repo.verifyReplay()).stateHash,v30.stateHash);
});

test('ACINT-10 direct v1 and v30-to-v31 upgrades are journaled, replayable and save-stable',async()=>{
 const policy=ABILITY_EFFECTS_POLICY_V31;
 const direct=await readyRepository();
 const directUpgrade=await dispatch(direct.repo,'ABILITY_EFFECTS_UPGRADE',{policy});
 assert.equal(directUpgrade.nextState.abilityEffects.policy,policy);
 assert.equal(directUpgrade.nextState.logicalTick,direct.state.logicalTick);
 assert.deepEqual(await replay(direct.state,directUpgrade.events),directUpgrade.nextState);
 assert.equal((await direct.repo.verifyReplay()).stateHash,directUpgrade.stateHash);
 for(const format of ['v1','v2']){
  const restored=new CampaignRepository(new MemoryStorage());
  await restored.importBundle(await direct.repo.exportBundle('branch-main',{format}));
  assert.equal((await restored.read()).stateHash,directUpgrade.stateHash);
  assert.equal((await restored.verifyReplay()).stateHash,directUpgrade.stateHash);
 }

 const cumulative=await readyRepository();
 const v30=await dispatch(cumulative.repo,'ABILITY_EFFECTS_UPGRADE',{policy:ABILITY_EFFECTS_POLICY_V30});
 const v31=await dispatch(cumulative.repo,'ABILITY_EFFECTS_UPGRADE',{policy});
 assert.equal(v30.nextState.logicalTick,cumulative.state.logicalTick);
 assert.equal(v31.nextState.abilityEffects.policy,policy);
 assert.equal(v31.nextState.logicalTick,v30.nextState.logicalTick);
 assert.deepEqual(await replay(cumulative.state,[...v30.events,...v31.events]),v31.nextState);
 assert.equal((await cumulative.repo.verifyReplay()).stateHash,v31.stateHash);
});

test('ACINT-11 direct v1 and v31-to-v32 upgrades are journaled, replayable and save-stable',async()=>{
 const policy=ABILITY_EFFECTS_POLICY_V32;
 const direct=await readyRepository();
 const directUpgrade=await dispatch(direct.repo,'ABILITY_EFFECTS_UPGRADE',{policy});
 assert.equal(directUpgrade.nextState.abilityEffects.policy,policy);
 assert.equal(directUpgrade.nextState.logicalTick,direct.state.logicalTick);
 assert.deepEqual(await replay(direct.state,directUpgrade.events),directUpgrade.nextState);
 assert.equal((await direct.repo.verifyReplay()).stateHash,directUpgrade.stateHash);
 for(const format of ['v1','v2']){
  const restored=new CampaignRepository(new MemoryStorage());
  await restored.importBundle(await direct.repo.exportBundle('branch-main',{format}));
  assert.equal((await restored.read()).stateHash,directUpgrade.stateHash);
  assert.equal((await restored.verifyReplay()).stateHash,directUpgrade.stateHash);
 }

 const cumulative=await readyRepository();
 const v31=await dispatch(cumulative.repo,'ABILITY_EFFECTS_UPGRADE',{policy:ABILITY_EFFECTS_POLICY_V31});
 const v32=await dispatch(cumulative.repo,'ABILITY_EFFECTS_UPGRADE',{policy});
 assert.equal(v31.nextState.logicalTick,cumulative.state.logicalTick);
 assert.equal(v32.nextState.abilityEffects.policy,policy);
 assert.equal(v32.nextState.logicalTick,v31.nextState.logicalTick);
 assert.deepEqual(await replay(cumulative.state,[...v31.events,...v32.events]),v32.nextState);
 assert.equal((await cumulative.repo.verifyReplay()).stateHash,v32.stateHash);
});

test('ACINT-12 direct v1 and v32-to-v33 upgrades are journaled, replayable and save-stable',async()=>{
 const policy=ABILITY_EFFECTS_POLICY_V33;
 const direct=await readyRepository();
 const directUpgrade=await dispatch(direct.repo,'ABILITY_EFFECTS_UPGRADE',{policy});
 assert.equal(directUpgrade.nextState.abilityEffects.policy,policy);
 assert.equal(directUpgrade.nextState.logicalTick,direct.state.logicalTick);
 assert.deepEqual(await replay(direct.state,directUpgrade.events),directUpgrade.nextState);
 assert.equal((await direct.repo.verifyReplay()).stateHash,directUpgrade.stateHash);
 for(const format of ['v1','v2']){
  const restored=new CampaignRepository(new MemoryStorage());
  await restored.importBundle(await direct.repo.exportBundle('branch-main',{format}));
  assert.equal((await restored.read()).stateHash,directUpgrade.stateHash);
  assert.equal((await restored.verifyReplay()).stateHash,directUpgrade.stateHash);
 }

 const cumulative=await readyRepository();
 const v32=await dispatch(cumulative.repo,'ABILITY_EFFECTS_UPGRADE',{policy:ABILITY_EFFECTS_POLICY_V32});
 const v33=await dispatch(cumulative.repo,'ABILITY_EFFECTS_UPGRADE',{policy});
 assert.equal(v32.nextState.logicalTick,cumulative.state.logicalTick);
 assert.equal(v33.nextState.abilityEffects.policy,policy);
 assert.equal(v33.nextState.logicalTick,v32.nextState.logicalTick);
 assert.deepEqual(await replay(cumulative.state,[...v32.events,...v33.events]),v33.nextState);
 assert.equal((await cumulative.repo.verifyReplay()).stateHash,v33.stateHash);
});

test('ACINT-13 direct v1 and v33-to-v34 upgrades are journaled, replayable and save-stable',async()=>{
 const policy=ABILITY_EFFECTS_POLICY_V34;
 const direct=await readyRepository();
 const directUpgrade=await dispatch(direct.repo,'ABILITY_EFFECTS_UPGRADE',{policy});
 assert.equal(directUpgrade.nextState.abilityEffects.policy,policy);
 assert.equal(directUpgrade.nextState.logicalTick,direct.state.logicalTick);
 assert.deepEqual(await replay(direct.state,directUpgrade.events),directUpgrade.nextState);
 assert.equal((await direct.repo.verifyReplay()).stateHash,directUpgrade.stateHash);
 for(const format of ['v1','v2']){
  const restored=new CampaignRepository(new MemoryStorage());
  await restored.importBundle(await direct.repo.exportBundle('branch-main',{format}));
  assert.equal((await restored.read()).stateHash,directUpgrade.stateHash);
  assert.equal((await restored.verifyReplay()).stateHash,directUpgrade.stateHash);
 }

 const cumulative=await readyRepository();
 const v33=await dispatch(cumulative.repo,'ABILITY_EFFECTS_UPGRADE',{policy:ABILITY_EFFECTS_POLICY_V33});
  const v34=await dispatch(cumulative.repo,'ABILITY_EFFECTS_UPGRADE',{policy});
 assert.equal(v33.nextState.logicalTick,cumulative.state.logicalTick);
 assert.equal(v34.nextState.abilityEffects.policy,policy);
 assert.equal(v34.nextState.logicalTick,v33.nextState.logicalTick);
 assert.deepEqual(await replay(cumulative.state,[...v33.events,...v34.events]),v34.nextState);
 assert.equal((await cumulative.repo.verifyReplay()).stateHash,v34.stateHash);
});

test('ACINT-14 direct v1 and v34-to-v35 upgrades are journaled, replayable and save-stable',async()=>{
 const policy=ABILITY_EFFECTS_POLICY_V35;
 const direct=await readyRepository();
 const directUpgrade=await dispatch(direct.repo,'ABILITY_EFFECTS_UPGRADE',{policy});
 assert.equal(directUpgrade.nextState.abilityEffects.policy,policy);
 assert.equal(directUpgrade.nextState.logicalTick,direct.state.logicalTick);
 assert.deepEqual(await replay(direct.state,directUpgrade.events),directUpgrade.nextState);
 assert.equal((await direct.repo.verifyReplay()).stateHash,directUpgrade.stateHash);
 for(const format of ['v1','v2']){
  const restored=new CampaignRepository(new MemoryStorage());
  await restored.importBundle(await direct.repo.exportBundle('branch-main',{format}));
  assert.equal((await restored.read()).stateHash,directUpgrade.stateHash);
  assert.equal((await restored.verifyReplay()).stateHash,directUpgrade.stateHash);
 }

 const cumulative=await readyRepository();
 const v34=await dispatch(cumulative.repo,'ABILITY_EFFECTS_UPGRADE',{policy:ABILITY_EFFECTS_POLICY_V34});
 const v35=await dispatch(cumulative.repo,'ABILITY_EFFECTS_UPGRADE',{policy});
 assert.equal(v34.nextState.logicalTick,cumulative.state.logicalTick);
 assert.equal(v35.nextState.abilityEffects.policy,policy);
 assert.equal(v35.nextState.logicalTick,v34.nextState.logicalTick);
 assert.deepEqual(await replay(cumulative.state,[...v34.events,...v35.events]),v35.nextState);
 assert.equal((await cumulative.repo.verifyReplay()).stateHash,v35.stateHash);
});

test('ACINT-15 direct v1 and v35-to-v36 upgrades are journaled, replayable and save-stable',async()=>{
 const policy=ABILITY_EFFECTS_POLICY_V36;
 const direct=await readyRepository();
 const directUpgrade=await dispatch(direct.repo,'ABILITY_EFFECTS_UPGRADE',{policy});
 assert.equal(directUpgrade.nextState.abilityEffects.policy,policy);
 assert.equal(directUpgrade.nextState.logicalTick,direct.state.logicalTick);
 assert.deepEqual(await replay(direct.state,directUpgrade.events),directUpgrade.nextState);
 assert.equal((await direct.repo.verifyReplay()).stateHash,directUpgrade.stateHash);
 for(const format of ['v1','v2']){
  const restored=new CampaignRepository(new MemoryStorage());
  await restored.importBundle(await direct.repo.exportBundle('branch-main',{format}));
  assert.equal((await restored.read()).stateHash,directUpgrade.stateHash);
  assert.equal((await restored.verifyReplay()).stateHash,directUpgrade.stateHash);
 }

 const cumulative=await readyRepository();
 const v35=await dispatch(cumulative.repo,'ABILITY_EFFECTS_UPGRADE',{policy:ABILITY_EFFECTS_POLICY_V35});
 const v36=await dispatch(cumulative.repo,'ABILITY_EFFECTS_UPGRADE',{policy});
 assert.equal(v35.nextState.logicalTick,cumulative.state.logicalTick);
 assert.equal(v36.nextState.abilityEffects.policy,policy);
 assert.equal(v36.nextState.logicalTick,v35.nextState.logicalTick);
 assert.deepEqual(await replay(cumulative.state,[...v35.events,...v36.events]),v36.nextState);
 assert.equal((await cumulative.repo.verifyReplay()).stateHash,v36.stateHash);
});

test('ACINT-16 direct v1 and v36-to-v37 upgrades are journaled, replayable and save-stable',async()=>{
 const policy=ABILITY_EFFECTS_POLICY_V37;
 const direct=await readyRepository();
 const directUpgrade=await dispatch(direct.repo,'ABILITY_EFFECTS_UPGRADE',{policy});
 assert.equal(directUpgrade.nextState.abilityEffects.policy,policy);
 assert.equal(directUpgrade.nextState.logicalTick,direct.state.logicalTick);
 assert.deepEqual(await replay(direct.state,directUpgrade.events),directUpgrade.nextState);
 assert.equal((await direct.repo.verifyReplay()).stateHash,directUpgrade.stateHash);
 for(const format of ['v1','v2']){
  const restored=new CampaignRepository(new MemoryStorage());
  await restored.importBundle(await direct.repo.exportBundle('branch-main',{format}));
  assert.equal((await restored.read()).stateHash,directUpgrade.stateHash);
  assert.equal((await restored.verifyReplay()).stateHash,directUpgrade.stateHash);
 }

 const cumulative=await readyRepository();
 const v36=await dispatch(cumulative.repo,'ABILITY_EFFECTS_UPGRADE',{policy:ABILITY_EFFECTS_POLICY_V36});
 const v37=await dispatch(cumulative.repo,'ABILITY_EFFECTS_UPGRADE',{policy});
 assert.equal(v36.nextState.logicalTick,cumulative.state.logicalTick);
 assert.equal(v37.nextState.abilityEffects.policy,policy);
 assert.equal(v37.nextState.logicalTick,v36.nextState.logicalTick);
 assert.deepEqual(await replay(cumulative.state,[...v36.events,...v37.events]),v37.nextState);
 assert.equal((await cumulative.repo.verifyReplay()).stateHash,v37.stateHash);
});

test('ACINT-17 direct v1 and v37-to-v38 upgrades are journaled, replayable and save-stable',async()=>{
 const policy=ABILITY_EFFECTS_POLICY_V38;
 const direct=await readyRepository();
 const directUpgrade=await dispatch(direct.repo,'ABILITY_EFFECTS_UPGRADE',{policy});
 assert.equal(directUpgrade.nextState.abilityEffects.policy,policy);
 assert.equal(directUpgrade.nextState.logicalTick,direct.state.logicalTick);
 assert.deepEqual(await replay(direct.state,directUpgrade.events),directUpgrade.nextState);
 assert.equal((await direct.repo.verifyReplay()).stateHash,directUpgrade.stateHash);
 for(const format of ['v1','v2']){
  const restored=new CampaignRepository(new MemoryStorage());
  await restored.importBundle(await direct.repo.exportBundle('branch-main',{format}));
  assert.equal((await restored.read()).stateHash,directUpgrade.stateHash);
  assert.equal((await restored.verifyReplay()).stateHash,directUpgrade.stateHash);
 }

 const cumulative=await readyRepository();
 const v37=await dispatch(cumulative.repo,'ABILITY_EFFECTS_UPGRADE',{policy:ABILITY_EFFECTS_POLICY_V37});
 const v38=await dispatch(cumulative.repo,'ABILITY_EFFECTS_UPGRADE',{policy});
 assert.equal(v37.nextState.logicalTick,cumulative.state.logicalTick);
 assert.equal(v38.nextState.abilityEffects.policy,policy);
 assert.equal(v38.nextState.logicalTick,v37.nextState.logicalTick);
 assert.deepEqual(await replay(cumulative.state,[...v37.events,...v38.events]),v38.nextState);
 assert.equal((await cumulative.repo.verifyReplay()).stateHash,v38.stateHash);
});

test('ACINT-18 direct v1 and v38-to-v39 upgrades are journaled, replayable and save-stable',async()=>{
 const policy=ABILITY_EFFECTS_POLICY_V39;
 const direct=await readyRepository();
 const directUpgrade=await dispatch(direct.repo,'ABILITY_EFFECTS_UPGRADE',{policy});
 assert.equal(directUpgrade.nextState.abilityEffects.policy,policy);
 assert.equal(directUpgrade.nextState.logicalTick,direct.state.logicalTick);
 assert.deepEqual(await replay(direct.state,directUpgrade.events),directUpgrade.nextState);
 assert.equal((await direct.repo.verifyReplay()).stateHash,directUpgrade.stateHash);
 for(const format of ['v1','v2']){
  const restored=new CampaignRepository(new MemoryStorage());
  await restored.importBundle(await direct.repo.exportBundle('branch-main',{format}));
  assert.equal((await restored.read()).stateHash,directUpgrade.stateHash);
  assert.equal((await restored.verifyReplay()).stateHash,directUpgrade.stateHash);
 }

 const cumulative=await readyRepository();
 const v38=await dispatch(cumulative.repo,'ABILITY_EFFECTS_UPGRADE',{policy:ABILITY_EFFECTS_POLICY_V38});
 const v39=await dispatch(cumulative.repo,'ABILITY_EFFECTS_UPGRADE',{policy});
 assert.equal(v38.nextState.logicalTick,cumulative.state.logicalTick);
 assert.equal(v39.nextState.abilityEffects.policy,policy);
 assert.equal(v39.nextState.logicalTick,v38.nextState.logicalTick);
 assert.deepEqual(await replay(cumulative.state,[...v38.events,...v39.events]),v39.nextState);
 assert.equal((await cumulative.repo.verifyReplay()).stateHash,v39.stateHash);
});

test('ACINT-19 direct v1 and v39-to-v40 upgrades are journaled, replayable and save-stable',async()=>{
 const policy=ABILITY_EFFECTS_POLICY_V40;
 const direct=await readyRepository();
 const directUpgrade=await dispatch(direct.repo,'ABILITY_EFFECTS_UPGRADE',{policy});
 assert.equal(directUpgrade.nextState.abilityEffects.policy,policy);
 assert.equal(directUpgrade.nextState.logicalTick,direct.state.logicalTick);
 assert.deepEqual(await replay(direct.state,directUpgrade.events),directUpgrade.nextState);
 assert.equal((await direct.repo.verifyReplay()).stateHash,directUpgrade.stateHash);
 for(const format of ['v1','v2']){
  const restored=new CampaignRepository(new MemoryStorage());
  await restored.importBundle(await direct.repo.exportBundle('branch-main',{format}));
  assert.equal((await restored.read()).stateHash,directUpgrade.stateHash);
  assert.equal((await restored.verifyReplay()).stateHash,directUpgrade.stateHash);
 }

 const cumulative=await readyRepository();
 const v39=await dispatch(cumulative.repo,'ABILITY_EFFECTS_UPGRADE',{policy:ABILITY_EFFECTS_POLICY_V39});
 const v40=await dispatch(cumulative.repo,'ABILITY_EFFECTS_UPGRADE',{policy});
 assert.equal(v39.nextState.logicalTick,cumulative.state.logicalTick);
 assert.equal(v40.nextState.abilityEffects.policy,policy);
 assert.equal(v40.nextState.logicalTick,v39.nextState.logicalTick);
 assert.deepEqual(await replay(cumulative.state,[...v39.events,...v40.events]),v40.nextState);
 assert.equal((await cumulative.repo.verifyReplay()).stateHash,v40.stateHash);
});

test('ACINT-20 direct v1 and v40-to-v41 upgrades are journaled, replayable and save-stable',async()=>{
 const policy=ABILITY_EFFECTS_POLICY_V41;
 const direct=await readyRepository();
 const directUpgrade=await dispatch(direct.repo,'ABILITY_EFFECTS_UPGRADE',{policy});
 assert.equal(directUpgrade.nextState.abilityEffects.policy,policy);
 assert.equal(directUpgrade.nextState.logicalTick,direct.state.logicalTick);
 assert.deepEqual(await replay(direct.state,directUpgrade.events),directUpgrade.nextState);
 assert.equal((await direct.repo.verifyReplay()).stateHash,directUpgrade.stateHash);
 for(const format of ['v1','v2']){
  const restored=new CampaignRepository(new MemoryStorage());
  await restored.importBundle(await direct.repo.exportBundle('branch-main',{format}));
  assert.equal((await restored.read()).stateHash,directUpgrade.stateHash);
  assert.equal((await restored.verifyReplay()).stateHash,directUpgrade.stateHash);
 }

 const cumulative=await readyRepository();
 const v40=await dispatch(cumulative.repo,'ABILITY_EFFECTS_UPGRADE',{policy:ABILITY_EFFECTS_POLICY_V40});
 const v41=await dispatch(cumulative.repo,'ABILITY_EFFECTS_UPGRADE',{policy});
 assert.equal(v40.nextState.logicalTick,cumulative.state.logicalTick);
 assert.equal(v41.nextState.abilityEffects.policy,policy);
 assert.equal(v41.nextState.logicalTick,v40.nextState.logicalTick);
 assert.deepEqual(await replay(cumulative.state,[...v40.events,...v41.events]),v41.nextState);
 assert.equal((await cumulative.repo.verifyReplay()).stateHash,v41.stateHash);
});

test('ACINT-21 direct v1 and v41-to-v42 upgrades are journaled, replayable and save-stable',async()=>{
 const policy=ABILITY_EFFECTS_POLICY_V42;
 const direct=await readyRepository();
 const directUpgrade=await dispatch(direct.repo,'ABILITY_EFFECTS_UPGRADE',{policy});
 assert.equal(directUpgrade.nextState.abilityEffects.policy,policy);
 assert.equal(directUpgrade.nextState.logicalTick,direct.state.logicalTick);
 assert.deepEqual(await replay(direct.state,directUpgrade.events),directUpgrade.nextState);
 assert.equal((await direct.repo.verifyReplay()).stateHash,directUpgrade.stateHash);
 for(const format of ['v1','v2']){
  const restored=new CampaignRepository(new MemoryStorage());
  await restored.importBundle(await direct.repo.exportBundle('branch-main',{format}));
  assert.equal((await restored.read()).stateHash,directUpgrade.stateHash);
  assert.equal((await restored.verifyReplay()).stateHash,directUpgrade.stateHash);
 }

 const cumulative=await readyRepository();
 const v41=await dispatch(cumulative.repo,'ABILITY_EFFECTS_UPGRADE',{policy:ABILITY_EFFECTS_POLICY_V41});
 const v42=await dispatch(cumulative.repo,'ABILITY_EFFECTS_UPGRADE',{policy});
 assert.equal(v41.nextState.logicalTick,cumulative.state.logicalTick);
 assert.equal(v42.nextState.abilityEffects.policy,policy);
 assert.equal(v42.nextState.logicalTick,v41.nextState.logicalTick);
 assert.deepEqual(await replay(cumulative.state,[...v41.events,...v42.events]),v42.nextState);
 assert.equal((await cumulative.repo.verifyReplay()).stateHash,v42.stateHash);
});

test('ACINT-22 direct v1 and v42-to-v43 upgrades are journaled, replayable and save-stable',async()=>{
 const policy=ABILITY_EFFECTS_POLICY_V43;
 const direct=await readyRepository();
 const directUpgrade=await dispatch(direct.repo,'ABILITY_EFFECTS_UPGRADE',{policy});
 assert.equal(directUpgrade.nextState.abilityEffects.policy,policy);
 assert.equal(directUpgrade.nextState.logicalTick,direct.state.logicalTick);
 assert.deepEqual(await replay(direct.state,directUpgrade.events),directUpgrade.nextState);
 assert.equal((await direct.repo.verifyReplay()).stateHash,directUpgrade.stateHash);
 for(const format of ['v1','v2']){
  const restored=new CampaignRepository(new MemoryStorage());
  await restored.importBundle(await direct.repo.exportBundle('branch-main',{format}));
  assert.equal((await restored.read()).stateHash,directUpgrade.stateHash);
  assert.equal((await restored.verifyReplay()).stateHash,directUpgrade.stateHash);
 }

 const cumulative=await readyRepository();
 const v42=await dispatch(cumulative.repo,'ABILITY_EFFECTS_UPGRADE',{policy:ABILITY_EFFECTS_POLICY_V42});
 const v43=await dispatch(cumulative.repo,'ABILITY_EFFECTS_UPGRADE',{policy});
 assert.equal(v42.nextState.logicalTick,cumulative.state.logicalTick);
 assert.equal(v43.nextState.abilityEffects.policy,policy);
 assert.equal(v43.nextState.logicalTick,v42.nextState.logicalTick);
 assert.deepEqual(await replay(cumulative.state,[...v42.events,...v43.events]),v43.nextState);
  assert.equal((await cumulative.repo.verifyReplay()).stateHash,v43.stateHash);
 });

test('ACINT-23 direct v1 and v43-to-v44 upgrades are journaled, replayable and save-stable',async()=>{
 const policy=ABILITY_EFFECTS_POLICY_V44;
 const direct=await readyRepository();
 const directUpgrade=await dispatch(direct.repo,'ABILITY_EFFECTS_UPGRADE',{policy});
 assert.equal(directUpgrade.nextState.abilityEffects.policy,policy);
 assert.equal(directUpgrade.nextState.logicalTick,direct.state.logicalTick);
 assert.deepEqual(await replay(direct.state,directUpgrade.events),directUpgrade.nextState);
 assert.equal((await direct.repo.verifyReplay()).stateHash,directUpgrade.stateHash);
 for(const format of ['v1','v2']){
  const restored=new CampaignRepository(new MemoryStorage());
  await restored.importBundle(await direct.repo.exportBundle('branch-main',{format}));
  assert.equal((await restored.read()).stateHash,directUpgrade.stateHash);
  assert.equal((await restored.verifyReplay()).stateHash,directUpgrade.stateHash);
 }

 const cumulative=await readyRepository();
 const v43=await dispatch(cumulative.repo,'ABILITY_EFFECTS_UPGRADE',{policy:ABILITY_EFFECTS_POLICY_V43});
 const v44=await dispatch(cumulative.repo,'ABILITY_EFFECTS_UPGRADE',{policy});
 assert.equal(v43.nextState.logicalTick,cumulative.state.logicalTick);
 assert.equal(v44.nextState.abilityEffects.policy,policy);
 assert.equal(v44.nextState.logicalTick,v43.nextState.logicalTick);
 assert.deepEqual(await replay(cumulative.state,[...v43.events,...v44.events]),v44.nextState);
 assert.equal((await cumulative.repo.verifyReplay()).stateHash,v44.stateHash);
 });

test('ACINT-24 direct v1 and v44-to-v45 upgrades are journaled, replayable and save-stable',async()=>{
 const policy=ABILITY_EFFECTS_POLICY_V45;
 const direct=await readyRepository();
 const directUpgrade=await dispatch(direct.repo,'ABILITY_EFFECTS_UPGRADE',{policy});
 assert.equal(directUpgrade.nextState.abilityEffects.policy,policy);
 assert.equal(directUpgrade.nextState.logicalTick,direct.state.logicalTick);
 assert.deepEqual(await replay(direct.state,directUpgrade.events),directUpgrade.nextState);
 assert.equal((await direct.repo.verifyReplay()).stateHash,directUpgrade.stateHash);
 for(const format of ['v1','v2']){
  const restored=new CampaignRepository(new MemoryStorage());
  await restored.importBundle(await direct.repo.exportBundle('branch-main',{format}));
  assert.equal((await restored.read()).stateHash,directUpgrade.stateHash);
  assert.equal((await restored.verifyReplay()).stateHash,directUpgrade.stateHash);
 }

 const cumulative=await readyRepository();
 const v44=await dispatch(cumulative.repo,'ABILITY_EFFECTS_UPGRADE',{policy:ABILITY_EFFECTS_POLICY_V44});
 const v45=await dispatch(cumulative.repo,'ABILITY_EFFECTS_UPGRADE',{policy});
 assert.equal(v44.nextState.logicalTick,cumulative.state.logicalTick);
 assert.equal(v45.nextState.abilityEffects.policy,policy);
 assert.equal(v45.nextState.logicalTick,v44.nextState.logicalTick);
 assert.deepEqual(await replay(cumulative.state,[...v44.events,...v45.events]),v45.nextState);
 assert.equal((await cumulative.repo.verifyReplay()).stateHash,v45.stateHash);
});

test('ACINT-25 direct v1 and v45-to-v46 upgrades are journaled, replayable and save-stable',async()=>{
 const policy=ABILITY_EFFECTS_POLICY_V46;
 const direct=await readyRepository();
 const directUpgrade=await dispatch(direct.repo,'ABILITY_EFFECTS_UPGRADE',{policy});
 assert.equal(directUpgrade.nextState.abilityEffects.policy,policy);
 assert.equal(directUpgrade.nextState.logicalTick,direct.state.logicalTick);
 assert.deepEqual(await replay(direct.state,directUpgrade.events),directUpgrade.nextState);
 assert.equal((await direct.repo.verifyReplay()).stateHash,directUpgrade.stateHash);
 for(const format of ['v1','v2']){
  const restored=new CampaignRepository(new MemoryStorage());
  await restored.importBundle(await direct.repo.exportBundle('branch-main',{format}));
  assert.equal((await restored.read()).stateHash,directUpgrade.stateHash);
  assert.equal((await restored.verifyReplay()).stateHash,directUpgrade.stateHash);
 }

 const cumulative=await readyRepository();
 const v45=await dispatch(cumulative.repo,'ABILITY_EFFECTS_UPGRADE',{policy:ABILITY_EFFECTS_POLICY_V45});
 const v46=await dispatch(cumulative.repo,'ABILITY_EFFECTS_UPGRADE',{policy});
 assert.equal(v45.nextState.logicalTick,cumulative.state.logicalTick);
 assert.equal(v46.nextState.abilityEffects.policy,policy);
 assert.equal(v46.nextState.logicalTick,v45.nextState.logicalTick);
 assert.deepEqual(await replay(cumulative.state,[...v45.events,...v46.events]),v46.nextState);
 assert.equal((await cumulative.repo.verifyReplay()).stateHash,v46.stateHash);
});

test('ACINT-26 direct v1 and v46-to-v47 upgrades preserve replay; Victory Qi Absorption needs a fresh kill',async()=>{
 const policy=ABILITY_EFFECTS_POLICY_V47,name='Victory Qi Absorption';
 const direct=await readyRepository();
 const directUpgrade=await dispatch(direct.repo,'ABILITY_EFFECTS_UPGRADE',{policy});
 assert.equal(directUpgrade.nextState.abilityEffects.policy,policy);
 assert.equal(directUpgrade.nextState.logicalTick,direct.state.logicalTick);
 assert.deepEqual(await replay(direct.state,directUpgrade.events),directUpgrade.nextState);
 assert.equal((await direct.repo.verifyReplay()).stateHash,directUpgrade.stateHash);
 const cumulative=await readyRepository();
 const v46=await dispatch(cumulative.repo,'ABILITY_EFFECTS_UPGRADE',{policy:ABILITY_EFFECTS_POLICY_V46});
 const v47=await dispatch(cumulative.repo,'ABILITY_EFFECTS_UPGRADE',{policy});
 assert.equal(v46.nextState.logicalTick,cumulative.state.logicalTick);
 assert.equal(v47.nextState.abilityEffects.policy,policy);
 assert.equal(v47.nextState.logicalTick,v46.nextState.logicalTick);
 assert.deepEqual(await replay(cumulative.state,[...v46.events,...v47.events]),v47.nextState);
 assert.equal((await cumulative.repo.verifyReplay()).stateHash,v47.stateHash);

  const repo=direct.repo;
  let state=(await repo.read()).state;
  while((sourceCharacterProgress(state)?.abilityAvailable??0)<1){
  await dispatch(repo,'SOURCE_TRAIN_SKILL',{name:'Medical Art'});
  state=(await repo.read()).state;
 }
 await dispatch(repo,'SOURCE_LEARN_ABILITY',{name});
 await dispatch(repo,'STUDIO_ENABLE');
 await dispatch(repo,'CREATOR_DEFINE_ABILITY',{abilityId:'victory-finisher',name:'Victory finisher',description:'A bounded test strike.',effect:'damage_physical',amount:1000000,qiCost:0,cooldown:1});
 await dispatch(repo,'NPC_COMBAT_ENABLE');
 await dispatch(repo,'CREATOR_DEFINE_NPC',{npcId:'victory-target',name:'Victory target',role:'Wanderer',description:'A local integration-test opponent.'});
 const npcId='encnpc_c_victory-target';
 state=(await repo.read()).state;
 await dispatch(repo,'CREATOR_RESOURCE',{resource:'hp',operation:'set',amount:state.actors.pc_001.maxHp-12});
 await dispatch(repo,'NPC_COMBAT_BEGIN',{npcId,stakes:'hostile'});
 state=(await repo.read()).state;
 let denied=await repo.dispatch(command(state,'ABILITY_EXECUTE',{name}));
 assert.equal(denied.ok,false);assert.equal(denied.code,'ABILITY_VICTORY_REQUIRED');
 await dispatch(repo,'NPC_COMBAT_RETREAT');
 state=(await repo.read()).state;
 denied=await repo.dispatch(command(state,'ABILITY_EXECUTE',{name}));
 assert.equal(denied.ok,false);assert.equal(denied.code,'ABILITY_VICTORY_REQUIRED');
 await dispatch(repo,'NPC_COMBAT_BEGIN',{npcId,stakes:'hostile'});
 state=(await repo.read()).state;
 const finishId=await hitId(state);
 const finish=await dispatch(repo,'STUDIO_CAST_TARGET',{abilityId:'victory-finisher',targetId:npcId},{commandId:finishId});
 state=finish.nextState;
 assert.equal(state.npcCombat.lastOutcome.outcome,'kill');
 assert.equal(state.npcCombat.lastOutcome.tick,state.logicalTick);
 assert.equal(state.npcCombat.active,null);
 const hpBefore=state.actors.pc_001.hp,meridianBefore=state.actors.pc_001.meridianIntegrity,qiBefore=state.actors.pc_001.qi;
 const recovered=await dispatch(repo,'ABILITY_EXECUTE',{name});
 assert.equal(recovered.nextState.actors.pc_001.hp,Math.min(hpBefore+5,recovered.nextState.actors.pc_001.maxHp));
 assert.equal(recovered.nextState.actors.pc_001.meridianIntegrity,Math.min(meridianBefore+5,100));
 assert.equal(recovered.nextState.actors.pc_001.qi,qiBefore-10);
 assert.deepEqual(await replay(state,recovered.events),recovered.nextState);
 denied=await repo.dispatch(command(recovered.nextState,'ABILITY_EXECUTE',{name}));
 assert.equal(denied.ok,false);assert.equal(denied.code,'ABILITY_VICTORY_REQUIRED');
 assert.equal((await repo.verifyReplay()).stateHash,recovered.stateHash);
  for(const format of ['v1','v2']){
   const restored=new CampaignRepository(new MemoryStorage());
   await restored.importBundle(await repo.exportBundle('branch-main',{format}));
   assert.equal((await restored.read()).stateHash,recovered.stateHash);
   assert.equal((await restored.verifyReplay()).stateHash,recovered.stateHash);
  }
 });

test('ACINT-28 direct v1 and v48-to-v49 upgrades replay and remain save-stable',async()=>{
 const policy=ABILITY_EFFECTS_POLICY_V49;
 const direct=await readyRepository();
 const directUpgrade=await dispatch(direct.repo,'ABILITY_EFFECTS_UPGRADE',{policy});
 assert.equal(directUpgrade.nextState.abilityEffects.policy,policy);
 assert.equal(directUpgrade.nextState.logicalTick,direct.state.logicalTick);
 assert.deepEqual(await replay(direct.state,directUpgrade.events),directUpgrade.nextState);
 assert.equal((await direct.repo.verifyReplay()).stateHash,directUpgrade.stateHash);
 for(const format of ['v1','v2']){
  const restored=new CampaignRepository(new MemoryStorage());
  await restored.importBundle(await direct.repo.exportBundle('branch-main',{format}));
  assert.equal((await restored.read()).stateHash,directUpgrade.stateHash);
  assert.equal((await restored.verifyReplay()).stateHash,directUpgrade.stateHash);
 }

 const cumulative=await readyRepository();
 const v48=await dispatch(cumulative.repo,'ABILITY_EFFECTS_UPGRADE',{policy:ABILITY_EFFECTS_POLICY_V48});
 const v49=await dispatch(cumulative.repo,'ABILITY_EFFECTS_UPGRADE',{policy});
 assert.equal(v49.nextState.abilityEffects.policy,policy);
 assert.equal(v49.nextState.logicalTick,v48.nextState.logicalTick);
 assert.deepEqual(await replay(cumulative.state,[...v48.events,...v49.events]),v49.nextState);
 assert.equal((await cumulative.repo.verifyReplay()).stateHash,v49.stateHash);
 for(const format of ['v1','v2']){
  const restored=new CampaignRepository(new MemoryStorage());
  await restored.importBundle(await cumulative.repo.exportBundle('branch-main',{format}));
  assert.equal((await restored.read()).stateHash,v49.stateHash);
  assert.equal((await restored.verifyReplay()).stateHash,v49.stateHash);
 }
 });

test('ACINT-29 direct v1 and v49-to-v50 upgrades replay and remain save-stable',async()=>{
 const policy=ABILITY_EFFECTS_POLICY_V50;
 const direct=await readyRepository();
 const directUpgrade=await dispatch(direct.repo,'ABILITY_EFFECTS_UPGRADE',{policy});
 assert.equal(directUpgrade.nextState.abilityEffects.policy,policy);
 assert.equal(directUpgrade.nextState.logicalTick,direct.state.logicalTick);
 assert.deepEqual(await replay(direct.state,directUpgrade.events),directUpgrade.nextState);
 assert.equal((await direct.repo.verifyReplay()).stateHash,directUpgrade.stateHash);
 for(const format of ['v1','v2']){
  const restored=new CampaignRepository(new MemoryStorage());
  await restored.importBundle(await direct.repo.exportBundle('branch-main',{format}));
  assert.equal((await restored.read()).stateHash,directUpgrade.stateHash);
  assert.equal((await restored.verifyReplay()).stateHash,directUpgrade.stateHash);
 }

 const cumulative=await readyRepository();
 const v49=await dispatch(cumulative.repo,'ABILITY_EFFECTS_UPGRADE',{policy:ABILITY_EFFECTS_POLICY_V49});
 const v50=await dispatch(cumulative.repo,'ABILITY_EFFECTS_UPGRADE',{policy});
 assert.equal(v50.nextState.abilityEffects.policy,policy);
 assert.equal(v50.nextState.logicalTick,v49.nextState.logicalTick);
 assert.deepEqual(await replay(cumulative.state,[...v49.events,...v50.events]),v50.nextState);
 assert.equal((await cumulative.repo.verifyReplay()).stateHash,v50.stateHash);
 for(const format of ['v1','v2']){
  const restored=new CampaignRepository(new MemoryStorage());
  await restored.importBundle(await cumulative.repo.exportBundle('branch-main',{format}));
  assert.equal((await restored.read()).stateHash,v50.stateHash);
  assert.equal((await restored.verifyReplay()).stateHash,v50.stateHash);
 }
});

test('ACINT-27 direct v1 and v47-to-v48 upgrades replay; Vitality Conversion needs empty Qi',async()=>{
 const policy=ABILITY_EFFECTS_POLICY_V48,name='Vitality Conversion';
 const direct=await readyRepository();
 const directUpgrade=await dispatch(direct.repo,'ABILITY_EFFECTS_UPGRADE',{policy});
 assert.equal(directUpgrade.nextState.abilityEffects.policy,policy);
 assert.equal(directUpgrade.nextState.logicalTick,direct.state.logicalTick);
 assert.deepEqual(await replay(direct.state,directUpgrade.events),directUpgrade.nextState);
 assert.equal((await direct.repo.verifyReplay()).stateHash,directUpgrade.stateHash);
 const cumulative=await readyRepository();
 const v47=await dispatch(cumulative.repo,'ABILITY_EFFECTS_UPGRADE',{policy:ABILITY_EFFECTS_POLICY_V47});
 const v48=await dispatch(cumulative.repo,'ABILITY_EFFECTS_UPGRADE',{policy});
 assert.equal(v47.nextState.logicalTick,cumulative.state.logicalTick);
 assert.equal(v48.nextState.abilityEffects.policy,policy);
 assert.equal(v48.nextState.logicalTick,v47.nextState.logicalTick);
 assert.deepEqual(await replay(cumulative.state,[...v47.events,...v48.events]),v48.nextState);
 assert.equal((await cumulative.repo.verifyReplay()).stateHash,v48.stateHash);

 const repo=direct.repo;
 let state=(await repo.read()).state;
 const beforeRpgEnable=await repo.read();
 const unmapped=await repo.dispatch(command(state,'SOURCE_LEARN_ABILITY',{name}));
 assert.equal(unmapped.ok,false);assert.equal(unmapped.code,'SOURCE_UNMAPPED_RESOURCE');
 assert.equal((await repo.read()).stateHash,beforeRpgEnable.stateHash);
 await dispatch(repo,'RPG_ENABLE');
 state=(await repo.read()).state;
 while((sourceCharacterProgress(state)?.abilityAvailable??0)<1){
  await dispatch(repo,'SOURCE_TRAIN_SKILL',{name:'Medical Art'});
  state=(await repo.read()).state;
 }
 await dispatch(repo,'SOURCE_LEARN_ABILITY',{name});
 state=(await repo.read()).state;
 await dispatch(repo,'CREATOR_RESOURCE',{resource:'hp',operation:'set',amount:state.actors.pc_001.maxHp-12});
 await dispatch(repo,'CREATOR_RESOURCE',{resource:'qi',operation:'set',amount:1});
 state=(await repo.read()).state;
 const beforeNonempty=await repo.read();
 const nonempty=await repo.dispatch(command(state,'ABILITY_EXECUTE',{name}));
 assert.equal(nonempty.ok,false);assert.equal(nonempty.code,'ABILITY_QI_RESERVE_REQUIRED');
 assert.equal((await repo.read()).stateHash,beforeNonempty.stateHash);
 await dispatch(repo,'CREATOR_RESOURCE',{resource:'qi',operation:'set',amount:0});
 state=(await repo.read()).state;
 const hpBefore=state.actors.pc_001.hp,cast=await dispatch(repo,'ABILITY_EXECUTE',{name});
 assert.equal(cast.nextState.actors.pc_001.hp,hpBefore-3);
 assert.equal(cast.nextState.actors.pc_001.qi,8);
 assert.match(cast.receipt.summary,/spent 3 Vitality \(3 HP\) and restored 8 Qi/);
 assert.equal(cast.nextState.sourceSystems.lastUsed[name],cast.nextState.logicalTick);
 assert.deepEqual(await replay(state,cast.events),cast.nextState);
 assert.equal((await repo.verifyReplay()).stateHash,cast.stateHash);
 for(const format of ['v1','v2']){
  const restored=new CampaignRepository(new MemoryStorage());
  await restored.importBundle(await repo.exportBundle('branch-main',{format}));
  assert.equal((await restored.read()).stateHash,cast.stateHash);
  assert.equal((await restored.verifyReplay()).stateHash,cast.stateHash);
 }
});
