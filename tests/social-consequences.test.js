import {test} from 'node:test';
import assert from 'node:assert/strict';
import {initialState} from '../src/core/rulesets.js';
import {apply,preview,replay} from '../src/core/kernel.js';
import {CampaignRepository,MemoryStorage} from '../src/core/repository.js';
import {parseGMJSON} from '../src/ai/gm-orchestrator.js';
import {composeNarratorContext} from '../src/world/context.js';
import {localScheduledNPCs} from '../src/world/npc-autonomy.js';
import {checkSocialApproach,recordSocialApproach,simulateSocialResponse,
  emptySocialEvidence,validateSocialEvidence,localSocialEvidence,
  SOCIAL_COOLDOWN,SOCIAL_HISTORY_LIMIT,SOCIAL_TOPICS} from '../src/world/social-consequences.js';

const N='Noh Su-Ah';
const C='Ferry Captain Yoon';
const start=opts=>initialState({campaignId:'social-evidence-test',startingLocationId:'Spirit Herb Market',...opts});
let id=0;
const cmd=(s,kind,payload={},origin='manual-ui',commandId)=>({commandId:commandId??`social_test_${++id}`,campaignId:s.campaignId,branchId:s.branchId,actorId:'pc_001',expectedRevision:s.revision,kind,payload,origin});
const meet=async(s,name=N)=>apply(s,cmd(s,'MEET_NPC',{name}));
const approach=async(s,topic='greeting',name=N)=>apply(s,cmd(s,'SOCIAL_APPROACH',{name,topic}));
const wait=async(s,ticks)=>apply(s,cmd(s,'WAIT',{ticks}));
const afterMeet=async(s,name=N)=>{const r=await meet(s,name);assert.equal(r.ok,true);return r.nextState;};

