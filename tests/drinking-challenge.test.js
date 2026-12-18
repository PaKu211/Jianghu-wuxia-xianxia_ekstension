import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {initialState} from '../src/core/rulesets.js';
import {apply,replay,assertState} from '../src/core/kernel.js';
import {canonical,clone,hashObject} from '../src/core/crypto.js';
import {CampaignRepository,MemoryStorage} from '../src/core/repository.js';
import {getCharacterStart} from '../src/source-systems/character-starts.js';
import {getExtendedStart,requiredTraitsV2} from '../src/source-systems/extended-starts.js';
import {npcPositionAt,localScheduledNPCs} from '../src/world/npc-autonomy.js';
import {JOURNEY_QUESTS,journeyQuestView} from '../src/world/journey-quests.js';
import {drinkingChallengeDraw} from '../src/world/drinking-challenge.js';

const PREPARATION_ID='drinking-challenge-preparation';
const QUEST_ID='drinking-challenge-contest';
const HOST='Ho Soo-Jin';
const attributes={body:13,agility:13,endurance:13,spirit:13,comprehension:13,presence:11};
const cmd=(s,kind,payload={},over={})=>({campaignId:s.campaignId,branchId:s.branchId,
 commandId:`drinking_${s.revision}_${kind}`,actorId:'pc_001',origin:'manual-ui',
 expectedRevision:s.revision,kind,payload,...over});

async function setup(seed='drinking-challenge-seed',repo=null){
 const genesis=repo?(await repo.create({seed})).state:await initialState({seed}),events=[];let state=genesis;
 const run=async(kind,payload={},over={})=>{
  const command=cmd(state,kind,payload,over),result=repo?await repo.dispatch(command):await apply(state,command);
  assert.ok(result.ok,`${kind}: ${result.code}`);events.push(...result.events);state=result.nextState;return result;
 };
 const start=getCharacterStart('Last Meal for the Dying'),extended=getExtendedStart('Last Meal for the Dying');
 if(start)await run('CHARACTER_CREATE',{storyStart:start.name,displayName:'Drinking challenge applicant',
  traits:[...start.requiredTraits,...start.suggestedTraits],skills:[],attributes,
  locationId:start.locationId,areaId:start.areaId});
 else{
  assert.ok(extended);
  await run('CHARACTER_CREATE_V2',{version:2,storyStart:extended.name,displayName:'Drinking challenge applicant',
   traits:requiredTraitsV2(extended.name,extended.suggestedRealm),skills:[],attributes,
   locationId:extended.locationId,areaId:extended.areaOptions[0]??null,realmId:extended.suggestedRealm});
 }
 for(const kind of ['WORLD_EXPEDITION_ENABLE','NPC_NETWORK_ENABLE','JOURNEY_QUESTS_ENABLE'])await run(kind);
 return {genesis,events,run,get state(){return state;}};
}
async function present(f,name=HOST){
 for(let i=0;i<96;i++){
  if(localScheduledNPCs(f.state,{limit:32}).some(npc=>npc.name===name))return;
  await f.run('WAIT',{ticks:1});
 }
 assert.fail(`${name} did not appear at Cloud Recess Tavern`);
}
async function acceptContest(f){
 await f.run('JOURNEY_QUEST_ACCEPT',{questId:PREPARATION_ID});
 await present(f);await f.run('MEET_NPC',{name:HOST});
 await f.run('JOURNEY_QUEST_CLAIM',{questId:PREPARATION_ID});
 await f.run('JOURNEY_QUEST_ACCEPT',{questId:QUEST_ID});
}
function winningSeed(revision,state){
 const attrs=state.sourceSystems.attributeAllocation,base=Math.floor((attrs.endurance+attrs.comprehension)/8);
 for(let i=0;i<100000;i++){
  const candidate=i.toString(16).padStart(32,'0');
  const first=drinkingChallengeDraw(candidate,revision+1)+base;
  const second=drinkingChallengeDraw(candidate,revision+2)+base;
  if(first<11&&first+3>=11&&second+3>=14)return candidate;
 }
 return null;
}
async function deny(state,kind,payload,code){
 const before=canonical(state),result=await apply(state,cmd(state,kind,payload));
 assert.equal(result.ok,false);assert.equal(result.code,code);assert.equal(canonical(state),before);
 assert.equal(canonical(result.nextState),before);assert.deepEqual(result.events,[]);
}

