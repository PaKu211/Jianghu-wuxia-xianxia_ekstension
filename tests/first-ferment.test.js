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
import {npcPositionAt,localScheduledNPCs} from '../src/world/npc-autonomy.js';
import {JOURNEY_QUESTS,journeyQuestView} from '../src/world/journey-quests.js';

const QUEST='Spirit Brewing - The First Ferment';
const JOURNEY_ID='brewing-first-ferment';
const CYCLE_TICKS=72;
const DAY_TICKS=24;
const attributes={body:13,agility:13,endurance:13,spirit:13,comprehension:13,presence:11};
const cmd=(s,kind,payload={},over={})=>({campaignId:s.campaignId,branchId:s.branchId,
 commandId:`first_ferment_${s.revision}_${kind}`,actorId:'pc_001',origin:'manual-ui',
 expectedRevision:s.revision,kind,payload,...over});

async function fixture({repo=null}={}){
 const genesis=repo?(await repo.create()).state:await initialState(),events=[];let state=genesis;
 const run=async(kind,payload={},over={})=>{
  const command=cmd(state,kind,payload,over),result=repo?await repo.dispatch(command):await apply(state,command);
  assert.ok(result.ok,`${kind}: ${result.code}`);events.push(...result.events);state=result.nextState;return result;
 };
 const start=getCharacterStart('Hearth and Home');
 await run('CHARACTER_CREATE',{storyStart:start.name,displayName:'First-ferment witness',
  traits:[...start.requiredTraits,...start.suggestedTraits],skills:['Spirit Brewing'],attributes,
  locationId:start.locationId,areaId:start.areaId});
 return {genesis,events,run,repo,get state(){return state;}};
}
async function moveTo(f,toArea){
 const pc=f.state.actors.pc_001,path=routeWithinLocation(pc.locationId,pc.areaId,toArea);
 assert.ok(path,`${pc.locationId} / ${pc.areaId} → ${toArea}`);
 for(const area of path.slice(1))await f.run('MOVE_AREA',{toArea:area});
}
async function meetYoon(f){
 for(let attempt=0;attempt<12;attempt++){
  const npc=npcPositionAt('Brew Sister Yoon',f.state.logicalTick,{seed:f.state.seed});
  assert.ok(npc);
  if(npc.locationId==='Amber Brew Village'){
   await moveTo(f,npc.areaId);
   if(localScheduledNPCs(f.state,{limit:32}).some(row=>row.name==='Brew Sister Yoon')){
    await f.run('MEET_NPC',{name:'Brew Sister Yoon'});return;
   }
  }
  await f.run('WAIT',{ticks:1});
 }
 throw Error('Brew Sister Yoon fixture did not converge');
}
async function deny(f,kind,payload={},code){
 const before=canonical(f.state),result=await apply(f.state,cmd(f.state,kind,payload));
 assert.equal(result.ok,false,kind);if(code)assert.equal(result.code,code);
 assert.equal(canonical(f.state),before);assert.equal(canonical(result.nextState),before);
 assert.deepEqual(result.events,[]);
}
const row=f=>journeyQuestView(f.state).find(item=>item.id===JOURNEY_ID);
async function startFerment(f,grain='millet'){
 await f.run('SOURCE_EQUIP',{itemId:"Brewer's Fermentation Jar"});
 await f.run('JOURNEY_QUESTS_ENABLE');
 await f.run('JOURNEY_QUEST_ACCEPT',{questId:JOURNEY_ID});
 await meetYoon(f);
 await f.run('FIRST_FERMENT_PREPARE',{grain});
}
async function tendThroughCycle(f){
 const prepared=f.state.firstFerment.prepared.tick;
 await f.run('WAIT',{ticks:prepared+DAY_TICKS-f.state.logicalTick});
 await f.run('FIRST_FERMENT_TEND');
 await f.run('WAIT',{ticks:prepared+2*DAY_TICKS-f.state.logicalTick});
 await f.run('FIRST_FERMENT_TEND');
 await f.run('WAIT',{ticks:prepared+CYCLE_TICKS-f.state.logicalTick});
 await f.run('FIRST_FERMENT_BOTTLE');
}

test('first ferment preserves both authored objectives through real preparation, three-day tend and presentation receipts',async()=>{
 const source=JSON.parse(await readFile(new URL('../worldpack/New World.json',import.meta.url),'utf8'));
 const definition=JOURNEY_QUESTS[JOURNEY_ID];
 assert.ok(definition);
  assert.equal(definition.sourceQuest,QUEST);
  assert.deepEqual(definition.sourceObjectiveIds,['prepare_the_jar','finish_the_ferment']);
  assert.equal(definition.scope,'verified-chapter');
 assert.equal(definition.location,'Amber Brew Village');
 assert.deepEqual(definition.objectives.map(objective=>objective.id),Object.keys(source.quests[QUEST].objectives));
 assert.deepEqual(Object.keys(source.quests[QUEST].objectives),['prepare_the_jar','finish_the_ferment']);

 const repository=new CampaignRepository(new MemoryStorage()),f=await fixture({repo:repository});
 assert.equal(f.state.sourceSystems.inventory["Brewer's Fermentation Jar"],1);
 assert.equal(f.state.sourceSystems.inventory['Spirit Grain Sack'],1);
 const assets=canonical({wallets:f.state.wallets,inventory:f.state.inventories,
  sourceInventory:f.state.sourceSystems.inventory,productionEconomy:f.state.productionEconomy??null});
 await startFerment(f,'barley');
 await tendThroughCycle(f);
 await meetYoon(f);
 await f.run('FIRST_FERMENT_PRESENT');
 assert.equal(row(f).phase,'READY_TO_FILE');
 assert.deepEqual(row(f).objectives.map(objective=>[objective.id,objective.completed]),
  [['prepare_the_jar',1],['finish_the_ferment',1]]);
 assert.equal(canonical({wallets:f.state.wallets,inventory:f.state.inventories,
  sourceInventory:f.state.sourceSystems.inventory,productionEconomy:f.state.productionEconomy??null}),assets);
 await f.run('JOURNEY_QUEST_CLAIM',{questId:JOURNEY_ID});
 assert.deepEqual(await replay(f.genesis,f.events),f.state);
 assertState(f.state);
 const head=await repository.read();
 for(const format of ['v1','v2']){
  const target=new CampaignRepository(new MemoryStorage());
  assert.equal((await target.importBundle(await repository.exportBundle('branch-main',{format}))).stateHash,head.stateHash);
  const imported=(await target.read()).state;
  assert.deepEqual(imported.firstFerment,f.state.firstFerment);
  assert.equal(journeyQuestView(imported).find(item=>item.id===JOURNEY_ID).phase,'FILED');
 }
});

