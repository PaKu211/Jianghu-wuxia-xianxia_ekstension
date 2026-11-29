import test from 'node:test';
import assert from 'node:assert/strict';
import {CampaignRepository,MemoryStorage} from '../src/core/repository.js';
import {getCharacterStart} from '../src/source-systems/character-starts.js';
import {apply,replay,assertState} from '../src/core/kernel.js';
import {canonical,hashObject} from '../src/core/crypto.js';
import {sealEvent} from '../src/core/event-contracts.js';
import {activitySince,worldStudioView,assertWorldStudio} from '../src/creator/world-studio.js';
import {parseGMJSON,parseExplicitPlayerAction,gmModelPrompt,stageGMProposal,approveGMProposal,applyCreatorProposal} from '../src/ai/gm-orchestrator.js';
import {routeWithinLocation} from '../src/world/geography.js';
import {npcPositionAt} from '../src/world/npc-autonomy.js';
const npc={npcId:'tea-keeper',name:'Bao Ming',role:'Tea seller',description:'A quiet keeper of a tea stall.'};
const technique={abilityId:'gentle-breath',name:'Gentle Breath',description:'A custom breathing exercise.',effect:'restore_hp',amount:20,qiCost:3,cooldown:3};
const attrs={body:13,agility:13,endurance:13,spirit:13,comprehension:13,presence:11};
const cmd=(s,kind,payload={},extra={})=>({commandId:`studio_${s.revision}_${kind}`,campaignId:s.campaignId,branchId:s.branchId,actorId:'pc_001',expectedRevision:s.revision,origin:'manual-ui',kind,payload,...extra});
async function fixture(id='studio-fixture',story='Hearth and Home'){
 const repo=new CampaignRepository(new MemoryStorage());const p=getCharacterStart(story);let s=(await repo.create({campaignId:id,seed:'abcdef1234567890'})).state;
 async function go(kind,payload={},extra={}){const r=await repo.dispatch(cmd(s,kind,payload,extra));assert.ok(r.ok,kind+': '+r.code);s=r.nextState;return r;}
 async function deny(kind,payload,code,extra={}){const before=canonical(s),r=await repo.dispatch(cmd(s,kind,payload,extra));assert.equal(r.ok,false,kind);assert.equal(r.code,code);assert.equal(canonical((await repo.read()).state),before);return r;}
 await go('CHARACTER_CREATE',{storyStart:p.name,displayName:'Studio Witness',traits:[...new Set([...p.requiredTraits,...p.suggestedTraits])],skills:['Qi Circulation'],attributes:attrs,locationId:p.locationId,areaId:p.areaId});
 return {repo,go,deny,get s(){return s;},async refresh(){s=(await repo.read()).state;}};
}
const proposal=(version,kind,payload)=>parseGMJSON(JSON.stringify({version,action:{kind,payload}}));
test('STUDIO-01 opt-in, bounded activity accounting at enormous ticks, deterministic save and observation',async()=>{
 const f=await fixture('studio-activity','White Jade Initiate');await f.go('WAIT',{ticks:8});assert.equal(f.s.worldStudio,undefined);
 await f.deny('CREATOR_DEFINE_NPC',npc,'STUDIO_NOT_ENABLED');await f.go('STUDIO_ENABLE');assert.equal(worldStudioView(f.s).locals.every(n=>n.activity.work+n.activity.training+n.activity.rest===0),true);
 await f.go('WAIT',{ticks:64});
 const large=activitySince('Disciple','A','seed',0,Number.MAX_SAFE_INTEGER);assert.equal(large.work+large.training+large.rest,Math.floor(Number.MAX_SAFE_INTEGER/8));
 assert.deepEqual(activitySince('Disciple','A','seed',0,32),{work:1,training:2,rest:1});
 assert.deepEqual(activitySince('Merchant','B','seed',0,32),{work:2,training:1,rest:1});
 const name='Headmaster Liang';
 for(let i=0;i<8;i++){
  const p=f.s.actors.pc_001,n=npcPositionAt(name,f.s.logicalTick,{seed:f.s.seed});const path=routeWithinLocation(p.locationId,p.areaId,n.areaId);assert.ok(path);for(const toArea of path.slice(1))await f.go('MOVE_AREA',{toArea});
  if(worldStudioView(f.s).locals.some(n=>n.name===name))break;
 }
 const observedAt=f.s.logicalTick;await f.go('STUDIO_OBSERVE',{name});const o=f.s.worldStudio.observations[name];assert.equal(o.tick,observedAt);assert.equal(o.activity.work+o.activity.training+o.activity.rest,Math.floor((observedAt-f.s.worldStudio.enabledTick)/8));
 await f.go('WAIT',{ticks:64});assert.deepEqual(f.s.worldStudio.observations[name],o);
 assertState(f.s);assert.equal((await f.repo.verifyReplay()).stateHash,(await f.repo.read()).stateHash);
});
test('STUDIO-02 custom NPC anchor, editing, contacts, no wallet grant and save import',async()=>{
 const f=await fixture();await f.go('STUDIO_ENABLE');const pc=f.s.actors.pc_001,balance=canonical(f.s.wallets);
 const defined=await f.go('CREATOR_DEFINE_NPC',npc);assert.equal(defined.nextState.logicalTick,0);await f.go('STUDIO_MEET',{npcId:npc.npcId});await f.go('STUDIO_MEET',{npcId:npc.npcId});
 let n=f.s.worldStudio.npcs[npc.npcId];assert.equal(n.meetings,2);assert.equal(n.locationId,pc.locationId);assert.equal(n.areaId,pc.areaId??null);assert.equal(canonical(f.s.wallets),balance);
 await f.go('WAIT',{ticks:32});const beforeActivity=worldStudioView(f.s).npcs[0].activity;await f.go('CREATOR_DEFINE_NPC',{...npc,role:'Martial Elder'});assert.deepEqual(worldStudioView(f.s).npcs[0].activity,beforeActivity);n=f.s.worldStudio.npcs[npc.npcId];assert.equal(n.meetings,2);assert.equal(n.createdRevision,defined.revision);assert.equal(n.definition.role,'Martial Elder');
 await f.deny('CREATOR_DEFINE_NPC',{...npc,npcId:'other-keeper'},'STUDIO_NAME_EXISTS');
 await f.deny('CREATOR_DEFINE_NPC',{...npc,name:'Headmaster Liang'},'STUDIO_NPC_DEFINITION_INVALID');
 await f.deny('STUDIO_MEET',{npcId:'unknown-npc'},'STUDIO_NPC_NOT_PRESENT');
 const view=worldStudioView(f.s);assert.equal(view.npcs[0].local,true);await f.go('WAIT',{ticks:40});assert.ok(worldStudioView(f.s).npcs[0].activity.work>0);
 for(const format of ['v1','v2']){const saved=await f.repo.exportBundle('branch-main',{format}),restored=new CampaignRepository(new MemoryStorage());const r=await restored.importBundle(saved);assert.equal(r.stateHash,(await f.repo.read()).stateHash);assert.equal((await restored.verifyReplay()).stateHash,r.stateHash);}
});
test('STUDIO-03 technique spends Qi, restores bounded HP, cooldown survives edits, dead cannot cast',async()=>{
 const f=await fixture('studio-ability');await f.go('STUDIO_ENABLE');await f.go('CREATOR_DEFINE_ABILITY',technique);
 const pc=f.s.actors.pc_001;await f.go('CREATOR_RESOURCE',{resource:'hp',operation:'set',amount:10});await f.go('CREATOR_RESOURCE',{resource:'qi',operation:'refill',amount:0});
 const qi=f.s.actors.pc_001.qi,tick=f.s.logicalTick;assert.ok(qi>=3);
 await f.go('STUDIO_CAST',{abilityId:technique.abilityId});assert.equal(f.s.actors.pc_001.qi,qi-3);assert.equal(f.s.actors.pc_001.hp,Math.min(pc.maxHp,30));assert.equal(f.s.logicalTick,tick+1);
 const readyTick=f.s.worldStudio.abilities[technique.abilityId].readyTick;await f.deny('STUDIO_CAST',{abilityId:technique.abilityId},'STUDIO_COOLDOWN');
 await f.go('CREATOR_DEFINE_ABILITY',{...technique,amount:1000000,qiCost:0,cooldown:1});assert.equal(f.s.worldStudio.abilities[technique.abilityId].readyTick,readyTick);
 await f.go('WAIT',{ticks:3});await f.go('STUDIO_CAST',{abilityId:technique.abilityId});assert.equal(f.s.actors.pc_001.hp,pc.maxHp);
 await f.go('WAIT',{ticks:1});await f.deny('STUDIO_CAST',{abilityId:technique.abilityId},'STUDIO_NO_EFFECT');
 await f.go('CREATOR_DEFINE_ABILITY',{...technique,abilityId:'meridian-breath',name:'Meridian Breath',effect:'restore_meridians',amount:15,qiCost:0});await f.go('CREATOR_RESOURCE',{resource:'meridians',operation:'set',amount:50});await f.go('STUDIO_CAST',{abilityId:'meridian-breath'});assert.equal(f.s.actors.pc_001.meridianIntegrity,65);
 await f.go('CREATOR_RESOURCE',{resource:'hp',operation:'set',amount:0});await f.deny('STUDIO_CAST',{abilityId:technique.abilityId},'ACTOR_INCAPACITATED');await f.go('CREATOR_RESTORE');assert.equal(f.s.actors.pc_001.alive,true);
 assert.equal((await f.repo.verifyReplay()).stateHash,(await f.repo.read()).stateHash);
});
test('STUDIO-04 V4 permission and V3 natural action review, stale approval and prompt separation',async()=>{
 const f=await fixture('studio-ai');await f.go('STUDIO_ENABLE');const def=proposal(4,'CREATOR_DEFINE_NPC',npc);const rejected=await stageGMProposal(f.s,def);assert.equal(rejected.ok,false);assert.equal(rejected.code,'STUDIO_PERMISSION_REQUIRED');
 await f.go('CREATOR_CONFIG',{agentMode:'review'});let staged=await stageGMProposal(f.s,def);assert.ok(staged.ok);await approveGMProposal(f.repo,staged);await f.refresh();
 assert.equal(parseExplicitPlayerAction('Saya ingin temui Bao Ming.',f.s)?.kind,'STUDIO_MEET');assert.equal(parseExplicitPlayerAction('Saya ingin menemui Bao Ming sekarang.',f.s)?.kind,'STUDIO_MEET');assert.ok(gmModelPrompt(f.s,'Saya ingin menemui Bao Ming sekarang.').includes('STUDIO_MEET')); assert.equal(parseExplicitPlayerAction('Saya ingin temui Bao Ming lalu meditasi.',f.s),null);assert.equal(parseExplicitPlayerAction('Jika aman, temui Bao Ming',f.s),null);assert.equal(parseExplicitPlayerAction('I want to\nmeditate',f.s),null);
 const m=parseExplicitPlayerAction('I want to meet custom Bao Ming',f.s);assert.ok(m);staged=await stageGMProposal(f.s,m);assert.ok(staged.ok);await f.go('WAIT',{ticks:1});await assert.rejects(()=>approveGMProposal(f.repo,staged),/GM_STALE_PROPOSAL/);
 staged=await stageGMProposal(f.s,m);await approveGMProposal(f.repo,staged);await f.refresh();assert.equal(f.s.worldStudio.npcs[npc.npcId].meetings,1);
 await f.go('CREATOR_CONFIG',{agentMode:'auto'});await applyCreatorProposal(f.repo,proposal(4,'CREATOR_DEFINE_ABILITY',{...technique,name:'{{char}} <breath>'}));await f.refresh();
 const prompt=gmModelPrompt(f.s,'cast custom gentle-breath');assert.ok(prompt.includes('STUDIO_CAST'));assert.ok(!prompt.includes('{{char}}'));assert.ok(new TextEncoder().encode(prompt).length<=4096);
 assert.throws(()=>proposal(4,'STUDIO_ENABLE',{}),/GM_ACTION_FORBIDDEN/);assert.throws(()=>proposal(3,'CREATOR_DEFINE_NPC',npc),/GM_ACTION_FORBIDDEN/);assert.throws(()=>proposal(4,'CREATOR_DEFINE_NPC',{...npc,locationId:'Hidden place'}));
 assert.equal((await f.repo.verifyReplay()).stateHash,(await f.repo.read()).stateHash);
});
test('STUDIO-05 forged patch cannot change a custom encounter even with new valid hash',async()=>{
 const f=await fixture('studio-forgery');await f.go('STUDIO_ENABLE');await f.go('CREATOR_DEFINE_NPC',npc);const prior=f.s,r=await f.go('STUDIO_MEET',{npcId:npc.npcId});const e=r.events[0],bad=structuredClone(e);
 const patch=bad.payload.changes.find(p=>p.path.join('/')==='worldStudio/npcs/tea-keeper/meetings');assert.ok(patch);patch.value=0;
 const {eventHash,...body}=bad;const forged=await sealEvent(body);await assert.rejects(()=>replay(prior,[forged]));
 const tampered=structuredClone(f.s);tampered.worldStudio.npcs[npc.npcId].locationId='Nonexistent place';assert.throws(()=>assertWorldStudio(tampered));
});

