import test from 'node:test';
import assert from 'node:assert/strict';
import {setImmediate as nextTurn} from 'node:timers/promises';
import {CampaignRepository,MemoryStorage,NS} from '../src/core/repository.js';
import {currentHost,SillyStorage} from '../src/host/adapters.js';
import {encodeTauriKey,decodeTauriKey,isMissingTauriEntry} from '../src/host/tauri-key-codec.js';
import {clone} from '../src/core/crypto.js';

const missing=key=>{const text=`Chat store entry not found: /native/chat/${NS}/${key}.json`;return new Error(`Not found: ${text}`,{cause:{NotFound:text}});};
function nativeFixture({strict=true}={}){
 let id='A',failure=null;const maps=new Map(),calls=[];
 const mapFor=name=>{if(!maps.has(name))maps.set(name,new Map());return maps.get(name);};
 function check(key){assert.ok(typeof key==='string');if(strict){assert.match(key,/^[a-zA-Z0-9_.-]+$/);assert.ok(Buffer.byteLength(key+'.json')<=255);}}
 const handle=()=>{const fixed=id,map=mapFor(fixed);return {stableId:async()=>fixed,store:{
  getJson:async({namespace,key})=>{assert.equal(namespace,NS);check(key);calls.push(['get',fixed,key]);if(failure)throw failure(key);if(!map.has(key))throw missing(key);return clone(map.get(key));},
  setJson:async({namespace,key,value})=>{assert.equal(namespace,NS);check(key);calls.push(['set',fixed,key]);map.set(key,clone(value));},
  deleteJson:async({namespace,key})=>{assert.equal(namespace,NS);check(key);calls.push(['del',fixed,key]);if(!map.has(key))throw missing(key);map.delete(key);},
  listKeys:async({namespace})=>{assert.equal(namespace,NS);calls.push(['list',fixed]);return [...map.keys()];}
 }};};
 const host={__TAURITAVERN__:{api:{chat:{current:{handle}}}}};
 return {host,maps,calls,map:()=>mapFor(id),switchTo:name=>{id=name;},failWith:fn=>{failure=fn;}};
}
const cmd=(s,id='native-wait',ticks=1)=>({commandId:id,campaignId:s.campaignId,branchId:s.branchId,actorId:'pc_001',origin:'manual-ui',expectedRevision:s.revision,kind:'WAIT',payload:{ticks}});

test('E3 native filename codec is reversible, lowercase and bounded for longest journal IDs',()=>{
 const identifiers=['A','a','_','-','branch-main','A_9-z'.repeat(16),'_'.repeat(80),'Z'.repeat(80)];
 const keys=['chat-reconcile/v1','settings','note/界😀',...identifiers.flatMap(a=>[`head/${a}`,`commit/${a}/9007199254740991`,...identifiers.map(b=>`index/${a}/${b}`)])];
 const physical=keys.map(encodeTauriKey);
 assert.equal(new Set(physical).size,keys.length);assert.equal(new Set(physical.map(x=>x.toLowerCase())).size,keys.length);
 for(let i=0;i<keys.length;i++){assert.match(physical[i],/^[a-z0-9_.-]+$/);assert.ok(physical[i].length+5<=255);assert.equal(decodeTauriKey(physical[i]),keys[i]);}
 for(const value of ['jh1.h.ab','JH1.h.aa','jh1.x.686561642f41','jh1.x.ff'])assert.throws(()=>decodeTauriKey(value),/TT_STORAGE_KEY_ENCODING_INVALID/);
 assert.throws(()=>encodeTauriKey('\ud800'),/ENCODING_INVALID/);assert.throws(()=>encodeTauriKey('x'.repeat(200)),/KEY_TOO_LONG/);
});

test('E3 native NotFound normalization is exact and never swallows missing-chat or corruption failures',()=>{
 const key=encodeTauriKey('head/branch-main');assert.equal(isMissingTauriEntry(missing(key),key),true);
 for(const error of [new Error(missing(key).message),new Error('unavailable',{cause:{NotFound:'Chat not found: A'}}),new Error('bad JSON',{cause:{BadRequest:`Chat store entry contains invalid JSON /${key}.json`}}),missing('other'),new Error('mixed',{cause:{NotFound:`Chat store entry not found: /${key}.json`,Unauthorized:true}})])assert.equal(isMissingTauriEntry(error,key),false);
});

test('E3 strict native-shaped store supports real repository create/commit/replay and idempotent missing deletion',async()=>{
 const f=nativeFixture(),storage=(await currentHost(f.host)).storage,repo=new CampaignRepository(storage);
 assert.equal(await storage.get('chat-reconcile/v1'),null);await storage.del('chat-reconcile/v1');await storage.del('chat-reconcile/v1');
 const base=await repo.create({campaignId:'native-codec'}),command=cmd(base.state),result=await repo.dispatch(command);assert.ok(result.ok);
 assert.equal((await repo.dispatch(command)).duplicate,true);assert.equal((await repo.verifyReplay()).stateHash,result.stateHash);
 await storage.set('chat-reconcile/v1',{version:1});assert.deepEqual(await storage.get('chat-reconcile/v1'),{version:1});
 assert.ok((await storage.list()).includes('head/branch-main'));assert.ok((await storage.list()).includes('chat-reconcile/v1'));
 for(const key of f.map().keys())assert.ok(key.startsWith('jh1.'));
 const target=new CampaignRepository((await currentHost(nativeFixture().host)).storage);assert.equal((await target.importBundle(await repo.exportBundle())).stateHash,result.stateHash);
});

