import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {initialState} from '../src/core/rulesets.js';
import {apply,preview,replay,assertState} from '../src/core/kernel.js';
import {clone,canonical} from '../src/core/crypto.js';
import {changes} from '../src/core/state-patch.js';
import {sealEvent} from '../src/core/event-contracts.js';
import {CampaignRepository,MemoryStorage} from '../src/core/repository.js';
import {getCharacterStart} from '../src/source-systems/character-starts.js';
import {authoredEventsView,authoredNewsRoute,clockNotch} from '../src/world/authored-event-runtime.js';
import {AUTHORED_EVENT_CATALOG,AUTHORED_CLOCK_NOTCHES} from '../src/world/authored-event-catalog.js';
import {WORLD_EXPEDITION_LOCATIONS as locations} from '../src/world/world-expedition-map.js';
import {WORLD_EXPEDITION_LINKS as links} from '../src/world/world-expedition-network.js';
import {routeWithinLocation} from '../src/world/geography.js';
import {worldDirectorView,worldDirectorHints} from '../src/world/world-director.js';
import {composeNarratorContext} from '../src/world/context.js';
import {parseGMJSON} from '../src/ai/gm-orchestrator.js';
const WOK='harvest-moon-heavens-wok',LAKE='the-mirror-lake-cracks',EMBASSY='beast-court-embassy';
const cmd=(s,kind,payload={},extra={})=>({commandId:`authored_${s.revision}_${kind}`,actorId:'pc_001',origin:'manual-ui',campaignId:s.campaignId,branchId:s.branchId,expectedRevision:s.revision,kind,payload,...extra});
async function fixture({repo=null,story='A Seat at the Table',syntheticLake=false,create=true}={}){
 let s=repo?(await repo.create({campaignId:'authored-events',seed:'0123456789abcdef0123456789abcdef'})).state:await initialState({campaignId:'authored-events',seed:'0123456789abcdef0123456789abcdef'}),genesis=clone(s),events=[];
 const f={get s(){return s},get genesis(){return genesis},get events(){return events},get view(){return authoredEventsView(s)},async go(kind,payload={},extra={}){const c=cmd(s,kind,payload,extra),before=canonical(s);const r=repo?await repo.dispatch(c):await apply(s,c);assert.ok(r.ok,kind+': '+r.code);assert.equal(canonical(s),before);s=r.nextState;events.push(...r.events);return {r,c};}};
 if(create){const p=getCharacterStart(story);await f.go('CHARACTER_CREATE',{storyStart:p.name,displayName:'Event witness',traits:p.requiredTraits,skills:[],attributes:{body:13,agility:13,endurance:13,spirit:13,comprehension:13,presence:11},locationId:p.locationId,areaId:p.areaId});}
 if(syntheticLake){assert.equal(repo,null);await f.go('WAIT',{ticks:1});s=clone(s);s.actors.pc_001.locationId='Pale Mirror Lake';s.actors.pc_001.areaId='Crystal Dock';assertState(s);genesis=clone(s);events=[];}
 return f;
}
async function deny(s,kind,payload={},code,extra={}){const before=canonical(s),r=await apply(s,cmd(s,kind,payload,extra));assert.equal(r.ok,false);if(code)assert.equal(r.code,code);assert.equal(canonical(s),before);assert.equal(canonical(r.nextState),before);assert.deepEqual(r.events,[]);}
const enable=f=>f.go('AUTHORED_EVENTS_ENABLE');const wait=(f,ticks)=>f.go('WAIT',{ticks});const event=f=>f.s.authoredEventRuntime.openings[0];const observe=(f,id=WOK)=>f.go('AUTHORED_EVENT_OBSERVE',{eventId:id});const dismiss=(f,id=WOK)=>f.go('AUTHORED_EVENT_DISMISS',{eventId:id});const read=(f,id=WOK)=>f.go('AUTHORED_EVENT_READ_NEWS',{eventId:id});
async function move(f,area){const p=f.s.actors.pc_001;const path=routeWithinLocation(p.locationId,p.areaId,area);assert.ok(path);for(const toArea of path.slice(1))await f.go('MOVE_AREA',{toArea});}
async function travel(f,to){await move(f,locations[f.s.actors.pc_001.locationId].entryArea);await f.go('WORLD_EXPEDITION_TRAVEL',{toLocation:to});}
function noAssets(a,b){for(const k of ['wallets','inventories'])assert.deepEqual(a[k],b[k]);assert.deepEqual(a.sourceSystems?.inventory,b.sourceSystems?.inventory);assert.deepEqual(a.sourceSystems?.tracked,b.sourceSystems?.tracked);}
const context=(f,budgetTokens=1800,query='I listen quietly')=>composeNarratorContext(f.s,{query,budgetTokens,profile:'balanced'}).text;

