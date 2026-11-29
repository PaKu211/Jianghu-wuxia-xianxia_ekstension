import {CampaignRepository,MemoryStorage} from '../src/core/repository.js';
const repo=new CampaignRepository(new MemoryStorage());let s=(await repo.create({startingLocationId:'Spirit Herb Market',campaignId:'m82b-browser'})).state;
for(const [kind,payload] of [['SOURCE_ATTACH',{storyStart:'Tavern Brawl Aftermath',traits:[],skills:[]}],['ATTACK',{targetId:'npc_001',techniqueId:'basic_sword'}],['MEET_NPC',{name:'Noh Su-Ah'}],['SOCIAL_APPROACH',{name:'Noh Su-Ah',topic:'trade'}]]){const r=await repo.dispatch({commandId:`fixture_${s.revision}`,campaignId:s.campaignId,branchId:s.branchId,actorId:'pc_001',origin:'manual-ui',expectedRevision:s.revision,kind,payload});if(!r.ok)throw Error(r.code);s=r.nextState;}
console.log(JSON.stringify(await repo.exportBundle()));
