/** Compare actual identical saves and IO counts with the 0.53 source archive.
 * Timing depends on CPU contention and is reported for context only. */
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {performance} from 'node:perf_hooks';
import * as current from '../src/core/repository.js';
import {canonical} from '../src/core/crypto.js';
const old=await import(pathToFileURL(resolve(process.env.JIANGHU_BASELINE_053??'../baseline_053/jianghu-engine','src/core/repository.js')).href);
const repo=new old.CampaignRepository(new old.MemoryStorage());let s=(await repo.create({campaignId:'stabilization-io',seed:'0123456789abcdef0123456789abcdef'})).state;
const count=127;for(let i=0;i<count;i++){const r=await repo.dispatch({commandId:'bench-'+i,campaignId:s.campaignId,branchId:s.branchId,actorId:'pc_001',expectedRevision:s.revision,kind:'WAIT',payload:{ticks:1},origin:'manual-ui'});assert.ok(r.ok,r.code);s=r.nextState;}
const bundles=Object.fromEntries(await Promise.all(['v1','v2'].map(async format=>[format,await repo.exportBundle('branch-main',{format})])));
async function bench(mod){const results={};for(const format of ['v1','v2']){class Count extends mod.MemoryStorage{reads=0;writes=0;async get(k){this.reads++;return super.get(k);}async set(k,v){this.writes++;return super.set(k,v);}}const kv=new Count(),r=new mod.CampaignRepository(kv);const t=performance.now(),head=await r.importBundle(bundles[format]);const ms=performance.now()-t,importReads=kv.reads,importWrites=kv.writes;assert.equal(canonical(head.state),canonical(s));kv.reads=0;await r.readRevision('branch-main',count);const headHistoryReads=kv.reads;assert.equal(canonical(await r.exportBundle('branch-main',{format})),canonical(bundles[format]));results[format]={importReads,importWrites,headHistoryReads,importMs:Math.round(ms)};}return results;}
const a=await bench(old),b=await bench(current);for(const format of ['v1','v2']){assert.equal(a[format].importWrites-b[format].importWrites,2);assert.equal(a[format].importReads-b[format].importReads,2);assert.equal(a[format].headHistoryReads-b[format].headHistoryReads,16);}
console.log(JSON.stringify({suite:'STABILIZATION_IO_COMPARISON',pass:true,commits:count,baseline:a,final:b,identicalExports:true},null,2));