import {investigationView} from '../src/world/authored-event-runtime.js';
import {localScheduledNPCs} from '../src/world/npc-autonomy.js';
const investigate=f=>f.go('AUTHORED_INVESTIGATION_ENABLE');
const check=f=>f.go('AUTHORED_EVENT_CHECK_SOURCE',{eventId:WOK});
const contact='Tea Master Seol-Ah';
const inquire=f=>f.go('AUTHORED_EVENT_INQUIRE',{eventId:WOK,name:contact});
const ledger=f=>f.s.authoredEventRuntime.investigation;
async function denial(f,kind,payload,code){return deny(f.s,kind,payload,code);}
async function readyReport(f,withDesigner=false){await enable(f);await investigate(f);await f.go('WORLD_EXPEDITION_ENABLE');if(withDesigner){await f.go('NPC_NETWORK_ENABLE');await f.go('REGIONAL_AGRICULTURE_ENABLE');await f.go('PROCEDURAL_STORY_ENABLE');await f.go('STORY_DESIGNER_MODE',{manual:true});await f.go('STORY_CAUSAL_ENABLE');}await wait(f,250);await move(f,'Festival Grounds');await wait(f,272-f.s.logicalTick);assert.ok(localScheduledNPCs(f.s,{limit:32}).some(n=>n.name===contact));assert.ok(ledger(f).attendance.some(a=>a.name===contact&&a.tick===272));await f.go('MEET_NPC',{name:contact});await observe(f);await travel(f,'Pavilion of Contested Bets');await read(f);}

test('INV-01 actual local attendance, report provenance, return to source, inquiry with contact, no duplicate or reward',async()=>{
 const repo=new CampaignRepository(new MemoryStorage()),f=await fixture({repo});await readyReport(f);const before=clone(f.s);assert.equal(investigationView(f.s).options.length,0);await denial(f,'AUTHORED_EVENT_CHECK_SOURCE',{eventId:WOK},'AUTHORED_INVESTIGATION_SOURCE_REQUIRED');
 await travel(f,'Spice Quarter');await move(f,'Festival Grounds');const option=investigationView(f.s).options.find(r=>r.eventId===WOK);assert.equal(option.check,true);await check(f);assert.equal(ledger(f).checks[0].reportRevision,event(f).news[0].revision);await denial(f,'AUTHORED_EVENT_CHECK_SOURCE',{eventId:WOK},'AUTHORED_INVESTIGATION_CHECK_UNAVAILABLE');
 await move(f,'Tea Square');if(!localScheduledNPCs(f.s,{limit:32}).some(n=>n.name===contact))await wait(f,32-f.s.logicalTick%32);assert.ok(localScheduledNPCs(f.s,{limit:32}).some(n=>n.name===contact));assert.ok(investigationView(f.s).options[0].contacts.includes(contact));await inquire(f);assert.equal(ledger(f).inquiries[0].attendanceRevision,ledger(f).attendance[0].revision);assert.equal(investigationView(f.s).inquiries[0].attendanceTick,272);assert.match(context(f,4000),/confirmed recorded presence at t272/);await denial(f,'AUTHORED_EVENT_INQUIRE',{eventId:WOK,name:contact},'AUTHORED_INVESTIGATION_CONTACT_UNAVAILABLE');noAssets(f.s,before);
 const head=(await repo.read()).stateHash;assert.equal((await repo.verifyReplay()).stateHash,head);for(const format of ['v1','v2']){const restored=new CampaignRepository(new MemoryStorage());assert.equal((await restored.importBundle(await repo.exportBundle('branch-main',{format}))).stateHash,head);assert.equal((await restored.verifyReplay()).stateHash,head);}
});

