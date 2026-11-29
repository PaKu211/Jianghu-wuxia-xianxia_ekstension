import test from 'node:test';
import assert from 'node:assert/strict';
import {CampaignRepository,MemoryStorage} from '../src/core/repository.js';
import {replay,assertState} from '../src/core/kernel.js';
import {canonical,hashObject} from '../src/core/crypto.js';
import {getExtendedStart,requiredTraitsV2} from '../src/source-systems/extended-starts.js';
import {sourceAbilityProfile} from '../src/source-systems/ability-profile.js';
import {WORLD_WORK_JOBS} from '../src/world/world-work.js';
import {WORLD_EXPEDITION_LOCATIONS,planWorldExpedition} from '../src/world/world-exploration.js';
import {routeWithinLocation} from '../src/world/geography.js';
import {npcPositionAt,localScheduledNPCs} from '../src/world/npc-autonomy.js';

const attrs={body:13,agility:13,endurance:13,spirit:13,comprehension:13,presence:11};
const command=(s,kind,payload={},over={})=>({campaignId:s.campaignId,branchId:s.branchId,commandId:`world_work_i_${s.revision}_${kind}`,actorId:'pc_001',origin:'manual-ui',expectedRevision:s.revision,kind,payload,...over});
function creation(name){const p=getExtendedStart(name);return {version:2,storyStart:name,displayName:'World work witness',traits:[...new Set([...requiredTraitsV2(name),...p.suggestedTraits])],skills:[...p.suggestedSkills],attributes:{...attrs},realmId:p.suggestedRealm,locationId:p.locationId,areaId:p.areaOptions[0]??null};}
async function fixture(name){const storage=new MemoryStorage(),repo=new CampaignRepository(storage),record=await repo.createCharacter({},creation(name));let state=record.state;
 const run=async(kind,payload={},over={})=>{const result=await repo.dispatch(command(state,kind,payload,over));assert.ok(result.ok,`${name} ${kind}: ${result.code}`);state=result.nextState;return result;};
 return {repo,storage,record,run,get state(){return state;},set state(s){state=s;}};
}
async function move(f,area){if(area===null||area===undefined||area===''){assert.equal(f.state.actors.pc_001.areaId,undefined);return;}const p=f.state.actors.pc_001,path=routeWithinLocation(p.locationId,p.areaId,area);assert.ok(path,`${p.locationId}: ${p.areaId} -> ${area}`);for(const toArea of path.slice(1))await f.run('MOVE_AREA',{toArea});}
async function travel(f,to){const p=planWorldExpedition(f.state.actors.pc_001.locationId,to);assert.ok(p,'A real same-realm itinerary is required');for(const toLocation of p.path.slice(1)){await move(f,WORLD_EXPEDITION_LOCATIONS[f.state.actors.pc_001.locationId].entryArea);await f.run('WORLD_EXPEDITION_TRAVEL',{toLocation});}}
async function attend(f,job,{meet=false}={}){for(let i=0;i<24;i++){const pos=npcPositionAt(job.issuer,f.state.logicalTick,{seed:f.state.seed});assert.equal(pos.locationId,job.locationId);await move(f,pos.areaId||null);if(!localScheduledNPCs(f.state,{limit:32}).some(n=>n.name===job.issuer))continue;if(meet&&!f.state.npcMemory.contacts[job.issuer])await f.run('MEET_NPC',{name:job.issuer});else return;}assert.fail('Employer attendance did not converge');}
async function openWork(f,job){await f.run('WORLD_EXPEDITION_ENABLE');await f.run('NPC_NETWORK_ENABLE');await f.run('WORLD_WORK_ENABLE');await travel(f,job.locationId);await attend(f,job,{meet:true});}
async function cycle(f,jobId,ticks){const job=WORLD_WORK_JOBS[jobId];await attend(f,job);await f.run('WORLD_WORK_ACCEPT',{jobId});await attend(f,job);const before=f.state.wallets.pc_001.spirit_stones;await f.run('WORLD_WORK_SHIFT',{ticks});assert.equal(f.state.wallets.pc_001.spirit_stones,before,'Work first creates earned wages, not a double credit');await attend(f,job);const c=command(f.state,'WORLD_WORK_COLLECT'),r=await f.run('WORLD_WORK_COLLECT');assert.equal(f.state.wallets.pc_001.spirit_stones,before+ticks/32*4);const h=await hashObject(f.state);assert.equal((await f.repo.dispatch(c)).duplicate,true);assert.equal((await f.repo.read()).stateHash,h);return r;}

