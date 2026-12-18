import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {initialState} from '../src/core/rulesets.js';
import {apply,replay,assertState} from '../src/core/kernel.js';
import {canonical,clone} from '../src/core/crypto.js';
import {sealEvent} from '../src/core/event-contracts.js';
import {CampaignRepository,MemoryStorage} from '../src/core/repository.js';
import {getCharacterStart} from '../src/source-systems/character-starts.js';
import {npcPositionAt,localScheduledNPCs} from '../src/world/npc-autonomy.js';
import {routeWithinLocation} from '../src/world/geography.js';
import {WORLD_EXPEDITION_LOCATIONS,planWorldExpedition} from '../src/world/world-exploration.js';
import {JOURNEY_QUESTS,journeyQuestView} from '../src/world/journey-quests.js';

const QUEST='Spirit Farming - The Qi Parasite';
const PREPARATION_ID='qi-parasite-preparation';
const CASE_ID='qi-parasite-local-investigation';
const SITE='Spirit Grain Farmlands';
const AREA='Depleted Zone';
const HO_TAEK='Grain Master Ho Taek';
const attributes={body:13,agility:13,endurance:13,spirit:13,comprehension:13,presence:11};
const cmd=(s,kind,payload={},over={})=>({campaignId:s.campaignId,branchId:s.branchId,
 commandId:`qi_parasite_${s.revision}_${kind}`,actorId:'pc_001',origin:'manual-ui',
 expectedRevision:s.revision,kind,payload,...over});

async function fixture({repo=null}={}){
 const genesis=repo?(await repo.create()).state:await initialState(),events=[];let state=genesis;
 const run=async(kind,payload={},over={})=>{
  const command=cmd(state,kind,payload,over),result=repo?await repo.dispatch(command):await apply(state,command);
  assert.ok(result.ok,`${kind}: ${result.code}`);events.push(...result.events);state=result.nextState;return result;
 };
 const start=getCharacterStart('Hearth and Home');
 await run('CHARACTER_CREATE',{storyStart:start.name,displayName:'Field investigator',
  traits:[...start.requiredTraits,...start.suggestedTraits],skills:[],attributes,
  locationId:start.locationId,areaId:start.areaId});
 return {genesis,events,run,repo,get state(){return state;}};
}
async function moveTo(f,area){
 const pc=f.state.actors.pc_001,path=routeWithinLocation(pc.locationId,pc.areaId,area);
 assert.ok(path,`${pc.locationId} / ${pc.areaId} -> ${area}`);
 for(const target of path.slice(1))await f.run('MOVE_AREA',{toArea:target});
}
async function travelWorldTo(f,to){
 const route=planWorldExpedition(f.state.actors.pc_001.locationId,to);assert.ok(route);
 for(const toLocation of route.path.slice(1)){
  const entry=WORLD_EXPEDITION_LOCATIONS[f.state.actors.pc_001.locationId].entryArea;
  if(entry)await moveTo(f,entry);
  await f.run('WORLD_EXPEDITION_TRAVEL',{toLocation});
 }
}
async function presentHoTaek(f){
 for(let i=0;i<64;i++){
  if(localScheduledNPCs(f.state,{limit:32}).some(npc=>npc.name===HO_TAEK))return;
  await f.run('WAIT',{ticks:1});
 }
 throw Error('Grain Master Ho Taek did not arrive');
}
async function deny(f,kind,payload={},code,over={}){
 const before=canonical(f.state),result=await apply(f.state,cmd(f.state,kind,payload,over));
 assert.equal(result.ok,false,kind);if(code)assert.equal(result.code,code);
 assert.equal(canonical(result.nextState),before);assert.deepEqual(result.events,[]);
}
async function prepareCase(f){
 if(!f.state.journeyQuests)await f.run('JOURNEY_QUESTS_ENABLE');
 if(!f.state.worldExploration)await f.run('WORLD_EXPEDITION_ENABLE');
 if(f.state.npcMemory?.version!==2)await f.run('NPC_NETWORK_ENABLE');
 await travelWorldTo(f,SITE);
 await moveTo(f,AREA);
 await f.run('JOURNEY_QUEST_ACCEPT',{questId:PREPARATION_ID});
 await travelWorldTo(f,'Grain Market Town');
 await presentHoTaek(f);
 const position=npcPositionAt(HO_TAEK,f.state.logicalTick,{seed:f.state.seed});
 assert.equal(position?.locationId,'Grain Market Town');
 assert.equal(position?.areaId,f.state.actors.pc_001.areaId??'');
 await f.run('MEET_NPC',{name:HO_TAEK});
 await travelWorldTo(f,SITE);
 await moveTo(f,AREA);
 await f.run('WORLD_EXPEDITION_SURVEY');
 await f.run('JOURNEY_QUEST_CLAIM',{questId:PREPARATION_ID});
}
const caseRow=f=>journeyQuestView(f.state).find(item=>item.id===CASE_ID);

