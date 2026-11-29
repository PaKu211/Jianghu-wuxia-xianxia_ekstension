/** Two independent long-lived activity/trade histories, no live host/provider. */
import assert from 'node:assert/strict';
import {CampaignRepository,MemoryStorage} from '../src/core/repository.js';
import {npcActivityBalance,NPC_ACTIVITY_TERMS as T} from '../src/world/npc-activity.js';
import {npcResourceCount} from '../src/world/npc-resources.js';
import {getCharacterStart} from '../src/source-systems/character-starts.js';
const N=8,seed='0123456789abcdef0123456789abcdef';
async function run(){
 const repo=new CampaignRepository(new MemoryStorage());let s=(await repo.create({campaignId:'activity-stress',seed})).state,duplicates=0,denials=0;
 let currency=null,herbStart=null,pillsStart=null;
 const ids=[];const personal=id=>s.npcCombat.activity.records[id],held=(id,item)=>npcResourceCount(s.npcCombat.resources,id,item),item=item=>s.sourceSystems.inventory[item]??0;
 const check=()=>{if(currency===null)return;const rows=Object.values(s.npcCombat.activity.records),resources=s.npcCombat.resources;
  assert.equal(s.wallets.pc_001.spirit_stones+rows.reduce((a,r)=>a+npcActivityBalance(r),0),currency,'funded currency');
  assert.equal(item(T.item)+ids.reduce((a,id)=>a+held(id,T.item),0),herbStart+rows.reduce((a,r)=>a+r.harvested,0),'herb conservation');
  assert.equal(item('Healing Qi Pill')+ids.reduce((a,id)=>a+held(id,'Healing Qi Pill')+(resources.holdings[id]?.['Healing Qi Pill']?.consumed??0),0),pillsStart,'pill conservation');
  if(s.npcCombat.activity.pool)assert.ok(s.npcCombat.activity.pool.used<=T.quota);
 };
 const go=async(kind,payload={},expected=null,duplicate=false)=>{const c={commandId:`stress_${s.revision}_${kind}`,campaignId:s.campaignId,branchId:s.branchId,actorId:'pc_001',origin:'manual-ui',expectedRevision:s.revision,kind,payload};const before=(await repo.read()).stateHash,r=await repo.dispatch(c);if(expected){assert.equal(r.ok,false);assert.equal(r.code,expected);assert.equal((await repo.read()).stateHash,before);denials++;return;}
  assert.ok(r.ok,kind+': '+r.code);s=r.nextState;check();if(duplicate){const again=await repo.dispatch(c);assert.ok(again.duplicate);assert.equal((await repo.read()).stateHash,r.stateHash);duplicates++;check();}};
 const p=getCharacterStart('Hearth and Home');await go('CHARACTER_CREATE',{storyStart:p.name,displayName:'Stress witness',traits:[...p.requiredTraits],skills:['Qi Circulation'],attributes:{body:13,agility:13,endurance:13,spirit:13,comprehension:13,presence:11},locationId:p.locationId,areaId:p.areaId});
 for(const k of ['COMBAT_POWER_ENABLE','STUDIO_ENABLE','NPC_COMBAT_ENABLE','NPC_TACTICS_ENABLE','NPC_SOCIAL_ENABLE','NPC_GROUP_ENABLE','NPC_PARTY_ENABLE','NPC_TRAINING_ENABLE','NPC_RESOURCES_ENABLE','NPC_ACTIVITY_ENABLE'])await go(k);
 await go('MOVE_AREA',{toArea:'Market Square'});await go('MOVE_AREA',{toArea:'Spring Path'});await go('CREATOR_CURRENCY',{currency:'spirit_stones',operation:'set',amount:10000});await go('CREATOR_ITEM',{itemId:'Healing Qi Pill',operation:'add',quantity:N});
 currency=s.wallets.pc_001.spirit_stones;herbStart=item(T.item);pillsStart=item('Healing Qi Pill');
 for(let i=0;i<N;i++){const slug='stress-worker-'+String(i).padStart(2,'0'),id='encnpc_c_'+slug;ids.push(id);await go('CREATOR_DEFINE_NPC',{npcId:slug,name:'Worker '+i,role:'Wanderer',description:'Stress fixture.'});await go('CREATOR_NPC_PROFILE',{npcId:id,realmId:'Qi Condensation',abilities:[]});await go('STUDIO_MEET',{npcId:slug});await go('NPC_PARTY_RECRUIT',{npcId:id});await go('NPC_ACTIVITY_START',{npcId:id});await go('NPC_PARTY_DISMISS',{npcId:id});}
 for(let cycle=0;cycle<2;cycle++){
  await go('WAIT',{ticks:512});for(const id of ids){assert.equal(held(id,T.item),3);await go('NPC_PARTY_RECRUIT',{npcId:id});await go('NPC_ACTIVITY_TRADE',{npcId:id,direction:'buy_herb',itemId:T.item,quantity:3},null,true);if(cycle===0)await go('NPC_ACTIVITY_TRADE',{npcId:id,direction:'sell_pill',itemId:'Healing Qi Pill',quantity:1},'NPC_ACTIVITY_NPC_FUNDS');else{await go('NPC_ACTIVITY_TRADE',{npcId:id,direction:'sell_pill',itemId:'Healing Qi Pill',quantity:1},null,true);await go('CREATOR_NPC_VITALS',{npcId:id,hp:1,qi:0});await go('NPC_RESOURCE_USE',{npcId:id,itemId:'Healing Qi Pill'});assert.equal(s.actors[id].hp,6);await go('NPC_ACTIVITY_PAUSE',{npcId:id});}await go('NPC_PARTY_DISMISS',{npcId:id});}
 }
 const head=(await repo.read()).stateHash;assert.equal((await repo.verifyReplay()).stateHash,head);for(const format of ['v1','v2']){const restored=new CampaignRepository(new MemoryStorage());assert.equal((await restored.importBundle(await repo.exportBundle('branch-main',{format}))).stateHash,head);assert.equal((await restored.verifyReplay()).stateHash,head);}
 const rows=ids.map(id=>({id,harvested:personal(id).harvested,sold:personal(id).herbsSold,stones:npcActivityBalance(personal(id)),pillsUsed:s.npcCombat.resources.holdings[id]['Healing Qi Pill'].consumed}));assert.ok(rows.every(r=>r.harvested===6&&r.sold===6&&r.stones===3&&r.pillsUsed===1));
 return {commits:s.revision,duplicates,denials,head,rows,herbs:rows.reduce((n,r)=>n+r.harvested,0),pillsUsed:rows.reduce((n,r)=>n+r.pillsUsed,0),npcStones:rows.reduce((n,r)=>n+r.stones,0),currency,playerStones:s.wallets.pc_001.spirit_stones};
}
const a=await run(),b=await run();assert.deepEqual(a,b);console.log(JSON.stringify({suite:'NPC_ACTIVITY_STRESS',runs:2,identical:true,...a},null,2));
