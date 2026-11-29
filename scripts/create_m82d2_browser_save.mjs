import {CampaignRepository,MemoryStorage} from '../src/core/repository.js';
import {setup,command,hitId,fire,targetId} from './typed_fixture.mjs';
const repo=new CampaignRepository(new MemoryStorage()),s=await setup(repo,'m82d2-browser');const r=await repo.dispatch(command(s,'COMBAT_CAST',{name:fire,targetId},await hitId(s)));if(!r.ok)throw Error(r.code);console.log(JSON.stringify({bundle:await repo.exportBundle(),revision:r.revision}));
