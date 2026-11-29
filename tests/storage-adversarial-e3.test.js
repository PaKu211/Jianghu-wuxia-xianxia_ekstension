import test from 'node:test';
import assert from 'node:assert/strict';
import {CampaignRepository,MemoryStorage,NS} from '../src/core/repository.js';
import {SillyStorage} from '../src/host/adapters.js';
import {clone,hashObject} from '../src/core/crypto.js';

const command=s=>({commandId:'adversarial-wait',campaignId:s.campaignId,branchId:s.branchId,actorId:'pc_001',origin:'manual-ui',expectedRevision:s.revision,kind:'WAIT',payload:{ticks:1}});
class MutatingBatch extends MemoryStorage{
 mode='normal';
 async setMany(rows){
  if(this.mode==='truncate'){rows.length=0;return;}
  if(this.mode==='redirect')for(const row of rows)if(row.key==='head/branch-main')row.key='head/decoy';
  for(const row of rows)await this.set(row.key,row.value);
  if(this.mode==='event')for(const row of rows)if(row.key==='commit/branch-main/1')row.value.event.payload.summary='adapter changed caller event';
 }
}
test('E3 independent verification cannot be bypassed by adapter truncating its input array',async()=>{
 const store=new MutatingBatch();store.mode='truncate';const repo=new CampaignRepository(store);
 await assert.rejects(repo.create(),/WRITE_VERIFICATION_FAILED/);assert.equal(await repo.read(),null);
});
test('E3 independent verification stays bound to the intended head key after adapter mutation',async()=>{
 const store=new MutatingBatch();store.mode='redirect';const repo=new CampaignRepository(store);
 await assert.rejects(repo.create(),/HEAD_VERIFICATION_FAILED/);assert.equal(await repo.read(),null);
});
test('E3 batch adapter cannot mutate the successful caller event after persisting a correct copy',async()=>{
 const store=new MutatingBatch(),repo=new CampaignRepository(store),row=await repo.create();store.mode='event';
 const result=await repo.dispatch(command(row.state));assert.ok(result.ok);
 const event=result.events[0],{eventHash,...body}=event;
 assert.equal(eventHash,await hashObject(body));assert.equal(event.payload.summary,'Waited 1 ticks');
 assert.deepEqual((await repo.read()).event,event);assert.equal((await repo.verifyReplay()).stateHash,result.stateHash);
});
test('E3 concurrent import and creation on separate metadata adapters publish only one complete branch',async()=>{
 const original=new CampaignRepository(new MemoryStorage()),base=await original.create({campaignId:'import-source'});await original.dispatch(command(base.state));const wrapper=await original.exportBundle();
 let disk={},saves=0;const ctx={chatId:'shared-import',chatMetadata:{},saveMetadata:async()=>{saves++;disk=clone(ctx.chatMetadata[NS]);}};
 const adapter=()=>new SillyStorage(ctx,{verify:async()=>clone(disk)});
 const creating=new CampaignRepository(adapter()),importing=new CampaignRepository(adapter());
 const results=await Promise.allSettled([creating.create({campaignId:'new-creation'}),importing.importBundle(wrapper)]);
 assert.equal(results.filter(r=>r.status==='fulfilled').length,1);assert.equal(saves,1);
 const head=await creating.read(),verified=await creating.verifyReplay();assert.equal(verified.stateHash,head.stateHash);
 const winner=results.find(r=>r.status==='fulfilled');assert.equal(winner.value.stateHash,head.stateHash);
 const loss=results.find(r=>r.status==='rejected');assert.match(loss.reason.message,/BRANCH_EXISTS|ST_BATCH_PRECONDITION_FAILED/);
});
