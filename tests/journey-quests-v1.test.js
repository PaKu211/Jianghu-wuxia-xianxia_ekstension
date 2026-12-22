import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {initialState} from '../src/core/rulesets.js';
import {apply,replay,assertState} from '../src/core/kernel.js';
import {canonical,clone,hashObject} from '../src/core/crypto.js';
import {changes} from '../src/core/state-patch.js';
import {sealEvent} from '../src/core/event-contracts.js';
import {roll} from '../src/core/rng.js';
import {CampaignRepository,MemoryStorage} from '../src/core/repository.js';
import {getCharacterStart} from '../src/source-systems/character-starts.js';
import {getExtendedStart,requiredTraitsV2} from '../src/source-systems/extended-starts.js';
import {routeWithinLocation} from '../src/world/geography.js';
import {npcPositionAt,localScheduledNPCs} from '../src/world/npc-autonomy.js';
import {EXPLORATION_LOCATIONS,planExpedition} from '../src/world/exploration.js';
import {WORLD_EXPEDITION_LOCATIONS,planWorldExpedition} from '../src/world/world-exploration.js';
import {AREA_PATHS} from '../src/world/area-rules.js';
import {BEAST_TIDE_QUEST,BEAST_WITNESS,BEAST_OUTPOST} from '../src/world/quest-field-event.js';
import {WAVE_EVENT} from '../src/world/canonical-progression.js';
import {CANONICAL_PROGRESSION_CATALOG} from '../src/world/canonical-progression-catalog.js';
import {skillProgress} from '../src/source-systems/training.js';
import {WAVE_SITE,WAVE_OUTPOST,WAVE_EXIT,firstWaveView} from '../src/world/first-wave.js';
import {JOURNEY_QUESTS,JOURNEY_QUEST_KINDS,previewJourneyQuest,applyJourneyQuest,assertJourneyQuests,journeyQuestView} from '../src/world/journey-quests.js';
import {PERMAFROST_QUEST,WARD_QUEST,expeditionQuestView,questResolutionView} from '../src/world/quest-resolution.js';
import {FOUNDATION_QUEST,canonicalQuestView} from '../src/world/canonical-quests.js';
import {RPG_SECLUSION_AREAS} from '../src/source-systems/rpg-progression.js';

const attributes={body:13,agility:13,endurance:13,spirit:13,comprehension:13,presence:11};
const cmd=(s,kind,payload={},over={})=>({campaignId:s.campaignId,branchId:s.branchId,commandId:`journey_${s.revision}_${kind}`,actorId:'pc_001',origin:'manual-ui',expectedRevision:s.revision,kind,payload,...over});
async function setup({story='Hearth and Home',skills=[],traits=[],repo=null,legacy=false}={}){
 const genesis=repo?(await repo.create()).state:await initialState(),events=[];let state=genesis;
 const run=async(kind,payload={},over={})=>{const command=cmd(state,kind,payload,over),result=repo?await repo.dispatch(command):await apply(state,command);assert.ok(result.ok,`${kind}: ${result.code}`);events.push(...result.events);state=result.nextState;return result;};
 if(legacy){await run('SOURCE_ATTACH',{storyStart:story,traits:[],skills});await run('SOURCE_ASSIGN_ATTRIBUTES',{attributes});await run('SOURCE_ENABLE_PROGRESSION');}
 else{const p=getCharacterStart(story),q=getExtendedStart(story);if(p)await run('CHARACTER_CREATE',{storyStart:p.name,displayName:'Journey witness',traits:[...new Set([...p.requiredTraits,...p.suggestedTraits,...traits])],skills,attributes,locationId:p.locationId,areaId:p.areaId});else{assert.ok(q,`unknown journey test start: ${story}`);await run('CHARACTER_CREATE_V2',{version:2,storyStart:q.name,displayName:'Journey witness',traits:requiredTraitsV2(q.name,q.suggestedRealm),skills,attributes,locationId:q.locationId,areaId:q.areaOptions[0]??null,realmId:q.suggestedRealm});}}
 return {genesis,events,run,get state(){return state;}};
}
async function moveTo(f,toArea){const pc=f.state.actors.pc_001,path=routeWithinLocation(pc.locationId,pc.areaId,toArea);assert.ok(path,`${pc.locationId} / ${pc.areaId} → ${toArea}`);for(const toArea of path.slice(1))await f.run('MOVE_AREA',{toArea});}
async function atNPC(f,name){
 for(let attempt=0;attempt<8;attempt++){
  const npc=npcPositionAt(name,f.state.logicalTick,{seed:f.state.seed});assert.ok(npc);assert.equal(npc.locationId,f.state.actors.pc_001.locationId);await moveTo(f,npc.areaId);
  if(npcPositionAt(name,f.state.logicalTick,{seed:f.state.seed}).areaId!==f.state.actors.pc_001.areaId)continue;
  await f.run('MEET_NPC',{name});return;
 }
 throw Error('NPC routine fixture could not converge');
}
async function present(f,name){for(let i=0;i<64;i++){if(localScheduledNPCs(f.state,{limit:32}).some(n=>n.name===name))return;await f.run('WAIT',{ticks:1});}throw Error('NPC absent '+name);}
async function prepareBlight(f){
 await f.run('WORLD_EXPEDITION_ENABLE');await f.run('NPC_NETWORK_ENABLE');await f.run('REGIONAL_AGRICULTURE_ENABLE');await f.run('TRIGGER_QUESTS_ENABLE');
 await f.run('WAIT',{ticks:3});await f.run('TRIGGER_QUEST_ACCEPT',{questId:'Spirit Grain Blight'});await f.run('WORLD_EXPEDITION_SURVEY');
 await moveTo(f,'Garden of Ages');await atNPC(f,'Farmer Soo-Jin');
 assert.equal(f.state.triggerQuests.records.find(r=>r.questId==='Spirit Grain Blight').status,'prepared');
}
async function prepareFirstWave(f){
 for(const kind of ['WORLD_EXPEDITION_ENABLE','NPC_NETWORK_ENABLE','TRIGGER_QUESTS_EXPAND','TRIGGER_QUESTS_EXPEDITIONS','TRIGGER_QUESTS_FIELD_EVENTS','CANON_PROGRESSION_ENABLE'])await f.run(kind);
 await travelWorldTo(f,WAVE_SITE);await f.run('TRIGGER_QUEST_ACCEPT',{questId:BEAST_TIDE_QUEST});
 await moveTo(f,BEAST_WITNESS);await f.run('WORLD_EXPEDITION_SURVEY');await moveTo(f,BEAST_OUTPOST);await f.run('WORLD_EXPEDITION_SURVEY');
 assert.equal(f.state.triggerQuests.records.find(r=>r.questId===BEAST_TIDE_QUEST).status,'prepared');
 await f.run('QUEST_FIELD_EVENT_HELP',{questId:BEAST_TIDE_QUEST,choice:'path'});await f.run('WAIT',{ticks:1});
 await f.run('CANON_PROGRESSION_ACCEPT',{eventId:WAVE_EVENT});await meetLocal(f,'Yeou-Bi',WAVE_OUTPOST);
 await f.run('WAIT',{ticks:16});await f.run('WORLD_EXPEDITION_SURVEY');
 assert.equal(f.state.eventProgression.records.find(r=>r.eventId===WAVE_EVENT).phase,'prepared');
}
async function preparePermafrost(f){
 await f.run('WORLD_EXPEDITION_ENABLE');await f.run('NPC_NETWORK_ENABLE');await f.run('TRIGGER_QUESTS_EXPAND');await f.run('TRIGGER_QUESTS_EXPEDITIONS');
 await travelWorldTo(f,'Permafrost Ruins');await f.run('TRIGGER_QUEST_ACCEPT',{questId:PERMAFROST_QUEST});await f.run('WORLD_EXPEDITION_SURVEY');
 assert.equal(f.state.triggerQuests.records.find(r=>r.questId===PERMAFROST_QUEST).status,'prepared');
}
async function preparePagoda(f){
 await f.run('WORLD_EXPEDITION_ENABLE');await f.run('NPC_NETWORK_ENABLE');await f.run('TRIGGER_QUESTS_EXPAND');
 await travelWorldTo(f,'Shaolin Temple');await f.run('WAIT',{ticks:1});await f.run('TRIGGER_QUEST_ACCEPT',{questId:WARD_QUEST});
 await moveTo(f,'Demon Pagoda');await f.run('WORLD_EXPEDITION_SURVEY');await moveTo(f,'Main Hall');await f.run('WORLD_EXPEDITION_SURVEY');
 assert.equal(f.state.triggerQuests.records.find(r=>r.questId===WARD_QUEST).status,'prepared');
 await meetLocal(f,'Monk Jin-Tae','Training Courtyard');
}
async function meetLocal(f,name,area){
 await moveTo(f,area);for(let i=0;i<64;i++){if(localScheduledNPCs(f.state,{limit:32}).some(n=>n.name===name)){await f.run('MEET_NPC',{name});return;}await f.run('WAIT',{ticks:1});}
 throw Error('NPC absent '+name);
}
async function holdFirstWave(f,choices=['redirect','redirect','redirect']){
 await f.run('FIRST_WAVE_ENABLE');
 for(let i=0;i<64;i++){if(localScheduledNPCs(f.state,{limit:32}).some(n=>CANONICAL_PROGRESSION_CATALOG.contacts.includes(n.name)))break;await f.run('WAIT',{ticks:1});}
 assert.ok(localScheduledNPCs(f.state,{limit:32}).some(n=>CANONICAL_PROGRESSION_CATALOG.contacts.includes(n.name)));
 await f.run('FIRST_WAVE_START');for(const choice of choices)await f.run('FIRST_WAVE_DEFEND',{choice});
 if(firstWaveView(f.state).phase==='evacuate')await f.run('FIRST_WAVE_EVACUATE');
}
async function completeFirstWave(f,choices=['redirect','redirect','redirect']){
 await holdFirstWave(f,choices);
 await moveTo(f,WAVE_EXIT);await f.run('FIRST_WAVE_REPORT');
}
async function travelTo(f,to){const route=planExpedition(f.state.actors.pc_001.locationId,to);assert.ok(route);for(const toLocation of route.path.slice(1)){await moveTo(f,EXPLORATION_LOCATIONS[f.state.actors.pc_001.locationId].entryArea);await f.run('EXPEDITION_TRAVEL',{toLocation});}}
async function travelWorldTo(f,to){const route=planWorldExpedition(f.state.actors.pc_001.locationId,to);assert.ok(route);for(const toLocation of route.path.slice(1)){const entry=WORLD_EXPEDITION_LOCATIONS[f.state.actors.pc_001.locationId].entryArea;if(entry)await moveTo(f,entry);await f.run('WORLD_EXPEDITION_TRAVEL',{toLocation});}}
async function deny(s,kind,payload,code,over={}){const before=canonical(s),r=await apply(s,cmd(s,kind,payload,over));assert.equal(r.ok,false);assert.equal(r.code,code);assert.equal(canonical(s),before);assert.equal(canonical(r.nextState),before);assert.deepEqual(r.events,[]);}
const row=(f,id)=>journeyQuestView(f.state).find(x=>x.id===id);
async function enable(f){await f.run('JOURNEY_QUESTS_ENABLE');await f.run('EXPEDITION_ENABLE');}
async function file(f,id){const before=f.state;await f.run('JOURNEY_QUEST_CLAIM',{questId:id});assert.deepEqual(f.state.wallets,before.wallets);assert.deepEqual(f.state.sourceSystems,before.sourceSystems);assert.equal(row(f,id).phase,'FILED');assertState(f.state);}
async function winningId(state,wanted){for(let i=0;i<200;i++){const commandId=`journey_roll_${state.revision}_${i}`,r=await roll({seed:state.seed,branchId:state.branchId,commandId});if((r.face>=11)===wanted)return commandId;}throw Error('No bounded roll fixture');}
async function exactFaceId(state,wanted){for(let i=0;i<2000;i++){const commandId=`journey_exact_roll_${state.revision}_${wanted}_${i}`,r=await roll({seed:state.seed,branchId:state.branchId,commandId});if(r.face===wanted)return commandId;}throw Error('No exact-face fixture');}

test('JQ-01 chapter mappings exist in source and distinguish thirty-two preparation-scoped from twenty-four verified chapters',async()=>{
  const source=JSON.parse(await readFile(new URL('../worldpack/New World.json',import.meta.url),'utf8'));
     assert.equal(Object.keys(JOURNEY_QUESTS).length,57);assert.equal(Object.values(JOURNEY_QUESTS).filter(q=>q.scope==='preparation').length,33);
  assert.equal(Object.values(JOURNEY_QUESTS).filter(q=>q.scope==='verified-chapter').length,24);
 for(const def of Object.values(JOURNEY_QUESTS)){
  assert.ok(source.quests[def.sourceQuest]);assert.ok(Object.isFrozen(def));assert.ok(Object.isFrozen(def.objectives));assert.equal(def.reward,undefined);
    for(const objective of def.objectives){assert.ok(Object.isFrozen(objective));if(objective.type==='contact')assert.ok(source.npcs[objective.name]);if(objective.type==='training')assert.ok(source.skills[objective.name]);if(objective.type==='survey')assert.ok(source.locations[objective.location].areas[objective.area]);if(objective.type==='area-route'){assert.ok(source.locations[objective.location].areas[objective.fromArea]);assert.ok(source.locations[objective.location].areas[objective.toArea]);assert.ok(AREA_PATHS[objective.location]?.[objective.fromArea]?.includes(objective.toArea));}}
  }
  const bloodIce=source.quests['Delve - Blood Ice Caverns'];
  assert.deepEqual(Object.keys(bloodIce.objectives),['reach_the_blood_pool','settle_the_pool']);
  assert.deepEqual(JOURNEY_QUESTS['blood-ice-caverns-route'].sourceObjectiveIds,['reach_the_blood_pool']);
  assert.deepEqual(JOURNEY_QUESTS['blood-ice-caverns-route'].objectives.map(o=>o.id),['pass_ritual_chamber','reach_blood_pool']);
  const mineral=source.quests['Spirit Vein Divine Stone'];
 assert.deepEqual(Object.keys(mineral.objectives),['hear_gwang_dol','decide_the_stones']);
 assert.deepEqual(JOURNEY_QUESTS['spirit-vein-divine-stone'].objectives.map(o=>o.id),Object.keys(mineral.objectives));
 const antidote=source.quests['Poison Antidote Emergency'];
 assert.deepEqual(Object.keys(antidote.objectives),['gather_ingredients','brew_and_treat']);
 assert.deepEqual(JOURNEY_QUESTS['poison-antidote-emergency'].objectives.map(o=>o.id),Object.keys(antidote.objectives));
 const frontier=source.quests['Frontier Siege'];
 assert.deepEqual(Object.keys(frontier.objectives),['hold_the_wall','resolve_the_seal_flaw']);
 assert.deepEqual(JOURNEY_QUESTS['frontier-siege'].objectives.map(o=>o.id),Object.keys(frontier.objectives));
  const beastHall=source.quests['Sect Initiation - Myeongryang Beast Hall'];
  assert.deepEqual(Object.keys(beastHall.objectives),['wander_the_forest','meet_the_beast']);
  assert.deepEqual(JOURNEY_QUESTS['beast-hall-initiation'].objectives.map(o=>o.id),Object.keys(beastHall.objectives));
  const firstHunt=source.quests['Beast Bond - The First Hunt'],firstHuntJourney=JOURNEY_QUESTS['beast-bond-first-hunt'];
  assert.deepEqual(Object.keys(firstHunt.objectives),['find_corrupted_beast','defeat_it_as_a_pair']);
  assert.deepEqual(firstHuntJourney.sourceObjectiveIds,Object.keys(firstHunt.objectives));
  assert.deepEqual(firstHuntJourney.objectives.map(o=>o.id),Object.keys(firstHunt.objectives));
  assert.equal(firstHuntJourney.scope,'preparation');
 const permafrost=source.quests[PERMAFROST_QUEST];
 assert.deepEqual(Object.keys(permafrost.objectives),['explore_the_ruins','press_the_deep','flee_the_thaw']);
 assert.deepEqual(JOURNEY_QUESTS['permafrost-ruins'].objectives.map(o=>o.id),Object.keys(permafrost.objectives));
 const pagoda=source.quests[WARD_QUEST],pagodaJourney=JOURNEY_QUESTS['pagoda-ward-inspection'];
 assert.deepEqual(Object.keys(pagoda.objectives),['investigate_the_wards','settle_the_master']);
 assert.deepEqual(pagodaJourney.objectives.map(o=>o.id),['investigate_the_wards']);
 assert.equal(pagodaJourney.objectives.some(o=>o.id==='settle_the_master'),false);
 const beastTide=source.quests['Beast Tide Rising'];
 assert.deepEqual(Object.keys(beastTide.objectives),['witness_the_wrongness']);
 assert.deepEqual(JOURNEY_QUESTS['beast-tide-rising'].objectives.map(o=>o.id),Object.keys(beastTide.objectives));
 const firstWave=source.quests['Beast Tide - The First Wave'];
 assert.deepEqual(Object.keys(firstWave.objectives),['hold_the_palisades','carry_out_proof']);
 assert.deepEqual(JOURNEY_QUESTS['beast-tide-first-wave'].objectives.map(o=>o.id),Object.keys(firstWave.objectives));
 const firstHarvest=source.quests['Spirit Farming - The First Harvest'];
 assert.equal(JOURNEY_QUESTS['farming-preparation'].scope,'preparation');
 assert.deepEqual(JOURNEY_QUESTS['farming-first-harvest'].objectives.map(o=>o.id),Object.keys(firstHarvest.objectives));
 const firstFerment=source.quests['Spirit Brewing - The First Ferment'];
 assert.equal(JOURNEY_QUESTS['brewing-preparation'].scope,'preparation');
 assert.deepEqual(JOURNEY_QUESTS['brewing-first-ferment'].objectives.map(o=>o.id),Object.keys(firstFerment.objectives));
  const cleansing=source.quests['Beast Tide - The Cleansing'];
  assert.deepEqual(Object.keys(cleansing.objectives),['reach_the_vein','cleanse_or_collapse']);
  assert.deepEqual(JOURNEY_QUESTS['beast-tide-cleansing'].objectives.map(o=>o.id),Object.keys(cleansing.objectives));
  const corruptedDen=source.quests['Beast Tide - The Corrupted Den'];
  assert.deepEqual(Object.keys(corruptedDen.objectives),['follow_the_refugees']);
  assert.deepEqual(JOURNEY_QUESTS['beast-tide-corrupted-den'].objectives.map(o=>o.id),Object.keys(corruptedDen.objectives));
 const boundaryQuest=source.quests["Demon Lord's Wrath - Reach the Boundary"];
 assert.deepEqual(Object.keys(boundaryQuest.objectives),['run_for_the_waystation','cross_the_boundary']);
 assert.equal(JOURNEY_QUESTS['demon-lord-boundary-preparation'].scope,'preparation');
 assert.deepEqual(JOURNEY_QUESTS['demon-lord-boundary-preparation'].objectives.map(o=>o.id),['reach_boundary_waystation']);
 const coreQuest=source.quests['Breakthrough - Core Formation'];
 assert.deepEqual(Object.keys(coreQuest.objectives),['prepare_for_compression','form_the_core']);
 assert.equal(JOURNEY_QUESTS['core-formation-breakthrough'].scope,'verified-chapter');
 assert.deepEqual(JOURNEY_QUESTS['core-formation-breakthrough'].sourceObjectiveIds,['prepare_for_compression','form_the_core']);
 assert.deepEqual(JOURNEY_QUESTS['core-formation-breakthrough'].objectives.map(o=>o.id),['prepare_for_compression','form_the_core']);
  const daoResonance=source.quests['Dao Resonance'];
  assert.deepEqual(Object.keys(daoResonance.objectives),['enter_the_cave','reach_step_five']);
  assert.equal(JOURNEY_QUESTS['dao-resonance'].scope,'verified-chapter');
  assert.deepEqual(JOURNEY_QUESTS['dao-resonance'].objectives.map(o=>o.id),['enter_the_cave','reach_step_five']);
  const earthTrial=source.quests['Breakthrough - The Earth Realm Trial'];
  assert.deepEqual(Object.keys(earthTrial.objectives),['answer_the_call','survive_the_trial']);
  assert.equal(JOURNEY_QUESTS['earth-realm-trial-outcome'].scope,'preparation');
  assert.deepEqual(JOURNEY_QUESTS['earth-realm-trial-outcome'].sourceObjectiveIds,['survive_the_trial']);
  assert.deepEqual(JOURNEY_QUESTS['earth-realm-trial-outcome'].objectives.map(o=>o.id),['achieve_earth_immortal']);
 });

 test('JQ-39 Demon Lord boundary arrival does not map the time-gated source objectives',async()=>{
  const source=JSON.parse(await readFile(new URL('../worldpack/New World.json',import.meta.url),'utf8'));
  const definition=JOURNEY_QUESTS['demon-lord-boundary-preparation'];
  assert.ok(definition);
  const quest=source.quests[definition.sourceQuest];
  assert.deepEqual(Object.keys(quest.objectives),['run_for_the_waystation','cross_the_boundary']);
  assert.match(quest.objectives.run_for_the_waystation.text,/before the Cult seals every exit/);
  assert.match(quest.objectives.cross_the_boundary.text,/before it closes/);
  assert.equal(definition.sourceObjectiveIds,undefined);
  assert.equal(definition.objectives[0].type,'world-arrival');
  assert.match(definition.objectives[0].label,/sealed exits.*not simulated/);
 });

 test('Demon Lord boundary preparation records only a fresh public-map arrival, not an escape or boundary crossing',async()=>{
 const source=JSON.parse(await readFile(new URL('../worldpack/New World.json',import.meta.url),'utf8'));
 const quest=source.quests["Demon Lord's Wrath - Reach the Boundary"];
 const definition=JOURNEY_QUESTS['demon-lord-boundary-preparation'];
 assert.ok(definition);
 assert.equal(definition.sourceQuest,quest.name);assert.equal(definition.scope,'preparation');
 assert.equal(definition.location,source.npcs['Demon Lord Ah-Ra'].currentLocation);
 assert.deepEqual(definition.objectives.map(o=>o.id),['reach_boundary_waystation']);
 assert.equal(definition.objectives[0].location,quest.questLocation);
 const f=await setup();await enable(f);await f.run('WORLD_EXPEDITION_ENABLE');
 await deny(f.state,'JOURNEY_QUEST_ACCEPT',{questId:definition.id},'JOURNEY_QUEST_LOCATION_REQUIRED');
 await travelWorldTo(f,'Ice Fiend Fortress');
 await f.run('JOURNEY_QUEST_ACCEPT',{questId:definition.id});
 assert.equal(row(f,definition.id).phase,'ACTIVE');
 await travelWorldTo(f,'Boundary Waystation');
 assert.equal(row(f,definition.id).phase,'READY_TO_FILE');
 assert.equal(row(f,definition.id).authoredStoryComplete,false);
 const evidence=f.state.journeyQuests.records[definition.id].evidence[0];
 assert.equal(evidence.kind,'WORLD_EXPEDITION_TRAVEL');assert.equal(evidence.locationId,'Boundary Waystation');
 assert.equal(evidence.fromLocationId,f.state.worldExploration.lastTrip.from);
 assert.equal(evidence.revision,f.state.worldExploration.lastTrip.revision);
 assert.equal(evidence.tick,f.state.worldExploration.lastTrip.arrivalTick);
 for(const mutate of [e=>e.locationId='Ice Fiend Fortress',e=>e.fromLocationId='Boundary Waystation',e=>e.fromLocationId='Unmapped Origin',e=>e.visitCount=Number.MAX_SAFE_INTEGER]){
  const counterfeit=clone(f.state);mutate(counterfeit.journeyQuests.records[definition.id].evidence[0]);
  assert.throws(()=>assertJourneyQuests(counterfeit),/JOURNEY_QUEST_STATE_INVALID/);
 }
 await file(f,definition.id);assert.deepEqual(await replay(f.genesis,f.events),f.state);
});

