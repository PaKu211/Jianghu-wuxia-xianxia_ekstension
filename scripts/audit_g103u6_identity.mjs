import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {performance} from 'node:perf_hooks';
const [oldRoot,newRoot]=process.argv.slice(2);if(!oldRoot||!newRoot)throw Error('Usage: node audit_g103u6_identity.mjs OLD_ROOT NEW_ROOT');
const load=root=>import(pathToFileURL(resolve(root,'src/core/repository.js')).href);
const old=await load(oldRoot),current=await load(newRoot);
const cmd=(s,id,ticks=1)=>({commandId:id,campaignId:s.campaignId,branchId:s.branchId,actorId:'pc_001',expectedRevision:s.revision,kind:'WAIT',payload:{ticks},origin:'manual-ui'});
async function history(R,n){const kv=new R.MemoryStorage(),repo=new R.CampaignRepository(kv);let state=(await repo.create({campaignId:'u6-audit',seed:'u6-audit'})).state;for(let i=0;i<n;i++){const r=await repo.dispatch(cmd(state,`id-${i}`));assert.ok(r.ok);state=r.nextState;}return {kv,repo,state};}
const baseline=await history(old,2);await baseline.kv.del('index/branch-main/id-0');const duplicate=await baseline.repo.dispatch(cmd(baseline.state,'id-0'));assert.equal(duplicate.code,'COMMITTED');assert.equal(duplicate.revision,3);await assert.rejects(baseline.repo.verifyReplay(),/CORRUPT_HISTORY_INDEX/);
const fixed=await history(current,2);await fixed.kv.del('index/branch-main/id-0');await assert.rejects(fixed.repo.dispatch(cmd(fixed.state,'id-0')),/CORRUPT_IDEMPOTENCY_INDEX/);assert.equal((await fixed.repo.read()).state.revision,2);assert.equal((await fixed.repo.recoverCommandIndexes()).recovered,1);assert.equal((await fixed.repo.dispatch(cmd(fixed.state,'id-0'))).duplicate,true);assert.ok((await fixed.repo.verifyReplay()).ok);
const measurements=[];
for(const n of [16,128,512]){
 const source=await history(old,n);const snapshot=[...source.kv.data];
 for(const [version,R] of [['alpha.71',old],['alpha.72',current]]){
  class Count extends R.MemoryStorage{reads=0;writes=0;async get(k){this.reads++;return super.get(k);}async set(k,v){this.writes++;return super.set(k,v);}}
  const kv=new Count();for(const [k,v] of snapshot)kv.data.set(k,structuredClone(v));const repo=new R.CampaignRepository(kv);
  let start=performance.now();let r=await repo.dispatch(cmd(source.state,'cold'));assert.ok(r.ok);const cold={reads:kv.reads,writes:kv.writes,ms:performance.now()-start};
  let s=r.nextState;for(let i=0;i<15;i++){r=await repo.dispatch(cmd(s,`pad-${i}`));assert.ok(r.ok);s=r.nextState;}
  kv.reads=kv.writes=0;start=performance.now();r=await repo.dispatch(cmd(s,'warm'));assert.ok(r.ok);const warm={reads:kv.reads,writes:kv.writes,ms:performance.now()-start};
  measurements.push({n,version,cold,warm,hash:r.stateHash,keys:(await kv.list()).length});
 }
 const [a,b]=measurements.slice(-2);assert.equal(a.hash,b.hash);assert.equal(a.keys,b.keys);assert.deepEqual([a.warm.reads,a.warm.writes],[b.warm.reads,b.warm.writes]);
}
console.log(JSON.stringify({baseline:{duplicate:'COMMITTED',revision:3,audit:'CORRUPT_HISTORY_INDEX'},fixed:{duplicate:'CORRUPT_IDEMPOTENCY_INDEX',revision:2,repaired:1,retry:'duplicate receipt',audit:'PASS'},measurements},null,2));
