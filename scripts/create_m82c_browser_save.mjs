import {CampaignRepository,MemoryStorage} from '../src/core/repository.js';
import {roll} from '../src/core/rng.js';
const repo=new CampaignRepository(new MemoryStorage());let s=(await repo.create({campaignId:'m82c-browser'})).state;
async function go(kind,payload={},commandId=`fixture_${s.revision}`){const r=await repo.dispatch({commandId,campaignId:s.campaignId,branchId:s.branchId,actorId:'pc_001',origin:'manual-ui',expectedRevision:s.revision,kind,payload});if(!r.ok)throw Error(r.code);s=r.nextState;}
await go('SOURCE_ATTACH',{storyStart:'A Seat at the Table',traits:[],skills:['Qi Circulation','Sword Art']});await go('SOURCE_ASSIGN_ATTRIBUTES',{attributes:{body:13,agility:13,endurance:13,spirit:13,comprehension:13,presence:11}});await go('SOURCE_ENABLE_PROGRESSION');for(let i=0;i<3;i++)await go('SOURCE_TRAIN_SKILL',{name:'Qi Circulation'});
for(let i=0;i<100;i++){const id=`breakthrough_${i}`;if((await roll({seed:s.seed,branchId:s.branchId,commandId:id})).face>=11){await go('BREAKTHROUGH',{},id);break;}}
for(let i=0;i<20;i++)await go('MEDITATE');console.log(JSON.stringify(await repo.exportBundle()));
