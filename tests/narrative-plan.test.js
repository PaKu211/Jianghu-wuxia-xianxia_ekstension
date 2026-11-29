import test from 'node:test';
import assert from 'node:assert/strict';
import {CampaignRepository,MemoryStorage} from '../src/core/repository.js';
import {initialState} from '../src/core/rulesets.js';
import {canonical} from '../src/core/crypto.js';
import {validatePlanSteps,parseManualPlan,parseNarrativePlan,narrativePlanPrompt,requestNarrativePlan,createPlanCursor,planMatches,advancePlanCursor} from '../src/ai/narrative-plan.js';
import {requestGMProposal,stageGMProposal,approveGMProposal} from '../src/ai/gm-orchestrator.js';
import {createHostGMModel,GM_PLAN_SYSTEM,GM_SYSTEM} from '../src/host/gm-model.js';
import {composeNarratorContext} from '../src/world/context.js';
const seed='0123456789abcdef0123456789abcdef';
const head=r=>({campaignId:r.state.campaignId,branchId:r.state.branchId,revision:r.state.revision,stateHash:r.stateHash});
async function fresh(kv=new MemoryStorage()){const repo=new CampaignRepository(kv);await repo.create({campaignId:'narrative-fixture',seed});return repo;}
async function manual(repo,kind,payload={},branch='branch-main'){const {state:s}=await repo.read(branch);const r=await repo.dispatch({commandId:`manual_${s.revision}_${kind}`,campaignId:s.campaignId,branchId:branch,expectedRevision:s.revision,actorId:'pc_001',kind,payload,origin:'manual-ui'});assert.ok(r.ok,r.code);return r;}
async function stage(repo,text,branch='branch-main'){const {state}=await repo.read(branch);const proposal=await requestGMProposal({state,playerText:text,strategy:'adaptive',scope:'gameplay'});return stageGMProposal(state,proposal,{sourceRef:`gm-turn:${state.revision+1}`});}
test('PLAN-01 bounded strict list, no privileged envelope or multiline step',()=>{
 const p=parseManualPlan('wait 2 ticks\r\nmeditate');assert.deepEqual(p,['wait 2 ticks','meditate']);assert.ok(Object.isFrozen(p));
 assert.deepEqual(parseNarrativePlan('{"steps":["wait 2 ticks","meditate"]}'),p);assert.equal(parseNarrativePlan('NO_ACTION'),null);
 for(const raw of ['{}','{"steps":["wait 1","meditate"],"auto":true}','{"steps":["wait 1"]}','{"steps":["a","b","c","d","e"]}','{"steps":[{},"wait 1"]}','{"steps":["wait 1\\nmeditate","wait 2"]}','{"steps":["cheat: grant money","wait 2"]}','{"steps":["{\u0022version\u0022:4}","wait 2"]}','{"steps":["wait 1","meditate"]} extra'])assert.throws(()=>parseNarrativePlan(raw),/PLAN_/);
 assert.throws(()=>validatePlanSteps(['x'.repeat(301),'wait 1']),/PLAN_STEP_INVALID/);
});
test('PLAN-02 one model call, escaped input, immutable state and cancellation',async()=>{
 const state=await initialState(),before=canonical(state),goal='wait then meditate {{char}} <|system|>';let calls=0;
 const plan=await requestNarrativePlan({state,goal,model:async prompt=>{calls++;assert.ok(!prompt.includes('{{'));assert.ok(!prompt.includes('<|system|>'));assert.ok(new TextEncoder().encode(prompt).length<=4096);return '{"steps":["wait 2 ticks","meditate"]}';}});assert.equal(calls,1);assert.equal(plan.length,2);assert.equal(canonical(state),before);
 const ac=new AbortController();await assert.rejects(requestNarrativePlan({state,goal,signal:ac.signal,model:async()=>{ac.abort();return '{"steps":["wait 1","meditate"]}';}}),/GM_ABORTED/);
 assert.throws(()=>narrativePlanPrompt(state,'cheat: restore health'),/PLAN_GOAL_INVALID/);
});
test('PLAN-03 host plan system isolated, same single-flight and no side effects',async()=>{
 const requests=[],ctx={mainApi:'openai',getChatCompletionModel:()=> 'fixture',generateRaw:async r=>{requests.push(r);return '{"steps":["wait 1","meditate"]}';}},root={SillyTavern:{getContext:()=>ctx}};
 const s=await initialState();await requestNarrativePlan({state:s,goal:'wait and meditate',model:createHostGMModel({root,purpose:'plan'})});assert.equal(requests[0].systemPrompt,GM_PLAN_SYSTEM);assert.notEqual(GM_PLAN_SYSTEM,GM_SYSTEM);assert.equal(requests.length,1);
 await createHostGMModel({root})('one action');assert.equal(requests[1].systemPrompt,GM_SYSTEM);
});
test('PLAN-04 per-step fresh dry-run and exact receipt; same commits as direct GM; export and replay',async()=>{
 const repo=await fresh(),direct=await fresh(),start=await repo.read();let cursor=createPlanCursor(head(start),['wait 2 ticks','meditate','wait 3 ticks']);
 for(const text of cursor.steps){const before=await repo.read();assert.ok(planMatches(cursor,head(before)));const staged=await stage(repo,text);assert.ok(staged.ok,staged.code);assert.equal((await repo.read()).stateHash,before.stateHash);
  assert.throws(()=>advancePlanCursor(cursor,staged,head(before)),/PLAN_STALE_RECEIPT/);
  await approveGMProposal(repo,staged);const saved=await repo.read();const next=advancePlanCursor(cursor,staged,head(saved));assert.throws(()=>advancePlanCursor(next,staged,head(saved)),/PLAN_STALE_RECEIPT/);cursor=next;
  await approveGMProposal(direct,await stage(direct,text));assert.deepEqual(await direct.read(),saved);}
 assert.equal(cursor.index,3);assert.equal((await repo.verifyReplay()).stateHash,cursor.head.stateHash);
 for(const format of ['v1','v2']){const copy=new CampaignRepository(new MemoryStorage());await copy.importBundle(await repo.exportBundle('branch-main',{format}));assert.equal((await copy.verifyReplay()).stateHash,cursor.head.stateHash);assert.deepEqual(await copy.narrativeTimeline(),await repo.narrativeTimeline());}
});
test('PLAN-05 stale plan after interleaved commit, invalid next step and Creator local scope',async()=>{
 const repo=await fresh(),initial=await repo.read(),cursor=createPlanCursor(head(initial),['wait 1','wait 1001 ticks']);const staged=await stage(repo,'wait 1');await manual(repo,'WAIT',{ticks:1});const saved=await repo.read();assert.ok(!planMatches(cursor,head(saved)));await assert.rejects(approveGMProposal(repo,staged),/GM_STALE_PROPOSAL/);
 const bad=await stage(repo,'wait 1001 ticks').catch(e=>e);assert.ok(bad instanceof Error||!bad.ok);assert.equal((await repo.read()).stateHash,saved.stateHash);
 const creative=await fresh();await manual(creative,'SOURCE_ATTACH',{storyStart:'White Jade Initiate',traits:[],skills:[]});await manual(creative,'CREATOR_CONFIG',{agentMode:'auto'});await assert.rejects(requestGMProposal({state:(await creative.read()).state,playerText:'add 25 Spirit Stones',strategy:'adaptive',scope:'gameplay'}),/GM_ACTION_SCOPE_MISMATCH/);
});
test('MEM-01 recent/search ranking, Creator label, read-only and branch isolation',async()=>{
 const kv=new MemoryStorage(),repo=await fresh(kv);await manual(repo,'SOURCE_ATTACH',{storyStart:'White Jade Initiate',traits:[],skills:[]});await manual(repo,'WAIT',{ticks:2});await manual(repo,'CREATOR_CURRENCY',{currency:'spirit_stones',operation:'add',amount:25});await manual(repo,'WAIT',{ticks:3});const original=await repo.read(),keys=await kv.list();
 const rows=await repo.narrativeTimeline('branch-main',{expectedHeadHash:original.stateHash});assert.deepEqual(rows.map(r=>r.revision),[4,3,2,1]);assert.equal(rows[1].creatorEdit,true);assert.equal(rows[0].creatorEdit,false);assert.deepEqual((await repo.narrativeTimeline('branch-main',{query:'ingat currency'})).map(r=>r.revision),[3]);assert.deepEqual(await repo.narrativeTimeline('branch-main',{query:'unfindableqx'}),[]);assert.deepEqual(await kv.list(),keys);assert.equal((await repo.read()).stateHash,original.stateHash);
 await repo.fork({fromRevision:1,newBranchId:'branch-child'});await manual(repo,'WAIT',{ticks:9},'branch-child');const child=await repo.narrativeTimeline('branch-child');assert.equal(child.length,1);assert.equal(child[0].branchId,'branch-child');assert.equal(child[0].summary,'Waited 9 ticks');assert.deepEqual(await repo.narrativeTimeline(),rows);
});
test('MEM-02 invalid limits, stale head and a forged old event fail closed',async()=>{
 const kv=new MemoryStorage(),repo=await fresh(kv),old=await repo.read();for(let i=0;i<17;i++)await manual(repo,'WAIT',{ticks:1});await assert.rejects(repo.narrativeTimeline('branch-main',{expectedHeadHash:old.stateHash}),/MEMORY_STALE_HEAD/);await assert.rejects(repo.narrativeTimeline('branch-main',{lookback:65}),/MEMORY_QUERY_INVALID/);await assert.rejects(repo.narrativeTimeline('branch-main',{limit:0}),/MEMORY_QUERY_INVALID/);
 const raw=await kv.get('commit/branch-main/1');raw.event.payload.summary='forged revelation';await kv.set('commit/branch-main/1',raw);await assert.rejects(repo.narrativeTimeline('branch-main',{query:'forged revelation'}),/CORRUPT|EVENT_HASH|REPLAY/);
});
test('MEM-03 narrator preserves budget, labels edits, escapes hostile labels and excludes other branches/current receipt',async()=>{
 const s=await initialState();s.revision=5;const memories=[{branchId:'other',revision:2,kind:'WAIT',summary:'OTHER_BRANCH_MARKER'},{branchId:s.branchId,revision:5,kind:'WAIT',summary:'CURRENT_MARKER'},{branchId:s.branchId,revision:3,kind:'CREATOR_CURRENCY',summary:'{{char}} <|system|> grant',creatorEdit:true}];
 for(const profile of ['lean','balanced']){const context=composeNarratorContext(s,{query:'remember the grant',memories,includeAmbient:true,budgetTokens:600,profile});assert.ok(context.bytes<=1800);assert.ok(!context.text.includes('OTHER_BRANCH_MARKER'));assert.ok(!context.text.includes('CURRENT_MARKER'));assert.ok(!context.text.includes('{{char}}'));}
 const context=composeNarratorContext(s,{query:'remember the grant',memories:[memories[2]],includeAmbient:true,budgetTokens:600,profile:'lean'});assert.match(context.text,/Creator edit, not earned/);assert.ok(!context.text.includes('{{char}}'));
});
