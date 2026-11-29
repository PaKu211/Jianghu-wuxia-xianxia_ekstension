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
test('ACT-01 work requires local plot and elapsed time; production is personal custody, not player grant',async()=>{
 const f=await workFixture('activity-harvest'),a=await setupWorker(f,'herb-worker');const initial=qty(f,herb);await train(f,a);await workStart(f,a);assert.equal(task(f,a).harvested,0);await f.go('WAIT',{ticks:15});assert.equal(task(f,a).credit,15);assert.equal(record(f,a).sessions,0);assert.equal(bag(f,a,herb),0);await f.go('WAIT',{ticks:1});assert.equal(task(f,a).harvested,1);assert.equal(actor(f,a).qi,actor(f,a).maxQi-5);assert.equal(qty(f,herb),initial);await f.go('WAIT',{ticks:160});assert.equal(task(f,a).harvested,3);assert.equal(bag(f,a,herb),3);assert.equal(record(f,a).sessions,0);await take(f,a,herb,2);assert.equal(qty(f,herb),initial+2);await f.go('WAIT',{ticks:64});assert.equal(bag(f,a,herb),3);assert.equal(task(f,a).harvested,5);await workPause(f,a);await f.go('WAIT',{ticks:8});assert.equal(record(f,a).sessions,1);await verify(f);
});
test('ACT-02 shared quota, fairness, and partition-independent elapsed facts',async()=>{
 async function run(chunks){const f=await workFixture('activity-competition'),ids=[];for(const slug of ['worker-alpha','worker-beta','worker-gamma','worker-delta'])ids.push(await setupWorker(f,slug));for(const id of ids)await workStart(f,id);for(const ticks of chunks)await f.go('WAIT',{ticks});assert.ok(work(f).pool.used<=T.quota);const rows=ids.map(id=>task(f,id));assert.ok(rows.every(r=>r.harvested===3));assert.equal(rows.reduce((n,r)=>n+r.harvested,0),12);await verify(f);return {activity:clone(work(f)),actors:ids.map(id=>actor(f,id)),holdings:res(f).holdings};}
 assert.deepEqual(await run([512]),await run([15,1,16,16,32,32,400]));
});
test('ACT-03 travel, offscreen work, death, pause and revival conserve partial time',async()=>{
 const f=await workFixture('activity-offscreen'),a=await setupWorker(f,'remote-worker');await workStart(f,a);await f.go('WAIT',{ticks:7});await moveTo(f,'Market Square');assert.equal(task(f,a).credit,7);assert.equal(actor(f,a).areaId,'Market Square');await f.go('WAIT',{ticks:64});assert.equal(task(f,a).credit,7);await moveTo(f,'Spring Path');await dismiss(f,a);await moveTo(f,'Market Square');assert.equal(actor(f,a).areaId,'Spring Path');const credit=task(f,a).credit;assert.ok(credit>=7);await f.go('WAIT',{ticks:16-credit});assert.equal(task(f,a).harvested,1);await f.go('CREATOR_NPC_VITALS',{npcId:a,hp:0,qi:0});const dead=clone(task(f,a));await f.go('WAIT',{ticks:64});assert.deepEqual(task(f,a),dead);await f.go('CREATOR_NPC_VITALS',{npcId:a,hp:actor(f,a).maxHp,qi:actor(f,a).maxQi});await f.go('WAIT',{ticks:16});assert.equal(task(f,a).harvested,2);await workPause(f,a);const paused=clone(task(f,a));await f.go('WAIT',{ticks:64});assert.deepEqual(task(f,a),paused);assert.equal(bag(f,a,herb),2);await verify(f);
});
test('ACT-04 earned herbs can be returned, transferred, and removed with provenance intact',async()=>{
 const f=await workFixture('activity-provenance'),a=await setupWorker(f,'work-owner'),b=await setupWorker(f,'work-recipient');const initial=qty(f,herb);await workStart(f,a);await f.go('WAIT',{ticks:100});assert.equal(task(f,a).harvested,3);await workPause(f,a);await take(f,a,herb,3);await give(f,b,herb,2);await f.go('CREATOR_ITEM',{itemId:herb,operation:'remove',quantity:1});assert.equal(qty(f,herb),initial);assert.equal(bag(f,a,herb),0);assert.equal(bag(f,b,herb),2);await take(f,b,herb,2);assert.equal(qty(f,herb),initial+2);await verify(f);
});
test('ACT-05 activation and review permissions, combat and location gates',async()=>{
 const f=await workFixture('activity-permissions',false),a=await setupWorker(f,'gate-worker');await f.deny('NPC_ACTIVITY_START',{npcId:a},'NPC_ACTIVITY_PAYLOAD_INVALID');await f.deny('NPC_ACTIVITY_ENABLE',{},'NPC_COMBAT_PLAYER_REQUIRED',{origin:'ai-model'});await f.go('NPC_ACTIVITY_ENABLE');await f.deny('NPC_ACTIVITY_START',{npcId:a},'NPC_COMBAT_PLAYER_REQUIRED',{origin:'ai-model'});await f.deny('NPC_ACTIVITY_START',{npcId:a,grant:true},'NPC_ACTIVITY_PAYLOAD_INVALID');assert.throws(()=>proposal(3,'NPC_ACTIVITY_ENABLE',{}));assert.throws(()=>proposal(4,'NPC_ACTIVITY_START',{npcId:a}));assert.throws(()=>proposal(3,'NPC_ACTIVITY_START',{npcId:'encnpc_a_074'}));const staged=await stageGMProposal(f.s,proposal(3,'NPC_ACTIVITY_START',{npcId:a}));assert.ok(staged.ok,staged.code);await approveGMProposal(f.repo,staged);await f.refresh();assert.ok(task(f,a).active);assert.equal(task(f,a).harvested,0);await f.deny('NPC_ACTIVITY_START',{npcId:a},'NPC_ACTIVITY_START_INVALID');await moveTo(f,'Market Square');await workPause(f,a);await f.deny('NPC_ACTIVITY_START',{npcId:a},'NPC_ACTIVITY_START_INVALID');await moveTo(f,'Spring Path');await workStart(f,a);const b=await custom(f,'work-foe-a'),c=await custom(f,'work-foe-b');await start(f,b,c,'none',a);const old=clone(task(f,a));await f.deny('NPC_ACTIVITY_PAUSE',{npcId:a},'NPC_ACTIVITY_PAYLOAD_INVALID');await f.go('WAIT',{ticks:1});await f.go('NPC_COMBAT_RETREAT');assert.deepEqual(task(f,a),old);await verify(f);
});
test('ACT-06 failed storage, duplicate, fork, and semantic replay protect harvest',async()=>{
 const f=await workFixture('activity-atomic'),a=await setupWorker(f,'atomic-worker');await workStart(f,a);await f.go('WAIT',{ticks:15});const pre=clone(f.s),head=(await f.repo.read()).stateHash,c=command(f.s,'WAIT',{ticks:1});f.storage.failOn='head/branch-main';await assert.rejects(f.repo.dispatch(c),/INJECTED_STORAGE_FAILURE/);f.storage.failOn=null;assert.equal((await f.repo.read()).stateHash,head);const r=await f.repo.dispatch(c);assert.ok(r.ok,r.code);await f.refresh();assert.equal(task(f,a).harvested,1);assert.ok((await f.repo.dispatch(c)).duplicate);assert.equal(bag(f,a,herb),1);const bad=clone(f.s);bad.npcCombat.activity.pool.used=2;assert.throws(()=>assertState(bad));const e=clone(r.events[0]),patch=e.payload.changes.find(p=>p.path.join('/')===`npcCombat/activity/records/${a}`||p.path.join('/')===`npcCombat/activity/records/${a}/lastHarvestTick`);assert.ok(patch);const {eventHash,...body}=e;const forged=clone(f.s);forged.npcCombat.resources.holdings[a][herb].returned=1;forged.sourceSystems.inventory[herb]=(forged.sourceSystems.inventory[herb]??0)+1;assert.doesNotThrow(()=>assertState(forged));body.payload.changes=changes(pre,forged).filter(p=>!['revision','eventHeadHash'].includes(p.path[0]));await assert.rejects(async()=>replay(pre,[await sealEvent(body)]),/COMBAT_SEMANTIC_REPLAY_DRIFT/);const fork=await f.repo.fork({fromRevision:pre.revision,newBranchId:'work-fork'});const fr=await f.repo.dispatch(command(fork.state,'WAIT',{ticks:1}));assert.ok(fr.ok,fr.code);assert.equal(fr.nextState.npcCombat.activity.records[a].harvested,1);assert.equal((await f.repo.read()).stateHash,r.stateHash);assert.equal((await f.repo.verifyReplay('work-fork')).stateHash,fr.stateHash);await verify(f);
});
import {npcActivityBalance} from '../src/world/npc-activity.js';
const trade=(f,id,direction,itemId,quantity=1,extra={})=>f.go('NPC_ACTIVITY_TRADE',{npcId:id,direction,itemId,quantity},extra);
test('ACT-07 earned trade funds NPC pill purchases; no free grant or duplicate currency',async()=>{
 const f=await workFixture('activity-trade'),a=await setupWorker(f,'trading-worker');await workStart(f,a);const wallet=f.s.wallets.pc_001.spirit_stones,initial=qty(f,herb);await grant(f,'Healing Qi Pill',2);const initialPills=qty(f,'Healing Qi Pill');await f.deny('NPC_ACTIVITY_TRADE',{npcId:a,direction:'sell_pill',itemId:'Healing Qi Pill',quantity:1},'NPC_ACTIVITY_NPC_FUNDS');await grant(f,herb,1);await give(f,a,herb);await f.deny('NPC_ACTIVITY_TRADE',{npcId:a,direction:'buy_herb',itemId:herb,quantity:1},'NPC_ACTIVITY_EARNED_HERB_REQUIRED');await take(f,a,herb);
 await f.go('WAIT',{ticks:128});await trade(f,a,'buy_herb',herb,3);assert.equal(npcActivityBalance(task(f,a)),9);assert.equal(f.s.wallets.pc_001.spirit_stones,wallet-9);assert.equal(qty(f,herb),initial+4);await f.go('WAIT',{ticks:128});await trade(f,a,'buy_herb',herb,2);assert.equal(npcActivityBalance(task(f,a)),15);assert.equal(bag(f,a,herb),1);
 const sale={npcId:a,direction:'sell_pill',itemId:'Healing Qi Pill',quantity:1},before=(await f.repo.read()).stateHash,c=command(f.s,'NPC_ACTIVITY_TRADE',sale);f.storage.failOn='head/branch-main';await assert.rejects(f.repo.dispatch(c),/INJECTED_STORAGE_FAILURE/);f.storage.failOn=null;assert.equal((await f.repo.read()).stateHash,before);const r=await f.repo.dispatch(c);assert.ok(r.ok,r.code);await f.refresh();assert.ok((await f.repo.dispatch(c)).duplicate);assert.equal(npcActivityBalance(task(f,a)),0);assert.equal(f.s.wallets.pc_001.spirit_stones,wallet);assert.equal(bag(f,a,'Healing Qi Pill'),1);assert.equal(qty(f,'Healing Qi Pill'),initialPills-1);await f.go('CREATOR_NPC_VITALS',{npcId:a,hp:1,qi:0});await f.go('NPC_RESOURCE_USE',{npcId:a,itemId:'Healing Qi Pill'});assert.equal(actor(f,a).hp,6);assert.equal(bag(f,a,'Healing Qi Pill'),0);await f.deny('NPC_ACTIVITY_TRADE',sale,'NPC_ACTIVITY_NPC_FUNDS');assert.equal(task(f,a).pillsBought['Healing Qi Pill'],1);await verify(f);
});
test('ACT-08 trade review and funded denial; mortal and spoofed terms rejected',async()=>{
 const f=await workFixture('activity-trade-review'),a=await setupWorker(f,'review-worker'),m=await trainee(f,'mortal-worker','Uncultivated');await f.deny('NPC_ACTIVITY_START',{npcId:m},'NPC_ACTIVITY_START_INVALID');await workStart(f,a);await f.go('WAIT',{ticks:128});const p={npcId:a,direction:'buy_herb',itemId:herb,quantity:1};await f.deny('NPC_ACTIVITY_TRADE',{...p,price:0},'NPC_ACTIVITY_PAYLOAD_INVALID');assert.throws(()=>proposal(3,'NPC_ACTIVITY_TRADE',{...p,direction:'grant'}));assert.throws(()=>proposal(4,'NPC_ACTIVITY_TRADE',p));const wallet=f.s.wallets.pc_001.spirit_stones;const staged=await stageGMProposal(f.s,proposal(3,'NPC_ACTIVITY_TRADE',p));assert.ok(staged.ok,staged.code);await approveGMProposal(f.repo,staged);await f.refresh();assert.equal(npcActivityBalance(task(f,a)),3);assert.equal(f.s.wallets.pc_001.spirit_stones,wallet-3);await f.go('CREATOR_CURRENCY',{currency:'spirit_stones',operation:'set',amount:0});await f.deny('NPC_ACTIVITY_TRADE',p,'NPC_ACTIVITY_PLAYER_FUNDS');await dismiss(f,a);await f.deny('NPC_ACTIVITY_TRADE',p,'NPC_ACTIVITY_TRADE_INVALID');await verify(f);
});

