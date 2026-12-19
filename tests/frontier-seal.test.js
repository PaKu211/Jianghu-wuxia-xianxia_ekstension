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
import {localQuestWorkView,questResolutionView,LOCAL_WORK_TASKS,WARD_QUEST as W,FORT_QUEST as F} from '../src/world/quest-resolution.js';
const local=(f,id)=>localQuestWorkView(f.s,id),res=(f,id)=>questResolutionView(f.s).find(r=>r.id===id);
async function enableLocal(f){await f.go('WORLD_EXPEDITION_ENABLE');await f.go('NPC_NETWORK_ENABLE');await f.go('TRIGGER_QUESTS_EXPAND');}
async function present(f,name,area){await move(f,area);for(let i=0;i<64;i++){if(localScheduledNPCs(f.s,{limit:32}).some(n=>n.name===name))return;await wait(f,1);}throw Error('NPC not present '+name);}
async function prepareWard(f){await travel(f,'Shaolin Temple');if(!row(f,W))await wait(f,1);await accept(f,W);await move(f,'Demon Pagoda');await survey(f);await move(f,'Main Hall');await survey(f);assert.equal(row(f,W).status,'prepared');await meet(f,'Monk Jin-Tae','Training Courtyard');await present(f,'Monk Jin-Tae','Training Courtyard');}
async function prepareFort(f){await travel(f,'Ashen Frontier Fort');if(!row(f,F))await wait(f,1);await accept(f,F);await meet(f,'Captain Yeo-Ra Shingun','gate');await move(f,'War Room');await survey(f);assert.equal(row(f,F).status,'prepared');await present(f,'Captain Yeo-Ra Shingun','gate');}
async function work(f,task){const d=LOCAL_WORK_TASKS[task];await travel(f,d.location);await move(f,d.area);if(d.contact)await present(f,d.contact,d.area);const before=clone(f.s);await f.go('QUEST_LOCAL_WORK',{task});assert.equal(f.s.logicalTick-before.logicalTick,d.ticks);assert.equal(f.s.actors.pc_001.hp,before.actors.pc_001.hp-d.hp);noAssets(f.s,before);}
async function ward(f){await prepareWard(f);await work(f,'ward-consult');assert.equal(res(f,W).nextObjective,'investigate_the_wards');await work(f,'ward-inspect');assert.equal(res(f,W).objectives[0].status,'ward-inspected');assert.equal(res(f,W).nextObjective,'settle_the_master');assert.equal(res(f,W).storyRecorded,false);}
async function fort(f){await prepareFort(f);await work(f,'fort-brief');await work(f,'fort-drill');await work(f,'fort-gate-check');assert.equal(res(f,F).nextObjective,'hold_the_wall');assert.equal(res(f,F).storyRecorded,false);assert.equal(local(f,F).completed,true);}

