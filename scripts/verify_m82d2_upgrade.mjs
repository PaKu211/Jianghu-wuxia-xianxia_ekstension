import assert from 'node:assert/strict';import {resolve} from 'node:path';import {pathToFileURL} from 'node:url';
import {CampaignRepository,MemoryStorage} from '../src/core/repository.js';
import {roll} from '../src/core/rng.js';
import {setup,command,hitId,fire,targetId} from './typed_fixture.mjs';
const old=await import(pathToFileURL(resolve(process.argv[2],'src/core/repository.js')).href);
async function go(repo,s,kind,payload={},id=`up_${s.revision}`){const r=await repo.dispatch({commandId:id,campaignId:s.campaignId,branchId:s.branchId,actorId:'pc_001',origin:'manual-ui',expectedRevision:s.revision,kind,payload});assert.ok(r.ok,r.code);return r.nextState;}
for(const mode of ['plain','source','progression','foundation','cultivation','trade']){const prior=new old.CampaignRepository(new old.MemoryStorage());let s=(await prior.create({startingLocationId:mode==='trade'?'Spirit Herb Market':'Amber Brew Village',campaignId:`m82c-old-${mode}`})).state;
 if(mode!=='plain')s=await go(prior,s,'SOURCE_ATTACH',{storyStart:'A Seat at the Table',traits:[],skills:['Sword Art','Qi Circulation']});
 if(['progression','foundation','cultivation'].includes(mode)){s=await go(prior,s,'SOURCE_ASSIGN_ATTRIBUTES',{attributes:{body:13,agility:13,endurance:13,spirit:13,comprehension:13,presence:11}});s=await go(prior,s,'SOURCE_ENABLE_PROGRESSION');for(let i=0;i<3;i++)s=await go(prior,s,'SOURCE_TRAIN_SKILL',{name:'Qi Circulation'});}
 if(['foundation','cultivation'].includes(mode)){for(let j=0;j<100;j++){const id=`old_breakthrough_${j}`;if((await roll({seed:s.seed,branchId:s.branchId,commandId:id})).face>=11){s=await go(prior,s,'BREAKTHROUGH',{},id);break;}}}
 if(mode==='cultivation'){for(let i=0;i<20;i++)s=await go(prior,s,'MEDITATE');s=await go(prior,s,'CULTIVATION_BEGIN');s=await go(prior,s,'CULTIVATION_ADVANCE');}
 if(mode==='trade'){s=await go(prior,s,'MEET_NPC',{name:'Noh Su-Ah'});s=await go(prior,s,'SOCIAL_APPROACH',{name:'Noh Su-Ah',topic:'trade'});s=await go(prior,s,'SOURCE_PURCHASE_ITEM',{merchant:'Noh Su-Ah',itemId:'Qi Recovery Pill',quantity:1});}
 if(['progression','foundation','cultivation'].includes(mode))s=await go(prior,s,'COMBAT_POWER_ENABLE');
 const hash=(await prior.read()).stateHash;
 for(const format of ['v1','v2']){const repo=new CampaignRepository(new MemoryStorage());let {state,stateHash}=await repo.importBundle(await prior.exportBundle('branch-main',{format}));assert.equal(stateHash,hash);assert.equal((await repo.verifyReplay()).stateHash,hash);assert.equal(Boolean(state.sourceCultivation),mode==='cultivation');assert.equal(Boolean(state.sourcePower),['progression','foundation','cultivation'].includes(mode));assert.equal(state.sourceStatuses,undefined);
  const [kind,payload]=['WAIT',{ticks:1}];state=await go(repo,state,kind,payload);assert.equal((await repo.verifyReplay()).stateHash,(await repo.read()).stateHash);assert.equal(Boolean(state.sourceCultivation),mode==='cultivation');assert.equal(Boolean(state.sourcePower),['progression','foundation','cultivation'].includes(mode));assert.equal(state.sourceStatuses,undefined);console.log(`PASS ${mode} ${format}: ${hash}`);
 }
}

for(const used of [false,true]){const prior=new old.CampaignRepository(new old.MemoryStorage());let s=await setup(prior,`m82d2-old-typed-${used}`);if(used){s=await go(prior,s,'SOURCE_ACTIVATE_ABILITY',{name:fire});s=await go(prior,s,'WAIT',{ticks:1});}const h=await prior.read();
 for(const format of ['v1','v2']){const repo=new CampaignRepository(new MemoryStorage());const r=await repo.importBundle(await prior.exportBundle('branch-main',{format}));assert.equal(r.stateHash,h.stateHash);assert.equal(r.state.sourceStatuses,undefined);assert.equal((await repo.verifyReplay()).stateHash,h.stateHash);const cast=await repo.dispatch(command(r.state,'COMBAT_CAST',{name:fire,targetId},await hitId(r.state)));assert.ok(cast.ok,cast.code);assert.ok(cast.nextState.sourceStatuses.burn);assert.equal((await repo.verifyReplay()).stateHash,cast.stateHash);console.log(`PASS legacy ${used?'cost-only':'learned'} ${format}: ${h.stateHash}`);}
}
