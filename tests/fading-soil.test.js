import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {initialState} from '../src/core/rulesets.js';
import {apply,assertState,replay} from '../src/core/kernel.js';
import {canonical} from '../src/core/crypto.js';
import {CampaignRepository,MemoryStorage} from '../src/core/repository.js';
import {getCharacterStart} from '../src/source-systems/character-starts.js';
import {JOURNEY_QUESTS,journeyQuestView} from '../src/world/journey-quests.js';
import {npcPositionAt} from '../src/world/npc-autonomy.js';
import {routeWithinLocation} from '../src/world/geography.js';
import {WORLD_EXPEDITION_LOCATIONS,planWorldExpedition} from '../src/world/world-exploration.js';
import {FADING_SOIL_SITE} from '../src/world/fading-soil.js';

const attributes={body:13,agility:13,endurance:13,spirit:13,comprehension:13,presence:11};
const cmd=(s,kind,payload={},over={})=>({campaignId:s.campaignId,branchId:s.branchId,commandId:`fading_soil_${s.revision}_${kind}`,actorId:'pc_001',origin:'manual-ui',expectedRevision:s.revision,kind,payload,...over});
async function setup(repo=null){
 const genesis=repo?(await repo.create()).state:await initialState(),events=[];let state=genesis;
 const run=async(kind,payload={},over={})=>{const command=cmd(state,kind,payload,over),result=repo?await repo.dispatch(command):await apply(state,command);assert.ok(result.ok,`${kind}: ${result.code}`);events.push(...result.events);state=result.nextState;return result;};
 const start=getCharacterStart('Hearth and Home');
 await run('CHARACTER_CREATE',{storyStart:start.name,displayName:'Fading Soil witness',traits:[...start.requiredTraits,...start.suggestedTraits],skills:['Formation Tactics'],attributes,locationId:start.locationId,areaId:start.areaId});
 return {genesis,events,run,get state(){return state;}};
}
async function moveTo(f,area){const pc=f.state.actors.pc_001,path=routeWithinLocation(pc.locationId,pc.areaId,area);assert.ok(path,`${pc.locationId}/${pc.areaId} → ${area}`);for(const toArea of path.slice(1))await f.run('MOVE_AREA',{toArea});}
async function travelWorldTo(f,destination){
 const route=planWorldExpedition(f.state.actors.pc_001.locationId,destination);assert.ok(route,`No route to ${destination}`);
 for(const toLocation of route.path.slice(1)){const entry=WORLD_EXPEDITION_LOCATIONS[f.state.actors.pc_001.locationId].entryArea;if(entry)await moveTo(f,entry);await f.run('WORLD_EXPEDITION_TRAVEL',{toLocation});}
}
async function meetBoRi(f){
 for(let attempt=0;attempt<8;attempt++){
  const npc=npcPositionAt('Grain Master Bo-Ri',f.state.logicalTick,{seed:f.state.seed});assert.ok(npc);
  if(f.state.actors.pc_001.locationId!==npc.locationId){await travelWorldTo(f,npc.locationId);continue;}
  await moveTo(f,npc.areaId);
  if(npcPositionAt(npc.name,f.state.logicalTick,{seed:f.state.seed})?.areaId===f.state.actors.pc_001.areaId){await f.run('MEET_NPC',{name:npc.name});return;}
  await f.run('WAIT',{ticks:1});
 }
 throw Error('Could not meet Grain Master Bo-Ri');
}
async function prepare(f){
 await f.run('WORLD_EXPEDITION_ENABLE');
 await f.run('JOURNEY_QUESTS_ENABLE');
 await travelWorldTo(f,'Spirit Grain Farmlands');
 await f.run('JOURNEY_QUEST_ACCEPT',{questId:'fading-soil'});
}

test('FS-01 Fading Soil preserves both authored objectives and requires a dedicated Irrigation Hub response',async()=>{
 const world=JSON.parse(await readFile(new URL('../worldpack/New World.json',import.meta.url),'utf8'));
 const source=world.quests['Spirit Farming - The Fading Soil'];
 const chapter=JOURNEY_QUESTS['fading-soil'];

 assert.deepEqual(Object.keys(source.objectives),['trace_the_soil','secure_a_response']);
 assert.equal(source.questLocation,'Spirit Grain Farmlands');
 assert.match(source.objectives.trace_the_soil.text,/Irrigation Hub.*channels and formations/);
 assert.match(source.objectives.secure_a_response.text,/sustainable farming or direct spirit-vein access/i);
 assert.match(source.completionCondition.query,/response to the soil-depletion crisis has been secured/i);
 assert.match(world.locations['Spirit Grain Farmlands'].hiddenInfo,/soil qi density has dropped fifteen percent over the past decade/i);
 assert.match(world.locations['Spirit Grain Farmlands'].areas['Irrigation Hub'].description,/multiple spirit veins.*channels/i);

 assert.ok(chapter,'Fading Soil has no command-backed chapter yet');
 assert.equal(chapter.sourceQuest,source.name);
 assert.equal(chapter.scope,'verified-chapter');
 assert.deepEqual(chapter.sourceObjectiveIds,Object.keys(source.objectives));
 assert.ok(Object.isFrozen(chapter.sourceObjectiveIds));
 assert.deepEqual(chapter.objectives.map(row=>row.id),Object.keys(source.objectives));
});

