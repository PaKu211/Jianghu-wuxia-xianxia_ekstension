import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
const root=process.argv[2];
const {CampaignRepository,MemoryStorage}=await import(pathToFileURL(root+'/src/core/repository.js'));
const {hashObject}=await import(pathToFileURL(root+'/src/core/crypto.js'));
const repo=new CampaignRepository(new MemoryStorage());let state=(await repo.create()).state;
for(let i=0;i<17;i++){const r=await repo.dispatch({commandId:'c'+i,campaignId:state.campaignId,branchId:state.branchId,actorId:'pc_001',origin:'manual-ui',expectedRevision:state.revision,kind:'WAIT',payload:{ticks:1}});assert.ok(r.ok);state=r.nextState;}
const w=await repo.exportBundle();const row=w.bundle.commits[16];w.bundle.commits[16]={codec:'jianghu-delta-v1',branchId:row.state.branchId,revision:16,stateHash:row.stateHash,event:row.event,command:row.command,createdFrom:row.createdFrom,rowHash:await hashObject(row)};w.checksum=await hashObject(w.bundle);
const kv=new MemoryStorage(),target=new CampaignRepository(kv);let result;try{await target.importBundle(w);result='ACCEPTED';}catch(e){result=e.message;}console.log(JSON.stringify({result,keys:(await kv.list()).length,head:await kv.get('head/branch-main')}));