test('E3 longest branch and command keys persist without native filename overflow',async()=>{
 const f=nativeFixture(),repo=new CampaignRepository((await currentHost(f.host)).storage),branchId='A_-z9'.repeat(16),commandId='Z_-a0'.repeat(16);
 const base=await repo.create({branchId}),result=await repo.dispatch(cmd(base.state,commandId));assert.ok(result.ok);
 assert.equal((await repo.verifyReplay(branchId)).stateHash,result.stateHash);
 const list=await repo.storage.list();assert.ok(list.includes(`index/${branchId}/${commandId}`));
 assert.ok([...f.map().keys()].every(key=>key.length<=250));
});

test('E3 raw logical keys from older unrestricted backends remain readable and are not silently migrated',async()=>{
 const f=nativeFixture({strict:false});f.map().set('head/old-branch',{revision:0});f.map().set('settings',{old:true});
 const storage=(await currentHost(f.host)).storage;assert.deepEqual(await storage.get('head/old-branch'),{revision:0});
 await storage.set('head/old-branch',{revision:1});assert.deepEqual(f.map().get('head/old-branch'),{revision:1});assert.equal(f.map().has(encodeTauriKey('head/old-branch')),false);
 await storage.set('head/new-branch',{revision:2});assert.ok(f.map().has(encodeTauriKey('head/new-branch')));
 assert.deepEqual(await storage.list(),['head/new-branch','head/old-branch','settings']);
});

test('E3 ambiguous encoded/raw aliases and invalid native JSON fail closed',async()=>{
 const f=nativeFixture({strict:false});f.map().set('head/branch-main',1);f.map().set(encodeTauriKey('head/branch-main'),2);
 const storage=(await currentHost(f.host)).storage;await assert.rejects(storage.get('head/branch-main'),/TT_STORAGE_KEY_COLLISION/);
 const g=nativeFixture(),other=(await currentHost(g.host)).storage;g.map().set(encodeTauriKey('head/branch-main'),{});g.failWith(()=>new Error('invalid native JSON',{cause:{BadRequest:'Chat store entry contains invalid JSON'}}));
 await assert.rejects(other.get('head/branch-main'),/invalid native JSON/);assert.equal(g.calls.filter(x=>x[0]==='set').length,0);
});

test('E3 absent native entries are checked by fresh lists without expected-error invocations or negative caching',async()=>{
 const f=nativeFixture(),a=(await currentHost(f.host)).storage,b=(await currentHost(f.host)).storage;
 assert.equal(await a.get('chat-reconcile/v1'),null);assert.equal(await a.get('chat-reconcile/v1'),null);await a.del('chat-reconcile/v1');
 assert.equal(f.calls.filter(x=>x[0]==='get'||x[0]==='del').length,0);
 await b.set('chat-reconcile/v1',{version:1});assert.deepEqual(await a.get('chat-reconcile/v1'),{version:1});
 const beforeGets=f.calls.filter(x=>x[0]==='get').length;await a.del('chat-reconcile/v1');assert.equal(await a.get('chat-reconcile/v1'),null);
 assert.equal(f.calls.filter(x=>x[0]==='get').length,beforeGets,'deletion is verified by a fresh native list rather than an intentional NotFound');
});

test('E3 same native chat serializes whole repository transactions across fresh adapter instances',async()=>{
 const f=nativeFixture(),a=new CampaignRepository((await currentHost(f.host)).storage),slow=(await currentHost(f.host)).storage,b=new CampaignRepository(slow);
 assert.equal(a.writeQueue,b.writeQueue);
 const base=await a.create();let release,started;const gate=new Promise(r=>{release=r;}),waiting=new Promise(r=>{started=r;}),original=slow.set.bind(slow);
 slow.set=async(key,value)=>{if(key==='commit/branch-main/1'){started();await gate;}return original(key,value);};
 const pending=b.dispatch(cmd(base.state,'held-native',2));await waiting;
 let settled=false;const competing=a.dispatch(cmd(base.state,'later-native',1)).then(value=>{settled=true;return value;});
 await nextTurn();assert.equal(settled,false);release();const first=await pending,last=await competing;
 assert.ok(first.ok);assert.equal(last.ok,false);assert.equal(last.code,'REVISION_CONFLICT');assert.equal((await a.read()).stateHash,first.stateHash);
 assert.equal(await a.storage.get('index/branch-main/later-native'),null);assert.equal((await a.verifyReplay()).stateHash,first.stateHash);
});

test('E3 repository scopes share one chat, isolate other chats/hosts, and retain custom adapter fallback',async()=>{
 const f=nativeFixture(),a=new CampaignRepository((await currentHost(f.host)).storage);f.switchTo('B');const b=new CampaignRepository((await currentHost(f.host)).storage);assert.notEqual(a.writeQueue,b.writeQueue);
 f.switchTo('A');const again=new CampaignRepository((await currentHost(f.host)).storage);assert.equal(a.writeQueue,again.writeQueue);
 const other=new CampaignRepository((await currentHost(nativeFixture().host)).storage);assert.notEqual(a.writeQueue,other.writeQueue);
 const ctx={chatId:'A',chatMetadata:{},saveMetadata:async()=>{}};const stA=new CampaignRepository(new SillyStorage(ctx,{allowUnverifiedTestStorage:true})),stB=new CampaignRepository(new SillyStorage(ctx,{allowUnverifiedTestStorage:true}));assert.equal(stA.writeQueue,stB.writeQueue);
 const memory=new MemoryStorage();assert.equal(new CampaignRepository(memory).writeQueue,new CampaignRepository(memory).writeQueue);assert.notEqual(new CampaignRepository(new MemoryStorage()).writeQueue,new CampaignRepository(new MemoryStorage()).writeQueue);
});
