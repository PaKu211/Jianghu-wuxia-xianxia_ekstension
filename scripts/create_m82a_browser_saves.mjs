import {CampaignRepository,MemoryStorage} from '../src/core/repository.js';
import {roll} from '../src/core/rng.js';
async function build(start,kind){const repo=new CampaignRepository(new MemoryStorage());let s=(await repo.create({campaignId:`m82a-${kind}`})).state;
 async function go(kind,payload,actorId='pc_001',commandId=`fixture_${s.revision}`){const r=await repo.dispatch({commandId,campaignId:s.campaignId,branchId:s.branchId,actorId,origin:'manual-ui',expectedRevision:s.revision,kind,payload});if(!r.ok)throw Error(r.code);s=r.nextState;}
 await go('SOURCE_ATTACH',{storyStart:start,traits:[],skills:[]});
 if(kind==='pill'){let id;for(let i=0;i<100;i++){const candidate=`injury_${i}`,d=await roll({seed:s.seed,branchId:s.branchId,commandId:candidate});if(d.face>=11){id=candidate;break;}}if(!id)throw Error('NO_HIT');await go('ATTACK',{targetId:'pc_001',techniqueId:'basic_sword'},'npc_001',id);}
 return await repo.exportBundle();}
console.log(JSON.stringify({pill:await build('Tavern Brawl Aftermath','pill'),sword:await build('The Heavens Take Notice','sword')}));