for(const [num,topic] of SOCIAL_TOPICS.entries())test(`SC-T0${num+1} ${topic} source-local approach has bounded simulated result`,async()=>{
 const s=await afterMeet(await start());const r=await approach(s,topic);
 assert.equal(r.ok,true);assert.equal(r.nextState.logicalTick,2);assert.equal(r.events.length,1);
 assert.equal(r.nextState.socialEvidence.contacts[N].approaches,1);
 assert.equal(r.nextState.socialEvidence.recent[0].topic,topic);
 assert.equal(r.nextState.socialEvidence.recent[0].response,
  {greeting:'ACKNOWLEDGED',local_guidance:'DEFERRED',trade:'WILL_DISCUSS',audience:'DEFERRED'}[topic]);
 assert.deepEqual(r.nextState.wallets,s.wallets);assert.deepEqual(r.nextState.inventories,s.inventories);
 assert.deepEqual(r.nextState.factionPatronage,s.factionPatronage);
 assert.deepEqual(await replay(s,r.events),r.nextState);
});
test('SC-T05 initialized social evidence is empty, strict, versioned, and source-bound',async()=>{
 const s=await start();assert.deepEqual(s.socialEvidence,emptySocialEvidence());
 assert.equal(validateSocialEvidence(s.socialEvidence,0),true);
 assert.match(s.socialEvidence.indexHash,/^[0-9a-f]{64}$/);
});
test('SC-T06 unknown or hidden NPC can never be approached',async()=>{
 const s=await afterMeet(await start());for(const name of ['Wol-Seong','Hidden Master','Abbot Song']){
  const r=await approach(s,'greeting',name);assert.equal(r.ok,false);assert.deepEqual(r.nextState,s);
 }
 assert.equal(localScheduledNPCs(s).some(n=>n.name==='Wol-Seong'),false);
});
test('SC-T07 remote and different-area NPC cannot be approached',async()=>{
 const s=await afterMeet(await start());assert.equal((await approach(s,'greeting',C)).code,'SOCIAL_NPC_NOT_PRESENT');
});
test('SC-T08 meeting is mandatory; gift does not imply meeting or affection',async()=>{
 const s=await start();assert.equal((await approach(s)).code,'SOCIAL_MEETING_REQUIRED');
 const donated=await apply(s,cmd(s,'GIFT_SPIRIT_STONES',{name:N,amount:20}));assert.equal(donated.ok,true);
 assert.equal((await approach(donated.nextState)).code,'SOCIAL_MEETING_REQUIRED');
});
test('SC-T09 only manual player origin can commit social evidence',async()=>{
 const s=await afterMeet(await start());for(const origin of ['gm-reviewed','system-admin','llm-proposal']){
  const r=await apply(s,cmd(s,'SOCIAL_APPROACH',{name:N,topic:'greeting'},origin));
  assert.equal(r.code,'SOCIAL_REQUIRES_PLAYER_ACTION');
 }
});
test('SC-T10 social attempts are not admitted through GM JSON whitelist',()=>{
 assert.throws(()=>parseGMJSON(JSON.stringify({version:1,action:{kind:'SOCIAL_APPROACH',payload:{name:N,topic:'greeting'}}})),/GM_ACTION_FORBIDDEN/);
});
test('SC-T11 exact fields, valid topic, actor identity and source hash are mandatory',async()=>{
 const s=await afterMeet(await start());for(const payload of [{name:N,topic:'hacking'}, {name:N,topic:'trade',extra:'hidden'}, {name:N},{topic:'trade'},{}]){
  assert.equal((await apply(s,cmd(s,'SOCIAL_APPROACH',payload))).ok,false);
 }
 assert.equal((await apply(s,{...cmd(s,'SOCIAL_APPROACH',{name:N,topic:'trade'}),actorId:'npc_001'})).code,'SOCIAL_REQUIRES_PLAYER_ACTION');
 const bad={...s,worldMapHash:'bad'};
 assert.equal(preview(bad,cmd(bad,'SOCIAL_APPROACH',{name:N,topic:'trade'})).code,'WORLD_MAP_HASH_MISMATCH');
});
test('SC-T12 approaching twice in the same 4-tick window is atomic no-op',async()=>{
 const s=await afterMeet(await start()),first=(await approach(s)).nextState;
 const r=await approach(first,'trade');assert.equal(r.code,'SOCIAL_COOLDOWN');assert.deepEqual(r.nextState,first);
});
test('SC-T13 cooldown expires exactly after 4 ticks',async()=>{
 let s=await afterMeet(await start());s=(await approach(s)).nextState;
 s=(await wait(s,SOCIAL_COOLDOWN)).nextState;
 const r=await approach(s,'trade');assert.equal(r.ok,true);
 assert.equal(r.nextState.socialEvidence.contacts[N].approaches,2);
});
test('SC-T14 recorded response can vary by source-public role, not NPC hiddenInfo',async()=>{
 const s=await afterMeet(await start({startingLocationId:'Amber Brew Village'}),C);const npc=checkSocialApproach(s,C,'trade');
 assert.equal(npc.role,'Jianghu Merchant');
 assert.equal(simulateSocialResponse(s,npc,'trade'),'WILL_DISCUSS');
 assert.equal(simulateSocialResponse(s,npc,'local_guidance'),'WILL_DISCUSS');
 assert.equal(simulateSocialResponse(s,npc,'audience'),'DEFERRED');
 const r=await approach(s,'local_guidance',C);assert.equal(r.ok,true);
 assert.equal(r.nextState.socialEvidence.recent[0].response,'WILL_DISCUSS');
});
test('SC-T15 audience remains tentative even when player has recorded faction patronage',async()=>{
 let s=await afterMeet(await start());
 s=(await apply(s,cmd(s,'GIFT_SPIRIT_STONES',{name:N,amount:20}))).nextState;
 const r=await approach(s,'audience');assert.equal(r.ok,true);
 assert.equal(r.nextState.socialEvidence.recent[0].response,'WILL_CONSIDER');
 assert.doesNotMatch(JSON.stringify(r.nextState.socialEvidence),/accepted|joined|love|alliance|trust/i);
});
test('SC-T16 existing NPC visit history unlocks audience without creating formal agreement',async()=>{
 let s=await start();for(let i=0;i<3;i++)s=(await meet(s)).nextState;
 const r=await approach(s,'audience');assert.equal(r.ok,true);
 assert.equal(r.nextState.socialEvidence.recent[0].response,'WILL_CONSIDER');
});
test('SC-T17 forged field, fake NPC, incorrect hashes, and future tick are rejected',async()=>{
 const s=await afterMeet(await start());const base=(await approach(s)).nextState.socialEvidence;
 for(const poison of [
  e=>{e.hiddenInfo='x';},
  e=>{e.indexHash='0'.repeat(64);},
  e=>{e.mapHash='0'.repeat(64);},
  e=>{e.contacts[N].affection=100;},
  e=>{e.contacts[N].lastTick=50;},
  e=>{e.contacts['Phantom Boss']={...e.contacts[N]};},
  e=>{e.recent[0].response='LOVES_PLAYER';},
  e=>{e.recent[0].response='WILL_DISCUSS';},
  e=>{e.recent[0].tick=100;},
  e=>{e.recent[0].quest='free items';}
 ]){
  const p=structuredClone(base);poison(p);assert.throws(()=>validateSocialEvidence(p,2),/SOCIAL_EVIDENCE_INVALID/);
 }
});
test('SC-T18 corrupted persistent social evidence blocks all commands without mutation',async()=>{
 const s=await afterMeet(await start());s.socialEvidence.contacts[N]={approaches:1,lastTick:88,lastTopic:'greeting',lastResponse:'ACKNOWLEDGED'};
 const r=await wait(s,1);assert.equal(r.code,'SOCIAL_EVIDENCE_INVALID');assert.deepEqual(r.nextState,s);
});
test('SC-T19 legacy v0.10 state gets empty evidence on any successful WAIT',async()=>{
 const s=await start();delete s.socialEvidence;
 const r=await wait(s,1);assert.equal(r.ok,true);assert.deepEqual(r.nextState.socialEvidence,emptySocialEvidence());
});
test('SC-T20 legacy save with meeting but without evidence can approach',async()=>{
 const s=await afterMeet(await start());delete s.socialEvidence;
 const r=await approach(s,'greeting');assert.equal(r.ok,true);assert.equal(r.nextState.socialEvidence.contacts[N].approaches,1);
});
test('SC-T21 social evidence is bounded and cumulative count survives truncation',async()=>{
 let s=await afterMeet(await start());for(let i=0;i<SOCIAL_HISTORY_LIMIT+4;i++){
  const r=await approach(s,i%2?'trade':'greeting');assert.equal(r.ok,true);s=r.nextState;
  const w=await wait(s,31);assert.equal(w.ok,true);s=w.nextState;
 }
 assert.equal(s.socialEvidence.recent.length,SOCIAL_HISTORY_LIMIT);
 assert.equal(s.socialEvidence.contacts[N].approaches,SOCIAL_HISTORY_LIMIT+4);
 assert.equal(validateSocialEvidence(s.socialEvidence,s.logicalTick),true);
});
test('SC-T22 duplicate command id is idempotent with exactly one approach',async()=>{
 const repo=new CampaignRepository(new MemoryStorage());const created=await repo.create({campaignId:'social-idempotency',startingLocationId:'Spirit Herb Market'});
 const a=await repo.dispatch(cmd(created.state,'MEET_NPC',{name:N}));assert.equal(a.ok,true);
 const command=cmd((await repo.read()).state,'SOCIAL_APPROACH',{name:N,topic:'trade'},'manual-ui','stable-social-id');
 const first=await repo.dispatch(command);const second=await repo.dispatch(command);
 assert.equal(first.ok,true);assert.equal(second.duplicate,true);
 assert.equal((await repo.read()).state.socialEvidence.contacts[N].approaches,1);
 assert.equal((await repo.verifyReplay()).ok,true);
});
test('SC-T23 stale revision and command id collision do not overwrite evidence',async()=>{
 const repo=new CampaignRepository(new MemoryStorage());const c=await repo.create({campaignId:'social-id-conflict',startingLocationId:'Spirit Herb Market'});
 await repo.dispatch(cmd(c.state,'MEET_NPC',{name:N}));const s=(await repo.read()).state;
 const cmd1=cmd(s,'SOCIAL_APPROACH',{name:N,topic:'trade'},'manual-ui','social-collision');
 await repo.dispatch(cmd1);
 const bad=await repo.dispatch({...cmd1,payload:{name:N,topic:'greeting'}});
 assert.equal(bad.code,'COMMAND_ID_CONFLICT');
 const stale=await repo.dispatch(cmd(s,'SOCIAL_APPROACH',{name:N,topic:'greeting'},'manual-ui','new-id'));
 assert.equal(stale.code,'REVISION_CONFLICT');
});
test('SC-T24 export/import, replay and fork preserve exact outcomes',async()=>{
 const repo=new CampaignRepository(new MemoryStorage());const c=await repo.create({campaignId:'social-branch',startingLocationId:'Spirit Herb Market'});
 await repo.dispatch(cmd(c.state,'MEET_NPC',{name:N}));const state=(await repo.read()).state;
 await repo.dispatch(cmd(state,'SOCIAL_APPROACH',{name:N,topic:'trade'}));
 const fork=await repo.fork({fromRevision:2,newBranchId:'social-fork'});
 const w=await repo.dispatch(cmd(fork.state,'WAIT',{ticks:4}));assert.equal(w.ok,true);
 await repo.dispatch(cmd((await repo.read('social-fork')).state,'SOCIAL_APPROACH',{name:N,topic:'greeting'}));
 assert.equal((await repo.read()).state.socialEvidence.contacts[N].approaches,1);
 assert.equal((await repo.read('social-fork')).state.socialEvidence.contacts[N].approaches,2);
 const exported=await repo.exportBundle('social-fork');const other=new CampaignRepository(new MemoryStorage());
 await other.importBundle(exported);
 assert.deepEqual((await other.read('social-fork')).state.socialEvidence,(await repo.read('social-fork')).state.socialEvidence);
 assert.equal((await other.verifyReplay('social-fork')).ok,true);
});
test('SC-T25 public context respects lean budget and optional local cues',async()=>{
 const s=await afterMeet(await start());const after=(await approach(s,'trade')).nextState;
 const lean=composeNarratorContext(after,{budgetTokens:240,includeAmbient:false});
 assert.doesNotMatch(lean.text,/Simulated local conversation cue/);
 const ambient=composeNarratorContext(after,{budgetTokens:600,includeAmbient:true,profile:'balanced'});
 assert.match(ambient.text,/Simulated local conversation cue/);assert.ok(ambient.estimatedTokens<=600);
 assert.doesNotMatch(ambient.text,/hiddenInfo|secretFaction|socialAccess:100/);
});
test('SC-T26 context never reveals NPCs from other locations or private contacts',async()=>{
 const s=await afterMeet(await start());const after=(await approach(s,'trade')).nextState;
 const remote=structuredClone(after);remote.actors.pc_001.locationId='Azure Summit';remote.actors.pc_001.areaId='Cloud Monastery';
 assert.deepEqual(localSocialEvidence(remote),[]);
 const text=composeNarratorContext(remote,{includeAmbient:true,budgetTokens:600}).text;
 assert.doesNotMatch(text,/Noh Su-Ah/);
});
test('SC-T27 no model or network call for NPC deterministic response',async()=>{
 const s=await afterMeet(await start());const fetch=globalThis.fetch;
 globalThis.fetch=()=>{throw Error('NETWORK_CALL_FORBIDDEN');};
 try{assert.equal((await approach(s,'greeting')).ok,true);}finally{globalThis.fetch=fetch;}
});
test('SC-T28 social response does not alter NPC facts, realm, wallet, items or Faction Face',async()=>{
 const s=await afterMeet(await start()),a=await approach(s,'audience');assert.equal(a.ok,true);
 for(const key of ['actors','wallets','inventories','factionPatronage','economyLedger','npcMemory'])assert.deepEqual(a.nextState[key],s[key]);
 assert.doesNotMatch(JSON.stringify(a.nextState.socialEvidence),/factionTreasury|hiddenInfo|affection|Face|membership/);
});

