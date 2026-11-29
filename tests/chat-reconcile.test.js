import {test} from 'node:test';
import assert from 'node:assert/strict';
import {CampaignRepository,MemoryStorage} from '../src/core/repository.js';
import {stageGMProposal,approveGMProposal} from '../src/ai/gm-orchestrator.js';
import {ChatBranchReconciler,captureChatCheckpoint,compareChatCheckpoint} from '../src/ai/chat-reconcile.js';

const host=(arr=[{is_user:true,mes:'meditasi',send_date:1},{is_user:false,mes:'Previous answer',swipe_id:0}])=>({kind:'sillytavern',chatId:'chat-test',context:{chat:arr}});
let nonce=0;
const makeManager=(repo,kv)=>new ChatBranchReconciler(repo,kv,'chat-test',{makeBranchId:()=>`branch-alt-${++nonce}`});
async function setup(){const kv=new MemoryStorage(),repo=new CampaignRepository(kv);await repo.create();const h=host(),manager=makeManager(repo,kv);return {kv,repo,h,manager};}
async function commit({repo,h,manager},kind='WAIT',payload={ticks:1}){
 const checkpoint=await captureChatCheckpoint(h),start=await manager.readActive();
 const staged=await stageGMProposal(start.state,{kind,payload});assert.equal(staged.ok,true);
 await approveGMProposal(repo,staged);
 const row=await repo.read(start.state.branchId);
 await manager.bindGMCommit({record:row,checkpoint});return row;
}
test('CR-T01 digest checkpoint keeps no raw player or assistant text',async()=>{
 const cp=await captureChatCheckpoint(host());assert.equal(cp.version,1);assert.equal(cp.digests.length,2);
 assert.doesNotMatch(JSON.stringify(cp),/meditasi|Previous answer/);
});
test('CR-T02 unchanged chat is intact, appended user and assistant are not divergence',async()=>{
 const h=host(),cp=await captureChatCheckpoint(h);
 assert.equal((await compareChatCheckpoint(h,cp)).status,'intact');
 h.context.chat.push({role:'user',mes:'new turn'});
 h.context.chat.push({role:'assistant',mes:'new narration'});
 assert.equal((await compareChatCheckpoint(h,cp)).status,'intact');
});
test('CR-T03 old assistant swipe is recognized as divergence',async()=>{
 const h=host(),cp=await captureChatCheckpoint(h);
 h.context.chat[1].swipe_id=2;
 const result=await compareChatCheckpoint(h,cp);
 assert.equal(result.status,'changed');assert.equal(result.reason,'CHAT_MESSAGE_REVISED');
});
test('CR-T04 edited user and deleted messages are distinguished',async()=>{
 const h=host(),cp=await captureChatCheckpoint(h);
 h.context.chat[0].mes='wait 3 ticks';assert.equal((await compareChatCheckpoint(h,cp)).status,'changed');
 h.context.chat.splice(1);assert.equal((await compareChatCheckpoint(h,cp)).reason,'CHAT_MESSAGES_DELETED');
});
test('CR-T05 different chat ID never matches a checkpoint',async()=>{
 const h=host(),cp=await captureChatCheckpoint(h);
 h.chatId='different';assert.equal((await compareChatCheckpoint(h,cp)).reason,'CHAT_CHANGED');
});
test('CR-T06 a hidden checkpoint on windowed TauriTavern is unverifiable, never changed',async()=>{
 const h=host(),cp=await captureChatCheckpoint(h);
 const messages=Array.from({length:150},(_,i)=>({role:'assistant',mes:`new ${i}`}));
 h.kind='tauritavern';h.storage={handle:{history:{tail:async ({limit})=>({startIndex:150-limit,messages:messages.slice(-limit)})}}};
 assert.equal((await compareChatCheckpoint(h,cp)).status,'unverifiable');
});
test('CR-T07 normal confirmed GM action binds to same branch',async()=>{
 const o=await setup();const row=await commit(o);
 assert.equal((await o.manager.readActive()).state.revision,1);
 assert.equal(row.state.logicalTick,1);
 assert.equal((await o.manager.reconcile(o.h)).status,'intact');
});
test('CR-T08 already committed action rewinds on proven swipe, keeping old branch',async()=>{
 const o=await setup();await commit(o,'MEDITATE',{});
 o.h.context.chat[1].swipe_id=1;
 const res=await o.manager.reconcile(o.h);
 assert.equal(res.status,'rewound');assert.equal(res.restoredRevision,0);
 assert.equal((await o.manager.readActive()).state.logicalTick,0);
 assert.equal((await o.repo.read('branch-main')).state.logicalTick,1);
 assert.equal((await o.repo.verifyReplay(res.branchId)).ok,true);
});
test('CR-T09 repeated sync is idempotent; no new branch or additional rollback',async()=>{
 const o=await setup();await commit(o);o.h.context.chat[1].mes='modified';
 const res=await o.manager.reconcile(o.h),second=await o.manager.reconcile(o.h);
 assert.equal(second.status,'intact');assert.equal(second.branchId,res.branchId);
 assert.equal((await o.kv.list()).filter(x=>x.startsWith('head/')).length,2);
});
test('CR-T10 after rebinding a later turn, earlier changed GM source rewinds to earliest ancestry',async()=>{
 const o=await setup();await commit(o,'WAIT',{ticks:1});
 o.h.context.chat.push({role:'user',mes:'next'},{role:'assistant',mes:'next output'});
 await commit(o,'WAIT',{ticks:2});
 o.h.context.chat[0].mes='tampered original';
 const res=await o.manager.reconcile(o.h);
 assert.equal(res.restoredRevision,0);
 assert.equal((await o.manager.readActive()).state.logicalTick,0);
 assert.equal((await o.repo.read('branch-main')).state.logicalTick,3);
});
test('CR-T11 change to only later GM source restores earlier state',async()=>{
 const o=await setup();await commit(o,'WAIT',{ticks:1});
 o.h.context.chat.push({role:'user',mes:'next'},{role:'assistant',mes:'next output'});
 await commit(o,'WAIT',{ticks:2});
 o.h.context.chat[2].mes='changed second user';
 const res=await o.manager.reconcile(o.h);
 assert.equal(res.restoredRevision,1);
 assert.equal((await o.manager.readActive()).state.logicalTick,1);
});
test('CR-T12 assistant reply can be sealed when first appended, later swipe rewinds',async()=>{
 const o=await setup();o.h.context.chat=[{is_user:true,mes:'meditasi'}];
 await commit(o,'MEDITATE',{});
 o.h.context.chat.push({role:'assistant',mes:'After breakthrough',swipe_id:0});
 const seal=await o.manager.reconcile(o.h);assert.equal(seal.replySealed,true);
 o.h.context.chat[1].swipe_id=1;
 const res=await o.manager.reconcile(o.h);assert.equal(res.status,'rewound');
});
test('CR-T13 appended user is never mistakenly sealed as the GM reply',async()=>{
 const o=await setup();o.h.context.chat=[{is_user:true,mes:'meditasi'}];await commit(o);
 o.h.context.chat.push({role:'user',mes:'new action'});
 const res=await o.manager.reconcile(o.h);assert.equal(res.replySealed,false);
});
test('CR-T14 proof cannot bind to different chat',async()=>{
 const o=await setup();const p=await captureChatCheckpoint({...o.h,chatId:'other'});
 const row=await o.repo.read();
 await assert.rejects(o.manager.bindGMCommit({record:row,checkpoint:p}),/CHAT_SCOPE_MISMATCH/);
});
test('CR-T15 proof cannot bind unreviewed/manual commit',async()=>{
 const o=await setup(),s=(await o.repo.read()).state,cp=await captureChatCheckpoint(o.h);
 await o.repo.dispatch({commandId:'manual-1',campaignId:s.campaignId,branchId:s.branchId,actorId:'pc_001',expectedRevision:0,kind:'WAIT',payload:{ticks:1},origin:'manual-ui'});
 await assert.rejects(o.manager.bindGMCommit({record:await o.repo.read(),checkpoint:cp}),/GM_COMMIT_NOT_BINDABLE/);
});
test('CR-T16 malformed active branch pointer is rejected, not silently reset',async()=>{
 const o=await setup();await o.kv.set('chat-reconcile/v1',{branchId:'branch-main'});
 await assert.rejects(o.manager.activeBranch(),/INVALID_CHAT_POINTER/);
});
test('CR-T17 if pointer publication fails, current original branch survives',async()=>{
 const o=await setup();await commit(o);o.h.context.chat[0].mes='edited';
 o.kv.failOn='chat-reconcile/v1';
 await assert.rejects(o.manager.reconcile(o.h),/INJECTED_STORAGE_FAILURE/);
 o.kv.failOn=null;
 assert.equal(await o.manager.activeBranch(),'branch-main');
 assert.equal((await o.repo.read('branch-main')).state.revision,1);
});
test('CR-T18 insufficient evidence never automatically forks a committed action',async()=>{
 const o=await setup();await commit(o);
 o.h.kind='tauritavern';o.h.storage={handle:{history:{tail:async ({limit})=>({startIndex:200,messages:[{role:'assistant',mes:'later'}]})}}};
 const res=await o.manager.reconcile(o.h);assert.equal(res.status,'unverifiable');
 assert.equal((await o.manager.readActive()).state.revision,1);
});
test('CR-T19 a fresh manager reopens saved branch pointer after a rewind',async()=>{
 const o=await setup();await commit(o);o.h.context.chat[0].mes='changed';
 const res=await o.manager.reconcile(o.h);
 const reopened=makeManager(o.repo,o.kv);
 assert.equal(await reopened.activeBranch(),res.branchId);
 assert.equal((await reopened.readActive()).state.revision,0);
});
test('CR-T20 old preserved branch can be exported for recovery',async()=>{
 const o=await setup();await commit(o);o.h.context.chat[0].mes='changed';await o.manager.reconcile(o.h);
 const exported=await o.repo.exportBundle('branch-main');
 assert.equal(exported.bundle.format,'jianghu-campaign-v2');
 assert.equal(exported.bundle.commits.at(-1).revision??exported.bundle.commits.at(-1).state?.revision,1);
});
test('CR-T21 full-history SillyTavern checks old protected positions after 300 appended messages',async()=>{
 const h=host(),cp=await captureChatCheckpoint(h);
 for(let i=0;i<300;i++)h.context.chat.push({role:'user',mes:`turn ${i}`});
 assert.equal((await compareChatCheckpoint(h,cp)).status,'intact');
 h.context.chat[1].swipe_id=7;
 assert.equal((await compareChatCheckpoint(h,cp)).status,'changed');
});
test('CR-T22 TauriTavern backend reads real absolute message indices',async()=>{
 const all=[{role:'user',mes:'archived action',send_date:'old'},{role:'assistant',mes:'archived reply',swipe_id:0}];
 const h={kind:'tauritavern',chatId:'chat-test',storage:{handle:{history:{tail:async ({limit})=>({startIndex:Math.max(0,all.length-limit),messages:all.slice(-limit)})}}}};
 const cp=await captureChatCheckpoint(h);assert.equal(cp.start,0);
 all.push({role:'user',mes:'new message'});
 assert.equal((await compareChatCheckpoint(h,cp)).status,'intact');
 all[1].swipe_id=2;
 assert.equal((await compareChatCheckpoint(h,cp)).status,'changed');
});
test('CR-T23 a second rewind across inherited bindings returns to the original revision',async()=>{
 const o=await setup();await commit(o,'WAIT',{ticks:1});
 o.h.context.chat.push({role:'user',mes:'second action'}, {role:'assistant',mes:'second answer'});
 await commit(o,'WAIT',{ticks:2});
 o.h.context.chat[2].mes='second action revised';
 const first=await o.manager.reconcile(o.h);
 assert.equal(first.restoredRevision,1);assert.equal((await o.manager.readActive()).state.logicalTick,1);
 // Change the older, previously valid bound transcript as well.
 o.h.context.chat[0].mes='first action revised';
 const second=await o.manager.reconcile(o.h);
 assert.equal(second.restoredRevision,0);assert.notEqual(second.branchId,first.branchId);
 assert.equal((await o.repo.read(first.branchId)).state.logicalTick,1);
 assert.equal((await o.repo.read('branch-main')).state.logicalTick,3);
 assert.equal((await o.manager.readActive()).state.logicalTick,0);
});
test('CR-T24 a storage failure while first binding is written cannot poison future manager operations',async()=>{
 const o=await setup();const cp=await captureChatCheckpoint(o.h),staged=await stageGMProposal((await o.repo.read()).state,{kind:'WAIT',payload:{ticks:1}});
 await approveGMProposal(o.repo,staged);
 o.kv.failOn='chat-reconcile/v1';await assert.rejects(o.manager.bindGMCommit({record:await o.repo.read(),checkpoint:cp}),/INJECTED_STORAGE_FAILURE/);
 o.kv.failOn=null;
 await o.manager.bindGMCommit({record:await o.repo.read(),checkpoint:cp});
 assert.equal((await o.manager.reconcile(o.h)).status,'intact');
});
test('CR-T25 old branch is listed and exportable through bounded archive capability',async()=>{
 const o=await setup();await commit(o);o.h.context.chat[0].mes='revised';
 const res=await o.manager.reconcile(o.h);
 const archived=await o.manager.archivedBranches();
 assert.deepEqual(archived,[{branchId:'branch-main',revision:1}]);
 const out=await o.manager.exportArchivedBranch('branch-main');assert.equal(out.bundle.commits.length,2);
 await assert.rejects(o.manager.exportArchivedBranch(res.branchId),/BRANCH_NOT_ARCHIVED/);
});
test('CR-T26 successive rewinds retain both original and intermediate archives',async()=>{
 const o=await setup();await commit(o,'WAIT',{ticks:1});
 o.h.context.chat.push({role:'user',mes:'second'}, {role:'assistant',mes:'reply'});
 await commit(o,'WAIT',{ticks:2});
 o.h.context.chat[2].mes='changed';const a=await o.manager.reconcile(o.h);
 o.h.context.chat[0].mes='changed first';const b=await o.manager.reconcile(o.h);
 assert.notEqual(a.branchId,b.branchId);
 const archives=await o.manager.archivedBranches();
 assert.deepEqual(archives.map(x=>x.branchId),['branch-main',a.branchId]);
 assert.equal((await o.manager.exportArchivedBranch(a.branchId)).bundle.commits.at(-1).state.revision,1);
});

