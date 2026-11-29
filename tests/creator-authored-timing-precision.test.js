import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync,mkdirSync,writeFileSync} from 'node:fs';
import vm from 'node:vm';
import {CampaignRepository,MemoryStorage} from '../src/core/repository.js';
import {canonical,hashObject} from '../src/core/crypto.js';
import {preview} from '../src/core/kernel.js';
import {dispatchManual} from '../src/ui/action-controller.js';
import {parseGMJSON,stageGMProposal,approveGMProposal,applyCreatorProposal} from '../src/ai/gm-orchestrator.js';
import {getCharacterStart} from '../src/source-systems/character-starts.js';
import {QUEST_STUDIO_PRODUCTION_TARGETS,validateQuestStudioPayload,questStudioView} from '../src/creator/quest-studio.js';
import {validateStudioDefinition} from '../src/creator/world-studio.js';
import {STUDIO_TARGET_EFFECTS} from '../src/creator/studio-combat.js';
const STUDIO_EFFECTS=['restore_hp','restore_meridians','restore_qi','restore_willpower','ward',...STUDIO_TARGET_EFFECTS];
import {WORLD_EXPEDITION_LOCATIONS} from '../src/world/world-expedition-map.js';

// Extract exactly the legacy converter or use the existing helper wired to the
// actual UI. No DOM, browser, host, provider or mocked gameplay reducer.
const ui=readFileSync(new URL('../src/ui/creator-tools.js',import.meta.url),'utf8');
const legacy=vm.runInNewContext(ui.match(/^const integer=(.*);$/m)[1]);
const numeric=existsSync(new URL('../src/creator/numeric-input.js',import.meta.url))?await import('../src/creator/numeric-input.js'):null;
function text(field,raw){
 const input=field.startsWith('quest-count')?"input('quest-count'+suffix)": "input('studio-cooldown')";
 if(ui.includes(`parseCreatorNumericText(${input}.value)`)){assert.ok(numeric);return numeric.parseCreatorNumericText(raw);}
 assert.ok(ui.includes(`integer(${input})`),`missing UI field wiring ${field}`);return legacy({value:raw});
}
const attrs={body:13,agility:13,endurance:13,spirit:13,comprehension:13,presence:11};
const qid='timing-qa-quest',aid='timing-qa-breath',npcId='timing-qa-witness';
const obj=(count=1,type='custom_meeting',target=npcId)=>({type,target,count});
const quest=(objectives=[obj(1)],rewardStones=5)=>({questId:qid,title:'Timing QA quest',description:'Synthetic test only',objectives,rewardStones});
const ability=(cooldown=3,effect='restore_hp')=>({abilityId:aid,name:'Timing QA breath',description:'Synthetic test only',effect,amount:10,qiCost:effect==='restore_qi'?0:5,cooldown});
const Q='CREATOR_QUEST_DEFINE',A='CREATOR_DEFINE_ABILITY';
const qe='QUEST_STUDIO_DEFINITION_INVALID',ae='STUDIO_ABILITY_DEFINITION_INVALID';
const raw=(kind,payload)=>`{"version":4,"action":{"kind":${JSON.stringify(kind)},"payload":${payload}}}`;
const json=(kind,payload)=>raw(kind,JSON.stringify(payload));
const substitute=(p,field,token)=>JSON.stringify(p).replace(`"${field}":777777`,`"${field}":${token}`);
const err=(f,code)=>assert.throws(f,e=>e.message===code,code);
const digest=s=>hashObject(Object.fromEntries(s.data));
const cmd=(s,kind,payload)=>({kind,payload,actorId:'pc_001',origin:'manual-ui',commandId:`timing-${s.revision}-${kind}`,branchId:s.branchId,campaignId:s.campaignId,expectedRevision:s.revision});
const task=(repo,s,kind,payload)=>({repo,state:s,kind,payload,actorId:'pc_001',commandId:`timing-${s.revision}-${kind}`,isCurrent:()=>true,reconcile:async()=>true});
async function snapshot(f){return {head:await f.repo.read(),digest:await digest(f.storage)};}
async function unchanged(f,b){assert.deepEqual(await f.repo.read(),b.head);assert.equal(await digest(f.storage),b.digest);}
async function go(f,kind,payload={}){const s=(await f.repo.read()).state,r=await dispatchManual(task(f.repo,s,kind,payload));assert.ok(r?.ok,`${kind}: ${r?.code}`);return r.saved.state;}
async function fixture(tag){const storage=new MemoryStorage(),repo=new CampaignRepository(storage),p=getCharacterStart('White Jade Initiate');await repo.createCharacter({campaignId:`timing-${tag}`,seed:'0123456789abcdef0123456789abcdef'},{storyStart:p.name,displayName:'Creator timing QA',traits:[...p.requiredTraits],skills:[],attributes:{...attrs},locationId:p.locationId,areaId:p.areaId});const f={repo,storage};await go(f,'STUDIO_ENABLE');await go(f,'CREATOR_DEFINE_NPC',{npcId,name:'Timing QA witness',role:'Wanderer',description:'Synthetic fixture'});return f;}
async function saves(f,tag){const h=await f.repo.read();const verified=await f.repo.verifyReplay();assert.ok(verified.ok);assert.equal(verified.stateHash,h.stateHash);for(const format of ['v1','v2']){const b=await f.repo.exportBundle('branch-main',{format}),r=new CampaignRepository(new MemoryStorage()),loaded=await r.importBundle(b);assert.equal(loaded.stateHash,h.stateHash);assert.equal((await r.verifyReplay()).stateHash,h.stateHash);assert.equal(canonical(await r.exportBundle('branch-main',{format})),canonical(b));if(process.env.JH_TIMING_FIXTURES){mkdirSync(process.env.JH_TIMING_FIXTURES,{recursive:true});writeFileSync(`${process.env.JH_TIMING_FIXTURES}/${tag}-${format}.json`,JSON.stringify(b)+'\n');}}}
async function deny(f,kind,payload,code){const b=await snapshot(f),s=b.head.state,pr=preview(s,cmd(s,kind,payload));assert.equal(pr.ok,false,JSON.stringify(payload));assert.equal(pr.code,code);const r=await f.repo.dispatch(cmd(s,kind,payload));assert.equal(r.ok,false);assert.equal(r.events?.length??0,0);await unchanged(f,b);}
async function historicalUse(f,kind,tag){
 if(tag==='manual-count-1'){
  await go(f,'CREATOR_QUEST_ACCEPT',{questId:qid});const initial=(await f.repo.read()).state.wallets.pc_001.spirit_stones;
  const s=await go(f,'STUDIO_MEET',{npcId});assert.equal(questStudioView(s)[0].phase,'READY');const end=await go(f,'CREATOR_QUEST_CLAIM',{questId:qid});assert.equal(end.wallets.pc_001.spirit_stones,initial+5);console.log('HISTORICAL_QUEST_CONSUMER',JSON.stringify({tag,storedCount:1,progress:1,reward:[initial,end.wallets.pc_001.spirit_stones]}));
 }
 if(tag==='manual-cooldown'){
  await go(f,'CREATOR_RESOURCE',{resource:'hp',operation:'set',amount:1});const s=await go(f,'STUDIO_CAST',{abilityId:aid});const a=s.worldStudio.abilities[aid];assert.equal(a.definition.cooldown,1);assert.equal(a.readyTick,a.lastCastTick+1);await deny(f,'STUDIO_CAST',{abilityId:aid},'STUDIO_COOLDOWN');await go(f,'WAIT',{ticks:1});const end=await go(f,'STUDIO_CAST',{abilityId:aid});assert.equal(end.worldStudio.abilities[aid].uses,2);console.log('HISTORICAL_CAST_CONSUMER',JSON.stringify({tag,storedCooldown:1,lastCast:a.lastCastTick,ready:a.readyTick,secondCast:end.worldStudio.abilities[aid].lastCastTick}));
 }
}
async function badManual(f,kind,p,tag,code){const b=await snapshot(f),pr=preview(b.head.state,cmd(b.head.state,kind,p));let r;try{r=await dispatchManual(task(f.repo,b.head.state,kind,p));}catch(e){assert.equal(e.message,'UNSAFE_NUMBER');}
 if(r?.ok){console.log('BASELINE_MUTATION',tag,JSON.stringify({payload:p,before:b.head.stateHash,after:r.saved.stateHash,revision:[b.head.state.revision,r.saved.state.revision],tick:[b.head.state.logicalTick,r.saved.state.logicalTick]}));await historicalUse(f,kind,tag);await saves(f,'historical-'+tag);}
 assert.equal(pr.ok,false,tag);assert.equal(pr.code,code);assert.ok(!r?.ok,tag);await unchanged(f,b);}
