/** Byte-exact behavioral differential with the unmodified 0.43.0 source.
 * Set JIANGHU_BASELINE_044 to the extracted old source's package root. */
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {CampaignRepository as CurrentRepo,MemoryStorage as CurrentStorage} from '../src/core/repository.js';
import {canonical} from '../src/core/crypto.js';
import {getCharacterStart} from '../src/source-systems/character-starts.js';
const base=resolve(process.env.JIANGHU_BASELINE_044??'../baseline_044/jianghu-engine');
const oldRepo=await import(pathToFileURL(resolve(base,'src/core/repository.js')).href);
const scenarioNames=['unchanged-genesis','source-attach','character-create','creator-edit','gm-reviewed','rpg-feature','quest-chapter','active-custom-quest'];
let checked=0;const details=[];
for(const scene of scenarioNames){
 const opts={campaignId:'quest-compat-'+scene,seed:'c0ffeec0ffeec0ffeec0ffeec0ffeec0ff'};
 const old=new oldRepo.CampaignRepository(new oldRepo.MemoryStorage()),now=new CurrentRepo(new CurrentStorage());
 await old.create(opts);await now.create(opts);
 const run=async(kind,payload={},extra={})=>{
  const state=(await now.read()).state,command={commandId:'qcompat_'+state.revision+'_'+kind,campaignId:state.campaignId,branchId:state.branchId,actorId:'pc_001',expectedRevision:state.revision,origin:'manual-ui',kind,payload,...extra};
  const a=await old.dispatch(command),b=await now.dispatch(command);assert.equal(canonical(b),canonical(a),scene+': '+kind);assert.ok(b.ok,scene+': '+kind+': '+b.code);checked++;
  assert.equal(Object.hasOwn(b.nextState,'worldStudio'),false);return b;
 };
 if(scene==='source-attach'||scene==='creator-edit'||scene==='rpg-feature'||scene==='quest-chapter')await run('SOURCE_ATTACH',{storyStart:'Hearth and Home',traits:[],skills:['Qi Circulation']});
 if(scene==='character-create'||scene==='gm-reviewed'||scene==='active-custom-quest'){const p=getCharacterStart('Hearth and Home');await run('CHARACTER_CREATE',{storyStart:p.name,displayName:'Comparative',traits:[...new Set([...p.requiredTraits,...p.suggestedTraits])],skills:['Qi Circulation'],attributes:{body:13,agility:13,endurance:13,spirit:13,comprehension:13,presence:11},locationId:p.locationId,areaId:p.areaId});}
 if(scene==='creator-edit'){await run('CREATOR_CURRENCY',{currency:'spirit_stones',operation:'add',amount:100});await run('CREATOR_DEFINE_ITEM',{itemId:'Benchmark Sword',description:'A simple test sword',slot:'weapon',bonuses:[{type:'stat',variable:'damage',value:10}],quantity:1});}
 if(scene==='rpg-feature'){await run('SOURCE_ASSIGN_ATTRIBUTES',{attributes:{body:13,agility:13,endurance:13,spirit:13,comprehension:13,presence:11}});await run('SOURCE_ENABLE_PROGRESSION');await run('SOURCE_TRAIN_SKILL',{name:'Qi Circulation'});}
 if(scene==='quest-chapter'){await run('SOURCE_ASSIGN_ATTRIBUTES',{attributes:{body:13,agility:13,endurance:13,spirit:13,comprehension:13,presence:11}});await run('SOURCE_ENABLE_PROGRESSION');await run('JOURNEY_QUESTS_ENABLE');}
 if(scene==='active-custom-quest'){await run('CREATOR_QUEST_DEFINE',{questId:'legacy-practice',title:'Practice',description:'Train twice.',objectives:[{type:'training',target:'Qi Circulation',count:2}],rewardStones:4});await run('CREATOR_QUEST_ACCEPT',{questId:'legacy-practice'});await run('SOURCE_TRAIN_SKILL',{name:'Qi Circulation'});}
 if(scene==='gm-reviewed'){await run('WAIT',{ticks:2},{origin:'gm-reviewed'});}
 await run('WAIT',{ticks:3});await run('MEDITATE');
 const oldRead=await old.read(),nowRead=await now.read();assert.equal(oldRead.stateHash,nowRead.stateHash);assert.equal(canonical(oldRead.state),canonical(nowRead.state));
 for(const format of ['v1','v2']){
  const a=await old.exportBundle('branch-main',{format}),b=await now.exportBundle('branch-main',{format});assert.equal(canonical(a),canonical(b));
  const restored=new CurrentRepo(new CurrentStorage()),res=await restored.importBundle(a);assert.equal(res.stateHash,oldRead.stateHash);assert.equal((await restored.verifyReplay()).stateHash,oldRead.stateHash);
 }
 details.push({scenario:scene,revision:nowRead.state.revision,stateHash:nowRead.stateHash,saveFormats:['v1','v2']});
}
console.log(JSON.stringify({suite:'ADVENTURE_WORKSHOP_044_DIFFERENTIAL_COMPATIBILITY',scenarios:details.length,commands:checked,differenceCount:0,details},null,2));
