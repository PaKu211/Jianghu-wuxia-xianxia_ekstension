import test from 'node:test';
import assert from 'node:assert/strict';
import {CampaignRepository,MemoryStorage} from '../src/core/repository.js';
import {hashObject} from '../src/core/crypto.js';
const cmd=(s,id)=>({commandId:id,campaignId:s.campaignId,branchId:s.branchId,actorId:'pc_001',expectedRevision:s.revision,kind:'WAIT',payload:{ticks:1},origin:'manual-ui'});
class Count extends MemoryStorage {reads=0;writes=0;async get(k){this.reads++;return super.get(k);}async set(k,v){this.writes++;return super.set(k,v);}}
async function fixture(n=31){const kv=new MemoryStorage(),repo=new CampaignRepository(kv);let state=(await repo.create()).state;for(let i=0;i<n;i++){const r=await repo.dispatch(cmd(state,`id-${i}`));assert.ok(r.ok);state=r.nextState;}return {kv,state};}
function fresh(source,Class=Count){const kv=new Class();for(const [k,v] of source.data)kv.data.set(k,structuredClone(v));return kv;}
test('U7 cold audit reuses checked head and remains bounded to one history traversal',async()=>{
 const {kv:source,state}=await fixture();const kv=fresh(source);const repo=new CampaignRepository(kv);
 const result=await repo.dispatch(cmd(state,'new'));assert.ok(result.ok);assert.ok(kv.reads<=2*31+23,`reads=${kv.reads}`);assert.equal(kv.writes,3);
 assert.ok((await repo.verifyReplay()).ok);await kv.del('index/branch-main/id-0');await assert.rejects(repo.dispatch(cmd(result.nextState,'id-0')),/CORRUPT_IDEMPOTENCY_INDEX/);
});
test('U7 cold audit refuses head change during history traversal before any commit',async()=>{
 const {kv:source,state}=await fixture(17);
 class Changed extends Count {async get(k){const v=await super.get(k);if(k==='index/branch-main/id-0')this.data.set('head/branch-main',{revision:0,recordHash:'0'.repeat(64)});return v;}}
 const kv=fresh(source,Changed),repo=new CampaignRepository(kv);await assert.rejects(repo.dispatch(cmd(state,'new')),/IDENTITY_HEAD_CHANGED/);assert.equal(kv.writes,0);
});
test('U7 independently checks full checkpoint state against replay digest',async()=>{
 const {kv:source,state}=await fixture(31);const kv=fresh(source),row=await kv.get('commit/branch-main/16');row.state.logicalTick+=1;kv.data.set('commit/branch-main/16',row);
 // Forge the index as well, but do not change the independently replayed state digest.
 const idx=await kv.get('index/branch-main/id-15');idx.recordHash=await hashObject(row);kv.data.set('index/branch-main/id-15',idx);
 const repo=new CampaignRepository(kv);await assert.rejects(repo.dispatch(cmd(state,'new')));assert.equal(kv.writes,0);
});
test('U7 verified delta row digest remains mandatory even if its index agrees',async()=>{
 const {kv:source,state}=await fixture(32);const kv=fresh(source),row=await kv.get('commit/branch-main/1');row.rowHash='a'.repeat(64);kv.data.set('commit/branch-main/1',row);
 const idx=await kv.get('index/branch-main/id-0');idx.recordHash=row.rowHash;kv.data.set('index/branch-main/id-0',idx);
 const repo=new CampaignRepository(kv);await assert.rejects(repo.dispatch(cmd(state,'new')),/CORRUPT_DELTA/);assert.equal(kv.writes,0);
});
test('U7 verifies a genesis-only and fork-origin history without adding sidecar keys',async()=>{
 const {kv:source,state}=await fixture(0);const kv=fresh(source),repo=new CampaignRepository(kv);assert.ok((await repo.dispatch(cmd(state,'first'))).ok);
 const fork=await repo.fork({fromRevision:1,newBranchId:'other'});const other=new CampaignRepository(fresh(kv));assert.ok((await other.dispatch(cmd(fork.state,'first'))).ok);assert.ok((await other.verifyReplay('other')).ok);
});
