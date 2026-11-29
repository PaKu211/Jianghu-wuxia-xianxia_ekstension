import test from 'node:test';
import assert from 'node:assert/strict';
import {SillyStorage} from '../src/host/adapters.js';
import {CampaignRepository,MemoryStorage,NS} from '../src/core/repository.js';
import {hashObject} from '../src/core/crypto.js';
import {MAX_SAVE_BYTES,assertSaveResources,snapshotBundle} from '../src/core/storage-contracts.js';
import {planCharacterCreation} from '../src/source-systems/character-creation.js';

function fixture(){
 const ctx={chatId:'e3',chatMetadata:{unrelated:{preserved:true}},saveMetadata:async()=>{writes++;if(mode==='throw')throw Error('private host error');if(mode!=='ignore')disk=structuredClone(ctx.chatMetadata);}};
 let disk=structuredClone(ctx.chatMetadata),writes=0,reads=0,mode='normal';
 const storage=()=>new SillyStorage(ctx,{verify:async()=>{reads++;if(mode==='read-failure')throw Error('private transport error');return structuredClone(disk[NS]??{});}});
 return {ctx,storage,get disk(){return disk;},get writes(){return writes;},get reads(){return reads;},mode:value=>{mode=value;},reset(){writes=0;reads=0;}};
}
const command=(s,id='wait')=>({commandId:id,campaignId:s.campaignId,branchId:s.branchId,actorId:'pc_001',origin:'manual-ui',expectedRevision:s.revision,kind:'WAIT',payload:{ticks:1}});
async function history(count=16){const repo=new CampaignRepository(new MemoryStorage());let row=await repo.create({campaignId:'e3-storage'});for(let i=0;i<count;i++){const result=await repo.dispatch(command(row.state,`w${i}`));assert.ok(result.ok);row=await repo.read();}return {repo,row};}
const deferred=()=>{let resolve;const promise=new Promise(r=>{resolve=r;});return {promise,resolve};};

test('E3 storage batch captures values and preconditions before queueing and saves one complete namespace',async()=>{
 const f=fixture(),a=f.storage(),b=f.storage(),gate=deferred(),started=deferred();
 const original=f.ctx.saveMetadata;let pause=true;f.ctx.saveMetadata=async()=>{if(pause){pause=false;started.resolve();await gate.promise;}await original();};
 const first=a.set('one',1);await started.promise;
 const rows=[{key:'two',value:{count:2}},{key:'three',value:3}],expected=[{key:'one',value:1}];
 const next=b.setMany(rows,{expected});rows[0].value.count=999;rows.push({key:'injected',value:4});expected[0].value=999;
 let observed=false;const read=a.get('two').then(v=>{observed=true;return v;});await Promise.resolve();assert.equal(observed,false);
 gate.resolve();await first;await next;assert.deepEqual(await read,{count:2});
 assert.equal(f.writes,2);assert.equal(f.reads,2);assert.deepEqual(f.ctx.chatMetadata.unrelated,{preserved:true});assert.equal(await a.get('injected'),null);
});

test('E3 storage batch rejects malformed/duplicate/unsafe entries and failed CAS before mutation',async()=>{
 const f=fixture(),s=f.storage();
 for(const rows of [[{key:'x',value:1},{key:'x',value:2}],[{key:'__proto__',value:1}],[{key:'',value:1}],[{key:'x',value:1,extra:true}],null])await assert.rejects(s.setMany(rows),/INVALID_STORAGE/);
 await s.set('head',{revision:1});f.reset();
 await assert.rejects(s.setMany([{key:'changed',value:1}],{expected:[{key:'head',value:null}]}),/ST_BATCH_PRECONDITION_FAILED/);
 assert.equal(f.writes,0);assert.equal(await s.get('changed'),null);
 await s.setMany([{key:'changed',value:2}],{expected:[{key:'head',value:{revision:1}}]});assert.equal(await s.get('changed'),2);
});

test('E3 namespace uncertainty fences every adapter and preserves recoverable disk outcome',async()=>{
 for(const mode of ['ignore','read-failure']){
  const f=fixture(),s=f.storage(),other=f.storage();await s.set('old',1);f.mode(mode);
  await assert.rejects(s.setMany([{key:'record',value:2},{key:'head',value:2}]),/ST_SAVE_UNCERTAIN_RELOAD_CHAT/);
  await assert.rejects(other.get('old'),/UNCERTAIN/);await assert.rejects(other.set('later',3),/UNCERTAIN/);
  assert.equal(f.disk[NS].head,mode==='ignore'?undefined:2);
  assert.equal(f.disk[NS].record,mode==='ignore'?undefined:2);
  assert.equal(f.disk[NS].later,undefined);
 }
});

