import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {initialState} from '../src/core/rulesets.js';
import {apply,replay,assertState} from '../src/core/kernel.js';
import {canonical,clone,hashObject} from '../src/core/crypto.js';
import {CampaignRepository,MemoryStorage} from '../src/core/repository.js';
import {getCharacterStart} from '../src/source-systems/character-starts.js';
import {routeWithinLocation} from '../src/world/geography.js';
import {planWorldExpedition,WORLD_EXPEDITION_LOCATIONS} from '../src/world/world-exploration.js';
import {localScheduledNPCs} from '../src/world/npc-autonomy.js';
import {JOURNEY_QUESTS,journeyQuestView} from '../src/world/journey-quests.js';

const attributes={body:13,agility:13,endurance:13,spirit:13,comprehension:13,presence:11};
const QUEST_ID='alchemy-tower-trial';
const HERB='Spirit Herb Bundle';
const CAULDRON='Alchemy Cauldron';
const OBSERVERS=['Divine Qi Researcher Jin','Senior Pill Elder Ryu'];
const cmd=(s,kind,payload={},over={})=>({campaignId:s.campaignId,branchId:s.branchId,commandId:`alchemy_${s.revision}_${kind}`,actorId:'pc_001',origin:'manual-ui',expectedRevision:s.revision,kind,payload,...over});
async function setup(seed='0123456789abcdef0123456789abcdef',repo=null){
 const genesis=repo?(await repo.create({seed})).state:await initialState({seed}),events=[];let state=genesis;
 const run=async(kind,payload={},over={})=>{const command=cmd(state,kind,payload,over),result=repo?await repo.dispatch(command):await apply(state,command);assert.ok(result.ok,`${kind}: ${result.code}`);events.push(...result.events);state=result.nextState;return result;};
 const start=getCharacterStart('Hearth and Home');
 await run('CHARACTER_CREATE',{storyStart:start.name,displayName:'Alchemy witness',traits:[...start.requiredTraits,...start.suggestedTraits],skills:['Alchemy'],attributes,locationId:start.locationId,areaId:start.areaId});
 return {genesis,events,run,get state(){return state;}};
}
async function moveTo(f,toArea){
 const pc=f.state.actors.pc_001,path=routeWithinLocation(pc.locationId,pc.areaId,toArea);
 assert.ok(path,`${pc.locationId} / ${pc.areaId} → ${toArea}`);
 for(const area of path.slice(1))await f.run('MOVE_AREA',{toArea:area});
}
async function travelWorldTo(f,toLocation){
 const route=planWorldExpedition(f.state.actors.pc_001.locationId,toLocation);assert.ok(route);
 for(const location of route.path.slice(1)){
  const entry=WORLD_EXPEDITION_LOCATIONS[f.state.actors.pc_001.locationId].entryArea;
  if(entry)await moveTo(f,entry);
  await f.run('WORLD_EXPEDITION_TRAVEL',{toLocation:location});
 }
}
async function sourceIngredients(f){
 await travelWorldTo(f,'Amber Brew Village');await moveTo(f,'Spring Path');
 for(let i=0;i<4;i++){if(i)await f.run('WAIT',{ticks:16});await f.run('HERB_GATHER');}
 for(let i=0;i<2;i++)await f.run('SOURCE_TRAIN_EXTENDED',{name:'Alchemy'});
 await f.run('SOURCE_EQUIP',{itemId:CAULDRON});
 await f.run('PILL_CRAFT');
}
async function alignForObservers(f){
 const phase=f.state.logicalTick%32;if(phase>11)await f.run('WAIT',{ticks:32-phase});
 assert.ok(OBSERVERS.every(name=>localScheduledNPCs(f.state,{limit:32}).some(n=>n.name===name)));
}
async function readyTrial(seed='0123456789abcdef0123456789abcdef',repo=null){
 const f=await setup(seed,repo);
 for(const kind of ['WORLD_LIFE_ENABLE','WORLD_EXPEDITION_ENABLE','JOURNEY_QUESTS_ENABLE','EXPEDITION_ENABLE','PRODUCTION_ENABLE'])await f.run(kind);
 await travelWorldTo(f,'Celestial Pill Tower');await moveTo(f,'Refinement Tower');
 await f.run('JOURNEY_QUEST_ACCEPT',{questId:QUEST_ID});
 await sourceIngredients(f);
 await travelWorldTo(f,'Celestial Pill Tower');await moveTo(f,'Refinement Tower');
 await alignForObservers(f);
 return f;
}
async function seedFor(revision,level,pattern,preparedTick=0){
 const {alchemyTrialDraw,ALCHEMY_TRIAL_TARGET}=await import('../src/world/alchemy-trial.js');
 let offsets=[0];
 if(pattern==='three-failures'){
  let phase=(preparedTick+8)%32,revisionOffset=0;
  offsets=[];
  for(let i=0;i<3;i++){
   if(i&&phase>=16){revisionOffset++;phase=0;}
   if(i)revisionOffset++;
   offsets.push(revisionOffset);phase=(phase+8)%32;
  }
 }
 for(let i=0;i<10000;i++){
  const seed=i.toString(16).padStart(32,'0');
  const scores=offsets.map(offset=>alchemyTrialDraw(seed,revision+offset)+level);
  if(pattern==='success-first'&&scores[0]>=ALCHEMY_TRIAL_TARGET)return seed;
  if(pattern==='three-failures'&&scores.every(score=>score<ALCHEMY_TRIAL_TARGET))return seed;
 }
 throw Error('No deterministic trial seed found');
}
async function ensureObservers(f){
 const phase=f.state.logicalTick%32;
 if(phase>=16)await f.run('WAIT',{ticks:32-phase});
 assert.ok(OBSERVERS.every(name=>localScheduledNPCs(f.state,{limit:32}).some(n=>n.name===name)));
}

