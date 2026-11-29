import assert from 'node:assert/strict';
import {CampaignRepository,MemoryStorage} from '../src/core/repository.js';
import {getCharacterStart} from '../src/source-systems/character-starts.js';
import {worldStudioView} from '../src/creator/world-studio.js';
const repo=new CampaignRepository(new MemoryStorage());const p=getCharacterStart('Hearth and Home');let state=(await repo.create({campaignId:'studio-stress',seed:'0044004400440044'})).state,commits=0;
async function run(kind,payload={}){const r=await repo.dispatch({commandId:`studio_stress_${state.revision}_${kind}`,campaignId:state.campaignId,branchId:state.branchId,expectedRevision:state.revision,actorId:'pc_001',origin:'manual-ui',kind,payload});assert.ok(r.ok,kind+': '+r.code);state=r.nextState;commits++;return r;}
await run('CHARACTER_CREATE',{storyStart:p.name,displayName:'Studio Stress',traits:[...new Set([...p.requiredTraits,...p.suggestedTraits])],skills:['Qi Circulation'],attributes:{body:13,agility:13,endurance:13,spirit:13,comprehension:13,presence:11},locationId:p.locationId,areaId:p.areaId});
await run('STUDIO_ENABLE');let n={npcId:'workshop-keeper',name:'Workshop Bao',role:'Craftsman',description:'A player-authored artisan.'};const a={abilityId:'workshop-breath',name:'Workshop Breath',description:'Practice recovery.',effect:'restore_hp',amount:10,qiCost:0,cooldown:1};await run('CREATOR_DEFINE_NPC',n);await run('CREATOR_DEFINE_ABILITY',a);
const q={questId:'workshop-days',title:'Workshop Days',description:'Meet and practice.',objectives:[{type:'custom_meeting',target:n.npcId,count:5},{type:'custom_technique',target:a.abilityId,count:5}],rewardStones:11};await run('CREATOR_QUEST_DEFINE',q);await run('CREATOR_QUEST_ACCEPT',{questId:q.questId});const money=state.wallets.pc_001.spirit_stones;
for(let i=0;i<50;i++){
 await run('STUDIO_MEET',{npcId:n.npcId});await run('WAIT',{ticks:8});await run('CREATOR_RESOURCE',{resource:'hp',operation:'set',amount:10});await run('STUDIO_CAST',{abilityId:a.abilityId});
 if(i%5===0){const before=worldStudioView(state).npcs[0].activity;n={...n,role:n.role==='Craftsman'?'Martial Artist':'Craftsman'};await run('CREATOR_DEFINE_NPC',n);assert.deepEqual(worldStudioView(state).npcs[0].activity,before);}
}
await run('CREATOR_QUEST_CLAIM',{questId:q.questId});assert.equal(state.wallets.pc_001.spirit_stones,money+11);assert.equal(state.worldStudio.npcs[n.npcId].meetings,50);assert.equal(state.worldStudio.abilities[a.abilityId].uses,50);
const head=await repo.read(),verified=await repo.verifyReplay();assert.equal(head.stateHash,verified.stateHash);
for(const format of ['v1','v2']){const saved=await repo.exportBundle('branch-main',{format}),restore=new CampaignRepository(new MemoryStorage());const result=await restore.importBundle(saved);assert.equal(result.stateHash,head.stateHash);assert.equal((await restore.verifyReplay()).stateHash,head.stateHash);}
console.log(JSON.stringify({suite:'WORLD_STUDIO_STRESS',passed:true,commits,meetings:50,casts:50,roleEdits:10,questReward:11,ledgerBytes:Buffer.byteLength(JSON.stringify(state.worldStudio)),hash:head.stateHash,formats:['v1','v2']},null,2));
