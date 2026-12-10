import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {initialState} from '../src/core/rulesets.js';
import {apply,replay,assertState} from '../src/core/kernel.js';
import {canonical,clone,hashObject} from '../src/core/crypto.js';
import {roll} from '../src/core/rng.js';
import {CampaignRepository,MemoryStorage} from '../src/core/repository.js';
import {getCharacterStart} from '../src/source-systems/character-starts.js';
import {routeWithinLocation} from '../src/world/geography.js';
import {npcPositionAt,localScheduledNPCs} from '../src/world/npc-autonomy.js';
import {EXPLORATION_LOCATIONS,planExpedition} from '../src/world/exploration.js';
import {WORLD_EXPEDITION_LOCATIONS,planWorldExpedition} from '../src/world/world-exploration.js';
import {AREA_PATHS} from '../src/world/area-rules.js';
import {BEAST_TIDE_QUEST,BEAST_WITNESS,BEAST_OUTPOST} from '../src/world/quest-field-event.js';
import {WAVE_EVENT} from '../src/world/canonical-progression.js';
import {CANONICAL_PROGRESSION_CATALOG} from '../src/world/canonical-progression-catalog.js';
import {WAVE_SITE,WAVE_OUTPOST,WAVE_EXIT,firstWaveView} from '../src/world/first-wave.js';
import {JOURNEY_QUESTS,JOURNEY_QUEST_KINDS,previewJourneyQuest,applyJourneyQuest,assertJourneyQuests,journeyQuestView} from '../src/world/journey-quests.js';
import {PERMAFROST_QUEST,WARD_QUEST,expeditionQuestView,questResolutionView} from '../src/world/quest-resolution.js';
import {FOUNDATION_QUEST,canonicalQuestView} from '../src/world/canonical-quests.js';
import {RPG_SECLUSION_AREAS} from '../src/source-systems/rpg-progression.js';

const attributes={body:13,agility:13,endurance:13,spirit:13,comprehension:13,presence:11};
const cmd=(s,kind,payload={},over={})=>({campaignId:s.campaignId,branchId:s.branchId,commandId:`journey_${s.revision}_${kind}`,actorId:'pc_001',origin:'manual-ui',expectedRevision:s.revision,kind,payload,...over});
async function setup({story='Hearth and Home',skills=[],repo=null,legacy=false}={}){
 const genesis=repo?(await repo.create()).state:await initialState(),events=[];let state=genesis;
 const run=async(kind,payload={},over={})=>{const command=cmd(state,kind,payload,over),result=repo?await repo.dispatch(command):await apply(state,command);assert.ok(result.ok,`${kind}: ${result.code}`);events.push(...result.events);state=result.nextState;return result;};
 if(legacy){await run('SOURCE_ATTACH',{storyStart:story,traits:[],skills});await run('SOURCE_ASSIGN_ATTRIBUTES',{attributes});await run('SOURCE_ENABLE_PROGRESSION');}
 else{const p=getCharacterStart(story);await run('CHARACTER_CREATE',{storyStart:p.name,displayName:'Journey witness',traits:[...p.requiredTraits,...p.suggestedTraits],skills,attributes,locationId:p.locationId,areaId:p.areaId});}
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

test('JQ-01 chapter mappings exist in source and distinguish ten preparations from twenty verified outcomes',async()=>{
 const source=JSON.parse(await readFile(new URL('../worldpack/New World.json',import.meta.url),'utf8'));
 assert.equal(Object.keys(JOURNEY_QUESTS).length,30);assert.equal(Object.values(JOURNEY_QUESTS).filter(q=>q.scope==='preparation').length,10);
 assert.equal(Object.values(JOURNEY_QUESTS).filter(q=>q.scope==='verified-chapter').length,20);
 for(const def of Object.values(JOURNEY_QUESTS)){
  assert.ok(source.quests[def.sourceQuest]);assert.ok(Object.isFrozen(def));assert.ok(Object.isFrozen(def.objectives));assert.equal(def.reward,undefined);
  for(const objective of def.objectives){assert.ok(Object.isFrozen(objective));if(objective.type==='contact')assert.ok(source.npcs[objective.name]);if(objective.type==='training')assert.ok(source.skills[objective.name]);if(objective.type==='survey')assert.ok(source.locations[objective.location].areas[objective.area]);}
 }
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

test('foundation preparation maps only the accepted first attempt; successful breakthrough remains a separate outcome',async()=>{
 const source=JSON.parse(await readFile(new URL('../worldpack/New World.json',import.meta.url),'utf8'));
 const sourceQuest=source.quests[FOUNDATION_QUEST],trigger=source.questTriggers[`${FOUNDATION_QUEST}_objective_11`];
 const prep=JOURNEY_QUESTS['foundation-breakthrough-preparation'];
 assert.ok(prep);assert.equal(prep.scope,'preparation');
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

test('JQ-08 academy chapter watches the existing lesson without duplicating its rewards',async()=>{
 const f=await setup({story:'White Jade Initiate',skills:['Qi Circulation']});await enable(f);await f.run('JOURNEY_QUEST_ACCEPT',{questId:'academy-first-lesson'});
 await atNPC(f,'Headmaster Liang');await f.run('FIRST_LESSON_ACCEPT');await f.run('FIRST_LESSON_STUDY');await atNPC(f,'Disciple Yeon-Ah');
 if(npcPositionAt('Disciple Yeon-Ah',f.state.logicalTick,{seed:f.state.seed}).areaId!==f.state.actors.pc_001.areaId)await atNPC(f,'Disciple Yeon-Ah');
 await f.run('SPAR_TRAINING',{opponent:'Disciple Yeon-Ah'});await atNPC(f,'Headmaster Liang');await f.run('FIRST_LESSON_COMPLETE',{dao:'Patient craftsmanship'});
 assert.equal(row(f,'academy-first-lesson').authoredStoryComplete,true);await file(f,'academy-first-lesson');assert.equal(f.state.sourceSystems.inventory['Jianghu Survival Jade'],1);assert.deepEqual(await replay(f.genesis,f.events),f.state);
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
 assert.ok(def);assert.equal(def.sourceQuest,source.name);assert.deepEqual(def.objectives.map(o=>o.id),Object.keys(source.objectives));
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
 assert.ok(def);assert.equal(def.sourceQuest,'Beast Tide - The First Wave');assert.deepEqual(def.objectives.map(o=>o.id),Object.keys(source.objectives));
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
 assert.ok(def);assert.equal(def.sourceQuest,source.name);assert.deepEqual(def.objectives.map(o=>o.id),Object.keys(source.objectives));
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
 assert.ok(def);assert.equal(def.sourceQuest,source.name);assert.deepEqual(Object.keys(source.objectives),['investigate_the_wards','settle_the_master']);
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