test('Alchemy trial maps the source objectives to Tower preparation and a successful local refinement receipt',async()=>{
  const source=JSON.parse(await readFile(new URL('../worldpack/New World.json',import.meta.url),'utf8')).quests["The Master Alchemist's Trial"];
  const def=JOURNEY_QUESTS[QUEST_ID];
  assert.equal(def.sourceQuest,source.name);assert.equal(def.scope,'verified-chapter');assert.equal(def.location,'Celestial Pill Tower');
  assert.deepEqual(def.sourceObjectiveIds,Object.keys(source.objectives));
  assert.deepEqual(def.objectives.map(x=>x.id),Object.keys(source.objectives));
 assert.deepEqual(def.objectives.map(x=>x.type),['alchemy-trial-preparation','alchemy-trial-refinement']);
 assert.equal(source.objectives.refine_the_pill.text.includes('three observed attempts'),true);
 const sample=await readyTrial(),level=1,revision=sample.state.revision+2,seed=await seedFor(revision,level,'success-first');
 const repo=new CampaignRepository(new MemoryStorage()),f=await readyTrial(seed,repo);
 const accepted=f.state.journeyQuests.records[QUEST_ID].acceptedRevision,herbs=f.state.sourceSystems.inventory[HERB];
 assert.equal(f.state.productionEconomy.crafted,1);assert.equal(f.state.journeyQuests.records[QUEST_ID].evidence.length,0);
 await f.run('TOWER_ALCHEMY_PREPARE');
 assert.deepEqual(f.state.alchemyTrial.prepared.observers,OBSERVERS);
 assert.ok(f.state.alchemyTrial.prepared.revision>accepted);
 assert.deepEqual(f.state.journeyQuests.records[QUEST_ID].evidence.map(x=>x.objectiveId),['source_and_prepare']);
 assert.equal(f.state.sourceSystems.inventory[HERB],herbs);
 await f.run('TOWER_ALCHEMY_ATTEMPT');
 const trial=f.state.alchemyTrial;
 assert.equal(trial.attempts.length,1);assert.equal(trial.attempts[0].result,'refined');
 assert.deepEqual(trial.attempts[0].observedBy,OBSERVERS);
 assert.deepEqual(trial.receipt,{revision:f.state.revision,tick:f.state.logicalTick,attemptRevision:trial.attempts[0].revision,product:'Vitality Condensation Pill',observers:OBSERVERS});
 assert.deepEqual(f.state.journeyQuests.records[QUEST_ID].evidence.map(x=>x.objectiveId),['source_and_prepare','refine_the_pill']);
 assert.equal(journeyQuestView(f.state).find(x=>x.id===QUEST_ID).phase,'READY_TO_FILE');
 assert.equal(f.state.sourceSystems.inventory['Vitality Condensation Pill'],undefined);
 const noReward={wallets:clone(f.state.wallets),sourceSystems:clone(f.state.sourceSystems)};
 await f.run('JOURNEY_QUEST_CLAIM',{questId:QUEST_ID});assert.equal(journeyQuestView(f.state).find(x=>x.id===QUEST_ID).phase,'FILED');
 assert.deepEqual(f.state.wallets,noReward.wallets);assert.deepEqual(f.state.sourceSystems,noReward.sourceSystems);
 const forged=clone(f.state);forged.alchemyTrial.receipt.product='Healing Qi Pill';assert.throws(()=>assertState(forged),/ALCHEMY_TRIAL_STATE_INVALID/);
 const attemptIndex=f.events.findIndex(e=>e.kind==='TOWER_ALCHEMY_ATTEMPT'),event=clone(f.events[attemptIndex]);
 event.payload.changes.push({path:['alchemyTrial','receipt','product'],op:'set',value:'Healing Qi Pill'});delete event.eventHash;event.eventHash=await hashObject(event);
 await assert.rejects(replay(f.genesis,[...f.events.slice(0,attemptIndex),event]));
 assertState(f.state);assert.deepEqual(await replay(f.genesis,f.events),f.state);
 const head=await repo.read();assert.equal((await repo.verifyReplay()).ok,true);
 for(const format of ['v1','v2']){const target=new CampaignRepository(new MemoryStorage()),bundle=await repo.exportBundle('branch-main',{format});assert.equal((await target.importBundle(bundle)).stateHash,head.stateHash);assert.equal((await target.read()).state.alchemyTrial.receipt.product,'Vitality Condensation Pill');}
 const fork=await repo.fork({fromRevision:accepted,newBranchId:'before-tower-trial'});assert.equal(fork.state.alchemyTrial,undefined);
 assert.equal(fork.state.journeyQuests.records[QUEST_ID].acceptedRevision,accepted);
});

