import {CampaignRepository,MemoryStorage} from '../src/core/repository.js';
import {performance} from 'node:perf_hooks';
import {writeFileSync} from 'node:fs';
import {hashObject} from '../src/core/crypto.js';

const total=Number(process.env.JH_STRESS_COUNT||10000),start=performance.now();
const kv=new MemoryStorage(),repo=new CampaignRepository(kv);
let state=(await repo.create({campaignId:'stress-campaign',branchId:'branch-main'})).state;
let failures=0;
for(let i=0;i<total;i++){
 const cmd={commandId:`cmd-stress-${i}`,campaignId:state.campaignId,branchId:state.branchId,actorId:'pc_001',expectedRevision:state.revision,kind:'WAIT',payload:{ticks:1},origin:'manual-ui'};
 const r=await repo.dispatch(cmd);
 if(!r.ok)throw new Error(`Failure ${i}: ${r.code}`);
 state=r.nextState;
 if((i+1)%2000===0 || (process.env.JH_DEBUG_STRESS==='1' && (i+1)>=5900 && (i+1)%50===0))console.log(`${i+1}/${total} commits, ${(performance.now()-start).toFixed(0)} ms; heap=${Math.round(process.memoryUsage().heapUsed/1024/1024)}MiB`);
}
if(process.env.JH_DEBUG_STRESS==='1')console.log(`VERIFY_START ${total}`);
const replay=await repo.verifyReplay();
if(replay.revision!==total||replay.stateHash!==await hashObject(state)||state.logicalTick!==total)throw Error('STRESS_REPLAY_DRIFT');
const report={testId:'M1-T25',total,revision:state.revision,tick:state.logicalTick,replayHash:replay.stateHash,storageKeys:(await kv.list()).length,ms:Number((performance.now()-start).toFixed(1)),rssBytes:process.memoryUsage().rss,failures};
// Keep the repository reproducible: timed benchmark snapshots are opt-in,
// since durations and RSS necessarily vary across machines and runs.
if(process.env.JH_WRITE_STRESS_RESULT==='1')
 writeFileSync(new URL('../docs/STRESS_RESULT.json',import.meta.url),JSON.stringify(report,null,2));
console.log(JSON.stringify(report,null,2));