test('Demon Lord boundary preparation ignores a pre-acceptance visit and requires a fresh arrival',async()=>{
 const id='demon-lord-boundary-preparation',f=await setup();await enable(f);await f.run('WORLD_EXPEDITION_ENABLE');
 await travelWorldTo(f,'Ice Fiend Fortress');await travelWorldTo(f,'Boundary Waystation');await travelWorldTo(f,'Ice Fiend Fortress');
 await f.run('JOURNEY_QUEST_ACCEPT',{questId:id});
 assert.equal(row(f,id).phase,'ACTIVE');assert.equal(row(f,id).objectives[0].completed,0);
 await travelWorldTo(f,'Boundary Waystation');
 assert.equal(row(f,id).phase,'READY_TO_FILE');
});

test('Core Formation Journey records bounded qi/dantian preparation before the actual realm transition',async()=>{
  const id='core-formation-breakthrough';
  assert.ok(JOURNEY_QUESTS[id]);
  const source=JSON.parse(await readFile(new URL('../worldpack/New World.json',import.meta.url),'utf8'));
  const sourceQuest=source.quests['Breakthrough - Core Formation'],f=await setup({story:'A Seat at the Table',skills:['Qi Circulation'],legacy:true});
  assert.deepEqual(JOURNEY_QUESTS[id].sourceObjectiveIds,['prepare_for_compression','form_the_core']);
  assert.deepEqual(JOURNEY_QUESTS[id].objectives.map(objective=>objective.id),['prepare_for_compression','form_the_core']);
  for(const objectiveId of JOURNEY_QUESTS[id].sourceObjectiveIds)assert.ok(sourceQuest.objectives[objectiveId]);
  assert.match(sourceQuest.objectives.prepare_for_compression.text,/Prepare your qi and dantian on Mount Zhongyue/);
  assert.equal(sourceQuest.objectives.prepare_for_compression.status,'active');
  assert.match(JOURNEY_QUESTS[id].objectives[0].label,/compression and soul resistance remain unsupported/);
  await enable(f);await f.run('WORLD_EXPEDITION_ENABLE');
 await deny(f.state,'JOURNEY_QUEST_ACCEPT',{questId:id},'JOURNEY_QUEST_LOCATION_REQUIRED');
 while(skillProgress(f.state.sourceSystems.training?.['Qi Circulation']?.sessions??0).level<5)await f.run('SOURCE_TRAIN_SKILL',{name:'Qi Circulation'});
 await f.run('BREAKTHROUGH',{}, {commandId:await winningId(f.state,true)});await f.run('CULTIVATION_BEGIN');
 await f.run('PURCHASE',{itemId:'spirit_pill',quantity:1});
 for(let i=0;i<3;i++){
  while(f.state.actors.pc_001.cultivationProgress<100||f.state.actors.pc_001.qi<80)await f.run('MEDITATE');
  await f.run('CULTIVATION_ADVANCE');
 }
 assert.equal(f.state.sourceCultivation.step,3);assert.equal(f.state.actors.pc_001.realmId,'Foundation Establishment');
  while(f.state.actors.pc_001.cultivationProgress<100||f.state.actors.pc_001.qi<80)await f.run('MEDITATE');
  await travelWorldTo(f,'Mount Zhongyue');
  await deny(f.state,'CORE_FORMATION_PREPARE',{},'CORE_FORMATION_PREPARATION_JOURNEY_REQUIRED');
  await f.run('JOURNEY_QUEST_ACCEPT',{questId:id});
  assert.equal(row(f,id).phase,'ACTIVE');assert.deepEqual(row(f,id).objectives.map(o=>o.id),['prepare_for_compression','form_the_core']);
  assert.deepEqual(row(f,id).objectives.map(o=>o.completed),[0,0]);
  const premature=await apply(f.state,cmd(f.state,'CULTIVATION_ADVANCE',{}, {commandId:await winningId(f.state,true)}));
  assert.ok(premature.ok);assert.equal(premature.nextState.sourceCultivation.step,4);
  assert.deepEqual(journeyQuestView(premature.nextState).find(item=>item.id===id).objectives.map(o=>o.completed),[0,0]);
  await deny(premature.nextState,'CORE_FORMATION_PREPARE',{},'CORE_FORMATION_PREPARATION_STAGE_REQUIRED');
  await deny(f.state,'CORE_FORMATION_PREPARE',{},'CORE_FORMATION_PREPARATION_PLAYER_REQUIRED',{origin:'ai-model'});
  await deny(f.state,'CORE_FORMATION_PREPARE',{step:3},'CORE_FORMATION_PREPARATION_PAYLOAD_INVALID');
  await travelWorldTo(f,'Amber Brew Village');
  await deny(f.state,'CORE_FORMATION_PREPARE',{},'CORE_FORMATION_PREPARATION_SITE_REQUIRED');
  await travelWorldTo(f,'Mount Zhongyue');
  await f.run('MEDITATE');
  assert.deepEqual(row(f,id).objectives.map(o=>o.completed),[0,0]);
  const beforePreparation=f.state,assets=canonical({wallets:beforePreparation.wallets,inventories:beforePreparation.inventories,
   sourceInventory:beforePreparation.sourceSystems.inventory,cultivation:beforePreparation.sourceCultivation,
   player:{hp:beforePreparation.actors.pc_001.hp,qi:beforePreparation.actors.pc_001.qi,
    cultivationProgress:beforePreparation.actors.pc_001.cultivationProgress,realmId:beforePreparation.actors.pc_001.realmId}});
  const prepared=await f.run('CORE_FORMATION_PREPARE');
  assert.equal(f.state.logicalTick,beforePreparation.logicalTick+4);
  assert.deepEqual({wallets:f.state.wallets,inventories:f.state.inventories,
   sourceInventory:f.state.sourceSystems.inventory,cultivation:f.state.sourceCultivation,
   player:{hp:f.state.actors.pc_001.hp,qi:f.state.actors.pc_001.qi,
    cultivationProgress:f.state.actors.pc_001.cultivationProgress,realmId:f.state.actors.pc_001.realmId}},JSON.parse(assets));
  assert.equal(row(f,id).phase,'ACTIVE');assert.deepEqual(row(f,id).objectives.map(o=>o.completed),[1,0]);
  assert.deepEqual(f.state.journeyQuests.records[id].evidence.map(e=>[e.objectiveId,e.kind]),
   [['prepare_for_compression','CORE_FORMATION_PREPARE']]);
  assert.equal(prepared.events.length,1);
  const forgedPreparation=clone(f.state);
  forgedPreparation.coreFormationPreparation.receipt.locationId='Amber Brew Village';
  assert.throws(()=>assertState(forgedPreparation),/CORE_FORMATION_PREPARATION_STATE_INVALID/);
  const before=f.state,breakthrough=await f.run('CULTIVATION_ADVANCE',{},{commandId:await winningId(f.state,true)});
  assert.equal(before.sourceCultivation.step,3);assert.equal(f.state.sourceCultivation.step,4);
  assert.equal(f.state.actors.pc_001.realmId,'Core Formation');assert.equal(row(f,id).phase,'READY_TO_FILE');
  assert.equal(f.state.journeyQuests.records[id].evidence[0].kind,'CORE_FORMATION_PREPARE');
  assert.equal(f.state.journeyQuests.records[id].evidence[1].locationId,'Mount Zhongyue');
  const counterfeit=clone(f.state);counterfeit.journeyQuests.records[id].evidence[1].locationId='Amber Brew Village';
  assert.throws(()=>assertState(counterfeit),/JOURNEY_QUEST_STATE_INVALID/);
  const preparationIndex=f.events.findIndex(event=>event.kind==='CORE_FORMATION_PREPARE');assert.ok(preparationIndex>=0);
  const forgedEvent=clone(f.events[preparationIndex]);
  const ledgerPatch=forgedEvent.payload.changes.find(change=>change.path[0]==='coreFormationPreparation');
  assert.ok(ledgerPatch);
  if(ledgerPatch.path.length===1)ledgerPatch.value.receipt.realm='Core Formation';
  else if(ledgerPatch.path[1]==='receipt')ledgerPatch.value.realm='Core Formation';
  else assert.fail(`unexpected Core Formation patch: ${ledgerPatch.path.join('.')}`);
  delete forgedEvent.eventHash;forgedEvent.eventHash=await hashObject(forgedEvent);
  await assert.rejects(replay(f.genesis,[...f.events.slice(0,preparationIndex),forgedEvent,...f.events.slice(preparationIndex+1)]),
   /CORE_FORMATION_PREPARATION_STATE_INVALID|JOURNEY_QUEST_STATE_INVALID|SEMANTIC_REPLAY_DRIFT/);
 const forgedState=clone(f.state);forgedState.actors.pc_001.qi=Math.min(forgedState.actors.pc_001.maxQi,forgedState.actors.pc_001.qi+1);
 assertState(forgedState);
 const {eventHash,...forgedBody}=clone(breakthrough.events[0]);
 forgedBody.payload.changes=changes(before,forgedState).filter(p=>!['revision','eventHeadHash'].includes(p.path[0]));
 await assert.rejects(replay(before,[await sealEvent(forgedBody)]),/COMBAT_SEMANTIC_REPLAY_DRIFT/);
 await file(f,id);assert.deepEqual(await replay(f.genesis,f.events),f.state);
 assert.equal(sourceQuest.objectives.prepare_for_compression.status,'active');
});

test('Earth Realm Trial Journey records only the earned Dao Seeking to Earth Immortal outcome',async()=>{
 const source=JSON.parse(await readFile(new URL('../worldpack/New World.json',import.meta.url),'utf8'));
 const quest=source.quests['Breakthrough - The Earth Realm Trial'],id='earth-realm-trial-outcome',def=JOURNEY_QUESTS[id];
 assert.ok(def);assert.equal(def.sourceQuest,quest.name);assert.deepEqual(def.sourceObjectiveIds,['survive_the_trial']);
 assert.ok(Object.isFrozen(def.sourceObjectiveIds));assert.ok(quest.objectives.answer_the_call);assert.ok(quest.objectives.survive_the_trial);
 assert.equal(def.scope,'preparation');assert.equal(def.location,'');
 assert.deepEqual(def.objectives.map(o=>[o.id,o.type]),[['achieve_earth_immortal','higher-cultivation-breakthrough']]);
 assert.match(def.label,/outcome only.*Trial of Ascension remains unsimulated/i);
 const preexisting=await setup({story:'The Verdict Tree',legacy:false});
 await preexisting.run('JOURNEY_QUESTS_ENABLE');await preexisting.run('JOURNEY_QUEST_ACCEPT',{questId:id});
 assert.equal(preexisting.state.actors.pc_001.realmId,'Earth Immortal');assert.equal(row(preexisting,id).phase,'ACTIVE');
 assert.equal(row(preexisting,id).objectives[0].completed,0);
 const f=await setup({story:'No Peace at the Driftisle',skills:['Qi Circulation','Meditation','Commerce'],legacy:true});
 await f.run('JOURNEY_QUESTS_ENABLE');await f.run('SOURCE_REDEEM_STONES',{quantity:280});await f.run('RPG_ENABLE');
 await f.run('SOURCE_TRACK_QUEST',{questId:FOUNDATION_QUEST});await f.run('CANON_QUEST_ACCEPT',{questId:FOUNDATION_QUEST});
 while(skillProgress(f.state.sourceSystems.training?.['Qi Circulation']?.sessions??0).level<25)await f.run('SOURCE_TRAIN_SKILL',{name:'Qi Circulation'});
 while(skillProgress(f.state.sourceSystems.training?.Meditation?.sessions??0).level<10)await f.run('SOURCE_TRAIN_SKILL',{name:'Meditation'});
 await f.run('PURCHASE',{itemId:'spirit_pill',quantity:4});
 await f.run('BREAKTHROUGH',{}, {commandId:await winningId(f.state,true)});await f.run('CULTIVATION_BEGIN');
 for(let i=0;i<19;i++){
  while(f.state.actors.pc_001.cultivationProgress<100||f.state.actors.pc_001.qi<80)await f.run('MEDITATE');
  await f.run('CULTIVATION_ADVANCE',{},i%4===3?{commandId:await winningId(f.state,true)}:{});
 }
 assert.equal(f.state.sourceCultivation.step,19);assert.equal(f.state.actors.pc_001.realmId,'Dao Seeking');
 await moveTo(f,'cottage');await f.run('REST_RECOVER');await f.run('HIGHER_CULTIVATION_ENABLE');
 while(f.state.actors.pc_001.cultivationProgress<100||f.state.actors.pc_001.qi<100||f.state.rpgProgression.willpower<30)await f.run('MEDITATE');
 await f.run('JOURNEY_QUEST_ACCEPT',{questId:id});
 assert.equal(row(f,id).phase,'ACTIVE');assert.equal(row(f,id).authoredStoryComplete,false);
 const before=f.state,advance=await f.run('HIGHER_CULTIVATION_ADVANCE',{}, {commandId:await exactFaceId(f.state,12)});
 assert.equal(f.state.higherCultivation.lastAttempt.result,'success');assert.equal(f.state.higherCultivation.lastAttempt.fromStep,0);
 assert.equal(f.state.actors.pc_001.realmId,'Earth Immortal');assert.equal(row(f,id).phase,'READY_TO_FILE');
 assert.equal(row(f,id).authoredStoryComplete,false);
 const evidence=f.state.journeyQuests.records[id].evidence[0];
 assert.deepEqual(evidence,{objectiveId:'achieve_earth_immortal',kind:'HIGHER_CULTIVATION_ADVANCE',revision:evidence.revision,tick:evidence.tick,fromStep:0,toStep:1,result:'success'});
 for(const mutate of [e=>e.fromStep=1,e=>e.toStep=2,e=>e.result='failure']){
  const counterfeit=clone(f.state);mutate(counterfeit.journeyQuests.records[id].evidence[0]);
  assert.throws(()=>assertState(counterfeit),/JOURNEY_QUEST_STATE_INVALID/);
 }
 const forgedState=clone(f.state);forgedState.journeyQuests.records[id].evidence[0].result='failure';
 const {eventHash,...forgedBody}=clone(advance.events[0]);
 forgedBody.payload.changes=changes(before,forgedState).filter(p=>!['revision','eventHeadHash'].includes(p.path[0]));
 await assert.rejects(replay(before,[await sealEvent(forgedBody)]),/JOURNEY_QUEST_STATE_INVALID|COMBAT_SEMANTIC_REPLAY_DRIFT/);
 await file(f,id);
 while(f.state.actors.pc_001.cultivationProgress<100||f.state.actors.pc_001.qi<80||f.state.rpgProgression.willpower<10)await f.run('MEDITATE');
 await f.run('HIGHER_CULTIVATION_ADVANCE');
 assert.equal(f.state.higherCultivation.step,2);assert.equal(row(f,id).phase,'FILED');assertState(f.state);
 assert.deepEqual(await replay(f.genesis,f.events),f.state);
});

test('JQ-37 Dao Resonance Journey explicitly maps its source objectives',async()=>{
 const source=JSON.parse(await readFile(new URL('../worldpack/New World.json',import.meta.url),'utf8')).quests['Dao Resonance'];
 const def=JOURNEY_QUESTS['dao-resonance'];
 assert.ok(def);
 assert.deepEqual(def.sourceObjectiveIds,Object.keys(source.objectives));
 assert.ok(Object.isFrozen(def.sourceObjectiveIds));
 assert.deepEqual(def.objectives.map(objective=>objective.id),Object.keys(source.objectives));
});