test('Qi Parasite maps both source objectives to a bounded local investigation and explicit disposition',async()=>{
 const source=JSON.parse(await readFile(new URL('../worldpack/New World.json',import.meta.url),'utf8'));
 const definition=JOURNEY_QUESTS[CASE_ID];
 assert.ok(definition);
 assert.equal(definition.sourceQuest,QUEST);
 assert.equal(definition.scope,'verified-chapter');
 assert.equal(definition.location,SITE);
 assert.deepEqual(Object.keys(source.quests[QUEST].objectives),['find_the_parasites','decide_their_fate']);
 assert.deepEqual(definition.sourceObjectiveIds,Object.keys(source.quests[QUEST].objectives));
 assert.deepEqual(definition.objectives.map(objective=>objective.id),Object.keys(source.quests[QUEST].objectives));
 assert.equal(source.locations[SITE].areas[AREA]!==undefined,true);
});

test('Qi Parasite requires filed preparation, then records the finding and preserve decision without broad effects',async()=>{
 const repository=new CampaignRepository(new MemoryStorage()),f=await fixture({repo:repository});
 await f.run('JOURNEY_QUESTS_ENABLE');
 await f.run('WORLD_EXPEDITION_ENABLE');
 await f.run('NPC_NETWORK_ENABLE');
 await travelWorldTo(f,SITE);await moveTo(f,AREA);
 await deny(f,'JOURNEY_QUEST_ACCEPT',{questId:CASE_ID},'QI_PARASITE_PREPARATION_REQUIRED');
 await prepareCase(f);
 await f.run('JOURNEY_QUEST_ACCEPT',{questId:CASE_ID});
 assert.deepEqual(caseRow(f).objectives.map(objective=>objective.completed),[0,0]);
 await deny(f,'JOURNEY_QUEST_CLAIM',{questId:CASE_ID},'JOURNEY_QUEST_OBJECTIVES_REQUIRED');
 const beforeAssets=canonical({wallets:f.state.wallets,inventories:f.state.inventories,
  sourceInventory:f.state.sourceSystems.inventory,regionalAgriculture:f.state.regionalAgriculture??null});
 await moveTo(f,'Irrigation Hub');
 await deny(f,'SPIRIT_FARMING_PARASITE_PROBE',{},'QI_PARASITE_SITE_REQUIRED');
 await moveTo(f,AREA);
 await f.run('SPIRIT_FARMING_PARASITE_PROBE');
 assert.deepEqual(caseRow(f).objectives.map(objective=>objective.completed),[1,0]);
 await deny(f,'SPIRIT_FARMING_PARASITE_PROBE',{},'QI_PARASITE_PROBE_UNAVAILABLE');
 await deny(f,'SPIRIT_FARMING_PARASITE_DECIDE',{choice:'study'},'QI_PARASITE_CHOICE_INVALID');
 await f.run('SPIRIT_FARMING_PARASITE_DECIDE',{choice:'preserve-for-study'});
 assert.deepEqual(caseRow(f).objectives.map(objective=>objective.completed),[1,1]);
 assert.equal(f.state.qiParasiteCase.disposition.choice,'preserve-for-study');
 assert.deepEqual(canonical({wallets:f.state.wallets,inventories:f.state.inventories,
  sourceInventory:f.state.sourceSystems.inventory,regionalAgriculture:f.state.regionalAgriculture??null}),beforeAssets);
 assert.equal(f.state.questResolution,undefined);
 await f.run('JOURNEY_QUEST_CLAIM',{questId:CASE_ID});
 assert.deepEqual(await replay(f.genesis,f.events),f.state);
 assertState(f.state);
 const head=await repository.read();
 for(const format of ['v1','v2']){
  const target=new CampaignRepository(new MemoryStorage());
  assert.equal((await target.importBundle(await repository.exportBundle('branch-main',{format}))).stateHash,head.stateHash);
  assert.deepEqual((await target.read()).state.qiParasiteCase,f.state.qiParasiteCase);
 }
});

test('Qi Parasite can record local eradication and rejects skipped, repeated, or forged actions',async()=>{
 const f=await fixture();await prepareCase(f);
 await f.run('JOURNEY_QUEST_ACCEPT',{questId:CASE_ID});
 await moveTo(f,AREA);
 await deny(f,'SPIRIT_FARMING_PARASITE_DECIDE',{choice:'eradicate'},'QI_PARASITE_PROBE_REQUIRED');
 await f.run('SPIRIT_FARMING_PARASITE_PROBE');
 await f.run('SPIRIT_FARMING_PARASITE_DECIDE',{choice:'eradicate'});
 assert.equal(f.state.qiParasiteCase.disposition.choice,'eradicate');
 await deny(f,'SPIRIT_FARMING_PARASITE_DECIDE',{choice:'preserve-for-study'},'QI_PARASITE_JOURNEY_REQUIRED');
 const forged=clone(f.state);forged.qiParasiteCase.probe.finding='unverified';
 assert.throws(()=>assertState(forged),/QI_PARASITE_STATE_INVALID/);
 const tampered=f.events.map(event=>clone(event));
 const index=tampered.findIndex(event=>event.kind==='SPIRIT_FARMING_PARASITE_PROBE');
 tampered[index].payload.combatCommand.actorId='npc_999';
 const {eventHash,...body}=tampered[index];tampered[index]=await sealEvent(body);
 await assert.rejects(replay(f.genesis,tampered),/COMBAT_SEMANTIC_REPLAY_DRIFT/);
 assert.deepEqual(await replay(f.genesis,f.events),f.state);
});
