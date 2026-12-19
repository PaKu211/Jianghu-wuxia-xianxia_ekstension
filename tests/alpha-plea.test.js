import test from 'node:test';
import assert from 'node:assert/strict';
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
const prog=(f,id=INIT_EVENT)=>f.s.eventProgression?.records.find(r=>r.eventId===id),cv=f=>canonicalProgressionView(f.s),act=(f,kind,id=INIT_EVENT,extra={})=>f.go('CANON_PROGRESSION_'+kind,{eventId:id,...extra});
async function open({repo=null,withRoster=true,enableFirst=true,seedValue=seed,grantScroll=true}={}){const f=await fixture({story:'Iron Body Acolyte',repo,seedValue});for(const k of ['WORLD_EXPEDITION_ENABLE','NPC_NETWORK_ENABLE','TRIGGER_QUESTS_EXPAND','TRIGGER_QUESTS_EXPEDITIONS','TRIGGER_QUESTS_FIELD_EVENTS'])await f.go(k);if(enableFirst)await f.go('CANON_PROGRESSION_ENABLE');if(withRoster){for(const k of ['COMBAT_POWER_ENABLE','STUDIO_ENABLE','NPC_COMBAT_ENABLE','NPC_TACTICS_ENABLE','NPC_GROUP_ENABLE','NPC_PARTY_ENABLE'])await f.go(k);if(grantScroll)await f.go('CREATOR_ITEM',{itemId:C.scroll,operation:'add',quantity:1});for(const slot of Object.keys(f.s.sourceSystems.equipped))await f.go('SOURCE_UNEQUIP',{slot});}await travel(f,SITE);return f;}
async function start(f){await act(f,'ACCEPT');await meet(f,'Yeou-Bi',OUTPOST);await act(f,'TRIAL_START');await move(f,C.rookery);return f;}
async function until(f,target,other='decline'){for(let i=0;i<6&&prog(f).phase==='active';i++){if(cv(f).remaining<12)break;await act(f,'WANDER');if(cv(f).encounter===target)return true;if(cv(f).encounter==='attack'&&cv(f).remaining>=4)await act(f,'RESPOND',INIT_EVENT,{choice:'back-away'});if(cv(f).encounter==='approach'&&cv(f).remaining>=4)await act(f,'RESPOND',INIT_EVENT,{choice:other});if(cv(f).encounter)break;}return false;}
import {firstWaveView,applyFirstWave,advanceFirstWave,wavePressure,WAVE_WINDOW,ROUND_WINDOW,DEN_EVENT,WAVE_EXIT,INITIAL_INTEGRITY} from '../src/world/first-wave.js';
const fw=f=>firstWaveView(f.s),run=f=>f.s.firstWave.run,den=f=>cv(f).rows.find(r=>r.eventId===DEN_EVENT),defend=(f,choice)=>f.go('FIRST_WAVE_DEFEND',{choice});
async function waveReady(options={}){const f=await open({withRoster:false,...options});await prepare(f);await help(f);await wait(f,1);await act(f,'ACCEPT',WAVE_EVENT);await meet(f,'Yeou-Bi',OUTPOST);await wait(f,16);await survey(f);assert.equal(prog(f,WAVE_EVENT).phase,'prepared');return f;}
async function present(f){for(let i=0;i<64;i++){if(localScheduledNPCs(f.s,{limit:32}).some(n=>C.contacts.includes(n.name)))return;await wait(f,1);}throw Error('no local Hall NPC');}
async function begin(f){await f.go('FIRST_WAVE_ENABLE');await present(f);await f.go('FIRST_WAVE_START');assert.equal(fw(f).phase,'defending');return f;}
async function hold(f,choices=['redirect','redirect','redirect']){for(const c of choices)await defend(f,c);if(fw(f).phase==='evacuate')await f.go('FIRST_WAVE_EVACUATE');assert.equal(fw(f).phase,'held');return f;}
async function report(f){await move(f,WAVE_EXIT);assert.equal(fw(f).phase,'proof-ready');await f.go('FIRST_WAVE_REPORT');assert.equal(fw(f).phase,'completed');return f;}
async function success(f){await hold(f);await report(f);await wait(f,1);assert.equal(den(f).phase,'unlocked');return f;}
const inv=f=>({wallets:clone(f.s.wallets),inventories:clone(f.s.inventories),items:clone(f.s.sourceSystems.inventory)});
function noUnlock(f){assert.equal(den(f),undefined);assert.equal(f.s.firstWave?.denOffer??null,null);assert.equal(f.s.firstWave?.run?.witness??null,null);assert.equal(cv(f).rows.find(r=>r.eventId===WAVE_EVENT)?.mechanicallyCompleted,false);}
async function reload(repo,f){for(const format of ['v1','v2']){const restored=new CampaignRepository(new MemoryStorage());const bundle=await repo.exportBundle('branch-main',{format});await restored.importBundle(bundle);assert.deepEqual((await restored.read()).state,f.s);assert.equal((await restored.verifyReplay()).stateHash,(await repo.read()).stateHash);}}