test('Dao Resonance Journey requires depth five and successful emergence from the same mapped cave',async()=>{
 const source=JSON.parse(await readFile(new URL('../worldpack/New World.json',import.meta.url),'utf8')).quests['Dao Resonance'];
 const id='dao-resonance',def=JOURNEY_QUESTS[id];
 assert.ok(def);assert.equal(def.sourceQuest,source.name);assert.deepEqual(def.objectives.map(o=>o.id),Object.keys(source.objectives));
 assert.equal(def.scope,'verified-chapter');assert.equal(def.location,'');
 assert.equal(def.objectives[0].type,'seclusion-entry');assert.equal(def.objectives[1].type,'seclusion');
 assert.equal(def.objectives[1].minimumDepth,5);
 assert.match(source.completionCondition.query,/Meditation Depth 5.*emerged.*without suffering qi deviation/i);
 assert.ok(Object.hasOwn(RPG_SECLUSION_AREAS,'Celestial Stillness Cave'));
 const repo=new CampaignRepository(new MemoryStorage()),f=await setup({repo,story:'Hearth and Home',skills:['Meditation'],traits:['Dao of the Mind']});
 await f.run('JOURNEY_QUESTS_ENABLE');await f.run('WORLD_EXPEDITION_ENABLE');await travelWorldTo(f,'Stillwind Seclusion Cave');
 await moveTo(f,'meditation-chamber');await f.run('RPG_ENABLE');assert.equal(f.state.rpgProgression.maxWillpower,75);await f.run('JOURNEY_QUEST_ACCEPT',{questId:id});
 for(let i=0;i<10;i++)await f.run('SOURCE_TRAIN_SKILL',{name:'Meditation'});
 await f.run('SECLUSION_ENTER');assert.equal(row(f,id).objectives[0].completed,1);assert.equal(row(f,id).objectives[1].completed,0);
 await f.run('SECLUSION_ADVANCE');await f.run('SECLUSION_EMERGE');
 assert.equal(f.state.rpgProgression.lastSeclusion.depth,2);assert.equal(row(f,id).phase,'ACTIVE');
 await f.run('SECLUSION_ENTER');for(let i=0;i<4;i++)await f.run('SECLUSION_ADVANCE');
 assert.equal(f.state.rpgProgression.meditationDepth,5);
 const before=f.state,emerge=await f.run('SECLUSION_EMERGE');
 assert.equal(f.state.rpgProgression.lastSeclusion.depth,5);assert.equal(f.state.rpgProgression.lastSeclusion.result,'emerged');
 assert.equal(row(f,id).phase,'READY_TO_FILE');
 assert.deepEqual(f.state.journeyQuests.records[id].evidence.map(e=>[e.objectiveId,e.kind]),[
  ['enter_the_cave','SECLUSION_ENTER'],['reach_step_five','SECLUSION_EMERGE'],
 ]);
 assert.equal(f.state.journeyQuests.records[id].evidence[0].locationId,'Stillwind Seclusion Cave');
 assert.equal(f.state.journeyQuests.records[id].evidence[1].locationId,'Stillwind Seclusion Cave');
 const shallow=clone(f.state);shallow.journeyQuests.records[id].evidence[1].depth=4;
 assert.throws(()=>assertState(shallow),/JOURNEY_QUEST_STATE_INVALID/);
 const wrongCave=clone(f.state);wrongCave.journeyQuests.records[id].evidence[1].locationId='Celestial Stillness Cave';
 assert.throws(()=>assertState(wrongCave),/JOURNEY_QUEST_STATE_INVALID/);
 const forgedState=clone(f.state);forgedState.rpgProgression.willpower=Math.max(0,forgedState.rpgProgression.willpower-1);
 assertState(forgedState);
 const {eventHash,...forgedBody}=clone(emerge.events[0]);
 forgedBody.payload.changes=changes(before,forgedState).filter(p=>!['revision','eventHeadHash'].includes(p.path[0]));
 await assert.rejects(replay(before,[await sealEvent(forgedBody)]),/COMBAT_SEMANTIC_REPLAY_DRIFT/);
 await file(f,id);assert.deepEqual(await replay(f.genesis,f.events),f.state);
 const head=await repo.read();assert.equal((await repo.verifyReplay()).stateHash,head.stateHash);
  for(const format of ['v1','v2']){
   const target=new CampaignRepository(new MemoryStorage());
   assert.equal((await target.importBundle(await repo.exportBundle('branch-main',{format}))).stateHash,head.stateHash);
  }
 });

 test('JQ-38 First Sect ruins Journey explicitly maps only its supported source objective',async()=>{
  const source=JSON.parse(await readFile(new URL('../worldpack/New World.json',import.meta.url),'utf8')).quests['Delve - Ruins of the First Sect'];
  const def=JOURNEY_QUESTS['first-sect-ruins-route'];
  assert.ok(def);
  assert.deepEqual(def.sourceObjectiveIds,['enter_the_ruins']);
  assert.ok(Object.isFrozen(def.sourceObjectiveIds));
  assert.ok(source.objectives.enter_the_ruins);
  assert.ok(source.objectives.reach_scripture_room);
 });

 test('First Sect ruins Journey records only the post-acceptance Entrance Pillar to Main Hall route',async()=>{
 const source=JSON.parse(await readFile(new URL('../worldpack/New World.json',import.meta.url),'utf8')).quests['Delve - Ruins of the First Sect'];
 const id='first-sect-ruins-route',def=JOURNEY_QUESTS[id];
 assert.ok(def);assert.equal(def.sourceQuest,source.name);
 assert.deepEqual(def.objectives.map(o=>o.id),['enter_the_ruins']);
 assert.equal(def.scope,'preparation');assert.equal(def.location,source.questLocation);
 assert.equal(def.objectives[0].type,'area-route');
 assert.match(def.objectives[0].label,/no shifting-sand hazard/i);
 assert.ok(source.objectives.reach_scripture_room);
 const f=await setup();await enable(f);await f.run('WORLD_EXPEDITION_ENABLE');
 await travelWorldTo(f,source.questLocation);
 assert.equal(f.state.actors.pc_001.areaId,'Entrance Pillar');
 await moveTo(f,'Main Hall');await moveTo(f,'Entrance Pillar');
 await f.run('JOURNEY_QUEST_ACCEPT',{questId:id});
 assert.equal(row(f,id).objectives[0].completed,0);
 await deny(f.state,'MOVE_AREA',{toArea:'Hidden Scripture Room'},'AREA_NOT_CONNECTED');
 const beforeRoute=f.state,route=await f.run('MOVE_AREA',{toArea:'Main Hall'});
 assert.equal(row(f,id).phase,'READY_TO_FILE');
 assert.equal(row(f,id).objectives[0].completed,1);
 assert.equal(row(f,id).authoredStoryComplete,false);
 const evidence=f.state.journeyQuests.records[id].evidence[0];
 assert.deepEqual(evidence,{objectiveId:'enter_the_ruins',kind:'MOVE_AREA',revision:evidence.revision,tick:evidence.tick,locationId:source.questLocation,fromArea:'Entrance Pillar',toArea:'Main Hall'});
 for(const mutate of [e=>e.locationId='Main Hall',e=>e.fromArea='Main Hall',e=>e.toArea='Hidden Scripture Room']){
  const counterfeit=clone(f.state);mutate(counterfeit.journeyQuests.records[id].evidence[0]);
  assert.throws(()=>assertJourneyQuests(counterfeit),/JOURNEY_QUEST_STATE_INVALID/);
 }
 const forgedState=clone(f.state);forgedState.actors.pc_001.areaId='Hidden Scripture Room';
 const {eventHash,...forgedBody}=clone(route.events[0]);
 forgedBody.payload.changes=changes(beforeRoute,forgedState).filter(p=>!['revision','eventHeadHash'].includes(p.path[0]));
  await assert.rejects(replay(beforeRoute,[await sealEvent(forgedBody)]),/COMBAT_SEMANTIC_REPLAY_DRIFT/);
 await file(f,id);assert.deepEqual(await replay(f.genesis,f.events),f.state);
});

test('Blood Ice Caverns Journey records only the post-acceptance route through the Ritual Chamber back to the Blood Pool',async()=>{
 const world=JSON.parse(await readFile(new URL('../worldpack/New World.json',import.meta.url),'utf8')),source=world.quests['Delve - Blood Ice Caverns'];
 const id='blood-ice-caverns-route',def=JOURNEY_QUESTS[id];
 assert.ok(def);assert.equal(def.sourceQuest,source.name);assert.deepEqual(def.sourceObjectiveIds,['reach_the_blood_pool']);
 assert.ok(Object.isFrozen(def.sourceObjectiveIds));assert.ok(source.objectives[def.sourceObjectiveIds[0]]);
 assert.equal(def.scope,'preparation');assert.equal(def.location,source.questLocation);
 assert.deepEqual(def.objectives.map(o=>o.id),['pass_ritual_chamber','reach_blood_pool']);
 assert.ok(def.objectives.every(o=>o.type==='area-route'&&o.location===source.questLocation));
 assert.deepEqual(def.objectives.map(o=>[o.fromArea,o.toArea]),[['Blood Pool','Ritual Chamber'],['Ritual Chamber','Blood Pool']]);
 assert.ok(source.objectives.settle_the_pool);
 const f=await setup();await f.run('JOURNEY_QUESTS_ENABLE');await f.run('WORLD_EXPEDITION_ENABLE');
 await travelWorldTo(f,source.questLocation);
 assert.equal(f.state.actors.pc_001.areaId,'Blood Pool');
 await moveTo(f,'Ritual Chamber');await moveTo(f,'Blood Pool');
 await f.run('JOURNEY_QUEST_ACCEPT',{questId:id});
 assert.deepEqual(row(f,id).objectives.map(o=>o.completed),[0,0]);
 await f.run('MOVE_AREA',{toArea:'Ritual Chamber'});
 assert.deepEqual(row(f,id).objectives.map(o=>o.completed),[1,0]);
 const first=f.state.journeyQuests.records[id].evidence[0];
 assert.deepEqual(first,{objectiveId:'pass_ritual_chamber',kind:'MOVE_AREA',revision:first.revision,tick:first.tick,locationId:source.questLocation,fromArea:'Blood Pool',toArea:'Ritual Chamber'});
 const beforeReturn=f.state,routeResult=await f.run('MOVE_AREA',{toArea:'Blood Pool'});
 assert.equal(row(f,id).phase,'READY_TO_FILE');assert.deepEqual(row(f,id).objectives.map(o=>o.completed),[1,1]);
 assert.equal(row(f,id).authoredStoryComplete,false);
 const second=f.state.journeyQuests.records[id].evidence[1];
 assert.deepEqual(second,{objectiveId:'reach_blood_pool',kind:'MOVE_AREA',revision:second.revision,tick:second.tick,locationId:source.questLocation,fromArea:'Ritual Chamber',toArea:'Blood Pool'});
 for(const [index,mutate] of [[0,e=>e.fromArea='Ritual Chamber'],[1,e=>e.fromArea='Blood Pool']]){
  const counterfeit=clone(f.state);mutate(counterfeit.journeyQuests.records[id].evidence[index]);
  assert.throws(()=>assertJourneyQuests(counterfeit),/JOURNEY_QUEST_STATE_INVALID/);
 }
 const forgedState=clone(f.state);forgedState.actors.pc_001.areaId='Ritual Chamber';
 const {eventHash,...forgedBody}=clone(routeResult.events[0]);
 forgedBody.payload.changes=changes(beforeReturn,forgedState).filter(p=>!['revision','eventHeadHash'].includes(p.path[0]));
 await assert.rejects(replay(beforeReturn,[await sealEvent(forgedBody)]),/COMBAT_SEMANTIC_REPLAY_DRIFT/);
 assert.equal(f.state.journeyQuests.records[id].evidence.length,2);
  await file(f,id);assert.deepEqual(await replay(f.genesis,f.events),f.state);
 });

  test('Tomb of the Ancient Saint Journey records the post-acceptance mapped route to the Hidden Vault, not shifting hazards',async()=>{
   const world=JSON.parse(await readFile(new URL('../worldpack/New World.json',import.meta.url),'utf8')),source=world.quests['Delve - Tomb of the Ancient Saint'];
   const id='tomb-of-ancient-saint-entry',def=JOURNEY_QUESTS[id];
   assert.ok(def);assert.equal(def.sourceQuest,source.name);assert.deepEqual(def.sourceObjectiveIds,['pass_the_soldiers','walk_the_labyrinth']);
   assert.ok(Object.isFrozen(def.sourceObjectiveIds));for(const objectiveId of def.sourceObjectiveIds)assert.ok(source.objectives[objectiveId]);
   assert.equal(def.scope,'preparation');assert.equal(def.location,source.questLocation);
   assert.deepEqual(def.objectives.map(o=>o.id),['pass_the_soldiers','labyrinth_return_to_entrance','reach_hidden_vault']);
   assert.deepEqual(def.objectives.map(o=>[o.type,o.fromArea,o.toArea]),[
    ['area-route','Entrance Hall','Trial Chamber'],
    ['area-route','Trial Chamber','Entrance Hall'],
    ['area-route','Entrance Hall','Hidden Vault']
   ]);
   const f=await setup();await f.run('JOURNEY_QUESTS_ENABLE');await f.run('WORLD_EXPEDITION_ENABLE');
   await travelWorldTo(f,source.questLocation);
   assert.equal(f.state.actors.pc_001.areaId,'Entrance Hall');
   await moveTo(f,'Trial Chamber');await moveTo(f,'Entrance Hall');
   await f.run('JOURNEY_QUEST_ACCEPT',{questId:id});
   assert.deepEqual(row(f,id).objectives.map(objective=>objective.completed),[0,0,0]);
   const beforeRoute=f.state,route=await f.run('MOVE_AREA',{toArea:'Trial Chamber'});
   assert.equal(row(f,id).phase,'ACTIVE');assert.deepEqual(row(f,id).objectives.map(objective=>objective.completed),[1,0,0]);
   await f.run('MOVE_AREA',{toArea:'Entrance Hall'});
   assert.deepEqual(row(f,id).objectives.map(objective=>objective.completed),[1,1,0]);
   await f.run('MOVE_AREA',{toArea:'Hidden Vault'});
   assert.equal(row(f,id).phase,'READY_TO_FILE');assert.deepEqual(row(f,id).objectives.map(objective=>objective.completed),[1,1,1]);
   assert.equal(row(f,id).authoredStoryComplete,false);
   const evidence=f.state.journeyQuests.records[id].evidence[0];
   assert.deepEqual(evidence,{objectiveId:'pass_the_soldiers',kind:'MOVE_AREA',revision:evidence.revision,tick:evidence.tick,locationId:source.questLocation,fromArea:'Entrance Hall',toArea:'Trial Chamber'});
   const evidenceRows=f.state.journeyQuests.records[id].evidence;
   assert.deepEqual(evidenceRows.slice(1).map(e=>[e.objectiveId,e.fromArea,e.toArea]),[
    ['labyrinth_return_to_entrance','Trial Chamber','Entrance Hall'],
    ['reach_hidden_vault','Entrance Hall','Hidden Vault']
   ]);
   for(const [index,mutate] of [[0,e=>e.fromArea='Trial Chamber'],[1,e=>e.toArea='Hidden Vault'],[2,e=>e.fromArea='Trial Chamber']]){
    const counterfeit=clone(f.state);mutate(counterfeit.journeyQuests.records[id].evidence[index]);
    assert.throws(()=>assertJourneyQuests(counterfeit),/JOURNEY_QUEST_STATE_INVALID/);
   }
  const forgedState=clone(f.state);forgedState.actors.pc_001.areaId='Entrance Hall';
  const {eventHash,...forgedBody}=clone(route.events[0]);
  forgedBody.payload.changes=changes(beforeRoute,forgedState).filter(p=>!['revision','eventHeadHash'].includes(p.path[0]));
   await assert.rejects(replay(beforeRoute,[await sealEvent(forgedBody)]),/JOURNEY_QUEST_STATE_INVALID|COMBAT_SEMANTIC_REPLAY_DRIFT/);
   await file(f,id);assert.deepEqual(await replay(f.genesis,f.events),f.state);
  });

  test('Sealed Heavens Anchor Repair Journey records only the post-acceptance mapped route to the anchor shrine',async()=>{
   const world=JSON.parse(await readFile(new URL('../worldpack/New World.json',import.meta.url),'utf8')),source=world.quests['The Sealed Heavens - Anchor Repair'];
   const id='sealed-heavens-anchor-repair-route',def=JOURNEY_QUESTS[id];
   assert.ok(def);assert.equal(def.sourceQuest,source.name);assert.deepEqual(def.sourceObjectiveIds,['reach_first_anchor']);
   assert.ok(Object.isFrozen(def.sourceObjectiveIds));assert.ok(source.objectives.reach_first_anchor);
   assert.ok(source.objectives.stabilize_two_anchors);
   assert.equal(def.scope,'preparation');assert.equal(def.location,source.questLocation);
   assert.deepEqual(def.objectives.map(o=>[o.type,o.location,o.fromArea,o.toArea]),[
    ['area-route',source.questLocation,'Cloud Monastery','Meditation Peak'],
    ['area-route',source.questLocation,'Meditation Peak','Spirit Vein Shrine']
   ]);
   assert.match(def.objectives[1].label,/route only.*data transfer.*stabilization/i);
   const f=await setup();await f.run('JOURNEY_QUESTS_ENABLE');await f.run('WORLD_EXPEDITION_ENABLE');
   await travelWorldTo(f,source.questLocation);
   assert.equal(f.state.actors.pc_001.areaId,'Cloud Monastery');
   await moveTo(f,'Spirit Vein Shrine');await moveTo(f,'Cloud Monastery');
   await f.run('JOURNEY_QUEST_ACCEPT',{questId:id});
   assert.deepEqual(row(f,id).objectives.map(o=>o.completed),[0,0]);
   const beforeRoute=f.state,first=await f.run('MOVE_AREA',{toArea:'Meditation Peak'});
   assert.equal(row(f,id).phase,'ACTIVE');assert.deepEqual(row(f,id).objectives.map(o=>o.completed),[1,0]);
   const firstEvidence=f.state.journeyQuests.records[id].evidence[0];
   assert.deepEqual(firstEvidence,{objectiveId:'reach_meditation_peak',kind:'MOVE_AREA',revision:firstEvidence.revision,tick:firstEvidence.tick,locationId:source.questLocation,fromArea:'Cloud Monastery',toArea:'Meditation Peak'});
   const second=await f.run('MOVE_AREA',{toArea:'Spirit Vein Shrine'});
   assert.equal(row(f,id).phase,'READY_TO_FILE');assert.deepEqual(row(f,id).objectives.map(o=>o.completed),[1,1]);
   assert.equal(row(f,id).authoredStoryComplete,false);
   const secondEvidence=f.state.journeyQuests.records[id].evidence[1];
   assert.deepEqual(secondEvidence,{objectiveId:'reach_anchor_shrine',kind:'MOVE_AREA',revision:secondEvidence.revision,tick:secondEvidence.tick,locationId:source.questLocation,fromArea:'Meditation Peak',toArea:'Spirit Vein Shrine'});
   for(const [index,mutate] of [[0,e=>e.fromArea='Meditation Peak'],[1,e=>e.toArea='Cloud Monastery']]){
    const counterfeit=clone(f.state);mutate(counterfeit.journeyQuests.records[id].evidence[index]);
    assert.throws(()=>assertJourneyQuests(counterfeit),/JOURNEY_QUEST_STATE_INVALID/);
   }
   const forgedState=clone(f.state);forgedState.actors.pc_001.areaId='Cloud Monastery';
   const {eventHash,...forgedBody}=clone(first.events[0]);
   forgedBody.payload.changes=changes(beforeRoute,forgedState).filter(p=>!['revision','eventHeadHash'].includes(p.path[0]));
   await assert.rejects(replay(beforeRoute,[await sealEvent(forgedBody)]),/JOURNEY_QUEST_STATE_INVALID|COMBAT_SEMANTIC_REPLAY_DRIFT/);
  await file(f,id);assert.deepEqual(await replay(f.genesis,f.events),f.state);
 });

  test('Auction Heist Journey records only a post-acceptance living departure from the mapped city',async()=>{
   const source=JSON.parse(await readFile(new URL('../worldpack/New World.json',import.meta.url),'utf8'));
   const quest=source.quests['The Auction Heist - Escape the City'],id='auction-heist-city-exit',definition=JOURNEY_QUESTS[id];
   assert.ok(definition);assert.equal(definition.sourceQuest,quest.name);assert.deepEqual(definition.sourceObjectiveIds,['escape_the_city']);
   assert.ok(Object.isFrozen(definition.sourceObjectiveIds));assert.ok(quest.objectives.escape_the_city);assert.ok(quest.objectives.take_the_lotus);
   assert.equal(definition.scope,'preparation');assert.equal(definition.location,quest.questLocation);
   assert.deepEqual(definition.objectives.map(o=>[o.id,o.type,o.location,o.fromLocation]),[
    ['leave_the_city_alive','world-arrival','Jade Throne City',quest.questLocation]
   ]);
   assert.match(definition.objectives[0].label,/no lotus theft.*sealed-gate deadline/i);
   const f=await setup();await f.run('JOURNEY_QUESTS_ENABLE');await f.run('WORLD_EXPEDITION_ENABLE');
   await travelWorldTo(f,quest.questLocation);
   assert.equal(f.state.actors.pc_001.areaId,'Main Bazaar');
   await travelWorldTo(f,'Jade Throne City');await travelWorldTo(f,quest.questLocation);
   await f.run('JOURNEY_QUEST_ACCEPT',{questId:id});
   assert.equal(row(f,id).phase,'ACTIVE');assert.equal(row(f,id).objectives[0].completed,0);
   const beforeExit=f.state,exit=await f.run('WORLD_EXPEDITION_TRAVEL',{toLocation:'Jade Throne City'});
   assert.equal(f.state.actors.pc_001.alive,true);assert.equal(f.state.actors.pc_001.locationId,'Jade Throne City');
   assert.equal(row(f,id).phase,'READY_TO_FILE');assert.equal(row(f,id).authoredStoryComplete,false);
   const evidence=f.state.journeyQuests.records[id].evidence[0];
   assert.equal(evidence.objectiveId,'leave_the_city_alive');assert.equal(evidence.kind,'WORLD_EXPEDITION_TRAVEL');
   assert.equal(evidence.locationId,'Jade Throne City');assert.equal(evidence.fromLocationId,quest.questLocation);
   assert.equal(evidence.visitCount,f.state.worldExploration.visited['Jade Throne City'].visits);
   for(const mutate of [e=>e.locationId='Heavenly Market City',e=>e.fromLocationId='Spice Quarter',e=>e.visitCount=Number.MAX_SAFE_INTEGER]){
    const counterfeit=clone(f.state);mutate(counterfeit.journeyQuests.records[id].evidence[0]);
    assert.throws(()=>assertJourneyQuests(counterfeit),/JOURNEY_QUEST_STATE_INVALID/);
   }
   const forgedState=clone(f.state);forgedState.actors.pc_001.locationId=quest.questLocation;
   const {eventHash,...forgedBody}=clone(exit.events[0]);
   forgedBody.payload.changes=changes(beforeExit,forgedState).filter(p=>!['revision','eventHeadHash'].includes(p.path[0]));
   await assert.rejects(replay(beforeExit,[await sealEvent(forgedBody)]),/JOURNEY_QUEST_STATE_INVALID|WORLD_EXPEDITION_STATE_INVALID|WORLD_EXPEDITION_SEMANTIC_REPLAY_DRIFT|COMBAT_SEMANTIC_REPLAY_DRIFT/);
   await file(f,id);assert.deepEqual(await replay(f.genesis,f.events),f.state);
  });

   test('Demonic Base Escape Journey records the post-acceptance route and alive departure through the Surface Exit',async()=>{
   const world=JSON.parse(await readFile(new URL('../worldpack/New World.json',import.meta.url),'utf8')),source=world.quests['Demonic Base Escape - Tunnel Breakout'];
   const id='demonic-base-escape-route',def=JOURNEY_QUESTS[id];
   assert.ok(def);assert.equal(def.sourceQuest,source.name);assert.deepEqual(def.sourceObjectiveIds,['flee_the_tunnels','leave_by_last_exit']);
   assert.ok(Object.isFrozen(def.sourceObjectiveIds));for(const objectiveId of def.sourceObjectiveIds)assert.ok(source.objectives[objectiveId]);
   assert.equal(def.scope,'preparation');assert.equal(def.location,source.questLocation);
   assert.deepEqual(def.objectives.map(o=>o.id),['take_upper_passage','reach_surface_exit','escape_surface_alive']);
   assert.deepEqual(def.objectives.map(o=>[o.type,o.location,o.fromArea,o.toArea]),[
    ['area-route',source.questLocation,'Junction Chamber','Upper Passage'],
    ['area-route',source.questLocation,'Upper Passage','Surface Exit'],
    ['world-arrival','Marrowdeep',undefined,undefined]
   ]);
   assert.equal(def.objectives[2].fromLocation,source.questLocation);
   assert.ok(source.objectives.leave_by_last_exit);
   const f=await setup({story:'Broken Out of Bloodhollow'});await f.run('JOURNEY_QUESTS_ENABLE');await f.run('WORLD_EXPEDITION_ENABLE');
   assert.equal(f.state.actors.pc_001.locationId,source.questLocation);assert.equal(f.state.actors.pc_001.areaId,'Junction Chamber');
   await moveTo(f,'Surface Exit');await moveTo(f,'Junction Chamber');
   await f.run('JOURNEY_QUEST_ACCEPT',{questId:id});
   assert.deepEqual(row(f,id).objectives.map(o=>o.completed),[0,0,0]);
   await deny(f.state,'WORLD_EXPEDITION_TRAVEL',{toLocation:'Marrowdeep'},'WORLD_EXPEDITION_DEPARTURE_AREA_REQUIRED');
   await f.run('MOVE_AREA',{toArea:'Upper Passage'});
   assert.deepEqual(row(f,id).objectives.map(o=>o.completed),[1,0,0]);
   const first=f.state.journeyQuests.records[id].evidence[0];
   assert.deepEqual(first,{objectiveId:'take_upper_passage',kind:'MOVE_AREA',revision:first.revision,tick:first.tick,locationId:source.questLocation,fromArea:'Junction Chamber',toArea:'Upper Passage'});
   const beforeExit=f.state,exit=await f.run('MOVE_AREA',{toArea:'Surface Exit'});
   assert.equal(row(f,id).phase,'ACTIVE');assert.deepEqual(row(f,id).objectives.map(o=>o.completed),[1,1,0]);
   assert.equal(row(f,id).authoredStoryComplete,false);
   const second=f.state.journeyQuests.records[id].evidence[1];
   assert.deepEqual(second,{objectiveId:'reach_surface_exit',kind:'MOVE_AREA',revision:second.revision,tick:second.tick,locationId:source.questLocation,fromArea:'Upper Passage',toArea:'Surface Exit'});
   const afterExit=clone(f.state);
   assert.equal(f.state.actors.pc_001.alive,true);assert.equal(f.state.actors.pc_001.areaId,'Surface Exit');
   await travelWorldTo(f,'Marrowdeep');
   assert.equal(f.state.actors.pc_001.alive,true);assert.equal(f.state.actors.pc_001.locationId,'Marrowdeep');
   assert.equal(row(f,id).phase,'READY_TO_FILE');assert.deepEqual(row(f,id).objectives.map(o=>o.completed),[1,1,1]);
   assert.equal(row(f,id).authoredStoryComplete,false);
   const third=f.state.journeyQuests.records[id].evidence[2];
   assert.deepEqual(third,{objectiveId:'escape_surface_alive',kind:'WORLD_EXPEDITION_TRAVEL',revision:third.revision,tick:third.tick,locationId:'Marrowdeep',fromLocationId:source.questLocation,visitCount:1});
   for(const [index,mutate] of [[0,e=>e.fromArea='Deep Passage'],[1,e=>e.toArea='Upper Passage'],[2,e=>e.fromLocationId='Pattern Plains']]){
    const counterfeit=clone(f.state);mutate(counterfeit.journeyQuests.records[id].evidence[index]);
    assert.throws(()=>assertJourneyQuests(counterfeit),/JOURNEY_QUEST_STATE_INVALID/);
   }
   const forgedState=clone(afterExit);forgedState.actors.pc_001.areaId='Upper Passage';
   const {eventHash,...forgedBody}=clone(exit.events[0]);
   forgedBody.payload.changes=changes(beforeExit,forgedState).filter(p=>!['revision','eventHeadHash'].includes(p.path[0]));
   await assert.rejects(replay(beforeExit,[await sealEvent(forgedBody)]),/COMBAT_SEMANTIC_REPLAY_DRIFT/);
  await file(f,id);assert.deepEqual(await replay(f.genesis,f.events),f.state);
 });

 test('Godshollow Gambit Journey records a post-acceptance same-realm arrival and Convergence Hall entry',async()=>{
 const world=JSON.parse(await readFile(new URL('../worldpack/New World.json',import.meta.url),'utf8')),source=world.quests['The Sealed Heavens - Godshollow Gambit'];
 const id='godshollow-gambit-route',def=JOURNEY_QUESTS[id];
 assert.ok(def);assert.equal(def.sourceQuest,source.name);assert.deepEqual(def.sourceObjectiveIds,['reach_the_hall']);
 assert.ok(Object.isFrozen(def.sourceObjectiveIds));assert.ok(source.objectives[def.sourceObjectiveIds[0]]);
 assert.equal(def.scope,'preparation');assert.equal(def.location,world.npcs[source.questSource].currentLocation);
 assert.deepEqual(def.objectives.map(o=>o.id),['reach_godshollow','enter_convergence_hall']);
 assert.equal(def.objectives[0].type,'world-arrival');assert.equal(def.objectives[0].location,'Godshollow Core');
 assert.equal(def.objectives[1].type,'area-route');assert.equal(def.objectives[1].fromArea,'Silence Antechamber');
 assert.equal(def.objectives[1].toArea,'Convergence Hall');assert.ok(source.objectives.hear_the_pantheon);
 const f=await setup({story:'The Whispering Pact'});await f.run('JOURNEY_QUESTS_ENABLE');await f.run('WORLD_EXPEDITION_ENABLE');
 assert.equal(f.state.actors.pc_001.locationId,'Godshollow Core');assert.equal(f.state.actors.pc_001.areaId,'Convergence Hall');
 await travelWorldTo(f,'The Convergence');await travelWorldTo(f,'Godshollow Core');
 assert.equal(f.state.actors.pc_001.areaId,'Silence Antechamber');
 await moveTo(f,'Convergence Hall');
 await travelWorldTo(f,"Jade Emperor's Garden");
 await f.run('JOURNEY_QUEST_ACCEPT',{questId:id});
 assert.deepEqual(row(f,id).objectives.map(o=>o.completed),[0,0]);
 await travelWorldTo(f,'Godshollow Core');
 assert.equal(f.state.actors.pc_001.areaId,'Silence Antechamber');
 assert.deepEqual(row(f,id).objectives.map(o=>o.completed),[1,0]);
 const arrival=f.state.journeyQuests.records[id].evidence[0];
 assert.equal(arrival.kind,'WORLD_EXPEDITION_TRAVEL');assert.equal(arrival.locationId,'Godshollow Core');
 assert.equal(arrival.fromLocationId,f.state.worldExploration.lastTrip.from);
 for(const mutate of [e=>e.locationId='The Convergence',e=>e.fromLocationId='Godshollow Core',e=>e.fromLocationId='Unmapped Origin',e=>e.visitCount=Number.MAX_SAFE_INTEGER]){
  const counterfeit=clone(f.state);mutate(counterfeit.journeyQuests.records[id].evidence[0]);
  assert.throws(()=>assertJourneyQuests(counterfeit),/JOURNEY_QUEST_STATE_INVALID/);
 }
 const beforeRoute=f.state,routeResult=await f.run('MOVE_AREA',{toArea:'Convergence Hall'});
 assert.equal(row(f,id).phase,'READY_TO_FILE');assert.deepEqual(row(f,id).objectives.map(o=>o.completed),[1,1]);
 assert.equal(row(f,id).authoredStoryComplete,false);
 const route=f.state.journeyQuests.records[id].evidence[1];
 assert.deepEqual(route,{objectiveId:'enter_convergence_hall',kind:'MOVE_AREA',revision:route.revision,tick:route.tick,locationId:'Godshollow Core',fromArea:'Silence Antechamber',toArea:'Convergence Hall'});
 const counterfeitRoute=clone(f.state);counterfeitRoute.journeyQuests.records[id].evidence[1].toArea='Covenant Stones';
 assert.throws(()=>assertJourneyQuests(counterfeitRoute),/JOURNEY_QUEST_STATE_INVALID/);
 const forgedState=clone(f.state);forgedState.actors.pc_001.areaId='Covenant Stones';
 const {eventHash,...forgedBody}=clone(routeResult.events[0]);
 forgedBody.payload.changes=changes(beforeRoute,forgedState).filter(p=>!['revision','eventHeadHash'].includes(p.path[0]));
 await assert.rejects(replay(beforeRoute,[await sealEvent(forgedBody)]),/COMBAT_SEMANTIC_REPLAY_DRIFT/);
 await file(f,id);assert.deepEqual(await replay(f.genesis,f.events),f.state);
});