async function badGM(f,kind,payload,code,tag){await go(f,'CREATOR_CONFIG',{agentMode:'review'});const b=await snapshot(f);let p;try{p=parseGMJSON(raw(kind,payload));}catch(e){assert.equal(e.message,code);await unchanged(f,b);return;}
 const staged=await stageGMProposal(b.head.state,p);assert.ok(staged.ok,staged.code);await unchanged(f,b);const r=await approveGMProposal(f.repo,staged);assert.ok(r.ok);console.log('BASELINE_MUTATION',tag,JSON.stringify({payload:p.payload,before:b.head.stateHash,after:(await f.repo.read()).stateHash}));await saves(f,'historical-'+tag);assert.fail(`${tag}: rounded input accepted and committed`);}
const countTokens=['0.99999999999999999','1.99999999999999999','5.00000000000000001'];
for(let i=0;i<3;i++){
 const field=i===0?'quest-count':`quest-count-${i+1}`,tag=`manual-count-${i+1}`;
 test(`PRECISION manual objective ${i+1} rejects fractional token rounded into range`,async()=>{const f=await fixture(tag),o=Array.from({length:i+1},()=>obj(1));o[i].count=text(field,countTokens[i]);await badManual(f,Q,quest(o),tag,qe);});
 test(`PRECISION V4 objective ${i+1} rejects fractional token rounded into range`,async()=>{const tag=`v4-count-${i+1}`,f=await fixture(tag),o=Array.from({length:i+1},()=>obj(1));o[i].count=777777;await badGM(f,Q,substitute(quest(o),'count',countTokens[i]),qe,tag);});
}
test('PRECISION manual cooldown below minimum cannot round to 1',async()=>{const f=await fixture('manual-cooldown');await badManual(f,A,ability(text('studio-cooldown','0.99999999999999999')),'manual-cooldown',ae);});
test('PRECISION V4 cooldown above maximum cannot round to 1000',async()=>{const f=await fixture('v4-cooldown');await badGM(f,A,substitute(ability(777777),'cooldown','1000.00000000000000001'),ae,'v4-cooldown');});