test('WORKI01 admitted zero-wallet Earth and Heaven openings fund absent skills through local work, repeat claims and save/import/replay',async()=>{
 for(const [name,jobId,realm] of [['Array Breaker','stillwater-dock-service','Earth Realm'],["The Grader's Eye",'godfall-market-service','Heaven Realm']]){
  const f=await fixture(name),job=WORLD_WORK_JOBS[jobId],origin=structuredClone(f.state.sourceSystems.originV2);assert.equal(f.state.wallets.pc_001.spirit_stones,0);assert.equal(WORLD_EXPEDITION_LOCATIONS[f.state.actors.pc_001.locationId].realm,realm);assert.equal(f.state.sourceSystems.selectedSkills.includes('Meditation'),false);await openWork(f,job);assert.equal(f.state.wallets.pc_001.spirit_stones,0);
  await cycle(f,jobId,128);await cycle(f,jobId,32);assert.equal(f.state.wallets.pc_001.spirit_stones,20);
  await f.run('SKILL_LEARN',{name:'Meditation'});assert.equal(f.state.wallets.pc_001.spirit_stones,0);assert.equal(f.state.skillLearning.spent,20);assert.ok(f.state.skillLearning.lessons.Meditation);assert.equal(sourceAbilityProfile(f.state).skills.Meditation>=0,true);
  await f.run('SOURCE_TRAIN_SKILL',{name:'Meditation'});await f.run('SOURCE_TRAIN_SKILL',{name:'Meditation'});assert.equal(f.state.sourceSystems.training.Meditation.sessions,2);
  await cycle(f,jobId,128);await cycle(f,jobId,32);assert.equal(f.state.wallets.pc_001.spirit_stones,20);assert.deepEqual(f.state.sourceSystems.originV2,origin);assertState(f.state);
  const head=await f.repo.read();assert.equal((await f.repo.verifyReplay()).stateHash,head.stateHash);
  for(const format of ['v1','v2']){const target=new CampaignRepository(new MemoryStorage()),imported=await target.importBundle(await f.repo.exportBundle('branch-main',{format}));assert.equal(imported.stateHash,head.stateHash);const result=await target.dispatch(command(imported.state,'WAIT',{ticks:1}));assert.ok(result.ok,result.code);assert.equal(result.nextState.wallets.pc_001.spirit_stones,20);assert.deepEqual(result.nextState.sourceSystems.originV2,origin);}
 }
});

test('WORKI02 actual Earth Immortal origin can fund the whole remaining minimum major-fee ladder through repeat work',async()=>{
 const f=await fixture('Three Shadows at Dusk'),jobId='stillwater-dock-service',job=WORLD_WORK_JOBS[jobId],feeTotal=[200,300,400,500,600].reduce((a,b)=>a+b,0);assert.equal(f.state.actors.pc_001.realmId,'Earth Immortal');assert.equal(f.state.wallets.pc_001.spirit_stones,1500);assert.ok(f.state.wallets.pc_001.spirit_stones<feeTotal);
 await openWork(f,job);let cycles=0;while(f.state.wallets.pc_001.spirit_stones<feeTotal){await cycle(f,jobId,128);cycles++;assert.ok(cycles<=32);}
 assert.equal(cycles,32);assert.equal(f.state.wallets.pc_001.spirit_stones,2012);assert.equal(f.state.higherCultivation.step,1);assert.equal(f.state.higherCultivation.attempts,0);assert.equal(f.state.higherCultivation.feesSpent,0);assert.equal(f.state.sourceSystems.training['Qi Circulation'],undefined);assert.ok(sourceAbilityProfile(f.state).characterLevel===1,'Work income does not invent training or character XP');assert.equal((await f.repo.verifyReplay()).stateHash,await hashObject(f.state));
 // Independent wages remain possible after the affordability threshold. This
 // provides a concrete repeatable path for study and failed breakthrough costs.
 await cycle(f,jobId,32);assert.equal(f.state.wallets.pc_001.spirit_stones,2016);
});

test('WORKI03 earned pay is atomic across failed publication, exact retry, duplicate and rehashed replay tampering',async()=>{
 const f=await fixture('Array Breaker'),jobId='stillwater-dock-service',job=WORLD_WORK_JOBS[jobId];await openWork(f,job);await f.run('WORLD_WORK_ACCEPT',{jobId});await attend(f,job);await f.run('WORLD_WORK_SHIFT',{ticks:128});await attend(f,job);const before=f.state,c=command(before,'WORLD_WORK_COLLECT');assert.equal(before.wallets.pc_001.spirit_stones,0);
 f.storage.failOn='head/branch-main';await assert.rejects(f.repo.dispatch(c),/INJECTED_STORAGE_FAILURE/);f.storage.failOn=null;assert.equal((await f.repo.read()).stateHash,await hashObject(before));
 const result=await f.repo.dispatch(c);assert.ok(result.ok,result.code);f.state=result.nextState;assert.equal(f.state.wallets.pc_001.spirit_stones,16);assert.equal((await f.repo.dispatch(c)).duplicate,true);assert.deepEqual(await replay(before,result.events),f.state);
 for(const edit of [e=>delete e.payload.combatCommand,e=>e.payload.changes.push({path:['wallets','pc_001','spirit_stones'],op:'set',value:1600}),e=>e.payload.combatCommand.payload={free:true}]){const e=structuredClone(result.events[0]);edit(e);delete e.eventHash;e.eventHash=await hashObject(e);await assert.rejects(replay(before,[e]));}
 const snapshot=canonical(f.state),duplicateClaim=await f.repo.dispatch(command(f.state,'WORLD_WORK_COLLECT'));assert.equal(duplicateClaim.ok,false);assert.equal(canonical((await f.repo.read()).state),snapshot);
});