import {corruptedDenView,DEN_WINDOW,ALPHA_EVENT,applyDen,advanceDen} from '../src/world/corrupted-den.js';
import {readFileSync} from 'node:fs';
const dv=f=>corruptedDenView(f.s),dr=f=>f.s.corruptedDen.run,alpha=f=>cv(f).rows.find(x=>x.eventId===ALPHA_EVENT);
const investigate=(f,approach='careful')=>f.go('DEN_INVESTIGATE',{approach});
const index=JSON.parse(readFileSync(new URL('../worldpack/context-index.json',import.meta.url),'utf8'));
const known=(f,n,{visible=true}={})=>{const v=dv(f);assert.equal(!!v,visible);assert.equal(v?.evidence.length??0,n);for(const profile of ['balanced','ultra']){const t=composeNarratorContext(f.s,{profile,query:'I explore Spirit Beast Forest',budgetTokens:1400,index}).text;for(const [i,marker] of ['Trees twist into impossible shapes','Distorted roots, water and consumed vegetation','At the corrupted spirit vein'].entries())assert.equal(t.includes(marker),n>i,`${profile} ${i} ${t}`);if(!visible)assert.ok(!t.includes('Corrupted Den'));if(!alpha(f))assert.ok(!t.includes("The Alpha's Plea"));}const j=JSON.stringify(cv(f));for(const [i,marker] of ['twisted-growth','living-pathways','vein-source'].entries())assert.equal(j.includes(marker),n>i);};
async function unlocked(options={}){const f=await begin(await waveReady(options));await success(f);return f;}
async function active(f){await f.go('DEN_ENABLE');await f.go('DEN_ACCEPT');await f.go('DEN_START');await f.go('MOVE_AREA',{toArea:OUTPOST});assert.equal(dv(f).phase,'investigate');return f;}
async function finish(f,choices=['careful','careful','careful']){for(const a of choices)await investigate(f,a);assert.equal(dv(f).phase,'return');await f.go('MOVE_AREA',{toArea:WAVE_EXIT});await f.go('DEN_REPORT');assert.equal(dv(f).phase,'completed');return f;}
const noAlpha=f=>{assert.equal(alpha(f),undefined);assert.equal(f.s.corruptedDen?.alphaOffer??null,null);assert.equal(f.s.corruptedDen?.run?.receipt??null,null);};

