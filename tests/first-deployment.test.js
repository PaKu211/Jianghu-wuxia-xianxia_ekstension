import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {initialState} from '../src/core/rulesets.js';
import {apply,replay,assertState} from '../src/core/kernel.js';
import {canonical,hashObject} from '../src/core/crypto.js';
import {CampaignRepository,MemoryStorage} from '../src/core/repository.js';
import {getCharacterStart} from '../src/source-systems/character-starts.js';
import {npcPositionAt} from '../src/world/npc-autonomy.js';
import {routeWithinLocation} from '../src/world/geography.js';
import {WORLD_EXPEDITION_LOCATIONS,planWorldExpedition} from '../src/world/world-exploration.js';
import {JOURNEY_QUESTS,journeyQuestView} from '../src/world/journey-quests.js';
import {firstDeploymentView} from '../src/world/first-deployment.js';

const attributes={body:13,agility:13,endurance:13,spirit:13,comprehension:13,presence:11};
const cmd=(s,kind,payload={},over={})=>({campaignId:s.campaignId,branchId:s.branchId,commandId:`deployment_${s.revision}_${kind}`,actorId:'pc_001',origin:'manual-ui',expectedRevision:s.revision,kind,payload,...over});
async function setup({repo=null}={}){
 const genesis=repo?(await repo.create()).state:await initialState(),events=[];let state=genesis;
 const run=async(kind,payload={},over={})=>{const command=cmd(state,kind,payload,over),result=repo?await repo.dispatch(command):await apply(state,command);assert.ok(result.ok,`${kind}: ${result.code}`);events.push(...result.events);state=result.nextState;return result;};
 const start=getCharacterStart('Hearth and Home');
 await run('CHARACTER_CREATE',{storyStart:start.name,displayName:'Deployment witness',traits:[...start.requiredTraits,...start.suggestedTraits],skills:['Formation Tactics'],attributes,locationId:start.locationId,areaId:start.areaId});
 return {genesis,events,run,get state(){return state;}};
}
async function moveTo(f,area){const p=f.state.actors.pc_001,path=routeWithinLocation(p.locationId,p.areaId,area);assert.ok(path,`${p.locationId}/${p.areaId} → ${area}`);for(const toArea of path.slice(1))await f.run('MOVE_AREA',{toArea});}
async function travelWorldTo(f,destination){
 const route=planWorldExpedition(f.state.actors.pc_001.locationId,destination);assert.ok(route,`No route to ${destination}`);
 for(const toLocation of route.path.slice(1)){const entry=WORLD_EXPEDITION_LOCATIONS[f.state.actors.pc_001.locationId].entryArea;if(entry)await moveTo(f,entry);await f.run('WORLD_EXPEDITION_TRAVEL',{toLocation});}
}
async function meetSergeant(f){
 for(let attempt=0;attempt<8;attempt++){
  const npc=npcPositionAt('Sergeant Jin Soo-Yeon',f.state.logicalTick,{seed:f.state.seed});assert.ok(npc);
  if(f.state.actors.pc_001.locationId!==npc.locationId){await travelWorldTo(f,npc.locationId);continue;}
  await moveTo(f,npc.areaId);
  const current=npcPositionAt(npc.name,f.state.logicalTick,{seed:f.state.seed});
  if(current?.areaId===f.state.actors.pc_001.areaId){await f.run('MEET_NPC',{name:npc.name});return;}
  await f.run('WAIT',{ticks:1});
 }
 throw Error('Could not meet Sergeant Jin Soo-Yeon');
}
async function prepare(f){
 await f.run('WORLD_EXPEDITION_ENABLE');
 await f.run('JOURNEY_QUESTS_ENABLE');
 await travelWorldTo(f,'Iron Gate Fortress');
 f.beforeAcceptanceRevision=f.state.revision;
 await f.run('JOURNEY_QUEST_ACCEPT',{questId:'first-deployment'});
 await meetSergeant(f);
}
async function reachDeployment(f){await travelWorldTo(f,'Spirit Grain Farmlands');await moveTo(f,'Golden Fields');}

