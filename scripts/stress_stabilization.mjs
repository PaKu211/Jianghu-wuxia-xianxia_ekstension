/** Repeatable long-history campaign, crash/retry, V1/V2 and read/write counts.
 * Timings are informational, never a mobile/native host performance gate. */
import assert from 'node:assert/strict';
import {performance} from 'node:perf_hooks';
import {CampaignRepository,MemoryStorage} from '../src/core/repository.js';
import {canonical} from '../src/core/crypto.js';
const count=Number(process.env.JH_STABILIZATION_COUNT??512);
if(!Number.isSafeInteger(count)||count<64||count>2000)throw Error('INVALID_STRESS_COUNT');
class CountStorage extends MemoryStorage{reads=0;writes=0;async get(k){this.reads++;return super.get(k);}async set(k,v){this.writes++;return super.set(k,v);}}
const command=(s,id,ticks=1)=>({commandId:id,campaignId:s.campaignId,branchId:s.branchId,actorId:'pc_001',expectedRevision:s.revision,kind:'WAIT',payload:{ticks},origin:'manual-ui'});
async function run(){
 const kv=new CountStorage(),r=new CampaignRepository(kv);let s=(await r.create({campaignId:'stabilization-long',seed:'0123456789abcdef0123456789abcdef'})).state;let duplicates=0,rollbacks=0,denials=0;const start=performance.now();
 for(let i=0;i<count;i++){
  const c=command(s,'long-'+i,1+i%4),head=s.revision;
  if(i%97===0){kv.failOn='head/branch-main';await assert.rejects(r.dispatch(c),/INJECTED_STORAGE_FAILURE/);kv.failOn=null;assert.equal((await r.read()).state.revision,head);rollbacks++;}
  const x=await r.dispatch(c);assert.ok(x.ok,x.code);s=x.nextState;
  if(i%23===0){const retry=await r.dispatch(c);assert.ok(retry.duplicate);assert.equal(retry.stateHash,x.stateHash);duplicates++;const conflict=await r.dispatch({...c,payload:{ticks:c.payload.ticks+1}});assert.equal(conflict.code,'COMMAND_ID_CONFLICT');denials++;}
 }
 const commitMs=performance.now()-start,head=await r.read();assert.equal((await r.verifyReplay()).stateHash,head.stateHash);
 const v1=await r.exportBundle('branch-main',{format:'v1'}),v2=await r.exportBundle();const data={v1Bytes:Buffer.byteLength(JSON.stringify(v1)),v2Bytes:Buffer.byteLength(JSON.stringify(v2))};
 assert.ok(data.v2Bytes<data.v1Bytes);const importStats=[];
 for(const [format,bundle] of [['v1',v1],['v2',v2]]){const storage=new CountStorage(),dest=new CampaignRepository(storage),t=performance.now(),result=await dest.importBundle(bundle);assert.equal(result.stateHash,head.stateHash);assert.equal(storage.writes,2*count+2);importStats.push({format,writes:storage.writes,reads:storage.reads,ms:Math.round(performance.now()-t)});assert.equal((await dest.verifyReplay()).stateHash,head.stateHash);assert.equal(canonical(await dest.exportBundle('branch-main',{format})),canonical(bundle));}
 const headReads0=kv.reads;await r.read();const headReads=kv.reads-headReads0,historyReads0=kv.reads;await r.readRevision('branch-main',s.revision);const historyReads=kv.reads-historyReads0;assert.equal(historyReads,headReads+1);
 for(const rev of [0,1,15,16,17,63,64,count-1,count])assert.equal((await r.readRevision('branch-main',rev)).state.revision,rev);
 const fork=await r.fork({fromRevision:count-17,newBranchId:'long-fork'});const child=await r.dispatch(command(fork.state,'fork-first'));assert.ok(child.ok);assert.equal((await r.verifyReplay('long-fork')).stateHash,child.stateHash);assert.equal((await r.read()).stateHash,head.stateHash);
 return {hash:head.stateHash,revision:s.revision,tick:s.logicalTick,duplicates,rollbacks,denials,...data,headReads,historyReads,commitMs:Math.round(commitMs),importStats};
}
const a=await run(),b=await run();const deterministic=({commitMs,importStats,...rest})=>({...rest,importStats:importStats.map(({ms,...x})=>x)});assert.deepEqual(deterministic(a),deterministic(b));console.log(JSON.stringify({suite:'STABILIZATION_LONG_CAMPAIGN',pass:true,runs:[a,b],identical:true},null,2));
