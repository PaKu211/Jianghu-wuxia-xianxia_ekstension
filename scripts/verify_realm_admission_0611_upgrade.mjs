/** Actual archived baseline save pairs. Compare exact 0.60.11 source with candidate.
 * Run separately from the public tests: accepts owner-only sample-save folders. */
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {readFileSync,readdirSync,mkdirSync,writeFileSync} from 'node:fs';
import {CampaignRepository,MemoryStorage} from '../src/core/repository.js';
import {canonical,clone} from '../src/core/crypto.js';
import {composeNarratorContext} from '../src/world/context.js';
import {worldDirectorView} from '../src/world/world-director.js';
import {canonicalProgressionView} from '../src/world/canonical-progression.js';
import {triggerQuestsView} from '../src/world/trigger-quests.js';
import {worldRealmAdmission,planWorldExpedition,WORLD_EXPEDITION_LOCATIONS as L} from '../src/world/world-exploration.js';
import {routeWithinLocation} from '../src/world/geography.js';
const base=resolve(process.env.JH0611_SOURCE??'../original/jianghu-engine'),dirs=[resolve(process.env.JH0611_SAVES??'../prior-saves/sample-saves'),resolve(process.env.JH0610_SAVES??'../prior-0610/sample-saves')],out=resolve(process.env.JH0612_SAVES??'../sample-saves');mkdirSync(out,{recursive:true});
const old=await import(pathToFileURL(resolve(base,'src/core/repository.js')).href),oldCtx=await import(pathToFileURL(resolve(base,'src/world/context.js')).href),oldDir=await import(pathToFileURL(resolve(base,'src/world/world-director.js')).href),oldCP=await import(pathToFileURL(resolve(base,'src/world/canonical-progression.js')).href),oldWorld=await import(pathToFileURL(resolve(base,'src/world/world-exploration.js')).href);
const index=JSON.parse(readFileSync(new URL('../worldpack/context-index.json',import.meta.url),'utf8')),results=[];let commands=0,denials=0;
const eq=(a,b,msg)=>assert.equal(canonical(a),canonical(b),msg);
const cmd=(s,kind,payload={})=>({campaignId:s.campaignId,branchId:s.branchId,commandId:`realmqa_diff_${s.branchId}_${s.revision}_${kind}`,actorId:'pc_001',origin:'manual-ui',expectedRevision:s.revision,kind,payload});
const forbidden=['Seal Investigation - Rumors of the Veil','Seal Investigation - The Veil Expedition','Breakthrough - The Earth Realm Trial','Delve - Trial Gateway'];
function compare(s){for(const profile of ['balanced','lean','ultra']){const opt={index,profile,query:'I look around quietly',budgetTokens:3500};eq(oldCtx.composeNarratorContext(s,opt),composeNarratorContext(s,opt),'context');assert.ok(!composeNarratorContext(s,opt).text.includes('third such event this year'));}for(const focus of ['all','story','explore'])eq(oldDir.worldDirectorView(s,{focus}),worldDirectorView(s,{focus}),'director');eq(oldCP.canonicalProgressionView(s),canonicalProgressionView(s),'canonical');assert.ok(!canonicalProgressionView(s)?.rows.some(r=>r.eventId==='seal-crack-mount-hua'));assert.ok(!triggerQuestsView(s).rows.some(x=>forbidden.includes(x.id)));for(const realm of ['Mortal Realm','Earth Realm','Heaven Realm'])eq(oldWorld.worldRealmAdmission(s,realm),worldRealmAdmission(s,realm),'admission');}
for(const [i,dir] of dirs.entries())for(const n of readdirSync(dir).filter(n=>n.endsWith('-v2.json')).map(n=>n.slice(0,-8)).sort()){
 const a=new old.CampaignRepository(new old.MemoryStorage()),b=new CampaignRepository(new MemoryStorage()),v1=new CampaignRepository(new MemoryStorage());const read=fmt=>JSON.parse(readFileSync(resolve(dir,n+'-'+fmt+'.json'),'utf8'));
 await a.importBundle(read('v2'));await b.importBundle(read('v2'));await v1.importBundle(read('v1'));let s=(await b.read()).state;eq((await v1.read()).state,s,'V1/V2 actual baseline');eq(await a.read(),await b.read(),'head');compare(s);
 const history=clone({response:s.huaResponse??null,survey:s.sealField??null,cleansing:s.cleansing??null});let executed=0,rejected=0;
 async function go(kind,payload={},expect=true,code){const c=cmd(s,kind,payload),x=await a.dispatch(c),y=await b.dispatch(c);eq(x,y,kind);assert.equal(y.ok,expect,kind+': '+y.code);commands++;executed++;if(!expect){denials++;rejected++;if(code)assert.equal(y.code,code);eq(y.nextState,s,'rejected state');assert.deepEqual(y.events,[]);}else s=y.nextState;return y;}
 // The original archives include terminal/partial cases, so WAIT may fail on a dead character.
 const living=s.actors.pc_001.alive;
 if(living){await go('WAIT',{ticks:1});if(s.worldExploration){await go('WORLD_EXPEDITION_TRAVEL',{toLocation:'Trial Gateway'},false,'WORLD_EXPEDITION_REALM_CROSSING_UNSUPPORTED');await go('WORLD_EXPEDITION_TRAVEL',{toLocation:'Gorge of Rebirth'},false,'WORLD_EXPEDITION_REALM_CROSSING_UNSUPPORTED');}}
 let route=null;
 // Travel from both genuine Mount Hua completed branches, one opted and one legacy unopted case per plan.
 if((i===0&&n.endsWith('-responded-meditated'))||(i===1&&n.endsWith('-survey-responded'))){
  assert.equal(s.actors.pc_001.locationId,'Mount Hua Peak');assert.ok(s.worldExploration);const start=s.logicalTick;route=planWorldExpedition('Mount Hua Peak','Boundary Waystation');assert.equal(route.ticks,412);let localTicks=0;
  for(const toLocation of route.path.slice(1)){const pc=s.actors.pc_001,entry=L[pc.locationId].entryArea;if(entry!==null){const path=routeWithinLocation(pc.locationId,pc.areaId,entry);assert.ok(path);for(const toArea of path.slice(1)){const t=s.logicalTick;await go('MOVE_AREA',{toArea});localTicks+=s.logicalTick-t;}}await go('WORLD_EXPEDITION_TRAVEL',{toLocation});}
  assert.equal(s.logicalTick-start,412+localTicks);assert.equal(s.actors.pc_001.locationId,'Boundary Waystation');assert.equal(s.actors.pc_001.areaId,undefined);await go('WORLD_EXPEDITION_SURVEY');assert.equal(worldRealmAdmission(s,'Earth Realm').ready,false);await go('WORLD_EXPEDITION_TRAVEL',{toLocation:'Trial Gateway'},false,'WORLD_EXPEDITION_REALM_CROSSING_UNSUPPORTED');await go('MEET_NPC',{name:'Trial Warden Kang'},false,'NPC_NOT_PRESENT');
  eq({response:s.huaResponse??null,survey:s.sealField??null,cleansing:s.cleansing??null},history,'historical receipt immutable');
 }
 compare(s);eq(await a.read(),await b.read(),'final head');eq(await a.verifyReplay(),await b.verifyReplay(),'replay');for(const format of ['v1','v2']){const x=await a.exportBundle('branch-main',{format}),y=await b.exportBundle('branch-main',{format});assert.equal(JSON.stringify(x),JSON.stringify(y),'old export bytes');if(route){writeFileSync(resolve(out,`${i===0?'opted':'unopted'}-${n}-${format}.json`),JSON.stringify(y));const r=new CampaignRepository(new MemoryStorage());await r.importBundle(y);eq((await r.read()).state,s,'candidate reload');assert.equal((await r.verifyReplay()).stateHash,(await b.read()).stateHash);}}
 results.push({archive:i===0?'0.60.11':'0.60.10',name:n,commands:executed,denied:rejected,hasMeditationPolicy:!!s.huaCultivation,route:route?{...route,actualArrivalTick:s.logicalTick}:null,finalLocation:s.actors.pc_001.locationId,finalRealm:s.actors.pc_001.realmId,saveV1V2ByteIdentical:true,replayIdentical:true,contextIdentical:true});console.error(`PASS ${i} ${n} (${executed} commands)`);
}
assert.equal(results.length,20);assert.equal(results.filter(r=>r.route).length,4);console.log(JSON.stringify({pass:true,pairs:results.length,commands,denials,legalBoundaryArrivals:4,results},null,2));
