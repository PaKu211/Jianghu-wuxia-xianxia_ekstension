import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {initialState} from '../src/core/rulesets.js';
import {apply,replay,assertState} from '../src/core/kernel.js';
import {canonical,clone} from '../src/core/crypto.js';
import {CampaignRepository,MemoryStorage} from '../src/core/repository.js';
import {sealEvent} from '../src/core/event-contracts.js';
import {getCharacterStart} from '../src/source-systems/character-starts.js';
import {routeWithinLocation} from '../src/world/geography.js';
import {npcPositionAt,localScheduledNPCs} from '../src/world/npc-autonomy.js';
import {JOURNEY_QUESTS,journeyQuestView} from '../src/world/journey-quests.js';

const QUEST='Spirit Farming - The First Harvest';
const JOURNEY_ID='farming-first-harvest';
const CROP_CYCLE_TICKS=96;
const attributes={body:13,agility:13,endurance:13,spirit:13,comprehension:13,presence:11};
const cmd=(s,kind,payload={},over={})=>({campaignId:s.campaignId,branchId:s.branchId,
 commandId:`first_harvest_${s.revision}_${kind}`,actorId:'pc_001',origin:'manual-ui',
 expectedRevision:s.revision,kind,payload,...over});

async function fixture({story='The Corrupted Harvest',repo=null}={}){
 const genesis=repo?(await repo.create()).state:await initialState(),events=[];let state=genesis;
 const run=async(kind,payload={},over={})=>{
  const command=cmd(state,kind,payload,over),result=repo?await repo.dispatch(command):await apply(state,command);
  assert.ok(result.ok,`${kind}: ${result.code}`);events.push(...result.events);state=result.nextState;return result;
 };
 const start=getCharacterStart(story);
 await run('CHARACTER_CREATE',{storyStart:start.name,displayName:'First-harvest witness',
  traits:[...start.requiredTraits,...start.suggestedTraits],skills:['Spirit Farming'],attributes,
  locationId:start.locationId,areaId:start.areaId});
 return {genesis,events,run,repo,get state(){return state;}};
}
async function moveTo(f,toArea){
 const pc=f.state.actors.pc_001,path=routeWithinLocation(pc.locationId,pc.areaId,toArea);
 assert.ok(path,`${pc.locationId} / ${pc.areaId} → ${toArea}`);
 for(const area of path.slice(1))await f.run('MOVE_AREA',{toArea:area});
}
async function meetBoRi(f){
 for(let attempt=0;attempt<8;attempt++){
  const npc=npcPositionAt('Grain Master Bo-Ri',f.state.logicalTick,{seed:f.state.seed});
  assert.ok(npc);assert.equal(npc.locationId,'Spirit Grain Farm');await moveTo(f,npc.areaId);
  if(localScheduledNPCs(f.state,{limit:32}).some(row=>row.name==='Grain Master Bo-Ri')){
   await f.run('MEET_NPC',{name:'Grain Master Bo-Ri'});return;
  }
 }
 throw Error('Bo-Ri fixture did not converge');
}
async function deny(f,kind,payload={},code){
 const before=canonical(f.state),result=await apply(f.state,cmd(f.state,kind,payload));
 assert.equal(result.ok,false,kind);if(code)assert.equal(result.code,code);
 assert.equal(canonical(f.state),before);assert.equal(canonical(result.nextState),before);
 assert.deepEqual(result.events,[]);
}
const row=f=>journeyQuestView(f.state).find(item=>item.id===JOURNEY_ID);

test('first harvest maps both authored objectives to a real local crop-cycle receipt',async()=>{
 const source=JSON.parse(await readFile(new URL('../worldpack/New World.json',import.meta.url),'utf8'));
 const definition=JOURNEY_QUESTS[JOURNEY_ID];
 assert.ok(definition);
 assert.equal(definition.sourceQuest,QUEST);
 assert.deepEqual(definition.sourceObjectiveIds,['test_the_soil','plant_and_harvest']);
 assert.equal(definition.scope,'verified-chapter');
 assert.equal(definition.location,'Spirit Grain Farm');
 assert.deepEqual(definition.objectives.map(objective=>objective.id),Object.keys(source.quests[QUEST].objectives));
 assert.deepEqual(Object.keys(source.quests[QUEST].objectives),['test_the_soil','plant_and_harvest']);

 const repository=new CampaignRepository(new MemoryStorage()),f=await fixture({repo:repository});
 await f.run('JOURNEY_QUESTS_ENABLE');
 await f.run('JOURNEY_QUEST_ACCEPT',{questId:JOURNEY_ID});
 await meetBoRi(f);
 await f.run('FIRST_HARVEST_SOIL_TEST');
 await moveTo(f,'Main Field');
 await f.run('FIRST_HARVEST_AMEND',{input:'qi-compost'});
 await f.run('FIRST_HARVEST_AMEND',{input:'clean-water'});
 await f.run('FIRST_HARVEST_PLANT');
 await deny(f,'FIRST_HARVEST_TEND',{},'FIRST_HARVEST_TENDING_WINDOW_REQUIRED');
 await f.run('WAIT',{ticks:CROP_CYCLE_TICKS/2});
 await f.run('FIRST_HARVEST_TEND');
 await deny(f,'FIRST_HARVEST_CUT',{},'FIRST_HARVEST_GROWTH_REQUIRED');
 await f.run('WAIT',{ticks:CROP_CYCLE_TICKS/2-5});
 await deny(f,'FIRST_HARVEST_CUT',{},'FIRST_HARVEST_GROWTH_REQUIRED');
 await f.run('WAIT',{ticks:1});
  const assets=canonical({wallets:f.state.wallets,inventory:f.state.inventories,sourceInventory:f.state.sourceSystems.inventory,regionalAgriculture:f.state.regionalAgriculture??null});
 await f.run('FIRST_HARVEST_CUT');
 assert.equal(row(f).phase,'READY_TO_FILE');
 assert.equal(row(f).authoredStoryComplete,true);
 assert.deepEqual(row(f).objectives.map(objective=>[objective.id,objective.completed]),
  [['test_the_soil',1],['plant_and_harvest',1]]);
  assert.equal(canonical({wallets:f.state.wallets,inventory:f.state.inventories,sourceInventory:f.state.sourceSystems.inventory,regionalAgriculture:f.state.regionalAgriculture??null}),assets);
 assert.equal(f.state.canonicalQuest,undefined);
 await f.run('JOURNEY_QUEST_CLAIM',{questId:JOURNEY_ID});
 assert.deepEqual(await replay(f.genesis,f.events),f.state);
 assertState(f.state);
 const head=await repository.read();
 for(const format of ['v1','v2']){
  const target=new CampaignRepository(new MemoryStorage());
  assert.equal((await target.importBundle(await repository.exportBundle('branch-main',{format}))).stateHash,head.stateHash);
  const imported=(await target.read()).state;
  assert.deepEqual(imported.firstHarvest,f.state.firstHarvest);
  assert.equal(journeyQuestView(imported).find(item=>item.id===JOURNEY_ID).phase,'FILED');
 }
});

