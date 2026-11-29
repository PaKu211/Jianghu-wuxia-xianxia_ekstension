import {test} from 'node:test';
import assert from 'node:assert/strict';
import {initialState} from '../src/core/rulesets.js';
import {apply,preview,replay} from '../src/core/kernel.js';
import {CampaignRepository,MemoryStorage} from '../src/core/repository.js';
import {localNPCIntents,localNewsEvidence,validateInformationEvidence,emptyInformationEvidence,
  checkPublicReport,NEWS_MAX_REPORTS,NEWS_MAX_LOG} from '../src/world/npc-intelligence.js';
import {localWorldPulse} from '../src/world/living-world.js';
import {localScheduledNPCs} from '../src/world/npc-autonomy.js';

let i=0;
const mk=async loc=>initialState({campaignId:'intel-test',startingLocationId:loc??'Amber Brew Village'});
const command=(s,kind,payload={},origin='manual-ui')=>({commandId:`intel_${++i}`,campaignId:s.campaignId,branchId:s.branchId,actorId:'pc_001',expectedRevision:s.revision,kind,payload,origin});
const go=async(s,kind,payload={},origin)=>apply(s,command(s,kind,payload,origin));
const success=async(s,kind,payload={})=>{const r=await go(s,kind,payload);assert.equal(r.ok,true,`${r.code} ${kind}`);return r.nextState;};
const setup=async()=>{
  let s=await mk();s=await success(s,'MEET_NPC',{name:'Ferry Captain Yoon'});
  s=await success(s,'WAIT',{ticks:31}); // tick 32, a source-backed public faction pulse
  const pulse=localWorldPulse(s,1)[0];assert.ok(pulse);assert.equal(pulse.kind,'FACTION_PRESENCE');
  return {s,pulse,name:'Ferry Captain Yoon'};
};

