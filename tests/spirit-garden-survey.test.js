import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {initialState} from '../src/core/rulesets.js';
import {apply,replay,assertState} from '../src/core/kernel.js';
import {canonical,clone} from '../src/core/crypto.js';
import {sealEvent} from '../src/core/event-contracts.js';
import {CampaignRepository,MemoryStorage} from '../src/core/repository.js';
import {getCharacterStart} from '../src/source-systems/character-starts.js';
import {routeWithinLocation} from '../src/world/geography.js';
import {JOURNEY_QUESTS,journeyQuestView} from '../src/world/journey-quests.js';

const QUEST='Cultivation - The Spirit Garden';
const JOURNEY_ID='spirit-garden-soil-survey';
const KIT='Qi Soil Testing Kit';
const attributes={body:13,agility:13,endurance:13,spirit:13,comprehension:13,presence:11};
const cmd=(s,kind,payload={},over={})=>({campaignId:s.campaignId,branchId:s.branchId,
 commandId:`spirit_garden_${s.revision}_${kind}`,actorId:'pc_001',origin:'manual-ui',
 expectedRevision:s.revision,kind,payload,...over});

async function fixture({story='Awakening in Foreign Flesh',repo=null}={}){
 const genesis=repo?(await repo.create()).state:await initialState(),events=[];let state=genesis;
 const run=async(kind,payload={},over={})=>{
  const command=cmd(state,kind,payload,over),result=repo?await repo.dispatch(command):await apply(state,command);
  assert.ok(result.ok,`${kind}: ${result.code}`);events.push(...result.events);state=result.nextState;return result;
 };
 const start=getCharacterStart(story);
 await run('CHARACTER_CREATE',{storyStart:start.name,displayName:'Spirit-garden witness',
  traits:[...start.requiredTraits,...start.suggestedTraits],skills:['Spirit Farming'],attributes,
  locationId:start.locationId,areaId:start.areaId});
 return {genesis,events,run,repo,get state(){return state;}};
}
async function moveTo(f,area){
 const pc=f.state.actors.pc_001,path=routeWithinLocation(pc.locationId,pc.areaId,area);
 assert.ok(path,`${pc.locationId} / ${pc.areaId} → ${area}`);
 for(const target of path.slice(1))await f.run('MOVE_AREA',{toArea:target});
}
async function deny(f,kind,payload={},code,over={}){
 const before=canonical(f.state),result=await apply(f.state,cmd(f.state,kind,payload,over));
 assert.equal(result.ok,false,kind);if(code)assert.equal(result.code,code);
 assert.equal(canonical(f.state),before);assert.equal(canonical(result.nextState),before);
 assert.deepEqual(result.events,[]);
}
const row=f=>journeyQuestView(f.state).find(item=>item.id===JOURNEY_ID);

test('Spirit Garden records a bounded soil-qi finding for survey_the_plot; garden growth remains unresolved',async()=>{
  const source=JSON.parse(await readFile(new URL('../worldpack/New World.json',import.meta.url),'utf8'));
  const definition=JOURNEY_QUESTS[JOURNEY_ID];
  assert.ok(definition);
  assert.equal(definition.sourceQuest,QUEST);
  assert.equal(definition.scope,'preparation');
  assert.deepEqual(definition.sourceObjectiveIds,['survey_the_plot']);
  assert.equal(definition.location,'Everspring Gardens');
  assert.deepEqual(Object.keys(source.quests[QUEST].objectives),['survey_the_plot','grow_the_garden']);
  assert.deepEqual(definition.objectives.map(objective=>objective.id),['survey_the_plot']);
  assert.match(source.itemTypes[KIT].description,/measuring soil qi density and contamination/i);

 const repository=new CampaignRepository(new MemoryStorage()),f=await fixture({repo:repository});
 assert.equal(f.state.sourceSystems.inventory[KIT],1);
 const assets=canonical({wallets:f.state.wallets,inventory:f.state.inventories,
  sourceInventory:f.state.sourceSystems.inventory,regionalAgriculture:f.state.regionalAgriculture??null});
 await f.run('JOURNEY_QUESTS_ENABLE');
 await f.run('JOURNEY_QUEST_ACCEPT',{questId:JOURNEY_ID});
  await f.run('SOURCE_EQUIP',{itemId:KIT});
  await f.run('SPIRIT_GARDEN_SOIL_TEST');
  assert.equal(row(f).phase,'READY_TO_FILE');
  assert.equal(row(f).authoredStoryComplete,false);
  assert.deepEqual(row(f).objectives.map(objective=>[objective.id,objective.completed]),
   [['survey_the_plot',1]]);
  assert.equal(f.state.spiritGardenSurvey.survey.diagnosis,'depleted');
 assert.equal(canonical({wallets:f.state.wallets,inventory:f.state.inventories,
  sourceInventory:f.state.sourceSystems.inventory,regionalAgriculture:f.state.regionalAgriculture??null}),assets);
  await f.run('JOURNEY_QUEST_CLAIM',{questId:JOURNEY_ID});
  assert.equal(row(f).authoredStoryComplete,false);
 assert.equal(row(f).phase,'FILED');
 assert.deepEqual(await replay(f.genesis,f.events),f.state);
 assertState(f.state);
 const head=await repository.read();
 for(const format of ['v1','v2']){
  const target=new CampaignRepository(new MemoryStorage());
  assert.equal((await target.importBundle(await repository.exportBundle('branch-main',{format}))).stateHash,head.stateHash);
  const imported=(await target.read()).state;
  assert.deepEqual(imported.spiritGardenSurvey,f.state.spiritGardenSurvey);
  const importedRow=journeyQuestView(imported).find(item=>item.id===JOURNEY_ID);
  assert.equal(importedRow.phase,'FILED');
  assert.equal(importedRow.authoredStoryComplete,false);
 }
});