import {alphaPleaView,alphaDraw,ALPHA_WINDOW,CLEANSING_EVENT,applyAlpha,advanceAlpha} from '../src/world/alpha-plea.js';
const av=f=>alphaPleaView(f.s),ar=f=>f.s.alphaPlea.encounter;
const markers=['Through qi resonance, the Core Formation alpha says','The Hall objects: destroying the vein'];
const noCleansing=f=>{assert.equal(f.s.alphaPlea?.cleansingOffer??null,null);assert.ok(!cv(f).rows.some(x=>x.eventId===CLEANSING_EVENT));assert.ok(!worldDirectorView(f.s,{focus:'story'}).leads.some(x=>x.id==='alpha-next'));};
function knownAlpha(f,n,visible=true){const v=av(f);assert.equal(!!v,visible);assert.equal(v?.communications.length??0,n);const j=JSON.stringify(cv(f));for(const [i,m] of markers.entries())assert.equal(j.includes(m),n>i);for(const profile of ['balanced','lean','ultra']){const ctx=composeNarratorContext(f.s,{profile,query:'what happened? I look around Spirit Beast Forest',budgetTokens:1400,index}).text;for(const [i,m] of markers.entries())assert.equal(ctx.includes(m),n>i,profile+' '+i+' '+ctx);if(!visible)assert.ok(!ctx.includes("The Alpha's Plea"));if(!v?.cleansingUnlocked)assert.ok(!ctx.includes('The Cleansing'));}}
let basePromise;
async function cachedBase(){if(!basePromise)basePromise=(async()=>{const repo=new CampaignRepository(new MemoryStorage()),f=await active(await unlocked({repo}));await finish(f);await wait(f,1);return {s:clone(f.s),bundle:await repo.exportBundle('branch-main',{format:'v2'})};})();return basePromise;}
function fromState(s){let state=clone(s),genesis=clone(s),events=[];return {get s(){return state},get genesis(){return genesis},get events(){return events},async go(k,p={},extra={}){const r=await apply(state,cmd(state,k,p,extra));assert.ok(r.ok,k+': '+r.code);state=r.nextState;events.push(...r.events);return r;}};}
async function base(){return fromState((await cachedBase()).s);}
async function startAlpha(f,refuseDraw=false){for(const k of ['ALPHA_ENABLE','ALPHA_ACCEPT'])await f.go(k);await move(f,OUTPOST);for(let i=0;i<100;i++){const draw=alphaDraw(f.s,{revision:f.s.revision+1,tick:f.s.logicalTick});if((draw>=90)===refuseDraw)break;await wait(f,1);}await f.go('ALPHA_START');assert.equal(av(f).phase,'approach');return f;}
async function truce(f){await f.go('ALPHA_TRUCE',{stance:'respectful'});assert.equal(av(f).phase,'hear-alpha');return f;}
async function hearHall(f){await f.go('ALPHA_HEAR');assert.equal(av(f).phase,'hear-hall');await present(f);const npc=localScheduledNPCs(f.s,{limit:32}).find(n=>C.contacts.includes(n.name)).name;await f.go('ALPHA_HEAR_HALL',{npc});assert.equal(av(f).phase,'choose-plan');return f;}
async function chooseReady(f){return hearHall(await truce(await startAlpha(f)));}
async function verify(f){assert.deepEqual(await replay(f.genesis,f.events),f.s);}
async function complete(f,plan='heal'){await f.go('ALPHA_PLAN',{plan});assert.equal(av(f).phase,'completed');noCleansing(f);await wait(f,1);assert.equal(f.s.alphaPlea.cleansingOffer.eventId,CLEANSING_EVENT);assert.equal(f.s.alphaPlea.cleansingOffer.plan,plan);return f;}
test('ALPHA-01 voluntary encounter, real camp, two communications, heal choice, later canonical lead',async()=>{const f=await base(),old=clone(f.s.corruptedDen),assets=inv(f),actors=clone(f.s.actors);knownAlpha(f,0);assert.equal(f.s.eventProgression.records.find(r=>r.eventId===INIT_EVENT).phase,'offered');await startAlpha(f);knownAlpha(f,0);await deny(f.s,'ALPHA_HEAR',{},'ALPHA_COMMUNICATION_UNAVAILABLE');await truce(f);knownAlpha(f,0);await f.go('ALPHA_HEAR');knownAlpha(f,1);await deny(f.s,'ALPHA_PLAN',{plan:'heal'},'ALPHA_PLAN_UNAVAILABLE');await present(f);await f.go('ALPHA_HEAR_HALL',{npc:localScheduledNPCs(f.s,{limit:32}).find(n=>C.contacts.includes(n.name)).name});knownAlpha(f,2);await complete(f);assert.equal(ar(f).receipt.alphaResponse,'conditional-cooperation');assert.equal(ar(f).receipt.sourceRevision,old.alphaOffer.revision);assert.deepEqual(ar(f).receipt.objectives,['hear_the_alpha','choose_a_plan']);assert.deepEqual(ar(f).receipt.communicationRevisions,ar(f).speech.map(x=>x.revision));assert.deepEqual(f.s.corruptedDen,old);assert.deepEqual(inv(f),assets);assert.deepEqual(Object.keys(f.s.actors),Object.keys(actors));assert.ok(!cv(f).rows.find(x=>x.eventId===CLEANSING_EVENT).mechanicallyCompleted);await verify(f);console.log('ALPHA_HEAL '+JSON.stringify({encounter:ar(f),offer:f.s.alphaPlea.cleansingOffer,head:f.s.eventHeadHash}));});
test('ALPHA-02 destroy is a valid explicit alternative; Alpha objects, no automatic alliance or reward',async()=>{const f=await chooseReady(await base()),assets=inv(f);await complete(f,'destroy');assert.equal(ar(f).receipt.alphaResponse,'objects-no-alliance');assert.deepEqual(inv(f),assets);await verify(f);});
test('ALPHA-03 decline, ignore and story-only outcome with retraction cannot unlock',async()=>{const f=await base();await deny(f.s,'ALPHA_START',{},'ALPHA_NOT_ENABLED');await f.go('ALPHA_ENABLE');await wait(f,2);assert.equal(av(f).phase,'offered');await f.go('ALPHA_DISMISS');await f.go('ALPHA_ATTEST');assert.equal(av(f).storyOnly,true);knownAlpha(f,0);await wait(f,1);noCleansing(f);await f.go('ALPHA_RETRACT');assert.equal(av(f).storyOnly,false);await deny(f.s,'ALPHA_START',{},'ALPHA_START_UNAVAILABLE');await verify(f);});
test('ALPHA-04 demanding truce independently refused, no communication or completion',async()=>{const f=await startAlpha(await base());await f.go('ALPHA_TRUCE',{stance:'demanding'});assert.equal(av(f).reason,'alpha-refused');assert.equal(av(f).truce,'refused');knownAlpha(f,0);await wait(f,1);noCleansing(f);await verify(f);});
test('ALPHA-05 even respectful approach can be refused by deterministic Alpha agency',async()=>{const f=await startAlpha(await base(),true);await f.go('ALPHA_TRUCE',{stance:'respectful'});assert.equal(av(f).reason,'alpha-refused');assert.ok(ar(f).truce.draw>=90);noCleansing(f);await verify(f);});
test('ALPHA-06 explicit refusal after hearing both retains evidence, no completion',async()=>{const f=await chooseReady(await base());await f.go('ALPHA_REFUSE');assert.equal(av(f).reason,'player-refused');knownAlpha(f,2);await wait(f,1);noCleansing(f);await deny(f.s,'ALPHA_PLAN',{plan:'heal'},'ALPHA_NOT_ACTIVE');await verify(f);});
test('ALPHA-07 defer, wait, explicit resume and commit; no unlock while deferred',async()=>{const f=await chooseReady(await base());await f.go('ALPHA_DEFER');assert.equal(av(f).phase,'deferred');await wait(f,1);noCleansing(f);await deny(f.s,'ALPHA_PLAN',{plan:'heal'},'ALPHA_PLAN_UNAVAILABLE');await f.go('ALPHA_RESUME');await complete(f);assert.equal(ar(f).deferrals.length,2);await verify(f);});
test('ALPHA-08 defer beyond deadline, no reward or unlock even after Creator restore',async()=>{const f=await chooseReady(await base()),assets=inv(f);await f.go('ALPHA_DEFER');await wait(f,av(f).remaining);assert.equal(av(f).reason,'deadline');await f.go('CREATOR_RESTORE');await wait(f,1);noCleansing(f);knownAlpha(f,2);assert.deepEqual(inv(f),assets);await verify(f);});
test('ALPHA-09 actual departure and explicit truce breach both terminate with partial evidence',async()=>{for(const mode of ['depart','break']){const f=await truce(await startAlpha(await base()));await f.go('ALPHA_HEAR');if(mode==='depart')await move(f,WAVE_EXIT);else await f.go('ALPHA_BREAK_TRUCE');assert.equal(av(f).phase,'broken');assert.equal(av(f).reason,mode==='depart'?'left-camp':'hostility');knownAlpha(f,1);await wait(f,1);noCleansing(f);await verify(f);}});
test('ALPHA-10 exact deadline plan may complete; death during settlement cannot produce proof',async()=>{const f=await chooseReady(await base());await wait(f,av(f).remaining-1);const before=clone(f.s),draft=clone(f.s),c=cmd(f.s,'ALPHA_PLAN',{plan:'heal'});applyAlpha(draft,c);assert.equal(draft.alphaPlea.encounter.receipt,null);draft.actors.pc_001.hp=0;draft.actors.pc_001.alive=false;advanceAlpha(before,draft,c);assert.equal(draft.alphaPlea.encounter.terminal.reason,'defeat');assert.equal(draft.alphaPlea.encounter.receipt,null);assertState({...draft,revision:draft.revision+1});await f.go('ALPHA_PLAN',{plan:'heal'});assert.equal(ar(f).receipt.tick,ar(f).deadline);noCleansing(f);await wait(f,1);assert.ok(av(f).cleansingUnlocked);await verify(f);});
test('ALPHA-11 manual-only actions, no extra payload, genuine Hall contact and no receipt by Creator',async()=>{const f=await truce(await startAlpha(await base()));await deny(f.s,'ALPHA_HEAR',{text:'forged'},'ALPHA_PAYLOAD_INVALID');await deny(f.s,'ALPHA_HEAR',{},'GM_SCHEMA_FORBIDDEN',{origin:'gm-reviewed',gmSchema:4});await deny(f.s,'ALPHA_HEAR',{},'ALPHA_PLAYER_REQUIRED',{origin:'system'});await f.go('CREATOR_ITEM',{itemId:'Healing Qi Pill',operation:'add',quantity:1});await f.go('CREATOR_RESOURCE',{resource:'hp',operation:'set',amount:100});knownAlpha(f,0);await f.go('ALPHA_HEAR');await deny(f.s,'ALPHA_HEAR_HALL',{npc:'Invented alpha'},'ALPHA_HALL_UNAVAILABLE');await deny(f.s,'ALPHA_PLAN',{plan:'heal'},'ALPHA_PLAN_UNAVAILABLE');for(const v of [3,4])assert.throws(()=>parseGMJSON(JSON.stringify({version:v,action:{kind:'ALPHA_PLAN',payload:{plan:'heal'}}})));noCleansing(f);await verify(f);});
test('ALPHA-12 forged speech order, forged plan source and rehashed semantic edit rejected',async()=>{const f=await chooseReady(await base());const before=clone(f.s);await f.go('ALPHA_PLAN',{plan:'heal'});for(const edit of [e=>e.speech.reverse(),e=>e.truce.draw=100,e=>e.receipt.sourceRevision=1,e=>e.receipt.communicationRevisions=[],e=>e.receipt.alphaResponse='allied']){const forged=clone(f.s);edit(forged.alphaPlea.encounter);assert.throws(()=>assertState(forged));}const forged=clone(f.s);forged.alphaPlea.encounter.receipt.hpAtCommit++;assertState(forged);const ev=clone(f.events.at(-1));delete ev.eventHash;ev.payload.changes=changes(before,forged).filter(p=>!['revision','eventHeadHash'].includes(p.path[0]));await assert.rejects(replay(before,[await sealEvent(ev)]),/SEMANTIC_REPLAY_DRIFT/);});
test('ALPHA-13 stale narrator history ignored before speech, only current branch communication',async()=>{const f=await truce(await startAlpha(await base())),old=clone(f.s);await hearHall(f);const event=f.events.at(-1),fake={...event,sequence:old.revision,branchId:old.branchId,payload:{...event.payload,summary:av(f).communications[1].text}};for(const profile of ['balanced','lean','ultra']){const t=composeNarratorContext(old,{query:'remember earlier events',profile,budgetTokens:1400,includeAmbient:true,lastEvent:fake,memories:[{kind:'ALPHA_HEAR_HALL',revision:old.revision-1,branchId:old.branchId,summary:av(f).communications[1].text}],index}).text;for(const m of markers)assert.ok(!t.includes(m));}knownAlpha(f,2);});
test('ALPHA-14 save V1/V2 and branch isolation, parent chooses while fork refuses',async()=>{const repo=new CampaignRepository(new MemoryStorage());await repo.importBundle((await cachedBase()).bundle);let state=(await repo.read()).state;const f={get s(){return state},async go(k,p={}){const r=await repo.dispatch(cmd(state,k,p));assert.ok(r.ok,k+': '+r.code);state=r.nextState;}};await truce(await startAlpha(f));await f.go('ALPHA_HEAR');await reload(repo,f);await repo.fork({fromRevision:f.s.revision,newBranchId:'branch-alpha-alt'});let b=(await repo.read('branch-alpha-alt')).state;const out=await repo.dispatch(cmd(b,'ALPHA_REFUSE'));assert.ok(out.ok,out.code);b=out.nextState;await present(f);await f.go('ALPHA_HEAR_HALL',{npc:localScheduledNPCs(f.s,{limit:32}).find(n=>C.contacts.includes(n.name)).name});await f.go('ALPHA_DEFER');await reload(repo,f);await f.go('ALPHA_RESUME');await complete(f);await reload(repo,f);knownAlpha({s:b},1);noCleansing({s:b});assert.equal(b.alphaPlea.encounter.terminal.reason,'player-refused');assert.equal((await repo.verifyReplay('branch-alpha-alt')).stateHash,(await repo.read('branch-alpha-alt')).stateHash);});
test('ALPHA-15 Den failed or story-only First Wave cannot offer or enable Alpha',async()=>{for(const mode of ['failed-den','story-wave']){let f;if(mode==='failed-den'){f=await active(await unlocked());await investigate(f);await f.go('DEN_WITHDRAW');}else{f=await waveReady();await act(f,'ATTEST',WAVE_EVENT,{outcome:'held-and-proof'});await f.go('FIRST_WAVE_ENABLE');}await wait(f,1);knownAlpha(f,0,false);await deny(f.s,'ALPHA_ENABLE',{},'ALPHA_ENABLE_UNAVAILABLE');noCleansing(f);assert.ok(!cv(f).rows.some(x=>x.eventId===ALPHA_EVENT));await verify(f);}});
test('ALPHA-16 verified plan only opens later eligible trigger, paused/quiet/Creator action excluded',async()=>{const f=await chooseReady(await base());await f.go('ALPHA_PLAN',{plan:'destroy'});noCleansing(f);await f.go('CREATOR_RESTORE');noCleansing(f);await f.go('TRIGGER_QUESTS_PAUSE',{paused:true});await wait(f,1);noCleansing(f);await f.go('TRIGGER_QUESTS_PAUSE',{paused:false});await f.go('GAME_MODE_SELECT',{name:'☕ Lotus Hearth'});await wait(f,1);noCleansing(f);await f.go('GAME_MODE_SELECT',{name:'⚖️ Jianghu Roads'});await wait(f,1);assert.ok(av(f).cleansingUnlocked);await verify(f);});
test('ALPHA-17 refuse before truce, story-only confirmation cannot create encounter evidence',async()=>{const f=await base();await f.go('ALPHA_ENABLE');await f.go('ALPHA_ACCEPT');await f.go('ALPHA_ATTEST');await move(f,OUTPOST);await deny(f.s,'ALPHA_START',{},'ALPHA_START_UNAVAILABLE');await f.go('ALPHA_RETRACT');await f.go('ALPHA_START');await f.go('ALPHA_REFUSE');assert.equal(av(f).reason,'player-refused');knownAlpha(f,0);noCleansing(f);await verify(f);});
import {npcCombatCandidates} from '../src/world/npc-combat.js';
test('ALPHA-18 actual committed combat breaks truce without a negotiation reward or unlock',async()=>{const f=await base();for(const k of ['COMBAT_POWER_ENABLE','NPC_COMBAT_ENABLE'])await f.go(k);await truce(await startAlpha(f));await f.go('ALPHA_HEAR');await present(f);const candidate=npcCombatCandidates(f.s).find(n=>C.contacts.includes(n.name));assert.ok(candidate);const assets=inv(f);await f.go('NPC_COMBAT_BEGIN',{npcId:candidate.id,stakes:'duel'});assert.equal(av(f).reason,'hostility');assert.equal(av(f).truceActive,false);assert.ok(f.s.npcCombat.active);await f.go('NPC_COMBAT_RETREAT');await wait(f,1);noCleansing(f);assert.deepEqual(inv(f),assets);await verify(f);});
import {JOURNEY_QUESTS,journeyQuestView} from '../src/world/journey-quests.js';
const alphaJourney=f=>journeyQuestView(f.s).find(row=>row.id==='beast-tide-alpha-plea');
test('JQ-25 the Alpha’s Plea Journey preserves the source communication and plan objectives',async()=>{
  const source=JSON.parse(readFileSync(new URL('../worldpack/New World.json',import.meta.url),'utf8')).quests["Beast Tide - The Alpha's Plea"];
  const def=JOURNEY_QUESTS['beast-tide-alpha-plea'];
  assert.ok(def);
  assert.deepEqual(def.sourceObjectiveIds,Object.keys(source.objectives));
  assert.ok(Object.isFrozen(def.sourceObjectiveIds));
  assert.deepEqual(def.objectives.map(objective=>objective.id),Object.keys(source.objectives));
 for(const plan of ['heal','destroy']){
  const f=await base();await f.go('JOURNEY_QUESTS_ENABLE');await f.go('JOURNEY_QUEST_ACCEPT',{questId:def.id});
  await truce(await startAlpha(f));await f.go('ALPHA_HEAR');
  assert.equal(alphaJourney(f).phase,'ACTIVE');assert.deepEqual(alphaJourney(f).objectives.map(row=>row.completed),[1,0]);
  await present(f);await f.go('ALPHA_HEAR_HALL',{npc:localScheduledNPCs(f.s,{limit:32}).find(n=>C.contacts.includes(n.name)).name});
  await f.go('ALPHA_PLAN',{plan});
  assert.equal(alphaJourney(f).phase,'READY_TO_FILE');
  const evidence=f.s.journeyQuests.records[def.id].evidence,receipt=ar(f).receipt;
  assert.deepEqual(evidence.map(row=>row.kind),['ALPHA_HEAR','ALPHA_PLAN']);
  assert.equal(evidence[0].revision,receipt.communicationRevisions[0]);assert.equal(evidence[1].revision,receipt.revision);
  assert.equal(receipt.plan,plan);
  if(plan==='heal')for(const edit of [state=>state.journeyQuests.records[def.id].evidence[0].revision++,
   state=>state.alphaPlea.encounter.receipt.objectives.reverse()]){const forged=clone(f.s);edit(forged);assert.throws(()=>assertState(forged));}
  const before=inv(f);await f.go('JOURNEY_QUEST_CLAIM',{questId:def.id});assert.deepEqual(inv(f),before);
  assert.equal(alphaJourney(f).phase,'FILED');await verify(f);
 }
});
test('JQ-26 completed, dismissed, or story-only Alpha outcomes cannot be credited retroactively',async()=>{
 const completed=await chooseReady(await base());await complete(completed);await completed.go('JOURNEY_QUESTS_ENABLE');
 await deny(completed.s,'JOURNEY_QUEST_ACCEPT',{questId:'beast-tide-alpha-plea'},'JOURNEY_QUEST_ALREADY_PASSED');
 const dismissed=await base();await dismissed.go('ALPHA_ENABLE');await dismissed.go('ALPHA_DISMISS');
 await dismissed.go('JOURNEY_QUESTS_ENABLE');await deny(dismissed.s,'JOURNEY_QUEST_ACCEPT',{questId:'beast-tide-alpha-plea'},'JOURNEY_QUEST_ALREADY_PASSED');
 const story=await base();await story.go('ALPHA_ENABLE');await story.go('ALPHA_DISMISS');await story.go('ALPHA_ATTEST');
 await story.go('JOURNEY_QUESTS_ENABLE');await deny(story.s,'JOURNEY_QUEST_ACCEPT',{questId:'beast-tide-alpha-plea'},'JOURNEY_QUEST_ALREADY_PASSED');
});
test('JQ-27 active Alpha Journey cannot be replaced by story-only attestation',async()=>{
 const f=await base();await f.go('JOURNEY_QUESTS_ENABLE');await f.go('JOURNEY_QUEST_ACCEPT',{questId:'beast-tide-alpha-plea'});
 await f.go('ALPHA_ENABLE');await f.go('ALPHA_ACCEPT');
 await deny(f.s,'ALPHA_ATTEST',{},'JOURNEY_QUEST_STATE_INVALID');
});
