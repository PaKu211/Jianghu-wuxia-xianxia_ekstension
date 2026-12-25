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
const SURVEY_ID='spirit-garden-soil-survey';
const GROWTH_ID='spirit-garden-establishment';
const SOIL_KIT='Qi Soil Testing Kit';
const attributes={body:13,agility:13,endurance:13,spirit:13,comprehension:13,presence:11};
const cmd=(s,kind,payload={},over={})=>({campaignId:s.campaignId,branchId:s.branchId,
 commandId:`spirit_garden_growth_${s.revision}_${kind}`,actorId:'pc_001',origin:'manual-ui',
 expectedRevision:s.revision,kind,payload,...over});

async function fixture({repo=null}={}){
 const genesis=repo?(await repo.create()).state:await initialState(),events=[];let state=genesis;
 const run=async(kind,payload={},over={})=>{
  const command=cmd(state,kind,payload,over),result=repo?await repo.dispatch(command):await apply(state,command);
  assert.ok(result.ok,`${kind}: ${result.code}`);events.push(...result.events);state=result.nextState;return result;
 };
 const start=getCharacterStart('Awakening in Foreign Flesh');
 await run('CHARACTER_CREATE',{storyStart:start.name,displayName:'Spirit-garden grower',
  traits:[...start.requiredTraits,...start.suggestedTraits],skills:['Spirit Farming'],attributes,
  locationId:start.locationId,areaId:start.areaId});
 return {genesis,events,run,repo,get state(){return state;}};
}
async function moveTo(f,area){
 const pc=f.state.actors.pc_001,path=routeWithinLocation(pc.locationId,pc.areaId,area);
 assert.ok(path,`${pc.locationId} / ${pc.areaId} -> ${area}`);
 for(const target of path.slice(1))await f.run('MOVE_AREA',{toArea:target});
}
async function deny(f,kind,payload={},code,over={}){
 const before=canonical(f.state),result=await apply(f.state,cmd(f.state,kind,payload,over));
 assert.equal(result.ok,false,kind);if(code)assert.equal(result.code,code);
 assert.equal(canonical(f.state),before);assert.equal(canonical(result.nextState),before);
 assert.deepEqual(result.events,[]);
}
async function fileSurveyPreparation(f){
 await f.run('JOURNEY_QUESTS_ENABLE');
 await f.run('JOURNEY_QUEST_ACCEPT',{questId:SURVEY_ID});
 await f.run('SOURCE_EQUIP',{itemId:SOIL_KIT});
 await f.run('SPIRIT_GARDEN_SOIL_TEST');
 await f.run('JOURNEY_QUEST_CLAIM',{questId:SURVEY_ID});
}
async function acceptGrowth(f){
 await fileSurveyPreparation(f);
 await f.run('JOURNEY_QUEST_ACCEPT',{questId:GROWTH_ID});
}
const growthRow=f=>journeyQuestView(f.state).find(item=>item.id===GROWTH_ID);

test('Spirit Garden preserves grow_the_garden through a committed local establishment receipt',async()=>{
 const source=JSON.parse(await readFile(new URL('../worldpack/New World.json',import.meta.url),'utf8'));
 const definition=JOURNEY_QUESTS[GROWTH_ID];
 assert.ok(definition);
 assert.equal(definition.sourceQuest,QUEST);
 assert.equal(definition.scope,'verified-chapter');
 assert.equal(definition.location,'Everspring Gardens');
 assert.deepEqual(definition.sourceObjectiveIds,['grow_the_garden']);
 assert.deepEqual(Object.keys(source.quests[QUEST].objectives),['survey_the_plot','grow_the_garden']);
 assert.deepEqual(definition.objectives.map(objective=>objective.id),['grow_the_garden']);
 assert.match(source.quests[QUEST].objectives.grow_the_garden.text,/prepare the soil.*plant qi-hungry herbs.*tend/i);

 const repository=new CampaignRepository(new MemoryStorage()),f=await fixture({repo:repository});
 await acceptGrowth(f);
 const assets=canonical({wallets:f.state.wallets,inventory:f.state.inventories,
  sourceInventory:f.state.sourceSystems.inventory,regionalAgriculture:f.state.regionalAgriculture??null});
 await f.run('SPIRIT_GARDEN_PREPARE_SOIL');
 await f.run('SPIRIT_GARDEN_PLANT');
 await f.run('WAIT',{ticks:24});
 await f.run('SPIRIT_GARDEN_TEND');
 await f.run('WAIT',{ticks:24});
 await f.run('SPIRIT_GARDEN_TEND');
 await deny(f,'SPIRIT_GARDEN_ESTABLISH',{},'SPIRIT_GARDEN_GROWTH_CYCLE_REQUIRED');
 await f.run('WAIT',{ticks:40});
 await f.run('SPIRIT_GARDEN_ESTABLISH');

 assert.equal(growthRow(f).phase,'READY_TO_FILE');
 assert.equal(growthRow(f).authoredStoryComplete,true);
 assert.deepEqual(growthRow(f).objectives.map(objective=>[objective.id,objective.completed]),
  [['grow_the_garden',1]]);
 assert.equal(f.state.spiritGardenGrowth.tending.length,2);
 assert.equal(f.state.spiritGardenGrowth.established.outcome,'established');
 assert.equal(canonical({wallets:f.state.wallets,inventory:f.state.inventories,
  sourceInventory:f.state.sourceSystems.inventory,regionalAgriculture:f.state.regionalAgriculture??null}),assets);
 await f.run('JOURNEY_QUEST_CLAIM',{questId:GROWTH_ID});
 assert.deepEqual(await replay(f.genesis,f.events),f.state);
 assertState(f.state);
 const head=await repository.read();
 for(const format of ['v1','v2']){
  const target=new CampaignRepository(new MemoryStorage());
  assert.equal((await target.importBundle(await repository.exportBundle('branch-main',{format}))).stateHash,head.stateHash);
  const imported=(await target.read()).state;
  assert.deepEqual(imported.spiritGardenGrowth,f.state.spiritGardenGrowth);
  assert.equal(journeyQuestView(imported).find(item=>item.id===GROWTH_ID).phase,'FILED');
 }
});

