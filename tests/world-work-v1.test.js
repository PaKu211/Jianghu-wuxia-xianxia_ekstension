import test from 'node:test';
import assert from 'node:assert/strict';
import {initialState} from '../src/core/rulesets.js';
import {apply,replay,assertState} from '../src/core/kernel.js';
import {canonical,clone,hashObject} from '../src/core/crypto.js';
import {CampaignRepository,MemoryStorage} from '../src/core/repository.js';
import {getCharacterStart} from '../src/source-systems/character-starts.js';
import {routeWithinLocation} from '../src/world/geography.js';
import {npcPositionAt,localScheduledNPCs} from '../src/world/npc-autonomy.js';
import {WORLD_EXPEDITION_MAP_HASH} from '../src/world/world-expedition-map.js';
import {WORLD_EXPEDITION_NETWORK_HASH} from '../src/world/world-expedition-network.js';
import {WORLD_WORK_JOBS,WORLD_WORK_TERMS,verifyWorldWorkMappings,previewWorldWork,applyWorldWork,assertWorldWork,worldWorkView,worldWorkHint} from '../src/world/world-work.js';
import {parseGMJSON,parseExplicitPlayerAction,gmModelPrompt,stageGMProposal,approveGMProposal} from '../src/ai/gm-orchestrator.js';

const jobId='amber-brew-service',issuer=WORLD_WORK_JOBS[jobId].issuer;
const attrs={body:13,agility:13,endurance:13,spirit:13,comprehension:13,presence:11};
const cmd=(s,kind,payload={},extra={})=>({campaignId:s.campaignId,branchId:s.branchId,commandId:`work_${s.revision}_${kind}`,expectedRevision:s.revision,actorId:'pc_001',origin:'manual-ui',kind,payload,...extra});
async function fixture({repo=null,world=true,network=true,meet=true,work=true}={}){
 let state=repo?(await repo.create({campaignId:'world-work'})).state:await initialState({campaignId:'world-work'});const genesis=clone(state),events=[];
 const run=async(kind,payload={},extra={})=>{const command=cmd(state,kind,payload,extra),out=repo?await repo.dispatch(command):await apply(state,command);assert.ok(out.ok,`${kind}: ${out.code}`);state=out.nextState;events.push(...out.events);return out;};
 const p=getCharacterStart('Hearth and Home');await run('CHARACTER_CREATE',{storyStart:p.name,displayName:'Work witness',traits:[...p.requiredTraits,...p.suggestedTraits],skills:[],attributes:attrs,locationId:p.locationId,areaId:p.areaId});
 if(world)await run('WORLD_EXPEDITION_ENABLE');if(network)await run('NPC_NETWORK_ENABLE');
 const f={run,events,genesis,get state(){return state;}};
 await locate(f);if(meet)await run('MEET_NPC',{name:issuer});if(work)await run('WORLD_WORK_ENABLE');return f;
}
async function locate(f){
 for(let i=0;i<8;i++){
  const p=f.state.actors.pc_001,n=npcPositionAt(issuer,f.state.logicalTick,{seed:f.state.seed});const route=routeWithinLocation(p.locationId,p.areaId,n.areaId);assert.ok(route);
  for(const toArea of route.slice(1))await f.run('MOVE_AREA',{toArea});
  if(localScheduledNPCs(f.state,{limit:32}).some(x=>x.name===issuer))return;
 }
 assert.fail('Work issuer route did not converge');
}
async function deny(s,kind,payload,code,extra={}){const before=canonical(s),out=await apply(s,cmd(s,kind,payload,extra));assert.equal(out.ok,false);if(code)assert.equal(out.code,code);assert.deepEqual(out.events,[]);assert.equal(canonical(s),before);assert.equal(canonical(out.nextState),before);}
const proposal=(kind,payload={})=>parseGMJSON(JSON.stringify({version:3,action:{kind,payload}}));

test('WORK-01 three public source-backed employers, explicit local rates and complete view',async()=>{
 assert.deepEqual(verifyWorldWorkMappings(),{jobs:3,realms:3});assert.deepEqual(WORLD_WORK_TERMS.shiftTicks,[32,128]);assert.equal(WORLD_WORK_TERMS.baseStones,4);
 const f=await fixture(),before=canonical(f.state),view=worldWorkView(f.state);
 assert.equal(view.jobs.length,3);assert.equal(view.options.length,7);assert.equal(view.earned,0);assert.equal(view.collected,0);assert.equal(view.active,null);assert.equal(worldWorkHint(f.state),'');
 assert.equal(view.jobs.filter(x=>x.ready).length,1);assert.equal(view.jobs.find(x=>x.id===jobId).issuer,issuer);assert.equal(canonical(f.state),before);
});

