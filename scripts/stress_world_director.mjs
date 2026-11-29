import {worldDirectorView,worldDirectorHints} from '../src/world/world-director.js';
import {getCharacterStart} from '../src/source-systems/character-starts.js';
import {getExtendedStart,requiredTraitsV2} from '../src/source-systems/extended-starts.js';
import {routeWithinLocation} from '../src/world/geography.js';
import {skillProgress} from '../src/source-systems/training.js';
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

import {npcActivityBalance,NPC_MARKET_INTERVAL} from '../src/world/npc-activity.js';

import {npcGoalDecision} from '../src/world/npc-goals.js';
const set=(f,id,mode,target)=>f.go('NPC_GOAL_SET',{npcId:id,mode,target});
const elapsed=512,partitions=[1,7,13,3,29,17,8,51,2,31];
async function run(){
 let projections=0;const observe=s=>{const original=JSON.stringify(s);for(const focus of ['all','story','social','economy','explore']){const a=worldDirectorView(s,{focus}),b=worldDirectorView(s,{focus});assert.deepEqual(a,b);assert.ok(a.leads.length<=5);const hints=worldDirectorHints(s,{focus});assert.ok(hints.leads.every(r=>!Object.hasOwn(r,'action')));assert.ok(!hints.leads.some(r=>r.id.startsWith('contention:')||r.id.startsWith('achievement:')));projections+=3;}assert.equal(JSON.stringify(s),original);};
 const f=await workFixture('npc-awareness-stress');await f.go('NPC_GOALS_ENABLE');await f.go('NPC_SOCIAL_INTELLIGENCE_ENABLE');await f.go('NPC_AWARENESS_ENABLE');const ids=[];
 for(let group=0;group<2;group++){
  const cohort=[];for(let i=0;i<4;i++){const id=await setupWorker(f,`awareness-worker-${group}-${i}`);cohort.push(id);ids.push(id);}
  for(const id of cohort){await train(f,id);await workStart(f,id);await set(f,id,'auto-industrious',0);}
  for(const id of cohort)await dismiss(f,id);
 }
 await moveTo(f,'Market Square');observe(f.s);const start=f.s.logicalTick,save=await f.repo.exportBundle('branch-main',{format:'v2'}),other=new CampaignRepository(new MemoryStorage());await other.importBundle(save);
 await f.go('WAIT',{ticks:elapsed});observe(f.s);let part=0,remaining=elapsed;while(remaining>0){const ticks=Math.min(remaining,partitions[part%partitions.length]);const s=(await other.read()).state,r=await other.dispatch(command(s,'WAIT',{ticks}));assert.ok(r.ok,r.code);observe(r.nextState);remaining-=ticks;part++;}
 const g={s:(await other.read()).state};for(const id of ids){assert.deepEqual(actor(f,id),actor(g,id));assert.deepEqual(record(f,id),record(g,id));assert.deepEqual(task(f,id),task(g,id));const t=record(f,id),w=task(f,id);assert.ok(t.windows*8+t.credit+w.windows*16+w.credit<=f.s.logicalTick-Math.min(t.enrolledTick,w.enrolledTick));const {revision:rev,...fg}=f.s.npcCombat.goals.records[id],{revision:otherRev,...gg}=g.s.npcCombat.goals.records[id];assert.deepEqual(fg,gg);}
 assert.deepEqual(work(f).pool,work(g).pool);assert.deepEqual(res(f),res(g));assert.equal(qty(f,herb),0);const facts=x=>x.s.npcCombat.goals.intelligence.completions.map(({sourceRevision,completedRevision,...row})=>row);const contests=x=>x.s.npcCombat.goals.intelligence.awareness.contentions;assert.deepEqual(facts(f),facts(g));assert.deepEqual(contests(f),contests(g));assert.ok(contests(f).length>0);assert.ok(contests(f).every(r=>r.holderHarvestTick===r.tick));
 await verify(f);assert.equal((await other.verifyReplay()).stateHash,(await other.read()).stateHash);
 return {head:(await f.repo.read()).stateHash,commits:f.s.revision,ticks:f.s.logicalTick-start,partitionedWaits:part,npcs:ids.length,harvested:ids.reduce((n,id)=>n+task(f,id).harvested,0),sessions:ids.reduce((n,id)=>n+record(f,id).sessions,0),completedGoals:facts(f).length,contentions:contests(f).length,offscreenContentions:contests(f).filter(r=>!r.observed).length,projections,partitionMatch:true,replayAndImportMatch:true,noDoubleCredit:true};
}
const a=await run(),b=await run();assert.deepEqual(a,b);console.log(JSON.stringify({suite:'WORLD_DIRECTOR_STRESS',pass:true,runs:2,...a},null,2));
