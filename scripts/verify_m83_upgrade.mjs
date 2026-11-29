import assert from 'node:assert/strict';import {resolve} from 'node:path';import {pathToFileURL} from 'node:url';import {CampaignRepository,MemoryStorage} from '../src/core/repository.js';import {setup,command,hitId,ice,targetId} from './typed_fixture.mjs';
const old=await import(pathToFileURL(resolve(process.argv[2],'src/core/repository.js')).href);
for(const mode of ['plain','social','active-frost','discipline']){
 const prior=new old.CampaignRepository(new old.MemoryStorage());let s=['plain','social'].includes(mode)?(await prior.create({campaignId:`m83-old-${mode}`})).state:await setup(prior,`m83-old-${mode}`);
 async function go(kind,payload={},id){const r=await prior.dispatch(command(s,kind,payload,id));assert.ok(r.ok,r.code);s=r.nextState;}
 if(mode==='social'){await go('MEET_NPC',{name:'Ferry Captain Yoon'});await go('SOCIAL_APPROACH',{name:'Ferry Captain Yoon',topic:'greeting'});}
 if(mode==='active-frost')await go('COMBAT_CAST',{name:ice,targetId},await hitId(s));
 if(mode==='discipline')await go('COMBAT_DISCIPLINE_ENABLE');
 const h=await prior.read();for(const format of ['v1','v2']){const repo=new CampaignRepository(new MemoryStorage());const imported=await repo.importBundle(await prior.exportBundle('branch-main',{format}));assert.equal(imported.stateHash,h.stateHash);assert.equal((await repo.verifyReplay()).stateHash,h.stateHash);assert.equal(imported.state.worldLife,undefined);const r=await repo.dispatch(command(imported.state,'WORLD_LIFE_ENABLE',{}));assert.ok(r.ok,r.code);assert.deepEqual(r.nextState.sourceStatuses,imported.state.sourceStatuses);assert.equal((await repo.verifyReplay()).stateHash,r.stateHash);console.log(`PASS ${mode} ${format}: ${h.stateHash}`);}
}
