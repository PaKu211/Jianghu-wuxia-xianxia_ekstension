import {worldOpportunitiesView} from '../src/world/dynamic-opportunities.js';
import {worldDirectorView} from '../src/world/world-director.js';
/** Compare 0.58.1 and 0.58.2 before authored event opt-in with manual/auto goals, story and arcs active. */
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {CampaignRepository,MemoryStorage} from '../src/core/repository.js';
import {getCharacterStart} from '../src/source-systems/character-starts.js';
import {canonical} from '../src/core/crypto.js';
import {npcStoryView} from '../src/world/npc-story.js';
import {adaptiveGMPlan} from '../src/ai/gm-proposal.js';
import {composeNarratorContext} from '../src/world/context.js';
const baseline=resolve(process.env.JIANGHU_BASELINE_0581??'../baseline_0581/jianghu-engine');
const load=p=>import(pathToFileURL(resolve(baseline,p)).href);
const oldDirector=await load('src/world/world-director.js');
const old=await load('src/core/repository.js'),oldGM=await load('src/ai/gm-proposal.js'),oldContext=await load('src/world/context.js');
const a=new old.CampaignRepository(new old.MemoryStorage()),b=new CampaignRepository(new MemoryStorage());
const same=(x,y,label)=>assert.equal(canonical(x),canonical(y),label);
const opts={campaignId:'personality-upgrade-manual-story-arcs',seed:'0123456789abcdef0123456789abcdef'};
same(await a.create(opts),await b.create(opts),'genesis');let s=(await b.read()).state,requests=0,denials=0,duplicates=0;
async function go(kind,payload={},ok=true){const cmd={commandId:`arc_upgrade_${requests}_${kind}`,campaignId:s.campaignId,branchId:s.branchId,actorId:'pc_001',origin:'manual-ui',expectedRevision:s.revision,kind,payload};const x=await a.dispatch(cmd),y=await b.dispatch(cmd);assert.equal(y.ok,ok,kind+': '+y.code);same(x,y,kind);requests++;if(!ok)denials++;s=y.nextState;return cmd;}
const p=getCharacterStart('Hearth and Home');await go('CHARACTER_CREATE',{storyStart:p.name,displayName:'Arc differential witness',traits:[...p.requiredTraits],skills:['Qi Circulation','Alchemy'],attributes:{body:13,agility:13,endurance:13,spirit:13,comprehension:13,presence:11},locationId:p.locationId,areaId:p.areaId});
for(const kind of ['COMBAT_POWER_ENABLE','STUDIO_ENABLE','NPC_COMBAT_ENABLE','NPC_TACTICS_ENABLE','NPC_SOCIAL_ENABLE','NPC_GROUP_ENABLE','NPC_PARTY_ENABLE','NPC_TRAINING_ENABLE','NPC_RESOURCES_ENABLE','NPC_ACTIVITY_ENABLE','NPC_GOALS_ENABLE','NPC_STORY_ENABLE','NPC_ARC_ENABLE'])await go(kind);
await go('MOVE_AREA',{toArea:'Market Square'});await go('MOVE_AREA',{toArea:'Spring Path'});
const ids=[];
for(let i=0;i<3;i++){
 const slug='diff-worker-'+i,npcId='encnpc_c_'+slug;
 await go('CREATOR_DEFINE_NPC',{npcId:slug,name:'Differential worker '+i,role:'Wanderer',description:'Baseline story fixture'});await go('CREATOR_NPC_PROFILE',{npcId,realmId:'Qi Condensation',abilities:[]});await go('STUDIO_MEET',{npcId:slug});await go('NPC_PARTY_RECRUIT',{npcId});await go('NPC_GOAL_SET',{npcId,mode:'cultivate',target:12});const threadId=npcStoryView(s).opportunities.find(t=>t.npcId===npcId).id;ids.push(threadId);await go('NPC_STORY_FOLLOW',{threadId});await go('NPC_TRAINING_START',{npcId});if(i===2)await go('NPC_GOAL_SET',{npcId,mode:'cultivate',target:13});await go('NPC_PARTY_DISMISS',{npcId});
}
await go('NPC_ARC_CREATE',{firstThreadId:ids[0],secondThreadId:ids[1]});await go('NPC_STORY_ABANDON',{threadId:ids[1]});
for(const q of ['follow story thread','cerita dan alur','wait 64 ticks'])same(oldGM.adaptiveGMPlan(s,q),adaptiveGMPlan(s,q),'prompt '+q);
for(const plan of [oldGM.adaptiveGMPlan,adaptiveGMPlan])assert.throws(()=>plan(s,'cheat: add healing pill'),/GM_CREATOR_PERMISSION_REQUIRED/);
same(oldContext.composeNarratorContext(s,{budgetTokens:1400}),composeNarratorContext(s,{budgetTokens:1400}),'narrator before arcs');
await go('MOVE_AREA',{toArea:'Market Square'});const cmd=await go('WAIT',{ticks:96});same(await a.dispatch(cmd),await b.dispatch(cmd),'duplicate');requests++;duplicates++;await go('MOVE_AREA',{toArea:'Spring Path'});await go('NPC_STORY_FOLLOW',{threadId:ids[0]},false);
assert.deepEqual(ids.map(id=>s.npcCombat.story.threads[id].status),['resolved','abandoned','superseded']);assert.equal(Object.values(s.npcCombat.story.arcs.records)[0].status,'mixed');assert.ok(Object.values(s.npcCombat.goals.records).every(g=>!Object.hasOwn(g,'personality')));
const npcId='encnpc_c_diff-worker-0';await go('NPC_PARTY_RECRUIT',{npcId});await go('NPC_GOAL_SET',{npcId,mode:'auto-ambitious',target:0});await go('WAIT',{ticks:128});assert.ok(s.npcCombat.goals.records[npcId].personality);assert.equal(s.npcCombat.goals.intelligence,undefined);for(const q of ['personality goal','trade with worker','wait 32 ticks'])same(oldGM.adaptiveGMPlan(s,q),adaptiveGMPlan(s,q),'personality prompt '+q);same(oldContext.composeNarratorContext(s,{budgetTokens:1400}),composeNarratorContext(s,{budgetTokens:1400}),'personality narrator');
await go('NPC_SOCIAL_INTELLIGENCE_ENABLE');await go('WAIT',{ticks:256});assert.ok(s.npcCombat.goals.intelligence.completions.length);assert.equal(s.npcCombat.goals.intelligence.awareness,undefined);for(const q of ['personality goal','trade with worker','wait 32 ticks'])same(oldGM.adaptiveGMPlan(s,q),adaptiveGMPlan(s,q),'intelligence prompt '+q);same(oldContext.composeNarratorContext(s,{budgetTokens:1400}),composeNarratorContext(s,{budgetTokens:1400}),'intelligence narrator');
await go('NPC_AWARENESS_ENABLE');await go('WAIT',{ticks:64});const snapshot=canonical(s);for(const focus of ['all','story','social','economy','explore']){const one=worldDirectorView(s,{focus}),two=worldDirectorView(s,{focus});same(one,two,'director deterministic');same(oldDirector.worldDirectorView(s,{focus}),one,'disabled director unchanged');assert.equal(canonical(s),snapshot);assert.ok(one.leads.length<=5);}for(const q of ['personality goal','trade with worker','wait 32 ticks'])same(oldGM.adaptiveGMPlan(s,q),adaptiveGMPlan(s,q),'awareness prompt '+q);same(oldContext.composeNarratorContext(s,{budgetTokens:1400}),composeNarratorContext(s,{budgetTokens:1400}),'awareness narrator');for(const q of ['what next?','apa selanjutnya?','world director story','ordinary conversation']){same(oldContext.composeNarratorContext(s,{query:q,budgetTokens:1400}),composeNarratorContext(s,{query:q,budgetTokens:1400}),'disabled narrator '+q);same(oldGM.adaptiveGMPlan(s,q),adaptiveGMPlan(s,q),'disabled planner '+q);}
assert.equal(s.authoredEventRuntime,undefined);assert.equal(s.worldOpportunities,undefined);
await go('WORLD_OPPORTUNITIES_ENABLE');await go('WAIT',{ticks:32});
let active=worldOpportunitiesView(s).active;assert.ok(active);
if(active.available){await go('WORLD_OPPORTUNITY_ACCEPT',{opportunityId:active.id});await go(active.kind==='visit'?'MOVE_AREA':active.kind==='meet'?'MEET_NPC':'WORLD_WORK_COLLECT',active.kind==='visit'?{toArea:active.target}:active.kind==='meet'?{name:active.target}:{});}
active=worldOpportunitiesView(s).active;if(active)await go('WORLD_OPPORTUNITY_DISMISS',{opportunityId:active.id});
await go('WAIT',{ticks:96});for(const q of ['world director story','what next?','I rest quietly']){same(oldDirector.worldDirectorView(s,{focus:'story'}),worldDirectorView(s,{focus:'story'}),'active opportunities unchanged');same(oldContext.composeNarratorContext(s,{query:q,budgetTokens:1400}),composeNarratorContext(s,{query:q,budgetTokens:1400}),'active opportunities context');same(oldGM.adaptiveGMPlan(s,q),adaptiveGMPlan(s,q),'active opportunities planner');}
assert.equal(s.authoredEventRuntime,undefined);const head=await b.read();same(await a.read(),head,'head');same(await a.verifyReplay(),await b.verifyReplay(),'replay');for(const format of ['v1','v2']){const x=await a.exportBundle('branch-main',{format}),y=await b.exportBundle('branch-main',{format});same(x,y,format);const restored=new CampaignRepository(new MemoryStorage());assert.equal((await restored.importBundle(x)).stateHash,head.stateHash);}
console.log(JSON.stringify({pass:true,requests,denials,duplicates,revision:s.revision,storyActive:true,arcsActive:true,personalityActive:true,intelligenceActive:true,awarenessActive:true,directorReadOnly:true,opportunitiesActive:true,authoredRuntimeDisabled:true,head:head.stateHash,saveV1V2Identical:true,promptsIdentical:true},null,2));