test('soil testing is opt-in, post-acceptance, local, player-owned, and uses the equipped qi soil kit',async()=>{
 const elsewhere=await fixture({story:'Hearth and Home'});
 await elsewhere.run('JOURNEY_QUESTS_ENABLE');
 await deny(elsewhere,'JOURNEY_QUEST_ACCEPT',{questId:JOURNEY_ID},'JOURNEY_QUEST_LOCATION_REQUIRED');

 const f=await fixture();
 await deny(f,'SPIRIT_GARDEN_SOIL_TEST',{},'SPIRIT_GARDEN_JOURNEY_REQUIRED');
 await f.run('JOURNEY_QUESTS_ENABLE');
 await f.run('JOURNEY_QUEST_ACCEPT',{questId:JOURNEY_ID});
 await deny(f,'SPIRIT_GARDEN_SOIL_TEST',{},'SPIRIT_GARDEN_SOIL_KIT_REQUIRED');
 await f.run('SOURCE_EQUIP',{itemId:KIT});
 await moveTo(f,'Refinement Pavilion');
 await deny(f,'SPIRIT_GARDEN_SOIL_TEST',{},'SPIRIT_GARDEN_PLOT_REQUIRED');
});

test('soil survey payload and actor authority are strict; semantic replay rejects rehashed command tampering',async()=>{
 const f=await fixture();
 await f.run('JOURNEY_QUESTS_ENABLE');
 await f.run('JOURNEY_QUEST_ACCEPT',{questId:JOURNEY_ID});
 await f.run('SOURCE_EQUIP',{itemId:KIT});
 await deny(f,'SPIRIT_GARDEN_SOIL_TEST',{diagnosis:'fertile'},'SPIRIT_GARDEN_PAYLOAD_INVALID');
 await deny(f,'SPIRIT_GARDEN_SOIL_TEST',{},'SPIRIT_GARDEN_PLAYER_REQUIRED',{origin:'model'});
 await deny(f,'SPIRIT_GARDEN_SOIL_TEST',{},'SPIRIT_GARDEN_PLAYER_REQUIRED',{actorId:'npc_001'});
 await deny(f,'SPIRIT_GARDEN_SOIL_TEST',{},'GM_SCHEMA_FORBIDDEN',{origin:'gm-reviewed',gmSchema:4});
 await f.run('SPIRIT_GARDEN_SOIL_TEST');
 const forged=clone(f.state);
 forged.spiritGardenSurvey.survey.diagnosis='fertile';
 assert.throws(()=>assertState(forged),/JOURNEY_QUEST_STATE_INVALID/);
 const tampered=f.events.map(event=>clone(event)),index=tampered.findIndex(event=>event.kind==='SPIRIT_GARDEN_SOIL_TEST');
 tampered[index].payload.combatCommand.payload.diagnosis='fertile';
 const {eventHash,...body}=tampered[index];tampered[index]=await sealEvent(body);
 await assert.rejects(replay(f.genesis,tampered),/COMBAT_SEMANTIC_REPLAY_DRIFT/);
 assert.deepEqual(await replay(f.genesis,f.events),f.state);
});
