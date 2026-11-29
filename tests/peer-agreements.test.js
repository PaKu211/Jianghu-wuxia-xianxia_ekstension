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

import {npcActivityBalance,NPC_MARKET_INTERVAL} from '../src/world/npc-activity.js';
const market=f=>work(f).market;
const balance=(f,id)=>npcActivityBalance(task(f,id),market(f),id);
const trade=(f,id,direction,itemId,quantity=1)=>f.go('NPC_ACTIVITY_TRADE',{npcId:id,direction,itemId,quantity});
const nextMarket=f=>NPC_MARKET_INTERVAL-f.s.logicalTick%NPC_MARKET_INTERVAL;
async function peerFixture(campaign='peer-market',enabled=true){
 const f=await workFixture(campaign),buyer=await setupWorker(f,'buyer'),seller=await setupWorker(f,'seller');
 await workStart(f,buyer);await workStart(f,seller);await workPause(f,seller);
 await f.go('WAIT',{ticks:128});await trade(f,buyer,'buy_herb',herb,3);await f.go('WAIT',{ticks:128});await trade(f,buyer,'buy_herb',herb,2);
 await grant(f,'Healing Qi Pill',3);await give(f,seller,'Healing Qi Pill',3);
 if(enabled)await f.go('NPC_MARKET_ENABLE');return {f,buyer,seller};
}
import {peerAgreementsView,peerFamiliarity} from '../src/world/npc-activity.js';
import {composeNarratorContext} from '../src/world/context.js';
const offer=(f,buyer,seller,itemId='Healing Qi Pill')=>f.go('NPC_AGREEMENT_OFFER',{buyer,seller,itemId});
const latest=f=>market(f).agreements.records.at(-1);
const close=(f,kind='NPC_AGREEMENT_RESOLVE')=>f.go(kind,{agreementId:latest(f).id});
const enable=f=>f.go('NPC_AGREEMENTS_ENABLE');
const assets=f=>[clone(f.s.wallets),clone(f.s.sourceSystems.inventory)];

test('AGREE-01 real funded bilateral trade, no proposal assets, exact settlement, replay and saves',async()=>{
 const {f,buyer,seller}=await peerFixture('agreement-funded');await f.deny('NPC_AGREEMENT_OFFER',{buyer,seller,itemId:'Healing Qi Pill'},'NPC_AGREEMENT_NOT_ENABLED');await enable(f);
 const before=assets(f),tick=f.s.logicalTick;assert.equal(balance(f,buyer),15);assert.equal(balance(f,seller),0);
 await offer(f,buyer,seller);assert.equal(latest(f).status,'offered');assert.deepEqual(assets(f),before);assert.equal(bag(f,buyer,'Healing Qi Pill'),0);assert.equal(bag(f,seller,'Healing Qi Pill'),3);
 assert.equal(peerAgreementsView(f.s).active.id,latest(f).id);assert.equal(f.s.logicalTick,tick);await f.deny('NPC_AGREEMENT_OFFER',{buyer,seller,itemId:'Healing Qi Pill'},'NPC_AGREEMENT_OFFER_INVALID');
 const {r,c}=await close(f);assert.equal(latest(f).status,'completed');assert.equal(latest(f).closed.reason,'accepted');assert.equal(bag(f,buyer,'Healing Qi Pill'),1);assert.equal(bag(f,seller,'Healing Qi Pill'),2);assert.equal(balance(f,buyer),0);assert.equal(balance(f,seller),15);assert.deepEqual(assets(f),before);assert.equal(f.s.logicalTick,tick);assert.equal(market(f).receipts.length,0);
 assert.equal((await f.repo.dispatch(c)).duplicate,true);assert.equal((await f.repo.read()).stateHash,r.stateHash);await f.deny('NPC_AGREEMENT_RESOLVE',{agreementId:latest(f).id},'NPC_AGREEMENT_UNKNOWN');
 assert.match(composeNarratorContext(f.s,{query:'trade',budgetTokens:4000}).text,/one paid exchange/);await verify(f);
});

