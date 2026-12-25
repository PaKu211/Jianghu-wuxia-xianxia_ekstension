import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {initialState} from '../src/core/rulesets.js';
import {apply,replay,assertState} from '../src/core/kernel.js';
import {canonical,clone,hashObject} from '../src/core/crypto.js';
import {CampaignRepository,MemoryStorage} from '../src/core/repository.js';
import {listExtendedStarts,getExtendedStart,requiredTraitsV2} from '../src/source-systems/extended-starts.js';
import {cumulativeSkillXP} from '../src/source-systems/training.js';
import {routeWithinLocation} from '../src/world/geography.js';
import {WORLD_EXPEDITION_LOCATIONS,planWorldExpedition} from '../src/world/world-exploration.js';
import {JOURNEY_QUESTS,journeyQuestView} from '../src/world/journey-quests.js';

const QUEST_ID='nascent-soul-core-preparation';
const LOCATION='Heaven-Piercing Peak';
const attrs={body:13,agility:13,endurance:13,spirit:13,comprehension:13,presence:11};
const cmd=(s,kind,payload={},over={})=>({campaignId:s.campaignId,branchId:s.branchId,
 commandId:`nascent_${s.revision}_${kind}`,actorId:'pc_001',origin:'manual-ui',
 expectedRevision:s.revision,kind,payload,...over});

async function setup(repo=null){
 const genesis=repo?(await repo.create({seed:'nascent-core-preparation-seed'})).state:
  await initialState({seed:'nascent-core-preparation-seed'}),events=[];
 let state=genesis;
 const f={genesis,events,get state(){return state;},async run(kind,payload={},over={}){
  const command=cmd(state,kind,payload,over),result=repo?await repo.dispatch(command):await apply(state,command);
  assert.ok(result.ok,`${kind}: ${result.code}`);
  state=result.nextState;events.push(...result.events);return result;
 }};
 const start=listExtendedStarts().find(row=>row.realmOptions.includes('Core Formation')&&
  row.condition==='ordinary'&&planWorldExpedition(row.locationId,LOCATION));
 assert.ok(start,'an ordinary Core Formation origin supports a genuine peak-stage fixture');
 const profile=getExtendedStart(start.name);assert.ok(profile);
 await f.run('CHARACTER_CREATE_V2',{version:2,storyStart:profile.name,displayName:'Core preparation witness',
  traits:requiredTraitsV2(profile.name,'Core Formation'),skills:['Qi Circulation','Meditation','Commerce'],
  attributes:attrs,locationId:profile.locationId,areaId:profile.areaOptions[0]??null,realmId:'Core Formation'});
 await f.run('WORLD_EXPEDITION_ENABLE');
 await f.run('JOURNEY_QUESTS_ENABLE');
 const travel=async(to)=>{
  const plan=planWorldExpedition(state.actors.pc_001.locationId,to);assert.ok(plan,`no route to ${to}`);
  for(const toLocation of plan.path.slice(1)){
   const entry=WORLD_EXPEDITION_LOCATIONS[state.actors.pc_001.locationId].entryArea;
   if(entry){
    const route=routeWithinLocation(state.actors.pc_001.locationId,state.actors.pc_001.areaId,entry);
    assert.ok(route);for(const toArea of route.slice(1))await f.run('MOVE_AREA',{toArea});
   }
   await f.run('WORLD_EXPEDITION_TRAVEL',{toLocation});
  }
 };
 const sessions=Math.ceil(cumulativeSkillXP(8)/50);
 for(let i=0;i<sessions;i++)await f.run('SOURCE_TRAIN_SKILL',{name:'Qi Circulation'});
 while(state.sourceCultivation.step<6){
  while(state.actors.pc_001.qi<80||state.actors.pc_001.cultivationProgress<100)
   await f.run('MEDITATE');
  await f.run('CULTIVATION_ADVANCE');
 }
 await travel(LOCATION);
 f.travel=travel;
 return f;
}

async function deny(state,kind,payload,code,over={}){
 const before=canonical(state),result=await apply(state,cmd(state,kind,payload,over));
 assert.equal(result.ok,false);assert.equal(result.code,code);assert.equal(canonical(state),before);
 assert.deepEqual(result.events,[]);assert.equal(canonical(result.nextState),before);
}

