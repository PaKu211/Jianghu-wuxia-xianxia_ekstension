import test from 'node:test';
import assert from 'node:assert/strict';
import {initialState} from '../src/core/rulesets.js';
import {apply,replay,assertState} from '../src/core/kernel.js';
import {CampaignRepository,MemoryStorage} from '../src/core/repository.js';
import {roll} from '../src/core/rng.js';
import {canonical,hashObject} from '../src/core/crypto.js';
import {listExtendedStarts,getExtendedStart,requiredTraitsV2} from '../src/source-systems/extended-starts.js';
import {cumulativeSkillXP} from '../src/source-systems/training.js';
import {sourceAbilityProfile} from '../src/source-systems/ability-profile.js';
import {mortalOriginStartStep,assertMortalOriginCultivation} from '../src/source-systems/origin-cultivation.js';
import {higherCultivationView,assertHigherCultivation,HIGHER_REALMS} from '../src/source-systems/higher-cultivation.js';

const attrs={body:13,agility:13,endurance:13,spirit:13,comprehension:13,presence:11},clone=structuredClone;
function payload(name,realmId=undefined){const p=getExtendedStart(name),realm=realmId??p.suggestedRealm;return {version:2,storyStart:name,displayName:'Origin progression',traits:requiredTraitsV2(name,realm),skills:['Qi Circulation','Meditation','Commerce'],attributes:{...attrs},locationId:p.locationId,areaId:p.areaOptions[0]??null,realmId:realm};}
function command(s,kind,data={},over={}){return {campaignId:s.campaignId,branchId:s.branchId,commandId:`origin_${s.revision}_${kind}`,actorId:'pc_001',origin:'manual-ui',expectedRevision:s.revision,kind,payload:data,...over};}
async function face(s,wanted){for(let i=0;i<200;i++){const commandId=`origin_face_${s.revision}_${wanted}_${i}`;if((await roll({seed:s.seed,branchId:s.branchId,commandId})).face===wanted)return commandId;}throw Error('FIXED_ROLL_NOT_FOUND');}

test('ORIGIN01 every mortal origin tier can earn its next substage, without retroactive training or prior breakthrough history',async()=>{
 for(const realm of ['Foundation Establishment','Core Formation','Nascent Soul','Spirit Severing','Dao Seeking']){
  const p=listExtendedStarts().find(p=>p.realmOptions.includes(realm)&&p.condition==='ordinary');assert.ok(p);const genesis=await initialState();let s=genesis;const events=[];
  const go=async(kind,data={})=>{const r=await apply(s,command(s,kind,data));assert.ok(r.ok,`${realm} ${kind}: ${r.code}`);s=r.nextState;events.push(...r.events);return r;};
  await go('CHARACTER_CREATE_V2',payload(p.name,realm));const origin=clone(s.sourceSystems.originV2),receipt=clone(s.characterStart),startStep=mortalOriginStartStep(realm);assert.equal(s.sourceCultivation.step,startStep);assert.deepEqual(s.sourceSystems.training,{});
  const denied=await apply(s,command(s,'CULTIVATION_ADVANCE'));assert.equal(denied.ok,false);assert.equal(denied.code,'CULTIVATION_PRACTICE_REQUIRED');
  const sessions=Math.ceil(cumulativeSkillXP(2+startStep)/50);for(let i=0;i<sessions;i++)await go('SOURCE_TRAIN_SKILL',{name:'Qi Circulation'});
  while(s.actors.pc_001.cultivationProgress<100)await go('MEDITATE');const before=s;await go('CULTIVATION_ADVANCE');
  assert.equal(s.sourceCultivation.step,startStep+1);assert.equal(s.sourceCultivation.startStep,startStep);assert.equal(s.sourceCultivation.startTick,0);assert.equal(s.sourceCultivation.lastAdvanceTick,before.logicalTick+1);assert.equal(s.actors.pc_001.realmId,realm);assert.equal(s.actors.pc_001.qi,before.actors.pc_001.qi-40);assert.deepEqual(s.sourceSystems.originV2,origin);assert.deepEqual(s.characterStart,receipt);assertMortalOriginCultivation(s);assertState(s);assert.deepEqual(await replay(genesis,events),s);
 }
});

