import assert from 'node:assert/strict';import {CampaignRepository,MemoryStorage} from '../src/core/repository.js';import {localLife} from '../src/world/life.js';
const totals={attempts:0,commits:0,denials:0,retries:0,observations:0,approaches:0,forks:0,bundles:0};let id=0;
for(let j=0;j<4;j++){
 const repo=new CampaignRepository(new MemoryStorage());let s=(await repo.create({campaignId:`life-stress-${j}`,seed:`life-${j}`})).state;
 const dispatch=async(k,p={},allow=[])=>{const cmd={campaignId:s.campaignId,branchId:s.branchId,actorId:'pc_001',origin:'manual-ui',expectedRevision:s.revision,commandId:`life-stress-${++id}`,kind:k,payload:p};const r=await repo.dispatch(cmd);totals.attempts++;if(!r.ok){assert.ok(allow.includes(r.code),`${k}: ${r.code}`);totals.denials++;return;}totals.commits++;s=r.nextState;if(k==='WORLD_LIFE_OBSERVE')totals.observations++;if(k==='SOCIAL_APPROACH')totals.approaches++;if(id%9===0){assert.equal((await repo.dispatch(cmd)).revision,r.revision);totals.retries++;}};
 await dispatch('WORLD_LIFE_ENABLE');
 for(let i=0;i<20;i++){
  const n=localLife(s).locals[0];if(n){if(!s.npcMemory?.contacts?.[n.name])await dispatch('MEET_NPC',{name:n.name},['NPC_NOT_PRESENT']);await dispatch('WORLD_LIFE_OBSERVE',{npc:n.name},['WORLD_LIFE_NPC_NOT_PRESENT','WORLD_LIFE_ALREADY_OBSERVED']);await dispatch('SOCIAL_APPROACH',{name:n.name,topic:i%2?'greeting':'audience'},['SOCIAL_COOLDOWN','SOCIAL_NPC_NOT_PRESENT','SOCIAL_MEETING_REQUIRED']);}else await dispatch('WORLD_LIFE_OBSERVE',{npc:'Ferry Captain Yoon'},['WORLD_LIFE_NPC_NOT_PRESENT']);await dispatch('WAIT',{ticks:1+i%11});
 }
 const head=await repo.read();assert.equal((await repo.verifyReplay()).stateHash,head.stateHash);for(const format of ['v1','v2']){const dest=new CampaignRepository(new MemoryStorage());assert.equal((await dest.importBundle(await repo.exportBundle('branch-main',{format}))).stateHash,head.stateHash);assert.equal((await dest.verifyReplay()).stateHash,head.stateHash);totals.bundles++;}
 const fork=await repo.fork({fromRevision:head.state.revision,newBranchId:'life-fork'});assert.deepEqual(fork.state.worldLife,head.state.worldLife);assert.equal((await repo.verifyReplay('life-fork')).stateHash,fork.stateHash);totals.forks++;
}console.log(JSON.stringify({...totals,unexpectedFailures:0},null,2));
