/** Standalone large-envelope regression; intentionally excluded from the
 * parallel node:test suite. A synthetic but valid unsigned legacy genesis uses
 * a long display name to exercise the real 64 MiB boundary with one record.
 * It is not a benchmark of ordinary character names or native host memory.
 * Usage: node --expose-gc scripts/verify_export_limit.mjs [sourceRoot] [results]
 */
import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
import {resolve,dirname} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {performance} from 'node:perf_hooks';
const root=resolve(process.argv[2]??resolve(dirname(fileURLToPath(import.meta.url)),'..'));
const moduleAt=path=>import(pathToFileURL(resolve(root,path)).href);
const [{initialState},{CampaignRepository,MemoryStorage,NS},{hashObject},{MAX_SAVE_BYTES,assertSaveResources}]=await Promise.all([
 moduleAt('src/core/rulesets.js'),moduleAt('src/core/repository.js'),moduleAt('src/core/crypto.js'),moduleAt('src/core/storage-contracts.js')]);
const results={source:root,node:process.version,description:'Synthetic valid legacy genesis; exact canonical envelope bytes, one record, sequential process.',cases:[]};
for(const offset of [0,1]){
 globalThis.gc?.();const start=performance.now();
 const state=await initialState();state.actors.pc_001.displayName='';
 const row={state,stateHash:'0'.repeat(64),event:null,command:null,createdFrom:null};
 const bundle={format:'jianghu-campaign-v2',namespace:NS,branchId:state.branchId,commits:[row]};
 const overhead=Buffer.byteLength(JSON.stringify({bundle,checksum:'0'.repeat(64)}));
 state.actors.pc_001.displayName='x'.repeat(MAX_SAVE_BYTES-overhead+offset);
 row.stateHash=await hashObject(state);const head={revision:0,recordHash:await hashObject(row)};
 // Read-only fixture avoids unrelated adapter-copy peaks. The repository still
 // validates the actual hashes, state, full replay and export resource gate.
 const storage={get:async key=>key==='head/branch-main'?head:key==='commit/branch-main/0'?row:null,
  set:async()=>{throw Error('UNEXPECTED_WRITE');},del:async()=>{throw Error('UNEXPECTED_DELETE');},list:async()=>['commit/branch-main/0','head/branch-main']};
 const repo=new CampaignRepository(storage);let envelope,error=null,importError=null;
 try{envelope=await repo.exportBundle();}catch(e){error=e instanceof Error?e.message:String(e);}
 if(offset===0){
  assert.equal(error,null);assert.ok(envelope);assertSaveResources(envelope);
  assert.equal(Buffer.byteLength(JSON.stringify(envelope)),MAX_SAVE_BYTES);
 }else if(envelope){
  try{await new CampaignRepository(new MemoryStorage()).importBundle(envelope);}catch(e){importError=e instanceof Error?e.message:String(e);}
 }
 const rowResult={offset,canonicalBytes:MAX_SAVE_BYTES+offset,exportOutcome:error??'EXPORTED',importError,
  passed:offset===0?!!envelope:error==='SAVE_RESOURCE_LIMIT',elapsedMs:performance.now()-start,rssBytes:process.memoryUsage().rss};
 results.cases.push(rowResult);console.log(JSON.stringify(rowResult));
 envelope=null;
}
results.passed=results.cases.every(x=>x.passed);results.maxRSSKiB=process.resourceUsage().maxRSS;
if(process.argv[3])await writeFile(resolve(process.argv[3]),JSON.stringify(results,null,2)+'\n');
assert.ok(results.passed,'Oversized export must be rejected before download; an exported envelope rejected by import is a regression');
