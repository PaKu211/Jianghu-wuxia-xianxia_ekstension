/** Exercise former cost-only techniques and old owned inventory from real alpha.26. */
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {CampaignRepository,MemoryStorage} from '../src/core/repository.js';
import {roll} from '../src/core/rng.js';
const old=await import(pathToFileURL(resolve(process.argv[2],'src/core/repository.js')).href);
const attrs={body:13,agility:13,endurance:13,spirit:13,comprehension:13,presence:11};
const name='Qi Circulation - Emergency Meridian Reset';
async function dispatch(repo,s,kind,payload,actorId='pc_001',commandId=`m82up_${s.revision}`){const r=await repo.dispatch({commandId,campaignId:s.campaignId,branchId:s.branchId,expectedRevision:s.revision,actorId,origin:'manual-ui',kind,payload});assert.ok(r.ok,r.code);return r.nextState;}
for(const mode of ['ability','pill']){
 const prior=new old.CampaignRepository(new old.MemoryStorage());let s=(await prior.create({campaignId:`upgrade-${mode}`})).state;
 const go=async(k,p,a,id)=>{s=await dispatch(prior,s,k,p,a,id);};
 await go('SOURCE_ATTACH',{storyStart:'Tavern Brawl Aftermath',traits:[],skills:mode==='ability'?['Qi Circulation']:[]});
 if(mode==='ability'){await go('SOURCE_ASSIGN_ATTRIBUTES',{attributes:attrs});await go('SOURCE_ENABLE_PROGRESSION',{});for(let i=0;i<36;i++)await go('SOURCE_TRAIN_SKILL',{name:'Qi Circulation'});await go('SOURCE_LEARN_ABILITY',{name});await go('SOURCE_ACTIVATE_ABILITY',{name});await go('WAIT',{ticks:3});}
 else{let id;for(let i=0;i<100;i++){const c=`old_injury_${i}`;if((await roll({seed:s.seed,branchId:s.branchId,commandId:c})).face>=11){id=c;break;}}assert.ok(id);await go('ATTACK',{targetId:'pc_001',techniqueId:'basic_sword'},'npc_001',id);}
 const oldHash=(await prior.read()).stateHash;
 for(const format of ['v1','v2']){const repo=new CampaignRepository(new MemoryStorage()),r=await repo.importBundle(await prior.exportBundle('branch-main',{format}));assert.equal(r.stateHash,oldHash);assert.equal((await repo.verifyReplay()).stateHash,oldHash);const next=await dispatch(repo,r.state,mode==='ability'?'COMBAT_CAST':'SOURCE_CONSUME_ITEM',mode==='ability'?{name}:{itemId:'Healing Qi Pill'});assert.equal((await repo.verifyReplay()).stateHash,(await repo.read()).stateHash);assert.equal(next.revision,s.revision+1);console.log(`PASS ${mode} ${format}: ${oldHash} -> ${(await repo.read()).stateHash}`);}
}