test('CR-T27 TauriTavern paged history verifies old chat after 500 appends and detects swipe',async()=>{
 const all=host().context.chat.map(m=>({...m}));
 const history={
  tail:async ({limit})=>({startIndex:Math.max(0,all.length-limit),messages:all.slice(-limit)}),
  before:async (page,{limit})=>{
   const end=page.startIndex,start=Math.max(0,end-limit);
   return {startIndex:start,messages:all.slice(start,end)};
  }
 };
 const h={kind:'tauritavern',chatId:'chat-test',storage:{handle:{history}}};
 const cp=await captureChatCheckpoint(h);
 for(let i=0;i<500;i++)all.push({role:'user',mes:`new turn ${i}`});
 assert.equal((await compareChatCheckpoint(h,cp)).status,'intact');
 all[1].swipe_id=8;
 assert.equal((await compareChatCheckpoint(h,cp)).status,'changed');
});
test('CR-T28 unreadable or inconsistent TauriTavern backend pages never trigger a rewind',async()=>{
 const all=host().context.chat.map(m=>({...m}));
 const h={kind:'tauritavern',chatId:'chat-test',storage:{handle:{history:{tail:async({limit})=>({startIndex:Math.max(0,all.length-limit),messages:all.slice(-limit)})}}}};
 const cp=await captureChatCheckpoint(h);
 for(let i=0;i<300;i++)all.push({role:'user',mes:`turn ${i}`});
 assert.equal((await compareChatCheckpoint(h,cp)).status,'unverifiable');
 h.storage.handle.history.before=async()=>({startIndex:0,messages:[{role:'user',mes:'unrelated'}]});
 assert.equal((await compareChatCheckpoint(h,cp)).reason,'CHAT_HISTORY_PAGE_INCONSISTENT');
});
test('CR-T29 staged GM approval survives crash between commit and chat binding',async()=>{
 const o=await setup();const state=(await o.manager.readActive()).state;
 const cp=await captureChatCheckpoint(o.h);
 const staged=await stageGMProposal(state,{kind:'WAIT',payload:{ticks:8}});
 await o.manager.stageGMCommitBinding({checkpoint:cp,staged});
 assert.equal((await o.manager.inspect(o.h)).status,'unverifiable');
 await approveGMProposal(o.repo,staged);
 const fresh=makeManager(o.repo,o.kv);
 assert.equal((await fresh.reconcile(o.h)).status,'intact');
 assert.equal(await o.kv.get('chat-reconcile/pending/v1'),null);
 o.h.context.chat[0].mes='edited action';
 const rewind=await fresh.reconcile(o.h);
 assert.equal(rewind.status,'rewound');
 assert.equal((await fresh.readActive()).state.logicalTick,0);
 assert.equal((await o.repo.read('branch-main')).state.logicalTick,8);
});
test('CR-T30 staged GM proposal with no committed event is safely discarded',async()=>{
 const o=await setup();const cp=await captureChatCheckpoint(o.h),staged=await stageGMProposal((await o.repo.read()).state,{kind:'WAIT',payload:{ticks:1}});
 await o.manager.stageGMCommitBinding({checkpoint:cp,staged});
 assert.equal((await o.manager.reconcile(o.h)).status,'intact');
 assert.equal(await o.kv.get('chat-reconcile/pending/v1'),null);
 assert.equal((await o.manager.readActive()).state.revision,0);
});
test('CR-T31 different committed command cannot be silently bound as pending GM approval',async()=>{
 const o=await setup();const state=(await o.repo.read()).state,cp=await captureChatCheckpoint(o.h);
 const staged=await stageGMProposal(state,{kind:'WAIT',payload:{ticks:1}});
 await o.manager.stageGMCommitBinding({checkpoint:cp,staged});
 await o.repo.dispatch({commandId:'manual-conflict',campaignId:state.campaignId,branchId:state.branchId,
   actorId:'pc_001',expectedRevision:0,kind:'WAIT',payload:{ticks:1},origin:'manual-ui'});
 await assert.rejects(o.manager.reconcile(o.h),/GM_BINDING_COMMIT_CONFLICT/);
 assert.equal((await o.repo.read()).state.revision,1);
});
test('CR-T32 failed proof binding is repaired from write-ahead intent later',async()=>{
 const o=await setup();const state=(await o.repo.read()).state,cp=await captureChatCheckpoint(o.h);
 const staged=await stageGMProposal(state,{kind:'MEDITATE',payload:{}});
 await o.manager.stageGMCommitBinding({checkpoint:cp,staged});
 await approveGMProposal(o.repo,staged);
 o.kv.failOn='chat-reconcile/v1';
 await assert.rejects(o.manager.bindGMCommit({record:await o.repo.read(),checkpoint:cp}),/INJECTED_STORAGE_FAILURE/);
 o.kv.failOn=null;
 const recovered=makeManager(o.repo,o.kv);
 await recovered.reconcile(o.h);
 assert.equal(await o.kv.get('chat-reconcile/pending/v1'),null);
 o.h.context.chat[1].swipe_id=99;
 assert.equal((await recovered.reconcile(o.h)).status,'rewound');
});
test('CR-T33 pending GM revision enforces exact state and prevents duplicate staging',async()=>{
 const o=await setup(),state=(await o.repo.read()).state,cp=await captureChatCheckpoint(o.h);
 const staged=await stageGMProposal(state,{kind:'WAIT',payload:{ticks:1}});
 await o.manager.stageGMCommitBinding({checkpoint:cp,staged});
 await assert.rejects(o.manager.stageGMCommitBinding({checkpoint:cp,staged}),/GM_BINDING_PENDING_RECOVERY/);
 await assert.rejects(o.manager.stageGMCommitBinding({checkpoint:cp,staged:{...staged,stateHash:'0'.repeat(64)}}),/GM_BINDING_PENDING_RECOVERY/);
});
test('CR-T34 recovered binding rejects a modified historical event despite intact state',async()=>{
 const o=await setup();const state=(await o.repo.read()).state,checkpoint=await captureChatCheckpoint(o.h);
 const staged=await stageGMProposal(state,{kind:'WAIT',payload:{ticks:1}});
 await o.manager.stageGMCommitBinding({checkpoint,staged});
 await approveGMProposal(o.repo,staged);
 const key='commit/branch-main/1',tampered=await o.kv.get(key);
 tampered.event.payload.summary='forged visible outcome';
 await o.kv.set(key,tampered);
 await assert.rejects(o.manager.reconcile(o.h),/CORRUPT_(COMMIT|HISTORY)/);
});
test('CR-T35 deep paged history stops at hard scan bound without modifying active branch',async()=>{
 const o=await setup();await commit(o);
 const all=o.h.context.chat.map(m=>({...m}));
 for(let i=0;i<7200;i++)all.push({role:'assistant',mes:`later ${i}`});
 o.h.kind='tauritavern';o.h.storage={handle:{history:{
  tail:async({limit})=>({startIndex:Math.max(0,all.length-limit),messages:all.slice(-limit)}),
  before:async(page,{limit})=>({startIndex:Math.max(0,page.startIndex-limit),messages:all.slice(Math.max(0,page.startIndex-limit),page.startIndex)})
 }}};
 const res=await o.manager.reconcile(o.h);
 assert.equal(res.status,'unverifiable');assert.equal(res.reason,'CHAT_HISTORY_SCAN_LIMIT');
 assert.equal((await o.manager.readActive()).state.revision,1);
});
test('CR-T36 one TauriTavern reconciliation reuses paged history across GM bindings',async()=>{
 const o=await setup();await commit(o,'WAIT',{ticks:1});
 o.h.context.chat.push({role:'user',mes:'second action'},{role:'assistant',mes:'second answer'});
 await commit(o,'WAIT',{ticks:2});
 const all=o.h.context.chat.map(m=>({...m}));
 for(let i=0;i<520;i++)all.push({role:'assistant',mes:`after ${i}`});
 let tails=0,backward=0;
 o.h.kind='tauritavern';o.h.storage={handle:{history:{
  tail:async({limit})=>{tails++;return {startIndex:Math.max(0,all.length-limit),messages:all.slice(-limit)}},
  before:async(page,{limit})=>{backward++;const end=page.startIndex,start=Math.max(0,end-limit);return {startIndex:start,messages:all.slice(start,end)}}
 }}};
 assert.equal((await o.manager.reconcile(o.h)).status,'intact');
 assert.equal(tails,1,'one backend tail snapshot per reconcile');
 assert.ok(backward>=3&&backward<=6,`bounded shared pages: ${backward}`);
});
