import test from 'node:test';
import assert from 'node:assert/strict';
import {CampaignRepository,MemoryStorage} from '../src/core/repository.js';
const cmd=(s,id,ticks=1)=>({commandId:id,campaignId:s.campaignId,branchId:s.branchId,actorId:'pc_001',expectedRevision:s.revision,kind:'WAIT',payload:{ticks},origin:'manual-ui'});
const key=id=>`index/branch-main/${id}`;
class CountStorage extends MemoryStorage{reads=0;writes=0;async get(k){this.reads++;return super.get(k);}async set(k,v){this.writes++;return super.set(k,v);}}
async function history(n=3,kv=new CountStorage()){
 const repo=new CampaignRepository(kv);let state=(await repo.create()).state;
 for(let i=0;i<n;i++){const r=await repo.dispatch(cmd(state,`id-${i}`));assert.ok(r.ok);state=r.nextState;}
 return {repo,kv,state};
}
test('U6 warm historical missing index rejects repeated identity; explicit recovery restores exact receipt',async()=>{
 const {repo,kv,state}=await history(20),head=await kv.get('head/branch-main'),original=await kv.get(key('id-0'));
 await kv.del(key('id-0'));kv.writes=0;
 await assert.rejects(repo.dispatch(cmd(state,'id-0')), /CORRUPT_IDEMPOTENCY_INDEX/);assert.equal(kv.writes,0);
 assert.deepEqual(await kv.get('head/branch-main'),head);
 const repaired=await repo.recoverCommandIndexes();assert.equal(repaired.recovered,1);assert.deepEqual(await kv.get(key('id-0')),original);
 const retry=await repo.dispatch(cmd(state,'id-0'));assert.ok(retry.duplicate);assert.equal(retry.revision,1);
 assert.equal((await repo.dispatch(cmd(state,'id-0',2))).code,'COMMAND_ID_CONFLICT');assert.deepEqual(await kv.get('head/branch-main'),head);
 assert.ok((await repo.verifyReplay()).ok);assert.equal((await repo.recoverCommandIndexes()).recovered,0);
});
test('U6 cold adapter audits committed history and refuses deleted historical index',async()=>{
 const {kv,state}=await history(20);await kv.del(key('id-0'));
 const fresh=new CountStorage();for(const [k,v] of kv.data)fresh.data.set(k,structuredClone(v));
 const repo=new CampaignRepository(fresh);await assert.rejects(repo.dispatch(cmd(state,'id-0')), /CORRUPT_HISTORY_INDEX/);assert.equal(fresh.writes,0);
 assert.equal((await repo.recoverCommandIndexes()).recovered,1);assert.ok((await repo.dispatch(cmd(state,'id-0'))).duplicate);
});
test('U6 wrong index revision cannot turn a committed identity into a new action',async()=>{
 const {repo,kv,state}=await history();const index=await kv.get(key('id-0'));await kv.set(key('id-0'),{...index,revision:2});
 kv.writes=0;await assert.rejects(repo.dispatch(cmd(state,'id-0')), /CORRUPT_IDEMPOTENCY_INDEX/);assert.equal(kv.writes,0);
 await assert.rejects(repo.recoverCommandIndexes(),/CORRUPT_HISTORY_INDEX/);assert.equal(kv.writes,0);
});
test('U6 shared warm cache keeps steady-state storage reads bounded across repositories',async()=>{
 const {repo,kv,state}=await history(64);const other=new CampaignRepository(kv);kv.reads=0;
 const next=await other.dispatch(cmd(state,'new-id'));assert.ok(next.ok);assert.ok(kv.reads<=12,`warm reads=${kv.reads}`);
 await kv.del(key('new-id'));await assert.rejects(repo.dispatch(cmd(next.nextState,'new-id')),/CORRUPT_IDEMPOTENCY_INDEX/);
});
test('U6 repair preflights entire history and never overwrites present corrupt indexes',async()=>{
 const {repo,kv}=await history(20);await kv.del(key('id-0'));const bad=await kv.get(key('id-15'));await kv.set(key('id-15'),{...bad,fingerprint:'broken'});
 kv.writes=0;await assert.rejects(repo.recoverCommandIndexes(),/CORRUPT_HISTORY_INDEX/);assert.equal(kv.writes,0);assert.equal(await kv.get(key('id-0')),null);
});
test('U6 repair does not trust corrupt journal and is retryable after partial write failure',async()=>{
 const {repo,kv}=await history(20);await kv.del(key('id-0'));await kv.del(key('id-1'));
 const original=await kv.get('commit/branch-main/3');const bad=structuredClone(original);bad.event.payload.summary='forged';await kv.set('commit/branch-main/3',bad);kv.writes=0;
 await assert.rejects(repo.recoverCommandIndexes());assert.equal(kv.writes,0);await kv.set('commit/branch-main/3',original);
 kv.failOn=key('id-1');await assert.rejects(repo.recoverCommandIndexes(),/INJECTED_STORAGE_FAILURE/);assert.ok(await kv.get(key('id-0')));assert.equal(await kv.get(key('id-1')),null);
 kv.failOn=null;assert.equal((await repo.recoverCommandIndexes()).recovered,1);assert.ok((await repo.verifyReplay()).ok);
});
test('U6 fork identities are branch-local and branch switches rebuild the cold cache',async()=>{
 const {repo,kv,state}=await history(3);const fork=await repo.fork({fromRevision:2,newBranchId:'alt'});
 assert.ok((await repo.dispatch(cmd(fork.state,'id-0'))).ok);await kv.del(key('id-0'));
 await assert.rejects(repo.dispatch(cmd(state,'id-0')),/CORRUPT_HISTORY_INDEX/);assert.equal((await repo.read('alt')).state.revision,3);
});
test('U6 import both wire formats seeds identity cache without persisting a sidecar',async()=>{
 const {repo}=await history(17);
 for(const format of ['v1','v2']){const bundle=await repo.exportBundle('branch-main',{format}),kv=new CountStorage(),dest=new CampaignRepository(kv),head=await dest.importBundle(bundle);
  assert.equal((await kv.list()).length,36);await kv.del(key('id-0'));await assert.rejects(dest.dispatch(cmd(head.state,'id-0')),/CORRUPT_IDEMPOTENCY_INDEX/);assert.equal((await dest.recoverCommandIndexes()).recovered,1);assert.deepEqual(await dest.exportBundle('branch-main',{format}),bundle);
 }
});
test('U6 failed publication never claims an orphan identity committed',async()=>{
 const {repo,kv,state}=await history();kv.failOn='head/branch-main';await assert.rejects(repo.dispatch(cmd(state,'orphan')));kv.failOn=null;
 const r=await repo.dispatch(cmd(state,'other'));assert.ok(r.ok);assert.ok((await repo.dispatch(cmd(r.nextState,'orphan'))).ok);assert.ok((await repo.verifyReplay()).ok);
});