test('JQ-02 opt-in and strict authority gates preserve old campaigns and caller payloads',async()=>{
 const f=await setup();await f.run('WAIT',{ticks:3});assert.equal(f.state.journeyQuests,undefined);assert.deepEqual(journeyQuestView(f.state),[]);
 await deny(f.state,'JOURNEY_QUEST_ACCEPT',{questId:'brewing-preparation'},'JOURNEY_QUESTS_NOT_ENABLED');
 await deny(f.state,'JOURNEY_QUESTS_ENABLE',{},'GM_SCHEMA_FORBIDDEN',{origin:'gm-reviewed',gmSchema:2});
 await deny(f.state,'JOURNEY_QUESTS_ENABLE',{},'GM_SCHEMA_FORBIDDEN',{origin:'gm-reviewed',gmSchema:3});
 assert.throws(()=>previewJourneyQuest(f.state,cmd(f.state,'JOURNEY_QUESTS_ENABLE',{}, {origin:'gm-reviewed',gmSchema:3})),/JOURNEY_QUEST_PLAYER_REQUIRED/);
 const command=cmd(f.state,'JOURNEY_QUESTS_ENABLE'),gate=previewJourneyQuest(f.state,command),before=canonical(f.state);
 assert.throws(()=>applyJourneyQuest(f.state,command,{...gate,revision:gate.revision+1}),/JOURNEY_QUEST_GATE_INVALID/);assert.equal(canonical(f.state),before);
 await enable(f);await deny(f.state,'JOURNEY_QUESTS_ENABLE',{},'JOURNEY_QUESTS_ALREADY_ENABLED');
 await deny(f.state,'JOURNEY_QUEST_ACCEPT',{questId:'farming-preparation'},'JOURNEY_QUEST_LOCATION_REQUIRED');
 await deny(f.state,'JOURNEY_QUEST_ACCEPT',{questId:'brewing-preparation',reward:100},'JOURNEY_QUEST_PAYLOAD_INVALID');
 await deny(f.state,'JOURNEY_QUEST_ACCEPT',{questId:'__proto__'},'JOURNEY_QUEST_PAYLOAD_INVALID');
 await f.run('JOURNEY_QUEST_ACCEPT',{questId:'brewing-preparation'});await deny(f.state,'JOURNEY_QUEST_CLAIM',{questId:'brewing-preparation'},'JOURNEY_QUEST_OBJECTIVES_REQUIRED');
});

test('JQ-03 brewing requires ordered future evidence and filing never completes the authored ferment',async()=>{
 const f=await setup({skills:['Spirit Brewing']});await f.run('SOURCE_TRAIN_GENERALIZED',{name:'Spirit Brewing'});await enable(f);await f.run('JOURNEY_QUEST_ACCEPT',{questId:'brewing-preparation'}, {origin:'gm-reviewed',gmSchema:3});
 await f.run('SOURCE_TRAIN_GENERALIZED',{name:'Spirit Brewing'});assert.equal(f.state.journeyQuests.records['brewing-preparation'].evidence.length,0);
 await atNPC(f,'Brew Sister Yoon');await moveTo(f,'Brew House');await f.run('EXPEDITION_SURVEY');
 for(let i=0;i<2;i++)await f.run('SOURCE_TRAIN_GENERALIZED',{name:'Spirit Brewing'});
 assert.equal(row(f,'brewing-preparation').phase,'READY_TO_FILE');assert.equal(row(f,'brewing-preparation').authoredStoryComplete,false);
 await file(f,'brewing-preparation');assert.equal(f.state.narrativeAdjudication,undefined);assert.equal(f.state.ambientEvents,undefined);
 await deny(f.state,'JOURNEY_QUEST_CLAIM',{questId:'brewing-preparation'},'JOURNEY_QUEST_ALREADY_CLAIMED');assert.deepEqual(await replay(f.genesis,f.events),f.state);
});

test('JQ-41 Spirit Brewing preparation receipts do not stand in for the ferment objectives',async()=>{
 const world=JSON.parse(await readFile(new URL('../worldpack/New World.json',import.meta.url),'utf8'));
 const source=world.quests['Spirit Brewing - The First Ferment'];
 const preparation=JOURNEY_QUESTS['brewing-preparation'];
 const ferment=JOURNEY_QUESTS['brewing-first-ferment'];
 assert.deepEqual(Object.keys(source.objectives),['prepare_the_jar','finish_the_ferment']);
 assert.match(source.objectives.prepare_the_jar.text,/choose grain.*prepare the jar/i);
 assert.match(source.objectives.finish_the_ferment.text,/three days.*bottle.*present/i);
 assert.equal(preparation.sourceObjectiveIds,undefined);
 assert.deepEqual(preparation.objectives.map(objective=>objective.type),['contact','survey','training']);
 assert.deepEqual(ferment.sourceObjectiveIds,['prepare_the_jar','finish_the_ferment']);
 assert.deepEqual(ferment.objectives.map(objective=>objective.type),['first-ferment-preparation','first-ferment-presentation']);
});

test('JQ-40 First Blade preparation receipts do not map ore-gathering or forging objectives',async()=>{
 const world=JSON.parse(await readFile(new URL('../worldpack/New World.json',import.meta.url),'utf8'));
 const definition=JOURNEY_QUESTS['forge-preparation'];
 assert.ok(definition);
 const source=world.quests[definition.sourceQuest];
 assert.equal(source.name,'Crafting - The First Blade');
 assert.deepEqual(Object.keys(source.objectives),['gather_star_iron','forge_your_blade']);
 assert.match(source.objectives.gather_star_iron.text,/Star Iron Ore.*safe shaft/);
 assert.match(source.objectives.forge_your_blade.text,/anvil.*forge.*qi-marked weapon/i);
 assert.equal(source.completionCondition.type,'story');
 assert.equal(definition.sourceObjectiveIds,undefined);
 assert.deepEqual(definition.objectives.map(objective=>objective.id),['teacher','forge','practice']);
 assert.deepEqual(definition.objectives.map(objective=>objective.type),['contact','survey','training']);
});

test('JQ-04 farming and forge preparation use actual NPC meetings, area surveys and skill practice',async()=>{
 for(const [story,skill,id,npc,area,kind] of [
  ['The Corrupted Harvest','Spirit Farming','farming-preparation','Grain Master Bo-Ri','Main Field','SOURCE_TRAIN_GENERALIZED'],
  ['The Flame Said Your Name','Blacksmithing','forge-preparation','Forge Master Yun','Main Forge','SOURCE_TRAIN_EXTENDED']]){
  const f=await setup({story,skills:[skill]});await enable(f);await f.run('JOURNEY_QUEST_ACCEPT',{questId:id});await atNPC(f,npc);await moveTo(f,area);await f.run('EXPEDITION_SURVEY');
  await f.run(kind,{name:skill});await f.run(kind,{name:skill});assert.equal(row(f,id).phase,'READY_TO_FILE');await file(f,id);assert.equal(row(f,id).authoredStoryComplete,false);assert.deepEqual(await replay(f.genesis,f.events),f.state);
 }
});

test('JQ-05 alchemy chapter accepts at the Tower and keeps the practice recipe separate',async()=>{
 const source=JSON.parse(await readFile(new URL('../worldpack/New World.json',import.meta.url),'utf8')).quests["The Master Alchemist's Trial"];
 const def=JOURNEY_QUESTS['alchemy-tower-trial'];assert.equal(def.scope,'verified-chapter');assert.equal(def.location,'Celestial Pill Tower');
 assert.equal(JOURNEY_QUESTS['alchemy-apprenticeship'].scope,'preparation');assert.equal(JOURNEY_QUESTS['alchemy-apprenticeship'].location,'Amber Brew Village');
 assert.deepEqual(def.objectives.map(o=>o.id),Object.keys(source.objectives));
 assert.deepEqual(def.objectives.map(o=>o.type),['alchemy-trial-preparation','alchemy-trial-refinement']);
 const f=await setup({skills:['Alchemy']});await enable(f);
 await deny(f.state,'JOURNEY_QUEST_ACCEPT',{questId:'alchemy-tower-trial'},'JOURNEY_QUEST_LOCATION_REQUIRED');
 assert.equal(f.state.productionEconomy,undefined);assert.equal(row(f,'alchemy-tower-trial').phase,'AVAILABLE');
});

