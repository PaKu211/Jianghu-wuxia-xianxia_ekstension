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
import {npcCombatCandidates} from '../src/world/npc-combat.js';
import {localScheduledNPCs,npcPositionAt} from '../src/world/npc-autonomy.js';
import {worldDirectorView,worldDirectorHints} from '../src/world/world-director.js';
import {composeNarratorContext} from '../src/world/context.js';
import {parseGMJSON} from '../src/ai/gm-orchestrator.js';
const FARM='Spirit Grain Blight',TOURN='Tournament Champion Road',EXAM='Jade Throne Imperial Exam',RUMOR='Alliance Conspiracy - The Whisper in the Tavern',TEA='The Tea That Remembers',PETAL='The Thirteenth Petal';
const seed='0123456789abcdef0123456789abcdef';
const cmd=(s,kind,payload={},extra={})=>({commandId:`beast_${s.revision}_${kind}`,actorId:'pc_001',origin:'manual-ui',campaignId:s.campaignId,branchId:s.branchId,expectedRevision:s.revision,kind,payload,...extra});
async function fixture({story='Awakening in Foreign Flesh',repo=null,seedValue=seed}={}){
 let s=repo?(await repo.create({campaignId:'beast-tide',seed:seedValue})).state:await initialState({campaignId:'beast-tide',seed:seedValue}),genesis=clone(s),events=[];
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
async function meetScheduled(f,name){for(let i=0;i<64;i++){const position=npcPositionAt(name,f.s.logicalTick,{seed:f.s.seed});assert.ok(position?.areaId);await move(f,position.areaId);const current=npcPositionAt(name,f.s.logicalTick,{seed:f.s.seed});if(current?.locationId===f.s.actors.pc_001.locationId&&current.areaId===f.s.actors.pc_001.areaId){await f.go('MEET_NPC',{name});return;}}throw Error('no scheduled NPC '+name);}
async function positionForSupervisedSession(f,name,ticks){for(let i=0;i<128;i++){const position=npcPositionAt(name,f.s.logicalTick,{seed:f.s.seed});assert.ok(position?.areaId);await move(f,position.areaId);const current=npcPositionAt(name,f.s.logicalTick,{seed:f.s.seed}),end=npcPositionAt(name,f.s.logicalTick+ticks,{seed:f.s.seed});if(current?.locationId===f.s.actors.pc_001.locationId&&current.areaId===f.s.actors.pc_001.areaId&&end?.locationId===current.locationId&&end.areaId===current.areaId)return;await wait(f,1);}throw Error('no continuous supervision window '+name);}
const context=(f,budgetTokens=2500)=>composeNarratorContext(f.s,{query:'I look around quietly',budgetTokens}).text;
import {beastTideView,BEAST_TIDE_QUEST as Q,BEAST_SITE as SITE,BEAST_WITNESS as WITNESS,BEAST_OUTPOST as OUTPOST,FIELD_HELP} from '../src/world/quest-field-event.js';
import {questResolutionView,PERMAFROST_QUEST,expeditionQuestView} from '../src/world/quest-resolution.js';
import {TRIGGER_QUEST_EXPEDITION_HASH,TRIGGER_QUEST_FIELD_HASH,TRIGGER_QUEST_FIELD_EVENTS} from '../src/world/trigger-quest-catalog.js';
import {RESOLUTION_EXPEDITION_HASH,RESOLUTION_FIELD_HASH,RESOLUTION_FIELD_EVENTS} from '../src/world/quest-resolution-catalog.js';
const ID='witness_the_wrongness',EVENT='nq_bt_rising';
const view=f=>beastTideView(f.s),res=f=>questResolutionView(f.s).find(r=>r.id===Q),receipt=f=>f.s.questResolution?.records.find(r=>r.questId===Q)?.fieldEvent;
const help=(f,choice='path')=>f.go('QUEST_FIELD_EVENT_HELP',{questId:Q,choice});
const attest=f=>f.go('QUEST_RESOLUTION_ATTEST',{questId:Q,objectiveId:ID});
const retract=f=>f.go('QUEST_RESOLUTION_RETRACT',{questId:Q,objectiveId:ID});
async function ready({repo=null,activate=true}={}){const f=await fixture({story:'Iron Body Acolyte',repo});for(const k of ['WORLD_EXPEDITION_ENABLE','NPC_NETWORK_ENABLE','TRIGGER_QUESTS_EXPAND','TRIGGER_QUESTS_EXPEDITIONS'])await f.go(k);if(activate)await f.go('TRIGGER_QUESTS_FIELD_EVENTS');await travel(f,SITE);return f;}
async function prepare(f){await accept(f,Q);await move(f,WITNESS);await survey(f);await move(f,OUTPOST);await survey(f);assert.equal(row(f,Q).status,'prepared');return f;}
async function fresh(repo=null){return prepare(await ready({repo}));}

import {canonicalProgressionView,INIT_EVENT,RISING_EVENT,WAVE_EVENT,TRIAL_WINDOW,trialDraw} from '../src/world/canonical-progression.js';
import {CANONICAL_PROGRESSION_CATALOG as C} from '../src/world/canonical-progression-catalog.js';
import {JOURNEY_QUESTS,journeyQuestView} from '../src/world/journey-quests.js';
import {BEAST_FIRST_HUNT_QUEST_ID,BEAST_FIRST_HUNT_TARGET_ID,BEAST_FIRST_HUNT_ARENA,BEAST_FIRST_HUNT_AREA,previewBeastFirstHunt} from '../src/world/beast-bond-first-hunt.js';
const prog=(f,id=INIT_EVENT)=>f.s.eventProgression?.records.find(r=>r.eventId===id),cv=f=>canonicalProgressionView(f.s),act=(f,kind,id=INIT_EVENT,extra={})=>f.go('CANON_PROGRESSION_'+kind,{eventId:id,...extra});
async function open({repo=null,withRoster=true,enableFirst=true,seedValue=seed,grantScroll=true}={}){const f=await fixture({story:'Iron Body Acolyte',repo,seedValue});for(const k of ['WORLD_EXPEDITION_ENABLE','NPC_NETWORK_ENABLE','TRIGGER_QUESTS_EXPAND','TRIGGER_QUESTS_EXPEDITIONS','TRIGGER_QUESTS_FIELD_EVENTS'])await f.go(k);if(enableFirst)await f.go('CANON_PROGRESSION_ENABLE');if(withRoster){for(const k of ['COMBAT_POWER_ENABLE','STUDIO_ENABLE','NPC_COMBAT_ENABLE','NPC_TACTICS_ENABLE','NPC_GROUP_ENABLE','NPC_PARTY_ENABLE'])await f.go(k);if(grantScroll)await f.go('CREATOR_ITEM',{itemId:C.scroll,operation:'add',quantity:1});for(const slot of Object.keys(f.s.sourceSystems.equipped))await f.go('SOURCE_UNEQUIP',{slot});}await travel(f,SITE);return f;}
async function start(f){await act(f,'ACCEPT');await meet(f,'Yeou-Bi',OUTPOST);await act(f,'TRIAL_START');await move(f,C.rookery);return f;}
async function until(f,target,other='decline'){for(let i=0;i<6&&prog(f).phase==='active';i++){if(cv(f).remaining<12)break;await act(f,'WANDER');if(cv(f).encounter===target)return true;if(cv(f).encounter==='attack'&&cv(f).remaining>=4)await act(f,'RESPOND',INIT_EVENT,{choice:'back-away'});if(cv(f).encounter==='approach'&&cv(f).remaining>=4)await act(f,'RESPOND',INIT_EVENT,{choice:other});if(cv(f).encounter)break;}return false;}
test('CANON-01 shared trigger offers independent initiation without changing Rising',async()=>{const f=await open({withRoster:false});assert.equal(prog(f).phase,'offered');assert.equal(prog(f).offered.sourceRevision,row(f,Q).offered.revision);assert.equal(row(f,Q).status,'offered');assert.equal(prog(f,WAVE_EVENT),undefined);await act(f,'DISMISS');assert.equal(prog(f).phase,'dismissed');await prepare(f);await help(f);await wait(f,1);assert.equal(prog(f,WAVE_EVENT).phase,'offered');assert.deepEqual(await replay(f.genesis,f.events),f.s);});
test('CANON-02 actual voluntary bond consumes scroll and adds persistent follower',async()=>{const f=await start(await open());assert.ok(await until(f,'approach'),'no approach seed');const id=prog(f).trial.attempts.at(-1).npcId;const hp=f.s.actors.pc_001.hp;await act(f,'RESPOND',INIT_EVENT,{choice:'bond'});assert.equal(prog(f).phase,'completed');assert.equal(f.s.sourceSystems.inventory[C.scroll]??0,0);assert.ok(f.s.npcCombat.roster.members[id]);assert.equal(f.s.actors.pc_001.hp,hp);await move(f,OUTPOST);assert.equal(f.s.actors[id].areaId,OUTPOST);await prepare(f);await help(f);await wait(f,1);assert.equal(prog(f,WAVE_EVENT).phase,'offered');assert.deepEqual(await replay(f.genesis,f.events),f.s);console.log(JSON.stringify({trial:prog(f),member:f.s.npcCombat.roster.members[id],head:f.s.eventHeadHash}));});
test('CANON-03 old field completion opt-in recovers independent offer and wave',async()=>{const f=await open({withRoster:false,enableFirst:false});await prepare(f);await help(f);const prior=clone(receipt(f));assert.equal(f.s.eventProgression,undefined);await f.go('CANON_PROGRESSION_ENABLE');await wait(f,1);assert.equal(prog(f).phase,'offered');assert.equal(prog(f,WAVE_EVENT).phase,'offered');assert.deepEqual(receipt(f),prior);await act(f,'ACCEPT',WAVE_EVENT);await meet(f,'Yeou-Bi',OUTPOST);await wait(f,12);await survey(f);assert.equal(prog(f,WAVE_EVENT).phase,'prepared');assert.equal(cv(f).rows.find(r=>r.eventId===WAVE_EVENT).mechanicallyCompleted,false);assert.ok(cv(f).lockedCount>=3);await act(f,'ATTEST',WAVE_EVENT,{outcome:'held-and-proof'});assert.equal(cv(f).rows.find(r=>r.eventId===WAVE_EVENT).mechanicallyCompleted,false);await act(f,'RETRACT',WAVE_EVENT);assert.deepEqual(await replay(f.genesis,f.events),f.s);});
test('CANON-04 timeout retains scroll and prevents completion',async()=>{const f=await start(await open());await wait(f,cv(f).remaining);assert.equal(prog(f).phase,'rejected');assert.equal(prog(f).terminal.reason,'timeout');assert.equal(f.s.sourceSystems.inventory[C.scroll],1);assert.equal(Object.keys(f.s.npcCombat.roster.members).length,0);assert.deepEqual(await replay(f.genesis,f.events),f.s);});
test('CANON-05 voluntary decline, withdrawal and story-only confirmation',async()=>{const f=await start(await open());assert.ok(await until(f,'approach'));await act(f,'RESPOND',INIT_EVENT,{choice:'decline'});await act(f,'WITHDRAW');assert.equal(prog(f).phase,'withdrawn');assert.equal(f.s.sourceSystems.inventory[C.scroll],1);await act(f,'ATTEST',INIT_EVENT,{outcome:'beast-accepted'});assert.equal(cv(f).rows.find(r=>r.eventId===INIT_EVENT).mechanicallyCompleted,false);await act(f,'RETRACT');assert.equal(prog(f).story,null);assert.deepEqual(await replay(f.genesis,f.events),f.s);});
test('CANON-06 no contact, missing roster, forged payload or GM authority',async()=>{const f=await open({withRoster:false});await act(f,'ACCEPT');await deny(f.s,'CANON_PROGRESSION_TRIAL_START',{eventId:INIT_EVENT});await meet(f,'Yeou-Bi',OUTPOST);await deny(f.s,'CANON_PROGRESSION_TRIAL_START',{eventId:INIT_EVENT});await deny(f.s,'CANON_PROGRESSION_ACCEPT',{eventId:WAVE_EVENT});await deny(f.s,'CANON_PROGRESSION_ATTEST',{eventId:INIT_EVENT,outcome:'beast-accepted',complete:true});await deny(f.s,'CANON_PROGRESSION_ATTEST',{eventId:INIT_EVENT,outcome:'beast-accepted'},undefined,{origin:'ai-gm'});});
test('CANON-07 Rising story-only does not unlock wave',async()=>{const f=await open({withRoster:false});await prepare(f);await attest(f);await wait(f,1);assert.equal(prog(f,WAVE_EVENT),undefined);await retract(f);await help(f);assert.equal(prog(f,WAVE_EVENT),undefined);await wait(f,1);assert.equal(prog(f,WAVE_EVENT).phase,'offered');});

const attackSeed='00000000000000000000000000000005';
test('CANON-08 defensive attack permits nonviolent endurance and retreat',async()=>{const f=await start(await open({seedValue:attackSeed}));assert.ok(await until(f,'attack'));const hp=f.s.actors.pc_001.hp,items=clone(f.s.sourceSystems.inventory);await act(f,'RESPOND',INIT_EVENT,{choice:'endure'});assert.equal(f.s.actors.pc_001.hp,hp-6);assert.deepEqual(f.s.sourceSystems.inventory,items);assert.equal(prog(f).phase,'active');await act(f,'WITHDRAW');assert.deepEqual(await replay(f.genesis,f.events),f.s);});
test('CANON-09 defeat cannot become successful bond after restore',async()=>{const f=await start(await open({seedValue:attackSeed}));assert.ok(await until(f,'attack'));await f.go('CREATOR_RESOURCE',{resource:'hp',operation:'set',amount:1});await act(f,'RESPOND',INIT_EVENT,{choice:'endure'});assert.equal(prog(f).terminal.reason,'defeat');assert.equal(f.s.actors.pc_001.alive,false);await f.go('CREATOR_RESTORE');assert.equal(prog(f).phase,'failed');assert.equal(f.s.sourceSystems.inventory[C.scroll],1);assert.deepEqual(await replay(f.genesis,f.events),f.s);});
test('CANON-10 player may change custom actor but cannot counterfeit natural consent',async()=>{const f=await start(await open());assert.ok(await until(f,'approach'));const id=prog(f).trial.attempts.at(-1).npcId;await f.go('CREATOR_NPC_PROFILE',{npcId:id,realmId:'Foundation Establishment',abilities:[]});await deny(f.s,'CANON_PROGRESSION_RESPOND',{eventId:INIT_EVENT,choice:'bond'},'CANON_PROGRESSION_BOND_UNAVAILABLE');await act(f,'RESPOND',INIT_EVENT,{choice:'decline'});await f.go('CREATOR_ITEM',{itemId:'Healing Qi Pill',operation:'add',quantity:2});assert.equal(f.s.sourceSystems.inventory['Healing Qi Pill'],2);await act(f,'WITHDRAW');assert.deepEqual(await replay(f.genesis,f.events),f.s);});
test('CANON-11 persistent companion can be dismissed, renamed and scroll edited after completion',async()=>{const f=await start(await open());assert.ok(await until(f,'approach'));const id=prog(f).trial.attempts.at(-1).npcId;await act(f,'RESPOND',INIT_EVENT,{choice:'bond'});await f.go('NPC_PARTY_DISMISS',{npcId:id});assert.equal(f.s.npcCombat.roster.members[id],undefined);await f.go('CREATOR_DEFINE_NPC',{npcId:id.slice(9),name:'Winter Feather',role:'Spirit Beast',description:'A companion remembered by the forest.'});await f.go('CREATOR_ITEM',{itemId:C.scroll,operation:'add',quantity:2});await f.go('CREATOR_ITEM',{itemId:C.scroll,operation:'remove',quantity:2});assert.equal(f.s.sourceSystems.inventory[C.scroll]??0,0);assert.equal(prog(f).phase,'completed');assert.deepEqual(await replay(f.genesis,f.events),f.s);});
test('CANON-12 nonviolent trial forfeits on Qi technique and missing kit, creator edits remain available',async()=>{for(const kind of ['MEDITATE','CREATOR_ITEM']){const f=await start(await open());await f.go(kind,kind==='CREATOR_ITEM'?{itemId:C.scroll,operation:'remove',quantity:1}:{});assert.equal(prog(f).phase,'failed');assert.equal(prog(f).terminal.reason,kind==='MEDITATE'?'violence':'kit');await f.go('CREATOR_RESTORE');assert.equal(prog(f).phase,'failed');assert.deepEqual(await replay(f.genesis,f.events),f.s);}});
test('CANON-13 save/reload V1/V2 active encounter and completed; fork decline independent',async()=>{const repo=new CampaignRepository(new MemoryStorage()),f=await start(await open({repo}));assert.ok(await until(f,'approach'));const base=clone(f.s);await repo.fork({fromRevision:f.s.revision,newBranchId:'branch-alt'});const alt=(await repo.read('branch-alt')).state;const result=await repo.dispatch(cmd(alt,'CANON_PROGRESSION_RESPOND',{eventId:INIT_EVENT,choice:'decline'}));assert.ok(result.ok,result.code);assert.equal(result.nextState.eventProgression.records[0].phase,'active');assert.deepEqual((await repo.read('branch-main')).state,base);for(const phase of ['active','completed']){if(phase==='completed')await act(f,'RESPOND',INIT_EVENT,{choice:'bond'});for(const format of ['v1','v2']){const target=new CampaignRepository(new MemoryStorage());await target.importBundle(await repo.exportBundle('branch-main',{format}));assert.deepEqual((await target.read('branch-main')).state,f.s);assert.equal((await target.verifyReplay()).stateHash,(await repo.read()).stateHash);}}});
test('CANON-14 malformed and rehashed forged consent rejected by semantic replay',async()=>{const f=await start(await open());assert.ok(await until(f,'approach'));const before=clone(f.s);await act(f,'RESPOND',INIT_EVENT,{choice:'bond'});for(const mut of [r=>r.trial.attempts[0].draw=99,r=>r.terminal.npcId='other',r=>r.terminal.scrollBefore=0,r=>r.offered.sourceRevision++,r=>r.phase='accepted']){const bad=clone(f.s);mut(bad.eventProgression.records[0]);assert.throws(()=>assertState(bad));}const forged=clone(f.s);forged.eventProgression.records[0].terminal.scrollBefore++;assertState(forged);const ev=clone(f.events.at(-1));delete ev.eventHash;ev.payload.changes=changes(before,forged).filter(p=>!['revision','eventHeadHash'].includes(p.path[0]));await assert.rejects(replay(before,[await sealEvent(ev)]),/SEMANTIC_REPLAY_DRIFT/);});
test('CANON-15 pause and peaceful mode suppress recovery offers; context and director preserve agency',async()=>{const f=await open({withRoster:false,enableFirst:false});await f.go('CANON_PROGRESSION_ENABLE');await f.go('TRIGGER_QUESTS_PAUSE',{paused:true});await wait(f,1);assert.equal(prog(f),undefined);await f.go('TRIGGER_QUESTS_PAUSE',{paused:false});await f.go('GAME_MODE_SELECT',{name:'☕ Lotus Hearth'});await wait(f,1);assert.equal(prog(f),undefined);await f.go('GAME_MODE_SELECT',{name:'⚖️ Jianghu Roads'});await wait(f,1);assert.equal(prog(f).phase,'offered');assert.ok(worldDirectorView(f.s,{focus:'story'}).leads.some(x=>x.id==='canonical-init-offer'&&!x.action));assert.match(context(f,8000),/JIANGHU_CANONICAL_PROGRESSION_DATA/);assert.ok(!context(f,8000).includes('The Alpha\'s Plea'));for(const v of [3,4])assert.throws(()=>parseGMJSON(JSON.stringify({version:v,action:{kind:'CANON_PROGRESSION_RESPOND',payload:{eventId:INIT_EVENT,choice:'bond'}}})));});
test('CANON-16 leave encounter and forest without claiming reward; duplicate enable rejected',async()=>{const f=await start(await open());assert.ok(await until(f,'approach'));await deny(f.s,'CANON_PROGRESSION_ENABLE',{});await move(f,OUTPOST);assert.equal(prog(f).phase,'withdrawn');assert.equal(f.s.sourceSystems.inventory[C.scroll],1);assert.deepEqual(await replay(f.genesis,f.events),f.s);});
test('CANON-17 Rising before initiation remains playable; no dependency on sect membership',async()=>{const f=await open();await prepare(f);await help(f);await wait(f,1);assert.equal(prog(f,WAVE_EVENT).phase,'offered');await start(f);assert.ok(await until(f,'approach'));await act(f,'RESPOND',INIT_EVENT,{choice:'bond'});assert.equal(prog(f).phase,'completed');assert.equal(prog(f,WAVE_EVENT).phase,'offered');assert.deepEqual(await replay(f.genesis,f.events),f.s);});

test('CANON-18 back away without harm, no invented bound actor; alternative independent draws',async()=>{const f=await start(await open({seedValue:attackSeed}));assert.ok(await until(f,'attack'));const hp=f.s.actors.pc_001.hp,id=prog(f).trial.attempts.at(-1).npcId;await act(f,'RESPOND',INIT_EVENT,{choice:'back-away'});assert.equal(f.s.actors.pc_001.hp,hp);assert.equal(f.s.actors[id],undefined);assert.equal(f.s.sourceSystems.inventory[C.scroll],1);assert.equal(prog(f).trial.attempts.at(-1).response.choice,'back-away');assert.deepEqual(await replay(f.genesis,f.events),f.s);});
test('CANON-19 preexisting or remote contact/survey cannot finish new preparation; snapshot proof validated',async()=>{const f=await open({withRoster:false});await prepare(f);await meet(f,'Yeou-Bi',OUTPOST);await help(f);await wait(f,1);await act(f,'ACCEPT',WAVE_EVENT);assert.equal(prog(f,WAVE_EVENT).briefing,null);await wait(f,16);await survey(f);assert.equal(prog(f,WAVE_EVENT).survey,null);await meet(f,'Yeou-Bi',OUTPOST);await move(f,C.rookery);await survey(f);assert.equal(prog(f,WAVE_EVENT).phase,'accepted');await move(f,OUTPOST);await wait(f,16);await survey(f);assert.equal(prog(f,WAVE_EVENT).phase,'prepared');const bad=clone(f.s);delete bad.worldExploration.surveys[JSON.stringify([SITE,OUTPOST])];assert.throws(()=>assertState(bad));assert.deepEqual(await replay(f.genesis,f.events),f.s);});

test('CANON-20 normal no-cheat path requests one real scroll, cannot repeat, binds companion',async()=>{const repo=new CampaignRepository(new MemoryStorage()),f=await open({grantScroll:false,repo});assert.equal(f.s.sourceSystems.inventory[C.scroll]??0,0);await act(f,'ACCEPT');await deny(f.s,'CANON_PROGRESSION_REQUEST_SCROLL',{eventId:INIT_EVENT});await meet(f,'Yeou-Bi',OUTPOST);const before=clone(f.s);await act(f,'REQUEST_SCROLL');assert.equal(f.s.logicalTick,before.logicalTick+1);assert.equal(f.s.sourceSystems.inventory[C.scroll],1);assert.equal(prog(f).scrollIssued.npc,'Yeou-Bi');assert.equal(prog(f).scrollIssued.quantity,1);assert.deepEqual(f.s.wallets,before.wallets);assert.deepEqual(f.s.creatorTools,before.creatorTools);for(const format of ['v1','v2']){const imported=new CampaignRepository(new MemoryStorage());await imported.importBundle(await repo.exportBundle('branch-main',{format}));assert.deepEqual((await imported.read()).state,f.s);assert.equal((await imported.verifyReplay()).stateHash,(await repo.read()).stateHash);}await deny(f.s,'CANON_PROGRESSION_REQUEST_SCROLL',{eventId:INIT_EVENT});await act(f,'TRIAL_START');await move(f,C.rookery);assert.ok(await until(f,'approach'));await act(f,'RESPOND',INIT_EVENT,{choice:'bond'});assert.equal(f.s.sourceSystems.inventory[C.scroll]??0,0);assert.equal(prog(f).phase,'completed');assert.ok(!f.events.some(e=>e.kind==='CREATOR_ITEM'));for(const format of ['v1','v2']){const imported=new CampaignRepository(new MemoryStorage());await imported.importBundle(await repo.exportBundle('branch-main',{format}));assert.deepEqual((await imported.read()).state,f.s);assert.equal((await imported.verifyReplay()).stateHash,(await repo.read()).stateHash);}await deny(f.s,'CANON_PROGRESSION_REQUEST_SCROLL',{eventId:INIT_EVENT});assert.deepEqual(await replay(f.genesis,f.events),f.s);console.log(JSON.stringify({noCheat:true,scrollIssued:prog(f).scrollIssued,terminal:prog(f).terminal,head:f.s.eventHeadHash}));});
test('CANON-21 scroll issue requires local contact, survives withdrawal, is not repeatable after edits',async()=>{const f=await open({grantScroll:false});await act(f,'ACCEPT');await meet(f,'Yeou-Bi',OUTPOST);await move(f,C.rookery);await deny(f.s,'CANON_PROGRESSION_REQUEST_SCROLL',{eventId:INIT_EVENT});await meet(f,'Yeou-Bi',OUTPOST);await act(f,'ATTEST',INIT_EVENT,{outcome:'beast-accepted'});await deny(f.s,'CANON_PROGRESSION_REQUEST_SCROLL',{eventId:INIT_EVENT});await act(f,'RETRACT');await act(f,'REQUEST_SCROLL');await f.go('CREATOR_ITEM',{itemId:C.scroll,operation:'remove',quantity:1});await deny(f.s,'CANON_PROGRESSION_REQUEST_SCROLL',{eventId:INIT_EVENT});await f.go('CREATOR_ITEM',{itemId:C.scroll,operation:'add',quantity:1});await act(f,'WITHDRAW');assert.equal(f.s.sourceSystems.inventory[C.scroll],1);const forged=clone(f.s);forged.eventProgression.records[0].scrollIssued.quantity=2;assert.throws(()=>assertState(forged));assert.deepEqual(await replay(f.genesis,f.events),f.s);});

test('JQ-28 the Beast Hall Initiation Journey preserves the source objective IDs',()=>{
  const source=JSON.parse(readFileSync(new URL('../worldpack/New World.json',import.meta.url),'utf8')).quests['Sect Initiation - Myeongryang Beast Hall'];
  const def=JOURNEY_QUESTS['beast-hall-initiation'];
  assert.ok(def);
  assert.deepEqual(def.sourceObjectiveIds,Object.keys(source.objectives));
  assert.ok(Object.isFrozen(def.sourceObjectiveIds));
  assert.deepEqual(def.objectives.map(objective=>objective.id),Object.keys(source.objectives));
});
test('JQ-29 the Beast Hall Initiation Journey consumes the voluntary approach and bond receipts',async()=>{
 const f=await open();await f.go('JOURNEY_QUESTS_ENABLE');await f.go('JOURNEY_QUEST_ACCEPT',{questId:'beast-hall-initiation'});
 await start(f);assert.ok(await until(f,'approach'));
 let chapter=f.s.journeyQuests.records['beast-hall-initiation'];
 assert.deepEqual(chapter.evidence.map(e=>[e.objectiveId,e.kind]),[['wander_the_forest','CANON_PROGRESSION_WANDER']]);
 const bond=prog(f).trial.attempts.at(-1);
 assert.equal(bond.result,'approach');await act(f,'RESPOND',INIT_EVENT,{choice:'bond'});
 chapter=f.s.journeyQuests.records['beast-hall-initiation'];
 assert.deepEqual(chapter.evidence.map(e=>[e.objectiveId,e.kind]),[['wander_the_forest','CANON_PROGRESSION_WANDER'],['meet_the_beast','CANON_PROGRESSION_RESPOND']]);
 assert.ok(chapter.evidence[0].revision<chapter.evidence[1].revision);
 assert.equal(chapter.completedRevision,f.s.revision);
 const forged=clone(f.s);forged.journeyQuests.records['beast-hall-initiation'].evidence[1].revision++;
 assert.throws(()=>assertState(forged),/JOURNEY_QUEST_STATE_INVALID/);
 const beforeClaim=clone(f.s);await f.go('JOURNEY_QUEST_CLAIM',{questId:'beast-hall-initiation'});
 assert.deepEqual(f.s.wallets,beforeClaim.wallets);assert.deepEqual(f.s.sourceSystems,beforeClaim.sourceSystems);
  assert.deepEqual(await replay(f.genesis,f.events),f.s);
 });
test('JQ-42 Beast Bond shared-Qi Journey maps only begin_qi_drills',()=>{
 const source=JSON.parse(readFileSync(new URL('../worldpack/New World.json',import.meta.url),'utf8'));
 const quest=source.quests['Beast Bond - Shared Qi'],def=JOURNEY_QUESTS['beast-bond-shared-qi'];
 assert.ok(def);
 assert.equal(def.sourceQuest,quest.name);
  assert.equal(def.scope,'preparation');
  assert.deepEqual(def.sourceObjectiveIds,['begin_qi_drills']);
  assert.deepEqual(Object.keys(quest.objectives),['begin_qi_drills','shape_combined_technique']);
  assert.ok(!def.objectives.some(objective=>objective.id==='shape_combined_technique'));
  assert.match(def.label,/combined technique remains unsupported/);
});
test('JQ-43 shared-Qi chapter cannot be accepted without an actual voluntary bond',async()=>{
 const f=await open();await f.go('JOURNEY_QUESTS_ENABLE');await travel(f,'Spirit Beast Sanctuary');
 await deny(f.s,'JOURNEY_QUEST_ACCEPT',{questId:'beast-bond-shared-qi'},'JOURNEY_QUEST_BEAST_BOND_REQUIRED');
});
test('JQ-44 shared-Qi drills require fresh supervised contact and three real companion sessions',async()=>{
 const repo=new CampaignRepository(new MemoryStorage()),f=await open({repo});
 await f.go('JOURNEY_QUESTS_ENABLE');await f.go('JOURNEY_QUEST_ACCEPT',{questId:'beast-hall-initiation'});
 await start(f);assert.ok(await until(f,'approach'),'no voluntary beast approach');
 const companionId=prog(f).trial.attempts.at(-1).npcId;await act(f,'RESPOND',INIT_EVENT,{choice:'bond'});
 assert.equal(prog(f).terminal.reason,'bonded');
 await travel(f,'Spirit Beast Sanctuary');
 assert.equal(f.s.actors[companionId].locationId,'Spirit Beast Sanctuary');
 assert.equal(f.s.actors[companionId].areaId,f.s.actors.pc_001.areaId);
 await meetScheduled(f,'Iron Bear Khen');
  await f.go('JOURNEY_QUEST_ACCEPT',{questId:'beast-bond-shared-qi'});
  await deny(f.s,'BEAST_BOND_QI_DRILL',{},'BEAST_BOND_QI_MENTOR_CONTACT_REQUIRED');
  await meetScheduled(f,'Stonefang');
  assert.deepEqual(f.s.journeyQuests.records['beast-bond-shared-qi'].evidence,[]);
  await deny(f.s,'BEAST_BOND_QI_DRILL',{},'BEAST_BOND_QI_MENTOR_CONTACT_REQUIRED');
  await meetScheduled(f,'Iron Bear Khen');
 const accepted=f.s.journeyQuests.records['beast-bond-shared-qi'];
  assert.equal(accepted.evidence[0].objectiveId,'meet_iron_bear_khen');
  assert.ok(accepted.evidence[0].revision>accepted.acceptedRevision);
  await f.go('NPC_PARTY_DISMISS',{npcId:companionId});
  await deny(f.s,'BEAST_BOND_QI_DRILL',{},'BEAST_BOND_QI_COMPANION_REQUIRED');
  await f.go('NPC_PARTY_RECRUIT',{npcId:companionId});
 const assets=clone(f.s),pc={hp:f.s.actors.pc_001.hp,qi:f.s.actors.pc_001.qi,realmId:f.s.actors.pc_001.realmId,cultivationProgress:f.s.actors.pc_001.cultivationProgress};
 for(let i=0;i<3;i++){
  await positionForSupervisedSession(f,'Iron Bear Khen',8);
  const beforeTick=f.s.logicalTick;
  assert.equal(npcPositionAt('Iron Bear Khen',beforeTick,{seed:f.s.seed}).areaId,f.s.actors.pc_001.areaId);
  assert.equal(f.s.actors[companionId].locationId,f.s.actors.pc_001.locationId);
  assert.equal(f.s.actors[companionId].areaId,f.s.actors.pc_001.areaId);
  await f.go('BEAST_BOND_QI_DRILL');
  assert.equal(f.s.logicalTick,beforeTick+8);
 }
 const chapter=f.s.journeyQuests.records['beast-bond-shared-qi'];
 assert.deepEqual(chapter.evidence.map(e=>[e.objectiveId,e.kind]),[
  ['meet_iron_bear_khen','MEET_NPC'],
  ['begin_qi_drills','BEAST_BOND_QI_DRILL'],
  ['begin_qi_drills','BEAST_BOND_QI_DRILL'],
  ['begin_qi_drills','BEAST_BOND_QI_DRILL']
 ]);
 assert.deepEqual(f.s.beastBondQiDrills.sessions.map(session=>session.synchronizationStep),[1,2,3]);
 assert.equal(chapter.completedRevision,f.s.revision);
 assert.equal(journeyQuestView(f.s).find(row=>row.id==='beast-bond-shared-qi').authoredStoryComplete,false);
 assert.deepEqual({hp:f.s.actors.pc_001.hp,qi:f.s.actors.pc_001.qi,realmId:f.s.actors.pc_001.realmId,cultivationProgress:f.s.actors.pc_001.cultivationProgress},pc);
 assert.deepEqual(f.s.wallets,assets.wallets);assert.deepEqual(f.s.sourceSystems,assets.sourceSystems);
 const beforeClaim=clone(f.s);await f.go('JOURNEY_QUEST_CLAIM',{questId:'beast-bond-shared-qi'});
 assert.deepEqual(f.s.wallets,beforeClaim.wallets);assert.deepEqual(f.s.sourceSystems,beforeClaim.sourceSystems);
 await deny(f.s,'BEAST_BOND_QI_DRILL',{},'BEAST_BOND_QI_ALREADY_COMPLETE');
  const forged=clone(f.s);forged.beastBondQiDrills.sessions[0].synchronizationStep=3;
  assert.throws(()=>assertState(forged),/BEAST_BOND_QI_STATE_INVALID/);
  const unsupported=clone(f.s);unsupported.journeyQuests.records['beast-bond-shared-qi'].evidence[1].objectiveId='shape_combined_technique';
  assert.throws(()=>assertState(unsupported),/STATE_INVALID/);
 assert.deepEqual(await replay(f.genesis,f.events),f.s);
 for(const format of ['v1','v2']){
  const restored=new CampaignRepository(new MemoryStorage());
  await restored.importBundle(await repo.exportBundle('branch-main',{format}));
  assert.deepEqual((await restored.read()).state,f.s);
  assert.equal((await restored.verifyReplay()).stateHash,(await repo.verifyReplay()).stateHash);
 }
});
test('JQ-45 First Hunt requires a canonical bond and credits only its tracked target defeated with that beast',async()=>{
 const repo=new CampaignRepository(new MemoryStorage()),f=await open({repo});
 await f.go('JOURNEY_QUESTS_ENABLE');
 await travel(f,'Spirit Beast Sanctuary');
 await deny(f.s,'JOURNEY_QUEST_ACCEPT',{questId:BEAST_FIRST_HUNT_QUEST_ID},'JOURNEY_QUEST_BEAST_BOND_REQUIRED');

 await travel(f,SITE);await f.go('JOURNEY_QUEST_ACCEPT',{questId:'beast-hall-initiation'});
 await start(f);assert.ok(await until(f,'approach'),'no voluntary beast approach');
 const companionId=prog(f).trial.attempts.at(-1).npcId;
 await act(f,'RESPOND',INIT_EVENT,{choice:'bond'});
 await travel(f,'Spirit Beast Sanctuary');await move(f,BEAST_FIRST_HUNT_AREA);
 assert.equal(f.s.actors[companionId].locationId,'Spirit Beast Sanctuary');
 assert.equal(f.s.actors[companionId].areaId,BEAST_FIRST_HUNT_AREA);
 await f.go('JOURNEY_QUEST_ACCEPT',{questId:BEAST_FIRST_HUNT_QUEST_ID});
 await deny(f.s,'BEAST_FIRST_HUNT_BEGIN',{},'BEAST_FIRST_HUNT_TRACK_REQUIRED');
 await deny(f.s,'BEAST_FIRST_HUNT_TRACK',{},'BEAST_FIRST_HUNT_PLAYER_REQUIRED',{origin:'ai-gm'});
 await f.go('BEAST_FIRST_HUNT_TRACK');

 const journey=f.s.journeyQuests.records[BEAST_FIRST_HUNT_QUEST_ID],
  hunt=f.s.npcCombat.beastFirstHunt;
 assert.deepEqual(journey.evidence.map(e=>[e.objectiveId,e.kind]),[['find_corrupted_beast','BEAST_FIRST_HUNT_TRACK']]);
 assert.equal(hunt.track.targetId,BEAST_FIRST_HUNT_TARGET_ID);
  assert.equal(hunt.track.areaId,BEAST_FIRST_HUNT_AREA);
  assert.equal(hunt.track.arenaId,BEAST_FIRST_HUNT_ARENA);
  assert.equal(npcCombatCandidates(f.s).some(n=>n.id===BEAST_FIRST_HUNT_TARGET_ID),false);
  await deny(f.s,'CREATOR_NPC_PROFILE',{npcId:BEAST_FIRST_HUNT_TARGET_ID,realmId:'Qi Condensation',abilities:[]},
   'BEAST_FIRST_HUNT_TARGET_IMMUTABLE');
  await deny(f.s,'CREATOR_NPC_VITALS',{npcId:BEAST_FIRST_HUNT_TARGET_ID,hp:1,qi:1},
   'BEAST_FIRST_HUNT_TARGET_IMMUTABLE');
  await deny(f.s,'NPC_PARTY_RECRUIT',{npcId:BEAST_FIRST_HUNT_TARGET_ID},
   'BEAST_FIRST_HUNT_TARGET_IMMUTABLE');

  // A real generic one-foe/one-companion encounter is not a First Hunt receipt.
 const ordinary=npcCombatCandidates(f.s).find(n=>n.id!==companionId&&n.id!==BEAST_FIRST_HUNT_TARGET_ID);
 if(ordinary){
  await f.go('NPC_GROUP_BEGIN',{npcId:ordinary.id,secondId:'none',thirdId:'none',companionId});
  await f.go('NPC_COMBAT_RETREAT');
  assert.deepEqual(f.s.journeyQuests.records[BEAST_FIRST_HUNT_QUEST_ID].evidence.map(e=>e.objectiveId),['find_corrupted_beast']);
 }
 await deny(f.s,'NPC_GROUP_BEGIN',{npcId:BEAST_FIRST_HUNT_TARGET_ID,secondId:'none',thirdId:'none',companionId},'NPC_GROUP_BEGIN_INVALID');

  await f.go('BEAST_FIRST_HUNT_BEGIN');
  await f.go('NPC_COMBAT_RETREAT');
  const firstAttempt=f.s.npcCombat.beastFirstHunt.attempts.at(-1);
  assert.equal(firstAttempt.terminal.outcome,'retreat');
  assert.equal(firstAttempt.trust,null);
  assert.deepEqual(f.s.journeyQuests.records[BEAST_FIRST_HUNT_QUEST_ID].evidence.map(e=>e.objectiveId),['find_corrupted_beast']);
  await f.go('BEAST_FIRST_HUNT_BEGIN');
  assert.deepEqual(f.s.npcCombat.party.encounter.enemyIds,[BEAST_FIRST_HUNT_TARGET_ID]);
 assert.equal(f.s.npcCombat.party.encounter.companionId,companionId);
 for(let rounds=0;f.s.npcCombat.active&&rounds<40;rounds++)
  await f.go('NPC_COMBAT_STRIKE',{targetId:BEAST_FIRST_HUNT_TARGET_ID});
 assert.equal(f.s.npcCombat.active,null,'hunt should reach a terminal result');
 const attempt=f.s.npcCombat.beastFirstHunt.attempts.at(-1);
 assert.equal(attempt.terminal.outcome,'kill');
 assert.ok(attempt.trust);
 assert.equal(attempt.trust.companionId,companionId);
 assert.equal(f.s.npcCombat.rewards[BEAST_FIRST_HUNT_TARGET_ID],undefined);
 assert.equal(f.s.npcCombat.lastOutcome.rewardCreated,false);
 const completed=f.s.journeyQuests.records[BEAST_FIRST_HUNT_QUEST_ID];
 assert.deepEqual(completed.evidence.map(e=>[e.objectiveId,e.kind]),[
  ['find_corrupted_beast','BEAST_FIRST_HUNT_TRACK'],
  ['defeat_it_as_a_pair','NPC_COMBAT_STRIKE']
 ]);
  assert.equal(completed.completedRevision,f.s.revision);
  const beforeClaim=clone(f.s);await f.go('JOURNEY_QUEST_CLAIM',{questId:BEAST_FIRST_HUNT_QUEST_ID});
  assert.deepEqual(f.s.wallets,beforeClaim.wallets);assert.deepEqual(f.s.sourceSystems,beforeClaim.sourceSystems);
  const capped=clone(f.s),cappedRow=capped.journeyQuests.records[BEAST_FIRST_HUNT_QUEST_ID];
  cappedRow.completedRevision=null;cappedRow.completedTick=null;cappedRow.claimedRevision=null;cappedRow.claimedTick=null;
  cappedRow.evidence.pop();
  capped.npcCombat.beastFirstHunt.attempts=Array.from({length:16},()=>clone(attempt));
  assert.throws(()=>previewBeastFirstHunt(capped,{kind:'BEAST_FIRST_HUNT_BEGIN',actorId:'pc_001',
   origin:'manual-ui',payload:{}}),/BEAST_FIRST_HUNT_ATTEMPT_LIMIT/);
  assert.deepEqual(await replay(f.genesis,f.events),f.s);

 for(const mutate of [
   x=>x.npcCombat.beastFirstHunt.track.targetId='encnpc_a_001',
   x=>x.npcCombat.beastFirstHunt.attempts.at(-1).trust.companionId='encnpc_c_unbonded',
   x=>x.npcCombat.beastFirstHunt.attempts=Array.from({length:17},()=>clone(attempt)),
   x=>x.npcCombat.rewards[BEAST_FIRST_HUNT_TARGET_ID]={},
   x=>x.journeyQuests.records[BEAST_FIRST_HUNT_QUEST_ID].evidence[1].outcome='yield'
 ]){
  const forged=clone(f.s);mutate(forged);assert.throws(()=>assertState(forged));
 }
 for(const format of ['v1','v2']){
  const restored=new CampaignRepository(new MemoryStorage());
  await restored.importBundle(await repo.exportBundle('branch-main',{format}));
  assert.deepEqual((await restored.read()).state,f.s);
 }
});
test('JQ-30 initiation Journey acceptance cannot credit an already started event',async()=>{
 const f=await start(await open());assert.ok(await until(f,'approach'));await f.go('JOURNEY_QUESTS_ENABLE');
 await deny(f.s,'JOURNEY_QUEST_ACCEPT',{questId:'beast-hall-initiation'},'JOURNEY_QUEST_ALREADY_PASSED');
});
test('JQ-31 dismissed or story-attested initiation cannot be accepted; active Journey rejects story substitution',async()=>{
 for(const outcome of ['dismissed','story']){
  const f=await open();
  if(outcome==='dismissed')await act(f,'DISMISS');
  else{await act(f,'ACCEPT');await act(f,'ATTEST',INIT_EVENT,{outcome:'beast-accepted'});}
  await f.go('JOURNEY_QUESTS_ENABLE');
  await deny(f.s,'JOURNEY_QUEST_ACCEPT',{questId:'beast-hall-initiation'},'JOURNEY_QUEST_ALREADY_PASSED');
 }
 const f=await open();await f.go('JOURNEY_QUESTS_ENABLE');await f.go('JOURNEY_QUEST_ACCEPT',{questId:'beast-hall-initiation'});
 await act(f,'ACCEPT');await deny(f.s,'CANON_PROGRESSION_ATTEST',{eventId:INIT_EVENT,outcome:'beast-accepted'});
});
