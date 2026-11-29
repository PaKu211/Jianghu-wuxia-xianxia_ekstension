import {getCharacterStart} from '../src/source-systems/character-starts.js';
import {getExtendedStart,requiredTraitsV2} from '../src/source-systems/extended-starts.js';
import {routeWithinLocation} from '../src/world/geography.js';
import {skillProgress} from '../src/source-systems/training.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {CampaignRepository,MemoryStorage} from '../src/core/repository.js';
import {apply,assertState,replay} from '../src/core/kernel.js';
import {clone,canonical} from '../src/core/crypto.js';
import {roll} from '../src/core/rng.js';
import {sealEvent} from '../src/core/event-contracts.js';
import {changes} from '../src/core/state-patch.js';
import {npcCombatCandidates,npcCombatView} from '../src/world/npc-combat.js';
import {localScheduledNPCs} from '../src/world/npc-autonomy.js';
import {PUBLIC_NPC_COMBAT} from '../src/world/npc-combat-index.js';
import {parseGMJSON,parseExplicitPlayerAction,gmModelPrompt,stageGMProposal,approveGMProposal,applyCreatorProposal} from '../src/ai/gm-orchestrator.js';
const attrs={body:13,agility:13,endurance:13,spirit:13,comprehension:13,presence:11};
const def={abilityId:'npc-test-strike',name:'Test Hammer',description:'A bounded physical technique.',effect:'damage_physical',amount:1000000,qiCost:0,cooldown:1};
const command=(s,kind,payload={},extra={})=>({commandId:'npc_test_'+s.revision+'_'+kind,campaignId:s.campaignId,branchId:s.branchId,actorId:'pc_001',origin:'manual-ui',expectedRevision:s.revision,kind,payload,...extra});
async function face(s,desired,index=0){for(let n=0;n<1000;n++){const commandId=`npc_${s.revision}_${index}_${desired}_${n}`;if((await roll({seed:s.seed,branchId:s.branchId,commandId,drawIndex:index})).face===desired)return {commandId};}throw Error('NO_TEST_ROLL');}
async function fixture(id='npc-test',enabled=true,recovery=false,story=null){
 const storage=new MemoryStorage(),repo=new CampaignRepository(storage);let s=(await repo.create({campaignId:id,seed:'0123456789abcdef0123456789abcdef'})).state;
 async function go(kind,payload={},extra={}){const c=command(s,kind,payload,extra),r=await repo.dispatch(c);assert.ok(r.ok,kind+': '+r.code);s=r.nextState;return {r,c};}
 async function deny(kind,payload,code,extra={}){const h=(await repo.read()).stateHash,r=await repo.dispatch(command(s,kind,payload,extra));assert.equal(r.ok,false,kind);if(code)assert.equal(r.code,code,kind);assert.equal((await repo.read()).stateHash,h);return r;}
 if(story){const p=getCharacterStart(story),q=getExtendedStart(story);if(p)await go('CHARACTER_CREATE',{storyStart:story,displayName:'Group witness',traits:[...p.requiredTraits],skills:story==='Hearth and Home'?['Qi Circulation','Alchemy']:['Qi Circulation'],attributes:attrs,locationId:p.locationId,areaId:p.areaId});else await go('CHARACTER_CREATE_V2',{version:2,storyStart:story,displayName:'Group witness',realmId:q.suggestedRealm,traits:requiredTraitsV2(story,q.suggestedRealm),skills:['Qi Circulation'],attributes:attrs,locationId:q.locationId,areaId:q.areaOptions[0]??null});}else{await go('SOURCE_ATTACH',{storyStart:'The Heavens Take Notice',traits:[],skills:['Qi Circulation','Sword Art','Fist Technique']});await go('SOURCE_ASSIGN_ATTRIBUTES',{attributes:attrs});await go('SOURCE_ENABLE_PROGRESSION');}await go('COMBAT_POWER_ENABLE');await go('STUDIO_ENABLE');if(recovery){await go('RPG_ENABLE');await go('RESOURCE_RECOVERY_ENABLE');}if(enabled)await go('NPC_COMBAT_ENABLE');await go('CREATOR_DEFINE_ABILITY',def);
 return {storage,repo,go,deny,get s(){return s;},async refresh(){s=(await repo.read()).state;}};
}
const custom=async(f,id='test-rival')=>{await f.go('CREATOR_DEFINE_NPC',{npcId:id,name:'Rival '+id,role:'Wanderer',description:'Explicit custom fixture'});return 'encnpc_c_'+id;};
const begin=(f,id,stakes='hostile')=>f.go('NPC_COMBAT_BEGIN',{npcId:id,stakes});
const cast=async(f,id)=>f.go('STUDIO_CAST_TARGET',{abilityId:def.abilityId,targetId:id},await face(f.s,20));
async function verify(f){const head=(await f.repo.read()).stateHash;assert.equal((await f.repo.verifyReplay()).stateHash,head);for(const format of ['v1','v2']){const restored=new CampaignRepository(new MemoryStorage()),r=await restored.importBundle(await f.repo.exportBundle('branch-main',{format}));assert.equal(r.stateHash,head);assert.equal((await restored.verifyReplay()).stateHash,head);}}
const proposal=(version,kind,payload)=>parseGMJSON(JSON.stringify({version,action:{kind,payload}}));
import {activeGroup,groupDraw,pendingEnemies} from '../src/world/npc-party.js';
const group=f=>f.s.npcCombat.party.encounter;
const payload=(a,b,c='none',ally='none')=>({npcId:a,secondId:b,thirdId:c,companionId:ally});
const start=(f,a,b,c='none',ally='none')=>f.go('NPC_GROUP_BEGIN',payload(a,b,c,ally));
const focus=(f,id)=>f.go('NPC_GROUP_FOCUS',{targetId:id});
async function partyFixture(id,recovery=false,enable=true,story=null){const f=await fixture(id,true,recovery,story);await f.go('NPC_TACTICS_ENABLE');await f.go('NPC_SOCIAL_ENABLE');if(enable)await f.go('NPC_GROUP_ENABLE');return f;}
async function faces(s,checks){for(let i=0;i<40000;i++){const commandId=`group_roll_${s.revision}_${i}`;let good=true;for(const [drawIndex,predicate] of checks)if(!predicate((await roll({seed:s.seed,branchId:s.branchId,commandId,drawIndex})).face)){good=false;break;}if(good)return {commandId};}throw Error('NO_TEST_ROLL');}
const meet=(f,id)=>f.go('STUDIO_MEET',{npcId:id.slice(9)});
const recruit=(f,id)=>f.go('NPC_PARTY_RECRUIT',{npcId:id});
const dismiss=(f,id)=>f.go('NPC_PARTY_DISMISS',{npcId:id});
const profile=(f,id,abilities=['Basic Iron Fist'],realmId='Qi Condensation')=>f.go('CREATOR_NPC_PROFILE',{npcId:id,realmId,abilities});
async function rosterFixture(id,story='Iron Body Acolyte'){const f=await partyFixture(id,false,true,story);await f.go('NPC_PARTY_ENABLE');return f;}
const roster=f=>f.s.npcCombat.roster;
const actor=(f,id)=>f.s.actors[id];

