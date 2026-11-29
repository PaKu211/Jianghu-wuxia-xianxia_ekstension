import test from 'node:test';
import assert from 'node:assert/strict';
import {CampaignRepository,MemoryStorage} from '../src/core/repository.js';
import {preview,replay} from '../src/core/kernel.js';
import {roll} from '../src/core/rng.js';
import {hashObject,canonical} from '../src/core/crypto.js';
import {cumulativeSkillXP} from '../src/source-systems/training.js';
import {sourceAbilityProfile} from '../src/source-systems/ability-profile.js';
import {cultivationLabel} from '../src/source-systems/cultivation.js';
import {higherCultivationView,higherCultivationValid} from '../src/source-systems/higher-cultivation.js';
import {AREA_PATHS} from '../src/world/area-rules.js';

const attrs={body:13,agility:13,endurance:13,spirit:13,comprehension:13,presence:11};
function command(s,kind,payload={},over={}){return {commandId:`higheri_${s.revision}_${kind}`,campaignId:s.campaignId,branchId:s.branchId,actorId:'pc_001',origin:'manual-ui',expectedRevision:s.revision,kind,payload,...over};}
async function face(s,wanted){for(let i=0;i<2000;i++){const commandId=`higheri_face_${s.revision}_${wanted}_${i}`;if((await roll({seed:s.seed,branchId:s.branchId,commandId})).face===wanted)return commandId;}throw Error('NO_FIXED_ROLL');}
function areaPath(location,from,to){const queue=[[from]],seen=new Set([from]);for(let i=0;i<queue.length;i++){const path=queue[i],last=path.at(-1);if(last===to)return path;for(const next of AREA_PATHS[location][last])if(!seen.has(next)){seen.add(next);queue.push([...path,next]);}}throw Error('NO_SHELTER_ROUTE');}

