import test from 'node:test';
import assert from 'node:assert/strict';
import {CampaignRepository,MemoryStorage} from '../src/core/repository.js';
import {apply,assertState,replay} from '../src/core/kernel.js';
import {canonical,clone} from '../src/core/crypto.js';
import {roll} from '../src/core/rng.js';
import {sealEvent} from '../src/core/event-contracts.js';
import {getCharacterStart} from '../src/source-systems/character-starts.js';
import {getExtendedStart,requiredTraitsV2} from '../src/source-systems/extended-starts.js';
import {npcCombatCandidates} from '../src/world/npc-combat.js';
import {npcCombatGrievance} from '../src/world/npc-tactics.js';
import {routeWithinLocation} from '../src/world/geography.js';
import {parseGMJSON,parseExplicitPlayerAction} from '../src/ai/gm-proposal.js';
import {stageGMProposal,approveGMProposal,applyCreatorProposal} from '../src/ai/gm-orchestrator.js';
import {knownFactionConflicts,knownFactionReports,localNpcKnowledge,unresolvedNpcHostility,npcSocialView,socialConflictBlocks} from '../src/world/npc-social.js';
import {localScheduledNPCs} from '../src/world/npc-autonomy.js';
import {familiarityAt} from '../src/world/life.js';
import {simulateSocialResponse} from '../src/world/social-consequences.js';
const seed='0123456789abcdef0123456789abcdef';
const attributes={body:13,agility:13,endurance:13,spirit:13,comprehension:13,presence:11};
const command=(s,kind,payload={},extra={})=>({commandId:`tactics_${s.revision}_${kind}`,campaignId:s.campaignId,branchId:s.branchId,actorId:'pc_001',origin:'manual-ui',expectedRevision:s.revision,kind,payload,...extra});
async function face(s,desired,index=0){for(let i=0;i<2000;i++){const commandId=`tact_${s.revision}_${index}_${desired}_${i}`;if((await roll({seed:s.seed,branchId:s.branchId,commandId,drawIndex:index})).face===desired)return {commandId};}throw Error('NO_TEST_ROLL');}
async function fixture(campaignId,start='Iron Body Acolyte',enabled=true){
 const storage=new MemoryStorage(),repo=new CampaignRepository(storage);let s=(await repo.create({campaignId,seed})).state;
 async function go(kind,payload={},extra={}){const c=command(s,kind,payload,extra),r=await repo.dispatch(c);assert.ok(r.ok,`${kind}: ${r.code}`);s=r.nextState;return {r,c};}
 async function deny(kind,payload={},code,extra={}){const before=await repo.read(),r=await repo.dispatch(command(s,kind,payload,extra));assert.equal(r.ok,false,kind);if(code)assert.equal(r.code,code);assert.equal((await repo.read()).stateHash,before.stateHash);}
 if(start===null){await go('SOURCE_ATTACH',{storyStart:'The Heavens Take Notice',traits:[],skills:['Qi Circulation','Fist Technique']});await go('SOURCE_ASSIGN_ATTRIBUTES',{attributes});await go('SOURCE_ENABLE_PROGRESSION');}
 else {const p=getCharacterStart(start),q=getExtendedStart(start);if(p)await go('CHARACTER_CREATE',{storyStart:start,displayName:'Tactical witness',traits:[...p.requiredTraits],skills:['Qi Circulation'],attributes,locationId:p.locationId,areaId:p.areaId});else await go('CHARACTER_CREATE_V2',{version:2,storyStart:start,displayName:'Tactical witness',realmId:q.suggestedRealm,traits:requiredTraitsV2(start,q.suggestedRealm),skills:['Qi Circulation'],attributes,locationId:q.locationId,areaId:q.areaOptions[0]??null});}
 await go('COMBAT_POWER_ENABLE');await go('STUDIO_ENABLE');await go('NPC_COMBAT_ENABLE');if(enabled)await go('NPC_TACTICS_ENABLE');
 return {storage,repo,go,deny,get s(){return s;}};
}
async function verify(f){const head=(await f.repo.read()).stateHash;assert.equal((await f.repo.verifyReplay()).stateHash,head);for(const format of ['v1','v2']){const repo=new CampaignRepository(new MemoryStorage());const r=await repo.importBundle(await f.repo.exportBundle('branch-main',{format}));assert.equal(r.stateHash,head);assert.equal((await repo.verifyReplay()).stateHash,head);}return head;}
async function begin(f,id,stakes='duel'){assert.ok(npcCombatCandidates(f.s).some(n=>n.id===id),`candidate ${id} at ${f.s.actors.pc_001.locationId}/${f.s.actors.pc_001.areaId}`);return f.go('NPC_COMBAT_BEGIN',{npcId:id,stakes});}
async function vitals(f,id,hp,qi){await f.go('CREATOR_NPC_VITALS',{npcId:id,hp,qi});}
const wait=(f,extra={})=>f.go('WAIT',{ticks:1},extra);
const retreat=f=>f.go('NPC_COMBAT_RETREAT');
async function custom(f,id){await f.go('CREATOR_DEFINE_NPC',{npcId:id,name:'NPC '+id,role:'Wanderer',description:'Tactical fixture'});return 'encnpc_c_'+id;}
const hammer={abilityId:'tact-hammer',name:'Tactical Hammer',description:'Explicit test technique',effect:'damage_physical',amount:1000000,qiCost:0,cooldown:1};
async function cast(f,id){return f.go('STUDIO_CAST_TARGET',{abilityId:hammer.abilityId,targetId:id},await face(f.s,20));}
async function moveTo(f,area){const pc=f.s.actors.pc_001,path=routeWithinLocation(pc.locationId,pc.areaId,area);assert.ok(path);for(const toArea of path.slice(1))await f.go('MOVE_AREA',{toArea});}
const enable=f=>f.go('NPC_SOCIAL_ENABLE');
const reconcile=(f,id,extra={})=>f.go('NPC_RECONCILE',{npcId:id},extra);
const report=(f,id,witnessId)=>f.go('NPC_CONFLICT_REPORT',{npcId:id,witnessId});
const mediate=(f,id)=>f.go('NPC_CONFLICT_MEDIATE',{npcId:id});
const advance=(f,ticks)=>f.go('WAIT',{ticks});
async function home(f,name){if(!localScheduledNPCs(f.s,{limit:32}).some(n=>n.name===name)){await advance(f,32-(f.s.logicalTick%32));}assert.ok(localScheduledNPCs(f.s,{limit:32}).some(n=>n.name===name),`missing ${name} at tick ${f.s.logicalTick}`);}
const victim='encnpc_a_074',witness='encnpc_a_185',witnessName='Monk Jin-Tae',otherName='Iron Nun Hyun';
async function factionFixture(campaign){const f=await fixture(campaign);await enable(f);await f.go('WORLD_LIFE_ENABLE');await f.go('RELATIONSHIPS_ENABLE');await f.go('CREATOR_DEFINE_ABILITY',hammer);await begin(f,victim,'hostile');await cast(f,victim);assert.equal(f.s.npcCombat.lastOutcome.outcome,'kill');return f;}


