/** Deterministic authored-sidequest stress. Actual kernel commands & replay. */
import assert from 'node:assert/strict';
import {CampaignRepository,MemoryStorage} from '../src/core/repository.js';
import {getCharacterStart} from '../src/source-systems/character-starts.js';
import {questStudioView} from '../src/creator/quest-studio.js';
const repository=new CampaignRepository(new MemoryStorage());
let state=(await repository.create({campaignId:'quest-studio-stress-300',seed:'00000000000000000000000000000017'})).state;
const p=getCharacterStart('Hearth and Home');let commits=0;
async function run(kind,payload={}){
 const command={commandId:`qstress_${state.revision}_${kind}`,campaignId:state.campaignId,branchId:state.branchId,actorId:'pc_001',expectedRevision:state.revision,kind,payload,origin:'manual-ui'};
 const result=await repository.dispatch(command);assert.equal(result.ok,true,`${kind}: ${result.code}`);state=result.nextState;commits++;
}
await run('CHARACTER_CREATE',{storyStart:p.name,displayName:'Quest Stress',traits:[...new Set([...p.requiredTraits,...p.suggestedTraits])],skills:['Qi Circulation'],attributes:{body:13,agility:13,endurance:13,spirit:13,comprehension:13,presence:11},locationId:p.locationId,areaId:p.areaId});
await run('CREATOR_QUEST_DEFINE',{questId:'many-training-days',title:'Practice over many days',description:'Train 5 times.',objectives:[{type:'training',target:'Qi Circulation',count:5}],rewardStones:9});
await run('CREATOR_QUEST_ACCEPT',{questId:'many-training-days'});
const initialMoney=state.wallets.pc_001.spirit_stones;
for(let i=0;i<200;i++){await run('WAIT',{ticks:1});if(i%2===0)await run('SOURCE_TRAIN_SKILL',{name:'Qi Circulation'});}
assert.equal(questStudioView(state)[0].phase,'READY');await run('CREATOR_QUEST_CLAIM',{questId:'many-training-days'});
assert.equal(state.wallets.pc_001.spirit_stones,initialMoney+9);assert.equal(questStudioView(state)[0].phase,'CLAIMED');
const replay=await repository.verifyReplay();assert.equal(replay.stateHash,(await repository.read()).stateHash);
for(const format of ['v1','v2']){const bundle=await repository.exportBundle('branch-main',{format});const restore=new CampaignRepository(new MemoryStorage());const imported=await restore.importBundle(bundle);assert.equal(imported.stateHash,replay.stateHash);assert.equal((await restore.verifyReplay()).stateHash,replay.stateHash);}
console.log(JSON.stringify({suite:'QUEST_STUDIO_STRESS',commits,objectives:5,rewardOnce:9,saveFormats:['v1','v2'],replay:true,passed:true},null,2));