test('AGREE-02 independent refusal (buyer funds and seller reserve), cancellation and no hidden transfers',async()=>{
 const {f,buyer,seller}=await peerFixture('agreement-refusal');await enable(f);await take(f,seller,'Healing Qi Pill',2);const before=assets(f);
 await offer(f,buyer,seller);await close(f);assert.equal(latest(f).status,'refused');assert.equal(latest(f).closed.reason,'seller-reserve');assert.equal(balance(f,buyer),15);assert.equal(bag(f,seller,'Healing Qi Pill'),1);
 await workStart(f,seller);await offer(f,seller,buyer,'Qi Recovery Pill');await close(f);assert.equal(latest(f).status,'refused');assert.equal(latest(f).closed.reason,'buyer-funds');
 await offer(f,buyer,seller);await close(f,'NPC_AGREEMENT_CANCEL');assert.equal(latest(f).status,'cancelled');assert.equal(bag(f,buyer,'Healing Qi Pill'),0);assert.deepEqual(assets(f),before);await verify(f);
});

test('AGREE-03 local scope, stale proposal, interruption after travel, branch independence',async()=>{
 const {f,buyer,seller}=await peerFixture('agreement-fork');await enable(f);await offer(f,buyer,seller);const id=latest(f).id;const old=command(f.s,'NPC_AGREEMENT_RESOLVE',{agreementId:id});const side=(await f.repo.fork({fromRevision:f.s.revision,newBranchId:'other'})).state;
 const settled=await f.repo.dispatch(command(side,'NPC_AGREEMENT_RESOLVE',{agreementId:id}));assert.ok(settled.ok,settled.code);assert.equal(settled.nextState.npcCombat.activity.market.agreements.records.at(-1).status,'completed');
 await moveTo(f,'cottage');assert.equal(peerAgreementsView(f.s).active.id,id);const denied=await f.repo.dispatch(old);assert.equal(denied.code,'REVISION_CONFLICT');await close(f);assert.equal(latest(f).status,'interrupted');assert.equal(bag(f,buyer,'Healing Qi Pill'),0);assert.equal(balance(f,seller),0);assert.equal((await f.repo.read('other')).state.npcCombat.activity.market.agreements.records.at(-1).status,'completed');await verify(f);
});

test('AGREE-04 expiration, invalid model origin, semantic receipt forgery, projection detachment',async()=>{
 const {f,buyer,seller}=await peerFixture('agreement-adversarial');await f.deny('NPC_AGREEMENTS_ENABLE',{},undefined,{origin:'model'});await enable(f);
 await f.deny('NPC_AGREEMENT_OFFER',{buyer,seller:buyer,itemId:'Healing Qi Pill'},'NPC_AGREEMENT_OFFER_INVALID');await f.deny('NPC_AGREEMENT_OFFER',{buyer,seller,itemId:'not-a-pill'},'NPC_AGREEMENT_OFFER_INVALID');
 // Stop autonomous exchange from consuming the same test stock during expiry.
 await take(f,seller,'Healing Qi Pill',2);await offer(f,buyer,seller);await f.go('WAIT',{ticks:96});await close(f);assert.equal(latest(f).status,'interrupted');
 await offer(f,buyer,seller);const before=clone(f.s),view=peerAgreementsView(f.s);view.active.status='completed';assert.equal(latest(f).status,'offered');const {r}=await close(f,'NPC_AGREEMENT_CANCEL');
 const fake=clone(f.s);fake.npcCombat.activity.market.agreements.records.at(-1).status='refused';fake.npcCombat.activity.market.agreements.records.at(-1).closed.reason='seller-reserve';assertState(fake);const {eventHash,...body}=clone(r.events[0]);body.payload.changes=changes(before,fake).filter(row=>!['revision','eventHeadHash'].includes(row.path[0]));await assert.rejects(replay(before,[await sealEvent(body)]),/SEMANTIC_REPLAY_DRIFT/);await verify(f);
});

