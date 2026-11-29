/** Deterministic campaigns exercising multiple owners, transfers, consumption,
 * material attempts and both portable save formats. No external providers. */
import assert from 'node:assert/strict';
import {CampaignRepository,MemoryStorage} from '../src/core/repository.js';
import {npcResourceCount,FOUNDATION_PILL,NPC_RESOURCE_ITEMS} from '../src/world/npc-resources.js';
const seed='0123456789abcdef0123456789abcdef',attrs={body:13,agility:13,endurance:13,spirit:13,comprehension:13,presence:11};
async function run(){
 const repo=new CampaignRepository(new MemoryStorage());let s=(await repo.create({campaignId:'resources-stress-0511',seed})).state,dupes=0,denials=0;
 const cmd=(kind,payload={})=>({commandId:`rs_${s.revision}_${kind}`,campaignId:s.campaignId,branchId:s.branchId,actorId:'pc_001',origin:'manual-ui',expectedRevision:s.revision,kind,payload});
 async function go(kind,payload={},duplicate=false){const c=cmd(kind,payload),r=await repo.dispatch(c);assert.ok(r.ok,kind+': '+r.code);s=r.nextState;if(duplicate){assert.equal((await repo.dispatch(c)).duplicate,true);assert.equal((await repo.read()).stateHash,r.stateHash);dupes++;}return r;}
 async function deny(kind,payload,code){const h=(await repo.read()).stateHash,r=await repo.dispatch(cmd(kind,payload));assert.equal(r.ok,false);assert.equal(r.code,code);assert.equal((await repo.read()).stateHash,h);denials++;}
 await go('CHARACTER_CREATE',{storyStart:'Iron Body Acolyte',displayName:'Custody witness',traits:['Qi Condensation'],skills:['Qi Circulation'],attributes:attrs,locationId:'Shaolin Temple',areaId:'Training Courtyard'});
 for(const k of ['COMBAT_POWER_ENABLE','STUDIO_ENABLE','NPC_COMBAT_ENABLE','NPC_TACTICS_ENABLE','NPC_SOCIAL_ENABLE','NPC_GROUP_ENABLE','NPC_PARTY_ENABLE','NPC_TRAINING_ENABLE','NPC_RESOURCES_ENABLE'])await go(k);
 const items=['Qi Recovery Pill','Spirit Herb Bundle',FOUNDATION_PILL],initial={};
 for(const itemId of items){await go('CREATOR_ITEM',{itemId,operation:'add',quantity:100});initial[itemId]=s.sourceSystems.inventory[itemId]??0;}
 const ids=[];function conserve(){const x=s.npcCombat.resources;for(const item of items){let held=0,consumed=0;for(const id of ids){held+=npcResourceCount(x,id,item);consumed+=x.holdings[id]?.[item]?.consumed??0;}assert.equal((s.sourceSystems.inventory[item]??0)+held+consumed,initial[item],item);}}
 for(let i=0;i<4;i++){
  const slug=`stress-student-${i}`,npcId='encnpc_c_'+slug;ids.push(npcId);await go('CREATOR_DEFINE_NPC',{npcId:slug,name:slug,role:'Wanderer',description:'Explicit stress fixture.'});await go('CREATOR_NPC_PROFILE',{npcId,realmId:'Qi Condensation',abilities:[]});await go('STUDIO_MEET',{npcId:slug});await go('NPC_PARTY_RECRUIT',{npcId});
  for(const itemId of items)await go('NPC_RESOURCE_GIVE',{npcId,itemId,quantity:itemId===FOUNDATION_PILL?20:5},true);
  await deny('NPC_RESOURCE_RETURN',{npcId,itemId:'Spirit Herb Bundle',quantity:6},'NPC_RESOURCE_NOT_OWNED');await go('CREATOR_NPC_VITALS',{npcId,hp:20,qi:0});await go('NPC_RESOURCE_USE',{npcId,itemId:'Qi Recovery Pill'});await go('NPC_TRAINING_START',{npcId});conserve();
 }
 for(let j=0;j<12;j++){for(const npcId of ids){const itemId='Spirit Herb Bundle';await go('NPC_RESOURCE_RETURN',{npcId,itemId,quantity:1},true);await go('NPC_RESOURCE_GIVE',{npcId,itemId,quantity:1});}await go('WAIT',{ticks:16});conserve();}
 await go('WAIT',{ticks:1000});const outcomes=[];
 for(const npcId of ids){assert.equal(s.npcCombat.cultivation.records[npcId].level,25);for(let i=0;i<20;i++){await go('NPC_FOUNDATION_ATTEMPT',{npcId},true);conserve();if(s.npcCombat.resources.foundation[npcId].success)break;await go('WAIT',{ticks:32});}assert.equal(s.npcCombat.resources.foundation[npcId].success,true);await go('NPC_TRAINING_START',{npcId});outcomes.push({npcId,attempts:s.npcCombat.resources.foundation[npcId].attempts});}
 await go('WAIT',{ticks:1000});for(const npcId of ids){assert.equal(s.npcCombat.cultivation.records[npcId].level,40);for(const itemId of items){const quantity=npcResourceCount(s.npcCombat.resources,npcId,itemId);if(quantity)await go('NPC_RESOURCE_RETURN',{npcId,itemId,quantity});}await go('NPC_PARTY_DISMISS',{npcId});conserve();}
 const head=(await repo.read()).stateHash;assert.equal((await repo.verifyReplay()).stateHash,head);for(const format of ['v1','v2']){const r=new CampaignRepository(new MemoryStorage());assert.equal((await r.importBundle(await repo.exportBundle('branch-main',{format}))).stateHash,head);assert.equal((await r.verifyReplay()).stateHash,head);}
 const consumed=Object.fromEntries(items.map(item=>[item,ids.reduce((n,id)=>n+(s.npcCombat.resources.holdings[id]?.[item]?.consumed??0),0)]));return {head,commits:s.revision,dupes,denials,outcomes,consumed,allAtLevel40:ids.every(id=>s.npcCombat.cultivation.records[id].level===40)};
}
const a=await run(),b=await run();assert.deepEqual(a,b);console.log(JSON.stringify({suite:'NPC_RESOURCES_DETERMINISTIC_STRESS',runs:2,pass:true,...a},null,2));
