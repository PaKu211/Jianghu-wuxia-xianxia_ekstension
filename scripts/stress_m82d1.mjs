import assert from 'node:assert/strict';
import {CampaignRepository,MemoryStorage} from '../src/core/repository.js';
import {roll} from '../src/core/rng.js';
import {powerModifiers} from '../src/source-systems/combat-power.js';
const stats={repositories:0,attempts:0,commits:0,denials:0,retries:0,attacks:0,upwardAttacks:0,downwardAttacks:0,zeroDamage:0,branches:0,exportChecks:0,expected:{}};
let rng=0x82d12026;const random=n=>{rng^=rng<<13;rng^=rng>>>17;rng^=rng<<5;return(rng>>>0)%n;};
const expected=new Set(['INVALID_TARGET','ACTOR_INCAPACITATED','INSUFFICIENT_QI','COMBAT_POWER_ALREADY_ENABLED']);
for(let i=0;i<4;i++){
 const repo=new CampaignRepository(new MemoryStorage());let s=(await repo.create({campaignId:`m82d-stress-${i}`})).state,seq=0;stats.repositories++;
 async function go(kind,payload={},actorId='pc_001',required=false,id){const old=s,c={commandId:id??`stress_${i}_${++seq}`,campaignId:s.campaignId,branchId:s.branchId,actorId,origin:'manual-ui',expectedRevision:s.revision,kind,payload};stats.attempts++;const r=await repo.dispatch(c);
  if(!r.ok){assert.ok(!required&&expected.has(r.code),`${kind}: ${r.code}`);stats.denials++;stats.expected[r.code]=(stats.expected[r.code]??0)+1;assert.equal((await repo.read(s.branchId)).state.revision,s.revision);return;}
  s=r.nextState;stats.commits++;
  if(kind==='ATTACK'||kind==='COMBAT_EQUIPPED_ATTACK'){const m=powerModifiers(old,actorId,payload.targetId,'Sword Art'),target=old.actors[payload.targetId],after=s.actors[payload.targetId];stats.attacks++;if(m.gap<0){stats.upwardAttacks++;assert.ok(after.hp>=1);}if(m.gap>0)stats.downwardAttacks++;assert.equal(s.actors[actorId].qi,old.actors[actorId].qi-10);assert.ok(after.hp<=target.hp);if(after.hp===target.hp)stats.zeroDamage++;}
  if(random(9)===0){assert.equal((await repo.dispatch(c)).duplicate,true);stats.retries++;}
 }
 await go('SOURCE_ATTACH',{storyStart:'The Heavens Take Notice',traits:[],skills:['Sword Art','Qi Circulation']},'pc_001',true);await go('SOURCE_ASSIGN_ATTRIBUTES',{attributes:{body:13,agility:13,endurance:13,spirit:13,comprehension:13,presence:11}},'pc_001',true);await go('SOURCE_ENABLE_PROGRESSION',{},'pc_001',true);await go('SOURCE_EQUIP',{itemId:'Iron Practice Sword'},'pc_001',true);
 let id;for(let j=0;j<200;j++){id=`first_${i}_${j}`;if((await roll({seed:s.seed,branchId:s.branchId,commandId:id})).face>=11)break;}
 await go('BREAKTHROUGH',{},'pc_001',true,id);await go('COMBAT_POWER_ENABLE',{},'pc_001',true);for(let j=0;j<6;j++)await go('MEDITATE',{},'pc_001',true);const head=await repo.read();
 for(let b=0;b<5;b++){
  s=(await repo.fork({fromRevision:head.state.revision,newBranchId:`spar-${b}`})).state;stats.branches++;
  for(let j=0;j<24;j++){switch(random(7)){case 0:await go('ATTACK',{targetId:'npc_001',techniqueId:'basic_sword'});break;case 1:await go('COMBAT_EQUIPPED_ATTACK',{targetId:'npc_001'});break;case 2:await go('ATTACK',{targetId:'pc_001',techniqueId:'basic_sword'},'npc_001');break;case 3:await go('MEDITATE');break;case 4:await go('WAIT',{ticks:random(20)+1});break;case 5:await go('SOURCE_TRAIN_EXTENDED',{name:'Sword Art'});break;case 6:await go('COMBAT_POWER_ENABLE');break;}}
  const branch=await repo.read(s.branchId);assert.equal((await repo.verifyReplay(s.branchId)).stateHash,branch.stateHash);
  // Parent must remain untouched by branch sparring.
  assert.equal((await repo.read()).stateHash,head.stateHash);
 }
 for(const format of ['v1','v2']){const branch=await repo.read(s.branchId),target=new CampaignRepository(new MemoryStorage());assert.equal((await target.importBundle(await repo.exportBundle(s.branchId,{format}))).stateHash,branch.stateHash);assert.equal((await target.verifyReplay(s.branchId)).stateHash,branch.stateHash);stats.exportChecks++;}
}
assert.ok(stats.attacks>0&&stats.upwardAttacks>0&&stats.downwardAttacks>0&&stats.denials>0);console.log(JSON.stringify(stats,null,2));