test('Tournament Champion Road records only post-acceptance contact and arena preparation, not a championship win',async()=>{
  const source=JSON.parse(await readFile(new URL('../worldpack/New World.json',import.meta.url),'utf8')).quests['Tournament Champion Road'];
  const def=JOURNEY_QUESTS['tournament-champion-preparation'];
 assert.ok(def);assert.equal(def.sourceQuest,source.name);assert.equal(def.scope,'preparation');
 assert.equal(def.location,'Heavenly Tournament Grounds');
 assert.deepEqual(Object.keys(source.objectives),['prepare_ryu','win_the_championship']);
 assert.deepEqual(def.objectives.map(o=>o.id),['meet_ryu','survey_arena']);
 assert.equal(def.objectives.some(o=>o.id==='win_the_championship'),false);
 const f=await setup();await f.run('WORLD_EXPEDITION_ENABLE');await f.run('EXPEDITION_ENABLE');
 await travelWorldTo(f,'Heavenly Tournament Grounds');await atNPC(f,'Arena Champion Ryu');await moveTo(f,'Grand Arena');
 await f.run('JOURNEY_QUESTS_ENABLE');await f.run('JOURNEY_QUEST_ACCEPT',{questId:def.id});
 assert.equal(f.state.journeyQuests.records[def.id].evidence.length,0);
 await atNPC(f,'Arena Champion Ryu');assert.equal(row(f,def.id).phase,'ACTIVE');
 await moveTo(f,'Grand Arena');await f.run('EXPEDITION_SURVEY');
 assert.equal(row(f,def.id).phase,'READY_TO_FILE');assert.equal(row(f,def.id).authoredStoryComplete,false);
  await file(f,def.id);assert.equal(f.state.questResolution,undefined);assert.deepEqual(await replay(f.genesis,f.events),f.state);
 });

test('Drinking Challenge preparation records a fresh opponent contact without claiming a drinking round',async()=>{
 const source=JSON.parse(await readFile(new URL('../worldpack/New World.json',import.meta.url),'utf8')).quests['The Drinking Challenge'];
 const def=JOURNEY_QUESTS['drinking-challenge-preparation'];
 assert.ok(def);assert.equal(def.sourceQuest,source.name);assert.equal(def.scope,'preparation');
 assert.equal(def.location,'Cloud Recess Tavern');
 assert.deepEqual(Object.keys(source.objectives),['beat_the_first_two','face_ho_soo_jin']);
 assert.deepEqual(def.objectives.map(o=>o.id),['meet_opponent']);
 assert.equal(def.sourceObjectiveIds,undefined);
 const f=await setup({story:'Last Meal for the Dying'});
 await f.run('JOURNEY_QUESTS_ENABLE');await f.run('WORLD_EXPEDITION_ENABLE');await f.run('NPC_NETWORK_ENABLE');
 assert.equal(f.state.actors.pc_001.locationId,'Cloud Recess Tavern');
 await f.run('MEET_NPC',{name:'Ho Soo-Jin'});
 await f.run('JOURNEY_QUEST_ACCEPT',{questId:def.id});
 assert.equal(f.state.journeyQuests.records[def.id].evidence.length,0);
 await f.run('MEET_NPC',{name:'Ho Soo-Jin'});
 assert.equal(row(f,def.id).phase,'READY_TO_FILE');
 assert.equal(row(f,def.id).authoredStoryComplete,false);
 await file(f,def.id);
 assert.equal(f.state.questResolution,undefined);
 assert.deepEqual(await replay(f.genesis,f.events),f.state);
});

test('Manor competition preparation records fresh household contacts without claiming contest entry or outcome',async()=>{
 const source=JSON.parse(await readFile(new URL('../worldpack/New World.json',import.meta.url),'utf8')).quests['Manor Inheritance Competition'];
 const def=JOURNEY_QUESTS['manor-inheritance-preparation'];
 assert.ok(def);assert.equal(def.sourceQuest,source.name);assert.equal(def.scope,'preparation');
 assert.equal(def.location,'Jade Ancestor Manor');
 assert.deepEqual(Object.keys(source.objectives),['enter_the_contest','outlast_the_rivals']);
 assert.deepEqual(def.objectives.map(o=>o.id),['meet_patriarch','meet_elder_sister']);
 assert.equal(def.sourceObjectiveIds,undefined);
 const f=await setup({story:'Jade Ancestor Manor'});await f.run('JOURNEY_QUESTS_ENABLE');
 assert.equal(f.state.actors.pc_001.locationId,'Jade Ancestor Manor');
 await atNPC(f,'Manor Patriarch Jin-Wei');
 await f.run('JOURNEY_QUEST_ACCEPT',{questId:def.id});
 assert.equal(f.state.journeyQuests.records[def.id].evidence.length,0);
 await atNPC(f,'Manor Patriarch Jin-Wei');
 await atNPC(f,'Manor Elder Sister Jin-Ara');
 assert.equal(row(f,def.id).phase,'READY_TO_FILE');
 assert.equal(row(f,def.id).authoredStoryComplete,false);
 await file(f,def.id);
 assert.equal(f.state.questResolution,undefined);
 assert.deepEqual(await replay(f.genesis,f.events),f.state);
});

test('River warning preparation records captain contact and a public spring-bank survey without claiming an anomaly',async()=>{
 const source=JSON.parse(await readFile(new URL('../worldpack/New World.json',import.meta.url),'utf8')).quests["The River's Warning"];
 const def=JOURNEY_QUESTS['rivers-warning-preparation'];
 assert.ok(def);assert.equal(def.sourceQuest,source.name);assert.equal(def.scope,'preparation');
 assert.equal(def.location,'Amber Brew Village');
 assert.deepEqual(Object.keys(source.objectives),['search_the_channel','decide_what_to_do']);
 assert.deepEqual(def.objectives.map(o=>o.id),['meet_ferry_captain','survey_spring_path']);
 assert.equal(def.sourceObjectiveIds,undefined);
 const f=await setup({story:'Fish and Fire'});
 await f.run('JOURNEY_QUESTS_ENABLE');await f.run('WORLD_EXPEDITION_ENABLE');await f.run('NPC_NETWORK_ENABLE');
 assert.equal(f.state.actors.pc_001.locationId,'Amber Brew Village');
 await atNPC(f,'Ferry Captain Yoon');
 await moveTo(f,'Spring Path');await f.run('WORLD_EXPEDITION_SURVEY');
 await moveTo(f,'Market Square');
 await f.run('JOURNEY_QUEST_ACCEPT',{questId:def.id});
 assert.equal(f.state.journeyQuests.records[def.id].evidence.length,0);
 await atNPC(f,'Ferry Captain Yoon');
 assert.equal(row(f,def.id).phase,'ACTIVE');
 await moveTo(f,'Spring Path');await f.run('WAIT',{ticks:4});await f.run('WORLD_EXPEDITION_SURVEY');
 assert.equal(row(f,def.id).phase,'READY_TO_FILE');
 assert.equal(row(f,def.id).authoredStoryComplete,false);
 await file(f,def.id);
 assert.equal(f.state.questResolution,undefined);
 assert.deepEqual(await replay(f.genesis,f.events),f.state);
});

test('Rune That Remembers preparation records Chen contact, tower survey and unsupervised Rune Carving practice only',async()=>{
 const source=JSON.parse(await readFile(new URL('../worldpack/New World.json',import.meta.url),'utf8')).quests['Crafting - The Rune That Remembers'];
 const def=JOURNEY_QUESTS['rune-carving-preparation'];
 assert.ok(def);assert.equal(def.sourceQuest,source.name);assert.equal(def.scope,'preparation');
 assert.equal(def.location,'Starlight Tower');
 assert.deepEqual(Object.keys(source.objectives),['deliver_components','inscribe_the_ward']);
 assert.deepEqual(def.objectives.map(o=>o.id),['meet_chen','survey_observation_deck','practice_rune_carving']);
 assert.equal(def.sourceObjectiveIds,undefined);
 const f=await setup({story:"The Saint-Slayer's Bounty",skills:['Rune Carving']});
 await f.run('WORLD_EXPEDITION_ENABLE');await f.run('NPC_NETWORK_ENABLE');
 await travelWorldTo(f,'Starlight Tower');await f.run('JOURNEY_QUESTS_ENABLE');
 assert.equal(f.state.actors.pc_001.locationId,'Starlight Tower');
 await atNPC(f,'Formation Elder Chen');
 await f.run('JOURNEY_QUEST_ACCEPT',{questId:def.id});
 assert.equal(f.state.journeyQuests.records[def.id].evidence.length,0);
 await atNPC(f,'Formation Elder Chen');
 assert.equal(row(f,def.id).phase,'ACTIVE');
 await moveTo(f,'Observation Deck');await f.run('WORLD_EXPEDITION_SURVEY');
 assert.equal(row(f,def.id).phase,'ACTIVE');
 for(let i=0;i<2;i++)await f.run('SOURCE_TRAIN_GENERALIZED',{name:'Rune Carving'});
 assert.equal(row(f,def.id).phase,'READY_TO_FILE');
 assert.equal(row(f,def.id).authoredStoryComplete,false);
 await file(f,def.id);
 assert.equal(f.state.questResolution,undefined);
 assert.deepEqual(await replay(f.genesis,f.events),f.state);
});

test('Third Shadow preparation records fresh contact with Dam Ho-Yeon without claiming answers or resolving the mystery',async()=>{
 const world=JSON.parse(await readFile(new URL('../worldpack/New World.json',import.meta.url),'utf8')),source=world.quests['The Third Shadow'];
 const def=JOURNEY_QUESTS['third-shadow-preparation'];
 assert.ok(def);assert.equal(def.sourceQuest,source.name);assert.equal(def.scope,'preparation');
 assert.equal(def.location,source.questLocation);
 assert.deepEqual(Object.keys(source.objectives),['ask_about_the_counts','choose_whom_to_tell']);
 assert.deepEqual(def.objectives.map(o=>o.id),['meet_dam_ho_yeon']);
 assert.equal(def.sourceObjectiveIds,undefined);
 assert.equal(world.npcs[source.questSource].currentLocation,source.questLocation);
 const f=await setup({story:'Three Shadows at Dusk'});
 await f.run('JOURNEY_QUESTS_ENABLE');await f.run('WORLD_EXPEDITION_ENABLE');await f.run('NPC_NETWORK_ENABLE');
 assert.equal(f.state.actors.pc_001.locationId,source.questLocation);
 await f.run('MEET_NPC',{name:'Dam Ho-Yeon'});
 await f.run('JOURNEY_QUEST_ACCEPT',{questId:def.id});
 assert.equal(f.state.journeyQuests.records[def.id].evidence.length,0);
 await f.run('MEET_NPC',{name:'Dam Ho-Yeon'});
 assert.equal(row(f,def.id).phase,'READY_TO_FILE');
 assert.equal(row(f,def.id).authoredStoryComplete,false);
 assert.deepEqual(f.state.journeyQuests.records[def.id].evidence.map(e=>e.kind),['MEET_NPC']);
 await file(f,def.id);
 assert.equal(f.state.questResolution,undefined);
 assert.deepEqual(await replay(f.genesis,f.events),f.state);
});

test("Blood God's Harvest preparation records the river-to-monastery route and Bone Mother contact, not the reanimation signal",async()=>{
 const world=JSON.parse(await readFile(new URL('../worldpack/New World.json',import.meta.url),'utf8')),source=world.quests["The Blood God's Harvest"];
 const id='blood-gods-harvest-route',def=JOURNEY_QUESTS[id];
 assert.ok(def);assert.equal(def.sourceQuest,source.name);assert.equal(def.scope,'preparation');
 assert.equal(def.location,source.questLocation);
 assert.deepEqual(Object.keys(source.objectives),['trace_the_signal','settle_the_harvest']);
 assert.deepEqual(def.objectives.map(o=>o.id),['follow_the_river_route','enter_the_heart_monastery','meet_bone_mother']);
 assert.deepEqual(def.objectives.slice(0,2).map(o=>[o.type,o.location,o.fromArea,o.toArea]),[
  ['area-route',source.questLocation,'Bone Marrow River','Transformation Pit'],
  ['area-route',source.questLocation,'Transformation Pit','Heart Monastery'],
 ]);
 assert.equal(def.sourceObjectiveIds,undefined);
 assert.equal(world.npcs['Bone Mother Gwi-Ok'].currentLocation,source.questLocation);
 assert.equal(world.npcs['Bone Mother Gwi-Ok'].currentArea,'Heart Monastery');
 const f=await setup({story:'Broken Out of Bloodhollow'});
 await f.run('JOURNEY_QUESTS_ENABLE');await f.run('WORLD_EXPEDITION_ENABLE');await f.run('NPC_NETWORK_ENABLE');
 await travelWorldTo(f,source.questLocation);
 assert.equal(f.state.actors.pc_001.areaId,'Bone Marrow River');
 await moveTo(f,'Transformation Pit');await moveTo(f,'Heart Monastery');
 await atNPC(f,'Bone Mother Gwi-Ok');
 await moveTo(f,'Bone Marrow River');
 await f.run('JOURNEY_QUEST_ACCEPT',{questId:id});
 assert.equal(f.state.journeyQuests.records[id].evidence.length,0);
 await f.run('MOVE_AREA',{toArea:'Transformation Pit'});
 assert.deepEqual(row(f,id).objectives.map(o=>o.completed),[1,0,0]);
 await f.run('MOVE_AREA',{toArea:'Heart Monastery'});
 assert.deepEqual(row(f,id).objectives.map(o=>o.completed),[1,1,0]);
 await atNPC(f,'Bone Mother Gwi-Ok');
 assert.equal(row(f,id).phase,'READY_TO_FILE');
 assert.equal(row(f,id).authoredStoryComplete,false);
 const evidence=f.state.journeyQuests.records[id].evidence;
 assert.deepEqual(evidence.map(e=>[e.objectiveId,e.kind,e.fromArea??null,e.toArea??null]),[
  ['follow_the_river_route','MOVE_AREA','Bone Marrow River','Transformation Pit'],
  ['enter_the_heart_monastery','MOVE_AREA','Transformation Pit','Heart Monastery'],
  ['meet_bone_mother','MEET_NPC',null,null],
 ]);
 const counterfeit=clone(f.state);counterfeit.journeyQuests.records[id].evidence[0].toArea='Heart Monastery';
 assert.throws(()=>assertJourneyQuests(counterfeit),/JOURNEY_QUEST_STATE_INVALID/);
 await file(f,id);
 assert.equal(f.state.questResolution,undefined);
 assert.deepEqual(await replay(f.genesis,f.events),f.state);
});

test('Farm Under Siege preparation records fresh contact with Grain Mother Yoon, not farmer organization or a raider',async()=>{
 const world=JSON.parse(await readFile(new URL('../worldpack/New World.json',import.meta.url),'utf8')),source=world.quests['Farm Under Siege - Defend the Harvest'];
 const id='farm-under-siege-preparation',def=JOURNEY_QUESTS[id],localNpcs=Object.values(world.npcs).filter(n=>n.currentLocation===source.questLocation);
 assert.ok(def);assert.equal(def.sourceQuest,source.name);assert.equal(def.scope,'preparation');
 assert.equal(def.location,source.questLocation);
 assert.deepEqual(Object.keys(source.objectives),['meet_the_raiders','end_the_siege']);
 assert.deepEqual(def.objectives.map(o=>o.id),['meet_grain_mother']);
 assert.equal(def.objectives[0].type,'contact');assert.equal(def.objectives[0].name,'Grain Mother Yoon');
 assert.equal(def.sourceObjectiveIds,undefined);
 assert.ok(localNpcs.some(n=>n.name==='Grain Mother Yoon'));
 assert.equal(world.npcs[source.questSource],undefined);
 assert.equal(localNpcs.some(n=>/raider|bandit/i.test(`${n.name} ${n.type}`)),false);
 const f=await setup({story:'An Ordinary Morning'});
 await f.run('JOURNEY_QUESTS_ENABLE');await f.run('WORLD_EXPEDITION_ENABLE');await f.run('NPC_NETWORK_ENABLE');
 assert.equal(f.state.actors.pc_001.locationId,source.questLocation);
 await f.run('MEET_NPC',{name:'Grain Mother Yoon'});
 await f.run('JOURNEY_QUEST_ACCEPT',{questId:id});
 assert.equal(f.state.journeyQuests.records[id].evidence.length,0);
 await f.run('MEET_NPC',{name:'Grain Master Ho Taek'});
 assert.equal(f.state.journeyQuests.records[id].evidence.length,0);
 await f.run('MEET_NPC',{name:'Grain Mother Yoon'});
 assert.equal(row(f,id).phase,'READY_TO_FILE');
 assert.equal(row(f,id).authoredStoryComplete,false);
 assert.deepEqual(f.state.journeyQuests.records[id].evidence.map(e=>[e.objectiveId,e.kind]),[['meet_grain_mother','MEET_NPC']]);
 const counterfeit=clone(f.state);counterfeit.journeyQuests.records[id].evidence[0].objectiveId='meet_the_raiders';
 assert.throws(()=>assertJourneyQuests(counterfeit),/JOURNEY_QUEST_STATE_INVALID/);
 await file(f,id);
 assert.equal(f.state.questResolution,undefined);
 assert.deepEqual(await replay(f.genesis,f.events),f.state);
});

test('Qi Parasite preparation records Ho Taek contact and a public depleted-zone survey, not parasite discovery or fate',async()=>{
 const world=JSON.parse(await readFile(new URL('../worldpack/New World.json',import.meta.url),'utf8')),source=world.quests['Spirit Farming - The Qi Parasite'];
 const id='qi-parasite-preparation',def=JOURNEY_QUESTS[id],site=world.locations[source.questLocation];
 assert.ok(def);assert.equal(def.sourceQuest,source.name);assert.equal(def.scope,'preparation');
 assert.equal(def.location,source.questLocation);
 assert.deepEqual(Object.keys(source.objectives),['find_the_parasites','decide_their_fate']);
 assert.deepEqual(def.objectives.map(o=>o.id),['meet_ho_taek','survey_depleted_zone']);
 assert.deepEqual(def.objectives.map(o=>[o.type,o.name??null,o.location??null,o.area??null]),[
  ['contact','Grain Master Ho Taek',null,null],
  ['survey',null,source.questLocation,'Depleted Zone'],
 ]);
 assert.equal(def.sourceObjectiveIds,undefined);
 assert.equal(world.npcs[source.questSource].currentLocation,'Grain Market Town');
 assert.ok(site.areas['Depleted Zone']);
 assert.ok(AREA_PATHS[source.questLocation]['Depleted Zone']);
 const f=await setup({story:'An Ordinary Morning'});
 await f.run('JOURNEY_QUESTS_ENABLE');await f.run('WORLD_EXPEDITION_ENABLE');await f.run('NPC_NETWORK_ENABLE');
 await f.run('MEET_NPC',{name:'Grain Master Ho Taek'});
 await travelWorldTo(f,source.questLocation);await moveTo(f,'Depleted Zone');await f.run('WORLD_EXPEDITION_SURVEY');
 await f.run('JOURNEY_QUEST_ACCEPT',{questId:id});
 assert.equal(f.state.journeyQuests.records[id].evidence.length,0);
 await travelWorldTo(f,'Grain Market Town');await present(f,'Grain Master Ho Taek');await f.run('MEET_NPC',{name:'Grain Master Ho Taek'});
 assert.deepEqual(row(f,id).objectives.map(o=>o.completed),[1,0]);
 await travelWorldTo(f,source.questLocation);await moveTo(f,'Depleted Zone');await f.run('WORLD_EXPEDITION_SURVEY');
 assert.equal(row(f,id).phase,'READY_TO_FILE');
 assert.equal(row(f,id).authoredStoryComplete,false);
 assert.deepEqual(f.state.journeyQuests.records[id].evidence.map(e=>[e.objectiveId,e.kind]),[
  ['meet_ho_taek','MEET_NPC'],['survey_depleted_zone','WORLD_EXPEDITION_SURVEY'],
 ]);
 const counterfeit=clone(f.state);counterfeit.journeyQuests.records[id].evidence[1].objectiveId='find_the_parasites';
 assert.throws(()=>assertJourneyQuests(counterfeit),/JOURNEY_QUEST_STATE_INVALID/);
 await file(f,id);
 assert.equal(f.state.questResolution,undefined);
 assert.deepEqual(await replay(f.genesis,f.events),f.state);
});

