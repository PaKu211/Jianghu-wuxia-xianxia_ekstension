/** Mixed M7.2 session/checkpoint/replay test; independent from generic 10K WAIT stress. */
import assert from 'node:assert/strict';
import {CampaignRepository,MemoryStorage} from '../src/core/repository.js';
import {hashObject} from '../src/core/crypto.js';
import {skillProgress} from '../src/source-systems/training.js';
const repo=new CampaignRepository(new MemoryStorage());let r=await repo.create();
const skills=['Insight','Meditation','Qi Circulation'];
async function dispatch(kind,payload){const s=r.state;const result=await repo.dispatch({commandId:'stress_'+s.revision,campaignId:s.campaignId,branchId:s.branchId,actorId:'pc_001',origin:'manual-ui',expectedRevision:s.revision,kind,payload});assert.equal(result.ok,true,result.code);r=await repo.read(s.branchId);}
await dispatch('SOURCE_ATTACH',{storyStart:'A Seat at the Table',traits:[],skills});
await dispatch('SOURCE_ASSIGN_ATTRIBUTES',{attributes:{body:13,agility:13,endurance:13,spirit:13,comprehension:13,presence:11}});
await dispatch('SOURCE_REDEEM_STONES',{quantity:7});
for(let i=0;i<300;i++){await dispatch('SOURCE_TRAIN_SKILL',{name:skills[i%3]});if(i%3===2)await dispatch('WAIT',{ticks:1});}
const verification=await repo.verifyReplay();assert.equal(verification.stateHash,await hashObject(r.state));assert.equal(r.state.logicalTick,2500);assert.equal(r.state.revision,403);
for(const n of skills)assert.equal(r.state.sourceSystems.training[n].sessions,100);
const target=new CampaignRepository(new MemoryStorage());const imported=await target.importBundle(await repo.exportBundle('branch-main',{format:'v2'}));assert.equal(imported.stateHash,r.stateHash);assert.equal((await target.verifyReplay()).ok,true);
const fork=await repo.fork({fromBranchId:'branch-main',fromRevision:3,newBranchId:'pre-training'});assert.equal(fork.state.sourceSystems.training,undefined);assert.equal((await repo.read('branch-main')).stateHash,r.stateHash);
console.log(JSON.stringify({result:'PASS',commits:403,trainingSessions:300,waits:100,tick:2500,skillProgress:skillProgress(100),replayHash:verification.stateHash,restored:true,forkIsolated:true},null,2));