test('FD-01 First Deployment preserves source objectives and completes only after the full field event',async()=>{
 const world=JSON.parse(await readFile(new URL('../worldpack/New World.json',import.meta.url),'utf8'));
 const source=world.quests['First Deployment'],event=world.narrativeEvents['nq_first_deployment'];
 const def=JOURNEY_QUESTS['first-deployment'];
 assert.ok(def);
 assert.equal(def.sourceQuest,source.name);
 assert.equal(def.scope,'verified-chapter');
 assert.deepEqual(def.sourceObjectiveIds,Object.keys(source.objectives));
 assert.deepEqual(def.objectives.map(row=>row.id),Object.keys(source.objectives));
 assert.match(source.questStatement,/Spear Wall and Shield-Spear Combination/);
 assert.equal(source.completionCondition.eventId,'nq_first_deployment');
 assert.match(event.beats,/coordinating across species/i);
 assert.match(event.beats,/demonic corruption/i);
 assert.match(event.beats,/formation starts to fail/i);
 assert.match(event.beats,/between holding to Jin's orders and acting independently/i);

 for(const [choice,path,casualties,hpLoss] of [
  ['obey-orders','accept-insignia',2,6],
  ['independent-action','go-own-way',1,10]
 ]){
   const repo=new CampaignRepository(new MemoryStorage()),f=await setup({repo}),beforeWallets=structuredClone(f.state.wallets),beforeInventory=structuredClone(f.state.sourceSystems.inventory);
  await prepare(f);
  const beforeDrill=f.state;
  await f.run('FIRST_DEPLOYMENT_DRILL',{formation:'spear-wall'});
  assert.equal(journeyQuestView(f.state).find(row=>row.id==='first-deployment').objectives[0].completed,0);
  await f.run('FIRST_DEPLOYMENT_DRILL',{formation:'shield-spear-combination'});
  const chapter=journeyQuestView(f.state).find(row=>row.id==='first-deployment');
  assert.equal(chapter.objectives[0].completed,1);
  assert.equal(chapter.objectives[1].completed,0);
  assert.ok(f.state.firstDeployment.drillCompleted.revision>beforeDrill.revision);
  assert.deepEqual(f.state.sourceSystems.training,beforeDrill.sourceSystems.training);
  assert.deepEqual(f.state.sourceSystems.equipped,beforeDrill.sourceSystems.equipped);

  await reachDeployment(f);
  await f.run('FIRST_DEPLOYMENT_START');
  assert.equal(f.state.firstDeployment.run.start.squadSize,4);
  await f.run('FIRST_DEPLOYMENT_RECON');
  assert.equal(f.state.firstDeployment.run.recon.coordinatedSpecies,3);
  assert.equal(f.state.firstDeployment.run.recon.demonicCorruptionObserved,true);
  await f.run('FIRST_DEPLOYMENT_HOLD');
  assert.ok(f.state.firstDeployment.run.formationBreak);
  await f.run('FIRST_DEPLOYMENT_DECIDE',{choice});
  const aftermath=f.state.firstDeployment.run.aftermath;
  assert.equal(aftermath.casualties,casualties);
  assert.equal(f.state.firstDeployment.run.start.hpAtStart-aftermath.playerHpAfter,hpLoss);
  assert.equal(f.state.firstDeployment.run.terminal,null);
  assert.equal(journeyQuestView(f.state).find(row=>row.id==='first-deployment').objectives[1].completed,0);
  await f.run('FIRST_DEPLOYMENT_JUDGMENT',{path});

  const completed=journeyQuestView(f.state).find(row=>row.id==='first-deployment');
  assert.equal(completed.phase,'READY_TO_FILE');
  assert.equal(completed.authoredStoryComplete,true);
  assert.equal(completed.objectives[1].completed,1);
  assert.equal(f.state.firstDeployment.run.terminal.eventId,'nq_first_deployment');
  assert.deepEqual(f.state.firstDeployment.run.terminal.objectives,['finish_the_drill','hold_or_break']);
  assert.equal(f.state.firstDeployment.run.terminal.choice,choice);
  assert.equal(f.state.firstDeployment.run.terminal.path,path);
   assert.equal(f.state.firstDeployment.run.terminal.survived,true);
   const head=await repo.read();
   assert.equal((await repo.verifyReplay()).stateHash,head.stateHash);
   for(const format of ['v1','v2']){
    const target=new CampaignRepository(new MemoryStorage()),bundle=await repo.exportBundle('branch-main',{format});
    const imported=await target.importBundle(bundle);
    assert.equal(imported.stateHash,head.stateHash);
    assert.equal(journeyQuestView((await target.read()).state).find(row=>row.id==='first-deployment').phase,'READY_TO_FILE');
   }
   assert.deepEqual(f.state.wallets,beforeWallets);
  assert.deepEqual(f.state.sourceSystems.inventory,beforeInventory);
   await f.run('JOURNEY_QUEST_CLAIM',{questId:'first-deployment'});
   assert.equal(journeyQuestView(f.state).find(row=>row.id==='first-deployment').phase,'FILED');
   assert.equal(firstDeploymentView(f.state).nextDrill,null);
   assert.deepEqual(await replay(f.genesis,f.events),f.state);
   assertState(f.state);
   await repo.fork({fromRevision:f.beforeAcceptanceRevision,newBranchId:`before-deployment-${choice}`});
   assert.equal((await repo.read(`before-deployment-${choice}`)).state.journeyQuests.records['first-deployment'],undefined);
 }
});

test('FD-02 malformed order, remote drills, forged outcomes and fatal deployment do not complete the source event',async()=>{
 const f=await setup();
 await f.run('JOURNEY_QUESTS_ENABLE');
 await f.run('WORLD_EXPEDITION_ENABLE');
 await travelWorldTo(f,'Iron Gate Fortress');
 await f.run('JOURNEY_QUEST_ACCEPT',{questId:'first-deployment'});
 const before=canonical(f.state);
  let result=await apply(f.state,cmd(f.state,'FIRST_DEPLOYMENT_DRILL',{formation:'shield-spear-combination'}));
  assert.equal(result.ok,false);
  assert.equal(canonical(f.state),before);
  await moveTo(f,'Command Tower');
  const remote=canonical(f.state);
  result=await apply(f.state,cmd(f.state,'FIRST_DEPLOYMENT_DRILL',{formation:'spear-wall'}));
  assert.equal(result.ok,false);
  assert.equal(result.code,'FIRST_DEPLOYMENT_DRILL_LOCATION_REQUIRED');
  assert.equal(canonical(f.state),remote);
  await meetSergeant(f);
  await f.run('FIRST_DEPLOYMENT_DRILL',{formation:'spear-wall'});
  const drillIndex=f.events.findIndex(event=>event.kind==='FIRST_DEPLOYMENT_DRILL');
  const beforeDrill=await replay(f.genesis,f.events.slice(0,drillIndex));
  const counterfeit=structuredClone(f.events[drillIndex]);
  counterfeit.payload.combatCommand.payload.formation='shield-spear-combination';
  delete counterfeit.eventHash;
  counterfeit.eventHash=await hashObject(counterfeit);
  await assert.rejects(replay(beforeDrill,[counterfeit]),/COMBAT_SEMANTIC_REPLAY_DRIFT/);
 const ordered=canonical(f.state);
 result=await apply(f.state,cmd(f.state,'FIRST_DEPLOYMENT_DRILL',{formation:'spear-wall'}));
 assert.equal(result.ok,false);
 assert.equal(canonical(f.state),ordered);
 await f.run('FIRST_DEPLOYMENT_DRILL',{formation:'shield-spear-combination'});
 await reachDeployment(f);
 await f.run('FIRST_DEPLOYMENT_START');
 await f.run('FIRST_DEPLOYMENT_RECON');
 await f.run('FIRST_DEPLOYMENT_HOLD');
 await f.run('CREATOR_RESOURCE',{resource:'hp',operation:'set',amount:1});
 await f.run('FIRST_DEPLOYMENT_DECIDE',{choice:'independent-action'});
 assert.equal(f.state.actors.pc_001.alive,false);
 assert.equal(f.state.firstDeployment.run.aftermath.survived,false);
 assert.equal(f.state.firstDeployment.run.terminal,null);
 assert.equal(journeyQuestView(f.state).find(row=>row.id==='first-deployment').authoredStoryComplete,false);
 const forged=structuredClone(f.state);
 forged.firstDeployment.run.aftermath.casualties=0;
 assert.throws(()=>assertState(forged),/FIRST_DEPLOYMENT_STATE_INVALID/);
 assert.deepEqual(await replay(f.genesis,f.events),f.state);
});
