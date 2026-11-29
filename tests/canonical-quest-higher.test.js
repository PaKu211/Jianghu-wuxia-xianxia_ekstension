import test from 'node:test';
import assert from 'node:assert/strict';
import {CampaignRepository,MemoryStorage} from '../src/core/repository.js';
import {assertState,preview,replay} from '../src/core/kernel.js';
import {roll} from '../src/core/rng.js';
import {hashObject} from '../src/core/crypto.js';
import {cumulativeSkillXP} from '../src/source-systems/training.js';
import {higherCultivationValid} from '../src/source-systems/higher-cultivation.js';
import {FOUNDATION_QUEST,assertCanonicalQuest,canonicalQuestView} from '../src/world/canonical-quests.js';
import {routeWithinLocation} from '../src/world/geography.js';

const attrs={body:13,agility:13,endurance:13,spirit:13,comprehension:13,presence:11};
const command=(s,kind,payload={},over={})=>({campaignId:s.campaignId,branchId:s.branchId,actorId:'pc_001',origin:'manual-ui',expectedRevision:s.revision,commandId:`quest_higher_${s.revision}_${kind}`,kind,payload,...over});
async function face(s,wanted){for(let i=0;i<2000;i++){const commandId=`quest_higher_roll_${s.revision}_${wanted}_${i}`;if((await roll({seed:s.seed,branchId:s.branchId,commandId})).face===wanted)return commandId;}throw Error('NO_TEST_ROLL');}

test('CANON-HIGHER completed Foundation quest survives earned Dao-to-Earth progression, save/replay and strict tamper checks',async()=>{
 const repo=new CampaignRepository(new MemoryStorage());let s=(await repo.create()).state;
 const go=async(kind,payload={},over={})=>{const r=await repo.dispatch(command(s,kind,payload,over));assert.ok(r.ok,`${kind}: ${r.code}`);s=r.nextState;return r;};
 // Historical SOURCE_ATTACH is a supported old-campaign API. This deliberately
 // tests its real eligible quest and earned continuation, not a new origin or
 // a fabricated completed-quest/checkpoint fixture. Nothing patches state.
 await go('SOURCE_ATTACH',{storyStart:'No Peace at the Driftisle',traits:[],skills:['Qi Circulation','Meditation','Commerce']});
 await go('SOURCE_ASSIGN_ATTRIBUTES',{attributes:attrs});await go('SOURCE_ENABLE_PROGRESSION');
 assert.equal(s.sourceSystems.inventory['Spirit Stones'],280);
 await go('SOURCE_REDEEM_STONES',{quantity:280});await go('RPG_ENABLE');
 await go('SOURCE_TRACK_QUEST',{questId:FOUNDATION_QUEST});await go('CANON_QUEST_ACCEPT',{questId:FOUNDATION_QUEST});
 for(const [name,level] of [['Qi Circulation',25],['Meditation',10]])for(let i=0;i<Math.ceil(cumulativeSkillXP(level)/50);i++)await go('SOURCE_TRAIN_SKILL',{name});
 await go('PURCHASE',{itemId:'spirit_pill',quantity:4});
 await go('BREAKTHROUGH',{}, {commandId:await face(s,20)});
 const completed=structuredClone(s.canonicalQuest);assert.equal(canonicalQuestView(s).phase,'COMPLETED');
 await go('CULTIVATION_BEGIN');
 for(let i=0;i<19;i++){
  while(s.actors.pc_001.cultivationProgress<100||s.actors.pc_001.qi<80)await go('MEDITATE');
  await go('CULTIVATION_ADVANCE',{},s.sourceCultivation.step%4===3?{commandId:await face(s,20)}:{});
  assert.deepEqual(s.canonicalQuest,completed);
 }
 assert.equal(s.sourceCultivation.step,19);assert.equal(s.actors.pc_001.realmId,'Dao Seeking');
 for(const toArea of routeWithinLocation(s.actors.pc_001.locationId,s.actors.pc_001.areaId,'cottage').slice(1))await go('MOVE_AREA',{toArea});
 await go('REST_RECOVER');await go('HIGHER_CULTIVATION_ENABLE');
 while(s.actors.pc_001.cultivationProgress<100||s.actors.pc_001.qi<100||s.rpgProgression.willpower<30)await go('MEDITATE');
 const beforeEarth=s,first=command(s,'HIGHER_CULTIVATION_ADVANCE',{}, {commandId:await face(s,12)});
 assert.equal(preview(s,first).ok,true);
 const result=await repo.dispatch(first);assert.ok(result.ok,`legitimate completed quest blocks Earth advancement: ${result.code}`);s=result.nextState;
 assert.equal(s.actors.pc_001.realmId,'Earth Immortal');assert.equal(s.higherCultivation.step,1);assert.equal(s.higherCultivation.feesSpent,100);
 assert.equal(s.wallets.pc_001.spirit_stones,beforeEarth.wallets.pc_001.spirit_stones-100);assert.deepEqual(s.canonicalQuest,completed);
 assert.ok(higherCultivationValid(s));assertState(s);assertCanonicalQuest(s);
 assert.equal((await repo.dispatch(first)).duplicate,true);
 while(s.actors.pc_001.cultivationProgress<100||s.actors.pc_001.qi<80||s.rpgProgression.willpower<10)await go('MEDITATE');
 await go('HIGHER_CULTIVATION_ADVANCE');assert.equal(s.higherCultivation.step,2);assert.equal(canonicalQuestView(s).phase,'COMPLETED');assert.deepEqual(s.canonicalQuest,completed);

 // Realm text alone, an origin shortcut or a malformed/retroactive higher
 // ledger must never turn an unsupported checkpoint into completion proof.
 for(const mutate of [d=>delete d.higherCultivation,d=>d.higherCultivation.sourceHash='forged',d=>d.higherCultivation.step=5,d=>d.sourceCultivation.step=18,d=>d.higherCultivation.enabledRevision=d.canonicalQuest.completedRevision,d=>d.higherCultivation.format='jianghu-higher-cultivation-v2',d=>d.canonicalQuest.completedRevision=d.higherCultivation.enabledRevision]){
  const bad=structuredClone(s);mutate(bad);assert.throws(()=>assertCanonicalQuest(bad),/CANON_QUEST_STATE_INVALID/);
 }
 const oldHigher=structuredClone(beforeEarth);delete oldHigher.higherCultivation;oldHigher.actors.pc_001.realmId='True Immortal';assert.throws(()=>assertCanonicalQuest(oldHigher),/CANON_QUEST_STATE_INVALID/);
 const corrupted=structuredClone(result.events[0]);corrupted.payload.changes.push({path:['canonicalQuest','completedTick'],op:'set',value:0});delete corrupted.eventHash;corrupted.eventHash=await hashObject(corrupted);
 await assert.rejects(replay(beforeEarth,[corrupted]));

 const head=await repo.read();assert.equal((await repo.verifyReplay()).stateHash,head.stateHash);
 for(const format of ['v1','v2']){
  const imported=new CampaignRepository(new MemoryStorage()),row=await imported.importBundle(await repo.exportBundle('branch-main',{format}));
  assert.equal(row.stateHash,head.stateHash);assert.deepEqual(row.state.canonicalQuest,completed);
  const continued=await imported.dispatch(command(row.state,'WAIT',{ticks:1}));assert.ok(continued.ok,continued.code);assert.equal(canonicalQuestView(continued.nextState).phase,'COMPLETED');
 }
});