test('trial exhaustion is capped at three observed attempts and the ordinary Healing Qi Pill does not substitute',async()=>{
 const sample=await readyTrial(),seed=await seedFor(sample.state.revision+2,1,'three-failures',sample.state.logicalTick+4);
 const f=seed===sample.state.seed?sample:await readyTrial(seed);
 await f.run('TOWER_ALCHEMY_PREPARE');
 const herbsBefore=f.state.sourceSystems.inventory[HERB],qiBefore=f.state.actors.pc_001.qi;
  for(let i=0;i<3;i++){await ensureObservers(f);await f.run('TOWER_ALCHEMY_ATTEMPT');}
  assert.equal(f.state.alchemyTrial.attempts.length,3);
  assert.equal(f.state.sourceSystems.inventory[HERB]??0,herbsBefore-3);
 assert.equal(f.state.actors.pc_001.qi,qiBefore-30);
 assert.equal(f.state.alchemyTrial.terminal.phase,'exhausted');
 assert.equal(f.state.alchemyTrial.receipt,null);
 assert.equal(journeyQuestView(f.state).find(x=>x.id===QUEST_ID).phase,'ACTIVE');
 const exhausted=canonical(f.state),denied=await apply(f.state,cmd(f.state,'TOWER_ALCHEMY_ATTEMPT'));
 assert.equal(denied.ok,false);assert.equal(canonical(denied.nextState),exhausted);assert.deepEqual(denied.events,[]);
 assert.deepEqual(await replay(f.genesis,f.events),f.state);
});

test('preparation requires the real cauldron, trained Alchemy, ingredients, and both local observers',async()=>{
 const f=await readyTrial();
 await f.run('SOURCE_UNEQUIP',{slot:'tool'});
 const before=canonical(f.state),denied=await apply(f.state,cmd(f.state,'TOWER_ALCHEMY_PREPARE'));
 assert.equal(denied.ok,false);assert.equal(canonical(denied.nextState),before);
});

test('each refinement attempt requires both scheduled Tower observers and rejects atomically when absent',async()=>{
 const f=await readyTrial();await f.run('TOWER_ALCHEMY_PREPARE');
 const phase=f.state.logicalTick%32;if(phase<16)await f.run('WAIT',{ticks:16-phase});
 assert.equal(f.state.logicalTick%32,16);
 assert.ok(OBSERVERS.some(name=>!localScheduledNPCs(f.state,{limit:32}).some(n=>n.name===name)));
 const before=canonical(f.state),herbs=f.state.sourceSystems.inventory[HERB],qi=f.state.actors.pc_001.qi;
 const denied=await apply(f.state,cmd(f.state,'TOWER_ALCHEMY_ATTEMPT'));
 assert.equal(denied.ok,false);assert.equal(denied.code,'ALCHEMY_TRIAL_OBSERVERS_REQUIRED');
 assert.equal(canonical(denied.nextState),before);assert.equal(f.state.sourceSystems.inventory[HERB],herbs);assert.equal(f.state.actors.pc_001.qi,qi);
});

test('ingredients gathered before Tower acceptance cannot be credited retroactively',async()=>{
 const f=await setup();
 for(const kind of ['WORLD_LIFE_ENABLE','WORLD_EXPEDITION_ENABLE','JOURNEY_QUESTS_ENABLE','EXPEDITION_ENABLE','PRODUCTION_ENABLE'])await f.run(kind);
 await sourceIngredients(f);await travelWorldTo(f,'Celestial Pill Tower');await moveTo(f,'Refinement Tower');await alignForObservers(f);
 await f.run('JOURNEY_QUEST_ACCEPT',{questId:QUEST_ID});
 const before=canonical(f.state),denied=await apply(f.state,cmd(f.state,'TOWER_ALCHEMY_PREPARE'));
 assert.equal(denied.ok,false);assert.equal(denied.code,'ALCHEMY_TRIAL_INGREDIENTS_REQUIRED');
 assert.equal(canonical(denied.nextState),before);assert.deepEqual(f.state.journeyQuests.records[QUEST_ID].evidence,[]);
});
