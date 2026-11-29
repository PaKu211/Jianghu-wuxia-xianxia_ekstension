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
import {npcResourceCount,FOUNDATION_PILL} from '../src/world/npc-resources.js';
const res=f=>f.s.npcCombat.resources;
const bag=(f,id,item)=>npcResourceCount(res(f),id,item);
const give=(f,id,itemId,quantity=1)=>f.go('NPC_RESOURCE_GIVE',{npcId:id,itemId,quantity});
const take=(f,id,itemId,quantity=1)=>f.go('NPC_RESOURCE_RETURN',{npcId:id,itemId,quantity});
const grant=(f,itemId,quantity)=>f.go('CREATOR_ITEM',{itemId,operation:'add',quantity});
async function resourceFixture(id){const f=await trainingFixture(id);await f.go('NPC_RESOURCES_ENABLE');return f;}
const qty=(f,item)=>f.s.sourceSystems.inventory[item]??0;
test('RES-01 custody conserves items across gifts, returns, creator edits, and consumption',async()=>{
 const f=await resourceFixture('res-conserve'),a=await trainee(f,'resource-student','Qi Condensation'),b=await trainee(f,'resource-friend','Qi Condensation');const item='Qi Recovery Pill';await grant(f,item,5);const initial=qty(f,item);
 await give(f,a,item,3);await give(f,b,item,2);assert.equal(qty(f,item),initial-5);assert.equal(bag(f,a,item),3);assert.equal(bag(f,b,item),2);await f.deny('NPC_RESOURCE_RETURN',{npcId:a,itemId:item,quantity:4},'NPC_RESOURCE_NOT_OWNED');await take(f,a,item);assert.equal(qty(f,item),initial-4);
 await f.go('CREATOR_NPC_VITALS',{npcId:a,hp:60,qi:0});await f.go('NPC_RESOURCE_USE',{npcId:a,itemId:item});assert.equal(actor(f,a).qi,15);assert.equal(bag(f,a,item),1);assert.equal(res(f).holdings[a][item].consumed,1);await take(f,a,item);await take(f,b,item,2);assert.equal(qty(f,item),initial-1);await f.deny('NPC_RESOURCE_RETURN',{npcId:a,itemId:item,quantity:1},'NPC_RESOURCE_NOT_OWNED');
 await grant(f,item,2);await give(f,b,item,1);await f.go('CREATOR_ITEM',{itemId:item,operation:'remove',quantity:1});await take(f,b,item);assert.equal(qty(f,item),initial);await verify(f);
});
test('RES-02 manual opt-in, reviewed transfer, exact schema, no remote or dead custody edits',async()=>{
 const f=await trainingFixture('res-permissions'),a=await trainee(f,'local-owner','Qi Condensation');const item='Spirit Herb Bundle';await grant(f,item,2);await f.deny('NPC_RESOURCE_GIVE',{npcId:a,itemId:item,quantity:1},'NPC_RESOURCE_LOCAL_MEMBER_REQUIRED');await f.deny('NPC_RESOURCES_ENABLE',{},'NPC_COMBAT_PLAYER_REQUIRED',{origin:'ai-model'});await f.go('NPC_RESOURCES_ENABLE');await f.deny('NPC_RESOURCE_GIVE',{npcId:a,itemId:item,quantity:1},'NPC_COMBAT_PLAYER_REQUIRED',{origin:'ai-model'});await f.deny('NPC_RESOURCE_GIVE',{npcId:a,itemId:'Spirit Stones',quantity:1},'NPC_RESOURCE_ITEM_UNSUPPORTED');await f.deny('NPC_RESOURCE_GIVE',{npcId:a,itemId:item,quantity:0},'NPC_RESOURCE_QUANTITY_INVALID');await f.deny('NPC_RESOURCE_GIVE',{npcId:a,itemId:item,quantity:1,grant:true},'NPC_RESOURCE_QUANTITY_INVALID');
 assert.throws(()=>proposal(4,'NPC_RESOURCE_GIVE',{npcId:a,itemId:item,quantity:1}));assert.throws(()=>proposal(3,'NPC_RESOURCES_ENABLE',{}));assert.throws(()=>proposal(3,'NPC_RESOURCE_GIVE',{npcId:a,itemId:'Spirit Stones',quantity:1}));const staged=await stageGMProposal(f.s,proposal(3,'NPC_RESOURCE_GIVE',{npcId:a,itemId:item,quantity:2}));assert.ok(staged.ok,staged.code);const r=await approveGMProposal(f.repo,staged);await f.refresh();assert.equal(r.stateHash,staged.review.expectedNextHash);assert.equal(bag(f,a,item),2);
 await dismiss(f,a);await f.deny('NPC_RESOURCE_RETURN',{npcId:a,itemId:item,quantity:1},'NPC_RESOURCE_LOCAL_MEMBER_REQUIRED');await recruit(f,a);await f.go('CREATOR_NPC_VITALS',{npcId:a,hp:0,qi:0});await f.deny('NPC_RESOURCE_RETURN',{npcId:a,itemId:item,quantity:1},'NPC_RESOURCE_LOCAL_MEMBER_REQUIRED');await f.go('MOVE_AREA',{toArea:'Main Hall'});await f.go('CREATOR_NPC_VITALS',{npcId:a,hp:20,qi:0});await f.deny('NPC_RESOURCE_RETURN',{npcId:a,itemId:item,quantity:1},'NPC_RESOURCE_LOCAL_MEMBER_REQUIRED');await f.go('MOVE_AREA',{toArea:'Training Courtyard'});await take(f,a,item,2);await verify(f);
});
test('RES-03 Foundation failure spends pill, seeded success unlocks level 40 without free training',async()=>{
 const f=await resourceFixture('res-foundation'),a=await trainee(f,'foundation-student','Qi Condensation');await train(f,a);await f.go('WAIT',{ticks:1000});assert.equal(record(f,a).level,25);const sessions=record(f,a).sessions;await f.deny('NPC_FOUNDATION_ATTEMPT',{npcId:a},'NPC_FOUNDATION_PILL_REQUIRED');await grant(f,FOUNDATION_PILL,2);await give(f,a,FOUNDATION_PILL,2);const time=f.s.logicalTick;
 const {r,c}=await f.go('NPC_FOUNDATION_ATTEMPT',{npcId:a},await face(f.s,5));assert.equal(r.receipt.dice.face,5);assert.equal(res(f).foundation[a].success,false);assert.equal(record(f,a).level,25);assert.equal(bag(f,a,FOUNDATION_PILL),1);assert.equal(actor(f,a).meridianIntegrity,90);assert.equal(f.s.logicalTick,time+1);assert.ok((await f.repo.dispatch(c)).duplicate);assert.equal(bag(f,a,FOUNDATION_PILL),1);
 await f.go('CREATOR_NPC_VITALS',{npcId:a,hp:actor(f,a).maxHp,qi:actor(f,a).maxQi});await f.deny('NPC_FOUNDATION_ATTEMPT',{npcId:a},'NPC_FOUNDATION_COOLDOWN');await f.go('WAIT',{ticks:8});assert.equal(parseExplicitPlayerAction('coba foundation untuk Rival foundation-student',f.s).kind,'NPC_FOUNDATION_ATTEMPT');await f.go('NPC_FOUNDATION_ATTEMPT',{npcId:a},await face(f.s,20));assert.equal(res(f).foundation[a].attempts,2);assert.equal(res(f).foundation[a].success,true);assert.equal(record(f,a).level,26);assert.equal(actor(f,a).realmId,'Foundation Establishment');assert.equal(record(f,a).sessions,sessions);assert.equal(record(f,a).active,false);assert.equal(bag(f,a,FOUNDATION_PILL),0);assert.equal(actor(f,a).hp,actor(f,a).maxHp);assert.equal(actor(f,a).qi,actor(f,a).maxQi);
 await f.deny('NPC_FOUNDATION_ATTEMPT',{npcId:a},'NPC_FOUNDATION_REQUIREMENTS');await train(f,a);await f.go('WAIT',{ticks:1000});assert.equal(record(f,a).level,40);assert.equal(record(f,a).sessions,sessions+14*4);assert.equal(f.s.npcCombat.roster.profiles[a].realmId,'Qi Condensation');assert.deepEqual(f.s.npcCombat.rewards,{});await verify(f);console.log('FOUNDATION_EVIDENCE',JSON.stringify({attempts:res(f).foundation[a].attempts,level:record(f,a).level,sessions:record(f,a).sessions,consumed:res(f).holdings[a][FOUNDATION_PILL].consumed}));
});
test('RES-04 owned Qi pills support actual earned practice; no extra time or consumption while paused',async()=>{
 async function run(chunks){const f=await resourceFixture('res-auto'),a=await trainee(f,'pill-trainee','Qi Condensation');await grant(f,'Qi Recovery Pill',3);await give(f,a,'Qi Recovery Pill',3);await train(f,a);await f.go('WAIT',{ticks:7});await f.go('CREATOR_NPC_VITALS',{npcId:a,hp:10,qi:0});const before=clone(record(f,a));assert.equal(before.credit,7);for(const ticks of chunks)await f.go('WAIT',{ticks});assert.ok(res(f).holdings[a]['Qi Recovery Pill'].consumed>0);assert.equal(record(f,a).sessions,2);await pause(f,a);const old=clone(res(f));await f.go('WAIT',{ticks:32});assert.deepEqual(res(f),old);await verify(f);const {changedRevision,...facts}=record(f,a);return {actor:actor(f,a),record:facts,holdings:res(f).holdings};}
 assert.deepEqual(await run([9]),await run([1,8]));
});
test('RES-05 rollback, duplicate, fork and semantic replay reject forged custody',async()=>{
 const f=await resourceFixture('res-atomic'),a=await trainee(f,'atomic-owner','Qi Condensation'),item='Spirit Herb Bundle';await grant(f,item,5);const head=(await f.repo.read()).stateHash,cmd=command(f.s,'NPC_RESOURCE_GIVE',{npcId:a,itemId:item,quantity:3});f.storage.failOn='head/branch-main';await assert.rejects(f.repo.dispatch(cmd),/INJECTED_STORAGE_FAILURE/);f.storage.failOn=null;assert.equal((await f.repo.read()).stateHash,head);const pre=clone(f.s),r=await f.repo.dispatch(cmd);assert.ok(r.ok,r.code);await f.refresh();assert.ok((await f.repo.dispatch(cmd)).duplicate);assert.equal(bag(f,a,item),3);
 const bad=clone(f.s);bad.npcCombat.resources.holdings[a][item].received++;assert.throws(()=>assertState(bad));const event=clone(r.events[0]);const patch=event.payload.changes.find(p=>p.path.join('/')===`npcCombat/resources/holdings/${a}`);assert.ok(patch);patch.value[item].returned=1;const ip=event.payload.changes.find(p=>p.path.join('/')==='sourceSystems');assert.ok(ip);ip.value.inventory[item]++;const plausible=clone(f.s);plausible.npcCombat.resources.holdings[a][item].returned=1;plausible.sourceSystems.inventory[item]++;assert.doesNotThrow(()=>assertState(plausible));const {eventHash,...body}=event;await assert.rejects(async()=>replay(pre,[await sealEvent(body)]),/COMBAT_SEMANTIC_REPLAY_DRIFT/);
 const fork=await f.repo.fork({fromRevision:f.s.revision,newBranchId:'res-fork'});const fr=await f.repo.dispatch(command(fork.state,'NPC_RESOURCE_RETURN',{npcId:a,itemId:item,quantity:2}));assert.ok(fr.ok,fr.code);assert.equal(npcResourceCount(fr.nextState.npcCombat.resources,a,item),1);assert.equal((await f.repo.read()).stateHash,r.stateHash);assert.equal((await f.repo.verifyReplay('res-fork')).stateHash,fr.stateHash);await verify(f);
});
test('RES-06 existing player consumption ledger and transfers remain conserved',async()=>{
 const f=await resourceFixture('res-existing-use'),a=await trainee(f,'existing-owner','Qi Condensation'),item='Healing Qi Pill';await grant(f,item,4);const initial=qty(f,item);await f.go('CREATOR_RESOURCE',{resource:'hp',operation:'set',amount:1});await f.go('SOURCE_CONSUME_ITEM',{itemId:item});assert.equal(qty(f,item),initial-1);await give(f,a,item,2);await f.go('CREATOR_NPC_VITALS',{npcId:a,hp:1,qi:0});await f.go('NPC_RESOURCE_USE',{npcId:a,itemId:item});assert.equal(actor(f,a).hp,6);await take(f,a,item);assert.equal(qty(f,item),initial-2);assert.equal(f.s.sourceConsumables.used[item],1);await verify(f);
});
test('RES-07 materials from earned loot and party assets stay distinct across revival',async()=>{
 const f=await resourceFixture('res-loot'),a=await trainee(f,'loot-custodian','Qi Condensation'),b=await custom(f,'loot-victim');await begin(f,b);await cast(f,b);const reward=clone(f.s.npcCombat.rewards[b]);assert.ok(reward);const item=reward.materialId;const before=qty(f,item);await f.go('NPC_LOOT_CLAIM',{npcId:b});assert.equal(qty(f,item),before+reward.materialQuantity);await give(f,a,item,reward.materialQuantity);assert.equal(qty(f,item),before);await f.go('CREATOR_NPC_VITALS',{npcId:b,hp:1,qi:0});await f.go('WAIT',{ticks:1});await begin(f,b);await cast(f,b);await f.deny('NPC_LOOT_CLAIM',{npcId:b},'NPC_LOOT_ALREADY_CLAIMED');assert.equal(bag(f,a,item),reward.materialQuantity);await take(f,a,item,reward.materialQuantity);assert.equal(qty(f,item),before+reward.materialQuantity);await verify(f);
});
test('RES-08 progression denial and active combat guard are atomic',async()=>{
 const f=await resourceFixture('res-gates'),a=await trainee(f,'gate-student','Qi Condensation'),b=await custom(f,'gate-foe-a'),c=await custom(f,'gate-foe-b');await grant(f,FOUNDATION_PILL,1);await give(f,a,FOUNDATION_PILL);await train(f,a);await f.deny('NPC_FOUNDATION_ATTEMPT',{npcId:a},'NPC_FOUNDATION_REQUIREMENTS');await f.go('WAIT',{ticks:1000});await f.go('CREATOR_NPC_VITALS',{npcId:a,hp:1,qi:0});await f.deny('NPC_FOUNDATION_ATTEMPT',{npcId:a},'NPC_FOUNDATION_REQUIREMENTS');await f.go('CREATOR_NPC_VITALS',{npcId:a,hp:actor(f,a).maxHp,qi:actor(f,a).maxQi});await start(f,b,c,'none',a);await f.deny('NPC_RESOURCE_RETURN',{npcId:a,itemId:FOUNDATION_PILL,quantity:1},'NPC_RESOURCE_LOCAL_MEMBER_REQUIRED');await f.deny('NPC_FOUNDATION_ATTEMPT',{npcId:a},'NPC_RESOURCE_LOCAL_MEMBER_REQUIRED');await f.go('NPC_COMBAT_RETREAT');const h=(await f.repo.read()).stateHash;const cmd=command(f.s,'NPC_FOUNDATION_ATTEMPT',{npcId:a},await face(f.s,20));f.storage.failOn='head/branch-main';await assert.rejects(f.repo.dispatch(cmd),/INJECTED_STORAGE_FAILURE/);f.storage.failOn=null;assert.equal((await f.repo.read()).stateHash,h);assert.equal(bag(f,a,FOUNDATION_PILL),1);const r=await f.repo.dispatch(cmd);assert.ok(r.ok,r.code);await f.refresh();assert.equal(bag(f,a,FOUNDATION_PILL),0);assert.equal(record(f,a).level,26);assert.ok((await f.repo.dispatch(cmd)).duplicate);await verify(f);
});