test('WIT-01 same-faction co-present witness reports first kill without player disclosure',async()=>{
 const f=await fixture('eyewitness');await enable(f);await f.go('NPC_WITNESSES_ENABLE');await f.go('CREATOR_DEFINE_ABILITY',hammer);await begin(f,victim,'hostile');await cast(f,victim);const r=f.s.npcCombat.social.reports[victim];assert.ok(r,'no witnessed report');assert.equal(r.witnessed,true);assert.equal(r.reportedAt,f.s.npcCombat.rewards[victim].tick);assert.equal(r.publicAt,r.reportedAt+8);assert.equal(r.revision,f.s.npcCombat.rewards[victim].revision);assert.equal(Object.keys(f.s.npcCombat.social.reports).length,1);const w=npcSocialView(f.s).reports[0].witness;assert.equal(knownFactionConflicts(f.s,w),1);const other=localScheduledNPCs(f.s,{limit:32}).find(n=>n.faction==='Shaolin Temple'&&n.name!==w);assert.ok(other);assert.equal(knownFactionConflicts(f.s,other.name),0);await advance(f,8);assert.equal(knownFactionConflicts(f.s,other.name),1);await f.deny('NPC_CONFLICT_REPORT',{npcId:victim,witnessId:witness},'NPC_SOCIAL_ALREADY_REPORTED');await f.go('NPC_LOOT_CLAIM',{npcId:victim});await vitals(f,victim,1,0);await advance(f,32);await home(f,'Disciple Gang');await begin(f,victim,'hostile');await cast(f,victim);assert.deepEqual(f.s.npcCombat.social.reports[victim],r);await f.deny('NPC_LOOT_CLAIM',{npcId:victim},'NPC_LOOT_ALREADY_CLAIMED');await verify(f);
});
test('WIT-02 opt-in is manual and nonretroactive; custom kills and explicit edits are not witnessed rewards',async()=>{
 const f=await factionFixture('eyewitness-retro');await f.deny('NPC_WITNESSES_ENABLE',{fake:true},'NPC_SOCIAL_WITNESSES_ENABLE_INVALID');await f.deny('NPC_WITNESSES_ENABLE',{},'NPC_COMBAT_PLAYER_REQUIRED',{origin:'ai-model'});await f.go('NPC_WITNESSES_ENABLE');assert.deepEqual(f.s.npcCombat.social.reports,{});await f.deny('NPC_WITNESSES_ENABLE',{},'NPC_SOCIAL_WITNESSES_ENABLE_INVALID');await advance(f,1);const id=await custom(f,'witness-custom');await begin(f,id,'hostile');await cast(f,id);assert.deepEqual(f.s.npcCombat.social.reports,{});await verify(f);
});