test('soil testing requires a post-acceptance Bo-Ri meeting and crop actions reject stage skips',async()=>{
 const f=await fixture();await f.run('JOURNEY_QUESTS_ENABLE');
 await meetBoRi(f);
 await f.run('JOURNEY_QUEST_ACCEPT',{questId:JOURNEY_ID});
 await deny(f,'FIRST_HARVEST_SOIL_TEST',{},'FIRST_HARVEST_GRAIN_MASTER_REQUIRED');
 await meetBoRi(f);
 await deny(f,'FIRST_HARVEST_PLANT',{},'FIRST_HARVEST_SOIL_TEST_REQUIRED');
  await f.run('FIRST_HARVEST_SOIL_TEST');
  await deny(f,'FIRST_HARVEST_AMEND',{input:'qi-compost'},'FIRST_HARVEST_PLOT_REQUIRED');
  await moveTo(f,'Main Field');
  await deny(f,'FIRST_HARVEST_AMEND',{input:'clean-water'},'FIRST_HARVEST_INPUT_ORDER');
  await deny(f,'FIRST_HARVEST_PLANT',{},'FIRST_HARVEST_SOIL_AMENDMENT_REQUIRED');
 await f.run('FIRST_HARVEST_AMEND',{input:'qi-compost'});
 await deny(f,'FIRST_HARVEST_AMEND',{input:'qi-compost'},'FIRST_HARVEST_AMENDMENT_UNAVAILABLE');
 await f.run('FIRST_HARVEST_AMEND',{input:'clean-water'});
 await f.run('FIRST_HARVEST_PLANT');
 await deny(f,'FIRST_HARVEST_PLANT',{},'FIRST_HARVEST_PLANT_UNAVAILABLE');
 await deny(f,'FIRST_HARVEST_CUT',{},'FIRST_HARVEST_TENDING_REQUIRED');
 await deny(f,'FIRST_HARVEST_TEND',{},'FIRST_HARVEST_TENDING_WINDOW_REQUIRED');
 await f.run('WAIT',{ticks:CROP_CYCLE_TICKS/2});
 await f.run('FIRST_HARVEST_TEND');
 await deny(f,'FIRST_HARVEST_TEND',{},'FIRST_HARVEST_TEND_UNAVAILABLE');
});

test('journey acceptance and first-harvest actions are opt-in, local, strict, and semantic replay protected',async()=>{
 const elsewhere=await fixture({story:'Hearth and Home'});await elsewhere.run('JOURNEY_QUESTS_ENABLE');
  await deny(elsewhere,'JOURNEY_QUEST_ACCEPT',{questId:JOURNEY_ID},'JOURNEY_QUEST_LOCATION_REQUIRED');
  const f=await fixture();
  await deny(f,'FIRST_HARVEST_SOIL_TEST',{},'FIRST_HARVEST_JOURNEY_REQUIRED');
  await f.run('JOURNEY_QUESTS_ENABLE');
 await f.run('JOURNEY_QUEST_ACCEPT',{questId:JOURNEY_ID});
 await deny(f,'FIRST_HARVEST_SOIL_TEST',{},'FIRST_HARVEST_GRAIN_MASTER_REQUIRED');
 await meetBoRi(f);await f.run('FIRST_HARVEST_SOIL_TEST');
 await moveTo(f,'Main Field');
 await deny(f,'FIRST_HARVEST_AMEND',{input:'compost'},'FIRST_HARVEST_INPUT_INVALID');
 const before=clone(f.state);await f.run('FIRST_HARVEST_AMEND',{input:'qi-compost'});
 const forged=clone(f.state);
 forged.firstHarvest.amendments[0].input='clean-water';
 assert.throws(()=>assertState(forged),/FIRST_HARVEST_STATE_INVALID/);
 assert.deepEqual(await replay(f.genesis,f.events),f.state);
 const tampered=f.events.map(event=>clone(event)),index=tampered.findIndex(event=>event.kind==='FIRST_HARVEST_AMEND');
 tampered[index].payload.combatCommand.payload.input='clean-water';
 const {eventHash,...body}=tampered[index];tampered[index]=await sealEvent(body);
 await assert.rejects(replay(f.genesis,tampered),/COMBAT_SEMANTIC_REPLAY_DRIFT/);
 assert.deepEqual(before.firstHarvest.amendments,[]);
});