test('WORK-02 explicit enable requires both network ledgers and grants no time or wages',async()=>{
 const f=await fixture({world:false,network:false,work:false});await deny(f.state,'WORLD_WORK_ENABLE',{},'WORLD_WORK_WORLD_REQUIRED');await f.run('WORLD_EXPEDITION_ENABLE');await deny(f.state,'WORLD_WORK_ENABLE',{},'WORLD_WORK_NPC_NETWORK_REQUIRED');await f.run('NPC_NETWORK_ENABLE');
 for(const extra of [{origin:'ai-model'},{origin:'gm-reviewed',gmSchema:3},{origin:'manual-ui',gmSchema:3},{actorId:'npc_001'}])await deny(f.state,'WORLD_WORK_ENABLE',{},null,extra);
 await deny(f.state,'WORLD_WORK_ENABLE',{amount:10},'WORLD_WORK_PAYLOAD_INVALID');const before=clone(f.state);await f.run('WORLD_WORK_ENABLE');
 assert.equal(f.state.logicalTick,before.logicalTick);for(const key of ['actors','wallets','inventories','npcMemory','sourceSystems'])assert.deepEqual(f.state[key],before[key]);assert.equal(f.state.worldWork.networkHash,WORLD_EXPEDITION_NETWORK_HASH);
 await deny(f.state,'WORLD_WORK_ENABLE',{},'WORLD_WORK_ALREADY_ENABLED');assert.deepEqual(await replay(before,f.events.slice(-1)),f.state);
});

test('WORK-03 accept and elapsed time never pay; worked32/128 ticks create one collectable receipt',async()=>{
 const f=await fixture(),balance=f.state.wallets.pc_001.spirit_stones,inventory=clone(f.state.sourceSystems.inventory),qi=f.state.actors.pc_001.qi;
 await f.run('WAIT',{ticks:32});assert.equal(f.state.worldWork.totalEarned,0);await locate(f);await f.run('WORLD_WORK_ACCEPT',{jobId});
 await f.run('WAIT',{ticks:32});assert.equal(f.state.worldWork.totalEarned,0);await locate(f);
 await deny(f.state,'WORLD_WORK_COLLECT',{},'WORLD_WORK_NOT_WORKED');
 for(const ticks of [32,128]){
  if(!f.state.worldWork.active){await locate(f);await f.run('WORLD_WORK_ACCEPT',{jobId});}
  await locate(f);const before=clone(f.state);await f.run('WORLD_WORK_SHIFT',{ticks});
  assert.equal(f.state.logicalTick,before.logicalTick+ticks);assert.equal(f.state.worldWork.active.pending.amount,ticks/8);assert.equal(f.state.wallets.pc_001.spirit_stones,before.wallets.pc_001.spirit_stones);assert.equal(f.state.actors.pc_001.qi,qi);
  await deny(f.state,'WORLD_WORK_SHIFT',{ticks:32},'WORLD_WORK_PAYMENT_PENDING');await f.run('WAIT',{ticks:32});assert.equal(f.state.wallets.pc_001.spirit_stones,before.wallets.pc_001.spirit_stones);await locate(f);
  const when=f.state.logicalTick;await f.run('WORLD_WORK_COLLECT');assert.equal(f.state.logicalTick,when);assert.equal(f.state.worldWork.active,null);await deny(f.state,'WORLD_WORK_COLLECT',{},'WORLD_WORK_NOT_ACTIVE');
 }
 assert.equal(f.state.wallets.pc_001.spirit_stones,balance+20);assert.equal(f.state.worldWork.totalEarned,20);assert.equal(f.state.worldWork.totalCollected,20);assert.equal(f.state.worldWork.totalWorkTicks,160);assert.equal(f.state.worldWork.collectionCount,2);assert.deepEqual(f.state.sourceSystems.inventory,inventory);assert.deepEqual(await replay(f.genesis,f.events),f.state);
});