test('FS-02 only a Bo-Ri-backed depleted-zone trace, Irrigation Hub study, and secured response complete the chapter',async()=>{
 for(const choice of ['sustainable-farming','direct-spirit-vein-access']){
  const f=await setup(),wallets=structuredClone(f.state.wallets),inventory=structuredClone(f.state.sourceSystems.inventory);
  await prepare(f);
  let result=await apply(f.state,cmd(f.state,'FADING_SOIL_RESPONSE',{choice}));
  assert.equal(result.ok,false);
  assert.equal(result.code,'FADING_SOIL_TRACE_REQUIRED');
  await moveTo(f,FADING_SOIL_SITE.traceArea);
  result=await apply(f.state,cmd(f.state,'FADING_SOIL_TRACE'));
  assert.equal(result.ok,false);
  assert.equal(result.code,'FADING_SOIL_GRAIN_MASTER_REQUIRED');
  await meetBoRi(f);
  const boRi=f.state.npcMemory.contacts['Grain Master Bo-Ri'],accepted=f.state.journeyQuests.records['fading-soil'];
  assert.ok(boRi.lastSeenTick>accepted.acceptedTick);
  assert.equal(npcPositionAt('Grain Master Bo-Ri',boRi.lastSeenTick-1,{seed:f.state.seed})?.locationId,'Spirit Grain Farm');
  await travelWorldTo(f,FADING_SOIL_SITE.location);
  await moveTo(f,FADING_SOIL_SITE.traceArea);
  await f.run('FADING_SOIL_TRACE');
  assert.equal(f.state.fadingSoil.trace.declinePercent,15);
  result=await apply(f.state,cmd(f.state,'FADING_SOIL_TRACE'));
  assert.equal(result.ok,false);
  assert.equal(result.code,'FADING_SOIL_TRACE_UNAVAILABLE');
  assert.equal(journeyQuestView(f.state).find(row=>row.id==='fading-soil').objectives[0].completed,0);
  const wrongHub=canonical(f.state);
  result=await apply(f.state,cmd(f.state,'FADING_SOIL_STUDY'));
  assert.equal(result.ok,false);
  assert.equal(result.code,'FADING_SOIL_HUB_REQUIRED');
  assert.equal(canonical(f.state),wrongHub);
  await moveTo(f,FADING_SOIL_SITE.hubArea);
  await f.run('FADING_SOIL_STUDY');
  assert.equal(f.state.fadingSoil.study.channelsObserved,true);
  assert.equal(f.state.fadingSoil.study.formationLinesObserved,true);
  result=await apply(f.state,cmd(f.state,'FADING_SOIL_STUDY'));
  assert.equal(result.ok,false);
  assert.equal(result.code,'FADING_SOIL_STUDY_UNAVAILABLE');
  const chapter=journeyQuestView(f.state).find(row=>row.id==='fading-soil');
  assert.equal(chapter.objectives[0].completed,1);
  assert.equal(chapter.objectives[1].completed,0);
  result=await apply(f.state,cmd(f.state,'FADING_SOIL_RESPONSE',{choice:'invented'}));
  assert.equal(result.ok,false);
  await f.run('FADING_SOIL_RESPONSE',{choice});
  const resolved=journeyQuestView(f.state).find(row=>row.id==='fading-soil');
  assert.equal(resolved.phase,'READY_TO_FILE');
  assert.equal(resolved.authoredStoryComplete,true);
  assert.deepEqual(f.state.fadingSoil.response.objectives,['trace_the_soil','secure_a_response']);
  assert.equal(f.state.fadingSoil.response.choice,choice);
  assert.deepEqual(f.state.wallets,wallets);
  assert.deepEqual(f.state.sourceSystems.inventory,inventory);
  assertState(f.state);
  const altered=structuredClone(f.state);
  altered.fadingSoil.study.channelsObserved=false;
  assert.throws(()=>assertState(altered),/FADING_SOIL_STATE_INVALID/);
  result=await apply(f.state,cmd(f.state,'FADING_SOIL_RESPONSE',{choice}));
  assert.equal(result.ok,false);
  assert.equal(result.code,'FADING_SOIL_QUEST_REQUIRED');
  assert.deepEqual(await replay(f.genesis,f.events),f.state);
 }
});

test('FS-03 Fading Soil evidence survives repository replay, both save formats, and a pre-acceptance fork',async()=>{
 const repo=new CampaignRepository(new MemoryStorage()),f=await setup(repo);
 await f.run('WORLD_EXPEDITION_ENABLE');
 await f.run('JOURNEY_QUESTS_ENABLE');
 await travelWorldTo(f,'Spirit Grain Farmlands');
 const forkAt=f.state.revision;
 await f.run('JOURNEY_QUEST_ACCEPT',{questId:'fading-soil'});
 await meetBoRi(f);
 await travelWorldTo(f,FADING_SOIL_SITE.location);
 await moveTo(f,FADING_SOIL_SITE.traceArea);
 await f.run('FADING_SOIL_TRACE');
 await moveTo(f,FADING_SOIL_SITE.hubArea);
 await f.run('FADING_SOIL_STUDY');
 await f.run('FADING_SOIL_RESPONSE',{choice:'direct-spirit-vein-access'});
 await f.run('JOURNEY_QUEST_CLAIM',{questId:'fading-soil'});

 const head=await repo.read(),verification=await repo.verifyReplay();
 assert.equal(verification.stateHash,head.stateHash);
 assert.equal(journeyQuestView(head.state).find(row=>row.id==='fading-soil').phase,'FILED');
 const fork=await repo.fork({fromRevision:forkAt,newBranchId:'before-fading-soil'});
 assert.equal(fork.state.journeyQuests.records['fading-soil'],undefined);
 for(const format of ['v1','v2']){
  const target=new CampaignRepository(new MemoryStorage());
  assert.equal((await target.importBundle(await repo.exportBundle('branch-main',{format}))).stateHash,head.stateHash);
  assert.equal(journeyQuestView((await target.read()).state).find(row=>row.id==='fading-soil').phase,'FILED');
 }
 assert.deepEqual(await replay(f.genesis,f.events),f.state);
});