test('AGREE-05 shared custody and earned funds remain coherent across manual and autonomous exchanges',async()=>{
 const {f,buyer,seller}=await peerFixture('agreement-mixed');await enable(f);await offer(f,buyer,seller);await close(f);assert.equal(latest(f).status,'completed');
 await f.go('WAIT',{ticks:128});await trade(f,buyer,'buy_herb',herb,3);await f.go('WAIT',{ticks:128});await trade(f,buyer,'buy_herb',herb,2);assert.equal(balance(f,buyer),15);assert.equal(market(f).receipts.length,0);await take(f,buyer,'Healing Qi Pill',1);const before=assets(f);await f.go('WAIT',{ticks:nextMarket(f)});assert.equal(market(f).receipts.length,1);assert.equal(market(f).receipts[0].buyer,buyer);assert.equal(bag(f,buyer,'Healing Qi Pill'),1);assert.equal(bag(f,seller,'Healing Qi Pill'),1);assert.equal(balance(f,buyer),0);assert.equal(balance(f,seller),30);assert.deepEqual(assets(f),before);await verify(f);
});

test('AGREE-06 bounded 128-proposal ledger and deterministic mixed refusal/cancel stress',async t=>{
 const {f,buyer,seller}=await peerFixture('agreement-cap');await enable(f);await take(f,seller,'Healing Qi Pill',2);const base=clone(f.s),before=assets(f);
 async function run(){let s=clone(base),events=[];for(let i=0;i<128;i++){
  for(const [kind,payload] of [['NPC_AGREEMENT_OFFER',{buyer,seller,itemId:'Healing Qi Pill'}],[i%2?'NPC_AGREEMENT_CANCEL':'NPC_AGREEMENT_RESOLVE',null]]){const p=payload??{agreementId:s.npcCombat.activity.market.agreements.records.at(-1).id};const r=await apply(s,command(s,kind,p));assert.ok(r.ok,r.code);s=r.nextState;events.push(...r.events);}
  assert.equal(s.npcCombat.activity.market.agreements.records.at(-1).status,i%2?'cancelled':'refused');assert.deepEqual([s.wallets,s.sourceSystems.inventory],before);assert.equal(s.npcCombat.activity.market.receipts.length,0);
 }
 const denied=await apply(s,command(s,'NPC_AGREEMENT_OFFER',{buyer,seller,itemId:'Healing Qi Pill'}));assert.equal(denied.code,'NPC_AGREEMENT_OFFER_INVALID');assert.equal(s.npcCombat.activity.market.agreements.records.length,128);assert.equal(peerAgreementsView(s).remaining,0);assert.deepEqual(await replay(base,events),s);return {hash:s.eventHeadHash,ticks:s.logicalTick-base.logicalTick,commits:events.length,records:128,bytes:Buffer.byteLength(JSON.stringify(s.npcCombat.activity.market.agreements))};}
 const a=await run(),b=await run();assert.deepEqual(a,b);t.diagnostic(JSON.stringify(a));
});