test('JQ-06 market and examination chapters are playable through the expedition network',async()=>{
 const f=await setup({skills:['Commerce','Imperial Law','Bureaucracy']});await enable(f);await travelTo(f,'Heavenly Market City');
 await f.run('JOURNEY_QUEST_ACCEPT',{questId:'merchant-fieldwork'});await moveTo(f,'Merchant Row');await f.run('EXPEDITION_SURVEY');
 for(let i=0;i<2;i++)await f.run('SOURCE_TRAIN_GENERALIZED',{name:'Commerce'});await moveTo(f,'Underground Auction');await f.run('EXPEDITION_SURVEY');await file(f,'merchant-fieldwork');
 await travelTo(f,'Jade Throne City');await f.run('JOURNEY_QUEST_ACCEPT',{questId:'imperial-study'});
 for(const name of ['Imperial Law','Bureaucracy'])for(let i=0;i<2;i++)await f.run('SOURCE_TRAIN_GENERALIZED',{name});
 await moveTo(f,'Vermilion Square');await f.run('EXPEDITION_SURVEY');await file(f,'imperial-study');assert.equal(row(f,'imperial-study').authoredStoryComplete,false);assert.deepEqual(await replay(f.genesis,f.events),f.state);
});

test('JQ-07 foundation chapter observes successful breakthrough and ignores failed attempts',async()=>{
 const f=await setup({story:'Reborn in the Gorge',skills:['Qi Circulation'],legacy:true});await f.run('JOURNEY_QUESTS_ENABLE');await f.run('JOURNEY_QUEST_ACCEPT',{questId:'foundation-breakthrough'});
 await f.run('BREAKTHROUGH',{}, {commandId:await winningId(f.state,false)});assert.equal(row(f,'foundation-breakthrough').phase,'ACTIVE');
 await f.run('PURCHASE',{itemId:'spirit_pill',quantity:1});for(let i=0;i<6;i++)await f.run('MEDITATE');
 await f.run('BREAKTHROUGH',{}, {commandId:await winningId(f.state,true)});assert.equal(row(f,'foundation-breakthrough').authoredStoryComplete,true);await file(f,'foundation-breakthrough');assert.deepEqual(await replay(f.genesis,f.events),f.state);
});

test('foundation preparation stays separate; a successful breakthrough maps open_the_meridians',async()=>{
 const source=JSON.parse(await readFile(new URL('../worldpack/New World.json',import.meta.url),'utf8'));
 const sourceQuest=source.quests[FOUNDATION_QUEST],trigger=source.questTriggers[`${FOUNDATION_QUEST}_objective_11`];
 const prep=JOURNEY_QUESTS['foundation-breakthrough-preparation'];
 const outcome=JOURNEY_QUESTS['foundation-breakthrough'];
 assert.ok(prep);assert.equal(prep.scope,'preparation');
 assert.deepEqual(outcome.sourceObjectiveIds,['open_the_meridians']);
 assert.ok(sourceQuest.objectives[outcome.sourceObjectiveIds[0]]);
 assert.equal(sourceQuest.completionCondition.query,'The player has achieved Foundation Establishment.');
 assert.deepEqual(prep.objectives.map(o=>o.id),['prepare_to_break_through']);
 assert.deepEqual(Object.keys(sourceQuest.objectives),['prepare_to_break_through','open_the_meridians']);
 assert.equal(trigger.effects[0].objectiveId,'prepare_to_break_through');
 const f=await setup({story:'Reborn in the Gorge',skills:['Qi Circulation'],legacy:true});
 await f.run('SOURCE_TRACK_QUEST',{questId:FOUNDATION_QUEST});await f.run('CANON_QUEST_ACCEPT',{questId:FOUNDATION_QUEST});
 await f.run('JOURNEY_QUESTS_ENABLE');
 await f.run('JOURNEY_QUEST_ACCEPT',{questId:prep.id});await f.run('JOURNEY_QUEST_ACCEPT',{questId:'foundation-breakthrough'});
 await f.run('BREAKTHROUGH',{}, {commandId:await winningId(f.state,false)});
 assert.equal(canonicalQuestView(f.state).phase,'OPEN_MERIDIANS');
 assert.equal(row(f,prep.id).phase,'READY_TO_FILE');assert.equal(row(f,prep.id).authoredStoryComplete,false);
 assert.equal(row(f,prep.id).objectives[0].id,'prepare_to_break_through');assert.equal(row(f,prep.id).objectives[0].completed,1);
 assert.equal(row(f,'foundation-breakthrough').phase,'ACTIVE');
 await f.run('WAIT',{ticks:1});
 const forged=clone(f.state);forged.journeyQuests.records[prep.id].evidence[0].revision++;
 assert.throws(()=>assertJourneyQuests(forged),/JOURNEY_QUEST_STATE_INVALID/);
 await file(f,prep.id);
 await f.run('PURCHASE',{itemId:'spirit_pill',quantity:1});for(let i=0;i<6;i++)await f.run('MEDITATE');
 await f.run('BREAKTHROUGH',{}, {commandId:await winningId(f.state,true)});
 assert.equal(canonicalQuestView(f.state).phase,'COMPLETED');
 assert.equal(row(f,'foundation-breakthrough').phase,'READY_TO_FILE');
 await file(f,'foundation-breakthrough');assert.deepEqual(await replay(f.genesis,f.events),f.state);
});

test('a first-try success records the preparation trigger without claiming it verifies preparation choices',async()=>{
 const f=await setup({story:'Reborn in the Gorge',skills:['Qi Circulation'],legacy:true});
 await f.run('SOURCE_TRACK_QUEST',{questId:FOUNDATION_QUEST});await f.run('CANON_QUEST_ACCEPT',{questId:FOUNDATION_QUEST});
 await f.run('JOURNEY_QUESTS_ENABLE');await f.run('JOURNEY_QUEST_ACCEPT',{questId:'foundation-breakthrough-preparation'});
 await f.run('JOURNEY_QUEST_ACCEPT',{questId:'foundation-breakthrough'});
 await f.run('BREAKTHROUGH',{}, {commandId:await winningId(f.state,true)});
 assert.equal(row(f,'foundation-breakthrough-preparation').phase,'READY_TO_FILE');
 assert.equal(row(f,'foundation-breakthrough-preparation').authoredStoryComplete,false);
 assert.equal(row(f,'foundation-breakthrough').phase,'READY_TO_FILE');
 assert.equal(row(f,'foundation-breakthrough').authoredStoryComplete,true);
 await file(f,'foundation-breakthrough-preparation');await file(f,'foundation-breakthrough');
 assert.deepEqual(await replay(f.genesis,f.events),f.state);
});

test('foundation preparation requires an unattempted accepted canonical quest and rejects retroactive starts',async()=>{
 const f=await setup({story:'Reborn in the Gorge',skills:['Qi Circulation'],legacy:true});await f.run('JOURNEY_QUESTS_ENABLE');
 await deny(f.state,'JOURNEY_QUEST_ACCEPT',{questId:'foundation-breakthrough-preparation'},'JOURNEY_QUEST_CANON_QUEST_REQUIRED');
 const prior=await setup({story:'Reborn in the Gorge',skills:['Qi Circulation'],legacy:true});
 await prior.run('SOURCE_TRACK_QUEST',{questId:FOUNDATION_QUEST});await prior.run('CANON_QUEST_ACCEPT',{questId:FOUNDATION_QUEST});
 await prior.run('BREAKTHROUGH',{}, {commandId:await winningId(prior.state,false)});await prior.run('JOURNEY_QUESTS_ENABLE');
 await deny(prior.state,'JOURNEY_QUEST_ACCEPT',{questId:'foundation-breakthrough-preparation'},'JOURNEY_QUEST_ALREADY_PASSED');
});

test('JQ-08 academy chapter maps only the accepted Qi Circulation study receipt and keeps lesson completion separate',async()=>{
 const source=JSON.parse(await readFile(new URL('../worldpack/New World.json',import.meta.url),'utf8'));
 const sourceQuest=source.quests['The First Lesson'],definition=JOURNEY_QUESTS['academy-first-lesson'];
 assert.deepEqual(definition.sourceObjectiveIds,['learn_qi_circulation','spar_and_finish']);
 for(const id of definition.sourceObjectiveIds)assert.ok(sourceQuest.objectives[id]);
 assert.equal(definition.objectives[0].id,'learn_qi_circulation');
 assert.equal(definition.objectives[0].type,'lesson-study');
 const f=await setup({story:'White Jade Initiate',skills:['Qi Circulation']});await enable(f);await f.run('JOURNEY_QUEST_ACCEPT',{questId:'academy-first-lesson'});
 await atNPC(f,'Headmaster Liang');await f.run('FIRST_LESSON_ACCEPT');await f.run('FIRST_LESSON_STUDY');
 const progress=row(f,'academy-first-lesson');
 assert.deepEqual(progress.objectives.map(({id,completed})=>({id,completed})),[
  {id:'learn_qi_circulation',completed:1},{id:'finish-lesson',completed:0}
 ]);
 assert.equal(progress.authoredStoryComplete,false);await atNPC(f,'Disciple Yeon-Ah');
 const forged=clone(f.state);forged.journeyQuests.records['academy-first-lesson'].evidence[0].revision++;
 assert.throws(()=>assertJourneyQuests(forged),/JOURNEY_QUEST_STATE_INVALID/);
 if(npcPositionAt('Disciple Yeon-Ah',f.state.logicalTick,{seed:f.state.seed}).areaId!==f.state.actors.pc_001.areaId)await atNPC(f,'Disciple Yeon-Ah');
 await f.run('SPAR_TRAINING',{opponent:'Disciple Yeon-Ah'});await atNPC(f,'Headmaster Liang');await f.run('FIRST_LESSON_COMPLETE',{dao:'Patient craftsmanship'});
 assert.equal(row(f,'academy-first-lesson').authoredStoryComplete,true);
 assert.deepEqual(row(f,'academy-first-lesson').objectives.map(({id,completed})=>({id,completed})),[
  {id:'learn_qi_circulation',completed:1},{id:'finish-lesson',completed:1}
 ]);
 await file(f,'academy-first-lesson');assert.equal(f.state.sourceSystems.inventory['Jianghu Survival Jade'],1);assert.deepEqual(await replay(f.genesis,f.events),f.state);
});

test('academy chapter rejects a Qi Circulation study receipt that predates Journey acceptance',async()=>{
 const f=await setup({story:'White Jade Initiate',skills:['Qi Circulation']});
 await atNPC(f,'Headmaster Liang');await f.run('FIRST_LESSON_ACCEPT');await f.run('FIRST_LESSON_STUDY');
 await enable(f);
 await deny(f.state,'JOURNEY_QUEST_ACCEPT',{questId:'academy-first-lesson'},'JOURNEY_QUEST_ALREADY_PASSED');
});

test('JQ-09 future, reordered and duplicated evidence and semantic counterfeits are rejected',async()=>{
 const f=await setup({skills:['Spirit Brewing']});await enable(f);await f.run('JOURNEY_QUEST_ACCEPT',{questId:'brewing-preparation'});await atNPC(f,'Brew Sister Yoon');await moveTo(f,'Brew House');const before=f.state,r=await f.run('EXPEDITION_SURVEY');
 for(const edit of [x=>x.sourceHash='forged',x=>x.records['brewing-preparation'].evidence.reverse(),x=>x.records['brewing-preparation'].evidence[0].revision=Number.MAX_SAFE_INTEGER,x=>x.records['brewing-preparation'].completedRevision=f.state.revision,x=>x.records['brewing-preparation'].evidence.push({...x.records['brewing-preparation'].evidence[0]})]){const state=clone(f.state);edit(state.journeyQuests);assert.throws(()=>assertJourneyQuests(state));}
 for(const edit of [e=>delete e.payload.combatCommand,e=>e.payload.changes.push({path:['journeyQuests','records','brewing-preparation','completedRevision'],op:'set',value:before.revision+1}),e=>e.payload.changes.push({path:['wallets','pc_001','spirit_stones'],op:'set',value:99999})]){const event=clone(r.events[0]);edit(event);delete event.eventHash;event.eventHash=await hashObject(event);await assert.rejects(replay(before,[event]));}
  const poisoned=clone(f.state);poisoned.logicalTick=Number.MAX_SAFE_INTEGER;assert.throws(()=>previewJourneyQuest(poisoned,cmd(poisoned,'JOURNEY_QUEST_ACCEPT',{questId:'alchemy-apprenticeship'})),/INVALID_INTEGER/);
});

test('JQ-10 repository receipts survive both save formats and a pre-acceptance fork',async()=>{
 const repo=new CampaignRepository(new MemoryStorage()),f=await setup({repo,skills:['Spirit Brewing']});await enable(f);const forkAt=f.state.revision;
 await f.run('JOURNEY_QUEST_ACCEPT',{questId:'brewing-preparation'});await atNPC(f,'Brew Sister Yoon');await moveTo(f,'Brew House');await f.run('EXPEDITION_SURVEY');for(let i=0;i<2;i++)await f.run('SOURCE_TRAIN_GENERALIZED',{name:'Spirit Brewing'});
 const command=cmd(f.state,'JOURNEY_QUEST_CLAIM',{questId:'brewing-preparation'}),claimed=await repo.dispatch(command);assert.ok(claimed.ok,claimed.code);assert.equal((await repo.dispatch(command)).duplicate,true);
 const head=await repo.read();assert.equal((await repo.verifyReplay()).stateHash,head.stateHash);
 for(const format of ['v1','v2']){const target=new CampaignRepository(new MemoryStorage());assert.equal((await target.importBundle(await repo.exportBundle('branch-main',{format}))).stateHash,head.stateHash);assert.equal(journeyQuestView((await target.read()).state).find(x=>x.id==='brewing-preparation').phase,'FILED');}
 const fork=await repo.fork({fromRevision:forkAt,newBranchId:'before-brewing'});assert.equal(fork.state.journeyQuests.records['brewing-preparation'],undefined);
 assert.equal(JOURNEY_QUEST_KINDS.length,3);
});

test('JQ-36 The Secluded Path Journey explicitly maps its source objectives',async()=>{
 const source=JSON.parse(await readFile(new URL('../worldpack/New World.json',import.meta.url),'utf8')).quests['The Secluded Path'];
 const def=JOURNEY_QUESTS['secluded-path'];
 assert.ok(def);
 assert.deepEqual(def.sourceObjectiveIds,Object.keys(source.objectives));
 assert.ok(Object.isFrozen(def.sourceObjectiveIds));
 assert.deepEqual(def.objectives.map(objective=>objective.id),Object.keys(source.objectives));
});

test('JQ-11 The Secluded Path completes only after depth-three survival and emergence in a mapped cave',async()=>{
 const source=JSON.parse(await readFile(new URL('../worldpack/New World.json',import.meta.url),'utf8')).quests['The Secluded Path'];
 const def=JOURNEY_QUESTS['secluded-path'];
 assert.ok(def);assert.equal(def.sourceQuest,source.name);assert.deepEqual(def.objectives.map(o=>o.id),Object.keys(source.objectives));
 assert.equal(source.completionCondition.type,'story');
 assert.match(source.completionCondition.query,/Meditation Depth 3 or higher.*successfully emerged/i);
 assert.equal(def.location,'Cloud Recess Tavern');assert.equal(def.objectives[0].type,'seclusion-entry');assert.equal(def.objectives[1].type,'seclusion');assert.equal(def.objectives[1].minimumDepth,3);
 for(const [location,area] of Object.entries(RPG_SECLUSION_AREAS))assert.ok(Object.hasOwn(AREA_PATHS[location]??{},area),`${location}/${area}`);
 const repo=new CampaignRepository(new MemoryStorage()),f=await setup({repo,story:'Hearth and Home',skills:['Meditation']});await f.run('JOURNEY_QUESTS_ENABLE');await f.run('WORLD_EXPEDITION_ENABLE');
 await deny(f.state,'JOURNEY_QUEST_ACCEPT',{questId:'secluded-path'},'JOURNEY_QUEST_LOCATION_REQUIRED');
 await travelWorldTo(f,'Cloud Recess Tavern');await f.run('RPG_ENABLE');await f.run('JOURNEY_QUEST_ACCEPT',{questId:'secluded-path'});
 for(let i=0;i<3;i++)await f.run('SOURCE_TRAIN_SKILL',{name:'Meditation'});
 await travelWorldTo(f,'Stillwind Seclusion Cave');await moveTo(f,'meditation-chamber');
 await f.run('SECLUSION_ENTER');assert.equal(row(f,'secluded-path').objectives[0].completed,1);assert.equal(row(f,'secluded-path').objectives[1].completed,0);
 await f.run('SECLUSION_ADVANCE');await f.run('SECLUSION_EMERGE');
 assert.equal(f.state.rpgProgression.lastSeclusion.depth,2);assert.equal(row(f,'secluded-path').phase,'ACTIVE');
 await f.run('SECLUSION_ENTER');await f.run('SECLUSION_ADVANCE');await f.run('SECLUSION_ADVANCE');
 assert.equal(f.state.rpgProgression.meditationDepth,3);await f.run('SECLUSION_EMERGE');
 assert.equal(f.state.rpgProgression.lastSeclusion.result,'emerged');
 assert.equal(row(f,'secluded-path').phase,'READY_TO_FILE');assert.equal(row(f,'secluded-path').authoredStoryComplete,true);
 const forged=clone(f.state);forged.journeyQuests.records['secluded-path'].evidence[1].depth=2;assert.throws(()=>assertJourneyQuests(forged),/JOURNEY_QUEST_STATE_INVALID/);
 const side=await repo.fork({fromRevision:f.state.revision,newBranchId:'secluded-ready'});await file(f,'secluded-path');
 assert.equal(journeyQuestView((await repo.read('secluded-ready')).state).find(q=>q.id==='secluded-path').phase,'READY_TO_FILE');
 const head=await repo.read();assert.equal((await repo.verifyReplay()).stateHash,head.stateHash);
 for(const format of ['v1','v2']){const target=new CampaignRepository(new MemoryStorage());assert.equal((await target.importBundle(await repo.exportBundle('branch-main',{format}))).stateHash,head.stateHash);assert.equal(journeyQuestView((await target.read()).state).find(q=>q.id==='secluded-path').phase,'FILED');}
 assert.deepEqual(await replay(f.genesis,f.events),f.state);assert.ok(side.state.journeyQuests.records['secluded-path']);
});

