/** Differential with exact previous release, genuine archived campaign saves and new response. */
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {CampaignRepository,MemoryStorage} from '../src/core/repository.js';
import {canonical,clone} from '../src/core/crypto.js';
import {composeNarratorContext} from '../src/world/context.js';
import {canonicalProgressionView} from '../src/world/canonical-progression.js';
import {worldDirectorView} from '../src/world/world-director.js';
import {preview} from '../src/core/kernel.js';
import {huaResponseView,huaResponseEligible,HUA_ARRAY_EVIDENCE,HUA_WARD_EVIDENCE,HUA_RESIDUAL_EVIDENCE,HUA_ARRAY_AREA} from '../src/world/mount-hua-response.js';
const baseline=resolve(process.env.JIANGHU_BASELINE_0609??'../base/jianghu-engine'),prior=resolve(process.env.JIANGHU_PRIOR_SAVE_DIR??'../prior/sample-saves'),out=resolve(process.env.JIANGHU_HUA_SAVE_DIR??'../saves');mkdirSync(out,{recursive:true});
const load=p=>import(pathToFileURL(resolve(baseline,p)).href),old=await load('src/core/repository.js'),oldCtx=await load('src/world/context.js'),oldDir=await load('src/world/world-director.js'),oldCP=await load('src/world/canonical-progression.js');
const index=JSON.parse(readFileSync(new URL('../worldpack/context-index.json',import.meta.url),'utf8'));
const same=(a,b,label)=>assert.equal(canonical(a),canonical(b),label),results=[];let requests=0;
const cmd=(s,kind,payload={})=>({commandId:`hua_diff_${s.revision}_${kind}`,actorId:'pc_001',origin:'manual-ui',campaignId:s.campaignId,branchId:s.branchId,expectedRevision:s.revision,kind,payload});
const write=(n,b)=>writeFileSync(resolve(out,n),JSON.stringify(b));
const read=(n,fmt)=>JSON.parse(readFileSync(resolve(prior,n+'-'+fmt+'.json'),'utf8'));
function evidence(s,array,ward,residual){const v=huaResponseView(s);for(const [i,m] of [HUA_ARRAY_EVIDENCE,HUA_WARD_EVIDENCE,HUA_RESIDUAL_EVIDENCE].entries()){const expected=[array,ward,residual][i];assert.equal(v?.evidence.some(x=>x.text===m)??false,expected);for(const profile of ['balanced','lean','ultra'])assert.equal(composeNarratorContext(s,{index,profile,query:'I look around',budgetTokens:3500}).text.includes(m),expected,profile+' '+m);}assert.equal(v?.eventCompleted??false,false);assert.equal(v?.questUnlocked??false,false);assert.ok(!s.triggerQuests?.records.some(x=>x.questId==='Seal Investigation - Rumors of the Veil'));}
async function run(mode,file,{cancel=false,positive=false}={}){
 const a=new old.CampaignRepository(new old.MemoryStorage()),b=new CampaignRepository(new MemoryStorage());await a.importBundle(read(file,'v2'));await b.importBundle(read(file,'v2'));let s=(await b.read()).state;same(await a.read(),await b.read(),'import head');
 // Validate actual V1 artifact too rather than synthesizing it from candidate.
 const bv1=new CampaignRepository(new MemoryStorage());await bv1.importBundle(read(file,'v1'));same((await bv1.read()).state,s,'archived V1 import');
 async function go(k,p={}){const c=cmd(s,k,p),x=await a.dispatch(c),y=await b.dispatch(c);assert.ok(x.ok,k+': '+x.code);same(x,y,k);s=y.nextState;requests++;}
 function compare(){for(const profile of ['balanced','lean','ultra'])for(const query of ['I look around','what next?'])same(oldCtx.composeNarratorContext(s,{index,profile,query,budgetTokens:1800}),composeNarratorContext(s,{index,profile,query,budgetTokens:1800}),'context');for(const focus of ['all','story','explore'])same(oldDir.worldDirectorView(s,{focus}),worldDirectorView(s,{focus}),'director');same(oldCP.canonicalProgressionView(s),canonicalProgressionView(s),'canonical');}
 compare();if(cancel)await go('SEAL_FIELD_WITHDRAW');await go('WAIT',{ticks:1});compare();assert.equal(s.huaResponse,undefined);const head=await a.read();same(head,await b.read(),'head');same(await a.verifyReplay(),await b.verifyReplay(),'replay');const saved={};
 for(const format of ['v1','v2']){const x=await a.exportBundle('branch-main',{format}),y=await b.exportBundle('branch-main',{format});assert.equal(JSON.stringify(x),JSON.stringify(y),format+' bytes');write('baseline-'+mode+'-'+format+'.json',x);saved[format]=x;}
 evidence(s,false,false,false);assert.equal(huaResponseEligible(s),positive);
 if(!positive){assert.equal(preview(s,cmd(s,'HUA_RESPONSE_ENABLE')).code,'HUA_RESPONSE_ENABLE_UNAVAILABLE');results.push({mode,oldV1V2ByteIdentical:true,oldReplay:true,baselineHead:head.stateHash,enableDenied:true});return;}
 const repo=new CampaignRepository(new MemoryStorage());await repo.importBundle(saved.v2);let t=(await repo.read()).state;const historical=clone(t.sealField);async function next(k,p={}){const r=await repo.dispatch(cmd(t,k,p));assert.ok(r.ok,k+': '+r.code);t=r.nextState;}
 const save=async label=>{for(const format of ['v1','v2']){const x=await repo.exportBundle('branch-main',{format});write('candidate-'+mode+'-'+label+'-'+format+'.json',x);const rr=new CampaignRepository(new MemoryStorage());await rr.importBundle(x);same((await rr.read()).state,t,format+' import');assert.equal((await rr.verifyReplay()).stateHash,(await repo.read()).stateHash);}};
 await next('HUA_RESPONSE_ENABLE');evidence(t,false,false,false);const start=t.logicalTick,qiBefore=t.actors.pc_001.qi;await next('MOVE_AREA',{toArea:HUA_ARRAY_AREA});await next('HUA_RESPONSE_ASSESS');evidence(t,true,false,false);await next('MOVE_AREA',{toArea:'Plum Grove'});await next('HUA_RESPONSE_REQUEST');assert.ok(t.huaResponse.consent.accepted);await save('consent');await next('HUA_RESPONSE_SUPPORT');evidence(t,true,true,false);await next('HUA_RESPONSE_RESIDUAL');evidence(t,true,true,true);await save('responded');same(t.sealField,historical,'historical survey');assert.equal(t.actors.pc_001.qi,qiBefore-15);const h=await repo.read();assert.equal((await repo.verifyReplay()).stateHash,h.stateHash);results.push({mode,oldV1V2ByteIdentical:true,oldReplay:true,baselineHead:head.stateHash,newHead:h.stateHash,startTick:start,endTick:t.logicalTick,qiBefore,qiAfter:t.actors.pc_001.qi,condition:huaResponseView(t).condition,ledger:t.huaResponse,questUnlocked:false,eventCompleted:false});
}
for(const plan of ['heal','destroy'])await run(plan+'-survey','candidate-'+plan+'-trace-survey',{positive:true});
for(const plan of ['heal','destroy']){await run(plan+'-witness','candidate-'+plan+'-trace-witness');await run(plan+'-trace-no-survey','baseline-'+plan+'-trace');await run(plan+'-no-trace','baseline-'+plan+'-no-trace');}
await run('survey-cancelled','candidate-heal-trace-witness',{cancel:true});for(const mode of ['failed','withdrawn','story'])await run(mode,'baseline-'+mode);
console.log(JSON.stringify({pass:true,requests,results,contextDirectorAndCanonicalIdentical:true,saveV1V2ByteIdentical:true},null,2));
