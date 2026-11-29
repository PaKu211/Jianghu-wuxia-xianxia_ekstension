import test from 'node:test';
import assert from 'node:assert/strict';
import {initialState} from '../src/core/rulesets.js';
import {apply,preview,replay,assertState} from '../src/core/kernel.js';
import {canonical} from '../src/core/crypto.js';
import {roll} from '../src/core/rng.js';
import {sourceAbilityProfile} from '../src/source-systems/ability-profile.js';
import {TRAINABLE_SKILLS,EXTENDED_SKILLS,GENERALIZED_SKILLS,cumulativeSkillXP} from '../src/source-systems/training.js';
import {rpgCombatModifiers,RPG_SECLUSION_AREAS} from '../src/source-systems/rpg-progression.js';
import {abilityMovementBlocked,abilityQiBlocked} from '../src/source-systems/ability-catalog.js';
import {AREA_PATHS} from '../src/world/area-rules.js';
import {EXPLORATION_LINKS} from '../src/world/exploration.js';
import {projectRoleplay} from '../src/ui/roleplay.js';

const clone=structuredClone,targetId='npc_001';
const attributes={body:12,agility:12,endurance:12,spirit:14,comprehension:16,presence:10};
const practice={'Qi Circulation':12,'Medical Art':20,Insight:20,Meditation:4,'Body Tempering':2,'Fist Technique':8,'Sword Art':10,'Spirit Farming':10,'Wood Qi Cultivation':8,'Formation Mastery':22,'Soul Cultivation':16};
function command(s,kind,payload={},over={}){return {commandId:`rpgcore_${s.revision}_${kind}`,campaignId:s.campaignId,branchId:s.branchId,actorId:'pc_001',origin:'manual-ui',expectedRevision:s.revision,kind,payload,...over};}
async function run(s,kind,payload={},over={},verify=true){const r=await apply(s,command(s,kind,payload,over));assert.ok(r.ok,`${kind}: ${r.code}`);if(verify)assert.deepEqual(await replay(s,r.events),r.nextState);return r;}
async function step(s,kind,payload={},over={},verify=true){return (await run(s,kind,payload,over,verify)).nextState;}
async function face(s,wanted){for(let i=0;i<2000;i++){const commandId=`rpgcore_face_${s.revision}_${wanted}_${i}`;if((await roll({seed:s.seed,branchId:s.branchId,commandId})).face===wanted)return commandId;}throw Error('NO_FIXED_ROLL');}
async function deny(s,kind,payload,code,over={}){const before=canonical(s),r=await apply(s,command(s,kind,payload,over));assert.equal(r.ok,false,kind);assert.equal(r.code,code,kind);assert.deepEqual(r.events,[]);assert.equal(canonical(r.nextState),before);assert.equal(canonical(s),before);}
// All access, XP, points, learning and opt-in ledgers come from actual commands.
// Individual combat tests may adjust actor health/ratings or a legal allocation
// in an accepted boundary snapshot; those are not acquisition-reachability claims.
let basePromise;
async function base(){
 basePromise??=(async()=>{
  let s=await step(await initialState(),'SOURCE_ATTACH',{storyStart:'Blood Pool Initiate',traits:[],skills:Object.keys(practice)},{},false);
  s=await step(s,'SOURCE_ASSIGN_ATTRIBUTES',{attributes},{},false);s=await step(s,'SOURCE_ENABLE_PROGRESSION',{},{},false);s=await step(s,'CURRICULUM_ENABLE',{},{},false);
  for(const [name,level] of Object.entries(practice)){
   const kind=TRAINABLE_SKILLS.includes(name)?'SOURCE_TRAIN_SKILL':EXTENDED_SKILLS.includes(name)?'SOURCE_TRAIN_EXTENDED':GENERALIZED_SKILLS.includes(name)?'SOURCE_TRAIN_GENERALIZED':'CURRICULUM_TRAIN';
   for(let i=0;i<Math.ceil(cumulativeSkillXP(level)/50);i++){
    if(kind==='CURRICULUM_TRAIN'&&s.actors.pc_001.qi<5)s=await step(s,'MEDITATE',{},{},false);
    s=await step(s,kind,{name},{},false);
   }
  }
  while(s.actors.pc_001.qi<100)s=await step(s,'MEDITATE',{},{},false);
  assertState(s);return s;
 })();return clone(await basePromise);
}
async function fixture(names=[],{rpg=true,power=false,expanded=false}={}){
 let s=await base();for(const name of names)s=await step(s,'SOURCE_LEARN_ABILITY',{name});
 if(rpg)s=await step(s,'RPG_ENABLE');if(power)s=await step(s,'COMBAT_POWER_ENABLE');if(expanded)s=await step(s,'ABILITY_EFFECTS_ENABLE');
 return s;
}
async function incoming(s,f=20){return run(s,'ATTACK',{targetId:'pc_001',techniqueId:'basic_sword'},{actorId:targetId,commandId:await face(s,f)});}
async function cast(s,name,kind='COMBAT_CAST',f=20){return run(s,kind,{name,targetId},{commandId:await face(s,f)});}

