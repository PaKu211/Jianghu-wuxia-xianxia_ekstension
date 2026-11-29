/** Repeatable local benchmark. Byte ratios are JSON representation, not on-disk compression or LLM tokens. */
import {CampaignRepository,MemoryStorage} from '../src/core/repository.js';
import {performance} from 'node:perf_hooks';
import {writeFileSync} from 'node:fs';

const count=Number(process.env.JH_SAVE_BENCH_COUNT||320);
if(!Number.isSafeInteger(count)||count<32||count>3000)throw Error('INVALID_BENCH_COUNT');
const kv=new MemoryStorage(),repo=new CampaignRepository(kv);let s=(await repo.create()).state;
const t0=performance.now();
for(let n=0;n<count;n++){
  const r=await repo.dispatch({commandId:`bench-${n}`,campaignId:s.campaignId,branchId:s.branchId,
    actorId:'pc_001',expectedRevision:s.revision,kind:'WAIT',payload:{ticks:1},origin:'manual-ui'});
  if(!r.ok)throw Error(`COMMIT_FAILED_${n}`);s=r.nextState;
}
const writeDurationMs=performance.now()-t0;
const v1=await repo.exportBundle('branch-main',{format:'v1'});
const v2=await repo.exportBundle();
const v1Bytes=Buffer.byteLength(JSON.stringify(v1));
const v2Bytes=Buffer.byteLength(JSON.stringify(v2));
const physical=await kv.list();
const commitKeys=physical.filter(k=>k.startsWith('commit/'));
const physicalBytes=commitKeys.reduce((sum,key)=>sum+Buffer.byteLength(JSON.stringify(kv.data.get(key))),0);
const logicalBytes=v1.bundle.commits.reduce((sum,row)=>sum+Buffer.byteLength(JSON.stringify(row)),0);
const replay=await repo.verifyReplay();
const report={benchmark:'M4-LONG-CAMPAIGN',scenario:'WAIT 1 tick repeated',commands:count,
  checkpointInterval:16,legacyV1ExportBytes:v1Bytes,compactV2ExportBytes:v2Bytes,
  exportSavingsPercent:Number(((1-v2Bytes/v1Bytes)*100).toFixed(2)),
  rawRecordSavingsPercent:Number(((1-physicalBytes/logicalBytes)*100).toFixed(2)),
  compactToLegacyRatio:Number((v2Bytes/v1Bytes).toFixed(3)),
  replayMatched:replay.stateHash===v2.bundle.commits.at(-1).stateHash,
  elapsedWriteMs:Number(writeDurationMs.toFixed(1)),
  cautions:['JSON UTF-8 bytes only; host storage overhead and ZIP compressibility may differ',
    'No measurements of LLM billable tokens or native TauriTavern disk writes',
    'Elapsed duration is environment-specific and is not a mobile performance claim']};
if(process.argv.includes('--out'))writeFileSync(new URL('../docs/M4_SAVE_BENCHMARK.json',import.meta.url),JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify(report,null,2));
