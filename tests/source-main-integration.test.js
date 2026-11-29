import test from 'node:test';
import assert from 'node:assert/strict';
import {CampaignRepository,MemoryStorage} from '../src/core/repository.js';
import {initialState} from '../src/core/rulesets.js';
import {preview,apply,replay} from '../src/core/kernel.js';
import {REGISTRY,SOURCE_SHA256} from '../src/source-systems/data/public-registry.js';
import {SOURCE_FORMAT,assertSourceState} from '../src/source-systems/canonical-source.js';

const START='A Seat at the Table';
const QUEST='Culinary Dao - The Rare Ingredient';
function cmd(record,kind,payload,commandId=kind+'_'+record.state.revision){return {
 commandId,campaignId:record.state.campaignId,branchId:record.state.branchId,actorId:'pc_001',
 expectedRevision:record.state.revision,kind,payload,origin:'manual-ui'};}
async function fresh(){const repo=new CampaignRepository(new MemoryStorage());return {repo,record:await repo.create()};}
async function commit(repo,record,kind,payload){
 const result=await repo.dispatch(cmd(record,kind,payload));assert.equal(result.ok,true,`${kind}: ${result.code}`);
 return await repo.read(record.state.branchId);
}
async function attach(repo,record,traits=[],skills=[]){return commit(repo,record,'SOURCE_ATTACH',{storyStart:START,traits,skills});}

