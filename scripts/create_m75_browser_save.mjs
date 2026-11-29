/** Build a real, validated fork checkpoint for focused browser smoke. No synthetic stats. */
import assert from 'node:assert/strict';
import {CampaignRepository,MemoryStorage} from '../src/core/repository.js';
const repo=new CampaignRepository(new MemoryStorage());let s=(await repo.create({campaignId:'m75-browser'})).state;
async function go(kind,payload){const r=await repo.dispatch({commandId:`fixture_${s.revision}`,campaignId:s.campaignId,branchId:s.branchId,actorId:'pc_001',origin:'manual-ui',expectedRevision:s.revision,kind,payload});assert.equal(r.ok,true,r.code);s=r.nextState;}
const skills=['Qi Circulation','Medical Art'];
await go('SOURCE_ATTACH',{storyStart:'A Seat at the Table',traits:[],skills});await go('SOURCE_ASSIGN_ATTRIBUTES',{attributes:{body:13,agility:13,endurance:13,spirit:13,comprehension:13,presence:11}});await go('SOURCE_ENABLE_PROGRESSION',{});
for(const name of skills)for(let i=0;i<100;i++)await go('SOURCE_TRAIN_SKILL',{name});
for(const name of ['Qi Reinforcement','Qi Healing Circulation','Ice Prison Bind'])await go('SOURCE_LEARN_ABILITY',{name});
assert.equal((await repo.verifyReplay()).ok,true);
await repo.fork({fromRevision:s.revision,newBranchId:'browser-combat'});console.log(JSON.stringify(await repo.exportBundle('browser-combat')));