test('ARCHIVE-01 explicit migration of legacy cap, paid receipt compaction and no repeat settlement',async t=>{
 const {f,buyer,seller}=await peerFixture('agreement-archive-migrate');await enable(f);await offer(f,buyer,seller);await close(f);
 const base=clone(f.s),before=assets(f);let s=clone(base),events=[];
 const step=async(kind,payload={})=>{const r=await apply(s,command(s,kind,payload));assert.ok(r.ok,r.code);s=r.nextState;events.push(...r.events);};
 for(let i=1;i<128;i++){await step('NPC_AGREEMENT_OFFER',{buyer,seller,itemId:'Healing Qi Pill'});await step('NPC_AGREEMENT_CANCEL',{agreementId:s.npcCombat.activity.market.agreements.records.at(-1).id});}
 const legacy=s.npcCombat.activity.market;assert.equal(legacy.agreements.records.length,128);assert.equal(peerAgreementsView(s).remaining,0);const original=legacy.agreements.records[0];
 await step('NPC_AGREEMENTS_ARCHIVE_ENABLE');let m=s.npcCombat.activity.market,a=m.agreements;assert.equal(a.records.length,32);assert.equal(a.archive.counts.completed,1);assert.equal(a.archive.counts.cancelled,95);assert.deepEqual(a.archive.trades,[{buyer,seller,itemId:'Healing Qi Pill',count:1}]);
 assert.equal(npcActivityBalance(s.npcCombat.activity.records[seller],m,seller),15);assert.equal(npcActivityBalance(s.npcCombat.activity.records[buyer],m,buyer),0);assert.equal(peerFamiliarity(m,buyer,seller),1);
 const denied=await apply(s,command(s,'NPC_AGREEMENT_RESOLVE',{agreementId:original.id}));assert.equal(denied.code,'NPC_AGREEMENT_UNKNOWN');
 for(let i=0;i<64;i++){await step('NPC_AGREEMENT_OFFER',{buyer,seller,itemId:'Healing Qi Pill'});await step('NPC_AGREEMENT_CANCEL',{agreementId:s.npcCombat.activity.market.agreements.records.at(-1).id});}
 m=s.npcCombat.activity.market;a=m.agreements;assert.equal(a.records.length,32);assert.equal(a.archive.counts.cancelled,159);assert.equal(a.archive.counts.completed,1);assert.deepEqual([s.wallets,s.sourceSystems.inventory],before);assert.equal(npcActivityBalance(s.npcCombat.activity.records[seller],m,seller),15);assert.equal(peerFamiliarity(m,buyer,seller),1);assert.deepEqual(await replay(base,events),s);
 const fake=clone(s);fake.npcCombat.activity.market.agreements.archive.trades[0].count++;assert.throws(()=>assertState(fake),/NPC_AGREEMENT_ARCHIVE_INVALID/);
 t.diagnostic(JSON.stringify({commits:events.length,archived:160,recent:32,hash:s.eventHeadHash,bytes:Buffer.byteLength(JSON.stringify(a))}));
});

test('ARCHIVE-02 paid archive on actual repository, save V1/V2 and fork preserve economic legs',async()=>{
 const {f,buyer,seller}=await peerFixture('agreement-archive-paid');await enable(f);await offer(f,buyer,seller);
 await f.deny('NPC_AGREEMENTS_ARCHIVE_ENABLE',{},'NPC_AGREEMENT_ARCHIVE_ENABLE_INVALID');await close(f);await f.go('NPC_AGREEMENTS_ARCHIVE_ENABLE');
 for(let i=0;i<32;i++){await offer(f,buyer,seller);await close(f,'NPC_AGREEMENT_CANCEL');}
 assert.equal(market(f).agreements.archive.counts.completed,1);assert.equal(balance(f,buyer),0);assert.equal(balance(f,seller),15);assert.equal(bag(f,buyer,'Healing Qi Pill'),1);assert.equal(peerFamiliarity(market(f),buyer,seller),1);
 await f.go('WAIT',{ticks:128});await trade(f,buyer,'buy_herb',herb,3);await f.go('WAIT',{ticks:128});await trade(f,buyer,'buy_herb',herb,2);await take(f,buyer,'Healing Qi Pill',1);await offer(f,buyer,seller);await close(f);assert.equal(balance(f,seller),30);assert.equal(balance(f,buyer),0);assert.equal(peerFamiliarity(market(f),buyer,seller),2);
 const fork=(await f.repo.fork({fromRevision:f.s.revision,newBranchId:'archived-side'})).state;const side=await f.repo.dispatch(command(fork,'NPC_AGREEMENT_OFFER',{buyer,seller,itemId:'Healing Qi Pill'}));assert.ok(side.ok,side.code);assert.equal(side.nextState.npcCombat.activity.market.agreements.records.at(-1).status,'offered');assert.equal(latest(f).status,'completed');await verify(f);
});