test('Spirit Garden growth requires the filed survey and rejects skipped or early care stages',async()=>{
 const f=await fixture();await f.run('JOURNEY_QUESTS_ENABLE');
 await deny(f,'JOURNEY_QUEST_ACCEPT',{questId:GROWTH_ID},'SPIRIT_GARDEN_SURVEY_REQUIRED');
 await f.run('JOURNEY_QUEST_ACCEPT',{questId:SURVEY_ID});
 await f.run('SOURCE_EQUIP',{itemId:SOIL_KIT});
 await f.run('SPIRIT_GARDEN_SOIL_TEST');
 await deny(f,'JOURNEY_QUEST_ACCEPT',{questId:GROWTH_ID},'SPIRIT_GARDEN_SURVEY_REQUIRED');
 await f.run('JOURNEY_QUEST_CLAIM',{questId:SURVEY_ID});
 await f.run('JOURNEY_QUEST_ACCEPT',{questId:GROWTH_ID});
 await moveTo(f,'Refinement Pavilion');
 await deny(f,'SPIRIT_GARDEN_PREPARE_SOIL',{},'SPIRIT_GARDEN_PLOT_REQUIRED');
 await moveTo(f,'Garden of Ages');
 await deny(f,'SPIRIT_GARDEN_PLANT',{},'SPIRIT_GARDEN_SOIL_PREPARATION_REQUIRED');
 await f.run('SPIRIT_GARDEN_PREPARE_SOIL');
 await deny(f,'SPIRIT_GARDEN_PREPARE_SOIL',{},'SPIRIT_GARDEN_SOIL_PREPARATION_UNAVAILABLE');
 await deny(f,'SPIRIT_GARDEN_TEND',{},'SPIRIT_GARDEN_PLANT_REQUIRED');
 await f.run('SPIRIT_GARDEN_PLANT');
 await deny(f,'SPIRIT_GARDEN_TEND',{},'SPIRIT_GARDEN_TENDING_WINDOW_REQUIRED');
 await deny(f,'SPIRIT_GARDEN_ESTABLISH',{},'SPIRIT_GARDEN_TENDING_REQUIRED');
 await deny(f,'SPIRIT_GARDEN_PLANT',{species:'qi-hungry-herbs'},'SPIRIT_GARDEN_GROWTH_PAYLOAD_INVALID');
 await deny(f,'SPIRIT_GARDEN_TEND',{},'SPIRIT_GARDEN_GROWTH_PLAYER_REQUIRED',{origin:'model'});
});

test('Spirit Garden growth state is semantic-replay protected against forged planting or actor receipts',async()=>{
 const f=await fixture();await acceptGrowth(f);
 await f.run('SPIRIT_GARDEN_PREPARE_SOIL');
 await f.run('SPIRIT_GARDEN_PLANT');
 const forged=clone(f.state);
 forged.spiritGardenGrowth.planting.herb='ordinary-herbs';
 assert.throws(()=>assertState(forged),/SPIRIT_GARDEN_GROWTH_STATE_INVALID/);

 const tampered=f.events.map(event=>clone(event));
 const index=tampered.findIndex(event=>event.kind==='SPIRIT_GARDEN_PLANT');
 tampered[index].payload.combatCommand.actorId='npc_999';
 const {eventHash,...body}=tampered[index];tampered[index]=await sealEvent(body);
 await assert.rejects(replay(f.genesis,tampered),/COMBAT_SEMANTIC_REPLAY_DRIFT/);
 assert.deepEqual(await replay(f.genesis,f.events),f.state);
});
