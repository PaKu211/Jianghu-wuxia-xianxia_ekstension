import assert from 'node:assert/strict';import {resolve} from 'node:path';import {pathToFileURL} from 'node:url';
import {CampaignRepository,MemoryStorage} from '../src/core/repository.js';
import {setup,command,hitId,ice,targetId} from './typed_fixture.mjs';
import {disciplineActive} from '../src/source-systems/equipment-discipline.js';
const old=await import(pathToFileURL(resolve(process.argv[2],'src/core/repository.js')).href);
for(const mode of ['plain','powered','active-frost','equipped']){
 const prior=new old.CampaignRepository(new old.MemoryStorage());let s=mode==='plain'?(await prior.create({campaignId:'d3-old-plain'})).state:await setup(prior,`d3-old-${mode}`);
 if(mode==='active-frost'){const r=await prior.dispatch(command(s,'COMBAT_CAST',{name:ice,targetId},await hitId(s)));assert.ok(r.ok,r.code);s=r.nextState;assert.ok(s.sourceStatuses.frost);}
 if(mode==='equipped'){const r=await prior.dispatch(command(s,'SOURCE_EQUIP',{itemId:'Iron Practice Sword'}));assert.ok(r.ok,r.code);s=r.nextState;}
 const h=await prior.read();for(const format of ['v1','v2']){const repo=new CampaignRepository(new MemoryStorage());const imported=await repo.importBundle(await prior.exportBundle('branch-main',{format}));assert.equal(imported.stateHash,h.stateHash);assert.equal((await repo.verifyReplay()).stateHash,h.stateHash);assert.equal(disciplineActive(imported.state),false);const k=mode==='plain'?'WAIT':'COMBAT_DISCIPLINE_ENABLE',p=mode==='plain'?{ticks:1}:{};const r=await repo.dispatch(command(imported.state,k,p));assert.ok(r.ok,r.code);assert.equal(disciplineActive(r.nextState),mode!=='plain');if(mode==='active-frost')assert.deepEqual(r.nextState.sourceStatuses,imported.state.sourceStatuses);assert.equal((await repo.verifyReplay()).stateHash,r.stateHash);console.log(`PASS ${mode} ${format}: ${h.stateHash}`);}
}
