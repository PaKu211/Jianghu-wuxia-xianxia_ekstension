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
 if(story){const p=getCharacterStart(story),q=getExtendedStart(story);if(p)await go('CHARACTER_CREATE',{storyStart:story,displayName:'Group witness',traits:[...p.requiredTraits],skills:['Qi Circulation'],attributes:attrs,locationId:p.locationId,areaId:p.areaId});else await go('CHARACTER_CREATE_V2',{version:2,storyStart:story,displayName:'Group witness',realmId:q.suggestedRealm,traits:requiredTraitsV2(story,q.suggestedRealm),skills:['Qi Circulation'],attributes:attrs,locationId:q.locationId,areaId:q.areaOptions[0]??null});}else{await go('SOURCE_ATTACH',{storyStart:'The Heavens Take Notice',traits:[],skills:['Qi Circulation','Sword Art','Fist Technique']});await go('SOURCE_ASSIGN_ATTRIBUTES',{attributes:attrs});await go('SOURCE_ENABLE_PROGRESSION');}await go('COMBAT_POWER_ENABLE');await go('STUDIO_ENABLE');if(recovery){await go('RPG_ENABLE');await go('RESOURCE_RECOVERY_ENABLE');}if(enabled)await go('NPC_COMBAT_ENABLE');await go('CREATOR_DEFINE_ABILITY',def);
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
test('TRAIN-01 opt-in, exact local recruitment and reviewed V3; no instant grant',async()=>{
 const f=await rosterFixture('training-permission'),a=await trainee(f,'trainable','Qi Condensation'),b=await custom(f,'unbound-foe'),high=await trainee(f,'high-realm','Core Formation');
 await f.deny('NPC_TRAINING_START',{npcId:a},'NPC_TRAINING_INACTIVE_REQUIRED');await f.deny('NPC_TRAINING_ENABLE',{},'NPC_COMBAT_PLAYER_REQUIRED',{origin:'ai-model'});const before=clone(f.s.actors);await f.go('NPC_TRAINING_ENABLE');assert.deepEqual(f.s.actors,before);assert.deepEqual(f.s.npcCombat.cultivation.records,{});
 await f.deny('NPC_TRAINING_START',{npcId:b},'NPC_TRAINING_INACTIVE_REQUIRED');await f.deny('NPC_TRAINING_START',{npcId:high},'NPC_TRAINING_START_INVALID');await f.deny('NPC_TRAINING_START',{npcId:a,level:25},'NPC_TRAINING_INACTIVE_REQUIRED');await f.deny('NPC_TRAINING_START',{npcId:a},'NPC_COMBAT_PLAYER_REQUIRED',{origin:'ai-model'});
 assert.throws(()=>proposal(3,'NPC_TRAINING_ENABLE',{}));assert.throws(()=>proposal(4,'NPC_TRAINING_START',{npcId:a}));assert.throws(()=>proposal(3,'NPC_TRAINING_START',{npcId:'encnpc_a_074'}));assert.equal(parseExplicitPlayerAction('mulai latihan Rival trainable',f.s).kind,'NPC_TRAINING_START');
 const staged=await stageGMProposal(f.s,proposal(3,'NPC_TRAINING_START',{npcId:a}));assert.ok(staged.ok,staged.code);const r=await approveGMProposal(f.repo,staged);await f.refresh();assert.equal(r.stateHash,staged.review.expectedNextHash);assert.deepEqual(f.s.actors,before);assert.equal(record(f,a).sessions,0);assert.equal(record(f,a).progress,0);await f.deny('NPC_TRAINING_START',{npcId:a},'NPC_TRAINING_START_INVALID');await verify(f);
});
test('TRAIN-02 timed Qi practice, deterministic stat scaling and append-only learned techniques',async()=>{
 const f=await trainingFixture('training-practice'),a=await trainee(f,'qi-student','Qi Condensation');await train(f,a);const first=nextSlot(f.s.logicalTick);await advanceTo(f,first-1);assert.equal(record(f,a).sessions,0);await advanceTo(f,first);assert.equal(actor(f,a).qi,42);assert.equal(actor(f,a).cultivationProgress,25);assert.equal(record(f,a).sessions,1);
 const before=clone(f.s);await f.go('CREATOR_CURRENCY',{currency:'spirit_stones',operation:'add',amount:100});assert.deepEqual(record(f,a),before.npcCombat.cultivation.records[a]);assert.deepEqual(actor(f,a),before.actors[a]);
 await advanceTo(f,first+24);assert.equal(record(f,a).level,12);assert.equal(actor(f,a).realmId,'Qi Condensation');assert.equal(actor(f,a).maxHp,71);assert.equal(actor(f,a).maxQi,54);assert.equal(actor(f,a).masteryByTechnique.basic_sword,12);assert.deepEqual(npcLoadout(f.s.npcCombat,a),['Basic Iron Fist']);assert.equal(f.s.npcCombat.roster.profiles[a].realmId,'Qi Condensation');assert.deepEqual(f.s.npcCombat.roster.profiles[a].abilities,[]);
 await advanceTo(f,first+8*35);assert.equal(record(f,a).level,20);assert.deepEqual(npcLoadout(f.s.npcCombat,a),['Basic Iron Fist','Qi Healing Circulation','Water Flow Deflection']);assert.deepEqual(f.s.npcCombat.rewards,{});await verify(f);
});
test('TRAIN-03 mortal breakthrough uses seeded roll, handles failure and full recovery, stops before Foundation',async()=>{
 const f=await trainingFixture('training-mortal'),a=await trainee(f,'mortal-student');while((await roll({seed:f.s.seed,branchId:f.s.branchId,commandId:`nc_${a}_${nextSlot(f.s.logicalTick)+31*8}`})).face>=11)await f.go('WAIT',{ticks:8});await train(f,a);const first=nextSlot(f.s.logicalTick),firstAttempt=first+31*8;await advanceTo(f,firstAttempt-8);assert.equal(record(f,a).level,10);assert.equal(record(f,a).progress,75);const dice=await roll({seed:f.s.seed,branchId:f.s.branchId,commandId:`nc_${a}_${firstAttempt}`});await advanceTo(f,firstAttempt);let t=record(f,a);assert.deepEqual(t.lastBreakthrough.roll,dice);assert.equal(t.lastBreakthrough.success,dice.face>=11);if(dice.face<11){assert.equal(t.level,10);assert.equal(t.failures,1);assert.equal(actor(f,a).meridianIntegrity,90);assert.ok(actor(f,a).alive);}else{assert.equal(t.level,11);assert.equal(actor(f,a).hp,actor(f,a).maxHp);assert.equal(actor(f,a).qi,actor(f,a).maxQi);}
 for(let tries=0;record(f,a).level===10&&tries<30;tries++)await f.go('WAIT',{ticks:32});t=record(f,a);assert.equal(t.level,11);assert.equal(t.lastBreakthrough.success,true);assert.equal(actor(f,a).realmId,'Qi Condensation');await f.go('WAIT',{ticks:1000});assert.equal(record(f,a).level,25);assert.ok(trainingComplete(record(f,a)));assert.equal(actor(f,a).maxQi,80);const stable=clone(record(f,a));await f.go('WAIT',{ticks:1000});assert.deepEqual(record(f,a),stable);await f.deny('NPC_TRAINING_START',{npcId:a},'NPC_TRAINING_START_INVALID');await verify(f);console.log('TRAIN_BREAKTHROUGH_EVIDENCE',JSON.stringify({first:dice.face,failures:stable.failures,last:stable.lastBreakthrough.roll.face,level:stable.level,sessions:stable.sessions}));
});
test('TRAIN-04 idle partition equivalence, no progress while paused, dead, engaged or travelling',async()=>{
 const f=await trainingFixture('training-idle'),a=await trainee(f,'idle-student','Qi Condensation');await train(f,a);const first=nextSlot(f.s.logicalTick);await advanceTo(f,first-1);await f.go('MOVE_AREA',{toArea:'Main Hall'});assert.equal(record(f,a).sessions,0);assert.equal(record(f,a).credit,7);assert.equal(actor(f,a).areaId,'Main Hall');await advanceTo(f,first+1);assert.equal(record(f,a).sessions,1);assert.equal(record(f,a).credit,0);
 await pause(f,a);let frozen=clone(record(f,a));await f.go('WAIT',{ticks:24});assert.deepEqual(record(f,a),frozen);await train(f,a);await f.go('CREATOR_NPC_VITALS',{npcId:a,hp:0,qi:0});frozen=clone(record(f,a));await f.go('WAIT',{ticks:24});assert.deepEqual(record(f,a),frozen);assert.equal(actor(f,a).hp,0);await f.go('CREATOR_NPC_VITALS',{npcId:a,hp:35,qi:52});await f.go('WAIT',{ticks:8});assert.equal(record(f,a).sessions,frozen.sessions+1);
 const b=await custom(f,'idle-enemy-a'),c=await custom(f,'idle-enemy-b');await start(f,b,c,'none',a);frozen=clone(record(f,a));for(let i=0;i<9;i++)await f.go('WAIT',{ticks:1},await faces(f.s,[[10,x=>x===1],[18,x=>x===1],[40,x=>x===1]]));assert.deepEqual(record(f,a),frozen);await f.go('NPC_COMBAT_RETREAT');await dismiss(f,a);await f.go('MOVE_AREA',{toArea:'Training Courtyard'});const anchor=actor(f,a).areaId;await f.go('WAIT',{ticks:32});assert.ok(record(f,a).sessions>frozen.sessions);assert.equal(actor(f,a).areaId,anchor);await verify(f);
 async function partition(chunks){const x=await trainingFixture('training-partition'),id=await trainee(x,'partition-student','Qi Condensation');await train(x,id);for(const ticks of chunks)await x.go('WAIT',{ticks});return {actor:actor(x,id),record:record(x,id),tick:x.s.logicalTick};}
 assert.deepEqual(await partition([96]),await partition([1,7,13,19,8,48]));
});
test('TRAIN-05 trained ability is usable in group combat, frozen original profile and one entitlement',async()=>{
 const f=await trainingFixture('training-combat'),a=await trainee(f,'trained-companion','Qi Condensation'),b=await custom(f,'trained-foe-one'),c=await custom(f,'trained-foe-two');await train(f,a);await f.go('WAIT',{ticks:40});assert.ok(npcLoadout(f.s.npcCombat,a).includes('Basic Iron Fist'));
 await start(f,b,c,'none',a);const old=clone(record(f,a));await f.go('WAIT',{ticks:1},await faces(f.s,[[10,x=>x===1],[18,x=>x===1],[40,x=>x===1]]));await f.go('WAIT',{ticks:1},await faces(f.s,[[10,x=>x===1],[18,x=>x===1],[40,x=>x===20]]));const decision=group(f).lastRound.actions[0];assert.equal(decision.ability,'Basic Iron Fist');assert.equal(decision.qiCost,10);assert.deepEqual(record(f,a),old);await f.go('NPC_COMBAT_RETREAT');await dismiss(f,a);
 // Use a Foundation PC versus an already trained opponent only through a legitimate hit.
 await f.go('CREATOR_NPC_VITALS',{npcId:a,hp:1,qi:0});await begin(f,a);await cast(f,a);const earned=clone(f.s.npcCombat.rewards[a]);assert.ok(earned);await f.go('NPC_LOOT_CLAIM',{npcId:a});await f.go('CREATOR_NPC_VITALS',{npcId:a,hp:1,qi:0});await f.go('WAIT',{ticks:8});await f.go('NPC_RECONCILE',{npcId:a});await recruit(f,a);await f.go('WAIT',{ticks:40});assert.ok(record(f,a).sessions>old.sessions);await dismiss(f,a);await f.go('CREATOR_NPC_VITALS',{npcId:a,hp:1,qi:0});await begin(f,a);await cast(f,a);assert.equal(f.s.npcCombat.rewards[a].revision,earned.revision);await f.deny('NPC_LOOT_CLAIM',{npcId:a},'NPC_LOOT_ALREADY_CLAIMED');await verify(f);
});
test('TRAIN-06 rollback, duplicate WAIT, fork isolation and structural/semantic validation',async()=>{
 const f=await trainingFixture('training-atomic'),a=await trainee(f,'atomic-student','Foundation Establishment');await train(f,a);const head=(await f.repo.read()).stateHash,cmd=command(f.s,'WAIT',{ticks:40});f.storage.failOn='head/branch-main';await assert.rejects(f.repo.dispatch(cmd),/INJECTED_STORAGE_FAILURE/);f.storage.failOn=null;assert.equal((await f.repo.read()).stateHash,head);const r=await f.repo.dispatch(cmd);assert.ok(r.ok,r.code);await f.refresh();const trained=(await f.repo.read()).stateHash;assert.ok((await f.repo.dispatch(cmd)).duplicate);assert.equal((await f.repo.read()).stateHash,trained);assert.ok(record(f,a).level>26);
 const bad=clone(f.s);bad.npcCombat.cultivation.records[a].sessions++;assert.throws(()=>assertState(bad),/NPC_TRAINING_RECORD_INVALID/);const bad2=clone(f.s);bad2.actors[a].cultivationProgress=99;assert.throws(()=>assertState(bad2),/NPC_TRAINING_RECORD_INVALID/);
 const fork=await f.repo.fork({fromRevision:f.s.revision,newBranchId:'training-fork'});const fr=await f.repo.dispatch(command(fork.state,'WAIT',{ticks:1000}));assert.ok(fr.ok,fr.code);assert.equal(fr.nextState.npcCombat.cultivation.records[a].level,40);assert.equal((await f.repo.read()).stateHash,trained);assert.equal((await f.repo.verifyReplay('training-fork')).stateHash,fr.stateHash);await verify(f);
});
test('TRAIN-07 deterministic independent campaigns with elapsed practice and breakthrough',async()=>{
 async function run(){const f=await trainingFixture('training-repeat');for(let i=0;i<3;i++){const a=await trainee(f,'repeat-student-'+i,i===1?'Foundation Establishment':undefined);await train(f,a);for(let j=0;j<12;j++)await f.go('WAIT',{ticks:32});if(!trainingComplete(record(f,a)))await pause(f,a);await dismiss(f,a);}await verify(f);return {head:(await f.repo.read()).stateHash,revision:f.s.revision,records:Object.values(f.s.npcCombat.cultivation.records).map(t=>({level:t.level,sessions:t.sessions,failures:t.failures}))};}const a=await run(),b=await run();assert.deepEqual(a,b);console.log('TRAIN_STRESS_EVIDENCE',JSON.stringify(a));
});
test('TRAIN-08 structurally plausible rehashed practice credit is rejected by semantic replay',async()=>{
 const f=await trainingFixture('training-tamper'),a=await trainee(f,'tamper-student','Qi Condensation');await train(f,a);const pre=clone(f.s),{r}=await f.go('WAIT',{ticks:7});assert.equal(record(f,a).credit,7);const event=clone(r.events[0]);const patch=event.payload.changes.find(p=>p.path.join('/')===`npcCombat/cultivation/records/${a}/credit`);assert.equal(patch.value,7);patch.value=6;const plausible=clone(f.s);plausible.npcCombat.cultivation.records[a].credit=6;assert.doesNotThrow(()=>assertState(plausible));const {eventHash,...body}=event;await assert.rejects(async()=>replay(pre,[await sealEvent(body)]),/COMBAT_SEMANTIC_REPLAY_DRIFT/);await verify(f);
});
import {WORLD_EXPEDITION_LOCATIONS as locations, worldExplorationOptions} from '../src/world/world-exploration.js';
test('TRAIN-09 real expedition travel suspends co-present trainee but not stationary offscreen student',async()=>{
 const f=await rosterFixture('training-expedition','Hearth and Home');await f.go('NPC_TRAINING_ENABLE');const a=await trainee(f,'travel-student','Qi Condensation'),b=await trainee(f,'remote-student','Qi Condensation');await train(f,a);await train(f,b);await dismiss(f,b);await f.go('WORLD_EXPEDITION_ENABLE');const oldLoc=actor(f,a).locationId,entry=locations[oldLoc].entryArea;for(const toArea of routeWithinLocation(oldLoc,f.s.actors.pc_001.areaId,entry).slice(1))await f.go('MOVE_AREA',{toArea});const toLocation=worldExplorationOptions(f.s)[0].toLocation;const beforeA=clone(record(f,a)),beforeB=clone(record(f,b));await f.go('WORLD_EXPEDITION_TRAVEL',{toLocation});assert.equal(actor(f,a).locationId,toLocation);assert.equal(actor(f,b).locationId,oldLoc);assert.deepEqual(record(f,a),beforeA);assert.ok(record(f,b).windows*8+record(f,b).credit>beforeB.windows*8+beforeB.credit);await verify(f);
});
