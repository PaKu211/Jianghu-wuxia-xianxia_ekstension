/** Actual previous-release repository imports and differential execution. Owner evidence only. */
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
import {cleansingView,hallDraw,VEIN_ENTRY,VEIN_ANCHOR} from '../src/world/cleansing.js';
const baseline=resolve(process.env.JIANGHU_BASELINE_0607??'../base/jianghu-engine'),prior=resolve(process.env.JIANGHU_PRIOR_SAVE_DIR??'../prior-saves/sample-saves'),out=resolve(process.env.JIANGHU_CLEANSING_SAVE_DIR??'../saves');mkdirSync(out,{recursive:true});
const load=p=>import(pathToFileURL(resolve(baseline,p)).href),old=await load('src/core/repository.js'),oldCtx=await load('src/world/context.js'),oldDir=await load('src/world/world-director.js'),oldCP=await load('src/world/canonical-progression.js');
const index=JSON.parse(readFileSync(new URL('../worldpack/context-index.json',import.meta.url),'utf8'));
const same=(a,b,label)=>assert.equal(canonical(a),canonical(b),label),results=[];let requests=0;
const cmd=(s,kind,payload={})=>({commandId:`vein_diff_${s.revision}_${kind}`,actorId:'pc_001',origin:'manual-ui',campaignId:s.campaignId,branchId:s.branchId,expectedRevision:s.revision,kind,payload});
const write=(n,b)=>writeFileSync(resolve(out,n),JSON.stringify(b));
const CONTACTS=['Yeou-Bi','Hall Master Jang'],marker='The resolved vein leaves a trace of divine qi leading back to the Seal';
const route=(from,to)=>{const q=[[from]],seen=new Set([from]);while(q.length){const p=q.shift(),n=p.at(-1);if(n===to)return p;for(const e of links){const x=e.from===n?e.to:e.to===n?e.from:null;if(x&&!seen.has(x)&&locations[x].realm===locations[from].realm){seen.add(x);q.push([...p,x]);}}}throw Error('No route');};
async function move(get,go,to){const p=get().actors.pc_001;if(p.areaId!==to)for(const a of routeWithinLocation(p.locationId,p.areaId,to).slice(1))await go('MOVE_AREA',{toArea:a});}
async function travel(get,go,to){for(const a of route(get().actors.pc_001.locationId,to).slice(1)){const p=get().actors.pc_001,e=locations[p.locationId].entryArea;if(e)await move(get,go,e);await go('WORLD_EXPEDITION_TRAVEL',{toLocation:a});}}
async function present(get,go,name){for(let i=0;i<48;i++){const n=localScheduledNPCs(get(),{limit:32}).find(n=>name?n.name===name:CONTACTS.includes(n.name));if(n)return n.name;await go('WAIT',{ticks:1});}throw Error('Contact not present');}
function checkTrace(s,known=false){assert.equal(!!cleansingView(s)?.discovery,known);assert.equal(JSON.stringify(canonicalProgressionView(s)).includes(marker),known);for(const profile of ['balanced','lean','ultra'])assert.equal(composeNarratorContext(s,{index,profile,query:'I look around Spirit Beast Forest',budgetTokens:2200}).text.includes(marker),known);}
async function run(mode){const input=JSON.parse(readFileSync(resolve(prior,mode==='heal'?'candidate-complete-v2.json':'candidate-partial-v2.json'),'utf8'));const a=new old.CampaignRepository(new old.MemoryStorage()),b=new CampaignRepository(new MemoryStorage());await a.importBundle(input);await b.importBundle(input);let s=(await b.read()).state;const get=()=>s;same(await a.read(),await b.read(),'import head');same(await a.verifyReplay(),await b.verifyReplay(),'import replay');
 async function go(k,p={}){const c=cmd(s,k,p),x=await a.dispatch(c),y=await b.dispatch(c);assert.ok(x.ok,k+': '+x.code);same(x,y,k);s=y.nextState;requests++;}
 function compare(){for(const profile of ['balanced','lean','ultra'])for(const query of ['I look around','what next?'])same(oldCtx.composeNarratorContext(s,{index,profile,query,budgetTokens:1800}),composeNarratorContext(s,{index,profile,query,budgetTokens:1800}),'context');for(const focus of ['all','story','explore'])same(oldDir.worldDirectorView(s,{focus}),worldDirectorView(s,{focus}),'director');same(oldCP.canonicalProgressionView(s),canonicalProgressionView(s),'canonical');}
 compare();
 if(mode==='heal'){await go('WORLD_LIFE_ENABLE');await go('PRODUCTION_ENABLE');await travel(get,go,'Amber Brew Village');await move(get,go,'Spring Path');for(let i=0;i<3;i++){if(i)await go('WAIT',{ticks:16});await go('HERB_GATHER');}assert.equal(s.sourceSystems.inventory['Spirit Herb Bundle'],3);await travel(get,go,'Spirit Beast Forest');}
 else if(mode==='story'||mode==='refused'||mode==='broken'){await go(mode==='broken'?'ALPHA_BREAK_TRUCE':'ALPHA_REFUSE');if(mode==='story')await go('ALPHA_ATTEST');await go('WAIT',{ticks:1});}
 else{const npc=await present(get,go);await go('ALPHA_HEAR_HALL',{npc});if(mode==='deferred')await go('ALPHA_DEFER');else await go('ALPHA_PLAN',{plan:'destroy'});if(mode==='destroy')await go('WAIT',{ticks:1});}
 if(mode!=='no-offer')await go('WAIT',{ticks:1});compare();assert.equal(s.cleansing,undefined);const head=await a.read();same(head,await b.read(),'head');same(await a.verifyReplay(),await b.verifyReplay(),'replay');const saved={};
 for(const format of ['v1','v2']){const x=await a.exportBundle('branch-main',{format}),y=await b.exportBundle('branch-main',{format});same(x,y,format);assert.equal(JSON.stringify(x),JSON.stringify(y),format+' bytes');write('baseline-'+mode+'-'+format+'.json',x);saved[format]=x;const rr=new CampaignRepository(new MemoryStorage());await rr.importBundle(x);same((await rr.read()).state,s,'old '+format+' import');assert.equal((await rr.verifyReplay()).stateHash,head.stateHash);}
 if(!['heal','destroy'].includes(mode)){assert.equal(cleansingView(s),null);assert.ok(!canonicalProgressionView(s).rows.some(x=>x.eventId==='nq_bt_cleansing'));const denial=preview(s,cmd(s,'CLEANSING_ENABLE'));assert.equal(denial.ok,false);assert.equal(denial.code,'CLEANSING_ENABLE_UNAVAILABLE');checkTrace(s);results.push({mode,baselineHead:head.stateHash,oldV1V2ByteIdentical:true,oldReplay:true,enableDenied:true});return;}
 const repo=new CampaignRepository(new MemoryStorage());await repo.importBundle(saved.v2);let t=(await repo.read()).state;const getT=()=>t;async function next(k,p={}){const r=await repo.dispatch(cmd(t,k,p));assert.ok(r.ok,k+': '+r.code);t=r.nextState;}
 const save=async label=>{for(const format of ['v1','v2']){const x=await repo.exportBundle('branch-main',{format});write('candidate-'+mode+'-'+label+'-'+format+'.json',x);const rr=new CampaignRepository(new MemoryStorage());await rr.importBundle(x);same((await rr.read()).state,t,format+' import');assert.equal((await rr.verifyReplay()).stateHash,(await repo.read()).stateHash);}};
 await next('CLEANSING_ENABLE');await next('CLEANSING_ACCEPT');await move(getT,next,VEIN_ENTRY);if(mode==='destroy')for(let i=0;i<100&&!CONTACTS.some(n=>hallDraw(t,{revision:t.revision+1,tick:t.logicalTick},n)<85);i++)await next('WAIT',{ticks:1});await next('CLEANSING_START');await move(getT,next,VEIN_ANCHOR);let n=null;
 if(mode==='destroy'){n=CONTACTS.find(n=>hallDraw(t,t.cleansing.run.start,n)<85);assert.ok(n);await present(getT,next,n);await next('CLEANSING_CONSENT',{npc:n});}
 await next('CLEANSING_REACH');for(let i=0;i<3;i++){if(n)await present(getT,next,n);await next(mode==='heal'?'CLEANSING_HEAL':'CLEANSING_STRIKE');checkTrace(t);if(i===0)await save('partial');}
 const v=cleansingView(t);assert.equal(v.completed,true);assert.deepEqual(v.roots,mode==='heal'?[100,100,100]:[0,0,0]);assert.equal(v.localPressure,0);assert.equal(t.cleansing.run.receipt.plan,mode);assert.deepEqual(t.alphaPlea,s.alphaPlea);await next('CLEANSING_TRACE');checkTrace(t,true);await save('complete');const h=await repo.read();assert.equal((await repo.verifyReplay()).stateHash,h.stateHash);results.push({mode,baselineHead:head.stateHash,oldV1V2ByteIdentical:true,oldReplay:true,newHead:h.stateHash,partialCompleteV1V2:true,roots:v.roots,ingredientsSpent:v.spent,trace:t.cleansing.run.trace});
}
for(const mode of ['heal','destroy','story','refused','broken','deferred','no-offer'])await run(mode);
console.log(JSON.stringify({pass:true,requests,results,contextDirectorAndCanonicalIdentical:true,saveV1V2ByteIdentical:true},null,2));