test('ORIGIN02 higher origin advances and fails a real major attempt, exact fees and origin proof survive storage, replay, import and fork',async()=>{
 const storage=new MemoryStorage(),repo=new CampaignRepository(storage),record=await repo.createCharacter({},payload('The Verdict Tree'));let s=record.state;
 const go=async(kind,data={},over={})=>{const r=await repo.dispatch(command(s,kind,data,over));assert.ok(r.ok,`${kind}: ${r.code}`);s=r.nextState;return r;};
 const origin=clone(s.sourceSystems.originV2),receipt=clone(s.characterStart);assert.equal(s.higherCultivation.step,1);assert.equal(s.higherCultivation.origin.startStep,1);assert.equal(s.higherCultivation.attempts,0);assert.equal(s.higherCultivation.feesSpent,0);assert.equal(s.sourceCultivation,undefined);
 for(const [name,level] of [['Qi Circulation',30],['Meditation',13]])for(let i=0;i<Math.ceil(cumulativeSkillXP(level)/50);i++)await go('SOURCE_TRAIN_SKILL',{name});
 await go('SOURCE_LEARN_ABILITY',{name:'Qi Circulation - Emergency Meridian Reset'});
 const repair=async()=>{while(s.actors.pc_001.meridianIntegrity<90){const used=s.sourceSystems.lastUsed['Qi Circulation - Emergency Meridian Reset'];if(used!==undefined&&s.logicalTick+1-used<3)await go('WAIT',{ticks:3-(s.logicalTick+1-used)});await go('COMBAT_CAST',{name:'Qi Circulation - Emergency Meridian Reset'});}};
 const prepare=async()=>{const next=higherCultivationView(s).next;while(s.actors.pc_001.qi<next.qi||s.actors.pc_001.cultivationProgress<100||s.rpgProgression.willpower<next.willpower)await go('MEDITATE');if(next.major)await repair();};
 for(let i=0;i<3;i++){await prepare();const before=s;await go('HIGHER_CULTIVATION_ADVANCE');assert.equal(s.actors.pc_001.qi,before.actors.pc_001.qi-40);assert.equal(s.higherCultivation.feesSpent,0);}
 assert.equal(s.higherCultivation.step,4);assert.equal(s.higherCultivation.attempts,3);await prepare();
 const beforeFailure=s,failedCommand=command(s,'HIGHER_CULTIVATION_ADVANCE',{}, {commandId:await face(s,11)});storage.failOn='head/branch-main';await assert.rejects(repo.dispatch(failedCommand),/INJECTED_STORAGE_FAILURE/);storage.failOn=null;assert.equal((await repo.read()).stateHash,await hashObject(beforeFailure));
 const failure=await repo.dispatch(failedCommand);assert.ok(failure.ok,failure.code);s=failure.nextState;assert.equal((await repo.dispatch(failedCommand)).duplicate,true);
 assert.equal(s.higherCultivation.step,4);assert.equal(s.higherCultivation.attempts,4);assert.equal(s.higherCultivation.feesSpent,200);assert.deepEqual(s.higherCultivation.attemptsByTier,[0,1,0,0,0,0]);assert.equal(s.actors.pc_001.qi,beforeFailure.actors.pc_001.qi-80);assert.equal(s.actors.pc_001.hp,beforeFailure.actors.pc_001.hp-Math.floor(beforeFailure.actors.pc_001.maxHp/10));assert.equal(s.actors.pc_001.meridianIntegrity,beforeFailure.actors.pc_001.meridianIntegrity-10);assert.equal(s.wallets.pc_001.spirit_stones,beforeFailure.wallets.pc_001.spirit_stones-200);
 await prepare();await go('HIGHER_CULTIVATION_ADVANCE',{}, {commandId:await face(s,12)});assert.equal(s.higherCultivation.step,5);assert.equal(s.higherCultivation.attempts,5);assert.deepEqual(s.higherCultivation.attemptsByTier,[0,2,0,0,0,0]);assert.equal(s.higherCultivation.feesSpent,400);assert.equal(s.actors.pc_001.realmId,'Celestial Foundation');assert.equal(s.actors.pc_001.hp,s.actors.pc_001.maxHp);assert.equal(s.actors.pc_001.qi,s.actors.pc_001.maxQi);assert.equal(s.rpgProgression.willpower,s.rpgProgression.maxWillpower);assert.deepEqual(sourceAbilityProfile(s).traits,['Celestial Foundation']);assert.equal(s.sourceCultivation,undefined);assert.deepEqual(s.sourceSystems.originV2,origin);assert.deepEqual(s.characterStart,receipt);assertHigherCultivation(s);assertState(s);
 const head=await repo.read();assert.equal((await repo.verifyReplay()).stateHash,head.stateHash);
 for(const format of ['v1','v2']){const target=new CampaignRepository(new MemoryStorage()),imported=await target.importBundle(await repo.exportBundle('branch-main',{format}));assert.equal(imported.stateHash,head.stateHash);assert.equal(imported.state.higherCultivation.origin.startStep,1);const result=await target.dispatch(command(imported.state,'WAIT',{ticks:1}));assert.ok(result.ok,result.code);assert.deepEqual(result.nextState.sourceSystems.originV2,origin);}
 const fork=await repo.fork({fromRevision:1,newBranchId:'higher-origin-genesis'});assert.equal(fork.state.higherCultivation.step,1);assert.equal(fork.state.higherCultivation.attempts,0);assert.deepEqual(fork.state.sourceSystems.training,{});assert.equal((await repo.read()).stateHash,head.stateHash);
 for(const edit of [d=>d.higherCultivation.origin.startStep=5,d=>d.higherCultivation.attemptsByTier[0]=1,d=>d.higherCultivation.feesSpent=0,d=>d.higherCultivation.origin.realmId='Celestial Foundation']){const d=clone(s);edit(d);assert.throws(()=>assertHigherCultivation(d));}
 const e=clone(failure.events[0]);e.payload.changes.push({path:['higherCultivation','origin','startStep'],op:'set',value:5});delete e.eventHash;e.eventHash=await hashObject(e);await assert.rejects(replay(beforeFailure,[e]));
});

test('ORIGIN03 higher genesis accepts only advertised tiers and never fabricates a discarded mortal ledger',async()=>{
 for(const realmId of ['Earth Immortal','Celestial Foundation','Saint Transformation','Heaven Immortal']){
  const name=realmId==='Heaven Immortal'?'One Question, Prepared':'Three Shadows at Dusk',g=await initialState(),r=await apply(g,command(g,'CHARACTER_CREATE_V2',payload(name,realmId)));assert.ok(r.ok,r.code);const s=r.nextState;assert.equal(s.higherCultivation.origin.startStep,1+4*HIGHER_REALMS.indexOf(realmId));assert.equal(s.higherCultivation.lastAttempt,null);assert.deepEqual(s.higherCultivation.attemptsByTier,[0,0,0,0,0,0]);
  const bad=clone(s);bad.sourceCultivation={format:'jianghu-mortal-cultivation-v1',sourceHash:s.sourceSystems.sourceHash,step:19,startTick:0,lastAdvanceTick:19};assert.throws(()=>assertHigherCultivation(bad),/ORIGIN_V2_INVALID/);assert.equal(canonical(s.sourceSystems.training),'{}');
 }
});