import {FRONTIER_ENEMY_ID as ENEMY,frontierDusk,frontierDefenseView} from '../src/world/quest-resolution.js';
import {npcCombatCandidates} from '../src/world/npc-combat.js';
import {roll} from '../src/core/rng.js';
async function readyFort(f,{tactics=true}={}){await enableLocal(f);await fort(f);await f.go('COMBAT_POWER_ENABLE');await f.go('NPC_COMBAT_ENABLE');if(tactics){await f.go('NPC_TACTICS_ENABLE');await f.go('NPC_SOCIAL_ENABLE');}return f;}
async function dusk(f){const n=frontierDefenseView(f.s).ticksUntilDusk;if(n)await wait(f,n);assert.ok(frontierDusk(f.s.logicalTick));}
async function begin(f){await dusk(f);await f.go('QUEST_FRONTIER_BEGIN');assert.equal(f.s.npcCombat.active.npcId,ENEMY);assert.equal(f.s.npcCombat.frontier.closed,null);}
async function face(f,n,kind='NPC_COMBAT_STRIKE',drawIndex=0){for(let i=0;i<1000;i++){const commandId=`frontier_${f.s.revision}_${kind}_${i}`;if((await roll({seed:f.s.seed,branchId:f.s.branchId,commandId,drawIndex})).face===n)return {commandId};}throw Error('no roll');}
const outcome=f=>f.s.npcCombat.frontier.closed;
async function fight(f,{forced=false}={}){for(let i=0;i<40&&f.s.npcCombat.active;i++){await f.go('NPC_COMBAT_STRIKE',{targetId:ENEMY},forced?await face(f,20):{});}assert.ok(outcome(f),'fight must finish');}
async function watch(f){const n=frontierDefenseView(f.s).watchRemaining;if(n)await wait(f,n);assert.equal(f.s.npcCombat.frontier.watch.status,'held');}
function noLoot(f){assert.equal(f.s.npcCombat.rewards[ENEMY],undefined);assert.equal(f.s.npcCombat.tactics?.memory[ENEMY],undefined);assert.equal(f.s.npcCombat.social?.lastHostile[ENEMY],undefined);}
import {frontierSealView,SEAL_CHOICES,SEAL_CAPTAIN} from '../src/world/quest-resolution.js';
const seal=f=>f.s.questResolution?.records.find(r=>r.questId===F)?.seal;
async function defended(f){await readyFort(f);await begin(f);await fight(f,{forced:true});await watch(f);return f;}
async function inspect(f){await f.go('QUEST_SEAL_INSPECT');assert.equal(frontierSealView(f.s).phase,'inspected');assert.equal(res(f,F).nextObjective,'resolve_the_seal_flaw');}
async function resolveSeal(f,choice){if(choice==='report')await present(f,SEAL_CAPTAIN,'gate');const before=clone(f.s);await f.go('QUEST_SEAL_RESOLVE',{choice});const d=SEAL_CHOICES[choice];assert.equal(f.s.logicalTick,before.logicalTick+d.ticks);assert.equal(f.s.wallets.pc_001.spirit_stones,before.wallets.pc_001.spirit_stones-d.stones);assert.equal(f.s.actors.pc_001.qi,before.actors.pc_001.qi-d.qi);assert.deepEqual(f.s.inventories,before.inventories);assert.deepEqual(f.s.sourceSystems.inventory,before.sourceSystems.inventory);assert.equal(seal(f).decision.choice,choice);assert.equal(res(f,F).objectives[1].status,'seal-local-decision');assert.equal(frontierSealView(f.s).phase,'resolved');assert.equal(res(f,F).nextObjective,null);}
test('SEAL-01 actual combat and watch, repair costs and persistent local receipt',async()=>{const f=await defended(await fixture({story:'Iron Body Acolyte'}));assert.equal(frontierSealView(f.s).phase,'available');assert.equal(seal(f),undefined);await deny(f.s,'QUEST_SEAL_RESOLVE',{choice:'repair'},'QUEST_SEAL_INSPECTION_REQUIRED');const before=clone(f.s);await inspect(f);assert.equal(f.s.logicalTick,before.logicalTick+8);noAssets(f.s,before);if(f.s.wallets.pc_001.spirit_stones<4)await f.go('CREATOR_CURRENCY',{currency:'spirit_stones',operation:'set',amount:4});await resolveSeal(f,'repair');assert.match(context(f,6000),/Local support reinforced/);await deny(f.s,'QUEST_SEAL_RESOLVE',{choice:'report'},'QUEST_SEAL_ALREADY_RESOLVED_OR_RETRACT_STORY');await deny(f.s,'QUEST_RESOLUTION_RETRACT',{questId:F,objectiveId:'resolve_the_seal_flaw'},'QUEST_RESOLUTION_RETRACT_LAST_ATTESTATION');assert.deepEqual(await replay(f.genesis,f.events),f.s);});
test('SEAL-02 report requires local known living captain, receipt persists after travel',async()=>{const f=await defended(await fixture({story:'Iron Body Acolyte'}));await inspect(f);await move(f,'courtyard');await deny(f.s,'QUEST_SEAL_RESOLVE',{choice:'report'},'QUEST_SEAL_SITE_REQUIRED');await move(f,'gate');await resolveSeal(f,'report');assert.match(context(f,6000),/Observation delivered to Captain/);const receipt=clone(seal(f));await move(f,'courtyard');assert.deepEqual(seal(f),receipt);assert.deepEqual(await replay(f.genesis,f.events),f.s);});
test('SEAL-03 conceal records decision only and does not erase NPC memory or alter economic state',async()=>{const f=await defended(await fixture({story:'Iron Body Acolyte'}));await inspect(f);const before=clone(f.s);await resolveSeal(f,'conceal');noAssets(f.s,before);assert.deepEqual(f.s.npcMemory.contacts,before.npcMemory.contacts);assert.match(context(f,6000),/no existing knowledge erased/);assert.deepEqual(await replay(f.genesis,f.events),f.s);});
test('SEAL-04 failed or story-attested defense cannot fabricate inspection; roleplay remains',async()=>{const f=await readyFort(await fixture({story:'Iron Body Acolyte'}));await deny(f.s,'QUEST_SEAL_INSPECT',{},'QUEST_SEAL_DEFENSE_REQUIRED');await begin(f);await f.go('NPC_COMBAT_RETREAT');await deny(f.s,'QUEST_SEAL_INSPECT',{},'QUEST_SEAL_DEFENSE_REQUIRED');await f.go('QUEST_RESOLUTION_ATTEST',{questId:F,objectiveId:'hold_the_wall'});await deny(f.s,'QUEST_SEAL_INSPECT',{},'QUEST_SEAL_DEFENSE_REQUIRED');await f.go('QUEST_RESOLUTION_ATTEST',{questId:F,objectiveId:'resolve_the_seal_flaw'});assert.equal(frontierSealView(f.s),null);assert.equal(seal(f),undefined);assert.deepEqual(await replay(f.genesis,f.events),f.s);});
test('SEAL-05 rejection atomicity for wrong site, malformed payload, duplicate and insufficient resources; story correction',async()=>{const f=await defended(await fixture({story:'Iron Body Acolyte'}));await move(f,'courtyard');await deny(f.s,'QUEST_SEAL_INSPECT',{},'QUEST_SEAL_SITE_REQUIRED');await move(f,'gate');await deny(f.s,'QUEST_SEAL_INSPECT',{reward:99},'QUEST_RESOLUTION_PAYLOAD_INVALID');await deny(f.s,'QUEST_SEAL_INSPECT',{},'QUEST_RESOLUTION_PLAYER_REQUIRED',{origin:'model'});await inspect(f);await deny(f.s,'QUEST_SEAL_INSPECT',{},'QUEST_SEAL_ALREADY_INSPECTED');await deny(f.s,'QUEST_SEAL_RESOLVE',{choice:'destroy'},'QUEST_SEAL_CHOICE_INVALID');await deny(f.s,'QUEST_SEAL_RESOLVE',{choice:'repair',stones:0},'QUEST_RESOLUTION_PAYLOAD_INVALID');await f.go('CREATOR_CURRENCY',{currency:'spirit_stones',operation:'set',amount:0});await deny(f.s,'QUEST_SEAL_RESOLVE',{choice:'repair'},'QUEST_SEAL_FUNDS');await f.go('CREATOR_CURRENCY',{currency:'spirit_stones',operation:'set',amount:4});await f.go('CREATOR_RESOURCE',{resource:'qi',operation:'set',amount:0});await deny(f.s,'QUEST_SEAL_RESOLVE',{choice:'repair'},'QUEST_SEAL_QI');await f.go('QUEST_RESOLUTION_ATTEST',{questId:F,objectiveId:'resolve_the_seal_flaw'});assert.equal(frontierSealView(f.s).phase,'story-attested');await deny(f.s,'QUEST_SEAL_RESOLVE',{choice:'conceal'},'QUEST_SEAL_ALREADY_RESOLVED_OR_RETRACT_STORY');await f.go('QUEST_RESOLUTION_RETRACT',{questId:F,objectiveId:'resolve_the_seal_flaw'});assert.equal(frontierSealView(f.s).phase,'inspected');await resolveSeal(f,'conceal');assert.deepEqual(await replay(f.genesis,f.events),f.s);});
test('SEAL-06 actual fork and V1/V2 before and after decision',async()=>{const repo=new CampaignRepository(new MemoryStorage()),f=await defended(await fixture({repo,story:'Iron Body Acolyte'}));await inspect(f);const rev=f.s.revision;const side=(await repo.fork({fromRevision:rev,newBranchId:'seal-private'})).state;let q=await repo.dispatch(cmd(side,'QUEST_SEAL_RESOLVE',{choice:'conceal'}));assert.ok(q.ok,q.code);assert.equal(frontierSealView(q.nextState).choice,'conceal');assert.equal(frontierSealView((await repo.read()).state).phase,'inspected');for(const format of ['v1','v2']){const restored=new CampaignRepository(new MemoryStorage());const a=await restored.importBundle(await repo.exportBundle('branch-main',{format}));assert.equal(frontierSealView(a.state).phase,'inspected');assert.equal((await restored.verifyReplay()).stateHash,a.stateHash);}await resolveSeal(f,'report');assert.equal(frontierSealView((await repo.read('seal-private')).state).choice,'conceal');for(const format of ['v1','v2']){const restored=new CampaignRepository(new MemoryStorage());const a=await restored.importBundle(await repo.exportBundle('branch-main',{format}));assert.equal(frontierSealView(a.state).choice,'report');assert.equal((await restored.verifyReplay()).stateHash,a.stateHash);}});
test('SEAL-07 structurally invalid and semantically forged evidence rejected',async()=>{const f=await defended(await fixture({story:'Iron Body Acolyte'}));await inspect(f);await wait(f,3);const before=clone(f.s);await resolveSeal(f,'conceal');for(const alter of [r=>delete r.seal,r=>r.seal.policy='global-seal-repair',r=>r.seal.decision.stones=4,r=>r.seal.decision.fromTick--,r=>r.objectives[1].kind='player-attested',r=>r.seal.inspection.revision=r.objectives[0].revision]){const s=clone(f.s);alter(s.questResolution.records.find(r=>r.questId===F));assert.throws(()=>assertState(s));}const fake=clone(f.s);fake.questResolution.records.find(r=>r.questId===F).seal.inspection.tick++;assertState(fake);const ev=clone(f.events.at(-1));delete ev.eventHash;ev.payload.changes=changes(before,fake).filter(p=>!['revision','eventHeadHash'].includes(p.path[0]));await assert.rejects(replay(before,[await sealEvent(ev)]),/SEMANTIC_REPLAY_DRIFT/);assert.deepEqual(await replay(f.genesis,f.events),f.s);});
test('SEAL-08 deterministic long-run bounded receipts and no repeat settlement',async()=>{async function run(){const f=await defended(await fixture({story:'Iron Body Acolyte'}));await inspect(f);await resolveSeal(f,'conceal');const ledger=canonical(seal(f));for(let i=0;i<40;i++){await wait(f,1+i%8);await deny(f.s,'QUEST_SEAL_RESOLVE',{choice:'conceal'},'QUEST_SEAL_ALREADY_RESOLVED_OR_RETRACT_STORY');assert.equal(canonical(seal(f)),ledger);}assert.deepEqual(await replay(f.genesis,f.events),f.s);return {commits:f.events.length,ticks:f.s.logicalTick,bytes:Buffer.byteLength(ledger),head:f.s.eventHeadHash};}const a=await run(),b=await run();assert.deepEqual(a,b);console.log(JSON.stringify({stressRuns:2,perRun:a}));});