test('INV-02 opt-in and no retroactive attendance, report/source distinction, fabricated contact denied',async()=>{
 const f=await fixture();await enable(f);await wait(f,250);await move(f,'Festival Grounds');await wait(f,272-f.s.logicalTick);await observe(f);await investigate(f);assert.deepEqual(ledger(f).attendance,[]);await denial(f,'AUTHORED_EVENT_CHECK_SOURCE',{eventId:WOK},'AUTHORED_INVESTIGATION_CHECK_UNAVAILABLE');await denial(f,'AUTHORED_EVENT_INQUIRE',{eventId:WOK,name:contact},'AUTHORED_INVESTIGATION_CONTACT_UNAVAILABLE');await denial(f,'AUTHORED_EVENT_INQUIRE',{eventId:WOK,name:'invented witness'},'AUTHORED_INVESTIGATION_CONTACT_UNAVAILABLE');assert.deepEqual(await replay(f.genesis,f.events),f.s);
});

test('INV-03 local knowledge and semantic source-check forgery denied; independent branch',async()=>{
 const repo=new CampaignRepository(new MemoryStorage()),f=await fixture({repo});await readyReport(f);await travel(f,'Spice Quarter');await move(f,'Festival Grounds');const fork=(await repo.fork({fromRevision:f.s.revision,newBranchId:'unverified'})).state;const prev=clone(f.s),{r}=await check(f);assert.equal((await repo.read('unverified')).state.authoredEventRuntime.investigation.checks.length,0);
 const fake=clone(f.s);fake.authoredEventRuntime.investigation.checks=[];assertState(fake);const {eventHash,...body}=clone(r.events[0]);body.payload.changes=changes(prev,fake).filter(row=>!['revision','eventHeadHash'].includes(row.path[0]));await assert.rejects(replay(prev,[await sealEvent(body)]),/SEMANTIC_REPLAY_DRIFT/);assert.equal(fork.authoredEventRuntime.investigation.checks.length,0);
 const view=investigationView(f.s);view.checks[0].tick=999999;assert.notEqual(ledger(f).checks[0].tick,999999);await travel(f,'Pavilion of Contested Bets');assert.doesNotMatch(context(f,4000),/Source venue checked/);assert.equal(investigationView(f.s).options.length,0);assert.equal((await repo.verifyReplay()).stateHash,(await repo.read()).stateHash);
});

