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
import {mineralQuestView,questResolutionView,MINERAL_QUEST as MINE,MINERAL_MINER as MINER,MINERAL_ROUTES,MINERAL_HEAR_TICKS,MINERAL_DECIDE_TICKS,MINERAL_TRANSFER_TICKS} from '../src/world/quest-resolution.js';
import {npcPositionAt} from '../src/world/npc-autonomy.js';
const m=f=>mineralQuestView(f.s),q=f=>questResolutionView(f.s).find(r=>r.id===MINE);
async function prepare(f){await f.go('WORLD_EXPEDITION_ENABLE');await f.go('NPC_NETWORK_ENABLE');await f.go('TRIGGER_QUESTS_EXPAND');await travel(f,'Spirit Vein Mine');if(!row(f,MINE))await wait(f,1);await accept(f,MINE);await meet(f,MINER,'Mining Shaft');await survey(f);assert.equal(row(f,MINE).status,'prepared');assert.equal(m(f).phase,'available');}
async function present(f,name,area){if(area)await move(f,area);for(let i=0;i<64;i++){if(localScheduledNPCs(f.s,{limit:32}).some(n=>n.name===name))return;await wait(f,1);}throw Error('No present NPC '+name);}
async function hear(f){await present(f,MINER,'Mining Shaft');const b=clone(f.s);await f.go('QUEST_MINERAL_HEAR');assert.equal(f.s.logicalTick-b.logicalTick,MINERAL_HEAR_TICKS);assert.equal(m(f).phase,'heard');assert.equal(m(f).custodian,MINER);assert.equal(q(f).objectives[0].status,'miner-consultation');noAssets(f.s,b);}
async function decide(f,choice){await present(f,MINER,'Mining Shaft');const b=clone(f.s);await f.go('QUEST_MINERAL_DECIDE',{route:choice});assert.equal(f.s.logicalTick-b.logicalTick,MINERAL_DECIDE_TICKS);assert.equal(m(f).route,choice);assert.equal(q(f).objectives[1].status,'mineral-decision');assert.equal(m(f).quantity,1);noAssets(f.s,b);}
async function recipient(f,choice){const r=MINERAL_ROUTES[choice];await travel(f,r.location);const area=npcPositionAt(r.contact,0).homeArea;await meet(f,r.contact,area);await present(f,r.contact,area);}
for(const choice of ['alliance','research'])test('MIN-01-'+choice+' actual travel, met recipient, exact custody and no extra assets',async()=>{const f=await fixture();await prepare(f);await hear(f);await decide(f,choice);assert.equal(m(f).phase,'carrying');assert.equal(m(f).custodian,'player');await deny(f.s,'QUEST_MINERAL_DELIVER',{},'QUEST_MINERAL_LOCATION_REQUIRED');await recipient(f,choice);const b=clone(f.s);await f.go('QUEST_MINERAL_DELIVER');assert.equal(f.s.logicalTick-b.logicalTick,MINERAL_TRANSFER_TICKS);assert.equal(m(f).phase,'delivered');assert.equal(m(f).custodian,MINERAL_ROUTES[choice].contact);noAssets(f.s,b);await deny(f.s,'QUEST_MINERAL_DELIVER',{},'QUEST_MINERAL_NO_CARGO');await deny(f.s,'QUEST_MINERAL_RETURN',{},'QUEST_MINERAL_NO_CARGO');assert.match(context(f,8000),/No loose stones, sale, payment, transformation or faction-wide acceptance/);assert.deepEqual(await replay(f.genesis,f.events),f.s);console.log(JSON.stringify({choice,commits:f.events.length,ticks:f.s.logicalTick,phase:m(f).phase}));});
test('MIN-02 black market is plan only; no buyer, funds, transformation or custody transfer',async()=>{const f=await fixture();await prepare(f);await hear(f);await decide(f,'blackmarket');assert.equal(m(f).phase,'plan-only');assert.equal(m(f).custodian,MINER);assert.equal(m(f).contact,null);await deny(f.s,'QUEST_MINERAL_DELIVER',{},'QUEST_MINERAL_NO_CARGO');await deny(f.s,'QUEST_MINERAL_RETURN',{},'QUEST_MINERAL_NO_CARGO');await deny(f.s,'QUEST_MINERAL_DECIDE',{route:'research'},'QUEST_MINERAL_ALREADY_DECIDED');assert.deepEqual(await replay(f.genesis,f.events),f.s);});
test('MIN-03 return without delivery, normal creator changes do not move sample, detached view and replay',async()=>{const f=await fixture();await prepare(f);await hear(f);await decide(f,'research');await f.go('CREATOR_ITEM',{itemId:'Refined Spirit Stone',operation:'add',quantity:10});await f.go('CREATOR_CURRENCY',{currency:'spirit_stones',operation:'add',amount:42});assert.equal(m(f).custodian,'player');await move(f,'Guard Post');await deny(f.s,'QUEST_MINERAL_RETURN',{},'QUEST_MINERAL_LOCATION_REQUIRED');await present(f,MINER,'Mining Shaft');const b=clone(f.s);await f.go('QUEST_MINERAL_RETURN');assert.equal(m(f).phase,'returned');assert.equal(m(f).custodian,MINER);noAssets(f.s,b);const detached=m(f);detached.custodian='fake';assert.equal(m(f).custodian,MINER);await deny(f.s,'QUEST_MINERAL_RETURN',{},'QUEST_MINERAL_NO_CARGO');assert.deepEqual(await replay(f.genesis,f.events),f.s);});
test('MIN-04 story-only path is unchanged; retraction does not rewrite a verified objective or mint a sample',async()=>{const f=await fixture();await prepare(f);assert.ok(!context(f,8000).includes('JIANGHU_MINERAL_SAMPLE_DATA'));await f.go('QUEST_RESOLUTION_ATTEST',{questId:MINE,objectiveId:'hear_gwang_dol'});await f.go('QUEST_RESOLUTION_ATTEST',{questId:MINE,objectiveId:'decide_the_stones'});assert.equal(m(f).phase,'story-only');assert.equal(m(f).quantity,0);await deny(f.s,'QUEST_MINERAL_HEAR',{},'QUEST_MINERAL_ALREADY_HEARD');await f.go('QUEST_RESOLUTION_RETRACT',{questId:MINE,objectiveId:'decide_the_stones'});await f.go('QUEST_RESOLUTION_RETRACT',{questId:MINE,objectiveId:'hear_gwang_dol'});await hear(f);await f.go('QUEST_RESOLUTION_ATTEST',{questId:MINE,objectiveId:'decide_the_stones'});assert.equal(m(f).phase,'story-attested');assert.equal(m(f).custodian,MINER);await deny(f.s,'QUEST_MINERAL_DECIDE',{route:'alliance'},'QUEST_MINERAL_ALREADY_DECIDED');await f.go('QUEST_RESOLUTION_RETRACT',{questId:MINE,objectiveId:'decide_the_stones'});await decide(f,'alliance');await deny(f.s,'QUEST_RESOLUTION_RETRACT',{questId:MINE,objectiveId:'decide_the_stones'},'QUEST_RESOLUTION_RETRACT_LAST_ATTESTATION');assert.deepEqual(await replay(f.genesis,f.events),f.s);});
test('MIN-05 guard locality, permissions, payloads, injury, and stale revision',async()=>{const f=await fixture();await deny(f.s,'QUEST_MINERAL_HEAR',{},'QUEST_RESOLUTION_PREPARATION_REQUIRED');await prepare(f);await move(f,'Guard Post');await deny(f.s,'QUEST_MINERAL_HEAR',{},'QUEST_MINERAL_LOCATION_REQUIRED');await present(f,MINER,'Mining Shaft');await deny(f.s,'QUEST_MINERAL_HEAR',{amount:999},'QUEST_RESOLUTION_PAYLOAD_INVALID');await deny(f.s,'QUEST_MINERAL_HEAR',{},'QUEST_RESOLUTION_PLAYER_REQUIRED',{origin:'model'});await deny(f.s,'QUEST_MINERAL_HEAR',{},undefined,{origin:'gm-reviewed',gmSchema:4});await f.go('CREATOR_RESOURCE',{resource:'hp',operation:'set',amount:1});await deny(f.s,'QUEST_MINERAL_HEAR',{},'QUEST_RESOLUTION_SCENE_BUSY');await f.go('CREATOR_RESTORE');await hear(f);await deny(f.s,'QUEST_MINERAL_DECIDE',{route:'__proto__'},'QUEST_MINERAL_ROUTE_INVALID');await deny(f.s,'QUEST_MINERAL_DECIDE',{route:'alliance',reward:999},'QUEST_RESOLUTION_PAYLOAD_INVALID');await deny(f.s,'QUEST_MINERAL_DECIDE',{route:'alliance'},'REVISION_CONFLICT',{expectedRevision:f.s.revision-1});for(const v of [2,3,4])assert.throws(()=>parseGMJSON(JSON.stringify({version:v,action:{kind:'QUEST_MINERAL_DECIDE',payload:{route:'alliance'}}})));});
test('MIN-06 exact stamps, structural tamper and rehashed semantic replay',async()=>{const f=await fixture();await prepare(f);await hear(f);const prev=clone(f.s);await decide(f,'alliance');const ev=f.events.at(-1);const row=s=>s.questResolution.records.find(r=>r.questId===MINE);for(const mutate of [r=>delete r.mineral,r=>r.mineral.policy='other',r=>r.mineral.decision.route='invalid',r=>r.mineral.decision.tick--,r=>r.mineral.transfer={kind:'delivered',revision:r.mineral.decision.revision,tick:r.mineral.decision.tick},r=>r.objectives[0].kind='player-attested']){const x=clone(f.s);mutate(row(x));assert.throws(()=>assertState(x),/QUEST_RESOLUTION_STATE_INVALID/);}const x=clone(f.s);row(x).mineral.decision.route='research';assertState(x);const body=clone(ev);delete body.eventHash;body.payload.changes=changes(prev,x).filter(p=>!['revision','eventHeadHash'].includes(p.path[0]));await assert.rejects(replay(prev,[await sealEvent(body)]),/SEMANTIC_REPLAY_DRIFT/);assert.deepEqual(await replay(f.genesis,f.events),f.s);});

