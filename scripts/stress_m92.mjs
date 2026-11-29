import assert from 'node:assert/strict';
import {CampaignRepository,MemoryStorage} from '../src/core/repository.js';
import {travelOptions} from '../src/world/travel.js';
import {stageGMProposal,approveGMProposal} from '../src/ai/gm-orchestrator.js';
const totals={attempts:0,commits:0,denials:0,reviewedTrips:0,retries:0,forks:0,bundles:0};let id=0;
for(let j=0;j<4;j++){
 const repo=new CampaignRepository(new MemoryStorage());let s=(await repo.create({campaignId:`travel-stress-${j}`,seed:`travel-${j}`})).state;
 const dispatch=async(kind,payload={},allowed=[])=>{const cmd={campaignId:s.campaignId,branchId:s.branchId,actorId:'pc_001',origin:'manual-ui',expectedRevision:s.revision,commandId:`m92-${++id}`,kind,payload};const r=await repo.dispatch(cmd);totals.attempts++;if(!r.ok){assert.ok(allowed.includes(r.code),`${kind}: ${r.code}`);totals.denials++;return;}s=r.nextState;totals.commits++;if(id%7===0){assert.equal((await repo.dispatch(cmd)).revision,r.revision);totals.retries++;}};
 await dispatch('WORLD_LIFE_ENABLE');
 for(let i=0;i<40;i++){
  const opts=travelOptions(s).filter(x=>x.ready);
  if(i%5===0)await dispatch('TRAVEL_LOCATION',{toLocation:'invalid-destination'},['TRAVEL_LINK_NOT_SUPPORTED']);
  else if(i%3===0&&opts.length){const option=opts[(i+j)%opts.length];const staged=await stageGMProposal(s,{version:2,kind:'TRAVEL_LOCATION',payload:{toLocation:option.toLocation}});assert.ok(staged.ok,staged.code);const r=await approveGMProposal(repo,staged);assert.ok(r.ok);assert.equal(r.stateHash,staged.review.expectedNextHash);s=r.nextState;totals.attempts++;totals.commits++;totals.reviewedTrips++;await assert.rejects(approveGMProposal(repo,staged),/GM_STALE_PROPOSAL/);totals.retries++;}
  else if(i%2===0&&opts.length)await dispatch('TRAVEL_LOCATION',{toLocation:opts[(i+j)%opts.length].toLocation});
  else await dispatch('WAIT',{ticks:1+i%11});
 }
 const head=await repo.read();assert.equal((await repo.verifyReplay()).stateHash,head.stateHash);
 for(const format of ['v1','v2']){const dest=new CampaignRepository(new MemoryStorage());assert.equal((await dest.importBundle(await repo.exportBundle('branch-main',{format}))).stateHash,head.stateHash);assert.equal((await dest.verifyReplay()).stateHash,head.stateHash);totals.bundles++;}
 const fork=await repo.fork({fromRevision:head.state.revision,newBranchId:'travel-fork'});assert.deepEqual(fork.state.worldTravel,head.state.worldTravel);assert.equal((await repo.verifyReplay('travel-fork')).stateHash,fork.stateHash);totals.forks++;
}console.log(JSON.stringify({...totals,unexpectedFailures:0},null,2));