test('WORK-04 presence, prior meeting, fixed duration, one active job and physical blockers are enforced',async()=>{
 const f=await fixture({meet:false});await deny(f.state,'WORLD_WORK_ACCEPT',{jobId},'WORLD_WORK_MEETING_REQUIRED');await f.run('MEET_NPC',{name:issuer});await f.run('WORLD_WORK_ACCEPT',{jobId});
 await deny(f.state,'WORLD_WORK_ACCEPT',{jobId},'WORLD_WORK_ALREADY_ACTIVE');
 for(const ticks of [0,1,31,64,127,129,1000,32.5,'32'])await deny(f.state,'WORLD_WORK_SHIFT',{ticks},'WORLD_WORK_SHIFT_INVALID');
 const current=npcPositionAt(issuer,f.state.logicalTick,{seed:f.state.seed}),other=Object.keys((await import('../src/world/area-rules.js')).AREA_PATHS[current.locationId]).find(a=>a!==current.areaId);const away=clone(f.state);away.actors.pc_001.areaId=other;
 assert.throws(()=>previewWorldWork(away,cmd(away,'WORLD_WORK_SHIFT',{ticks:32})),/WORLD_WORK_ISSUER_NOT_PRESENT/);
 // Narrow synthetic status projections test these guards; they are not proof
 // that a particular source ability has legally been acquired or cast on PC.
 const frozen=clone(f.state);frozen.sourceCombat={bind:{targetId:'pc_001',expiresAt:frozen.logicalTick+5}};
 assert.throws(()=>previewWorldWork(frozen,cmd(frozen,'WORLD_WORK_SHIFT',{ticks:32})),/COMBAT_IMMOBILIZED/);
 const bound=clone(f.state);bound.abilityEffects={active:{bind:{targetId:'pc_001',expiresAt:bound.logicalTick+5}}};
 assert.throws(()=>previewWorldWork(bound,cmd(bound,'WORLD_WORK_SHIFT',{ticks:32})),/ABILITY_MOVEMENT_BLOCKED/);
 await locate(f);await f.run('WORLD_WORK_SHIFT',{ticks:32});const dead=clone(f.state);dead.actors.pc_001.hp=0;dead.actors.pc_001.alive=false;assertState(dead);await deny(dead,'WORLD_WORK_COLLECT',{},'ACTOR_INCAPACITATED');assert.equal(dead.worldWork.totalCollected,0);assert.equal(dead.actors.pc_001.hp,0);
});

test('WORK-05 forged gates, pending/counter receipts and wallet/tick overflows fail atomically',async()=>{
 const f=await fixture();await f.run('WORLD_WORK_ACCEPT',{jobId});const command=cmd(f.state,'WORLD_WORK_SHIFT',{ticks:32}),gate=previewWorldWork(f.state,command),before=canonical(f.state);
 for(const change of [{tick:gate.tick+1},{ticks:128},{amount:1000},{revision:gate.revision+1},{jobId:'godfall-market-service'}])assert.throws(()=>applyWorldWork(f.state,command,{...gate,...change}),/WORLD_WORK_GATE_INVALID/);assert.equal(canonical(f.state),before);
 await f.run('WORLD_WORK_SHIFT',{ticks:32});
 for(const mutate of [x=>x.networkHash=WORLD_EXPEDITION_MAP_HASH,x=>x.totalEarned++,x=>x.totalCollected=4,x=>x.active.pending.amount=16,x=>x.active.pending.fromTick++,x=>x.active.acceptedRevision=x.active.pending.revision,x=>x.shiftCount++,x=>x.totalWorkTicks+=1,x=>x.lastCollection={},x=>x.policy='forged',x=>x.extra='hidden']){const copy=clone(f.state);mutate(copy.worldWork);assert.throws(()=>assertWorldWork(copy),/WORLD_WORK_STATE_INVALID/);assert.throws(()=>worldWorkView(copy),/WORLD_WORK_STATE_INVALID/);}
 const lateMeeting=clone(f.state);lateMeeting.npcMemory.contacts[issuer].firstSeenTick=lateMeeting.npcMemory.contacts[issuer].lastSeenTick=lateMeeting.worldWork.active.acceptedTick+1;assert.throws(()=>assertWorldWork(lateMeeting),/WORLD_WORK_STATE_INVALID/);
 const rich=clone(f.state);rich.wallets.pc_001.spirit_stones=Number.MAX_SAFE_INTEGER;await deny(rich,'WORLD_WORK_COLLECT',{},'INVALID_INTEGER');
 await locate(f);await f.run('WORLD_WORK_COLLECT');const history=clone(f.state);history.worldWork.lastCollection.amount++;assert.throws(()=>assertWorldWork(history),/WORLD_WORK_STATE_INVALID/);
 const late=clone(f.state);late.logicalTick=Number.MAX_SAFE_INTEGER;const pos=npcPositionAt(issuer,late.logicalTick,{seed:late.seed});late.actors.pc_001.areaId=pos.areaId;
 const accepted=await apply(late,cmd(late,'WORLD_WORK_ACCEPT',{jobId}));assert.ok(accepted.ok,accepted.code);await deny(accepted.nextState,'WORLD_WORK_SHIFT',{ticks:32},'INVALID_INTEGER');
});

