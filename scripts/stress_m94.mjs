import assert from 'node:assert/strict';import {CampaignRepository,MemoryStorage} from '../src/core/repository.js';import {roll} from '../src/core/rng.js';import {canonicalQuestView,FOUNDATION_QUEST} from '../src/world/canonical-quests.js';import {ambientSchedule} from '../src/world/canonical-events.js';
let seq=0;const stats={attempts:0,commits:0,expectedDenials:0,successfulBreakthroughs:0,failedBreakthroughs:0,waits:0,retries:0,bundles:0,forks:0};
const p={questId:FOUNDATION_QUEST};
for(let j=0;j<6;j++){
 const repo=new CampaignRepository(new MemoryStorage());let s=(await repo.create({campaignId:`m94-${j}`,seed:j.toString(16).padStart(32,"0")})).state;
 const send=async(kind,payload={},deny=null,commandId=`m94-${++seq}`)=>{const c={commandId,campaignId:s.campaignId,branchId:s.branchId,actorId:'pc_001',origin:'manual-ui',expectedRevision:s.revision,kind,payload};const r=await repo.dispatch(c);stats.attempts++;if(deny){assert.equal(r.code,deny);assert.equal(r.ok,false);stats.expectedDenials++;return;}assert.ok(r.ok,`${kind}: ${r.code}`);s=r.nextState;stats.commits++;if(stats.commits%7===0){assert.equal((await repo.dispatch(c)).duplicate,true);stats.retries++;}};
 const dice=async(success)=>{for(let n=0;n<100;n++){const commandId=`m94-${j}-roll-${success}-${n}`;if(((await roll({seed:s.seed,branchId:s.branchId,commandId})).face>=11)===success)return commandId;}throw Error('no dice');};
 await send('SOURCE_ATTACH',{storyStart:j%2?'No Peace at the Driftisle':'Reborn in the Gorge',traits:[],skills:['Qi Circulation']});await send('SOURCE_TRACK_QUEST',p);await send('CANON_QUEST_ACCEPT',p);await send('WORLD_LIFE_ENABLE');await send('WORLD_EVENTS_ENABLE');await send('CANON_QUEST_ACCEPT',p,'CANON_QUEST_ALREADY_ACCEPTED');
 const rev=s.revision;
 if(j%2){await send('BREAKTHROUGH',{},null,await dice(false));stats.failedBreakthroughs++;assert.equal(canonicalQuestView(s).phase,'OPEN_MERIDIANS');await send('PURCHASE',{itemId:'spirit_pill',quantity:1});for(let n=0;n<6;n++)await send('MEDITATE');}
 await send('BREAKTHROUGH',{},null,await dice(true));stats.successfulBreakthroughs++;assert.equal(canonicalQuestView(s).phase,'COMPLETED');
 for(let n=0;n<20;n++){await send('WAIT',{ticks:((n*37+j*13)%160)+1});stats.waits++;assert.deepEqual(s.ambientEvents.fired,ambientSchedule(s.ambientEvents.enabledAt,s.logicalTick));}
 const head=await repo.read();assert.equal((await repo.verifyReplay()).stateHash,head.stateHash);
 for(const format of ['v1','v2']){const copy=new CampaignRepository(new MemoryStorage());assert.equal((await copy.importBundle(await repo.exportBundle('branch-main',{format}))).stateHash,head.stateHash);assert.equal((await copy.verifyReplay()).stateHash,head.stateHash);stats.bundles++;}
 const fork=await repo.fork({fromRevision:rev,newBranchId:'quest-fork'});assert.equal(canonicalQuestView(fork.state).phase,'PREPARE');assert.deepEqual(fork.state.ambientEvents.fired,{});assert.equal((await repo.verifyReplay('quest-fork')).stateHash,fork.stateHash);stats.forks++;
}
console.log(JSON.stringify({...stats,unexpectedFailures:0},null,2));
