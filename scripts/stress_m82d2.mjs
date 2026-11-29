import assert from 'node:assert/strict';
import {CampaignRepository,MemoryStorage} from '../src/core/repository.js';
import {setup,command,hitId,fire,ice,targetId} from './typed_fixture.mjs';
const stats={repositories:0,attempts:0,commits:0,denials:0,retries:0,burnCasts:0,frostCasts:0,overlap:0,settlements:0,branches:0,exportChecks:0,expected:{}};
const allowed=new Set(['ACTOR_INCAPACITATED','INVALID_TARGET','ABILITY_COOLDOWN','INSUFFICIENT_RESOURCE','INSUFFICIENT_QI','OUT_OF_RANGE','ABILITY_REQUIREMENT_UNMET']);let rng=0x82d22026;const rand=n=>{rng^=rng<<13;rng^=rng>>>17;rng^=rng<<5;return (rng>>>0)%n;};
for(let i=0;i<3;i++){
 const repo=new CampaignRepository(new MemoryStorage());let s=await setup(repo,`m82d2-stress-${i}`),seq=0;stats.repositories++;const head=await repo.read();
 async function go(k,p={},required=false,id,actorId='pc_001'){const old=s,c=command(s,k,p,id??`mix_${i}_${++seq}`,actorId);stats.attempts++;const r=await repo.dispatch(c);if(!r.ok){assert.ok(!required&&allowed.has(r.code),`${k}: ${r.code}`);stats.denials++;stats.expected[r.code]=(stats.expected[r.code]??0)+1;assert.equal((await repo.read(s.branchId)).state.revision,s.revision);return;}
  stats.commits++;s=r.nextState;if(k==='COMBAT_CAST'){const cost=p.name===fire?20:30;assert.equal(s.actors.pc_001.qi,old.actors.pc_001.qi-cost);if(p.name===fire)stats.burnCasts++;else stats.frostCasts++;}
  if(s.sourceStatuses?.burn&&s.sourceStatuses?.frost)stats.overlap++;if(r.receipt.summary.includes('[Status:'))stats.settlements++;
  if(rand(6)===0){assert.equal((await repo.dispatch(c)).duplicate,true);stats.retries++;}
 }
 for(let b=0;b<4;b++){s=(await repo.fork({fromRevision:head.state.revision,newBranchId:`typed-${b}`})).state;stats.branches++;
  await go('COMBAT_CAST',{name:fire,targetId},true,await hitId(s));await go('COMBAT_CAST',{name:ice,targetId},true,await hitId(s));
  for(let j=0;j<20;j++){switch(rand(6)){case 0:await go('COMBAT_CAST',{name:fire,targetId});break;case 1:await go('COMBAT_CAST',{name:ice,targetId});break;case 2:await go('WAIT',{ticks:rand(15)+1});break;case 3:await go('MEDITATE');break;case 4:await go('ATTACK',{targetId,techniqueId:'basic_sword'});break;case 5:await go('SOURCE_TRAIN_EXTENDED',{name:'Fist Technique'});break;}}
  assert.equal((await repo.verifyReplay(s.branchId)).stateHash,(await repo.read(s.branchId)).stateHash);assert.equal((await repo.read()).stateHash,head.stateHash);
 }
 for(const format of ['v1','v2']){const dest=new CampaignRepository(new MemoryStorage()),h=await repo.read(s.branchId);assert.equal((await dest.importBundle(await repo.exportBundle(s.branchId,{format}))).stateHash,h.stateHash);assert.equal((await dest.verifyReplay(s.branchId)).stateHash,h.stateHash);stats.exportChecks++;}
}
assert.ok(stats.burnCasts>=12&&stats.frostCasts>=12&&stats.overlap>=12&&stats.settlements>0&&stats.denials>0);console.log(JSON.stringify(stats,null,2));
