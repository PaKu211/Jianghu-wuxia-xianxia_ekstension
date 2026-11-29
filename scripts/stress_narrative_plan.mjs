/** Actual multi-step production/quest plans, differential against exact 0.54.
 * No provider or kernel authority from the planner; every step uses review. */
import assert from 'node:assert/strict';
import {resolve} from 'node:path';import {pathToFileURL} from 'node:url';
import {CampaignRepository,MemoryStorage} from '../src/core/repository.js';
import * as gm from '../src/ai/gm-orchestrator.js';
import {parseManualPlan,createPlanCursor,advancePlanCursor,planMatches} from '../src/ai/narrative-plan.js';
import {canonical} from '../src/core/crypto.js';
import {HERB,PILL,CAULDRON} from '../src/source-systems/production.js';
import {questStudioView} from '../src/creator/quest-studio.js';
const root=resolve(process.env.JIANGHU_BASELINE_054??'../baseline_054/jianghu-engine');
const load=p=>import(pathToFileURL(resolve(root,p)).href);const old=await load('src/core/repository.js'),oldGM=await load('src/ai/gm-orchestrator.js');
const opts={campaignId:'narrative-workshop',seed:'abcdef1234567890'};
const head=r=>({campaignId:r.state.campaignId,branchId:r.state.branchId,revision:r.state.revision,stateHash:r.stateHash});
const a=new old.CampaignRepository(new old.MemoryStorage()),b=new CampaignRepository(new MemoryStorage());
const same=(x,y)=>assert.equal(canonical(x),canonical(y));same(await a.create(opts),await b.create(opts));
let steps=0,plans=0,manual=0,denied=0,memories=0;
async function go(kind,payload={}){const {state:s}=await b.read(),cmd={commandId:`plan_fixture_${s.revision}_${kind}`,campaignId:s.campaignId,branchId:s.branchId,actorId:'pc_001',expectedRevision:s.revision,origin:'manual-ui',kind,payload};const x=await a.dispatch(cmd),y=await b.dispatch(cmd);assert.ok(y.ok,kind+': '+y.code);same(x,y);manual++;}
async function plan(text){let cursor=createPlanCursor(head(await b.read()),parseManualPlan(text));plans++;for(const intent of cursor.steps){const prior=await b.read();assert.ok(planMatches(cursor,head(prior)));same(prior,await a.read());const options={state:prior.state,playerText:intent,strategy:'adaptive',scope:'gameplay'};const prop=await gm.requestGMProposal(options),oldProp=await oldGM.requestGMProposal(options);same(prop,oldProp);assert.ok(prop&&prop.version!==4);const sourceRef=`gm-turn:${prior.state.revision+1}`;const review=await gm.stageGMProposal(prior.state,prop,{sourceRef}),other=await oldGM.stageGMProposal(prior.state,oldProp,{sourceRef});same(review,other);assert.ok(review.ok,intent+': '+review.code);same(await b.read(),prior);const x=await oldGM.approveGMProposal(a,other),y=await gm.approveGMProposal(b,review);same(x,y);cursor=advancePlanCursor(cursor,review,head(await b.read()));steps++;}assert.equal(cursor.index,cursor.steps.length);}
await go('SOURCE_ATTACH',{storyStart:'A Seat at the Table',traits:[],skills:['Alchemy','Qi Circulation']});await go('SOURCE_ASSIGN_ATTRIBUTES',{attributes:{body:13,agility:13,endurance:13,spirit:13,comprehension:13,presence:11}});await go('SOURCE_ENABLE_PROGRESSION');await go('WORLD_LIFE_ENABLE');await go('PRODUCTION_ENABLE');await go('MOVE_AREA',{toArea:'Spring Path'});await go('SOURCE_TRAIN_EXTENDED',{name:'Alchemy'});await go('SOURCE_TRAIN_EXTENDED',{name:'Alchemy'});await go('SOURCE_EQUIP',{itemId:CAULDRON});
for(let i=0;i<12;i++){
 const questId=`plan-workshop-${i+1}`;await go('CREATOR_QUEST_DEFINE',{questId,title:`Plan workshop ${i+1}`,description:'Gather, refine, consume.',objectives:[{type:'gather',target:HERB,count:1},{type:'craft',target:PILL,count:1},{type:'consume',target:PILL,count:1}],rewardStones:3});await go('CREATOR_QUEST_ACCEPT',{questId});const wallet=(await b.read()).state.wallets.pc_001.spirit_stones;
 await go('CREATOR_RESOURCE',{resource:'qi',operation:'refill',amount:0});await plan('wait 32 ticks\ngather herbs\ncraft healing pill');await go('CREATOR_RESOURCE',{resource:'hp',operation:'set',amount:10});await plan(`use source ${PILL}\nclaim sidequest ${questId}`);const current=await b.read();assert.equal(current.state.wallets.pc_001.spirit_stones,wallet+3);assert.equal(questStudioView(current.state).find(q=>q.id===questId)?.phase,'CLAIMED');
 const q=await b.narrativeTimeline('branch-main',{query:'claim sidequest',expectedHeadHash:current.stateHash,limit:3});assert.ok(q.some(r=>r.kind==='CREATOR_QUEST_CLAIM'&&!r.creatorEdit));memories+=q.length;
 const staged=await gm.stageGMProposal(current.state,{version:3,kind:'CREATOR_QUEST_CLAIM',payload:{questId}});assert.ok(!staged.ok);assert.equal(staged.code,'QUEST_STUDIO_ALREADY_CLAIMED');same(current,await b.read());denied++;
}
const latest=await b.read();same(latest,await a.read());for(const format of ['v1','v2']){const bundle=await b.exportBundle('branch-main',{format});same(bundle,await a.exportBundle('branch-main',{format}));const dest=new CampaignRepository(new MemoryStorage());assert.equal((await dest.importBundle(bundle)).stateHash,latest.stateHash);assert.equal((await dest.verifyReplay()).stateHash,latest.stateHash);same(await dest.narrativeTimeline(),await b.narrativeTimeline());}
assert.equal((await b.verifyReplay()).stateHash,latest.stateHash);assert.equal((await a.verifyReplay()).stateHash,latest.stateHash);
console.log(JSON.stringify({status:'PASS',plans,steps,manual,denied,memories,commits:latest.state.revision,head:latest.stateHash,formats:['v1','v2'],baseline:'0.54.0-alpha.1',identical:true},null,2));
