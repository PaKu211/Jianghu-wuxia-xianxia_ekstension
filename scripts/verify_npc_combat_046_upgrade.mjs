/** Differential comparison against the extracted 0.46 release, including active World Studio. */
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {CampaignRepository,MemoryStorage} from '../src/core/repository.js';
import {canonical} from '../src/core/crypto.js';
const base=resolve(process.env.JIANGHU_BASELINE_046??'../baseline_046/jianghu-engine');
const old=await import(pathToFileURL(resolve(base,'src/core/repository.js')).href);
const attrs={body:13,agility:13,endurance:13,spirit:13,comprehension:13,presence:11};
const recovery={abilityId:'gentle-breath',name:'Gentle Breath',description:'Old custom recovery.',effect:'restore_hp',amount:20,qiCost:3,cooldown:3};
const npc={npcId:'old-smith',name:'Han Yu',role:'Blacksmith',description:'Old local resident.'};
let checked=0;const details=[];
for(const scenario of ['legacy','old-studio','old-quest','old-creator-reviewed','old-recovery-rpg','old-combat-hierarchy','old-combat-studio']){
 const opts={campaignId:'combat-compat-'+scenario,seed:'0123456789abcdef0123456789abcdef'};
 const a=new old.CampaignRepository(new old.MemoryStorage()),b=new CampaignRepository(new MemoryStorage());await a.create(opts);await b.create(opts);
 const go=async(kind,payload={},extra={})=>{const s=(await b.read()).state,cmd={commandId:'compat_'+s.revision+'_'+kind,campaignId:s.campaignId,branchId:s.branchId,actorId:'pc_001',origin:'manual-ui',expectedRevision:s.revision,kind,payload,...extra};const x=await a.dispatch(cmd),y=await b.dispatch(cmd);assert.ok(x.ok,scenario+': '+kind+': '+x.code);assert.equal(canonical(y),canonical(x),scenario+': '+kind);checked++;return y;};
 if(scenario!=='legacy'){
  await go('SOURCE_ATTACH',{storyStart:'The Heavens Take Notice',traits:[],skills:['Qi Circulation','Sword Art']});await go('SOURCE_ASSIGN_ATTRIBUTES',{attributes:attrs});await go('SOURCE_ENABLE_PROGRESSION');
  if(scenario==='old-combat-studio'){await go('COMBAT_POWER_ENABLE');await go('STUDIO_ENABLE');await go('CREATOR_DEFINE_ABILITY',{...recovery,abilityId:'old-strike',name:'Old Strike',effect:'damage_physical',amount:10,qiCost:0,cooldown:2});await go('STUDIO_CAST_TARGET',{abilityId:'old-strike',targetId:'npc_001'});await go('WAIT',{ticks:2});}else if(scenario!=='old-combat-hierarchy'){
   await go('STUDIO_ENABLE');await go('CREATOR_DEFINE_NPC',npc);await go('STUDIO_MEET',{npcId:npc.npcId});await go('CREATOR_DEFINE_ABILITY',recovery);
   if(scenario==='old-quest'){await go('CREATOR_QUEST_DEFINE',{questId:'recover-quest',title:'Recovery practice',description:'Use Gentle Breath.',objectives:[{type:'custom_technique',target:recovery.abilityId,count:1}],rewardStones:3});await go('CREATOR_QUEST_ACCEPT',{questId:'recover-quest'});}
   if(scenario==='old-creator-reviewed'){await go('CREATOR_CONFIG',{agentMode:'review'});await go('CREATOR_DEFINE_ABILITY',{...recovery,amount:30},{origin:'gm-reviewed',gmSchema:4});}
   if(scenario==='old-recovery-rpg'){await go('RPG_ENABLE');await go('RESOURCE_RECOVERY_ENABLE');}
   await go('CREATOR_RESOURCE',{resource:'hp',operation:'set',amount:10});await go('STUDIO_CAST',{abilityId:recovery.abilityId},{...(scenario==='old-creator-reviewed'?{origin:'gm-reviewed',gmSchema:3}:{})});
   if(scenario==='old-quest')await go('CREATOR_QUEST_CLAIM',{questId:'recover-quest'});
  }else{await go('COMBAT_POWER_ENABLE');await go('ATTACK',{targetId:'npc_001',techniqueId:'basic_sword'});}
 }
 await go('WAIT',{ticks:3});await go('MEDITATE');const x=await a.read(),y=await b.read();assert.equal(canonical(x),canonical(y));assert.equal(y.state.worldStudio?.combat,undefined);
 for(const format of ['v1','v2']){const original=await a.exportBundle('branch-main',{format}),current=await b.exportBundle('branch-main',{format});assert.equal(canonical(original),canonical(current));const imported=new CampaignRepository(new MemoryStorage());const r=await imported.importBundle(original);assert.equal(r.stateHash,x.stateHash);assert.equal((await imported.verifyReplay()).stateHash,x.stateHash);}
 details.push({scenario,revision:y.state.revision,head:y.stateHash});
}
console.log(JSON.stringify({suite:'NPC_COMBAT_046_DIFFERENTIAL',scenarios:details.length,commands:checked,differences:0,saveFormats:['v1','v2'],details},null,2));
