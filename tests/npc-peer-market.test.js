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
test('PEER-01 funded exchange conserves wallet and inventory, seller reserve, and legacy trade sees new balance',async()=>{
 const {f,buyer,seller}=await peerFixture();const wallet=f.s.wallets.pc_001.spirit_stones,stock=qty(f,'Healing Qi Pill');assert.equal(balance(f,buyer),15);assert.equal(balance(f,seller),0);const until=nextMarket(f);if(until>1){await f.go('WAIT',{ticks:until-1});assert.equal(market(f).receipts.length,0);}await f.go('WAIT',{ticks:1});
 assert.equal(market(f).receipts.length,1);assert.equal(market(f).receipts[0].buyer,buyer);assert.equal(market(f).receipts[0].seller,seller);assert.equal(bag(f,buyer,'Healing Qi Pill'),1);assert.equal(bag(f,seller,'Healing Qi Pill'),2);assert.equal(balance(f,buyer),0);assert.equal(balance(f,seller),15);assert.equal(f.s.wallets.pc_001.spirit_stones,wallet);assert.equal(qty(f,'Healing Qi Pill'),stock);await f.go('WAIT',{ticks:64});assert.equal(market(f).receipts.length,1);
 const prompt=gmModelPrompt(f.s,'sell a recovery pill to Rival seller');assert.match(prompt,/NPC_ACTIVITY_TRADE/);assert.match(prompt,/Autonomous peer pill trades/);assert.ok(new TextEncoder().encode(prompt).length<=4096);await grant(f,'Healing Qi Pill',1);await trade(f,seller,'sell_pill','Healing Qi Pill');assert.equal(balance(f,seller),0);assert.equal(f.s.wallets.pc_001.spirit_stones,wallet+15);await verify(f);
});
test('PEER-02 activation is manual only; missing funds, missing stock, dead actors and remote locations cannot trade',async()=>{
 const {f,buyer,seller}=await peerFixture('peer-denials',false);await f.deny('NPC_MARKET_ENABLE',{force:true},'NPC_MARKET_ENABLE_INVALID');await f.deny('NPC_MARKET_ENABLE',{},'NPC_COMBAT_PLAYER_REQUIRED',{origin:'ai-model'});assert.throws(()=>proposal(3,'NPC_MARKET_ENABLE',{}));assert.throws(()=>proposal(4,'NPC_MARKET_ENABLE',{}));await f.go('NPC_MARKET_ENABLE');await f.deny('NPC_MARKET_ENABLE',{},'NPC_MARKET_ENABLE_INVALID');
 await take(f,seller,'Healing Qi Pill',2);await f.go('WAIT',{ticks:32});assert.equal(market(f).receipts.length,0);await give(f,seller,'Healing Qi Pill',2);await f.go('CREATOR_NPC_VITALS',{npcId:seller,hp:0,qi:0});await f.go('WAIT',{ticks:32});assert.equal(market(f).receipts.length,0);await moveTo(f,'Market Square');await f.go('CREATOR_NPC_VITALS',{npcId:seller,hp:actor(f,seller).maxHp,qi:actor(f,seller).maxQi});await f.go('WAIT',{ticks:32});assert.equal(market(f).receipts.length,0);assert.equal(actor(f,seller).areaId,'Spring Path');await moveTo(f,'Spring Path');await f.go('WAIT',{ticks:32});assert.equal(market(f).receipts.length,1);await verify(f);
});
test('PEER-03 offscreen trade, atomic rollback, duplicate, semantic replay and fork',async()=>{
 const {f,buyer,seller}=await peerFixture('peer-offscreen',false);await dismiss(f,buyer);await dismiss(f,seller);await moveTo(f,'Market Square');await f.go('NPC_MARKET_ENABLE');const before=clone(f.s),head=(await f.repo.read()).stateHash,c=command(f.s,'WAIT',{ticks:nextMarket(f)});f.storage.failOn='head/branch-main';await assert.rejects(f.repo.dispatch(c),/INJECTED_STORAGE_FAILURE/);f.storage.failOn=null;assert.equal((await f.repo.read()).stateHash,head);const r=await f.repo.dispatch(c);assert.ok(r.ok,r.code);await f.refresh();assert.equal(market(f).receipts.length,1);assert.equal(market(f).receipts[0].areaId,'Spring Path');assert.equal((await f.repo.dispatch(c)).duplicate,true);assert.equal((await f.repo.read()).stateHash,r.stateHash);const forged=clone(f.s);forged.npcCombat.activity.market.receipts[0].areaId='Market Square';const {eventHash,...body}=clone(r.events[0]);body.payload.changes=changes(before,forged).filter(p=>!['revision','eventHeadHash'].includes(p.path[0]));await assert.rejects(async()=>replay(before,[await sealEvent(body)]),/COMBAT_SEMANTIC_REPLAY_DRIFT/);
 const fork=await f.repo.fork({fromRevision:before.revision,newBranchId:'market-fork'});assert.equal(fork.state.npcCombat.activity.market.receipts.length,0);const fr=await f.repo.dispatch(command(fork.state,'WAIT',{ticks:nextMarket({s:fork.state})}));assert.ok(fr.ok,fr.code);assert.deepEqual(fr.nextState.npcCombat.activity.market.receipts,market(f).receipts);assert.equal((await f.repo.verifyReplay('market-fork')).stateHash,fr.stateHash);assert.equal((await f.repo.read()).stateHash,r.stateHash);await verify(f);
});
test('PEER-04 long wait vs partitioned waits produce identical custody, receipts, balances and actors',async()=>{
 async function run(parts){const {f,buyer,seller}=await peerFixture('peer-partition');for(const ticks of parts)await f.go('WAIT',{ticks});await verify(f);return {actors:[actor(f,buyer),actor(f,seller)],activity:work(f),resources:res(f),wallet:f.s.wallets,inventory:f.s.sourceSystems.inventory};}const a=await run([160]),b=await run([15,1,7,33,64,40]);assert.deepEqual(a,b);
});
test('PEER-05 tampered market ledger rejected by state validation',async()=>{
 const {f,buyer,seller}=await peerFixture('peer-tamper');await f.go('WAIT',{ticks:32});assert.equal(market(f).receipts.length,1);for(const mutate of [s=>s.npcCombat.activity.market.receipts[0].buyer=seller,s=>s.npcCombat.activity.market.receipts[0].tick++,s=>s.npcCombat.activity.market.receipts[0].itemId='Raw Beast Core',s=>s.npcCombat.activity.market.receipts.push(clone(s.npcCombat.activity.market.receipts[0])),s=>s.npcCombat.resources.holdings[buyer]['Healing Qi Pill'].received=0]){const bad=clone(f.s);mutate(bad);assert.throws(()=>assertState(bad));}await verify(f);
});