test('SC-T29 zero-limit social context does not return the entire ledger',async()=>{
 const s=await afterMeet(await start());const state=(await approach(s)).nextState;
 assert.deepEqual(localSocialEvidence(state,{limit:0}),[]);
 assert.equal(localSocialEvidence(state,{limit:1}).length,1);
});
test('SC-T30 persisted cooldown cannot be bypassed with a forged earlier tick',async()=>{
 const s=await afterMeet(await start());const a=(await approach(s)).nextState;
 const tampered=structuredClone(a);tampered.socialEvidence.contacts[N].lastTick=0;
 assert.equal((await approach(tampered)).code,'SOCIAL_EVIDENCE_INVALID');
});
test('SC-T31 failed storage writes do not publish a social command as a committed change',async()=>{
 const storage=new MemoryStorage(),repo=new CampaignRepository(storage);
 const c=await repo.create({campaignId:'social-storage-failure',startingLocationId:'Spirit Herb Market'});
 await repo.dispatch(cmd(c.state,'MEET_NPC',{name:N}));
 const old=await repo.read();storage.failOn='*';
 await assert.rejects(repo.dispatch(cmd(old.state,'SOCIAL_APPROACH',{name:N,topic:'greeting'})));
 storage.failOn=null;
 const next=await repo.read();assert.equal(next.state.revision,old.state.revision);
 assert.deepEqual(next.state.socialEvidence,old.state.socialEvidence);
});
