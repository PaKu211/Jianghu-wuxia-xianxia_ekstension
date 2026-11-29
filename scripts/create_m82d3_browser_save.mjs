import {CampaignRepository,MemoryStorage} from '../src/core/repository.js';
import {setup} from './typed_fixture.mjs';
const repo=new CampaignRepository(new MemoryStorage()),s=await setup(repo,'m82d3-browser');console.log(JSON.stringify({bundle:await repo.exportBundle(),revision:s.revision}));
