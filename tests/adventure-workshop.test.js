import test from 'node:test';
import assert from 'node:assert/strict';
import {CampaignRepository,MemoryStorage} from '../src/core/repository.js';
import {canonical} from '../src/core/crypto.js';
import {replay} from '../src/core/kernel.js';
import {sealEvent} from '../src/core/event-contracts.js';
import {parseGMJSON,parseExplicitPlayerAction,gmModelPrompt,stageGMProposal,approveGMProposal,applyCreatorProposal} from '../src/ai/gm-orchestrator.js';
import {questStudioView} from '../src/creator/quest-studio.js';
import {HERB,PILL,CAULDRON} from '../src/source-systems/production.js';
const attributes={body:13,agility:13,endurance:13,spirit:13,comprehension:13,presence:11};
const proposal=(version,kind,payload)=>parseGMJSON(JSON.stringify({version,action:{kind,payload}}));
const technique=(effect,extra={})=>({abilityId:'custom-'+effect.replaceAll('_','-'),name:'Workshop '+effect,description:'A creative recovery technique.',effect,amount:15,qiCost:0,cooldown:3,...extra});
const quest={questId:'herbal-workshop',title:'Herbal Workshop',description:'Gather, refine, and test the pill.',objectives:[{type:'gather',target:HERB,count:1},{type:'craft',target:PILL,count:1},{type:'consume',target:PILL,count:1}],rewardStones:13};
async function fixture(campaignId='workshop',storyStart='A Seat at the Table'){
 const repo=new CampaignRepository(new MemoryStorage());let s=(await repo.create({campaignId,seed:'abcdef1234567890'})).state;
 const cmd=(kind,payload,extra)=>({commandId:`workshop_${s.revision}_${kind}`,campaignId:s.campaignId,branchId:s.branchId,actorId:'pc_001',origin:'manual-ui',expectedRevision:s.revision,kind,payload,...extra});
 async function run(kind,payload={},extra={}){const r=await repo.dispatch(cmd(kind,payload,extra));assert.ok(r.ok,`${kind}: ${r.code}`);s=r.nextState;return r;}
 async function deny(kind,payload,code,extra={}){const old=canonical(s),r=await repo.dispatch(cmd(kind,payload,extra));assert.equal(r.ok,false,kind);assert.equal(r.code,code,kind);assert.equal(canonical((await repo.read()).state),old);return r;}
 async function review(p){const before=canonical(s),staged=await stageGMProposal(s,p);assert.ok(staged.ok,staged.code);assert.equal(canonical((await repo.read()).state),before);await approveGMProposal(repo,staged);s=(await repo.read()).state;return staged;}
 await run('SOURCE_ATTACH',{storyStart,traits:[],skills:['Alchemy','Qi Circulation']});await run('SOURCE_ASSIGN_ATTRIBUTES',{attributes});await run('SOURCE_ENABLE_PROGRESSION');
 return {repo,run,deny,review,get s(){return s;},async refresh(){s=(await repo.read()).state;}};
}
const progress=f=>f.s.questStudio.records[quest.questId].progress.map(p=>p.count);
async function verify(f){const head=(await f.repo.read()).stateHash;assert.equal((await f.repo.verifyReplay()).stateHash,head);for(const format of ['v1','v2']){const r=new CampaignRepository(new MemoryStorage());assert.equal((await r.importBundle(await f.repo.exportBundle('branch-main',{format}))).stateHash,head);assert.equal((await r.verifyReplay()).stateHash,head);}}
test('WORKSHOP-01 strict production objective targets, V3 only claim/accept, no forged count or custom effects',()=>{
 assert.deepEqual(proposal(4,'CREATOR_QUEST_DEFINE',quest).payload.objectives,quest.objectives);
 for(const [type,target] of [['gather',PILL],['craft',HERB],['consume','Unknown pill'],['consume','Spirit Stone']])assert.throws(()=>proposal(4,'CREATOR_QUEST_DEFINE',{...quest,objectives:[{type,target,count:1}]}));
 for(const kind of ['CREATOR_QUEST_ACCEPT','CREATOR_QUEST_CLAIM']){assert.equal(proposal(3,kind,{questId:quest.questId}).version,3);assert.throws(()=>proposal(4,kind,{questId:quest.questId}));assert.throws(()=>proposal(3,kind,{questId:quest.questId,rewardStones:99}));assert.throws(()=>proposal(3,kind,{questId:'Bad ID'}));}
 assert.throws(()=>proposal(4,'CREATOR_DEFINE_ABILITY',technique('restore_qi',{qiCost:1})));assert.throws(()=>proposal(4,'CREATOR_DEFINE_ABILITY',technique('restore_willpower',{effect:['restore_willpower']})));
});
test('WORKSHOP-02 live production chain, out-of-order action, reviewed accept and claim, replay and import',async()=>{
 const f=await fixture();await f.run('WORLD_LIFE_ENABLE');await f.run('PRODUCTION_ENABLE');await f.run('MOVE_AREA',{toArea:'Spring Path'});await f.run('SOURCE_TRAIN_EXTENDED',{name:'Alchemy'});await f.run('SOURCE_TRAIN_EXTENDED',{name:'Alchemy'});await f.run('SOURCE_EQUIP',{itemId:CAULDRON});
 await f.run('CREATOR_QUEST_DEFINE',quest);
 const accept=parseExplicitPlayerAction('Saya ingin terima misi Herbal Workshop.',f.s);assert.equal(accept.kind,'CREATOR_QUEST_ACCEPT');assert.ok(gmModelPrompt(f.s,'terima misi Herbal Workshop').includes('CREATOR_QUEST_ACCEPT'));
 const premature=await stageGMProposal(f.s,proposal(3,'CREATOR_QUEST_CLAIM',{questId:quest.questId}));assert.equal(premature.ok,false);
 await f.review(accept);assert.equal(questStudioView(f.s)[0].phase,'ACTIVE');
 await f.run('CREATOR_ITEM',{itemId:HERB,operation:'add',quantity:1});assert.deepEqual(progress(f),[0,0,0]);
 await f.run('PILL_CRAFT');assert.deepEqual(progress(f),[0,0,0]); // out of order
 await f.run('CREATOR_RESOURCE',{resource:'hp',operation:'set',amount:10});await f.run('SOURCE_CONSUME_ITEM',{itemId:PILL});assert.deepEqual(progress(f),[0,0,0]);
 await f.run('CREATOR_RESOURCE',{resource:'qi',operation:'refill',amount:0});await f.run('HERB_GATHER');assert.deepEqual(progress(f),[1,0,0]);await f.deny('HERB_GATHER',{},'PRODUCTION_GATHER_COOLDOWN');
 await f.run('PILL_CRAFT');assert.deepEqual(progress(f),[1,1,0]);await f.run('CREATOR_ITEM',{itemId:PILL,operation:'add',quantity:3});assert.deepEqual(progress(f),[1,1,0]);
 const previous=f.s,r=await f.run('SOURCE_CONSUME_ITEM',{itemId:PILL});assert.deepEqual(progress(f),[1,1,1]);assert.equal(questStudioView(f.s)[0].phase,'READY');
 const bad=structuredClone(r.events[0]),patch=bad.payload.changes.find(p=>p.path.join('/').endsWith('/progress/2/count')); // arrays may be patched as a whole
 if(patch)patch.value=0;else {const whole=bad.payload.changes.find(p=>p.path.join('/').includes('questStudio')&&p.path.join('/').endsWith('/progress'));assert.ok(whole);whole.value[2].count=0;}
 const {eventHash,...body}=bad;const forged=await sealEvent(body);await assert.rejects(()=>replay(previous,[forged]));
 assert.ok(gmModelPrompt(f.s,'klaim misi Herbal Workshop').includes('CREATOR_QUEST_CLAIM'));const claim=parseExplicitPlayerAction('klaim misi Herbal Workshop',f.s);assert.equal(claim.kind,'CREATOR_QUEST_CLAIM');assert.equal(parseExplicitPlayerAction('klaim misi Herbal Workshop lalu meditasi',f.s),null);
 await assert.rejects(()=>applyCreatorProposal(f.repo,claim),/GM_CREATOR_ACTION_REQUIRED/);
 const wallet=f.s.wallets.pc_001.spirit_stones;await f.review(claim);assert.equal(f.s.wallets.pc_001.spirit_stones,wallet+13);await f.deny('CREATOR_QUEST_CLAIM',{questId:quest.questId},'QUEST_STUDIO_ALREADY_CLAIMED');await verify(f);
});
test('WORKSHOP-03 bounded Qi and Willpower techniques, zero cost rule, no cap bypass or cooldown reset',async()=>{
 const f=await fixture('workshop-recovery');await f.run('STUDIO_ENABLE');const qi=technique('restore_qi'),will=technique('restore_willpower',{qiCost:3});await f.run('CREATOR_DEFINE_ABILITY',qi);await f.run('CREATOR_DEFINE_ABILITY',will);
 await f.deny('STUDIO_CAST',{abilityId:will.abilityId},'STUDIO_RPG_REQUIRED');await f.run('RPG_ENABLE');await f.run('CREATOR_RESOURCE',{resource:'qi',operation:'set',amount:0});const cap=f.s.actors.pc_001.maxQi;await f.run('STUDIO_CAST',{abilityId:qi.abilityId});assert.equal(f.s.actors.pc_001.qi,Math.min(cap,15));
 const ready=f.s.worldStudio.abilities[qi.abilityId].readyTick;await f.run('CREATOR_DEFINE_ABILITY',{...qi,amount:1000000,cooldown:1});assert.equal(f.s.worldStudio.abilities[qi.abilityId].readyTick,ready);await f.deny('STUDIO_CAST',{abilityId:qi.abilityId},'STUDIO_COOLDOWN');await f.run('WAIT',{ticks:3});await f.run('STUDIO_CAST',{abilityId:qi.abilityId});assert.equal(f.s.actors.pc_001.qi,cap);await f.run('WAIT',{ticks:1});await f.deny('STUDIO_CAST',{abilityId:qi.abilityId},'STUDIO_NO_EFFECT');
 await f.run('CREATOR_RESOURCE',{resource:'willpower',operation:'set',amount:0});const q0=f.s.actors.pc_001.qi;await f.run('STUDIO_CAST',{abilityId:will.abilityId});assert.equal(f.s.actors.pc_001.qi,q0-3);assert.ok(f.s.rpgProgression.willpower>=15);assert.ok(f.s.rpgProgression.willpower<=f.s.rpgProgression.maxWillpower);await verify(f);
});

