/** Import real previous release Evidence saves in both versions, compare
 * untouched runtime and exports, then exercise candidate-only policy. */
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {CampaignRepository,MemoryStorage} from '../src/core/repository.js';
import {canonical} from '../src/core/crypto.js';
import {composeNarratorContext} from '../src/world/context.js';
import {worldDirectorView} from '../src/world/world-director.js';
import {canonicalProgressionView} from '../src/world/canonical-progression.js';
import {alphaPleaView,alphaDraw,CLEANSING_EVENT} from '../src/world/alpha-plea.js';
import {localScheduledNPCs} from '../src/world/npc-autonomy.js';
import {preview} from '../src/core/kernel.js';
const baseline=resolve(process.env.JIANGHU_BASELINE_0606??'../base/jianghu-engine');
const prior=resolve(process.env.JIANGHU_PRIOR_SAVE_DIR??'../prior-saves');
const out=resolve(process.env.JIANGHU_ALPHA_SAVE_DIR??'../saves');mkdirSync(out,{recursive:true});
const load=p=>import(pathToFileURL(resolve(baseline,p)).href);
const old=await load('src/core/repository.js'),oldCtx=await load('src/world/context.js'),oldDir=await load('src/world/world-director.js'),oldCP=await load('src/world/canonical-progression.js');
const index=JSON.parse(readFileSync(new URL('../worldpack/context-index.json',import.meta.url),'utf8'));
const same=(a,b,label)=>assert.equal(canonical(a),canonical(b),label),results=[];let requests=0;
const cmd=(s,kind,payload={})=>({commandId:`alpha_diff_${s.revision}_${kind}`,actorId:'pc_001',origin:'manual-ui',campaignId:s.campaignId,branchId:s.branchId,expectedRevision:s.revision,kind,payload});
const write=(n,b)=>writeFileSync(resolve(out,n),JSON.stringify(b));
const noCleansing=s=>assert.ok(!canonicalProgressionView(s).rows.some(x=>x.eventId===CLEANSING_EVENT));
async function run(mode){const file=mode==='success'?'candidate-complete-v2.json':mode==='story-wave'?'baseline-story-v2.json':'candidate-partial-v2.json';const input=JSON.parse(readFileSync(resolve(prior,file),'utf8'));
 const a=new old.CampaignRepository(new old.MemoryStorage()),b=new CampaignRepository(new MemoryStorage());await a.importBundle(input);await b.importBundle(input);let s=(await b.read()).state;same(await a.read(),await b.read(),'import head');same(await a.verifyReplay(),await b.verifyReplay(),'import replay');
 async function go(k,p={}){const c=cmd(s,k,p),x=await a.dispatch(c),y=await b.dispatch(c);assert.ok(x.ok,k+': '+x.code);same(x,y,k);s=y.nextState;requests++;}
 function compare(){for(const profile of ['ultra','lean','balanced'])for(const query of ['what next?','I look around quietly','what is Spirit Beast Forest?'])same(oldCtx.composeNarratorContext(s,{profile,query,budgetTokens:1400,index}),composeNarratorContext(s,{profile,query,budgetTokens:1400,index}),'context');for(const focus of ['all','story','explore'])same(oldDir.worldDirectorView(s,{focus}),worldDirectorView(s,{focus}),'director');same(oldCP.canonicalProgressionView(s),canonicalProgressionView(s),'canonical');}
 compare();if(mode==='failed-den'||mode==='story-den'){await go('DEN_WITHDRAW');await go('WAIT',{ticks:1});}
 if(mode==='story-den'){
  // This is explicitly a player-authored sidequest, not a canonical Den receipt.
  await go('CREATOR_QUEST_DEFINE',{questId:'story-den',title:'Corrupted Den (story-only)',description:'Player story confirmation only',objectives:[{type:'meeting',target:'Yeou-Bi',count:1}],rewardStones:0});await go('CREATOR_QUEST_ACCEPT',{questId:'story-den'});
  for(let i=0;i<64&&!localScheduledNPCs(s,{limit:32}).some(n=>n.name==='Yeou-Bi');i++)await go('WAIT',{ticks:1});await go('MEET_NPC',{name:'Yeou-Bi'});await go('CREATOR_QUEST_CLAIM',{questId:'story-den'});assert.ok(s.questStudio.records['story-den'].claimedRevision);
 }
 for(let i=0;i<3;i++)await go('WAIT',{ticks:1});await go('CREATOR_RESOURCE',{resource:'hp',operation:'set',amount:140});await go('WAIT',{ticks:1});compare();assert.equal(s.alphaPlea,undefined);const head=await a.read();same(head,await b.read(),'head');same(await a.verifyReplay(),await b.verifyReplay(),'replay');const saved={};
 for(const format of ['v1','v2']){const x=await a.exportBundle('branch-main',{format}),y=await b.exportBundle('branch-main',{format});same(x,y,format);assert.equal(JSON.stringify(x),JSON.stringify(y),format+' bytes');write('baseline-'+mode+'-'+format+'.json',x);saved[format]=x;const rr=new CampaignRepository(new MemoryStorage());await rr.importBundle(x);assert.equal((await rr.verifyReplay()).stateHash,head.stateHash);}
 const repo=new CampaignRepository(new MemoryStorage());await repo.importBundle(saved.v2);let t=(await repo.read()).state;
 async function next(k,p={}){const r=await repo.dispatch(cmd(t,k,p));assert.ok(r.ok,k+': '+r.code);t=r.nextState;}
 const markers=['Through qi resonance, the Core Formation alpha says','The Hall objects: destroying the vein'];
 function check(n,visible=true){const v=alphaPleaView(t);assert.equal(!!v,visible);assert.equal(v?.communications.length??0,n);for(const profile of ['balanced','lean','ultra']){const c=composeNarratorContext(t,{profile,query:'remember earlier exploration',budgetTokens:1400,index}).text;for(const [i,m] of markers.entries())assert.equal(c.includes(m),n>i);if(!visible)assert.ok(!c.includes("The Alpha's Plea"));}noCleansing(t);}
 if(mode!=='success'){check(0,false);const denial=preview(t,cmd(t,'ALPHA_ENABLE'));assert.equal(denial.ok,false);assert.equal(denial.code,'ALPHA_ENABLE_UNAVAILABLE');results.push({mode,oldHead:head.stateHash,oldV1V2ByteIdentical:true,importReplay:true,alphaInvisible:true,enableDenied:true,storyOnlyCustom:mode==='story-den'});return;}
 check(0);await next('ALPHA_ENABLE');await next('ALPHA_ACCEPT');await next('MOVE_AREA',{toArea:'Outpost Clearing'});for(let i=0;i<100&&alphaDraw(t,{revision:t.revision+1,tick:t.logicalTick})>=90;i++)await next('WAIT',{ticks:1});await next('ALPHA_START');await next('ALPHA_TRUCE',{stance:'respectful'});check(0);await next('ALPHA_HEAR');check(1);
 for(const format of ['v1','v2']){const save=await repo.exportBundle('branch-main',{format});write('candidate-partial-'+format+'.json',save);const rr=new CampaignRepository(new MemoryStorage());await rr.importBundle(save);same((await rr.read()).state,t,'partial import');assert.equal((await rr.verifyReplay()).stateHash,(await repo.read()).stateHash);}
 for(let i=0;i<48&&!localScheduledNPCs(t,{limit:32}).some(n=>['Yeou-Bi','Hall Master Jang'].includes(n.name));i++)await next('WAIT',{ticks:1});const npc=localScheduledNPCs(t,{limit:32}).find(n=>['Yeou-Bi','Hall Master Jang'].includes(n.name));assert.ok(npc);await next('ALPHA_HEAR_HALL',{npc:npc.name});check(2);await next('ALPHA_DEFER');check(2);assert.equal(alphaPleaView(t).phase,'deferred');await next('ALPHA_RESUME');await next('ALPHA_PLAN',{plan:'heal'});noCleansing(t);await next('WAIT',{ticks:1});assert.equal(t.alphaPlea.cleansingOffer.eventId,CLEANSING_EVENT);same(s.corruptedDen,t.corruptedDen,'Den historical immutable');same(s.firstWave,t.firstWave,'First Wave historical immutable');same(s.eventProgression,t.eventProgression,'canonical historical immutable');const h=await repo.read();assert.equal((await repo.verifyReplay()).stateHash,h.stateHash);
 for(const format of ['v1','v2']){const save=await repo.exportBundle('branch-main',{format});write('candidate-complete-'+format+'.json',save);const rr=new CampaignRepository(new MemoryStorage());await rr.importBundle(save);same((await rr.read()).state,t,'complete import');assert.equal((await rr.verifyReplay()).stateHash,h.stateHash);}
 results.push({mode,oldHead:head.stateHash,oldV1V2ByteIdentical:true,importReplay:true,partialAndCompleteV1V2:true,communicationSequence:[0,1,2],candidateHead:h.stateHash,denUnchanged:true,cleansingLeadOnly:true});
}
for(const mode of ['success','failed-den','story-den','story-wave'])await run(mode);
console.log(JSON.stringify({pass:true,requests,results,contextDirectorAndCanonicalIdentical:true,saveV1V2ByteIdentical:true},null,2));
