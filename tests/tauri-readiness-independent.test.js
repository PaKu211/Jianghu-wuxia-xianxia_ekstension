import test from 'node:test';
import assert from 'node:assert/strict';
import {currentHost} from '../src/host/adapters.js';

const encoder=new TextEncoder();
function deferred(){let resolve,reject;const promise=new Promise((yes,no)=>{resolve=yes;reject=no;});return {promise,resolve,reject};}
async function settle(){for(let i=0;i<16;i++)await Promise.resolve();}

function fixture({group=false}={}){
  const calls={fetch:[],stable:0,metadata:0,writes:0};
  const context={chatId:'Exact',characterId:0,characters:[{avatar:'Teacher.png',name:'Teacher'}],chatMetadata:{integrity:'memory-only'},getRequestHeaders:()=>({'Content-Type':'application/json'}),...(group?{groupId:'group-one'}:{})};
  const ref=group?{kind:'group',chatId:'Exact'}:{kind:'character',characterId:'Teacher',fileName:'Exact'};
  const row={file_name:'Exact.jsonl',chat_items:0,...(group?{group:'group-one'}:{avatar:'Teacher.png'})};
  let fetcher=null,metadataReader=null;
  const store={getJson:async()=>null,setJson:async()=>{calls.writes++;},deleteJson:async()=>{calls.writes++;},listKeys:async()=>[]};
  const handle=()=>({ref,store,stableId:async()=>{calls.stable++;return 'native-Exact';},metadata:{get:async()=>{calls.metadata++;return metadataReader?metadataReader():{};}}});
  const host={SillyTavern:{getContext:()=>context},__TAURITAVERN__:{api:{chat:{current:{handle}}}},fetch:async(path,options)=>{
    assert.equal(path,'/api/chats/recent');calls.fetch.push({path,options});
    return fetcher?fetcher():Response.json([row]);
  }};
  return {host,context,ref,row,calls,setFetch:value=>{fetcher=value;},setMetadata:value=>{metadataReader=value;}};
}

test('READINESS REVIEW 01: a fetch that ignores timeout cannot authorize or populate the late cache',async t=>{
  t.mock.timers.enable({apis:['setTimeout']});
  const f=fixture(),started=deferred(),late=deferred();let cancelled=0;
  f.setFetch(()=>{started.resolve();return late.promise;});
  const failure=assert.rejects(currentHost(f.host),/TT_CHAT_READINESS_TIMEOUT/);
  await started.promise;t.mock.timers.tick(5000);await failure;
  assert.equal(f.calls.fetch[0].options.signal.aborted,true);assert.equal(f.calls.stable,0);
  const response=new Response(new ReadableStream({start(controller){controller.enqueue(encoder.encode(JSON.stringify([f.row])));},cancel(){cancelled++;}},{highWaterMark:0}));
  late.resolve(response);await settle();
  assert.equal(cancelled,1);assert.equal(f.calls.stable,0);assert.equal(f.calls.writes,0);
  f.setFetch(null);assert.equal((await currentHost(f.host)).chatId,'native-Exact');
  assert.equal(f.calls.fetch.length,2,'timed-out late result must not become a cached readiness result');
});

test('READINESS REVIEW 02: late native group metadata cannot outlive the readiness deadline',async t=>{
  t.mock.timers.enable({apis:['setTimeout']});
  const f=fixture({group:true}),started=deferred(),late=deferred();
  f.setMetadata(()=>{started.resolve();return late.promise;});
  const failure=assert.rejects(currentHost(f.host),/TT_CHAT_READINESS_TIMEOUT/);
  await started.promise;t.mock.timers.tick(5000);await failure;
  late.resolve({integrity:'persisted-group-header'});await settle();
  assert.equal(f.calls.metadata,1);assert.equal(f.calls.stable,0);assert.equal(f.calls.writes,0);
  f.setMetadata(null);assert.equal((await currentHost(f.host)).chatId,'native-Exact');
  assert.equal(f.calls.fetch.length,2);assert.equal(f.calls.metadata,2);
});

test('READINESS REVIEW 03: a pending body cancellation cannot hold the caller beyond its deadline',async t=>{
  t.mock.timers.enable({apis:['setTimeout']});
  const f=fixture(),reading=deferred(),cleanup=deferred();let cancelled=0;
  const response=new Response(new ReadableStream({
    start(controller){controller.enqueue(encoder.encode(JSON.stringify([f.row])));},
    pull(){reading.resolve();},
    cancel(){cancelled++;return cleanup.promise;},
  },{highWaterMark:0}));
  f.setFetch(()=>response);
  const failure=assert.rejects(currentHost(f.host),/TT_CHAT_READINESS_TIMEOUT/);
  await reading.promise;t.mock.timers.tick(5000);await failure;
  assert.equal(cancelled,1);assert.equal(f.calls.stable,0);assert.equal(f.calls.writes,0);
  cleanup.resolve();await settle();assert.equal(response.body.locked,false);
  f.setFetch(null);assert.equal((await currentHost(f.host)).chatId,'native-Exact');
  assert.equal(f.calls.fetch.length,2);
});

test('READINESS REVIEW 04: disappearance of a bound avatar or group is a scope change before native identity access',async()=>{
  for(const group of [false,true]){
    const f=fixture({group}),started=deferred(),late=deferred();
    f.setFetch(()=>{started.resolve();return late.promise;});
    const failure=assert.rejects(currentHost(f.host),/CHAT_STORAGE_CONTEXT_CHANGED/);
    await started.promise;
    if(group)delete f.context.groupId;else f.context.characters=[];
    late.resolve(Response.json([f.row]));await failure;
    assert.equal(f.calls.stable,0);assert.equal(f.calls.metadata,0);assert.equal(f.calls.writes,0);
  }
});

function sizedSummary(row,bytes){
  const base=JSON.stringify([{...row,mes:'🐉',padding:''}]);
  const text=JSON.stringify([{...row,mes:'🐉',padding:'x'.repeat(bytes-encoder.encode(base).byteLength)}]);
  assert.equal(encoder.encode(text).byteLength,bytes);return text;
}

test('READINESS REVIEW 05: an exact 16 KiB response decodes split UTF-8 and reaches EOF without cancellation',async()=>{
  const f=fixture();let cancelled=0;
  const text=sizedSummary(f.row,16_384),bytes=encoder.encode(text);
  const dragonStart=encoder.encode(text.slice(0,text.indexOf('🐉'))).byteLength;
  const response=new Response(new ReadableStream({start(controller){controller.enqueue(bytes.slice(0,dragonStart+1));controller.enqueue(bytes.slice(dragonStart+1));controller.close();},cancel(){cancelled++;}},{highWaterMark:0}));
  f.setFetch(()=>response);
  assert.equal((await currentHost(f.host)).chatId,'native-Exact');
  assert.equal(cancelled,0);assert.equal(response.body.locked,false);assert.equal(f.calls.writes,0);
});

test('READINESS REVIEW 06: 16 KiB plus one UTF-8 byte is rejected even when JavaScript string length is smaller',async()=>{
  const f=fixture();let cancelled=0;
  const text=sizedSummary(f.row,16_385);assert.ok(text.length<16_384);
  const response=new Response(new ReadableStream({start(controller){controller.enqueue(encoder.encode(text));},cancel(){cancelled++;}},{highWaterMark:0}));
  f.setFetch(()=>response);
  await assert.rejects(currentHost(f.host),/TT_CHAT_READINESS_INVALID/);
  assert.equal(cancelled,1);assert.equal(response.body.locked,false);assert.equal(f.calls.stable,0);assert.equal(f.calls.writes,0);
});