test('STUDIO-06 custom quest requires existing definitions and records only successful gameplay',async()=>{
 const f=await fixture('studio-quest');await f.go('STUDIO_ENABLE');
 const q={questId:'tea-practice',title:'Tea Practice',description:'Meet the host and practice.',objectives:[{type:'custom_meeting',target:npc.npcId,count:1},{type:'custom_technique',target:technique.abilityId,count:1}],rewardStones:9};
 await f.deny('CREATOR_QUEST_DEFINE',q,'QUEST_STUDIO_CUSTOM_TARGET_UNKNOWN');await f.go('CREATOR_DEFINE_NPC',npc);await f.go('CREATOR_DEFINE_ABILITY',{...technique,qiCost:0});await f.go('CREATOR_QUEST_DEFINE',q);await f.go('CREATOR_QUEST_ACCEPT',{questId:q.questId});
 await f.go('CREATOR_RESOURCE',{resource:'hp',operation:'set',amount:10});await f.go('STUDIO_CAST',{abilityId:technique.abilityId});assert.deepEqual(f.s.questStudio.records[q.questId].progress.map(p=>p.count),[0,0]);await f.go('STUDIO_MEET',{npcId:npc.npcId});assert.deepEqual(f.s.questStudio.records[q.questId].progress.map(p=>p.count),[1,0]);
 await f.go('CREATOR_DEFINE_ABILITY',{...technique,qiCost:0,amount:100});assert.deepEqual(f.s.questStudio.records[q.questId].progress.map(p=>p.count),[1,0]);await f.go('WAIT',{ticks:3});await f.go('CREATOR_RESOURCE',{resource:'hp',operation:'set',amount:10});await f.go('STUDIO_CAST',{abilityId:technique.abilityId});
 const balance=f.s.wallets.pc_001.spirit_stones;await f.go('CREATOR_QUEST_CLAIM',{questId:q.questId});assert.equal(f.s.wallets.pc_001.spirit_stones,balance+9);await f.deny('CREATOR_QUEST_CLAIM',{questId:q.questId},'QUEST_STUDIO_ALREADY_CLAIMED');assert.equal((await f.repo.verifyReplay()).stateHash,(await f.repo.read()).stateHash);
});