test('SEAL-09 captain in combat, hostile or dead cannot receive report; earlier reports remain historical',async()=>{const f=await defended(await fixture({story:'Iron Body Acolyte'}));await inspect(f);const n=npcCombatCandidates(f.s).find(r=>r.name===SEAL_CAPTAIN);assert.ok(n);await f.go('NPC_COMBAT_BEGIN',{npcId:n.id,stakes:'hostile'});await deny(f.s,'QUEST_SEAL_RESOLVE',{choice:'report'},'NPC_COMBAT_FINISH_OR_RETREAT');await f.go('NPC_COMBAT_RETREAT');await deny(f.s,'QUEST_SEAL_RESOLVE',{choice:'report'},'QUEST_MINERAL_HOSTILITY');await f.go('CREATOR_NPC_VITALS',{npcId:n.id,hp:0,qi:0});await deny(f.s,'QUEST_SEAL_RESOLVE',{choice:'report'},'QUEST_MINERAL_CONTACT_REQUIRED');await resolveSeal(f,'conceal');assert.deepEqual(await replay(f.genesis,f.events),f.s);const g=await defended(await fixture({story:'Iron Body Acolyte'}));await inspect(g);await resolveSeal(g,'report');const receipt=clone(seal(g)),m=npcCombatCandidates(g.s).find(r=>r.name===SEAL_CAPTAIN);assert.ok(m);await g.go('NPC_COMBAT_BEGIN',{npcId:m.id,stakes:'hostile'});await g.go('NPC_COMBAT_RETREAT');await g.go('CREATOR_NPC_VITALS',{npcId:m.id,hp:0,qi:0});assert.deepEqual(seal(g),receipt);assert.deepEqual(await replay(g.genesis,g.events),g.s);});