test('JQ-33 Spirit Vein Divine Stone Journey explicitly maps its source objectives',()=>{
 const source=JSON.parse(readFileSync(new URL('../worldpack/New World.json',import.meta.url),'utf8')).quests[MINE];
 const def=JOURNEY_QUESTS['spirit-vein-divine-stone'];
 assert.ok(def);
 assert.deepEqual(def.sourceObjectiveIds,Object.keys(source.objectives));
 assert.ok(Object.isFrozen(def.sourceObjectiveIds));
 assert.deepEqual(def.objectives.map(objective=>objective.id),Object.keys(source.objectives));
});

test('MIN-07 actual repository fork, idempotency, V1/V2 imports, and both branches hold separate custody',async()=>{const repo=new CampaignRepository(new MemoryStorage()),f=await fixture({repo});await prepare(f);await hear(f);await decide(f,'research');const fork=(await repo.fork({fromRevision:f.s.revision,newBranchId:'sample-side'})).state;assert.equal(mineralQuestView(fork).custodian,'player');await present(f,MINER,'Mining Shaft');const {c}=await f.go('QUEST_MINERAL_RETURN');const head=(await repo.read('branch-main')).stateHash;assert.ok((await repo.dispatch(c)).ok);assert.equal((await repo.read('branch-main')).stateHash,head);assert.equal(mineralQuestView((await repo.read('sample-side')).state).custodian,'player');assert.equal((await repo.verifyReplay()).stateHash,head);for(const format of ['v1','v2']){const r=new CampaignRepository(new MemoryStorage());assert.equal((await r.importBundle(await repo.exportBundle('branch-main',{format}))).stateHash,head);assert.equal((await r.verifyReplay()).stateHash,head);}});
test('MIN-10 authored miner objectives complete only from the accepted hearing and committed route decision',async()=>{
 const id='spirit-vein-divine-stone';
 for(const choice of ['alliance','research','blackmarket']){
  const repo=choice==='alliance'?new CampaignRepository(new MemoryStorage()):null;
  const f=await fixture({repo});
  await f.go('JOURNEY_QUESTS_ENABLE');
  await prepare(f);
  await f.go('JOURNEY_QUEST_ACCEPT',{questId:id});
  assert.equal(journeyQuestView(f.s).find(x=>x.id===id).objectives[0].completed,0);
  await deny(f.s,'QUEST_RESOLUTION_ATTEST',{questId:MINE,objectiveId:'hear_gwang_dol'},'JOURNEY_QUEST_STATE_INVALID');
  await hear(f);
  let chapter=journeyQuestView(f.s).find(x=>x.id===id);
  assert.equal(chapter.objectives[0].completed,1);
  assert.equal(chapter.objectives[1].completed,0);
  await deny(f.s,'QUEST_RESOLUTION_ATTEST',{questId:MINE,objectiveId:'decide_the_stones'},'JOURNEY_QUEST_STATE_INVALID');
  const resolution=f.s.questResolution.records.find(x=>x.questId===MINE);
  assert.equal(f.s.journeyQuests.records[id].evidence[0].revision,resolution.objectives[0].revision);
  await decide(f,choice);
  chapter=journeyQuestView(f.s).find(x=>x.id===id);
  assert.equal(chapter.phase,'READY_TO_FILE');
  assert.equal(chapter.authoredStoryComplete,true);
  assert.deepEqual(f.s.journeyQuests.records[id].evidence.map(x=>x.objectiveId),['hear_gwang_dol','decide_the_stones']);
  assert.equal(f.s.journeyQuests.records[id].evidence[1].revision,f.s.questResolution.records.find(x=>x.questId===MINE).objectives[1].revision);
  assert.equal(f.s.questResolution.records.find(x=>x.questId===MINE).mineral.decision.route,choice);
  const counterfeit=clone(f.s);
  counterfeit.journeyQuests.records[id].evidence[1].revision=counterfeit.journeyQuests.records[id].evidence[0].revision;
  assert.throws(()=>assertState(counterfeit),/JOURNEY_QUEST_STATE_INVALID/);
  if(choice==='blackmarket'){
   assert.equal(m(f).phase,'plan-only');
   assert.equal(m(f).custodian,MINER);
   assert.equal(m(f).contact,null);
  }else{
   assert.equal(m(f).phase,'carrying');
   assert.equal(m(f).custodian,'player');
   const evidence=clone(f.s.journeyQuests.records[id].evidence);
   await recipient(f,choice);
   await f.go('QUEST_MINERAL_DELIVER');
   assert.deepEqual(f.s.journeyQuests.records[id].evidence,evidence);
  }
  const before=clone(f.s);
  await f.go('JOURNEY_QUEST_CLAIM',{questId:id});
  assert.equal(journeyQuestView(f.s).find(x=>x.id===id).phase,'FILED');
  assert.deepEqual(f.s.wallets,before.wallets);
  assert.deepEqual(f.s.sourceSystems.inventory,before.sourceSystems.inventory);
  assertState(f.s);
  assert.deepEqual(await replay(f.genesis,f.events),f.s);
  if(repo){
   assert.equal((await repo.verifyReplay()).stateHash,(await repo.read()).stateHash);
   for(const format of ['v1','v2']){
    const bundle=await repo.exportBundle('branch-main',{format});
    const imported=new CampaignRepository(new MemoryStorage());
    assert.equal((await imported.importBundle(bundle)).stateHash,(await repo.read()).stateHash);
   }
  }
 }
});