import {npcLoadout} from '../src/world/npc-roster.js';
import {trainingCap,trainingComplete} from '../src/world/npc-cultivation.js';
const train=(f,id)=>f.go('NPC_TRAINING_START',{npcId:id});
const pause=(f,id)=>f.go('NPC_TRAINING_PAUSE',{npcId:id});
const record=(f,id)=>f.s.npcCombat.cultivation.records[id];
async function trainee(f,id,realm){const a=await custom(f,id);if(realm)await profile(f,a,[],realm);await meet(f,a);await recruit(f,a);return a;}
async function trainingFixture(id){const f=await rosterFixture(id);await f.go('NPC_TRAINING_ENABLE');return f;}
const nextSlot=t=>t+8;
async function advanceTo(f,tick){while(f.s.logicalTick<tick)await f.go('WAIT',{ticks:Math.min(1000,tick-f.s.logicalTick)});}
import {npcResourceCount,FOUNDATION_PILL} from '../src/world/npc-resources.js';
const res=f=>f.s.npcCombat.resources;
const bag=(f,id,item)=>npcResourceCount(res(f),id,item);
const give=(f,id,itemId,quantity=1)=>f.go('NPC_RESOURCE_GIVE',{npcId:id,itemId,quantity});
const take=(f,id,itemId,quantity=1)=>f.go('NPC_RESOURCE_RETURN',{npcId:id,itemId,quantity});
const grant=(f,itemId,quantity)=>f.go('CREATOR_ITEM',{itemId,operation:'add',quantity});
async function resourceFixture(id){const f=await trainingFixture(id);await f.go('NPC_RESOURCES_ENABLE');return f;}
const qty=(f,item)=>f.s.sourceSystems.inventory[item]??0;
import {NPC_ACTIVITY_TERMS as T} from '../src/world/npc-activity.js';
const work=f=>f.s.npcCombat.activity;
const task=(f,id)=>work(f).records[id];
const workStart=(f,id)=>f.go('NPC_ACTIVITY_START',{npcId:id});
const workPause=(f,id)=>f.go('NPC_ACTIVITY_PAUSE',{npcId:id});
const herb=T.item;
async function moveTo(f,to){const pc=f.s.actors.pc_001,path=routeWithinLocation(pc.locationId,pc.areaId,to);assert.ok(path);for(const toArea of path.slice(1))await f.go('MOVE_AREA',{toArea});}
async function workFixture(id,enable=true){const f=await partyFixture(id,false,true,'Hearth and Home');await f.go('NPC_PARTY_ENABLE');await f.go('NPC_TRAINING_ENABLE');await f.go('NPC_RESOURCES_ENABLE');if(enable)await f.go('NPC_ACTIVITY_ENABLE');await moveTo(f,'Spring Path');return f;}
const setupWorker=(f,slug)=>trainee(f,slug,'Qi Condensation');

