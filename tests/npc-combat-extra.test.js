import test from 'node:test';
import assert from 'node:assert/strict';
import {CampaignRepository,MemoryStorage} from '../src/core/repository.js';
import {apply,replay} from '../src/core/kernel.js';
import {clone,canonical,hashObject} from '../src/core/crypto.js';
import {roll} from '../src/core/rng.js';
import {sealEvent} from '../src/core/event-contracts.js';
import {npcCombatCandidates} from '../src/world/npc-combat.js';
import {localScheduledNPCs} from '../src/world/npc-autonomy.js';
import {skillProgress} from '../src/source-systems/training.js';
const seed='0123456789abcdef0123456789abcdef';
const attrs={body:13,agility:13,endurance:13,spirit:13,comprehension:13,presence:11};
const def={abilityId:'npc-stress-hammer',name:'Stress Hammer',description:'Explicit stress-only technique',effect:'damage_physical',amount:1000000,qiCost:0,cooldown:1};
const command=(s,kind,payload={},id='extra_'+s.revision+'_'+kind)=>({commandId:id,campaignId:s.campaignId,branchId:s.branchId,actorId:'pc_001',origin:'manual-ui',expectedRevision:s.revision,kind,payload});
async function hit(s,index=0,face=20){for(let i=0;i<1000;i++){const id=`extra_${s.revision}_${index}_${face}_${i}`;if((await roll({seed:s.seed,branchId:s.branchId,commandId:id,drawIndex:index})).face===face)return id;}throw Error('NO_TEST_ROLL');}
async function fixture(id){const repo=new CampaignRepository(new MemoryStorage());let s=(await repo.create({campaignId:id,seed})).state;const go=async(k,p={},c)=>{const r=await repo.dispatch(command(s,k,p,c));assert.ok(r.ok,k+': '+r.code);s=r.nextState;return r;};await go('SOURCE_ATTACH',{storyStart:'The Heavens Take Notice',traits:[],skills:['Qi Circulation','Sword Art','Fist Technique']});await go('SOURCE_ASSIGN_ATTRIBUTES',{attributes:attrs});await go('SOURCE_ENABLE_PROGRESSION');await go('COMBAT_POWER_ENABLE');await go('STUDIO_ENABLE');await go('NPC_COMBAT_ENABLE');return {repo,go,get s(){return s;}};}
const custom=async(f,id)=>{await f.go('CREATOR_DEFINE_NPC',{npcId:id,name:'NPC '+id,role:'Wanderer',description:'Stress fixture'});return 'encnpc_c_'+id;};
const begin=(f,id,stakes='hostile')=>f.go('NPC_COMBAT_BEGIN',{npcId:id,stakes});
const cast=async(f,id)=>f.go('STUDIO_CAST_TARGET',{abilityId:def.abilityId,targetId:id},await hit(f.s));
async function verified(f){const head=(await f.repo.read()).stateHash;assert.equal((await f.repo.verifyReplay()).stateHash,head);return head;}
test('NPC-10 actual authored NPC killed by legacy ATTACK, schedule hides dead, rehashed event rejected',async()=>{
 const f=await fixture('npc-authored-kill');const n=npcCombatCandidates(f.s).find(n=>n.name==='Ferry Captain Yoon');assert.ok(n);await begin(f,n.id);await f.go('NPC_COMBAT_RETREAT');await f.go('CREATOR_NPC_VITALS',{npcId:n.id,hp:1,qi:0});await begin(f,n.id);const before=clone(f.s),r=await f.go('ATTACK',{targetId:n.id,techniqueId:'basic_sword'},await hit(f.s));assert.equal(f.s.npcCombat.lastOutcome.outcome,'kill');assert.ok(!localScheduledNPCs(f.s).some(x=>x.name===n.name));assert.ok(f.s.npcCombat.rewards[n.id]);const bad=clone(r.events[0]);bad.payload.summary+=' fabricated second reward';const {eventHash,...body}=bad;await assert.rejects(async()=>replay(before,[await sealEvent(body)]),/SEMANTIC_REPLAY_DRIFT/);await verified(f);
});
test('NPC-11 real learned Flame Palm burn settles a kill on WAIT and clears status; second wind once',async()=>{
 const f=await fixture('npc-dot');await f.go('RPG_ENABLE');await f.go('RESOURCE_RECOVERY_ENABLE');while(skillProgress(f.s.sourceSystems.training?.['Fist Technique']?.sessions??0).level<8)await f.go('SOURCE_TRAIN_EXTENDED',{name:'Fist Technique'});await f.go('SOURCE_LEARN_ABILITY',{name:'Flame Palm Strike'});const id=await custom(f,'burn-rival');await begin(f,id);const payload={name:'Flame Palm Strike',targetId:id},probe=await apply(f.s,command(f.s,'COMBAT_CAST',payload,await hit(f.s)));assert.ok(probe.ok,probe.code);const damage=f.s.actors[id].hp-probe.nextState.actors[id].hp;assert.ok(damage>0&&damage<f.s.actors[id].maxHp,`damage ${damage}`);await f.go('NPC_COMBAT_RETREAT');await f.go('CREATOR_NPC_VITALS',{npcId:id,hp:damage+1,qi:0});await begin(f,id);await f.go('COMBAT_CAST',payload,await hit(f.s));assert.equal(f.s.actors[id].hp,1);assert.ok(f.s.sourceStatuses.burn);await f.go('WAIT',{ticks:1});assert.equal(f.s.npcCombat.lastOutcome.outcome,'kill');assert.equal(f.s.sourceStatuses.burn,null);assert.equal(f.s.resourceRecovery.victories,1);await f.go('NPC_LOOT_CLAIM',{npcId:id});await verified(f);
});
test('NPC-12 stress: two independent runs, 20 hostile encounters, 20 claims, unique items, exact replay',async()=>{
 async function run(){const f=await fixture('npc-stress');await f.go('CREATOR_DEFINE_ABILITY',def);for(let n=0;n<20;n++){const id=await custom(f,'stress-'+n);await begin(f,id);await cast(f,id);const r=f.s.npcCombat.rewards[id];assert.ok(r&&r.claimedRevision===null);await f.go('NPC_LOOT_CLAIM',{npcId:id});if(r.itemId)await f.go('CREATOR_ITEM',{itemId:r.itemId,operation:'remove',quantity:1});const old=(await f.repo.read()).stateHash;const again=await f.repo.dispatch(command(f.s,'NPC_LOOT_CLAIM',{npcId:id}));assert.equal(again.code,'NPC_LOOT_ALREADY_CLAIMED');assert.equal((await f.repo.read()).stateHash,old);await f.go('WAIT',{ticks:1});}const all=Object.values(f.s.npcCombat.rewards);assert.equal(all.length,20);const items=all.map(x=>x.itemId).filter(Boolean);assert.equal(new Set(items).size,items.length);assert.ok(all.every(x=>x.claimedRevision!==null));assert.equal(f.s.sourceSystems.inventory['Spirit Herb Bundle'],20);const head=await verified(f);return {head,revision:f.s.revision,uniqueItems:items.length,rewards:all.length};}
 const one=await run(),two=await run();assert.deepEqual(one,two);console.log('NPC_STRESS_EVIDENCE',JSON.stringify(one));
});
