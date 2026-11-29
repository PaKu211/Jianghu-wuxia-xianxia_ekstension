/** Fixed-seed mixed campaigns, failure injection, export/restore and fork. */
import assert from 'node:assert/strict';
import {performance} from 'node:perf_hooks';
import {CampaignRepository,MemoryStorage} from '../src/core/repository.js';
import {sourceCharacterProgress,sourceAbilityProfile} from '../src/source-systems/canonical-source.js';
import {checkAbilityLearning} from '../src/source-systems/progression.js';
import {REGISTRY} from '../src/source-systems/data/public-registry.js';
import {preview} from '../src/core/kernel.js';
const skills=['Qi Circulation','Meditation','Insight'];
const attrs={body:13,agility:13,endurance:13,spirit:13,comprehension:13,presence:11};
const counts={};let attempts=0,denied=0,commits=0,retries=0;const start=performance.now();
const reports=[];
for(let scenario=0;scenario<3;scenario++){
 let seed=0x84367210+scenario;
 const rand=n=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return (seed>>>8)%n;};
 const repo=new CampaignRepository(new MemoryStorage());let state=(await repo.create({campaignId:'m73-stress-'+scenario})).state;
 const call=async(kind,payload,{expected=true,duplicate=false}={})=>{
  const cmd={commandId:'s'+scenario+'_'+attempts++,campaignId:state.campaignId,branchId:state.branchId,actorId:'pc_001',origin:'manual-ui',expectedRevision:state.revision,kind,payload};
  const before=state;const r=await repo.dispatch(cmd);assert.equal(r.ok,expected,`${kind}: ${r.code}`);
  if(!r.ok){denied++;assert.equal((await repo.read()).state.revision,before.revision);return;}
  state=r.nextState;counts[kind]=(counts[kind]||0)+1;commits++;
  if(duplicate){const d=await repo.dispatch(cmd);assert.equal(d.duplicate,true);assert.equal(d.stateHash,r.stateHash);retries++;}
 };
 await call('SOURCE_ATTACH',{storyStart:'A Seat at the Table',traits:scenario===1?['Ancient Soul Regression']:[],skills});
 await call('SOURCE_ASSIGN_ATTRIBUTES',{attributes:attrs});
 if(scenario===2)for(let i=0;i<12;i++)await call('SOURCE_TRAIN_SKILL',{name:'Qi Circulation'});
 await call('SOURCE_ENABLE_PROGRESSION',{});
 await call('SOURCE_REDEEM_STONES',{quantity:3});await call('SOURCE_EQUIP',{itemId:'Spirit Wok'});
 for(let i=0;i<280;i++){
  const k=rand(10),name=skills[rand(3)],p=sourceCharacterProgress(state);
  if(k<6)await call('SOURCE_TRAIN_SKILL',{name},{duplicate:i%31===0});
  else if(k===6)await call('WAIT',{ticks:1+rand(12)});
  else if(k===7&&p.abilityAvailable>0){const profile=sourceAbilityProfile(state,{permanent:true});const choices=Object.keys(REGISTRY.abilities).filter(n=>checkAbilityLearning(profile,n).ok).sort();if(choices.length)await call('SOURCE_LEARN_ABILITY',{name:choices[rand(choices.length)]});else await call('WAIT',{ticks:1});}
  else if(k===8&&p.attributeAvailable>0){const a=Object.keys(attrs)[rand(6)];await call('SOURCE_INCREASE_ATTRIBUTE',{attribute:a});}
  else await call('SOURCE_TRAIN_SKILL',{name:'Luck'},{expected:false});
 }
 // Exercise use of a known technique if its gate permits activation.
 const learned=state.sourceSystems.learnedAbilities;
 const n=learned.find(n=>preview(state,{commandId:'probe',campaignId:state.campaignId,branchId:state.branchId,actorId:'pc_001',origin:'manual-ui',expectedRevision:state.revision,kind:'SOURCE_ACTIVATE_ABILITY',payload:{name:n}}).ok);
 if(n)await call('SOURCE_ACTIVATE_ABILITY',{name:n});
 const head=await repo.read(),v=await repo.verifyReplay();assert.equal(v.stateHash,head.stateHash);
 const target=new CampaignRepository(new MemoryStorage());const restored=await target.importBundle(await repo.exportBundle('branch-main',{format:scenario===1?'v1':'v2'}));assert.equal(restored.stateHash,head.stateHash);assert.equal((await target.verifyReplay()).stateHash,head.stateHash);
 const fork=await repo.fork({fromBranchId:'branch-main',fromRevision:2,newBranchId:'before-progress'});assert.equal(sourceCharacterProgress(fork.state),null);assert.equal((await repo.read()).stateHash,head.stateHash);assert.equal((await repo.verifyReplay('before-progress')).ok,true);
 reports.push({scenario,revision:state.revision,tick:state.logicalTick,progress:sourceCharacterProgress(state),hash:v.stateHash,restore:true,fork:true});
}
console.log(JSON.stringify({result:'PASS',attempts,commits,expectedDenials:denied,idempotentRetries:retries,counts,scenarios:reports,elapsedMs:Math.round(performance.now()-start)},null,2));
