import {test} from 'node:test';
import assert from 'node:assert/strict';
import {initialState} from '../src/core/rulesets.js';
import {CampaignRepository,MemoryStorage} from '../src/core/repository.js';
import {stageGMProposal,approveGMProposal,buildNarratorHandoff,parseGMJSON} from '../src/ai/gm-orchestrator.js';
const action=ticks=>({kind:'WAIT',payload:{ticks}});
test('G103R-01 staging binds the state and proposal before asynchronous hashing',async()=>{
 const s=await initialState(),p=action(1),expected=await stageGMProposal(s,p);const pending=stageGMProposal(s,p);s.revision=1;s.wallets.pc_001.spirit_stones=900;p.payload.ticks=3;
 assert.deepEqual(await pending,expected);
});
test('G103R-02 approval cannot swap to another valid review during storage I/O',async()=>{
 const repo=new CampaignRepository(new MemoryStorage()),{state}=await repo.create();const a=await stageGMProposal(state,action(1)),b=await stageGMProposal(state,action(3));
 let resume;const gate=new Promise(r=>resume=r);const wrapped={read:async branch=>{await gate;return repo.read(branch);},dispatch:command=>repo.dispatch(command)};
 const pending=approveGMProposal(wrapped,a);Object.assign(a,b);resume();const result=await pending;
 assert.equal(result.stateHash,(await stageGMProposal(state,action(1))).review.expectedNextHash);assert.equal((await repo.read()).state.logicalTick,1);assert.ok((await repo.verifyReplay()).ok);
});
test('G103R-03 approved snapshot with an invalid result is rejected before dispatch',async()=>{
 const repo=new CampaignRepository(new MemoryStorage()),{state}=await repo.create();const a=await stageGMProposal(state,action(1));a.review.expectedNextHash='0'.repeat(64);
 let calls=0;const wrapped={read:branch=>repo.read(branch),dispatch:command=>{calls++;return repo.dispatch(command);}};
 await assert.rejects(approveGMProposal(wrapped,a),/GM_REVIEW_MISMATCH/);assert.equal(calls,0);assert.equal((await repo.read()).state.revision,0);
});
test('G103R-04 direct proposals must not silently downgrade unknown versions',async()=>{
 const s=await initialState();for(const version of [0,3,'2',null])await assert.rejects(stageGMProposal(s,{...action(1),version}),/GM_INVALID_PROPOSAL/);
 assert.equal((await stageGMProposal(s,{...action(1),version:1})).ok,true);
});
test('G103R-05 handoff requires current event head, not only revision and branch',async()=>{
 const repo=new CampaignRepository(new MemoryStorage()),{state}=await repo.create();await approveGMProposal(repo,await stageGMProposal(state,action(1)));const current=await repo.read();assert.match(buildNarratorHandoff(current.state,current.event),/JIANGHU_RESOLVED_TURN/);
 assert.throws(()=>buildNarratorHandoff(current.state,{...current.event,eventHash:'0'.repeat(64)}),/GM_EVENT_NOT_CURRENT/);
});
test('G103R-06 model JSON rejects nonliteral payloads and returns detached frozen data',()=>{
 for(const value of [null,true,{},[],[1]])assert.throws(()=>parseGMJSON(JSON.stringify({version:1,action:{kind:'WAIT',payload:{ticks:value}}})),/GM_INVALID_PAYLOAD/);
 const p=parseGMJSON('{"version":1,"action":{"kind":"WAIT","payload":{"ticks":1}}}');assert.ok(Object.isFrozen(p)&&Object.isFrozen(p.payload));
});