import {storyDesignerCandidates,makeDesignerProposal,proceduralStoryView} from '../src/world/procedural-story.js';
async function negotiatedFixture(id){const {f,buyer,seller}=await peerFixture(id);await enable(f);await f.go('NPC_AGREEMENTS_ARCHIVE_ENABLE');await f.go('WORLD_EXPEDITION_ENABLE');await f.go('NPC_NETWORK_ENABLE');await f.go('REGIONAL_AGRICULTURE_ENABLE');await f.go('PROCEDURAL_STORY_ENABLE');await f.go('STORY_DESIGNER_MODE',{manual:true});await f.go('STORY_NEGOTIATED_ENABLE');return {f,buyer,seller};}
const nrecord=f=>f.s.proceduralStory.designer.negotiated.records.at(-1);
async function publishAgreement(f){const candidate=storyDesignerCandidates(f.s).find(x=>x.template==='negotiation');assert.ok(candidate,JSON.stringify(storyDesignerCandidates(f.s)));const proposal=makeDesignerProposal(f.s,candidate.candidateId,candidate.defaultFraming);await f.go('STORY_DESIGNER_PUBLISH',proposal);return nrecord(f).id;}
const acceptNegotiated=(f,id)=>f.go('PROCEDURAL_STORY_ACCEPT',{storyId:id});
test('NEGOTIATED-01 refusal is a real outcome, exact matching retry pays once, archived story survives',async()=>{
 const {f,buyer,seller}=await negotiatedFixture('negotiated-retry');await take(f,seller,'Healing Qi Pill',2);await f.go('WAIT',{ticks:96});await offer(f,buyer,seller);
 const first=await publishAgreement(f);assert.equal(nrecord(f).parentId,null);await acceptNegotiated(f,first);await f.deny('PROCEDURAL_STORY_OBSERVE',{storyId:first},'STORY_ACTIONABLE_REAL_ACTION_REQUIRED');assert.deepEqual(proceduralStoryView(f.s).active.action,{kind:'NPC_AGREEMENT_RESOLVE',payload:{agreementId:latest(f).id}});const before=assets(f);await close(f);assert.equal(nrecord(f).status,'completed');assert.equal(nrecord(f).outcome.status,'refused');assert.equal(nrecord(f).outcome.reason,'seller-reserve');assert.deepEqual(assets(f),before);assert.equal(balance(f,buyer),15);assert.equal(balance(f,seller),0);
 await f.go('WAIT',{ticks:96});await give(f,seller,'Healing Qi Pill',2);await offer(f,buyer,seller);const second=await publishAgreement(f);assert.equal(nrecord(f).parentId,first);await acceptNegotiated(f,second);await close(f);assert.equal(nrecord(f).outcome.status,'completed');assert.equal(balance(f,buyer),0);assert.equal(balance(f,seller),15);assert.equal(bag(f,buyer,'Healing Qi Pill'),1);assert.match(proceduralStoryView(f.s).history.at(-1).detail,/One paid exchange occurred/);
 for(let i=0;i<33;i++){await offer(f,buyer,seller);await close(f,'NPC_AGREEMENT_CANCEL');}
 assert.equal(market(f).agreements.archive.counts.completed,1);assert.equal(market(f).agreements.archive.counts.refused,1);assert.equal(nrecord(f).parentId,first);assert.equal(nrecord(f).outcome.status,'completed');assert.equal(balance(f,seller),15);await verify(f);
});
test('NEGOTIATED-02 cancellation, pre-accept resolution, stale review, no fake completion or offscreen candidate',async()=>{
 const {f,buyer,seller}=await negotiatedFixture('negotiated-guards');await take(f,seller,'Healing Qi Pill',2);await f.go('WAIT',{ticks:96});await offer(f,buyer,seller);const candidate=storyDesignerCandidates(f.s).find(x=>x.template==='negotiation');const stale=makeDesignerProposal(f.s,candidate.candidateId,candidate.defaultFraming);await f.go('WAIT',{ticks:1});await f.deny('STORY_DESIGNER_PUBLISH',stale,'STORY_DESIGNER_STALE');const first=await publishAgreement(f);await close(f);assert.equal(nrecord(f).status,'interrupted');assert.equal(nrecord(f).outcome.status,'refused');await f.deny('PROCEDURAL_STORY_ACCEPT',{storyId:first},'PROCEDURAL_STORY_NOT_OPEN');
 await f.go('WAIT',{ticks:96});await offer(f,buyer,seller);const next=await publishAgreement(f);await acceptNegotiated(f,next);await close(f,'NPC_AGREEMENT_CANCEL');assert.equal(nrecord(f).status,'interrupted');assert.equal(nrecord(f).outcome.status,'cancelled');assert.equal(nrecord(f).parentId,null);
 await f.go('WAIT',{ticks:96});await offer(f,buyer,seller);await moveTo(f,'cottage');assert.equal(storyDesignerCandidates(f.s).some(x=>x.template==='negotiation'),false);await close(f);assert.equal(latest(f).status,'interrupted');await verify(f);
});

