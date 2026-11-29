import test from 'node:test';
import assert from 'node:assert/strict';
import {CampaignRepository,MemoryStorage} from '../src/core/repository.js';
import {initialState} from '../src/core/rulesets.js';
import {hashObject} from '../src/core/crypto.js';
import {getCharacterStart} from '../src/source-systems/character-starts.js';
const options={campaignId:'e2-character',seed:'00000000000000000000000000000001'};
function payload(name='White Jade Initiate'){
 const preset=getCharacterStart(name);
 return {storyStart:name,displayName:'Lin Yue',traits:[...preset.requiredTraits],skills:[...preset.suggestedSkills],
  attributes:{body:13,agility:13,endurance:13,spirit:13,comprehension:13,presence:11},locationId:preset.locationId,areaId:preset.areaId};
}
const wait=s=>({commandId:'e2-followup',campaignId:s.campaignId,branchId:s.branchId,actorId:'pc_001',origin:'manual-ui',expectedRevision:s.revision,kind:'WAIT',payload:{ticks:3}});

test('E2 repository publishes only complete revision one with unchanged genesis and replayable history',async()=>{
 class Observed extends MemoryStorage {heads=[];async set(k,v){if(k.startsWith('head/'))this.heads.push(structuredClone(v));return super.set(k,v);}}
 const storage=new Observed(),repo=new CampaignRepository(storage),created=await repo.createCharacter(options,payload());
 assert.deepEqual(storage.heads.map(h=>h.revision),[1]);
 assert.equal(created.state.revision,1);assert.equal(created.state.logicalTick,0);
 assert.equal(created.state.actors.pc_001.locationId,'White Jade Academy');
 assert.equal(created.state.actors.npc_001.locationId,'Amber Brew Village');
 assert.deepEqual((await repo.readRevision('branch-main',0)).state,await initialState(options));
 assert.equal((await repo.read()).stateHash,created.stateHash);
 assert.equal((await repo.verifyReplay()).stateHash,created.stateHash);
 for(const format of ['v1','v2']){
  const copy=new CampaignRepository(new MemoryStorage());
  assert.equal((await copy.importBundle(await repo.exportBundle('branch-main',{format}))).stateHash,created.stateHash);
  assert.equal((await copy.verifyReplay()).stateHash,created.stateHash);
 }
});

test('E2 invalid creation writes nothing, including invalid options and seed',async()=>{
 const cases=[
  [{...options}, {...payload(),displayName:''}],
  [{...options}, {...payload(),areaId:'Market Square'}],
  [{...options}, {...payload(),attributes:{...payload().attributes,body:16}}],
  [{...options,seed:'bad'},payload()],
  [{...options,startingLocationId:'Azure Summit'},payload()],
  [{...options}, {...payload(),skills:['Commerce','Alchemy','Sword Art','Meditation']}]
 ];
 for(const [o,p] of cases){const kv=new MemoryStorage(),repo=new CampaignRepository(kv);await assert.rejects(repo.createCharacter(o,p));assert.deepEqual(await kv.list(),[]);assert.equal(await repo.read(),null);}
});

test('E2 every staging failure leaves no published sandbox, and exact retry completes',async()=>{
 for(const key of ['commit/branch-main/0','commit/branch-main/1','index/branch-main/character-creation','head/branch-main']){
  const kv=new MemoryStorage(),repo=new CampaignRepository(kv);kv.failOn=key;
  await assert.rejects(repo.createCharacter(options,payload()),/INJECTED_STORAGE_FAILURE/);
  assert.equal(await repo.read(),null,key);assert.equal(await kv.get('head/branch-main'),null,key);
  kv.failOn=null;const result=await repo.createCharacter(options,payload());
  assert.equal(result.state.revision,1);assert.equal((await repo.verifyReplay()).stateHash,result.stateHash);
 }
});

