/** Compare old runtime exactly, create genuine 0.60.5 save bundles, import and continue in 0.60.6. */
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {writeFileSync,mkdirSync,readFileSync} from 'node:fs';
import {CampaignRepository,MemoryStorage} from '../src/core/repository.js';
import {canonical} from '../src/core/crypto.js';
import {getCharacterStart} from '../src/source-systems/character-starts.js';
import {WORLD_EXPEDITION_LOCATIONS as locations} from '../src/world/world-expedition-map.js';
import {WORLD_EXPEDITION_LINKS as links} from '../src/world/world-expedition-network.js';
import {routeWithinLocation} from '../src/world/geography.js';
import {localScheduledNPCs} from '../src/world/npc-autonomy.js';
import {composeNarratorContext} from '../src/world/context.js';
import {worldDirectorView} from '../src/world/world-director.js';
import {canonicalProgressionView} from '../src/world/canonical-progression.js';
import {corruptedDenView} from '../src/world/corrupted-den.js';
import {preview} from '../src/core/kernel.js';
const baseline=resolve(process.env.JIANGHU_BASELINE_0605??'../base/jianghu-engine');
const load=p=>import(pathToFileURL(resolve(baseline,p)).href);
const old=await load('src/core/repository.js'),oldCtx=await load('src/world/context.js'),oldDir=await load('src/world/world-director.js'),oldCP=await load('src/world/canonical-progression.js');
const sourceIndex=JSON.parse(readFileSync(new URL('../worldpack/context-index.json',import.meta.url),'utf8'));
const out=process.env.JIANGHU_DEN_SAVE_DIR;if(out)mkdirSync(out,{recursive:true});
let requests=0;const results=[];
const same=(a,b,label)=>assert.equal(canonical(a),canonical(b),label);
function route(from,to){const q=[[from]],seen=new Set([from]);while(q.length){const p=q.shift(),n=p.at(-1);if(n===to)return p;for(const e of links){const x=e.from===n?e.to:e.to===n?e.from:null;if(x&&!seen.has(x)&&locations[x].realm===locations[from].realm){seen.add(x);q.push([...p,x]);}}}throw Error('no route');}
function write(n,b){if(out)writeFileSync(resolve(out,n),JSON.stringify(b));}
async function run(mode){const a=new old.CampaignRepository(new old.MemoryStorage()),b=new CampaignRepository(new MemoryStorage()),opts={campaignId:'den-old-'+mode,seed:'0123456789abcdef0123456789abcdef'};same(await a.create(opts),await b.create(opts),'genesis');let s=(await b.read()).state;
 const cmd=(state,kind,payload={})=>({commandId:`den_diff_${state.revision}_${kind}`,actorId:'pc_001',origin:'manual-ui',campaignId:state.campaignId,branchId:state.branchId,expectedRevision:state.revision,kind,payload});
 async function go(k,p={}){const c=cmd(s,k,p),x=await a.dispatch(c),y=await b.dispatch(c);assert.ok(x.ok,k+': '+x.code);same(x,y,k);s=y.nextState;requests++;}
 function compare(){for(const profile of ['ultra','balanced'])for(const query of ['what next?','I look around quietly','what is Spirit Beast Forest?'])same(oldCtx.composeNarratorContext(s,{profile,query,budgetTokens:1400,index:sourceIndex}),composeNarratorContext(s,{profile,query,budgetTokens:1400,index:sourceIndex}),'context');for(const focus of ['all','story','explore'])same(oldDir.worldDirectorView(s,{focus}),worldDirectorView(s,{focus}),'director');same(oldCP.canonicalProgressionView(s),canonicalProgressionView(s),'canonical');}
 async function move(to){if(s.actors.pc_001.areaId===to)return;for(const x of routeWithinLocation(s.actors.pc_001.locationId,s.actors.pc_001.areaId,to).slice(1))await go('MOVE_AREA',{toArea:x});}
 async function travel(to){for(const x of route(s.actors.pc_001.locationId,to).slice(1)){const entry=locations[s.actors.pc_001.locationId].entryArea;if(entry)await move(entry);await go('WORLD_EXPEDITION_TRAVEL',{toLocation:x});}}
 async function present(){for(let i=0;i<64;i++){if(localScheduledNPCs(s,{limit:32}).some(n=>n.name==='Yeou-Bi'||n.name==='Hall Master Jang'))return;await go('WAIT',{ticks:1});}throw Error('Hall absent');}
 const p=getCharacterStart('Iron Body Acolyte');await go('CHARACTER_CREATE',{storyStart:p.name,displayName:'Legacy field researcher',traits:p.requiredTraits,skills:[],attributes:{body:13,agility:13,endurance:13,spirit:13,comprehension:13,presence:11},locationId:p.locationId,areaId:p.areaId});for(const k of ['WORLD_EXPEDITION_ENABLE','NPC_NETWORK_ENABLE','TRIGGER_QUESTS_EXPAND','TRIGGER_QUESTS_EXPEDITIONS','TRIGGER_QUESTS_FIELD_EVENTS','CANON_PROGRESSION_ENABLE'])await go(k);await travel('Spirit Beast Forest');compare();await go('CANON_PROGRESSION_DISMISS',{eventId:'nq_beasthall_wander'});await go('TRIGGER_QUEST_ACCEPT',{questId:'Beast Tide Rising'});await move('Eastern Approach');await go('WORLD_EXPEDITION_SURVEY');await move('Outpost Clearing');await go('WORLD_EXPEDITION_SURVEY');await go('QUEST_FIELD_EVENT_HELP',{questId:'Beast Tide Rising',choice:'path'});await go('WAIT',{ticks:1});await go('CANON_PROGRESSION_ACCEPT',{eventId:'nq_bt_firstwave'});await present();await go('MEET_NPC',{name:localScheduledNPCs(s,{limit:32}).find(n=>n.name==='Yeou-Bi'||n.name==='Hall Master Jang').name});await go('WAIT',{ticks:16});await go('WORLD_EXPEDITION_SURVEY');compare();
 if(mode==='story'){await go('CANON_PROGRESSION_ATTEST',{eventId:'nq_bt_firstwave',outcome:'held-and-proof'});await go('FIRST_WAVE_ENABLE');await go('WAIT',{ticks:1});}
 else {await go('FIRST_WAVE_ENABLE');await present();await go('FIRST_WAVE_START');if(mode==='failed'){await go('WAIT',{ticks:8});await go('WAIT',{ticks:1});}else{for(let i=0;i<3;i++)await go('FIRST_WAVE_DEFEND',{choice:'redirect'});await go('MOVE_AREA',{toArea:'Eastern Approach'});await go('FIRST_WAVE_REPORT');compare();await go('WAIT',{ticks:1});}}
 compare();assert.equal(s.corruptedDen,undefined);const head=await a.read();same(head,await b.read(),'head');same(await a.verifyReplay(),await b.verifyReplay(),'replay');
 const saved={};for(const format of ['v1','v2']){const x=await a.exportBundle('branch-main',{format}),y=await b.exportBundle('branch-main',{format});same(x,y,format);write('baseline-'+mode+'-'+format+'.json',x);saved[format]=x;const restored=new CampaignRepository(new MemoryStorage());assert.equal((await restored.importBundle(x)).stateHash,head.stateHash);assert.equal((await restored.verifyReplay()).stateHash,head.stateHash);}
 const restored=new CampaignRepository(new MemoryStorage());await restored.importBundle(saved.v2);let t=(await restored.read()).state;
 async function next(k,p={}){const r=await restored.dispatch(cmd(t,k,p));assert.ok(r.ok,k+': '+r.code);t=r.nextState;}
 function verifyEvidence(n,visible=true){const v=corruptedDenView(t);assert.equal(!!v,visible);assert.equal(v?.evidence.length??0,n);const ctx=composeNarratorContext(t,{query:'remember earlier exploration',profile:'balanced',budgetTokens:1400,index:sourceIndex}).text;for(const [i,marker] of ['Trees twist into impossible shapes','Distorted roots, water and consumed vegetation','At the corrupted spirit vein'].entries())assert.equal(ctx.includes(marker),n>i);if(!visible)assert.ok(!ctx.includes('Corrupted Den'));}
 if(mode!=='success'){verifyEvidence(0,false);const denial=preview(t,cmd(t,'DEN_ENABLE'));assert.equal(denial.ok,false);assert.equal(denial.code,'DEN_ENABLE_UNAVAILABLE');results.push({mode,oldHead:head.stateHash,oldSaveV1V2ByteIdentical:true,importReplay:true,denInvisible:true,enableDenied:true});return;}
 verifyEvidence(0);for(const k of ['DEN_ENABLE','DEN_ACCEPT','DEN_START'])await next(k);await next('MOVE_AREA',{toArea:'Outpost Clearing'});verifyEvidence(0);await next('DEN_INVESTIGATE',{approach:'careful'});verifyEvidence(1);for(const format of ['v1','v2']){const save=await restored.exportBundle('branch-main',{format});write('candidate-partial-'+format+'.json',save);const rr=new CampaignRepository(new MemoryStorage());await rr.importBundle(save);same((await rr.read()).state,t,'partial import');assert.equal((await rr.verifyReplay()).stateHash,(await restored.read()).stateHash);}
 await next('DEN_INVESTIGATE',{approach:'press'});verifyEvidence(2);await next('DEN_INVESTIGATE',{approach:'careful'});verifyEvidence(3);await next('MOVE_AREA',{toArea:'Eastern Approach'});await next('DEN_REPORT');assert.equal(t.corruptedDen.run.receipt.eventId,'nq_bt_den');await next('WAIT',{ticks:1});assert.equal(t.corruptedDen.alphaOffer.eventId,'nq_bt_alpha');same(s.firstWave,t.firstWave,'First Wave immutable');same(s.eventProgression,t.eventProgression,'canonical historical immutable');const h=await restored.read();assert.equal((await restored.verifyReplay()).stateHash,h.stateHash);for(const format of ['v1','v2']){const save=await restored.exportBundle('branch-main',{format});write('candidate-complete-'+format+'.json',save);const rr=new CampaignRepository(new MemoryStorage());await rr.importBundle(save);same((await rr.read()).state,t,'complete import');assert.equal((await rr.verifyReplay()).stateHash,h.stateHash);}
 results.push({mode,oldHead:head.stateHash,oldSaveV1V2ByteIdentical:true,importReplay:true,partialAndCompleteV1V2:true,evidenceSequence:[0,1,2,3],candidateHead:h.stateHash,firstWaveUnchanged:true,alphaUnlocked:true});
}
for(const mode of ['success','failed','story'])await run(mode);
console.log(JSON.stringify({pass:true,requests,results,contextDirectorAndCanonicalIdentical:true,saveV1V2ByteIdentical:true},null,2));