test('JQ-35 Frontier Siege Journey explicitly maps both source objectives',()=>{
 const source=JSON.parse(readFileSync(new URL('../worldpack/New World.json',import.meta.url),'utf8')).quests[F];
 const def=JOURNEY_QUESTS['frontier-siege'];
 assert.ok(def);
 assert.deepEqual(def.sourceObjectiveIds,Object.keys(source.objectives));
 assert.ok(Object.isFrozen(def.sourceObjectiveIds));
 assert.deepEqual(def.objectives.map(objective=>objective.id),Object.keys(source.objectives));
});

test('SEAL-10 Journey chapter accepts only new held-wall and local seal-decision receipts',async()=>{
 const id='frontier-siege',repo=new CampaignRepository(new MemoryStorage()),f=await readyFort(await fixture({repo,story:'Iron Body Acolyte'}));
 await f.go('JOURNEY_QUESTS_ENABLE');await f.go('JOURNEY_QUEST_ACCEPT',{questId:id});
 await begin(f);await fight(f,{forced:true});
 assert.equal(journeyQuestView(f.s).find(x=>x.id===id).objectives[0].completed,0);
 await watch(f);
 let chapter=journeyQuestView(f.s).find(x=>x.id===id);
 assert.equal(chapter.objectives[0].completed,1);assert.equal(chapter.objectives[1].completed,0);
 assert.equal(f.s.journeyQuests.records[id].evidence[0].revision,f.s.questResolution.records.find(x=>x.questId===F).objectives[0].revision);
 await deny(f.s,'QUEST_RESOLUTION_ATTEST',{questId:F,objectiveId:'resolve_the_seal_flaw'},'JOURNEY_QUEST_STATE_INVALID');
 await inspect(f);
 assert.equal(journeyQuestView(f.s).find(x=>x.id===id).objectives[1].completed,0);
 await resolveSeal(f,'conceal');
 chapter=journeyQuestView(f.s).find(x=>x.id===id);
 assert.equal(chapter.phase,'READY_TO_FILE');assert.equal(chapter.authoredStoryComplete,true);
 assert.deepEqual(f.s.journeyQuests.records[id].evidence.map(x=>x.objectiveId),['hold_the_wall','resolve_the_seal_flaw']);
 assert.equal(f.s.journeyQuests.records[id].evidence[1].revision,f.s.questResolution.records.find(x=>x.questId===F).objectives[1].revision);
 const counterfeit=clone(f.s);counterfeit.journeyQuests.records[id].evidence[1].revision=counterfeit.journeyQuests.records[id].evidence[0].revision;
 assert.throws(()=>assertState(counterfeit),/JOURNEY_QUEST_STATE_INVALID/);
 const before=clone(f.s);await f.go('JOURNEY_QUEST_CLAIM',{questId:id});
 assert.equal(journeyQuestView(f.s).find(x=>x.id===id).phase,'FILED');
 noAssets(f.s,before);assert.equal((await repo.verifyReplay()).stateHash,(await repo.read()).stateHash);
 assert.deepEqual(await replay(f.genesis,f.events),f.s);
});