test('Drinking Challenge records the two opening rounds and the completed Ho Soo-Jin round only',async()=>{
 const world=JSON.parse(await readFile(new URL('../worldpack/New World.json',import.meta.url),'utf8'));
 const source=world.quests['The Drinking Challenge'],prep=JOURNEY_QUESTS[PREPARATION_ID],def=JOURNEY_QUESTS[QUEST_ID];
 assert.ok(def,'the source contest needs a dedicated receipt-backed Journey stage');
 assert.equal(def.sourceQuest,source.name);
 assert.deepEqual(def.sourceObjectiveIds,['beat_the_first_two','face_ho_soo_jin']);
 assert.equal(def.scope,'preparation');
 assert.deepEqual(def.objectives.map(objective=>objective.id),['beat_the_first_two','face_ho_soo_jin']);
 assert.equal(prep.sourceObjectiveIds,undefined,'contact remains preparation only');
 assert.deepEqual(Object.keys(source.objectives),['beat_the_first_two','face_ho_soo_jin']);
 assert.match(source.questStatement,/three opponents of escalating tolerance/i);
 assert.match(source.questStatement,/qi-reactive rice wine/i);

 const probe=await setup();
 assert.equal(probe.state.actors.pc_001.locationId,'Cloud Recess Tavern');
 await deny(probe.state,'TAVERN_DRINKING_FIRST_ROUND',{style:'read'},'DRINKING_CHALLENGE_JOURNEY_REQUIRED');
 await deny(probe.state,'JOURNEY_QUEST_ACCEPT',{questId:QUEST_ID},'DRINKING_CHALLENGE_PREPARATION_REQUIRED');
 await acceptContest(probe);
 assert.equal(journeyQuestView(probe.state).find(row=>row.id===PREPARATION_ID).phase,'FILED');
 const seed=winningSeed(probe.state.revision,probe.state);assert.ok(seed,'deterministic winning-and-losing opening-round fixture exists');
 const repo=new CampaignRepository(new MemoryStorage()),f=await setup(seed,repo);
 await acceptContest(f);
 assert.equal(f.state.revision,probe.state.revision);
 assert.deepEqual(journeyQuestView(f.state).find(row=>row.id===QUEST_ID).objectives.map(row=>row.completed),[0,0]);
 await deny(f.state,'TAVERN_DRINKING_FINAL_ROUND',{style:'read'},'DRINKING_CHALLENGE_FIRST_TWO_REQUIRED');

 // The contest receipts are intentionally a local abstraction: no wine item,
 // intoxication, purse, reputation, approval, or authored quest completion.
 const failed=await repo.fork({fromRevision:f.state.revision,newBranchId:'drinking-first-round-lost'});
 const lost=await repo.dispatch(cmd(failed.state,'TAVERN_DRINKING_FIRST_ROUND',{style:'force'}));
 assert.ok(lost.ok,lost.code);
 assert.equal(lost.nextState.drinkingChallenge.rounds[0].result,'lost');
 assert.deepEqual(lost.nextState.journeyQuests.records[QUEST_ID].evidence,[]);
 await deny(lost.nextState,'TAVERN_DRINKING_FIRST_ROUND',{style:'read'},'DRINKING_CHALLENGE_ROUND_LOST');
 await f.run('TAVERN_DRINKING_FIRST_ROUND',{style:'read'});
 await f.run('TAVERN_DRINKING_FIRST_ROUND',{style:'read'});
 assert.deepEqual(f.state.journeyQuests.records[QUEST_ID].evidence.map(row=>row.objectiveId),['beat_the_first_two']);
 assert.deepEqual(journeyQuestView(f.state).find(row=>row.id===QUEST_ID).objectives.map(row=>row.completed),[1,0]);
 const assets=canonical({wallets:f.state.wallets,inventory:f.state.sourceSystems.inventory});
 const side=await repo.fork({fromRevision:f.state.revision,newBranchId:'drinking-before-final'});
 const final=await f.run('TAVERN_DRINKING_FINAL_ROUND',{style:'read'});
 assert.ok(['won','lost'].includes(f.state.drinkingChallenge.final.result));
 assert.deepEqual(f.state.journeyQuests.records[QUEST_ID].evidence.map(row=>row.objectiveId),
  ['beat_the_first_two','face_ho_soo_jin']);
 assert.deepEqual(journeyQuestView(f.state).find(row=>row.id===QUEST_ID).objectives.map(row=>row.completed),[1,1]);
 assert.equal(journeyQuestView(f.state).find(row=>row.id===QUEST_ID).authoredStoryComplete,false);
 assert.equal(canonical({wallets:f.state.wallets,inventory:f.state.sourceSystems.inventory}),assets);
 assert.equal(final.events.length,1);
 await deny(f.state,'TAVERN_DRINKING_FINAL_ROUND',{style:'force'},'DRINKING_CHALLENGE_FINAL_COMPLETE');
 assert.deepEqual(await replay(f.genesis,f.events),f.state);
 assert.equal((await repo.read('drinking-before-final')).state.drinkingChallenge.final,null);
 assert.equal((await repo.verifyReplay('drinking-before-final')).stateHash,(await repo.read('drinking-before-final')).stateHash);
 assert.equal((await repo.verifyReplay('drinking-first-round-lost')).stateHash,(await repo.read('drinking-first-round-lost')).stateHash);
 const head=(await repo.read()).stateHash;
 for(const format of ['v1','v2']){
  const restored=new CampaignRepository(new MemoryStorage());
  assert.equal((await restored.importBundle(await repo.exportBundle('branch-main',{format}))).stateHash,head);
  assert.deepEqual((await restored.read()).state,f.state);
 }
 const forged=clone(f.state);forged.drinkingChallenge.final.result='won';
 if(forged.drinkingChallenge.final.result===f.state.drinkingChallenge.final.result)forged.drinkingChallenge.final.score++;
 await assert.rejects(async()=>assertState(forged),/DRINKING_CHALLENGE_STATE_INVALID/);
 const forgedProfile=clone(f.state);
 forgedProfile.drinkingChallenge.final.endurance=16;
 forgedProfile.drinkingChallenge.final.comprehension=16;
 forgedProfile.drinkingChallenge.final.score=forgedProfile.drinkingChallenge.final.draw+4+
  (forgedProfile.drinkingChallenge.final.style==='read'?3:
   forgedProfile.drinkingChallenge.final.style==='pace'?1:0);
 forgedProfile.drinkingChallenge.final.result=forgedProfile.drinkingChallenge.final.score>=17?'won':'lost';
 await assert.rejects(async()=>assertState(forgedProfile),/DRINKING_CHALLENGE_STATE_INVALID/);
 const eventIndex=f.events.findIndex(event=>event.kind==='TAVERN_DRINKING_FINAL_ROUND');
 assert.ok(eventIndex>=0);
 const event=clone(f.events[eventIndex]);
 const ledgerPatch=event.payload.changes.find(change=>change.path[0]==='drinkingChallenge');
 assert.ok(ledgerPatch);
 if(ledgerPatch.path.length===1)ledgerPatch.value.final.result=f.state.drinkingChallenge.final.result==='won'?'lost':'won';
 else if(ledgerPatch.path[1]==='final'&&ledgerPatch.path.length===2)
  ledgerPatch.value.result=f.state.drinkingChallenge.final.result==='won'?'lost':'won';
 else assert.fail(`unexpected drinking challenge event patch: ${ledgerPatch.path.join('.')}`);
 delete event.eventHash;event.eventHash=await hashObject(event);
 await assert.rejects(replay(f.genesis,[...f.events.slice(0,eventIndex),event,...f.events.slice(eventIndex+1)]),
  /DRINKING_CHALLENGE_STATE_INVALID|COMBAT_SEMANTIC_REPLAY_DRIFT/);
});