// Legacy save and its public hash remain unchanged if no source action is chosen.
test('M70-01 main legacy genesis is bytewise unchanged without opt-in',async()=>{
 const {repo,record}=await fresh();const initial=await initialState();
 assert.deepEqual(record.state,initial);
 assert.equal(Object.hasOwn(record.state,'sourceSystems'),false);
 assert.equal((await repo.verifyReplay('branch-main')).ok,true);
});
test('M70-02 source story attaches into MAIN repo event and keeps legacy map/realm/items unchanged',async()=>{
 const {repo,record}=await fresh();const after=await attach(repo,record);
 assert.equal(after.state.revision,1);
 assert.equal(after.event.kind,'SOURCE_ATTACH');
 assert.equal(after.state.sourceSystems.format,SOURCE_FORMAT);
 assert.equal(after.state.sourceSystems.sourceHash,SOURCE_SHA256);
 assert.equal(after.state.sourceSystems.inventory['Spirit Wok'],1);
 assert.equal(after.state.sourceSystems.inventory['Spirit Stones'],30);
 assert.deepEqual(after.state.inventories,record.state.inventories);
 assert.deepEqual(after.state.actors,record.state.actors);
 assert.equal(after.state.sourceSystems.tracked[QUEST],undefined);
 assert.equal((await repo.verifyReplay()).ok,true);
});
test('M70-03 source equip is committed via canonical event and equipment is owned',async()=>{
 const {repo,record}=await fresh();let r=await attach(repo,record);
 r=await commit(repo,r,'SOURCE_EQUIP',{itemId:'Spirit Wok'});
 assert.equal(r.state.sourceSystems.equipped.tool,'Spirit Wok');
 assert.equal((await repo.verifyReplay()).revision,2);
 const re=await repo.dispatch(cmd(r,'SOURCE_EQUIP',{itemId:'Spirit Wok'}));
 assert.equal(re.ok,false);assert.equal(re.code,'SOURCE_ALREADY_EQUIPPED');
 const same=await repo.read();assert.equal(same.state.revision,2);
 r=await commit(repo,r,'SOURCE_UNEQUIP',{slot:'tool'});
 assert.deepEqual(r.state.sourceSystems.equipped,{});
});
test('M70-04 unowned equipment is rejected with no revisions written',async()=>{
 const {repo,record}=await fresh();const r=await attach(repo,record);
 const beforeHash=r.stateHash;
 const result=await repo.dispatch(cmd(r,'SOURCE_EQUIP',{itemId:'Abyssal Shadow Cloak'}));
 assert.equal(result.ok,false);assert.equal(result.code,'EQUIPMENT_NOT_OWNED_OR_SLOT_MISMATCH');
 assert.equal((await repo.read()).stateHash,beforeHash);
});
test('M70-05 quest tracking + observations are canonical events but never quest completion',async()=>{
 const {repo,record}=await fresh();let r=await attach(repo,record);
 r=await commit(repo,r,'SOURCE_TRACK_QUEST',{questId:QUEST});
 assert.equal(r.state.sourceSystems.tracked[QUEST].trackedAt,2);
 r=await commit(repo,r,'SOURCE_RECORD_OBSERVATION',{questId:QUEST,kind:'OTHER',text:'I visited the market.'});
 assert.equal(r.state.sourceSystems.observations[0].text,'I visited the market.');
 assert.equal(r.state.sourceSystems.observations[0].retracted,false);
 assert.equal(Object.hasOwn(r.state.sourceSystems,'questCompleted'),false);
 r=await commit(repo,r,'SOURCE_RETRACT_OBSERVATION',{noteId:'note_3'});
 assert.equal(r.state.sourceSystems.observations[0].retracted,true);
 r=await commit(repo,r,'SOURCE_UNTRACK_QUEST',{questId:QUEST});
 assert.equal(Object.keys(r.state.sourceSystems.tracked).length,0);
 assert.equal((await repo.verifyReplay()).revision,5);
});
test('M70-06 unrevealed quest and player-input claims cannot be accepted as finished',async()=>{
 const {repo,record}=await fresh();let r=await attach(repo,record);
 for(const [kind,payload] of [
  ['SOURCE_TRACK_QUEST',{questId:'A Secret Impossible Quest'}],
  ['SOURCE_RECORD_OBSERVATION',{questId:QUEST,kind:'OTHER',text:'I win'}],
  ['SOURCE_TRACK_QUEST',{questId:QUEST,completed:true}],
  ['SOURCE_ATTACH',{storyStart:START,traits:[],skills:[]}],
  ['SOURCE_GRANT_REWARD',{questId:QUEST}]
 ]){
  const result=await repo.dispatch(cmd(r,kind,payload,'reject_'+kind));
  assert.equal(result.ok,false,kind);
 }
 assert.equal((await repo.read()).state.revision,1);
});
test('M70-07 manual action origin gate and actor gate deny forged authority',async()=>{
 const {repo,record}=await fresh();
 const bad=cmd(record,'SOURCE_ATTACH',{storyStart:START,traits:[],skills:[]});
 assert.equal(preview(record.state,{...bad,origin:'ai-model'}).ok,false);
 assert.equal(preview(record.state,{...bad,origin:'system-admin'}).ok,false);
 assert.equal(preview(record.state,{...bad,actorId:'npc_001'}).ok,false);
 assert.equal((await repo.read()).state.revision,0);
});
test('M70-08 attachment blocked for established campaigns to prevent retroactive loot',async()=>{
 const {repo,record}=await fresh();const old=await commit(repo,record,'WAIT',{ticks:1});
 const blocked=await repo.dispatch(cmd(old,'SOURCE_ATTACH',{storyStart:START,traits:[],skills:[]}));
 assert.equal(blocked.ok,false);assert.equal(blocked.code,'SOURCE_ATTACH_REQUIRES_GENESIS');
});
test('M70-09 learned ability is source-gated; actor Qi never debited on rejection',async()=>{
 const {repo,record}=await fresh();const r=await attach(repo,record,['Ancient Soul Regression']);
 assert.ok(r.state.sourceSystems.learnedAbilities.includes('Spirit Sense'));
 const b=await repo.dispatch(cmd(r,'SOURCE_ACTIVATE_ABILITY',{name:'Spirit Sense'}));
 assert.equal(b.ok,false);assert.equal(b.code,'ABILITY_REQUIREMENT_UNMET');
 assert.equal((await repo.read()).state.actors.pc_001.qi,100);
 const c=await repo.dispatch(cmd(r,'SOURCE_ACTIVATE_ABILITY',{name:'Abyssal Grasp'}));
 assert.equal(c.ok,false);assert.equal(c.code,'ABILITY_NOT_LEARNED');
});
test('M70-10 source action and normal WAIT share one chronological journal',async()=>{
 const {repo,record}=await fresh();let r=await attach(repo,record);
 r=await commit(repo,r,'WAIT',{ticks:4});
 r=await commit(repo,r,'SOURCE_TRACK_QUEST',{questId:QUEST});
 r=await commit(repo,r,'MEDITATE',{});
 assert.equal(r.state.revision,4);assert.equal(r.state.logicalTick,5);
 assert.equal((await repo.verifyReplay()).revision,4);
});
test('M70-11 original source catalog inventory never mutates world JSON',async()=>{
 const {repo,record}=await fresh();await attach(repo,record);
 assert.equal(REGISTRY.storyStarts[START].startingItems[0].quantity,1);
 assert.equal(REGISTRY.itemTypes['Spirit Wok'].name,'Spirit Wok');
});
test('M70-12 replay, v1 and v2 export/import preserve source state',async()=>{
 const {repo,record}=await fresh();let r=await attach(repo,record);
 r=await commit(repo,r,'SOURCE_EQUIP',{itemId:'Spirit Wok'});
 r=await commit(repo,r,'SOURCE_TRACK_QUEST',{questId:QUEST});
 r=await commit(repo,r,'SOURCE_RECORD_OBSERVATION',{questId:QUEST,kind:'OTHER',text:'Source note'});
 for(const format of ['v1','v2']){
  const bundle=await repo.exportBundle('branch-main',{format});
  const newRepo=new CampaignRepository(new MemoryStorage());
  const restored=await newRepo.importBundle(bundle);
  assert.deepEqual(restored.state,r.state);
  assert.equal((await newRepo.verifyReplay()).ok,true);
 }
});
test('M70-13 fork of source-history is isolated, and replays',async()=>{
 const {repo,record}=await fresh();let r=await attach(repo,record);
 r=await commit(repo,r,'SOURCE_TRACK_QUEST',{questId:QUEST});
 const branch=await repo.fork({fromBranchId:'branch-main',fromRevision:1,newBranchId:'branch-other'});
 assert.equal(branch.state.sourceSystems.tracked[QUEST],undefined);
 await commit(repo,branch,'SOURCE_EQUIP',{itemId:'Spirit Wok'});
 assert.equal((await repo.read()).state.sourceSystems.tracked[QUEST].trackedAt,2);
 assert.equal((await repo.verifyReplay('branch-other')).ok,true);
});
test('M70-14 reject malformed commands without losing the authoritative head',async()=>{
 const {repo,record}=await fresh();let r=await attach(repo,record);
 const previous=r.stateHash;
 for(const [i,payload] of [
  {questId:QUEST,kind:'OTHER',text:''},
  {questId:QUEST,kind:'BAD',text:'story'},
  {questId:QUEST,kind:'OTHER',text:'I won',reward:true},
 ].entries()){
  const bad=await repo.dispatch(cmd(r,'SOURCE_RECORD_OBSERVATION',payload,'bad_'+i));
  assert.equal(bad.ok,false);
 }
 assert.equal((await repo.read()).stateHash,previous);
});
test('M70-15 illegal patches rejected on source-owned root and existing legacy keys',async()=>{
 const {repo,record}=await fresh();const r=await attach(repo,record);
 const corrupt=structuredClone(r.event);
 corrupt.payload.changes[0].path=['forbiddenPrivilegedField'];
 await assert.rejects(()=>replay(record.state,[corrupt]));
});
test('M70-16 replay remains valid past physical delta checkpoint boundary',async()=>{
 const {repo,record}=await fresh();let r=await attach(repo,record);
 for(let i=0;i<19;i++)r=await commit(repo,r,'WAIT',{ticks:1});
 assert.equal(r.state.revision,20);
 assert.equal((await repo.verifyReplay()).ok,true);
 assert.equal((await repo.readRevision('branch-main',16)).state.sourceSystems.storyStart,START);
});
test('M70-17 source attach resolves against every publicly declared storyStart',async()=>{
 // Preview only; each start must be source-backed and never create story rewards in root.
 const snapshot=await initialState();
 let n=0;
 for(const name of Object.keys(REGISTRY.storyStarts)){
  const p=preview(snapshot,{...cmd({state:snapshot},'SOURCE_ATTACH',{storyStart:name,traits:[],skills:[]},'unique_'+n),expectedRevision:0});
  assert.equal(p.ok,true,`${name}: ${p.code}`);n++;
 }
 assert.equal(n,94);
});
test('M70-18 failed source transaction leaves old head reachable and permits safe retry',async()=>{
 const {repo,record}=await fresh();let r=await attach(repo,record);
 const oldHash=r.stateHash,command=cmd(r,'SOURCE_TRACK_QUEST',{questId:QUEST},'retry-track');
 repo.storage.failOn='head/branch-main';
 await assert.rejects(()=>repo.dispatch(command),/INJECTED_STORAGE_FAILURE/);
 repo.storage.failOn=null;
 assert.equal((await repo.read()).stateHash,oldHash);
 const recovered=await repo.dispatch(command);
 assert.equal(recovered.ok,true);
 assert.equal((await repo.verifyReplay()).revision,2);
});
test('M70-19 source duplicate command is idempotent; changed payload conflicts',async()=>{
 const {repo,record}=await fresh();const r=await attach(repo,record);
 const command=cmd(r,'SOURCE_EQUIP',{itemId:'Spirit Wok'},'equip-once');
 const yes=await repo.dispatch(command);assert.equal(yes.ok,true);
 const same=await repo.dispatch(command);assert.equal(same.duplicate,true);
 assert.equal((await repo.read()).state.revision,2);
 const changed=await repo.dispatch({...command,payload:{itemId:"Chef's Qi Apron"}});
 assert.equal(changed.code,'COMMAND_ID_CONFLICT');
 assert.equal((await repo.read()).state.revision,2);
});
test('M70-20 imported source state fails closed when a forged quest-completed field appears',async()=>{
 const {repo,record}=await fresh();const r=await attach(repo,record);
 const state=structuredClone(r.state);state.sourceSystems.questCompleted=true;
 assert.throws(()=>assertSourceState(state),/SOURCE_STATE_INVALID/);
});
test('M70-21 source ability use cannot be forged by patching learnedAbilities',async()=>{
 const {repo,record}=await fresh();const r=await attach(repo,record);
 const state=structuredClone(r.state);state.sourceSystems.learnedAbilities.push('Abyssal Grasp');
 assert.throws(()=>assertSourceState(state),/SOURCE_STATE_INVALID/);
});
test('M70-22 source inventory cannot be forged or altered through a synthetic checkpoint',async()=>{
 const {repo,record}=await fresh();const r=await attach(repo,record);
 const state=structuredClone(r.state);state.sourceSystems.inventory['Spirit Wok']=999;
 assert.throws(()=>assertSourceState(state),/SOURCE_STATE_INVALID/);
});
test('M70-23 source observations cap is strict and every note remains replayable',async()=>{
 const {repo,record}=await fresh();let r=await attach(repo,record);
 r=await commit(repo,r,'SOURCE_TRACK_QUEST',{questId:QUEST});
 for(let i=0;i<48;i++)r=await commit(repo,r,'SOURCE_RECORD_OBSERVATION',{questId:QUEST,kind:'OTHER',text:`Note ${i+1}`});
 assert.equal(r.state.sourceSystems.observations.length,48);
 const denied=await repo.dispatch(cmd(r,'SOURCE_RECORD_OBSERVATION',{questId:QUEST,kind:'OTHER',text:'49'}));
 assert.equal(denied.ok,false);assert.equal(denied.code,'SOURCE_OBSERVATION_INVALID');
 assert.equal((await repo.verifyReplay()).revision,50);
});
test('M70-24 legacy v1 export and migration remain compatible without opting in',async()=>{
 const {repo,record}=await fresh();const r=await commit(repo,record,'WAIT',{ticks:3});
 const wrapper=await repo.exportBundle('branch-main',{format:'v1'});
 const dest=new CampaignRepository(new MemoryStorage());const loaded=await dest.importBundle(wrapper);
 assert.deepEqual(loaded.state,r.state);
 assert.equal(Object.hasOwn(loaded.state,'sourceSystems'),false);
});
test('M70-25 SOURCE_* cannot be spoofed through GM JSON whitelisted actions',async()=>{
 const {parseGMJSON} = await import('../src/ai/gm-orchestrator.js');
 // Deliberate parser incompatibility is acceptable: no SOURCE_* action may pass.
 try{
  const candidate=parseGMJSON(JSON.stringify({version:1,action:{kind:'SOURCE_ATTACH',payload:{storyStart:START,traits:[],skills:[]}}}));
  assert.notEqual(candidate?.action?.kind,'SOURCE_ATTACH');
 }catch(error){assert.match(String(error),/GM_ACTION_FORBIDDEN|GM_INVALID|GM_/);}
});
test('M70-26 all 94 source story starts can be committed and replayed on the real main kernel',async()=>{
 let n=0;
 for(const storyStart of Object.keys(REGISTRY.storyStarts)){
  const {repo,record}=await fresh();
  const result=await repo.dispatch(cmd(record,'SOURCE_ATTACH',{storyStart,traits:[],skills:[]},'start_'+n));
  assert.equal(result.ok,true,`${storyStart}: ${result.code}`);
  const current=await repo.read();
  assert.equal(current.state.sourceSystems.storyStart,storyStart);
  assert.equal(current.state.sourceSystems.startRevision,1);
  assert.equal((await repo.verifyReplay()).ok,true);
  assert.deepEqual(current.state.inventories,record.state.inventories);
  assert.deepEqual(current.state.actors,record.state.actors);
  n++;
 }
 assert.equal(n,94);
});