test('ARCHIVE-03 forty paid settlements per run across compaction, no grant after setup',async t=>{
 const {f,buyer,seller}=await peerFixture('archive-paid-stress');await enable(f);await f.go('NPC_AGREEMENTS_ARCHIVE_ENABLE');const base=clone(f.s),startWallet=f.s.wallets.pc_001.spirit_stones;
 async function run(){let s=clone(base),events=[];const g={get s(){return s},async go(kind,payload={}){const r=await apply(s,command(s,kind,payload));assert.ok(r.ok,kind+': '+r.code);s=r.nextState;events.push(...r.events);return {r};}};
  for(let n=0;n<40;n++){assert.equal(balance(g,buyer),15);assert.equal(balance(g,seller),0);assert.equal(bag(g,buyer,'Healing Qi Pill'),0);assert.equal(bag(g,seller,'Healing Qi Pill'),3);const before=assets(g);await offer(g,buyer,seller);await close(g);assert.equal(latest(g).status,'completed');assert.equal(balance(g,buyer),0);assert.equal(balance(g,seller),15);assert.deepEqual(assets(g),before);await take(g,buyer,'Healing Qi Pill');await trade(g,seller,'sell_pill','Healing Qi Pill');assert.equal(balance(g,seller),0);assert.equal(bag(g,buyer,'Healing Qi Pill'),0);assert.equal(bag(g,seller,'Healing Qi Pill'),3);assert.equal(g.s.wallets.pc_001.spirit_stones,startWallet+15);assert.equal(market(g).receipts.length,0);
   if(n<39){await g.go('WAIT',{ticks:128});await trade(g,buyer,'buy_herb',herb,3);await g.go('WAIT',{ticks:128});await trade(g,buyer,'buy_herb',herb,2);assert.equal(g.s.wallets.pc_001.spirit_stones,startWallet);}
  }assert.equal(market(g).agreements.records.length,32);assert.equal(task(g,buyer).herbsSold,200);assert.equal(task(g,seller).pillsBought['Healing Qi Pill'],40);assert.equal(market(g).agreements.archive.counts.completed,8);assert.equal(market(g).agreements.archive.trades[0].count,8);assert.equal(peerFamiliarity(market(g),buyer,seller),8);assert.deepEqual(await replay(base,events),s);return {hash:s.eventHeadHash,ticks:s.logicalTick-base.logicalTick,commits:events.length,settlements:40,playerWallet:s.wallets.pc_001.spirit_stones,ledgerBytes:Buffer.byteLength(JSON.stringify(market(g).agreements))};}
 const a=await run(),b=await run();assert.deepEqual(a,b);t.diagnostic(JSON.stringify(a));
});