test('RPGCORE01 ATTACK uses RPG agility, body and defender endurance without mutating actor ratings',async()=>{
 const s=await fixture(),ratings=clone(s.actors),mods=rpgCombatModifiers(s);assert.equal(mods.hit,1);assert.equal(mods.physicalDamage,1);assert.equal(mods.armor,1);
 const plain=clone(s);delete plain.rpgProgression;const over={commandId:await face(s,7)};
 const low=await run(plain,'ATTACK',{targetId,techniqueId:'basic_sword'},over),high=await run(s,'ATTACK',{targetId,techniqueId:'basic_sword'},over);
 assert.match(low.receipt.summary,/Missed/);assert.match(high.receipt.summary,/Hit/);assert.equal(s.actors[targetId].hp-high.nextState.actors[targetId].hp,12);
 const a=await incoming(s),b=await incoming(plain);assert.equal(s.actors.pc_001.hp-a.nextState.actors.pc_001.hp,9);assert.equal(plain.actors.pc_001.hp-b.nextState.actors.pc_001.hp,10);
 for(const id of Object.keys(ratings))for(const k of ['attackRating','defenseRating','armorRating'])assert.equal(high.nextState.actors[id][k],ratings[id][k]);
});

test('RPGCORE02 COMBAT_CAST uses RPG Qi damage and agility, and explicit physical casts use body',async()=>{
 let s=await fixture(['Qi Burst','Basic Iron Fist']);const plain=clone(s);delete plain.rpgProgression;
 const mod=rpgCombatModifiers(s),over={commandId:await face(s,7)};
 const a=await run(s,'COMBAT_CAST',{name:'Qi Burst',targetId},over),b=await run(plain,'COMBAT_CAST',{name:'Qi Burst',targetId},over);
 assert.match(a.receipt.summary,/hit/);assert.match(b.receipt.summary,/missed/);assert.equal(s.actors[targetId].hp-a.nextState.actors[targetId].hp,19+mod.qiDamage);
 s=await step(s,'COMBAT_POWER_ENABLE');const physical=await cast(s,'Basic Iron Fist');assert.equal(s.actors[targetId].hp-physical.nextState.actors[targetId].hp,15+mod.physicalDamage);
});

test('RPGCORE03 equipment assists use and combat projection but cannot qualify permanent learning or refill capacities',async()=>{
 let s=await fixture();s.sourceSystems.attributeAllocation={body:13,agility:13,endurance:13,spirit:12,comprehension:13,presence:12};assertState(s);
 const hp=s.actors.pc_001.hp,qi=s.actors.pc_001.qi,caps=[s.actors.pc_001.maxHp,s.actors.pc_001.maxQi,s.rpgProgression.maxWillpower];
 s=await step(s,'SOURCE_EQUIP',{itemId:'Blood Jade Amulet'});assert.equal(sourceAbilityProfile(s).attributes.spirit,14);assert.equal(sourceAbilityProfile(s,{permanent:true}).attributes.spirit,13);
 await deny(s,'SOURCE_LEARN_ABILITY',{name:'Soul Chain Bind'},'ABILITY_REQUIREMENT_UNMET');
 for(let i=0;i<3;i++){s=await step(s,'SOURCE_UNEQUIP',{slot:'dantian'});s=await step(s,'SOURCE_EQUIP',{itemId:'Blood Jade Amulet'});}
 assert.equal(s.actors.pc_001.hp,hp);assert.equal(s.actors.pc_001.qi,qi);assert.deepEqual([s.actors.pc_001.maxHp,s.actors.pc_001.maxQi,s.rpgProgression.maxWillpower],caps);
});

test('RPGCORE04 misses and fully absorbed hits preserve later barrier layers; penetrating hits consume exactly one',async()=>{
 let s=await fixture(['Qi Ward','Eight Trigram Barrier'],{expanded:true});
 s=await step(s,'ABILITY_EXECUTE',{name:'Eight Trigram Barrier'});s=await step(s,'COMBAT_CAST',{name:'Qi Ward'});
 const miss=await incoming(s,1);assert.match(miss.receipt.summary,/Missed/);assert.ok(miss.nextState.sourceCombat.ward);assert.equal(miss.nextState.abilityEffects.active.ward.hitsRemaining,3);
 const first=await incoming(miss.nextState);assert.equal(first.nextState.sourceCombat.ward,null);assert.equal(first.nextState.abilityEffects.active.ward.hitsRemaining,3);assert.equal(first.nextState.actors.pc_001.hp,s.actors.pc_001.hp);
 const second=await incoming(first.nextState);assert.equal(second.nextState.abilityEffects.active.ward.hitsRemaining,2);assert.equal(second.nextState.actors.pc_001.hp,s.actors.pc_001.hp);
});