// All nine objective types use the same count range. Actual target/evidence
// rules remain separate; this is schema coverage, not nine playthroughs.
test('CONTRACT all nine objective types, 1..5, 1..3 rows, exact targets and no fixed-count exception',async()=>{
 const f=await fixture('objective-contract');await go(f,A,ability());const s=(await f.repo.read()).state;
 const location=Object.hasOwn(WORLD_EXPEDITION_LOCATIONS,s.actors.pc_001.locationId)?s.actors.pc_001.locationId:Object.keys(WORLD_EXPEDITION_LOCATIONS)[0];
 const targets=[['visit',location],['survey',location],['training','Qi Circulation'],['meeting','Headmaster Liang'],['custom_meeting',npcId],['custom_technique',aid],['gather',QUEST_STUDIO_PRODUCTION_TARGETS.gather[0]],['craft',QUEST_STUDIO_PRODUCTION_TARGETS.craft[0]],['consume',QUEST_STUDIO_PRODUCTION_TARGETS.consume[0]]];
 for(const [type,target] of targets){
  for(const count of [1,2,5]){const p=quest([obj(count,type,target)]);validateQuestStudioPayload(Q,p);assert.equal(parseGMJSON(json(Q,p)).payload.objectives[0].count,count);assert.ok(preview(s,cmd(s,Q,p)).ok,`${type}/${count}`);}
  for(const count of [0,6,-1,1.5,'2',null]){const p=quest([obj(count,type,target)]);err(()=>validateQuestStudioPayload(Q,p),qe);err(()=>parseGMJSON(json(Q,p)),qe);assert.equal(preview(s,cmd(s,Q,p)).ok,false);}
 }
 for(const p of [quest([]),quest([obj(),obj(),obj(),obj()]),quest([obj(1,'visit','Unreal place QA')]),quest([{type:'custom_meeting',target:npcId}]),quest([{...obj(),extra:1}])]){err(()=>parseGMJSON(json(Q,p)),qe);await deny(f,Q,p,qe);}
 for(const n of [0,6,-1,1.5,'2',null])await deny(f,Q,quest([obj(n)]),qe);
 console.log('OBJECTIVE_SCHEMA',JSON.stringify({types:targets.map(([type])=>type),validCounts:[1,2,5],rejected:[0,6,-1,1.5,'2',null]}));
});
test('CONTRACT all studio effects allow integer cooldown 1..1000; effect duration not cooldown',async()=>{
 const f=await fixture('cooldown-contract');const b=await snapshot(f),s=b.head.state;
 for(const effect of STUDIO_EFFECTS){for(const n of [1,3,1000]){const p=ability(n,effect);validateStudioDefinition(A,p);assert.equal(parseGMJSON(json(A,p)).payload.cooldown,n);assert.ok(preview(s,cmd(s,A,p)).ok,effect);}
 for(const n of [0,1001,-1,0.5,'3',null]){const p=ability(n,effect);err(()=>validateStudioDefinition(A,p),ae);err(()=>parseGMJSON(json(A,p)),ae);assert.equal(preview(s,cmd(s,A,p)).ok,false);}}
 for(const n of [0,1001,-1,0.5,'3',null])await deny(f,A,ability(n),ae);
 await unchanged(f,b);console.log('COOLDOWN_SCHEMA',JSON.stringify({effects:STUDIO_EFFECTS,valid:[1,3,1000]}));
});
test('CONTRACT valid input, ordered quest and actual cast at ready tick; redefining cooldown preserves current wait',async()=>{
 const f=await fixture('real-quest-cast');let s=await go(f,A,ability(text('studio-cooldown','0.3e1')));assert.equal(s.worldStudio.abilities[aid].definition.cooldown,3);
 const p=quest([obj(text('quest-count','0.2e1')),obj(text('quest-count-2','2.0'),'custom_technique',aid),obj(text('quest-count-3','100e-2'))]);
 const b=await snapshot(f);assert.ok(preview(b.head.state,cmd(b.head.state,Q,p)).ok);await unchanged(f,b);assert.equal(await dispatchManual({...task(f.repo,b.head.state,Q,p),reconcile:async()=>false}),null);await unchanged(f,b);
 await go(f,Q,p);await go(f,'STUDIO_MEET',{npcId});await go(f,'CREATOR_QUEST_ACCEPT',{questId:qid});s=await go(f,'WAIT',{ticks:1});assert.deepEqual(questStudioView(s)[0].objectives.map(o=>o.completed),[0,0,0]);
 await go(f,'CREATOR_RESOURCE',{resource:'hp',operation:'set',amount:1});const qi=(await f.repo.read()).state.actors.pc_001.qi;
 // An early valid cast must not progress objective 2 before objective 1.
 s=await go(f,'STUDIO_CAST',{abilityId:aid});assert.equal(s.actors.pc_001.hp,11);assert.equal(s.actors.pc_001.qi,qi-5);assert.deepEqual(questStudioView(s)[0].objectives.map(o=>o.completed),[0,0,0]);
 let a=s.worldStudio.abilities[aid];assert.equal(a.readyTick,a.lastCastTick+3);const first={last:a.lastCastTick,ready:a.readyTick};
 await deny(f,'STUDIO_CAST',{abilityId:aid},'STUDIO_COOLDOWN');await go(f,'CREATOR_DEFINE_ABILITY',ability(1));s=(await f.repo.read()).state;assert.equal(s.worldStudio.abilities[aid].readyTick,first.ready);assert.equal(s.worldStudio.abilities[aid].uses,1);
 await go(f,'STUDIO_MEET',{npcId});s=await go(f,'STUDIO_MEET',{npcId});assert.deepEqual(questStudioView(s)[0].objectives.map(o=>o.completed),[2,0,0]);assert.equal(s.logicalTick,first.ready-1);await deny(f,'STUDIO_CAST',{abilityId:aid},'STUDIO_COOLDOWN');
 await go(f,'WAIT',{ticks:1});s=await go(f,'STUDIO_CAST',{abilityId:aid});a=s.worldStudio.abilities[aid];assert.equal(a.lastCastTick,first.ready+1);assert.equal(a.readyTick,a.lastCastTick+1);assert.deepEqual(questStudioView(s)[0].objectives.map(o=>o.completed),[2,1,0]);await deny(f,'STUDIO_CAST',{abilityId:aid},'STUDIO_COOLDOWN');await go(f,'WAIT',{ticks:1});s=await go(f,'STUDIO_CAST',{abilityId:aid});assert.deepEqual(questStudioView(s)[0].objectives.map(o=>o.completed),[2,2,0]);
 await deny(f,'CREATOR_QUEST_CLAIM',{questId:qid},'QUEST_STUDIO_OBJECTIVES_PENDING');s=await go(f,'STUDIO_MEET',{npcId});assert.equal(questStudioView(s)[0].phase,'READY');const money=s.wallets.pc_001.spirit_stones;s=await go(f,'CREATOR_QUEST_CLAIM',{questId:qid});assert.equal(s.wallets.pc_001.spirit_stones,money+5);await deny(f,'CREATOR_QUEST_CLAIM',{questId:qid},'QUEST_STUDIO_ALREADY_CLAIMED');console.log('REAL_FLOW',JSON.stringify({firstCast:first,editKeptReady:first.ready,secondCast:a.lastCastTick,secondReady:a.readyTick,uses:s.worldStudio.abilities[aid].uses,progress:questStudioView(s)[0].objectives.map(o=>o.completed),wallet:[money,s.wallets.pc_001.spirit_stones],hp:s.actors.pc_001.hp,qi:s.actors.pc_001.qi}));await saves(f,'valid-real-flow');
});

