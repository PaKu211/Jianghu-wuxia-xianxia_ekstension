import test from 'node:test';
import assert from 'node:assert/strict';
import {CampaignRepository,MemoryStorage} from '../src/core/repository.js';
import {hashObject} from '../src/core/crypto.js';
import {selectPublicLore} from '../src/world/lore-lookup.js';
import {assertTrainingLedger} from '../src/source-systems/training.js';
import {getRuleset} from '../src/core/rulesets.js';

const command=(s,i)=>({commandId:`light-${i}`,campaignId:s.campaignId,branchId:s.branchId,actorId:'pc_001',kind:'WAIT',payload:{ticks:1},origin:'manual-ui',expectedRevision:s.revision});
async function fixture(){const kv=new MemoryStorage(),repo=new CampaignRepository(kv);let s=(await repo.create()).state;for(let i=0;i<33;i++){const r=await repo.dispatch(command(s,i));assert.ok(r.ok);s=r.nextState;}return {kv,repo,s};}

test('G10.3D compact import keeps physical rows, index and idempotent receipts identical',async()=>{
 const {kv,repo,s}=await fixture();for(const format of ['v1','v2']){
  const w=await repo.exportBundle('branch-main',{format});const destKV=new MemoryStorage(),dest=new CampaignRepository(destKV);
  const result=await dest.importBundle(w);assert.equal(result.stateHash,(await repo.read()).stateHash);
  assert.deepEqual(await destKV.list(),await kv.list());
  for(const key of await kv.list())assert.deepEqual(await destKV.get(key),await kv.get(key),key);
  const prior=(await repo.readRevision('branch-main',17));const c={...JSON.parse(prior.command.fingerprint),expectedRevision:16};
  const r=await dest.dispatch(c);assert.equal(r.duplicate,true);assert.equal(r.stateHash,prior.stateHash);assert.equal((await dest.verifyReplay()).revision,s.revision);
 }
});
test('G10.3D compact import rejects corruption of last row before any storage mutation',async()=>{
 const {repo}=await fixture();const w=await repo.exportBundle();const last=w.bundle.commits.at(-1);last.rowHash='0'.repeat(64);w.checksum=await hashObject(w.bundle);
 const kv=new MemoryStorage();await assert.rejects(new CampaignRepository(kv).importBundle(w),/CORRUPT_DELTA/);assert.deepEqual(await kv.list(),[]);
});
test('G10.3D import catches in-place adapter mutation during staged physical write',async()=>{
 const {repo}=await fixture();const w=await repo.exportBundle();class Mutate extends MemoryStorage{async set(k,v){if(k==='commit/branch-main/1')v.rowHash='0'.repeat(64);return super.set(k,v);}}
 const kv=new Mutate(),dest=new CampaignRepository(kv);await assert.rejects(dest.importBundle(w),/WRITE_VERIFICATION_FAILED/);assert.equal(await dest.read(),null);
});
test('G10.3D typed lore retrieval respects word boundaries and stable category priority',()=>{
 const row=(id,title)=>({id,title,text:title+' public lore'});const idx={locations:[row('a','Jade River Crossing'),row('b','Jade River City')],npcs:[row('c','Jade River Master')],private:[row('p','Jade River Secret')]};
 assert.deepEqual(selectPublicLore(idx,{query:'jade river'}).map(x=>x.title),['Jade River Crossing','Jade River City','Jade River Master']);
 assert.deepEqual(selectPublicLore(idx,{query:'jadeite riverside'}),[]);
 assert.deepEqual(selectPublicLore(idx,{query:'jade river',locationId:'b',maxItems:2}).map(x=>x.title),['Jade River City','Jade River Crossing']);
});
test('G10.3D malformed training ledger and inherited ruleset names cannot pass typed guards',()=>{
 assert.throws(()=>assertTrainingLedger(null,8),/SOURCE_STATE_INVALID/);
 assert.throws(()=>assertTrainingLedger({selectedSkills:['Alchemy'],format:'jianghu-main-source-v4',training:{Alchemy:{sessions:'1',lastTick:8}}},8),/SOURCE_STATE_INVALID/);
 assert.doesNotThrow(()=>assertTrainingLedger({selectedSkills:['Alchemy'],format:'jianghu-main-source-v4',training:{Alchemy:{sessions:1,lastTick:8}}},8));
 assert.throws(()=>getRuleset('constructor'),/UNKNOWN_RULESET/);
});
