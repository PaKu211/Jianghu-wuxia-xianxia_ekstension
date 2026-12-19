import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {initialState} from '../src/core/rulesets.js';
import {apply,preview,replay,assertState} from '../src/core/kernel.js';
import {canonical,clone} from '../src/core/crypto.js';
import {changes} from '../src/core/state-patch.js';
import {sealEvent} from '../src/core/event-contracts.js';
import {CampaignRepository,MemoryStorage} from '../src/core/repository.js';
import {getCharacterStart} from '../src/source-systems/character-starts.js';
import {TRIGGER_QUEST_CATALOG as catalog} from '../src/world/trigger-quest-catalog.js';
import {matchesTriggerConditions,triggerFrame,isTriggerCondition} from '../src/world/trigger-conditions.js';
import {triggerQuestsView} from '../src/world/trigger-quests.js';
import {WORLD_EXPEDITION_LOCATIONS as locations} from '../src/world/world-expedition-map.js';
import {WORLD_EXPEDITION_LINKS as links} from '../src/world/world-expedition-network.js';
import {routeWithinLocation} from '../src/world/geography.js';
import {localScheduledNPCs} from '../src/world/npc-autonomy.js';
import {worldDirectorView,worldDirectorHints} from '../src/world/world-director.js';
import {composeNarratorContext} from '../src/world/context.js';
import {parseGMJSON} from '../src/ai/gm-orchestrator.js';
import {JOURNEY_QUESTS,journeyQuestView} from '../src/world/journey-quests.js';
const FARM='Spirit Grain Blight',TOURN='Tournament Champion Road',EXAM='Jade Throne Imperial Exam',RUMOR='Alliance Conspiracy - The Whisper in the Tavern',TEA='The Tea That Remembers',PETAL='The Thirteenth Petal';
const seed='0123456789abcdef0123456789abcdef';
const cmd=(s,kind,payload={},extra={})=>({commandId:`trigger_${s.revision}_${kind}`,actorId:'pc_001',origin:'manual-ui',campaignId:s.campaignId,branchId:s.branchId,expectedRevision:s.revision,kind,payload,...extra});
async function fixture({story='Awakening in Foreign Flesh',repo=null}={}){
 let s=repo?(await repo.create({campaignId:'trigger-quests',seed})).state:await initialState({campaignId:'trigger-quests',seed}),genesis=clone(s),events=[];
 const f={get s(){return s},get genesis(){return genesis},get events(){return events},get view(){return triggerQuestsView(s)},async go(kind,payload={},extra={}){const c=cmd(s,kind,payload,extra),before=canonical(s);const r=repo?await repo.dispatch(c):await apply(s,c);assert.ok(r.ok,kind+': '+r.code);assert.equal(canonical(s),before);s=r.nextState;events.push(...r.events);return {r,c};}};
 const p=getCharacterStart(story);await f.go('CHARACTER_CREATE',{storyStart:p.name,displayName:'Field researcher',traits:p.requiredTraits,skills:[],attributes:{body:13,agility:13,endurance:13,spirit:13,comprehension:13,presence:11},locationId:p.locationId,areaId:p.areaId});return f;
}
async function deny(s,kind,payload={},code,extra={}){const before=canonical(s),r=await apply(s,cmd(s,kind,payload,extra));assert.equal(r.ok,false,kind);if(code)assert.equal(r.code,code);assert.equal(canonical(s),before);assert.deepEqual(r.events,[]);assert.equal(canonical(r.nextState),before);}
const enable=f=>f.go('TRIGGER_QUESTS_ENABLE'),wait=(f,ticks)=>f.go('WAIT',{ticks}),accept=(f,id=FARM)=>f.go('TRIGGER_QUEST_ACCEPT',{questId:id}),row=(f,id=FARM)=>f.s.triggerQuests.records.find(r=>r.questId===id),survey=f=>f.go('WORLD_EXPEDITION_SURVEY');
function noAssets(a,b){assert.deepEqual(a.wallets,b.wallets);assert.deepEqual(a.inventories,b.inventories);assert.deepEqual(a.sourceSystems.inventory,b.sourceSystems.inventory);assert.deepEqual(a.sourceSystems.tracked,b.sourceSystems.tracked);}
async function move(f,to){const p=f.s.actors.pc_001;if(p.areaId===to)return;const route=routeWithinLocation(p.locationId,p.areaId,to);assert.ok(route?.length,`${p.locationId}/${p.areaId} -> ${to}`);for(const a of route.slice(1))await f.go('MOVE_AREA',{toArea:a});}
function route(from,to){const q=[[from]],seen=new Set([from]);while(q.length){const p=q.shift(),n=p.at(-1);if(n===to)return p;for(const e of links){const x=e.from===n?e.to:e.to===n?e.from:null;if(x&&!seen.has(x)&&locations[x].realm===locations[from].realm){seen.add(x);q.push([...p,x]);}}}throw Error('no route');}
async function travel(f,to){for(const a of route(f.s.actors.pc_001.locationId,to).slice(1)){const entry=locations[f.s.actors.pc_001.locationId].entryArea;if(entry)await move(f,entry);await f.go('WORLD_EXPEDITION_TRAVEL',{toLocation:a});}}
async function meet(f,name,area){await move(f,area);for(let i=0;i<64;i++){if(localScheduledNPCs(f.s,{limit:32}).some(n=>n.name===name)){await f.go('MEET_NPC',{name});return;}await wait(f,1);}throw Error('no local NPC '+name);}
const context=(f,budgetTokens=2500)=>composeNarratorContext(f.s,{query:'I look around quietly',budgetTokens}).text;
import {antidoteQuestView,questResolutionView,ANTIDOTE_QUEST as Q,ANTIDOTE_HQ as HQ,ANTIDOTE_SAGE as MU,ANTIDOTE_CHAMBER as CHAMBER,ANTIDOTE_LOTS} from '../src/world/quest-resolution.js';
const v=f=>antidoteQuestView(f.s),q=f=>questResolutionView(f.s).find(r=>r.id===Q);
async function present(f){await move(f,CHAMBER);for(let i=0;i<64;i++){if(localScheduledNPCs(f.s,{limit:32}).some(n=>n.name===MU))return;await wait(f,1);}throw Error('Mu not present');}
async function prepare(f){await f.go('WORLD_EXPEDITION_ENABLE');await f.go('NPC_NETWORK_ENABLE');await f.go('TRIGGER_QUESTS_EXPAND');await travel(f,'Red Venom Village');if(!row(f,Q))await wait(f,1);await accept(f,Q);await travel(f,HQ);await survey(f);await travel(f,'Miasma Bog');await survey(f);assert.equal(row(f,Q).status,'prepared');await travel(f,HQ);await meet(f,MU,CHAMBER);await present(f);assert.equal(v(f).phase,'available');}
async function consult(f){await present(f);const before=clone(f.s);await f.go('QUEST_ANTIDOTE_CONSULT');assert.equal(f.s.logicalTick-before.logicalTick,4);assert.equal(v(f).phase,'collecting');noAssets(f.s,before);}
async function gather(f,lot){const d=ANTIDOTE_LOTS[lot];await travel(f,d.location);if(d.area)await move(f,d.area);const before=clone(f.s);await f.go('QUEST_ANTIDOTE_GATHER',{lot});assert.equal(f.s.logicalTick-before.logicalTick,d.ticks);assert.equal(f.s.actors.pc_001.hp,before.actors.pc_001.hp-d.hp);noAssets(f.s,before);}
async function allLots(f){await gather(f,'gardenA');await gather(f,'gardenB');await gather(f,'marsh');assert.equal(v(f).phase,'gathered');assert.equal(v(f).held,3);assert.equal(v(f).exposure,13);assert.equal(q(f).objectives[0].status,'antidote-gathered');await travel(f,HQ);await present(f);}
async function brew(f){const before=clone(f.s);await f.go('QUEST_ANTIDOTE_BREW');assert.equal(f.s.logicalTick-before.logicalTick,24);assert.equal(v(f).phase,'brewed');assert.equal(v(f).held,0);assert.equal(v(f).dose,1);await deny(f.s,'QUEST_ANTIDOTE_BREW',{},'QUEST_ANTIDOTE_ALREADY_BREWED');noAssets(f.s,before);}
async function treat(f){await present(f);const before=clone(f.s);await f.go('QUEST_ANTIDOTE_TREAT');assert.equal(f.s.logicalTick-before.logicalTick,4);assert.equal(v(f).phase,'treated');assert.equal(v(f).dose,0);assert.equal(q(f).objectives[1].status,'antidote-treated');noAssets(f.s,before);}
test('ANT-01 genuine travel, Mu consultation, three collections, costs, consumption, one local treatment and replay',async()=>{const f=await fixture();await prepare(f);await consult(f);await allLots(f);await brew(f);await treat(f);assert.match(context(f,8000),/JIANGHU_ANTIDOTE_CASE_DATA/);assert.match(context(f,8000),/recovery/);assert.deepEqual(await replay(f.genesis,f.events),f.s);await deny(f.s,'QUEST_ANTIDOTE_TREAT',{},'QUEST_ANTIDOTE_ALREADY_TREATED');assert.equal(v(f).phase,'treated');console.log(JSON.stringify({commits:f.events.length,ticks:f.s.logicalTick,caseBytes:Buffer.byteLength(JSON.stringify(f.s.antidoteCase))}));});
test('ANT-02 permission, location, preparation, invalid lot, insufficient HP, and duplicate guards',async()=>{const f=await fixture();await deny(f.s,'QUEST_ANTIDOTE_CONSULT',{},'QUEST_RESOLUTION_PREPARATION_REQUIRED');await prepare(f);await deny(f.s,'QUEST_ANTIDOTE_GATHER',{lot:'gardenA'},'QUEST_ANTIDOTE_CONSULT_REQUIRED');await deny(f.s,'QUEST_ANTIDOTE_CONSULT',{patient:'fake'},'QUEST_RESOLUTION_PAYLOAD_INVALID');await deny(f.s,'QUEST_ANTIDOTE_CONSULT',{},'QUEST_RESOLUTION_PLAYER_REQUIRED',{origin:'model'});await consult(f);await deny(f.s,'QUEST_ANTIDOTE_GATHER',{lot:'__proto__'},'QUEST_ANTIDOTE_LOT_INVALID');await deny(f.s,'QUEST_ANTIDOTE_GATHER',{lot:'gardenA'},'QUEST_ANTIDOTE_SITE_REQUIRED');await deny(f.s,'QUEST_ANTIDOTE_BREW',{},'QUEST_ANTIDOTE_LOTS_REQUIRED');await move(f,'Inner Garden');await f.go('CREATOR_RESOURCE',{resource:'hp',operation:'set',amount:Math.floor(f.s.actors.pc_001.maxHp/2)+1});await deny(f.s,'QUEST_ANTIDOTE_GATHER',{lot:'gardenA'},'QUEST_ANTIDOTE_EXPOSURE_LIMIT');await f.go('CREATOR_RESTORE');await gather(f,'gardenA');await deny(f.s,'QUEST_ANTIDOTE_GATHER',{lot:'gardenA'},'QUEST_ANTIDOTE_LOT_COLLECTED');await deny(f.s,'QUEST_ANTIDOTE_GATHER',{lot:'gardenB',quantity:3},'QUEST_RESOLUTION_PAYLOAD_INVALID');await deny(f.s,'QUEST_ANTIDOTE_GATHER',{lot:'marsh'},'QUEST_ANTIDOTE_SITE_REQUIRED');});
test('ANT-03 roleplay remains available and retractable; no assets or fake local treatment',async()=>{const f=await fixture();await prepare(f);await f.go('QUEST_RESOLUTION_ATTEST',{questId:Q,objectiveId:'gather_ingredients'});await f.go('QUEST_RESOLUTION_ATTEST',{questId:Q,objectiveId:'brew_and_treat'});assert.equal(v(f).phase,'story-only');assert.equal(f.s.antidoteCase,undefined);await deny(f.s,'QUEST_ANTIDOTE_CONSULT',{},'QUEST_ANTIDOTE_RETRACT_STORY');await f.go('QUEST_RESOLUTION_RETRACT',{questId:Q,objectiveId:'brew_and_treat'});await f.go('QUEST_RESOLUTION_RETRACT',{questId:Q,objectiveId:'gather_ingredients'});await consult(f);await gather(f,'gardenA');await f.go('QUEST_RESOLUTION_ATTEST',{questId:Q,objectiveId:'gather_ingredients'});await deny(f.s,'QUEST_ANTIDOTE_GATHER',{lot:'gardenB'},'QUEST_ANTIDOTE_RETRACT_STORY');await f.go('QUEST_RESOLUTION_RETRACT',{questId:Q,objectiveId:'gather_ingredients'});assert.deepEqual(v(f).lots,['gardenA']);await gather(f,'gardenB');await gather(f,'marsh');await travel(f,HQ);await present(f);await f.go('QUEST_RESOLUTION_ATTEST',{questId:Q,objectiveId:'brew_and_treat'});await deny(f.s,'QUEST_ANTIDOTE_BREW',{},'QUEST_ANTIDOTE_RETRACT_STORY');await f.go('QUEST_RESOLUTION_RETRACT',{questId:Q,objectiveId:'brew_and_treat'});await brew(f);await treat(f);await deny(f.s,'QUEST_RESOLUTION_RETRACT',{questId:Q,objectiveId:'brew_and_treat'},'QUEST_RESOLUTION_RETRACT_LAST_ATTESTATION');assert.deepEqual(await replay(f.genesis,f.events),f.s);});
test('ANT-04 replay and structural validation reject changed provenance and a plausible rehashed collection',async()=>{const f=await fixture();await prepare(f);await consult(f);await move(f,'Inner Garden');const prev=clone(f.s);await gather(f,'gardenA');const ev=clone(f.events.at(-1));for(const mutate of [a=>a.policy='bad',a=>a.lots[0].hpCost=0,a=>a.lots[0].lot='unknown',a=>a.lots.push(clone(a.lots[0])),a=>a.treatment={revision:f.s.revision,tick:f.s.logicalTick}]){const x=clone(f.s);mutate(x.antidoteCase);assert.throws(()=>assertState(x),/QUEST_RESOLUTION_STATE_INVALID/);}const x=clone(f.s);x.actors.pc_001.hp++;assertState(x);delete ev.eventHash;ev.payload.changes=changes(prev,x).filter(p=>!['revision','eventHeadHash'].includes(p.path[0]));await assert.rejects(replay(prev,[await sealEvent(ev)]),/SEMANTIC_REPLAY_DRIFT/);assert.deepEqual(await replay(f.genesis,f.events),f.s);});
test('ANT-05 actual branch isolation, V1/V2 save, cheat not evidence, pause does not remove held lots',async()=>{const repo=new CampaignRepository(new MemoryStorage()),f=await fixture({repo});await prepare(f);await consult(f);await gather(f,'gardenA');const side=(await repo.fork({fromRevision:f.s.revision,newBranchId:'antidote-side'})).state;assert.deepEqual(antidoteQuestView(side).lots,['gardenA']);await f.go('TRIGGER_QUESTS_PAUSE',{paused:true});await f.go('CREATOR_ITEM',{itemId:'Healing Qi Pill',operation:'add',quantity:1});assert.equal(v(f).held,1);await gather(f,'gardenB');await gather(f,'marsh');await travel(f,HQ);await present(f);await brew(f);await treat(f);assert.deepEqual(antidoteQuestView((await repo.read('antidote-side')).state).lots,['gardenA']);const head=(await repo.read()).stateHash;assert.equal((await repo.verifyReplay()).stateHash,head);for(const format of ['v1','v2']){const r=new CampaignRepository(new MemoryStorage());assert.equal((await r.importBundle(await repo.exportBundle('branch-main',{format}))).stateHash,head);assert.equal((await r.verifyReplay()).stateHash,head);}});
test('ANT-06 two deterministic long-lived completed cases, no duplicate collection and no growing case ledger',async()=>{async function run(){const f=await fixture();await prepare(f);await consult(f);await allLots(f);await brew(f);await treat(f);const before=canonical(f.s.antidoteCase);for(let i=0;i<40;i++){await wait(f,1+i%11);await deny(f.s,'QUEST_ANTIDOTE_GATHER',{lot:'marsh'},'QUEST_ANTIDOTE_LOT_COLLECTED');assert.equal(canonical(f.s.antidoteCase),before);}assert.deepEqual(await replay(f.genesis,f.events),f.s);return {commits:f.events.length,ticks:f.s.logicalTick,bytes:Buffer.byteLength(before),head:f.s.eventHeadHash};}const a=await run(),b=await run();assert.deepEqual(a,b);console.log(JSON.stringify({stressRuns:2,perRun:a}));});

