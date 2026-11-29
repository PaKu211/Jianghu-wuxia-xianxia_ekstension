import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {CampaignRepository,MemoryStorage} from '../src/core/repository.js';
import {skillProgress} from '../src/source-systems/training.js';
const old=await import(pathToFileURL(resolve(process.argv[2],'src/core/repository.js')).href);
const attrs={body:13,agility:13,endurance:13,spirit:13,comprehension:13,presence:11};
async function go(repo,k,p={},id){const {state:s}=await repo.read();const r=await repo.dispatch({commandId:id??`upgrade-e1-${s.revision}`,campaignId:s.campaignId,branchId:s.branchId,actorId:'pc_001',origin:'manual-ui',expectedRevision:s.revision,kind:k,payload:p});assert.ok(r.ok,`${k}: ${r.code}`);return r;}
for(const mode of ['plain','travel','source','legacy-cost-only']){
 const prior=new old.CampaignRepository(new old.MemoryStorage());await prior.create({campaignId:`alpha74-e1-${mode}`});
 if(mode==='travel'){await go(prior,'TRAVEL_LOCATION',{toLocation:'Verdant Exchange'});await go(prior,'TRAVEL_LOCATION',{toLocation:'Amber Brew Village'});}
 if(mode==='source'||mode==='legacy-cost-only'){await go(prior,'SOURCE_ATTACH',{storyStart:'The Heavens Take Notice',traits:[],skills:['Sword Art','Qi Circulation']});await go(prior,'SOURCE_ASSIGN_ATTRIBUTES',{attributes:attrs});await go(prior,'SOURCE_ENABLE_PROGRESSION');}
 if(mode==='legacy-cost-only'){let s=(await prior.read()).state;while(skillProgress(s.sourceSystems.training?.['Sword Art']?.sessions??0).level<5)s=(await go(prior,'SOURCE_TRAIN_EXTENDED',{name:'Sword Art'})).nextState;await go(prior,'SOURCE_LEARN_ABILITY',{name:'Sword Qi Slash'});await go(prior,'SOURCE_ACTIVATE_ABILITY',{name:'Sword Qi Slash'});}
 const head=await prior.read();const bundles=await Promise.all(['v1','v2'].map(format=>prior.exportBundle('branch-main',{format})));const continued=await go(prior,'WAIT',{ticks:3},'alpha74-e1-continued');
 for(let i=0;i<bundles.length;i++){const repo=new CampaignRepository(new MemoryStorage());assert.equal((await repo.importBundle(bundles[i])).stateHash,head.stateHash);assert.equal((await repo.verifyReplay()).stateHash,head.stateHash);assert.equal((await go(repo,'WAIT',{ticks:3},'alpha74-e1-continued')).stateHash,continued.stateHash);await go(repo,'TRAVEL_LOCATION',{toLocation:'Verdant Exchange'});await go(repo,'TRAVEL_LOCATION',{toLocation:'Hot Spring Pass'});assert.equal((await repo.verifyReplay()).stateHash,(await repo.read()).stateHash);console.log(`PASS alpha.74 ${mode} ${i===0?'v1':'v2'} historical and continuation hash; new travel`);}
}
