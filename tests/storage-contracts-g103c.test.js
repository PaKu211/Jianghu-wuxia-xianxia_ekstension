import {test} from 'node:test';
import assert from 'node:assert/strict';
import {CampaignRepository,MemoryStorage} from '../src/core/repository.js';
import {hashObject,canonical} from '../src/core/crypto.js';
import {snapshotBundle,isHead,isIndex} from '../src/core/storage-contracts.js';
const cmd=(s,id,ticks=1)=>({commandId:id,campaignId:s.campaignId,branchId:s.branchId,actorId:'pc_001',kind:'WAIT',payload:{ticks},origin:'manual-ui',expectedRevision:s.revision});
async function fixture(n=3){const kv=new MemoryStorage(),repo=new CampaignRepository(kv);let s=(await repo.create()).state;for(let i=0;i<n;i++){const r=await repo.dispatch(cmd(s,`g103c-${i}`));assert.ok(r.ok);s=r.nextState;}return {kv,repo,s};}
async function rehash(wrapper){wrapper.checksum=await hashObject(wrapper.bundle);return wrapper;}
test('G10.3C rejects recomputed-checksum legacy save with false duplicate receipt',async()=>{
 const {repo}=await fixture();const w=await repo.exportBundle('branch-main',{format:'v1'});w.bundle.commits[1].command.receipt.receipt.summary='forged reward';await rehash(w);
 const kv=new MemoryStorage(),dest=new CampaignRepository(kv);await assert.rejects(dest.importBundle(w),/CORRUPT_RECORD_METADATA/);assert.deepEqual(await kv.list(),[]);
});
test('G10.3C rejects rehashed delta with forged receipt field and fingerprint',async()=>{
 const {repo}=await fixture();for(const edit of [r=>{r.command.receipt.nextState={invented:true};},r=>{const f=JSON.parse(r.command.fingerprint);f.campaignId='other';r.command.fingerprint=canonical(f);}]){
  const w=await repo.exportBundle();const full=await repo.readRevision('branch-main',1);edit(w.bundle.commits[1]);const row=w.bundle.commits[1];row.rowHash=await hashObject({...full,command:row.command});await rehash(w);
  const kv=new MemoryStorage();await assert.rejects(new CampaignRepository(kv).importBundle(w),/CORRUPT_RECORD_METADATA/);assert.deepEqual(await kv.list(),[]);
 }
});
test('G10.3C corrupt historical index fails audit and historical read',async()=>{
 const {repo,kv}=await fixture();const key='index/branch-main/g103c-0',original=await kv.get(key);await kv.set(key,{...original,fingerprint:'forged'});
 await assert.rejects(repo.verifyReplay(),/CORRUPT_HISTORY_INDEX/);await assert.rejects(repo.readRevision('branch-main',1),/CORRUPT_HISTORY_INDEX/);await assert.rejects(repo.exportBundle(),/CORRUPT_HISTORY_INDEX/);await kv.set(key,original);assert.ok((await repo.verifyReplay()).ok);
});
test('G10.3C dropped index write cannot publish head; retry recovers',async()=>{
 class Drop extends MemoryStorage{drop=true;async set(k,v){if(this.drop&&k.startsWith('index/'))return;return super.set(k,v);}}
 const kv=new Drop(),repo=new CampaignRepository(kv),s=(await repo.create()).state,c=cmd(s,'drop-index');await assert.rejects(repo.dispatch(c),/INDEX_VERIFICATION_FAILED/);assert.equal((await repo.read()).state.revision,0);kv.drop=false;assert.ok((await repo.dispatch(c)).ok);assert.ok((await repo.verifyReplay()).ok);
});
test('G10.3C dropped import record prevents publication; retry recovers',async()=>{
 const {repo}=await fixture();const w=await repo.exportBundle();class Drop extends MemoryStorage{drop=true;async set(k,v){if(this.drop&&k==='commit/branch-main/1')return;return super.set(k,v);}}
 const kv=new Drop(),dest=new CampaignRepository(kv);await assert.rejects(dest.importBundle(w),/WRITE_VERIFICATION_FAILED/);assert.equal(await dest.read(),null);kv.drop=false;assert.equal((await dest.importBundle(w)).state.revision,3);assert.ok((await dest.verifyReplay()).ok);
});
test('G10.3C repositories sharing adapter serialize competing dispatches',async()=>{
 const kv=new MemoryStorage(),a=new CampaignRepository(kv),b=new CampaignRepository(kv),s=(await a.create()).state;const results=await Promise.all([a.dispatch(cmd(s,'race-a')),b.dispatch(cmd(s,'race-b'))]);assert.equal(results.filter(r=>r.ok).length,1);assert.equal(results.filter(r=>r.code==='REVISION_CONFLICT').length,1);assert.equal((await b.verifyReplay()).revision,1);
});
test('G10.3C queued dispatch and import use call-time snapshots',async()=>{
 const {repo,s}=await fixture();let release;const gate=new Promise(r=>{release=r;});const pending=repo.locked(()=>gate);const c=cmd(s,'snapshot-action');const action=repo.dispatch(c);c.payload.ticks=99;c.commandId='changed';release();await pending;const result=await action;assert.ok(result.ok);assert.equal(result.nextState.logicalTick,s.logicalTick+1);assert.equal(result.events[0].commandId,'snapshot-action');
 const w=await repo.exportBundle();const kv=new MemoryStorage(),dest=new CampaignRepository(kv);let open;const held=dest.locked(()=>new Promise(r=>{open=r;}));await Promise.resolve();const imported=dest.importBundle(w);w.bundle.commits[1].command.receipt.code='tampered';open();await held;assert.equal((await imported).stateHash,result.stateHash);assert.ok((await dest.verifyReplay()).ok);
});
test('G10.3C malformed heads and indexes cannot masquerade as valid typed records',async()=>{
 assert.equal(isHead({revision:1,recordHash:['0'.repeat(64)]}),false);assert.equal(isHead({revision:-0,recordHash:'0'.repeat(64)}),false);assert.equal(isIndex({revision:1,recordHash:'0'.repeat(64),fingerprint:7}),false);assert.throws(()=>snapshotBundle({bundle:{},checksum:'0'.repeat(64)}),/INVALID_BUNDLE/);
 const {repo,kv}=await fixture();const head=await kv.get('head/branch-main');await kv.set('head/branch-main',{...head,recordHash:[head.recordHash]});await assert.rejects(repo.read(),/CORRUPT_HEAD/);
});
test('G10.3C repeated command identity in otherwise replayable history is rejected',async()=>{
 const {repo,s}=await fixture(1);const w=await repo.exportBundle('branch-main',{format:'v1'});const {apply,commandPayloadFingerprint}=await import('../src/core/kernel.js');
 const c=cmd(s,'g103c-0');const r=await apply(s,c);assert.ok(r.ok);const receipt={ok:true,code:'COMMITTED',revision:r.revision,receipt:r.receipt,stateHash:r.stateHash,events:r.events};w.bundle.commits.push({state:r.nextState,stateHash:r.stateHash,event:r.events[0],command:{id:c.commandId,fingerprint:commandPayloadFingerprint(c),receipt},createdFrom:null});await rehash(w);
 const kv=new MemoryStorage();await assert.rejects(new CampaignRepository(kv).importBundle(w),/DUPLICATE_HISTORY_COMMAND/);assert.deepEqual(await kv.list(),[]);
});
