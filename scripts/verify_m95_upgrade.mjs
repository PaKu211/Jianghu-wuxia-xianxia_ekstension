import assert from 'node:assert/strict';import {resolve} from 'node:path';import {pathToFileURL} from 'node:url';import {CampaignRepository,MemoryStorage} from '../src/core/repository.js';
const old=await import(pathToFileURL(resolve(process.argv[2],'src/core/repository.js')).href);let i=0;const N='Ferry Captain Yoon';
const go=async(repo,kind,payload={})=>{const s=(await repo.read()).state,r=await repo.dispatch({commandId:`upgrade37-${++i}`,campaignId:s.campaignId,branchId:s.branchId,actorId:'pc_001',origin:'manual-ui',expectedRevision:s.revision,kind,payload});assert.ok(r.ok,`${kind}: ${r.code}`);return r.nextState;};
for(const mode of ['plain','life','events','contract']){
 const prior=new old.CampaignRepository(new old.MemoryStorage());await prior.create({campaignId:`upgrade37-${mode}`});
 if(mode!=='plain')await go(prior,'WORLD_LIFE_ENABLE');
 if(mode==='life'){await go(prior,'MEET_NPC',{name:N});await go(prior,'SOCIAL_APPROACH',{name:N,topic:'greeting'});}
 if(mode==='events'){await go(prior,'WORLD_EVENTS_ENABLE');await go(prior,'WAIT',{ticks:600});}
 if(mode==='contract'){await go(prior,'MEET_NPC',{name:N});await go(prior,'CONTRACT_ACCEPT',{contractId:'market-assistance'});}
 const oldHead=await prior.read();for(const format of ['v1','v2']){const repo=new CampaignRepository(new MemoryStorage());assert.equal((await repo.importBundle(await prior.exportBundle('branch-main',{format}))).stateHash,oldHead.stateHash);assert.equal((await repo.verifyReplay()).stateHash,oldHead.stateHash);if(mode==='plain')await go(repo,'WORLD_LIFE_ENABLE');await go(repo,'RELATIONSHIPS_ENABLE');await go(repo,'WAIT',{ticks:1});assert.equal((await repo.verifyReplay()).stateHash,(await repo.read()).stateHash);console.log(`PASS alpha.36 ${mode} ${format}: ${oldHead.stateHash}`);}
}