test('NI-01 new campaigns include empty versioned public-only intelligence evidence',async()=>{
 const s=await mk();assert.deepEqual(s.informationEvidence,emptyInformationEvidence());
 assert.equal(validateInformationEvidence(s.informationEvidence,0),true);
});
test('NI-02 manual report about visible public pulse is deterministic and replayable',async()=>{
 const {s,pulse,name}=await setup();const original=structuredClone(s);const r=await go(s,'SHARE_PUBLIC_REPORT',{name,pulseId:pulse.id});
 assert.equal(r.ok,true,r.code);assert.equal(r.nextState.logicalTick,s.logicalTick+1);
 const rows=r.nextState.informationEvidence.reports;assert.equal(rows.length,1);assert.equal(rows[0].pulse.name,pulse.name);
 assert.equal(rows[0].holders[name],s.logicalTick+1);
 assert.equal(r.nextState.informationEvidence.recent[0].channel,'PLAYER_REPORT');
 assert.deepEqual(r.nextState.wallets,original.wallets);assert.deepEqual(r.nextState.inventories,original.inventories);
 assert.deepEqual(s,original);assert.deepEqual(await replay(s,r.events),r.nextState);
});
test('NI-03 no reports exist before locally observed pulse',async()=>{
 let s=await mk();s=await success(s,'MEET_NPC',{name:'Ferry Captain Yoon'});
 const r=await go(s,'SHARE_PUBLIC_REPORT',{name:'Ferry Captain Yoon',pulseId:'pulse-32-f'});
 assert.equal(r.code,'REPORT_NOT_OBSERVED');assert.deepEqual(r.nextState,s);
});
test('NI-04 GM prepass cannot bypass manual report action',async()=>{
 const {s,pulse,name}=await setup();const r=await go(s,'SHARE_PUBLIC_REPORT',{name,pulseId:pulse.id},'gm-reviewed');
 assert.equal(r.code,'REPORT_REQUIRES_PLAYER_ACTION');
});
test('NI-05 unseen or remote NPC cannot receive report',async()=>{
 const {s,pulse}=await setup();for(const name of ['Noh Su-Ah','Unknown One']){
  const r=await go(s,'SHARE_PUBLIC_REPORT',{name,pulseId:pulse.id});assert.equal(r.code,'REPORT_RECIPIENT_NOT_PRESENT');
 }
});
test('NI-06 meeting is required before reporting to NPC',async()=>{
 let s=await mk();s=await success(s,'WAIT',{ticks:32});const p=localWorldPulse(s,1)[0];
 const r=await go(s,'SHARE_PUBLIC_REPORT',{name:'Ferry Captain Yoon',pulseId:p.id});
 assert.equal(r.code,'REPORT_MEETING_REQUIRED');
});
test('NI-07 duplicate report cannot increase recipient knowledge',async()=>{
 const {s,pulse,name}=await setup();const once=await success(s,'SHARE_PUBLIC_REPORT',{name,pulseId:pulse.id});
 const r=await go(once,'SHARE_PUBLIC_REPORT',{name,pulseId:pulse.id});
 // Pulse remains the latest after first share: idempotency check happens before edit.
 assert.equal(r.code,'REPORT_ALREADY_SHARED');
});
test('NI-08 mutation of source pulse / hidden name / fabricated source is rejected',async()=>{
 const {s,pulse,name}=await setup();
 const bad=structuredClone(s.informationEvidence);bad.reports=[{pulse:{...pulse,name:'SECRET CULT'},holders:{[name]:33}}];
 assert.throws(()=>validateInformationEvidence(bad,33),/INFORMATION_EVIDENCE_INVALID/);
 const hidden=structuredClone(s.informationEvidence);hidden.reports=[{pulse,holders:{'Shadow Lord':33}}];
 assert.throws(()=>validateInformationEvidence(hidden,33),/INFORMATION_EVIDENCE_INVALID/);
});
test('NI-09 no implicit NPC dialogue or faction allegiance added',async()=>{
 const {s,pulse,name}=await setup();const next=await success(s,'SHARE_PUBLIC_REPORT',{name,pulseId:pulse.id});
 assert.equal(next.informationEvidence.reports.length,1);
 assert.deepEqual(next.socialEvidence,s.socialEvidence);assert.deepEqual(next.factionPatronage,s.factionPatronage);
 assert.equal(Object.hasOwn(next.informationEvidence,'hiddenInfo'),false);
 assert.ok(next.informationEvidence.recent[0].channel==='PLAYER_REPORT');
});
test('NI-10 read-only intent hints remain bounded and cannot contain secrets',async()=>{
 const {s,pulse,name}=await setup();const next=await success(s,'SHARE_PUBLIC_REPORT',{name,pulseId:pulse.id});
 const hints=localNPCIntents(next,{limit:2});assert.ok(hints.length<=2);assert.ok(hints.every(x=>['MAY_DISCUSS_REPORTED_PRESENCE','OPEN_TO_PREVIOUS_TOPIC','CONTINUES_ROUTINE'].includes(x.kind)));
 assert.equal(localNPCIntents(next,{limit:0}).length,0);assert.equal(localNewsEvidence(next,{limit:0}).length,0);
 assert.ok(!JSON.stringify(hints).includes('hiddenInfo'));
});
test('NI-11 old v0.11 save gains fields on successful WAIT, not on failed command',async()=>{
 let s=await mk();delete s.informationEvidence;delete s.negotiationEvidence;
 const bad=await go(s,'SHARE_PUBLIC_REPORT',{name:'no',pulseId:'no'});assert.equal(bad.ok,false);assert.equal(Object.hasOwn(s,'informationEvidence'),false);
 const next=await success(s,'WAIT',{ticks:1});assert.deepEqual(next.informationEvidence,emptyInformationEvidence());
 assert.equal(next.negotiationEvidence?.version,1);
});
test('NI-12 existing state can be exported/imported and replay verified',async()=>{
 const store=new MemoryStorage(),repo=new CampaignRepository(store);await repo.create({campaignId:'intel-export',startingLocationId:'Amber Brew Village'});
 let rec=await repo.read();const dispatch=async(kind,payload)=>{const r=await repo.dispatch(command(rec.state,kind,payload));assert.equal(r.ok,true,r.code);rec=await repo.read();};
 await dispatch('MEET_NPC',{name:'Ferry Captain Yoon'});await dispatch('WAIT',{ticks:31});
 const pulse=localWorldPulse(rec.state,1)[0];await dispatch('SHARE_PUBLIC_REPORT',{name:'Ferry Captain Yoon',pulseId:pulse.id});
 assert.equal((await repo.verifyReplay()).ok,true);
 const exported=await repo.exportBundle();const replica=new CampaignRepository(new MemoryStorage());await replica.importBundle(exported);
 assert.deepEqual((await replica.read()).state,rec.state);
});
test('NI-13 branch fork isolation keeps old intelligence',async()=>{
 const {s,pulse,name}=await setup();const repo=new CampaignRepository(new MemoryStorage());
 // Construct a real branch from genesis and project to tick 32, so repository validates its chain.
 const base=await repo.create({campaignId:'intel-branch',startingLocationId:'Amber Brew Village'});
 let a=base;for(const [kind,payload] of [['MEET_NPC',{name}],['WAIT',{ticks:31}]]){
  const result=await repo.dispatch(command(a.state,kind,payload));assert.equal(result.ok,true);a=await repo.read();
 }
 const old=await repo.fork({fromRevision:2,newBranchId:'branch-fork'});
 const r=await repo.dispatch(command(a.state,'SHARE_PUBLIC_REPORT',{name,pulseId:pulse.id}));assert.equal(r.ok,true,r.code);
 assert.equal((await repo.read('branch-fork')).state.informationEvidence.reports.length,0);
 assert.equal((await repo.read()).state.informationEvidence.reports.length,1);
});
test('NI-14 strict schema rejects unknown keys, extra rows and broken log chronology',async()=>{
 const {s,pulse,name}=await setup();const value=(await success(s,'SHARE_PUBLIC_REPORT',{name,pulseId:pulse.id})).informationEvidence;
 for(const corrupt of [
  {...value,admin:true},
  {...value,reports:Array(NEWS_MAX_REPORTS+1).fill(value.reports[0])},
  {...value,recent:[...value.recent,{...value.recent[0],tick:31}]},
  {...value,reports:[{...value.reports[0],holders:{[name]:999}}]},
  {...value,indexHash:'0'.repeat(64)}
 ]) assert.throws(()=>validateInformationEvidence(corrupt,33),/INFORMATION_EVIDENCE_INVALID/);
});
test('NI-15 public intent hints remain source-scoped to current location',async()=>{
 const s=await mk();assert.equal(localNPCIntents(s,{limit:3}).length,0);const next=await success(s,'MEET_NPC',{name:'Ferry Captain Yoon'});
 assert.deepEqual(localNPCIntents(next,{limit:2}).map(x=>x.name),['Ferry Captain Yoon']);
});
test('NI-16 auto relay does not spread to NPC outside current local area',async()=>{
 const {s,pulse,name}=await setup();let next=await success(s,'SHARE_PUBLIC_REPORT',{name,pulseId:pulse.id});
 next=await success(next,'WAIT',{ticks:12});
 const report=next.informationEvidence.reports[0];assert.deepEqual(Object.keys(report.holders),[name]);
});
test('NI-17 a known local two-NPC encounter can relay only after delay, deterministically',async()=>{
 // Mutate a test fixture to an actual authored map location with multiple co-located NPCs.
 let s=await mk();s.actors.pc_001.locationId='Murim Alliance Headquarters';s.actors.pc_001.areaId='Main Hall';
 const local=localScheduledNPCs(s,{limit:32});assert.ok(local.length>=2);
 s=await success(s,'MEET_NPC',{name:local[0].name});s=await success(s,'MEET_NPC',{name:local[1].name});
 s=await success(s,'WAIT',{ticks:14});const pulse=localWorldPulse(s,1)[0];assert.ok(pulse);
 // If pulse is an NPC not in our area, wait to the next local faction pulse, preserving encounter.
 if(pulse.kind==='NPC_PRESENCE'&&pulse.areaId!==s.actors.pc_001.areaId)s=await success(s,'WAIT',{ticks:16});
 const latest=localWorldPulse(s,1)[0];assert.ok(latest);
 const r=await go(s,'SHARE_PUBLIC_REPORT',{name:local[0].name,pulseId:latest.id});assert.equal(r.ok,true,r.code);
 const before=r.nextState;assert.equal(before.informationEvidence.reports[0].holders[local[1].name],undefined);
 const one=await success(before,'WAIT',{ticks:1});assert.equal(one.informationEvidence.reports[0].holders[local[1].name],undefined);
 const two=await success(one,'WAIT',{ticks:1});
 assert.equal(two.informationEvidence.reports[0].holders[local[1].name],two.logicalTick);
 assert.equal(two.informationEvidence.recent.at(-1).channel,'SIMULATED_LOCAL_RELAY');
});
test('NI-18 news reporting cannot be smuggled through parser of GM JSON',async()=>{
 const {parseGMJSON}=await import('../src/ai/gm-orchestrator.js');
 assert.throws(()=>parseGMJSON(JSON.stringify({version:1,action:{kind:'SHARE_PUBLIC_REPORT',payload:{name:'Ferry Captain Yoon',pulseId:'pulse-32-f'}}})),/GM_/);
});