test('JQ-12 Spirit Grain Blight records inspection and a verified local plot trial without claiming basin-wide relief',async()=>{
 const source=JSON.parse(await readFile(new URL('../worldpack/New World.json',import.meta.url),'utf8')).quests['Spirit Grain Blight'],def=JOURNEY_QUESTS['spirit-grain-blight'];
 assert.ok(def);assert.equal(def.sourceQuest,source.name);assert.deepEqual(def.sourceObjectiveIds,['examine_the_blight']);
 assert.ok(Object.isFrozen(def.sourceObjectiveIds));assert.deepEqual(def.objectives.map(o=>o.id),Object.keys(source.objectives));
 assert.equal(source.completionCondition.type,'story');assert.equal(def.scope,'verified-chapter');assert.equal(def.location,'Everspring Gardens');
 assert.equal(def.objectives[0].type,'blight-inspection');assert.equal(def.objectives[1].type,'blight-trial-verification');
 assert.match(def.objectives[1].label,/local.*does not resolve.*basin-wide/i);
 const repo=new CampaignRepository(new MemoryStorage()),f=await setup({repo,story:'Awakening in Foreign Flesh'});await prepareBlight(f);
 await f.run('JOURNEY_QUESTS_ENABLE');await f.run('JOURNEY_QUEST_ACCEPT',{questId:'spirit-grain-blight'});
 await deny(f.state,'QUEST_RESOLUTION_ATTEST',{questId:'Spirit Grain Blight',objectiveId:'examine_the_blight'},'JOURNEY_QUEST_STATE_INVALID');
 const forkAt=f.state.revision,side=await repo.fork({fromRevision:forkAt,newBranchId:'blight-before-trial'});
 await present(f,'Farmer Soo-Jin');await f.run('QUEST_BLIGHT_INSPECT');assert.equal(row(f,'spirit-grain-blight').objectives[0].completed,1);
 await deny(f.state,'QUEST_RESOLUTION_ATTEST',{questId:'Spirit Grain Blight',objectiveId:'save_the_basin'},'JOURNEY_QUEST_STATE_INVALID');
 await f.run('CREATOR_CURRENCY',{currency:'spirit_stones',operation:'add',amount:20});await f.run('QUEST_BLIGHT_INTERVENE',{choice:'adapt'});await f.run('WAIT',{ticks:32});
 await present(f,'Farmer Soo-Jin');await f.run('QUEST_BLIGHT_VERIFY');
 assert.equal(row(f,'spirit-grain-blight').phase,'READY_TO_FILE');assert.equal(row(f,'spirit-grain-blight').objectives[1].completed,1);
 const trial=f.state.questResolution.records.find(r=>r.questId==='Spirit Grain Blight').trial;
 assert.equal(trial.verified.revision,f.state.journeyQuests.records['spirit-grain-blight'].evidence[1].revision);
 assert.equal(trial.intervention.choice,'adapt');assert.equal(f.state.regionalAgriculture.adoption.choice,'adapt');
 const forged=clone(f.state);forged.questResolution.records.find(r=>r.questId==='Spirit Grain Blight').trial.verified.tick++;
 assert.throws(()=>assertJourneyQuests(forged),/JOURNEY_QUEST_STATE_INVALID/);
 const beforeClaim=clone(f.state);await file(f,'spirit-grain-blight');
 assert.deepEqual(f.state.regionalAgriculture.adoption,beforeClaim.regionalAgriculture.adoption);assert.deepEqual(f.state.questResolution,beforeClaim.questResolution);
 assert.equal(journeyQuestView(side.state).find(q=>q.id==='spirit-grain-blight').phase,'ACTIVE');
 assert.equal(journeyQuestView(side.state).find(q=>q.id==='spirit-grain-blight').objectives[0].completed,0);
 const head=await repo.read();assert.equal((await repo.verifyReplay()).stateHash,head.stateHash);
 for(const format of ['v1','v2']){const target=new CampaignRepository(new MemoryStorage());assert.equal((await target.importBundle(await repo.exportBundle('branch-main',{format}))).stateHash,head.stateHash);assert.equal(journeyQuestView((await target.read()).state).find(q=>q.id==='spirit-grain-blight').phase,'FILED');}
 assert.deepEqual(await replay(f.genesis,f.events),f.state);
});

test('JQ-13 blight inspection completed before acceptance cannot earn retroactive Journey credit',async()=>{
 const f=await setup({story:'Awakening in Foreign Flesh'});await prepareBlight(f);await present(f,'Farmer Soo-Jin');await f.run('QUEST_BLIGHT_INSPECT');
 await f.run('JOURNEY_QUESTS_ENABLE');await deny(f.state,'JOURNEY_QUEST_ACCEPT',{questId:'spirit-grain-blight'},'JOURNEY_QUEST_ALREADY_PASSED');
});

test('JQ-14 Beast Tide - The First Wave binds both source objectives to held and reported receipts',async()=>{
 const source=JSON.parse(await readFile(new URL('../worldpack/New World.json',import.meta.url),'utf8')).quests['Beast Tide - The First Wave'],def=JOURNEY_QUESTS['beast-tide-first-wave'];
 assert.ok(def);assert.equal(def.sourceQuest,'Beast Tide - The First Wave');assert.deepEqual(def.sourceObjectiveIds,Object.keys(source.objectives));
 assert.ok(Object.isFrozen(def.sourceObjectiveIds));assert.deepEqual(def.objectives.map(o=>o.id),Object.keys(source.objectives));
 assert.equal(source.completionCondition.type,'narrative-event-completed');assert.equal(source.completionCondition.eventId,WAVE_EVENT);
 assert.equal(def.scope,'verified-chapter');assert.equal(def.location,WAVE_SITE);
 const repo=new CampaignRepository(new MemoryStorage()),f=await setup({repo,story:'Iron Body Acolyte'});await prepareFirstWave(f);
 await f.run('JOURNEY_QUESTS_ENABLE');await f.run('JOURNEY_QUEST_ACCEPT',{questId:'beast-tide-first-wave'});
 await deny(f.state,'CANON_PROGRESSION_ATTEST',{eventId:WAVE_EVENT,outcome:'held-and-proof'},'JOURNEY_QUEST_STATE_INVALID');
 const side=await repo.fork({fromRevision:f.state.revision,newBranchId:'first-wave-before-proof'}),assets=clone(f.state.inventories);
 await holdFirstWave(f);assert.equal(row(f,'beast-tide-first-wave').phase,'ACTIVE');
 assert.equal(row(f,'beast-tide-first-wave').objectives[0].completed,1);assert.equal(row(f,'beast-tide-first-wave').objectives[1].completed,0);
 await moveTo(f,WAVE_EXIT);await f.run('FIRST_WAVE_REPORT');
 const firstEvidence=f.state.journeyQuests.records['beast-tide-first-wave'].evidence[0];
 assert.equal(firstEvidence.kind,'FIRST_WAVE_DEFEND');assert.equal(firstEvidence.revision,f.state.firstWave.run.rounds.at(-1).revision);
 assert.equal(row(f,'beast-tide-first-wave').phase,'READY_TO_FILE');assert.equal(row(f,'beast-tide-first-wave').objectives[1].completed,1);
 const witness=f.state.firstWave.run.witness,last=f.state.journeyQuests.records['beast-tide-first-wave'].evidence[1];
 assert.deepEqual(witness.objectives,Object.keys(source.objectives));assert.equal(last.kind,'FIRST_WAVE_REPORT');assert.equal(last.revision,witness.revision);
 assert.equal(witness.eventId,WAVE_EVENT);assert.equal(f.state.eventProgression.records.find(r=>r.eventId===WAVE_EVENT).story,null);
 const forged=clone(f.state);forged.journeyQuests.records['beast-tide-first-wave'].evidence[1].revision++;
 assert.throws(()=>assertJourneyQuests(forged),/JOURNEY_QUEST_STATE_INVALID/);
 await file(f,'beast-tide-first-wave');assert.deepEqual(f.state.inventories,assets);
 assert.equal(journeyQuestView(side.state).find(q=>q.id==='beast-tide-first-wave').phase,'ACTIVE');
 assert.equal(journeyQuestView(side.state).find(q=>q.id==='beast-tide-first-wave').objectives[0].completed,0);
 const head=await repo.read();assert.equal((await repo.verifyReplay()).stateHash,head.stateHash);
 for(const format of ['v1','v2']){const target=new CampaignRepository(new MemoryStorage());assert.equal((await target.importBundle(await repo.exportBundle('branch-main',{format}))).stateHash,head.stateHash);assert.equal(journeyQuestView((await target.read()).state).find(q=>q.id==='beast-tide-first-wave').phase,'FILED');}
 assert.deepEqual(await replay(f.genesis,f.events),f.state);
});

test('JQ-15 First Wave completed before Journey acceptance cannot receive retroactive credit',async()=>{
 const f=await setup({story:'Iron Body Acolyte'});await prepareFirstWave(f);await completeFirstWave(f);
 await f.run('JOURNEY_QUESTS_ENABLE');await deny(f.state,'JOURNEY_QUEST_ACCEPT',{questId:'beast-tide-first-wave'},'JOURNEY_QUEST_ALREADY_PASSED');
});

test('JQ-16 First Wave hold objective also binds to the explicit six-person evacuation receipt',async()=>{
 const f=await setup({story:'Iron Body Acolyte'});await prepareFirstWave(f);
 await f.run('JOURNEY_QUESTS_ENABLE');await f.run('JOURNEY_QUEST_ACCEPT',{questId:'beast-tide-first-wave'});
 await completeFirstWave(f,['brace','brace','brace']);
 const run=f.state.firstWave.run,evidence=f.state.journeyQuests.records['beast-tide-first-wave'].evidence[0];
 assert.equal(firstWaveView(f.state).phase,'completed');assert.equal(evidence.kind,'FIRST_WAVE_EVACUATE');
 assert.equal(evidence.revision,run.cleanup.revision);assert.equal(row(f,'beast-tide-first-wave').phase,'READY_TO_FILE');
 assert.equal(row(f,'beast-tide-first-wave').objectives[0].completed,1);assert.equal(row(f,'beast-tide-first-wave').objectives[1].completed,1);
 assert.deepEqual(await replay(f.genesis,f.events),f.state);
});

test('JQ-17 First Wave player-story attestation before acceptance is not Journey evidence',async()=>{
 const f=await setup({story:'Iron Body Acolyte'});await prepareFirstWave(f);
 await f.run('CANON_PROGRESSION_ATTEST',{eventId:WAVE_EVENT,outcome:'held-and-proof'});
 await f.run('JOURNEY_QUESTS_ENABLE');await deny(f.state,'JOURNEY_QUEST_ACCEPT',{questId:'beast-tide-first-wave'},'JOURNEY_QUEST_ALREADY_PASSED');
});

test('JQ-18 Permafrost preserves its three source objectives through committed exploration, deeper entry, and safe escape',async()=>{
 const source=JSON.parse(await readFile(new URL('../worldpack/New World.json',import.meta.url),'utf8')).quests[PERMAFROST_QUEST],def=JOURNEY_QUESTS['permafrost-ruins'];
 assert.ok(def);assert.equal(def.sourceQuest,source.name);assert.deepEqual(def.sourceObjectiveIds,Object.keys(source.objectives));
 assert.ok(Object.isFrozen(def.sourceObjectiveIds));assert.deepEqual(def.objectives.map(o=>o.id),Object.keys(source.objectives));
 assert.equal(source.completionCondition.type,'narrative-event-completed');assert.equal(def.scope,'verified-chapter');assert.equal(def.location,'Permafrost Ruins');
 const repo=new CampaignRepository(new MemoryStorage()),f=await setup({repo,story:'Iron Body Acolyte'});await preparePermafrost(f);
 await f.run('JOURNEY_QUESTS_ENABLE');await f.run('JOURNEY_QUEST_ACCEPT',{questId:'permafrost-ruins'});
 await deny(f.state,'QUEST_RESOLUTION_ATTEST',{questId:PERMAFROST_QUEST,objectiveId:'explore_the_ruins'},'JOURNEY_QUEST_STATE_INVALID');
 await f.run('QUEST_EXPEDITION_OPEN',{questId:PERMAFROST_QUEST});
 await f.run('QUEST_EXPEDITION_PRESS',{questId:PERMAFROST_QUEST,approach:'careful'});
 const expedition=f.state.questResolution.records.find(r=>r.questId===PERMAFROST_QUEST).expedition,journey=f.state.journeyQuests.records['permafrost-ruins'];
 assert.equal(row(f,'permafrost-ruins').phase,'ACTIVE');assert.equal(journey.evidence.length,2);
 assert.deepEqual(journey.evidence.map(e=>e.objectiveId),['explore_the_ruins','press_the_deep']);
 assert.equal(journey.evidence[0].kind,'QUEST_EXPEDITION_OPEN');assert.equal(journey.evidence[0].revision,expedition.opening.revision);
 assert.equal(journey.evidence[1].kind,'QUEST_EXPEDITION_PRESS');assert.equal(journey.evidence[1].revision,expedition.deep.revision);
 await deny(f.state,'JOURNEY_QUEST_CLAIM',{questId:'permafrost-ruins'},'JOURNEY_QUEST_OBJECTIVES_REQUIRED');
 const side=await repo.fork({fromRevision:f.state.revision,newBranchId:'permafrost-before-escape'}),assets=clone(f.state.inventories),wallets=clone(f.state.wallets);
 const forged=clone(f.state);forged.journeyQuests.records['permafrost-ruins'].evidence[1].revision++;
 assert.throws(()=>assertJourneyQuests(forged),/JOURNEY_QUEST_STATE_INVALID/);
 await travelWorldTo(f,'Grain Market Town');
 assert.equal(expeditionQuestView(f.state,PERMAFROST_QUEST).completed,true);
 assert.equal(row(f,'permafrost-ruins').phase,'READY_TO_FILE');
 const receipt=f.state.questResolution.records.find(r=>r.questId===PERMAFROST_QUEST),terminal=receipt.expedition.terminal,last=f.state.journeyQuests.records['permafrost-ruins'].evidence[2];
 assert.deepEqual(f.state.journeyQuests.records['permafrost-ruins'].evidence.map(e=>e.objectiveId),['explore_the_ruins','press_the_deep','flee_the_thaw']);
 assert.equal(last.kind,'WORLD_EXPEDITION_TRAVEL');assert.equal(last.revision,terminal.revision);assert.equal(terminal.outcome,'escaped');
 assert.equal(receipt.objectives.every(e=>e.kind==='expedition-phase'),true);
 assert.equal(journeyQuestView(side.state).find(q=>q.id==='permafrost-ruins').phase,'ACTIVE');
 assert.equal(journeyQuestView(side.state).find(q=>q.id==='permafrost-ruins').objectives[2].completed,0);
 const bad=clone(f.state);bad.questResolution.records.find(r=>r.questId===PERMAFROST_QUEST).expedition.terminal.eventId='invented';
 assert.throws(()=>assertState(bad));
 const beforeClaim=clone(f.state);await file(f,'permafrost-ruins');
 assert.deepEqual(f.state.inventories,beforeClaim.inventories);assert.deepEqual(f.state.wallets,wallets);assert.deepEqual(f.state.inventories,assets);
 const head=await repo.read();assert.equal((await repo.verifyReplay()).stateHash,head.stateHash);
 for(const format of ['v1','v2']){const target=new CampaignRepository(new MemoryStorage());assert.equal((await target.importBundle(await repo.exportBundle('branch-main',{format}))).stateHash,head.stateHash);assert.equal(journeyQuestView((await target.read()).state).find(q=>q.id==='permafrost-ruins').phase,'FILED');}
 assert.deepEqual(await replay(f.genesis,f.events),f.state);
});

test('JQ-19 an early Permafrost exit earns no deeper-entry or thaw-escape Journey receipt',async()=>{
 const f=await setup({story:'Iron Body Acolyte'});await preparePermafrost(f);await f.run('JOURNEY_QUESTS_ENABLE');await f.run('JOURNEY_QUEST_ACCEPT',{questId:'permafrost-ruins'});
 await f.run('QUEST_EXPEDITION_OPEN',{questId:PERMAFROST_QUEST});await travelWorldTo(f,'Grain Market Town');
 assert.equal(expeditionQuestView(f.state,PERMAFROST_QUEST).phase,'early-exit');
 assert.deepEqual(f.state.journeyQuests.records['permafrost-ruins'].evidence.map(e=>e.objectiveId),['explore_the_ruins']);
 assert.equal(row(f,'permafrost-ruins').phase,'ACTIVE');
 await deny(f.state,'JOURNEY_QUEST_CLAIM',{questId:'permafrost-ruins'},'JOURNEY_QUEST_OBJECTIVES_REQUIRED');
 assert.deepEqual(await replay(f.genesis,f.events),f.state);
});

test('JQ-20 prior Permafrost expedition and story-only outcome cannot be accepted retroactively',async()=>{
 for(const mode of ['expedition','story-only']){
  const f=await setup({story:'Iron Body Acolyte'});await preparePermafrost(f);
  if(mode==='expedition'){
   await f.run('QUEST_EXPEDITION_OPEN',{questId:PERMAFROST_QUEST});await f.run('QUEST_EXPEDITION_PRESS',{questId:PERMAFROST_QUEST,approach:'careful'});
   await travelWorldTo(f,'Grain Market Town');await travelWorldTo(f,'Permafrost Ruins');
  }else{
   for(const objectiveId of ['explore_the_ruins','press_the_deep','flee_the_thaw'])await f.run('QUEST_RESOLUTION_ATTEST',{questId:PERMAFROST_QUEST,objectiveId});
  }
  await f.run('JOURNEY_QUESTS_ENABLE');
  await deny(f.state,'JOURNEY_QUEST_ACCEPT',{questId:'permafrost-ruins'},'JOURNEY_QUEST_ALREADY_PASSED');
 }
});

test('JQ-21 The Demon Pagoda Journey files only the committed exterior ward inspection',async()=>{
 const source=JSON.parse(await readFile(new URL('../worldpack/New World.json',import.meta.url),'utf8')).quests[WARD_QUEST],def=JOURNEY_QUESTS['pagoda-ward-inspection'];
 assert.ok(def);assert.equal(def.sourceQuest,source.name);assert.deepEqual(def.sourceObjectiveIds,['investigate_the_wards']);
 assert.ok(Object.isFrozen(def.sourceObjectiveIds));assert.deepEqual(Object.keys(source.objectives),['investigate_the_wards','settle_the_master']);
 assert.deepEqual(def.objectives.map(o=>o.id),['investigate_the_wards']);assert.equal(def.location,'Shaolin Temple');
 const repo=new CampaignRepository(new MemoryStorage()),f=await setup({repo,story:'Iron Body Acolyte'});await preparePagoda(f);
 await f.run('JOURNEY_QUESTS_ENABLE');await f.run('JOURNEY_QUEST_ACCEPT',{questId:'pagoda-ward-inspection'});
 await deny(f.state,'QUEST_RESOLUTION_ATTEST',{questId:WARD_QUEST,objectiveId:'investigate_the_wards'},'JOURNEY_QUEST_STATE_INVALID');
 await f.run('QUEST_LOCAL_WORK',{task:'ward-consult'});
 const side=await repo.fork({fromRevision:f.state.revision,newBranchId:'pagoda-before-inspection'});
 await moveTo(f,'Demon Pagoda');await f.run('QUEST_LOCAL_WORK',{task:'ward-inspect'});
 const wardReceipt=f.state.questResolution.records.find(r=>r.questId===WARD_QUEST),journey=f.state.journeyQuests.records['pagoda-ward-inspection'];
 assert.equal(row(f,'pagoda-ward-inspection').phase,'READY_TO_FILE');assert.equal(journey.evidence.length,1);
 assert.equal(journey.evidence[0].objectiveId,'investigate_the_wards');assert.equal(journey.evidence[0].kind,'QUEST_LOCAL_WORK');
 assert.equal(journey.evidence[0].revision,wardReceipt.objectives[0].revision);assert.equal(wardReceipt.objectives[0].kind,'ward-inspected');
 assert.equal(questResolutionView(f.state).find(r=>r.id===WARD_QUEST).nextObjective,'settle_the_master');
 assert.equal(journeyQuestView(side.state).find(q=>q.id==='pagoda-ward-inspection').phase,'ACTIVE');
 const forged=clone(f.state);forged.journeyQuests.records['pagoda-ward-inspection'].evidence[0].revision++;
 assert.throws(()=>assertJourneyQuests(forged),/JOURNEY_QUEST_STATE_INVALID/);
 const beforeClaim=clone(f.state);await file(f,'pagoda-ward-inspection');
 assert.deepEqual(f.state.wallets,beforeClaim.wallets);assert.deepEqual(f.state.inventories,beforeClaim.inventories);
 const head=await repo.read();assert.equal((await repo.verifyReplay()).stateHash,head.stateHash);
 for(const format of ['v1','v2']){const target=new CampaignRepository(new MemoryStorage());assert.equal((await target.importBundle(await repo.exportBundle('branch-main',{format}))).stateHash,head.stateHash);assert.equal(journeyQuestView((await target.read()).state).find(q=>q.id==='pagoda-ward-inspection').phase,'FILED');}
 assert.deepEqual(await replay(f.genesis,f.events),f.state);
});