import {npcGoalDecision,npcGoalStatus,localNpcGoals} from '../src/world/npc-goals.js';
import {adaptiveGMPlan} from '../src/ai/gm-proposal.js';
import {composeNarratorContext} from '../src/world/context.js';
const setGoal=(f,id,mode,target)=>f.go('NPC_GOAL_SET',{npcId:id,mode,target});
async function goalsFixture(id='goals-fixture',enable=true){const f=await workFixture(id);const a=await setupWorker(f,'motivated-worker');await train(f,a);await workStart(f,a);if(enable)await f.go('NPC_GOALS_ENABLE');return {f,a};}
const stateParts=(f,a)=>({actor:actor(f,a),level:record(f,a).level,progress:record(f,a).progress,sessions:record(f,a).sessions,trainingCredit:record(f,a).credit,workCredit:task(f,a).credit,harvested:task(f,a).harvested,stock:bag(f,a,herb),pool:work(f).pool});
import {npcStoryView,npcStoryJournal,validStoryId} from '../src/world/npc-story.js';
import {familiarityAt} from '../src/world/life.js';
const story=f=>f.s.npcCombat.story;
const opportunity=(f,kind,id)=>{const row=npcStoryView(f.s).opportunities.find(x=>x.kind===kind&&x.npcId===id);assert.ok(row,`missing ${kind} ${id}`);return row.id;};
const follow=(f,threadId)=>f.go('NPC_STORY_FOLLOW',{threadId});
async function storyFixture(id){const {f,a}=await goalsFixture(id);await f.go('NPC_STORY_ENABLE');return {f,a};}
const thread=(f,id)=>story(f).threads[id];

