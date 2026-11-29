import assert from 'node:assert/strict';import {resolve} from 'node:path';import {pathToFileURL} from 'node:url';import {CampaignRepository,MemoryStorage} from '../src/core/repository.js';import {shopStock} from '../src/source-systems/acquisition.js';
const old=await import(pathToFileURL(resolve(process.argv[2],'src/core/repository.js')).href);let id=0;
const A='Amber Brew Village',B='Spirit Herb Market',name='Noh Su-Ah',issuer='Ferry Captain Yoon',itemId='Qi Recovery Pill';
for(const mode of ['plain','life','travel','finite-stock']){
 const prior=new old.CampaignRepository(new old.MemoryStorage());let s=(await prior.create({campaignId:`upgrade35-${mode}`})).state;
 const go=async(repo,kind,payload={})=>{const x=(await repo.read()).state,r=await repo.dispatch({commandId:`upgrade-${++id}`,campaignId:x.campaignId,branchId:x.branchId,actorId:'pc_001',origin:'manual-ui',expectedRevision:x.revision,kind,payload});assert.ok(r.ok,`${kind}: ${r.code}`);return r.nextState;};
 if(mode==='finite-stock')s=await go(prior,'SOURCE_ATTACH',{storyStart:'Fish and Fire',traits:[],skills:[]});
 if(mode!=='plain')s=await go(prior,'WORLD_LIFE_ENABLE');
 if(mode==='life')s=await go(prior,'MEET_NPC',{name:issuer});
 if(['travel','finite-stock'].includes(mode))s=await go(prior,'TRAVEL_LOCATION',{toLocation:B});
 if(mode==='finite-stock'){s=await go(prior,'MEET_NPC',{name});s=await go(prior,'SOCIAL_APPROACH',{name,topic:'trade'});s=await go(prior,'SOURCE_PURCHASE_ITEM',{merchant:name,itemId,quantity:2});}
 const h=await prior.read();
 for(const format of ['v1','v2']){const repo=new CampaignRepository(new MemoryStorage()),n=await repo.importBundle(await prior.exportBundle('branch-main',{format}));assert.equal(n.stateHash,h.stateHash);assert.equal((await repo.verifyReplay()).stateHash,h.stateHash);if(mode==='finite-stock'){assert.equal(shopStock(n.state,itemId),3);await go(repo,'SHOP_RESTOCK_ENABLE');assert.equal(shopStock((await repo.read()).state,itemId),3);await go(repo,'WAIT',{ticks:64});assert.equal(shopStock((await repo.read()).state,itemId),5);}else if(mode==='life'){await go(repo,'CONTRACT_ACCEPT',{contractId:'market-assistance'});await go(repo,'CONTRACT_FULFILL',{contractId:'market-assistance'});await go(repo,'CONTRACT_CLAIM',{contractId:'market-assistance'});}else await go(repo,'WAIT',{ticks:1});assert.equal((await repo.verifyReplay()).stateHash,(await repo.read()).stateHash);console.log(`PASS alpha.34 ${mode} ${format} ${h.stateHash}; continuation verified`);}
}
