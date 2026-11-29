import test from 'node:test';
import assert from 'node:assert/strict';
import {waitForTauriChatReady} from '../src/host/tauri-readiness.js';

const deferred=()=>{let resolve;const promise=new Promise(r=>{resolve=r;});return {promise,resolve};};
function fixture({group=false}={}){
 const calls={summary:0,payload:0,metadata:0,writes:0};
 const metadata={},context={characterId:0,characters:[{avatar:'Teacher.png'}],chatMetadata:metadata,groupId:group?'group-one':undefined,getRequestHeaders:()=>({'Content-Type':'application/json'})};
 const ref=group?{kind:'group',chatId:'selected'}:{kind:'character',characterId:'Teacher',fileName:'selected'};
 let provider=null,metadataProvider=async()=>({}),groupId=context.groupId;
 const handle=()=>({ref,metadata:{get:async()=>{calls.metadata++;return metadataProvider();}}});
 const row=()=>({file_name:'selected.jsonl',chat_items:1,...(group?{group:groupId}:{avatar:'Teacher.png'}),mes:'Only a bounded summary preview'});
 const host={SillyTavern:{getContext:()=>context},fetch:async(path,options)=>{
  if(path==='/api/chats/get'||path==='/api/chats/group/get'){calls.payload++;throw Error('Native payload ByteResource must not be opened');}
  assert.equal(path,'/api/chats/recent');calls.summary++;
  assert.deepEqual(JSON.parse(options.body),{max:0,metadata:false,pinned:[{file_name:'selected.jsonl',avatar:group?'':'Teacher.png',group:group?groupId:''}]});
  return provider?provider(options):Response.json([row()]);
 }};
 return {calls,host,ref,handle,row,context,setProvider:f=>{provider=f;},setMetadata:f=>{metadataProvider=f;},setGroup:id=>{context.groupId=id;groupId=id;},run:()=>waitForTauriChatReady(host,ref,handle)};
}

test('TT-SUMMARY01 readiness never opens or cancels a native chat payload, including a large chat',async()=>{
 const f=fixture();f.setProvider(()=>Response.json([{...f.row(),file_size:'850 MB',chat_items:1_000_000}]));
 await f.run();await f.run();assert.equal(f.calls.summary,1);assert.equal(f.calls.payload,0);assert.equal(f.calls.metadata,0);assert.equal(f.calls.writes,0);
});

test('TT-SUMMARY02 an unrelated fallback recent result is never accepted as the requested chat',async()=>{
 const f=fixture();let count=0;
 f.setProvider(()=>Response.json([{...f.row(),...(count++===0?{file_name:'other.jsonl'}:count===2?{avatar:'Other.png'}:count===3?{group:'different-group'}:{})}]));
 await f.run();assert.equal(count,4);assert.equal(f.calls.payload,0);
});

test('TT-SUMMARY03 a missing group pin cannot authorize another group or a character chat',async()=>{
 const f=fixture({group:true});let count=0;
 f.setProvider(()=>Response.json([{...f.row(),...(count++===0?{group:'other-group'}:count===2?{group:'',avatar:'Teacher.png'}:{})}]));
 await f.run();assert.equal(count,3);assert.equal(f.calls.metadata,1);assert.equal(f.calls.payload,0);
});

test('TT-SUMMARY04 group readiness requires a persisted metadata object, and does not cache failed validation',async()=>{
 for(const value of [null,[],0,'metadata']){
  const f=fixture({group:true});f.setMetadata(async()=>value);await assert.rejects(f.run(),/TT_CHAT_READINESS_INVALID/);assert.equal(f.calls.metadata,1);
  f.setMetadata(async()=>({}));await f.run();assert.equal(f.calls.summary,2);assert.equal(f.calls.metadata,2);
 }
 const f=fixture({group:true});f.setMetadata(async()=>{throw Error('persisted header unavailable');});await assert.rejects(f.run(),/persisted header unavailable/);assert.equal(f.calls.payload,0);
});

test('TT-SUMMARY05 changing group ownership invalidates the positive cache even with the same chat ID and live metadata object',async()=>{
 const f=fixture({group:true});await f.run();f.setGroup('group-two');await f.run();assert.equal(f.calls.summary,2);assert.equal(f.calls.metadata,2);assert.equal(f.calls.payload,0);
});

test('TT-SUMMARY06 scope is rechecked after a pending group metadata read',async()=>{
 const f=fixture({group:true}),entered=deferred(),gate=deferred();f.setMetadata(async()=>{entered.resolve();await gate.promise;return {};});
 const work=f.run();await entered.promise;f.setGroup('group-two');gate.resolve();await assert.rejects(work,/CHAT_STORAGE_CONTEXT_CHANGED/);
 f.setMetadata(async()=>({}));await f.run();assert.equal(f.calls.summary,2);assert.equal(f.calls.metadata,2);
});

test('TT-SUMMARY07 invalid or oversized summary structure does not silently become presence',async()=>{
 for(const rows of [[{},{}],[{file_name:'selected.jsonl',avatar:'Teacher.png',chat_items:'1'}],[{file_name:'selected.jsonl',avatar:['Teacher.png'],chat_items:1}],{error:'route failed'}]){
  const f=fixture();f.setProvider(()=>Response.json(rows));await assert.rejects(f.run(),/TT_CHAT_READINESS_INVALID/);assert.equal(f.calls.summary,1);assert.equal(f.calls.payload,0);
 }
});
