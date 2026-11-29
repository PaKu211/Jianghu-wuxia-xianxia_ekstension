/** Real archived 0.60.10 V1/V2, exact baseline runtime and new local consumer. */
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {readFileSync,readdirSync,writeFileSync,mkdirSync} from 'node:fs';
import {CampaignRepository,MemoryStorage} from '../src/core/repository.js';
import {canonical,clone} from '../src/core/crypto.js';
import {composeNarratorContext} from '../src/world/context.js';
import {canonicalProgressionView} from '../src/world/canonical-progression.js';
import {worldDirectorView} from '../src/world/world-director.js';
import {preview} from '../src/core/kernel.js';
import {huaCultivationEligible,huaCultivationView} from '../src/world/mount-hua-cultivation.js';
const baseline=resolve(process.env.JIANGHU_BASELINE_0610??'../base/jianghu-engine'),prior=resolve(process.env.JIANGHU_HUA_PRIOR_SAVE_DIR??'../releasebase/sample-saves'),out=resolve(process.env.JIANGHU_HUA_CULTIVATION_SAVE_DIR??'../saves');mkdirSync(out,{recursive:true});
const load=p=>import(pathToFileURL(resolve(baseline,p)).href),old=await load('src/core/repository.js'),oldCtx=await load('src/world/context.js'),oldDir=await load('src/world/world-director.js'),oldCP=await load('src/world/canonical-progression.js');
const index=JSON.parse(readFileSync(new URL('../worldpack/context-index.json',import.meta.url),'utf8'));
const same=(a,b,label)=>assert.equal(canonical(a),canonical(b),label),results=[];let requests=0;
const cmd=(s,kind,payload={})=>({commandId:`hua_cult_diff_${s.revision}_${kind}`,actorId:'pc_001',origin:'manual-ui',campaignId:s.campaignId,branchId:s.branchId,expectedRevision:s.revision,kind,payload});
const read=(n,fmt)=>JSON.parse(readFileSync(resolve(prior,n+'-'+fmt+'.json'),'utf8'));
const write=(n,fmt,b)=>writeFileSync(resolve(out,n+'-'+fmt+'.json'),JSON.stringify(b));
function compare(s){for(const profile of ['balanced','lean','ultra'])for(const query of ['I look around','what next?'])same(oldCtx.composeNarratorContext(s,{index,profile,query,budgetTokens:3500}),composeNarratorContext(s,{index,profile,query,budgetTokens:3500}),'context');for(const focus of ['all','story','explore'])same(oldDir.worldDirectorView(s,{focus}),worldDirectorView(s,{focus}),'director');same(oldCP.canonicalProgressionView(s),canonicalProgressionView(s),'canonical');}
function knowledge(s,known){for(const profile of ['balanced','lean','ultra']){const t=composeNarratorContext(s,{index,profile,query:'I look around',budgetTokens:3500}).text;assert.equal(t.includes('[JIANGHU_HUA_MEDITATION_DATA]'),known);assert.ok(!t.includes('third such event this year'));}assert.ok(!s.triggerQuests?.records.some(x=>x.questId==='Seal Investigation - Rumors of the Veil'));assert.ok(!canonicalProgressionView(s)?.rows.some(x=>x.eventId==='seal-crack-mount-hua'));}
for(const name of readdirSync(prior).filter(n=>n.endsWith('-v2.json')).map(n=>n.slice(0,-8)).sort()){
 const a=new old.CampaignRepository(new old.MemoryStorage()),b=new CampaignRepository(new MemoryStorage());await a.importBundle(read(name,'v2'));await b.importBundle(read(name,'v2'));let s=(await b.read()).state;same(await a.read(),await b.read(),'head');
 const fromV1=new CampaignRepository(new MemoryStorage());await fromV1.importBundle(read(name,'v1'));same((await fromV1.read()).state,s,'actual v1 import');
 async function go(k,p={}){const c=cmd(s,k,p),x=await a.dispatch(c),y=await b.dispatch(c);assert.ok(x.ok,k+': '+x.code);same(x,y,k);s=y.nextState;requests++;}
 compare(s);knowledge(s,false);await go('WAIT',{ticks:1});const consent=name.endsWith('-consent'),responded=name.endsWith('-responded');
 if(consent){await go('HUA_RESPONSE_RESIDUAL');assert.equal(s.huaResponse.closed.reason,'observed-only');}
 if(consent||responded){await go('MOVE_AREA',{toArea:'Sword Trial Grounds'});const qi=s.actors.pc_001.qi,progress=s.actors.pc_001.cultivationProgress;await go('MEDITATE');assert.equal(s.actors.pc_001.qi-qi,Math.min(10,s.actors.pc_001.maxQi-qi));assert.equal(s.actors.pc_001.cultivationProgress-progress,Math.min(5,100-progress));await go('MOVE_AREA',{toArea:'Plum Grove'});}
 compare(s);knowledge(s,false);assert.equal(s.huaCultivation,undefined);same(await a.read(),await b.read(),'after');same(await a.verifyReplay(),await b.verifyReplay(),'legacy replay');const legacy={};for(const format of ['v1','v2']){const x=await a.exportBundle('branch-main',{format}),y=await b.exportBundle('branch-main',{format});assert.equal(JSON.stringify(x),JSON.stringify(y),'save bytes');legacy[format]=x;}
 const result={name,oldV1V2ByteIdentical:true,oldReplay:true,eligible:huaCultivationEligible(s)};
 if(!consent&&!responded){assert.equal(preview(s,cmd(s,'HUA_CULTIVATION_ENABLE')).code,'HUA_CULTIVATION_ENABLE_UNAVAILABLE');results.push(result);continue;}
 const c=new CampaignRepository(new MemoryStorage());await c.importBundle(legacy.v2);let t=(await c.read()).state;const historical=clone(t.huaResponse),survey=clone(t.sealField);
 async function next(k,p={}){const r=await c.dispatch(cmd(t,k,p));assert.ok(r.ok,k+': '+r.code);t=r.nextState;}
 await next('HUA_CULTIVATION_ENABLE');knowledge(t,false);await next('MOVE_AREA',{toArea:'Sword Trial Grounds'});const qi=t.actors.pc_001.qi,progress=t.actors.pc_001.cultivationProgress;await next('MEDITATE');const view=huaCultivationView(t),expected=consent?{qi:3,progress:1}:{qi:7,progress:3};assert.equal(t.actors.pc_001.qi-qi,Math.min(expected.qi,t.actors.pc_001.maxQi-qi));assert.equal(t.actors.pc_001.cultivationProgress-progress,Math.min(expected.progress,100-progress));assert.equal(view.last.qiGain,t.actors.pc_001.qi-qi);assert.equal(view.last.progressGain,t.actors.pc_001.cultivationProgress-progress);same(t.huaResponse,historical,'response historical');same(t.sealField,survey,'survey historical');knowledge(t,true);const head=await c.read();assert.equal((await c.verifyReplay()).stateHash,head.stateHash);for(const format of ['v1','v2']){const x=await c.exportBundle('branch-main',{format});write('candidate-'+name+'-meditated',format,x);const r=new CampaignRepository(new MemoryStorage());await r.importBundle(x);same((await r.read()).state,t,'candidate reload');assert.equal((await r.verifyReplay()).stateHash,head.stateHash);}
 results.push({...result,phase:historical.closed.reason,before:{qi,progress},after:{qi:t.actors.pc_001.qi,progress:t.actors.pc_001.cultivationProgress},receipt:view.last,exposure:view.rates.exposure,replay:true,historyUnchanged:true});
}
assert.equal(results.length,16);assert.equal(results.filter(x=>x.eligible).length,4);console.log(JSON.stringify({pass:true,requests,results,saveV1V2ByteIdentical:true,contextDirectorAndCanonicalIdentical:true,oldUnoptedStateIdentical:true},null,2));
