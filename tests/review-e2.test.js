import test from 'node:test';
import assert from 'node:assert/strict';
import {CampaignRepository,MemoryStorage} from '../src/core/repository.js';
import {clone,canonical,hashObject} from '../src/core/crypto.js';
import {replay} from '../src/core/kernel.js';
import {getCharacterStart} from '../src/source-systems/character-starts.js';
import {npcPositionAt} from '../src/world/npc-autonomy.js';

function payload(){const p=getCharacterStart('White Jade Initiate');return {storyStart:p.name,displayName:'Lin Yue',traits:[...p.requiredTraits],skills:[...p.suggestedSkills],attributes:{body:13,agility:13,endurance:13,spirit:13,comprehension:13,presence:11},locationId:p.locationId,areaId:p.areaId};}

test('E2 review: malformed options cannot reach storage or create a partial head',async()=>{
 for(const options of [null,[],false,'campaign',42,{campaignId:null},{campaignId:42},{branchId:''},{branchId:'../branch'},{seed:1},{seed:'X'.repeat(32)},{seed:'a'.repeat(31)},{branchId:[]},JSON.parse('{"__proto__":{}}')]){
  const storage=new MemoryStorage(),repo=new CampaignRepository(storage);
  await assert.rejects(repo.createCharacter(options,payload()));assert.deepEqual(await storage.list(),[]);
 }
});

test('E2 review: uncertain read after publication retains only a complete recoverable character',async()=>{
 class ReadFailure extends MemoryStorage{
  failNextHeadRead=false;
  async set(key,value){await super.set(key,value);if(key==='head/branch-main')this.failNextHeadRead=true;}
  async get(key){if(key==='head/branch-main'&&this.failNextHeadRead){this.failNextHeadRead=false;throw Error('INJECTED_POST_PUBLICATION_READ_FAILURE');}return super.get(key);}
 }
 const storage=new ReadFailure(),repo=new CampaignRepository(storage);
 await assert.rejects(repo.createCharacter({},payload()),/INJECTED_POST_PUBLICATION_READ_FAILURE/);
 const committed=await repo.read();assert.equal(committed.state.revision,1);assert.equal(committed.state.actors.pc_001.locationId,'White Jade Academy');
 assert.equal((await repo.verifyReplay()).stateHash,committed.stateHash);
 await assert.rejects(repo.createCharacter({},payload()),/BRANCH_EXISTS/);
 assert.equal((await repo.read()).stateHash,committed.stateHash);
});

test('E2 review: complete event downgrade to legacy WAIT still fails repository semantic import',async()=>{
 const repo=new CampaignRepository(new MemoryStorage());await repo.createCharacter({},payload());
 const wrapper=await repo.exportBundle('branch-main',{format:'v1'}),record=wrapper.bundle.commits[1],genesis=wrapper.bundle.commits[0];
 const event=clone(record.event);event.kind='WAIT';event.turnIndex=1;event.payload.summary='Waited 1 ticks';
 delete event.payload.combatCommand;
 event.payload.changes=event.payload.changes.filter(p=>!['characterStart','sourceSystems'].includes(p.path[0]));
 event.payload.changes.push({path:['logicalTick'],op:'set',value:1});
 delete event.eventHash;event.eventHash=await hashObject(event);
 // Legacy wire events have no command envelope; repository fingerprints are
 // deliberately the authority that closes this downgrade route on import.
 record.state=await replay(genesis.state,[event]);record.event=event;record.stateHash=await hashObject(record.state);
 const fp=JSON.parse(record.command.fingerprint);fp.kind='WAIT';fp.payload={ticks:1};record.command.fingerprint=canonical(fp);
 record.command.receipt={ok:true,code:'COMMITTED',revision:1,receipt:{summary:event.payload.summary,dice:null,stateHash:record.stateHash},stateHash:record.stateHash,events:[event]};
 wrapper.checksum=await hashObject(wrapper.bundle);
 const storage=new MemoryStorage(),destination=new CampaignRepository(storage);
 await assert.rejects(destination.importBundle(wrapper),/LEGACY_SEMANTIC_REPLAY_DRIFT/);
 assert.equal(await destination.read(),null);assert.deepEqual(await storage.list(),[]);
});

test('E2 review: a mortal earns ordinary fare through verified work while Qi remains zero',async()=>{
 const preset=getCharacterStart('Letters for a Living'),data={...payload(),storyStart:preset.name,traits:[...preset.requiredTraits],skills:['Calligraphy Art','Persuasion','Survival'],locationId:preset.locationId,areaId:preset.areaId};
 const repo=new CampaignRepository(new MemoryStorage());let state=(await repo.createCharacter({},data)).state;
 async function step(kind,action={}){const r=await repo.dispatch({campaignId:state.campaignId,branchId:state.branchId,commandId:`review_${state.revision}_${kind}`,actorId:'pc_001',origin:'manual-ui',expectedRevision:state.revision,kind,payload:action});assert.ok(r.ok,`${kind}: ${r.code}`);state=r.nextState;assert.equal(state.actors.pc_001.qi,0);assert.equal(state.actors.pc_001.maxQi,0);return r;}
 async function waitForIssuer(){for(let i=0;i<64;i++){const npc=npcPositionAt('Ferry Captain Yoon',state.logicalTick,{seed:state.seed});if(npc?.locationId===state.actors.pc_001.locationId&&npc.areaId===state.actors.pc_001.areaId)return;await step('WAIT',{ticks:1});}assert.fail('Issuer did not return within two full local cycles');}
 assert.equal(state.wallets.pc_001.spirit_stones,7);
 await step('CHARACTER_DEPART');assert.equal(state.wallets.pc_001.spirit_stones,7);
 await step('WORLD_LIFE_ENABLE');await waitForIssuer();await step('MEET_NPC',{name:'Ferry Captain Yoon'});
 await waitForIssuer();await step('CONTRACT_ACCEPT',{contractId:'market-day-labor'});
 await waitForIssuer();await step('CONTRACT_FULFILL',{contractId:'market-day-labor'});
 assert.equal(state.wallets.pc_001.spirit_stones,7);assert.equal(state.worldContracts.earned,0);
 await waitForIssuer();await step('CONTRACT_CLAIM',{contractId:'market-day-labor'});
 assert.equal(state.wallets.pc_001.spirit_stones,11);assert.equal(state.worldContracts.earned,4);
 const duplicate=await repo.dispatch({campaignId:state.campaignId,branchId:state.branchId,commandId:'review_duplicate_claim',actorId:'pc_001',origin:'manual-ui',expectedRevision:state.revision,kind:'CONTRACT_CLAIM',payload:{contractId:'market-day-labor'}});
 assert.equal(duplicate.ok,false);assert.equal(duplicate.code,'CONTRACT_NOT_ACTIVE');
 await step('TRAVEL_LOCATION',{toLocation:'Spirit Herb Market'});
 assert.equal(state.wallets.pc_001.spirit_stones,1);assert.equal(state.actors.pc_001.locationId,'Spirit Herb Market');
 assert.equal((await repo.verifyReplay()).stateHash,await hashObject(state));
});
