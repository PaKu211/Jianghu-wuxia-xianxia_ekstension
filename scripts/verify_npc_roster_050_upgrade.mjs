/** Compare 0.50 history before persistent roster opt-in. */
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {CampaignRepository,MemoryStorage} from '../src/core/repository.js';
import {canonical} from '../src/core/crypto.js';
import {roll} from '../src/core/rng.js';
import {getCharacterStart} from '../src/source-systems/character-starts.js';
const old=await import(pathToFileURL(resolve(process.env.JIANGHU_BASELINE_050??'../baseline_050/jianghu-engine','src/core/repository.js')).href);
const seed='0123456789abcdef0123456789abcdef';
const attributes={body:13,agility:13,endurance:13,spirit:13,comprehension:13,presence:11};
const hammer={abilityId:'compat-hammer',name:'Compat Hammer',description:'Explicit test technique.',effect:'damage_physical',amount:1000000,qiCost:0,cooldown:1};
let checked=0,denied=0;const details=[];
for(const scenario of ['legacy','source','old-studio','old-npc-optin','custom-duel','custom-hostile','authored-physical','tactical-authored','tactical-hostile','tactical-social','social-optin','group-companion','group-solo-transition']){
 const a=new old.CampaignRepository(new old.MemoryStorage()),b=new CampaignRepository(new MemoryStorage());const opts={campaignId:'social-compat-'+scenario,seed};await a.create(opts);await b.create(opts);
 const go=async(kind,payload={},face=null,expected=null,drawIndex=0)=>{const s=(await b.read()).state;let commandId=`compat_${s.revision}_${kind}`;if(face!==null){let found=false;for(let i=0;i<2000;i++){commandId=`compat_${s.revision}_${kind}_${i}`;if((await roll({seed,branchId:s.branchId,commandId,drawIndex})).face===face){found=true;break;}}assert.ok(found);}
 const cmd={commandId,campaignId:s.campaignId,branchId:s.branchId,actorId:'pc_001',origin:'manual-ui',expectedRevision:s.revision,kind,payload};const x=await a.dispatch(cmd),y=await b.dispatch(cmd);assert.equal(x.ok,expected===null,scenario+': '+kind+': '+x.code);if(expected){assert.equal(x.code,expected);denied++;}assert.equal(canonical(y),canonical(x),scenario+': '+kind);checked++;return y;};
 if(scenario!=='legacy'){
 if(['authored-physical','tactical-authored','tactical-social'].includes(scenario)){const p=getCharacterStart('Iron Body Acolyte');await go('CHARACTER_CREATE',{storyStart:'Iron Body Acolyte',displayName:'Compatibility witness',traits:[...p.requiredTraits],skills:['Qi Circulation'],attributes,locationId:p.locationId,areaId:p.areaId});}
 else{await go('SOURCE_ATTACH',{storyStart:'The Heavens Take Notice',traits:[],skills:['Qi Circulation','Fist Technique']});await go('SOURCE_ASSIGN_ATTRIBUTES',{attributes});await go('SOURCE_ENABLE_PROGRESSION');}
 if(scenario!=='source'){await go('COMBAT_POWER_ENABLE');await go('STUDIO_ENABLE');await go('CREATOR_DEFINE_ABILITY',hammer);if(scenario!=='old-studio'){await go('NPC_COMBAT_ENABLE');if(scenario.startsWith('tactical')||scenario==='social-optin')await go('NPC_TACTICS_ENABLE');if(scenario==='social-optin'){await go('NPC_SOCIAL_ENABLE');await go('CREATOR_DEFINE_NPC',{npcId:'social-rival',name:'Social Rival',role:'Wanderer',description:'Fixture.'});await go('NPC_COMBAT_BEGIN',{npcId:'encnpc_c_social-rival',stakes:'hostile'});await go('NPC_COMBAT_RETREAT');await go('WAIT',{ticks:8});await go('NPC_RECONCILE',{npcId:'encnpc_c_social-rival'});}if(scenario.startsWith('custom')||scenario==='tactical-hostile'){await go('CREATOR_DEFINE_NPC',{npcId:'compat-rival',name:'Old Rival',role:'Wanderer',description:'Fixture.'});const id='encnpc_c_compat-rival';const stakes=scenario==='custom-duel'?'duel':'hostile';await go('NPC_COMBAT_BEGIN',{npcId:id,stakes});await go('WAIT',{ticks:1},1,null,1);await go('NPC_COMBAT_STRIKE',{targetId:id},1);await go('STUDIO_CAST_TARGET',{abilityId:hammer.abilityId,targetId:id},20);if(stakes==='hostile'){await go('NPC_LOOT_CLAIM',{npcId:id});await go('WAIT',{ticks:1});await go('CREATOR_NPC_VITALS',{npcId:id,hp:1,qi:0});await go('NPC_COMBAT_BEGIN',{npcId:id,stakes});await go('STUDIO_CAST_TARGET',{abilityId:hammer.abilityId,targetId:id},20);await go('NPC_LOOT_CLAIM',{npcId:id},null,'NPC_LOOT_ALREADY_CLAIMED');}}else if(['authored-physical','tactical-authored','tactical-social'].includes(scenario)){await go('NPC_COMBAT_BEGIN',{npcId:'encnpc_a_074',stakes:scenario==='tactical-social'?'hostile':'duel'});await go('WAIT',{ticks:1},1,null,1);await go('WAIT',{ticks:1},1,null,1);await go('WAIT',{ticks:1},1,null,1);await go('NPC_COMBAT_RETREAT');if(scenario==='tactical-social'){await go('WORLD_LIFE_ENABLE');await go('RELATIONSHIPS_ENABLE');await go('MEET_NPC',{name:'Disciple Gang'});await go('SOCIAL_APPROACH',{name:'Disciple Gang',topic:'audience'});await go('NPC_APPOINTMENT_REQUEST',{npc:'Disciple Gang'});}}}}
 }
 if(scenario.startsWith('group-')){
   await go('NPC_TACTICS_ENABLE');await go('NPC_SOCIAL_ENABLE');await go('NPC_GROUP_ENABLE');
   for(const slug of ['compat-a','compat-b','compat-ally'])await go('CREATOR_DEFINE_NPC',{npcId:slug,name:slug,role:'Wanderer',description:'Fixture.'});
   const a='encnpc_c_compat-a',b='encnpc_c_compat-b',ally='encnpc_c_compat-ally';
   await go('NPC_GROUP_BEGIN',{npcId:a,secondId:b,thirdId:'none',companionId:ally});await go('NPC_GROUP_FOCUS',{targetId:b});await go('WAIT',{ticks:1},1,null,10);
   if(scenario==='group-companion'){await go('NPC_COMBAT_RETREAT');}else{await go('STUDIO_CAST_TARGET',{abilityId:hammer.abilityId,targetId:b},20);await go('WAIT',{ticks:1});await go('STUDIO_CAST_TARGET',{abilityId:hammer.abilityId,targetId:a},20);await go('NPC_LOOT_CLAIM',{npcId:a});await go('NPC_LOOT_CLAIM',{npcId:b});await go('WAIT',{ticks:1});await go('CREATOR_NPC_VITALS',{npcId:a,hp:1,qi:0});await go('NPC_COMBAT_BEGIN',{npcId:a,stakes:'duel'});await go('STUDIO_CAST_TARGET',{abilityId:hammer.abilityId,targetId:a},20);await go('NPC_LOOT_CLAIM',{npcId:a},null,'NPC_LOOT_ALREADY_CLAIMED');}
 }
 await go('WAIT',{ticks:4});const x=await a.read(),y=await b.read();assert.equal(canonical(x),canonical(y));assert.equal(y.state.npcCombat?.roster,undefined);
 for(const format of ['v1','v2']){const original=await a.exportBundle('branch-main',{format}),current=await b.exportBundle('branch-main',{format});assert.equal(canonical(original),canonical(current));const imported=new CampaignRepository(new MemoryStorage());const r=await imported.importBundle(original);assert.equal(r.stateHash,x.stateHash);assert.equal((await imported.verifyReplay()).stateHash,x.stateHash);}
 details.push({scenario,revision:y.state.revision,head:y.stateHash});
}
console.log(JSON.stringify({suite:'NPC_ROSTER_050_DIFFERENTIAL',scenarios:details.length,requests:checked,denied,commits:checked-denied,differences:0,saveFormats:['v1','v2'],details},null,2));
