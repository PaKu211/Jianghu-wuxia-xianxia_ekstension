/** Workshop stress: source production and ordered quest milestones cannot be
 * substituted with Creator inventory grants. Replay both supported formats. */
import assert from 'node:assert/strict';
import {CampaignRepository,MemoryStorage} from '../src/core/repository.js';
import {questStudioView} from '../src/creator/quest-studio.js';
import {HERB,PILL,CAULDRON} from '../src/source-systems/production.js';
const r=new CampaignRepository(new MemoryStorage());let s=(await r.create({campaignId:'workshop-stress',seed:'abcdef1234567890'})).state;let denied=0;
const command=(kind,payload={})=>({commandId:`workshop_stress_${s.revision}_${kind}`,campaignId:s.campaignId,branchId:s.branchId,actorId:'pc_001',expectedRevision:s.revision,origin:'manual-ui',kind,payload});
async function go(kind,payload={}){const out=await r.dispatch(command(kind,payload));assert.ok(out.ok,kind+': '+out.code);s=out.nextState;return out;}
async function deny(kind,payload,code){const out=await r.dispatch(command(kind,payload));assert.equal(out.code,code);assert.equal((await r.read()).state.revision,s.revision);denied++;}
await go('SOURCE_ATTACH',{storyStart:'A Seat at the Table',traits:[],skills:['Alchemy','Qi Circulation']});await go('SOURCE_ASSIGN_ATTRIBUTES',{attributes:{body:13,agility:13,endurance:13,spirit:13,comprehension:13,presence:11}});await go('SOURCE_ENABLE_PROGRESSION');await go('WORLD_LIFE_ENABLE');await go('PRODUCTION_ENABLE');await go('MOVE_AREA',{toArea:'Spring Path'});await go('SOURCE_TRAIN_EXTENDED',{name:'Alchemy'});await go('SOURCE_TRAIN_EXTENDED',{name:'Alchemy'});await go('SOURCE_EQUIP',{itemId:CAULDRON});
const cycles=12;
for(let i=0;i<cycles;i++){
 const questId=`workshop-${i+1}`;await go('CREATOR_QUEST_DEFINE',{questId,title:`Workshop cycle ${i+1}`,description:'Gather, refine, consume.',objectives:[{type:'gather',target:HERB,count:1},{type:'craft',target:PILL,count:1},{type:'consume',target:PILL,count:1}],rewardStones:3});await go('CREATOR_QUEST_ACCEPT',{questId});const wallet=s.wallets.pc_001.spirit_stones;
 await go('CREATOR_ITEM',{itemId:HERB,operation:'add',quantity:1});assert.deepEqual(s.questStudio.records[questId].progress.map(p=>p.count),[0,0,0]);await go('CREATOR_ITEM',{itemId:HERB,operation:'remove',quantity:1});await go('CREATOR_RESOURCE',{resource:'qi',operation:'refill',amount:0});await go('WAIT',{ticks:32});await go('HERB_GATHER');await go('PILL_CRAFT');await go('CREATOR_RESOURCE',{resource:'hp',operation:'set',amount:10});await go('SOURCE_CONSUME_ITEM',{itemId:PILL});assert.equal(questStudioView(s).find(q=>q.id===questId)?.phase,'READY');await go('CREATOR_QUEST_CLAIM',{questId});assert.equal(s.wallets.pc_001.spirit_stones,wallet+3);await deny('CREATOR_QUEST_CLAIM',{questId},'QUEST_STUDIO_ALREADY_CLAIMED');
}
const head=await r.read();assert.equal((await r.verifyReplay()).stateHash,head.stateHash);for(const format of ['v1','v2']){const dest=new CampaignRepository(new MemoryStorage());assert.equal((await dest.importBundle(await r.exportBundle('branch-main',{format}))).stateHash,head.stateHash);assert.equal((await dest.verifyReplay()).stateHash,head.stateHash);}
console.log(JSON.stringify({suite:'ADVENTURE_WORKSHOP_STRESS',pass:true,cycles,denials:denied,commits:s.revision,stateHash:head.stateHash,formats:['v1','v2']},null,2));