test('WIT-03 no same-area bystander, no report; nearby faction membership is insufficient',async()=>{const f=await fixture('eyewitness-private','Hearth and Home');await enable(f);await f.go('NPC_WITNESSES_ENABLE');await f.go('CREATOR_DEFINE_ABILITY',hammer);await moveTo(f,'Brew House');await advance(f,32-f.s.logicalTick%32);const id='encnpc_a_041';const present=localScheduledNPCs(f.s,{limit:32}).filter(n=>n.faction==='Celestial Pill Tower');assert.deepEqual(present.map(n=>n.name),['Brew Sister Yoon']);await begin(f,id,'hostile');await cast(f,id);assert.equal(f.s.npcCombat.lastOutcome.outcome,'kill');assert.deepEqual(f.s.npcCombat.social.reports,{});await verify(f);});

test('WIT-04 scoped knowledge distinguishes first-hand witness, delayed relay and unreported kill',async()=>{
 const f=await fixture('eyewitness-perspective');await enable(f);await f.go('NPC_WITNESSES_ENABLE');await f.go('CREATOR_DEFINE_ABILITY',hammer);await begin(f,victim,'hostile');await cast(f,victim);const r=f.s.npcCombat.social.reports[victim],rows=localNpcKnowledge(f.s),w=rows.find(x=>x.id===r.witnessId);assert.ok(w);assert.deepEqual(w.reports.map(x=>[x.victimId,x.source,x.knownFrom]),[[victim,'eyewitness',r.reportedAt]]);const other=localScheduledNPCs(f.s,{limit:32}).find(n=>n.faction==='Shaolin Temple'&&n.name!==w.name);assert.ok(other);assert.deepEqual(knownFactionReports(f.s,other.name),[]);assert.ok(!rows.some(x=>x.id===victim));await advance(f,8);assert.deepEqual(knownFactionReports(f.s,other.name).map(x=>[x.victimId,x.source,x.knownFrom]),[[victim,'local_relay',r.publicAt]]);await verify(f);
 const privateFight=await factionFixture('private-perspective');assert.deepEqual(localNpcKnowledge(privateFight.s).flatMap(x=>x.reports),[]);assert.deepEqual(knownFactionReports(privateFight.s,other.name),[]);await verify(privateFight);
});