test('E3 real SillyStorage publication performs one save/readback with unchanged logical hashes',async()=>{
 const f=fixture(),repo=new CampaignRepository(f.storage()),baseline=new CampaignRepository(new MemoryStorage());
 const options={campaignId:'e3-batch-identical'};let row=await repo.create(options);await baseline.create(options);assert.equal(f.writes,1);
 f.reset();const cmd=command(row.state);const actual=await repo.dispatch(cmd),expected=await baseline.dispatch(cmd);
 assert.ok(actual.ok);assert.equal(actual.stateHash,expected.stateHash);assert.equal(actual.events[0].eventHash,expected.events[0].eventHash);
 assert.equal(f.writes,1);assert.equal(f.reads,1);assert.equal((await repo.verifyReplay()).stateHash,actual.stateHash);
 const disk=f.disk[NS];assert.ok(disk['commit/branch-main/1']);assert.ok(disk['index/branch-main/wait']);assert.equal(disk['head/branch-main'].revision,1);
});

test('E3 two live metadata adapters cannot atomically overwrite the same observed head',async()=>{
 const f=fixture(),a=new CampaignRepository(f.storage()),b=new CampaignRepository(f.storage());const row=await a.create({campaignId:'e3-cas'});f.reset();
 const outcomes=await Promise.allSettled([a.dispatch(command(row.state,'a')),b.dispatch(command(row.state,'b'))]);
 assert.equal(outcomes.filter(r=>r.status==='fulfilled'&&r.value.ok).length,1);
 assert.equal(f.writes,1);const final=await a.read();assert.equal(final.state.revision,1);assert.equal((await a.verifyReplay()).stateHash,final.stateHash);
});

test('E3 compact import audits all input before one verified atomic namespace publication',async()=>{
 const {repo:original,row}=await history(128),bundle=await original.exportBundle();
 const f=fixture(),repo=new CampaignRepository(f.storage());const imported=await repo.importBundle(bundle);
 assert.equal(imported.stateHash,row.stateHash);assert.equal(f.writes,1);assert.equal(f.reads,1);assert.equal((await repo.verifyReplay()).stateHash,row.stateHash);
 const bad=structuredClone(bundle);bad.bundle.commits.at(-1).event.payload.summary='forged';bad.checksum=await hashObject(bad.bundle);
 const g=fixture(),rejecting=new CampaignRepository(g.storage());await assert.rejects(rejecting.importBundle(bad));assert.equal(g.writes,0);assert.equal(g.ctx.chatMetadata[NS],undefined);
});

test('E3 batch adapters do not bypass independent record/index/head verification',async()=>{
 class BadBatch extends MemoryStorage{drop='';async setMany(rows){for(const {key,value} of rows)if(key!==this.drop)await this.set(key,value);}}
 for(const missing of ['commit/branch-main/1','index/branch-main/wait','head/branch-main']){
  const storage=new BadBatch(),repo=new CampaignRepository(storage),row=await repo.create();storage.drop=missing;
  await assert.rejects(repo.dispatch(command(row.state)),/VERIFICATION_FAILED/);
 }
});

test('E3 character creation publishes both origin and created character with one namespace save',async()=>{
 const f=fixture(),repo=new CampaignRepository(f.storage());
 const payload={storyStart:'White Jade Initiate',displayName:'Batch character',traits:['Qi Condensation'],skills:['Qi Circulation','Meditation','Insight'],attributes:{body:13,agility:13,endurance:13,spirit:13,comprehension:13,presence:11},locationId:'White Jade Academy',areaId:'Lecture Hall'};
 assert.equal(planCharacterCreation(payload).startingStones,0);
 const result=await repo.createCharacter({campaignId:'e3-character-batch'},payload);
 assert.equal(result.state.revision,1);assert.equal(f.writes,1);assert.equal(f.reads,1);assert.ok(f.disk[NS]['commit/branch-main/0']);assert.ok(f.disk[NS]['commit/branch-main/1']);assert.equal(f.disk[NS]['head/branch-main'].revision,1);
 assert.equal((await repo.verifyReplay()).stateHash,result.stateHash);
});

test('E3 exported envelopes report exact budgets and are accepted by the same resource contract',async()=>{
 const {repo}=await history(18);
 for(const format of ['v1','v2']){
  const envelope=await repo.exportBundle('branch-main',{format});const measure=assertSaveResources(envelope);
  assert.equal(measure.bytes,Buffer.byteLength(JSON.stringify(envelope)));assert.ok(measure.bytes<MAX_SAVE_BYTES);
  assert.deepEqual(snapshotBundle(envelope),envelope);
 }
});
