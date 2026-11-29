import test from 'node:test';
import assert from 'node:assert/strict';
import {CampaignRepository,MemoryStorage} from '../src/core/repository.js';
import {parsePhysicalRecord,isDelta} from '../src/core/record-contracts.js';
import {hashObject} from '../src/core/crypto.js';
const cmd=(s,id)=>({commandId:id,campaignId:s.campaignId,branchId:s.branchId,actorId:'pc_001',expectedRevision:s.revision,kind:'WAIT',payload:{ticks:1},origin:'manual-ui'});
class MutatingStorage extends MemoryStorage {
  target=''; edit=()=>{};
  async set(k,v){if(k===this.target)this.edit(v);return super.set(k,v);}
}
test('U5 capture create options before queueing',async()=>{
  const repo=new CampaignRepository(new MemoryStorage());let release;const held=repo.locked(()=>new Promise(r=>{release=r;}));await Promise.resolve();
  const options={campaignId:'original'};const creating=repo.create(options);options.campaignId='changed';release();await held;
  assert.equal((await creating).state.campaignId,'original');
});
test('U5 record mutation during set cannot publish a new head',async()=>{
  const kv=new MutatingStorage(),repo=new CampaignRepository(kv),s=(await repo.create()).state;
  kv.target='commit/branch-main/1';kv.edit=v=>{v.event.payload.summary='mutated';};
  await assert.rejects(repo.dispatch(cmd(s,'mutation')), /WRITE_VERIFICATION_FAILED/);
  assert.equal((await repo.read()).state.revision,0);kv.target='';assert.ok((await repo.dispatch(cmd(s,'mutation'))).ok);assert.ok((await repo.verifyReplay()).ok);
});
test('U5 index mutation during set cannot publish a new head',async()=>{
  const kv=new MutatingStorage(),repo=new CampaignRepository(kv),s=(await repo.create()).state;
  kv.target='index/branch-main/index-mutation';kv.edit=v=>{v.fingerprint='mutated';};
  await assert.rejects(repo.dispatch(cmd(s,'index-mutation')), /INDEX_VERIFICATION_FAILED/);assert.equal((await repo.read()).state.revision,0);
  kv.target='';assert.ok((await repo.dispatch(cmd(s,'index-mutation'))).ok);assert.ok((await repo.verifyReplay()).ok);
});
test('U5 fork refuses corrupt ancestor index before publishing branch',async()=>{
  const kv=new MemoryStorage(),repo=new CampaignRepository(kv),s=(await repo.create()).state;await repo.dispatch(cmd(s,'ancestor'));
  const k='index/branch-main/ancestor',index=await kv.get(k);await kv.set(k,{...index,fingerprint:'mutated'});
  await assert.rejects(repo.fork({fromRevision:1,newBranchId:'invalid-fork'}), /CORRUPT_HISTORY_INDEX/);assert.equal(await repo.read('invalid-fork'),null);
  await kv.set(k,index);assert.equal((await repo.fork({fromRevision:1,newBranchId:'valid-fork'})).state.revision,1);
});
test('U5 typed physical shapes reject wrong codec, digest type and missing state fields',async()=>{
  const kv=new MemoryStorage(),repo=new CampaignRepository(kv),s=(await repo.create()).state;await repo.dispatch(cmd(s,'shape'));
  const base=await kv.get('commit/branch-main/0'),delta=await kv.get('commit/branch-main/1');assert.equal(isDelta(parsePhysicalRecord(base)),false);assert.equal(isDelta(parsePhysicalRecord(delta)),true);
  for(const raw of [{...base,codec:'unknown'},{...delta,rowHash:[delta.rowHash]},{...base,state:{revision:0,branchId:'branch-main'}}])assert.throws(()=>parsePhysicalRecord(raw),/CORRUPT_(HISTORY|DELTA)/);
});
test('U5 checkpoint read validates state and receipt even with recomputed hashes',async()=>{
  const kv=new MemoryStorage(),repo=new CampaignRepository(kv);await repo.create();const base=await kv.get('commit/branch-main/0');base.state.actors.pc_001.hp=999;base.stateHash=await hashObject(base.state);await kv.set('commit/branch-main/0',base);await kv.set('head/branch-main',{revision:0,recordHash:await hashObject(base)});await assert.rejects(repo.read(),/INVALID_INTEGER/);
  const r=new CampaignRepository(new MemoryStorage());let s=(await r.create()).state;for(let i=0;i<16;i++)s=(await r.dispatch(cmd(s,`checkpoint-${i}`))).nextState;
  const row=await r.storage.get('commit/branch-main/16');row.command.receipt.receipt.summary='wrong';await r.storage.set('commit/branch-main/16',row);await r.storage.set('head/branch-main',{revision:16,recordHash:await hashObject(row)});await assert.rejects(r.read(),/CORRUPT_RECORD_METADATA/);
});
test('U5 compaction detects adapter mutation of the replacement physical row',async()=>{
  const source=new CampaignRepository(new MemoryStorage()),s=(await source.create()).state;await source.dispatch(cmd(s,'compact'));const full=await source.exportBundle('branch-main',{format:'v1'});const kv=new MutatingStorage(),repo=new CampaignRepository(kv);
  await repo.importBundle(full);const row=full.bundle.commits[1];await kv.set('commit/branch-main/1',row);kv.target='commit/branch-main/1';kv.edit=v=>{v.rowHash='0'.repeat(64);};
  await assert.rejects(repo.compactHistory(),/WRITE_VERIFICATION_FAILED/); // fail closed; adapter may already have damaged persisted row
});