test('CONTRACT V4 valid integer spelling, last property wins, explicit review and no auto grant',async()=>{
 const f=await fixture('valid-v4');const questToken=JSON.stringify(quest([obj(2)])).replace('"count":2','"count":1.00000000000000001,"\\u0063ount":0.2e1');
 const abilityToken=JSON.stringify(ability(3)).replace('"cooldown":3','"cooldown":1000.00000000000000001,"\\u0063ooldown":3.0');
 const p=parseGMJSON(raw(Q,questToken)),q=parseGMJSON(raw(A,abilityToken));assert.equal(p.payload.objectives[0].count,2);assert.equal(q.payload.cooldown,3);
 const off=await snapshot(f);assert.equal((await stageGMProposal(off.head.state,p)).ok,false);assert.equal((await stageGMProposal(off.head.state,q)).ok,false);await unchanged(f,off);
 await go(f,'CREATOR_CONFIG',{agentMode:'review'});for(const proposal of [p,q]){const b=await snapshot(f),stage=await stageGMProposal(b.head.state,proposal);assert.ok(stage.ok,stage.code);await unchanged(f,b);await assert.rejects(applyCreatorProposal(f.repo,proposal),/GM_CREATOR_AUTO_DISABLED/);await unchanged(f,b);assert.ok((await approveGMProposal(f.repo,stage)).ok);}
 const s=(await f.repo.read()).state;assert.equal(s.questStudio.records[qid].definition.objectives[0].count,2);assert.equal(s.worldStudio.abilities[aid].definition.cooldown,3);await saves(f,'valid-v4');
});
test('CONTRACT legacy schema errors take precedence; normal noninteger fields rejected with domain codes',()=>{
 const qp=substitute(quest([obj(777777)]),'count','1.00000000000000001'),ap=substitute(ability(777777),'cooldown','1.00000000000000001');
 for(const [kind,p,code] of [[Q,qp,qe],[A,ap,ae]]){
  const valid=raw(kind,p);
  for(const malformed of [valid.replace('"version":4','"version":5'),valid.replace('"version":4','"version":4,"extra":true'),valid.replace('"action":{','"action":{"extra":true,'),valid.slice(0,-1)+',"explanation":false}'])err(()=>parseGMJSON(malformed),'GM_INVALID_SCHEMA');
  err(()=>parseGMJSON(valid.slice(0,-1)),'GM_INVALID_JSON');
  err(()=>parseGMJSON(raw(kind,p.slice(0,-1)+',"extra":true}')),code);
  err(()=>parseGMJSON(raw(kind,p.replace(kind===Q?'"rewardStones":5':'"amount":10',kind===Q?'"rewardStones":10001':'"amount":0'))),code);
  for(const value of ['0.5','null','"2"','{}','[]','1e-400','-0','1e999']){const candidate=p.replace('1.00000000000000001',value);err(()=>parseGMJSON(raw(kind,candidate)),code);}
 }
});
// In duplicate objects, only effective values are inspected. Earlier malformed
// fields are ignored if overwritten; invalid *effective* count/cooldown denied.
test('PRECISION effective duplicates, escaped keys and arrays; overwritten raw tokens stay ignored',()=>{
 const qp=JSON.stringify(quest([obj(2)])),ap=JSON.stringify(ability(3));
 const badCount='1.00000000000000001',badCd='3.00000000000000001';
 const qc=qp.replace('"count":2',`"count":${badCount}`),ac=ap.replace('"cooldown":3',`"cooldown":${badCd}`);
 const validCases=[[Q,qp.replace('"count":2',`"count":${badCount},"\\u0063ount":2`),2],[A,ap.replace('"cooldown":3',`"cooldown":${badCd},"\\u0063ooldown":3`),3],[Q,qp.replace('"objectives":[',`"objectives":[{"type":"custom_meeting","target":"${npcId}","count":${badCount}}],"objectives":[`),2]];
 for(const [kind,p,n] of validCases){const out=parseGMJSON(raw(kind,p));assert.equal(kind===Q?out.payload.objectives[0].count:out.payload.cooldown,n);}
 for(const [kind,pGood,pBad,n] of [[Q,qp,qc,2],[A,ap,ac,3]]){
  const p=`{"version":4,"action":{"kind":"${kind}","payload":${pBad},"payload":${pGood}}}`;const out=parseGMJSON(p);assert.equal(kind===Q?out.payload.objectives[0].count:out.payload.cooldown,n);
  const overridden=`{"version":4,"action":{"kind":"${kind}","payload":${pBad}},"action":{"kind":"${kind}","payload":${pGood}}}`;assert.ok(parseGMJSON(overridden));
 }
 const badCases=[[Q,qp.replace('"count":2',`"count":2,"\\u0063ount":${badCount}`),qe],[A,ap.replace('"cooldown":3',`"cooldown":3,"\\u0063ooldown":${badCd}`),ae],[Q,qp.replace('"objectives":[',`"objectives":[{"type":"custom_meeting","target":"${npcId}","count":2}],"objectives":[`).replace(/"count":2(?=\}\],"rewardStones")/,`"count":${badCount}`),qe]];
 for(const [kind,p,code] of badCases)err(()=>parseGMJSON('```json\n'+raw(kind,p)+'\n```'),code);
 err(()=>parseGMJSON(`{"version":4,"action":{"kind":"${A}","payload":${ap},"payload":${ac}}}`),ae);
 err(()=>parseGMJSON(`{"version":4,"action":{"kind":"${Q}","payload":${qp}},"action":{"kind":"${Q}","payload":${qc}}}`),qe);
});
