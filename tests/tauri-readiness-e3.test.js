import test from 'node:test';
import assert from 'node:assert/strict';
import {currentHost} from '../src/host/adapters.js';

const deferred=()=>{let resolve;const promise=new Promise(r=>{resolve=r;});return {promise,resolve};};
function fixture({persisted=false,group=false}={}){
  let selected='A',ready=persisted,fetcher=null,stableHook=null,metadata={integrity:'unpersisted-memory-id'};
  const calls={fetch:[],stable:[],writes:0,cancel:0,metadataReads:0};
  const context=()=>({chatId:selected,characterId:0,characters:[{avatar:'Teacher.png',name:'Teacher'}],...(group?{groupId:'group-one'}:{}),chatMetadata:metadata,chat:[{mes:'private text must not be parsed'}],getRequestHeaders:()=>({'Content-Type':'application/json'}),saveMetadata:()=>{calls.writes++;throw Error('unexpected save');}});
  const response=present=>new Response(new ReadableStream({
    start(controller){controller.enqueue(new TextEncoder().encode(JSON.stringify(present?[{file_name:selected+'.jsonl',chat_items:1,...(group?{group:'group-one'}:{avatar:'Teacher.png'})}]:[])));controller.close();},
    // Recent summaries contain no transcript body and are read to EOF.
    pull(){throw Error('unexpected extra summary chunk');},cancel(){calls.cancel++;}
  },{highWaterMark:0}));
  const handle=()=>{const bound=selected;return {
    ref:group?{kind:'group',chatId:bound}:{kind:'character',characterId:'Teacher',fileName:bound},
    metadata:{get:async()=>{calls.metadataReads++;if(!ready)throw Error('group header missing');return {};}},
    stableId:async()=>{calls.stable.push(bound);if(!ready)throw new Error('visible native NotFound toast',{cause:{NotFound:'Chat payload not found'}});if(stableHook)await stableHook();return 'native-'+bound;},
    store:{getJson:async()=>{throw Error('unexpected key read');},setJson:async()=>{calls.writes++;},deleteJson:async()=>{calls.writes++;},listKeys:async()=>[]}
  };};
  const host={SillyTavern:{getContext:context},__TAURITAVERN__:{api:{chat:{current:{handle}}}},fetch:async(path,options)=>{calls.fetch.push({path,body:JSON.parse(options.body),cache:options.cache});return fetcher?fetcher():response(ready);}};
  return {host,calls,response,ready:()=>{ready=true;},setFetch:f=>{fetcher=f;},setStable:f=>{stableHook=f;},switchTo:id=>{selected=id;ready=false;metadata={integrity:'another-unsaved-id'};}};
}

test('E3 readiness: unsaved chat never invokes stableId or writes; bounded wait can recover on later refresh',async()=>{
  const f=fixture();await assert.rejects(currentHost(f.host),/TT_CHAT_NOT_PERSISTED/);
  assert.equal(f.calls.fetch.length,4);assert.deepEqual(f.calls.stable,[]);assert.equal(f.calls.writes,0);assert.equal(f.calls.cancel,0);
  for(const request of f.calls.fetch){assert.equal(request.path,'/api/chats/recent');assert.deepEqual(request.body,{max:0,metadata:false,pinned:[{file_name:'A.jsonl',avatar:'Teacher.png',group:''}]});assert.equal(request.cache,'no-store');}
  f.ready();assert.equal((await currentHost(f.host)).chatId,'native-A');assert.equal(f.calls.fetch.length,5);assert.equal(f.calls.writes,0);
});

test('E3 readiness: first save becomes ready during bounded retry; positive scope cache avoids chat reads during actions',async()=>{
  const f=fixture();let count=0;f.setFetch(()=>{if(++count===2)f.ready();return f.response(count>=2);});
  const a=await currentHost(f.host);assert.equal(a.chatId,'native-A');assert.equal(f.calls.fetch.length,2);
  assert.equal(await a.storage.get('head/branch-main'),null);await currentHost(f.host);assert.equal(f.calls.fetch.length,2);assert.equal(f.calls.writes,0);
});

test('E3 readiness: switching chat during a pending probe cannot call stableId on either stale or unsaved scope',async()=>{
  const f=fixture(),started=deferred(),gate=deferred();f.setFetch(async()=>{started.resolve();await gate.promise;return f.response(true);});
  const pending=currentHost(f.host);await started.promise;f.switchTo('B');gate.resolve();
  await assert.rejects(pending,/CHAT_STORAGE_CONTEXT_CHANGED/);assert.deepEqual(f.calls.stable,[]);assert.equal(f.calls.writes,0);assert.equal(f.calls.cancel,1);
});

test('E3 readiness: previously bound adapter checks ref before looking up a newly selected unsaved chat',async()=>{
  const f=fixture({persisted:true}),bound=await currentHost(f.host),count=f.calls.stable.length;f.switchTo('B');
  await assert.rejects(bound.storage.get('head/branch-main'),/CHAT_STORAGE_CONTEXT_CHANGED/);
  await assert.rejects(bound.storage.set('head/branch-main',{}),/CHAT_STORAGE_CONTEXT_CHANGED/);
  assert.equal(f.calls.stable.length,count);assert.equal(f.calls.writes,0);
});

test('E3 readiness: invalid or failed readback is not treated as absence or an invented identity',async()=>{
  for(const [body,status,pattern] of [['{}',200,/TT_CHAT_READINESS_INVALID/],['[]',503,/TT_CHAT_READINESS_HTTP_FAILED/],['['+' '.repeat(16_384),200,/TT_CHAT_READINESS_INVALID/]]){
    const f=fixture();f.setFetch(()=>new Response(body,{status}));await assert.rejects(currentHost(f.host),pattern);assert.deepEqual(f.calls.stable,[]);assert.equal(f.calls.fetch.length,1);assert.equal(f.calls.writes,0);
  }
  const f=fixture();delete f.host.fetch;await assert.rejects(currentHost(f.host),/TT_CHAT_READINESS_UNAVAILABLE/);assert.deepEqual(f.calls.stable,[]);
});

test('E3 readiness: groups use an exact recent pin plus persisted metadata and the host-provided stableId',async()=>{
  const f=fixture({persisted:true,group:true});assert.equal((await currentHost(f.host)).chatId,'native-A');
  assert.deepEqual(f.calls.fetch,[{path:'/api/chats/recent',body:{max:0,metadata:false,pinned:[{file_name:'A.jsonl',avatar:'',group:'group-one'}]},cache:'no-store'}]);assert.equal(f.calls.metadataReads,1);assert.equal(f.calls.writes,0);
});

test('E3 readiness: chat switch while stableId is pending is rejected before new-scope identity lookup',async()=>{
  const f=fixture({persisted:true}),started=deferred(),gate=deferred();f.setStable(async()=>{started.resolve();await gate.promise;});
  const pending=currentHost(f.host);await started.promise;f.switchTo('B');gate.resolve();
  await assert.rejects(pending,/CHAT_STORAGE_CONTEXT_CHANGED/);assert.deepEqual(f.calls.stable,['A']);assert.equal(f.calls.writes,0);
});
