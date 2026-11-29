import assert from 'node:assert/strict';
import {CampaignRepository,MemoryStorage} from '../src/core/repository.js';
import {roll} from '../src/core/rng.js';
import {cultivationStage} from '../src/source-systems/cultivation.js';
import {skillProgress} from '../src/source-systems/training.js';
const stats={repositories:0,attempts:0,commits:0,denials:0,retries:0,refinements:0,majorSuccess:0,majorFailure:0,practice:0,exportChecks:0,forks:0,expected:{}};
let rng=0x82c2026;const random=n=>{rng^=rng<<13;rng^=rng>>>17;rng^=rng<<5;return (rng>>>0)%n;};
const expected=new Set(['CULTIVATION_PRACTICE_REQUIRED','CULTIVATION_PRECONDITION_FAILED','CULTIVATION_PILL_REQUIRED','INSUFFICIENT_FUNDS','CAPACITY_EXCEEDED','SOURCE_CURRENCY_INSUFFICIENT','ACTOR_INCAPACITATED','INSUFFICIENT_QI']);
for(let i=0;i<4;i++){
 const repo=new CampaignRepository(new MemoryStorage());let s=(await repo.create({campaignId:`m82c-stress-${i}`})).state,seq=0;stats.repositories++;
 async function go(kind,payload={},required=false,id){const old=s,c={commandId:id??`stress_${i}_${++seq}`,campaignId:s.campaignId,branchId:s.branchId,actorId:'pc_001',origin:'manual-ui',expectedRevision:s.revision,kind,payload};stats.attempts++;const r=await repo.dispatch(c);
 if(!r.ok){assert.ok(!required&&expected.has(r.code),`${kind}: ${r.code}`);stats.denials++;stats.expected[r.code]=(stats.expected[r.code]||0)+1;assert.equal((await repo.read()).state.revision,s.revision);return;}
 stats.commits++;s=r.nextState;
 if(kind==='SOURCE_TRAIN_EXTENDED'){stats.practice++;assert.equal(s.sourceSystems.training[payload.name].sessions,(old.sourceSystems.training?.[payload.name]?.sessions??0)+1);}
 if(kind==='CULTIVATION_ADVANCE'){const a=old.sourceCultivation.step,b=s.sourceCultivation.step;assert.ok(b===a||b===a+1);if(a%4===3){assert.equal(s.actors.pc_001.qi,old.actors.pc_001.qi-60);assert.equal(s.inventories.pc_001.items.spirit_pill??0,(old.inventories.pc_001.items.spirit_pill??0)-1);if(b>a)stats.majorSuccess++;else stats.majorFailure++;}else{assert.equal(s.actors.pc_001.qi,old.actors.pc_001.qi-40);assert.equal(b,a+1);stats.refinements++;}}
 if(random(13)===0){assert.equal((await repo.dispatch(c)).duplicate,true);stats.retries++;}
 }
 await go('SOURCE_ATTACH',{storyStart:'A Seat at the Table',traits:[],skills:['Qi Circulation','Sword Art','Body Tempering']},true);await go('SOURCE_ASSIGN_ATTRIBUTES',{attributes:{body:13,agility:13,endurance:13,spirit:13,comprehension:13,presence:11}},true);await go('SOURCE_ENABLE_PROGRESSION',{},true);
 while(skillProgress(s.sourceSystems.training?.['Qi Circulation']?.sessions??0).level<5)await go('SOURCE_TRAIN_SKILL',{name:'Qi Circulation'},true);
 let id;for(let j=0;j<200;j++){id=`first_${i}_${j}`;if((await roll({seed:s.seed,branchId:s.branchId,commandId:id})).face>=11)break;}
 await go('BREAKTHROUGH',{},true,id);const forkRev=s.revision;await go('CULTIVATION_BEGIN',{},true);
 // Force realistic preparation and success/failure opportunities without injected funds.
 for(let k=0;k<4;k++){while(s.actors.pc_001.cultivationProgress<100||s.actors.pc_001.qi<80)await go('MEDITATE',{},true);if(k===3)await go('PURCHASE',{itemId:'spirit_pill',quantity:1},true);await go('CULTIVATION_ADVANCE',{},true);}
 for(let j=0;j<60;j++){switch(random(7)){case 0:await go('CULTIVATION_ADVANCE');break;case 1:await go('SOURCE_TRAIN_EXTENDED',{name:'Sword Art'});break;case 2:await go('SOURCE_TRAIN_EXTENDED',{name:'Body Tempering'});break;case 3:await go('MEDITATE');break;case 4:await go('WAIT',{ticks:random(30)+1});break;case 5:await go('SOURCE_TRAIN_SKILL',{name:'Qi Circulation'});break;case 6:await go('PURCHASE',{itemId:'spirit_pill',quantity:1});break;}}
 const head=await repo.read();assert.equal((await repo.verifyReplay()).stateHash,head.stateHash);
 for(const format of ['v1','v2']){const target=new CampaignRepository(new MemoryStorage());assert.equal((await target.importBundle(await repo.exportBundle('branch-main',{format}))).stateHash,head.stateHash);assert.equal((await target.verifyReplay()).stateHash,head.stateHash);stats.exportChecks++;}
 const fork=await repo.fork({fromRevision:forkRev,newBranchId:'before-cultivation'});assert.equal(fork.state.sourceCultivation,undefined);assert.equal((await repo.read()).stateHash,head.stateHash);stats.forks++;
}
assert.ok(stats.practice>0&&stats.refinements>=12&&stats.majorSuccess+stats.majorFailure>=4);console.log(JSON.stringify(stats,null,2));
