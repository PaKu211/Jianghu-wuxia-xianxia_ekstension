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
import {npcPositionAt,localScheduledNPCs} from '../src/world/npc-autonomy.js';
import {skillProgress} from '../src/source-systems/training.js';
import {ALCHEMY_TRIAL_OBSERVERS} from '../src/world/alchemy-trial.js';
import {JOURNEY_QUESTS,journeyQuestView} from '../src/world/journey-quests.js';

const attributes={body:13,agility:13,endurance:13,spirit:13,comprehension:13,presence:11};
const QUEST_ID='pill-tower-initiation-refinement';
const CAULDRON='Alchemy Cauldron';
const cmd=(s,kind,payload={},over={})=>({campaignId:s.campaignId,branchId:s.branchId,commandId:`pill_init_${s.revision}_${kind}`,actorId:'pc_001',origin:'manual-ui',expectedRevision:s.revision,kind,payload,...over});
async function setup(seed='0123456789abcdef0123456789abcdef',repo=null){
 const genesis=repo?(await repo.create({seed})).state:await initialState({seed}),events=[];let state=genesis;
 const run=async(kind,payload={},over={})=>{const command=cmd(state,kind,payload,over),result=repo?await repo.dispatch(command):await apply(state,command);assert.ok(result.ok,`${kind}: ${result.code}`);events.push(...result.events);state=result.nextState;return result;};
 const start=getCharacterStart('Hearth and Home');
 await run('CHARACTER_CREATE',{storyStart:start.name,displayName:'Pill Tower applicant',traits:[...start.requiredTraits,...start.suggestedTraits],skills:['Alchemy'],attributes,locationId:start.locationId,areaId:start.areaId});
 for(const kind of ['WORLD_LIFE_ENABLE','WORLD_EXPEDITION_ENABLE','JOURNEY_QUESTS_ENABLE','EXPEDITION_ENABLE'])await run(kind);
 const route=planWorldExpedition(state.actors.pc_001.locationId,'Celestial Pill Tower');assert.ok(route);
 for(const location of route.path.slice(1)){
  const entry=WORLD_EXPEDITION_LOCATIONS[state.actors.pc_001.locationId].entryArea;
  if(entry){const path=routeWithinLocation(state.actors.pc_001.locationId,state.actors.pc_001.areaId,entry);assert.ok(path);for(const area of path.slice(1))await run('MOVE_AREA',{toArea:area});}
  await run('WORLD_EXPEDITION_TRAVEL',{toLocation:location});
 }
 const path=routeWithinLocation(state.actors.pc_001.locationId,state.actors.pc_001.areaId,'Refinement Tower');assert.ok(path);
 for(const area of path.slice(1))await run('MOVE_AREA',{toArea:area});
 await run('SOURCE_EQUIP',{itemId:CAULDRON});
 await run('SOURCE_TRAIN_EXTENDED',{name:'Alchemy'});
 await run('SOURCE_TRAIN_EXTENDED',{name:'Alchemy'});
 return {genesis,events,run,get state(){return state;}};
}
async function deny(state,kind,payload,code){
 const before=canonical(state),result=await apply(state,cmd(state,kind,payload));
 assert.equal(result.ok,false);assert.equal(result.code,code);assert.equal(canonical(state),before);
 assert.equal(canonical(result.nextState),before);assert.deepEqual(result.events,[]);
}
async function alignObservers(f){
 for(let i=0;i<96;i++){
  if(ALCHEMY_TRIAL_OBSERVERS.every(name=>localScheduledNPCs(f.state,{limit:32}).some(npc=>npc.name===name)))return;
  await f.run('WAIT',{ticks:1});
 }
 assert.fail('Tower examiners did not overlap for the Spirit-grade attempt');
}
async function alignInterviewer(f,name){
 for(let i=0;i<96;i++){
  if(localScheduledNPCs(f.state,{limit:32}).some(npc=>npc.name===name))return;
  await f.run('WAIT',{ticks:1});
 }
 assert.fail(`${name} did not appear for the Pill Tower interview`);
}
async function alignInterviewerAbsent(f,name){
 for(let i=0;i<96;i++){
  if(!localScheduledNPCs(f.state,{limit:32}).some(npc=>npc.name===name))return;
  await f.run('WAIT',{ticks:1});
 }
 assert.fail(`${name} did not leave before the Pill Tower interview denial check`);
}
test('Pill Tower initiation records both pill trials and a judged interview without granting Tower status',async()=>{
 const world=JSON.parse(await readFile(new URL('../worldpack/New World.json',import.meta.url),'utf8'));
 const source=world.quests['Sect Initiation - Celestial Pill Tower'],def=JOURNEY_QUESTS[QUEST_ID];
 assert.ok(def,'the Pill Tower initiation objective needs an evidence-backed Journey chapter');
   assert.equal(def.sourceQuest,source.name);assert.deepEqual(def.sourceObjectiveIds,['refine_the_pill','reach_for_spirit_grade','answer_the_question']);
 assert.equal(def.scope,'preparation');assert.equal(def.location,source.questLocation);
 assert.deepEqual(Object.keys(source.objectives),['refine_the_pill','reach_for_spirit_grade','answer_the_question']);
  assert.deepEqual(def.objectives.map(objective=>objective.id),['refine_the_pill','reach_for_spirit_grade','answer_the_question']);
  assert.equal(def.objectives[0].type,'pill-tower-initiation-refinement');
  assert.equal(def.objectives[1].type,'pill-tower-spirit-grade-attempt');
  assert.equal(def.objectives[2].type,'pill-tower-interview-answer');
  assert.match(source.narrativeEvents?.nq_pilltower_refine?.beats??world.narrativeEvents?.nq_pilltower_refine?.beats,/successfully refine a Qi Condensation Pill/i);
  assert.match(world.narrativeEvents?.nq_pilltower_attempt?.beats,/SUCCESS OR FAILURE DOES NOT MATTER/i);
  assert.match(source.objectives.reach_for_spirit_grade.text,/whatever the result/i);
   assert.match(world.narrativeEvents?.nq_pilltower_question?.beats,/What does transformation mean to you/i);
   assert.match(source.questStatement,/understand alchemy as change rather than power/i);
  assert.match(def.label,/no Tower acceptance or reward is granted/i);

  const {PILL_TOWER_INITIATION_TARGET,PILL_TOWER_INITIATION_SPIRIT_GRADE_QI_COST,PILL_TOWER_INITIATION_INTERVIEWER,pillTowerInitiationDraw}=await import('../src/world/pill-tower-initiation.js');
 const probe=await setup();
 assert.equal(probe.state.actors.pc_001.locationId,source.questLocation);
 assert.equal(probe.state.actors.pc_001.areaId,'Refinement Tower');
 await deny(probe.state,'TOWER_PILL_INITIATION_REFINE',{},'PILL_TOWER_INITIATION_JOURNEY_REQUIRED');
 await probe.run('JOURNEY_QUEST_ACCEPT',{questId:QUEST_ID});
 await probe.run('WAIT',{ticks:32-(probe.state.logicalTick%32)});
 const alchemyLevel=skillProgress(probe.state.sourceSystems.training?.Alchemy?.sessions??0).level;
 const attemptRevision=probe.state.revision+1,attemptTick=probe.state.logicalTick;
 let seed=null;
 for(let i=0;i<100000;i++){
  const candidate=i.toString(16).padStart(32,'0');
  const observed=(tick)=>ALCHEMY_TRIAL_OBSERVERS.every(name=>{
   const npc=npcPositionAt(name,tick,{seed:candidate});
   return npc?.locationId===source.questLocation&&npc.areaId==='Refinement Tower';
  });
  if(pillTowerInitiationDraw(candidate,attemptRevision)+alchemyLevel<PILL_TOWER_INITIATION_TARGET&&
   pillTowerInitiationDraw(candidate,attemptRevision+1)+alchemyLevel>=PILL_TOWER_INITIATION_TARGET&&
    observed(attemptTick)&&observed(attemptTick+8)){seed=candidate;break;}
 }
 assert.ok(seed,'a deterministic failed-then-successful observed trial fixture should exist');
 const repo=new CampaignRepository(new MemoryStorage()),f=await setup(seed,repo);
   await deny(f.state,'TOWER_PILL_INITIATION_REFINE',{},'PILL_TOWER_INITIATION_JOURNEY_REQUIRED');
  await f.run('JOURNEY_QUEST_ACCEPT',{questId:QUEST_ID});
  await f.run('WAIT',{ticks:32-(f.state.logicalTick%32)});
  await deny(f.state,'TOWER_PILL_INITIATION_SPIRIT_GRADE_ATTEMPT',{},'PILL_TOWER_INITIATION_REFINEMENT_REQUIRED');
 assert.equal(f.state.revision,probe.state.revision);assert.equal(f.state.logicalTick,probe.state.logicalTick);
  assert.deepEqual(journeyQuestView(f.state).find(row=>row.id===QUEST_ID).objectives.map(objective=>objective.completed),[0,0,0]);

 const assets=canonical({wallets:f.state.wallets,inventory:f.state.sourceSystems.inventory});
 const first=await f.run('TOWER_PILL_INITIATION_REFINE');
 assert.equal(f.state.pillTowerInitiation.attempts[0].result,'failed');
 assert.equal(f.state.pillTowerInitiation.receipt,null);
 assert.equal(journeyQuestView(f.state).find(row=>row.id===QUEST_ID).objectives[0].completed,0);
 assert.equal(first.events.length,1);
 const side=await repo.fork({fromRevision:f.state.revision,newBranchId:'pill-tower-side'});
 assert.equal(side.state.pillTowerInitiation.receipt,null);
 const before=f.state,second=await f.run('TOWER_PILL_INITIATION_REFINE');
 const attempt=f.state.pillTowerInitiation.attempts[1];
 assert.equal(attempt.revision,before.revision+1);assert.equal(attempt.tick,f.state.logicalTick);
 assert.equal(attempt.result,'refined');
  assert.equal(f.state.pillTowerInitiation.receipt.product,'Qi Condensation Pill');
  assert.deepEqual(f.state.journeyQuests.records[QUEST_ID].evidence.map(row=>row.objectiveId),['refine_the_pill']);
  assert.deepEqual(journeyQuestView(f.state).find(row=>row.id===QUEST_ID).objectives.map(objective=>objective.completed),[1,0,0]);
  assert.equal(journeyQuestView(f.state).find(row=>row.id===QUEST_ID).authoredStoryComplete,false);
 assert.equal(f.state.sourceSystems.inventory['Qi Condensation Pill'],undefined);
  assert.equal(canonical({wallets:f.state.wallets,inventory:f.state.sourceSystems.inventory}),assets);
  assert.equal(second.events.length,1);
  await alignObservers(f);
  const beforeSpiritAttempt=f.state,spiritAttempt=await f.run('TOWER_PILL_INITIATION_SPIRIT_GRADE_ATTEMPT');
  const grade=f.state.pillTowerInitiation.spiritGradeAttempt;
  assert.equal(grade.revision,beforeSpiritAttempt.revision+1);assert.equal(grade.tick,f.state.logicalTick);
  assert.equal(grade.result,'failed','failure is still a genuine source-valid attempt');
  assert.equal(grade.qiSpent,PILL_TOWER_INITIATION_SPIRIT_GRADE_QI_COST);
  assert.equal(f.state.actors.pc_001.qi,beforeSpiritAttempt.actors.pc_001.qi-grade.qiSpent);
  assert.deepEqual(f.state.journeyQuests.records[QUEST_ID].evidence.map(row=>row.objectiveId),['refine_the_pill','reach_for_spirit_grade']);
  assert.deepEqual(journeyQuestView(f.state).find(row=>row.id===QUEST_ID).objectives.map(objective=>objective.completed),[1,1,0]);
  assert.equal(journeyQuestView(f.state).find(row=>row.id===QUEST_ID).authoredStoryComplete,false);
  assert.equal(f.state.sourceSystems.inventory['Spirit-grade Pill'],undefined);
  assert.equal(canonical({wallets:f.state.wallets,inventory:f.state.sourceSystems.inventory}),assets);
  assert.equal(spiritAttempt.events.length,1);
   await deny(f.state,'TOWER_PILL_INITIATION_SPIRIT_GRADE_ATTEMPT',{},'PILL_TOWER_INITIATION_SPIRIT_GRADE_COMPLETE');
  await alignInterviewerAbsent(f,PILL_TOWER_INITIATION_INTERVIEWER);
  await deny(f.state,'TOWER_PILL_INITIATION_ANSWER',{answer:'change'},'PILL_TOWER_INITIATION_INTERVIEWER_REQUIRED');
  await deny(f.state,'TOWER_PILL_INITIATION_ANSWER',{answer:'might'},'PILL_TOWER_INITIATION_PAYLOAD_INVALID');
  await alignInterviewer(f,PILL_TOWER_INITIATION_INTERVIEWER);
  const beforeInterview=f.state,wrongBranch=await repo.fork({fromRevision:beforeInterview.revision,newBranchId:'pill-interview-wrong'});
  const wrong=await repo.dispatch(cmd(wrongBranch.state,'TOWER_PILL_INITIATION_ANSWER',{answer:'power'}));
  assert.ok(wrong.ok,wrong.code);
  assert.equal(wrong.nextState.pillTowerInitiation.interview.judgment,'rejected');
  assert.deepEqual(wrong.nextState.journeyQuests.records[QUEST_ID].evidence.map(row=>row.objectiveId),['refine_the_pill','reach_for_spirit_grade','answer_the_question']);
  assert.equal(journeyQuestView(wrong.nextState).find(row=>row.id===QUEST_ID).authoredStoryComplete,false);
   const answer=await f.run('TOWER_PILL_INITIATION_ANSWER',{answer:'change'});
   assert.equal(f.state.pillTowerInitiation.interview.answer,'change');
  assert.equal(f.state.pillTowerInitiation.interview.judgment,'accepted');
  assert.deepEqual(f.state.journeyQuests.records[QUEST_ID].evidence.map(row=>row.objectiveId),['refine_the_pill','reach_for_spirit_grade','answer_the_question']);
  assert.deepEqual(journeyQuestView(f.state).find(row=>row.id===QUEST_ID).objectives.map(objective=>objective.completed),[1,1,1]);
  assert.equal(journeyQuestView(f.state).find(row=>row.id===QUEST_ID).authoredStoryComplete,false);
  assert.equal(canonical({wallets:f.state.wallets,inventory:f.state.sourceSystems.inventory}),assets);
  assert.equal(answer.events.length,1);
  await deny(f.state,'TOWER_PILL_INITIATION_ANSWER',{answer:'profit'},'PILL_TOWER_INITIATION_INTERVIEW_COMPLETE');
  await assert.rejects(async()=>{const forged=clone(f.state);forged.pillTowerInitiation.receipt.product='Vitality Condensation Pill';assertState(forged);},/PILL_TOWER_INITIATION_STATE_INVALID/);
  await assert.rejects(async()=>{const forged=clone(f.state);forged.pillTowerInitiation.spiritGradeAttempt.result='spirit-grade';assertState(forged);},/PILL_TOWER_INITIATION_STATE_INVALID/);
  await assert.rejects(async()=>{const forged=clone(f.state);forged.pillTowerInitiation.interview.judgment='rejected';assertState(forged);},/PILL_TOWER_INITIATION_STATE_INVALID/);
 assert.deepEqual(await replay(f.genesis,f.events),f.state);
 const sideState=(await repo.read('pill-tower-side')).state;
 assert.equal(sideState.pillTowerInitiation.attempts.length,1);assert.equal(sideState.pillTowerInitiation.receipt,null);
  assert.equal((await repo.verifyReplay('pill-tower-side')).stateHash,(await repo.read('pill-tower-side')).stateHash);
  assert.equal((await repo.verifyReplay('pill-interview-wrong')).stateHash,(await repo.read('pill-interview-wrong')).stateHash);
 const head=(await repo.read()).stateHash;
 for(const format of ['v1','v2']){
  const restored=new CampaignRepository(new MemoryStorage());
  assert.equal((await restored.importBundle(await repo.exportBundle('branch-main',{format}))).stateHash,head);
  assert.deepEqual((await restored.read()).state,f.state);
  assert.equal((await restored.verifyReplay()).stateHash,head);
 }

 const eventIndex=f.events.findIndex(event=>event.kind==='TOWER_PILL_INITIATION_REFINE'&&event.payload.changes.some(change=>
  change.path[0]==='pillTowerInitiation'&&(change.path[1]==='receipt'||(change.path.length===1&&change.value?.receipt))));
 assert.ok(eventIndex>=0);
 const event=clone(f.events[eventIndex]);
 const receiptPatch=event.payload.changes.find(change=>change.path[0]==='pillTowerInitiation'&&
  (change.path[1]==='receipt'||(change.path.length===1&&change.value?.receipt)));
 if(receiptPatch.path.length===1)receiptPatch.value.receipt.product='Vitality Condensation Pill';
 else receiptPatch.value.product='Vitality Condensation Pill';
  delete event.eventHash;event.eventHash=await hashObject(event);
  await assert.rejects(replay(f.genesis,[...f.events.slice(0,eventIndex),event,...f.events.slice(eventIndex+1)]),/PILL_TOWER_INITIATION_STATE_INVALID|COMBAT_SEMANTIC_REPLAY_DRIFT/);
  const gradeEventIndex=f.events.findIndex(row=>row.kind==='TOWER_PILL_INITIATION_SPIRIT_GRADE_ATTEMPT');
  assert.ok(gradeEventIndex>=0);
  const gradeEvent=clone(f.events[gradeEventIndex]);
  const gradePatch=gradeEvent.payload.changes.find(change=>change.path[0]==='pillTowerInitiation'&&change.path[1]==='spiritGradeAttempt');
  assert.ok(gradePatch);
  if(gradePatch.path.length===2)gradePatch.value.result='spirit-grade';
  else if(gradePatch.path.length===3)gradePatch.value='spirit-grade';
  else assert.fail(`unexpected Spirit-grade event patch: ${gradePatch.path.join('.')}`);
  delete gradeEvent.eventHash;gradeEvent.eventHash=await hashObject(gradeEvent);
  await assert.rejects(replay(f.genesis,[...f.events.slice(0,gradeEventIndex),gradeEvent,...f.events.slice(gradeEventIndex+1)]),/PILL_TOWER_INITIATION_STATE_INVALID|COMBAT_SEMANTIC_REPLAY_DRIFT/);
  const answerEventIndex=f.events.findIndex(row=>row.kind==='TOWER_PILL_INITIATION_ANSWER');
  assert.ok(answerEventIndex>=0);
  const answerEvent=clone(f.events[answerEventIndex]);
  const answerPatch=answerEvent.payload.changes.find(change=>change.path[0]==='pillTowerInitiation'&&change.path[1]==='interview');
  assert.ok(answerPatch);
  if(answerPatch.path.length===2)answerPatch.value.answer='power';
  else if(answerPatch.path.length===3)answerPatch.value='power';
  else assert.fail(`unexpected interview event patch: ${answerPatch.path.join('.')}`);
  delete answerEvent.eventHash;answerEvent.eventHash=await hashObject(answerEvent);
  await assert.rejects(replay(f.genesis,[...f.events.slice(0,answerEventIndex),answerEvent,...f.events.slice(answerEventIndex+1)]),/PILL_TOWER_INITIATION_STATE_INVALID|COMBAT_SEMANTIC_REPLAY_DRIFT/);
});
