/** Long mixed combat/recovery/status history with real repository, duplicate,
 * fork, replay and both save encodings. No actor stats injected. */
import assert from 'node:assert/strict';
import {CampaignRepository,MemoryStorage} from '../src/core/repository.js';
import {roll} from '../src/core/rng.js';
const repo=new CampaignRepository(new MemoryStorage());let s=(await repo.create({campaignId:'combat-studio-stress',seed:'0123456789abcdef0123456789abcdef'})).state;
let commits=0,denials=0,duplicates=0;
async function run(kind,payload={},hit=false){
 let commandId=`studio_stress_${s.revision}_${kind}`;if(hit){let found=false;for(let i=0;i<1000;i++){commandId=`studio_stress_${s.revision}_${i}`;if((await roll({seed:s.seed,branchId:s.branchId,commandId})).face===20){found=true;break;}}assert.ok(found);}
 const c={commandId,campaignId:s.campaignId,branchId:s.branchId,actorId:'pc_001',origin:'manual-ui',expectedRevision:s.revision,kind,payload};const r=await repo.dispatch(c);assert.ok(r.ok,kind+': '+r.code);s=r.nextState;commits++;
 if(commits%25===0){const dup=await repo.dispatch(c);assert.equal(dup.duplicate,true);assert.equal((await repo.read()).stateHash,r.stateHash);duplicates++;}return r;
}
await run('SOURCE_ATTACH',{storyStart:'The Heavens Take Notice',traits:[],skills:['Qi Circulation','Sword Art']});await run('SOURCE_ASSIGN_ATTRIBUTES',{attributes:{body:13,agility:13,endurance:13,spirit:13,comprehension:13,presence:11}});await run('SOURCE_ENABLE_PROGRESSION');await run('COMBAT_POWER_ENABLE');await run('STUDIO_ENABLE');
const ward={abilityId:'stress-ward',name:'Stress Ward',description:'Bounded test.',effect:'ward',amount:10,qiCost:1,cooldown:2},weaken={abilityId:'stress-weaken',name:'Stress Weaken',description:'Bounded test.',effect:'weaken',amount:3,qiCost:1,cooldown:2},drain={abilityId:'stress-drain',name:'Stress Drain',description:'Bounded test.',effect:'drain_qi',amount:1,qiCost:0,cooldown:1};
for(const d of [ward,weaken,drain])await run('CREATOR_DEFINE_ABILITY',d);
const quest={questId:'combat-discipline',title:'Combat discipline',description:'Five real uses.',objectives:[{type:'custom_technique',target:weaken.abilityId,count:5}],rewardStones:8};await run('CREATOR_QUEST_DEFINE',quest);await run('CREATOR_QUEST_ACCEPT',{questId:quest.questId});const balance=s.wallets.pc_001.spirit_stones;
for(let i=0;i<30;i++){
 await run('STUDIO_CAST',{abilityId:ward.abilityId});await run('STUDIO_CAST_TARGET',{abilityId:weaken.abilityId,targetId:'npc_001'},true);await run('STUDIO_CAST_TARGET',{abilityId:drain.abilityId,targetId:'npc_001'},true);
 const snapshot=structuredClone(s.worldStudio.combat.weaken);await run('CREATOR_DEFINE_ABILITY',{...weaken,amount:i%2?3:12});assert.deepEqual(s.worldStudio.combat.weaken,snapshot);
 const prior=await repo.read();const rejected=await repo.dispatch({commandId:`denied_${i}`,campaignId:s.campaignId,branchId:s.branchId,actorId:'pc_001',origin:'manual-ui',expectedRevision:s.revision,kind:'STUDIO_CAST_TARGET',payload:{abilityId:drain.abilityId,targetId:'pc_001'}});assert.equal(rejected.ok,false);assert.equal((await repo.read()).stateHash,prior.stateHash);denials++;
 await run('WAIT',{ticks:4});assert.equal(s.worldStudio.combat,undefined);
}
await run('CREATOR_QUEST_CLAIM',{questId:quest.questId});assert.equal(s.wallets.pc_001.spirit_stones,balance+8);assert.equal(s.actors.npc_001.qi,30);assert.equal(s.actors.npc_001.hp,45);for(const d of [ward,weaken,drain])assert.equal(s.worldStudio.abilities[d.abilityId].uses,30);
const head=await repo.read();assert.equal((await repo.verifyReplay()).stateHash,head.stateHash);for(const format of ['v1','v2']){const imported=new CampaignRepository(new MemoryStorage());const r=await imported.importBundle(await repo.exportBundle('branch-main',{format}));assert.equal(r.stateHash,head.stateHash);assert.equal((await imported.verifyReplay()).stateHash,head.stateHash);}
const fork=await repo.fork({fromRevision:5,newBranchId:'before-custom-combat'});assert.equal(Object.keys(fork.state.worldStudio.abilities).length,0);assert.equal((await repo.read()).stateHash,head.stateHash);
console.log(JSON.stringify({suite:'COMBAT_STUDIO_MIXED_STRESS',pass:true,commits,denials,duplicates,casts:90,definitionEdits:30,ledgerBytes:Buffer.byteLength(JSON.stringify(s.worldStudio)),head:head.stateHash,formats:['v1','v2'],fork:true},null,2));
