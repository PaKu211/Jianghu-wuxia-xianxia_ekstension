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
import {cleansingView,VEIN_ENTRY,VEIN_ANCHOR,VEIN_WINDOW,SEAL_DISCOVERY,hallDraw,applyCleansing,advanceCleansing} from '../src/world/cleansing.js';
import {HERB} from '../src/source-systems/production.js';
import {JOURNEY_QUESTS,journeyQuestView} from '../src/world/journey-quests.js';
const cl=f=>cleansingView(f.s),rr=f=>f.s.cleansing.run;
const event=f=>cv(f).rows.find(x=>x.eventId===CLEANSING_EVENT);
const marker='The resolved vein leaves a trace of divine qi leading back to the Seal';
function knownTrace(f,known=false){assert.equal(!!cl(f)?.discovery,known);assert.equal(JSON.stringify(cv(f)).includes(marker),known);for(const profile of ['balanced','lean','ultra']){const t=composeNarratorContext(f.s,{profile,query:'What happened at Spirit Beast Forest?',budgetTokens:2200,index}).text;assert.equal(t.includes(marker),known,profile+': '+t);}}
async function planned(plan='heal'){return complete(await chooseReady(await base()),plan);}
async function grant(f,n=3){await f.go('CREATOR_ITEM',{itemId:HERB,operation:'add',quantity:n});return f;}
async function startVein(f,{consentDraw=null,consentNpc=null}={}){await f.go('CLEANSING_ENABLE');assert.equal(cl(f).roots,null);await f.go('CLEANSING_ACCEPT');await move(f,VEIN_ENTRY);if(consentDraw!==null){for(let i=0;i<100;i++){const start={revision:f.s.revision+1,tick:f.s.logicalTick};if(C.contacts.some(n=>(!consentNpc||n===consentNpc)&&(hallDraw(f.s,start,n)<85)===consentDraw))break;await wait(f,1);}}await f.go('CLEANSING_START');await move(f,VEIN_ANCHOR);return f;}
async function contact(f,n){for(let i=0;i<48;i++){if(localScheduledNPCs(f.s,{limit:32}).some(x=>x.name===n))return;await wait(f,1);}throw Error('contact absent '+n);}
async function consent(f,accepted=true){const n=C.contacts.find(x=>(hallDraw(f.s,rr(f).start,x)<85)===accepted);assert.ok(n);await contact(f,n);await f.go('CLEANSING_CONSENT',{npc:n});assert.equal(rr(f).consents.at(-1).accepted,accepted);return n;}
async function reach(f){await f.go('CLEANSING_REACH');assert.equal(cl(f).phase,'resolve');return f;}
async function pulse(f){if(cl(f).plan==='destroy')await contact(f,cl(f).participant);await f.go(cl(f).plan==='heal'?'CLEANSING_HEAL':'CLEANSING_STRIKE');return f;}
async function resolveVein(f){for(let i=0;i<3;i++)await pulse(f);assert.equal(cl(f).phase,'completed');return f;}
async function herbTrip(f){await f.go('WORLD_LIFE_ENABLE');await f.go('PRODUCTION_ENABLE');await travel(f,'Amber Brew Village');await move(f,'Spring Path');for(let i=0;i<3;i++){if(i)await wait(f,16);await f.go('HERB_GATHER');}assert.equal(f.s.sourceSystems.inventory[HERB],3);await travel(f,SITE);return f;}