test('STORY-01 exact local goal, verified completion without reward, immutable closure',async()=>{
 const {f,a}=await storyFixture('story-goal');await setGoal(f,a,'balanced',12);const id=opportunity(f,'goal',a),tick=f.s.logicalTick,wallet=clone(f.s.wallets.pc_001),inventory=clone(f.s.sourceSystems.inventory);await follow(f,id);assert.equal(f.s.logicalTick,tick);assert.equal(thread(f,id).status,'open');assert.deepEqual(f.s.wallets.pc_001,wallet);assert.deepEqual(f.s.sourceSystems.inventory,inventory);await f.deny('NPC_STORY_FOLLOW',{threadId:id},'NPC_STORY_ALREADY_TRACKED');await f.deny('NPC_STORY_ABANDON',{threadId:id,complete:true},'NPC_STORY_ACTION_INVALID');await f.go('WAIT',{ticks:79});assert.equal(thread(f,id).status,'open');await f.go('WAIT',{ticks:1});assert.equal(thread(f,id).status,'resolved');assert.equal(thread(f,id).closedRevision,f.s.revision);assert.deepEqual(f.s.wallets.pc_001,wallet);assert.deepEqual(f.s.sourceSystems.inventory,inventory);const snapshot=clone(thread(f,id));await take(f,a,herb);assert.deepEqual(thread(f,id),snapshot);await f.deny('NPC_STORY_FOLLOW',{threadId:id},'NPC_STORY_ALREADY_TRACKED');await verify(f);
});
test('STORY-02 remote advancement is not revealed until a living co-present observation',async()=>{
 const {f,a}=await storyFixture('story-remote');await setGoal(f,a,'cultivate',12);const id=opportunity(f,'goal',a);await follow(f,id);await dismiss(f,a);await moveTo(f,'Market Square');await f.go('WAIT',{ticks:64});assert.equal(record(f,a).level,12);assert.equal(thread(f,id).status,'open');assert.equal(localNpcGoals(f.s).length,0);assert.equal(npcStoryView(f.s).opportunities.length,0);assert.ok(composeNarratorContext(f.s,{budgetTokens:1400}).text.includes('goal open cultivate 12'));assert.ok(!composeNarratorContext(f.s,{budgetTokens:1400}).text.includes('[NPC_GOAL_DATA]'));await moveTo(f,'Spring Path');assert.equal(thread(f,id).status,'resolved');assert.equal(thread(f,id).closedRevision,f.s.revision);await verify(f);
});
test('STORY-03 superseded and abandoned threads do not change underlying goal or reopen',async()=>{
 const {f,a}=await storyFixture('story-choices');await setGoal(f,a,'cultivate',13);const old=opportunity(f,'goal',a);await follow(f,old);await setGoal(f,a,'cultivate',12);assert.equal(thread(f,old).status,'superseded');const next=opportunity(f,'goal',a);assert.notEqual(old,next);await follow(f,next);const g=clone(f.s.npcCombat.goals);await f.go('NPC_STORY_ABANDON',{threadId:next});assert.equal(thread(f,next).status,'abandoned');assert.deepEqual(f.s.npcCombat.goals,g);await f.go('WAIT',{ticks:64});assert.equal(record(f,a).level,12);assert.equal(thread(f,next).status,'abandoned');await f.deny('NPC_STORY_ABANDON',{threadId:next},'NPC_STORY_NOT_OPEN');await verify(f);
});
test('STORY-04 review gates, stale identity, failed writes, replay tamper and fork isolation',async()=>{
 const {f,a}=await goalsFixture('story-integrity');await f.deny('NPC_STORY_ENABLE',{},'NPC_COMBAT_PLAYER_REQUIRED',{origin:'ai-model'});assert.throws(()=>proposal(3,'NPC_STORY_ENABLE',{}));assert.throws(()=>proposal(4,'NPC_STORY_FOLLOW',{threadId:'goal:encnpc_c_ally:2'}));assert.throws(()=>proposal(3,'NPC_STORY_FOLLOW',{threadId:'fake'}));await f.go('NPC_STORY_ENABLE');await setGoal(f,a,'cultivate',12);const stale=opportunity(f,'goal',a);await setGoal(f,a,'cultivate',13);await f.deny('NPC_STORY_FOLLOW',{threadId:stale},'NPC_STORY_NOT_LOCAL_OR_CURRENT');const id=opportunity(f,'goal',a);assert.ok(validStoryId(id));const p=proposal(3,'NPC_STORY_FOLLOW',{threadId:id}),plan=adaptiveGMPlan(f.s,'Follow the story thread for motivated-worker');assert.ok(plan.allowedKinds.includes('NPC_STORY_FOLLOW'));assert.ok(!plan.allowedKinds.includes('NPC_STORY_ABANDON'));assert.ok(plan.prompt.includes(id));const old=f.s,beforeHash=(await f.repo.read()).stateHash;const stage=await stageGMProposal(f.s,p);assert.ok(stage.ok,stage.code);f.storage.failOn='head/branch-main';await assert.rejects(approveGMProposal(f.repo,stage),/INJECTED_STORAGE_FAILURE/);f.storage.failOn=null;assert.equal((await f.repo.read()).stateHash,beforeHash);const r=await approveGMProposal(f.repo,stage);assert.ok(r.ok,r.code);await f.refresh();assert.ok((await f.repo.dispatch(stage.command)).duplicate);const branch=await f.repo.fork({fromRevision:old.revision,newBranchId:'story-fork'});assert.deepEqual(branch.state.npcCombat.story.threads,{});const b=await f.repo.dispatch(command(branch.state,'NPC_STORY_FOLLOW',{threadId:id}));assert.ok(b.ok,b.code);assert.equal((await f.repo.verifyReplay('story-fork')).stateHash,b.stateHash);assert.equal((await f.repo.read()).stateHash,r.stateHash);
 const forged=clone(r.nextState);forged.npcCombat.story.threads[id].mode='balanced';assertState(forged);const {eventHash,...body}=clone(r.events[0]);body.payload.changes=changes(old,forged).filter(x=>!['revision','eventHeadHash'].includes(x.path[0]));await assert.rejects(async()=>replay(old,[await sealEvent(body)]),/SEMANTIC_REPLAY_DRIFT/);await verify(f);
});
test('STORY-05 direct grievance cannot be cleared by cheat death and revival; reconciliation resolves',async()=>{
 const {f}=await storyFixture('story-grievance');const a=await custom(f,'story-rival');await begin(f,a,'hostile');await f.go('NPC_COMBAT_RETREAT');const id=opportunity(f,'grievance',a);await follow(f,id);await f.go('CREATOR_NPC_VITALS',{npcId:a,hp:0,qi:0});assert.equal(thread(f,id).status,'open');await f.go('CREATOR_NPC_VITALS',{npcId:a,hp:1,qi:0});await f.go('WAIT',{ticks:8});await f.go('NPC_RECONCILE',{npcId:a});assert.equal(thread(f,id).status,'resolved');assert.equal(f.s.npcCombat.tactics.memory[a].hostile,1);assert.deepEqual(f.s.npcCombat.rewards,{});await verify(f);
});
test('STORY-06 unreported kill offers no report thread; local report and actual mediation resolve',async()=>{
 const f=await partyFixture('story-report',false,true,'Iron Body Acolyte');await f.go('NPC_PARTY_ENABLE');await f.go('NPC_TRAINING_ENABLE');await f.go('NPC_RESOURCES_ENABLE');await f.go('NPC_ACTIVITY_ENABLE');await f.go('NPC_GOALS_ENABLE');await f.go('NPC_STORY_ENABLE');await f.go('WORLD_LIFE_ENABLE');await f.go('RELATIONSHIPS_ENABLE');const victim='encnpc_a_074',witness='encnpc_a_185',name='Monk Jin-Tae';const home=async()=>{if(!localScheduledNPCs(f.s,{limit:32}).some(n=>n.name===name))await f.go('WAIT',{ticks:32-f.s.logicalTick%32});assert.ok(localScheduledNPCs(f.s,{limit:32}).some(n=>n.name===name));};await begin(f,victim,'hostile');await cast(f,victim);assert.equal(f.s.npcCombat.lastOutcome.outcome,'kill');assert.ok(!npcStoryView(f.s).opportunities.some(r=>r.kind==='report'));await home();await f.go('MEET_NPC',{name});await home();await f.go('NPC_CONFLICT_REPORT',{npcId:victim,witnessId:witness});await home();const id=opportunity(f,'report',victim),earned=clone(f.s.npcCombat.rewards[victim]);await follow(f,id);assert.equal(thread(f,id).status,'open');await f.go('WAIT',{ticks:24});await home();for(let i=0;i<3;i++){await home();await f.go('SOCIAL_APPROACH',{name,topic:'greeting'});if(i<2)await f.go('WAIT',{ticks:4});}assert.ok(familiarityAt(f.s,name)>=3);await home();await f.go('NPC_CONFLICT_MEDIATE',{npcId:victim});assert.equal(thread(f,id).status,'resolved');assert.deepEqual(f.s.npcCombat.rewards[victim],earned);await verify(f);
});