test('Nascent Soul preparation records only prepare_the_core at Core Formation Peak',async()=>{
 const world=JSON.parse(await readFile(new URL('../worldpack/New World.json',import.meta.url),'utf8'));
 const source=world.quests['Breakthrough - Nascent Soul'],definition=JOURNEY_QUESTS[QUEST_ID];
 assert.ok(definition,'the source preparation objective needs a dedicated receipt-backed chapter');
 assert.equal(definition.sourceQuest,source.name);
 assert.deepEqual(definition.sourceObjectiveIds,['prepare_the_core']);
 assert.equal(definition.scope,'preparation');
 assert.equal(definition.location,LOCATION);
 assert.deepEqual(definition.objectives.map(row=>row.id),['prepare_the_core']);
 assert.equal(source.activeObjectiveId,'prepare_the_core');
 assert.match(source.objectives.prepare_the_core.text,/Heaven-Piercing Peak/);
 assert.match(source.objectives.hatch_the_soul.text,/tribulation lightning/);

 const repo=new CampaignRepository(new MemoryStorage()),f=await setup(repo);
 assert.equal(f.state.actors.pc_001.locationId,LOCATION);
 assert.equal(f.state.sourceCultivation.step,6);
 await deny(f.state,'JOURNEY_QUEST_ACCEPT',{questId:QUEST_ID},'NASCENT_SOUL_CORE_STAGE_REQUIRED');
 await f.run('MEDITATE');
 while(f.state.actors.pc_001.qi<80||f.state.actors.pc_001.cultivationProgress<100)
  await f.run('MEDITATE');
 await f.run('CULTIVATION_ADVANCE');
 assert.equal(f.state.sourceCultivation.step,7);
 await deny(f.state,'NASCENT_SOUL_CORE_PREPARE',{},'NASCENT_SOUL_CORE_JOURNEY_REQUIRED');
 await f.run('JOURNEY_QUEST_ACCEPT',{questId:QUEST_ID});
 assert.equal(journeyQuestView(f.state).find(row=>row.id===QUEST_ID).objectives[0].completed,0);
 await deny(f.state,'NASCENT_SOUL_CORE_PREPARE',{step:7},'NASCENT_SOUL_CORE_PAYLOAD_INVALID');
 await deny(f.state,'NASCENT_SOUL_CORE_PREPARE',{},'NASCENT_SOUL_CORE_PLAYER_REQUIRED',{origin:'ai-model'});
 const fork=await repo.fork({fromRevision:f.state.revision,newBranchId:'nascent-before-core-preparation'});
 await f.travel('Cloud Recess Tavern');
 await deny(f.state,'NASCENT_SOUL_CORE_PREPARE',{},'NASCENT_SOUL_CORE_SITE_REQUIRED');
 await f.travel(LOCATION);
 const before=clone(f.state),assets=canonical({wallets:before.wallets,inventory:before.inventories,
  sourceInventory:before.sourceSystems.inventory,cultivation:before.sourceCultivation});
 const receipt=await f.run('NASCENT_SOUL_CORE_PREPARE');
 assert.equal(f.state.logicalTick,before.logicalTick+4);
 assert.deepEqual({wallets:f.state.wallets,inventory:f.state.inventories,
  sourceInventory:f.state.sourceSystems.inventory,cultivation:f.state.sourceCultivation},JSON.parse(assets));
 assert.deepEqual(f.state.journeyQuests.records[QUEST_ID].evidence.map(row=>[row.objectiveId,row.kind]),
  [['prepare_the_core','NASCENT_SOUL_CORE_PREPARE']]);
 assert.equal(journeyQuestView(f.state).find(row=>row.id===QUEST_ID).objectives[0].completed,1);
 assert.equal(receipt.events.length,1);
 await deny(f.state,'NASCENT_SOUL_CORE_PREPARE',{},'NASCENT_SOUL_CORE_ALREADY_PREPARED');
 assert.equal(journeyQuestView(f.state).find(row=>row.id===QUEST_ID).authoredStoryComplete,false);
 await f.run('JOURNEY_QUEST_CLAIM',{questId:QUEST_ID});
 assert.equal(journeyQuestView(f.state).find(row=>row.id===QUEST_ID).authoredStoryComplete,false);
 assert.equal((await repo.read('nascent-before-core-preparation')).state.nascentSoulPreparation,undefined);
 assert.equal((await repo.verifyReplay('nascent-before-core-preparation')).stateHash,
  (await repo.read('nascent-before-core-preparation')).stateHash);
 assert.deepEqual(await replay(f.genesis,f.events),f.state);
 const head=(await repo.read()).stateHash;
 for(const format of ['v1','v2']){
  const target=new CampaignRepository(new MemoryStorage());
  assert.equal((await target.importBundle(await repo.exportBundle('branch-main',{format}))).stateHash,head);
  assert.deepEqual((await target.read()).state,f.state);
 }
 const forged=clone(f.state);forged.nascentSoulPreparation.receipt.cultivationStep=6;
 await assert.rejects(async()=>assertState(forged),/NASCENT_SOUL_CORE_STATE_INVALID/);
 const eventIndex=f.events.findIndex(event=>event.kind==='NASCENT_SOUL_CORE_PREPARE');assert.ok(eventIndex>=0);
 const event=clone(f.events[eventIndex]);
 const ledgerPatch=event.payload.changes.find(change=>change.path[0]==='nascentSoulPreparation');
 assert.ok(ledgerPatch);
 if(ledgerPatch.path.length===1)ledgerPatch.value.receipt.cultivationStep=6;
 else if(ledgerPatch.path[1]==='receipt')ledgerPatch.value.cultivationStep=6;
 else assert.fail(`unexpected Nascent Soul patch: ${ledgerPatch.path.join('.')}`);
 delete event.eventHash;event.eventHash=await hashObject(event);
 await assert.rejects(replay(f.genesis,[...f.events.slice(0,eventIndex),event,...f.events.slice(eventIndex+1)]),
  /NASCENT_SOUL_CORE_STATE_INVALID|SEMANTIC_REPLAY_DRIFT/);
});