test('JQ-22 prior consultation, ward inspection or story-only attestation cannot satisfy the Pagoda Journey retroactively',async()=>{
  for(const mode of ['consultation','inspection','story-only']){
   const f=await setup({story:'Iron Body Acolyte'});await preparePagoda(f);
  if(mode==='story-only')await f.run('QUEST_RESOLUTION_ATTEST',{questId:WARD_QUEST,objectiveId:'investigate_the_wards'});
  else{
   await f.run('QUEST_LOCAL_WORK',{task:'ward-consult'});
   if(mode==='inspection'){await moveTo(f,'Demon Pagoda');await f.run('QUEST_LOCAL_WORK',{task:'ward-inspect'});}
  }
  await f.run('JOURNEY_QUESTS_ENABLE');
   await deny(f.state,'JOURNEY_QUEST_ACCEPT',{questId:'pagoda-ward-inspection'},'JOURNEY_QUEST_ALREADY_PASSED');
  }
 });

test('Beast Bond - The First Hunt maps only the local boundary-track and bonded-pair receipts',async()=>{
  const world=JSON.parse(await readFile(new URL('../worldpack/New World.json',import.meta.url),'utf8')),
   source=world.quests['Beast Bond - The First Hunt'],sanctuary=world.locations[source.questLocation],
  audit=await readFile(new URL('../plans/jianghu-sealed-heaven-quest-audit.md',import.meta.url),'utf8');
 const def=JOURNEY_QUESTS['beast-bond-first-hunt'];
 assert.ok(def);assert.equal(def.sourceQuest,source.name);assert.equal(def.scope,'preparation');
 assert.deepEqual(def.sourceObjectiveIds,['find_corrupted_beast','defeat_it_as_a_pair']);
 assert.deepEqual(def.objectives.map(objective=>objective.id),['find_corrupted_beast','defeat_it_as_a_pair']);
 assert.equal(def.objectives[0].type,'beast-first-hunt-tracking');
 assert.equal(def.objectives[1].type,'beast-first-hunt-pairing');
 assert.deepEqual(Object.keys(source.objectives),['find_corrupted_beast','defeat_it_as_a_pair']);
 assert.match(source.objectives.find_corrupted_beast.text,/boundary/i);
 assert.match(source.objectives.defeat_it_as_a_pair.text,/bonded beast|companion/i);
 assert.equal(source.completionCondition.type,'story');
 assert.deepEqual(Object.keys(sanctuary.areas),['Beast Hall','infirmary','Bond Grove','Beast Meadow','Spirit Spring']);
 assert.match(sanctuary.areas['Beast Meadow'].description,/ward that forbids hunting/i);
 const row=audit.split('\n').find(line=>line.startsWith('| Beast Bond - The First Hunt |'));
  assert.ok(row);assert.match(row,/local boundary-track and bonded-pair receipts/i);
 assert.match(row,/Spirit Spring/);
  assert.match(row,/generic NPC\/group combat/i);
   assert.match(row,/trust/);
 });

test('Void Walker Evacuation records only Void Echo Seven’s post-acceptance refuge-needs briefing',async()=>{
 const world=JSON.parse(await readFile(new URL('../worldpack/New World.json',import.meta.url),'utf8')),
  source=world.quests['Void Walker Evacuation'],npc=world.npcs['Void Echo Seven'],
  def=JOURNEY_QUESTS['void-walker-refuge-briefing'],id='void-walker-refuge-briefing',
  audit=await readFile(new URL('../plans/jianghu-sealed-heaven-quest-audit.md',import.meta.url),'utf8');
 assert.ok(def);assert.equal(def.sourceQuest,source.name);assert.equal(def.scope,'preparation');
 assert.equal(def.location,source.questLocation);
 assert.deepEqual(def.sourceObjectiveIds,['meet_void_echo_seven']);
 assert.deepEqual(def.objectives.map(objective=>objective.id),['meet_void_echo_seven']);
 assert.equal(def.objectives[0].type,'void-walker-refuge-briefing');
 assert.deepEqual(Object.keys(source.objectives),['meet_void_echo_seven','broker_the_exodus']);
 assert.match(source.objectives.meet_void_echo_seven.text,/learn what the refuge needs/i);
 assert.match(source.questStatement,/Six of seventeen Void Walker dimensions have already fallen/);
  assert.match(source.questStatement,/power, knowledge, or materials capable of stabilizing or creating dimensional space at the scale/);
 assert.equal(npc.currentLocation,source.questLocation);assert.equal(npc.currentArea,'');
 const auditRow=audit.split('\n').find(line=>line.startsWith('| Void Walker Evacuation |'));
  assert.ok(auditRow);assert.match(auditRow,/dedicated refuge-needs briefing/i);
  assert.match(auditRow,/broker_the_exodus remains unsupported/);
 const repo=new CampaignRepository(new MemoryStorage()),f=await setup({repo,story:'Array Breaker'});
 await f.run('JOURNEY_QUESTS_ENABLE');await f.run('WORLD_EXPEDITION_ENABLE');await f.run('NPC_NETWORK_ENABLE');
 await travelWorldTo(f,source.questLocation);
 assert.equal(f.state.actors.pc_001.locationId,source.questLocation);
 assert.equal(f.state.actors.pc_001.areaId,undefined);
 assert.ok(localScheduledNPCs(f.state,{limit:32}).some(row=>row.name===source.questSource));
 await f.run('MEET_NPC',{name:source.questSource});
  await f.run('JOURNEY_QUEST_ACCEPT',{questId:id});
  assert.equal(f.state.journeyQuests.records[id].evidence.length,0);
  await deny(f.state,'VOID_WALKER_REFUGE_BRIEFING',{},'VOID_WALKER_REFUGE_CONTACT_REQUIRED');
  await deny(f.state,'VOID_WALKER_REFUGE_BRIEFING',{factsId:'evacuation-agreement'},
   'VOID_WALKER_REFUGE_PAYLOAD_INVALID');
  await deny(f.state,'VOID_WALKER_REFUGE_BRIEFING',{},'GM_SCHEMA_FORBIDDEN',
   {origin:'gm-reviewed',gmSchema:3});
  await f.run('MEET_NPC',{name:source.questSource});
  assert.equal(f.state.journeyQuests.records[id].evidence.length,0);
  await f.run('WAIT',{ticks:1});
  assert.equal(f.state.journeyQuests.records[id].evidence.length,0);
  const before=clone(f.state),assets=canonical({wallets:before.wallets,inventories:before.inventories,
  sourceInventory:before.sourceSystems.inventory,sourceCultivation:before.sourceCultivation});
 const briefing=await f.run('VOID_WALKER_REFUGE_BRIEFING');
  assert.match(briefing.receipt.summary,/Six of seventeen Void Walker dimensions have already fallen/i);
 assert.match(briefing.receipt.summary,/mass evacuation.*accelerate.*Formation/i);
 assert.match(briefing.receipt.summary,/power, knowledge, or materials.*dimensional space at refuge scale/i);
 assert.deepEqual({wallets:f.state.wallets,inventories:f.state.inventories,
  sourceInventory:f.state.sourceSystems.inventory,sourceCultivation:f.state.sourceCultivation},JSON.parse(assets));
 const journey=f.state.journeyQuests.records[id];
 assert.deepEqual(journey.evidence.map(e=>[e.objectiveId,e.kind]),[['meet_void_echo_seven','VOID_WALKER_REFUGE_BRIEFING']]);
 assert.equal(journeyQuestView(f.state).find(row=>row.id===id).phase,'READY_TO_FILE');
 assert.equal(journeyQuestView(f.state).find(row=>row.id===id).authoredStoryComplete,false);
 assert.equal(f.state.questResolution,undefined);
  const forged=clone(f.state);forged.journeyQuests.records[id].evidence[0].factsId='evacuation-agreement';
  assert.throws(()=>assertJourneyQuests(forged),/JOURNEY_QUEST_STATE_INVALID/);
  const forgedReceipt=clone(f.state);forgedReceipt.voidWalkerBriefing.receipt.factsId='evacuation-agreement';
  assert.throws(()=>assertState(forgedReceipt),/VOID_WALKER_REFUGE_STATE_INVALID/);
 const head=await repo.read();assert.equal((await repo.verifyReplay()).stateHash,head.stateHash);
  await file(f,id);
  assert.equal(journeyQuestView(f.state).find(row=>row.id===id).authoredStoryComplete,false);
  await deny(f.state,'VOID_WALKER_REFUGE_BRIEFING',{},'VOID_WALKER_REFUGE_JOURNEY_REQUIRED');
 for(const format of ['v1','v2']){
  const target=new CampaignRepository(new MemoryStorage());
  assert.equal((await target.importBundle(await repo.exportBundle('branch-main',{format}))).stateHash,(await repo.read()).stateHash);
 }
 assert.deepEqual(await replay(f.genesis,f.events),f.state);
});

test('JQ-46 Fortune Teller records only Jina’s paid reading, not the prophecy or its outcome',async()=>{
 const world=JSON.parse(await readFile(new URL('../worldpack/New World.json',import.meta.url),'utf8')),
  source=world.quests["Fortune Teller's Prophecy"],npc=world.npcs['Fortune Teller Jina'],
  id='fortune-teller-prophecy-reading',def=JOURNEY_QUESTS[id],
  audit=await readFile(new URL('../plans/jianghu-sealed-heaven-quest-audit.md',import.meta.url),'utf8');
 assert.ok(def);assert.equal(def.sourceQuest,source.name);assert.equal(def.scope,'preparation');
 assert.equal(def.location,source.questLocation);
   assert.deepEqual(def.sourceObjectiveIds,['ask_jina_for_a_reading']);
   assert.deepEqual(def.objectives.map(objective=>objective.id),
    ['ask_jina_for_a_reading','record_local_response_choice']);
   assert.equal(def.objectives[0].type,'fortune-teller-reading');
   assert.equal(def.objectives[1].type,'fortune-teller-choice');
  assert.deepEqual(Object.keys(source.objectives),['ask_jina_for_a_reading','act_on_the_prophecy','meet_the_prophecy']);
  assert.match(source.objectives.act_on_the_prophecy.text,/before the month ends/i);
  assert.match(npc.basicInfo,/charges 5 Spirit Stones per reading/i);
 assert.equal(npc.currentLocation,source.questLocation);assert.equal(npc.currentArea,'Fortune Lane');
 const auditRow=audit.split('\n').find(line=>line.startsWith("| Fortune Teller's Prophecy |"));
  assert.ok(auditRow);assert.match(auditRow,/maps ask_jina_for_a_reading only/i);
  assert.match(auditRow,/local response[- ]choice.*does not establish.*month-end deadline/i);
  assert.match(auditRow,/act_on_the_prophecy remains unsupported\/unmapped/i);
  assert.match(auditRow,/meet_the_prophecy remains unsupported/i);
 const repo=new CampaignRepository(new MemoryStorage()),f=await setup({repo,story:'A Seat at the Table'});
 await f.run('JOURNEY_QUESTS_ENABLE');await f.run('WORLD_EXPEDITION_ENABLE');await f.run('NPC_NETWORK_ENABLE');
 await travelWorldTo(f,source.questLocation);await moveTo(f,npc.currentArea);
 assert.equal(f.state.actors.pc_001.locationId,source.questLocation);
 assert.ok(localScheduledNPCs(f.state,{limit:32}).some(row=>row.name===npc.name));
 await f.run('MEET_NPC',{name:npc.name});
 await f.run('JOURNEY_QUEST_ACCEPT',{questId:id});
 assert.equal(f.state.journeyQuests.records[id].evidence.length,0);
 await deny(f.state,'FORTUNE_TELLER_READING',{},'FORTUNE_TELLER_READING_CONTACT_REQUIRED');
 await atNPC(f,npc.name);
 assert.ok(f.state.npcMemory.contacts[npc.name].lastSeenTick>f.state.journeyQuests.records[id].acceptedTick);
 await f.run('GIFT_SPIRIT_STONES',{name:npc.name,amount:5});
 assert.equal(f.state.journeyQuests.records[id].evidence.length,0);
 await deny(f.state,'FORTUNE_TELLER_READING',{prophecy:'prevent the event'},
  'FORTUNE_TELLER_READING_PAYLOAD_INVALID');
 await deny(f.state,'FORTUNE_TELLER_READING',{},'GM_SCHEMA_FORBIDDEN',
  {origin:'gm-reviewed',gmSchema:3});
 const poor=clone(f.state);poor.wallets.pc_001.spirit_stones=4;
 await deny(poor,'FORTUNE_TELLER_READING',{},'FORTUNE_TELLER_READING_FUNDS_REQUIRED');
 const before=clone(f.state),assets=canonical({inventories:before.inventories,
  sourceInventory:before.sourceSystems.inventory}),
  paid=before.wallets.pc_001.spirit_stones;
 const reading=await f.run('FORTUNE_TELLER_READING');
 assert.match(reading.receipt.summary,/paid.*reading service/i);
 assert.match(reading.receipt.summary,/no prophecy text.*deadline.*event/i);
 assert.equal(f.state.wallets.pc_001.spirit_stones,paid-5);
 assert.deepEqual({inventories:f.state.inventories,sourceInventory:f.state.sourceSystems.inventory},
  JSON.parse(assets));
  assert.equal(f.state.fortuneTellerReading.receipt.amount,5);
  assert.deepEqual(f.state.journeyQuests.records[id].evidence.map(e=>[e.objectiveId,e.kind]),
   [['ask_jina_for_a_reading','FORTUNE_TELLER_READING']]);
  assert.equal(journeyQuestView(f.state).find(row=>row.id===id).phase,'ACTIVE');
  assert.equal(journeyQuestView(f.state).find(row=>row.id===id).authoredStoryComplete,false);
  assert.equal(f.state.fortuneTellerProphecy,undefined);
  assert.equal(f.state.questResolution,undefined);
 const forged=clone(f.state);forged.fortuneTellerReading.receipt.amount=4;
 assert.throws(()=>assertState(forged),/FORTUNE_TELLER_READING_STATE_INVALID/);
 const forgedEvidence=clone(f.state);forgedEvidence.journeyQuests.records[id].evidence[0].amount=4;
  assert.throws(()=>assertJourneyQuests(forgedEvidence),/JOURNEY_QUEST_STATE_INVALID/);
  assert.equal((await repo.verifyReplay()).stateHash,(await repo.read()).stateHash);
  await deny(f.state,'JOURNEY_QUEST_CLAIM',{questId:id},'JOURNEY_QUEST_OBJECTIVES_REQUIRED');
   await deny(f.state,'FORTUNE_TELLER_READING',{},'FORTUNE_TELLER_READING_ALREADY_RECORDED');
  for(const format of ['v1','v2']){
  const target=new CampaignRepository(new MemoryStorage());
  assert.equal((await target.importBundle(await repo.exportBundle('branch-main',{format}))).stateHash,
   (await repo.read()).stateHash);
  }
  assert.deepEqual(await replay(f.genesis,f.events),f.state);
 });

test('JQ-47 Fortune Teller records one bounded response choice but no prophecy outcome',async()=>{
 const world=JSON.parse(await readFile(new URL('../worldpack/New World.json',import.meta.url),'utf8')),
  source=world.quests["Fortune Teller's Prophecy"],id='fortune-teller-prophecy-reading',
  def=JOURNEY_QUESTS[id],repo=new CampaignRepository(new MemoryStorage()),
  f=await setup({repo,story:'A Seat at the Table'});
 assert.ok(def);
  assert.deepEqual(def.sourceObjectiveIds,['ask_jina_for_a_reading']);
  assert.deepEqual(def.objectives.map(objective=>objective.id),
   ['ask_jina_for_a_reading','record_local_response_choice']);
  assert.equal(def.objectives[1].type,'fortune-teller-choice');
 for(const kind of ['JOURNEY_QUESTS_ENABLE','WORLD_EXPEDITION_ENABLE','NPC_NETWORK_ENABLE'])
  await f.run(kind);
 await travelWorldTo(f,source.questLocation);await moveTo(f,'Fortune Lane');
 await f.run('MEET_NPC',{name:'Fortune Teller Jina'});
 await f.run('JOURNEY_QUEST_ACCEPT',{questId:id});
 await deny(f.state,'FORTUNE_TELLER_PROPHECY_CHOOSE',{choice:'prevent'},
  'FORTUNE_TELLER_PROPHECY_READING_REQUIRED');
 await atNPC(f,'Fortune Teller Jina');
 await f.run('FORTUNE_TELLER_READING');
  const reading=f.state.fortuneTellerReading.receipt;
  assert.equal(f.state.journeyQuests.records[id].evidence.length,1);
  await deny(f.state,'JOURNEY_QUEST_CLAIM',{questId:id},'JOURNEY_QUEST_OBJECTIVES_REQUIRED');
  await f.run('WAIT',{ticks:720});
  await deny(f.state,'FORTUNE_TELLER_PROPHECY_CHOOSE',{choice:'wait'},
   'FORTUNE_TELLER_PROPHECY_CHOICE_INVALID');
 await deny(f.state,'FORTUNE_TELLER_PROPHECY_CHOOSE',{choice:'prevent',prophecy:'invented'},
  'FORTUNE_TELLER_PROPHECY_PAYLOAD_INVALID');
  await deny(f.state,'FORTUNE_TELLER_PROPHECY_CHOOSE',{choice:'fulfill'},
   'GM_SCHEMA_FORBIDDEN',{origin:'gm-reviewed',gmSchema:3});
  const before=clone(f.state),wallet=before.wallets.pc_001.spirit_stones,
   chosen=await f.run('FORTUNE_TELLER_PROPHECY_CHOOSE',{choice:'disprove'}),
   receipt=f.state.fortuneTellerProphecy.receipt;
  assert.match(chosen.receipt.summary,/choice to disprove/i);
  assert.equal(receipt.choice,'disprove');
  assert.equal(receipt.readingRevision,reading.revision);
  assert.equal(receipt.readingTick,reading.tick);
  assert.equal(receipt.fromTick,before.logicalTick);
  assert.equal(receipt.tick,before.logicalTick+1);
  assert.ok(receipt.tick>reading.tick+720);
  assert.equal(Object.hasOwn(receipt,'deadlineTick'),false);
  assert.equal(Object.hasOwn(receipt,'prophecy'),false);
  assert.deepEqual(f.state.journeyQuests.records[id].evidence.map(e=>[e.objectiveId,e.kind,e.choice]),
   [['ask_jina_for_a_reading','FORTUNE_TELLER_READING',undefined],
    ['record_local_response_choice','FORTUNE_TELLER_PROPHECY_CHOOSE','disprove']]);
 assert.equal(journeyQuestView(f.state).find(row=>row.id===id).phase,'READY_TO_FILE');
  assert.equal(journeyQuestView(f.state).find(row=>row.id===id).authoredStoryComplete,false);
  assert.equal(f.state.wallets.pc_001.spirit_stones,wallet);
  assert.equal(f.state.questResolution,undefined);
  await deny(f.state,'FORTUNE_TELLER_PROPHECY_CHOOSE',{choice:'prevent'},
   'FORTUNE_TELLER_PROPHECY_ALREADY_RECORDED');
  const forged=clone(f.state);forged.fortuneTellerProphecy.receipt.choice='prevent';
 assert.throws(()=>assertState(forged),/FORTUNE_TELLER_PROPHECY_STATE_INVALID/);
 const forgedEvidence=clone(f.state);
 forgedEvidence.journeyQuests.records[id].evidence[1].choice='prevent';
 assert.throws(()=>assertJourneyQuests(forgedEvidence),/JOURNEY_QUEST_STATE_INVALID/);
  assert.equal((await repo.verifyReplay()).stateHash,(await repo.read()).stateHash);
  await file(f,id);
  await deny(f.state,'FORTUNE_TELLER_PROPHECY_CHOOSE',{choice:'prevent'},
   'FORTUNE_TELLER_PROPHECY_ALREADY_RECORDED');
  assert.equal(f.state.wallets.pc_001.spirit_stones,wallet);
 assert.equal(journeyQuestView(f.state).find(row=>row.id===id).authoredStoryComplete,false);
 for(const format of ['v1','v2']){
  const target=new CampaignRepository(new MemoryStorage());
  assert.equal((await target.importBundle(await repo.exportBundle('branch-main',{format}))).stateHash,
   (await repo.read()).stateHash);
 }
 assert.deepEqual(await replay(f.genesis,f.events),f.state);
});