test('STORY-07 deterministic multi-NPC threads across supersede, abandon, travel and verified closure',async()=>{
 async function run(){
  const f=await workFixture('story-mixed');await f.go('NPC_GOALS_ENABLE');await f.go('NPC_STORY_ENABLE');
  for(let i=0;i<6;i++){const a=await setupWorker(f,'story-worker-'+i);await train(f,a);await setGoal(f,a,'cultivate',12+i%2);const id=opportunity(f,'goal',a);await follow(f,id);if(i%3===1)await f.go('NPC_STORY_ABANDON',{threadId:id});if(i%3===2){await setGoal(f,a,'cultivate',14);await follow(f,opportunity(f,'goal',a));}await dismiss(f,a);}
  await moveTo(f,'Market Square');await f.go('WAIT',{ticks:160});await moveTo(f,'Spring Path');
  const rows=npcStoryJournal(f.s),counts={resolved:0,abandoned:0,superseded:0,open:0};for(const t of rows)counts[t.status]++;assert.deepEqual(counts,{resolved:4,abandoned:2,superseded:2,open:0});assert.deepEqual(f.s.npcCombat.rewards,{});assert.equal(npcStoryView(f.s).opportunities.length,0);await verify(f);return {head:(await f.repo.read()).stateHash,revision:f.s.revision,rows};
 }
 assert.deepEqual(await run(),await run());
});

