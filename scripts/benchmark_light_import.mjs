/** Import a supplied synthetic save in an isolated Node process. Run with --expose-gc.
 * The first-write sample is taken after all validation and before persisted rows.
 * This is retained JS heap, not native WebView RAM or maximum working set. */
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {performance} from 'node:perf_hooks';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const file=process.argv[2];if(!file||!globalThis.gc)throw Error('USAGE: node --expose-gc scripts/benchmark_light_import.mjs SAVE.json [SOURCE_ROOT]');
const path=process.argv[3]?pathToFileURL(resolve(process.argv[3],'src/core/repository.js')).href:new URL('../src/core/repository.js',import.meta.url).href;
const {CampaignRepository,MemoryStorage}=await import(path);
const wrapper=JSON.parse(readFileSync(file,'utf8'));
const measure=()=>{globalThis.gc();return process.memoryUsage();};
class MeasuredStorage extends MemoryStorage{firstWrite=null;async set(k,v){if(this.firstWrite===null)this.firstWrite=measure();return super.set(k,v);}}
const store=new MeasuredStorage(),repo=new CampaignRepository(store),before=measure(),start=performance.now();
const row=await repo.importBundle(wrapper),elapsedMs=performance.now()-start,after=measure();
assert.equal(row.stateHash,wrapper.bundle.commits.at(-1).stateHash);assert.equal((await repo.verifyReplay(wrapper.bundle.branchId)).stateHash,row.stateHash);
console.log(JSON.stringify({revision:row.state.revision,format:wrapper.bundle.format,stateHash:row.stateHash,elapsedMs,heapBefore:before.heapUsed,heapAtFirstWrite:store.firstWrite.heapUsed,heapAfter:after.heapUsed,heapAddedAtFirstWrite:store.firstWrite.heapUsed-before.heapUsed,rssBefore:before.rss,rssAtFirstWrite:store.firstWrite.rss,rssAfter:after.rss,keys:(await store.list()).length},null,2));