test('SEAL-11 an already-begun frontier watch cannot be accepted retroactively',async()=>{
 const f=await readyFort(await fixture({story:'Iron Body Acolyte'}));await begin(f);await fight(f,{forced:true});
 await f.go('JOURNEY_QUESTS_ENABLE');
 await deny(f.s,'JOURNEY_QUEST_ACCEPT',{questId:'frontier-siege'},'JOURNEY_QUEST_ALREADY_PASSED');
});

test('SEAL-12 leaving the gate abandons the watch without Journey wall credit',async()=>{
 const f=await readyFort(await fixture({story:'Iron Body Acolyte'}));
 await f.go('JOURNEY_QUESTS_ENABLE');await f.go('JOURNEY_QUEST_ACCEPT',{questId:'frontier-siege'});
 await begin(f);await fight(f,{forced:true});await move(f,'courtyard');
 assert.equal(f.s.npcCombat.frontier.watch.status,'abandoned');
 assert.equal(journeyQuestView(f.s).find(x=>x.id==='frontier-siege').objectives[0].completed,0);
 assert.equal(f.s.questResolution?.records.some(r=>r.questId===F&&r.objectives.some(e=>e.kind==='frontier-defended'))??false,false);
 assert.deepEqual(await replay(f.genesis,f.events),f.s);
});