test('VEIN-01 heal consumes three actually gathered materials, meridians and qi, resolves local roots; trace separately discovered',async()=>{const f=await herbTrip(await planned());const before=clone(f.s);assert.equal(f.s.creatorTools?.inventoryAdjustments?.[HERB]??0,0);await reach(await startVein(f));assert.deepEqual(cl(f).roots,[40,40,40]);knownTrace(f);for(let i=0;i<3;i++){const p=clone(f.s.actors.pc_001);await pulse(f);assert.equal(f.s.actors.pc_001.hp,p.hp-8);assert.equal(f.s.actors.pc_001.qi,p.qi-5);assert.equal(f.s.actors.pc_001.meridianIntegrity,p.meridianIntegrity-6);assert.equal(cl(f).ingredients,2-i);assert.equal(cl(f).roots[i],100);knownTrace(f);}assert.equal(cl(f).completed,true);assert.equal(event(f).mechanicallyCompleted,true);assert.deepEqual(rr(f).receipt.objectives,['reach_the_vein','cleanse_or_collapse']);assert.deepEqual(rr(f).receipt.localRoots,[100,100,100]);assert.equal(cl(f).localPressure,0);assert.equal(f.s.sourceSystems.inventory[HERB],undefined);assert.deepEqual(f.s.wallets,before.wallets);const p=clone(f.s.actors.pc_001);await f.go('CLEANSING_TRACE');assert.equal(f.s.actors.pc_001.qi,p.qi-3);knownTrace(f,true);await verify(f);console.log('HEAL_LOCAL '+JSON.stringify({start:rr(f).start,receipt:rr(f).receipt,trace:rr(f).trace,pulses:rr(f).pulses,hp:f.s.actors.pc_001.hp,meridians:f.s.actors.pc_001.meridianIntegrity}));});
test('VEIN-02 destroy needs independent consent and present Hall participant, pays real physical costs and local collapse',async()=>{const f=await startVein(await planned('destroy'),{consentDraw:true});const before=inv(f);await deny(f.s,'CLEANSING_REACH',{},'CLEANSING_REACH_UNAVAILABLE');await deny(f.s,'CLEANSING_CONSENT',{npc:'Imaginary Hall'},'CLEANSING_CONSENT_UNAVAILABLE');const n=await consent(f);assert.equal(cl(f).participant,n);await reach(f);await deny(f.s,'CLEANSING_HEAL',{},'CLEANSING_PLAN_LOCKED');for(let i=0;i<3;i++){await pulse(f);assert.equal(cl(f).roots[i],0);assert.equal(rr(f).pulses[i].npc,n);}assert.equal(cl(f).completed,true);assert.deepEqual(cl(f).roots,[0,0,0]);assert.equal(cl(f).localPressure,0);assert.deepEqual(inv(f),before);knownTrace(f);const t=f.s.logicalTick,q=f.s.actors.pc_001.qi;await f.go('CLEANSING_TRACE');assert.equal(f.s.logicalTick,t+4);assert.equal(f.s.actors.pc_001.qi,q-6);knownTrace(f,true);await verify(f);console.log('DESTROY_LOCAL '+JSON.stringify({receipt:rr(f).receipt,trace:rr(f).trace,pulses:rr(f).pulses,consents:rr(f).consents}));});
test('VEIN-03 no ingredient, invalid payload, wrong route and plan switch are atomic denials',async()=>{const f=await planned();await deny(f.s,'CLEANSING_START',{},'CLEANSING_NOT_ENABLED');await f.go('CLEANSING_ENABLE');await f.go('CLEANSING_ACCEPT');await deny(f.s,'CLEANSING_START',{},'CLEANSING_START_UNAVAILABLE');await move(f,VEIN_ENTRY);await f.go('CLEANSING_START');await deny(f.s,'CLEANSING_REACH',{},'CLEANSING_SCENE_BUSY');await move(f,VEIN_ANCHOR);await reach(f);await deny(f.s,'CLEANSING_HEAL',{},'CLEANSING_INGREDIENTS_REQUIRED');await deny(f.s,'CLEANSING_HEAL',{plan:'destroy'},'CLEANSING_PAYLOAD_INVALID');await deny(f.s,'CLEANSING_STRIKE',{},'CLEANSING_PLAN_LOCKED');await deny(f.s,'CLEANSING_TRACE',{},'CLEANSING_TRACE_UNAVAILABLE');knownTrace(f);await verify(f);});
test('VEIN-04 no automatic completion on withdrawal after first paid pulse, materials and injury remain',async()=>{const f=await reach(await startVein(await grant(await planned())));await pulse(f);const hp=f.s.actors.pc_001.hp,meridian=f.s.actors.pc_001.meridianIntegrity;await f.go('CLEANSING_WITHDRAW');assert.equal(cl(f).phase,'withdrawn');assert.equal(cl(f).ingredients,2);assert.equal(f.s.actors.pc_001.hp,hp);assert.equal(f.s.actors.pc_001.meridianIntegrity,meridian);assert.deepEqual(cl(f).roots,[100,40,40]);assert.equal(event(f).mechanicallyCompleted,false);await deny(f.s,'CLEANSING_TRACE',{},'CLEANSING_TRACE_UNAVAILABLE');knownTrace(f);await verify(f);});
test('VEIN-05 corruption failure pays herb and meridian injury, no receipt after Creator restore',async()=>{const f=await reach(await startVein(await grant(await planned())));await f.go('CREATOR_RESOURCE',{resource:'meridians',operation:'set',amount:5});await pulse(f);assert.equal(cl(f).reason,'corruption');assert.equal(f.s.actors.pc_001.meridianIntegrity,0);assert.equal(cl(f).spent,1);assert.equal(cl(f).steps,0);assert.equal(rr(f).receipt,null);await f.go('CREATOR_RESTORE');assert.equal(f.s.actors.pc_001.meridianIntegrity,100);assert.equal(cl(f).completed,false);knownTrace(f);await verify(f);});
test('VEIN-06 timeout after reaching realizes additional corruption injury, no reward',async()=>{const f=await reach(await startVein(await grant(await planned())));await pulse(f);const m=f.s.actors.pc_001.meridianIntegrity;await wait(f,cl(f).remaining);assert.equal(cl(f).reason,'deadline');assert.equal(cl(f).corruptionInjury,Math.min(15,m));assert.equal(f.s.actors.pc_001.meridianIntegrity,Math.max(0,m-15));assert.equal(cl(f).completed,false);knownTrace(f);await verify(f);});
test('VEIN-07 Hall can refuse individually; no forced assistance or receipt',async()=>{const f=await startVein(await planned('destroy'),{consentDraw:false});const n=await consent(f,false);assert.equal(cl(f).participant,null);await deny(f.s,'CLEANSING_CONSENT',{npc:n},'CLEANSING_CONSENT_UNAVAILABLE');await deny(f.s,'CLEANSING_REACH',{},'CLEANSING_REACH_UNAVAILABLE');await f.go('CLEANSING_WITHDRAW');assert.equal(cl(f).completed,false);knownTrace(f);await verify(f);});
test('VEIN-08 partial collapse and retreat retain local damage without resolution',async()=>{const f=await startVein(await planned('destroy'),{consentDraw:true});await consent(f);await reach(f);await pulse(f);await move(f,VEIN_ENTRY);assert.equal(cl(f).reason,'left-route');assert.deepEqual(cl(f).roots,[0,40,40]);assert.equal(cl(f).localPressure,2);assert.equal(cl(f).completed,false);knownTrace(f);await verify(f);});
test('VEIN-09 no completion from story-only, refusal or deferred Alpha',async()=>{for(const mode of ['story','refuse','defer']){const f=await chooseReady(await base());await f.go(mode==='defer'?'ALPHA_DEFER':'ALPHA_REFUSE');if(mode==='story')await f.go('ALPHA_ATTEST');await wait(f,1);assert.equal(event(f),undefined);assert.equal(cl(f),null);await deny(f.s,'CLEANSING_ENABLE',{},'CLEANSING_ENABLE_UNAVAILABLE');knownTrace(f);await verify(f);}});
test('VEIN-10 optional ignore, dismiss, and later trigger requirement',async()=>{const f=await chooseReady(await base());await f.go('ALPHA_PLAN',{plan:'heal'});await deny(f.s,'CLEANSING_ENABLE',{},'CLEANSING_ENABLE_UNAVAILABLE');await wait(f,1);await wait(f,10);assert.equal(f.s.cleansing,undefined);await f.go('CLEANSING_ENABLE');await f.go('CLEANSING_DISMISS');await move(f,VEIN_ENTRY);await deny(f.s,'CLEANSING_START',{},'CLEANSING_START_UNAVAILABLE');knownTrace(f);await verify(f);});
test('VEIN-11 manual only, Creator grants items but cannot forge receipts or trace',async()=>{const f=await planned();await deny(f.s,'CLEANSING_ENABLE',{},'GM_SCHEMA_FORBIDDEN',{origin:'gm-reviewed',gmSchema:4});await deny(f.s,'CLEANSING_ENABLE',{},'CLEANSING_PLAYER_REQUIRED',{origin:'system'});await grant(f);await f.go('CREATOR_RESTORE');assert.equal(f.s.cleansing,undefined);const g=await reach(await startVein(f));await deny(g.s,'CLEANSING_HEAL',{receipt:true},'CLEANSING_PAYLOAD_INVALID');await deny(g.s,'CLEANSING_TRACE',{},'CLEANSING_TRACE_UNAVAILABLE');await pulse(g);await g.go('CREATOR_ITEM',{itemId:HERB,operation:'remove',quantity:1});assert.equal(cl(g).ingredients,1);await grant(g,1);assert.equal(cl(g).ingredients,2);assert.equal(cl(g).steps,1);await verify(g);});
test('VEIN-12 forged source, costs, consent and semantic rehashed receipt rejected',async()=>{const f=await reach(await startVein(await grant(await planned())));await pulse(f);await pulse(f);const before=clone(f.s);await pulse(f);for(const edit of [s=>s.cleansing.plan='destroy',s=>s.cleansing.sourceRevision=1,s=>s.cleansing.run.pulses[0].herbsSpent=0,s=>s.cleansing.run.receipt.localRoots=[0,0,0],s=>s.cleansing.run.receipt.pulseRevisions=[]]){const x=clone(f.s);edit(x);assert.throws(()=>assertState(x));}const x=clone(f.s);x.cleansing.run.receipt.hpAtResolution++;assertState(x);const e=clone(f.events.at(-1));delete e.eventHash;e.payload.changes=changes(before,x).filter(p=>!['revision','eventHeadHash'].includes(p.path[0]));await assert.rejects(replay(before,[await sealEvent(e)]),/SEMANTIC_REPLAY_DRIFT/);});
test('VEIN-13 save V1/V2 partial and completion; parent discovery does not leak to fork',async()=>{const repo=new CampaignRepository(new MemoryStorage());await repo.importBundle((await cachedBase()).bundle);let state=(await repo.read()).state;const f={get s(){return state},async go(k,p={}){const r=await repo.dispatch(cmd(state,k,p));assert.ok(r.ok,k+': '+r.code);state=r.nextState;return r;}};await complete(await chooseReady(f));await grant(f);await reach(await startVein(f));await pulse(f);await reload(repo,f);const fork=await repo.fork({fromRevision:f.s.revision,newBranchId:'vein-alt'});const alt=await repo.dispatch(cmd(fork.state,'CLEANSING_WITHDRAW'));assert.ok(alt.ok);await pulse(f);await pulse(f);knownTrace(f);await f.go('CLEANSING_TRACE');knownTrace(f,true);await reload(repo,f);knownTrace({s:alt.nextState});assert.equal((await repo.verifyReplay('vein-alt')).stateHash,(await repo.read('vein-alt')).stateHash);const fake={...f.s,revision:alt.nextState.revision};for(const profile of ['balanced','lean','ultra']){const c=composeNarratorContext(alt.nextState,{profile,query:'remember earlier actions',budgetTokens:2200,index,lastEvent:{kind:'CLEANSING_TRACE',sequence:fake.revision,branchId:alt.nextState.branchId,payload:{summary:SEAL_DISCOVERY}},memories:[{kind:'CLEANSING_TRACE',revision:alt.nextState.revision-1,branchId:alt.nextState.branchId,summary:SEAL_DISCOVERY}]});assert.ok(!c.text.includes(marker));}});
test('VEIN-14 post-settlement death cannot commit final stage or trace',async()=>{const f=await reach(await startVein(await grant(await planned())));await pulse(f);await pulse(f);const before=clone(f.s),draft=clone(f.s),c=cmd(f.s,'CLEANSING_HEAL');applyCleansing(draft,c);draft.actors.pc_001.hp=0;draft.actors.pc_001.alive=false;advanceCleansing(before,draft,c);assert.equal(draft.cleansing.run.receipt,null);assert.equal(draft.cleansing.run.terminal.reason,'defeat');assert.equal(draft.sourceSystems.inventory[HERB],undefined);assertState({...draft,revision:draft.revision+1});await pulse(f);const b=clone(f.s),d=clone(f.s),t=cmd(f.s,'CLEANSING_TRACE');applyCleansing(d,t);d.actors.pc_001.hp=0;d.actors.pc_001.alive=false;advanceCleansing(b,d,t);assert.equal(d.cleansing.run.trace,null);assertState({...d,revision:d.revision+1});});
test('VEIN-15 insufficient qi blocks joint strike; collapse deadline cannot unlock trace',async()=>{const f=await startVein(await planned('destroy'),{consentDraw:true});await consent(f);await reach(f);await f.go('CREATOR_RESOURCE',{resource:'qi',operation:'set',amount:0});await deny(f.s,'CLEANSING_STRIKE',{},'CLEANSING_QI_REQUIRED');await f.go('CREATOR_RESTORE');await pulse(f);await wait(f,cl(f).remaining);assert.equal(cl(f).reason,'deadline');assert.equal(cl(f).completed,false);assert.deepEqual(cl(f).roots,[0,40,40]);await deny(f.s,'CLEANSING_TRACE',{},'CLEANSING_TRACE_UNAVAILABLE');await verify(f);});

