import assert from 'node:assert/strict';import {resolve} from 'node:path';import {pathToFileURL} from 'node:url';
import {CampaignRepository,MemoryStorage} from '../src/core/repository.js';
const old=await import(pathToFileURL(resolve(process.argv[2],'src/core/repository.js')).href);
async function go(repo,s,kind,payload){const r=await repo.dispatch({commandId:`up_${s.revision}`,campaignId:s.campaignId,branchId:s.branchId,actorId:'pc_001',origin:'manual-ui',expectedRevision:s.revision,kind,payload});assert.ok(r.ok,r.code);return r.nextState;}
for(const mode of ['plain','source','trade']){const prior=new old.CampaignRepository(new old.MemoryStorage());let s=(await prior.create({startingLocationId:'Spirit Herb Market',campaignId:`m82b-old-${mode}`})).state;
 if(mode!=='plain')s=await go(prior,s,'SOURCE_ATTACH',{storyStart:'Tavern Brawl Aftermath',traits:[],skills:[]});
 if(mode==='trade'){s=await go(prior,s,'MEET_NPC',{name:'Noh Su-Ah'});s=await go(prior,s,'SOCIAL_APPROACH',{name:'Noh Su-Ah',topic:'trade'});}
 const hash=(await prior.read()).stateHash;
 for(const format of ['v1','v2']){const repo=new CampaignRepository(new MemoryStorage());let {state,stateHash}=await repo.importBundle(await prior.exportBundle('branch-main',{format}));assert.equal(stateHash,hash);assert.equal((await repo.verifyReplay()).stateHash,hash);assert.equal(state.sourceAcquisition,undefined);
  state=await go(repo,state,mode==='trade'?'SOURCE_PURCHASE_ITEM':'WAIT',mode==='trade'?{merchant:'Noh Su-Ah',itemId:'Qi Recovery Pill',quantity:1}:{ticks:1});assert.equal((await repo.verifyReplay()).stateHash,(await repo.read()).stateHash);assert.equal(Boolean(state.sourceAcquisition),mode==='trade');console.log(`PASS ${mode} ${format}: ${hash}`);
 }
}