test('HIGHERI01 actual legacy journey reaches all higher stages; exact costs, atomic failure/retry, replay, exports and fork',async()=>{
 const storage=new MemoryStorage(),repo=new CampaignRepository(storage);let s=(await repo.create()).state;
 const go=async(kind,payload={},over={})=>{const r=await repo.dispatch(command(s,kind,payload,over));assert.ok(r.ok,`${kind}: ${r.code}`);s=r.nextState;return r;};
 // This exercises the historical SOURCE_ATTACH API, which supports catalog
 // starts. It does not claim a new mechanical character-creation preset.
 await go('SOURCE_ATTACH',{storyStart:"Clan Head's War",traits:[],skills:['Qi Circulation','Meditation']});await go('SOURCE_ASSIGN_ATTRIBUTES',{attributes:attrs});await go('SOURCE_ENABLE_PROGRESSION');await go('SOURCE_REDEEM_STONES',{quantity:5000});await go('RPG_ENABLE');
 for(const [name,level] of [['Qi Circulation',65],['Meditation',25]])for(let i=0;i<Math.ceil(cumulativeSkillXP(level)/50);i++)await go('SOURCE_TRAIN_SKILL',{name});
 await go('PURCHASE',{itemId:'spirit_pill',quantity:4});await go('BREAKTHROUGH',{}, {commandId:await face(s,20)});await go('CULTIVATION_BEGIN');
 for(let i=0;i<19;i++){
  while(s.actors.pc_001.cultivationProgress<100||s.actors.pc_001.qi<80)await go('MEDITATE');
  const major=s.sourceCultivation.step%4===3;await go('CULTIVATION_ADVANCE',{},major?{commandId:await face(s,20)}:{});
 }
 assert.equal(s.sourceCultivation.step,19);assert.equal(s.actors.pc_001.realmId,'Dao Seeking');assert.equal(s.higherCultivation,undefined);
 for(const toArea of areaPath(s.actors.pc_001.locationId,s.actors.pc_001.areaId,'cottage').slice(1))await go('MOVE_AREA',{toArea});await go('REST_RECOVER');assert.equal(s.actors.pc_001.meridianIntegrity,90);
 const beforeEnable=s,initialMoney=s.wallets.pc_001.spirit_stones;await go('HIGHER_CULTIVATION_ENABLE');assert.equal(s.actors.pc_001.realmId,'Dao Seeking');assert.equal(s.wallets.pc_001.spirit_stones,initialMoney);assert.deepEqual(s.actors,beforeEnable.actors);
 while(s.actors.pc_001.cultivationProgress<100||s.actors.pc_001.qi<100)await go('MEDITATE');
 const beforeFailure=s,failCommand=command(s,'HIGHER_CULTIVATION_ADVANCE',{}, {commandId:await face(s,11)});assert.equal(preview(s,failCommand).requiresRoll,true);
 storage.failOn='head/branch-main';await assert.rejects(repo.dispatch(failCommand),/INJECTED_STORAGE_FAILURE/);storage.failOn=null;assert.equal((await repo.read()).stateHash,await hashObject(beforeFailure));
 const failed=await repo.dispatch(failCommand);assert.ok(failed.ok,failed.code);s=failed.nextState;assert.equal((await repo.dispatch(failCommand)).duplicate,true);
 assert.equal(s.higherCultivation.step,0);assert.equal(s.higherCultivation.attempts,1);assert.equal(s.higherCultivation.feesSpent,100);assert.equal(s.wallets.pc_001.spirit_stones,initialMoney-100);assert.equal(s.actors.pc_001.qi,beforeFailure.actors.pc_001.qi-80);assert.equal(s.actors.pc_001.hp,beforeFailure.actors.pc_001.hp-Math.floor(beforeFailure.actors.pc_001.maxHp/10));
 await go('REST_RECOVER');while(s.actors.pc_001.qi<100)await go('MEDITATE');
 let firstBefore,firstEvent;
 for(let step=0;step<24;step++){
  const next=higherCultivationView(s).next;assert.ok(next);while(s.actors.pc_001.cultivationProgress<100||s.actors.pc_001.qi<next.qi||s.rpgProgression.willpower<next.willpower)await go('MEDITATE');
  const before=s,c=command(s,'HIGHER_CULTIVATION_ADVANCE');assert.equal(preview(s,c).requiresRoll,next.major);const r=await go('HIGHER_CULTIVATION_ADVANCE',{}, {...(next.major?{commandId:await face(s,12)}:{}),...(step===1?{origin:'gm-reviewed',gmSchema:3}:{})});
  assert.equal(s.higherCultivation.step,step+1);assert.equal(cultivationLabel(s),next.label);assert.ok(higherCultivationValid(s));assert.equal(s.sourceCultivation.step,19);assert.ok(sourceAbilityProfile(s).traits.includes(next.realm));
  assert.equal(s.actors.pc_001.qi,next.major?s.actors.pc_001.maxQi:before.actors.pc_001.qi-next.qiCost);assert.equal(s.wallets.pc_001.spirit_stones,before.wallets.pc_001.spirit_stones-next.fee);
  if(step===0){firstBefore=before;firstEvent=r.events[0];assert.equal(s.actors.pc_001.hp,s.actors.pc_001.maxHp);}
 }
 assert.equal(s.actors.pc_001.realmId,'True Immortal');assert.equal(s.higherCultivation.step,24);assert.equal(s.higherCultivation.attempts,25);assert.deepEqual(s.higherCultivation.attemptsByTier,[2,1,1,1,1,1]);assert.equal(s.higherCultivation.feesSpent,2200);assert.equal(s.wallets.pc_001.spirit_stones,initialMoney-2200);assert.equal(preview(s,command(s,'HIGHER_CULTIVATION_ADVANCE')).code,'HIGHER_CULTIVATION_CAP');
 const head=await repo.read();assert.equal((await repo.verifyReplay()).stateHash,head.stateHash);
 for(const format of ['v1','v2']){const importedRepo=new CampaignRepository(new MemoryStorage()),imported=await importedRepo.importBundle(await repo.exportBundle('branch-main',{format}));assert.equal(imported.stateHash,head.stateHash);const follow=await importedRepo.dispatch(command(imported.state,'WAIT',{ticks:1}));assert.ok(follow.ok,follow.code);assert.equal(follow.nextState.higherCultivation.step,24);}
 const fork=await repo.fork({fromRevision:beforeEnable.revision,newBranchId:'before-higher-cultivation'});assert.equal(fork.state.higherCultivation,undefined);assert.equal(fork.state.sourceCultivation.step,19);assert.equal(fork.state.actors.pc_001.realmId,'Dao Seeking');assert.equal((await repo.read()).stateHash,head.stateHash);
 assert.ok(firstBefore&&firstEvent);for(const mutate of [e=>e.payload.combatCommand.payload={fee:0},e=>e.payload.changes.push({path:['higherCultivation','feesSpent'],op:'set',value:0}),e=>delete e.payload.combatCommand]){const bad=structuredClone(firstEvent);mutate(bad);delete bad.eventHash;bad.eventHash=await hashObject(bad);await assert.rejects(replay(firstBefore,[bad]));}
 const original=canonical(s),view=higherCultivationView(s);view.stage.realm='Forged';assert.equal(canonical(s),original);
});