import {npcCombatCandidates} from '../src/world/npc-combat.js';
test('ANT-07 unavailable or hostile sage blocks local brewing and treatment; collected lots preserved',async()=>{const f=await fixture();await prepare(f);await consult(f);await allLots(f);await move(f,'Inner Garden');await deny(f.s,'QUEST_ANTIDOTE_BREW',{},'QUEST_MINERAL_LOCATION_REQUIRED');await present(f);await brew(f);await f.go('COMBAT_POWER_ENABLE');await f.go('NPC_COMBAT_ENABLE');await f.go('NPC_TACTICS_ENABLE');const n=npcCombatCandidates(f.s).find(r=>r.name===MU);assert.ok(n);await f.go('NPC_COMBAT_BEGIN',{npcId:n.id,stakes:'hostile'});await deny(f.s,'QUEST_ANTIDOTE_TREAT',{},'NPC_COMBAT_FINISH_OR_RETREAT');await f.go('NPC_COMBAT_RETREAT');await present(f);await deny(f.s,'QUEST_ANTIDOTE_TREAT',{},'QUEST_MINERAL_HOSTILITY');await f.go('CREATOR_NPC_VITALS',{npcId:n.id,hp:0,qi:0});await deny(f.s,'QUEST_ANTIDOTE_TREAT',{},'QUEST_MINERAL_CONTACT_REQUIRED');assert.equal(v(f).dose,1);assert.equal(v(f).held,0);assert.deepEqual(await replay(f.genesis,f.events),f.s);});