test('RPGCORE05 rooted stance rejects every movement entry point, expires, and permits movement after expiry',async()=>{
 let s=await fixture(['Iron Bell Stance'],{expanded:true});s=await step(s,'EXPEDITION_ENABLE');s=await step(s,'ABILITY_EXECUTE',{name:'Iron Bell Stance'});assert.ok(abilityMovementBlocked(s,'pc_001'));
 for(const [kind,payload] of [['MOVE_AREA',{toArea:'Spring Path'}],['WALK_LOCATION',{toLocation:'Spirit Herb Market'}],['TRAVEL_LOCATION',{toLocation:'Spirit Herb Market'}],['CHARACTER_DEPART',{}]])await deny(s,kind,payload,'ABILITY_MOVEMENT_BLOCKED');
 const loc=s.actors.pc_001.locationId,edge=EXPLORATION_LINKS.find(e=>e.from===loc||e.to===loc);assert.ok(edge);await deny(s,'EXPEDITION_TRAVEL',{toLocation:edge.from===loc?edge.to:edge.from},'ABILITY_MOVEMENT_BLOCKED');
 s=await step(s,'WAIT',{ticks:2});assert.equal(abilityMovementBlocked(s,'pc_001'),false);assert.equal(s.abilityEffects.active.ward,undefined);
 const toArea=AREA_PATHS[s.actors.pc_001.locationId][s.actors.pc_001.areaId][0];assert.ok(toArea);s=await step(s,'MOVE_AREA',{toArea});assert.equal(s.actors.pc_001.areaId,toArea);
});

test('RPGCORE06 source bind and expanded bind block NPC movement, and root drain is bounded over long waits',async()=>{
 for(const [name,kind] of [['Ice Prison Bind','COMBAT_CAST'],['Root Binding','ABILITY_EXECUTE']]){
  let s=await fixture([name],{power:true,expanded:true});s=(await cast(s,name,kind)).nextState;const toArea=AREA_PATHS[s.actors[targetId].locationId][s.actors[targetId].areaId][0];
  await deny(s,'MOVE_AREA',{toArea},kind==='COMBAT_CAST'?'COMBAT_IMMOBILIZED':'ABILITY_MOVEMENT_BLOCKED',{actorId:targetId});
  const long=await step(s,'WAIT',{ticks:5});let short=s;for(let i=0;i<5;i++)short=await step(short,'WAIT',{ticks:1});
  assert.deepEqual(long.actors,short.actors);assert.deepEqual(long.abilityEffects,short.abilityEffects);assert.equal(long.actors[targetId].qi,kind==='COMBAT_CAST'?60:54);
 }
});

test('RPGCORE07 Qi-use seals block NPC attacks while only the recovery seal blocks meditation and items',async()=>{
 for(const name of ['Soul Chain Bind','Sealing Formation Bind']){
  let s=await fixture([name],{power:true,expanded:true});s=(await cast(s,name,'ABILITY_EXECUTE')).nextState;
  assert.equal(abilityQiBlocked(s,targetId),true);assert.equal(abilityQiBlocked(s,targetId,true),name==='Sealing Formation Bind');
  await deny(s,'ATTACK',{targetId:'pc_001',techniqueId:'basic_sword'},'ABILITY_QI_BLOCKED',{actorId:targetId});
  s.inventories[targetId]={capacity:5,items:{training_herb:1}};assertState(s);
  if(name==='Sealing Formation Bind')for(const [kind,payload] of [['MEDITATE',{}],['USE_ITEM',{itemId:'training_herb'}]])await deny(s,kind,payload,'ABILITY_QI_RECOVERY_BLOCKED',{actorId:targetId});
  else {const m=await step(s,'MEDITATE',{}, {actorId:targetId});assert.equal(m.actors[targetId].qi,60);}
 }
});

test('RPGCORE08 sealed NPC cannot spend Qi through the historical BREAKTHROUGH command',async()=>{
 let s=await fixture(['Sealing Formation Bind'],{power:true,expanded:true});s.actors[targetId].maxQi=100;s.actors[targetId].qi=100;s.actors[targetId].cultivationProgress=100;s.inventories[targetId]={capacity:5,items:{spirit_pill:1}};assertState(s);
 s=(await cast(s,'Sealing Formation Bind','ABILITY_EXECUTE')).nextState;
 await deny(s,'BREAKTHROUGH',{},'ABILITY_QI_BLOCKED',{actorId:targetId});
});

