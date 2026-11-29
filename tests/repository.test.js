import{test}from'node:test';import assert from'node:assert/strict';
import{CampaignRepository,MemoryStorage}from'../src/core/repository.js';
import{hashObject,clone}from'../src/core/crypto.js';
const command=(s,id,kind='WAIT',payload={ticks:1})=>({commandId:id,campaignId:s.campaignId,branchId:s.branchId,actorId:'pc_001',expectedRevision:s.revision,kind,payload,origin:'manual-ui'});

test('G0-T03 chat isolation by separate storages',async()=>{
 const a=new CampaignRepository(new MemoryStorage()),b=new CampaignRepository(new MemoryStorage());
 const ar=await a.create(),br=await b.create();
 await a.dispatch(command(ar.state,'cmd-a'));
 assert.equal((await a.read()).state.revision,1);assert.equal((await b.read()).state.revision,0);
});
test('G0-T06 crash after writing commit but before head preserves prior',async()=>{
 const kv=new MemoryStorage(),repo=new CampaignRepository(kv),a=await repo.create();
 kv.failOn='head/branch-main';
 await assert.rejects(repo.dispatch(command(a.state,'cmd-1')),/INJECTED_STORAGE_FAILURE/);
 kv.failOn=null;
 const loaded=await new CampaignRepository(kv).read();assert.equal(loaded.state.revision,0);assert.equal(loaded.state.logicalTick,0);
});
test('G0-T07 corrupt head/record fails closed, does not reset',async()=>{
 const kv=new MemoryStorage(),repo=new CampaignRepository(kv);await repo.create();
 const head=await kv.get('head/branch-main');head.recordHash='0'.repeat(64);await kv.set('head/branch-main',head);
 await assert.rejects(repo.read(),/CORRUPT_COMMIT/);assert.ok(await kv.get('commit/branch-main/0'));
});
test('G0-T13 export/import roundtrip verified',async()=>{
 const repo=new CampaignRepository(new MemoryStorage());const first=await repo.create();await repo.dispatch(command(first.state,'cmd-1'));
 const exported=await repo.exportBundle();const dest=new CampaignRepository(new MemoryStorage());
 const result=await dest.importBundle(exported);assert.deepEqual(result.state,(await repo.read()).state);assert.equal((await dest.verifyReplay()).ok,true);
 await assert.rejects(dest.importBundle(exported),/BRANCH_EXISTS/);
});
test('G0-T17 save failure does not publish success',async()=>{
 const kv=new MemoryStorage(),repo=new CampaignRepository(kv);const s=await repo.create();
 kv.failOn='commit/branch-main/1';
 await assert.rejects(repo.dispatch(command(s.state,'cmd-1')),/INJECTED_STORAGE_FAILURE/);
 kv.failOn=null;assert.equal((await repo.read()).state.revision,0);
});
test('G0-T15 concurrent dispatch guard allows only one revision',async()=>{
 const repo=new CampaignRepository(new MemoryStorage());const s=(await repo.create()).state;
 const [a,b]=await Promise.all([repo.dispatch(command(s,'cmd-a')),repo.dispatch(command(s,'cmd-b'))]);
 assert.equal(Number(a.ok)+Number(b.ok),1);assert.equal([a.code,b.code].includes('REVISION_CONFLICT'),true);
});
test('M1-T04 repeated identical command receipts preserve revision',async()=>{
 const repo=new CampaignRepository(new MemoryStorage()),first=(await repo.create()).state,c=command(first,'cmd-repeat');
 const result=await repo.dispatch(c);
 for(let i=0;i<10;i++){const r=await repo.dispatch(c);assert.equal(r.ok,true);assert.equal(r.duplicate,true);assert.equal(r.revision,1);}
 assert.equal((await repo.read()).state.logicalTick,1);assert.equal(result.revision,1);
});
test('M1-T05 same ID with distinct payload conflicts',async()=>{
 const repo=new CampaignRepository(new MemoryStorage()),first=(await repo.create()).state,c=command(first,'cmd-repeat');
 await repo.dispatch(c);const r=await repo.dispatch({...c,payload:{ticks:2}});assert.equal(r.code,'COMMAND_ID_CONFLICT');
 assert.equal((await repo.read()).state.logicalTick,1);
});
test('M1-T19 fork from prior revision drops old rewards',async()=>{
 const repo=new CampaignRepository(new MemoryStorage()),first=(await repo.create()).state;
 const a=await repo.dispatch(command(first,'cmd-win','PURCHASE',{itemId:'training_herb',quantity:1}));
 const b=await repo.fork({fromBranchId:'branch-main',fromRevision:0,newBranchId:'branch-alt'});
 assert.equal(a.ok,true);assert.equal(b.state.inventories.pc_001.items.training_herb,undefined);
 assert.equal((await repo.read('branch-main')).state.inventories.pc_001.items.training_herb,1);
});
test('M1-T20 descendant history never leaks into fork',async()=>{
 const repo=new CampaignRepository(new MemoryStorage()),first=(await repo.create()).state;
 let a=await repo.dispatch(command(first,'cmd-1'));await repo.dispatch(command(a.nextState,'cmd-2'));
 await repo.fork({fromBranchId:'branch-main',fromRevision:1,newBranchId:'edited'});
 assert.equal((await repo.read('edited')).state.logicalTick,1);assert.equal((await repo.read('branch-main')).state.logicalTick,2);
 const v=await repo.verifyReplay('edited');assert.equal(v.revision,1);
});
test('M1-T21 crash between calculation and commit cannot persist state',async()=>{
 const kv=new MemoryStorage(),repo=new CampaignRepository(kv),s=(await repo.create()).state;
 kv.failOn='commit/branch-main/1';await assert.rejects(repo.dispatch(command(s,'cmd-crash')));
 kv.failOn=null;assert.equal((await repo.read()).state.revision,0);
});
test('M1-T22 tampered event detected on replay',async()=>{
 const kv=new MemoryStorage(),repo=new CampaignRepository(kv),s=(await repo.create()).state;
 await repo.dispatch(command(s,'cmd-1'));
 const row=await kv.get('commit/branch-main/1');row.event.payload.summary='forged';await kv.set('commit/branch-main/1',row);
 await assert.rejects(repo.read(),/CORRUPT_COMMIT/);
});
test('M1-T01 replay matches canonical hash',async()=>{
 const repo=new CampaignRepository(new MemoryStorage());let state=(await repo.create()).state;
 for(let i=0;i<12;i++){const r=await repo.dispatch(command(state,`cmd-${i}`));assert.equal(r.ok,true);state=r.nextState;}
 const report=await repo.verifyReplay();assert.equal(report.stateHash,await hashObject(state));
});
test('G0-T06 orphan index from aborted commit never blocks future command reuse',async()=>{
 const kv=new MemoryStorage(),repo=new CampaignRepository(kv),s=(await repo.create()).state;
 kv.failOn='head/branch-main';
 await assert.rejects(repo.dispatch(command(s,'cmd-aborted')));
 kv.failOn=null;
 const other=await repo.dispatch(command(s,'cmd-successful'));assert.equal(other.ok,true);
 const retry=await repo.dispatch(command(other.nextState,'cmd-aborted'));assert.equal(retry.ok,true);assert.equal(retry.revision,2);
});