test('VEIN-16 actual Hall contact absence blocks participation, waiting may restore opportunity',async()=>{const n='Hall Master Jang',f=await startVein(await planned('destroy'),{consentDraw:true,consentNpc:n});await contact(f,n);await f.go('CLEANSING_CONSENT',{npc:n});assert.equal(cl(f).participant,n);await reach(f);for(let i=0;i<32&&localScheduledNPCs(f.s,{limit:32}).some(x=>x.name===n);i++)await wait(f,1);assert.ok(!localScheduledNPCs(f.s,{limit:32}).some(x=>x.name===n));await deny(f.s,'CLEANSING_STRIKE',{},'CLEANSING_HALL_NOT_PRESENT');await contact(f,n);await pulse(f);assert.equal(cl(f).steps,1);await f.go('CLEANSING_WITHDRAW');await verify(f);});
test('VEIN-17 lethal collapse attempt pays Qi and HP without settling the next root',async()=>{const f=await startVein(await planned('destroy'),{consentDraw:true});await consent(f);await reach(f);await pulse(f);await f.go('CREATOR_RESOURCE',{resource:'hp',operation:'set',amount:4});await pulse(f);assert.equal(cl(f).reason,'defeat');assert.equal(f.s.actors.pc_001.hp,0);assert.deepEqual(cl(f).roots,[0,40,40]);assert.equal(rr(f).pulses[1].qiPaid,8);assert.equal(rr(f).pulses[1].settled,false);await f.go('CREATOR_RESTORE');assert.equal(cl(f).completed,false);knownTrace(f);await verify(f);});
test('VEIN-18 independent Beast Hall initiation remains optional; only simultaneous scene start blocked',async()=>{const f=await startVein(await planned());assert.equal(prog(f,INIT_EVENT).phase,'offered');await act(f,'ACCEPT');await deny(f.s,'CANON_PROGRESSION_TRIAL_START',{eventId:INIT_EVENT},'CLEANSING_SCENE_BUSY');await f.go('CLEANSING_WITHDRAW');assert.equal(prog(f,INIT_EVENT).phase,'accepted');await verify(f);});
test('VEIN-19 last paid stage at exact deadline may complete, but clue still requires physical examination',async()=>{const f=await reach(await startVein(await grant(await planned())));await pulse(f);await pulse(f);await wait(f,cl(f).remaining-6);await pulse(f);assert.equal(rr(f).receipt.tick,rr(f).deadline);knownTrace(f);await move(f,VEIN_ENTRY);await deny(f.s,'CLEANSING_TRACE',{},'CLEANSING_TRACE_UNAVAILABLE');await move(f,VEIN_ANCHOR);await f.go('CLEANSING_TRACE');knownTrace(f,true);await verify(f);});