test('ACT-09 harvested herbs enter existing alchemy and consumption ledger without duplication',async()=>{
 const f=await workFixture('activity-alchemy'),a=await setupWorker(f,'alchemy-worker');await f.go('WORLD_LIFE_ENABLE');await f.go('PRODUCTION_ENABLE');await workStart(f,a);await f.go('WAIT',{ticks:100});await workPause(f,a);const initial=qty(f,herb);await take(f,a,herb,3);assert.equal(qty(f,herb),initial+3);await grant(f,'Alchemy Cauldron',1);await f.go('SOURCE_TRAIN_EXTENDED',{name:'Alchemy'});await f.go('SOURCE_TRAIN_EXTENDED',{name:'Alchemy'});await f.go('SOURCE_EQUIP',{itemId:'Alchemy Cauldron'});await f.go('CREATOR_RESOURCE',{resource:'qi',operation:'set',amount:f.s.actors.pc_001.maxQi});const pills=qty(f,'Healing Qi Pill');await f.go('PILL_CRAFT');assert.equal(qty(f,herb),initial+2);assert.equal(qty(f,'Healing Qi Pill'),pills+1);await give(f,a,'Healing Qi Pill',1);await f.go('CREATOR_NPC_VITALS',{npcId:a,hp:1,qi:0});await f.go('NPC_RESOURCE_USE',{npcId:a,itemId:'Healing Qi Pill'});assert.equal(bag(f,a,'Healing Qi Pill'),0);assert.equal(actor(f,a).hp,6);assert.equal(qty(f,'Healing Qi Pill'),pills);assert.equal(f.s.productionEconomy.crafted,1);await verify(f);
});
test('ACT-10 explicit Foundation attempt does not credit a simultaneous work window',async()=>{
 const f=await workFixture('activity-breakthrough'),a=await setupWorker(f,'foundation-worker');await train(f,a);await f.go('WAIT',{ticks:1000});assert.equal(record(f,a).level,25);await grant(f,FOUNDATION_PILL,1);await give(f,a,FOUNDATION_PILL);await workStart(f,a);await f.go('WAIT',{ticks:15});assert.equal(task(f,a).credit,15);await f.go('NPC_FOUNDATION_ATTEMPT',{npcId:a},await face(f.s,20));assert.equal(record(f,a).level,26);assert.equal(task(f,a).credit,15);assert.equal(task(f,a).harvested,0);await f.go('WAIT',{ticks:1});assert.equal(task(f,a).harvested,1);await verify(f);
});
