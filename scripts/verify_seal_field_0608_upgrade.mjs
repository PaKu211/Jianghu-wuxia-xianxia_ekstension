/** True previous-release saves, differential legacy behavior, new local inquiry. */
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {CampaignRepository,MemoryStorage} from '../src/core/repository.js';
import {canonical} from '../src/core/crypto.js';
import {composeNarratorContext} from '../src/world/context.js';
import {canonicalProgressionView} from '../src/world/canonical-progression.js';
import {worldDirectorView} from '../src/world/world-director.js';
import {preview} from '../src/core/kernel.js';
import {localScheduledNPCs} from '../src/world/npc-autonomy.js';
import {routeWithinLocation} from '../src/world/geography.js';
import {WORLD_EXPEDITION_LOCATIONS as locations} from '../src/world/world-expedition-map.js';
import {WORLD_EXPEDITION_LINKS as links} from '../src/world/world-expedition-network.js';
import {sealFieldView,FRACTURE_OBSERVATION,FRACTURE_AFTERWARD} from '../src/world/seal-field.js';
const baseline=resolve(process.env.JIANGHU_BASELINE_0608??'../base/jianghu-engine'),prior=resolve(process.env.JIANGHU_PRIOR_SAVE_DIR??'../prior-saves/sample-saves'),out=resolve(process.env.JIANGHU_SEAL_FIELD_SAVE_DIR??'../saves');mkdirSync(out,{recursive:true});
const load=p=>import(pathToFileURL(resolve(baseline,p)).href),old=await load('src/core/repository.js'),oldCtx=await load('src/world/context.js'),oldDir=await load('src/world/world-director.js'),oldCP=await load('src/world/canonical-progression.js');
const index=JSON.parse(readFileSync(new URL('../worldpack/context-index.json',import.meta.url),'utf8'));
const same=(a,b,label)=>assert.equal(canonical(a),canonical(b),label),results=[];let requests=0;
const cmd=(s,kind,payload={})=>({commandId:`seal_diff_${s.revision}_${kind}`,actorId:'pc_001',origin:'manual-ui',campaignId:s.campaignId,branchId:s.branchId,expectedRevision:s.revision,kind,payload});
const write=(n,b)=>writeFileSync(resolve(out,n),JSON.stringify(b));
const route=(from,to)=>{const q=[[from]],seen=new Set([from]);while(q.length){const p=q.shift(),n=p.at(-1);if(n===to)return p;for(const e of links){const x=e.from===n?e.to:e.to===n?e.from:null;if(x&&!seen.has(x)&&locations[x].realm===locations[from].realm){seen.add(x);q.push([...p,x]);}}}throw Error('No route');};
async function move(get,go,to){const p=get().actors.pc_001;if(p.areaId!==to)for(const a of routeWithinLocation(p.locationId,p.areaId,to).slice(1))await go('MOVE_AREA',{toArea:a});}
async function travel(get,go,to){const path=route(get().actors.pc_001.locationId,to);for(const a of path.slice(1)){const p=get().actors.pc_001,e=locations[p.locationId].entryArea;if(e)await move(get,go,e);await go('WORLD_EXPEDITION_TRAVEL',{toLocation:a});}return path;}
async function present(get,go,name){for(let i=0;i<48;i++){if(localScheduledNPCs(get(),{limit:32}).some(n=>n.name===name))return;await go('WAIT',{ticks:1});}throw Error('Contact not present');}
function evidence(s,n){const v=sealFieldView(s);assert.equal(v?.evidence.length??0,n);if(v){assert.equal(v.eventCompleted,false);assert.equal(v.questUnlocked,false);}for(const profile of ['balanced','lean','ultra']){const text=composeNarratorContext(s,{index,profile,query:'I look around',budgetTokens:2200}).text;assert.equal(text.includes(FRACTURE_OBSERVATION),n>=1);assert.equal(text.includes(FRACTURE_AFTERWARD),n>=2);}assert.ok(!canonicalProgressionView(s).rows.some(x=>x.eventId==='seal-crack-mount-hua'));}
async function run(mode,file){const input=JSON.parse(readFileSync(resolve(prior,file),'utf8'));const a=new old.CampaignRepository(new old.MemoryStorage()),b=new CampaignRepository(new MemoryStorage());await a.importBundle(input);await b.importBundle(input);let s=(await b.read()).state;const get=()=>s;same(await a.read(),await b.read(),'import head');
 async function go(k,p={}){const c=cmd(s,k,p),x=await a.dispatch(c),y=await b.dispatch(c);assert.ok(x.ok,k+': '+x.code);same(x,y,k);s=y.nextState;requests++;}
 function compare(){for(const profile of ['balanced','lean','ultra'])for(const query of ['I look around','what next?'])same(oldCtx.composeNarratorContext(s,{index,profile,query,budgetTokens:1800}),composeNarratorContext(s,{index,profile,query,budgetTokens:1800}),'context');for(const focus of ['all','story','explore'])same(oldDir.worldDirectorView(s,{focus}),worldDirectorView(s,{focus}),'director');same(oldCP.canonicalProgressionView(s),canonicalProgressionView(s),'canonical');}
 compare();
 if(mode.endsWith('no-trace')){const destroy=mode.startsWith('destroy'),npc=s.cleansing.run.consents.find(c=>c.accepted)?.npc;for(let i=0;i<2;i++){if(destroy)await present(get,go,npc);await go(destroy?'CLEANSING_STRIKE':'CLEANSING_HEAL');}assert.equal(s.cleansing.run.terminal.phase,'completed');assert.equal(s.cleansing.run.trace,null);}
 if(mode==='failed'){await go('CREATOR_RESOURCE',{resource:'meridians',operation:'set',amount:5});await go('CLEANSING_HEAL');await go('CREATOR_RESTORE');assert.notEqual(s.cleansing.run.terminal.phase,'completed');}
 if(mode==='withdrawn')await go('CLEANSING_WITHDRAW');
 await go('WAIT',{ticks:1});compare();assert.equal(s.sealField,undefined);const head=await a.read();same(head,await b.read(),'head');same(await a.verifyReplay(),await b.verifyReplay(),'replay');const saved={};
 for(const format of ['v1','v2']){const x=await a.exportBundle('branch-main',{format}),y=await b.exportBundle('branch-main',{format});assert.equal(JSON.stringify(x),JSON.stringify(y),format+' bytes');write('baseline-'+mode+'-'+format+'.json',x);saved[format]=x;const rr=new CampaignRepository(new MemoryStorage());await rr.importBundle(x);same((await rr.read()).state,s,'old '+format+' import');assert.equal((await rr.verifyReplay()).stateHash,head.stateHash);}
 if(!['heal-trace','destroy-trace'].includes(mode)){assert.equal(preview(s,cmd(s,'SEAL_FIELD_ENABLE')).code,'SEAL_FIELD_ENABLE_UNAVAILABLE');evidence(s,0);results.push({mode,baselineHead:head.stateHash,oldV1V2ByteIdentical:true,oldReplay:true,enableDenied:true});return;}
 const repo=new CampaignRepository(new MemoryStorage());await repo.importBundle(saved.v2);let t=(await repo.read()).state;const getT=()=>t;async function next(k,p={}){const r=await repo.dispatch(cmd(t,k,p));assert.ok(r.ok,k+': '+r.code);t=r.nextState;}
 const save=async label=>{for(const format of ['v1','v2']){const x=await repo.exportBundle('branch-main',{format});write('candidate-'+mode+'-'+label+'-'+format+'.json',x);const rr=new CampaignRepository(new MemoryStorage());await rr.importBundle(x);same((await rr.read()).state,t,format+' import');assert.equal((await rr.verifyReplay()).stateHash,(await repo.read()).stateHash);}};
 await next('SEAL_FIELD_ENABLE');evidence(t,0);const path=await travel(getT,next,'Mount Hua Peak');while(t.logicalTick<400)await next('WAIT',{ticks:Math.min(100,400-t.logicalTick)});const qiBefore=t.actors.pc_001.qi,arrivalTick=t.logicalTick;await next('SEAL_FIELD_WITNESS');evidence(t,1);await save('witness');const witness=t.sealField.witness;await next('SEAL_FIELD_SURVEY');evidence(t,2);await save('survey');const h=await repo.read();assert.equal((await repo.verifyReplay()).stateHash,h.stateHash);results.push({mode,baselineHead:head.stateHash,oldV1V2ByteIdentical:true,oldReplay:true,newHead:h.stateHash,partialCompleteV1V2:true,path,arrivalTick,qiBefore,qiAfter:t.actors.pc_001.qi,witness,survey:t.sealField.survey,eventCompleted:false,questUnlocked:false});
}
for(const [mode,file] of [['heal-trace','candidate-heal-complete-v2.json'],['destroy-trace','candidate-destroy-complete-v2.json'],['heal-no-trace','candidate-heal-partial-v2.json'],['destroy-no-trace','candidate-destroy-partial-v2.json'],['failed','candidate-heal-partial-v2.json'],['withdrawn','candidate-heal-partial-v2.json'],['story','baseline-story-v2.json']])await run(mode,file);
console.log(JSON.stringify({pass:true,requests,results,contextDirectorAndCanonicalIdentical:true,saveV1V2ByteIdentical:true},null,2));