test('JQ-34 Poison Antidote Emergency Journey explicitly maps its source objectives',()=>{
 const source=JSON.parse(readFileSync(new URL('../worldpack/New World.json',import.meta.url),'utf8')).quests[Q];
 const def=JOURNEY_QUESTS['poison-antidote-emergency'];
 assert.ok(def);
 assert.deepEqual(def.sourceObjectiveIds,Object.keys(source.objectives));
 assert.ok(Object.isFrozen(def.sourceObjectiveIds));
 assert.deepEqual(def.objectives.map(objective=>objective.id),Object.keys(source.objectives));
});

test('ANT-08 authored chapter follows both objective receipts, never attestations or retroactive case work',async()=>{
 const id='poison-antidote-emergency',repo=new CampaignRepository(new MemoryStorage()),f=await fixture({repo});
 await prepare(f);await f.go('JOURNEY_QUESTS_ENABLE');await f.go('JOURNEY_QUEST_ACCEPT',{questId:id});
 assert.equal(journeyQuestView(f.s).find(x=>x.id===id).objectives[0].completed,0);
 await deny(f.s,'QUEST_RESOLUTION_ATTEST',{questId:Q,objectiveId:'gather_ingredients'},'JOURNEY_QUEST_STATE_INVALID');
 await consult(f);await gather(f,'gardenA');await gather(f,'gardenB');
 assert.equal(journeyQuestView(f.s).find(x=>x.id===id).objectives[0].completed,0);
 await gather(f,'marsh');
 let chapter=journeyQuestView(f.s).find(x=>x.id===id);
 assert.equal(chapter.objectives[0].completed,1);assert.equal(chapter.objectives[1].completed,0);
 assert.equal(f.s.journeyQuests.records[id].evidence[0].revision,f.s.questResolution.records.find(x=>x.questId===Q).objectives[0].revision);
 await travel(f,HQ);await present(f);await brew(f);
 assert.equal(journeyQuestView(f.s).find(x=>x.id===id).objectives[1].completed,0);
 await treat(f);
 chapter=journeyQuestView(f.s).find(x=>x.id===id);
 assert.equal(chapter.phase,'READY_TO_FILE');assert.equal(chapter.authoredStoryComplete,true);
 assert.deepEqual(f.s.journeyQuests.records[id].evidence.map(x=>x.objectiveId),['gather_ingredients','brew_and_treat']);
 assert.equal(f.s.journeyQuests.records[id].evidence[1].revision,f.s.questResolution.records.find(x=>x.questId===Q).objectives[1].revision);
 const counterfeit=clone(f.s);counterfeit.journeyQuests.records[id].evidence[1].revision=counterfeit.journeyQuests.records[id].evidence[0].revision;
 assert.throws(()=>assertState(counterfeit),/JOURNEY_QUEST_STATE_INVALID/);
 const before=clone(f.s);await f.go('JOURNEY_QUEST_CLAIM',{questId:id});
 assert.equal(journeyQuestView(f.s).find(x=>x.id===id).phase,'FILED');
 assert.deepEqual(f.s.wallets,before.wallets);assert.deepEqual(f.s.sourceSystems.inventory,before.sourceSystems.inventory);
 assert.equal((await repo.verifyReplay()).stateHash,(await repo.read()).stateHash);
 for(const format of ['v1','v2']){const imported=new CampaignRepository(new MemoryStorage());assert.equal((await imported.importBundle(await repo.exportBundle('branch-main',{format}))).stateHash,(await repo.read()).stateHash);}
 assert.deepEqual(await replay(f.genesis,f.events),f.s);
});

test('ANT-09 an in-progress supervised case cannot be accepted for retroactive chapter credit',async()=>{
 const attested=await fixture();await prepare(attested);await attested.go('JOURNEY_QUESTS_ENABLE');
 await attested.go('QUEST_RESOLUTION_ATTEST',{questId:Q,objectiveId:'gather_ingredients'});
 await deny(attested.s,'JOURNEY_QUEST_ACCEPT',{questId:'poison-antidote-emergency'},'JOURNEY_QUEST_ALREADY_PASSED');
 const f=await fixture();await prepare(f);await f.go('JOURNEY_QUESTS_ENABLE');await consult(f);await gather(f,'gardenA');await travel(f,HQ);
 await deny(f.s,'JOURNEY_QUEST_ACCEPT',{questId:'poison-antidote-emergency'},'JOURNEY_QUEST_ALREADY_PASSED');
});