test('JQ-18 the bounded Cleansing Journey preserves both source objective IDs',async()=>{
 const source=JSON.parse(readFileSync(new URL('../worldpack/New World.json',import.meta.url),'utf8')).quests['Beast Tide - The Cleansing'];
 const def=JOURNEY_QUESTS['beast-tide-cleansing'];
 assert.ok(def);
 assert.deepEqual(def.sourceObjectiveIds,Object.keys(source.objectives));
 assert.ok(Object.isFrozen(def.sourceObjectiveIds));
 assert.deepEqual(def.objectives.map(objective=>objective.id),Object.keys(source.objectives));
 assert.equal(source.completionCondition.eventId,CLEANSING_EVENT);
 const f=await herbTrip(await planned());
 await f.go('JOURNEY_QUESTS_ENABLE');await f.go('JOURNEY_QUEST_ACCEPT',{questId:'beast-tide-cleansing'});
 await reach(await startVein(f));
 let row=journeyQuestView(f.s).find(item=>item.id==='beast-tide-cleansing');
 assert.equal(row.phase,'ACTIVE');assert.equal(row.objectives[0].completed,1);assert.equal(row.objectives[1].completed,0);
 const first=f.s.journeyQuests.records['beast-tide-cleansing'].evidence[0];
 assert.equal(first.kind,'CLEANSING_REACH');assert.equal(first.revision,rr(f).reach.revision);
 for(let i=0;i<3;i++)await pulse(f);
 row=journeyQuestView(f.s).find(item=>item.id==='beast-tide-cleansing');
 assert.equal(row.phase,'READY_TO_FILE');assert.deepEqual(rr(f).receipt.objectives,Object.keys(source.objectives));
 const last=f.s.journeyQuests.records['beast-tide-cleansing'].evidence[1];
 assert.equal(last.kind,'CLEANSING_HEAL');assert.equal(last.revision,rr(f).receipt.revision);
 for(const index of [0,1]){const forged=clone(f.s);forged.journeyQuests.records['beast-tide-cleansing'].evidence[index].revision++;assert.throws(()=>assertState(forged),/JOURNEY_QUEST_STATE_INVALID/);}
 const beforeClaim={wallets:clone(f.s.wallets),inventories:clone(f.s.inventories),sourceInventory:clone(f.s.sourceSystems.inventory)};
 await f.go('JOURNEY_QUEST_CLAIM',{questId:'beast-tide-cleansing'});
 assert.deepEqual(f.s.wallets,beforeClaim.wallets);assert.deepEqual(f.s.inventories,beforeClaim.inventories);
 assert.deepEqual(f.s.sourceSystems.inventory,beforeClaim.sourceInventory);
 assert.equal(journeyQuestView(f.s).find(item=>item.id==='beast-tide-cleansing').phase,'FILED');
 await verify(f);
});