import {storyDesignerCandidates,makeDesignerProposal,proceduralStoryView} from '../src/world/procedural-story.js';
import {eventDesignerPrompt} from '../src/ai/event-designer.js';
test('INV-04 source check follows the exact earlier reviewed report, one bounded child, no independent proof or rewards',async()=>{
 const f=await fixture();await f.go('WORLD_EXPEDITION_ENABLE');await f.go('NPC_NETWORK_ENABLE');await f.go('REGIONAL_AGRICULTURE_ENABLE');await f.go('PROCEDURAL_STORY_ENABLE');await f.go('STORY_DESIGNER_MODE',{manual:true});await f.go('STORY_CAUSAL_ENABLE');await enable(f);await investigate(f);await wait(f,250);await dismiss(f);await travel(f,'Pavilion of Contested Bets');await read(f);
 const first=storyDesignerCandidates(f.s).find(r=>r.template==='event-news');assert.ok(first);await f.go('STORY_DESIGNER_PUBLISH',makeDesignerProposal(f.s,first.candidateId,'A report worth remembering'));let id=proceduralStoryView(f.s).active.id;await f.go('PROCEDURAL_STORY_ACCEPT',{storyId:id});await f.go('PROCEDURAL_STORY_OBSERVE',{storyId:id});
 const parent=clone(f.s.proceduralStory.designer.causal.records[0]);await travel(f,'Spice Quarter');await move(f,'Festival Grounds');await wait(f,96);assert.ok(!storyDesignerCandidates(f.s).some(r=>r.defaultFraming==='Tracing the report to its source'));await check(f);
 const candidate=storyDesignerCandidates(f.s).find(r=>r.defaultFraming==='Tracing the report to its source');assert.ok(candidate);assert.match(candidate.description,/provenance only, not independent testimony/);assert.match(eventDesignerPrompt(f.s),/Tracing|Checked the same report/);const before=clone(f.s);await f.go('STORY_DESIGNER_PUBLISH',makeDesignerProposal(f.s,candidate.candidateId,'Tracing the report to its source'));let active=proceduralStoryView(f.s).active;assert.equal(active.parentId,parent.id);assert.equal(active.title,'Tracing the report to its source');await f.go('PROCEDURAL_STORY_ACCEPT',{storyId:active.id});await f.go('PROCEDURAL_STORY_OBSERVE',{storyId:active.id});const child=f.s.proceduralStory.designer.causal.records.at(-1);assert.equal(child.evidence.source,'source-check');assert.equal(child.evidence.parentClosedRevision,parent.closed.revision);assert.equal(child.status,'completed');assert.deepEqual(f.s.authoredEventRuntime,before.authoredEventRuntime);noAssets(f.s,before);await wait(f,96);assert.ok(!storyDesignerCandidates(f.s).some(r=>r.defaultFraming==='Tracing the report to its source'));assert.deepEqual(await replay(f.genesis,f.events),f.s);
});

test('INV-05 actual attendance is not a met contact, no retroactive causal child, malformed receipt denied',async()=>{
 const f=await fixture();await f.go('WORLD_EXPEDITION_ENABLE');await f.go('NPC_NETWORK_ENABLE');await f.go('REGIONAL_AGRICULTURE_ENABLE');await f.go('PROCEDURAL_STORY_ENABLE');await f.go('STORY_DESIGNER_MODE',{manual:true});await f.go('STORY_CAUSAL_ENABLE');await enable(f);await investigate(f);await wait(f,250);await move(f,'Festival Grounds');await wait(f,272-f.s.logicalTick);await observe(f);assert.ok(ledger(f).attendance.some(a=>a.name===contact));assert.equal(investigationView(f.s).options[0].contacts.length,0);await denial(f,'AUTHORED_EVENT_INQUIRE',{eventId:WOK,name:contact},'AUTHORED_INVESTIGATION_CONTACT_UNAVAILABLE');
 await travel(f,'Pavilion of Contested Bets');await read(f);await travel(f,'Spice Quarter');await move(f,'Festival Grounds');await check(f);await wait(f,96);assert.ok(!storyDesignerCandidates(f.s).some(r=>r.defaultFraming==='Tracing the report to its source'));
 const fake=clone(f.s);fake.authoredEventRuntime.investigation.attendance[0].name='Nonexistent';assert.throws(()=>assertState(fake),/AUTHORED_INVESTIGATION_STATE_INVALID/);const fake2=clone(f.s);fake2.authoredEventRuntime.investigation.checks[0].reportRevision=1;assert.throws(()=>assertState(fake2),/AUTHORED_INVESTIGATION_STATE_INVALID/);assert.deepEqual(await replay(f.genesis,f.events),f.s);
});