test('ferment preparation requires acceptance, real Yoon contact, jar and grain; tending and bottling cannot skip stages',async()=>{
 const f=await fixture();await f.run('SOURCE_EQUIP',{itemId:"Brewer's Fermentation Jar"});
 await deny(f,'FIRST_FERMENT_PREPARE',{grain:'millet'},'FIRST_FERMENT_JOURNEY_REQUIRED');
 await f.run('JOURNEY_QUESTS_ENABLE');await f.run('JOURNEY_QUEST_ACCEPT',{questId:JOURNEY_ID});
 await moveTo(f,'Brew House');
 await deny(f,'FIRST_FERMENT_PREPARE',{grain:'millet'},'FIRST_FERMENT_BREW_SISTER_REQUIRED');
 await meetYoon(f);await f.run('FIRST_FERMENT_PREPARE',{grain:'millet'});
 await deny(f,'FIRST_FERMENT_TEND',{},'FIRST_FERMENT_TEND_WINDOW_REQUIRED');
 await deny(f,'FIRST_FERMENT_BOTTLE',{},'FIRST_FERMENT_TENDING_REQUIRED');
 const prepared=f.state.firstFerment.prepared.tick;
 await f.run('WAIT',{ticks:prepared+DAY_TICKS-f.state.logicalTick});await f.run('FIRST_FERMENT_TEND');
 await deny(f,'FIRST_FERMENT_TEND',{},'FIRST_FERMENT_TEND_WINDOW_REQUIRED');
 await deny(f,'FIRST_FERMENT_BOTTLE',{},'FIRST_FERMENT_TENDING_REQUIRED');
 await f.run('WAIT',{ticks:prepared+2*DAY_TICKS-f.state.logicalTick});await f.run('FIRST_FERMENT_TEND');
 await deny(f,'FIRST_FERMENT_BOTTLE',{},'FIRST_FERMENT_CYCLE_REQUIRED');
});

test('first-ferment actions are local, opt-in, strict and semantic replay protected',async()=>{
 const f=await fixture();
 await deny(f,'FIRST_FERMENT_PREPARE',{grain:'millet'},'FIRST_FERMENT_JOURNEY_REQUIRED');
 await f.run('SOURCE_EQUIP',{itemId:"Brewer's Fermentation Jar"});
 await f.run('JOURNEY_QUESTS_ENABLE');await f.run('JOURNEY_QUEST_ACCEPT',{questId:JOURNEY_ID});
 await meetYoon(f);
 await deny(f,'FIRST_FERMENT_PREPARE',{grain:'rice'},'FIRST_FERMENT_GRAIN_INVALID');
 await f.run('FIRST_FERMENT_PREPARE',{grain:'millet'});
 await deny(f,'FIRST_FERMENT_PREPARE',{grain:'barley'},'FIRST_FERMENT_PREPARE_UNAVAILABLE');
 const forged=clone(f.state);forged.firstFerment.prepared.grain='barley';
 assert.throws(()=>assertState(forged),/FIRST_FERMENT_STATE_INVALID/);
 const tampered=f.events.map(event=>clone(event)),index=tampered.findIndex(event=>event.kind==='FIRST_FERMENT_PREPARE');
 tampered[index].payload.combatCommand.payload.grain='barley';
 const {eventHash,...body}=tampered[index];tampered[index]=await sealEvent(body);
 await assert.rejects(replay(f.genesis,tampered),/COMBAT_SEMANTIC_REPLAY_DRIFT/);
 assert.deepEqual(await replay(f.genesis,f.events),f.state);
});

test('preparation requires an equipped starter jar and an owned grain sack',async()=>{
 const f=await fixture();await f.run('JOURNEY_QUESTS_ENABLE');
 await f.run('JOURNEY_QUEST_ACCEPT',{questId:JOURNEY_ID});await meetYoon(f);
 await deny(f,'FIRST_FERMENT_PREPARE',{grain:'millet'},'FIRST_FERMENT_JAR_REQUIRED');
 await f.run('SOURCE_EQUIP',{itemId:"Brewer's Fermentation Jar"});
 await f.run('CREATOR_ITEM',{itemId:'Spirit Grain Sack',operation:'remove',quantity:1});
 await deny(f,'FIRST_FERMENT_PREPARE',{grain:'millet'},'FIRST_FERMENT_GRAIN_SACK_REQUIRED');
});

test('presentation requires a fresh post-bottle contact with Brew Sister Yoon',async()=>{
 const f=await fixture();await startFerment(f);await tendThroughCycle(f);
 await deny(f,'FIRST_FERMENT_PRESENT',{},'FIRST_FERMENT_BREW_SISTER_REQUIRED');
 await meetYoon(f);await f.run('FIRST_FERMENT_PRESENT');
 assert.equal(row(f).phase,'READY_TO_FILE');
});
