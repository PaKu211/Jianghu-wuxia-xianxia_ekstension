import {test} from 'node:test';
import assert from 'node:assert/strict';
import {SillyStorage} from '../src/host/adapters.js';

const defer=()=>{let resolve,reject;const promise=new Promise((r,j)=>{resolve=r;reject=j});return {promise,resolve,reject};};
test('ST-C01 concurrent writes across storage instances do not lose keys',async()=>{
  const gate=defer();const metadata={outside:'keep'};let calls=0;
  const ctx={chatMetadata:metadata,async saveMetadata(){calls++;if(calls===1)await gate.promise;}};
  const a=new SillyStorage(ctx,{allowUnverifiedTestStorage:true}),b=new SillyStorage({...ctx},{allowUnverifiedTestStorage:true});
  const first=a.set('a',1),second=b.set('b',2);
  await Promise.resolve();gate.resolve();await Promise.all([first,second]);
  assert.deepEqual(await a.get('a'),1);assert.deepEqual(await b.get('b'),2);
  assert.equal(calls,2);assert.equal(metadata.outside,'keep');
});
test('ST-C02 failed save cannot erase subsequent successful write',async()=>{
  const gate=defer();let calls=0;
  const ctx={chatMetadata:{outside:'safe'},async saveMetadata(){calls++;if(calls===1){await gate.promise;throw Error('FAILED_FIRST');}}};
  const a=new SillyStorage(ctx,{allowUnverifiedTestStorage:true}),b=new SillyStorage({...ctx},{allowUnverifiedTestStorage:true});
  const first=a.set('fail',1),second=b.set('succeed',2);
  gate.resolve();await assert.rejects(first,/FAILED_FIRST/);await second;
  assert.equal(await a.get('fail'),null);assert.equal(await b.get('succeed'),2);
  assert.equal(ctx.chatMetadata.outside,'safe');
});
test('ST-C03 delete and write are serialized and idempotent',async()=>{
  const gate=defer();let calls=0;
  const ctx={chatMetadata:{},async saveMetadata(){calls++;if(calls===2)await gate.promise;}};
  const a=new SillyStorage(ctx,{allowUnverifiedTestStorage:true}),b=new SillyStorage({...ctx},{allowUnverifiedTestStorage:true});
  await a.set('a',{x:1});
  const first=a.del('a'),second=b.set('b',{y:2});
  gate.resolve();await Promise.all([first,second]);
  assert.deepEqual(await a.list(),['b']);assert.deepEqual(await b.get('b'),{y:2});
});
test('ST-C04 read waits for pending write instead of observing an uncommitted value',async()=>{
  const gate=defer();const ctx={chatMetadata:{},async saveMetadata(){await gate.promise;}};
  const a=new SillyStorage(ctx,{allowUnverifiedTestStorage:true}),b=new SillyStorage({...ctx},{allowUnverifiedTestStorage:true});
  const pending=a.set('a',1);let observed=false;
  const read=b.get('a').then(x=>{observed=true;return x;});
  await Promise.resolve();await Promise.resolve();assert.equal(observed,false);
  gate.resolve();await pending;assert.equal(await read,1);
});
test('ST-C05 stale storage refuses writes when chat metadata has switched',async()=>{
  const original={outside:'one'},replacement={outside:'two'};
  const ctx={chatId:'old-chat',chatMetadata:original,async saveMetadata(){}};
  const storage=new SillyStorage(ctx,{allowUnverifiedTestStorage:true});
  ctx.chatId='new-chat';ctx.chatMetadata=replacement;
  await assert.rejects(storage.set('old',1),/CHAT_STORAGE_CONTEXT_CHANGED/);
  await assert.rejects(storage.get('old'),/CHAT_STORAGE_CONTEXT_CHANGED/);
  assert.equal(Object.hasOwn(replacement,'jianghu.engine.v1'),false);
});
test('ST-C06 queued old-chat write is aborted when chat switches before its turn',async()=>{
  const gate=defer();let calls=0;
  const original={},replacement={};
  const ctx={chatId:'old-chat',chatMetadata:original,async saveMetadata(){calls++;if(calls===1)await gate.promise;}};
  const storage=new SillyStorage(ctx,{allowUnverifiedTestStorage:true});
  const first=storage.set('first',1);
  const second=storage.set('second',2);
  // Ensure the first task is inside saveMetadata before swapping metadata.
  await Promise.resolve();await Promise.resolve();await Promise.resolve();
  ctx.chatId='new-chat';ctx.chatMetadata=replacement;
  gate.resolve();
  await assert.rejects(first,/CHAT_STORAGE_CONTEXT_CHANGED/);
  await assert.rejects(second,/CHAT_STORAGE_CONTEXT_CHANGED/);
  assert.equal(Object.hasOwn(original,'jianghu.engine.v1'),false);
  assert.equal(Object.hasOwn(replacement,'jianghu.engine.v1'),false);
});
