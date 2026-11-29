import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const load=(root,p)=>import(pathToFileURL(resolve(root,p)).href);
const [oldRoot,newRoot]=process.argv.slice(2);if(!oldRoot||!newRoot)throw Error('Usage: node audit.mjs OLD_ROOT NEW_ROOT');
const old=await load(oldRoot,'src/core/repository.js'),current=await load(newRoot,'src/core/repository.js'),gm=await load(oldRoot,'src/ai/gm-orchestrator.js');
const base=new old.CampaignRepository(new old.MemoryStorage());const init=await base.create({seed:'g103u2-compat',campaignId:'campaign-u2'});
const review=await gm.stageGMProposal(init.state,{kind:'WAIT',payload:{ticks:3}});assert.ok(review.ok);assert.ok((await gm.approveGMProposal(base,review)).ok);const head=await base.read();
const outcomes=[];for(const format of ['v1','v2']){const bundle=await base.exportBundle('branch-main',{format});const hashes=[];for(const R of [old,current]){const repo=new R.CampaignRepository(new R.MemoryStorage());const loaded=await repo.importBundle(bundle);assert.equal(loaded.stateHash,head.stateHash);const s=loaded.state;const r=await repo.dispatch({commandId:'u2-continue',campaignId:s.campaignId,branchId:s.branchId,actorId:'pc_001',expectedRevision:s.revision,kind:'WAIT',payload:{ticks:1},origin:'manual-ui'});assert.ok(r.ok);const replay=await repo.verifyReplay();assert.equal(replay.stateHash,r.stateHash);hashes.push(r.stateHash);}assert.equal(hashes[0],hashes[1]);outcomes.push({format,initialRevision:head.state.revision,finalRevision:head.state.revision+1,hash:hashes[0]});}assert.equal(outcomes[0].hash,outcomes[1].hash);console.log(JSON.stringify(outcomes,null,2));
