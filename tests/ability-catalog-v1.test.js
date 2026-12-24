import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {initialState,murim} from '../src/core/rulesets.js';
import {canonical,clone} from '../src/core/crypto.js';
import {REGISTRY,SOURCE_SHA256} from '../src/source-systems/data/public-registry.js';
import {MAX_TRAINING_SESSIONS} from '../src/source-systems/training.js';
import {CURRENT_COMBAT_ABILITIES} from '../src/source-systems/combat-effects.js';
import {POWER_FORMAT} from '../src/source-systems/combat-power.js';
import {ABILITY_CATALOG,ITEM_CATALOG,ABILITY_EFFECTS,ABILITY_EFFECTS_POLICY,ABILITY_EFFECTS_POLICY_V2,ABILITY_EFFECTS_POLICY_V3,ABILITY_EFFECTS_POLICY_V4,ABILITY_EFFECTS_POLICY_V5,ABILITY_EFFECTS_POLICY_V6,ABILITY_EFFECTS_POLICY_V7,ABILITY_EFFECTS_POLICY_V8,ABILITY_EFFECTS_POLICY_V9,ABILITY_EFFECTS_POLICY_V10,ABILITY_EFFECTS_POLICY_V11,ABILITY_EFFECTS_POLICY_V12,ABILITY_EFFECTS_POLICY_V13,ABILITY_EFFECTS_POLICY_V14,ABILITY_EFFECTS_POLICY_V15,ABILITY_EFFECTS_POLICY_V16,ABILITY_EFFECTS_POLICY_V17,ABILITY_EFFECTS_POLICY_V18,ABILITY_EFFECTS_POLICY_V19,ABILITY_EFFECTS_POLICY_V20,ABILITY_EFFECTS_POLICY_V21,ABILITY_EFFECTS_POLICY_V22,ABILITY_EFFECTS_POLICY_V23,ABILITY_EFFECTS_POLICY_V24,ABILITY_EFFECTS_POLICY_V25,ABILITY_EFFECTS_POLICY_V26,ABILITY_EFFECTS_POLICY_V27,ABILITY_EFFECTS_POLICY_V28,ABILITY_EFFECTS_POLICY_V29,ABILITY_EFFECTS_POLICY_V30,ABILITY_EFFECTS_POLICY_V31,ABILITY_EFFECTS_POLICY_V32,ABILITY_EFFECTS_POLICY_V33,ABILITY_EFFECTS_POLICY_V34,ABILITY_EFFECTS_POLICY_V35,ABILITY_EFFECTS_POLICY_V36,ABILITY_EFFECTS_POLICY_V37,ABILITY_EFFECTS_POLICY_V38,ABILITY_EFFECTS_POLICY_V39,ABILITY_EFFECTS_POLICY_V40,ABILITY_EFFECTS_POLICY_V41,ABILITY_EFFECTS_POLICY_V42,ABILITY_EFFECTS_POLICY_V43,ABILITY_EFFECTS_POLICY_V44,ABILITY_EFFECTS_POLICY_V45,NEW_ABILITY_NAMES,LEGACY_ABILITY_NAMES,dryRunCatalogAbility,implementationCoverage,previewAbilityEffect,applyAbilityEffect,assertAbilityEffects,advanceAbilityEffects,absorbAbilityDefense,abilityMovementBlocked,abilityQiBlocked,abilityCombatModifiers,abilityEffectOptions,abilityEffectsView} from '../src/source-systems/ability-catalog.js';
import {ABILITY_EFFECTS_POLICY_V46} from '../src/source-systems/ability-catalog.js';
import {ABILITY_EFFECTS_POLICY_V47} from '../src/source-systems/ability-catalog.js';
import {ABILITY_EFFECTS_POLICY_V48} from '../src/source-systems/ability-catalog.js';
import {ABILITY_EFFECTS_POLICY_V49,ABILITY_EFFECTS_POLICY_V50} from '../src/source-systems/ability-catalog.js';

const source=JSON.parse(readFileSync(new URL('../worldpack/New World.json',import.meta.url),'utf8'));
const command=(kind,payload={})=>({kind,payload,actorId:'pc_001',origin:'manual-ui'});
// Unit-only prerequisite stress fixture. This deliberately is not represented
// as a naturally earned campaign or used as proof of acquisition reachability.
async function fixture(){
 const s=await initialState();s.revision=100;s.logicalTick=10000;
 s.actors.pc_001.qi=1000;s.actors.pc_001.maxQi=1000;s.actors.pc_001.hp=50;
 s.actors.npc_001={...s.actors.npc_001,locationId:s.actors.pc_001.locationId,areaId:s.actors.pc_001.areaId,hp:1000,maxHp:1000,qi:1000,maxQi:1000,realmId:s.actors.pc_001.realmId};
 s.sourceSystems={format:'jianghu-main-source-v4',storyStart:'Hearth and Home',selectedTraits:[],selectedSkills:Object.keys(REGISTRY.skills),inventory:{},equipped:{},learnedAbilities:[...NEW_ABILITY_NAMES],lastUsed:{},attributeAllocation:Object.fromEntries(REGISTRY.settings.attributeNames.map(n=>[n,40])),progression:{attributeIncreases:{}},training:Object.fromEntries(Object.keys(REGISTRY.skills).map(n=>[n,{sessions:MAX_TRAINING_SESSIONS,lastTick:s.logicalTick}]))};
 s.sourcePower={format:POWER_FORMAT,sourceHash:SOURCE_SHA256};
 return s;
}
function act(state,kind,payload={},face=20){
 const draft=clone(state),c=command(kind,payload),gate=previewAbilityEffect(draft,c);
 const summary=applyAbilityEffect(draft,c,gate,{face},murim);draft.revision++;
 advanceAbilityEffects(state,draft);assertAbilityEffects(draft);
 return {state:draft,summary,gate};
}
async function enabled(policy){return act(await fixture(),'ABILITY_EFFECTS_ENABLE',policy?{policy}:{}).state;}
function payload(name,targetId='npc_001'){return ABILITY_EFFECTS[name].target==='self'?{name}:{name,targetId};}
function deny(s,c,code){const before=canonical(s);assert.throws(()=>previewAbilityEffect(s,c),new RegExp(code));assert.equal(canonical(s),before);}

test('AC1-01 all 632 requirements and 311 item bonus records match independent raw source',()=>{
 assert.equal(Object.keys(ABILITY_CATALOG).length,632);assert.equal(Object.keys(ITEM_CATALOG).length,311);
 assert.deepEqual(Object.keys(ABILITY_CATALOG),Object.keys(source.abilities).sort());
 assert.deepEqual(Object.keys(ITEM_CATALOG),Object.keys(source.itemTypes).sort());
 for(const [name,a] of Object.entries(source.abilities)){
  const compiled=ABILITY_CATALOG[name];assert.equal(compiled.bonus,a.bonus,name);assert.equal(compiled.cooldown,a.cooldown,name);assert.deepEqual(compiled.requirements,a.requirements,name);assert.ok(Object.isFrozen(compiled));assert.ok(Object.isFrozen(compiled.requirements));
 }
 let bonuses=0;for(const [name,x] of Object.entries(source.itemTypes)){assert.deepEqual(ITEM_CATALOG[name].bonuses,x.bonuses,name);bonuses+=x.bonuses.length;assert.ok(Object.isFrozen(ITEM_CATALOG[name].bonuses));}
              assert.equal(bonuses,307);assert.deepEqual(LEGACY_ABILITY_NAMES,CURRENT_COMBAT_ABILITIES);assert.equal(LEGACY_ABILITY_NAMES.length,17);assert.equal(NEW_ABILITY_NAMES.length,168);
});

test('AC1-02 catalog compilation stays lazy on kernel import and never interprets arbitrary names',()=>{
 const code="const {REGISTRY}=await import('./src/source-systems/data/public-registry.js');await import('./src/source-systems/ability-catalog.js');console.log(JSON.stringify(['traits','gameModes','premadeCharacters','traitCategories'].map(k=>typeof Object.getOwnPropertyDescriptor(REGISTRY,k).get==='function')));";
 assert.deepEqual(JSON.parse(execFileSync(process.execPath,['--input-type=module','-e',code],{cwd:new URL('..',import.meta.url),encoding:'utf8'})),[true,true,true,true]);
 for(const name of ['__proto__','constructor','not-a-source-ability'])assert.equal(dryRunCatalogAbility(null,name).code,'UNKNOWN_ABILITY');
});

test('AC1-03 every catalog ability has independent resource totals and exact cooldown boundaries',()=>{
 const base={logicalTick:1000,characterLevel:200,attributes:Object.fromEntries(source.attributeSettings.attributeNames.map(n=>[n,100])),skills:Object.fromEntries(Object.keys(source.skills).map(n=>[n,100])),traits:Object.keys(source.traits),resources:{Qi:10000,Vitality:10000,Willpower:10000,'Meditation Depth':5},learnedAbilities:Object.keys(source.abilities),lastUsed:{}};
 let nonQi=0;
 for(const [name,a] of Object.entries(source.abilities)){
  const before=canonical(base),result=dryRunCatalogAbility(base,name);assert.equal(result.ok,true,`${name}: ${result.code}`);
  const costs={};for(const r of a.requirements)if(r.type==='resource')costs[r.variable]=(costs[r.variable]??0)+r.amount;
  assert.deepEqual(result.costs,costs,name);assert.equal(canonical(base),before);
  if(Object.keys(costs).some(k=>k!=='Qi'))nonQi++;
  if(a.cooldown>0){const p={...base,lastUsed:{[name]:1000}};assert.equal(dryRunCatalogAbility(p,name,{tick:1000+a.cooldown-1}).code,'ABILITY_COOLDOWN',name);assert.equal(dryRunCatalogAbility(p,name,{tick:1000+a.cooldown}).ok,true,name);}
 }
 assert.equal(nonQi,46);
 const unavailable=clone(base);delete unavailable.resources.Willpower;
 assert.equal(dryRunCatalogAbility(unavailable,'Iron Will Stance').code,'ABILITY_REQUIREMENT_UNMET');
});

test('AC1-04 coverage separates catalog, prerequisite, concrete component, and full narrative semantics',()=>{
    const c=implementationCoverage();assert.deepEqual(c.counts,{abilities:632,items:311,legacyAbilityComponents:17,newAbilityComponents:168,unsupportedAbilityEffects:447,itemBonusEntries:307,legacyConsumables:3});
 assert.equal(c.abilities.filter(a=>a.fullSourceEffect).length,0);assert.equal(c.items.filter(a=>a.fullSourceEffect).length,0);
 assert.equal(c.abilities.find(a=>a.name==='Architecture - Fortress Doctrine').effectRoute,'unsupported');
 assert.equal(ITEM_CATALOG['Beast Healing Pill'].legacyConsumable,false);assert.equal(ITEM_CATALOG['Meditation Cushion'].legacyConsumable,false);
 assert.equal(c.abilities.find(a=>a.name==='Fist Art - Celestial Hammer Strike').omissions.includes('No crater creation or area damage'),true);
 assert.equal(JSON.stringify(c).includes('hiddenInfo'),false);
});

test('AC1-05 explicit opt-in is one-time and grants no resources, skills, or inventory',async()=>{
 const s=await fixture(),before=clone(s),x=act(s,'ABILITY_EFFECTS_ENABLE').state;
 assert.deepEqual(s,before);assert.equal(x.logicalTick,s.logicalTick);assert.deepEqual(x.actors,s.actors);assert.deepEqual(x.sourceSystems,s.sourceSystems);
 assert.equal(x.abilityEffects.policy,ABILITY_EFFECTS_POLICY,'historical enable payloads retain v1 replay behavior');
 assert.equal(x.abilityEffects.uses,0);assert.deepEqual(x.abilityEffects.active,{});
 deny(x,command('ABILITY_EFFECTS_ENABLE'),'ABILITY_EFFECTS_ALREADY_ENABLED');
 deny(s,command('ABILITY_EXECUTE',{name:'Bruise-Fading Breath'}),'ABILITY_EFFECTS_NOT_ENABLED');
});

test('AC1-06 each of 168 curated names has an executable state component and pays source costs',async()=>{
    for(const name of NEW_ABILITY_NAMES){
      const s=await enabled(ABILITY_EFFECTS_POLICY_V50),p=payload(name),a=source.abilities[name],e=ABILITY_EFFECTS[name];
    const policyEffect=abilityEffectOptions(s).find(row=>row.name===name)?.effect;
    assert.ok(policyEffect,`${name} is available under v50`);
   if(e.target==='bonded-companion'||policyEffect?.requiresBond){
    const companionId='encnpc_c_ability-suite';
    s.actors[companionId]={...clone(s.actors.npc_001),displayName:'Ability Suite Beast',qi:500,maxQi:1000};
    s.eventProgression={records:[{eventId:'nq_beasthall_wander',phase:'completed',terminal:{reason:'bonded',npcId:companionId}}]};
    s.npcCombat={bindings:{[companionId]:{kind:'custom'}},roster:{members:{[companionId]:{joinedRevision:1,joinedTick:s.logicalTick}},profiles:{}},
     tactics:{memory:{[companionId]:{hostile:0}}},social:{apologies:{[companionId]:{count:0}}}};
    if(e.target==='bonded-companion')p.targetId=companionId;
   }
    const readyEffect=abilityEffectOptions(s).find(row=>row.name===name)?.effect;
    if(readyEffect?.requiresVictory)s.npcCombat={active:null,lastOutcome:{npcId:'npc_001',encounterRevision:s.revision-2,revision:s.revision-1,tick:s.logicalTick,outcome:'kill',rewardCreated:true}};
    if(a.requirements.some(q=>q.type==='resource'&&q.variable==='Willpower'))s.rpgProgression={willpower:100,earnedTraits:{}};
    if(readyEffect?.kind==='restore'&&readyEffect.amount>0&&readyEffect.target!=='self')s.actors[p.targetId].hp-=20;
    if(readyEffect?.requiresEmptyQi)s.actors.pc_001.qi=0;
    else if(readyEffect?.target==='self'&&(readyEffect.qi??0)>0)s.actors.pc_001.qi-=readyEffect.qi;
    const r=act(s,'ABILITY_EXECUTE',p);
    const qiCost=a.requirements.filter(q=>q.type==='resource'&&q.variable==='Qi').reduce((n,q)=>n+q.amount,0);
    const qiRestore=e.target==='self'?Math.min(e.qi??0,s.actors.pc_001.maxQi-(s.actors.pc_001.qi-qiCost)):0,
     qiTransfer=Math.min(e.qiTransferPerHit,s.actors.npc_001.qi,Math.max(0,s.actors.pc_001.maxQi-(s.actors.pc_001.qi-qiCost))),
     selfQi=Math.min(e.selfQi??0,s.actors.pc_001.maxQi-(s.actors.pc_001.qi-qiCost));
    assert.equal(r.state.actors.pc_001.qi,s.actors.pc_001.qi-qiCost+qiRestore+qiTransfer+selfQi,name);
   assert.equal(r.state.logicalTick,s.logicalTick+1,name);assert.equal(r.state.sourceSystems.lastUsed[name],r.state.logicalTick,name);
   assert.equal(r.state.abilityEffects.uses,1,name);assert.deepEqual(r.state.sourceSystems.inventory,s.sourceSystems.inventory,name);
    if(e.kind==='restore'){const id=e.target==='self'?'pc_001':p.targetId;assert.ok(r.state.actors[id].hp>s.actors[id].hp||r.state.actors[id].meridianIntegrity>s.actors[id].meridianIntegrity||r.state.actors[id].qi>s.actors[id].qi||r.state.actors.pc_001.qi>s.actors.pc_001.qi-qiCost,name);}
  else if(e.kind==='strike')assert.ok(r.state.actors.npc_001.hp<s.actors.npc_001.hp,name);
  else assert.equal(Object.values(r.state.abilityEffects.active)[0].name,name);
 }
});

test('AC1-07 unsupported effect, wrong origin/target, unknown fields, distance, ownership, funds fail without mutation',async()=>{
 const s=await enabled();deny(s,command('ABILITY_EXECUTE',{name:'Architecture - Fortress Doctrine'}),'ABILITY_EFFECT_UNSUPPORTED');
 deny(s,{...command('ABILITY_EXECUTE',{name:'Bruise-Fading Breath'}),actorId:'npc_001'},'ABILITY_PLAYER_REQUIRED');
 deny(s,command('ABILITY_EXECUTE',{name:'Bone-Cracking Fist',targetId:'pc_001'}),'INVALID_TARGET');
 deny(s,command('ABILITY_EXECUTE',{name:'Bone-Cracking Fist',targetId:'__proto__'}),'INVALID_TARGET');
 deny(s,command('ABILITY_EXECUTE',{name:'Bruise-Fading Breath',amount:99999}),'ABILITY_PAYLOAD_INVALID');
 const far=clone(s);far.actors.npc_001.areaId='not-local';deny(far,command('ABILITY_EXECUTE',payload('Bone-Cracking Fist')),'OUT_OF_RANGE');
 const unlearned=clone(s);unlearned.sourceSystems.learnedAbilities=[];deny(unlearned,command('ABILITY_EXECUTE',{name:'Bruise-Fading Breath'}),'ABILITY_NOT_LEARNED');
 const poor=clone(s);poor.actors.pc_001.qi=0;deny(poor,command('ABILITY_EXECUTE',{name:'Bruise-Fading Breath'}),'ABILITY_REQUIREMENT_UNMET');
});

test('AC1-08 altered gate or missing random roll cannot spend resources or create a receipt',async()=>{
 const s=await enabled(),c=command('ABILITY_EXECUTE',payload('Bone-Cracking Fist')),gate=previewAbilityEffect(s,c),before=canonical(s);
 assert.throws(()=>applyAbilityEffect(s,c,{...gate,costs:{Qi:0}},{face:20},murim),/ABILITY_GATE_MISMATCH/);assert.equal(canonical(s),before);
 assert.throws(()=>applyAbilityEffect(s,c,gate,null,murim),/ABILITY_ROLL_REQUIRED/);assert.equal(canonical(s),before);
});

test('AC1-09 misses spend actual source costs; stronger realm cannot be defeated or bound',async()=>{
 const s=await enabled();s.actors.npc_001.defenseRating=1000;
 const miss=act(s,'ABILITY_EXECUTE',payload('Bone-Cracking Fist'));assert.match(miss.summary,/missed/);assert.equal(miss.state.actors.npc_001.hp,s.actors.npc_001.hp);assert.ok(miss.state.actors.pc_001.qi<s.actors.pc_001.qi);
 const high=await enabled();high.actors.npc_001.realmId='Core Formation';
 assert.equal(act(high,'ABILITY_EXECUTE',payload('Bone-Cracking Fist')).state.actors.npc_001.hp,high.actors.npc_001.hp);
 const one=await enabled();one.actors.npc_001.realmId='Foundation Establishment';one.actors.npc_001.hp=1;
 assert.equal(act(one,'ABILITY_EXECUTE',payload("Legend's Fist")).state.actors.npc_001.hp,1);
 assert.equal(act(one,'ABILITY_EXECUTE',payload('Root Binding')).state.abilityEffects.active.bind,undefined);
});

test('AC1-10 layer consumption, expiry boundary, halve semantics, and immobilization are concrete',async()=>{
 let s=act(await enabled(),'ABILITY_EXECUTE',{name:'Blade Qi Armor'}).state;const cast=s.logicalTick;
 assert.deepEqual(absorbAbilityDefense(s,'pc_001',13,cast+1),{damage:3,absorbed:10,reduced:0});assert.equal(s.abilityEffects.active.ward.hitsRemaining,2);
 assert.deepEqual(absorbAbilityDefense(s,'pc_001',0,cast+1),{damage:0,absorbed:0,reduced:0});assert.equal(s.abilityEffects.active.ward.hitsRemaining,2);
 absorbAbilityDefense(s,'pc_001',13,cast+2);absorbAbilityDefense(s,'pc_001',13,cast+3);assert.equal(s.abilityEffects.active.ward,undefined);
 s=act(await enabled(),'ABILITY_EXECUTE',{name:'Iron Bell Stance'}).state;assert.equal(abilityMovementBlocked(s,'pc_001'),true);assert.equal(absorbAbilityDefense(s,'pc_001',9,s.logicalTick+1).damage,5);assert.equal(abilityMovementBlocked(s,'pc_001'),false);
 s=act(await enabled(),'ABILITY_EXECUTE',{name:'Wind Barrier'}).state;const expires=s.abilityEffects.active.ward.expiresAt;
 const boundary=clone(s);assert.equal(absorbAbilityDefense(boundary,'pc_001',22,expires).damage,1);
 assert.equal(absorbAbilityDefense(s,'pc_001',22,expires+1).damage,22);
 const ended=clone(s);ended.logicalTick=expires;advanceAbilityEffects(s,ended);assert.deepEqual(ended.abilityEffects.active,{});assertAbilityEffects(ended);
});

test('AC1-11 bounded drain advances only elapsed source ticks, never resets or compounds on refresh',async()=>{
 const s=act(await enabled(),'ABILITY_EXECUTE',payload('Root Binding')).state,after=clone(s);
 after.logicalTick+=100;advanceAbilityEffects(s,after);assert.equal(after.actors.npc_001.qi,s.actors.npc_001.qi-6);assert.equal(after.abilityEffects.active.bind,undefined);
 const refreshed=clone(after);advanceAbilityEffects(after,refreshed);assert.equal(refreshed.actors.npc_001.qi,after.actors.npc_001.qi);assertAbilityEffects(after);
});

test('AC1-12 status suppression expires and realm protection is retained',async()=>{
 let s=act(await enabled(),'ABILITY_EXECUTE',payload('Soul Chain Bind')).state;
 assert.equal(abilityQiBlocked(s,'npc_001'),true);assert.equal(abilityQiBlocked(s,'npc_001',true),false);assert.equal(abilityQiBlocked(s,'pc_001'),false);
 const end=clone(s);end.logicalTick=s.abilityEffects.active.silence.expiresAt;advanceAbilityEffects(s,end);assert.equal(abilityQiBlocked(end,'npc_001'),false);
 s=act(await enabled(),'ABILITY_EXECUTE',payload('Sealing Formation Bind')).state;assert.equal(abilityQiBlocked(s,'npc_001',true),true);
 s=act(await enabled(),'ABILITY_EXECUTE',payload('Deep Sea Fist - Pressure Crusher')).state;
 assert.deepEqual(abilityCombatModifiers(s,'npc_001','pc_001'),{hit:-2,defense:0});
});

test('AC1-13 restoration is capped, cannot revive, and no-op restoration refuses payment',async()=>{
 const s=await enabled();s.actors.pc_001.hp=s.actors.pc_001.maxHp-2;
 const out=act(s,'ABILITY_EXECUTE',{name:'Bruise-Fading Breath'}).state;assert.equal(out.actors.pc_001.hp,out.actors.pc_001.maxHp);
 const full=await enabled();full.actors.pc_001.hp=full.actors.pc_001.maxHp;deny(full,command('ABILITY_EXECUTE',{name:'Bruise-Fading Breath'}),'ABILITY_RESTORE_AT_CAP');
 const dead=await enabled();dead.actors.npc_001.hp=0;dead.actors.npc_001.alive=false;deny(dead,command('ABILITY_EXECUTE',payload('Divine Qi - Healing Radiance')),'INVALID_TARGET');
});

test('AC1-14 forged ledger state is rejected; death removes every temporary component',async()=>{
 const s=act(await enabled(),'ABILITY_EXECUTE',{name:'Wind Barrier'}).state;
 for(const mutate of [x=>x.abilityEffects.active.ward.expiresAt++,x=>x.abilityEffects.active.ward.hitsRemaining=999,x=>x.abilityEffects.active.ward.name='Qi Ward',x=>x.abilityEffects.active.ward.targetId='npc_001',x=>x.abilityEffects.policy='unversioned']){const bad=clone(s);mutate(bad);assert.throws(()=>assertAbilityEffects(bad),/ABILITY_EFFECTS_STATE_INVALID/);}
 const dead=clone(s);dead.actors.pc_001.hp=0;dead.actors.pc_001.alive=false;advanceAbilityEffects(s,dead);assert.deepEqual(dead.abilityEffects.active,{});assertAbilityEffects(dead);
});

test('AC1-15 UI options and coverage views remain pure and disclose omitted semantics',async()=>{
 const s=await enabled(ABILITY_EFFECTS_POLICY_V6),before=canonical(s),opts=abilityEffectOptions(s),view=abilityEffectsView(s);
  assert.equal(opts.length,124);assert.equal(view.enabled,true);assert.equal(view.uses,0);assert.ok(opts.every(x=>x.scope&&x.limits.length));assert.equal(canonical(s),before);
 const learned=clone(s);learned.sourceSystems.learnedAbilities=['Bruise-Fading Breath'];assert.deepEqual(abilityEffectOptions(learned).map(x=>x.name),['Bruise-Fading Breath']);
});

test('AC1-16 reviewed V3 execution is bounded; enable, V2, and mixed manual markers stay denied',async()=>{
 const s=await enabled(),manual=command('ABILITY_EXECUTE',{name:'Bruise-Fading Breath'});
 const reviewed={...manual,origin:'gm-reviewed',gmSchema:3};assert.equal(previewAbilityEffect(s,reviewed).kind,'ABILITY_EXECUTE');
 deny(s,{...reviewed,gmSchema:2},'ABILITY_PLAYER_REQUIRED');
 deny(s,{...manual,gmSchema:3},'ABILITY_PLAYER_REQUIRED');
 deny(s,{...command('ABILITY_EFFECTS_ENABLE'),origin:'gm-reviewed',gmSchema:3},'ABILITY_PLAYER_REQUIRED');
});

test('AC1-17 four source abilities use bounded existing effect kinds',()=>{
 const expected={
  'Regeneration Technique':{kind:'restore',target:'self',amount:16,meridian:0,scope:'Self: immediately restores up to 16 HP'},
  'Shield Art - Qi Barrier Projection':{kind:'ward',target:'self',duration:2,amount:6,hits:1,scope:'Self: one incoming hit absorbs up to 6 damage'},
  'Saber Art - Qi Sever Strike':{kind:'silence',target:'enemy',duration:3,masterySkill:'Saber Art',scope:'One local target: Qi technique use sealed for 3 ticks'},
  'Dagger Art - Shadow Pierce':{kind:'strike',target:'enemy',bonus:7,armorPierce:4,masterySkill:'Dagger Art',scope:'One local target: direct strike ignores up to 4 armor'}
 };
 for(const [name,fields] of Object.entries(expected)){
  const e=ABILITY_EFFECTS[name];assert.ok(e,name);assert.equal(LEGACY_ABILITY_NAMES.includes(name),false,name);
  for(const [key,value] of Object.entries(fields))assert.equal(e[key],value,`${name}.${key}`);
  assert.ok(e.limits.length>0,name);
 }
});

test('AC1-18 regeneration restores only HP, respects the cap, and pays source Qi',async()=>{
 const s=await enabled();s.actors.pc_001.hp=30;s.actors.pc_001.qi=40;
 const out=act(s,'ABILITY_EXECUTE',{name:'Regeneration Technique'}).state;
 assert.equal(out.actors.pc_001.hp,Math.min(s.actors.pc_001.maxHp,46));assert.equal(out.actors.pc_001.meridianIntegrity,s.actors.pc_001.meridianIntegrity);assert.equal(out.actors.pc_001.qi,s.actors.pc_001.qi-25);
 const full=await enabled();full.actors.pc_001.hp=full.actors.pc_001.maxHp;deny(full,command('ABILITY_EXECUTE',{name:'Regeneration Technique'}),'ABILITY_RESTORE_AT_CAP');
});

test('AC1-19 Qi Barrier protects only its caster and consumes one bounded hit',async()=>{
 const s=await enabled(),out=act(s,'ABILITY_EXECUTE',{name:'Shield Art - Qi Barrier Projection'}).state,w=out.abilityEffects.active.ward;
 assert.equal(w.targetId,'pc_001');assert.equal(w.hitsRemaining,1);assert.equal(w.expiresAt,w.castTick+2);
 assert.deepEqual(absorbAbilityDefense(out,'pc_001',9,w.castTick+1),{damage:3,absorbed:6,reduced:0});assert.equal(out.abilityEffects.active.ward,undefined);
 const other=act(await enabled(),'ABILITY_EXECUTE',{name:'Shield Art - Qi Barrier Projection'}).state,ward=other.abilityEffects.active.ward;
 assert.deepEqual(absorbAbilityDefense(other,'npc_001',9,ward.castTick+1),{damage:9,absorbed:0,reduced:0});
 const expired=clone(other);expired.logicalTick=ward.expiresAt+1;advanceAbilityEffects(other,expired);assert.equal(expired.abilityEffects.active.ward,undefined);
});

test('AC1-20 Qi Sever seals only Qi techniques, deals no HP damage, and expires',async()=>{
 const s=await enabled(),hp=s.actors.npc_001.hp;
 const out=act(s,'ABILITY_EXECUTE',{name:'Saber Art - Qi Sever Strike',targetId:'npc_001'}).state,silence=out.abilityEffects.active.silence;
 assert.equal(out.actors.npc_001.hp,hp);assert.equal(silence.targetId,'npc_001');assert.equal(silence.expiresAt,silence.castTick+3);
 assert.equal(abilityQiBlocked(out,'npc_001'),true);assert.equal(abilityQiBlocked(out,'npc_001',true),false);
 const ended=clone(out);ended.logicalTick=silence.expiresAt;advanceAbilityEffects(out,ended);assert.equal(abilityQiBlocked(ended,'npc_001'),false);
});

test('AC1-21 Shadow Pierce is a local single-target strike with bounded armor pierce',async()=>{
 const plain=await enabled();plain.actors.npc_001.armorRating=0;
 const hit=act(plain,'ABILITY_EXECUTE',{name:'Dagger Art - Shadow Pierce',targetId:'npc_001'},20);
 const armored=await enabled();armored.actors.npc_001.armorRating=4;
 const pierced=act(armored,'ABILITY_EXECUTE',{name:'Dagger Art - Shadow Pierce',targetId:'npc_001'},20);
 assert.ok(hit.state.actors.npc_001.hp<plain.actors.npc_001.hp);
 assert.equal(plain.actors.npc_001.hp-hit.state.actors.npc_001.hp,armored.actors.npc_001.hp-pierced.state.actors.npc_001.hp);
});

test('AC1-22 Abyss Blade transfers up to five Qi on a successful damaging hit',async()=>{
 const full=await enabled(),hit=act(full,'ABILITY_EXECUTE',{name:'Abyss Blade - Qi Devour Slash',targetId:'npc_001'},20);
 assert.ok(hit.state.actors.npc_001.hp<full.actors.npc_001.hp);
 assert.equal(hit.state.actors.pc_001.qi,975);
 assert.equal(hit.state.actors.npc_001.qi,995);
 assert.match(hit.summary,/transferred 5 Qi/);

 const low=await enabled();low.actors.npc_001.qi=3;
 const capped=act(low,'ABILITY_EXECUTE',{name:'Abyss Blade - Qi Devour Slash',targetId:'npc_001'},20);
 assert.equal(capped.state.actors.pc_001.qi,973);
 assert.equal(capped.state.actors.npc_001.qi,0);
 assert.match(capped.summary,/transferred 3 Qi/);
 assert.ok(capped.state.actors.pc_001.qi<=capped.state.actors.pc_001.maxQi);
});

test('AC1-23 Abyss Blade does not transfer Qi on a miss or realm-blocked hit',async()=>{
 const miss=await enabled();miss.actors.npc_001.defenseRating=100000;
 const missed=act(miss,'ABILITY_EXECUTE',{name:'Abyss Blade - Qi Devour Slash',targetId:'npc_001'},1);
 assert.match(missed.summary,/missed/);
 assert.equal(missed.state.actors.pc_001.qi,970);
 assert.equal(missed.state.actors.npc_001.qi,1000);

 const blocked=await enabled();blocked.actors.pc_001.attackRating=10000;
 blocked.actors.npc_001.defenseRating=0;blocked.actors.npc_001.realmId='Core Formation';
 const hp=blocked.actors.npc_001.hp;
 const resisted=act(blocked,'ABILITY_EXECUTE',{name:'Abyss Blade - Qi Devour Slash',targetId:'npc_001'},20);
 assert.match(resisted.summary,/upward defeat blocked/);
 assert.equal(resisted.state.actors.npc_001.hp,hp);
 assert.equal(resisted.state.actors.pc_001.qi,970);
 assert.equal(resisted.state.actors.npc_001.qi,1000);

});

test('AC1-24 Harvest Strike transfers bounded Qi on a successful damaging hit',async()=>{
 const full=await enabled(),hit=act(full,'ABILITY_EXECUTE',{name:'Harvest Strike',targetId:'npc_001'},20);
 assert.ok(hit.state.actors.npc_001.hp<full.actors.npc_001.hp);
 assert.equal(hit.state.actors.pc_001.qi,983);
 assert.equal(hit.state.actors.npc_001.qi,997);
 assert.match(hit.summary,/transferred 3 Qi/);

 const low=await enabled();low.actors.npc_001.qi=2;
 const capped=act(low,'ABILITY_EXECUTE',{name:'Harvest Strike',targetId:'npc_001'},20);
 assert.equal(capped.state.actors.pc_001.qi,982);
 assert.equal(capped.state.actors.npc_001.qi,0);
 assert.match(capped.summary,/transferred 2 Qi/);
 assert.ok(capped.state.actors.pc_001.qi<=capped.state.actors.pc_001.maxQi);
});

test('AC1-83 Blood Art Crimson Petals transfers bounded Vitality only on a damaging hit',async()=>{
 const name='Blood Art Crimson Petals',sourceAbility=source.abilities[name],effect=ABILITY_EFFECTS[name];
 assert.ok(effect,name);
 assert.deepEqual(sourceAbility.requirements,[{type:'skill',amount:12,variable:'Sword Art'},{type:'resource',amount:30,variable:'Qi'},{type:'skill',amount:3,variable:'Blood Qi Cultivation'}]);
 assert.equal(ABILITY_CATALOG[name].effectRoute,'ability-components-v1');
 assert.equal(effect.kind,'strike');assert.equal(effect.target,'enemy');assert.equal(effect.bonus,sourceAbility.bonus);
 assert.equal(effect.damageType,'physical');assert.equal(effect.masterySkill,'Sword Art');assert.equal(effect.vitalityTransferPerHit,8);
 assert.match(effect.scope,/transfers up to 8 Vitality/);
 assert.ok(effect.limits.includes('No multi-petal volley, homing, or ranged targeting is modeled'));

 const s=await enabled();s.actors.pc_001.hp=40;
 const hit=act(s,'ABILITY_EXECUTE',{name,targetId:'npc_001'},20);
 assert.ok(hit.state.actors.npc_001.hp<s.actors.npc_001.hp);
 assert.equal(hit.state.actors.pc_001.hp,48);
 assert.equal(hit.state.actors.pc_001.qi,s.actors.pc_001.qi-30);
 assert.match(hit.summary,/transferred 8 Vitality/);

 const capped=await enabled();capped.actors.pc_001.hp=99;
 const cappedHit=act(capped,'ABILITY_EXECUTE',{name,targetId:'npc_001'},20);
 assert.equal(cappedHit.state.actors.pc_001.hp,100);
 assert.match(cappedHit.summary,/transferred 1 Vitality/);

 const limited=await enabled();limited.actors.pc_001.hp=40;limited.actors.npc_001.hp=5;
 const limitedHit=act(limited,'ABILITY_EXECUTE',{name,targetId:'npc_001'},20);
 assert.equal(limitedHit.state.actors.npc_001.hp,0);
 assert.equal(limitedHit.state.actors.pc_001.hp,45);
 assert.match(limitedHit.summary,/transferred 5 Vitality/);

 const miss=await enabled();miss.actors.pc_001.hp=40;miss.actors.npc_001.defenseRating=1_000_000;
 const missed=act(miss,'ABILITY_EXECUTE',{name,targetId:'npc_001'},1);
 assert.equal(missed.state.actors.pc_001.hp,40);
 assert.match(missed.summary,/missed/);
});

test('AC1-84 Blood Blade - Crimson Drain revitalizes the wielder on a damaging slash',async()=>{
 const name='Blood Blade - Crimson Drain',sourceAbility=source.abilities[name],effect=ABILITY_EFFECTS[name];
 assert.ok(effect,name);
 assert.deepEqual(sourceAbility.requirements,[{type:'skill',amount:12,variable:'Sword Art'},{type:'resource',amount:35,variable:'Qi'},{type:'skill',amount:3,variable:'Blood Qi Cultivation'}]);
 assert.equal(ABILITY_CATALOG[name].bonus,11);assert.equal(ABILITY_CATALOG[name].cooldown,5);
 assert.equal(ABILITY_CATALOG[name].effectRoute,'ability-components-v1');
 assert.equal(effect.kind,'strike');assert.equal(effect.target,'enemy');assert.equal(effect.bonus,sourceAbility.bonus);
 assert.equal(effect.damageType,'physical');assert.equal(effect.masterySkill,'Sword Art');assert.equal(effect.vitalityTransferPerHit,11);
 assert.match(effect.scope,/transfers up to 11 Vitality/);
 assert.ok(effect.limits.includes('No escalating next-slash damage or wound-dependent targeting is modeled'));
 assert.ok(effect.limits.includes('No extended blood-thread reach or repeated slashes are modeled'));

 const s=await enabled();s.actors.pc_001.hp=40;
 const hit=act(s,'ABILITY_EXECUTE',{name,targetId:'npc_001'},20);
 assert.ok(hit.state.actors.npc_001.hp<s.actors.npc_001.hp);
 assert.equal(hit.state.actors.pc_001.hp,51);
 assert.equal(hit.state.actors.pc_001.qi,s.actors.pc_001.qi-35);
 assert.match(hit.summary,/transferred 11 Vitality/);

 const capped=await enabled();capped.actors.pc_001.hp=99;
 const cappedHit=act(capped,'ABILITY_EXECUTE',{name,targetId:'npc_001'},20);
 assert.equal(cappedHit.state.actors.pc_001.hp,100);
 assert.match(cappedHit.summary,/transferred 1 Vitality/);
});

test('AC1-85 Bow Art - Lightning Call Arrow resolves a bounded local lightning strike',async()=>{
 const name='Bow Art - Lightning Call Arrow',sourceAbility=source.abilities[name],effect=ABILITY_EFFECTS[name];
 assert.ok(effect,name);
 assert.deepEqual(sourceAbility.requirements,[{type:'skill',amount:8,variable:'Bow Art'},{type:'resource',amount:20,variable:'Qi'}]);
 assert.equal(ABILITY_CATALOG[name].bonus,7);assert.equal(ABILITY_CATALOG[name].cooldown,3);
 assert.equal(ABILITY_CATALOG[name].effectRoute,'ability-components-v1');
 assert.equal(effect.kind,'strike');assert.equal(effect.target,'enemy');assert.equal(effect.bonus,sourceAbility.bonus);
 assert.equal(effect.damageType,'lightning');assert.equal(effect.masterySkill,'Bow Art');
 assert.equal(effect.qiTransferPerHit,0);assert.equal(effect.vitalityTransferPerHit,undefined);
 assert.match(effect.scope,/localized lightning strike/);
 assert.ok(effect.limits.includes('No arrow trajectory, launch delay, or area lightning is modeled'));

 const s=await enabled(),hit=act(s,'ABILITY_EXECUTE',{name,targetId:'npc_001'},20);
 assert.ok(hit.state.actors.npc_001.hp<s.actors.npc_001.hp);
 assert.equal(hit.state.actors.pc_001.qi,s.actors.pc_001.qi-20);
 assert.match(hit.summary,/lightning HP damage/);
});

test('AC1-86 Chain Art - Qi Link Saw is a bounded armor-piercing Qi strike',async()=>{
 const name='Chain Art - Qi Link Saw',sourceAbility=source.abilities[name],effect=ABILITY_EFFECTS[name];
 assert.ok(effect,name);
 assert.deepEqual(sourceAbility.requirements,[{type:'skill',amount:8,variable:'Chain Fighting'},{type:'resource',amount:20,variable:'Qi'}]);
 assert.equal(ABILITY_CATALOG[name].bonus,8);assert.equal(ABILITY_CATALOG[name].cooldown,3);
 assert.equal(ABILITY_CATALOG[name].effectRoute,'ability-components-v1');
 assert.equal(effect.kind,'strike');assert.equal(effect.target,'enemy');assert.equal(effect.bonus,sourceAbility.bonus);
 assert.equal(effect.damageType,'qi');assert.equal(effect.masterySkill,'Chain Fighting');assert.equal(effect.armorPierce,4);
 assert.match(effect.scope,/chain-saw strike ignores up to 4 armor/);
 assert.ok(effect.limits.includes('Armor pierce 4 is local balance; no Qi-barrier bypass or structural destruction'));
 assert.ok(effect.limits.includes('No adjustable chain reach, climbing grip, or anchor-swing movement is modeled'));

 const plain=await enabled();plain.actors.npc_001.armorRating=0;
 const armored=await enabled();armored.actors.npc_001.armorRating=4;
 const hit=act(plain,'ABILITY_EXECUTE',{name,targetId:'npc_001'},20);
 const pierced=act(armored,'ABILITY_EXECUTE',{name,targetId:'npc_001'},20);
 assert.ok(hit.state.actors.npc_001.hp<plain.actors.npc_001.hp);
 assert.equal(plain.actors.npc_001.hp-hit.state.actors.npc_001.hp,armored.actors.npc_001.hp-pierced.state.actors.npc_001.hp);
 assert.equal(hit.state.actors.pc_001.qi,plain.actors.pc_001.qi-20);
});

test('AC1-87 Dagger Art - Heartseeker Lunge resolves a bounded local Qi stab',async()=>{
 const name='Dagger Art - Heartseeker Lunge',sourceAbility=source.abilities[name],effect=ABILITY_EFFECTS[name];
 assert.ok(effect,name);
 assert.deepEqual(sourceAbility.requirements,[{type:'skill',amount:16,variable:'Dagger Art'},{type:'attribute',amount:12,variable:'agility'},{type:'resource',amount:45,variable:'Qi'}]);
 assert.equal(ABILITY_CATALOG[name].bonus,15);assert.equal(ABILITY_CATALOG[name].cooldown,7);
 assert.equal(ABILITY_CATALOG[name].effectRoute,'ability-components-v1');
 assert.equal(effect.kind,'strike');assert.equal(effect.target,'enemy');assert.equal(effect.bonus,sourceAbility.bonus);
 assert.equal(effect.damageType,'qi');assert.equal(effect.masterySkill,'Dagger Art');assert.equal(effect.armorPierce,0);
 assert.match(effect.scope,/One local target: one Qi-focused dagger lunge/);
 assert.ok(effect.limits.includes('No five-meter lunge, extended projection, or guaranteed fatal result is modeled'));

 const s=await enabled(),hit=act(s,'ABILITY_EXECUTE',{name,targetId:'npc_001'},20);
 assert.ok(hit.state.actors.npc_001.hp<s.actors.npc_001.hp);
 assert.equal(hit.state.actors.pc_001.qi,s.actors.pc_001.qi-45);
});

test('AC1-88 Demonic Seal locks target Qi techniques with explicit corruption omissions',async()=>{
 const name='Demonic Seal',sourceAbility=source.abilities[name],effect=ABILITY_EFFECTS[name];
 assert.ok(effect,name);
 assert.deepEqual(sourceAbility.requirements,[{type:'skill',amount:15,variable:'Sealing Art'},{type:'resource',amount:40,variable:'Qi'},{type:'resource',amount:15,variable:'Willpower'},{type:'skill',amount:3,variable:'Corrupted Qi Cultivation'}]);
 assert.equal(ABILITY_CATALOG[name].bonus,10);assert.equal(ABILITY_CATALOG[name].cooldown,15);
 assert.equal(ABILITY_CATALOG[name].effectRoute,'ability-components-v1');
 assert.equal(effect.kind,'silence');assert.equal(effect.target,'enemy');assert.equal(effect.duration,2);
 assert.equal(effect.masterySkill,'Sealing Art');assert.equal(effect.blocksRecovery,false);
 assert.match(effect.scope,/blood-ink seal blocks Qi-costing techniques/);
 assert.ok(effect.limits.includes('Two-tick duration is a local choice; source gives no duration'));
 assert.ok(effect.limits.includes('No demonic Qi corruption or self-damaging struggle is modeled'));
 assert.ok(effect.limits.includes('No direct HP damage or blood-ink item is modeled'));

 const s=await enabled();s.rpgProgression={willpower:30,earnedTraits:{}};
 const payload={name,targetId:'npc_001'};
 const noSealSkill=clone(s);noSealSkill.sourceSystems.selectedSkills=noSealSkill.sourceSystems.selectedSkills.filter(skill=>skill!=='Sealing Art');
 deny(noSealSkill,command('ABILITY_EXECUTE',payload),'ABILITY_REQUIREMENT_UNMET');
 const noCorruptedQi=clone(s);noCorruptedQi.sourceSystems.selectedSkills=noCorruptedQi.sourceSystems.selectedSkills.filter(skill=>skill!=='Corrupted Qi Cultivation');
 deny(noCorruptedQi,command('ABILITY_EXECUTE',payload),'ABILITY_REQUIREMENT_UNMET');
 const poorQi=clone(s);poorQi.actors.pc_001.qi=39;deny(poorQi,command('ABILITY_EXECUTE',payload),'ABILITY_REQUIREMENT_UNMET');
 const lowWill=clone(s);lowWill.rpgProgression.willpower=14;deny(lowWill,command('ABILITY_EXECUTE',payload),'ABILITY_REQUIREMENT_UNMET');
 const cast=act(s,'ABILITY_EXECUTE',payload,20),active=abilityEffectsView(cast.state).active.find(row=>row.name===name);
 assert.equal(cast.gate.costs.Qi,40);assert.equal(cast.gate.costs.Willpower,15);
 assert.equal(cast.state.actors.pc_001.qi,s.actors.pc_001.qi-40);
 assert.equal(cast.state.rpgProgression.willpower,15);
 assert.equal(cast.state.actors.npc_001.hp,s.actors.npc_001.hp);
 assert.equal(active.kind,'silence');assert.equal(active.targetId,'npc_001');
 assert.equal(active.expiresAt,cast.state.logicalTick+2);assert.equal(abilityQiBlocked(cast.state,'npc_001'),true);
 const expired=clone(cast.state);expired.logicalTick=active.expiresAt;advanceAbilityEffects(cast.state,expired);
 assert.equal(abilityQiBlocked(expired,'npc_001'),false);assertAbilityEffects(expired);
});

test('AC1-89 Divine Wrath Lightning resolves one local strike without judgment scaling',async()=>{
 const name='Divine Wrath Lightning',sourceAbility=source.abilities[name],effect=ABILITY_EFFECTS[name];
 assert.ok(effect,name);
 assert.deepEqual(sourceAbility.requirements,[{type:'skill',amount:20,variable:'Qi Circulation'},{type:'attribute',amount:16,variable:'spirit'},{type:'resource',amount:50,variable:'Qi'},{type:'skill',amount:5,variable:'Divine Qi Cultivation'}]);
 assert.equal(ABILITY_CATALOG[name].bonus,12);assert.equal(ABILITY_CATALOG[name].cooldown,10);
 assert.equal(ABILITY_CATALOG[name].effectRoute,'ability-components-v1');
 assert.equal(effect.kind,'strike');assert.equal(effect.target,'enemy');assert.equal(effect.bonus,sourceAbility.bonus);
 assert.equal(effect.damageType,'lightning');assert.equal(effect.masterySkill,'Divine Qi Cultivation');
 assert.match(effect.scope,/One local target: a divine-Qi lightning bolt resolves as one normal strike/);
 assert.ok(effect.limits.includes('No corruption/innocence judgment scaling is modeled'));
 assert.ok(effect.limits.includes('No heavenly attention or tribulation aftermath is modeled'));

 const s=await enabled(),payload={name,targetId:'npc_001'},noCirculation=clone(s);
 noCirculation.sourceSystems.selectedSkills=noCirculation.sourceSystems.selectedSkills.filter(skill=>skill!=='Qi Circulation');
 deny(noCirculation,command('ABILITY_EXECUTE',payload),'ABILITY_REQUIREMENT_UNMET');
 const noDivine=clone(s);noDivine.sourceSystems.selectedSkills=noDivine.sourceSystems.selectedSkills.filter(skill=>skill!=='Divine Qi Cultivation');
 deny(noDivine,command('ABILITY_EXECUTE',payload),'ABILITY_REQUIREMENT_UNMET');
 const lowSpirit=clone(s);lowSpirit.sourceSystems.attributeAllocation.spirit=15;
 deny(lowSpirit,command('ABILITY_EXECUTE',payload),'ABILITY_REQUIREMENT_UNMET');
 const poorQi=clone(s);poorQi.actors.pc_001.qi=49;deny(poorQi,command('ABILITY_EXECUTE',payload),'ABILITY_REQUIREMENT_UNMET');
 const cast=act(s,'ABILITY_EXECUTE',payload,20);
 assert.ok(cast.state.actors.npc_001.hp<s.actors.npc_001.hp);
 assert.equal(cast.state.actors.pc_001.qi,s.actors.pc_001.qi-50);
 assert.match(cast.summary,/lightning HP damage/);
});

test('AC1-90 Earth Hammer - Seismic Crash resolves one local Qi impact',async()=>{
 const name='Earth Hammer - Seismic Crash',sourceAbility=source.abilities[name],effect=ABILITY_EFFECTS[name];
 assert.ok(effect,name);
 assert.deepEqual(sourceAbility.requirements,[{type:'skill',amount:10,variable:'Hammer Art'},{type:'resource',amount:30,variable:'Qi'}]);
 assert.equal(ABILITY_CATALOG[name].bonus,12);assert.equal(ABILITY_CATALOG[name].cooldown,5);
 assert.equal(ABILITY_CATALOG[name].effectRoute,'ability-components-v1');
 assert.equal(effect.kind,'strike');assert.equal(effect.target,'enemy');assert.equal(effect.bonus,sourceAbility.bonus);
 assert.equal(effect.damageType,'qi');assert.equal(effect.masterySkill,'Hammer Art');
 assert.match(effect.scope,/One local target: one seismic Qi impact erupts beneath the target/);
 assert.ok(effect.limits.includes('No knock-up, forced movement, or landing damage is modeled'));
 assert.ok(effect.limits.includes('No area ground disruption or formation-anchor destruction is modeled'));

 const s=await enabled(),payload={name,targetId:'npc_001'},noHammer=clone(s);
 noHammer.sourceSystems.selectedSkills=noHammer.sourceSystems.selectedSkills.filter(skill=>skill!=='Hammer Art');
 deny(noHammer,command('ABILITY_EXECUTE',payload),'ABILITY_REQUIREMENT_UNMET');
 const poorQi=clone(s);poorQi.actors.pc_001.qi=29;deny(poorQi,command('ABILITY_EXECUTE',payload),'ABILITY_REQUIREMENT_UNMET');
 const cast=act(s,'ABILITY_EXECUTE',payload,20);
 assert.ok(cast.state.actors.npc_001.hp<s.actors.npc_001.hp);
 assert.equal(cast.state.actors.pc_001.qi,s.actors.pc_001.qi-30);
 assert.match(cast.summary,/qi HP damage/);
});

test('AC1-91 Explosive Body Detonation preserves its bounded single-target strike',async()=>{
 const name='Explosive Body Detonation',sourceAbility=source.abilities[name],effect=ABILITY_EFFECTS[name];
 assert.ok(effect,name);
 assert.deepEqual(sourceAbility.requirements,[{type:'skill',amount:15,variable:'Fist Technique'},{type:'attribute',amount:12,variable:'body'},{type:'resource',amount:40,variable:'Qi'}]);
 assert.equal(ABILITY_CATALOG[name].bonus,10);assert.equal(ABILITY_CATALOG[name].cooldown,8);
 assert.equal(ABILITY_CATALOG[name].effectRoute,'ability-components-v1');
 assert.equal(effect.kind,'strike');assert.equal(effect.target,'enemy');assert.equal(effect.bonus,sourceAbility.bonus);
 assert.equal(effect.damageType,'qi');assert.equal(effect.masterySkill,'Fist Technique');
 assert.match(effect.scope,/One local target: one explosive Qi fist strike/);
 assert.ok(effect.limits.includes('No five-meter shockwave or area damage is modeled'));
 assert.ok(effect.limits.includes('No overuse-related muscle fiber injury is modeled'));

 const s=await enabled(),payload={name,targetId:'npc_001'},noFist=clone(s);
 noFist.sourceSystems.selectedSkills=noFist.sourceSystems.selectedSkills.filter(skill=>skill!=='Fist Technique');
 deny(noFist,command('ABILITY_EXECUTE',payload),'ABILITY_REQUIREMENT_UNMET');
 const lowBody=clone(s);lowBody.sourceSystems.attributeAllocation.body=11;
 deny(lowBody,command('ABILITY_EXECUTE',payload),'ABILITY_REQUIREMENT_UNMET');
 const poorQi=clone(s);poorQi.actors.pc_001.qi=39;deny(poorQi,command('ABILITY_EXECUTE',payload),'ABILITY_REQUIREMENT_UNMET');
 const cast=act(s,'ABILITY_EXECUTE',payload,20);
 assert.ok(cast.state.actors.npc_001.hp<s.actors.npc_001.hp);
 assert.equal(cast.state.actors.pc_001.qi,s.actors.pc_001.qi-40);
 assert.match(cast.summary,/qi HP damage/);
});

test('AC1-92 Hammer Art - Anvil Drop resolves one local descent strike',async()=>{
 const name='Hammer Art - Anvil Drop',sourceAbility=source.abilities[name],effect=ABILITY_EFFECTS[name];
 assert.ok(effect,name);
 assert.deepEqual(sourceAbility.requirements,[{type:'skill',amount:20,variable:'Hammer Art'},{type:'attribute',amount:14,variable:'body'},{type:'resource',amount:55,variable:'Qi'}]);
 assert.equal(ABILITY_CATALOG[name].bonus,18);assert.equal(ABILITY_CATALOG[name].cooldown,9);
 assert.equal(ABILITY_CATALOG[name].effectRoute,'ability-components-v1');
 assert.equal(effect.kind,'strike');assert.equal(effect.target,'enemy');assert.equal(effect.bonus,sourceAbility.bonus);
 assert.equal(effect.damageType,'qi');assert.equal(effect.masterySkill,'Hammer Art');
 assert.match(effect.scope,/One local target: one descending Qi hammer strike/);
 assert.ok(effect.limits.includes('No crater, upward force pillar, or airborne-target reach is modeled'));

 const s=await enabled(),payload={name,targetId:'npc_001'},noHammer=clone(s);
 noHammer.sourceSystems.selectedSkills=noHammer.sourceSystems.selectedSkills.filter(skill=>skill!=='Hammer Art');
 deny(noHammer,command('ABILITY_EXECUTE',payload),'ABILITY_REQUIREMENT_UNMET');
 const lowBody=clone(s);lowBody.sourceSystems.attributeAllocation.body=13;
 deny(lowBody,command('ABILITY_EXECUTE',payload),'ABILITY_REQUIREMENT_UNMET');
 const poorQi=clone(s);poorQi.actors.pc_001.qi=54;deny(poorQi,command('ABILITY_EXECUTE',payload),'ABILITY_REQUIREMENT_UNMET');
 const cast=act(s,'ABILITY_EXECUTE',payload,20);
 assert.ok(cast.state.actors.npc_001.hp<s.actors.npc_001.hp);
 assert.equal(cast.state.actors.pc_001.qi,s.actors.pc_001.qi-55);
});

test('AC1-93 Hammer Art - Mountain Shatter keeps one ground-reinforced impact local',async()=>{
 const name='Hammer Art - Mountain Shatter',sourceAbility=source.abilities[name],effect=ABILITY_EFFECTS[name];
 assert.ok(effect,name);
 assert.deepEqual(sourceAbility.requirements,[{type:'skill',amount:8,variable:'Hammer Art'},{type:'attribute',amount:10,variable:'body'},{type:'resource',amount:25,variable:'Qi'}]);
 assert.equal(ABILITY_CATALOG[name].bonus,10);assert.equal(ABILITY_CATALOG[name].cooldown,5);
 assert.equal(ABILITY_CATALOG[name].effectRoute,'ability-components-v1');
 assert.equal(effect.kind,'strike');assert.equal(effect.target,'enemy');assert.equal(effect.bonus,sourceAbility.bonus);
 assert.equal(effect.damageType,'qi');assert.equal(effect.masterySkill,'Hammer Art');
 assert.match(effect.scope,/One local target: one ground-reinforced Qi hammer impact/);
 assert.ok(effect.limits.includes('No meter-scale shockwave, stone mining, or terrain/vein changes are modeled'));
 assert.ok(effect.limits.includes('No solid-ground-dependent damage scaling is modeled'));

 const s=await enabled(),payload={name,targetId:'npc_001'},noHammer=clone(s);
 noHammer.sourceSystems.selectedSkills=noHammer.sourceSystems.selectedSkills.filter(skill=>skill!=='Hammer Art');
 deny(noHammer,command('ABILITY_EXECUTE',payload),'ABILITY_REQUIREMENT_UNMET');
 const lowBody=clone(s);lowBody.sourceSystems.attributeAllocation.body=9;
 deny(lowBody,command('ABILITY_EXECUTE',payload),'ABILITY_REQUIREMENT_UNMET');
 const poorQi=clone(s);poorQi.actors.pc_001.qi=24;deny(poorQi,command('ABILITY_EXECUTE',payload),'ABILITY_REQUIREMENT_UNMET');
 const cast=act(s,'ABILITY_EXECUTE',payload,20);
 assert.ok(cast.state.actors.npc_001.hp<s.actors.npc_001.hp);
 assert.equal(cast.state.actors.pc_001.qi,s.actors.pc_001.qi-25);
});

test('AC1-94 Lightning Dao - Thunder Emperor\'s Decree resolves a bounded local lightning strike',async()=>{
 const name='Lightning Dao - Thunder Emperor\'s Decree',sourceAbility=source.abilities[name],effect=ABILITY_EFFECTS[name];
 assert.ok(effect,name);
 assert.deepEqual(sourceAbility.requirements,[{type:'skill',amount:22,variable:'Lightning Qi Cultivation'},{type:'attribute',amount:16,variable:'spirit'},{type:'resource',amount:55,variable:'Qi'}]);
 assert.equal(ABILITY_CATALOG[name].bonus,15);assert.equal(ABILITY_CATALOG[name].cooldown,18);
 assert.equal(ABILITY_CATALOG[name].effectRoute,'ability-components-v1');
 assert.equal(effect.kind,'strike');assert.equal(effect.target,'enemy');assert.equal(effect.bonus,sourceAbility.bonus);
 assert.equal(effect.damageType,'lightning');assert.equal(effect.masterySkill,'Lightning Qi Cultivation');
 assert.match(effect.scope,/One local target: one heaven-called lightning bolt resolves as a normal strike/);
 assert.ok(effect.limits.includes('No guaranteed heavenly response or tribulation punishment is modeled'));

 const s=await enabled(),payload={name,targetId:'npc_001'},noLightning=clone(s);
 noLightning.sourceSystems.selectedSkills=noLightning.sourceSystems.selectedSkills.filter(skill=>skill!=='Lightning Qi Cultivation');
 deny(noLightning,command('ABILITY_EXECUTE',payload),'ABILITY_REQUIREMENT_UNMET');
 const lowSpirit=clone(s);lowSpirit.sourceSystems.attributeAllocation.spirit=15;
 deny(lowSpirit,command('ABILITY_EXECUTE',payload),'ABILITY_REQUIREMENT_UNMET');
 const poorQi=clone(s);poorQi.actors.pc_001.qi=54;deny(poorQi,command('ABILITY_EXECUTE',payload),'ABILITY_REQUIREMENT_UNMET');
 const cast=act(s,'ABILITY_EXECUTE',payload,20);
 assert.ok(cast.state.actors.npc_001.hp<s.actors.npc_001.hp);
 assert.equal(cast.state.actors.pc_001.qi,s.actors.pc_001.qi-55);
 assert.match(cast.summary,/lightning HP damage/);
});

test('AC1-95 Moon Dagger - Crescent Shadow Slash retains one local Qi strike',async()=>{
 const name='Moon Dagger - Crescent Shadow Slash',sourceAbility=source.abilities[name],effect=ABILITY_EFFECTS[name];
 assert.ok(effect,name);
 assert.deepEqual(sourceAbility.requirements,[{type:'skill',amount:12,variable:'Dagger Art'},{type:'resource',amount:30,variable:'Qi'}]);
 assert.equal(ABILITY_CATALOG[name].bonus,12);assert.equal(ABILITY_CATALOG[name].cooldown,5);
 assert.equal(ABILITY_CATALOG[name].effectRoute,'ability-components-v1');
 assert.equal(effect.kind,'strike');assert.equal(effect.target,'enemy');assert.equal(effect.bonus,sourceAbility.bonus);
 assert.equal(effect.damageType,'qi');assert.equal(effect.masterySkill,'Dagger Art');
 assert.match(effect.scope,/One local target: one moonlit Qi dagger strike resolves as a normal hit/);
 assert.ok(effect.limits.includes('No separate physical dagger hit or secondary-angle attack is modeled'));
 assert.ok(effect.limits.includes('No invisibility, moonlight scaling, or darkness penalty is modeled'));

 const s=await enabled(),payload={name,targetId:'npc_001'},noDagger=clone(s);
 noDagger.sourceSystems.selectedSkills=noDagger.sourceSystems.selectedSkills.filter(skill=>skill!=='Dagger Art');
 deny(noDagger,command('ABILITY_EXECUTE',payload),'ABILITY_REQUIREMENT_UNMET');
 const poorQi=clone(s);poorQi.actors.pc_001.qi=29;deny(poorQi,command('ABILITY_EXECUTE',payload),'ABILITY_REQUIREMENT_UNMET');
 const cast=act(s,'ABILITY_EXECUTE',payload,20);
 assert.ok(cast.state.actors.npc_001.hp<s.actors.npc_001.hp);
 assert.equal(cast.state.actors.pc_001.qi,s.actors.pc_001.qi-30);
 assert.match(cast.summary,/qi HP damage/);
});

test('AC1-96 Mountain Root Stance blocks movement through its bounded rooted window',async()=>{
 const name='Mountain Root Stance',sourceAbility=source.abilities[name],effect=ABILITY_EFFECTS[name];
 assert.ok(effect,name);
 assert.deepEqual(sourceAbility.requirements,[{type:'skill',amount:12,variable:'Earth Qi Cultivation'},{type:'attribute',amount:12,variable:'endurance'},{type:'resource',amount:25,variable:'Qi'}]);
 assert.equal(ABILITY_CATALOG[name].bonus,10);assert.equal(ABILITY_CATALOG[name].cooldown,5);
 assert.equal(ABILITY_CATALOG[name].effectRoute,'ability-components-v1');
 assert.equal(effect.kind,'resistance');assert.equal(effect.target,'self');assert.equal(effect.rooted,true);
 assert.equal(effect.amount,0);assert.equal(effect.duration,5);
 assert.match(effect.scope,/Self only: roots the stance and blocks movement for 5 ticks/);
 assert.ok(effect.limits.includes('No forced displacement or knockdown prevention is modeled'));

 const s=await enabled(),noEarth=clone(s);
 noEarth.sourceSystems.selectedSkills=noEarth.sourceSystems.selectedSkills.filter(skill=>skill!=='Earth Qi Cultivation');
 deny(noEarth,command('ABILITY_EXECUTE',{name}),'ABILITY_REQUIREMENT_UNMET');
 const lowEndurance=clone(s);lowEndurance.sourceSystems.attributeAllocation.endurance=11;
 deny(lowEndurance,command('ABILITY_EXECUTE',{name}),'ABILITY_REQUIREMENT_UNMET');
 const poorQi=clone(s);poorQi.actors.pc_001.qi=24;deny(poorQi,command('ABILITY_EXECUTE',{name}),'ABILITY_REQUIREMENT_UNMET');
 const cast=act(s,'ABILITY_EXECUTE',{name});
 assert.equal(cast.state.actors.pc_001.qi,s.actors.pc_001.qi-25);
 assert.equal(abilityMovementBlocked(cast.state,'pc_001'),true);
 const expired=clone(cast.state);expired.logicalTick=cast.state.logicalTick+effect.duration;
 advanceAbilityEffects(cast.state,expired);
 assert.equal(abilityMovementBlocked(expired,'pc_001'),false);
 assert.equal(expired.abilityEffects.active.resistance,undefined);assertAbilityEffects(expired);
});

test('AC1-97 Overnight Wound Closure stays unsupported without its stillness gate',()=>{
 const name='Overnight Wound Closure',sourceAbility=source.abilities[name],effect=ABILITY_EFFECTS[name];
 assert.deepEqual(sourceAbility.requirements,[{type:'skill',amount:48,variable:'Body Tempering'},{type:'attribute',amount:24,variable:'endurance'},{type:'resource',amount:36,variable:'Qi'}]);
 assert.equal(ABILITY_CATALOG[name].bonus,16);assert.equal(ABILITY_CATALOG[name].cooldown,7);
 assert.equal(ABILITY_CATALOG[name].effectRoute,'unsupported');
 assert.equal(effect,undefined);
 assert.match(sourceAbility.description,/meditation.*by morning/);
 assert.match(sourceAbility.description,/cannot be used mid fight/);
});

test('AC1-98 Pill Throw Detonation resolves one bounded local Qi blast',async()=>{
 const name='Pill Throw Detonation',sourceAbility=source.abilities[name],effect=ABILITY_EFFECTS[name];
 assert.ok(effect,name);
 assert.deepEqual(sourceAbility.requirements,[{type:'skill',amount:5,variable:'Alchemy'},{type:'resource',amount:10,variable:'Qi'}]);
 assert.equal(ABILITY_CATALOG[name].bonus,5);assert.equal(ABILITY_CATALOG[name].cooldown,2);
 assert.equal(ABILITY_CATALOG[name].effectRoute,'ability-components-v1');
 assert.equal(effect.kind,'strike');assert.equal(effect.target,'enemy');assert.equal(effect.bonus,sourceAbility.bonus);
 assert.equal(effect.damageType,'qi');assert.equal(effect.masterySkill,'Alchemy');
 assert.match(effect.scope,/One local target: one Qi-packed pill detonates as a normal strike/);
 assert.ok(effect.limits.includes('No blast radius, multi-target damage, or pill-grade scaling is modeled'));
 assert.ok(effect.limits.includes('No separate pill inventory item is consumed'));

 const s=await enabled(),payload={name,targetId:'npc_001'},noAlchemy=clone(s);
 noAlchemy.sourceSystems.selectedSkills=noAlchemy.sourceSystems.selectedSkills.filter(skill=>skill!=='Alchemy');
 deny(noAlchemy,command('ABILITY_EXECUTE',payload),'ABILITY_REQUIREMENT_UNMET');
 const poorQi=clone(s);poorQi.actors.pc_001.qi=9;deny(poorQi,command('ABILITY_EXECUTE',payload),'ABILITY_REQUIREMENT_UNMET');
 const cast=act(s,'ABILITY_EXECUTE',payload,20);
 assert.ok(cast.state.actors.npc_001.hp<s.actors.npc_001.hp);
 assert.equal(cast.state.actors.pc_001.qi,s.actors.pc_001.qi-10);
 assert.match(cast.summary,/qi HP damage/);
});

test('AC1-99 Qi Ink Binding restrains and drains one local target',async()=>{
 const name='Qi Ink Binding',sourceAbility=source.abilities[name],effect=ABILITY_EFFECTS[name];
 assert.ok(effect,name);
 assert.deepEqual(sourceAbility.requirements,[{type:'skill',amount:10,variable:'Formation Mastery'},{type:'resource',amount:25,variable:'Qi'}]);
 assert.equal(ABILITY_CATALOG[name].bonus,8);assert.equal(ABILITY_CATALOG[name].cooldown,5);
 assert.equal(ABILITY_CATALOG[name].effectRoute,'ability-components-v1');
 assert.equal(effect.kind,'bind');assert.equal(effect.target,'enemy');assert.equal(effect.masterySkill,'Formation Mastery');
 assert.equal(effect.duration,3);assert.equal(effect.qiPerTick,2);
 assert.match(effect.scope,/One local target: formation chains restrain movement and drain 2 Qi per tick/);
 assert.ok(effect.limits.includes('Three-tick duration and 2 Qi per tick are local bounds; source gives no values'));
 assert.ok(effect.limits.includes('No Qi drain scaling from struggle or multi-target chain coverage is modeled'));

 const s=await enabled(),payload={name,targetId:'npc_001'},noFormation=clone(s);
 noFormation.sourceSystems.selectedSkills=noFormation.sourceSystems.selectedSkills.filter(skill=>skill!=='Formation Mastery');
 deny(noFormation,command('ABILITY_EXECUTE',payload),'ABILITY_REQUIREMENT_UNMET');
 const poorQi=clone(s);poorQi.actors.pc_001.qi=24;deny(poorQi,command('ABILITY_EXECUTE',payload),'ABILITY_REQUIREMENT_UNMET');
 const cast=act(s,'ABILITY_EXECUTE',payload,20);
 assert.equal(cast.state.actors.pc_001.qi,s.actors.pc_001.qi-25);
 assert.equal(abilityMovementBlocked(cast.state,'npc_001'),true);
 const nextTick=clone(cast.state);nextTick.logicalTick++;
 assert.match(advanceAbilityEffects(cast.state,nextTick),/drained 2 Qi/);
 assert.equal(nextTick.actors.npc_001.qi,s.actors.npc_001.qi-2);
 assert.equal(abilityMovementBlocked(nextTick,'npc_001'),true);assertAbilityEffects(nextTick);
});

test('AC1-100 Silence Bow - Muted Death Arrow resolves a bounded local Qi strike',async()=>{
 const name='Silence Bow - Muted Death Arrow',sourceAbility=source.abilities[name],effect=ABILITY_EFFECTS[name];
 assert.ok(effect,name);
 assert.deepEqual(sourceAbility.requirements,[{type:'skill',amount:10,variable:'Bow Art'},{type:'resource',amount:30,variable:'Qi'}]);
 assert.equal(ABILITY_CATALOG[name].bonus,10);assert.equal(ABILITY_CATALOG[name].cooldown,5);
 assert.equal(ABILITY_CATALOG[name].effectRoute,'ability-components-v1');
 assert.equal(effect.kind,'strike');assert.equal(effect.target,'enemy');assert.equal(effect.bonus,sourceAbility.bonus);
 assert.equal(effect.damageType,'qi');assert.equal(effect.masterySkill,'Bow Art');
 assert.match(effect.scope,/One local target: one silence-Qi arrow resolves as a normal strike/);
 assert.ok(effect.limits.includes('No soundless flight, muted impact, or area hush is modeled'));

 const s=await enabled(),payload={name,targetId:'npc_001'},noBow=clone(s);
 noBow.sourceSystems.selectedSkills=noBow.sourceSystems.selectedSkills.filter(skill=>skill!=='Bow Art');
 deny(noBow,command('ABILITY_EXECUTE',payload),'ABILITY_REQUIREMENT_UNMET');
 const poorQi=clone(s);poorQi.actors.pc_001.qi=29;deny(poorQi,command('ABILITY_EXECUTE',payload),'ABILITY_REQUIREMENT_UNMET');
 const cast=act(s,'ABILITY_EXECUTE',payload,20);
 assert.ok(cast.state.actors.npc_001.hp<s.actors.npc_001.hp);
 assert.equal(cast.state.actors.pc_001.qi,s.actors.pc_001.qi-30);
 assert.match(cast.summary,/qi HP damage/);
});

test('AC1-101 Spear Art - Dragon Lunge resolves one local Qi thrust',async()=>{
 const name='Spear Art - Dragon Lunge',sourceAbility=source.abilities[name],effect=ABILITY_EFFECTS[name];
 assert.ok(effect,name);
 assert.deepEqual(sourceAbility.requirements,[{type:'skill',amount:8,variable:'Spear Art'},{type:'attribute',amount:10,variable:'body'},{type:'resource',amount:20,variable:'Qi'}]);
 assert.equal(ABILITY_CATALOG[name].bonus,7);assert.equal(ABILITY_CATALOG[name].cooldown,3);
 assert.equal(ABILITY_CATALOG[name].effectRoute,'ability-components-v1');
 assert.equal(effect.kind,'strike');assert.equal(effect.target,'enemy');assert.equal(effect.bonus,sourceAbility.bonus);
 assert.equal(effect.damageType,'qi');assert.equal(effect.masterySkill,'Spear Art');
 assert.match(effect.scope,/One local target: one lunging Qi spear thrust/);
 assert.ok(effect.limits.includes('No ten-meter lunge or multi-target line piercing is modeled'));

 const s=await enabled(),payload={name,targetId:'npc_001'},noSpear=clone(s);
 noSpear.sourceSystems.selectedSkills=noSpear.sourceSystems.selectedSkills.filter(skill=>skill!=='Spear Art');
 deny(noSpear,command('ABILITY_EXECUTE',payload),'ABILITY_REQUIREMENT_UNMET');
 const lowBody=clone(s);lowBody.sourceSystems.attributeAllocation.body=9;
 deny(lowBody,command('ABILITY_EXECUTE',payload),'ABILITY_REQUIREMENT_UNMET');
 const poorQi=clone(s);poorQi.actors.pc_001.qi=19;deny(poorQi,command('ABILITY_EXECUTE',payload),'ABILITY_REQUIREMENT_UNMET');
 const cast=act(s,'ABILITY_EXECUTE',payload,20);
 assert.ok(cast.state.actors.npc_001.hp<s.actors.npc_001.hp);
 assert.equal(cast.state.actors.pc_001.qi,s.actors.pc_001.qi-20);
 assert.match(cast.summary,/qi HP damage/);
});

test('AC1-102 Spear Art - Earthsplitter Thrust resolves one local ground impact',async()=>{
 const name='Spear Art - Earthsplitter Thrust',sourceAbility=source.abilities[name],effect=ABILITY_EFFECTS[name];
 assert.ok(effect,name);
 assert.deepEqual(sourceAbility.requirements,[{type:'skill',amount:20,variable:'Spear Art'},{type:'attribute',amount:12,variable:'body'},{type:'resource',amount:55,variable:'Qi'}]);
 assert.equal(ABILITY_CATALOG[name].bonus,15);assert.equal(ABILITY_CATALOG[name].cooldown,8);
 assert.equal(ABILITY_CATALOG[name].effectRoute,'ability-components-v1');
 assert.equal(effect.kind,'strike');assert.equal(effect.target,'enemy');assert.equal(effect.bonus,sourceAbility.bonus);
 assert.equal(effect.damageType,'qi');assert.equal(effect.masterySkill,'Spear Art');
 assert.match(effect.scope,/One local target: one Qi spear thrust resolves as a ground impact/);
 assert.ok(effect.limits.includes('No shockwave, geyser, terrain fracture, or pass destruction is modeled'));

 const s=await enabled(),payload={name,targetId:'npc_001'},noSpear=clone(s);
 noSpear.sourceSystems.selectedSkills=noSpear.sourceSystems.selectedSkills.filter(skill=>skill!=='Spear Art');
 deny(noSpear,command('ABILITY_EXECUTE',payload),'ABILITY_REQUIREMENT_UNMET');
 const lowBody=clone(s);lowBody.sourceSystems.attributeAllocation.body=11;
 deny(lowBody,command('ABILITY_EXECUTE',payload),'ABILITY_REQUIREMENT_UNMET');
 const poorQi=clone(s);poorQi.actors.pc_001.qi=54;deny(poorQi,command('ABILITY_EXECUTE',payload),'ABILITY_REQUIREMENT_UNMET');
 const cast=act(s,'ABILITY_EXECUTE',payload,20);
 assert.ok(cast.state.actors.npc_001.hp<s.actors.npc_001.hp);
 assert.equal(cast.state.actors.pc_001.qi,s.actors.pc_001.qi-55);
 assert.match(cast.summary,/qi HP damage/);
});

test('AC1-103 Spear Art - Meteor Fall resolves one local thrown Qi strike',async()=>{
 const name='Spear Art - Meteor Fall',sourceAbility=source.abilities[name],effect=ABILITY_EFFECTS[name];
 assert.ok(effect,name);
 assert.deepEqual(sourceAbility.requirements,[{type:'skill',amount:18,variable:'Spear Art'},{type:'attribute',amount:14,variable:'body'},{type:'resource',amount:50,variable:'Qi'}]);
 assert.equal(ABILITY_CATALOG[name].bonus,14);assert.equal(ABILITY_CATALOG[name].cooldown,7);
 assert.equal(ABILITY_CATALOG[name].effectRoute,'ability-components-v1');
 assert.equal(effect.kind,'strike');assert.equal(effect.target,'enemy');assert.equal(effect.bonus,sourceAbility.bonus);
 assert.equal(effect.damageType,'qi');assert.equal(effect.masterySkill,'Spear Art');
 assert.match(effect.scope,/One local target: one thrown meteor-like Qi spear strike/);
 assert.ok(effect.limits.includes('No castle-wall penetration, crater, or wide shockwave is modeled'));

 const s=await enabled(),payload={name,targetId:'npc_001'},noSpear=clone(s);
 noSpear.sourceSystems.selectedSkills=noSpear.sourceSystems.selectedSkills.filter(skill=>skill!=='Spear Art');
 deny(noSpear,command('ABILITY_EXECUTE',payload),'ABILITY_REQUIREMENT_UNMET');
 const lowBody=clone(s);lowBody.sourceSystems.attributeAllocation.body=13;
 deny(lowBody,command('ABILITY_EXECUTE',payload),'ABILITY_REQUIREMENT_UNMET');
 const poorQi=clone(s);poorQi.actors.pc_001.qi=49;deny(poorQi,command('ABILITY_EXECUTE',payload),'ABILITY_REQUIREMENT_UNMET');
 const cast=act(s,'ABILITY_EXECUTE',payload,20);
 assert.ok(cast.state.actors.npc_001.hp<s.actors.npc_001.hp);
 assert.equal(cast.state.actors.pc_001.qi,s.actors.pc_001.qi-50);
 assert.match(cast.summary,/qi HP damage/);
});

test('AC1-104 Staff Art - Heaven Pillar Strike resolves one local Qi thrust',async()=>{
 const name='Staff Art - Heaven Pillar Strike',sourceAbility=source.abilities[name],effect=ABILITY_EFFECTS[name];
 assert.ok(effect,name);
 assert.deepEqual(sourceAbility.requirements,[{type:'skill',amount:15,variable:'Staff Art'},{type:'attribute',amount:12,variable:'body'},{type:'resource',amount:40,variable:'Qi'}]);
 assert.equal(ABILITY_CATALOG[name].bonus,12);assert.equal(ABILITY_CATALOG[name].cooldown,6);
 assert.equal(ABILITY_CATALOG[name].effectRoute,'ability-components-v1');
 assert.equal(effect.kind,'strike');assert.equal(effect.target,'enemy');assert.equal(effect.bonus,sourceAbility.bonus);
 assert.equal(effect.damageType,'qi');assert.equal(effect.masterySkill,'Staff Art');
 assert.match(effect.scope,/One local target: one vertical Qi staff thrust/);
 assert.ok(effect.limits.includes('No sky-reaching projection or layered-defense penetration is modeled'));

 const s=await enabled(),payload={name,targetId:'npc_001'},noStaff=clone(s);
 noStaff.sourceSystems.selectedSkills=noStaff.sourceSystems.selectedSkills.filter(skill=>skill!=='Staff Art');
 deny(noStaff,command('ABILITY_EXECUTE',payload),'ABILITY_REQUIREMENT_UNMET');
 const lowBody=clone(s);lowBody.sourceSystems.attributeAllocation.body=11;
 deny(lowBody,command('ABILITY_EXECUTE',payload),'ABILITY_REQUIREMENT_UNMET');
 const poorQi=clone(s);poorQi.actors.pc_001.qi=39;deny(poorQi,command('ABILITY_EXECUTE',payload),'ABILITY_REQUIREMENT_UNMET');
 const cast=act(s,'ABILITY_EXECUTE',payload,20);
 assert.ok(cast.state.actors.npc_001.hp<s.actors.npc_001.hp);
 assert.equal(cast.state.actors.pc_001.qi,s.actors.pc_001.qi-40);
 assert.match(cast.summary,/qi HP damage/);
});

test('AC1-105 Storm Spear - Lightning Lance resolves one local lightning hit',async()=>{
 const name='Storm Spear - Lightning Lance',sourceAbility=source.abilities[name],effect=ABILITY_EFFECTS[name];
 assert.ok(effect,name);
 assert.deepEqual(sourceAbility.requirements,[{type:'skill',amount:10,variable:'Spear Art'},{type:'resource',amount:30,variable:'Qi'}]);
 assert.equal(ABILITY_CATALOG[name].bonus,10);assert.equal(ABILITY_CATALOG[name].cooldown,5);
 assert.equal(ABILITY_CATALOG[name].effectRoute,'ability-components-v1');
 assert.equal(effect.kind,'strike');assert.equal(effect.target,'enemy');assert.equal(effect.bonus,sourceAbility.bonus);
 assert.equal(effect.damageType,'lightning');assert.equal(effect.masterySkill,'Spear Art');
 assert.match(effect.scope,/One local target: one lightning-conduit spear hit/);
 assert.ok(effect.limits.includes('No area thunderclap, deafening, disorientation, or residual lightning arcs are modeled'));

 const s=await enabled(),payload={name,targetId:'npc_001'},noSpear=clone(s);
 noSpear.sourceSystems.selectedSkills=noSpear.sourceSystems.selectedSkills.filter(skill=>skill!=='Spear Art');
 deny(noSpear,command('ABILITY_EXECUTE',payload),'ABILITY_REQUIREMENT_UNMET');
 const poorQi=clone(s);poorQi.actors.pc_001.qi=29;deny(poorQi,command('ABILITY_EXECUTE',payload),'ABILITY_REQUIREMENT_UNMET');
 const cast=act(s,'ABILITY_EXECUTE',payload,20);
 assert.ok(cast.state.actors.npc_001.hp<s.actors.npc_001.hp);
 assert.equal(cast.state.actors.pc_001.qi,s.actors.pc_001.qi-30);
 assert.match(cast.summary,/lightning HP damage/);
});

test('AC1-106 Sword Art - Heaven Splitting Strike retains one local Qi cut',async()=>{
 const name='Sword Art - Heaven Splitting Strike',sourceAbility=source.abilities[name],effect=ABILITY_EFFECTS[name];
 assert.ok(effect,name);
 assert.deepEqual(sourceAbility.requirements,[{type:'skill',amount:20,variable:'Sword Art'},{type:'attribute',amount:12,variable:'body'},{type:'resource',amount:60,variable:'Qi'}]);
 assert.equal(ABILITY_CATALOG[name].bonus,15);assert.equal(ABILITY_CATALOG[name].cooldown,8);
 assert.equal(ABILITY_CATALOG[name].effectRoute,'ability-components-v1');
 assert.equal(effect.kind,'strike');assert.equal(effect.target,'enemy');assert.equal(effect.bonus,sourceAbility.bonus);
 assert.equal(effect.damageType,'qi');assert.equal(effect.masterySkill,'Sword Art');
 assert.match(effect.scope,/One local target: one overhead sword-intent Qi strike/);
 assert.ok(effect.limits.includes('No sky-splitting pillar or cultivation-dependent meridian recoil is modeled'));

 const s=await enabled(),payload={name,targetId:'npc_001'},noSword=clone(s);
 noSword.sourceSystems.selectedSkills=noSword.sourceSystems.selectedSkills.filter(skill=>skill!=='Sword Art');
 deny(noSword,command('ABILITY_EXECUTE',payload),'ABILITY_REQUIREMENT_UNMET');
 const lowBody=clone(s);lowBody.sourceSystems.attributeAllocation.body=11;
 deny(lowBody,command('ABILITY_EXECUTE',payload),'ABILITY_REQUIREMENT_UNMET');
 const poorQi=clone(s);poorQi.actors.pc_001.qi=59;deny(poorQi,command('ABILITY_EXECUTE',payload),'ABILITY_REQUIREMENT_UNMET');
 const cast=act(s,'ABILITY_EXECUTE',payload,20);
 assert.ok(cast.state.actors.npc_001.hp<s.actors.npc_001.hp);
 assert.equal(cast.state.actors.pc_001.qi,s.actors.pc_001.qi-60);
 assert.match(cast.summary,/qi HP damage/);
});

test('AC1-107 Sword Flash Step resolves a bounded local physical slash',async()=>{
 const name='Sword Flash Step',sourceAbility=source.abilities[name],effect=ABILITY_EFFECTS[name];
 assert.ok(effect,name);
 assert.deepEqual(sourceAbility.requirements,[{type:'skill',amount:8,variable:'Sword Art'},{type:'attribute',amount:10,variable:'agility'},{type:'resource',amount:15,variable:'Qi'}]);
 assert.equal(ABILITY_CATALOG[name].bonus,6);assert.equal(ABILITY_CATALOG[name].cooldown,3);
 assert.equal(ABILITY_CATALOG[name].effectRoute,'ability-components-v1');
 assert.equal(effect.kind,'strike');assert.equal(effect.target,'enemy');assert.equal(effect.bonus,sourceAbility.bonus);
 assert.equal(effect.damageType,'physical');assert.equal(effect.masterySkill,'Sword Art');
 assert.match(effect.scope,/One local target: one fast physical sword slash/);
 assert.ok(effect.limits.includes('No dash movement or initiative/first-strike advantage is modeled'));

 const s=await enabled(),payload={name,targetId:'npc_001'},noSword=clone(s);
 noSword.sourceSystems.selectedSkills=noSword.sourceSystems.selectedSkills.filter(skill=>skill!=='Sword Art');
 deny(noSword,command('ABILITY_EXECUTE',payload),'ABILITY_REQUIREMENT_UNMET');
 const lowAgility=clone(s);lowAgility.sourceSystems.attributeAllocation.agility=9;
 deny(lowAgility,command('ABILITY_EXECUTE',payload),'ABILITY_REQUIREMENT_UNMET');
 const poorQi=clone(s);poorQi.actors.pc_001.qi=14;deny(poorQi,command('ABILITY_EXECUTE',payload),'ABILITY_REQUIREMENT_UNMET');
 const cast=act(s,'ABILITY_EXECUTE',payload,20);
 assert.ok(cast.state.actors.npc_001.hp<s.actors.npc_001.hp);
 assert.equal(cast.state.actors.pc_001.qi,s.actors.pc_001.qi-15);
 assert.match(cast.summary,/physical HP damage/);
});

test('AC1-108 Tidal Wave Slash resolves one local water-Qi cut',async()=>{
 const name='Tidal Wave Slash',sourceAbility=source.abilities[name],effect=ABILITY_EFFECTS[name];
 assert.ok(effect,name);
 assert.deepEqual(sourceAbility.requirements,[{type:'skill',amount:16,variable:'Sword Art'},{type:'attribute',amount:12,variable:'spirit'},{type:'resource',amount:45,variable:'Qi'}]);
 assert.equal(ABILITY_CATALOG[name].bonus,11);assert.equal(ABILITY_CATALOG[name].cooldown,7);
 assert.equal(ABILITY_CATALOG[name].effectRoute,'ability-components-v1');
 assert.equal(effect.kind,'strike');assert.equal(effect.target,'enemy');assert.equal(effect.bonus,sourceAbility.bonus);
 assert.equal(effect.damageType,'qi');assert.equal(effect.masterySkill,'Sword Art');
 assert.match(effect.scope,/One local target: one water-Qi sword slash/);
 assert.ok(effect.limits.includes('No water-proximity scaling or formation-clearing effect is modeled'));

 const s=await enabled(),payload={name,targetId:'npc_001'},noSword=clone(s);
 noSword.sourceSystems.selectedSkills=noSword.sourceSystems.selectedSkills.filter(skill=>skill!=='Sword Art');
 deny(noSword,command('ABILITY_EXECUTE',payload),'ABILITY_REQUIREMENT_UNMET');
 const lowSpirit=clone(s);lowSpirit.sourceSystems.attributeAllocation.spirit=11;
 deny(lowSpirit,command('ABILITY_EXECUTE',payload),'ABILITY_REQUIREMENT_UNMET');
 const poorQi=clone(s);poorQi.actors.pc_001.qi=44;deny(poorQi,command('ABILITY_EXECUTE',payload),'ABILITY_REQUIREMENT_UNMET');
 const cast=act(s,'ABILITY_EXECUTE',payload,20);
 assert.ok(cast.state.actors.npc_001.hp<s.actors.npc_001.hp);
 assert.equal(cast.state.actors.pc_001.qi,s.actors.pc_001.qi-45);
 assert.match(cast.summary,/qi HP damage/);
});

test('AC1-109 Whip Art - Thundercrack Lash resolves one local Qi lash',async()=>{
 const name='Whip Art - Thundercrack Lash',sourceAbility=source.abilities[name],effect=ABILITY_EFFECTS[name];
 assert.ok(effect,name);
 assert.deepEqual(sourceAbility.requirements,[{type:'skill',amount:5,variable:'Whip Art'},{type:'resource',amount:15,variable:'Qi'}]);
 assert.equal(ABILITY_CATALOG[name].bonus,8);assert.equal(ABILITY_CATALOG[name].cooldown,3);
 assert.equal(ABILITY_CATALOG[name].effectRoute,'ability-components-v1');
 assert.equal(effect.kind,'strike');assert.equal(effect.target,'enemy');assert.equal(effect.bonus,sourceAbility.bonus);
 assert.equal(effect.damageType,'qi');assert.equal(effect.masterySkill,'Whip Art');
 assert.match(effect.scope,/One local target: one Qi-crackling whip lash/);
 assert.ok(effect.limits.includes('No sonic boom, area disorientation, or Qi-enabled armor bypass is modeled'));

 const s=await enabled(),payload={name,targetId:'npc_001'},noWhip=clone(s);
 noWhip.sourceSystems.selectedSkills=noWhip.sourceSystems.selectedSkills.filter(skill=>skill!=='Whip Art');
 deny(noWhip,command('ABILITY_EXECUTE',payload),'ABILITY_REQUIREMENT_UNMET');
 const poorQi=clone(s);poorQi.actors.pc_001.qi=14;deny(poorQi,command('ABILITY_EXECUTE',payload),'ABILITY_REQUIREMENT_UNMET');
 const cast=act(s,'ABILITY_EXECUTE',payload,20);
 assert.ok(cast.state.actors.npc_001.hp<s.actors.npc_001.hp);
 assert.equal(cast.state.actors.pc_001.qi,s.actors.pc_001.qi-15);
 assert.match(cast.summary,/qi HP damage/);
});

test('AC1-110 Wind Blade - Zephyr Cut resolves one local wind-Qi slash',async()=>{
 const name='Wind Blade - Zephyr Cut',sourceAbility=source.abilities[name],effect=ABILITY_EFFECTS[name];
 assert.ok(effect,name);
 assert.deepEqual(sourceAbility.requirements,[{type:'skill',amount:10,variable:'Sword Art'},{type:'resource',amount:25,variable:'Qi'}]);
 assert.equal(ABILITY_CATALOG[name].bonus,8);assert.equal(ABILITY_CATALOG[name].cooldown,3);
 assert.equal(ABILITY_CATALOG[name].effectRoute,'ability-components-v1');
 assert.equal(effect.kind,'strike');assert.equal(effect.target,'enemy');assert.equal(effect.bonus,sourceAbility.bonus);
 assert.equal(effect.damageType,'qi');assert.equal(effect.masterySkill,'Sword Art');
 assert.match(effect.scope,/One local target: one compressed wind-Qi sword slash/);
 assert.ok(effect.limits.includes('No extended reach, near-undodgeable accuracy, or rapid multi-cut wall is modeled'));

 const s=await enabled(),payload={name,targetId:'npc_001'},noSword=clone(s);
 noSword.sourceSystems.selectedSkills=noSword.sourceSystems.selectedSkills.filter(skill=>skill!=='Sword Art');
 deny(noSword,command('ABILITY_EXECUTE',payload),'ABILITY_REQUIREMENT_UNMET');
 const poorQi=clone(s);poorQi.actors.pc_001.qi=24;deny(poorQi,command('ABILITY_EXECUTE',payload),'ABILITY_REQUIREMENT_UNMET');
 const cast=act(s,'ABILITY_EXECUTE',payload,20);
 assert.ok(cast.state.actors.npc_001.hp<s.actors.npc_001.hp);
 assert.equal(cast.state.actors.pc_001.qi,s.actors.pc_001.qi-25);
 assert.match(cast.summary,/qi HP damage/);
});

test('AC1-25 Meteor Hammer Crash is a local overhead strike with explicit omissions',async()=>{
 const name='Meteor Hammer Crash',effect=ABILITY_EFFECTS[name];
 assert.ok(effect,name);
 assert.equal(effect.kind,'strike');assert.equal(effect.target,'enemy');
 assert.equal(effect.bonus,source.abilities[name].bonus);assert.equal(effect.masterySkill,'Chain Fighting');
 assert.equal(effect.damageType,'physical');assert.equal(effect.armorPierce,0);assert.equal(effect.qiTransferPerHit,0);
 assert.equal(effect.scope,'One local target: direct overhead physical impact');
 assert.ok(effect.limits.includes('No Qi-barrier bypass, ground shockwave, area damage, knockback, or extended chain reach'));
 const s=await enabled(),hit=act(s,'ABILITY_EXECUTE',{name,targetId:'npc_001'},20);
 assert.ok(hit.state.actors.npc_001.hp<s.actors.npc_001.hp);
 assert.equal(hit.state.actors.pc_001.qi,s.actors.pc_001.qi-35);
 assert.match(hit.summary,/direct overhead physical impact/);
});

test('AC1-26 Axe Art - Titan Split is a local overhead strike with explicit limits',async()=>{
 const name='Axe Art - Titan Split',effect=ABILITY_EFFECTS[name];
 assert.ok(effect,name);
 assert.equal(effect.kind,'strike');assert.equal(effect.target,'enemy');
 assert.equal(effect.bonus,source.abilities[name].bonus);assert.equal(effect.masterySkill,'Axe Art');
 assert.equal(effect.damageType,'physical');assert.equal(effect.armorPierce,0);
 assert.equal(effect.scope,'One local target: overhead axe strike');
 assert.ok(effect.limits.includes('Does not split formation barriers or Qi constructs; no terrain effects'));
 const s=await enabled(),hit=act(s,'ABILITY_EXECUTE',{name,targetId:'npc_001'},20);
 assert.ok(hit.state.actors.npc_001.hp<s.actors.npc_001.hp);
 assert.equal(hit.state.actors.pc_001.qi,s.actors.pc_001.qi-2);
 assert.match(hit.summary,/overhead axe strike/);
});

test('AC1-27 Saber Art - Storm Rider Slash is a fixed local strike with no charge scaling',async()=>{
 const name='Saber Art - Storm Rider Slash',effect=ABILITY_EFFECTS[name];
 assert.ok(effect,name);
 assert.equal(effect.kind,'strike');assert.equal(effect.target,'enemy');
 assert.equal(effect.bonus,source.abilities[name].bonus);assert.equal(effect.masterySkill,'Saber Art');
 assert.equal(effect.damageType,'physical');assert.equal(effect.armorPierce,0);
 assert.equal(effect.scope,'One local target: fixed-strength charging saber strike');
 assert.ok(effect.limits.includes('No charge-distance movement or momentum scaling'));
 const s=await enabled(),hit=act(s,'ABILITY_EXECUTE',{name,targetId:'npc_001'},20);
 assert.ok(hit.state.actors.npc_001.hp<s.actors.npc_001.hp);
 assert.equal(hit.state.actors.pc_001.qi,s.actors.pc_001.qi);
 assert.match(hit.summary,/fixed-strength charging saber strike/);
});

test('AC1-28 Qi Inscription Strike is a bounded contact-triggered Qi strike',async()=>{
 const name='Qi Inscription Strike',effect=ABILITY_EFFECTS[name];
 assert.ok(effect,name);
 assert.equal(effect.kind,'strike');assert.equal(effect.target,'enemy');
 assert.equal(effect.bonus,source.abilities[name].bonus);assert.equal(effect.masterySkill,'Talisman Craft');
 assert.equal(effect.damageType,'qi');assert.equal(effect.armorPierce,0);assert.equal(effect.qiTransferPerHit,0);
 assert.equal(effect.scope,'One local target: contact-activated Qi inscription strike');
 assert.ok(effect.limits.includes('No inscription placement, persistent mark, or separate spell payload'));
 const s=await enabled(),hit=act(s,'ABILITY_EXECUTE',{name,targetId:'npc_001'},20);
 assert.ok(hit.state.actors.npc_001.hp<s.actors.npc_001.hp);
 assert.equal(hit.state.actors.pc_001.qi,s.actors.pc_001.qi);
 assert.match(hit.summary,/qi HP damage/);
});

test('AC1-29 Axe Art - Bone Crusher is a bounded Qi-focused single-target strike',async()=>{
 const name='Axe Art - Bone Crusher',effect=ABILITY_EFFECTS[name];
 assert.ok(effect,name);
 assert.equal(effect.kind,'strike');assert.equal(effect.target,'enemy');
 assert.equal(effect.bonus,source.abilities[name].bonus);assert.equal(effect.masterySkill,'Axe Art');
 assert.equal(effect.damageType,'qi');assert.equal(effect.armorPierce,0);
 assert.equal(effect.scope,'One local target: Qi-focused axe impact');
 assert.ok(effect.limits.includes('No fracture status, body-refinement-specific bonus, or Qi-defense bypass'));
 const s=await enabled(),hit=act(s,'ABILITY_EXECUTE',{name,targetId:'npc_001'},20);
 assert.ok(hit.state.actors.npc_001.hp<s.actors.npc_001.hp);
 assert.equal(hit.state.actors.pc_001.qi,s.actors.pc_001.qi-3);
 assert.match(hit.summary,/Qi-focused axe impact/);
});

test('AC1-30 Saber Art - Wind Edge Draw is a bounded Qi slash without projectile defense',async()=>{
 const name='Saber Art - Wind Edge Draw',effect=ABILITY_EFFECTS[name];
 assert.ok(effect,name);
 assert.equal(effect.kind,'strike');assert.equal(effect.target,'enemy');
 assert.equal(effect.bonus,source.abilities[name].bonus);assert.equal(effect.masterySkill,'Saber Art');
 assert.equal(effect.damageType,'qi');assert.equal(effect.armorPierce,0);
 assert.equal(effect.scope,'One local target: quick wind-pressure saber draw');
 assert.ok(effect.limits.includes('No projectile deflection or attacks beyond the local combat area'));
 const s=await enabled(),hit=act(s,'ABILITY_EXECUTE',{name,targetId:'npc_001'},20);
 assert.ok(hit.state.actors.npc_001.hp<s.actors.npc_001.hp);
 assert.equal(hit.state.actors.pc_001.qi,s.actors.pc_001.qi);
 assert.match(hit.summary,/qi HP damage/);
});

test('AC1-31 Saber Art - Crescent Moon Severance is a bounded rising physical cut',async()=>{
 const name='Saber Art - Crescent Moon Severance',effect=ABILITY_EFFECTS[name];
 assert.ok(effect,name);
 assert.equal(effect.kind,'strike');assert.equal(effect.target,'enemy');
 assert.equal(effect.bonus,source.abilities[name].bonus);assert.equal(effect.masterySkill,'Saber Art');
 assert.equal(effect.damageType,'physical');assert.equal(effect.armorPierce,0);
 assert.equal(effect.scope,'One local target: decisive rising crescent saber cut');
 assert.ok(effect.limits.includes('No guaranteed kill; normal hit and realm protections remain'));
 const s=await enabled(),hit=act(s,'ABILITY_EXECUTE',{name,targetId:'npc_001'},20);
 assert.equal(hit.gate.costs.Qi,30);
 assert.ok(hit.state.actors.npc_001.hp<s.actors.npc_001.hp);
 assert.equal(hit.state.actors.pc_001.qi,s.actors.pc_001.qi-30);
 assert.match(hit.summary,/physical HP damage/);
});

test('AC1-32 Saber Art - One Saber, One Life is a bounded single-cut strike',async()=>{
 const name='Saber Art - One Saber, One Life',effect=ABILITY_EFFECTS[name];
 assert.ok(effect,name);
 assert.equal(effect.kind,'strike');assert.equal(effect.target,'enemy');
 assert.equal(effect.bonus,source.abilities[name].bonus);assert.equal(effect.masterySkill,'Saber Art');
 assert.equal(effect.damageType,'physical');assert.equal(effect.armorPierce,0);
 assert.equal(effect.scope,'One local target: single committed drawn saber stroke');
 assert.ok(effect.limits.includes('No guaranteed kill or self-sacrifice; normal hit and realm protections remain'));
 const s=await enabled(),hit=act(s,'ABILITY_EXECUTE',{name,targetId:'npc_001'},20);
 assert.equal(hit.gate.costs.Qi,70);
 assert.ok(hit.state.actors.npc_001.hp<s.actors.npc_001.hp);
 assert.equal(hit.state.actors.pc_001.qi,s.actors.pc_001.qi-70);
 assert.match(hit.summary,/single committed drawn saber stroke/);
});

test('AC1-33 Spear Art - Serpent Coil uses partial armor penetration without guaranteeing a hit',async()=>{
 const name='Spear Art - Serpent Coil',sourceAbility=source.abilities[name],effect=ABILITY_EFFECTS[name];
 assert.ok(effect,name);assert.equal(effect.kind,'strike');assert.equal(effect.target,'enemy');
 assert.equal(sourceAbility.bonus,9);assert.equal(sourceAbility.cooldown,5);
 assert.equal(effect.bonus,sourceAbility.bonus);assert.equal(effect.armorPierce,4);
 assert.equal(effect.damageType,'physical');assert.equal(effect.masterySkill,'Spear Art');
 assert.equal(effect.scope,'One local target: precise spear thrust through a guard gap');
 assert.ok(effect.limits.includes('Armor pierce 4 is local balance; no guaranteed hit or full defense bypass'));
 const s=await enabled();s.actors.npc_001={...s.actors.npc_001,armorRating:50};
 const hit=act(s,'ABILITY_EXECUTE',{name,targetId:'npc_001'},20);
 assert.equal(hit.gate.costs.Qi,30);assert.ok(hit.state.actors.npc_001.hp<s.actors.npc_001.hp);
 assert.equal(hit.state.actors.pc_001.qi,s.actors.pc_001.qi-30);
 assert.match(hit.summary,/precise spear thrust through a guard gap/);
});

test('AC1-34 Axe Art - Mountain-Splitting Arc is a bounded overhead strike',async()=>{
 const name='Axe Art - Mountain-Splitting Arc',sourceAbility=source.abilities[name],effect=ABILITY_EFFECTS[name];
 assert.ok(effect,name);assert.equal(effect.kind,'strike');assert.equal(effect.target,'enemy');
 assert.equal(sourceAbility.bonus,18);assert.equal(sourceAbility.cooldown,3);
 assert.equal(effect.bonus,sourceAbility.bonus);assert.equal(effect.armorPierce,6);
 assert.equal(effect.damageType,'physical');assert.equal(effect.masterySkill,'Axe Art');
 assert.equal(effect.scope,'One local target: committed overhead axe arc');
 assert.ok(effect.limits.includes('Armor pierce 6 is local balance; no guaranteed hit, stance collapse, bone injury, or total shield destruction'));
 const s=await enabled();s.actors.npc_001={...s.actors.npc_001,armorRating:50};
 const hit=act(s,'ABILITY_EXECUTE',{name,targetId:'npc_001'},20);
 assert.equal(hit.gate.costs.Qi,30);assert.ok(hit.state.actors.npc_001.hp<s.actors.npc_001.hp);
 assert.equal(hit.state.actors.pc_001.qi,s.actors.pc_001.qi-30);
 assert.match(hit.summary,/committed overhead axe arc/);
});

test('AC1-35 Qi Shield Dome is a one-hit capped self ward',async()=>{
 const name='Qi Shield Dome',sourceAbility=source.abilities[name],effect=ABILITY_EFFECTS[name];
 assert.ok(effect,name);assert.equal(effect.kind,'ward');assert.equal(effect.target,'self');
 assert.equal(sourceAbility.bonus,4);assert.equal(sourceAbility.cooldown,3);
 assert.deepEqual(sourceAbility.requirements,[
  {type:'skill',amount:4,variable:'Qi Circulation'},
  {type:'attribute',amount:10,variable:'spirit'},
  {type:'resource',amount:15,variable:'Qi'}
 ]);
 assert.equal(effect.amount,4);assert.equal(effect.duration,4);assert.equal(effect.hits,1);
 assert.equal(effect.scope,'Self only: one hit absorbs up to 4 damage');
 assert.ok(effect.limits.includes('No nearby allies, focus lock, or attack restriction'));
 const s=await enabled(),cast=act(s,'ABILITY_EXECUTE',{name},20);
 assert.equal(cast.gate.costs.Qi,15);
 const ward=cast.state.abilityEffects.active.ward;
 assert.equal(ward.name,name);assert.equal(ward.targetId,'pc_001');assert.equal(ward.hitsRemaining,1);
 const impact=clone(cast.state),first=absorbAbilityDefense(impact,'pc_001',9,impact.logicalTick+1,'physical');
 assert.equal(first.damage,5);assert.equal(first.absorbed,4);
 assert.equal(impact.abilityEffects.active.ward,undefined);assertAbilityEffects(impact);
 const second=absorbAbilityDefense(impact,'pc_001',9,impact.logicalTick+1,'physical');
 assert.equal(second.damage,9);assert.equal(second.absorbed,0);
});

test('AC1-36 Phoenix Renewal restores capped HP and meridian without revival',async()=>{
 const name='Phoenix Renewal',sourceAbility=source.abilities[name],effect=ABILITY_EFFECTS[name];
 assert.ok(effect,name);assert.equal(effect.kind,'restore');assert.equal(effect.target,'self');
 assert.equal(sourceAbility.bonus,10);assert.equal(sourceAbility.cooldown,15);
 assert.deepEqual(sourceAbility.requirements,[
  {type:'skill',amount:16,variable:'Fire Qi Cultivation'},
  {type:'skill',amount:10,variable:'Medical Art'},
  {type:'resource',amount:45,variable:'Qi'}
 ]);
 assert.equal(effect.amount,24);assert.equal(effect.meridian,15);
 assert.equal(effect.scope,'Self: restores up to 24 HP and 15 meridian');
 assert.ok(effect.limits.includes('No revival, body reconstruction, permanent maximum increase, or body alteration'));
 const s=await enabled();s.actors.pc_001.hp=50;s.actors.pc_001.meridianIntegrity=60;s.actors.pc_001.qi=100;
 const cast=act(s,'ABILITY_EXECUTE',{name},20);
 assert.equal(cast.gate.costs.Qi,45);
 assert.equal(cast.state.actors.pc_001.hp,74);
 assert.equal(cast.state.actors.pc_001.meridianIntegrity,75);
 assert.equal(cast.state.actors.pc_001.qi,55);
 const capped=await enabled();capped.actors.pc_001.hp=capped.actors.pc_001.maxHp-10;capped.actors.pc_001.meridianIntegrity=95;
 const cappedOut=act(capped,'ABILITY_EXECUTE',{name},20).state;
 assert.equal(cappedOut.actors.pc_001.hp,capped.actors.pc_001.maxHp);
 assert.equal(cappedOut.actors.pc_001.meridianIntegrity,100);
 const full=await enabled();full.actors.pc_001.hp=full.actors.pc_001.maxHp;full.actors.pc_001.meridianIntegrity=100;
 deny(full,command('ABILITY_EXECUTE',{name}),'ABILITY_RESTORE_AT_CAP');
});

test('AC1-37 Void Walking - Void Shield is a self-only capped one-hit ward',async()=>{
 const name='Void Walking - Void Shield',sourceAbility=source.abilities[name],effect=ABILITY_EFFECTS[name];
 assert.ok(effect,name);assert.equal(effect.kind,'ward');assert.equal(effect.target,'self');
 assert.equal(sourceAbility.bonus,3);assert.equal(sourceAbility.cooldown,2);
 assert.deepEqual(sourceAbility.requirements,[
  {type:'skill',amount:4,variable:'Void Walking'},
  {type:'resource',amount:3,variable:'Qi'}
 ]);
 assert.equal(effect.amount,3);assert.equal(effect.duration,2);assert.equal(effect.hits,1);
 assert.equal(effect.scope,'Self only: one incoming hit absorbs up to 3 damage');
 assert.ok(effect.limits.includes('Local absorption only; no dimensional force routing, displacement, or reflection'));
 const s=await enabled(),cast=act(s,'ABILITY_EXECUTE',{name},20);
 assert.equal(cast.gate.costs.Qi,3);
 const ward=cast.state.abilityEffects.active.ward;
 assert.equal(ward.name,name);assert.equal(ward.targetId,'pc_001');assert.equal(ward.hitsRemaining,1);
 const impact=clone(cast.state),first=absorbAbilityDefense(impact,'pc_001',8,impact.logicalTick+1,'physical');
 assert.equal(first.damage,5);assert.equal(first.absorbed,3);
 assert.equal(impact.abilityEffects.active.ward,undefined);assertAbilityEffects(impact);
 const second=absorbAbilityDefense(impact,'pc_001',8,impact.logicalTick+1,'physical');
 assert.equal(second.damage,8);assert.equal(second.absorbed,0);
});

test('AC1-38 Shield Art - Impact Return is a self-only one-hit ward',async()=>{
 const name='Shield Art - Impact Return',sourceAbility=source.abilities[name],effect=ABILITY_EFFECTS[name];
 assert.ok(effect,name);assert.equal(effect.kind,'ward');assert.equal(effect.target,'self');
 assert.equal(sourceAbility.bonus,2);assert.equal(sourceAbility.cooldown,2);
 assert.deepEqual(sourceAbility.requirements,[{type:'skill',amount:3,variable:'Shield Art'}]);
 assert.equal(effect.amount,2);assert.equal(effect.duration,2);assert.equal(effect.hits,1);
 assert.equal(effect.scope,'Self only: one incoming hit absorbs up to 2 damage');
 assert.ok(effect.limits.includes('Absorbs one hit only; no counterblast or knockback'));
 const s=await enabled(),cast=act(s,'ABILITY_EXECUTE',{name},20);
 assert.equal(cast.gate.costs.Qi??0,0);
 const ward=cast.state.abilityEffects.active.ward;
 assert.equal(ward.name,name);assert.equal(ward.targetId,'pc_001');assert.equal(ward.hitsRemaining,1);
 const impact=clone(cast.state),first=absorbAbilityDefense(impact,'pc_001',6,impact.logicalTick+1,'physical');
 assert.equal(first.damage,4);assert.equal(first.absorbed,2);
 assert.equal(impact.abilityEffects.active.ward,undefined);assertAbilityEffects(impact);
 const second=absorbAbilityDefense(impact,'pc_001',6,impact.logicalTick+1,'physical');
 assert.equal(second.damage,6);assert.equal(second.absorbed,0);
});

test('AC1-39 Demonic Qi Armor is a fixed self-only three-hit ward',async()=>{
 const name='Demonic Qi Armor',sourceAbility=source.abilities[name],effect=ABILITY_EFFECTS[name];
 assert.ok(effect,name);assert.equal(effect.kind,'ward');assert.equal(effect.target,'self');
 assert.equal(sourceAbility.bonus,10);assert.equal(sourceAbility.cooldown,7);
 assert.deepEqual(sourceAbility.requirements,[
  {type:'skill',amount:14,variable:'Shadow Qi Cultivation'},
  {type:'skill',amount:12,variable:'Qi Circulation'},
  {type:'resource',amount:35,variable:'Qi'}
 ]);
 assert.equal(effect.amount,10);assert.equal(effect.duration,7);assert.equal(effect.hits,3);
 assert.equal(effect.scope,'Self only: three fixed 10-point layers, one per hit');
 assert.ok(effect.limits.includes('No corruptive Qi retaliation, rage/wound scaling, or adaptive absorption'));
 const s=await enabled(),cast=act(s,'ABILITY_EXECUTE',{name},20);
 assert.equal(cast.gate.costs.Qi,35);
 const ward=cast.state.abilityEffects.active.ward;
 assert.equal(ward.name,name);assert.equal(ward.targetId,'pc_001');assert.equal(ward.hitsRemaining,3);
 const impact=clone(cast.state),tick=impact.logicalTick+1;
 const first=absorbAbilityDefense(impact,'pc_001',15,tick,'physical');
 assert.equal(first.damage,5);assert.equal(first.absorbed,10);assert.equal(impact.abilityEffects.active.ward.hitsRemaining,2);
 const secondHit=absorbAbilityDefense(impact,'pc_001',20,tick,'qi');
 assert.equal(secondHit.damage,10);assert.equal(secondHit.absorbed,10);assert.equal(impact.abilityEffects.active.ward.hitsRemaining,1);
 const third=absorbAbilityDefense(impact,'pc_001',8,tick,'physical');
 assert.equal(third.damage,0);assert.equal(third.absorbed,8);
 assert.equal(impact.abilityEffects.active.ward,undefined);assertAbilityEffects(impact);
 const fourth=absorbAbilityDefense(impact,'pc_001',4,tick,'qi');
 assert.equal(fourth.damage,4);assert.equal(fourth.absorbed,0);
});

test('AC1-40 Ice Mirror Shield is a capped self ward without reflection or Qi freezing',async()=>{
 const name='Ice Mirror Shield',sourceAbility=source.abilities[name],effect=ABILITY_EFFECTS[name];
 assert.ok(effect,name);assert.equal(effect.kind,'ward');assert.equal(effect.target,'self');
 assert.equal(sourceAbility.bonus,10);assert.equal(sourceAbility.cooldown,7);
 assert.deepEqual(sourceAbility.requirements,[
  {type:'skill',amount:14,variable:'Ice Qi Cultivation'},
  {type:'attribute',amount:12,variable:'spirit'},
  {type:'resource',amount:35,variable:'Qi'}
 ]);
 assert.equal(effect.amount,10);assert.equal(effect.duration,7);assert.equal(effect.hits,1);
 assert.equal(effect.scope,'Self only: one incoming hit absorbs up to 10 damage');
 assert.ok(effect.limits.includes('No reflection, Qi freezing, or damage-type-specific filtering'));
 const s=await enabled(),cast=act(s,'ABILITY_EXECUTE',{name},20);
 assert.equal(cast.gate.costs.Qi,35);assert.equal(cast.state.actors.pc_001.qi,965);
 const physicalImpact=clone(cast.state),physical=absorbAbilityDefense(physicalImpact,'pc_001',15,physicalImpact.logicalTick+1,'physical');
 assert.equal(physical.damage,5);assert.equal(physical.absorbed,10);
 assert.equal(physicalImpact.abilityEffects.active.ward,undefined);assertAbilityEffects(physicalImpact);
 assert.equal(physicalImpact.actors.npc_001.hp,s.actors.npc_001.hp);
 const qiCast=act(await enabled(),'ABILITY_EXECUTE',{name},20);
 const qiImpact=clone(qiCast.state),qi=absorbAbilityDefense(qiImpact,'pc_001',12,qiImpact.logicalTick+1,'qi');
 assert.equal(qi.damage,2);assert.equal(qi.absorbed,10);
 assert.equal(qiImpact.abilityEffects.active.ward,undefined);assertAbilityEffects(qiImpact);
});

test('AC1-41 Shield Art - Fortress Stance is a brief self ward without rooting or Qi recovery',async()=>{
 const name='Shield Art - Fortress Stance',sourceAbility=source.abilities[name],effect=ABILITY_EFFECTS[name];
 assert.ok(effect,name);assert.equal(effect.kind,'ward');assert.equal(effect.target,'self');
 assert.equal(sourceAbility.bonus,3);assert.equal(sourceAbility.cooldown,1);
 assert.deepEqual(sourceAbility.requirements,[{type:'skill',amount:2,variable:'Shield Art'}]);
 assert.equal(effect.amount,3);assert.equal(effect.duration,1);assert.equal(effect.hits,1);
 assert.equal(effect.scope,'Self only: one incoming hit absorbs up to 3 damage');
 assert.ok(effect.limits.includes('No rooting or immobility'));assert.ok(effect.limits.includes('No Qi recovery'));
 const s=await enabled(),cast=act(s,'ABILITY_EXECUTE',{name},20);
 assert.equal(cast.gate.costs.Qi??0,0);assert.equal(cast.state.actors.pc_001.qi,s.actors.pc_001.qi);
 const ward=cast.state.abilityEffects.active.ward;
 assert.equal(ward.name,name);assert.equal(ward.targetId,'pc_001');assert.equal(ward.hitsRemaining,1);
 const impact=clone(cast.state),hit=absorbAbilityDefense(impact,'pc_001',8,impact.logicalTick,'physical');
 assert.equal(hit.damage,5);assert.equal(hit.absorbed,3);
 assert.equal(impact.abilityEffects.active.ward,undefined);assertAbilityEffects(impact);
});

test('AC1-42 Sword Art - Penetrating Spiral pierces limited armor without bypassing normal checks',async()=>{
 const name='Sword Art - Penetrating Spiral',sourceAbility=source.abilities[name],effect=ABILITY_EFFECTS[name];
 assert.ok(effect,name);assert.equal(effect.kind,'strike');assert.equal(effect.target,'enemy');
 assert.equal(sourceAbility.bonus,9);assert.equal(sourceAbility.cooldown,4);
 assert.deepEqual(sourceAbility.requirements,[{type:'skill',amount:10,variable:'Sword Art'},{type:'resource',amount:25,variable:'Qi'}]);
 assert.equal(effect.bonus,9);assert.equal(effect.armorPierce,4);assert.equal(effect.damageType,'physical');
 assert.equal(effect.masterySkill,'Sword Art');assert.equal(effect.scope,'One local target: spiraling sword drill pierces up to 4 armor');
 assert.ok(effect.limits.includes('Armor pierce 4 is local balance; no guaranteed hit or full defense bypass'));
 assert.ok(effect.limits.includes('No Qi-barrier bypass or internal injury'));
 const s=await enabled();s.actors.npc_001.armorRating=12;
 const hit=act(s,'ABILITY_EXECUTE',{name,targetId:'npc_001'},20);
 assert.equal(hit.gate.costs.Qi,25);assert.equal(hit.state.actors.pc_001.qi,s.actors.pc_001.qi-25);
 assert.ok(hit.state.actors.npc_001.hp<s.actors.npc_001.hp);assert.match(hit.summary,/spiraling sword drill/);
});

test('AC1-43 Sword Art - Reverse Edge Parry absorbs one hit without redirect or counter',async()=>{
 const name='Sword Art - Reverse Edge Parry',sourceAbility=source.abilities[name],effect=ABILITY_EFFECTS[name];
 assert.ok(effect,name);assert.equal(effect.kind,'ward');assert.equal(effect.target,'self');
 assert.equal(sourceAbility.bonus,5);assert.equal(sourceAbility.cooldown,2);
 assert.deepEqual(sourceAbility.requirements,[{type:'skill',amount:8,variable:'Sword Art'},{type:'resource',amount:20,variable:'Qi'}]);
 assert.equal(effect.amount,5);assert.equal(effect.duration,2);assert.equal(effect.hits,1);
 assert.equal(effect.scope,'Self only: one incoming hit absorbs up to 5 damage');
 assert.ok(effect.limits.includes('No force redirection, counterstrike, or near-invulnerability'));
 const s=await enabled(),cast=act(s,'ABILITY_EXECUTE',{name},20);
 assert.equal(cast.gate.costs.Qi,20);assert.equal(cast.state.actors.pc_001.qi,s.actors.pc_001.qi-20);
 const ward=cast.state.abilityEffects.active.ward;
 assert.equal(ward.name,name);assert.equal(ward.targetId,'pc_001');assert.equal(ward.hitsRemaining,1);
 const impact=clone(cast.state),first=absorbAbilityDefense(impact,'pc_001',12,impact.logicalTick+1,'physical');
 assert.equal(first.damage,7);assert.equal(first.absorbed,5);assert.equal(first.reduced,0);
 assert.equal(impact.abilityEffects.active.ward,undefined);assertAbilityEffects(impact);
 const second=absorbAbilityDefense(impact,'pc_001',12,impact.logicalTick+1,'physical');
 assert.equal(second.damage,12);assert.equal(second.absorbed,0);assert.equal(second.reduced,0);
});

test('AC1-44 Shield Art - Immovable Gate Stance roots and absorbs one hit for self',async()=>{
 const name='Shield Art - Immovable Gate Stance',sourceAbility=source.abilities[name],effect=ABILITY_EFFECTS[name];
 assert.ok(effect,name);assert.equal(effect.kind,'ward');assert.equal(effect.target,'self');
 assert.equal(sourceAbility.bonus,18);assert.equal(sourceAbility.cooldown,4);
 assert.deepEqual(sourceAbility.requirements,[{type:'skill',amount:18,variable:'Shield Art'},{type:'resource',amount:30,variable:'Qi'}]);
 assert.equal(effect.amount,18);assert.equal(effect.duration,4);assert.equal(effect.hits,1);assert.equal(effect.rooted,true);
 assert.equal(effect.scope,'Self only: rooted shield stance absorbs up to 18 damage from one hit');
 assert.ok(effect.limits.includes('No ally protection, charge-breaking, or technique deflection'));
 assert.ok(effect.limits.includes('No selective damage filtering or attack redirection'));
 const s=await enabled(),noSkill=clone(s);noSkill.sourceSystems.selectedSkills=noSkill.sourceSystems.selectedSkills.filter(skill=>skill!=='Shield Art');
 deny(noSkill,command('ABILITY_EXECUTE',{name}),'ABILITY_REQUIREMENT_UNMET');
 const poor=clone(s);poor.actors.pc_001.qi=29;deny(poor,command('ABILITY_EXECUTE',{name}),'ABILITY_REQUIREMENT_UNMET');
 const cast=act(s,'ABILITY_EXECUTE',{name},20);
 assert.equal(cast.gate.costs.Qi,30);assert.equal(cast.state.actors.pc_001.qi,s.actors.pc_001.qi-30);
 const ward=cast.state.abilityEffects.active.ward;
 assert.equal(ward.name,name);assert.equal(ward.targetId,'pc_001');assert.equal(ward.hitsRemaining,1);
 assert.equal(abilityMovementBlocked(cast.state,'pc_001'),true);
 const impact=clone(cast.state),first=absorbAbilityDefense(impact,'pc_001',24,impact.logicalTick+1,'physical');
 assert.equal(first.damage,6);assert.equal(first.absorbed,18);assert.equal(first.reduced,0);
 assert.equal(impact.abilityEffects.active.ward,undefined);assert.equal(abilityMovementBlocked(impact,'pc_001'),false);assertAbilityEffects(impact);
 const second=absorbAbilityDefense(impact,'pc_001',24,impact.logicalTick+1,'physical');
 assert.equal(second.damage,24);assert.equal(second.absorbed,0);assert.equal(second.reduced,0);
});

test('AC1-45 Saber Art - Crescent Moon Slash is a local Qi strike without projectile reach',async()=>{
 const name='Saber Art - Crescent Moon Slash',sourceAbility=source.abilities[name],effect=ABILITY_EFFECTS[name];
 assert.ok(effect,name);assert.equal(effect.kind,'strike');assert.equal(effect.target,'enemy');
 assert.equal(sourceAbility.bonus,3);assert.equal(sourceAbility.cooldown,2);
 assert.deepEqual(sourceAbility.requirements,[{type:'skill',amount:4,variable:'Saber Art'},{type:'resource',amount:2,variable:'Qi'}]);
 assert.equal(effect.bonus,3);assert.equal(effect.damageType,'qi');assert.equal(effect.armorPierce,0);
 assert.equal(effect.masterySkill,'Saber Art');assert.equal(effect.scope,'One local target: saber crescent translated into a Qi strike');
 assert.ok(effect.limits.includes('No projectile travel or ranged reach beyond the local combat area'));
 assert.ok(effect.limits.includes('No distance scaling or remote target selection'));
 const s=await enabled(),noSkill=clone(s);noSkill.sourceSystems.selectedSkills=noSkill.sourceSystems.selectedSkills.filter(skill=>skill!=='Saber Art');
 deny(noSkill,command('ABILITY_EXECUTE',{name,targetId:'npc_001'}),'ABILITY_REQUIREMENT_UNMET');
 const poor=clone(s);poor.actors.pc_001.qi=1;deny(poor,command('ABILITY_EXECUTE',{name,targetId:'npc_001'}),'ABILITY_REQUIREMENT_UNMET');
 const hit=act(s,'ABILITY_EXECUTE',{name,targetId:'npc_001'},20);
 assert.equal(hit.gate.costs.Qi,2);assert.equal(hit.state.actors.pc_001.qi,s.actors.pc_001.qi-2);
 assert.equal(hit.state.logicalTick,s.logicalTick+1);assert.equal(hit.state.sourceSystems.lastUsed[name],hit.state.logicalTick);
 assert.ok(hit.state.actors.npc_001.hp<s.actors.npc_001.hp);assert.match(hit.summary,/qi HP damage/);
});

test('AC1-46 Fist Art - Sage\'s Sealing Palm blocks Qi techniques without claiming recovery sealing',async()=>{
 const name='Fist Art - Sage\'s Sealing Palm',sourceAbility=source.abilities[name],effect=ABILITY_EFFECTS[name];
 assert.equal(sourceAbility.bonus,13);assert.equal(sourceAbility.cooldown,12);
 assert.deepEqual(sourceAbility.requirements,[{type:'skill',amount:20,variable:'Fist Technique'},{type:'skill',amount:16,variable:'Qi Circulation'},{type:'resource',amount:50,variable:'Qi'}]);
 assert.ok(effect,name);assert.equal(effect.kind,'silence');assert.equal(effect.target,'enemy');assert.equal(effect.duration,2);
 assert.equal(effect.blocksRecovery,false);assert.equal(effect.bonus,0);assert.equal(effect.masterySkill,'Fist Technique');
 assert.equal(effect.scope,'One local target: meridian seal blocks Qi-costing techniques; Qi-free physical actions remain available');
 assert.ok(effect.limits.includes('No palm damage or source bonus 13 is modeled'));
 assert.ok(effect.limits.includes('No comprehension-scaled duration is modeled'));
 assert.ok(effect.limits.includes('No passive NPC Qi-recovery suppression is modeled'));
 const s=await enabled(),payload={name,targetId:'npc_001'},noFist=clone(s);
 noFist.sourceSystems.selectedSkills=noFist.sourceSystems.selectedSkills.filter(skill=>skill!=='Fist Technique');
 deny(noFist,command('ABILITY_EXECUTE',payload),'ABILITY_REQUIREMENT_UNMET');
 const noCirculation=clone(s);noCirculation.sourceSystems.selectedSkills=noCirculation.sourceSystems.selectedSkills.filter(skill=>skill!=='Qi Circulation');
 deny(noCirculation,command('ABILITY_EXECUTE',payload),'ABILITY_REQUIREMENT_UNMET');
 const poor=clone(s);poor.actors.pc_001.qi=49;deny(poor,command('ABILITY_EXECUTE',payload),'ABILITY_REQUIREMENT_UNMET');
 const cast=act(s,'ABILITY_EXECUTE',payload,20),active=abilityEffectsView(cast.state).active.find(row=>row.name===name);
 assert.equal(cast.gate.costs.Qi,50);assert.equal(cast.state.actors.pc_001.qi,s.actors.pc_001.qi-50);
 assert.equal(cast.state.sourceSystems.lastUsed[name],cast.state.logicalTick);assert.equal(cast.state.actors.npc_001.hp,s.actors.npc_001.hp);
 assert.equal(active.kind,'silence');assert.equal(active.targetId,'npc_001');assert.equal(active.expiresAt,cast.state.logicalTick+2);
 assert.equal(abilityQiBlocked(cast.state,'npc_001'),true);assert.equal(abilityQiBlocked(cast.state,'pc_001'),false);
 assert.equal(abilityQiBlocked(cast.state,'npc_001',true),false);
 const expired=clone(cast.state);expired.logicalTick=active.expiresAt;advanceAbilityEffects(cast.state,expired);
 assert.equal(expired.abilityEffects.active.silence,undefined);assert.equal(abilityQiBlocked(expired,'npc_001'),false);assertAbilityEffects(expired);
});

test('AC1-47 Sword Art - Flowing Water Cut models a bounded defense-eroding strike',async()=>{
 const name='Sword Art - Flowing Water Cut',sourceAbility=source.abilities[name],effect=ABILITY_EFFECTS[name];
 assert.equal(sourceAbility.bonus,8);assert.equal(sourceAbility.cooldown,4);
 assert.deepEqual(sourceAbility.requirements,[{type:'skill',amount:10,variable:'Sword Art'},{type:'resource',amount:25,variable:'Qi'}]);
 assert.ok(effect,name);assert.equal(effect.kind,'strike');assert.equal(effect.target,'enemy');
 assert.equal(effect.bonus,8);assert.equal(effect.damageType,'physical');assert.equal(effect.armorPierce,4);
 assert.equal(effect.masterySkill,'Sword Art');
 assert.equal(effect.scope,'One local target: a flowing sword cut that partially erodes armor');
 assert.ok(effect.limits.includes('Armor pierce 4 is local balance, not an authored value'));
 assert.ok(effect.limits.includes('No sustained sawing, defense degradation, or adaptive damage'));
 const s=await enabled(),payload={name,targetId:'npc_001'},noSkill=clone(s);
 noSkill.sourceSystems.selectedSkills=noSkill.sourceSystems.selectedSkills.filter(skill=>skill!=='Sword Art');
 deny(noSkill,command('ABILITY_EXECUTE',payload),'ABILITY_REQUIREMENT_UNMET');
 const poor=clone(s);poor.actors.pc_001.qi=24;deny(poor,command('ABILITY_EXECUTE',payload),'ABILITY_REQUIREMENT_UNMET');
 const hit=act(s,'ABILITY_EXECUTE',payload,20);
 assert.equal(hit.gate.costs.Qi,25);assert.equal(hit.state.actors.pc_001.qi,s.actors.pc_001.qi-25);
 assert.equal(hit.state.logicalTick,s.logicalTick+1);assert.equal(hit.state.sourceSystems.lastUsed[name],hit.state.logicalTick);
 assert.ok(hit.state.actors.npc_001.hp<s.actors.npc_001.hp);assert.match(hit.summary,/physical HP damage/);
 const unarmored=clone(s);unarmored.actors.npc_001.armorRating=0;const plain=act(unarmored,'ABILITY_EXECUTE',payload,20);
 const armored=clone(s);armored.actors.npc_001.armorRating=4;const pierced=act(armored,'ABILITY_EXECUTE',payload,20);
 assert.equal(unarmored.actors.npc_001.hp-plain.state.actors.npc_001.hp,armored.actors.npc_001.hp-pierced.state.actors.npc_001.hp);
 });

test('AC1-48 Staff Art - Sweeping River is a bounded local staff strike',async()=>{
 const name='Staff Art - Sweeping River',sourceAbility=source.abilities[name],effect=ABILITY_EFFECTS[name];
 assert.equal(sourceAbility.bonus,6);assert.equal(sourceAbility.cooldown,2);
 assert.deepEqual(sourceAbility.requirements,[{type:'skill',amount:5,variable:'Staff Art'},{type:'resource',amount:15,variable:'Qi'}]);
 assert.ok(effect,name);assert.equal(effect.kind,'strike');assert.equal(effect.target,'enemy');
 assert.equal(effect.bonus,6);assert.equal(effect.damageType,'physical');assert.equal(effect.armorPierce,0);
 assert.equal(effect.masterySkill,'Staff Art');
 assert.equal(effect.scope,'One local target: a flowing staff sweep as a physical strike');
 assert.ok(effect.limits.includes('No knockdown or forced movement'));
 assert.ok(effect.limits.includes('No multi-target sweep or area damage'));
 assert.ok(effect.limits.includes('No sustained pressure between strikes'));
 const s=await enabled(),payload={name,targetId:'npc_001'},noSkill=clone(s);
 noSkill.sourceSystems.selectedSkills=noSkill.sourceSystems.selectedSkills.filter(skill=>skill!=='Staff Art');
 deny(noSkill,command('ABILITY_EXECUTE',payload),'ABILITY_REQUIREMENT_UNMET');
 const poor=clone(s);poor.actors.pc_001.qi=14;deny(poor,command('ABILITY_EXECUTE',payload),'ABILITY_REQUIREMENT_UNMET');
 const hit=act(s,'ABILITY_EXECUTE',payload,20);
 assert.equal(hit.gate.costs.Qi,15);assert.equal(hit.state.actors.pc_001.qi,s.actors.pc_001.qi-15);
 assert.equal(hit.state.logicalTick,s.logicalTick+1);assert.equal(hit.state.sourceSystems.lastUsed[name],hit.state.logicalTick);
  assert.ok(hit.state.actors.npc_001.hp<s.actors.npc_001.hp);assert.match(hit.summary,/physical HP damage/);
  });

test('AC1-49 Rune of Warding adapts to a short-lived self ward without surface semantics',async()=>{
 const name='Rune of Warding',sourceAbility=source.abilities[name],effect=ABILITY_EFFECTS[name];
 assert.equal(sourceAbility.bonus,5);assert.equal(sourceAbility.cooldown,2);
 assert.deepEqual(sourceAbility.requirements,[{type:'skill',amount:5,variable:'Rune Carving'},{type:'resource',amount:15,variable:'Qi'}]);
 assert.ok(effect,name);assert.equal(effect.kind,'ward');assert.equal(effect.target,'self');
 assert.equal(effect.amount,5);assert.equal(effect.hits,1);assert.equal(effect.duration,2);
 assert.equal(effect.masterySkill,'Rune Carving');
 assert.equal(effect.scope,'Self only: one incoming hit absorbs up to 5 damage for 2 ticks');
 assert.ok(effect.limits.includes('The ward is not a surface-anchored rune and protects no other actor or object'));
 assert.ok(effect.limits.includes('No Qi-only damage filter; physical hits can consume the ward'));
 assert.ok(effect.limits.includes('Multiple rune layers do not stack'));
 const s=await enabled(),payload={name},noSkill=clone(s);
 noSkill.sourceSystems.selectedSkills=noSkill.sourceSystems.selectedSkills.filter(skill=>skill!=='Rune Carving');
 deny(noSkill,command('ABILITY_EXECUTE',payload),'ABILITY_REQUIREMENT_UNMET');
 const poor=clone(s);poor.actors.pc_001.qi=14;deny(poor,command('ABILITY_EXECUTE',payload),'ABILITY_REQUIREMENT_UNMET');
 const cast=act(s,'ABILITY_EXECUTE',payload),active=abilityEffectsView(cast.state).active.find(row=>row.name===name);
 assert.equal(cast.gate.costs.Qi,15);assert.equal(cast.state.actors.pc_001.qi,s.actors.pc_001.qi-15);
 assert.equal(cast.state.logicalTick,s.logicalTick+1);assert.equal(cast.state.sourceSystems.lastUsed[name],cast.state.logicalTick);
 assert.equal(cast.state.actors.pc_001.hp,s.actors.pc_001.hp);assert.equal(active.kind,'ward');
 assert.equal(active.targetId,'pc_001');assert.equal(active.expiresAt,cast.state.logicalTick+2);
 const attacked=clone(cast.state),mitigation=absorbAbilityDefense(attacked,'pc_001',8,cast.state.logicalTick+1,'physical');
 assert.deepEqual(mitigation,{damage:3,absorbed:5,reduced:0});assert.equal(attacked.abilityEffects.active.ward,undefined);
 });

test('AC1-50 Whip Art - Serpent Coil Bind restrains one target without invented lash damage',async()=>{
 const name='Whip Art - Serpent Coil Bind',sourceAbility=source.abilities[name],effect=ABILITY_EFFECTS[name];
 assert.equal(sourceAbility.bonus,11);assert.equal(sourceAbility.cooldown,5);
 assert.deepEqual(sourceAbility.requirements,[{type:'skill',amount:10,variable:'Whip Art'},{type:'resource',amount:30,variable:'Qi'}]);
 assert.ok(effect,name);assert.equal(effect.kind,'bind');assert.equal(effect.target,'enemy');
 assert.equal(effect.duration,3);assert.equal(effect.qiPerTick,0);assert.equal(effect.masterySkill,'Whip Art');
 assert.equal(effect.scope,'One local target: movement restrained by a coiling whip');
 assert.ok(effect.limits.includes('No lash damage or independently striking projections'));
 assert.ok(effect.limits.includes('No multi-target cage or damage for resisted movement'));
 const s=await enabled(),payload={name,targetId:'npc_001'},noSkill=clone(s);
 noSkill.sourceSystems.selectedSkills=noSkill.sourceSystems.selectedSkills.filter(skill=>skill!=='Whip Art');
 deny(noSkill,command('ABILITY_EXECUTE',payload),'ABILITY_REQUIREMENT_UNMET');
 const poor=clone(s);poor.actors.pc_001.qi=29;deny(poor,command('ABILITY_EXECUTE',payload),'ABILITY_REQUIREMENT_UNMET');
 const cast=act(s,'ABILITY_EXECUTE',payload),active=abilityEffectsView(cast.state).active.find(row=>row.name===name);
 assert.equal(cast.gate.costs.Qi,30);assert.equal(cast.state.actors.pc_001.qi,s.actors.pc_001.qi-30);
 assert.equal(cast.state.logicalTick,s.logicalTick+1);assert.equal(cast.state.sourceSystems.lastUsed[name],cast.state.logicalTick);
 assert.equal(cast.state.actors.npc_001.hp,s.actors.npc_001.hp);assert.equal(active.kind,'bind');
 assert.equal(active.targetId,'npc_001');assert.equal(active.expiresAt,cast.state.logicalTick+3);
 assert.equal(abilityMovementBlocked(cast.state,'npc_001'),true);
 const expired=clone(cast.state);expired.logicalTick=active.expiresAt;advanceAbilityEffects(cast.state,expired);
 assert.equal(abilityMovementBlocked(expired,'npc_001'),false);assertAbilityEffects(expired);
 });

test('AC1-51 Wind Severing Blade briefly seals Qi use without claiming cast interruption',async()=>{
 const name='Wind Severing Blade',sourceAbility=source.abilities[name],effect=ABILITY_EFFECTS[name];
 assert.equal(sourceAbility.bonus,7);assert.equal(sourceAbility.cooldown,3);
 assert.deepEqual(sourceAbility.requirements,[{type:'skill',amount:10,variable:'Sword Art'},{type:'attribute',amount:8,variable:'agility'},{type:'resource',amount:20,variable:'Qi'}]);
 assert.ok(effect,name);assert.equal(effect.kind,'silence');assert.equal(effect.target,'enemy');
 assert.equal(effect.duration,1);assert.equal(effect.blocksRecovery,false);assert.equal(effect.masterySkill,'Sword Art');
 assert.equal(effect.scope,'One local target: Qi-costing techniques sealed for one tick');
 assert.ok(effect.limits.includes('No damage or source bonus 7 is modeled'));
 assert.ok(effect.limits.includes('Cannot interrupt an action already resolving'));
 assert.ok(effect.limits.includes('No charged-technique timing or special targeting'));
 const s=await enabled(),payload={name,targetId:'npc_001'},noSkill=clone(s);
 noSkill.sourceSystems.selectedSkills=noSkill.sourceSystems.selectedSkills.filter(skill=>skill!=='Sword Art');
 deny(noSkill,command('ABILITY_EXECUTE',payload),'ABILITY_REQUIREMENT_UNMET');
 const lowAgility=clone(s);lowAgility.sourceSystems.attributeAllocation.agility=7;
 deny(lowAgility,command('ABILITY_EXECUTE',payload),'ABILITY_REQUIREMENT_UNMET');
 const poor=clone(s);poor.actors.pc_001.qi=19;deny(poor,command('ABILITY_EXECUTE',payload),'ABILITY_REQUIREMENT_UNMET');
 const cast=act(s,'ABILITY_EXECUTE',payload),active=abilityEffectsView(cast.state).active.find(row=>row.name===name);
 assert.equal(cast.gate.costs.Qi,20);assert.equal(cast.state.actors.pc_001.qi,s.actors.pc_001.qi-20);
 assert.equal(cast.state.actors.npc_001.hp,s.actors.npc_001.hp);assert.equal(active.kind,'silence');
 assert.equal(active.expiresAt,cast.state.logicalTick+1);assert.equal(abilityQiBlocked(cast.state,'npc_001'),true);
 assert.equal(abilityQiBlocked(cast.state,'npc_001',true),false);
 const expired=clone(cast.state);expired.logicalTick=active.expiresAt;advanceAbilityEffects(cast.state,expired);
 assert.equal(abilityQiBlocked(expired,'npc_001'),false);assertAbilityEffects(expired);
 });

test('AC1-52 Abyssal Chains of Torment restrains one target without realm-scaled torment',async()=>{
 const name='Abyssal Chains of Torment',sourceAbility=source.abilities[name],effect=ABILITY_EFFECTS[name];
 assert.equal(sourceAbility.bonus,11);assert.equal(sourceAbility.cooldown,10);
 assert.deepEqual(sourceAbility.requirements,[{type:'skill',amount:16,variable:'Shadow Qi Cultivation'},{type:'skill',amount:12,variable:'Soul Cultivation'},{type:'resource',amount:40,variable:'Qi'}]);
 assert.ok(effect,name);assert.equal(effect.kind,'bind');assert.equal(effect.target,'enemy');
 assert.equal(effect.duration,3);assert.equal(effect.qiPerTick,0);
 assert.equal(effect.scope,'One local target: movement restrained by abyssal chains');
 assert.ok(effect.limits.includes('No spiritual agony, HP damage, or realm-scaled suffering'));
 assert.ok(effect.limits.includes('No body-and-soul binding or Qi-based escape mechanic'));
 const s=await enabled(),payload={name,targetId:'npc_001'},noShadow=clone(s);
 noShadow.sourceSystems.selectedSkills=noShadow.sourceSystems.selectedSkills.filter(skill=>skill!=='Shadow Qi Cultivation');
 deny(noShadow,command('ABILITY_EXECUTE',payload),'ABILITY_REQUIREMENT_UNMET');
 const noSoul=clone(s);noSoul.sourceSystems.selectedSkills=noSoul.sourceSystems.selectedSkills.filter(skill=>skill!=='Soul Cultivation');
 deny(noSoul,command('ABILITY_EXECUTE',payload),'ABILITY_REQUIREMENT_UNMET');
 const poor=clone(s);poor.actors.pc_001.qi=39;deny(poor,command('ABILITY_EXECUTE',payload),'ABILITY_REQUIREMENT_UNMET');
 const cast=act(s,'ABILITY_EXECUTE',payload),active=abilityEffectsView(cast.state).active.find(row=>row.name===name);
 assert.equal(cast.gate.costs.Qi,40);assert.equal(cast.state.actors.pc_001.qi,s.actors.pc_001.qi-40);
 assert.equal(cast.state.logicalTick,s.logicalTick+1);assert.equal(cast.state.sourceSystems.lastUsed[name],cast.state.logicalTick);
 assert.equal(cast.state.actors.npc_001.hp,s.actors.npc_001.hp);assert.equal(active.kind,'bind');
 assert.equal(active.targetId,'npc_001');assert.equal(active.expiresAt,cast.state.logicalTick+3);
 assert.equal(abilityMovementBlocked(cast.state,'npc_001'),true);
 const superior=await enabled();superior.actors.npc_001.realmId='Core Formation';
 assert.equal(act(superior,'ABILITY_EXECUTE',payload).state.abilityEffects.active.bind,undefined);
 const expired=clone(cast.state);expired.logicalTick=active.expiresAt;advanceAbilityEffects(cast.state,expired);
 assert.equal(abilityMovementBlocked(expired,'npc_001'),false);assertAbilityEffects(expired);
 });

test('AC1-53 Divine Qi - Wrathful Edict is a bounded single-target Qi impact',async()=>{
 const name='Divine Qi - Wrathful Edict',sourceAbility=source.abilities[name],effect=ABILITY_EFFECTS[name];
 assert.equal(sourceAbility.bonus,34);assert.equal(sourceAbility.cooldown,12);
 assert.deepEqual(sourceAbility.requirements,[{type:'skill',amount:34,variable:'Divine Qi Cultivation'},{type:'attribute',amount:16,variable:'spirit'},{type:'resource',amount:90,variable:'Qi'}]);
 assert.ok(effect,name);assert.equal(effect.kind,'strike');assert.equal(effect.target,'enemy');
 assert.equal(effect.bonus,34);assert.equal(effect.damageType,'qi');assert.equal(effect.armorPierce,0);
 assert.equal(effect.masterySkill,'Divine Qi Cultivation');
 assert.equal(effect.scope,'One local target: a spoken divine-Qi edict strikes with force');
 assert.ok(effect.limits.includes('No sealed-power attention or narrative retaliation is simulated'));
 assert.ok(effect.limits.includes('No area effect or automatic hit'));
 const s=await enabled(),payload={name,targetId:'npc_001'},noSkill=clone(s);
 noSkill.sourceSystems.selectedSkills=noSkill.sourceSystems.selectedSkills.filter(skill=>skill!=='Divine Qi Cultivation');
 deny(noSkill,command('ABILITY_EXECUTE',payload),'ABILITY_REQUIREMENT_UNMET');
 const lowSpirit=clone(s);lowSpirit.sourceSystems.attributeAllocation.spirit=15;
 deny(lowSpirit,command('ABILITY_EXECUTE',payload),'ABILITY_REQUIREMENT_UNMET');
 const poor=clone(s);poor.actors.pc_001.qi=89;deny(poor,command('ABILITY_EXECUTE',payload),'ABILITY_REQUIREMENT_UNMET');
 const hit=act(s,'ABILITY_EXECUTE',payload,20);
 assert.equal(hit.gate.costs.Qi,90);assert.equal(hit.state.actors.pc_001.qi,s.actors.pc_001.qi-90);
 assert.equal(hit.state.logicalTick,s.logicalTick+1);assert.equal(hit.state.sourceSystems.lastUsed[name],hit.state.logicalTick);
 assert.ok(hit.state.actors.npc_001.hp<s.actors.npc_001.hp);assert.match(hit.summary,/qi HP damage/);
 });

test('AC1-54 Blood Qi Regeneration restores capped self HP without ongoing or anatomical effects',async()=>{
 const name='Blood Qi Regeneration',sourceAbility=source.abilities[name],effect=ABILITY_EFFECTS[name];
 assert.equal(sourceAbility.bonus,9);assert.equal(sourceAbility.cooldown,8);
 assert.deepEqual(sourceAbility.requirements,[{type:'skill',amount:14,variable:'Blood Qi Cultivation'},{type:'skill',amount:10,variable:'Medical Art'},{type:'resource',amount:35,variable:'Qi'}]);
 assert.ok(effect,name);assert.equal(effect.kind,'restore');assert.equal(effect.target,'self');
 assert.equal(effect.amount,9);assert.equal(effect.meridian,0);
 assert.equal(effect.scope,'Self: immediately restores up to 9 HP');
 assert.ok(effect.limits.includes('9 HP is a local cap derived from source bonus; source gives no healing amount'));
 assert.ok(effect.limits.includes('No regeneration over time, tendon reconstruction, or blood-loss reversal'));
 assert.ok(effect.limits.includes('No vulnerability to blood-attuned attacks is simulated'));
 const s=await enabled(),noBlood=clone(s);
 noBlood.sourceSystems.selectedSkills=noBlood.sourceSystems.selectedSkills.filter(skill=>skill!=='Blood Qi Cultivation');
 deny(noBlood,command('ABILITY_EXECUTE',{name}),'ABILITY_REQUIREMENT_UNMET');
 const noMedicine=clone(s);noMedicine.sourceSystems.selectedSkills=noMedicine.sourceSystems.selectedSkills.filter(skill=>skill!=='Medical Art');
 deny(noMedicine,command('ABILITY_EXECUTE',{name}),'ABILITY_REQUIREMENT_UNMET');
 const poor=clone(s);poor.actors.pc_001.qi=34;deny(poor,command('ABILITY_EXECUTE',{name}),'ABILITY_REQUIREMENT_UNMET');
 s.actors.pc_001.hp=50;
 const cast=act(s,'ABILITY_EXECUTE',{name});
 assert.equal(cast.gate.costs.Qi,35);assert.equal(cast.state.actors.pc_001.hp,59);
 assert.equal(cast.state.actors.pc_001.qi,s.actors.pc_001.qi-35);
 assert.equal(cast.state.logicalTick,s.logicalTick+1);assert.equal(cast.state.sourceSystems.lastUsed[name],cast.state.logicalTick);
 const capped=await enabled();capped.actors.pc_001.hp=capped.actors.pc_001.maxHp-5;
 assert.equal(act(capped,'ABILITY_EXECUTE',{name}).state.actors.pc_001.hp,capped.actors.pc_001.maxHp);
 const full=await enabled();full.actors.pc_001.hp=full.actors.pc_001.maxHp;
 deny(full,command('ABILITY_EXECUTE',{name}),'ABILITY_RESTORE_AT_CAP');
 });

test('AC1-55 Meridian Restoration Art restores meridians only and rejects an ineffective cast',async()=>{
 const name='Meridian Restoration Art',sourceAbility=source.abilities[name],effect=ABILITY_EFFECTS[name];
 assert.equal(sourceAbility.bonus,11);assert.equal(sourceAbility.cooldown,10);
 assert.deepEqual(sourceAbility.requirements,[{type:'skill',amount:18,variable:'Alchemy'},{type:'attribute',amount:14,variable:'comprehension'},{type:'resource',amount:50,variable:'Qi'}]);
 assert.ok(effect,name);assert.equal(effect.kind,'restore');assert.equal(effect.target,'living');
 assert.equal(effect.amount,0);assert.equal(effect.meridian,11);
 assert.equal(effect.scope,'One living local patient: restores up to 11 meridian');
 assert.ok(effect.limits.includes('11 meridian is a local cap derived from source bonus'));
 assert.ok(effect.limits.includes('No HP restoration, reverse deviation, or treatment of ongoing inflammation'));
 const s=await enabled(),payload={name,targetId:'npc_001'},noAlchemy=clone(s);
 noAlchemy.sourceSystems.selectedSkills=noAlchemy.sourceSystems.selectedSkills.filter(skill=>skill!=='Alchemy');
 deny(noAlchemy,command('ABILITY_EXECUTE',payload),'ABILITY_REQUIREMENT_UNMET');
 const lowComprehension=clone(s);lowComprehension.sourceSystems.attributeAllocation.comprehension=13;
 deny(lowComprehension,command('ABILITY_EXECUTE',payload),'ABILITY_REQUIREMENT_UNMET');
 const poor=clone(s);poor.actors.pc_001.qi=49;deny(poor,command('ABILITY_EXECUTE',payload),'ABILITY_REQUIREMENT_UNMET');
 s.actors.npc_001.hp=s.actors.npc_001.maxHp;s.actors.npc_001.meridianIntegrity=60;
 const cast=act(s,'ABILITY_EXECUTE',payload);
 assert.equal(cast.gate.costs.Qi,50);assert.equal(cast.state.actors.npc_001.hp,s.actors.npc_001.hp);
 assert.equal(cast.state.actors.npc_001.meridianIntegrity,71);assert.equal(cast.state.actors.pc_001.qi,s.actors.pc_001.qi-50);
 assert.equal(cast.state.logicalTick,s.logicalTick+1);assert.equal(cast.state.sourceSystems.lastUsed[name],cast.state.logicalTick);
 const capped=await enabled();capped.actors.npc_001.hp=capped.actors.npc_001.maxHp-10;capped.actors.npc_001.meridianIntegrity=95;
 assert.equal(act(capped,'ABILITY_EXECUTE',payload).state.actors.npc_001.meridianIntegrity,100);
 const noMeridianNeed=await enabled();noMeridianNeed.actors.npc_001.hp=noMeridianNeed.actors.npc_001.maxHp-10;
 noMeridianNeed.actors.npc_001.meridianIntegrity=100;
 deny(noMeridianNeed,command('ABILITY_EXECUTE',payload),'ABILITY_RESTORE_AT_CAP');
 });

test('AC1-56 Iron Forearm Block is a brief one-hit self ward without damage-type filtering',async()=>{
 const name='Iron Forearm Block',sourceAbility=source.abilities[name],effect=ABILITY_EFFECTS[name];
 assert.equal(sourceAbility.bonus,9);assert.equal(sourceAbility.cooldown,3);
 assert.deepEqual(sourceAbility.requirements,[{type:'skill',amount:22,variable:'Body Tempering'},{type:'attribute',amount:13,variable:'body'},{type:'resource',amount:20,variable:'Qi'}]);
 assert.ok(effect,name);assert.equal(effect.kind,'ward');assert.equal(effect.target,'self');
 assert.equal(effect.duration,1);assert.equal(effect.amount,9);assert.equal(effect.hits,1);
 assert.equal(effect.scope,'Self only: forearm block absorbs up to 9 damage from one hit for 1 tick');
 assert.ok(effect.limits.includes('9 absorption and 1-tick duration are local choices derived from source bonus and next-hit resolution'));
 assert.ok(effect.limits.includes('No attack-type filter; a Qi hit can consume the ward'));
 assert.ok(effect.limits.includes('No limb injury or counterattack is modeled'));
 const s=await enabled(),noSkill=clone(s);
 noSkill.sourceSystems.selectedSkills=noSkill.sourceSystems.selectedSkills.filter(skill=>skill!=='Body Tempering');
 deny(noSkill,command('ABILITY_EXECUTE',{name}),'ABILITY_REQUIREMENT_UNMET');
 const lowBody=clone(s);lowBody.sourceSystems.attributeAllocation.body=12;
 deny(lowBody,command('ABILITY_EXECUTE',{name}),'ABILITY_REQUIREMENT_UNMET');
 const poor=clone(s);poor.actors.pc_001.qi=19;deny(poor,command('ABILITY_EXECUTE',{name}),'ABILITY_REQUIREMENT_UNMET');
 const cast=act(s,'ABILITY_EXECUTE',{name}),active=abilityEffectsView(cast.state).active.find(row=>row.name===name);
 assert.equal(cast.gate.costs.Qi,20);assert.equal(cast.state.actors.pc_001.qi,s.actors.pc_001.qi-20);
 assert.equal(cast.state.logicalTick,s.logicalTick+1);assert.equal(cast.state.sourceSystems.lastUsed[name],cast.state.logicalTick);
 assert.equal(active.kind,'ward');assert.equal(active.targetId,'pc_001');assert.equal(active.expiresAt,cast.state.logicalTick+1);
 const impact=clone(cast.state),mitigation=absorbAbilityDefense(impact,'pc_001',15,cast.state.logicalTick+1,'physical');
 assert.deepEqual(mitigation,{damage:6,absorbed:9,reduced:0});assert.equal(impact.abilityEffects.active.ward,undefined);
 assert.equal(cast.state.actors.pc_001.hp,s.actors.pc_001.hp);assertAbilityEffects(impact);
 });

test('AC1-57 Iron Silk Weave reduces repeated incoming damage without projectile semantics',async()=>{
 const name='Iron Silk Weave',sourceAbility=source.abilities[name],effect=ABILITY_EFFECTS[name];
 assert.equal(sourceAbility.bonus,7);assert.equal(sourceAbility.cooldown,3);
 assert.deepEqual(sourceAbility.requirements,[{type:'skill',amount:10,variable:'Qi Circulation'},{type:'skill',amount:8,variable:'Sword Art'},{type:'resource',amount:20,variable:'Qi'}]);
 assert.ok(effect,name);assert.equal(effect.kind,'resistance');assert.equal(effect.target,'self');
 assert.equal(effect.duration,3);assert.equal(effect.amount,7);assert.equal(effect.masterySkill,'Sword Art');
 assert.equal(effect.scope,'Self only: reduces each incoming hit by up to 7 for 3 ticks');
 assert.ok(effect.limits.includes('7 reduction is a local cap based on source bonus; 3-tick duration is local'));
 assert.ok(effect.limits.includes('No projectile deflection or cutting-damage filter; all hit damage types are reduced'));
 const s=await enabled(),noQiSkill=clone(s);
 noQiSkill.sourceSystems.selectedSkills=noQiSkill.sourceSystems.selectedSkills.filter(skill=>skill!=='Qi Circulation');
 deny(noQiSkill,command('ABILITY_EXECUTE',{name}),'ABILITY_REQUIREMENT_UNMET');
 const noSword=clone(s);noSword.sourceSystems.selectedSkills=noSword.sourceSystems.selectedSkills.filter(skill=>skill!=='Sword Art');
 deny(noSword,command('ABILITY_EXECUTE',{name}),'ABILITY_REQUIREMENT_UNMET');
 const poor=clone(s);poor.actors.pc_001.qi=19;deny(poor,command('ABILITY_EXECUTE',{name}),'ABILITY_REQUIREMENT_UNMET');
 const cast=act(s,'ABILITY_EXECUTE',{name}),active=abilityEffectsView(cast.state).active.find(row=>row.name===name);
 assert.equal(cast.gate.costs.Qi,20);assert.equal(cast.state.actors.pc_001.qi,s.actors.pc_001.qi-20);
 assert.equal(cast.state.logicalTick,s.logicalTick+1);assert.equal(cast.state.sourceSystems.lastUsed[name],cast.state.logicalTick);
 assert.equal(active.kind,'resistance');assert.equal(active.targetId,'pc_001');assert.equal(active.expiresAt,cast.state.logicalTick+3);
 const first=clone(cast.state),second=clone(cast.state);
 assert.deepEqual(absorbAbilityDefense(first,'pc_001',10,cast.state.logicalTick+1,'physical'),{damage:3,absorbed:0,reduced:7});
 assert.deepEqual(absorbAbilityDefense(second,'pc_001',10,cast.state.logicalTick+2,'qi'),{damage:3,absorbed:0,reduced:7});
 assert.equal(first.abilityEffects.active.resistance.expiresAt,active.expiresAt);
 assert.equal(second.abilityEffects.active.resistance.expiresAt,active.expiresAt);
 });

test('AC1-58 Wudang Flowing Silk Guard mitigates one exchange without force-redirection semantics',async()=>{
 const name='Wudang Flowing Silk Guard',sourceAbility=source.abilities[name],effect=ABILITY_EFFECTS[name];
 assert.equal(sourceAbility.bonus,12);assert.equal(sourceAbility.cooldown,2);
 assert.deepEqual(sourceAbility.requirements,[{type:'skill',amount:10,variable:'Water Qi Cultivation'},{type:'resource',amount:20,variable:'Qi'}]);
 assert.ok(effect,name);assert.equal(effect.kind,'resistance');assert.equal(effect.target,'self');
 assert.equal(effect.duration,1);assert.equal(effect.amount,12);assert.equal(effect.masterySkill,'Water Qi Cultivation');
 assert.equal(effect.scope,'Self only: reduces each incoming hit by up to 12 for 1 tick');
 assert.ok(effect.limits.includes('12 reduction cap is local and based on source bonus; 1-tick duration is local'));
 assert.ok(effect.limits.includes('No force redirection or attack-type filtering; all hit damage types are reduced'));
 const s=await enabled(),noSkill=clone(s);
 noSkill.sourceSystems.selectedSkills=noSkill.sourceSystems.selectedSkills.filter(skill=>skill!=='Water Qi Cultivation');
 deny(noSkill,command('ABILITY_EXECUTE',{name}),'ABILITY_REQUIREMENT_UNMET');
 const poor=clone(s);poor.actors.pc_001.qi=19;deny(poor,command('ABILITY_EXECUTE',{name}),'ABILITY_REQUIREMENT_UNMET');
 const cast=act(s,'ABILITY_EXECUTE',{name}),active=abilityEffectsView(cast.state).active.find(row=>row.name===name);
 assert.equal(cast.gate.costs.Qi,20);assert.equal(cast.state.actors.pc_001.qi,s.actors.pc_001.qi-20);
 assert.equal(cast.state.logicalTick,s.logicalTick+1);assert.equal(cast.state.sourceSystems.lastUsed[name],cast.state.logicalTick);
 assert.equal(active.kind,'resistance');assert.equal(active.targetId,'pc_001');assert.equal(active.expiresAt,cast.state.logicalTick+1);
 const impact=clone(cast.state);
 assert.deepEqual(absorbAbilityDefense(impact,'pc_001',20,cast.state.logicalTick,'physical'),{damage:8,absorbed:0,reduced:12});
 assert.deepEqual(absorbAbilityDefense(impact,'pc_001',20,cast.state.logicalTick+2,'qi'),{damage:20,absorbed:0,reduced:0});
 });

test('AC1-59 Demonic Soul Shield absorbs one hit without reflection or soul-state semantics',async()=>{
 const name='Demonic Soul Shield',sourceAbility=source.abilities[name],effect=ABILITY_EFFECTS[name];
 assert.equal(sourceAbility.bonus,10);assert.equal(sourceAbility.cooldown,8);
 assert.deepEqual(sourceAbility.requirements,[{type:'skill',amount:16,variable:'Soul Cultivation'},{type:'resource',amount:2,variable:'Willpower'},{type:'resource',amount:35,variable:'Qi'},{type:'skill',amount:3,variable:'Corrupted Qi Cultivation'}]);
 assert.ok(effect,name);assert.equal(effect.kind,'ward');assert.equal(effect.target,'self');
 assert.equal(effect.duration,2);assert.equal(effect.amount,10);assert.equal(effect.hits,1);assert.equal(effect.masterySkill,'Soul Cultivation');
 assert.equal(effect.scope,'Self only: one incoming hit absorbs up to 10 damage for 2 ticks');
 assert.ok(effect.limits.includes('10 absorption and 2-tick duration are local choices based on source bonus and ward expiry'));
 assert.ok(effect.limits.includes('No spiritual-damage filter or reflection; any hit type can consume the ward'));
 assert.ok(effect.limits.includes('Heart-demon scaling and corruption side effects are not modeled'));
 const s=await enabled();s.rpgProgression={willpower:20,earnedTraits:{}};
 const noSoul=clone(s);
 noSoul.sourceSystems.selectedSkills=noSoul.sourceSystems.selectedSkills.filter(skill=>skill!=='Soul Cultivation');
 deny(noSoul,command('ABILITY_EXECUTE',{name}),'ABILITY_REQUIREMENT_UNMET');
 const noCorruption=clone(s);noCorruption.sourceSystems.selectedSkills=noCorruption.sourceSystems.selectedSkills.filter(skill=>skill!=='Corrupted Qi Cultivation');
 deny(noCorruption,command('ABILITY_EXECUTE',{name}),'ABILITY_REQUIREMENT_UNMET');
 const poor=clone(s);poor.actors.pc_001.qi=34;deny(poor,command('ABILITY_EXECUTE',{name}),'ABILITY_REQUIREMENT_UNMET');
 const lowWill=clone(s);lowWill.rpgProgression.willpower=1;deny(lowWill,command('ABILITY_EXECUTE',{name}),'ABILITY_REQUIREMENT_UNMET');
 const cast=act(s,'ABILITY_EXECUTE',{name}),active=abilityEffectsView(cast.state).active.find(row=>row.name===name);
 assert.equal(cast.gate.costs.Qi,35);assert.equal(cast.gate.costs.Willpower,2);
 assert.equal(cast.state.actors.pc_001.qi,s.actors.pc_001.qi-35);
 assert.equal(cast.state.logicalTick,s.logicalTick+1);assert.equal(cast.state.sourceSystems.lastUsed[name],cast.state.logicalTick);
 assert.equal(active.kind,'ward');assert.equal(active.targetId,'pc_001');assert.equal(active.expiresAt,cast.state.logicalTick+2);
 assert.equal(cast.state.abilityEffects.active.ward.hitsRemaining,1);
 const impact=clone(cast.state);
 assert.deepEqual(absorbAbilityDefense(impact,'pc_001',16,cast.state.logicalTick+1,'physical'),{damage:6,absorbed:10,reduced:0});
 assert.equal(impact.abilityEffects.active.ward,undefined);
 });

test('AC1-60 Corrupted Healing Light restores one living target without Qi refill or corruption semantics',async()=>{
 const name='Corrupted Healing Light',sourceAbility=source.abilities[name],effect=ABILITY_EFFECTS[name];
 assert.equal(sourceAbility.bonus,8);assert.equal(sourceAbility.cooldown,6);
 assert.deepEqual(sourceAbility.requirements,[{type:'skill',amount:14,variable:'Blood Qi Cultivation'},{type:'skill',amount:10,variable:'Medical Art'},{type:'resource',amount:30,variable:'Qi'}]);
 assert.ok(effect,name);assert.equal(effect.kind,'restore');assert.equal(effect.target,'living');
 assert.equal(effect.amount,8);assert.equal(effect.meridian,0);
 assert.equal(effect.scope,'One living local target: restores up to 8 HP');
 assert.ok(effect.limits.includes('8 HP is a local cap derived from source bonus; source gives no healing amount'));
 assert.ok(effect.limits.includes('No Qi restoration or demonic corruption is modeled'));
 assert.ok(effect.limits.includes('No faction/ally distinction; any valid living local target is eligible'));
 const s=await enabled(),payload={name,targetId:'npc_001'},noBlood=clone(s);
 noBlood.sourceSystems.selectedSkills=noBlood.sourceSystems.selectedSkills.filter(skill=>skill!=='Blood Qi Cultivation');
 deny(noBlood,command('ABILITY_EXECUTE',payload),'ABILITY_REQUIREMENT_UNMET');
 const noMedicine=clone(s);noMedicine.sourceSystems.selectedSkills=noMedicine.sourceSystems.selectedSkills.filter(skill=>skill!=='Medical Art');
 deny(noMedicine,command('ABILITY_EXECUTE',payload),'ABILITY_REQUIREMENT_UNMET');
 const poor=clone(s);poor.actors.pc_001.qi=29;deny(poor,command('ABILITY_EXECUTE',payload),'ABILITY_REQUIREMENT_UNMET');
 s.actors.npc_001.hp=20;
 const cast=act(s,'ABILITY_EXECUTE',payload);
 assert.equal(cast.gate.costs.Qi,30);assert.equal(cast.state.actors.pc_001.qi,s.actors.pc_001.qi-30);
 assert.equal(cast.state.actors.npc_001.hp,28);assert.equal(cast.state.actors.npc_001.meridianIntegrity,s.actors.npc_001.meridianIntegrity);
 assert.equal(cast.state.logicalTick,s.logicalTick+1);assert.equal(cast.state.sourceSystems.lastUsed[name],cast.state.logicalTick);
 const capped=await enabled();capped.actors.npc_001.hp=capped.actors.npc_001.maxHp-4;
 assert.equal(act(capped,'ABILITY_EXECUTE',payload).state.actors.npc_001.hp,capped.actors.npc_001.maxHp);
 });

test('AC1-61 Demonic Body Hardening reduces physical and Qi damage without corruption semantics',async()=>{
 const name='Demonic Body Hardening',sourceAbility=source.abilities[name],effect=ABILITY_EFFECTS[name];
 assert.equal(sourceAbility.bonus,10);assert.equal(sourceAbility.cooldown,6);
 assert.deepEqual(sourceAbility.requirements,[{type:'skill',amount:15,variable:'Fist Technique'},{type:'resource',amount:35,variable:'Qi'},{type:'skill',amount:2,variable:'Corrupted Qi Cultivation'}]);
 assert.ok(effect,name);assert.equal(effect.kind,'resistance');assert.equal(effect.target,'self');
 assert.equal(effect.duration,3);assert.equal(effect.amount,10);assert.equal(effect.masterySkill,'Fist Technique');
 assert.equal(effect.scope,'Self only: reduces each incoming hit by up to 10 for 3 ticks');
 assert.ok(effect.limits.includes('10 reduction cap is local and based on source bonus; 3-tick duration is local'));
 assert.ok(effect.limits.includes('No damage-type filtering; all hit damage types are reduced'));
 assert.ok(effect.limits.includes('Demonic meridian corruption and increased purification difficulty are not modeled'));
 const s=await enabled(),noFist=clone(s);
 noFist.sourceSystems.selectedSkills=noFist.sourceSystems.selectedSkills.filter(skill=>skill!=='Fist Technique');
 deny(noFist,command('ABILITY_EXECUTE',{name}),'ABILITY_REQUIREMENT_UNMET');
 const noCorruption=clone(s);noCorruption.sourceSystems.selectedSkills=noCorruption.sourceSystems.selectedSkills.filter(skill=>skill!=='Corrupted Qi Cultivation');
 deny(noCorruption,command('ABILITY_EXECUTE',{name}),'ABILITY_REQUIREMENT_UNMET');
 const poor=clone(s);poor.actors.pc_001.qi=34;deny(poor,command('ABILITY_EXECUTE',{name}),'ABILITY_REQUIREMENT_UNMET');
 const cast=act(s,'ABILITY_EXECUTE',{name}),active=abilityEffectsView(cast.state).active.find(row=>row.name===name);
 assert.equal(cast.gate.costs.Qi,35);assert.equal(cast.state.actors.pc_001.qi,s.actors.pc_001.qi-35);
 assert.equal(cast.state.logicalTick,s.logicalTick+1);assert.equal(cast.state.sourceSystems.lastUsed[name],cast.state.logicalTick);
 assert.equal(active.kind,'resistance');assert.equal(active.targetId,'pc_001');assert.equal(active.expiresAt,cast.state.logicalTick+3);
 const physical=clone(cast.state),qi=clone(cast.state),expired=clone(cast.state);
 assert.deepEqual(absorbAbilityDefense(physical,'pc_001',15,cast.state.logicalTick+1,'physical'),{damage:5,absorbed:0,reduced:10});
 assert.deepEqual(absorbAbilityDefense(qi,'pc_001',15,cast.state.logicalTick+2,'qi'),{damage:5,absorbed:0,reduced:10});
 assert.deepEqual(absorbAbilityDefense(expired,'pc_001',15,cast.state.logicalTick+4,'qi'),{damage:15,absorbed:0,reduced:0});
 });

test('AC1-62 Phoenix Rebirth Flames restores capped self HP without ongoing regeneration',async()=>{
 const name='Phoenix Rebirth Flames',sourceAbility=source.abilities[name],effect=ABILITY_EFFECTS[name];
 assert.equal(sourceAbility.bonus,14);assert.equal(sourceAbility.cooldown,15);
 assert.deepEqual(sourceAbility.requirements,[{type:'skill',amount:22,variable:'Qi Circulation'},{type:'attribute',amount:16,variable:'spirit'},{type:'resource',amount:60,variable:'Qi'}]);
 assert.ok(effect,name);assert.equal(effect.kind,'restore');assert.equal(effect.target,'self');
 assert.equal(effect.amount,14);assert.equal(effect.meridian,0);
 assert.equal(effect.scope,'Self: immediately restores up to 14 HP');
 assert.ok(effect.limits.includes('14 HP is a local cap derived from source bonus; source gives no healing amount'));
 assert.ok(effect.limits.includes('No ongoing regeneration or stronger-flesh durability is modeled'));
 const s=await enabled(),noQiSkill=clone(s);
 noQiSkill.sourceSystems.selectedSkills=noQiSkill.sourceSystems.selectedSkills.filter(skill=>skill!=='Qi Circulation');
 deny(noQiSkill,command('ABILITY_EXECUTE',{name}),'ABILITY_REQUIREMENT_UNMET');
 const lowSpirit=clone(s);lowSpirit.sourceSystems.attributeAllocation.spirit=15;
 deny(lowSpirit,command('ABILITY_EXECUTE',{name}),'ABILITY_REQUIREMENT_UNMET');
 const poor=clone(s);poor.actors.pc_001.qi=59;deny(poor,command('ABILITY_EXECUTE',{name}),'ABILITY_REQUIREMENT_UNMET');
 s.actors.pc_001.hp=20;
 const cast=act(s,'ABILITY_EXECUTE',{name});
 assert.equal(cast.gate.costs.Qi,60);assert.equal(cast.state.actors.pc_001.qi,s.actors.pc_001.qi-60);
 assert.equal(cast.state.actors.pc_001.hp,34);assert.equal(cast.state.actors.pc_001.meridianIntegrity,s.actors.pc_001.meridianIntegrity);
 assert.equal(cast.state.logicalTick,s.logicalTick+1);assert.equal(cast.state.sourceSystems.lastUsed[name],cast.state.logicalTick);
 const capped=await enabled();capped.actors.pc_001.hp=capped.actors.pc_001.maxHp-5;
 assert.equal(act(capped,'ABILITY_EXECUTE',{name}).state.actors.pc_001.hp,capped.actors.pc_001.maxHp);
 const full=await enabled();full.actors.pc_001.hp=full.actors.pc_001.maxHp;
 deny(full,command('ABILITY_EXECUTE',{name}),'ABILITY_RESTORE_AT_CAP');
 });

test('AC1-63 Demonic Regeneration restores capped self HP without taint-state semantics',async()=>{
 const name='Demonic Regeneration',sourceAbility=source.abilities[name],effect=ABILITY_EFFECTS[name];
 assert.equal(sourceAbility.bonus,9);assert.equal(sourceAbility.cooldown,8);
 assert.deepEqual(sourceAbility.requirements,[{type:'skill',amount:14,variable:'Blood Qi Cultivation'},{type:'skill',amount:10,variable:'Qi Circulation'},{type:'resource',amount:35,variable:'Qi'}]);
 assert.ok(effect,name);assert.equal(effect.kind,'restore');assert.equal(effect.target,'self');
 assert.equal(effect.amount,9);assert.equal(effect.meridian,0);
 assert.equal(effect.scope,'Self: immediately restores up to 9 HP');
 assert.ok(effect.limits.includes('9 HP is a local cap derived from source bonus; source gives no healing amount'));
 assert.ok(effect.limits.includes('No continuing regeneration, tissue change, or demonic taint is modeled'));
 const s=await enabled(),noBlood=clone(s);
 noBlood.sourceSystems.selectedSkills=noBlood.sourceSystems.selectedSkills.filter(skill=>skill!=='Blood Qi Cultivation');
 deny(noBlood,command('ABILITY_EXECUTE',{name}),'ABILITY_REQUIREMENT_UNMET');
 const noQiSkill=clone(s);noQiSkill.sourceSystems.selectedSkills=noQiSkill.sourceSystems.selectedSkills.filter(skill=>skill!=='Qi Circulation');
 deny(noQiSkill,command('ABILITY_EXECUTE',{name}),'ABILITY_REQUIREMENT_UNMET');
 const poor=clone(s);poor.actors.pc_001.qi=34;deny(poor,command('ABILITY_EXECUTE',{name}),'ABILITY_REQUIREMENT_UNMET');
 s.actors.pc_001.hp=20;
 const cast=act(s,'ABILITY_EXECUTE',{name});
 assert.equal(cast.gate.costs.Qi,35);assert.equal(cast.state.actors.pc_001.qi,s.actors.pc_001.qi-35);
 assert.equal(cast.state.actors.pc_001.hp,29);assert.equal(cast.state.actors.pc_001.meridianIntegrity,s.actors.pc_001.meridianIntegrity);
 assert.equal(cast.state.logicalTick,s.logicalTick+1);assert.equal(cast.state.sourceSystems.lastUsed[name],cast.state.logicalTick);
 const capped=await enabled();capped.actors.pc_001.hp=capped.actors.pc_001.maxHp-4;
 assert.equal(act(capped,'ABILITY_EXECUTE',{name}).state.actors.pc_001.hp,capped.actors.pc_001.maxHp);
 const full=await enabled();full.actors.pc_001.hp=full.actors.pc_001.maxHp;
 deny(full,command('ABILITY_EXECUTE',{name}),'ABILITY_RESTORE_AT_CAP');
 });

test('AC1-64 Staff Art - Spinning Wind Defense mitigates one exchange without redirection semantics',async()=>{
 const name='Staff Art - Spinning Wind Defense',sourceAbility=source.abilities[name],effect=ABILITY_EFFECTS[name];
 assert.equal(sourceAbility.bonus,7);assert.equal(sourceAbility.cooldown,3);
 assert.deepEqual(sourceAbility.requirements,[{type:'skill',amount:8,variable:'Staff Art'},{type:'resource',amount:20,variable:'Qi'}]);
 assert.ok(effect,name);assert.equal(effect.kind,'resistance');assert.equal(effect.target,'self');
 assert.equal(effect.duration,1);assert.equal(effect.amount,7);assert.equal(effect.masterySkill,'Staff Art');
 assert.equal(effect.scope,'Self only: reduces each incoming hit by up to 7 for 1 tick');
 assert.ok(effect.limits.includes('7 reduction cap is local and based on source bonus; 1-tick duration is local'));
 assert.ok(effect.limits.includes('No force redirection or projectile deflection; all hit damage types receive the same reduction'));
 assert.ok(effect.limits.includes('No rhythm-break or concentration interruption mechanic is modeled'));
 const s=await enabled(),noStaff=clone(s);
 noStaff.sourceSystems.selectedSkills=noStaff.sourceSystems.selectedSkills.filter(skill=>skill!=='Staff Art');
 deny(noStaff,command('ABILITY_EXECUTE',{name}),'ABILITY_REQUIREMENT_UNMET');
 const poor=clone(s);poor.actors.pc_001.qi=19;deny(poor,command('ABILITY_EXECUTE',{name}),'ABILITY_REQUIREMENT_UNMET');
 const cast=act(s,'ABILITY_EXECUTE',{name}),active=abilityEffectsView(cast.state).active.find(row=>row.name===name);
 assert.equal(cast.gate.costs.Qi,20);assert.equal(cast.state.actors.pc_001.qi,s.actors.pc_001.qi-20);
 assert.equal(cast.state.logicalTick,s.logicalTick+1);assert.equal(cast.state.sourceSystems.lastUsed[name],cast.state.logicalTick);
 assert.equal(active.kind,'resistance');assert.equal(active.targetId,'pc_001');assert.equal(active.expiresAt,cast.state.logicalTick+1);
 const impact=clone(cast.state);
 assert.deepEqual(absorbAbilityDefense(impact,'pc_001',12,cast.state.logicalTick+1,'physical'),{damage:5,absorbed:0,reduced:7});
 assert.deepEqual(absorbAbilityDefense(impact,'pc_001',12,cast.state.logicalTick+2,'qi'),{damage:12,absorbed:0,reduced:0});
 });

test('AC1-65 Century Root Meditation restores capped self HP without overnight or hunger semantics',async()=>{
 const name='Century Root Meditation',sourceAbility=source.abilities[name],effect=ABILITY_EFFECTS[name];
 assert.equal(sourceAbility.bonus,22);assert.equal(sourceAbility.cooldown,8);
 assert.deepEqual(sourceAbility.requirements,[{type:'skill',amount:73,variable:'Body Tempering'},{type:'attribute',amount:24,variable:'endurance'},{type:'resource',amount:62,variable:'Qi'}]);
 assert.ok(effect,name);assert.equal(effect.kind,'restore');assert.equal(effect.target,'self');
 assert.equal(effect.amount,22);assert.equal(effect.meridian,0);
 assert.equal(effect.scope,'Self: immediately restores up to 22 HP');
 assert.ok(effect.limits.includes('22 HP is a local cap derived from source bonus; source gives no healing amount'));
 assert.ok(effect.limits.includes('No overnight delay, appetite cost, or anatomical repair is modeled'));
 const s=await enabled(),noBody=clone(s);
 noBody.sourceSystems.selectedSkills=noBody.sourceSystems.selectedSkills.filter(skill=>skill!=='Body Tempering');
 deny(noBody,command('ABILITY_EXECUTE',{name}),'ABILITY_REQUIREMENT_UNMET');
 const lowEndurance=clone(s);lowEndurance.sourceSystems.attributeAllocation.endurance=23;
 deny(lowEndurance,command('ABILITY_EXECUTE',{name}),'ABILITY_REQUIREMENT_UNMET');
 const poor=clone(s);poor.actors.pc_001.qi=61;deny(poor,command('ABILITY_EXECUTE',{name}),'ABILITY_REQUIREMENT_UNMET');
 s.actors.pc_001.hp=20;
 const cast=act(s,'ABILITY_EXECUTE',{name});
 assert.equal(cast.gate.costs.Qi,62);assert.equal(cast.state.actors.pc_001.qi,s.actors.pc_001.qi-62);
 assert.equal(cast.state.actors.pc_001.hp,42);assert.equal(cast.state.actors.pc_001.meridianIntegrity,s.actors.pc_001.meridianIntegrity);
 assert.equal(cast.state.logicalTick,s.logicalTick+1);assert.equal(cast.state.sourceSystems.lastUsed[name],cast.state.logicalTick);
 const capped=await enabled();capped.actors.pc_001.hp=capped.actors.pc_001.maxHp-4;
 assert.equal(act(capped,'ABILITY_EXECUTE',{name}).state.actors.pc_001.hp,capped.actors.pc_001.maxHp);
 const full=await enabled();full.actors.pc_001.hp=full.actors.pc_001.maxHp;
 deny(full,command('ABILITY_EXECUTE',{name}),'ABILITY_RESTORE_AT_CAP');
 });

test('AC1-66 Regeneration Mastery restores capped self HP without poison or tissue semantics',async()=>{
 const name='Regeneration Mastery',sourceAbility=source.abilities[name],effect=ABILITY_EFFECTS[name];
 assert.equal(sourceAbility.bonus,12);assert.equal(sourceAbility.cooldown,8);
 assert.deepEqual(sourceAbility.requirements,[{type:'skill',amount:18,variable:'Medical Art'},{type:'attribute',amount:14,variable:'spirit'},{type:'resource',amount:45,variable:'Qi'}]);
 assert.ok(effect,name);assert.equal(effect.kind,'restore');assert.equal(effect.target,'self');
 assert.equal(effect.amount,12);assert.equal(effect.meridian,0);
 assert.equal(effect.scope,'Self: immediately restores up to 12 HP');
 assert.ok(effect.limits.includes('12 HP is a local cap derived from source bonus; source gives no healing amount'));
 assert.ok(effect.limits.includes('No poison recovery, tissue regrowth, or damage-proportional Qi cost is modeled'));
 const s=await enabled(),noMedicine=clone(s);
 noMedicine.sourceSystems.selectedSkills=noMedicine.sourceSystems.selectedSkills.filter(skill=>skill!=='Medical Art');
 deny(noMedicine,command('ABILITY_EXECUTE',{name}),'ABILITY_REQUIREMENT_UNMET');
 const lowSpirit=clone(s);lowSpirit.sourceSystems.attributeAllocation.spirit=13;
 deny(lowSpirit,command('ABILITY_EXECUTE',{name}),'ABILITY_REQUIREMENT_UNMET');
 const poor=clone(s);poor.actors.pc_001.qi=44;deny(poor,command('ABILITY_EXECUTE',{name}),'ABILITY_REQUIREMENT_UNMET');
 s.actors.pc_001.hp=20;
 const cast=act(s,'ABILITY_EXECUTE',{name});
 assert.equal(cast.gate.costs.Qi,45);assert.equal(cast.state.actors.pc_001.qi,s.actors.pc_001.qi-45);
 assert.equal(cast.state.actors.pc_001.hp,32);assert.equal(cast.state.actors.pc_001.meridianIntegrity,s.actors.pc_001.meridianIntegrity);
 assert.equal(cast.state.logicalTick,s.logicalTick+1);assert.equal(cast.state.sourceSystems.lastUsed[name],cast.state.logicalTick);
 const capped=await enabled();capped.actors.pc_001.hp=capped.actors.pc_001.maxHp-5;
 assert.equal(act(capped,'ABILITY_EXECUTE',{name}).state.actors.pc_001.hp,capped.actors.pc_001.maxHp);
 const full=await enabled();full.actors.pc_001.hp=full.actors.pc_001.maxHp;
 deny(full,command('ABILITY_EXECUTE',{name}),'ABILITY_RESTORE_AT_CAP');
 });

test('AC1-67 Sword Art - Golden Lotus Guard reduces incoming damage without dome semantics',async()=>{
 const name='Sword Art - Golden Lotus Guard',sourceAbility=source.abilities[name],effect=ABILITY_EFFECTS[name];
 assert.equal(sourceAbility.bonus,12);assert.equal(sourceAbility.cooldown,6);
 assert.deepEqual(sourceAbility.requirements,[{type:'skill',amount:14,variable:'Sword Art'},{type:'resource',amount:35,variable:'Qi'}]);
 assert.ok(effect,name);assert.equal(effect.kind,'resistance');assert.equal(effect.target,'self');
 assert.equal(effect.duration,1);assert.equal(effect.amount,12);assert.equal(effect.masterySkill,'Sword Art');
 assert.equal(effect.scope,'Self only: reduces each incoming hit by up to 12 for 1 tick');
 assert.ok(effect.limits.includes('12 reduction cap is local and based on source bonus; 1-tick duration is local'));
 assert.ok(effect.limits.includes('No dome, reflection, or energy-scattering mechanic is modeled'));
 assert.ok(effect.limits.includes('No ongoing Qi upkeep beyond the source cast cost is modeled'));
 const s=await enabled(),noSword=clone(s);
 noSword.sourceSystems.selectedSkills=noSword.sourceSystems.selectedSkills.filter(skill=>skill!=='Sword Art');
 deny(noSword,command('ABILITY_EXECUTE',{name}),'ABILITY_REQUIREMENT_UNMET');
 const poor=clone(s);poor.actors.pc_001.qi=34;deny(poor,command('ABILITY_EXECUTE',{name}),'ABILITY_REQUIREMENT_UNMET');
 const cast=act(s,'ABILITY_EXECUTE',{name}),active=abilityEffectsView(cast.state).active.find(row=>row.name===name);
 assert.equal(cast.gate.costs.Qi,35);assert.equal(cast.state.actors.pc_001.qi,s.actors.pc_001.qi-35);
 assert.equal(cast.state.logicalTick,s.logicalTick+1);assert.equal(cast.state.sourceSystems.lastUsed[name],cast.state.logicalTick);
 assert.equal(active.kind,'resistance');assert.equal(active.targetId,'pc_001');assert.equal(active.expiresAt,cast.state.logicalTick+1);
 const impact=clone(cast.state);
 assert.deepEqual(absorbAbilityDefense(impact,'pc_001',20,cast.state.logicalTick+1,'physical'),{damage:8,absorbed:0,reduced:12});
 assert.deepEqual(absorbAbilityDefense(impact,'pc_001',20,cast.state.logicalTick+2,'qi'),{damage:20,absorbed:0,reduced:0});
 });

test('AC1-68 Plum Blossom Fourth Form Winter Endurance grants brief self resistance without parry or morale semantics',async()=>{
 const name='Plum Blossom Fourth Form Winter Endurance',sourceAbility=source.abilities[name],effect=ABILITY_EFFECTS[name];
 assert.equal(sourceAbility.bonus,14);assert.equal(sourceAbility.cooldown,2);
 assert.deepEqual(sourceAbility.requirements,[{type:'skill',amount:14,variable:'Sword Art'},{type:'resource',amount:30,variable:'Qi'}]);
 assert.ok(effect,name);assert.equal(effect.kind,'resistance');assert.equal(effect.target,'self');
 assert.equal(effect.duration,2);assert.equal(effect.amount,14);assert.equal(effect.masterySkill,'Sword Art');
 assert.equal(effect.scope,'Self only: reduces each incoming hit by up to 14 for 2 ticks');
 assert.ok(effect.limits.includes('14 reduction cap is local and based on source bonus; 2-tick duration is local'));
 assert.ok(effect.limits.includes('No attack deflection, parry counter, or siege-morale effect is modeled'));
 const s=await enabled(),noSword=clone(s);
 noSword.sourceSystems.selectedSkills=noSword.sourceSystems.selectedSkills.filter(skill=>skill!=='Sword Art');
 deny(noSword,command('ABILITY_EXECUTE',{name}),'ABILITY_REQUIREMENT_UNMET');
 const poor=clone(s);poor.actors.pc_001.qi=29;deny(poor,command('ABILITY_EXECUTE',{name}),'ABILITY_REQUIREMENT_UNMET');
 const cast=act(s,'ABILITY_EXECUTE',{name}),active=abilityEffectsView(cast.state).active.find(row=>row.name===name);
 assert.equal(cast.gate.costs.Qi,30);assert.equal(cast.state.actors.pc_001.qi,s.actors.pc_001.qi-30);
 assert.equal(cast.state.logicalTick,s.logicalTick+1);assert.equal(cast.state.sourceSystems.lastUsed[name],cast.state.logicalTick);
 assert.equal(active.kind,'resistance');assert.equal(active.targetId,'pc_001');assert.equal(active.expiresAt,cast.state.logicalTick+2);
 const impact=clone(cast.state);
 assert.deepEqual(absorbAbilityDefense(impact,'pc_001',20,cast.state.logicalTick+1,'physical'),{damage:6,absorbed:0,reduced:14});
 assert.deepEqual(absorbAbilityDefense(impact,'pc_001',20,cast.state.logicalTick+2,'qi'),{damage:6,absorbed:0,reduced:14});
 assert.deepEqual(absorbAbilityDefense(impact,'pc_001',20,cast.state.logicalTick+3,'qi'),{damage:20,absorbed:0,reduced:0});
 });

test('AC1-69 Ironwood Guard grants a one-hit self ward without puppet entity semantics',async()=>{
 const name='Ironwood Guard',sourceAbility=source.abilities[name],effect=ABILITY_EFFECTS[name];
 assert.equal(sourceAbility.bonus,3);assert.equal(sourceAbility.cooldown,3);
 assert.deepEqual(sourceAbility.requirements,[{type:'skill',amount:3,variable:'Puppet Craft'},{type:'resource',amount:1,variable:'Qi'}]);
 assert.ok(effect,name);assert.equal(effect.kind,'ward');assert.equal(effect.target,'self');
 assert.equal(effect.duration,1);assert.equal(effect.amount,3);assert.equal(effect.hits,1);
 assert.equal(effect.scope,'Self only: one incoming hit absorbs up to 3 damage for 1 tick');
 assert.ok(effect.limits.includes('3 absorption and 1-tick duration are local choices based on source bonus and next-hit resolution'));
 assert.ok(effect.limits.includes('No puppet entity, interception movement, or higher-skill blade parry is modeled'));
 const s=await enabled(),noPuppetCraft=clone(s);
 noPuppetCraft.sourceSystems.selectedSkills=noPuppetCraft.sourceSystems.selectedSkills.filter(skill=>skill!=='Puppet Craft');
 deny(noPuppetCraft,command('ABILITY_EXECUTE',{name}),'ABILITY_REQUIREMENT_UNMET');
 const poor=clone(s);poor.actors.pc_001.qi=0;deny(poor,command('ABILITY_EXECUTE',{name}),'ABILITY_REQUIREMENT_UNMET');
 const cast=act(s,'ABILITY_EXECUTE',{name}),active=abilityEffectsView(cast.state).active.find(row=>row.name===name);
 assert.equal(cast.gate.costs.Qi,1);assert.equal(cast.state.actors.pc_001.qi,s.actors.pc_001.qi-1);
 assert.equal(cast.state.logicalTick,s.logicalTick+1);assert.equal(cast.state.sourceSystems.lastUsed[name],cast.state.logicalTick);
 assert.equal(active.kind,'ward');assert.equal(active.targetId,'pc_001');assert.equal(active.hitsRemaining,1);
 assert.equal(active.expiresAt,cast.state.logicalTick+1);
 const impact=clone(cast.state);
 assert.deepEqual(absorbAbilityDefense(impact,'pc_001',10,cast.state.logicalTick+1,'physical'),{damage:7,absorbed:3,reduced:0});
 assert.deepEqual(absorbAbilityDefense(impact,'pc_001',10,cast.state.logicalTick+1,'qi'),{damage:10,absorbed:0,reduced:0});
 });

test('AC1-70 Dao Guardian Avatar grants a bounded self ward without avatar counterattacks',async()=>{
 const name='Dao Guardian Avatar',sourceAbility=source.abilities[name],effect=ABILITY_EFFECTS[name];
 assert.equal(sourceAbility.bonus,13);assert.equal(sourceAbility.cooldown,15);
 assert.deepEqual(sourceAbility.requirements,[{type:'skill',amount:22,variable:'Qi Circulation'},{type:'skill',amount:14,variable:'Soul Cultivation'},{type:'resource',amount:55,variable:'Qi'}]);
 assert.ok(effect,name);assert.equal(effect.kind,'ward');assert.equal(effect.target,'self');
 assert.equal(effect.duration,2);assert.equal(effect.amount,13);assert.equal(effect.hits,1);
 assert.equal(effect.scope,'Self only: one incoming hit absorbs up to 13 damage for 2 ticks');
 assert.ok(effect.limits.includes('13 absorption and 2-tick duration are local choices based on source bonus and ward expiry'));
 assert.ok(effect.limits.includes('No guardian avatar, autonomous action, or counterattack is modeled'));
 const s=await enabled(),noSoul=clone(s);
 noSoul.sourceSystems.selectedSkills=noSoul.sourceSystems.selectedSkills.filter(skill=>skill!=='Soul Cultivation');
 deny(noSoul,command('ABILITY_EXECUTE',{name}),'ABILITY_REQUIREMENT_UNMET');
 const noCirculation=clone(s);
 noCirculation.sourceSystems.selectedSkills=noCirculation.sourceSystems.selectedSkills.filter(skill=>skill!=='Qi Circulation');
 deny(noCirculation,command('ABILITY_EXECUTE',{name}),'ABILITY_REQUIREMENT_UNMET');
 const poor=clone(s);poor.actors.pc_001.qi=54;deny(poor,command('ABILITY_EXECUTE',{name}),'ABILITY_REQUIREMENT_UNMET');
 const cast=act(s,'ABILITY_EXECUTE',{name}),active=abilityEffectsView(cast.state).active.find(row=>row.name===name);
 assert.equal(cast.gate.costs.Qi,55);assert.equal(cast.state.actors.pc_001.qi,s.actors.pc_001.qi-55);
 assert.equal(cast.state.logicalTick,s.logicalTick+1);assert.equal(cast.state.sourceSystems.lastUsed[name],cast.state.logicalTick);
 assert.equal(active.kind,'ward');assert.equal(active.targetId,'pc_001');assert.equal(active.hitsRemaining,1);
 assert.equal(active.expiresAt,cast.state.logicalTick+2);
 const impact=clone(cast.state);
 assert.deepEqual(absorbAbilityDefense(impact,'pc_001',20,cast.state.logicalTick+1,'physical'),{damage:7,absorbed:13,reduced:0});
 assert.deepEqual(absorbAbilityDefense(impact,'pc_001',20,cast.state.logicalTick+2,'qi'),{damage:20,absorbed:0,reduced:0});
 });

test('AC1-71 Emergency Qi Pill Synthesis restores bounded HP without Qi-pill or Qi-refill semantics',async()=>{
 const name='Emergency Qi Pill Synthesis',sourceAbility=source.abilities[name],effect=ABILITY_EFFECTS[name];
 assert.equal(sourceAbility.bonus,7);assert.equal(sourceAbility.cooldown,8);
 assert.deepEqual(sourceAbility.requirements,[{type:'skill',amount:10,variable:'Alchemy'},{type:'skill',amount:12,variable:'Qi Circulation'},{type:'resource',amount:30,variable:'Qi'}]);
 assert.ok(effect,name);assert.equal(effect.kind,'restore');assert.equal(effect.target,'self');
 assert.equal(effect.amount,7);assert.equal(effect.meridian,0);
 assert.equal(effect.scope,'Self: immediately restores up to 7 HP');
 assert.ok(effect.limits.includes('7 HP is a local cap derived from source bonus; source gives no healing amount'));
 assert.ok(effect.limits.includes('No pill item is created and no Qi is restored'));
 const s=await enabled(),noAlchemy=clone(s);
 noAlchemy.sourceSystems.selectedSkills=noAlchemy.sourceSystems.selectedSkills.filter(skill=>skill!=='Alchemy');
 deny(noAlchemy,command('ABILITY_EXECUTE',{name}),'ABILITY_REQUIREMENT_UNMET');
 const noCirculation=clone(s);
 noCirculation.sourceSystems.selectedSkills=noCirculation.sourceSystems.selectedSkills.filter(skill=>skill!=='Qi Circulation');
 deny(noCirculation,command('ABILITY_EXECUTE',{name}),'ABILITY_REQUIREMENT_UNMET');
 const poor=clone(s);poor.actors.pc_001.qi=29;deny(poor,command('ABILITY_EXECUTE',{name}),'ABILITY_REQUIREMENT_UNMET');
 s.actors.pc_001.hp=20;
 const cast=act(s,'ABILITY_EXECUTE',{name});
 assert.equal(cast.gate.costs.Qi,30);assert.equal(cast.state.actors.pc_001.qi,s.actors.pc_001.qi-30);
 assert.equal(cast.state.actors.pc_001.hp,27);assert.equal(cast.state.actors.pc_001.meridianIntegrity,s.actors.pc_001.meridianIntegrity);
 assert.equal(cast.state.logicalTick,s.logicalTick+1);assert.equal(cast.state.sourceSystems.lastUsed[name],cast.state.logicalTick);
 const capped=await enabled();capped.actors.pc_001.hp=capped.actors.pc_001.maxHp-4;
 assert.equal(act(capped,'ABILITY_EXECUTE',{name}).state.actors.pc_001.hp,capped.actors.pc_001.maxHp);
 const full=await enabled();full.actors.pc_001.hp=full.actors.pc_001.maxHp;
 deny(full,command('ABILITY_EXECUTE',{name}),'ABILITY_RESTORE_AT_CAP');
 });

test('AC1-72 Healing Harmony restores one living target without aura or ally semantics',async()=>{
 const name='Healing Harmony',sourceAbility=source.abilities[name],effect=ABILITY_EFFECTS[name];
 assert.equal(sourceAbility.bonus,7);assert.equal(sourceAbility.cooldown,4);
 assert.deepEqual(sourceAbility.requirements,[{type:'skill',amount:8,variable:'Music Art'},{type:'attribute',amount:10,variable:'spirit'},{type:'resource',amount:20,variable:'Qi'}]);
 assert.ok(effect,name);assert.equal(effect.kind,'restore');assert.equal(effect.target,'living');
 assert.equal(effect.amount,7);assert.equal(effect.meridian,7);
 assert.equal(effect.scope,'One living local patient: restores up to 7 HP and 7 meridian');
 assert.ok(effect.limits.includes('7 HP and 7 meridian are local caps based on source bonus; source gives no recovery amounts'));
 assert.ok(effect.limits.includes('No sustained aura, nearby group healing, or heart-demon symptom relief is modeled'));
 assert.ok(effect.limits.includes('No faction/ally distinction; any valid living local target is eligible'));
 const payload={name,targetId:'npc_001'},s=await enabled(),noMusic=clone(s);
 noMusic.sourceSystems.selectedSkills=noMusic.sourceSystems.selectedSkills.filter(skill=>skill!=='Music Art');
 deny(noMusic,command('ABILITY_EXECUTE',payload),'ABILITY_REQUIREMENT_UNMET');
 const lowSpirit=clone(s);lowSpirit.sourceSystems.attributeAllocation.spirit=9;
 deny(lowSpirit,command('ABILITY_EXECUTE',payload),'ABILITY_REQUIREMENT_UNMET');
 const poor=clone(s);poor.actors.pc_001.qi=19;deny(poor,command('ABILITY_EXECUTE',payload),'ABILITY_REQUIREMENT_UNMET');
 s.actors.npc_001.hp=20;s.actors.npc_001.meridianIntegrity=40;
 const cast=act(s,'ABILITY_EXECUTE',payload);
 assert.equal(cast.gate.costs.Qi,20);assert.equal(cast.state.actors.pc_001.qi,s.actors.pc_001.qi-20);
 assert.equal(cast.state.actors.npc_001.hp,27);assert.equal(cast.state.actors.npc_001.meridianIntegrity,47);
 assert.equal(cast.state.logicalTick,s.logicalTick+1);assert.equal(cast.state.sourceSystems.lastUsed[name],cast.state.logicalTick);
 const capped=await enabled();capped.actors.npc_001.hp=capped.actors.npc_001.maxHp-3;capped.actors.npc_001.meridianIntegrity=98;
 const cappedCast=act(capped,'ABILITY_EXECUTE',payload);
 assert.equal(cappedCast.state.actors.npc_001.hp,capped.actors.npc_001.maxHp);
 assert.equal(cappedCast.state.actors.npc_001.meridianIntegrity,100);
 const full=await enabled();full.actors.npc_001.hp=full.actors.npc_001.maxHp;full.actors.npc_001.meridianIntegrity=100;
 deny(full,command('ABILITY_EXECUTE',payload),'ABILITY_RESTORE_AT_CAP');
 });

test('AC1-73 Qi Pulse Heal restores bounded HP and Qi to one living target without ally semantics',async()=>{
 const name='Qi Pulse Heal',sourceAbility=source.abilities[name],effect=ABILITY_EFFECTS[name];
 assert.equal(sourceAbility.bonus,5);assert.equal(sourceAbility.cooldown,3);
 assert.deepEqual(sourceAbility.requirements,[{type:'skill',amount:8,variable:'Medical Art'},{type:'skill',amount:6,variable:'Qi Circulation'},{type:'resource',amount:20,variable:'Qi'}]);
 assert.ok(effect,name);assert.equal(effect.kind,'restore');assert.equal(effect.target,'living');
  assert.equal(effect.amount,5);assert.equal(effect.meridian,0);assert.equal(effect.qi,5);
  assert.equal(effect.scope,'One living local target: restores up to 5 HP and 5 Qi');
  assert.ok(effect.limits.includes('5 HP and 5 Qi are local caps derived from source bonus; source gives no recovery amounts'));
 assert.ok(effect.limits.includes('Qi recovery is blocked by an active effect that seals the target’s Qi recovery'));
 assert.ok(effect.limits.includes('No faction/ally distinction; any valid living local target is eligible'));
  const payload={name,targetId:'npc_001'},s=await enabled(ABILITY_EFFECTS_POLICY_V2),noMedicine=clone(s);
 noMedicine.sourceSystems.selectedSkills=noMedicine.sourceSystems.selectedSkills.filter(skill=>skill!=='Medical Art');
 deny(noMedicine,command('ABILITY_EXECUTE',payload),'ABILITY_REQUIREMENT_UNMET');
 const noCirculation=clone(s);
 noCirculation.sourceSystems.selectedSkills=noCirculation.sourceSystems.selectedSkills.filter(skill=>skill!=='Qi Circulation');
 deny(noCirculation,command('ABILITY_EXECUTE',payload),'ABILITY_REQUIREMENT_UNMET');
 const poor=clone(s);poor.actors.pc_001.qi=19;deny(poor,command('ABILITY_EXECUTE',payload),'ABILITY_REQUIREMENT_UNMET');
  s.actors.npc_001.hp=21;s.actors.npc_001.qi=40;const targetQi=s.actors.npc_001.qi;
 const cast=act(s,'ABILITY_EXECUTE',payload);
 assert.equal(cast.gate.costs.Qi,20);assert.equal(cast.state.actors.pc_001.qi,s.actors.pc_001.qi-20);
  assert.equal(cast.state.actors.npc_001.hp,26);assert.equal(cast.state.actors.npc_001.qi,targetQi+5);
 assert.equal(cast.state.logicalTick,s.logicalTick+1);assert.equal(cast.state.sourceSystems.lastUsed[name],cast.state.logicalTick);
  const capped=await enabled(ABILITY_EFFECTS_POLICY_V2);capped.actors.npc_001.hp=capped.actors.npc_001.maxHp-3;
  assert.equal(act(capped,'ABILITY_EXECUTE',payload).state.actors.npc_001.hp,capped.actors.npc_001.maxHp);
  const qiCapped=await enabled(ABILITY_EFFECTS_POLICY_V2);qiCapped.actors.npc_001.hp=qiCapped.actors.npc_001.maxHp;qiCapped.actors.npc_001.qi=qiCapped.actors.npc_001.maxQi-2;
  const qiCappedCast=act(qiCapped,'ABILITY_EXECUTE',payload);
  assert.equal(qiCappedCast.state.actors.npc_001.hp,qiCapped.actors.npc_001.maxHp);
  assert.equal(qiCappedCast.state.actors.npc_001.qi,qiCapped.actors.npc_001.maxQi,'Qi-only recovery respects target maximum');
  const full=await enabled(ABILITY_EFFECTS_POLICY_V2);full.actors.npc_001.hp=full.actors.npc_001.maxHp;
 deny(full,command('ABILITY_EXECUTE',payload),'ABILITY_RESTORE_AT_CAP');
 });

test('AC1-74 Qi Absorption Ward grants a one-hit self ward without Qi-type or conversion semantics',async()=>{
 const name='Qi Absorption Ward',sourceAbility=source.abilities[name],effect=ABILITY_EFFECTS[name];
 assert.equal(sourceAbility.bonus,7);assert.equal(sourceAbility.cooldown,7);
 assert.deepEqual(sourceAbility.requirements,[{type:'skill',amount:16,variable:'Qi Circulation'},{type:'resource',amount:25,variable:'Qi'}]);
 assert.ok(effect,name);assert.equal(effect.kind,'ward');assert.equal(effect.target,'self');
 assert.equal(effect.duration,1);assert.equal(effect.amount,7);assert.equal(effect.hits,1);
 assert.equal(effect.scope,'Self only: one incoming hit absorbs up to 7 damage for 1 tick');
 assert.ok(effect.limits.includes('7 absorption and 1-tick duration are local choices based on source bonus and ward resolution'));
 assert.ok(effect.limits.includes('No Qi-only filter or Qi conversion is modeled; any hit can consume the ward'));
 assert.ok(effect.limits.includes('No meridian overload or strain is modeled'));
 const s=await enabled(),noCirculation=clone(s);
 noCirculation.sourceSystems.selectedSkills=noCirculation.sourceSystems.selectedSkills.filter(skill=>skill!=='Qi Circulation');
 deny(noCirculation,command('ABILITY_EXECUTE',{name}),'ABILITY_REQUIREMENT_UNMET');
 const poor=clone(s);poor.actors.pc_001.qi=24;deny(poor,command('ABILITY_EXECUTE',{name}),'ABILITY_REQUIREMENT_UNMET');
 const cast=act(s,'ABILITY_EXECUTE',{name}),active=abilityEffectsView(cast.state).active.find(row=>row.name===name);
 assert.equal(cast.gate.costs.Qi,25);assert.equal(cast.state.actors.pc_001.qi,s.actors.pc_001.qi-25);
 assert.equal(cast.state.logicalTick,s.logicalTick+1);assert.equal(cast.state.sourceSystems.lastUsed[name],cast.state.logicalTick);
 assert.equal(active.kind,'ward');assert.equal(active.targetId,'pc_001');assert.equal(active.hitsRemaining,1);
 assert.equal(active.expiresAt,cast.state.logicalTick+1);
 const qiImpact=clone(cast.state);
 assert.deepEqual(absorbAbilityDefense(qiImpact,'pc_001',11,cast.state.logicalTick+1,'qi'),{damage:4,absorbed:7,reduced:0});
 assert.equal(qiImpact.actors.pc_001.qi,cast.state.actors.pc_001.qi);
 const physicalCast=act(await enabled(),'ABILITY_EXECUTE',{name}),physicalImpact=clone(physicalCast.state);
 assert.deepEqual(absorbAbilityDefense(physicalImpact,'pc_001',11,physicalCast.state.logicalTick+1,'physical'),{damage:4,absorbed:7,reduced:0});
 });

test('AC1-75 Qi Transfer to Companion retains v1 HP-only behavior for replay',async()=>{
 const name='Qi Transfer to Companion',sourceAbility=source.abilities[name],s=await enabled(ABILITY_EFFECTS_POLICY),effect=abilityEffectOptions(s).find(row=>row.name===name).effect;
 assert.equal(sourceAbility.bonus,6);assert.equal(sourceAbility.cooldown,3);
 assert.deepEqual(sourceAbility.requirements,[{type:'skill',amount:10,variable:'Beast Taming'},{type:'attribute',amount:8,variable:'spirit'},{type:'resource',amount:30,variable:'Qi'}]);
 assert.ok(effect,name);assert.equal(effect.kind,'restore');assert.equal(effect.target,'living');
 assert.equal(effect.amount,6);assert.equal(effect.meridian,0);
 assert.equal(effect.scope,'One living local target: restores up to 6 HP');
 assert.ok(effect.limits.includes('6 HP is a local cap derived from source bonus; source gives no healing amount'));
 assert.ok(effect.limits.includes('No target Qi transfer or bonded-companion validation is modeled'));
 assert.ok(effect.limits.includes('Any living local target is eligible; no beast/faction distinction is enforced'));
 const payload={name,targetId:'npc_001'},noTaming=clone(s);
 noTaming.sourceSystems.selectedSkills=noTaming.sourceSystems.selectedSkills.filter(skill=>skill!=='Beast Taming');
 deny(noTaming,command('ABILITY_EXECUTE',payload),'ABILITY_REQUIREMENT_UNMET');
 const lowSpirit=clone(s);lowSpirit.sourceSystems.attributeAllocation.spirit=7;
 deny(lowSpirit,command('ABILITY_EXECUTE',payload),'ABILITY_REQUIREMENT_UNMET');
 const poor=clone(s);poor.actors.pc_001.qi=29;deny(poor,command('ABILITY_EXECUTE',payload),'ABILITY_REQUIREMENT_UNMET');
 s.actors.npc_001.hp=20;const casterQi=s.actors.pc_001.qi,targetQi=s.actors.npc_001.qi;
 const cast=act(s,'ABILITY_EXECUTE',payload);
 assert.equal(cast.gate.costs.Qi,30);assert.equal(cast.state.actors.pc_001.qi,casterQi-30);
 assert.equal(cast.state.actors.npc_001.hp,26);assert.equal(cast.state.actors.npc_001.qi,targetQi);
 assert.equal(cast.state.logicalTick,s.logicalTick+1);assert.equal(cast.state.sourceSystems.lastUsed[name],cast.state.logicalTick);
 const capped=await enabled();capped.actors.npc_001.hp=capped.actors.npc_001.maxHp-2;
 assert.equal(act(capped,'ABILITY_EXECUTE',payload).state.actors.npc_001.hp,capped.actors.npc_001.maxHp);
 const full=await enabled();full.actors.npc_001.hp=full.actors.npc_001.maxHp;
  deny(full,command('ABILITY_EXECUTE',payload),'ABILITY_RESTORE_AT_CAP');
 });

test('AC1-112 Qi Transfer to Companion v3 targets only the actual bonded party beast and restores bounded HP/Qi',async()=>{
 const name='Qi Transfer to Companion',policy=ABILITY_EFFECTS_POLICY_V3;
 for(const oldPolicy of [ABILITY_EFFECTS_POLICY,ABILITY_EFFECTS_POLICY_V2]){
  const old=await enabled(oldPolicy),effect=abilityEffectOptions(old).find(row=>row.name===name).effect;
  assert.equal(effect.target,'living',`${oldPolicy} replay retains its prior target policy`);
  assert.equal(effect.qi,undefined,`${oldPolicy} replay does not add Qi restoration`);
  old.actors.npc_001.hp-=8;old.actors.npc_001.qi=500;
  const oldCast=act(old,'ABILITY_EXECUTE',{name,targetId:'npc_001'});
  assert.equal(oldCast.state.actors.npc_001.hp,old.actors.npc_001.hp+6);
  assert.equal(oldCast.state.actors.npc_001.qi,500,`${oldPolicy} replay remains HP-only`);
 }
 const s=await enabled(policy),effect=ABILITY_EFFECTS[name];
 assert.equal(s.abilityEffects.policy,policy);
 assert.equal(effect.target,'bonded-companion');assert.equal(effect.amount,6);assert.equal(effect.qi,6);
 assert.match(effect.scope,/bonded.*companion.*6 HP and 6 Qi/i);
 assert.ok(effect.limits.some(limit=>/local caps derived from source bonus 6/.test(limit)));
 assert.ok(effect.limits.some(limit=>/actual voluntary Beast Hall bond.*living persistent-party member/i));
 const directUpgrade=act(await enabled(ABILITY_EFFECTS_POLICY),'ABILITY_EFFECTS_UPGRADE',{policy}).state;
 assert.equal(directUpgrade.abilityEffects.policy,policy);

 deny(s,command('ABILITY_EXECUTE',{name,targetId:'npc_001'}),'ABILITY_BONDED_COMPANION_REQUIRED');
 const bonded=clone(s),companionId='encnpc_c_test-beast';
 bonded.actors[companionId]={...clone(bonded.actors.npc_001),displayName:'Bonded Test Beast',hp:994,qi:998};
 bonded.eventProgression={records:[{eventId:'nq_beasthall_wander',phase:'completed',terminal:{reason:'bonded',npcId:companionId}}]};
 bonded.npcCombat={bindings:{[companionId]:{kind:'custom'}},roster:{members:{[companionId]:{joinedRevision:1,joinedTick:bonded.logicalTick}},profiles:{}},
  tactics:{memory:{[companionId]:{hostile:0}}},social:{apologies:{[companionId]:{count:0}}}};
 const option=abilityEffectOptions(bonded).find(row=>row.name===name);
 assert.deepEqual(option.targetIds,[companionId]);assert.equal(option.ready,true);
 deny(bonded,command('ABILITY_EXECUTE',{name,targetId:'npc_001'}),'ABILITY_BONDED_COMPANION_REQUIRED');
  const cast=act(bonded,'ABILITY_EXECUTE',{name,targetId:companionId});
 assert.equal(cast.gate.costs.Qi,30);assert.equal(cast.state.actors.pc_001.qi,bonded.actors.pc_001.qi-30);
 assert.equal(cast.state.actors[companionId].hp,1000);assert.equal(cast.state.actors[companionId].qi,1000);

  const dismissed=clone(bonded);delete dismissed.npcCombat.roster.members[companionId];
  deny(dismissed,command('ABILITY_EXECUTE',{name,targetId:companionId}),'ABILITY_BONDED_COMPANION_REQUIRED');
  const dead=clone(bonded);dead.actors[companionId].alive=false;
  deny(dead,command('ABILITY_EXECUTE',{name,targetId:companionId}),'ABILITY_BONDED_COMPANION_REQUIRED');
 const remote=clone(bonded);remote.actors[companionId].areaId='another-area';
 deny(remote,command('ABILITY_EXECUTE',{name,targetId:companionId}),'OUT_OF_RANGE');

 const sealed=act(bonded,'ABILITY_EXECUTE',{name:'Sealing Formation Bind',targetId:companionId}).state;
 sealed.actors[companionId].hp-=8;sealed.actors[companionId].qi=900;
  const sealedCast=act(sealed,'ABILITY_EXECUTE',{name,targetId:companionId});
  assert.equal(sealedCast.state.actors[companionId].hp,sealed.actors[companionId].hp+6);
  assert.equal(sealedCast.state.actors[companionId].qi,900,'a recovery seal blocks only the companion Qi component');
});

test('AC1-113 Beast Bond Shared Vitality v4 only channels bounded Vitality to the bonded party companion',async()=>{
 const name='Beast Bond Shared Vitality',policy=ABILITY_EFFECTS_POLICY_V4;
 for(const oldPolicy of [ABILITY_EFFECTS_POLICY,ABILITY_EFFECTS_POLICY_V2,ABILITY_EFFECTS_POLICY_V3]){
  const old=await enabled(oldPolicy),effect=abilityEffectOptions(old).find(row=>row.name===name).effect;
  assert.equal(effect.target,'living',`${oldPolicy} replay retains its prior local-recipient behavior`);
  old.actors.npc_001.hp-=20;
  const casterHp=old.actors.pc_001.hp,cast=act(old,'ABILITY_EXECUTE',{name,targetId:'npc_001'});
  assert.equal(cast.state.actors.pc_001.hp,casterHp-30);
  assert.equal(cast.state.actors.npc_001.hp,old.actors.npc_001.hp+12);
 }
 const s=await enabled(policy),effect=ABILITY_EFFECTS[name],companionId='encnpc_c_shared-vitality-test';
 assert.equal(s.abilityEffects.policy,policy);
 assert.equal(effect.target,'bonded-companion');assert.equal(effect.amount,12);assert.equal(effect.qi,undefined);
 assert.match(effect.scope,/bonded companion.*12 HP/i);
 assert.ok(effect.limits.some(limit=>/one-way tamer-to-companion/i.test(limit)));
 deny(s,command('ABILITY_EXECUTE',{name,targetId:'npc_001'}),'ABILITY_BONDED_COMPANION_REQUIRED');

 const bonded=clone(s);
 bonded.actors[companionId]={...clone(bonded.actors.npc_001),displayName:'Shared Vitality Beast',hp:988,qi:750};
 bonded.eventProgression={records:[{eventId:'nq_beasthall_wander',phase:'completed',terminal:{reason:'bonded',npcId:companionId}}]};
 bonded.npcCombat={bindings:{[companionId]:{kind:'custom'}},roster:{members:{[companionId]:{joinedRevision:1,joinedTick:bonded.logicalTick}},profiles:{}},
  tactics:{memory:{[companionId]:{hostile:0}}},social:{apologies:{[companionId]:{count:0}}}};
 const option=abilityEffectOptions(bonded).find(row=>row.name===name);
 assert.deepEqual(option.targetIds,[companionId]);assert.equal(option.ready,true);
 const casterHp=bonded.actors.pc_001.hp,cast=act(bonded,'ABILITY_EXECUTE',{name,targetId:companionId});
 assert.equal(cast.gate.costs.Vitality,30);assert.equal(cast.state.actors.pc_001.hp,casterHp-30);
 assert.equal(cast.state.actors[companionId].hp,1000,'restore is capped by companion maximum HP');
 assert.equal(cast.state.actors[companionId].qi,750,'this bounded Vitality route does not restore Qi');

 const dismissed=clone(bonded);delete dismissed.npcCombat.roster.members[companionId];
 deny(dismissed,command('ABILITY_EXECUTE',{name,targetId:companionId}),'ABILITY_BONDED_COMPANION_REQUIRED');
 const dead=clone(bonded);dead.actors[companionId].alive=false;
 deny(dead,command('ABILITY_EXECUTE',{name,targetId:companionId}),'ABILITY_BONDED_COMPANION_REQUIRED');
 const remote=clone(bonded);remote.actors[companionId].areaId='another-area';
 deny(remote,command('ABILITY_EXECUTE',{name,targetId:companionId}),'OUT_OF_RANGE');
});

test('AC1-114 Beast Bond Strike v5 requires its living bonded companion to be co-present',async()=>{
 const name='Beast Bond Strike',policy=ABILITY_EFFECTS_POLICY_V5;
 for(const oldPolicy of [ABILITY_EFFECTS_POLICY,ABILITY_EFFECTS_POLICY_V2,ABILITY_EFFECTS_POLICY_V3,ABILITY_EFFECTS_POLICY_V4]){
  const old=await enabled(oldPolicy),effect=abilityEffectOptions(old).find(row=>row.name===name).effect;
  assert.equal(effect.target,'enemy',`${oldPolicy} retains its prior local strike`);assert.equal(effect.requiresBond,undefined);
  assert.ok(act(old,'ABILITY_EXECUTE',{name,targetId:'npc_001'}).state.actors.npc_001.hp<old.actors.npc_001.hp);
 }
 const s=await enabled(policy);
 const unavailable=abilityEffectOptions(s).find(row=>row.name===name);
 assert.deepEqual(unavailable.targetIds,[]);assert.equal(unavailable.ready,false);assert.match(unavailable.reason,/ABILITY_BONDED_COMPANION_REQUIRED/);
 deny(s,command('ABILITY_EXECUTE',{name,targetId:'npc_001'}),'ABILITY_BONDED_COMPANION_REQUIRED');
 const bonded=clone(s),companionId='encnpc_c_bond-strike-test';
 bonded.actors[companionId]={...clone(bonded.actors.npc_001),displayName:'Bonded Strike Beast',hp:500,qi:500};
 bonded.eventProgression={records:[{eventId:'nq_beasthall_wander',phase:'completed',terminal:{reason:'bonded',npcId:companionId}}]};
 bonded.npcCombat={bindings:{[companionId]:{kind:'custom'}},roster:{members:{[companionId]:{joinedRevision:1,joinedTick:bonded.logicalTick}},profiles:{}},
  tactics:{memory:{[companionId]:{hostile:0}}},social:{apologies:{[companionId]:{count:0}}}};
 const option=abilityEffectOptions(bonded).find(row=>row.name===name);
 assert.ok(option.targetIds.includes('npc_001'));assert.ok(!option.targetIds.includes(companionId));assert.equal(option.ready,true);
 const companionHp=bonded.actors[companionId].hp,cast=act(bonded,'ABILITY_EXECUTE',{name,targetId:'npc_001'});
 assert.equal(cast.gate.costs.Qi??0,0);assert.ok(cast.state.actors.npc_001.hp<bonded.actors.npc_001.hp);
 assert.equal(cast.state.actors[companionId].hp,companionHp,'one bounded tamer strike is modeled; no second companion attack is generated');
 const allyTarget=command('ABILITY_EXECUTE',{name,targetId:companionId});
 deny(bonded,allyTarget,'INVALID_TARGET');
 const dismissed=clone(bonded);delete dismissed.npcCombat.roster.members[companionId];
 deny(dismissed,command('ABILITY_EXECUTE',{name,targetId:'npc_001'}),'ABILITY_BONDED_COMPANION_REQUIRED');
 const dead=clone(bonded);dead.actors[companionId].alive=false;
 deny(dead,command('ABILITY_EXECUTE',{name,targetId:'npc_001'}),'ABILITY_BONDED_COMPANION_REQUIRED');
 const remote=clone(bonded);remote.actors[companionId].areaId='another-area';
 deny(remote,command('ABILITY_EXECUTE',{name,targetId:'npc_001'}),'ABILITY_BONDED_COMPANION_REQUIRED');
});

test('AC1-115 Beast Grooming Meditation v6 restores bounded Qi to the tamer and bonded companion',async()=>{
 const name='Beast Grooming Meditation',policy=ABILITY_EFFECTS_POLICY_V6;
 for(const oldPolicy of [ABILITY_EFFECTS_POLICY,ABILITY_EFFECTS_POLICY_V2,ABILITY_EFFECTS_POLICY_V3,ABILITY_EFFECTS_POLICY_V4,ABILITY_EFFECTS_POLICY_V5]){
  const old=await enabled(oldPolicy);
  assert.equal(abilityEffectOptions(old).some(row=>row.name===name),false,`${oldPolicy} remains unsupported for this later adaptation`);
  deny(old,command('ABILITY_EXECUTE',{name,targetId:'npc_001'}),'ABILITY_EFFECT_UNSUPPORTED');
 }
 const s=await enabled(policy),companionId='encnpc_c_grooming-test';
 deny(s,command('ABILITY_EXECUTE',{name,targetId:'npc_001'}),'ABILITY_BONDED_COMPANION_REQUIRED');
 const bonded=clone(s);
 bonded.actors[companionId]={...clone(bonded.actors.npc_001),displayName:'Grooming Beast',qi:499,maxQi:500};
 bonded.eventProgression={records:[{eventId:'nq_beasthall_wander',phase:'completed',terminal:{reason:'bonded',npcId:companionId}}]};
 bonded.npcCombat={bindings:{[companionId]:{kind:'custom'}},roster:{members:{[companionId]:{joinedRevision:1,joinedTick:bonded.logicalTick}},profiles:{}},
  tactics:{memory:{[companionId]:{hostile:0}}},social:{apologies:{[companionId]:{count:0}}}};
 bonded.actors.pc_001.qi=bonded.actors.pc_001.maxQi-1;
 const option=abilityEffectOptions(bonded).find(row=>row.name===name);
 assert.deepEqual(option.targetIds,[companionId]);assert.equal(option.ready,true);
 assert.equal(option.effect.kind,'restore');assert.equal(option.effect.target,'bonded-companion');
 assert.equal(option.effect.selfQi,2);assert.equal(option.effect.qi,2);
 assert.equal(source.abilities[name].bonus,2);assert.equal(source.abilities[name].cooldown,5);
 assert.deepEqual(source.abilities[name].requirements,[{type:'skill',amount:2,variable:'Beast Taming'}]);
 assert.ok(option.effect.limits.some(limit=>/bond-deepening.*modeled/i.test(limit)));
 const pcQi=bonded.actors.pc_001.qi,beastQi=bonded.actors[companionId].qi,cast=act(bonded,'ABILITY_EXECUTE',{name,targetId:companionId});
 assert.equal(cast.gate.costs.Qi??0,0);assert.equal(cast.state.actors.pc_001.qi,pcQi+1,'tamer restoration respects the max Qi cap');
 assert.equal(cast.state.actors[companionId].qi,beastQi+1,'companion restoration respects its own max Qi cap');
 assert.match(cast.summary,/Qi.*Qi/);
 const capped=clone(bonded);capped.actors.pc_001.qi=capped.actors.pc_001.maxQi;capped.actors[companionId].qi=capped.actors[companionId].maxQi;
 deny(capped,command('ABILITY_EXECUTE',{name,targetId:companionId}),'ABILITY_RESTORE_AT_CAP');
 const remote=clone(bonded);remote.actors[companionId].areaId='another-area';
 deny(remote,command('ABILITY_EXECUTE',{name,targetId:companionId}),'OUT_OF_RANGE');

 const sealed=clone(bonded);sealed.actors[companionId].qi=400;
 const seal=act(sealed,'ABILITY_EXECUTE',{name:'Sealing Formation Bind',targetId:companionId}).state;
 const beforePcQi=seal.actors.pc_001.qi,beforeBeastQi=seal.actors[companionId].qi;
 const partial=act(seal,'ABILITY_EXECUTE',{name,targetId:companionId});
 assert.equal(partial.state.actors.pc_001.qi,beforePcQi+2,'a companion recovery seal does not suppress the tamer component');
 assert.equal(partial.state.actors[companionId].qi,beforeBeastQi,'a companion recovery seal suppresses only that component');
 });

test('AC1-116 Pressure Point Strike v7 seals one target’s Qi techniques without inventing body injuries',async()=>{
 const name='Pressure Point Strike',policy=ABILITY_EFFECTS_POLICY_V7;
 for(const [oldPolicy,transferTarget,sharedVitalityTarget,bondStrike,grooming] of [
  [ABILITY_EFFECTS_POLICY,'living','living',false,false],
  [ABILITY_EFFECTS_POLICY_V2,'living','living',false,false],
  [ABILITY_EFFECTS_POLICY_V3,'bonded-companion','living',false,false],
  [ABILITY_EFFECTS_POLICY_V4,'bonded-companion','bonded-companion',false,false],
  [ABILITY_EFFECTS_POLICY_V5,'living','living',true,false],
  [ABILITY_EFFECTS_POLICY_V6,'living','living',false,true]
 ]){
  const old=await enabled(oldPolicy);
  assert.equal(abilityEffectOptions(old).some(row=>row.name===name),false,`${oldPolicy} remains unchanged`);
  deny(old,command('ABILITY_EXECUTE',{name,targetId:'npc_001'}),'ABILITY_EFFECT_UNSUPPORTED');
  const options=new Map(abilityEffectOptions(old).map(row=>[row.name,row.effect]));
  assert.equal(options.get('Qi Transfer to Companion').target,transferTarget);
  assert.equal(options.get('Beast Bond Shared Vitality').target,sharedVitalityTarget);
  assert.equal(!!options.get('Beast Bond Strike').requiresBond,bondStrike);
  assert.equal(!!options.get('Beast Grooming Meditation'),grooming);
 }
 const s=await enabled(policy),sourceAbility=source.abilities[name],effect=abilityEffectOptions(s).find(row=>row.name===name)?.effect;
 const current=new Map(abilityEffectOptions(s).map(row=>[row.name,row.effect]));
 assert.equal(current.get('Qi Transfer to Companion').target,'bonded-companion');
 assert.equal(current.get('Beast Bond Shared Vitality').target,'bonded-companion');
 assert.equal(current.get('Beast Bond Strike').requiresBond,true);
 assert.ok(current.get('Beast Grooming Meditation'));
 assert.ok(effect);assert.equal(effect.kind,'silence');assert.equal(effect.target,'enemy');
 assert.equal(sourceAbility.bonus,7);assert.equal(sourceAbility.cooldown,3);
 assert.deepEqual(sourceAbility.requirements,[{type:'skill',amount:8,variable:'Fist Technique'},{type:'attribute',amount:8,variable:'comprehension'},{type:'resource',amount:15,variable:'Qi'}]);
 assert.ok(effect.limits.some(limit=>/paralysis|qi deviation/i.test(limit)));
 const hp=s.actors.npc_001.hp,cast=act(s,'ABILITY_EXECUTE',{name,targetId:'npc_001'});
 assert.equal(cast.gate.costs.Qi,15);assert.equal(cast.state.actors.npc_001.hp,hp,'the bounded meridian seal deals no modeled HP damage');
 assert.equal(cast.state.abilityEffects.active.silence.targetId,'npc_001');
 assert.equal(cast.state.abilityEffects.active.silence.expiresAt,cast.state.logicalTick+effect.duration);
 assert.equal(abilityQiBlocked(cast.state,'npc_001'),true);
 const ended=clone(cast.state);ended.logicalTick=cast.state.abilityEffects.active.silence.expiresAt;
 advanceAbilityEffects(cast.state,ended);assert.equal(abilityQiBlocked(ended,'npc_001'),false);
});

test('AC1-117 Sword Intent - Realm of One Cut v8 is one normal strike, not a guaranteed kill',async()=>{
 const name='Sword Intent - Realm of One Cut',policy=ABILITY_EFFECTS_POLICY_V8;
 for(const historicalPolicy of [ABILITY_EFFECTS_POLICY,ABILITY_EFFECTS_POLICY_V2,ABILITY_EFFECTS_POLICY_V3,ABILITY_EFFECTS_POLICY_V4,ABILITY_EFFECTS_POLICY_V5,ABILITY_EFFECTS_POLICY_V6,ABILITY_EFFECTS_POLICY_V7]){
  const historical=await enabled(historicalPolicy);
  assert.equal(abilityEffectOptions(historical).some(row=>row.name===name),false,`${historicalPolicy} remains unchanged`);
  deny(historical,command('ABILITY_EXECUTE',{name,targetId:'npc_001'}),'ABILITY_EFFECT_UNSUPPORTED');
 }
 const s=await enabled(policy),sourceAbility=source.abilities[name];
 const option=abilityEffectOptions(s).find(row=>row.name===name)?.effect;
 assert.equal(sourceAbility.bonus,16);assert.equal(sourceAbility.cooldown,20);
 assert.deepEqual(sourceAbility.requirements,[{type:'skill',amount:22,variable:'Sword Art'},{type:'attribute',amount:16,variable:'spirit'},{type:'resource',amount:60,variable:'Qi'}]);
 assert.ok(option);assert.equal(option.kind,'strike');assert.equal(option.target,'enemy');
 assert.equal(option.bonus,sourceAbility.bonus);assert.equal(option.masterySkill,'Sword Art');
 assert.ok(option.limits.some(limit=>/physical damage classification is a local runtime choice/i.test(limit)));
 assert.ok(option.limits.some(limit=>/guaranteed kill/i.test(limit)));
 const cumulativeNames=new Set(abilityEffectOptions(s).map(row=>row.name));
 for(const prior of ['Pressure Point Strike','Beast Grooming Meditation','Beast Bond Strike','Beast Bond Shared Vitality','Qi Transfer to Companion'])
  assert.ok(cumulativeNames.has(prior),`v8 retains the prior bounded mapping ${prior}`);
 const hp=s.actors.npc_001.hp,cast=act(s,'ABILITY_EXECUTE',{name,targetId:'npc_001'});
 assert.equal(cast.gate.costs.Qi,60);
 assert.ok(cast.state.actors.npc_001.hp<hp,'one normally rolled local strike resolves');
 assert.ok(cast.state.actors.npc_001.hp>0,'source kill prose does not bypass combat damage');
 assert.equal(cast.state.logicalTick,s.logicalTick+1);
});

test('AC1-118 Formation Shield v9 absorbs one Qi-classified hit without consuming on physical damage',async()=>{
 const name='Formation Shield',policy=ABILITY_EFFECTS_POLICY_V9;
 for(const historicalPolicy of [ABILITY_EFFECTS_POLICY,ABILITY_EFFECTS_POLICY_V2,ABILITY_EFFECTS_POLICY_V3,ABILITY_EFFECTS_POLICY_V4,ABILITY_EFFECTS_POLICY_V5,ABILITY_EFFECTS_POLICY_V6,ABILITY_EFFECTS_POLICY_V7,ABILITY_EFFECTS_POLICY_V8]){
  const historical=await enabled(historicalPolicy);
  assert.equal(abilityEffectOptions(historical).some(row=>row.name===name),false,`${historicalPolicy} remains unchanged`);
  deny(historical,command('ABILITY_EXECUTE',{name}),'ABILITY_EFFECT_UNSUPPORTED');
 }
 const s=await enabled(policy),sourceAbility=source.abilities[name];
 const options=abilityEffectOptions(s),effect=options.find(row=>row.name===name)?.effect;
 assert.equal(sourceAbility.bonus,7);assert.equal(sourceAbility.cooldown,4);
 assert.deepEqual(sourceAbility.requirements,[{type:'skill',amount:8,variable:'Formation Mastery'},{type:'resource',amount:20,variable:'Qi'}]);
 assert.ok(effect);assert.equal(effect.kind,'ward');assert.equal(effect.target,'self');
 assert.equal(effect.amount,7);assert.equal(effect.duration,4);assert.equal(effect.hits,1);
 assert.equal(effect.damageTypeFilter,'qi');
 const cumulativeNames=new Set(options.map(row=>row.name));
 assert.ok(cumulativeNames.has('Sword Intent - Realm of One Cut'));
 assert.ok(cumulativeNames.has('Pressure Point Strike'));
 const cast=act(s,'ABILITY_EXECUTE',{name});
 assert.equal(cast.gate.costs.Qi,20);
 const physical=absorbAbilityDefense(cast.state,'pc_001',13,cast.state.logicalTick+1,'physical');
 assert.deepEqual(physical,{damage:13,absorbed:0,reduced:0});
 assert.equal(cast.state.abilityEffects.active.ward.hitsRemaining,1,'non-Qi damage does not consume the layer');
 for(const damageType of ['qi','lightning','fire','ice']){
  const qiState=clone(cast.state),qi=absorbAbilityDefense(qiState,'pc_001',13,qiState.logicalTick+1,damageType);
  assert.deepEqual(qi,{damage:6,absorbed:7,reduced:0},`${damageType} belongs to the engine's Qi-classified damage group`);
  assert.equal(qiState.abilityEffects.active.ward,undefined,`${damageType} consumes the single Qi-only layer`);
 }
 const expired=clone(cast.state),expiresAt=expired.abilityEffects.active.ward.expiresAt;
 expired.logicalTick=expiresAt;advanceAbilityEffects(cast.state,expired);
 assert.equal(expired.abilityEffects.active.ward,undefined,'the layer expires at its bounded tick');
});

test('AC1-119 Elemental Harmony v10 absorbs one elemental hit without consuming on other damage',async()=>{
 const name='Elemental Harmony',policy=ABILITY_EFFECTS_POLICY_V10;
 for(const historicalPolicy of [ABILITY_EFFECTS_POLICY,ABILITY_EFFECTS_POLICY_V2,ABILITY_EFFECTS_POLICY_V3,ABILITY_EFFECTS_POLICY_V4,ABILITY_EFFECTS_POLICY_V5,ABILITY_EFFECTS_POLICY_V6,ABILITY_EFFECTS_POLICY_V7,ABILITY_EFFECTS_POLICY_V8,ABILITY_EFFECTS_POLICY_V9]){
  const historical=await enabled(historicalPolicy);
  assert.equal(abilityEffectOptions(historical).some(row=>row.name===name),false,`${historicalPolicy} remains unchanged`);
  deny(historical,command('ABILITY_EXECUTE',{name}),'ABILITY_EFFECT_UNSUPPORTED');
 }
 const s=await enabled(policy),sourceAbility=source.abilities[name];
 const options=abilityEffectOptions(s),effect=options.find(row=>row.name===name)?.effect;
 assert.equal(sourceAbility.bonus,8);assert.equal(sourceAbility.cooldown,10);
 assert.deepEqual(sourceAbility.requirements,[{type:'skill',amount:18,variable:'Qi Circulation'},{type:'attribute',amount:14,variable:'comprehension'},{type:'resource',amount:40,variable:'Qi'}]);
 assert.ok(effect);assert.equal(effect.kind,'ward');assert.equal(effect.target,'self');
 assert.equal(effect.amount,8);assert.equal(effect.duration,4);assert.equal(effect.hits,1);
 assert.equal(effect.damageTypeFilter,'elemental');
 assert.ok(effect.limits.includes('Only fire, ice, and lightning damage can consume this ward; physical and untyped Qi damage pass through'));
 assert.ok(effect.limits.includes('No Qi-type harmonization or environmental adaptation is modeled'));
 const cast=act(s,'ABILITY_EXECUTE',{name});
 assert.equal(cast.gate.costs.Qi,40);
 for(const damageType of ['physical','qi']){
  const passState=clone(cast.state),pass=absorbAbilityDefense(passState,'pc_001',13,passState.logicalTick+1,damageType);
  assert.deepEqual(pass,{damage:13,absorbed:0,reduced:0},`${damageType} is not elemental damage`);
  assert.equal(passState.abilityEffects.active.ward.hitsRemaining,1,`${damageType} does not consume the layer`);
 }
 for(const damageType of ['fire','ice','lightning']){
  const elementalState=clone(cast.state),hit=absorbAbilityDefense(elementalState,'pc_001',13,elementalState.logicalTick+1,damageType);
  assert.deepEqual(hit,{damage:5,absorbed:8,reduced:0},`${damageType} consumes the elemental layer`);
  assert.equal(elementalState.abilityEffects.active.ward,undefined);
 }
});

test('AC1-120 Corrupted Qi Drain v11 transfers bounded Qi only after a damaging contact strike',async()=>{
 const name='Corrupted Qi Drain',policy=ABILITY_EFFECTS_POLICY_V11;
 for(const historicalPolicy of [ABILITY_EFFECTS_POLICY,ABILITY_EFFECTS_POLICY_V2,ABILITY_EFFECTS_POLICY_V3,ABILITY_EFFECTS_POLICY_V4,ABILITY_EFFECTS_POLICY_V5,ABILITY_EFFECTS_POLICY_V6,ABILITY_EFFECTS_POLICY_V7,ABILITY_EFFECTS_POLICY_V8,ABILITY_EFFECTS_POLICY_V9,ABILITY_EFFECTS_POLICY_V10]){
  const historical=await enabled(historicalPolicy);
  assert.equal(abilityEffectOptions(historical).some(row=>row.name===name),false,`${historicalPolicy} remains unchanged`);
  deny(historical,command('ABILITY_EXECUTE',{name,targetId:'npc_001'}),'ABILITY_EFFECT_UNSUPPORTED');
 }
 const s=await enabled(policy),sourceAbility=source.abilities[name];
 const effect=abilityEffectOptions(s).find(row=>row.name===name)?.effect;
 assert.equal(sourceAbility.bonus,3);assert.equal(sourceAbility.cooldown,6);
 assert.deepEqual(sourceAbility.requirements,[{type:'skill',amount:3,variable:'Qi Circulation'},{type:'attribute',amount:2,variable:'spirit'},{type:'skill',amount:2,variable:'Corrupted Qi Cultivation'}]);
 assert.ok(effect);assert.equal(effect.kind,'strike');assert.equal(effect.target,'enemy');
 assert.equal(effect.bonus,3);assert.equal(effect.damageType,'physical');
 assert.equal(effect.masterySkill,'Corrupted Qi Cultivation');assert.equal(effect.qiTransferPerHit,3);
 assert.ok(effect.limits.includes('3 Qi per landed damaging contact strike is a local cap derived from source bonus; source gives no transfer amount'));
 assert.ok(effect.limits.includes('Tainted Qi processing, personality shifts, and public demonic reputation are not modeled'));
 s.actors.pc_001.qi-=10;
 const hit=act(s,'ABILITY_EXECUTE',{name,targetId:'npc_001'},20);
 assert.ok(hit.state.actors.npc_001.hp<s.actors.npc_001.hp);
 assert.equal(hit.gate.costs.Qi,undefined,'source declares no Qi cost');
 assert.equal(hit.state.actors.pc_001.qi,s.actors.pc_001.qi+3);
 assert.equal(hit.state.actors.npc_001.qi,s.actors.npc_001.qi-3);
 assert.match(hit.summary,/transferred 3 Qi/);
 assert.equal(hit.state.logicalTick,s.logicalTick+1);

 const low=await enabled(policy);low.actors.pc_001.qi-=10;low.actors.npc_001.qi=2;
 const capped=act(low,'ABILITY_EXECUTE',{name,targetId:'npc_001'},20);
 assert.equal(capped.state.actors.pc_001.qi,low.actors.pc_001.qi+2);
 assert.equal(capped.state.actors.npc_001.qi,0);
 assert.match(capped.summary,/transferred 2 Qi/);

 const miss=await enabled(policy);miss.actors.pc_001.qi-=10;miss.actors.npc_001.defenseRating=100000;
 const missed=act(miss,'ABILITY_EXECUTE',{name,targetId:'npc_001'},1);
 assert.match(missed.summary,/missed/);
 assert.equal(missed.state.actors.pc_001.qi,miss.actors.pc_001.qi);
  assert.equal(missed.state.actors.npc_001.qi,miss.actors.npc_001.qi);
 });

test('AC1-121 Mercy Art - Compassionate Strike v12 cannot defeat its target',async()=>{
 const name='Mercy Art - Compassionate Strike',policy=ABILITY_EFFECTS_POLICY_V12;
 for(const historicalPolicy of [ABILITY_EFFECTS_POLICY,ABILITY_EFFECTS_POLICY_V2,ABILITY_EFFECTS_POLICY_V3,ABILITY_EFFECTS_POLICY_V4,ABILITY_EFFECTS_POLICY_V5,ABILITY_EFFECTS_POLICY_V6,ABILITY_EFFECTS_POLICY_V7,ABILITY_EFFECTS_POLICY_V8,ABILITY_EFFECTS_POLICY_V9,ABILITY_EFFECTS_POLICY_V10,ABILITY_EFFECTS_POLICY_V11]){
  const historical=await enabled(historicalPolicy);
  assert.equal(abilityEffectOptions(historical).some(row=>row.name===name),false,`${historicalPolicy} remains unchanged`);
  deny(historical,command('ABILITY_EXECUTE',{name,targetId:'npc_001'}),'ABILITY_EFFECT_UNSUPPORTED');
 }
 const s=await enabled(policy),sourceAbility=source.abilities[name];
 const effect=abilityEffectOptions(s).find(row=>row.name===name)?.effect;
 assert.equal(sourceAbility.bonus,2);assert.equal(sourceAbility.cooldown,1);
 assert.deepEqual(sourceAbility.requirements,[{type:'skill',amount:3,variable:'Mercy Art'}]);
 assert.ok(effect);assert.equal(effect.kind,'strike');assert.equal(effect.target,'enemy');
 assert.equal(effect.bonus,2);assert.equal(effect.damageType,'physical');
 assert.equal(effect.masterySkill,'Mercy Art');assert.equal(effect.nonlethal,true);
 assert.ok(effect.limits.includes('Target HP cannot fall below 1; stabilization and bleeding prevention are not modeled'));
 const target=s.actors.npc_001;target.hp=5;
 const hit=act(s,'ABILITY_EXECUTE',{name,targetId:'npc_001'},20);
 assert.equal(hit.gate.costs.Qi,undefined,'source declares no Qi cost');
 assert.equal(hit.state.actors.npc_001.hp,1);
 assert.equal(hit.state.actors.npc_001.alive,true);
 assert.match(hit.summary,/nonlethal/);
 assert.equal(hit.state.logicalTick,s.logicalTick+1);
 assert.equal(hit.state.sourceSystems.lastUsed[name],hit.state.logicalTick);

 const atFloor=await enabled(policy);atFloor.actors.npc_001.hp=1;
 const zeroDamage=act(atFloor,'ABILITY_EXECUTE',{name,targetId:'npc_001'},20);
 assert.equal(zeroDamage.state.actors.npc_001.hp,1);
 assert.equal(zeroDamage.state.actors.npc_001.alive,true);
 assert.match(zeroDamage.summary,/0 physical HP damage/);
});

test('AC1-122 Tribulation Shield v13 absorbs only lightning or Qi-classified hits',async()=>{
 const name='Tribulation Shield',policy=ABILITY_EFFECTS_POLICY_V13;
 for(const historicalPolicy of [ABILITY_EFFECTS_POLICY,ABILITY_EFFECTS_POLICY_V2,ABILITY_EFFECTS_POLICY_V3,ABILITY_EFFECTS_POLICY_V4,ABILITY_EFFECTS_POLICY_V5,ABILITY_EFFECTS_POLICY_V6,ABILITY_EFFECTS_POLICY_V7,ABILITY_EFFECTS_POLICY_V8,ABILITY_EFFECTS_POLICY_V9,ABILITY_EFFECTS_POLICY_V10,ABILITY_EFFECTS_POLICY_V11,ABILITY_EFFECTS_POLICY_V12]){
  const historical=await enabled(historicalPolicy);
  assert.equal(abilityEffectOptions(historical).some(row=>row.name===name),false,`${historicalPolicy} remains unchanged`);
  deny(historical,command('ABILITY_EXECUTE',{name}),'ABILITY_EFFECT_UNSUPPORTED');
 }
 const s=await enabled(policy),sourceAbility=source.abilities[name];
 const effect=abilityEffectOptions(s).find(row=>row.name===name)?.effect;
 assert.equal(sourceAbility.bonus,12);assert.equal(sourceAbility.cooldown,12);
 assert.deepEqual(sourceAbility.requirements,[{type:'skill',amount:18,variable:'Qi Circulation'},{type:'attribute',amount:14,variable:'endurance'},{type:'resource',amount:45,variable:'Qi'}]);
 assert.ok(effect);assert.equal(effect.kind,'ward');assert.equal(effect.target,'self');
 assert.equal(effect.amount,12);assert.equal(effect.duration,4);assert.equal(effect.hits,1);
 assert.equal(effect.damageTypeFilter,'lightning-or-qi');
 assert.equal(effect.masterySkill,'Qi Circulation');
 assert.ok(effect.limits.includes('Only lightning or Qi-classified hits can consume this ward; divine Qi is not distinguished from other Qi damage'));
 assert.ok(effect.limits.includes('Four-tick lifetime is a local bound; source gives no duration'));
 const cast=act(s,'ABILITY_EXECUTE',{name});
 assert.equal(cast.gate.costs.Qi,45);
 for(const damageType of ['physical','fire','ice']){
  const passState=clone(cast.state),pass=absorbAbilityDefense(passState,'pc_001',13,passState.logicalTick+1,damageType);
  assert.deepEqual(pass,{damage:13,absorbed:0,reduced:0},`${damageType} passes through`);
  assert.equal(passState.abilityEffects.active.ward.hitsRemaining,1,`${damageType} does not consume the layer`);
 }
 for(const damageType of ['qi','lightning']){
  const wardState=clone(cast.state),hit=absorbAbilityDefense(wardState,'pc_001',13,wardState.logicalTick+1,damageType);
  assert.deepEqual(hit,{damage:1,absorbed:12,reduced:0},`${damageType} consumes the ward`);
  assert.equal(wardState.abilityEffects.active.ward,undefined);
 }
});

test('AC1-123 Frost and Flame Ward v14 filters fire and ice without consuming on other damage',async()=>{
 const name='Frost and Flame Ward',policy=ABILITY_EFFECTS_POLICY_V14;
 for(const historicalPolicy of [ABILITY_EFFECTS_POLICY,ABILITY_EFFECTS_POLICY_V2,ABILITY_EFFECTS_POLICY_V3,ABILITY_EFFECTS_POLICY_V4,ABILITY_EFFECTS_POLICY_V5,ABILITY_EFFECTS_POLICY_V6,ABILITY_EFFECTS_POLICY_V7,ABILITY_EFFECTS_POLICY_V8,ABILITY_EFFECTS_POLICY_V9,ABILITY_EFFECTS_POLICY_V10,ABILITY_EFFECTS_POLICY_V11,ABILITY_EFFECTS_POLICY_V12,ABILITY_EFFECTS_POLICY_V13]){
  const historical=await enabled(historicalPolicy);
  assert.equal(abilityEffectOptions(historical).some(row=>row.name===name),false,`${historicalPolicy} remains unchanged`);
  deny(historical,command('ABILITY_EXECUTE',{name}),'ABILITY_EFFECT_UNSUPPORTED');
 }
 const s=await enabled(policy),sourceAbility=source.abilities[name];
 const effect=abilityEffectOptions(s).find(row=>row.name===name)?.effect;
 assert.equal(sourceAbility.bonus,23);assert.equal(sourceAbility.cooldown,6);
 assert.deepEqual(sourceAbility.requirements,[{type:'skill',amount:76,variable:'Body Tempering'},{type:'attribute',amount:25,variable:'endurance'},{type:'resource',amount:64,variable:'Qi'}]);
 assert.ok(effect);assert.equal(effect.kind,'ward');assert.equal(effect.target,'self');
 assert.equal(effect.amount,23);assert.equal(effect.duration,4);assert.equal(effect.hits,1);
 assert.equal(effect.damageTypeFilter,'fire-or-ice');assert.equal(effect.masterySkill,'Body Tempering');
 assert.ok(effect.limits.includes('Only fire and ice damage types can consume this ward; ambient environmental exposure is not modeled'));
 assert.ok(effect.limits.includes('Physical and poison damage pass through without consuming the ward'));
 const cast=act(s,'ABILITY_EXECUTE',{name});
 assert.equal(cast.gate.costs.Qi,64);
 for(const damageType of ['physical','poison','qi','lightning']){
  const passState=clone(cast.state),pass=absorbAbilityDefense(passState,'pc_001',30,passState.logicalTick+1,damageType);
  assert.deepEqual(pass,{damage:30,absorbed:0,reduced:0},`${damageType} passes through`);
  assert.equal(passState.abilityEffects.active.ward.hitsRemaining,1,`${damageType} does not consume the layer`);
 }
 for(const damageType of ['fire','ice']){
  const wardState=clone(cast.state),hit=absorbAbilityDefense(wardState,'pc_001',30,wardState.logicalTick+1,damageType);
  assert.deepEqual(hit,{damage:7,absorbed:23,reduced:0},`${damageType} consumes the ward`);
  assert.equal(wardState.abilityEffects.active.ward,undefined);
 }
});

test('AC1-124 Phantom Trace v15 grants a single bounded afterimage ward',async()=>{
 const name='Phantom Trace',policy=ABILITY_EFFECTS_POLICY_V15;
 for(const historicalPolicy of [ABILITY_EFFECTS_POLICY,ABILITY_EFFECTS_POLICY_V2,ABILITY_EFFECTS_POLICY_V3,ABILITY_EFFECTS_POLICY_V4,ABILITY_EFFECTS_POLICY_V5,ABILITY_EFFECTS_POLICY_V6,ABILITY_EFFECTS_POLICY_V7,ABILITY_EFFECTS_POLICY_V8,ABILITY_EFFECTS_POLICY_V9,ABILITY_EFFECTS_POLICY_V10,ABILITY_EFFECTS_POLICY_V11,ABILITY_EFFECTS_POLICY_V12,ABILITY_EFFECTS_POLICY_V13,ABILITY_EFFECTS_POLICY_V14]){
  const historical=await enabled(historicalPolicy);
  assert.equal(abilityEffectOptions(historical).some(row=>row.name===name),false,`${historicalPolicy} remains unchanged`);
  deny(historical,command('ABILITY_EXECUTE',{name}),'ABILITY_EFFECT_UNSUPPORTED');
 }
 const s=await enabled(policy),sourceAbility=source.abilities[name];
 const effect=abilityEffectOptions(s).find(row=>row.name===name)?.effect;
 assert.equal(sourceAbility.bonus,7);assert.equal(sourceAbility.cooldown,5);
 assert.deepEqual(sourceAbility.requirements,[{type:'skill',amount:5,variable:'Movement Art'},{type:'attribute',amount:10,variable:'agility'},{type:'resource',amount:15,variable:'Qi'}]);
 assert.ok(effect);assert.equal(effect.kind,'ward');assert.equal(effect.target,'self');
 assert.equal(effect.amount,7);assert.equal(effect.duration,1);assert.equal(effect.hits,1);
 assert.equal(effect.scope,'Self only: one incoming hit absorbs up to 7 damage for 1 tick');
 assert.ok(effect.limits.includes('7 absorption and 1-tick duration are local bounds derived from source bonus and next-hit resolution'));
 assert.ok(effect.limits.includes('No afterimage construct, displacement behind or beside an opponent, or blind-side follow-up strike is modeled'));
 const cast=act(s,'ABILITY_EXECUTE',{name});
 assert.equal(cast.gate.costs.Qi,15);
 for(const damageType of ['physical','qi']){
  const wardState=clone(cast.state),hit=absorbAbilityDefense(wardState,'pc_001',10,cast.state.logicalTick+1,damageType);
  assert.deepEqual(hit,{damage:3,absorbed:7,reduced:0},`${damageType} consumes the generic ward`);
  assert.equal(wardState.abilityEffects.active.ward,undefined);
 }
});

test('AC1-125 Abyssal Grasp v16 restrains one local target without damage or dimensional reach',async()=>{
 const name='Abyssal Grasp',policy=ABILITY_EFFECTS_POLICY_V16;
 for(const historicalPolicy of [ABILITY_EFFECTS_POLICY,ABILITY_EFFECTS_POLICY_V2,ABILITY_EFFECTS_POLICY_V3,ABILITY_EFFECTS_POLICY_V4,ABILITY_EFFECTS_POLICY_V5,ABILITY_EFFECTS_POLICY_V6,ABILITY_EFFECTS_POLICY_V7,ABILITY_EFFECTS_POLICY_V8,ABILITY_EFFECTS_POLICY_V9,ABILITY_EFFECTS_POLICY_V10,ABILITY_EFFECTS_POLICY_V11,ABILITY_EFFECTS_POLICY_V12,ABILITY_EFFECTS_POLICY_V13,ABILITY_EFFECTS_POLICY_V14,ABILITY_EFFECTS_POLICY_V15]){
  const historical=await enabled(historicalPolicy);
  assert.equal(abilityEffectOptions(historical).some(row=>row.name===name),false,`${historicalPolicy} remains unchanged`);
  deny(historical,command('ABILITY_EXECUTE',{name,targetId:'npc_001'}),'ABILITY_EFFECT_UNSUPPORTED');
 }
 const s=await enabled(policy),sourceAbility=source.abilities[name];
 const effect=abilityEffectOptions(s).find(row=>row.name===name)?.effect;
 assert.equal(sourceAbility.bonus,10);assert.equal(sourceAbility.cooldown,8);
 assert.deepEqual(sourceAbility.requirements,[{type:'skill',amount:16,variable:'Shadow Qi Cultivation'},{type:'skill',amount:12,variable:'Soul Cultivation'},{type:'resource',amount:40,variable:'Qi'}]);
 assert.ok(effect);assert.equal(effect.kind,'bind');assert.equal(effect.target,'enemy');
 assert.equal(effect.duration,2);assert.equal(effect.qiPerTick,0);
 assert.equal(effect.masterySkill,'Shadow Qi Cultivation');
 assert.equal(effect.scope,'One local target: non-damaging movement restraint for 2 ticks');
 assert.ok(effect.limits.includes('Two-tick restraint is a local bound; source gives no duration'));
 assert.ok(effect.limits.includes('No dimensional reach, barrier bypass, crushing damage, or forced dragging is modeled'));
 const cast=act(s,'ABILITY_EXECUTE',{name,targetId:'npc_001'});
 assert.equal(cast.gate.costs.Qi,40);
 assert.equal(cast.state.actors.pc_001.qi,s.actors.pc_001.qi-40);
 assert.equal(cast.state.actors.npc_001.hp,s.actors.npc_001.hp,'the local grasp does not invent HP damage');
 assert.equal(cast.state.actors.npc_001.qi,s.actors.npc_001.qi,'the local grasp does not drain Qi');
 assert.equal(abilityMovementBlocked(cast.state,'npc_001'),true);
 const nextTick=clone(cast.state);nextTick.logicalTick++;
 assert.equal(abilityMovementBlocked(nextTick,'npc_001'),true);
 const expired=clone(cast.state);expired.logicalTick+=2;advanceAbilityEffects(cast.state,expired);
 assert.equal(abilityMovementBlocked(expired,'npc_001'),false);
});

test('AC1-126 Vine Binding Field v17 restrains one local target without area capture or Qi drain',async()=>{
 const name='Vine Binding Field',policy=ABILITY_EFFECTS_POLICY_V17;
 for(const historicalPolicy of [ABILITY_EFFECTS_POLICY,ABILITY_EFFECTS_POLICY_V2,ABILITY_EFFECTS_POLICY_V3,ABILITY_EFFECTS_POLICY_V4,ABILITY_EFFECTS_POLICY_V5,ABILITY_EFFECTS_POLICY_V6,ABILITY_EFFECTS_POLICY_V7,ABILITY_EFFECTS_POLICY_V8,ABILITY_EFFECTS_POLICY_V9,ABILITY_EFFECTS_POLICY_V10,ABILITY_EFFECTS_POLICY_V11,ABILITY_EFFECTS_POLICY_V12,ABILITY_EFFECTS_POLICY_V13,ABILITY_EFFECTS_POLICY_V14,ABILITY_EFFECTS_POLICY_V15,ABILITY_EFFECTS_POLICY_V16]){
  const historical=await enabled(historicalPolicy);
  assert.equal(abilityEffectOptions(historical).some(row=>row.name===name),false,`${historicalPolicy} remains unchanged`);
  deny(historical,command('ABILITY_EXECUTE',{name,targetId:'npc_001'}),'ABILITY_EFFECT_UNSUPPORTED');
 }
 const s=await enabled(policy),sourceAbility=source.abilities[name];
 const effect=abilityEffectOptions(s).find(row=>row.name===name)?.effect;
 assert.equal(sourceAbility.bonus,7);assert.equal(sourceAbility.cooldown,5);
 assert.deepEqual(sourceAbility.requirements,[{type:'skill',amount:12,variable:'Spirit Farming'},{type:'skill',amount:10,variable:'Wood Qi Cultivation'},{type:'resource',amount:25,variable:'Qi'}]);
 assert.ok(effect);assert.equal(effect.kind,'bind');assert.equal(effect.target,'enemy');
 assert.equal(effect.duration,3);assert.equal(effect.qiPerTick,0);
 assert.equal(effect.masterySkill,'Spirit Farming');
 assert.equal(effect.scope,'One local target: non-damaging movement restraint for 3 ticks');
 assert.ok(effect.limits.includes('Three-tick restraint is a local bound; source gives no duration'));
 assert.ok(effect.limits.includes('Only one already-local target can be bound; wide-area vines, Qi drain, and soil enrichment are not modeled'));
 const cast=act(s,'ABILITY_EXECUTE',{name,targetId:'npc_001'});
 assert.equal(cast.gate.costs.Qi,25);
 assert.equal(cast.state.actors.pc_001.qi,s.actors.pc_001.qi-25);
 assert.equal(cast.state.actors.npc_001.hp,s.actors.npc_001.hp);
 assert.equal(cast.state.actors.npc_001.qi,s.actors.npc_001.qi);
 assert.equal(abilityMovementBlocked(cast.state,'npc_001'),true);
 const nextTick=clone(cast.state);nextTick.logicalTick++;
 advanceAbilityEffects(cast.state,nextTick);
 assert.equal(nextTick.actors.npc_001.qi,s.actors.npc_001.qi,'the bounded bind does not drain Qi');
 assert.equal(abilityMovementBlocked(nextTick,'npc_001'),true);
});

test('AC1-127 Chain Art - Binding Realm v18 restrains one local target without area chains or Qi drain',async()=>{
 const name='Chain Art - Binding Realm',policy=ABILITY_EFFECTS_POLICY_V18;
 for(const historicalPolicy of [ABILITY_EFFECTS_POLICY,ABILITY_EFFECTS_POLICY_V2,ABILITY_EFFECTS_POLICY_V3,ABILITY_EFFECTS_POLICY_V4,ABILITY_EFFECTS_POLICY_V5,ABILITY_EFFECTS_POLICY_V6,ABILITY_EFFECTS_POLICY_V7,ABILITY_EFFECTS_POLICY_V8,ABILITY_EFFECTS_POLICY_V9,ABILITY_EFFECTS_POLICY_V10,ABILITY_EFFECTS_POLICY_V11,ABILITY_EFFECTS_POLICY_V12,ABILITY_EFFECTS_POLICY_V13,ABILITY_EFFECTS_POLICY_V14,ABILITY_EFFECTS_POLICY_V15,ABILITY_EFFECTS_POLICY_V16,ABILITY_EFFECTS_POLICY_V17]){
  const historical=await enabled(historicalPolicy);
  assert.equal(abilityEffectOptions(historical).some(row=>row.name===name),false,`${historicalPolicy} remains unchanged`);
  deny(historical,command('ABILITY_EXECUTE',{name,targetId:'npc_001'}),'ABILITY_EFFECT_UNSUPPORTED');
 }
 const s=await enabled(policy),sourceAbility=source.abilities[name];
 const effect=abilityEffectOptions(s).find(row=>row.name===name)?.effect;
 assert.equal(sourceAbility.bonus,13);assert.equal(sourceAbility.cooldown,12);
 assert.deepEqual(sourceAbility.requirements,[{type:'skill',amount:18,variable:'Chain Fighting'},{type:'skill',amount:14,variable:'Qi Circulation'},{type:'resource',amount:50,variable:'Qi'}]);
 assert.ok(effect);assert.equal(effect.kind,'bind');assert.equal(effect.target,'enemy');
 assert.equal(effect.duration,3);assert.equal(effect.qiPerTick,0);
 assert.equal(effect.masterySkill,'Chain Fighting');
 assert.equal(effect.scope,'One local target: non-damaging movement restraint for 3 ticks');
 assert.ok(effect.limits.includes('Three-tick restraint is a local bound; source gives no duration'));
 assert.ok(effect.limits.includes('No area-wide binding, chain strikes, Qi drain, or ally pass-through is modeled'));
 const cast=act(s,'ABILITY_EXECUTE',{name,targetId:'npc_001'});
 assert.equal(cast.gate.costs.Qi,50);
 assert.equal(cast.state.actors.pc_001.qi,s.actors.pc_001.qi-50);
 assert.equal(cast.state.actors.npc_001.hp,s.actors.npc_001.hp);
 assert.equal(cast.state.actors.npc_001.qi,s.actors.npc_001.qi);
 assert.equal(abilityMovementBlocked(cast.state,'npc_001'),true);
 const expired=clone(cast.state);expired.logicalTick+=3;advanceAbilityEffects(cast.state,expired);
 assert.equal(abilityMovementBlocked(expired,'npc_001'),false);
});

test('AC1-128 Heavenly Seal Formation v19 seals one local target’s Qi techniques without area or escape claims',async()=>{
 const name='Heavenly Seal Formation',policy=ABILITY_EFFECTS_POLICY_V19;
 for(const historicalPolicy of [ABILITY_EFFECTS_POLICY,ABILITY_EFFECTS_POLICY_V2,ABILITY_EFFECTS_POLICY_V3,ABILITY_EFFECTS_POLICY_V4,ABILITY_EFFECTS_POLICY_V5,ABILITY_EFFECTS_POLICY_V6,ABILITY_EFFECTS_POLICY_V7,ABILITY_EFFECTS_POLICY_V8,ABILITY_EFFECTS_POLICY_V9,ABILITY_EFFECTS_POLICY_V10,ABILITY_EFFECTS_POLICY_V11,ABILITY_EFFECTS_POLICY_V12,ABILITY_EFFECTS_POLICY_V13,ABILITY_EFFECTS_POLICY_V14,ABILITY_EFFECTS_POLICY_V15,ABILITY_EFFECTS_POLICY_V16,ABILITY_EFFECTS_POLICY_V17,ABILITY_EFFECTS_POLICY_V18]){
  const historical=await enabled(historicalPolicy);
  assert.equal(abilityEffectOptions(historical).some(row=>row.name===name),false,`${historicalPolicy} remains unchanged`);
  deny(historical,command('ABILITY_EXECUTE',{name,targetId:'npc_001'}),'ABILITY_EFFECT_UNSUPPORTED');
 }
 const s=await enabled(policy),sourceAbility=source.abilities[name];
 const effect=abilityEffectOptions(s).find(row=>row.name===name)?.effect;
 assert.equal(sourceAbility.bonus,10);assert.equal(sourceAbility.cooldown,15);
 assert.deepEqual(sourceAbility.requirements,[{type:'skill',amount:10,variable:'Formation Mastery'},{type:'resource',amount:50,variable:'Qi'}]);
 assert.ok(effect);assert.equal(effect.kind,'silence');assert.equal(effect.target,'enemy');
 assert.equal(effect.duration,3);assert.equal(effect.blocksRecovery,false);
 assert.equal(effect.masterySkill,'Formation Mastery');
 assert.equal(effect.scope,'One local target: Qi-costing techniques sealed for 3 ticks');
 assert.ok(effect.limits.includes('Three-tick seal is a local bound; source gives no duration'));
 assert.ok(effect.limits.includes('No area formation, multiple targets, or break-free action is modeled'));
 const cast=act(s,'ABILITY_EXECUTE',{name,targetId:'npc_001'});
 assert.equal(cast.gate.costs.Qi,50);
 assert.equal(cast.state.actors.pc_001.qi,s.actors.pc_001.qi-50);
 assert.equal(cast.state.actors.npc_001.hp,s.actors.npc_001.hp);
 assert.equal(cast.state.actors.npc_001.qi,s.actors.npc_001.qi);
 assert.equal(abilityQiBlocked(cast.state,'npc_001'),true);
 assert.equal(abilityQiBlocked(cast.state,'npc_001',true),false,'Qi recovery is not blocked by this local seal');
 const expired=clone(cast.state);expired.logicalTick+=3;advanceAbilityEffects(cast.state,expired);
 assert.equal(abilityQiBlocked(expired,'npc_001'),false);
});

test('AC1-129 Rune of Ignition v20 resolves one local fire strike without a deployed trap or area blast',async()=>{
 const name='Rune of Ignition',policy=ABILITY_EFFECTS_POLICY_V20;
 for(const historicalPolicy of [ABILITY_EFFECTS_POLICY,ABILITY_EFFECTS_POLICY_V2,ABILITY_EFFECTS_POLICY_V3,ABILITY_EFFECTS_POLICY_V4,ABILITY_EFFECTS_POLICY_V5,ABILITY_EFFECTS_POLICY_V6,ABILITY_EFFECTS_POLICY_V7,ABILITY_EFFECTS_POLICY_V8,ABILITY_EFFECTS_POLICY_V9,ABILITY_EFFECTS_POLICY_V10,ABILITY_EFFECTS_POLICY_V11,ABILITY_EFFECTS_POLICY_V12,ABILITY_EFFECTS_POLICY_V13,ABILITY_EFFECTS_POLICY_V14,ABILITY_EFFECTS_POLICY_V15,ABILITY_EFFECTS_POLICY_V16,ABILITY_EFFECTS_POLICY_V17,ABILITY_EFFECTS_POLICY_V18,ABILITY_EFFECTS_POLICY_V19]){
  const historical=await enabled(historicalPolicy);
  assert.equal(abilityEffectOptions(historical).some(row=>row.name===name),false,`${historicalPolicy} remains unchanged`);
  deny(historical,command('ABILITY_EXECUTE',{name,targetId:'npc_001'}),'ABILITY_EFFECT_UNSUPPORTED');
 }
 const s=await enabled(policy),sourceAbility=source.abilities[name];
 const effect=abilityEffectOptions(s).find(row=>row.name===name)?.effect;
 assert.equal(sourceAbility.bonus,7);assert.equal(sourceAbility.cooldown,3);
 assert.deepEqual(sourceAbility.requirements,[{type:'skill',amount:8,variable:'Rune Carving'},{type:'resource',amount:20,variable:'Qi'}]);
 assert.ok(effect);assert.equal(effect.kind,'strike');assert.equal(effect.target,'enemy');
 assert.equal(effect.bonus,7);assert.equal(effect.damageType,'fire');
 assert.equal(effect.masterySkill,'Rune Carving');
 assert.equal(effect.scope,'One local target: one fire-aspected explosive rune strike');
 assert.ok(effect.limits.includes('Only one local target is modeled; no deployed trap, step trigger, area blast, or invested-Qi scaling'));
 const cast=act(s,'ABILITY_EXECUTE',{name,targetId:'npc_001'});
 assert.equal(cast.gate.costs.Qi,20);
 assert.equal(cast.state.actors.pc_001.qi,s.actors.pc_001.qi-20);
 assert.ok(cast.state.actors.npc_001.hp<s.actors.npc_001.hp,'the local fire strike uses the normal combat resolver');
});

test('AC1-130 Ghost Face True Assassination v21 resolves one normal strike without invisibility or guaranteed lethality',async()=>{
 const name='Ghost Face True Assassination',policy=ABILITY_EFFECTS_POLICY_V21;
 for(const historicalPolicy of [ABILITY_EFFECTS_POLICY,ABILITY_EFFECTS_POLICY_V2,ABILITY_EFFECTS_POLICY_V3,ABILITY_EFFECTS_POLICY_V4,ABILITY_EFFECTS_POLICY_V5,ABILITY_EFFECTS_POLICY_V6,ABILITY_EFFECTS_POLICY_V7,ABILITY_EFFECTS_POLICY_V8,ABILITY_EFFECTS_POLICY_V9,ABILITY_EFFECTS_POLICY_V10,ABILITY_EFFECTS_POLICY_V11,ABILITY_EFFECTS_POLICY_V12,ABILITY_EFFECTS_POLICY_V13,ABILITY_EFFECTS_POLICY_V14,ABILITY_EFFECTS_POLICY_V15,ABILITY_EFFECTS_POLICY_V16,ABILITY_EFFECTS_POLICY_V17,ABILITY_EFFECTS_POLICY_V18,ABILITY_EFFECTS_POLICY_V19,ABILITY_EFFECTS_POLICY_V20]){
  const historical=await enabled(historicalPolicy);
  assert.equal(abilityEffectOptions(historical).some(row=>row.name===name),false,`${historicalPolicy} remains unchanged`);
  deny(historical,command('ABILITY_EXECUTE',{name,targetId:'npc_001'}),'ABILITY_EFFECT_UNSUPPORTED');
 }
 const s=await enabled(policy),sourceAbility=source.abilities[name];
 const effect=abilityEffectOptions(s).find(row=>row.name===name)?.effect;
 assert.equal(sourceAbility.bonus,6);assert.equal(sourceAbility.cooldown,12);
 assert.deepEqual(sourceAbility.requirements,[{type:'skill',amount:4,variable:'Stealth'},{type:'skill',amount:3,variable:'Movement Art'},{type:'skill',amount:35,variable:'Stealth'}]);
 assert.ok(effect);assert.equal(effect.kind,'strike');assert.equal(effect.target,'enemy');
 assert.equal(effect.bonus,6);assert.equal(effect.damageType,'physical');
 assert.equal(effect.masterySkill,'Stealth');
 assert.equal(effect.scope,'One local target: one normally rolled physical strike');
 assert.ok(effect.limits.includes('No invisibility, guaranteed lethality, or hundred-contract/secret-ritual acquisition gate is modeled'));
 const cast=act(s,'ABILITY_EXECUTE',{name,targetId:'npc_001'});
 assert.equal(cast.state.actors.pc_001.qi,s.actors.pc_001.qi,'the source declares no resource cost');
 assert.ok(cast.state.actors.npc_001.hp<s.actors.npc_001.hp,'the existing strike resolver handles the attack');
 assert.ok(cast.state.actors.npc_001.hp>0,'the source lethal claim is not guaranteed');
});

test('AC1-131 Qi Combustion v22 is one normal fire-aspected strike without dynamic Qi-burn scaling',async()=>{
 const name='Qi Combustion',policy=ABILITY_EFFECTS_POLICY_V22;
 for(const historicalPolicy of [ABILITY_EFFECTS_POLICY,ABILITY_EFFECTS_POLICY_V2,ABILITY_EFFECTS_POLICY_V3,ABILITY_EFFECTS_POLICY_V4,ABILITY_EFFECTS_POLICY_V5,ABILITY_EFFECTS_POLICY_V6,ABILITY_EFFECTS_POLICY_V7,ABILITY_EFFECTS_POLICY_V8,ABILITY_EFFECTS_POLICY_V9,ABILITY_EFFECTS_POLICY_V10,ABILITY_EFFECTS_POLICY_V11,ABILITY_EFFECTS_POLICY_V12,ABILITY_EFFECTS_POLICY_V13,ABILITY_EFFECTS_POLICY_V14,ABILITY_EFFECTS_POLICY_V15,ABILITY_EFFECTS_POLICY_V16,ABILITY_EFFECTS_POLICY_V17,ABILITY_EFFECTS_POLICY_V18,ABILITY_EFFECTS_POLICY_V19,ABILITY_EFFECTS_POLICY_V20,ABILITY_EFFECTS_POLICY_V21]){
  const historical=await enabled(historicalPolicy);
  assert.equal(abilityEffectOptions(historical).some(row=>row.name===name),false,`${historicalPolicy} remains unchanged`);
  deny(historical,command('ABILITY_EXECUTE',{name,targetId:'npc_001'}),'ABILITY_EFFECT_UNSUPPORTED');
 }
 const s=await enabled(policy),sourceAbility=source.abilities[name];
 const effect=abilityEffectOptions(s).find(row=>row.name===name)?.effect;
 assert.equal(sourceAbility.bonus,12);assert.equal(sourceAbility.cooldown,10);
 assert.deepEqual(sourceAbility.requirements,[{type:'skill',amount:14,variable:'Fire Qi Cultivation'},{type:'resource',amount:40,variable:'Qi'}]);
 assert.ok(effect);assert.equal(effect.kind,'strike');assert.equal(effect.target,'enemy');
 assert.equal(effect.bonus,12);assert.equal(effect.damageType,'fire');
 assert.equal(effect.masterySkill,'Fire Qi Cultivation');
 assert.equal(effect.scope,'One local target: one normally rolled fire-aspected Qi strike');
 assert.ok(effect.limits.includes('No per-point Qi burn scaling, post-use Qi exhaustion, or guaranteed fight-ending damage is modeled'));
 const cast=act(s,'ABILITY_EXECUTE',{name,targetId:'npc_001'});
 assert.equal(cast.gate.costs.Qi,40);
 assert.equal(cast.state.actors.pc_001.qi,s.actors.pc_001.qi-40);
 assert.ok(cast.state.actors.npc_001.hp<s.actors.npc_001.hp);
  assert.ok(cast.state.actors.npc_001.hp>0);
 });

test('AC1-132 Fate Whip - Destined Strike v23 uses one normal local hit without fate-line reach or guaranteed accuracy',async()=>{
 const name='Fate Whip - Destined Strike',policy='jianghu-ability-components-v23';
 for(const historicalPolicy of [ABILITY_EFFECTS_POLICY,ABILITY_EFFECTS_POLICY_V2,ABILITY_EFFECTS_POLICY_V3,ABILITY_EFFECTS_POLICY_V4,ABILITY_EFFECTS_POLICY_V5,ABILITY_EFFECTS_POLICY_V6,ABILITY_EFFECTS_POLICY_V7,ABILITY_EFFECTS_POLICY_V8,ABILITY_EFFECTS_POLICY_V9,ABILITY_EFFECTS_POLICY_V10,ABILITY_EFFECTS_POLICY_V11,ABILITY_EFFECTS_POLICY_V12,ABILITY_EFFECTS_POLICY_V13,ABILITY_EFFECTS_POLICY_V14,ABILITY_EFFECTS_POLICY_V15,ABILITY_EFFECTS_POLICY_V16,ABILITY_EFFECTS_POLICY_V17,ABILITY_EFFECTS_POLICY_V18,ABILITY_EFFECTS_POLICY_V19,ABILITY_EFFECTS_POLICY_V20,ABILITY_EFFECTS_POLICY_V21,ABILITY_EFFECTS_POLICY_V22]){
  const historical=await enabled(historicalPolicy);
  assert.equal(abilityEffectOptions(historical).some(row=>row.name===name),false,`${historicalPolicy} remains unchanged`);
  deny(historical,command('ABILITY_EXECUTE',{name,targetId:'npc_001'}),'ABILITY_EFFECT_UNSUPPORTED');
 }
 const s=await enabled(policy),sourceAbility=source.abilities[name];
 const effect=abilityEffectOptions(s).find(row=>row.name===name)?.effect;
 assert.equal(sourceAbility.bonus,13);assert.equal(sourceAbility.cooldown,6);
 assert.deepEqual(sourceAbility.requirements,[{type:'skill',amount:14,variable:'Whip Art'},{type:'attribute',amount:10,variable:'spirit'},{type:'resource',amount:40,variable:'Qi'}]);
 assert.ok(effect);assert.equal(effect.kind,'strike');assert.equal(effect.target,'enemy');
 assert.equal(effect.bonus,13);assert.equal(effect.damageType,'qi');
 assert.equal(effect.masterySkill,'Whip Art');
 assert.equal(effect.scope,'One local target: one normally rolled Qi-infused whip strike');
 assert.ok(effect.limits.includes('No fate-line reach, obstacle bypass, or guaranteed hit is modeled'));
 const cast=act(s,'ABILITY_EXECUTE',{name,targetId:'npc_001'});
 assert.equal(cast.gate.costs.Qi,40);
 assert.equal(cast.state.actors.pc_001.qi,s.actors.pc_001.qi-40);
 assert.ok(cast.state.actors.npc_001.hp<s.actors.npc_001.hp,'the existing strike resolver handles one local hit');
});

test('AC1-133 Dream Walking - Dream Strike v24 resolves one local Qi strike without dream reach or Willpower damage',async()=>{
 const name='Dream Walking - Dream Strike',policy='jianghu-ability-components-v24';
 for(const historicalPolicy of [ABILITY_EFFECTS_POLICY,ABILITY_EFFECTS_POLICY_V2,ABILITY_EFFECTS_POLICY_V3,ABILITY_EFFECTS_POLICY_V4,ABILITY_EFFECTS_POLICY_V5,ABILITY_EFFECTS_POLICY_V6,ABILITY_EFFECTS_POLICY_V7,ABILITY_EFFECTS_POLICY_V8,ABILITY_EFFECTS_POLICY_V9,ABILITY_EFFECTS_POLICY_V10,ABILITY_EFFECTS_POLICY_V11,ABILITY_EFFECTS_POLICY_V12,ABILITY_EFFECTS_POLICY_V13,ABILITY_EFFECTS_POLICY_V14,ABILITY_EFFECTS_POLICY_V15,ABILITY_EFFECTS_POLICY_V16,ABILITY_EFFECTS_POLICY_V17,ABILITY_EFFECTS_POLICY_V18,ABILITY_EFFECTS_POLICY_V19,ABILITY_EFFECTS_POLICY_V20,ABILITY_EFFECTS_POLICY_V21,ABILITY_EFFECTS_POLICY_V22,ABILITY_EFFECTS_POLICY_V23]){
  const historical=await enabled(historicalPolicy);
  assert.equal(abilityEffectOptions(historical).some(row=>row.name===name),false,`${historicalPolicy} remains unchanged`);
  deny(historical,command('ABILITY_EXECUTE',{name,targetId:'npc_001'}),'ABILITY_EFFECT_UNSUPPORTED');
 }
 const s=await enabled(policy),sourceAbility=source.abilities[name];
 const effect=abilityEffectOptions(s).find(row=>row.name===name)?.effect;
 assert.equal(sourceAbility.bonus,4);assert.equal(sourceAbility.cooldown,3);
 assert.deepEqual(sourceAbility.requirements,[{type:'skill',amount:5,variable:'Dream Walking'},{type:'resource',amount:3,variable:'Qi'}]);
 assert.ok(effect);assert.equal(effect.kind,'strike');assert.equal(effect.target,'enemy');
 assert.equal(effect.bonus,4);assert.equal(effect.damageType,'qi');
 assert.equal(effect.masterySkill,'Dream Walking');
 assert.equal(effect.scope,'One local target: one normally rolled Qi-disruption strike');
 assert.ok(effect.limits.includes('No dream-space reach, Willpower damage, or mental status effect is modeled'));
 const cast=act(s,'ABILITY_EXECUTE',{name,targetId:'npc_001'});
 assert.equal(cast.gate.costs.Qi,3);
 assert.equal(cast.state.actors.pc_001.qi,s.actors.pc_001.qi-3);
  assert.ok(cast.state.actors.npc_001.hp<s.actors.npc_001.hp,'the existing strike resolver handles one local hit');
 });

test('AC1-134 Spear Art - Skyfall v25 resolves one local Qi strike without crater or guaranteed lethality',async()=>{
 const name='Spear Art - Skyfall',policy='jianghu-ability-components-v25';
 for(const historicalPolicy of [ABILITY_EFFECTS_POLICY,ABILITY_EFFECTS_POLICY_V2,ABILITY_EFFECTS_POLICY_V3,ABILITY_EFFECTS_POLICY_V4,ABILITY_EFFECTS_POLICY_V5,ABILITY_EFFECTS_POLICY_V6,ABILITY_EFFECTS_POLICY_V7,ABILITY_EFFECTS_POLICY_V8,ABILITY_EFFECTS_POLICY_V9,ABILITY_EFFECTS_POLICY_V10,ABILITY_EFFECTS_POLICY_V11,ABILITY_EFFECTS_POLICY_V12,ABILITY_EFFECTS_POLICY_V13,ABILITY_EFFECTS_POLICY_V14,ABILITY_EFFECTS_POLICY_V15,ABILITY_EFFECTS_POLICY_V16,ABILITY_EFFECTS_POLICY_V17,ABILITY_EFFECTS_POLICY_V18,ABILITY_EFFECTS_POLICY_V19,ABILITY_EFFECTS_POLICY_V20,ABILITY_EFFECTS_POLICY_V21,ABILITY_EFFECTS_POLICY_V22,ABILITY_EFFECTS_POLICY_V23,ABILITY_EFFECTS_POLICY_V24]){
  const historical=await enabled(historicalPolicy);
  assert.equal(abilityEffectOptions(historical).some(row=>row.name===name),false,`${historicalPolicy} remains unchanged`);
  deny(historical,command('ABILITY_EXECUTE',{name,targetId:'npc_001'}),'ABILITY_EFFECT_UNSUPPORTED');
 }
 const s=await enabled(policy),sourceAbility=source.abilities[name];
 const effect=abilityEffectOptions(s).find(row=>row.name===name)?.effect;
 assert.equal(sourceAbility.bonus,11);assert.equal(sourceAbility.cooldown,6);
 assert.deepEqual(sourceAbility.requirements,[{type:'skill',amount:16,variable:'Spear Art'},{type:'attribute',amount:14,variable:'body'},{type:'resource',amount:40,variable:'Qi'}]);
 assert.ok(effect);assert.equal(effect.kind,'strike');assert.equal(effect.target,'enemy');
 assert.equal(effect.bonus,11);assert.equal(effect.damageType,'qi');
 assert.equal(effect.masterySkill,'Spear Art');
 assert.equal(effect.scope,'One local target: one normally rolled Qi spear strike');
 assert.ok(effect.limits.includes('No crater, clear-sky condition, or guaranteed lethal hit is modeled'));
 const cast=act(s,'ABILITY_EXECUTE',{name,targetId:'npc_001'});
 assert.equal(cast.gate.costs.Qi,40);
 assert.equal(cast.state.actors.pc_001.qi,s.actors.pc_001.qi-40);
  assert.ok(cast.state.actors.npc_001.hp<s.actors.npc_001.hp,'the existing strike resolver handles one local hit');
});

test('AC1-135 Water Flow Deflection v26 installs one bounded self ward without guaranteed evasion',async()=>{
 const name='Water Flow Deflection',policy=ABILITY_EFFECTS_POLICY_V26;
 for(const historicalPolicy of [ABILITY_EFFECTS_POLICY,ABILITY_EFFECTS_POLICY_V2,ABILITY_EFFECTS_POLICY_V3,ABILITY_EFFECTS_POLICY_V4,ABILITY_EFFECTS_POLICY_V5,ABILITY_EFFECTS_POLICY_V6,ABILITY_EFFECTS_POLICY_V7,ABILITY_EFFECTS_POLICY_V8,ABILITY_EFFECTS_POLICY_V9,ABILITY_EFFECTS_POLICY_V10,ABILITY_EFFECTS_POLICY_V11,ABILITY_EFFECTS_POLICY_V12,ABILITY_EFFECTS_POLICY_V13,ABILITY_EFFECTS_POLICY_V14,ABILITY_EFFECTS_POLICY_V15,ABILITY_EFFECTS_POLICY_V16,ABILITY_EFFECTS_POLICY_V17,ABILITY_EFFECTS_POLICY_V18,ABILITY_EFFECTS_POLICY_V19,ABILITY_EFFECTS_POLICY_V20,ABILITY_EFFECTS_POLICY_V21,ABILITY_EFFECTS_POLICY_V22,ABILITY_EFFECTS_POLICY_V23,ABILITY_EFFECTS_POLICY_V24,ABILITY_EFFECTS_POLICY_V25]){
  const historical=await enabled(historicalPolicy);
  assert.equal(abilityEffectOptions(historical).some(row=>row.name===name),false,`${historicalPolicy} remains unchanged`);
  deny(historical,command('ABILITY_EXECUTE',{name}),'ABILITY_EFFECT_UNSUPPORTED');
 }
 const s=await enabled(policy),sourceAbility=source.abilities[name];
 const effect=abilityEffectOptions(s).find(row=>row.name===name)?.effect;
 assert.equal(sourceAbility.bonus,5);assert.equal(sourceAbility.cooldown,2);
 assert.deepEqual(sourceAbility.requirements,[{type:'skill',amount:10,variable:'Water Qi Cultivation'},{type:'skill',amount:8,variable:'Movement Art'},{type:'resource',amount:15,variable:'Qi'}]);
 assert.ok(effect);assert.equal(effect.kind,'ward');assert.equal(effect.target,'self');
 assert.equal(effect.duration,1);assert.equal(effect.amount,5);assert.equal(effect.hits,1);
 assert.equal(effect.scope,'Self: one incoming hit absorbs up to 5 damage for 1 tick');
 assert.ok(effect.limits.includes('No guaranteed deflection or evasion is modeled'));
 assert.ok(effect.limits.includes('Any incoming damage type can consume this unfiltered one-hit ward'));
 assert.ok(effect.limits.includes('The source pre-strike intent-reading condition is not modeled'));
 const cast=act(s,'ABILITY_EXECUTE',{name});
 assert.equal(cast.gate.costs.Qi,15);
 assert.equal(cast.state.actors.pc_001.qi,s.actors.pc_001.qi-15);
 const ward=cast.state.abilityEffects.active.ward;
 assert.equal(ward.name,name);assert.equal(ward.hitsRemaining,1);
 const physical=clone(cast.state),physicalHit=absorbAbilityDefense(physical,'pc_001',9,ward.castTick+1,'physical');
 assert.deepEqual(physicalHit,{damage:4,absorbed:5,reduced:0});
 assert.equal(physical.abilityEffects.active.ward,undefined);
 const qi=clone(cast.state),qiHit=absorbAbilityDefense(qi,'pc_001',9,ward.castTick+1,'qi');
 assert.deepEqual(qiHit,{damage:4,absorbed:5,reduced:0},'the existing ward has no physical-only damage filter');
  assert.equal(qi.abilityEffects.active.ward,undefined);
 });

test('AC1-136 Hundred Meridian Shield v27 installs one Qi-filtered meridian ward',async()=>{
 const name='Hundred Meridian Shield',policy=ABILITY_EFFECTS_POLICY_V27;
 for(const historicalPolicy of [ABILITY_EFFECTS_POLICY,ABILITY_EFFECTS_POLICY_V2,ABILITY_EFFECTS_POLICY_V3,ABILITY_EFFECTS_POLICY_V4,ABILITY_EFFECTS_POLICY_V5,ABILITY_EFFECTS_POLICY_V6,ABILITY_EFFECTS_POLICY_V7,ABILITY_EFFECTS_POLICY_V8,ABILITY_EFFECTS_POLICY_V9,ABILITY_EFFECTS_POLICY_V10,ABILITY_EFFECTS_POLICY_V11,ABILITY_EFFECTS_POLICY_V12,ABILITY_EFFECTS_POLICY_V13,ABILITY_EFFECTS_POLICY_V14,ABILITY_EFFECTS_POLICY_V15,ABILITY_EFFECTS_POLICY_V16,ABILITY_EFFECTS_POLICY_V17,ABILITY_EFFECTS_POLICY_V18,ABILITY_EFFECTS_POLICY_V19,ABILITY_EFFECTS_POLICY_V20,ABILITY_EFFECTS_POLICY_V21,ABILITY_EFFECTS_POLICY_V22,ABILITY_EFFECTS_POLICY_V23,ABILITY_EFFECTS_POLICY_V24,ABILITY_EFFECTS_POLICY_V25,ABILITY_EFFECTS_POLICY_V26]){
  const historical=await enabled(historicalPolicy);
  assert.equal(abilityEffectOptions(historical).some(row=>row.name===name),false,`${historicalPolicy} remains unchanged`);
  deny(historical,command('ABILITY_EXECUTE',{name}),'ABILITY_EFFECT_UNSUPPORTED');
 }
 const s=await enabled(policy),sourceAbility=source.abilities[name];
 const effect=abilityEffectOptions(s).find(row=>row.name===name)?.effect;
 assert.equal(sourceAbility.bonus,12);assert.equal(sourceAbility.cooldown,10);
 assert.deepEqual(sourceAbility.requirements,[{type:'skill',amount:18,variable:'Qi Circulation'},{type:'attribute',amount:14,variable:'endurance'},{type:'resource',amount:50,variable:'Qi'}]);
 assert.ok(effect);assert.equal(effect.kind,'ward');assert.equal(effect.target,'self');
 assert.equal(effect.duration,1);assert.equal(effect.amount,12);assert.equal(effect.hits,1);
 assert.equal(effect.damageTypeFilter,'qi');
 assert.equal(effect.scope,'Self: one Qi-classified hit absorbs up to 12 damage for 1 tick');
 assert.ok(effect.limits.includes('No complete meridian network or overlapping shields are modeled'));
 assert.ok(effect.limits.includes('The resolver cannot isolate meridian-targeting techniques from other Qi-classified damage'));
 const cast=act(s,'ABILITY_EXECUTE',{name});
 assert.equal(cast.gate.costs.Qi,50);
 assert.equal(cast.state.actors.pc_001.qi,s.actors.pc_001.qi-50);
 const ward=cast.state.abilityEffects.active.ward;
 assert.equal(ward.name,name);assert.equal(ward.hitsRemaining,1);
 const physical=clone(cast.state),physicalHit=absorbAbilityDefense(physical,'pc_001',20,ward.castTick+1,'physical');
 assert.deepEqual(physicalHit,{damage:20,absorbed:0,reduced:0});
 assert.equal(physical.abilityEffects.active.ward.hitsRemaining,1,'physical damage is outside the Qi-classified filter');
 for(const damageType of ['qi','lightning','fire','ice']){
  const incoming=clone(cast.state),hit=absorbAbilityDefense(incoming,'pc_001',20,ward.castTick+1,damageType);
  assert.deepEqual(hit,{damage:8,absorbed:12,reduced:0},`${damageType} belongs to the runtime Qi-classified group`);
  assert.equal(incoming.abilityEffects.active.ward,undefined);
 }
});

test('AC1-137 Shaolin Mountain Does Not Move v28 roots one tick and guards one hit',async()=>{
 const name='Shaolin Mountain Does Not Move',policy=ABILITY_EFFECTS_POLICY_V28;
 for(const historicalPolicy of [ABILITY_EFFECTS_POLICY,ABILITY_EFFECTS_POLICY_V2,ABILITY_EFFECTS_POLICY_V3,ABILITY_EFFECTS_POLICY_V4,ABILITY_EFFECTS_POLICY_V5,ABILITY_EFFECTS_POLICY_V6,ABILITY_EFFECTS_POLICY_V7,ABILITY_EFFECTS_POLICY_V8,ABILITY_EFFECTS_POLICY_V9,ABILITY_EFFECTS_POLICY_V10,ABILITY_EFFECTS_POLICY_V11,ABILITY_EFFECTS_POLICY_V12,ABILITY_EFFECTS_POLICY_V13,ABILITY_EFFECTS_POLICY_V14,ABILITY_EFFECTS_POLICY_V15,ABILITY_EFFECTS_POLICY_V16,ABILITY_EFFECTS_POLICY_V17,ABILITY_EFFECTS_POLICY_V18,ABILITY_EFFECTS_POLICY_V19,ABILITY_EFFECTS_POLICY_V20,ABILITY_EFFECTS_POLICY_V21,ABILITY_EFFECTS_POLICY_V22,ABILITY_EFFECTS_POLICY_V23,ABILITY_EFFECTS_POLICY_V24,ABILITY_EFFECTS_POLICY_V25,ABILITY_EFFECTS_POLICY_V26,ABILITY_EFFECTS_POLICY_V27]){
  const historical=await enabled(historicalPolicy);
  assert.equal(abilityEffectOptions(historical).some(row=>row.name===name),false,`${historicalPolicy} remains unchanged`);
  deny(historical,command('ABILITY_EXECUTE',{name}),'ABILITY_EFFECT_UNSUPPORTED');
 }
 const s=await enabled(policy),sourceAbility=source.abilities[name];
 const effect=abilityEffectOptions(s).find(row=>row.name===name)?.effect;
 assert.equal(sourceAbility.bonus,22);assert.equal(sourceAbility.cooldown,10);
 assert.deepEqual(sourceAbility.requirements,[{type:'skill',amount:20,variable:'Fist Technique'},{type:'skill',amount:15,variable:'Earth Qi Cultivation'},{type:'resource',amount:60,variable:'Qi'}]);
 assert.ok(effect);assert.equal(effect.kind,'ward');assert.equal(effect.target,'self');
 assert.equal(effect.duration,1);assert.equal(effect.amount,22);assert.equal(effect.hits,1);assert.equal(effect.rooted,true);
 assert.equal(effect.scope,'Self: rooted for 1 tick; one incoming hit absorbs up to 22 damage');
 assert.ok(effect.limits.includes('22 absorption is a local cap derived from source bonus; source gives no amount'));
 assert.ok(effect.limits.includes('One-tick duration is a local bound because the source gives no exact duration'));
 assert.ok(effect.limits.includes('No below-Earth-Realm immovability or knockdown prevention is modeled'));
 const cast=act(s,'ABILITY_EXECUTE',{name});
 assert.equal(cast.gate.costs.Qi,60);
 assert.equal(cast.state.actors.pc_001.qi,s.actors.pc_001.qi-60);
 const ward=cast.state.abilityEffects.active.ward;
 assert.equal(ward.name,name);assert.equal(ward.hitsRemaining,1);
 assert.equal(abilityMovementBlocked(cast.state,'pc_001'),true);
 const hitState=clone(cast.state),hit=absorbAbilityDefense(hitState,'pc_001',30,ward.castTick+1,'physical');
 assert.deepEqual(hit,{damage:8,absorbed:22,reduced:0});
 assert.equal(hitState.abilityEffects.active.ward,undefined);
 assert.equal(abilityMovementBlocked(hitState,'pc_001'),false,'consuming the single ward releases the rooted stance');
});

test('AC1-138 Wind Dao - Severing Calm v29 resolves one bounded Qi blade strike',async()=>{
 const name='Wind Dao - Severing Calm',policy=ABILITY_EFFECTS_POLICY_V29;
 for(const historicalPolicy of [ABILITY_EFFECTS_POLICY,ABILITY_EFFECTS_POLICY_V2,ABILITY_EFFECTS_POLICY_V3,ABILITY_EFFECTS_POLICY_V4,ABILITY_EFFECTS_POLICY_V5,ABILITY_EFFECTS_POLICY_V6,ABILITY_EFFECTS_POLICY_V7,ABILITY_EFFECTS_POLICY_V8,ABILITY_EFFECTS_POLICY_V9,ABILITY_EFFECTS_POLICY_V10,ABILITY_EFFECTS_POLICY_V11,ABILITY_EFFECTS_POLICY_V12,ABILITY_EFFECTS_POLICY_V13,ABILITY_EFFECTS_POLICY_V14,ABILITY_EFFECTS_POLICY_V15,ABILITY_EFFECTS_POLICY_V16,ABILITY_EFFECTS_POLICY_V17,ABILITY_EFFECTS_POLICY_V18,ABILITY_EFFECTS_POLICY_V19,ABILITY_EFFECTS_POLICY_V20,ABILITY_EFFECTS_POLICY_V21,ABILITY_EFFECTS_POLICY_V22,ABILITY_EFFECTS_POLICY_V23,ABILITY_EFFECTS_POLICY_V24,ABILITY_EFFECTS_POLICY_V25,ABILITY_EFFECTS_POLICY_V26,ABILITY_EFFECTS_POLICY_V27,ABILITY_EFFECTS_POLICY_V28]){
  const historical=await enabled(historicalPolicy);
  assert.equal(abilityEffectOptions(historical).some(row=>row.name===name),false,`${historicalPolicy} remains unchanged`);
  deny(historical,command('ABILITY_EXECUTE',{name,targetId:'npc_001'}),'ABILITY_EFFECT_UNSUPPORTED');
 }
 const s=await enabled(policy),sourceAbility=source.abilities[name];
 const effect=abilityEffectOptions(s).find(row=>row.name===name)?.effect;
 assert.equal(sourceAbility.bonus,13);assert.equal(sourceAbility.cooldown,10);
 assert.deepEqual(sourceAbility.requirements,[{type:'skill',amount:18,variable:'Wind Qi Cultivation'},{type:'attribute',amount:14,variable:'comprehension'},{type:'resource',amount:45,variable:'Qi'}]);
 assert.ok(effect);assert.equal(effect.kind,'strike');assert.equal(effect.target,'enemy');
 assert.equal(effect.bonus,13);assert.equal(effect.damageType,'qi');assert.equal(effect.masterySkill,'Wind Qi Cultivation');
 assert.equal(effect.scope,'One local target: one normally rolled Qi blade strike');
 assert.ok(effect.limits.includes('No charge-up period or variable release-power scaling is modeled'));
 assert.ok(effect.limits.includes('Wind-specific damage is represented as ordinary Qi-classified damage'));
 assert.ok(effect.limits.includes('No guaranteed cut-through or defense bypass is modeled'));
 const cast=act(s,'ABILITY_EXECUTE',{name,targetId:'npc_001'},20);
 assert.equal(cast.gate.costs.Qi,45);
 assert.equal(cast.state.actors.pc_001.qi,s.actors.pc_001.qi-45);
 assert.ok(cast.state.actors.npc_001.hp< s.actors.npc_001.hp,'the normally rolled Qi strike can damage one local target');
 assert.equal(cast.state.sourceSystems.lastUsed[name],cast.state.logicalTick);
});

test('AC1-139 God-Cleaving Sword Intent v30 resolves one bounded Qi sword strike',async()=>{
 const name='God-Cleaving Sword Intent',policy=ABILITY_EFFECTS_POLICY_V30;
 for(const historicalPolicy of [ABILITY_EFFECTS_POLICY,ABILITY_EFFECTS_POLICY_V2,ABILITY_EFFECTS_POLICY_V3,ABILITY_EFFECTS_POLICY_V4,ABILITY_EFFECTS_POLICY_V5,ABILITY_EFFECTS_POLICY_V6,ABILITY_EFFECTS_POLICY_V7,ABILITY_EFFECTS_POLICY_V8,ABILITY_EFFECTS_POLICY_V9,ABILITY_EFFECTS_POLICY_V10,ABILITY_EFFECTS_POLICY_V11,ABILITY_EFFECTS_POLICY_V12,ABILITY_EFFECTS_POLICY_V13,ABILITY_EFFECTS_POLICY_V14,ABILITY_EFFECTS_POLICY_V15,ABILITY_EFFECTS_POLICY_V16,ABILITY_EFFECTS_POLICY_V17,ABILITY_EFFECTS_POLICY_V18,ABILITY_EFFECTS_POLICY_V19,ABILITY_EFFECTS_POLICY_V20,ABILITY_EFFECTS_POLICY_V21,ABILITY_EFFECTS_POLICY_V22,ABILITY_EFFECTS_POLICY_V23,ABILITY_EFFECTS_POLICY_V24,ABILITY_EFFECTS_POLICY_V25,ABILITY_EFFECTS_POLICY_V26,ABILITY_EFFECTS_POLICY_V27,ABILITY_EFFECTS_POLICY_V28,ABILITY_EFFECTS_POLICY_V29]){
  const historical=await enabled(historicalPolicy);
  assert.equal(abilityEffectOptions(historical).some(row=>row.name===name),false,`${historicalPolicy} remains unchanged`);
  deny(historical,command('ABILITY_EXECUTE',{name,targetId:'npc_001'}),'ABILITY_EFFECT_UNSUPPORTED');
 }
 const s=await enabled(policy),sourceAbility=source.abilities[name];
 const effect=abilityEffectOptions(s).find(row=>row.name===name)?.effect;
 assert.equal(sourceAbility.bonus,20);assert.equal(sourceAbility.cooldown,25);
 assert.deepEqual(sourceAbility.requirements,[{type:'skill',amount:30,variable:'Sword Art'},{type:'attribute',amount:20,variable:'spirit'},{type:'resource',amount:100,variable:'Qi'}]);
 assert.ok(effect);assert.equal(effect.kind,'strike');assert.equal(effect.target,'enemy');
 assert.equal(effect.bonus,20);assert.equal(effect.damageType,'qi');assert.equal(effect.masterySkill,'Sword Art');
 assert.equal(effect.scope,'One local target: one normally rolled Qi sword strike');
 assert.ok(effect.limits.includes('No realm-boundary or divine Qi severing is modeled'));
 assert.ok(effect.limits.includes('No god-manifestation damage is modeled'));
 assert.ok(effect.limits.includes('No block bypass or defense piercing is modeled; ordinary strike and mitigation rules still apply'));
 const cast=act(s,'ABILITY_EXECUTE',{name,targetId:'npc_001'},20);
 assert.equal(cast.gate.costs.Qi,100);
 assert.equal(cast.state.actors.pc_001.qi,s.actors.pc_001.qi-100);
 assert.ok(cast.state.actors.npc_001.hp<s.actors.npc_001.hp,'the normally rolled Qi strike can damage one local target');
 assert.equal(cast.state.sourceSystems.lastUsed[name],cast.state.logicalTick);
});

test('AC1-140 Blade Catch v31 installs one bounded one-hit ward',async()=>{
 const name='Blade Catch',policy=ABILITY_EFFECTS_POLICY_V31;
 for(const historicalPolicy of [ABILITY_EFFECTS_POLICY,ABILITY_EFFECTS_POLICY_V2,ABILITY_EFFECTS_POLICY_V3,ABILITY_EFFECTS_POLICY_V4,ABILITY_EFFECTS_POLICY_V5,ABILITY_EFFECTS_POLICY_V6,ABILITY_EFFECTS_POLICY_V7,ABILITY_EFFECTS_POLICY_V8,ABILITY_EFFECTS_POLICY_V9,ABILITY_EFFECTS_POLICY_V10,ABILITY_EFFECTS_POLICY_V11,ABILITY_EFFECTS_POLICY_V12,ABILITY_EFFECTS_POLICY_V13,ABILITY_EFFECTS_POLICY_V14,ABILITY_EFFECTS_POLICY_V15,ABILITY_EFFECTS_POLICY_V16,ABILITY_EFFECTS_POLICY_V17,ABILITY_EFFECTS_POLICY_V18,ABILITY_EFFECTS_POLICY_V19,ABILITY_EFFECTS_POLICY_V20,ABILITY_EFFECTS_POLICY_V21,ABILITY_EFFECTS_POLICY_V22,ABILITY_EFFECTS_POLICY_V23,ABILITY_EFFECTS_POLICY_V24,ABILITY_EFFECTS_POLICY_V25,ABILITY_EFFECTS_POLICY_V26,ABILITY_EFFECTS_POLICY_V27,ABILITY_EFFECTS_POLICY_V28,ABILITY_EFFECTS_POLICY_V29,ABILITY_EFFECTS_POLICY_V30]){
  const historical=await enabled(historicalPolicy);
  assert.equal(abilityEffectOptions(historical).some(row=>row.name===name),false,`${historicalPolicy} remains unchanged`);
  deny(historical,command('ABILITY_EXECUTE',{name}),'ABILITY_EFFECT_UNSUPPORTED');
 }
 const s=await enabled(policy),sourceAbility=source.abilities[name];
 const effect=abilityEffectOptions(s).find(row=>row.name===name)?.effect;
 assert.equal(sourceAbility.bonus,6);assert.equal(sourceAbility.cooldown,2);
 assert.deepEqual(sourceAbility.requirements,[{type:'skill',amount:8,variable:'Fist Technique'},{type:'attribute',amount:10,variable:'agility'},{type:'resource',amount:15,variable:'Qi'}]);
 assert.ok(effect);assert.equal(effect.kind,'ward');assert.equal(effect.target,'self');
 assert.equal(effect.duration,1);assert.equal(effect.amount,6);assert.equal(effect.hits,1);
 assert.equal(effect.damageTypeFilter,undefined);
 assert.equal(effect.scope,'Self: one incoming hit absorbs up to 6 damage for 1 tick');
 assert.ok(effect.limits.includes('The ward cannot identify bladed weapons among incoming attacks; any damage type can consume it'));
 assert.ok(effect.limits.includes('No attacker-momentum counterattack or weapon disarm is modeled'));
 assert.ok(effect.limits.includes('One-tick duration and 6-damage cap are local bounds'));
 const cast=act(s,'ABILITY_EXECUTE',{name});
 assert.equal(cast.gate.costs.Qi,15);
 assert.equal(cast.state.actors.pc_001.qi,s.actors.pc_001.qi-15);
 assert.equal(cast.state.logicalTick,s.logicalTick+1);
 assert.equal(cast.state.sourceSystems.lastUsed[name],cast.state.logicalTick);
 assert.deepEqual(absorbAbilityDefense(cast.state,'pc_001',15,cast.state.logicalTick+1,'physical'),{damage:9,absorbed:6,reduced:0});
 assert.equal(cast.state.abilityEffects.active.ward,undefined);
 const qiCast=act(await enabled(policy),'ABILITY_EXECUTE',{name});
 assert.deepEqual(absorbAbilityDefense(qiCast.state,'pc_001',8,qiCast.state.logicalTick+1,'qi'),{damage:2,absorbed:6,reduced:0});
});

test('AC1-141 Shield-Spear Combination v32 resolves one local stagger-producing strike',async()=>{
 const name='Shield-Spear Combination',policy=ABILITY_EFFECTS_POLICY_V32;
 for(const historicalPolicy of [ABILITY_EFFECTS_POLICY,ABILITY_EFFECTS_POLICY_V2,ABILITY_EFFECTS_POLICY_V3,ABILITY_EFFECTS_POLICY_V4,ABILITY_EFFECTS_POLICY_V5,ABILITY_EFFECTS_POLICY_V6,ABILITY_EFFECTS_POLICY_V7,ABILITY_EFFECTS_POLICY_V8,ABILITY_EFFECTS_POLICY_V9,ABILITY_EFFECTS_POLICY_V10,ABILITY_EFFECTS_POLICY_V11,ABILITY_EFFECTS_POLICY_V12,ABILITY_EFFECTS_POLICY_V13,ABILITY_EFFECTS_POLICY_V14,ABILITY_EFFECTS_POLICY_V15,ABILITY_EFFECTS_POLICY_V16,ABILITY_EFFECTS_POLICY_V17,ABILITY_EFFECTS_POLICY_V18,ABILITY_EFFECTS_POLICY_V19,ABILITY_EFFECTS_POLICY_V20,ABILITY_EFFECTS_POLICY_V21,ABILITY_EFFECTS_POLICY_V22,ABILITY_EFFECTS_POLICY_V23,ABILITY_EFFECTS_POLICY_V24,ABILITY_EFFECTS_POLICY_V25,ABILITY_EFFECTS_POLICY_V26,ABILITY_EFFECTS_POLICY_V27,ABILITY_EFFECTS_POLICY_V28,ABILITY_EFFECTS_POLICY_V29,ABILITY_EFFECTS_POLICY_V30,ABILITY_EFFECTS_POLICY_V31]){
  const historical=await enabled(historicalPolicy);
  assert.equal(abilityEffectOptions(historical).some(row=>row.name===name),false,`${historicalPolicy} remains unchanged`);
  deny(historical,command('ABILITY_EXECUTE',{name,targetId:'npc_001'}),'ABILITY_EFFECT_UNSUPPORTED');
 }
 const s=await enabled(policy),sourceAbility=source.abilities[name];
 const effect=abilityEffectOptions(s).find(row=>row.name===name)?.effect;
 assert.equal(sourceAbility.bonus,5);assert.equal(sourceAbility.cooldown,6);
 assert.deepEqual(sourceAbility.requirements,[{type:'skill',amount:6,variable:'Formation Tactics'},{type:'resource',amount:8,variable:'Qi'}]);
 assert.ok(effect);assert.equal(effect.kind,'strike');assert.equal(effect.target,'enemy');
 assert.equal(effect.bonus,5);assert.equal(effect.damageType,'physical');assert.equal(effect.masterySkill,'Formation Tactics');
 assert.equal(effect.duration,1);assert.equal(effect.hit,-2);
 assert.equal(effect.scope,'One local target: one normally rolled physical shield-spear strike and brief stagger');
 assert.ok(effect.limits.includes('One local strike stands in for the shield bash and spear thrust; two distinct hits are not modeled'));
 assert.ok(effect.limits.includes('Formation synchronization and resonance scaling from multiple soldiers are not modeled'));
 assert.ok(effect.limits.includes('One-tick stagger and -2 hit penalty are local bounds'));
 const cast=act(s,'ABILITY_EXECUTE',{name,targetId:'npc_001'},20);
 assert.equal(cast.gate.costs.Qi,8);
 assert.equal(cast.state.actors.pc_001.qi,s.actors.pc_001.qi-8);
 assert.ok(cast.state.actors.npc_001.hp<s.actors.npc_001.hp);
 assert.deepEqual(abilityCombatModifiers(cast.state,'npc_001','pc_001'),{hit:-2,defense:0});
 assert.equal(cast.state.abilityEffects.active.weaken.expiresAt,cast.state.logicalTick+1);
 assert.equal(cast.state.sourceSystems.lastUsed[name],cast.state.logicalTick);
});

test('AC1-142 Axe Art - Thundersplit v33 resolves one bounded local lightning strike',async()=>{
 const name='Axe Art - Thundersplit',policy=ABILITY_EFFECTS_POLICY_V33;
 for(const historicalPolicy of [ABILITY_EFFECTS_POLICY,ABILITY_EFFECTS_POLICY_V2,ABILITY_EFFECTS_POLICY_V3,ABILITY_EFFECTS_POLICY_V4,ABILITY_EFFECTS_POLICY_V5,ABILITY_EFFECTS_POLICY_V6,ABILITY_EFFECTS_POLICY_V7,ABILITY_EFFECTS_POLICY_V8,ABILITY_EFFECTS_POLICY_V9,ABILITY_EFFECTS_POLICY_V10,ABILITY_EFFECTS_POLICY_V11,ABILITY_EFFECTS_POLICY_V12,ABILITY_EFFECTS_POLICY_V13,ABILITY_EFFECTS_POLICY_V14,ABILITY_EFFECTS_POLICY_V15,ABILITY_EFFECTS_POLICY_V16,ABILITY_EFFECTS_POLICY_V17,ABILITY_EFFECTS_POLICY_V18,ABILITY_EFFECTS_POLICY_V19,ABILITY_EFFECTS_POLICY_V20,ABILITY_EFFECTS_POLICY_V21,ABILITY_EFFECTS_POLICY_V22,ABILITY_EFFECTS_POLICY_V23,ABILITY_EFFECTS_POLICY_V24,ABILITY_EFFECTS_POLICY_V25,ABILITY_EFFECTS_POLICY_V26,ABILITY_EFFECTS_POLICY_V27,ABILITY_EFFECTS_POLICY_V28,ABILITY_EFFECTS_POLICY_V29,ABILITY_EFFECTS_POLICY_V30,ABILITY_EFFECTS_POLICY_V31,ABILITY_EFFECTS_POLICY_V32]){
  const historical=await enabled(historicalPolicy);
  assert.equal(abilityEffectOptions(historical).some(row=>row.name===name),false,`${historicalPolicy} remains unchanged`);
  deny(historical,command('ABILITY_EXECUTE',{name,targetId:'npc_001'}),'ABILITY_EFFECT_UNSUPPORTED');
 }
 const s=await enabled(policy),sourceAbility=source.abilities[name];
 const effect=abilityEffectOptions(s).find(row=>row.name===name)?.effect;
 assert.equal(sourceAbility.bonus,4);assert.equal(sourceAbility.cooldown,3);
 assert.deepEqual(sourceAbility.requirements,[{type:'skill',amount:5,variable:'Axe Art'},{type:'skill',amount:1,variable:'Lightning Qi Cultivation'}]);
 assert.ok(effect);assert.equal(effect.kind,'strike');assert.equal(effect.target,'enemy');
 assert.equal(effect.bonus,4);assert.equal(effect.damageType,'lightning');assert.equal(effect.masterySkill,'Axe Art');
 assert.equal(effect.duration,1);assert.equal(effect.hit,-2);
 assert.equal(effect.scope,'One local target: one normally rolled lightning axe strike and brief stagger');
 assert.ok(effect.limits.includes('No ground-generated discharge line or multiple-target path is modeled'));
 assert.ok(effect.limits.includes('One-tick stagger and -2 hit penalty are local bounds'));
 const cast=act(s,'ABILITY_EXECUTE',{name,targetId:'npc_001'},20);
 assert.deepEqual(cast.gate.costs,{});
 assert.equal(cast.state.actors.pc_001.qi,s.actors.pc_001.qi,'the source declares no Qi cost');
 assert.ok(cast.state.actors.npc_001.hp<s.actors.npc_001.hp);
 assert.deepEqual(abilityCombatModifiers(cast.state,'npc_001','pc_001'),{hit:-2,defense:0});
 assert.equal(cast.state.abilityEffects.active.weaken.expiresAt,cast.state.logicalTick+1);
 assert.equal(cast.state.sourceSystems.lastUsed[name],cast.state.logicalTick);
});

test('AC1-143 Hammer Art - Thunder Quake Slam v34 resolves one local physical strike',async()=>{
 const name='Hammer Art - Thunder Quake Slam',policy=ABILITY_EFFECTS_POLICY_V34;
 for(const historicalPolicy of [ABILITY_EFFECTS_POLICY,ABILITY_EFFECTS_POLICY_V2,ABILITY_EFFECTS_POLICY_V3,ABILITY_EFFECTS_POLICY_V4,ABILITY_EFFECTS_POLICY_V5,ABILITY_EFFECTS_POLICY_V6,ABILITY_EFFECTS_POLICY_V7,ABILITY_EFFECTS_POLICY_V8,ABILITY_EFFECTS_POLICY_V9,ABILITY_EFFECTS_POLICY_V10,ABILITY_EFFECTS_POLICY_V11,ABILITY_EFFECTS_POLICY_V12,ABILITY_EFFECTS_POLICY_V13,ABILITY_EFFECTS_POLICY_V14,ABILITY_EFFECTS_POLICY_V15,ABILITY_EFFECTS_POLICY_V16,ABILITY_EFFECTS_POLICY_V17,ABILITY_EFFECTS_POLICY_V18,ABILITY_EFFECTS_POLICY_V19,ABILITY_EFFECTS_POLICY_V20,ABILITY_EFFECTS_POLICY_V21,ABILITY_EFFECTS_POLICY_V22,ABILITY_EFFECTS_POLICY_V23,ABILITY_EFFECTS_POLICY_V24,ABILITY_EFFECTS_POLICY_V25,ABILITY_EFFECTS_POLICY_V26,ABILITY_EFFECTS_POLICY_V27,ABILITY_EFFECTS_POLICY_V28,ABILITY_EFFECTS_POLICY_V29,ABILITY_EFFECTS_POLICY_V30,ABILITY_EFFECTS_POLICY_V31,ABILITY_EFFECTS_POLICY_V32,ABILITY_EFFECTS_POLICY_V33]){
  const historical=await enabled(historicalPolicy);
  assert.equal(abilityEffectOptions(historical).some(row=>row.name===name),false,`${historicalPolicy} remains unchanged`);
  deny(historical,command('ABILITY_EXECUTE',{name,targetId:'npc_001'}),'ABILITY_EFFECT_UNSUPPORTED');
 }
 const s=await enabled(policy),sourceAbility=source.abilities[name];
 const effect=abilityEffectOptions(s).find(row=>row.name===name)?.effect;
 assert.equal(sourceAbility.bonus,14);assert.equal(sourceAbility.cooldown,7);
 assert.deepEqual(sourceAbility.requirements,[{type:'skill',amount:14,variable:'Hammer Art'},{type:'attribute',amount:12,variable:'body'},{type:'resource',amount:40,variable:'Qi'}]);
 assert.ok(effect);assert.equal(effect.kind,'strike');assert.equal(effect.target,'enemy');
 assert.equal(effect.bonus,14);assert.equal(effect.damageType,'physical');assert.equal(effect.masterySkill,'Hammer Art');
 assert.equal(effect.duration,0);assert.equal(effect.hit,0);
 assert.equal(effect.scope,'One local target: one normally rolled physical hammer strike');
 assert.ok(effect.limits.includes('No earthquake, area knockdown, or ground-traveling shockwave is modeled'));
 assert.ok(effect.limits.includes('No aerial-defense bypass or region-wide sound effect is modeled'));
 const cast=act(s,'ABILITY_EXECUTE',{name,targetId:'npc_001'},20);
 assert.deepEqual(cast.gate.costs,{Qi:40});
 assert.equal(cast.state.actors.pc_001.qi,s.actors.pc_001.qi-40);
 assert.ok(cast.state.actors.npc_001.hp<s.actors.npc_001.hp);
 assert.deepEqual(abilityCombatModifiers(cast.state,'npc_001','pc_001'),{hit:0,defense:0});
 assert.equal(cast.state.abilityEffects.active.weaken,undefined);
 assert.equal(cast.state.sourceSystems.lastUsed[name],cast.state.logicalTick);
});

test('AC1-144 Fist Art - Qi Shockwave Punch v35 resolves one bounded local Qi strike',async()=>{
 const name='Fist Art - Qi Shockwave Punch',policy=ABILITY_EFFECTS_POLICY_V35;
 for(const historicalPolicy of [ABILITY_EFFECTS_POLICY,ABILITY_EFFECTS_POLICY_V2,ABILITY_EFFECTS_POLICY_V3,ABILITY_EFFECTS_POLICY_V4,ABILITY_EFFECTS_POLICY_V5,ABILITY_EFFECTS_POLICY_V6,ABILITY_EFFECTS_POLICY_V7,ABILITY_EFFECTS_POLICY_V8,ABILITY_EFFECTS_POLICY_V9,ABILITY_EFFECTS_POLICY_V10,ABILITY_EFFECTS_POLICY_V11,ABILITY_EFFECTS_POLICY_V12,ABILITY_EFFECTS_POLICY_V13,ABILITY_EFFECTS_POLICY_V14,ABILITY_EFFECTS_POLICY_V15,ABILITY_EFFECTS_POLICY_V16,ABILITY_EFFECTS_POLICY_V17,ABILITY_EFFECTS_POLICY_V18,ABILITY_EFFECTS_POLICY_V19,ABILITY_EFFECTS_POLICY_V20,ABILITY_EFFECTS_POLICY_V21,ABILITY_EFFECTS_POLICY_V22,ABILITY_EFFECTS_POLICY_V23,ABILITY_EFFECTS_POLICY_V24,ABILITY_EFFECTS_POLICY_V25,ABILITY_EFFECTS_POLICY_V26,ABILITY_EFFECTS_POLICY_V27,ABILITY_EFFECTS_POLICY_V28,ABILITY_EFFECTS_POLICY_V29,ABILITY_EFFECTS_POLICY_V30,ABILITY_EFFECTS_POLICY_V31,ABILITY_EFFECTS_POLICY_V32,ABILITY_EFFECTS_POLICY_V33,ABILITY_EFFECTS_POLICY_V34]){
  const historical=await enabled(historicalPolicy);
  assert.equal(abilityEffectOptions(historical).some(row=>row.name===name),false,`${historicalPolicy} remains unchanged`);
  deny(historical,command('ABILITY_EXECUTE',{name,targetId:'npc_001'}),'ABILITY_EFFECT_UNSUPPORTED');
 }
 const s=await enabled(policy),sourceAbility=source.abilities[name];
 const effect=abilityEffectOptions(s).find(row=>row.name===name)?.effect;
 assert.equal(sourceAbility.bonus,16);assert.equal(sourceAbility.cooldown,8);
 assert.deepEqual(sourceAbility.requirements,[{type:'skill',amount:20,variable:'Fist Technique'},{type:'attribute',amount:14,variable:'body'},{type:'resource',amount:60,variable:'Qi'}]);
 assert.ok(effect);assert.equal(effect.kind,'strike');assert.equal(effect.target,'enemy');
 assert.equal(effect.bonus,16);assert.equal(effect.damageType,'qi');assert.equal(effect.masterySkill,'Fist Technique');
 assert.equal(effect.duration,0);assert.equal(effect.hit,0);
 assert.equal(effect.scope,'One local target: one normally rolled Qi fist strike');
 assert.ok(effect.limits.includes('No spherical shockwave or multi-target area effect is modeled'));
 assert.ok(effect.limits.includes('No solid-object penetration is modeled'));
 assert.ok(effect.limits.includes('Arm distortion and meridian-recoil injury are not simulated'));
 const cast=act(s,'ABILITY_EXECUTE',{name,targetId:'npc_001'},20);
 assert.deepEqual(cast.gate.costs,{Qi:60});
 assert.equal(cast.state.actors.pc_001.qi,s.actors.pc_001.qi-60);
 assert.ok(cast.state.actors.npc_001.hp<s.actors.npc_001.hp);
 assert.deepEqual(abilityCombatModifiers(cast.state,'npc_001','pc_001'),{hit:0,defense:0});
 assert.equal(cast.state.abilityEffects.active.weaken,undefined);
 assert.equal(cast.state.sourceSystems.lastUsed[name],cast.state.logicalTick);
});

test('AC1-145 Whirlpool Spear - Vortex Pull Thrust v36 resolves one local spear thrust',async()=>{
 const name='Whirlpool Spear - Vortex Pull Thrust',policy=ABILITY_EFFECTS_POLICY_V36;
 for(const historicalPolicy of [ABILITY_EFFECTS_POLICY,ABILITY_EFFECTS_POLICY_V2,ABILITY_EFFECTS_POLICY_V3,ABILITY_EFFECTS_POLICY_V4,ABILITY_EFFECTS_POLICY_V5,ABILITY_EFFECTS_POLICY_V6,ABILITY_EFFECTS_POLICY_V7,ABILITY_EFFECTS_POLICY_V8,ABILITY_EFFECTS_POLICY_V9,ABILITY_EFFECTS_POLICY_V10,ABILITY_EFFECTS_POLICY_V11,ABILITY_EFFECTS_POLICY_V12,ABILITY_EFFECTS_POLICY_V13,ABILITY_EFFECTS_POLICY_V14,ABILITY_EFFECTS_POLICY_V15,ABILITY_EFFECTS_POLICY_V16,ABILITY_EFFECTS_POLICY_V17,ABILITY_EFFECTS_POLICY_V18,ABILITY_EFFECTS_POLICY_V19,ABILITY_EFFECTS_POLICY_V20,ABILITY_EFFECTS_POLICY_V21,ABILITY_EFFECTS_POLICY_V22,ABILITY_EFFECTS_POLICY_V23,ABILITY_EFFECTS_POLICY_V24,ABILITY_EFFECTS_POLICY_V25,ABILITY_EFFECTS_POLICY_V26,ABILITY_EFFECTS_POLICY_V27,ABILITY_EFFECTS_POLICY_V28,ABILITY_EFFECTS_POLICY_V29,ABILITY_EFFECTS_POLICY_V30,ABILITY_EFFECTS_POLICY_V31,ABILITY_EFFECTS_POLICY_V32,ABILITY_EFFECTS_POLICY_V33,ABILITY_EFFECTS_POLICY_V34,ABILITY_EFFECTS_POLICY_V35]){
  const historical=await enabled(historicalPolicy);
  assert.equal(abilityEffectOptions(historical).some(row=>row.name===name),false,`${historicalPolicy} remains unchanged`);
  deny(historical,command('ABILITY_EXECUTE',{name,targetId:'npc_001'}),'ABILITY_EFFECT_UNSUPPORTED');
 }
 const s=await enabled(policy),sourceAbility=source.abilities[name];
 const effect=abilityEffectOptions(s).find(row=>row.name===name)?.effect;
 assert.equal(sourceAbility.bonus,10);assert.equal(sourceAbility.cooldown,4);
 assert.deepEqual(sourceAbility.requirements,[{type:'skill',amount:10,variable:'Spear Art'},{type:'resource',amount:25,variable:'Qi'}]);
 assert.ok(effect);assert.equal(effect.kind,'strike');assert.equal(effect.target,'enemy');
 assert.equal(effect.bonus,10);assert.equal(effect.damageType,'physical');assert.equal(effect.masterySkill,'Spear Art');
 assert.equal(effect.duration,0);assert.equal(effect.hit,0);
 assert.equal(effect.scope,'One local target: one normally rolled physical spear thrust');
 assert.ok(effect.limits.includes('No vacuum pull, forced movement, or strength-based escape is modeled'));
 assert.ok(effect.limits.includes('Only one already-local target is modeled'));
 const cast=act(s,'ABILITY_EXECUTE',{name,targetId:'npc_001'},20);
 assert.deepEqual(cast.gate.costs,{Qi:25});
 assert.equal(cast.state.actors.pc_001.qi,s.actors.pc_001.qi-25);
 assert.ok(cast.state.actors.npc_001.hp<s.actors.npc_001.hp);
 assert.deepEqual(abilityCombatModifiers(cast.state,'npc_001','pc_001'),{hit:0,defense:0});
 assert.equal(cast.state.abilityEffects.active.weaken,undefined);
 assert.equal(cast.state.sourceSystems.lastUsed[name],cast.state.logicalTick);
});

test('AC1-146 Hammer Art - Earthsplitter Geyser v37 resolves one local Qi-classified impact',async()=>{
 const name='Hammer Art - Earthsplitter Geyser',policy=ABILITY_EFFECTS_POLICY_V37;
 for(const historicalPolicy of [ABILITY_EFFECTS_POLICY,ABILITY_EFFECTS_POLICY_V2,ABILITY_EFFECTS_POLICY_V3,ABILITY_EFFECTS_POLICY_V4,ABILITY_EFFECTS_POLICY_V5,ABILITY_EFFECTS_POLICY_V6,ABILITY_EFFECTS_POLICY_V7,ABILITY_EFFECTS_POLICY_V8,ABILITY_EFFECTS_POLICY_V9,ABILITY_EFFECTS_POLICY_V10,ABILITY_EFFECTS_POLICY_V11,ABILITY_EFFECTS_POLICY_V12,ABILITY_EFFECTS_POLICY_V13,ABILITY_EFFECTS_POLICY_V14,ABILITY_EFFECTS_POLICY_V15,ABILITY_EFFECTS_POLICY_V16,ABILITY_EFFECTS_POLICY_V17,ABILITY_EFFECTS_POLICY_V18,ABILITY_EFFECTS_POLICY_V19,ABILITY_EFFECTS_POLICY_V20,ABILITY_EFFECTS_POLICY_V21,ABILITY_EFFECTS_POLICY_V22,ABILITY_EFFECTS_POLICY_V23,ABILITY_EFFECTS_POLICY_V24,ABILITY_EFFECTS_POLICY_V25,ABILITY_EFFECTS_POLICY_V26,ABILITY_EFFECTS_POLICY_V27,ABILITY_EFFECTS_POLICY_V28,ABILITY_EFFECTS_POLICY_V29,ABILITY_EFFECTS_POLICY_V30,ABILITY_EFFECTS_POLICY_V31,ABILITY_EFFECTS_POLICY_V32,ABILITY_EFFECTS_POLICY_V33,ABILITY_EFFECTS_POLICY_V34,ABILITY_EFFECTS_POLICY_V35,ABILITY_EFFECTS_POLICY_V36]){
  const historical=await enabled(historicalPolicy);
  assert.equal(abilityEffectOptions(historical).some(row=>row.name===name),false,`${historicalPolicy} remains unchanged`);
  deny(historical,command('ABILITY_EXECUTE',{name,targetId:'npc_001'}),'ABILITY_EFFECT_UNSUPPORTED');
 }
 const s=await enabled(policy),sourceAbility=source.abilities[name];
 const effect=abilityEffectOptions(s).find(row=>row.name===name)?.effect;
 assert.equal(sourceAbility.bonus,13);assert.equal(sourceAbility.cooldown,6);
 assert.deepEqual(sourceAbility.requirements,[{type:'skill',amount:14,variable:'Hammer Art'},{type:'resource',amount:35,variable:'Qi'}]);
 assert.ok(effect);assert.equal(effect.kind,'strike');assert.equal(effect.target,'enemy');
 assert.equal(effect.bonus,13);assert.equal(effect.damageType,'qi');assert.equal(effect.masterySkill,'Hammer Art');
 assert.equal(effect.duration,0);assert.equal(effect.hit,0);
 assert.equal(effect.scope,'One local target: one normally rolled Qi-classified hammer impact');
 assert.ok(effect.limits.includes('No ground eruption, stone geyser, or terrain damage is modeled'));
 assert.ok(effect.limits.includes('No 50-meter range or obstacle bypass is modeled; the target must already be local'));
 const cast=act(s,'ABILITY_EXECUTE',{name,targetId:'npc_001'},20);
 assert.deepEqual(cast.gate.costs,{Qi:35});
 assert.equal(cast.state.actors.pc_001.qi,s.actors.pc_001.qi-35);
 assert.ok(cast.state.actors.npc_001.hp<s.actors.npc_001.hp);
 assert.deepEqual(abilityCombatModifiers(cast.state,'npc_001','pc_001'),{hit:0,defense:0});
 assert.equal(cast.state.abilityEffects.active.weaken,undefined);
 assert.equal(cast.state.sourceSystems.lastUsed[name],cast.state.logicalTick);
});

test('AC1-147 Thunder Dash v38 resolves one local lightning-classified strike',async()=>{
 const name='Thunder Dash',policy=ABILITY_EFFECTS_POLICY_V38;
 for(const historicalPolicy of [ABILITY_EFFECTS_POLICY,ABILITY_EFFECTS_POLICY_V2,ABILITY_EFFECTS_POLICY_V3,ABILITY_EFFECTS_POLICY_V4,ABILITY_EFFECTS_POLICY_V5,ABILITY_EFFECTS_POLICY_V6,ABILITY_EFFECTS_POLICY_V7,ABILITY_EFFECTS_POLICY_V8,ABILITY_EFFECTS_POLICY_V9,ABILITY_EFFECTS_POLICY_V10,ABILITY_EFFECTS_POLICY_V11,ABILITY_EFFECTS_POLICY_V12,ABILITY_EFFECTS_POLICY_V13,ABILITY_EFFECTS_POLICY_V14,ABILITY_EFFECTS_POLICY_V15,ABILITY_EFFECTS_POLICY_V16,ABILITY_EFFECTS_POLICY_V17,ABILITY_EFFECTS_POLICY_V18,ABILITY_EFFECTS_POLICY_V19,ABILITY_EFFECTS_POLICY_V20,ABILITY_EFFECTS_POLICY_V21,ABILITY_EFFECTS_POLICY_V22,ABILITY_EFFECTS_POLICY_V23,ABILITY_EFFECTS_POLICY_V24,ABILITY_EFFECTS_POLICY_V25,ABILITY_EFFECTS_POLICY_V26,ABILITY_EFFECTS_POLICY_V27,ABILITY_EFFECTS_POLICY_V28,ABILITY_EFFECTS_POLICY_V29,ABILITY_EFFECTS_POLICY_V30,ABILITY_EFFECTS_POLICY_V31,ABILITY_EFFECTS_POLICY_V32,ABILITY_EFFECTS_POLICY_V33,ABILITY_EFFECTS_POLICY_V34,ABILITY_EFFECTS_POLICY_V35,ABILITY_EFFECTS_POLICY_V36,ABILITY_EFFECTS_POLICY_V37]){
  const historical=await enabled(historicalPolicy);
  assert.equal(abilityEffectOptions(historical).some(row=>row.name===name),false,`${historicalPolicy} remains unchanged`);
  deny(historical,command('ABILITY_EXECUTE',{name,targetId:'npc_001'}),'ABILITY_EFFECT_UNSUPPORTED');
 }
 const s=await enabled(policy),sourceAbility=source.abilities[name];
 const effect=abilityEffectOptions(s).find(row=>row.name===name)?.effect;
 assert.equal(sourceAbility.bonus,9);assert.equal(sourceAbility.cooldown,4);
 assert.deepEqual(sourceAbility.requirements,[{type:'skill',amount:14,variable:'Movement Art'},{type:'attribute',amount:10,variable:'agility'},{type:'resource',amount:30,variable:'Qi'}]);
 assert.ok(effect);assert.equal(effect.kind,'strike');assert.equal(effect.target,'enemy');
 assert.equal(effect.bonus,9);assert.equal(effect.damageType,'lightning');assert.equal(effect.masterySkill,'Movement Art');
 assert.equal(effect.duration,0);assert.equal(effect.hit,0);
 assert.equal(effect.scope,'One local target: one normally rolled lightning-classified Movement Art strike');
 assert.ok(effect.limits.includes('No committed forward dash or straight-line path is modeled'));
 assert.ok(effect.limits.includes('Only one already-local target is modeled; path-wide hits are unsupported'));
 const cast=act(s,'ABILITY_EXECUTE',{name,targetId:'npc_001'},20);
 assert.deepEqual(cast.gate.costs,{Qi:30});
 assert.equal(cast.state.actors.pc_001.qi,s.actors.pc_001.qi-30);
 assert.ok(cast.state.actors.npc_001.hp<s.actors.npc_001.hp);
 assert.deepEqual(abilityCombatModifiers(cast.state,'npc_001','pc_001'),{hit:0,defense:0});
 assert.equal(cast.state.abilityEffects.active.weaken,undefined);
 assert.equal(cast.state.sourceSystems.lastUsed[name],cast.state.logicalTick);
});

test('AC1-148 Thousand Pound Gravity Stance v39 briefly roots the caster',async()=>{
 const name='Thousand Pound Gravity Stance',policy=ABILITY_EFFECTS_POLICY_V39;
 for(const historicalPolicy of [ABILITY_EFFECTS_POLICY,ABILITY_EFFECTS_POLICY_V2,ABILITY_EFFECTS_POLICY_V3,ABILITY_EFFECTS_POLICY_V4,ABILITY_EFFECTS_POLICY_V5,ABILITY_EFFECTS_POLICY_V6,ABILITY_EFFECTS_POLICY_V7,ABILITY_EFFECTS_POLICY_V8,ABILITY_EFFECTS_POLICY_V9,ABILITY_EFFECTS_POLICY_V10,ABILITY_EFFECTS_POLICY_V11,ABILITY_EFFECTS_POLICY_V12,ABILITY_EFFECTS_POLICY_V13,ABILITY_EFFECTS_POLICY_V14,ABILITY_EFFECTS_POLICY_V15,ABILITY_EFFECTS_POLICY_V16,ABILITY_EFFECTS_POLICY_V17,ABILITY_EFFECTS_POLICY_V18,ABILITY_EFFECTS_POLICY_V19,ABILITY_EFFECTS_POLICY_V20,ABILITY_EFFECTS_POLICY_V21,ABILITY_EFFECTS_POLICY_V22,ABILITY_EFFECTS_POLICY_V23,ABILITY_EFFECTS_POLICY_V24,ABILITY_EFFECTS_POLICY_V25,ABILITY_EFFECTS_POLICY_V26,ABILITY_EFFECTS_POLICY_V27,ABILITY_EFFECTS_POLICY_V28,ABILITY_EFFECTS_POLICY_V29,ABILITY_EFFECTS_POLICY_V30,ABILITY_EFFECTS_POLICY_V31,ABILITY_EFFECTS_POLICY_V32,ABILITY_EFFECTS_POLICY_V33,ABILITY_EFFECTS_POLICY_V34,ABILITY_EFFECTS_POLICY_V35,ABILITY_EFFECTS_POLICY_V36,ABILITY_EFFECTS_POLICY_V37,ABILITY_EFFECTS_POLICY_V38]){
  const historical=await enabled(historicalPolicy);
  assert.equal(abilityEffectOptions(historical).some(row=>row.name===name),false,`${historicalPolicy} remains unchanged`);
  deny(historical,command('ABILITY_EXECUTE',{name}),'ABILITY_EFFECT_UNSUPPORTED');
 }
 const s=await enabled(policy),sourceAbility=source.abilities[name];
 const effect=abilityEffectOptions(s).find(row=>row.name===name)?.effect;
 assert.equal(sourceAbility.bonus,9);assert.equal(sourceAbility.cooldown,6);
 assert.deepEqual(sourceAbility.requirements,[{type:'skill',amount:12,variable:'Fist Technique'},{type:'attribute',amount:12,variable:'body'},{type:'resource',amount:35,variable:'Qi'}]);
 assert.ok(effect);assert.equal(effect.kind,'resistance');assert.equal(effect.target,'self');
 assert.equal(effect.amount,0);assert.equal(effect.duration,1);
 assert.equal(effect.rooted,true);assert.equal(effect.masterySkill,'Fist Technique');
 assert.equal(effect.scope,'Self: anchored stance blocks voluntary movement for 1 tick');
 assert.ok(effect.limits.includes('No forced displacement, push, or knockdown immunity is modeled'));
 assert.ok(effect.limits.includes('No ongoing Qi drain is modeled; the source cast still costs 35 Qi'));
 assert.ok(effect.limits.includes('One-tick duration is a local bound because the source gives no duration'));
 const cast=act(s,'ABILITY_EXECUTE',{name});
 assert.deepEqual(cast.gate.costs,{Qi:35});
 assert.equal(cast.state.actors.pc_001.qi,s.actors.pc_001.qi-35);
 assert.equal(abilityMovementBlocked(cast.state,'pc_001'),true);
 const expired=clone(cast.state);expired.logicalTick=cast.state.logicalTick+effect.duration;
 advanceAbilityEffects(cast.state,expired);
 assert.equal(abilityMovementBlocked(expired,'pc_001'),false);
 assert.equal(expired.abilityEffects.active.resistance,undefined);
 assert.equal(expired.sourceSystems.lastUsed[name],cast.state.logicalTick);
 assertAbilityEffects(expired);
});

test('AC1-149 Saber Art - Cleaving Horizon v40 resolves one local physical saber strike',async()=>{
 const name='Saber Art - Cleaving Horizon',policy=ABILITY_EFFECTS_POLICY_V40;
 for(const historicalPolicy of [ABILITY_EFFECTS_POLICY,ABILITY_EFFECTS_POLICY_V2,ABILITY_EFFECTS_POLICY_V3,ABILITY_EFFECTS_POLICY_V4,ABILITY_EFFECTS_POLICY_V5,ABILITY_EFFECTS_POLICY_V6,ABILITY_EFFECTS_POLICY_V7,ABILITY_EFFECTS_POLICY_V8,ABILITY_EFFECTS_POLICY_V9,ABILITY_EFFECTS_POLICY_V10,ABILITY_EFFECTS_POLICY_V11,ABILITY_EFFECTS_POLICY_V12,ABILITY_EFFECTS_POLICY_V13,ABILITY_EFFECTS_POLICY_V14,ABILITY_EFFECTS_POLICY_V15,ABILITY_EFFECTS_POLICY_V16,ABILITY_EFFECTS_POLICY_V17,ABILITY_EFFECTS_POLICY_V18,ABILITY_EFFECTS_POLICY_V19,ABILITY_EFFECTS_POLICY_V20,ABILITY_EFFECTS_POLICY_V21,ABILITY_EFFECTS_POLICY_V22,ABILITY_EFFECTS_POLICY_V23,ABILITY_EFFECTS_POLICY_V24,ABILITY_EFFECTS_POLICY_V25,ABILITY_EFFECTS_POLICY_V26,ABILITY_EFFECTS_POLICY_V27,ABILITY_EFFECTS_POLICY_V28,ABILITY_EFFECTS_POLICY_V29,ABILITY_EFFECTS_POLICY_V30,ABILITY_EFFECTS_POLICY_V31,ABILITY_EFFECTS_POLICY_V32,ABILITY_EFFECTS_POLICY_V33,ABILITY_EFFECTS_POLICY_V34,ABILITY_EFFECTS_POLICY_V35,ABILITY_EFFECTS_POLICY_V36,ABILITY_EFFECTS_POLICY_V37,ABILITY_EFFECTS_POLICY_V38,ABILITY_EFFECTS_POLICY_V39]){
  const historical=await enabled(historicalPolicy);
  assert.equal(abilityEffectOptions(historical).some(row=>row.name===name),false,`${historicalPolicy} remains unchanged`);
  deny(historical,command('ABILITY_EXECUTE',{name,targetId:'npc_001'}),'ABILITY_EFFECT_UNSUPPORTED');
 }
 const s=await enabled(policy),sourceAbility=source.abilities[name];
 const effect=abilityEffectOptions(s).find(row=>row.name===name)?.effect;
 assert.equal(sourceAbility.bonus,3);assert.equal(sourceAbility.cooldown,2);
 assert.deepEqual(sourceAbility.requirements,[{type:'skill',amount:2,variable:'Saber Art'}]);
 assert.ok(effect);assert.equal(effect.kind,'strike');assert.equal(effect.target,'enemy');
 assert.equal(effect.bonus,3);assert.equal(effect.damageType,'physical');assert.equal(effect.masterySkill,'Saber Art');
 assert.equal(effect.duration,0);assert.equal(effect.hit,0);
 assert.equal(effect.scope,'One local target: one normally rolled physical saber arc');
 assert.ok(effect.limits.includes('Only one already-local target is modeled; multi-target area coverage is unsupported'));
 assert.ok(effect.limits.includes('No Qi discharge or burning trail is modeled'));
 const cast=act(s,'ABILITY_EXECUTE',{name,targetId:'npc_001'},20);
 assert.deepEqual(cast.gate.costs,{});
 assert.equal(cast.state.actors.pc_001.qi,s.actors.pc_001.qi);
 assert.ok(cast.state.actors.npc_001.hp<s.actors.npc_001.hp);
 assert.deepEqual(abilityCombatModifiers(cast.state,'npc_001','pc_001'),{hit:0,defense:0});
 assert.equal(cast.state.abilityEffects.active.weaken,undefined);
 assert.equal(cast.state.sourceSystems.lastUsed[name],cast.state.logicalTick);
});

test('AC1-150 Qi Vein Tap v41 grants one bounded self Qi recovery',async()=>{
 const name='Qi Vein Tap',policy=ABILITY_EFFECTS_POLICY_V41;
 for(const historicalPolicy of Array.from({length:40},(_,index)=>`jianghu-ability-components-v${index+1}`)){
  const historical=await enabled(historicalPolicy);
  assert.equal(abilityEffectOptions(historical).some(row=>row.name===name),false,`${historicalPolicy} remains unchanged`);
  deny(historical,command('ABILITY_EXECUTE',{name}),'ABILITY_EFFECT_UNSUPPORTED');
 }
 const s=await enabled(policy),sourceAbility=source.abilities[name];
 s.actors.pc_001.qi=800;
 const effect=abilityEffectOptions(s).find(row=>row.name===name)?.effect;
 assert.equal(sourceAbility.bonus,7);assert.equal(sourceAbility.cooldown,5);
 assert.deepEqual(sourceAbility.requirements,[{type:'skill',amount:12,variable:'Qi Circulation'},{type:'resource',amount:10,variable:'Qi'}]);
 assert.ok(effect);assert.equal(effect.kind,'restore');assert.equal(effect.target,'self');
 assert.equal(effect.amount,0);assert.equal(effect.qi,7);
 assert.equal(effect.scope,'Self: restores up to 7 Qi once from ambient Qi');
 assert.ok(effect.limits.includes('7 Qi is a local recovery cap derived from source bonus; source gives no recovery amount'));
 assert.ok(effect.limits.includes('No spirit-vein or Qi-density location requirement is modeled'));
 assert.ok(effect.limits.includes('No sustained or effectively infinite Qi supply is modeled'));
 assert.ok(effect.limits.includes('A blocked or capped no-op restoration is rejected by the normal restore gate before the 10 Qi cost is paid'));
 const cast=act(s,'ABILITY_EXECUTE',{name});
 assert.deepEqual(cast.gate.costs,{Qi:10});
 assert.equal(cast.state.actors.pc_001.qi,s.actors.pc_001.qi-10+7);
 assert.equal(cast.state.sourceSystems.lastUsed[name],cast.state.logicalTick);
 assert.equal(cast.state.abilityEffects.active.restore,undefined);
 assertAbilityEffects(cast.state);
});

test('AC1-151 Spring Recovery Soak v42 restores bounded self HP and meridian',async()=>{
 const name='Spring Recovery Soak',policy=ABILITY_EFFECTS_POLICY_V42;
 for(let version=1;version<=41;version++){
  const historical=await enabled(`jianghu-ability-components-v${version}`);
  assert.equal(abilityEffectOptions(historical).some(row=>row.name===name),false,`v${version} remains unchanged`);
  deny(historical,command('ABILITY_EXECUTE',{name}),'ABILITY_EFFECT_UNSUPPORTED');
 }
 const s=await enabled(policy),sourceAbility=source.abilities[name];
 s.actors.pc_001.hp=50;s.actors.pc_001.meridianIntegrity=80;
 const effect=abilityEffectOptions(s).find(row=>row.name===name)?.effect;
 assert.equal(sourceAbility.bonus,3);assert.equal(sourceAbility.cooldown,8);
 assert.deepEqual(sourceAbility.requirements,[{type:'skill',amount:2,variable:'Medical Art'}]);
 assert.ok(effect);assert.equal(effect.kind,'restore');assert.equal(effect.target,'self');
 assert.equal(effect.amount,3);assert.equal(effect.meridian,3);assert.equal(effect.qi,undefined);
 assert.equal(effect.scope,'Self: restores up to 3 HP and 3 meridian once');
 assert.ok(effect.limits.includes('3 HP and 3 meridian are local recovery caps derived from source bonus; source gives no recovery amounts'));
 assert.ok(effect.limits.includes('No hot-spring location requirement is modeled'));
 assert.ok(effect.limits.includes('Environmental Qi does not refill the actor’s Qi reserve'));
 const cast=act(s,'ABILITY_EXECUTE',{name});
 assert.deepEqual(cast.gate.costs,{});
 assert.equal(cast.state.actors.pc_001.hp,53);
 assert.equal(cast.state.actors.pc_001.meridianIntegrity,83);
 assert.equal(cast.state.actors.pc_001.qi,s.actors.pc_001.qi);
 assert.equal(cast.state.logicalTick,s.logicalTick+1);
 assert.equal(cast.state.sourceSystems.lastUsed[name],cast.state.logicalTick);
 const capped=await enabled(policy);
 capped.actors.pc_001.hp=capped.actors.pc_001.maxHp;
 capped.actors.pc_001.meridianIntegrity=100;
 deny(capped,command('ABILITY_EXECUTE',{name}),'ABILITY_RESTORE_AT_CAP');
});

test('AC1-152 Bell-Frame Resonance v43 halves one Qi-classified hit but not physical damage',async()=>{
 const name='Bell-Frame Resonance',policy=ABILITY_EFFECTS_POLICY_V43;
 for(let version=1;version<=42;version++){
  const historical=await enabled(`jianghu-ability-components-v${version}`);
  assert.equal(abilityEffectOptions(historical).some(row=>row.name===name),false,`v${version} remains unchanged`);
  deny(historical,command('ABILITY_EXECUTE',{name}),'ABILITY_EFFECT_UNSUPPORTED');
 }
 const s=await enabled(policy),sourceAbility=source.abilities[name];
 const effect=abilityEffectOptions(s).find(row=>row.name===name)?.effect;
 assert.equal(sourceAbility.bonus,20);assert.equal(sourceAbility.cooldown,6);
 assert.deepEqual(sourceAbility.requirements,[{type:'skill',amount:64,variable:'Body Tempering'},{type:'attribute',amount:22,variable:'endurance'},{type:'resource',amount:55,variable:'Qi'}]);
 assert.equal(sourceAbility.description,'Let the whole frame ring like struck bronze so qi techniques that land disperse across bone and sinew at half their force instead of punching straight through. Physical blows still land at full weight, only qi finds the body harder to bite.');
 assert.ok(effect);assert.equal(effect.kind,'ward');assert.equal(effect.target,'self');
 assert.equal(effect.duration,2);assert.equal(effect.amount,0);assert.equal(effect.hits,1);
 assert.equal(effect.halve,true);assert.equal(effect.damageTypeFilter,'qi');
 assert.equal(effect.scope,'Self: halves the next Qi-classified hit within 2 ticks');
 assert.ok(effect.limits.includes('Two-tick duration and one-hit limit are local bounds; source gives no duration or hit count'));
 assert.ok(effect.limits.includes('The runtime Qi-classified filter includes non-physical damage types and cannot identify a specific technique'));
 const cast=act(s,'ABILITY_EXECUTE',{name});
 assert.deepEqual(cast.gate.costs,{Qi:55});
 assert.equal(cast.state.actors.pc_001.qi,s.actors.pc_001.qi-55);
 const ward=cast.state.abilityEffects.active.ward;
 assert.equal(ward.name,name);assert.equal(ward.hitsRemaining,1);
 const physical=clone(cast.state),physicalHit=absorbAbilityDefense(physical,'pc_001',21,ward.castTick+1,'physical');
 assert.deepEqual(physicalHit,{damage:21,absorbed:0,reduced:0});
 assert.equal(physical.abilityEffects.active.ward.hitsRemaining,1,'physical damage passes through without consuming the ward');
 for(const damageType of ['qi','lightning','fire','ice']){
  const incoming=clone(cast.state),hit=absorbAbilityDefense(incoming,'pc_001',21,ward.castTick+1,damageType);
  assert.deepEqual(hit,{damage:11,absorbed:10,reduced:0},`${damageType} belongs to the existing Qi-classified filter`);
  assert.equal(incoming.abilityEffects.active.ward,undefined);
 }
 const expired=clone(cast.state),expiredHit=absorbAbilityDefense(expired,'pc_001',21,ward.expiresAt+1,'qi');
 assert.deepEqual(expiredHit,{damage:21,absorbed:0,reduced:0});
 expired.logicalTick=ward.expiresAt+1;advanceAbilityEffects(cast.state,expired);
 assert.equal(expired.abilityEffects.active.ward,undefined,'the local two-tick ward expires before a later hit');
});

test('AC1-153 Axe Art - Earthquake Cleave v44 resolves one local Qi strike and brief stagger',async()=>{
 const name='Axe Art - Earthquake Cleave',policy=ABILITY_EFFECTS_POLICY_V44;
 for(let version=1;version<=43;version++){
  const historical=await enabled(`jianghu-ability-components-v${version}`);
  assert.equal(abilityEffectOptions(historical).some(row=>row.name===name),false,`v${version} remains unchanged`);
  deny(historical,command('ABILITY_EXECUTE',{name,targetId:'npc_001'}),'ABILITY_EFFECT_UNSUPPORTED');
 }
 const s=await enabled(policy),sourceAbility=source.abilities[name];
 const effect=abilityEffectOptions(s).find(row=>row.name===name)?.effect;
 assert.equal(sourceAbility.bonus,3);assert.equal(sourceAbility.cooldown,2);
 assert.deepEqual(sourceAbility.requirements,[{type:'skill',amount:4,variable:'Axe Art'}]);
 assert.equal(sourceAbility.description,'A horizontal axe sweep transmitting qi through the ground, destabilizing footing in a wide area. Targets lose balance and qi rhythm.');
 assert.ok(effect);assert.equal(effect.kind,'strike');assert.equal(effect.target,'enemy');
 assert.equal(effect.bonus,3);assert.equal(effect.damageType,'qi');assert.equal(effect.masterySkill,'Axe Art');
 assert.equal(effect.duration,1);assert.equal(effect.hit,-1);
 assert.equal(effect.scope,'One local target: one normally rolled ground-transmitted Qi axe strike and brief stagger');
 assert.ok(effect.limits.includes('Only one already-local target is modeled; wide-area footing disruption is unsupported'));
 assert.ok(effect.limits.includes('No terrain damage or environmental ground change is modeled'));
 assert.ok(effect.limits.includes('A one-tick stagger with -1 hit penalty is a local bound; broader Qi-rhythm disruption is not modeled'));
 const cast=act(s,'ABILITY_EXECUTE',{name,targetId:'npc_001'},20);
 assert.deepEqual(cast.gate.costs,{});
 assert.equal(cast.state.actors.pc_001.qi,s.actors.pc_001.qi,'the source declares no Qi cost');
 assert.ok(cast.state.actors.npc_001.hp<s.actors.npc_001.hp);
 assert.deepEqual(abilityCombatModifiers(cast.state,'npc_001','pc_001'),{hit:-1,defense:0});
 assert.equal(cast.state.abilityEffects.active.weaken.expiresAt,cast.state.logicalTick+1);
 assert.equal(cast.state.sourceSystems.lastUsed[name],cast.state.logicalTick);
});

test('AC1-154 Void Qi - Hungry Palm v45 resolves one local Qi strike with bounded armor pierce',async()=>{
 const name='Void Qi - Hungry Palm',policy=ABILITY_EFFECTS_POLICY_V45,sourceAbility=source.abilities[name];
 for(let version=1;version<=44;version++){
  const historical=await enabled(`jianghu-ability-components-v${version}`);
  assert.equal(abilityEffectOptions(historical).some(row=>row.name===name),false,`v${version} remains unchanged`);
  deny(historical,command('ABILITY_EXECUTE',{name,targetId:'npc_001'}),'ABILITY_EFFECT_UNSUPPORTED');
 }
 const s=await enabled(policy),effect=abilityEffectOptions(s).find(row=>row.name===name)?.effect;
 assert.equal(sourceAbility.bonus,18);assert.equal(sourceAbility.cooldown,5);
 assert.deepEqual(sourceAbility.requirements,[{type:'skill',amount:18,variable:'Void Qi Cultivation'},{type:'resource',amount:50,variable:'Qi'}]);
 assert.equal(sourceAbility.description,'A palm strike wrapped in void qi that does not hit so much as *subtract*, a bite of space where the blow lands, armor and technique both thinned into the gap. Blocked void strikes still cost; the void does not recognize parries as a category.');
 assert.ok(effect);assert.equal(effect.kind,'strike');assert.equal(effect.target,'enemy');
 assert.equal(effect.bonus,18);assert.equal(effect.armorPierce,4);
 assert.equal(effect.damageType,'qi');assert.equal(effect.masterySkill,'Void Qi Cultivation');
 assert.equal(effect.scope,'One local target: one normally rolled Void Qi palm strike that ignores up to 4 armor');
 assert.ok(effect.limits.includes('Armor pierce 4 is a local bound; no guaranteed hit or full defense bypass'));
 assert.ok(effect.limits.includes('No technique or Qi-barrier bypass, void phasing, or spatial-subtraction effect is modeled'));
 assert.ok(effect.limits.includes('Normal hit, realm, and remaining defense rules apply; a miss still pays source cost and cooldown'));
 const payload={name,targetId:'npc_001'},noVoid=clone(s);
 noVoid.sourceSystems.selectedSkills=noVoid.sourceSystems.selectedSkills.filter(skill=>skill!=='Void Qi Cultivation');
 deny(noVoid,command('ABILITY_EXECUTE',payload),'ABILITY_REQUIREMENT_UNMET');
 const poor=clone(s);poor.actors.pc_001.qi=49;
 deny(poor,command('ABILITY_EXECUTE',payload),'ABILITY_REQUIREMENT_UNMET');
 const armored=clone(s);armored.actors.npc_001={...armored.actors.npc_001,armorRating:50};
 const hit=act(armored,'ABILITY_EXECUTE',payload,20);
 assert.equal(hit.gate.costs.Qi,50);assert.equal(hit.state.actors.pc_001.qi,armored.actors.pc_001.qi-50);
 assert.ok(hit.state.actors.npc_001.hp<armored.actors.npc_001.hp);
 assert.equal(hit.state.logicalTick,armored.logicalTick+1);
 assert.equal(hit.state.sourceSystems.lastUsed[name],hit.state.logicalTick);
 const miss=act(s,'ABILITY_EXECUTE',payload,1);
 assert.equal(miss.gate.costs.Qi,50);assert.equal(miss.state.actors.pc_001.qi,s.actors.pc_001.qi-50);
 assert.equal(miss.state.actors.npc_001.hp,s.actors.npc_001.hp);
 assert.match(miss.summary,/missed/);
});

test('AC1-155 Mercy Art - Karmic Shield v46 installs one bounded self ward',async()=>{
 const name='Mercy Art - Karmic Shield',policy=ABILITY_EFFECTS_POLICY_V46,sourceAbility=source.abilities[name];
 for(let version=1;version<=45;version++){
  const historical=await enabled(`jianghu-ability-components-v${version}`);
  assert.equal(abilityEffectOptions(historical).some(row=>row.name===name),false,`v${version} remains unchanged`);
  deny(historical,command('ABILITY_EXECUTE',{name}),'ABILITY_EFFECT_UNSUPPORTED');
 }
 const s=await enabled(policy),effect=abilityEffectOptions(s).find(row=>row.name===name)?.effect;
 assert.equal(sourceAbility.bonus,3);assert.equal(sourceAbility.cooldown,3);
 assert.deepEqual(sourceAbility.requirements,[{type:'skill',amount:5,variable:'Mercy Art'}]);
 assert.equal(sourceAbility.description,'Create a shield of compassionate qi that deflects attacks intended to cause unnecessary suffering. Ineffective against opponents with genuine cause.');
 assert.ok(effect);assert.equal(effect.kind,'ward');assert.equal(effect.target,'self');
 assert.equal(effect.amount,3);assert.equal(effect.hits,1);assert.equal(effect.duration,1);
 assert.equal(effect.scope,'Self: one incoming hit absorbs up to 3 damage within 1 tick');
 assert.ok(effect.limits.includes('One-hit, 3-damage cap and one-tick window are local bounds; the source gives no amount, hit count, or duration'));
 assert.ok(effect.limits.includes('The runtime cannot test intent or genuine cause; the ward may absorb an attack from either'));
 assert.ok(effect.limits.includes('Damage is absorbed rather than redirected; no counterforce or ally protection is modeled'));
 const noMercy=clone(s);
 noMercy.sourceSystems.selectedSkills=noMercy.sourceSystems.selectedSkills.filter(skill=>skill!=='Mercy Art');
 deny(noMercy,command('ABILITY_EXECUTE',{name}),'ABILITY_REQUIREMENT_UNMET');
 const cast=act(s,'ABILITY_EXECUTE',{name}),ward=cast.state.abilityEffects.active.ward;
 assert.deepEqual(cast.gate.costs,{});
 assert.equal(cast.state.actors.pc_001.qi,s.actors.pc_001.qi);
 assert.equal(cast.state.logicalTick,s.logicalTick+1);
 assert.equal(ward.name,name);assert.equal(ward.targetId,'pc_001');assert.equal(ward.hitsRemaining,1);
 for(const damageType of ['physical','qi','fire','ice','lightning']){
  const incoming=clone(cast.state),hit=absorbAbilityDefense(incoming,'pc_001',8,ward.castTick+1,damageType);
  assert.deepEqual(hit,{damage:5,absorbed:3,reduced:0},`${damageType} is not distinguished by the bounded ward`);
  assert.equal(incoming.abilityEffects.active.ward,undefined);
 }
 const expired=clone(cast.state),hit=absorbAbilityDefense(expired,'pc_001',8,ward.expiresAt+1,'physical');
 assert.deepEqual(hit,{damage:8,absorbed:0,reduced:0});
 expired.logicalTick=ward.expiresAt+1;advanceAbilityEffects(cast.state,expired);
 assert.equal(expired.abilityEffects.active.ward,undefined);
});

test('AC1-156 Victory Qi Absorption v47 requires a fresh unused NPC-combat kill',async()=>{
 const name='Victory Qi Absorption',policy=ABILITY_EFFECTS_POLICY_V47,sourceAbility=source.abilities[name];
 for(let version=1;version<=46;version++){
  const historical=await enabled(`jianghu-ability-components-v${version}`);
  assert.equal(abilityEffectOptions(historical).some(row=>row.name===name),false,`v${version} remains unchanged`);
  deny(historical,command('ABILITY_EXECUTE',{name}),'ABILITY_EFFECT_UNSUPPORTED');
 }
 assert.deepEqual(sourceAbility.requirements,[
  {type:'skill',amount:3,variable:'Qi Circulation'},
  {type:'attribute',amount:8,variable:'spirit'},
  {type:'resource',amount:10,variable:'Qi'}
 ]);
 assert.equal(sourceAbility.bonus,5);assert.equal(sourceAbility.cooldown,4);
 const s=await enabled(policy),effect=abilityEffectOptions(s).find(row=>row.name===name)?.effect;
 assert.ok(effect);assert.equal(effect.kind,'restore');assert.equal(effect.target,'self');
 assert.equal(effect.amount,5);assert.equal(effect.meridian,5);assert.equal(effect.requiresVictory,true);
 assert.ok(effect.limits.includes('Requires a fresh validated NPC-combat kill; one cast is allowed per kill'));
 assert.ok(effect.limits.includes('5 HP and 5 meridian are local recovery caps derived from source bonus 5'));
 deny(s,command('ABILITY_EXECUTE',{name}),'ABILITY_VICTORY_REQUIRED');
 for(const outcome of ['yield','retreat','defeat']){
  const ended=clone(s);ended.npcCombat={active:null,lastOutcome:{npcId:'npc_001',encounterRevision:98,revision:99,tick:s.logicalTick,outcome,rewardCreated:false}};
  deny(ended,command('ABILITY_EXECUTE',{name}),'ABILITY_VICTORY_REQUIRED');
 }
 const stale=clone(s);stale.npcCombat={active:null,lastOutcome:{npcId:'npc_001',encounterRevision:98,revision:99,tick:s.logicalTick-1,outcome:'kill',rewardCreated:true}};
 deny(stale,command('ABILITY_EXECUTE',{name}),'ABILITY_VICTORY_REQUIRED');
 const active=clone(s);active.npcCombat={active:{npcId:'npc_001',stakes:'hostile',startedRevision:99,rounds:0},lastOutcome:{npcId:'npc_001',encounterRevision:98,revision:99,tick:s.logicalTick,outcome:'kill',rewardCreated:true}};
 deny(active,command('ABILITY_EXECUTE',{name}),'ABILITY_VICTORY_REQUIRED');
 const victory=clone(s);victory.actors.pc_001.hp-=8;victory.actors.pc_001.meridianIntegrity-=12;
 victory.npcCombat={active:null,lastOutcome:{npcId:'npc_001',encounterRevision:98,revision:99,tick:s.logicalTick,outcome:'kill',rewardCreated:true}};
 const cast=act(victory,'ABILITY_EXECUTE',{name});
 assert.deepEqual(cast.gate.costs,{Qi:10});
 assert.equal(cast.state.actors.pc_001.hp,victory.actors.pc_001.hp+5);
 assert.equal(cast.state.actors.pc_001.meridianIntegrity,victory.actors.pc_001.meridianIntegrity+5);
 assert.equal(cast.state.actors.pc_001.qi,victory.actors.pc_001.qi-10);
 assert.equal(cast.state.logicalTick,victory.logicalTick+1);
 deny(cast.state,command('ABILITY_EXECUTE',{name}),'ABILITY_VICTORY_REQUIRED');
 const exhausted=clone(victory);exhausted.actors.pc_001.qi=9;
 deny(exhausted,command('ABILITY_EXECUTE',{name}),'ABILITY_REQUIREMENT_UNMET');
 });

test('AC1-157 Vitality Conversion v48 spends Vitality only when Qi is empty',async()=>{
 const name='Vitality Conversion',policy=ABILITY_EFFECTS_POLICY_V48,sourceAbility=source.abilities[name];
 for(let version=1;version<=47;version++){
  const historical=await enabled(`jianghu-ability-components-v${version}`);
  assert.equal(abilityEffectOptions(historical).some(row=>row.name===name),false,`v${version} remains unchanged`);
  deny(historical,command('ABILITY_EXECUTE',{name}),'ABILITY_EFFECT_UNSUPPORTED');
 }
 assert.deepEqual(sourceAbility.requirements,[
  {type:'skill',amount:12,variable:'Qi Circulation'},
  {type:'resource',amount:3,variable:'Vitality'},
  {type:'resource',amount:0,variable:'Qi'}
 ]);
 assert.equal(sourceAbility.bonus,8);assert.equal(sourceAbility.cooldown,10);
 const s=await enabled(policy),effect=abilityEffectOptions(s).find(row=>row.name===name)?.effect;
 assert.ok(effect);assert.equal(effect.kind,'restore');assert.equal(effect.target,'self');
 assert.equal(effect.qi,8);assert.equal(effect.requiresEmptyQi,true);
 assert.ok(effect.limits.includes('8 Qi is a local recovery cap derived from source bonus; source gives no recovery amount'));
 assert.ok(effect.limits.includes('The source 3 Vitality cost maps to current HP; learning requires RPG progression for non-Qi resource gates, and the runtime protects the final 1 HP'));
 assert.ok(effect.limits.includes('Requires an empty Qi reserve; no partial-reserve conversion is modeled'));
 assert.ok(effect.limits.includes('Permanent lifespan shortening and lasting body or meridian damage are not modeled'));
 const nonempty=clone(s);nonempty.actors.pc_001.qi=1;
 deny(nonempty,command('ABILITY_EXECUTE',{name}),'ABILITY_QI_RESERVE_REQUIRED');
 const unsafe=clone(s);unsafe.actors.pc_001.qi=0;unsafe.actors.pc_001.hp=3;
 deny(unsafe,command('ABILITY_EXECUTE',{name}),'ABILITY_VITALITY_SAFETY');
 const poor=clone(s);poor.actors.pc_001.qi=0;poor.actors.pc_001.hp=2;
 deny(poor,command('ABILITY_EXECUTE',{name}),'ABILITY_REQUIREMENT_UNMET');
 const empty=clone(s);empty.actors.pc_001.qi=0;empty.actors.pc_001.hp=20;
 const cast=act(empty,'ABILITY_EXECUTE',{name});
 assert.deepEqual(cast.gate.costs,{Vitality:3,Qi:0});
 assert.equal(cast.state.actors.pc_001.hp,17);
 assert.equal(cast.state.actors.pc_001.qi,8);
 assert.equal(cast.state.logicalTick,empty.logicalTick+1);
 assert.equal(cast.state.sourceSystems.lastUsed[name],cast.state.logicalTick);
 const cooldown=clone(cast.state);cooldown.actors.pc_001.qi=0;
 deny(cooldown,command('ABILITY_EXECUTE',{name}),'ABILITY_COOLDOWN');
 });

test('AC1-158 Mirror Image Defense v49 installs one bounded defensive ward',async()=>{
 const name='Mirror Image Defense',policy=ABILITY_EFFECTS_POLICY_V49,sourceAbility=source.abilities[name];
 for(let version=1;version<=48;version++){
  const historical=await enabled(`jianghu-ability-components-v${version}`);
  assert.equal(abilityEffectOptions(historical).some(row=>row.name===name),false,`v${version} remains unchanged`);
  deny(historical,command('ABILITY_EXECUTE',{name}),'ABILITY_EFFECT_UNSUPPORTED');
 }
 assert.deepEqual(sourceAbility.requirements,[
  {type:'skill',amount:14,variable:'Qi Circulation'},
  {type:'skill',amount:10,variable:'Movement Art'},
  {type:'resource',amount:30,variable:'Qi'}
 ]);
 assert.equal(sourceAbility.bonus,6);assert.equal(sourceAbility.cooldown,6);
 const s=await enabled(policy),effect=abilityEffectOptions(s).find(row=>row.name===name)?.effect;
 assert.ok(effect);assert.equal(effect.kind,'ward');assert.equal(effect.duration,1);assert.equal(effect.amount,6);assert.equal(effect.hits,1);
 assert.ok(effect.limits.includes('6 damage, one hit, and one tick are local bounds derived from source bonus 6; the source gives no ward capacity or duration'));
 assert.ok(effect.limits.includes('No images, attacker target-guessing, or guaranteed evasion are modeled'));
 assert.ok(effect.limits.includes('The ward cannot distinguish solid attacks; any incoming damage can consume it'));
 const cast=act(s,'ABILITY_EXECUTE',{name});
 assert.equal(cast.gate.costs.Qi,30);assert.equal(cast.state.actors.pc_001.qi,s.actors.pc_001.qi-30);
 assert.deepEqual(cast.state.abilityEffects.active.ward,{name,targetId:'pc_001',castTick:cast.state.logicalTick,expiresAt:cast.state.logicalTick+1,hitsRemaining:1});
 const incoming=absorbAbilityDefense(cast.state,'pc_001',10,cast.state.logicalTick+1,'physical');
 assert.deepEqual(incoming,{damage:4,absorbed:6,reduced:0});assert.equal(cast.state.abilityEffects.active.ward,undefined);
 const cooldown=clone(s);cooldown.sourceSystems.lastUsed[name]=s.logicalTick+1;
 deny(cooldown,command('ABILITY_EXECUTE',{name}),'ABILITY_COOLDOWN');
});

test('AC1-159 Soul Ward Ritual v50 filters one bounded Qi-classified hit',async()=>{
 const name='Soul Ward Ritual',policy=ABILITY_EFFECTS_POLICY_V50,sourceAbility=source.abilities[name];
 for(let version=1;version<=49;version++){
  const historical=await enabled(`jianghu-ability-components-v${version}`);
  assert.equal(abilityEffectOptions(historical).some(row=>row.name===name),false,`v${version} remains unchanged`);
  deny(historical,command('ABILITY_EXECUTE',{name}),'ABILITY_EFFECT_UNSUPPORTED');
 }
 assert.deepEqual(sourceAbility.requirements,[
  {type:'skill',amount:14,variable:'Soul Cultivation'},
  {type:'resource',amount:2,variable:'Willpower'},
  {type:'resource',amount:30,variable:'Qi'}
 ]);
 assert.equal(sourceAbility.bonus,9);assert.equal(sourceAbility.cooldown,8);
 const s=await enabled(policy),effect=abilityEffectOptions(s).find(row=>row.name===name)?.effect;
 assert.ok(effect);assert.equal(effect.kind,'ward');assert.equal(effect.target,'self');
 assert.equal(effect.duration,1);assert.equal(effect.amount,9);assert.equal(effect.hits,1);assert.equal(effect.damageTypeFilter,'qi');
 assert.ok(effect.limits.includes('9 damage, one hit, and one tick are local bounds derived from source bonus 9; the source gives no ward capacity or duration'));
 assert.ok(effect.limits.includes('Qi-classified damage is only a proxy for spiritual attacks; mental attacks are not represented as a distinct damage type'));
 assert.ok(effect.limits.includes('Any Qi-classified hit can consume the ward, not only soul or heart-demon techniques'));
 s.rpgProgression={willpower:30,earnedTraits:{}};
 const cast=act(s,'ABILITY_EXECUTE',{name});
 assert.deepEqual(cast.gate.costs,{Willpower:2,Qi:30});
 assert.equal(cast.state.rpgProgression.willpower,28);
 assert.equal(cast.state.actors.pc_001.qi,s.actors.pc_001.qi-30);
 assert.equal(cast.state.abilityEffects.active.ward.name,name);
 assert.deepEqual(absorbAbilityDefense(cast.state,'pc_001',10,cast.state.logicalTick+1,'physical'),{damage:10,absorbed:0,reduced:0});
 assert.equal(cast.state.abilityEffects.active.ward.name,name);
 assert.deepEqual(absorbAbilityDefense(cast.state,'pc_001',10,cast.state.logicalTick+1,'qi'),{damage:1,absorbed:9,reduced:0});
 assert.equal(cast.state.abilityEffects.active.ward,undefined);
});

test('AC1-76 Beast Bond Shared Vitality transfers bounded HP to one living target at a higher Vitality cost',async()=>{
 const name='Beast Bond Shared Vitality',sourceAbility=source.abilities[name],s=await enabled(ABILITY_EFFECTS_POLICY),
  effect=abilityEffectOptions(s).find(row=>row.name===name).effect;
 assert.equal(sourceAbility.bonus,12);assert.equal(sourceAbility.cooldown,10);
 assert.deepEqual(sourceAbility.requirements,[{type:'skill',amount:14,variable:'Beast Taming'},{type:'resource',amount:30,variable:'Vitality'}]);
 assert.ok(effect,name);assert.equal(effect.kind,'restore');assert.equal(effect.target,'living');
 assert.equal(effect.amount,12);assert.equal(effect.meridian,0);
 assert.equal(effect.scope,'One living local recipient: restores up to 12 HP; caster pays 30 Vitality');
 assert.ok(effect.limits.includes('12 HP is a local cap derived from source bonus; source gives no healing amount'));
 assert.ok(effect.limits.includes('The 30 Vitality cost exceeds the local restore cap, preserving donor weakening'));
 assert.ok(effect.limits.includes('No bonded-companion validation or reciprocal beast-to-tamer transfer is modeled'));
 assert.ok(effect.limits.includes('Any living local target is eligible; no bond/faction distinction is enforced'));
  const payload={name,targetId:'npc_001'},noTaming=clone(s);
 noTaming.sourceSystems.selectedSkills=noTaming.sourceSystems.selectedSkills.filter(skill=>skill!=='Beast Taming');
 deny(noTaming,command('ABILITY_EXECUTE',payload),'ABILITY_REQUIREMENT_UNMET');
 const poor=clone(s);poor.actors.pc_001.hp=29;
 deny(poor,command('ABILITY_EXECUTE',payload),'ABILITY_REQUIREMENT_UNMET');
 const unsafe=clone(s);unsafe.actors.pc_001.hp=30;
 deny(unsafe,command('ABILITY_EXECUTE',payload),'ABILITY_VITALITY_SAFETY');
 s.actors.npc_001.hp=20;const donorHp=s.actors.pc_001.hp;
 const cast=act(s,'ABILITY_EXECUTE',payload);
 assert.equal(cast.gate.costs.Vitality,30);assert.equal(cast.state.actors.pc_001.hp,donorHp-30);
 assert.equal(cast.state.actors.npc_001.hp,32);assert.equal(cast.state.actors.pc_001.qi,s.actors.pc_001.qi);
 assert.equal(cast.state.logicalTick,s.logicalTick+1);assert.equal(cast.state.sourceSystems.lastUsed[name],cast.state.logicalTick);
 const capped=await enabled();capped.actors.npc_001.hp=capped.actors.npc_001.maxHp-2;
 assert.equal(act(capped,'ABILITY_EXECUTE',payload).state.actors.npc_001.hp,capped.actors.npc_001.maxHp);
 const full=await enabled();full.actors.npc_001.hp=full.actors.npc_001.maxHp;
 deny(full,command('ABILITY_EXECUTE',payload),'ABILITY_RESTORE_AT_CAP');
 });

test('AC1-77 Chain Art - Binding Serpent Wrap restrains one target and drains bounded Qi',async()=>{
 const name='Chain Art - Binding Serpent Wrap',sourceAbility=source.abilities[name],effect=ABILITY_EFFECTS[name];
 assert.equal(sourceAbility.bonus,12);assert.equal(sourceAbility.cooldown,5);
 assert.deepEqual(sourceAbility.requirements,[{type:'skill',amount:14,variable:'Chain Fighting'},{type:'resource',amount:35,variable:'Qi'}]);
 assert.ok(effect,name);assert.equal(effect.kind,'bind');assert.equal(effect.target,'enemy');
 assert.equal(effect.duration,3);assert.equal(effect.qiPerTick,2);assert.equal(effect.masterySkill,'Chain Fighting');
 assert.equal(effect.scope,'One local target: movement restrained and 2 Qi drained per tick');
 assert.ok(effect.limits.includes('2 Qi per tick and 3-tick duration are local bounded values; source specifies no amounts or duration'));
 assert.ok(effect.limits.includes('No constriction damage, strength-based escape, or Qi-severing escape is modeled'));
 const payload={name,targetId:'npc_001'},s=await enabled(),noSkill=clone(s);
 noSkill.sourceSystems.selectedSkills=noSkill.sourceSystems.selectedSkills.filter(skill=>skill!=='Chain Fighting');
 deny(noSkill,command('ABILITY_EXECUTE',payload),'ABILITY_REQUIREMENT_UNMET');
 const poor=clone(s);poor.actors.pc_001.qi=34;
 deny(poor,command('ABILITY_EXECUTE',payload),'ABILITY_REQUIREMENT_UNMET');
 const targetQi=s.actors.npc_001.qi,cast=act(s,'ABILITY_EXECUTE',payload);
 assert.equal(cast.gate.costs.Qi,35);assert.equal(cast.state.actors.pc_001.qi,s.actors.pc_001.qi-35);
 assert.equal(cast.state.actors.npc_001.qi,targetQi);assert.equal(cast.state.logicalTick,s.logicalTick+1);
 assert.equal(cast.state.abilityEffects.active.bind.targetId,'npc_001');
 assert.equal(abilityMovementBlocked(cast.state,'npc_001'),true);
 const oneTick=clone(cast.state);oneTick.logicalTick++;
 advanceAbilityEffects(cast.state,oneTick);assert.equal(oneTick.actors.npc_001.qi,targetQi-2);
 const ended=clone(cast.state);ended.logicalTick+=3;
 advanceAbilityEffects(cast.state,ended);assert.equal(ended.actors.npc_001.qi,targetQi-6);
 assert.equal(ended.abilityEffects.active.bind,undefined);assert.equal(abilityMovementBlocked(ended,'npc_001'),false);
 const superior=await enabled();superior.actors.npc_001.realmId='Foundation Establishment';
 const resisted=act(superior,'ABILITY_EXECUTE',payload);
 assert.equal(resisted.state.abilityEffects.active.bind,undefined);assert.match(resisted.summary,/higher realm resisted bind/);
 assert.equal(resisted.state.actors.pc_001.qi,superior.actors.pc_001.qi-35);
 });

test('AC1-78 Dagger Art - Twin Fang Strike is one bounded Qi hit without resonance injury',async()=>{
 const name='Dagger Art - Twin Fang Strike',sourceAbility=source.abilities[name],effect=ABILITY_EFFECTS[name];
 assert.equal(sourceAbility.bonus,9);assert.equal(sourceAbility.cooldown,3);
 assert.deepEqual(sourceAbility.requirements,[{type:'skill',amount:8,variable:'Dagger Art'},{type:'resource',amount:20,variable:'Qi'}]);
 assert.ok(effect,name);assert.equal(effect.kind,'strike');assert.equal(effect.target,'enemy');
 assert.equal(effect.bonus,9);assert.equal(effect.damageType,'qi');assert.equal(effect.masterySkill,'Dagger Art');
 assert.equal(effect.scope,'One local target: Qi-infused dagger strike represented as one hit');
 assert.ok(effect.limits.includes('Only one normally rolled strike is modeled; no simultaneous second dagger or opposing-current resonance'));
 assert.ok(effect.limits.includes('No internal tissue tearing or meridian-parallel susceptibility is modeled'));
 const payload={name,targetId:'npc_001'},s=await enabled(),noDagger=clone(s);
 noDagger.sourceSystems.selectedSkills=noDagger.sourceSystems.selectedSkills.filter(skill=>skill!=='Dagger Art');
 deny(noDagger,command('ABILITY_EXECUTE',payload),'ABILITY_REQUIREMENT_UNMET');
 const poor=clone(s);poor.actors.pc_001.qi=19;
 deny(poor,command('ABILITY_EXECUTE',payload),'ABILITY_REQUIREMENT_UNMET');
 const targetQi=s.actors.npc_001.qi,targetMeridian=s.actors.npc_001.meridianIntegrity;
 const hit=act(s,'ABILITY_EXECUTE',payload,20);
 assert.equal(hit.gate.costs.Qi,20);assert.equal(hit.state.actors.pc_001.qi,s.actors.pc_001.qi-20);
 assert.ok(hit.state.actors.npc_001.hp<s.actors.npc_001.hp);
 assert.equal(hit.state.actors.npc_001.qi,targetQi);assert.equal(hit.state.actors.npc_001.meridianIntegrity,targetMeridian);
 assert.equal(hit.state.logicalTick,s.logicalTick+1);assert.equal(hit.state.sourceSystems.lastUsed[name],hit.state.logicalTick);
 const guarded=await enabled();guarded.actors.npc_001.defenseRating=100000;
 const miss=act(guarded,'ABILITY_EXECUTE',payload,1);
 assert.match(miss.summary,/missed/);assert.equal(miss.state.actors.npc_001.hp,guarded.actors.npc_001.hp);
 assert.equal(miss.state.actors.pc_001.qi,guarded.actors.pc_001.qi-20);
 });

test('AC1-79 Axe Art - Timberfall Guillotine resolves one descending axe hit without formation scaling',async()=>{
 const name='Axe Art - Timberfall Guillotine',sourceAbility=source.abilities[name],effect=ABILITY_EFFECTS[name];
 assert.equal(sourceAbility.bonus,32);assert.equal(sourceAbility.cooldown,8);
 assert.deepEqual(sourceAbility.requirements,[
  {type:'skill',amount:32,variable:'Axe Art'},
  {type:'attribute',amount:16,variable:'body'},
  {type:'resource',amount:60,variable:'Qi'}
 ]);
 assert.ok(effect,name);assert.equal(effect.kind,'strike');assert.equal(effect.target,'enemy');
 assert.equal(effect.bonus,32);assert.equal(effect.damageType,'physical');assert.equal(effect.armorPierce,0);
 assert.equal(effect.masterySkill,'Axe Art');
 assert.equal(effect.scope,'One local target: leaping descending axe strike');
 assert.ok(effect.limits.includes('One normally resolved hit only; no formation cleave or terrain effects'));
 assert.ok(effect.limits.includes('No height, body-weight, or Qi-conversion scaling; no guaranteed hit'));
 const s=await enabled(),payload={name,targetId:'npc_001'},noAxe=clone(s);
 noAxe.sourceSystems.selectedSkills=noAxe.sourceSystems.selectedSkills.filter(skill=>skill!=='Axe Art');
 deny(noAxe,command('ABILITY_EXECUTE',payload),'ABILITY_REQUIREMENT_UNMET');
 const lowBody=clone(s);lowBody.sourceSystems.attributeAllocation.body=15;
 deny(lowBody,command('ABILITY_EXECUTE',payload),'ABILITY_REQUIREMENT_UNMET');
 const poor=clone(s);poor.actors.pc_001.qi=59;deny(poor,command('ABILITY_EXECUTE',payload),'ABILITY_REQUIREMENT_UNMET');
 const hit=act(s,'ABILITY_EXECUTE',payload,20);
 assert.equal(hit.gate.costs.Qi,60);assert.equal(hit.state.actors.pc_001.qi,s.actors.pc_001.qi-60);
 assert.equal(hit.state.logicalTick,s.logicalTick+1);assert.equal(hit.state.sourceSystems.lastUsed[name],hit.state.logicalTick);
 assert.ok(hit.state.actors.npc_001.hp<s.actors.npc_001.hp);assert.match(hit.summary,/leaping descending axe strike/);
 });

test('AC1-80 Beast Bond Strike resolves one synchronized local hit without a separate beast action',async()=>{
 const name='Beast Bond Strike',sourceAbility=source.abilities[name],s=await enabled(ABILITY_EFFECTS_POLICY_V4),
  effect=abilityEffectOptions(s).find(row=>row.name===name).effect;
 assert.equal(sourceAbility.bonus,3);assert.equal(sourceAbility.cooldown,6);
 assert.deepEqual(sourceAbility.requirements,[{type:'skill',amount:3,variable:'Beast Taming'}]);
 assert.ok(effect,name);assert.equal(effect.kind,'strike');assert.equal(effect.target,'enemy');
 assert.equal(effect.bonus,3);assert.equal(effect.damageType,'physical');assert.equal(effect.armorPierce,0);
 assert.equal(effect.masterySkill,'Beast Taming');
 assert.equal(effect.scope,'One local target: synchronized tamer-and-beast strike');
 assert.ok(effect.limits.includes('One normally resolved hit only; no separate beast actor or follow-up strike'));
 assert.ok(effect.limits.includes('No bonded-companion validation or bond-strength scaling is modeled'));
  const payload={name,targetId:'npc_001'},noTaming=clone(s);
 noTaming.sourceSystems.selectedSkills=noTaming.sourceSystems.selectedSkills.filter(skill=>skill!=='Beast Taming');
 deny(noTaming,command('ABILITY_EXECUTE',payload),'ABILITY_REQUIREMENT_UNMET');
 const qi=s.actors.pc_001.qi,hit=act(s,'ABILITY_EXECUTE',payload,20);
 assert.equal(hit.gate.costs.Qi??0,0);assert.equal(hit.state.actors.pc_001.qi,qi);
 assert.equal(hit.state.logicalTick,s.logicalTick+1);assert.equal(hit.state.sourceSystems.lastUsed[name],hit.state.logicalTick);
 assert.ok(hit.state.actors.npc_001.hp<s.actors.npc_001.hp);
 assert.match(hit.summary,/synchronized tamer-and-beast strike/);
 const guarded=await enabled();guarded.actors.npc_001.defenseRating=100000;
 const miss=act(guarded,'ABILITY_EXECUTE',payload,1);
 assert.match(miss.summary,/missed/);assert.equal(miss.state.actors.npc_001.hp,guarded.actors.npc_001.hp);
 });

test('AC1-81 Beast Riding - Aerial Dodge applies a bounded next-hit ward',async()=>{
 const name='Beast Riding - Aerial Dodge',sourceAbility=source.abilities[name],effect=ABILITY_EFFECTS[name];
 assert.equal(sourceAbility.bonus,2);assert.equal(sourceAbility.cooldown,1);
 assert.deepEqual(sourceAbility.requirements,[{type:'skill',amount:3,variable:'Beast Riding'}]);
 assert.ok(effect,name);assert.equal(effect.kind,'ward');assert.equal(effect.target,'self');
 assert.equal(effect.amount,2);assert.equal(effect.duration,1);assert.equal(effect.hits,1);
 assert.equal(effect.scope,'Self: one incoming hit absorbs up to 2 damage for 1 tick');
 assert.ok(effect.limits.includes('2 absorption and 1-tick duration are local choices based on source bonus and next-hit resolution'));
 assert.ok(effect.limits.includes('No mount state or mount/Qi-sail identity validation; the ability can be cast unmounted'));
 assert.ok(effect.limits.includes('No mount Qi expenditure or guaranteed evasion/full attack deflection is modeled'));
 const s=await enabled(),noRiding=clone(s);
 noRiding.sourceSystems.selectedSkills=noRiding.sourceSystems.selectedSkills.filter(skill=>skill!=='Beast Riding');
 deny(noRiding,command('ABILITY_EXECUTE',{name}),'ABILITY_REQUIREMENT_UNMET');
 const qi=s.actors.pc_001.qi,cast=act(s,'ABILITY_EXECUTE',{name});
 assert.deepEqual(cast.gate.costs,{});
 assert.equal(cast.state.actors.pc_001.qi,qi);
 const ward=cast.state.abilityEffects.active.ward;
 assert.equal(ward.name,name);assert.equal(ward.targetId,'pc_001');assert.equal(ward.hitsRemaining,1);
 assert.equal(ward.expiresAt,ward.castTick+1);
 const impact=clone(cast.state),first=absorbAbilityDefense(impact,'pc_001',8,impact.logicalTick+1,'physical');
 assert.deepEqual(first,{damage:6,absorbed:2,reduced:0});
 assert.equal(impact.abilityEffects.active.ward,undefined);
 assert.deepEqual(absorbAbilityDefense(impact,'pc_001',8,impact.logicalTick+1,'physical'),{damage:8,absorbed:0,reduced:0});
 });

test('AC1-82 Beast Riding - Spirit Charge resolves one combined local Qi impact',async()=>{
 const name='Beast Riding - Spirit Charge',sourceAbility=source.abilities[name],effect=ABILITY_EFFECTS[name];
 assert.equal(sourceAbility.bonus,3);assert.equal(sourceAbility.cooldown,2);
 assert.deepEqual(sourceAbility.requirements,[{type:'skill',amount:4,variable:'Beast Riding'},{type:'resource',amount:2,variable:'Qi'}]);
 assert.ok(effect,name);assert.equal(effect.kind,'strike');assert.equal(effect.target,'enemy');
 assert.equal(effect.bonus,3);assert.equal(effect.damageType,'qi');assert.equal(effect.armorPierce,0);
 assert.equal(effect.masterySkill,'Beast Riding');
 assert.equal(effect.scope,'One local target: combined rider-and-mount Qi charge impact');
 assert.ok(effect.limits.includes('One normally resolved Qi strike; rider and mount share one attack roll, with no separate beast action'));
 assert.ok(effect.limits.includes('No mounted-state or mount validation'));
 assert.ok(effect.limits.includes('No charge movement, distance scaling, or momentum bonus; target must already be local'));
 const s=await enabled(),payload={name,targetId:'npc_001'},noRiding=clone(s);
 noRiding.sourceSystems.selectedSkills=noRiding.sourceSystems.selectedSkills.filter(skill=>skill!=='Beast Riding');
 deny(noRiding,command('ABILITY_EXECUTE',payload),'ABILITY_REQUIREMENT_UNMET');
 const poorQi=clone(s);poorQi.actors.pc_001.qi=1;
 deny(poorQi,command('ABILITY_EXECUTE',payload),'ABILITY_REQUIREMENT_UNMET');
 const qi=s.actors.pc_001.qi,hit=act(s,'ABILITY_EXECUTE',payload,20);
 assert.equal(hit.gate.costs.Qi,2);assert.equal(hit.state.actors.pc_001.qi,qi-2);
 assert.equal(hit.state.logicalTick,s.logicalTick+1);assert.equal(hit.state.sourceSystems.lastUsed[name],hit.state.logicalTick);
 assert.ok(hit.state.actors.npc_001.hp<s.actors.npc_001.hp);
 assert.match(hit.summary,/combined rider-and-mount Qi charge impact/);
 const guarded=await enabled();guarded.actors.npc_001.defenseRating=100000;
  const miss=act(guarded,'ABILITY_EXECUTE',payload,1);
  assert.match(miss.summary,/missed/);assert.equal(miss.state.actors.npc_001.hp,guarded.actors.npc_001.hp);
  assert.equal(miss.state.actors.pc_001.qi,guarded.actors.pc_001.qi-2);
  });

test('AC1-111 Qi Pulse Heal restores bounded Qi only after explicit replay-safe policy upgrades',async()=>{
 const name='Qi Pulse Heal',legacy=act(await fixture(),'ABILITY_EFFECTS_ENABLE').state;
 assert.equal(legacy.abilityEffects.policy,'jianghu-ability-components-v1');
 deny(legacy,command('ABILITY_EFFECTS_UPGRADE',{policy:'unsupported-policy'}),'ABILITY_EFFECTS_POLICY_INVALID');
 legacy.actors.pc_001.hp=legacy.actors.pc_001.maxHp-8;
 legacy.actors.pc_001.qi=500;
 const legacyCast=act(legacy,'ABILITY_EXECUTE',{name,targetId:'pc_001'});
 assert.equal(legacyCast.state.actors.pc_001.hp,legacy.actors.pc_001.hp+5);
 assert.equal(legacyCast.state.actors.pc_001.qi,480,'legacy cast pays its source cost without silently adding Qi recovery');

 const v2=act(legacy,'ABILITY_EFFECTS_UPGRADE',{policy:ABILITY_EFFECTS_POLICY_V2}).state;
 assert.equal(v2.abilityEffects.policy,ABILITY_EFFECTS_POLICY_V2);
 assert.equal(v2.logicalTick,legacy.logicalTick,'policy upgrade is an explicit no-time migration');
 const upgraded=act(v2,'ABILITY_EFFECTS_UPGRADE',{policy:ABILITY_EFFECTS_POLICY_V3}).state;
 assert.equal(upgraded.abilityEffects.policy,ABILITY_EFFECTS_POLICY_V3);
 assert.equal(upgraded.logicalTick,legacy.logicalTick,'v2-to-v3 upgrade also leaves gameplay time unchanged');
 deny(upgraded,command('ABILITY_EFFECTS_UPGRADE',{policy:ABILITY_EFFECTS_POLICY_V2}),'ABILITY_EFFECTS_POLICY_ALREADY_CURRENT');
 const ready=clone(upgraded);ready.actors.pc_001.hp=ready.actors.pc_001.maxHp-8;ready.actors.pc_001.qi=500;
 const cast=act(ready,'ABILITY_EXECUTE',{name,targetId:'pc_001'});
 assert.equal(cast.state.actors.pc_001.hp,ready.actors.pc_001.hp+5);
 assert.equal(cast.state.actors.pc_001.qi,485,'Qi Pulse Heal restores at most 5 Qi after paying its source cost');
 assert.equal(cast.gate.effect.qi,5);
 assert.match(cast.gate.effect.scope,/5 Qi/);
 assert.ok(cast.gate.effect.limits.some(limit=>/5 Qi.*local cap/.test(limit)));

  const blocked=act(await enabled(ABILITY_EFFECTS_POLICY_V2),'ABILITY_EXECUTE',{name:'Sealing Formation Bind',targetId:'npc_001'}).state;
 blocked.actors.npc_001.hp-=8;blocked.actors.npc_001.qi=100;
 const blockedCast=act(blocked,'ABILITY_EXECUTE',{name,targetId:'npc_001'});
 assert.equal(blockedCast.state.actors.npc_001.hp,blocked.actors.npc_001.hp+5);
 assert.equal(blockedCast.state.actors.npc_001.qi,100,'a target recovery seal blocks only the Qi component');

  const full=await enabled(ABILITY_EFFECTS_POLICY_V2);full.actors.pc_001.hp=full.actors.pc_001.maxHp;full.actors.pc_001.qi=full.actors.pc_001.maxQi;
 deny(full,command('ABILITY_EXECUTE',{name,targetId:'pc_001'}),'ABILITY_RESTORE_AT_CAP');
});
