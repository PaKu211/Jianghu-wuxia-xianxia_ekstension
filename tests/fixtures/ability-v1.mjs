import assert from 'node:assert/strict';
import {CampaignRepository,MemoryStorage} from '../../src/core/repository.js';
import {skillProgress} from '../../src/source-systems/training.js';
import {command,hitId} from '../../scripts/typed_fixture.mjs';

export {command,hitId};
export async function dispatch(repo,kind,payload={},overrides={}){
 const state=(await repo.read()).state;
 const result=await repo.dispatch({...command(state,kind,payload),...overrides});
 assert.ok(result.ok,`${kind}: ${result.code}`);return result;
}
let cached;
async function createBundle(){
 const repo=new CampaignRepository(new MemoryStorage());await repo.create({campaignId:'ability-v1-acceptance'});
  await dispatch(repo,'SOURCE_ATTACH',{storyStart:'The Heavens Take Notice',traits:[],skills:['Qi Circulation','Chain Fighting','Medical Art']});
  await dispatch(repo,'SOURCE_ASSIGN_ATTRIBUTES',{attributes:{body:13,agility:13,endurance:13,spirit:13,comprehension:13,presence:11}});
  await dispatch(repo,'SOURCE_ENABLE_PROGRESSION');
  for(const [name,level,kind] of [['Qi Circulation',12,'SOURCE_TRAIN_SKILL'],['Chain Fighting',8,'SOURCE_TRAIN_EXTENDED'],['Medical Art',17,'SOURCE_TRAIN_SKILL']]){
   while(skillProgress((await repo.read()).state.sourceSystems.training?.[name]?.sessions??0).level<level)await dispatch(repo,kind,{name});
  }
  for(const name of ['Defensive Qi Circulation','Binding Chain Snare','Qi Pulse Heal'])await dispatch(repo,'SOURCE_LEARN_ABILITY',{name});
 await dispatch(repo,'COMBAT_POWER_ENABLE');
 const beforeEnable=(await repo.read()).state.revision;
 await dispatch(repo,'ABILITY_EFFECTS_ENABLE');
 return {bundle:await repo.exportBundle(),beforeEnable};
}
/** A real command-earned fixture. No state is edited or granted by the helper. */
export async function readyRepository(){
 cached??=createBundle();const {bundle,beforeEnable}=await cached;
 const repo=new CampaignRepository(new MemoryStorage());await repo.importBundle(bundle);
 return {repo,state:(await repo.read()).state,beforeEnable};
}
