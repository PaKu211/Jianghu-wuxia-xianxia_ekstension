import {test} from 'node:test';
import assert from 'node:assert/strict';
import {canonical,checked,safeAdd,safeId} from '../src/core/crypto.js';
import {roll} from '../src/core/rng.js';
import {SerialQueue} from '../src/core/serial-queue.js';
import {createHostGMModel,modelInFlight} from '../src/host/gm-model.js';
import {CampaignRepository,MemoryStorage} from '../src/core/repository.js';

test('G103-01 checked addition rejects coercion and unsafe operands even if sum is valid',()=>{
  for(const [a,b] of [[true,1],[null,1],['1',2],[1.5,0.5],[Number.MAX_SAFE_INTEGER+1,-1]])assert.throws(()=>safeAdd(a,b),/INVALID_INTEGER/);
  assert.equal(safeAdd(5,-2),3);assert.throws(()=>safeAdd(Number.MAX_SAFE_INTEGER,1),/INVALID_INTEGER/);
  for(const v of [undefined,null,'1',true,NaN,Infinity])assert.throws(()=>checked(v),/INVALID_INTEGER/);
  assert.throws(()=>safeId(null),/INVALID_ID/);assert.throws(()=>canonical(undefined),/UNSAFE_JSON_VALUE/);
});
test('G103-02 serial queue preserves ordering, result isolation and recovery after rejection',async()=>{
  const q=new SerialQueue(),order=[];let release;
  const latch=new Promise(r=>{release=r;});
  const a=q.run(async()=>{order.push('a-start');await latch;order.push('a-end');return {secret:'first'};});
  const b=q.run((...args)=>{assert.equal(args.length,0);order.push('b');throw Error('injected');});
  const bCheck=assert.rejects(b,/injected/);
  const c=q.run((...args)=>{assert.equal(args.length,0);order.push('c');return 42;});
  await Promise.resolve();assert.deepEqual(order,['a-start']);release();assert.deepEqual(await a,{secret:'first'});await bCheck;assert.equal(await c,42);assert.deepEqual(order,['a-start','a-end','b','c']);
});
test('G103-03 mutable host capability disappears before request; lock released and no call',async()=>{
  let reads=0,calls=0;
  const context={get generateRaw(){return ++reads===1?()=>{calls++;return 'NO_ACTION';}:undefined;}};
  const root={SillyTavern:{getContext:()=>context}};
  await assert.rejects(createHostGMModel({root})('action'),/GM_MODEL_REQUEST_FAILED/);
  assert.equal(calls,0);assert.equal(modelInFlight(root),false);
  Object.defineProperty(context,'generateRaw',{value:()=>{calls++;return 'NO_ACTION';}});
  assert.equal(await createHostGMModel({root})('action'),'NO_ACTION');assert.equal(calls,1);
});
test('G103-04 repository queue survives failed write and replays later committed operation',async()=>{
  const storage=new MemoryStorage(),repo=new CampaignRepository(storage);
  await repo.create({campaignId:'type-gate'});
  storage.failOn='head/branch-main';
  const cmd={commandId:'typed-retry',campaignId:'type-gate',branchId:'branch-main',actorId:'pc_001',kind:'WAIT',payload:{ticks:1},expectedRevision:0,origin:'manual-ui'};
  await assert.rejects(repo.dispatch(cmd),/INJECTED_STORAGE_FAILURE/);storage.failOn=null;
  const r=await repo.dispatch(cmd);assert.equal(r.ok,true);assert.equal((await repo.read()).state.revision,1);assert.equal((await repo.verifyReplay()).ok,true);
});

test('G103-05 RNG seed must be an actual string, never a coercible object',async()=>{
 const seed='0123456789abcdef0123456789abcdef';
 const options={seed,branchId:'branch-main',commandId:'typed-dice'};
 await assert.rejects(roll({...options,seed:{toString:()=>seed}}),/INVALID_SEED/);
 assert.deepEqual(await roll(options),await roll(options));
});
