import test from 'node:test';
import assert from 'node:assert/strict';
import {CampaignRepository,MemoryStorage} from '../src/core/repository.js';
import {apply,preview,replay,assertState} from '../src/core/kernel.js';
import {canonical,clone} from '../src/core/crypto.js';
import {roll} from '../src/core/rng.js';
import {sealEvent} from '../src/core/event-contracts.js';
import {parseGMJSON,parseExplicitPlayerAction,gmModelPrompt,stageGMProposal,approveGMProposal,applyCreatorProposal} from '../src/ai/gm-orchestrator.js';
import {abilityCombatModifiers,absorbAbilityDefense} from '../src/source-systems/ability-catalog.js';
import {applyWorldStudio} from '../src/creator/world-studio.js';
const attrs={body:13,agility:13,endurance:13,spirit:13,comprehension:13,presence:11};
const def=(effect,extra={})=>({abilityId:'studio-'+effect.replaceAll('_','-'),name:'Studio '+effect.replaceAll('_',' '),description:'A bounded creative technique.',effect,amount:effect==='weaken'?3:10,qiCost:3,cooldown:2,...extra});
const target=(effect)=>({abilityId:def(effect).abilityId,targetId:'npc_001'});
const self=(effect)=>({abilityId:def(effect).abilityId});
const propose=(version,kind,payload)=>parseGMJSON(JSON.stringify({version,action:{kind,payload}}));
const command=(s,kind,payload={},extra={})=>({commandId:'combatstudio_'+s.revision+'_'+kind,campaignId:s.campaignId,branchId:s.branchId,actorId:'pc_001',origin:'manual-ui',expectedRevision:s.revision,kind,payload,...extra});
async function face(s,desired){for(let n=0;n<1000;n++){const commandId=`combat_${s.revision}_${desired}_${n}`;if((await roll({seed:s.seed,branchId:s.branchId,commandId})).face===desired)return {commandId};}throw Error('NO_TEST_ROLL');}
async function fixture(id='combat-studio',power=true){
 const repo=new CampaignRepository(new MemoryStorage());let s=(await repo.create({campaignId:id,seed:'0123456789abcdef0123456789abcdef'})).state;
 async function go(kind,payload={},extra={}){const r=await repo.dispatch(command(s,kind,payload,extra));assert.ok(r.ok,kind+': '+r.code);s=r.nextState;return r;}
 async function deny(kind,payload,code,extra={}){const h=(await repo.read()).stateHash,r=await repo.dispatch(command(s,kind,payload,extra));assert.equal(r.ok,false,kind);assert.equal(r.code,code,kind);assert.equal((await repo.read()).stateHash,h);return r;}
 await go('SOURCE_ATTACH',{storyStart:'The Heavens Take Notice',traits:[],skills:['Qi Circulation','Sword Art','Fist Technique']});await go('SOURCE_ASSIGN_ATTRIBUTES',{attributes:attrs});await go('SOURCE_ENABLE_PROGRESSION');if(power)await go('COMBAT_POWER_ENABLE');await go('STUDIO_ENABLE');
 return {repo,go,deny,get s(){return s;},async refresh(){s=(await repo.read()).state;}};
}
async function verify(f){const head=(await f.repo.read()).stateHash;assert.equal((await f.repo.verifyReplay()).stateHash,head);for(const format of ['v1','v2']){const restored=new CampaignRepository(new MemoryStorage()),r=await restored.importBundle(await f.repo.exportBundle('branch-main',{format}));assert.equal(r.stateHash,head);assert.equal((await restored.verifyReplay()).stateHash,head);}}
test('COMBAT-STUDIO-01 definitions, explicit target and opt-in, no implicit grants',async()=>{
 const f=await fixture('combat-optin',false),before=canonical(f.s.actors),tick=f.s.logicalTick;
 for(const effect of ['damage_physical','damage_qi','drain_qi','damage_meridians','ward','weaken']){const r=await f.go('CREATOR_DEFINE_ABILITY',def(effect));assert.equal(r.receipt.dice,null);}
 assert.equal(canonical(f.s.actors),before);assert.equal(f.s.logicalTick,tick);assert.equal(f.s.worldStudio.combat,undefined);
 assert.throws(()=>propose(4,'CREATOR_DEFINE_ABILITY',def('weaken',{amount:13})));assert.throws(()=>propose(4,'CREATOR_DEFINE_ABILITY',def('fire_script')));
 await f.deny('STUDIO_CAST_TARGET',target('damage_physical'),'STUDIO_COMBAT_POWER_REQUIRED');await f.go('COMBAT_POWER_ENABLE');
 await f.deny('STUDIO_CAST',self('damage_physical'),'STUDIO_TARGET_REQUIRED');await f.deny('STUDIO_CAST_TARGET',target('ward'),'STUDIO_TARGET_REQUIRED');
 for(const targetId of ['pc_001','missing','constructor'])await f.deny('STUDIO_CAST_TARGET',{...target('damage_physical'),targetId},'STUDIO_COMBAT_TARGET_INVALID');
 await f.deny('STUDIO_CAST_TARGET',{...target('damage_physical'),damage:999},'STUDIO_PAYLOAD_INVALID');
 await f.deny('STUDIO_CAST_TARGET',target('damage_physical'),'STUDIO_PERMISSION_REQUIRED',{origin:'ai-model'});
 const s=clone(f.s);s.actors.npc_001.areaId='Elsewhere';assert.equal(preview(s,command(s,'STUDIO_CAST_TARGET',target('damage_physical'))).code,'STUDIO_COMBAT_TARGET_INVALID');
 const direct=clone(f.s);assert.throws(()=>applyWorldStudio(direct,command(direct,'STUDIO_CAST_TARGET',target('damage_physical'))),/STUDIO_ROLL_REQUIRED/);assert.equal(canonical(direct),canonical(f.s));
 await verify(f);
});
test('COMBAT-STUDIO-02 hit, miss, cost, cooldown, target drain and damage components',async()=>{
 const f=await fixture('combat-hit');for(const effect of ['damage_physical','damage_qi','drain_qi','damage_meridians'])await f.go('CREATOR_DEFINE_ABILITY',def(effect));
 const hp=f.s.actors.npc_001.hp,qi=f.s.actors.pc_001.qi,tick=f.s.logicalTick;
 const miss=await f.go('STUDIO_CAST_TARGET',target('damage_physical'),await face(f.s,1));assert.equal(miss.receipt.dice.face,1);assert.match(miss.receipt.summary,/missed/);assert.equal(f.s.actors.npc_001.hp,hp);assert.equal(f.s.actors.pc_001.qi,qi-3);assert.equal(f.s.logicalTick,tick+1);
 await f.deny('STUDIO_CAST_TARGET',target('damage_physical'),'STUDIO_COOLDOWN');await f.go('WAIT',{ticks:2});
 const before=clone(f.s),r=await f.go('STUDIO_CAST_TARGET',target('damage_physical'),await face(f.s,20));assert.ok(f.s.actors.npc_001.hp<hp);assert.deepEqual(await replay(before,r.events),r.nextState);
 const nextHp=f.s.actors.npc_001.hp;await f.go('STUDIO_CAST_TARGET',target('damage_qi'),await face(f.s,20));assert.ok(f.s.actors.npc_001.hp<nextHp);assert.ok(f.s.actors.npc_001.alive);
 const nq=f.s.actors.npc_001.qi,nm=f.s.actors.npc_001.meridianIntegrity;await f.go('STUDIO_CAST_TARGET',target('drain_qi'),await face(f.s,20));assert.equal(f.s.actors.npc_001.qi,nq-10);await f.go('STUDIO_CAST_TARGET',target('damage_meridians'),await face(f.s,20));assert.equal(f.s.actors.npc_001.meridianIntegrity,nm-10);
 const beforeHash=(await f.repo.read()).stateHash,dup=await f.repo.dispatch({...command(before,'STUDIO_CAST_TARGET',target('damage_physical')),commandId:r.events[0].commandId});assert.equal((await f.repo.read()).stateHash,beforeHash);assert.equal(dup.duplicate,true);assert.equal(dup.revision,r.revision);assert.deepEqual(dup.events,r.events);
 await verify(f);
});
test('COMBAT-STUDIO-03 higher-realm floor and immunity, valid replays on synthetic combat fixtures',async()=>{
 const f=await fixture('combat-higher');for(const effect of ['damage_physical','drain_qi','damage_meridians','weaken'])await f.go('CREATOR_DEFINE_ABILITY',def(effect,{amount:effect==='weaken'?5:1000000}));
 for(const realm of ['Foundation Establishment','Core Formation']){
  const s=clone(f.s);s.actors.npc_001.realmId=realm;s.actors.npc_001.hp=3;
  const r=await apply(s,command(s,'STUDIO_CAST_TARGET',target('damage_physical'),await face(s,20)));assert.ok(r.ok,r.code);assert.equal(r.nextState.actors.npc_001.hp,realm==='Foundation Establishment'?1:3);assert.equal(r.nextState.actors.npc_001.alive,true);assert.deepEqual(await replay(s,r.events),r.nextState);
  for(const effect of ['drain_qi','damage_meridians','weaken']){const b=await apply(s,command(s,'STUDIO_CAST_TARGET',target(effect),await face(s,20)));assert.ok(b.ok,b.code);assert.equal(b.nextState.actors.npc_001.qi,s.actors.npc_001.qi);assert.equal(b.nextState.actors.npc_001.meridianIntegrity,s.actors.npc_001.meridianIntegrity);assert.equal(b.nextState.worldStudio.combat,undefined);}
 }
});
test('COMBAT-STUDIO-04 ward and weaken snapshots, incoming attack, no consumption on miss, expiry',async()=>{
 const f=await fixture('combat-status');await f.go('CREATOR_DEFINE_ABILITY',def('ward',{amount:100}));await f.go('CREATOR_DEFINE_ABILITY',def('weaken'));
 const ward=await f.go('STUDIO_CAST',self('ward'));assert.equal(ward.receipt.dice,null);const row=clone(f.s.worldStudio.combat.ward);await f.go('CREATOR_DEFINE_ABILITY',def('ward',{amount:1,cooldown:1}));assert.deepEqual(f.s.worldStudio.combat.ward,row);
 const incoming={targetId:'pc_001',techniqueId:'basic_sword'},hp=f.s.actors.pc_001.hp;
 await f.go('ATTACK',incoming,{actorId:'npc_001',...await face(f.s,1)});assert.deepEqual(f.s.worldStudio.combat.ward,row);assert.equal(f.s.actors.pc_001.hp,hp);
 const hit=await f.go('ATTACK',incoming,{actorId:'npc_001',...await face(f.s,20)});assert.equal(f.s.worldStudio.combat,undefined);assert.equal(f.s.actors.pc_001.hp,hp);assert.match(hit.receipt.summary,/Ability defense prevented/);
 await f.go('STUDIO_CAST_TARGET',target('weaken'),await face(f.s,20));const weak=clone(f.s.worldStudio.combat.weaken);assert.deepEqual(abilityCombatModifiers(f.s,'npc_001','pc_001'),{hit:-3,defense:0});assert.deepEqual(abilityCombatModifiers(f.s,'pc_001','npc_001'),{hit:0,defense:-3});
 await f.go('CREATOR_DEFINE_ABILITY',def('weaken',{amount:12}));assert.deepEqual(f.s.worldStudio.combat.weaken,weak);const forged=clone(f.s);forged.worldStudio.combat.weaken.amount=13;assert.throws(()=>assertState(forged),/STUDIO_COMBAT_STATE_INVALID/);
 await f.go('WAIT',{ticks:4});assert.equal(f.s.worldStudio.combat,undefined);assert.deepEqual(abilityCombatModifiers(f.s,'pc_001','npc_001'),{hit:0,defense:0});await verify(f);
});
test('COMBAT-STUDIO-05 creator permission, reviewed target actions, no forged fields, quest actual use',async()=>{
 const f=await fixture('combat-agent'),d=def('damage_physical');let staged=await stageGMProposal(f.s,propose(4,'CREATOR_DEFINE_ABILITY',d));assert.equal(staged.ok,false);assert.equal(staged.code,'STUDIO_PERMISSION_REQUIRED');
 await f.go('CREATOR_CONFIG',{agentMode:'auto'});await applyCreatorProposal(f.repo,propose(4,'CREATOR_DEFINE_ABILITY',d));await f.refresh();
 const quest={questId:'combat-practice',title:'Combat Practice',description:'Use the technique.',objectives:[{type:'custom_technique',target:d.abilityId,count:1}],rewardStones:3};await f.go('CREATOR_QUEST_DEFINE',quest);await f.go('CREATOR_QUEST_ACCEPT',{questId:quest.questId});
 const text='gunakan jurus Studio damage physical pada Training Disciple';const p=parseExplicitPlayerAction(text,f.s);assert.equal(p.kind,'STUDIO_CAST_TARGET');assert.deepEqual(p.payload,target('damage_physical'));assert.equal(parseExplicitPlayerAction('gunakan jurus Studio damage physical',f.s),null);assert.ok(gmModelPrompt(f.s,text).includes('STUDIO_CAST_TARGET'));
 assert.throws(()=>propose(3,'STUDIO_CAST_TARGET',{...p.payload,damage:999}));assert.throws(()=>propose(4,'STUDIO_CAST_TARGET',p.payload));
 await assert.rejects(()=>applyCreatorProposal(f.repo,p),/GM_CREATOR_ACTION_REQUIRED/);
 const h=(await f.repo.read()).stateHash;staged=await stageGMProposal(f.s,p);assert.ok(staged.ok,staged.code);assert.equal((await f.repo.read()).stateHash,h);await f.go('WAIT',{ticks:1});await assert.rejects(()=>approveGMProposal(f.repo,staged),/GM_STALE_PROPOSAL/);
 staged=await stageGMProposal(f.s,p);assert.ok(staged.ok,staged.code);const prior=clone(f.s),r=await approveGMProposal(f.repo,staged);await f.refresh();assert.equal(f.s.questStudio.records[quest.questId].progress[0].count,1);
 const bad=clone(r.events[0]);bad.payload.summary+=' invented';const {eventHash,...body}=bad;await assert.rejects(async()=>replay(prior,[await sealEvent(body)]),/SEMANTIC_REPLAY_DRIFT/);
 await f.go('CREATOR_QUEST_CLAIM',{questId:quest.questId});await f.deny('CREATOR_QUEST_CLAIM',{questId:quest.questId},'QUEST_STUDIO_ALREADY_CLAIMED');await verify(f);
});
test('COMBAT-STUDIO-06 zero Qi, bounded target resources, victory reward and death cleanup',async()=>{
 const f=await fixture('combat-victory');await f.go('CREATOR_DEFINE_ABILITY',def('damage_qi',{amount:1000000}));await f.go('CREATOR_DEFINE_ABILITY',def('drain_qi',{amount:1000000}));await f.go('CREATOR_DEFINE_ABILITY',def('damage_meridians',{amount:1000000}));await f.go('CREATOR_DEFINE_ABILITY',def('ward'));
 await f.go('CREATOR_RESOURCE',{resource:'qi',operation:'set',amount:0});await f.deny('STUDIO_CAST_TARGET',target('damage_qi'),'RPG_RESOURCE_INSUFFICIENT');await f.go('CREATOR_RESOURCE',{resource:'qi',operation:'refill',amount:0});
 await f.go('STUDIO_CAST_TARGET',target('drain_qi'),await face(f.s,20));await f.go('STUDIO_CAST_TARGET',target('damage_meridians'),await face(f.s,20));assert.equal(f.s.actors.npc_001.qi,0);assert.equal(f.s.actors.npc_001.meridianIntegrity,0);
 await f.go('RPG_ENABLE');await f.go('RESOURCE_RECOVERY_ENABLE');await f.go('CREATOR_RESOURCE',{resource:'hp',operation:'set',amount:10});await f.go('STUDIO_CAST_TARGET',target('damage_qi'),await face(f.s,20));assert.equal(f.s.actors.npc_001.alive,false);assert.equal(f.s.resourceRecovery.victories,1);assert.equal(f.s.resourceRecovery.lastVictory.targetId,'npc_001');
 await f.go('WAIT',{ticks:2});await f.deny('STUDIO_CAST_TARGET',target('damage_qi'),'STUDIO_COMBAT_TARGET_INVALID');assert.equal(f.s.resourceRecovery.victories,1);
 await f.go('STUDIO_CAST',self('ward'));assert.ok(f.s.worldStudio.combat.ward);await f.go('CREATOR_RESOURCE',{resource:'hp',operation:'set',amount:0});assert.equal(f.s.worldStudio.combat,undefined);await f.deny('STUDIO_CAST',self('ward'),'ACTOR_INCAPACITATED');await verify(f);
});