import {npcArcView,npcArcJournal,validArcId} from '../src/world/npc-arcs.js';
const arc=(f,id)=>f.s.npcCombat.story.arcs.records[id];
async function arcFixture(id,count=2){const f=await workFixture(id);await f.go('NPC_GOALS_ENABLE');await f.go('NPC_STORY_ENABLE');await f.go('NPC_ARC_ENABLE');const rows=[];for(let i=0;i<count;i++){const npc=await setupWorker(f,'arc-worker-'+i);await setGoal(f,npc,'cultivate',12);const threadId=opportunity(f,'goal',npc);await follow(f,threadId);rows.push({npc,threadId});if(i<count-1)await dismiss(f,npc);}return {f,rows};}
async function createArc(f,a,b){const r=await f.go('NPC_ARC_CREATE',{firstThreadId:a,secondThreadId:b});return {id:'arc:'+f.s.revision,...r};}
const abandonThread=(f,threadId)=>f.go('NPC_STORY_ABANDON',{threadId});

test('ARC-01 no time or reward, immutable membership, all outcomes resolved only by observed facts',async()=>{
 const {f,rows:[a,b]}=await arcFixture('arc-resolved');const tick=f.s.logicalTick,old=clone(f.s);const {id}=await createArc(f,b.threadId,a.threadId);assert.ok(validArcId(id));assert.equal(f.s.logicalTick,tick);assert.deepEqual(f.s.wallets,old.wallets);assert.deepEqual(f.s.sourceSystems,old.sourceSystems);assert.deepEqual(f.s.actors,old.actors);assert.deepEqual(story(f).threads,old.npcCombat.story.threads);assert.equal(arc(f,id).status,'open');assert.deepEqual(arc(f,id).members.map(m=>m.threadId),[a.threadId,b.threadId].sort());
 await f.deny('NPC_ARC_CREATE',{firstThreadId:a.threadId,secondThreadId:b.threadId},'NPC_ARC_THREAD_UNAVAILABLE');await f.deny('NPC_ARC_ATTACH',{arcId:id,threadId:a.threadId},'NPC_ARC_THREAD_UNAVAILABLE');await f.deny('NPC_ARC_ABANDON',{arcId:id,reward:100},'NPC_ARC_ACTION_INVALID');
 await recruit(f,a.npc);await train(f,a.npc);await train(f,b.npc);await dismiss(f,a.npc);await dismiss(f,b.npc);await moveTo(f,'Market Square');await f.go('WAIT',{ticks:64});assert.equal(record(f,a.npc).level,12);assert.equal(record(f,b.npc).level,12);assert.equal(arc(f,id).status,'open');assert.ok(npcArcJournal(f.s)[0].members.every(m=>m.status==='open'));assert.ok(!composeNarratorContext(f.s,{budgetTokens:1400}).text.includes('[NPC_GOAL_DATA]'));await moveTo(f,'Spring Path');assert.equal(arc(f,id).status,'resolved');assert.equal(arc(f,id).closedRevision,f.s.revision);assert.equal(arc(f,id).closedTick,f.s.logicalTick);assert.deepEqual(f.s.npcCombat.rewards,{});const snap=clone(arc(f,id));await f.go('WAIT',{ticks:32});assert.deepEqual(arc(f,id),snap);await f.deny('NPC_ARC_ABANDON',{arcId:id},'NPC_ARC_NOT_OPEN');await verify(f);
});
test('ARC-02 attach up to four, mixed outcome and interrupted outcome, no free reassign',async()=>{
 const {f,rows}=await arcFixture('arc-mixed',6);const [a,b,c,d,e,g]=rows;const {id}=await createArc(f,a.threadId,b.threadId);await f.go('NPC_ARC_ATTACH',{arcId:id,threadId:c.threadId});await f.go('NPC_ARC_ATTACH',{arcId:id,threadId:d.threadId});await f.deny('NPC_ARC_ATTACH',{arcId:id,threadId:e.threadId},'NPC_ARC_MEMBER_LIMIT');const other=(await createArc(f,e.threadId,g.threadId)).id;await abandonThread(f,e.threadId);await abandonThread(f,g.threadId);assert.equal(arc(f,other).status,'interrupted');await abandonThread(f,a.threadId);await abandonThread(f,b.threadId);await recruit(f,c.npc);await setGoal(f,c.npc,'cultivate',13);assert.equal(thread(f,c.threadId).status,'superseded');await dismiss(f,c.npc);await recruit(f,d.npc);await train(f,d.npc);await f.go('WAIT',{ticks:64});assert.equal(arc(f,id).status,'mixed');assert.equal(arc(f,id).members.length,4);assert.equal(arc(f,id).closedRevision,thread(f,d.threadId).closedRevision);assert.deepEqual(npcArcView(f.s).eligible.map(t=>t.id),[]);await verify(f);
});
test('ARC-03 explicit abandonment leaves member threads and goals intact; no reopening or reassignment',async()=>{
 const {f,rows:[a,b,c]}=await arcFixture('arc-abandon',3);const {id}=await createArc(f,a.threadId,b.threadId);const threads=clone(story(f).threads),goals=clone(f.s.npcCombat.goals),tick=f.s.logicalTick;await f.go('NPC_ARC_ABANDON',{arcId:id});assert.equal(arc(f,id).status,'abandoned');assert.deepEqual(story(f).threads,threads);assert.deepEqual(f.s.npcCombat.goals,goals);assert.equal(f.s.logicalTick,tick);await f.deny('NPC_ARC_CREATE',{firstThreadId:a.threadId,secondThreadId:c.threadId},'NPC_ARC_THREAD_UNAVAILABLE');await f.deny('NPC_ARC_ATTACH',{arcId:id,threadId:c.threadId},'NPC_ARC_NOT_OPEN');await abandonThread(f,b.threadId);assert.equal(arc(f,id).status,'abandoned');assert.equal(npcArcJournal(f.s)[0].members.find(m=>m.threadId===b.threadId).status,'abandoned');await verify(f);
});
test('ARC-04 GM review, duplicate, rollback, stale proposal, fork and semantic replay',async()=>{
 const {f,rows:[a,b,c]}=await arcFixture('arc-integrity',3);const args={firstThreadId:a.threadId,secondThreadId:b.threadId};assert.throws(()=>proposal(3,'NPC_ARC_ENABLE',{}));assert.throws(()=>proposal(4,'NPC_ARC_CREATE',args));assert.throws(()=>proposal(3,'NPC_ARC_CREATE',{firstThreadId:a.threadId,secondThreadId:a.threadId}));assert.throws(()=>proposal(3,'NPC_ARC_ABANDON',{arcId:'arc:01'}));await f.deny('NPC_ARC_CREATE',args,'NPC_COMBAT_PLAYER_REQUIRED',{origin:'ai-model'});const prompt=adaptiveGMPlan(f.s,'Create a story arc');assert.ok(prompt.allowedKinds.includes('NPC_ARC_CREATE'));assert.ok(!prompt.allowedKinds.includes('NPC_ARC_ATTACH'));assert.ok(prompt.prompt.includes(a.threadId));const p=proposal(3,'NPC_ARC_CREATE',args),old=f.s,stage=await stageGMProposal(f.s,p);assert.ok(stage.ok,stage.code);const hash=(await f.repo.read()).stateHash;f.storage.failOn='head/branch-main';await assert.rejects(approveGMProposal(f.repo,stage),/INJECTED_STORAGE_FAILURE/);f.storage.failOn=null;assert.equal((await f.repo.read()).stateHash,hash);const r=await approveGMProposal(f.repo,stage);assert.ok(r.ok,r.code);await f.refresh();assert.ok((await f.repo.dispatch(stage.command)).duplicate);const id='arc:'+f.s.revision;
 const fork=await f.repo.fork({fromRevision:old.revision,newBranchId:'arc-fork'});assert.deepEqual(fork.state.npcCombat.story.arcs.records,{});const branch=await f.repo.dispatch(command(fork.state,'NPC_ARC_CREATE',{firstThreadId:a.threadId,secondThreadId:c.threadId}));assert.ok(branch.ok,branch.code);assert.equal((await f.repo.verifyReplay('arc-fork')).stateHash,branch.stateHash);assert.equal((await f.repo.read()).stateHash,r.stateHash);
 const forged=clone(r.nextState);forged.npcCombat.story.arcs.records[id].members[1].threadId=c.threadId;assertState(forged);const {eventHash,...body}=clone(r.events[0]);body.payload.changes=changes(old,forged).filter(x=>!['revision','eventHeadHash'].includes(x.path[0]));await assert.rejects(async()=>replay(old,[await sealEvent(body)]),/SEMANTIC_REPLAY_DRIFT/);
 const attach=await stageGMProposal(f.s,proposal(3,'NPC_ARC_ATTACH',{arcId:id,threadId:c.threadId}));assert.ok(attach.ok,attach.code);await abandonThread(f,c.threadId);await assert.rejects(approveGMProposal(f.repo,attach),/GM_STALE_PROPOSAL/);await verify(f);
});
test('ARC-05 state validator rejects fabricated closure, invalid members and duplicate thread use',async()=>{
 const {f,rows:[a,b,c,d]}=await arcFixture('arc-invalid',4);const {id}=await createArc(f,a.threadId,b.threadId);const {id:other}=await createArc(f,c.threadId,d.threadId);const corrupt=(fn)=>{const copy=clone(f.s);fn(copy.npcCombat.story.arcs.records);assert.throws(()=>assertState(copy),/NPC_ARC_/);};corrupt(x=>{x[id].status='resolved';x[id].closedRevision=f.s.revision;x[id].closedTick=f.s.logicalTick;});corrupt(x=>x[other].members[0].threadId=a.threadId);corrupt(x=>x[id].members[0].joinedRevision--);corrupt(x=>x[id].members[0].threadId='goal:encnpc_c_unknown:1');corrupt(x=>x[id].members.push({...x[id].members[0]}));await verify(f);
});
test('ARC-06 completed or disabled threads cannot form arcs; no action during encounter',async()=>{
 const {f,a}=await storyFixture('arc-disabled');await setGoal(f,a,'cultivate',12);const id=opportunity(f,'goal',a);await follow(f,id);await f.deny('NPC_ARC_CREATE',{firstThreadId:id,secondThreadId:'goal:encnpc_c_unknown:1'},'NPC_ARC_NOT_ENABLED');await f.go('NPC_ARC_ENABLE');await f.deny('NPC_ARC_ENABLE',{},'NPC_ARC_ENABLE_INVALID');await f.deny('NPC_ARC_CREATE',{firstThreadId:id,secondThreadId:id},'NPC_ARC_ACTION_INVALID');await abandonThread(f,id);await setGoal(f,a,'cultivate',13);const next=opportunity(f,'goal',a);await follow(f,next);await f.deny('NPC_ARC_CREATE',{firstThreadId:id,secondThreadId:next},'NPC_ARC_THREAD_UNAVAILABLE');const rival=await custom(f,'arc-rival');await begin(f,rival);await f.deny('NPC_ARC_CREATE',{firstThreadId:id,secondThreadId:next},'NPC_ARC_ACTION_INVALID');await f.go('NPC_COMBAT_RETREAT');await verify(f);
});
test('ARC-07 cross-system goal and hostile grievance progress independently; no reward or false causality',async()=>{
 const {f,a}=await storyFixture('arc-cross');await f.go('NPC_ARC_ENABLE');await setGoal(f,a,'cultivate',12);const goal=opportunity(f,'goal',a);await follow(f,goal);const rival=await custom(f,'arc-hostile-rival');await begin(f,rival,'hostile');await f.go('NPC_COMBAT_RETREAT');const grievance=opportunity(f,'grievance',rival);await follow(f,grievance);const {id}=await createArc(f,goal,grievance);await f.go('WAIT',{ticks:32});assert.equal(thread(f,goal).status,'resolved');assert.equal(thread(f,grievance).status,'open');assert.equal(arc(f,id).status,'open');const text=composeNarratorContext(f.s,{budgetTokens:1400}).text;assert.ok(text.includes('[STORY_ARC_DATA]'));assert.ok(text.includes('not causality or NPC knowledge'));await f.go('NPC_RECONCILE',{npcId:rival});assert.equal(arc(f,id).status,'resolved');assert.deepEqual(f.s.npcCombat.rewards,{});await verify(f);
});
test('ARC-08 two independent four-NPC campaigns yield identical arc records and head',async()=>{
 async function run(){const {f,rows:[a,b,c,d]}=await arcFixture('arc-deterministic',4);const {id}=await createArc(f,a.threadId,b.threadId);await abandonThread(f,a.threadId);await f.go('NPC_ARC_ATTACH',{arcId:id,threadId:c.threadId});await f.go('NPC_ARC_ATTACH',{arcId:id,threadId:d.threadId});await abandonThread(f,c.threadId);await abandonThread(f,d.threadId);await recruit(f,b.npc);await train(f,b.npc);await f.go('WAIT',{ticks:64});assert.equal(arc(f,id).status,'mixed');await verify(f);return {head:(await f.repo.read()).stateHash,revision:f.s.revision,records:clone(story(f).arcs.records)};}
 assert.deepEqual(await run(),await run());
});
