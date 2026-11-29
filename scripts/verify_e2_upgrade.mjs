/** Compare old release histories and the same continuation against this build. */
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {CampaignRepository,MemoryStorage} from '../src/core/repository.js';
import {skillProgress} from '../src/source-systems/training.js';
if(!process.argv[2])throw Error('Pass the extracted alpha.75 source directory');
const old=await import(pathToFileURL(resolve(process.argv[2],'src/core/repository.js')).href);
const attrs={body:13,agility:13,endurance:13,spirit:13,comprehension:13,presence:11};
async function go(repo,kind,payload={},id){const {state:s}=await repo.read();const result=await repo.dispatch({commandId:id??`upgrade-e2-${s.revision}`,campaignId:s.campaignId,branchId:s.branchId,actorId:'pc_001',origin:'manual-ui',expectedRevision:s.revision,kind,payload});assert.ok(result.ok,`${kind}: ${result.code}`);return result;}
const results=[];
for(const mode of ['plain','legacy-source-v1','source-v4','e1-transit','legacy-cost-only','e1-sword-cast']){
 const prior=new old.CampaignRepository(new old.MemoryStorage());await prior.create({campaignId:`alpha75-${mode}`});
 if(mode==='e1-transit'){
  await go(prior,'TRAVEL_LOCATION',{toLocation:'Verdant Exchange'});await go(prior,'TRAVEL_LOCATION',{toLocation:'Hot Spring Pass'});
  await go(prior,'TRAVEL_LOCATION',{toLocation:'Spirit Beast Sanctuary'});await go(prior,'WAIT',{ticks:7});
 }
 if(['legacy-source-v1','source-v4','legacy-cost-only','e1-sword-cast'].includes(mode)){
  await go(prior,'SOURCE_ATTACH',{storyStart:'The Heavens Take Notice',traits:[],skills:['Sword Art','Qi Circulation','Meditation']});
  if(mode!=='legacy-source-v1'){await go(prior,'SOURCE_ASSIGN_ATTRIBUTES',{attributes:attrs});await go(prior,'SOURCE_ENABLE_PROGRESSION');}
 }
 if(['legacy-cost-only','e1-sword-cast'].includes(mode)){
  let state=(await prior.read()).state;
  while(skillProgress(state.sourceSystems.training?.['Sword Art']?.sessions??0).level<5)state=(await go(prior,'SOURCE_TRAIN_EXTENDED',{name:'Sword Art'})).nextState;
  await go(prior,'SOURCE_LEARN_ABILITY',{name:'Sword Qi Slash'});
  if(mode==='legacy-cost-only')await go(prior,'SOURCE_ACTIVATE_ABILITY',{name:'Sword Qi Slash'});
  else {await go(prior,'SOURCE_EQUIP',{itemId:'Iron Practice Sword'});await go(prior,'COMBAT_POWER_ENABLE');await go(prior,'COMBAT_CAST',{name:'Sword Qi Slash',targetId:'npc_001'});}
 }
 const head=await prior.read();const bundles=await Promise.all(['v1','v2'].map(format=>prior.exportBundle('branch-main',{format})));
 const continued=await go(prior,'WAIT',{ticks:3},'alpha75-continued');
 for(let i=0;i<bundles.length;i++){
  const current=new CampaignRepository(new MemoryStorage());
  assert.equal((await current.importBundle(bundles[i])).stateHash,head.stateHash);
  assert.equal((await current.verifyReplay()).stateHash,head.stateHash);
  const result=await go(current,'WAIT',{ticks:3},'alpha75-continued');
  assert.equal(result.stateHash,continued.stateHash);assert.equal(result.events[0].eventHash,continued.events[0].eventHash);
  assert.equal(result.nextState.characterStart,undefined);
  results.push({mode,format:i===0?'v1':'v2',revision:head.state.revision,stateHash:head.stateHash,continuationHash:result.stateHash});
  console.log(`PASS alpha.75 ${mode} ${i===0?'v1':'v2'} exact history and continuation`);
 }
}
console.log(JSON.stringify({baseline:'0.38.0-alpha.75',cases:results.length,failures:0,results},null,2));