test('RPGCORE09 lethal damage clears both defense ledgers and never restores dead actors through RPG settlement',async()=>{
 let s=await fixture(['Qi Ward','Eight Trigram Barrier'],{expanded:true});s=await step(s,'ABILITY_EXECUTE',{name:'Eight Trigram Barrier'});s=await step(s,'COMBAT_CAST',{name:'Qi Ward'});
 s.actors.pc_001.hp=1;s.actors[targetId].masteryByTechnique.basic_sword=1000;assertState(s);const r=await incoming(s);
 assert.equal(r.nextState.actors.pc_001.hp,0);assert.equal(r.nextState.actors.pc_001.alive,false);assert.equal(r.nextState.sourceCombat.ward,null);assert.deepEqual(r.nextState.abilityEffects.active,{});
 await deny(r.nextState,'MEDITATE',{},'ACTOR_INCAPACITATED');
});

test('RPGCORE10 seclusion deviation can kill after action settlement and still clears active ability defense',async()=>{
 let s=await fixture(['Eight Trigram Barrier'],{expanded:true});const [locationId,areaId]=Object.entries(RPG_SECLUSION_AREAS)[0];s.actors.pc_001.locationId=locationId;s.actors.pc_001.areaId=areaId;assertState(s);
 s=await step(s,'ABILITY_EXECUTE',{name:'Eight Trigram Barrier'});s=await step(s,'SECLUSION_ENTER');for(let i=0;i<3;i++)s=await step(s,'SECLUSION_ADVANCE');
 assert.equal(s.rpgProgression.meditationDepth,4);s.rpgProgression.willpower=10;s.actors.pc_001.hp=1;assertState(s);const r=await run(s,'WAIT',{ticks:1});
 assert.equal(r.nextState.actors.pc_001.hp,0);assert.equal(r.nextState.rpgProgression.meditationDepth,0);assert.equal(r.nextState.rpgProgression.lastSeclusion.result,'deviation');assert.deepEqual(r.nextState.abilityEffects.active,{});
});

test('RPGCORE11 typed burn death clears expanded bind and legacy immobilization in the same commit',async()=>{
 let s=await fixture(['Root Binding','Ice Prison Bind','Flame Palm Strike'],{power:true,expanded:true});s.actors[targetId].hp=s.actors[targetId].maxHp=1000;
 s=(await cast(s,'Root Binding','ABILITY_EXECUTE')).nextState;s=(await cast(s,'Ice Prison Bind')).nextState;s=(await cast(s,'Flame Palm Strike')).nextState;
 assert.ok(s.abilityEffects.active.bind);s.actors[targetId].hp=1;assertState(s);const r=await run(s,'WAIT',{ticks:1});
 assert.equal(r.nextState.actors[targetId].alive,false);assert.equal(r.nextState.sourceStatuses.burn,null);assert.equal(r.nextState.sourceCombat.bind,null);assert.equal(r.nextState.abilityEffects.active.bind,undefined);
});

test('RPGCORE12 large actor rating arithmetic and elapsed clock overflow fail without rounding exploits or partial writes',async()=>{
 let s=await fixture();s.actors.pc_001.attackRating=Number.MAX_SAFE_INTEGER;s.actors[targetId].defenseRating=Number.MAX_SAFE_INTEGER;assertState(s);
 const a=await run(s,'ATTACK',{targetId,techniqueId:'basic_sword'},{commandId:await face(s,9)});assert.match(a.receipt.summary,/Hit/);
 const b=await run(s,'ATTACK',{targetId,techniqueId:'basic_sword'},{commandId:await face(s,8)});assert.match(b.receipt.summary,/Missed/);
 s.logicalTick=Number.MAX_SAFE_INTEGER;s.rpgProgression.lastSettledTick=s.logicalTick;assertState(s);await deny(s,'WAIT',{ticks:1},'INVALID_INTEGER');
});

test('RPGCORE13 roleplay HUD shows committed resources, modifiers and earned curriculum without changing the campaign',async()=>{
 const s=await fixture(['Eight Trigram Barrier'],{expanded:true}),before=canonical(s),v=projectRoleplay({state:s});
 assert.equal(v.meters.find(x=>x.name==='Willpower').value,s.rpgProgression.willpower);assert.equal(v.source.skills.find(x=>x.name==='Formation Mastery').practice.level,22);
 assert.equal(v.attributes.find(x=>x.name==='RPG hit modifier').value,rpgCombatModifiers(s).hit);assert.equal(v.source.traits.includes('Qi Condensation'),true);assert.equal(v.source.effectiveAttributes,true);
 v.meters.find(x=>x.name==='Willpower').value=999;v.source.traits.push('Forged');assert.equal(canonical(s),before);
});
