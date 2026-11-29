import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {performance} from 'node:perf_hooks';
const [oldRoot,newRoot]=process.argv.slice(2);if(!oldRoot||!newRoot)throw Error('Usage: node audit_g103u7_cold.mjs OLD_ROOT NEW_ROOT');
const load=root=>import(pathToFileURL(resolve(root,'src/core/repository.js')).href);
const versions=[await load(oldRoot),await load(newRoot)];
const cmd=(s,id)=>({commandId:id,campaignId:s.campaignId,branchId:s.branchId,actorId:'pc_001',expectedRevision:s.revision,kind:'WAIT',payload:{ticks:1},origin:'manual-ui'});
let digestCalls=0;const subtle=crypto.subtle,original=subtle.digest.bind(subtle);Object.defineProperty(subtle,'digest',{configurable:true,value:(...args)=>{digestCalls++;return original(...args);}});
const results=[];
for(const n of [16,127,512]){
 const source=new versions[0].MemoryStorage(),base=new versions[0].CampaignRepository(source);let state=(await base.create({campaignId:'u7-cold',seed:'u7-cold'})).state;
 for(let i=0;i<n;i++){const r=await base.dispatch(cmd(state,`id-${i}`));assert.ok(r.ok);state=r.nextState;}
 const rows=[];
 for(let trial=0;trial<4;trial++)for(const v of trial%2?[1,0]:[0,1]){
  const R=versions[v];class Count extends R.MemoryStorage{reads=0;writes=0;async get(k){this.reads++;return super.get(k);}async set(k,x){this.writes++;return super.set(k,x);}}
  const kv=new Count();for(const [k,val] of source.data)kv.data.set(k,structuredClone(val));const repo=new R.CampaignRepository(kv);
  digestCalls=0;let t=performance.now();const r=await repo.dispatch(cmd(state,'cold'));assert.ok(r.ok);const cold={ms:performance.now()-t,reads:kv.reads,writes:kv.writes,digests:digestCalls};
  kv.reads=kv.writes=digestCalls=0;t=performance.now();const warm=await repo.dispatch(cmd(r.nextState,'warm'));assert.ok(warm.ok);const warmMetrics={ms:performance.now()-t,reads:kv.reads,writes:kv.writes,digests:digestCalls};
  assert.ok((await repo.verifyReplay()).ok);const bundle=await repo.exportBundle();rows.push({version:v,trial,cold,warm:warmMetrics,hash:warm.stateHash,checksum:bundle.checksum,keys:kv.data.size});
 }
 for(const row of rows){assert.equal(row.hash,rows[0].hash);assert.equal(row.checksum,rows[0].checksum);assert.equal(row.keys,rows[0].keys);assert.equal(row.warm.reads,rows[0].warm.reads);assert.equal(row.warm.writes,3);assert.equal(row.cold.writes,3);}
 const median=xs=>{const a=xs.slice().sort((a,b)=>a-b);return (a[1]+a[2])/2;};
 const summary=[0,1].map(v=>{const r=rows.filter(x=>x.version===v);return {version:v===0?'alpha.72':'alpha.73',coldMs:median(r.map(x=>x.cold.ms)),coldReads:r[0].cold.reads,coldDigests:r[0].cold.digests,warmReads:r[0].warm.reads,warmDigests:r[0].warm.digests};});
 results.push({n,summary,rows});console.error(JSON.stringify({n,summary}));
}
console.log(JSON.stringify({samples:4,results},null,2));
