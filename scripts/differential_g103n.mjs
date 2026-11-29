/** Usage: node scripts/differential_g103n.mjs /path/to/alpha59/jianghu-engine */
import assert from 'node:assert/strict';import {resolve} from 'node:path';import {pathToFileURL} from 'node:url';
const base=resolve(process.argv[2]);const next=resolve(new URL('..',import.meta.url).pathname);
const imp=(root,path)=>import(pathToFileURL(resolve(root,'src',path)).href);
const load=async root=>({ambient:await imp(root,'world/canonical-events.js'),quest:await imp(root,'world/canonical-quests.js'),narrative:await imp(root,'world/narrative-adjudication.js'),jobs:await imp(root,'world/contracts.js'),rules:await imp(root,'core/rulesets.js'),repo:await imp(root,'core/repository.js'),registry:await imp(root,'source-systems/data/public-registry.js'),types:await imp(root,'world/quest-condition-index.js'),rng:await imp(root,'core/rng.js'),npc:await imp(root,'world/npc-autonomy.js')});
const a=await load(base),b=await load(next),counts={ambientSchedules:0,questViews:0,narrativeViews:0,contractViews:0,commandResults:0,saveContinuations:0};
const eq=(key,x,y)=>{assert.deepEqual(x,y,key);counts[key]++;};
const ticks=[0,1,199,200,201,399,400,401,499,500,501,599,600,601,699,700,701,799,800,999,1000,1001,1234567,Number.MAX_SAFE_INTEGER-1,Number.MAX_SAFE_INTEGER];
for(const start of ticks)for(const tick of ticks.filter(t=>t>=start))eq('ambientSchedules',a.ambient.ambientSchedule(start,tick),b.ambient.ambientSchedule(start,tick));
const state=await a.rules.initialState();
for(const [storyStart,row] of Object.entries(a.registry.REGISTRY.storyStarts))for(const tracked of [false,true]){
 const s={...state,sourceSystems:{storyStart,tracked:tracked?Object.fromEntries(row.startingQuests.map(q=>[q,{trackedAt:0}])):{}}};
 eq('questViews',a.quest.canonicalQuestView(s),b.quest.canonicalQuestView(s));
 for(const q of Object.keys(a.types.PUBLIC_QUEST_CONDITION_TYPES))eq('narrativeViews',a.narrative.narrativeQuestView(s,q),b.narrative.narrativeQuestView(s,q));
}
for(let j=0;j<3;j++)for(let tick=0;tick<96;tick++){
 const s=structuredClone(state);s.seed=j.toString(16).padStart(32,'0');s.logicalTick=tick;s.worldLife={enabledAt:0};const issuer=a.npc.npcPositionAt('Ferry Captain Yoon',tick,{seed:s.seed});s.actors.pc_001.locationId=issuer.locationId;s.actors.pc_001.areaId=issuer.areaId;s.npcMemory={contacts:{'Ferry Captain Yoon':{visits:1}}};
 for(const active of [null,{id:'market-assistance',acceptedAt:1,fulfilledAt:null},{id:'market-assistance',acceptedAt:1,fulfilledAt:9}]){s.worldContracts={version:1,active,paid:{},earned:0};eq('contractViews',a.jobs.contractOptions(s),b.jobs.contractOptions(s));}
}
const saves=[];
for(const name of ['quest','narrative','job']){
 const old=new a.repo.CampaignRepository(new a.repo.MemoryStorage()),cur=new b.repo.CampaignRepository(new b.repo.MemoryStorage());
 let s=(await old.create({campaignId:`g103n-${name}`,seed:'00000000000000000000000000000001'})).state;await cur.create({campaignId:s.campaignId,seed:s.seed});let seq=0;
 const go=async(kind,payload={},id=`g103n-${name}-${++seq}`)=>{const c={campaignId:s.campaignId,branchId:s.branchId,actorId:'pc_001',origin:'manual-ui',commandId:id,expectedRevision:s.revision,kind,payload};const x=await old.dispatch(c),y=await cur.dispatch(c);eq('commandResults',x,y);assert.ok(x.ok,x.code);s=x.nextState;};
 if(name==='quest'){await go('SOURCE_ATTACH',{storyStart:'Reborn in the Gorge',traits:[],skills:['Qi Circulation']});await go('SOURCE_TRACK_QUEST',{questId:a.quest.FOUNDATION_QUEST});await go('CANON_QUEST_ACCEPT',{questId:a.quest.FOUNDATION_QUEST});let id;for(let n=0;n<100;n++){const candidate=`g103n-breakthrough-${n}`;if((await a.rng.roll({seed:s.seed,branchId:s.branchId,commandId:candidate})).face>=11){id=candidate;break;}}assert.ok(id);await go('BREAKTHROUGH',{},id);}
 if(name==='narrative'){const questId='Spirit Brewing - The First Ferment';await go('SOURCE_ATTACH',{storyStart:'Fish and Fire',traits:[],skills:[]});await go('SOURCE_TRACK_QUEST',{questId});await go('NARRATIVE_QUEST_ATTEST',{questId,note:'Player-reviewed outcome'});}
 await go('WORLD_LIFE_ENABLE');await go('WORLD_EVENTS_ENABLE');
 if(name==='job'){await go('MEET_NPC',{name:'Ferry Captain Yoon'});await go('CONTRACT_ACCEPT',{contractId:'market-assistance'});await go('CONTRACT_FULFILL',{contractId:'market-assistance'});for(let i=0;i<32&&a.npc.npcPositionAt('Ferry Captain Yoon',s.logicalTick,{seed:s.seed}).areaId!==s.actors.pc_001.areaId;i++)await go('WAIT',{ticks:1});await go('CONTRACT_CLAIM',{contractId:'market-assistance'});}
 await go('WAIT',{ticks:800});const head=await old.read();assert.equal((await cur.verifyReplay()).stateHash,head.stateHash);
 for(const format of ['v1','v2']){const target=new b.repo.CampaignRepository(new b.repo.MemoryStorage()),control=new a.repo.CampaignRepository(new a.repo.MemoryStorage());const bundle=await old.exportBundle(s.branchId,{format});assert.equal((await target.importBundle(bundle)).stateHash,head.stateHash);await control.importBundle(bundle);const c={campaignId:s.campaignId,branchId:s.branchId,actorId:'pc_001',origin:'manual-ui',commandId:'g103n-continuation',expectedRevision:s.revision,kind:'WAIT',payload:{ticks:17}};const x=await control.dispatch(c),y=await target.dispatch(c);eq('saveContinuations',x,y);assert.ok(y.ok);assert.equal((await target.verifyReplay()).stateHash,y.stateHash);saves.push({name,format,revision:s.revision,continued:y.revision,hash:y.stateHash});}
}
console.log(JSON.stringify({status:'PASS',counts,saves},null,2));