import {knownEvidence} from '../src/world/authored-event-runtime.js';
test('KNOWLEDGE-01 durable learned evidence comparison, correction, fork, no prompt injection or world effect',async()=>{
 const repo=new CampaignRepository(new MemoryStorage()),f=await fixture({repo});await readyReport(f,true);await f.go('AUTHORED_KNOWLEDGE_ENABLE');const rows=knownEvidence(f.s,WOK);assert.deepEqual(rows.map(x=>x.kind),['eyewitness','report']);const [a,b]=rows;const p={eventId:WOK,first:b.id,second:a.id,assessment:'apparent-conflict',note:'NOTE_SENTINEL_59_5: investigate further'};const before=clone(f.s);
 await denial(f,'AUTHORED_KNOWLEDGE_NOTE',{...p,second:b.id},'AUTHORED_KNOWLEDGE_PAYLOAD_INVALID');await denial(f,'AUTHORED_KNOWLEDGE_NOTE',{...p,second:'presence-inquiry:999'},'AUTHORED_KNOWLEDGE_EVIDENCE_UNKNOWN');await denial(f,'AUTHORED_KNOWLEDGE_NOTE',{...p,assessment:'verified-truth'},'AUTHORED_KNOWLEDGE_PAYLOAD_INVALID');await denial(f,'AUTHORED_KNOWLEDGE_NOTE',{...p,note:'x\ny'},'AUTHORED_KNOWLEDGE_PAYLOAD_INVALID');
 const {r}=await f.go('AUTHORED_KNOWLEDGE_NOTE',p);assert.equal(f.s.logicalTick,before.logicalTick);noAssets(f.s,before);assert.deepEqual(f.s.authoredEventRuntime.openings,before.authoredEventRuntime.openings);assert.deepEqual(ledger(f).attendance,before.authoredEventRuntime.investigation.attendance);assert.equal(ledger(f).knowledge.notes.length,1);assert.equal(ledger(f).knowledge.notes[0].assessment,'apparent-conflict');assert.doesNotMatch(context(f,4000),/NOTE_SENTINEL_59_5/);assert.doesNotMatch(eventDesignerPrompt(f.s),/NOTE_SENTINEL_59_5/);
 const fake=clone(f.s);fake.authoredEventRuntime.investigation.knowledge.notes[0].assessment='seems-consistent';assertState(fake);const {eventHash,...body}=clone(r.events[0]);body.payload.changes=changes(before,fake).filter(row=>!['revision','eventHeadHash'].includes(row.path[0]));await assert.rejects(replay(before,[await sealEvent(body)]),/SEMANTIC_REPLAY_DRIFT/);
 await repo.fork({fromRevision:f.s.revision,newBranchId:'notes-side'});await travel(f,'Spice Quarter');await move(f,'Festival Grounds');await check(f);assert.equal(knownEvidence(f.s,WOK).length,3);await f.go('AUTHORED_KNOWLEDGE_NOTE',{...p,first:a.id,second:b.id,assessment:'unresolved',note:'Corrected after checking the source'});assert.equal(ledger(f).knowledge.notes.length,1);assert.equal(ledger(f).knowledge.notes[0].assessment,'unresolved');assert.equal((await repo.read('notes-side')).state.authoredEventRuntime.investigation.knowledge.notes[0].assessment,'apparent-conflict');
 const view=investigationView(f.s);view.knowledge.notes[0].note='tampered view';assert.notEqual(ledger(f).knowledge.notes[0].note,'tampered view');const head=(await repo.read()).stateHash;for(const format of ['v1','v2']){const restored=new CampaignRepository(new MemoryStorage());assert.equal((await restored.importBundle(await repo.exportBundle('branch-main',{format}))).stateHash,head);assert.equal((await restored.verifyReplay()).stateHash,head);}
 await f.go('AUTHORED_KNOWLEDGE_DELETE',{eventId:WOK,first:b.id,second:a.id});assert.equal(ledger(f).knowledge.notes.length,0);assert.equal(knownEvidence(f.s,WOK).length,3);await denial(f,'AUTHORED_KNOWLEDGE_DELETE',{eventId:WOK,first:a.id,second:b.id},'AUTHORED_KNOWLEDGE_NOTE_UNKNOWN');assert.equal((await repo.verifyReplay()).stateHash,(await repo.read()).stateHash);
});