test('JQ-19 the Cleansing Journey accepts the existing consent-based local collapse receipt',async()=>{
 const f=await planned('destroy');await f.go('JOURNEY_QUESTS_ENABLE');await f.go('JOURNEY_QUEST_ACCEPT',{questId:'beast-tide-cleansing'});
 await startVein(f,{consentDraw:true});await consent(f);await reach(f);
 for(let i=0;i<3;i++)await pulse(f);
 const evidence=f.s.journeyQuests.records['beast-tide-cleansing'].evidence;
 assert.equal(evidence[0].kind,'CLEANSING_REACH');assert.equal(evidence[1].kind,'CLEANSING_STRIKE');
 assert.equal(rr(f).receipt.plan,'destroy');assert.equal(journeyQuestView(f.s).find(item=>item.id==='beast-tide-cleansing').phase,'READY_TO_FILE');
 await verify(f);
});

test('JQ-20 a prior Cleansing run cannot be credited retroactively',async()=>{
 const f=await herbTrip(await planned());await reach(await startVein(f));for(let i=0;i<3;i++)await pulse(f);
 await f.go('JOURNEY_QUESTS_ENABLE');
 await deny(f.s,'JOURNEY_QUEST_ACCEPT',{questId:'beast-tide-cleansing'},'JOURNEY_QUEST_ALREADY_PASSED');
});

test('JQ-21 a dismissed Cleansing plan cannot open a stranded Journey chapter',async()=>{
 const f=await planned();await f.go('CLEANSING_ENABLE');await f.go('CLEANSING_DISMISS');
 await f.go('JOURNEY_QUESTS_ENABLE');
 await deny(f.s,'JOURNEY_QUEST_ACCEPT',{questId:'beast-tide-cleansing'},'JOURNEY_QUEST_ALREADY_PASSED');
});
