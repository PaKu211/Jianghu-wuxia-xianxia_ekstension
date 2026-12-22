import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {capabilities,currentHost} from '../src/host/adapters.js';
import {clearHostPrompt,publishHostPrompt,PROMPT_KEY,supportsNarration} from '../src/host/prompt.js';
import {CampaignRepository,NS} from '../src/core/repository.js';
import {captureRecentPlayerTurn} from '../src/ai/host-turn.js';
import {captureChatCheckpoint} from '../src/ai/chat-reconcile.js';
import {RELEASE_VERSION} from '../src/version.js';
const deferred=()=>{let resolve;const promise=new Promise(r=>resolve=r);return {promise,resolve};};
function stFixture(){
 const disk=new Map(),calls=[],state={chatId:'A',characterId:0,characters:[{name:'One',avatar:'one.png'},{name:'Two',avatar:'two.png'}],chatMetadata:{foreign:'keep'},chat:[]};
 const key=()=>state.groupId?`g:${state.chatId}`:`${state.characters[state.characterId].avatar}:${state.chatId}`;
 let save=async()=>disk.set(key(),structuredClone(state.chatMetadata));
 let read=async(path,opts)=>{const b=JSON.parse(opts.body);calls.push([path,b]);const k=path.includes('/group/')?`g:${b.id}`:`${b.avatar_url}:${b.file_name}`;return {ok:true,json:async()=>[{chat_metadata:structuredClone(disk.get(k)??{})}]};};
 const host={SillyTavern:{getContext:()=>({...state,saveMetadata:()=>save(),getRequestHeaders:()=>({'Content-Type':'application/json'})})},fetch:(...a)=>read(...a)};
 return {host,state,disk,calls,key,save:f=>{save=f;},read:f=>{read=f;}};
}
test('H04-01 fresh context wrappers preserve shared metadata and verify persisted namespace',async()=>{
 const f=stFixture(),a=await currentHost(f.host),b=await currentHost(f.host);
 assert.equal(capabilities(f.host).storageReady,true);
 await Promise.all([a.storage.set('a',1),b.storage.set('b',2)]);
 assert.deepEqual(f.disk.get(f.key())[NS],{a:1,b:2});assert.equal(f.state.chatMetadata.foreign,'keep');
 assert.deepEqual(f.calls[0],['/api/chats/get',{ch_name:'One',file_name:'A',avatar_url:'one.png'}]);
});
test('H04-02 stale wrapper rejects old-chat read, write and delete without touching new chat',async()=>{
 const f=stFixture(),a=await currentHost(f.host);f.state.chatId='B';f.state.chatMetadata={foreign:'new'};
 for(const op of [()=>a.storage.set('x',1),()=>a.storage.get('x'),()=>a.storage.del('x')])await assert.rejects(op,/CHAT_STORAGE_CONTEXT_CHANGED/);
 assert.deepEqual(f.state.chatMetadata,{foreign:'new'});assert.equal(f.disk.size,0);
});
test('H04-03 same chat filename but different character/group identity fails closed',async()=>{
 const f=stFixture(),a=await currentHost(f.host);f.state.characterId=1;await assert.rejects(a.storage.set('x',1),/CHAT_STORAGE_CONTEXT_CHANGED/);
 f.state.characterId=0;f.state.groupId='group-1';await assert.rejects(a.storage.get('x'),/CHAT_STORAGE_CONTEXT_CHANGED/);
 const g=await currentHost(f.host);await g.storage.set('g',1);assert.deepEqual(f.calls.at(-1),['/api/chats/group/get',{id:'A'}]);
});
test('H04-04 switch during awaited save rejects acknowledgement and queued write',async()=>{
 const f=stFixture(),a=await currentHost(f.host),started=deferred(),gate=deferred();
 f.save(async()=>{started.resolve();await gate.promise;});
 const first=a.storage.set('one',1),second=a.storage.set('two',2);
 const results=Promise.allSettled([first,second]);await started.promise;f.state.chatId='B';f.state.chatMetadata={};gate.resolve();
 const r=await results;assert.ok(r.every(x=>x.status==='rejected'));assert.deepEqual(f.state.chatMetadata,{});
});
test('H05-01 swallowed save failure blocks reads, subsequent writes and fresh adapter',async()=>{
 const f=stFixture(),a=await currentHost(f.host);f.save(async()=>{});
 await assert.rejects(a.storage.set('x',1),/ST_SAVE_UNCERTAIN_RELOAD_CHAT.*ST_READBACK_MISMATCH/);
 await assert.rejects(a.storage.get('x'),/UNCERTAIN/);await assert.rejects(a.storage.set('y',2),/UNCERTAIN/);
 await assert.rejects(currentHost(f.host),/UNCERTAIN/);assert.equal(f.disk.size,0);
});
test('H05-02 HTTP success with missing header is not persistence acknowledgement',async()=>{
 const f=stFixture(),a=await currentHost(f.host);f.read(async()=>({ok:true,json:async()=>({})}));
 await assert.rejects(a.storage.set('x',1),/ST_READBACK_INVALID_HEADER/);await assert.rejects(a.storage.list(),/UNCERTAIN/);
});
test('H05-03 switch during readback blocks acknowledgement and preserves new chat',async()=>{
 const f=stFixture(),a=await currentHost(f.host),started=deferred(),gate=deferred();
 f.read(async()=>{started.resolve();await gate.promise;return {ok:true,json:async()=>[{chat_metadata:{[NS]:{x:1}}}]};});
 const p=a.storage.set('x',1),result=assert.rejects(p,/UNCERTAIN/);await started.promise;f.state.chatId='B';f.state.chatMetadata={};gate.resolve();await result;assert.deepEqual(f.state.chatMetadata,{});
});
test('H05-04 real repository reload from mock disk retains exact state and replay hash',async()=>{
 const f=stFixture(),a=await currentHost(f.host),r=new CampaignRepository(a.storage);
 const created=await r.create({campaignId:'campaign_m751',seed:'0123456789abcdef0123456789abcdef'});
 const s=created.state;const result=await r.dispatch({campaignId:s.campaignId,branchId:s.branchId,commandId:'m751_wait',expectedRevision:0,actorId:'pc_001',origin:'manual-ui',kind:'WAIT',payload:{ticks:1}});
 assert.equal(result.ok,true,JSON.stringify(result));const before=await r.read(s.branchId);
 f.state.chatMetadata=structuredClone(f.disk.get(f.key()));const fresh=new CampaignRepository((await currentHost(f.host)).storage),after=await fresh.read(s.branchId);
 assert.equal(after.stateHash,before.stateHash);assert.equal((await fresh.verifyReplay(s.branchId)).revision,1);
});
test('H05-05 uncertain delete never reports success; no unrelated metadata removed',async()=>{
 const f=stFixture(),a=await currentHost(f.host);await a.storage.set('x',1);f.save(async()=>{});
 await assert.rejects(a.storage.del('x'),/UNCERTAIN/);assert.equal(f.disk.get(f.key())[NS].x,1);assert.equal(f.state.chatMetadata.foreign,'keep');
});
test('H06-01 TT incomplete or throwing handle never advertises storage ready',async()=>{
 for(const handle of [()=>({stableId:async()=> 'A'}),()=>{throw Error('not ready')}]){
  const host={__TAURITAVERN__:{api:{chat:{current:{handle}}}}};assert.equal(capabilities(host).platform,'tauritavern');assert.equal(capabilities(host).storageReady,false);await assert.rejects(currentHost(host));
 }
});
function ttFixture(){let id='A',ignore=false;const maps=new Map();const handle=()=>{const fixed=id;if(!maps.has(fixed))maps.set(fixed,new Map());const m=maps.get(fixed);return {stableId:async()=>fixed,store:{getJson:async p=>m.get(p.key)??null,setJson:async p=>{if(!ignore)m.set(p.key,p.value)},deleteJson:async p=>{if(!ignore)m.delete(p.key)},listKeys:async()=>[...m.keys()]}};};return {host:{__TAURITAVERN__:{api:{chat:{current:{handle}}}},SillyTavern:{getContext:()=>({chat:[{is_user:true,mes:'fake window'}]})}},switch:x=>id=x,ignore:()=>ignore=true,maps};}
test('H06-02 TT storage works but history capability is separate; no window fallback',async()=>{
 const f=ttFixture(),a=await currentHost(f.host);assert.equal(capabilities(f.host).storageReady,true);assert.equal(a.historyReady,false);
 await a.storage.set('a',1);assert.equal(await a.storage.get('a'),1);
 await assert.rejects(captureRecentPlayerTurn(a),/CHAT_HISTORY_UNAVAILABLE/);await assert.rejects(captureChatCheckpoint(a),/CHAT_HISTORY_UNAVAILABLE/);
 f.switch('B');await assert.rejects(a.storage.set('x',1),/CHAT_STORAGE_CONTEXT_CHANGED/);assert.equal(f.maps.get('B').size,0);
});
test('H06-03 TT failed readback quarantines stable ID across adapter recreation',async()=>{
 const f=ttFixture(),a=await currentHost(f.host);f.ignore();await assert.rejects(a.storage.set('x',1),/TT_READBACK_MISMATCH/);await assert.rejects(currentHost(f.host),/UNCERTAIN/);
});
test('H01/H02 contract: named SYSTEM slot, no scan, no mutation of foreign slots',async()=>{
 const slots=new Map([['foreign',{value:'keep'}]]),ctx={setExtensionPrompt:(key,value,position,depth,scan,role,filter)=>slots.set(key,{value,position,depth,scan,role,filter})};
 let live=true;assert.equal(publishHostPrompt(ctx,'HP 100 Qi 90',()=>live),true);const p=slots.get(PROMPT_KEY);assert.deepEqual([p.position,p.depth,p.scan,p.role],[1,0,false,0]);assert.equal(await p.filter(),true);live=false;assert.equal(await p.filter(),false);clearHostPrompt(ctx);assert.equal(slots.get(PROMPT_KEY).value,'');assert.equal(slots.get('foreign').value,'keep');assert.equal(publishHostPrompt({},'HP',()=>true),false);
});
test('H03 generation modes are explicit and unknown modes fail closed',()=>{
 for(const t of ['normal','swipe','continue','regenerate'])assert.equal(supportsNarration(t),true);
 for(const t of ['quiet','impersonate','dryRun','unknown',undefined])assert.equal(supportsNarration(t),false);
});
test('H09 manifest, package and UI release version agree',()=>{
 const json=p=>JSON.parse(fs.readFileSync(new URL(p,import.meta.url),'utf8'));
  assert.equal(json('../manifest.json').version,RELEASE_VERSION);assert.equal(json('../package.json').version,RELEASE_VERSION);assert.deepEqual(json('../manifest.json').hooks,{activate:'activate',enable:'enable',disable:'disable'});
});
test('H05-06 direct adapter without verified readback refuses production write',async()=>{
 const {SillyStorage}=await import('../src/host/adapters.js');const ctx={chatId:'a',chatMetadata:{},async saveMetadata(){}};
 const a=new SillyStorage(ctx);await assert.rejects(a.set('x',1),/ST_READBACK_UNAVAILABLE/);assert.deepEqual(ctx.chatMetadata,{});
});
test('H05-07 quarantine cannot be cleared by replacing metadata in same host session',async()=>{
 const f=stFixture(),a=await currentHost(f.host);f.save(async()=>{});await assert.rejects(a.storage.set('x',1),/UNCERTAIN/);
 f.state.chatMetadata={};await assert.rejects(currentHost(f.host),/UNCERTAIN/);
});
test('H06-04 TT marker without chat API does not silently downgrade to ST',async()=>{
 const f=stFixture();f.host.__TAURITAVERN__={};assert.equal(capabilities(f.host).platform,'tauritavern');assert.equal(capabilities(f.host).storageReady,false);await assert.rejects(currentHost(f.host),/TT_CHAT_HANDLE_UNAVAILABLE/);
});