test('MIN-11 hearing from before chapter acceptance cannot be retroactively credited',async()=>{
 const f=await fixture();
 await prepare(f);
 await hear(f);
 await f.go('JOURNEY_QUESTS_ENABLE');
 await deny(f.s,'JOURNEY_QUEST_ACCEPT',{questId:'spirit-vein-divine-stone'},'JOURNEY_QUEST_ALREADY_PASSED');
});

import {npcCombatCandidates} from '../src/world/npc-combat.js';
test('MIN-08 recipient combat, hostility and death deny handover; existing sample survives',async()=>{const f=await fixture();await prepare(f);await hear(f);await decide(f,'alliance');await recipient(f,'alliance');await f.go('COMBAT_POWER_ENABLE');await f.go('NPC_COMBAT_ENABLE');await f.go('NPC_TACTICS_ENABLE');const contact=MINERAL_ROUTES.alliance.contact;const n=npcCombatCandidates(f.s).find(r=>r.name===contact);assert.ok(n);await f.go('NPC_COMBAT_BEGIN',{npcId:n.id,stakes:'hostile'});await deny(f.s,'QUEST_MINERAL_DELIVER',{},'NPC_COMBAT_FINISH_OR_RETREAT');await f.go('NPC_COMBAT_RETREAT');await present(f,contact,npcPositionAt(contact,0).homeArea);await deny(f.s,'QUEST_MINERAL_DELIVER',{},'QUEST_MINERAL_HOSTILITY');await f.go('CREATOR_NPC_VITALS',{npcId:n.id,hp:0,qi:0});await deny(f.s,'QUEST_MINERAL_DELIVER',{},'QUEST_MINERAL_CONTACT_REQUIRED');assert.equal(m(f).custodian,'player');await travel(f,'Spirit Vein Mine');await present(f,MINER,'Mining Shaft');await f.go('QUEST_MINERAL_RETURN');assert.equal(m(f).custodian,MINER);assert.deepEqual(await replay(f.genesis,f.events),f.s);});
test('MIN-09 two deterministic long-lived sample paths; no duplicate issue or delivery, bounded receipt',async()=>{async function run(){const f=await fixture();await prepare(f);await hear(f);await decide(f,'research');const before=canonical(f.s.questResolution);for(let i=0;i<120;i++){await wait(f,1+i%31);assert.equal(canonical(f.s.questResolution),before);assert.equal(m(f).custodian,'player');await deny(f.s,'QUEST_MINERAL_HEAR',{},'QUEST_MINERAL_ALREADY_HEARD');}await recipient(f,'research');await f.go('QUEST_MINERAL_DELIVER');const row=f.s.questResolution.records.find(r=>r.questId===MINE);const tampered=clone(f.s);tampered.questResolution.records.find(r=>r.questId===MINE).mineral.transfer.area='not a venue';assert.throws(()=>assertState(tampered),/QUEST_RESOLUTION_STATE_INVALID/);for(let i=0;i<40;i++){await wait(f,19);await deny(f.s,'QUEST_MINERAL_DELIVER',{},'QUEST_MINERAL_NO_CARGO');assert.equal(m(f).custodian,MINERAL_ROUTES.research.contact);assert.deepEqual(f.s.questResolution.records.find(r=>r.questId===MINE),row);}assert.deepEqual(await replay(f.genesis,f.events),f.s);return {commits:f.events.length,ticks:f.s.logicalTick,ledgerBytes:Buffer.byteLength(JSON.stringify(f.s.questResolution)),head:f.s.eventHeadHash};}const a=await run(),b=await run();assert.deepEqual(a,b);console.log(JSON.stringify({stressRuns:2,perRun:a}));});