test('E2 dropped staged writes cannot publish a head',async()=>{
 for(const dropped of ['commit/branch-main/0','commit/branch-main/1','index/branch-main/character-creation']){
  class Drop extends MemoryStorage {async set(k,v){if(k!==dropped)return super.set(k,v);}}
  const kv=new Drop(),repo=new CampaignRepository(kv);
  await assert.rejects(repo.createCharacter(options,payload()),/WRITE_VERIFICATION_FAILED|INDEX_VERIFICATION_FAILED/);
  assert.equal(await repo.read(),null);assert.equal(await kv.get('head/branch-main'),null);
 }
});

test('E2 queued creation owns nested inputs before waiting for storage',async()=>{
 const kv=new MemoryStorage(),repo=new CampaignRepository(kv);let release;
 const held=repo.locked(()=>new Promise(r=>{release=r;}));await Promise.resolve();
 const o={...options},p=payload(),operation=repo.createCharacter(o,p);
 o.campaignId='mutated';p.displayName='mutated';p.attributes.body=999;p.traits.splice(0);p.skills.push('Commerce');
 release();await held;const created=await operation;
 assert.equal(created.state.campaignId,options.campaignId);assert.equal(created.state.actors.pc_001.displayName,'Lin Yue');
 assert.deepEqual(created.state.sourceSystems.selectedTraits,['Qi Condensation']);assert.equal(created.state.sourceSystems.attributeAllocation.body,13);
 assert.equal(created.state.wallets.pc_001.spirit_stones,0);assert.equal((await repo.verifyReplay()).stateHash,created.stateHash);
});

test('E2 competing create calls serialize without duplicating grants or replacing the winner',async()=>{
 const kv=new MemoryStorage(),a=new CampaignRepository(kv),b=new CampaignRepository(kv);
 const outcomes=await Promise.allSettled([a.createCharacter(options,payload()),b.createCharacter({...options,campaignId:'other'},payload('A Seat at the Table'))]);
 assert.equal(outcomes.filter(x=>x.status==='fulfilled').length,1);
 assert.match(outcomes.find(x=>x.status==='rejected').reason.message,/BRANCH_EXISTS/);
 const winner=await a.read();assert.equal(winner.state.revision,1);assert.equal(winner.state.campaignId,options.campaignId);
 assert.equal((await b.verifyReplay()).stateHash,winner.stateHash);
});

test('E2 current campaign is preserved when another creation is attempted',async()=>{
 const kv=new MemoryStorage(),repo=new CampaignRepository(kv);await repo.create(options);
 const head=await repo.read(),before=await hashObject([...kv.data.entries()]);
 await assert.rejects(repo.createCharacter(options,payload()),/BRANCH_EXISTS/);
 assert.equal((await repo.read()).stateHash,head.stateHash);assert.equal(await hashObject([...kv.data.entries()]),before);
});

test('E2 V1 V2 continuation and explicit fork preserve authored identity without regranting',async()=>{
 const repo=new CampaignRepository(new MemoryStorage()),created=await repo.createCharacter(options,payload('A Seat at the Table'));
 const bundles=await Promise.all(['v1','v2'].map(format=>repo.exportBundle('branch-main',{format})));
 const continued=await repo.dispatch(wait(created.state));assert.ok(continued.ok,continued.code);
 for(const bundle of bundles){const copy=new CampaignRepository(new MemoryStorage());await copy.importBundle(bundle);const r=await copy.dispatch(wait(created.state));assert.equal(r.stateHash,continued.stateHash);assert.equal((await copy.verifyReplay()).stateHash,r.stateHash);}
 const fork=await repo.fork({fromRevision:1,newBranchId:'authored-origin'});
 assert.deepEqual(fork.state.characterStart,created.state.characterStart);
 assert.equal(fork.state.wallets.pc_001.spirit_stones,created.state.wallets.pc_001.spirit_stones);
 assert.equal((await repo.verifyReplay('authored-origin')).stateHash,fork.stateHash);
 assert.equal((await repo.read()).stateHash,continued.stateHash);
});