import {worldDirectorView} from '../src/world/world-director.js';
test('DIRECTOR-10 player-authored quest claim is suggested only after actual gameplay; no added reward',async()=>{
 const f=await fixture('director-workshop');await f.run('WORLD_LIFE_ENABLE');await f.run('PRODUCTION_ENABLE');await f.run('MOVE_AREA',{toArea:'Spring Path'});const q={...quest,objectives:[{type:'gather',target:HERB,count:1}]};await f.run('CREATOR_QUEST_DEFINE',q);await f.run('CREATOR_QUEST_ACCEPT',{questId:q.questId});const pick=()=>worldDirectorView(f.s,{focus:'story'}).leads.find(r=>r.action?.kind==='CREATOR_QUEST_CLAIM');await f.run('CREATOR_ITEM',{itemId:HERB,operation:'add',quantity:1});assert.equal(pick(),undefined);await f.run('HERB_GATHER');assert.equal(questStudioView(f.s)[0].phase,'READY');const w=f.s.wallets.pc_001.spirit_stones,r=pick();assert.ok(r);assert.equal(f.s.wallets.pc_001.spirit_stones,w);await f.run(r.action.kind,r.action.payload);assert.equal(f.s.wallets.pc_001.spirit_stones,w+q.rewardStones);assert.equal(pick(),undefined);await verify(f);
});