test('WORK-06 strict GM V3 vocabulary and reviewed wages preserve old versions and approval',async()=>{
 for(const version of [1,2,3])assert.throws(()=>parseGMJSON(JSON.stringify({version,action:{kind:'WORLD_WORK_ENABLE',payload:{}}})),/GM_ACTION_FORBIDDEN/);
 for(const payload of [{jobId:'invented'},{jobId,amount:1000}])assert.throws(()=>proposal('WORLD_WORK_ACCEPT',payload),/GM_INVALID_PAYLOAD/);
 for(const ticks of [1,64,1000])assert.throws(()=>proposal('WORLD_WORK_SHIFT',{ticks}),/GM_INVALID_PAYLOAD/);
 const repo=new CampaignRepository(new MemoryStorage()),f=await fixture({repo}),state=f.state;
 const forms=[['accept paid work '+jobId,'WORLD_WORK_ACCEPT',{jobId}],['kerja 128 giliran','WORLD_WORK_SHIFT',{ticks:128}],['ambil upah kerja','WORLD_WORK_COLLECT',{}]];
 for(const [text,kind,payload]of forms)assert.deepEqual(parseExplicitPlayerAction(text,state),{version:3,kind,payload});
 for(const text of ['work shift 64 ticks','work shift 32 ticks then collect','maybe collect work pay','enable paid work','kerja 128','ambil upah kerja\nmeditasi'])assert.equal(parseExplicitPlayerAction(text,state),null);
 const disabled=clone(state);delete disabled.worldWork;assert.equal(parseExplicitPlayerAction('work shift 32 ticks',disabled),null);
 const before=await repo.read(),staged=await stageGMProposal(before.state,proposal('WORLD_WORK_ACCEPT',{jobId}));assert.ok(staged.ok,staged.code);assert.equal((await repo.read()).stateHash,before.stateHash);await approveGMProposal(repo,staged);await assert.rejects(approveGMProposal(repo,staged),/GM_STALE_PROPOSAL/);
 for(const [kind,payload,text]of [['WORLD_WORK_SHIFT',{ticks:32},'work shift 32 ticks'],['WORLD_WORK_COLLECT',{},'collect work pay']]){
  const head=await repo.read(),prompt=gmModelPrompt(head.state,text);assert.match(prompt,new RegExp(kind));assert.ok(new TextEncoder().encode(prompt).length<=4096);const stage=await stageGMProposal(head.state,proposal(kind,payload));assert.ok(stage.ok,stage.code);const done=await approveGMProposal(repo,stage);assert.equal(done.stateHash,stage.review.expectedNextHash);assert.deepEqual(await replay(head.state,done.events),done.nextState);
 }
 const head=await repo.read();assert.equal(head.state.wallets.pc_001.spirit_stones,state.wallets.pc_001.spirit_stones+4);assert.equal((await repo.verifyReplay()).stateHash,head.stateHash);
});

test('WORK-07 semantic replay rejects rehashed payout and completion edits',async()=>{
 const f=await fixture();await f.run('WORLD_WORK_ACCEPT',{jobId});const beforeShift=clone(f.state),shift=await f.run('WORLD_WORK_SHIFT',{ticks:32});
 for(const edit of [e=>delete e.payload.combatCommand,e=>e.payload.changes.push({op:'set',path:['worldWork','totalEarned'],value:16}),e=>e.payload.changes.push({op:'set',path:['wallets','pc_001','spirit_stones'],value:9999})]){const event=clone(shift.events[0]);edit(event);delete event.eventHash;event.eventHash=await hashObject(event);await assert.rejects(replay(beforeShift,[event]));}
 await locate(f);const beforeCollect=clone(f.state),collect=await f.run('WORLD_WORK_COLLECT');const event=clone(collect.events[0]);event.payload.changes.push({op:'set',path:['worldWork','totalCollected'],value:0});delete event.eventHash;event.eventHash=await hashObject(event);await assert.rejects(replay(beforeCollect,[event]));
});

import {worldDirectorView} from '../src/world/world-director.js';
test('DIRECTOR-09 funded local work follows real receipt and issuer presence, no early or duplicate pay',async()=>{
 const f=await fixture(),pick=kind=>worldDirectorView(f.state,{focus:'economy'}).leads.find(r=>r.action?.kind===kind),balance=f.state.wallets.pc_001.spirit_stones;
 const offer=pick('WORLD_WORK_ACCEPT');assert.ok(offer);await f.run(offer.action.kind,offer.action.payload);assert.equal(pick('WORLD_WORK_COLLECT'),undefined);await locate(f);const shift=pick('WORLD_WORK_SHIFT');assert.ok(shift);await f.run(shift.action.kind,shift.action.payload);assert.equal(f.state.worldWork.active.pending.amount,4);assert.equal(f.state.wallets.pc_001.spirit_stones,balance);await locate(f);const before=canonical(f.state),collect=pick('WORLD_WORK_COLLECT');assert.ok(collect);assert.equal(canonical(f.state),before);await f.run(collect.action.kind,collect.action.payload);assert.equal(f.state.wallets.pc_001.spirit_stones,balance+4);assert.equal(pick('WORLD_WORK_COLLECT'),undefined);assert.deepEqual(await replay(f.genesis,f.events),f.state);
});
