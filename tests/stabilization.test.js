import test from 'node:test';
import assert from 'node:assert/strict';
import {CampaignRepository,MemoryStorage,CHECKPOINT_INTERVAL} from '../src/core/repository.js';
import {hashObject,clone} from '../src/core/crypto.js';
import {replay} from '../src/core/kernel.js';
const cmd=(s,id,ticks=1)=>({commandId:id,campaignId:s.campaignId,branchId:s.branchId,actorId:'pc_001',expectedRevision:s.revision,kind:'WAIT',payload:{ticks},origin:'manual-ui'});
class CountStorage extends MemoryStorage {
 reads=0; writes=0; keys=[];
 async get(k){this.reads++;return super.get(k);}
 async set(k,v){this.writes++;this.keys.push(k);return super.set(k,v);}
}
class BatchStorage extends CountStorage {
 batches=0;
 async setMany(entries,{expected=[]}={}){
  this.batches++;
  for(const {key,value} of expected)assert.deepEqual(await this.get(key),value);
  const next=new Map(this.data);
  for(const {key,value} of entries)next.set(key,clone(value));
  this.data=next;
 }
}
async function history(n=17){
 const kv=new MemoryStorage(),repo=new CampaignRepository(kv);const genesis=(await repo.create()).state;let s=genesis;const events=[];
 for(let i=0;i<n;i++){const r=await repo.dispatch(cmd(s,`stable-${i}`));assert.ok(r.ok,r.code);s=r.nextState;events.push(r.events[0]);}
 return {kv,repo,genesis,s,events};
}
async function badDelta(row){return {codec:'jianghu-delta-v1',branchId:row.state.branchId,revision:row.state.revision,stateHash:row.stateHash,event:row.event,command:row.command,createdFrom:row.createdFrom,rowHash:await hashObject(row)};}
test('STAB-01 non-checkpoint encoding of a required checkpoint is rejected before any import write',async()=>{
 const {repo}=await history();const v2=await repo.exportBundle();const row=v2.bundle.commits[CHECKPOINT_INTERVAL];v2.bundle.commits[CHECKPOINT_INTERVAL]=await badDelta(row);v2.checksum=await hashObject(v2.bundle);
 for(const Store of [CountStorage,BatchStorage]){const kv=new Store(),dest=new CampaignRepository(kv);await assert.rejects(dest.importBundle(v2),/CORRUPT_DELTA/);assert.equal(kv.writes,0);assert.equal(kv.batches??0,0);assert.deepEqual(await kv.list(),[]);assert.equal(await dest.read(),null);assert.ok((await dest.importBundle(await repo.exportBundle())).stateHash);}
});
test('STAB-02 a required checkpoint at the head is also rejected for both physical storage paths',async()=>{
 const {repo}=await history(16);const v2=await repo.exportBundle();v2.bundle.commits[16]=await badDelta(v2.bundle.commits[16]);v2.checksum=await hashObject(v2.bundle);
 for(const Store of [CountStorage,BatchStorage]){const kv=new Store();await assert.rejects(new CampaignRepository(kv).importBundle(v2),/CORRUPT_DELTA/);assert.deepEqual(await kv.list(),[]);}
});
test('STAB-03 cold audit, export, fork, repair and compaction reject a malformed older checkpoint hidden behind a valid head',async()=>{
 const {repo,kv}=await history(32);const key='commit/branch-main/16';const original=await kv.get(key);await kv.set(key,await badDelta(original));assert.equal((await repo.read()).state.revision,32);
 const before=clone([...kv.data]);for(const operation of [()=>repo.verifyReplay(),()=>repo.exportBundle(),()=>repo.fork({fromRevision:32,newBranchId:'bad'}),()=>repo.recoverCommandIndexes(),()=>repo.compactHistory()]){await assert.rejects(operation(),/CORRUPT_DELTA/);assert.deepEqual([...kv.data],before);}
 await kv.set(key,original);assert.ok((await repo.verifyReplay()).ok);
});
test('STAB-04 staged imports write each record and index exactly once, preserve both formats, and retry after head publication failure',async()=>{
 const {repo,s}=await history(17);for(const format of ['v1','v2']){const w=await repo.exportBundle('branch-main',{format}),kv=new CountStorage(),target=new CampaignRepository(kv);kv.failOn='head/branch-main';await assert.rejects(target.importBundle(w),/INJECTED_STORAGE_FAILURE/);assert.equal(await target.read(),null);kv.failOn=null;kv.keys=[];kv.writes=0;const restored=await target.importBundle(w);assert.deepEqual(restored.state,s);assert.equal(kv.writes,36);assert.equal(new Set(kv.keys).size,kv.keys.length);assert.equal(kv.keys.at(-1),'head/branch-main');assert.deepEqual(await target.exportBundle('branch-main',{format}),w);assert.ok((await target.verifyReplay()).ok);}
});
test('STAB-05 replay captures later events before awaiting the first digest, and does not mutate inputs',async()=>{
 const {genesis,s,events}=await history(3);const batch=clone(events),start=clone(genesis);const running=replay(start,batch);batch[1].payload.summary='late mutation';batch[2].payload.changes=[];start.logicalTick=999;assert.deepEqual(await running,s);assert.deepEqual(await replay(genesis,events),s);assert.notEqual(batch[1].payload.summary,events[1].payload.summary);
});
test('STAB-06 historical head read avoids duplicate checkpoint reconstruction but still validates the index',async()=>{
 const {repo,kv,s}=await history(31);const count=new CountStorage();count.data=new Map(clone([...kv.data]));const r=new CampaignRepository(count);await r.read();const base=count.reads;count.reads=0;assert.deepEqual((await r.readRevision('branch-main',31)).state,s);assert.equal(count.reads,base+1);await count.del('index/branch-main/stable-30');await assert.rejects(r.readRevision('branch-main',31),/CORRUPT_HISTORY_INDEX/);assert.ok((await repo.verifyReplay()).ok);
});
test('STAB-07 non-aligned fork origin and legacy full snapshots remain readable across checkpoint boundaries',async()=>{
 const {repo}=await history(17);const fork=await repo.fork({fromRevision:7,newBranchId:'fork-unaligned'});let s=fork.state;for(let i=0;i<12;i++){const r=await repo.dispatch(cmd(s,'fork-'+i));assert.ok(r.ok);s=r.nextState;}
 for(const format of ['v1','v2']){const bundle=await repo.exportBundle('fork-unaligned',{format});for(const Store of [CountStorage,BatchStorage]){const r=new CampaignRepository(new Store());const head=await r.importBundle(bundle);assert.deepEqual(head.state,s);assert.deepEqual((await r.readRevision('fork-unaligned',7)).state,fork.state);assert.equal((await r.verifyReplay('fork-unaligned')).stateHash,head.stateHash);}}
});
