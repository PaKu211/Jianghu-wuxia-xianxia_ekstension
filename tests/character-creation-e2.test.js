import test from 'node:test';
import assert from 'node:assert/strict';
import {initialState} from '../src/core/rulesets.js';
import {apply,replay,assertState} from '../src/core/kernel.js';
import {clone,hashObject,canonical} from '../src/core/crypto.js';
import {REGISTRY} from '../src/source-systems/data/public-registry.js';
import {listCharacterStarts,getCharacterStart} from '../src/source-systems/character-starts.js';
import {planCharacterCreation,previewCharacterCreation,applyCharacterCreation,assertCharacterCreation,creationTraitOptions,CHARACTER_CREATION_SKILL_LIMIT} from '../src/source-systems/character-creation.js';
import {sourceAbilityProfile} from '../src/source-systems/ability-profile.js';
import {areaNeighbors,routeWithinLocation} from '../src/world/geography.js';
import {CURRENT_TRAVEL_HUBS,travelOptions} from '../src/world/travel.js';
import {parseGMJSON} from '../src/ai/gm-proposal.js';

const attrs={body:13,agility:13,endurance:13,spirit:13,comprehension:13,presence:11};
function payload(name='White Jade Initiate',over={}){
 const preset=getCharacterStart(name);assert.ok(preset);
 return {storyStart:name,displayName:'Lin Yue',traits:[...preset.requiredTraits,...preset.suggestedTraits],skills:[...preset.suggestedSkills],attributes:{...attrs},locationId:preset.locationId,areaId:preset.areaId,...over};
}
function command(s,kind='CHARACTER_CREATE',data=payload(),over={}){
 return {campaignId:s.campaignId,branchId:s.branchId,commandId:`e2_${s.revision}_${kind}`,actorId:'pc_001',origin:'manual-ui',expectedRevision:s.revision,kind,payload:data,...over};
}
async function committed(s,kind,data,over={}){const r=await apply(s,command(s,kind,data,over));assert.ok(r.ok,`${kind}: ${r.code}`);return r;}
async function created(data=payload()){const genesis=await initialState(),r=await committed(genesis,'CHARACTER_CREATE',data);return {genesis,...r};}
async function denied(s,data,code,over={}){const before=canonical(s),r=await apply(s,command(s,'CHARACTER_CREATE',data,over));assert.equal(r.ok,false);if(code)assert.equal(r.code,code);assert.equal(r.events.length,0);assert.equal(canonical(s),before);assert.equal(canonical(r.nextState),before);}
async function forged(before,event,edit){const e=clone(event);edit(e);delete e.eventHash;e.eventHash=await hashObject(e);await assert.rejects(replay(before,[e]));}

test('E2C-01 all 23 supported starts commit their real placement, realm, source grants and replay',async()=>{
 assert.equal(listCharacterStarts().length,23);
 for(const preset of listCharacterStarts()){
  const data=payload(preset.name),plan=planCharacterCreation(data),{genesis,nextState:s,events}=await created(data);
  assert.equal(s.revision,1);assert.equal(s.logicalTick,0);assert.equal(events[0].rollReceipt,null);
  assert.ok(events[0].payload.combatCommand);
  assert.equal(s.actors.pc_001.locationId,preset.locationId);assert.equal(s.actors.pc_001.areaId,preset.areaId);
  assert.equal(s.actors.pc_001.realmId,preset.realmId);assert.equal(s.actors.pc_001.displayName,'Lin Yue');
  assert.equal(s.actors.pc_001.cultivationProgress,0);assert.deepEqual(s.actors.npc_001,genesis.actors.npc_001);
  for(const key of ['attackRating','defenseRating','armorRating','masteryByTechnique'])assert.deepEqual(s.actors.pc_001[key],genesis.actors.pc_001[key]);
  assert.deepEqual(s.wallets.pc_001,{spirit_stones:plan.startingStones});assert.deepEqual(s.inventories.pc_001,{capacity:5,items:{}});
  assert.deepEqual(s.sourceSystems.inventory,plan.inventory);assert.equal(s.sourceSystems.currencyRedeemed,plan.startingStones);
  assert.deepEqual(s.sourceSystems.attributeAllocation,attrs);assert.deepEqual(s.sourceSystems.training,{});
  assert.deepEqual(s.sourceSystems.progression,{attributeIncreases:{}});assert.deepEqual(s.sourceSystems.tracked,{});
  assert.deepEqual(await replay(genesis,events),s);assertState(s);
 }
});

test('E2C-02 selected root, physique and profession affect real Vitality and prerequisite profile',async()=>{
 const data=payload('A Seat at the Table',{traits:['Qi Condensation','Mortal Spirit Root','Unbroken Mortal Body','Alchemist'],skills:['Alchemy','Qi Circulation','Meditation']});
 const {nextState:s}=await created(data),profile=sourceAbilityProfile(s);
 assert.equal(s.actors.pc_001.hp,190);assert.equal(s.actors.pc_001.maxHp,190);assert.equal(s.actors.pc_001.qi,100);
 assert.equal(profile.attributes.comprehension,attrs.comprehension+5);assert.equal(profile.attributes.spirit,attrs.spirit+2);
 assert.equal(profile.skills.Alchemy,2);assert.equal(profile.skills['Qi Circulation'],1);
 assert.equal(s.sourceSystems.inventory['Alchemy Cauldron'],2,'one authored profession grant and one authored skill grant');
 assert.equal(s.wallets.pc_001.spirit_stones,30);assert.equal(s.sourceSystems.inventory['Spirit Stones'],undefined);
});

test('E2C-03 Uncultivated starts remain mortal through meditation and cannot spend invented Qi',async()=>{
 for(const preset of listCharacterStarts().filter(p=>p.realmId==='Uncultivated')){
  let s=(await created(payload(preset.name))).nextState;
  assert.equal(s.actors.pc_001.hp,115);assert.equal(s.actors.pc_001.qi,0);assert.equal(s.actors.pc_001.maxQi,0);
  const before=s,r=await committed(s,'MEDITATE',{});s=r.nextState;
  assert.equal(s.actors.pc_001.qi,0);assert.deepEqual(await replay(before,r.events),s);
  const fail=await apply(s,command(s,'BREAKTHROUGH',{}));assert.equal(fail.ok,false);assert.equal(fail.code,'PRECONDITION_FAILED');
  for(const change of [x=>x.actors.pc_001.qi=1,x=>x.actors.pc_001.maxQi=100,x=>x.actors.pc_001.realmId='Qi Condensation']){
   const invalid=clone(s);change(invalid);assert.throws(()=>assertCharacterCreation(invalid),/CHARACTER_START_STATE_INVALID/);
  }
 }
});

test('E2C-04 authored skill grants are counted once; three is explicit local skill cap',async()=>{
 assert.equal(CHARACTER_CREATION_SKILL_LIMIT,3);
 const noSkill=await created(payload('A Field to Tend',{skills:[]}));
 const commerce=await created(payload('A Field to Tend',{skills:['Commerce']}));
 assert.equal(noSkill.nextState.wallets.pc_001.spirit_stones,5);assert.equal(commerce.nextState.wallets.pc_001.spirit_stones,205);
 assert.equal(commerce.nextState.sourceSystems.currencyRedeemed,205);
 const s=await initialState();
 await denied(s,payload('White Jade Initiate',{skills:['Qi Circulation','Meditation','Insight','Sword Art']}),'CHARACTER_SKILL_LIMIT');
 await denied(s,payload('White Jade Initiate',{skills:['Qi Circulation','Qi Circulation']}),'INVALID_SKILLS');
 await denied(s,payload('White Jade Initiate',{skills:['not a skill']}),'INVALID_SKILLS');
 await denied(s,payload('White Jade Initiate',{skills:'Qi Circulation'}),'CHARACTER_SKILL_LIMIT');
});

test('E2C-05 source trait caps/conflicts and creation-only milestone restrictions fail closed',async()=>{
 const s=await initialState();
 await denied(s,payload('White Jade Initiate',{traits:[]}),'CHARACTER_REQUIRED_TRAIT');
 await denied(s,payload('White Jade Initiate',{traits:['Qi Condensation','Qi Condensation']}),'DUPLICATE_TRAIT');
 await denied(s,payload('White Jade Initiate',{traits:['Qi Condensation','Mortal Spirit Root','Heavenly Spirit Root']}),'TRAIT_CONFLICT');
 for(const trait of ['Foundation Establishment','Uncultivated','Divine Voice','constructor','unknown trait'])await denied(s,payload('White Jade Initiate',{traits:['Qi Condensation',trait]}),'CHARACTER_TRAIT_NOT_AVAILABLE');
 await created(payload('White Jade Initiate',{traits:['Qi Condensation','Alchemist','Blacksmith','Herbalist']}));
 await denied(s,payload('White Jade Initiate',{traits:['Qi Condensation','Alchemist','Blacksmith','Herbalist','Cartographer']}),'TRAIT_CATEGORY_CAP');
 const categorized=new Set(Object.values(REGISTRY.traitCategories).flatMap(c=>c.traits));
 const uncategorized=Object.keys(REGISTRY.traits).find(n=>!categorized.has(n));assert.ok(uncategorized);
 await denied(s,payload('White Jade Initiate',{traits:['Qi Condensation',uncategorized]}),'CHARACTER_TRAIT_NOT_AVAILABLE');
 assert.deepEqual(creationTraitOptions('Foundation Establishment'),[]);
 const options=creationTraitOptions('Qi Condensation');options.splice(0,options.length);
 assert.ok(creationTraitOptions('Qi Condensation').includes('Qi Condensation'));
});

test('E2C-06 every required mortal trait is mandatory and cannot be replaced by another category member',async()=>{
 const s=await initialState(),base=payload('A Room for the Week');
 for(const trait of getCharacterStart(base.storyStart).requiredTraits)await denied(s,{...base,traits:base.traits.filter(n=>n!==trait)},'CHARACTER_REQUIRED_TRAIT');
 await denied(s,{...base,traits:[...base.traits,'Mortal Spirit Root']},'TRAIT_CATEGORY_CAP');
 for(const trait of REGISTRY.traitCategories['Extraordinary Origin'].traits)await denied(s,{...base,traits:[...base.traits,trait]},'CHARACTER_TRAIT_NOT_AVAILABLE');
});

test('E2C-07 attribute allocation and payload fields are exact, bounded and atomic',async()=>{
 const s=await initialState(),base=payload();
 for(const attributes of [{}, {...attrs,body:7},{...attrs,body:17},{...attrs,body:12},{...attrs,body:13.5},{...attrs,body:'13'},{...attrs,body:NaN},{...attrs,body:Infinity},{...attrs,extra:1},null]){
  await denied(s,{...base,attributes},'CHARACTER_ATTRIBUTE_BUDGET_INVALID');
 }
 const missing={...base};delete missing.attributes;await denied(s,missing,'CHARACTER_PAYLOAD_INVALID');
 await denied(s,{...base,startingGold:1000},'CHARACTER_PAYLOAD_INVALID');
});

test('E2C-08 names preserve Unicode and reject empty, control, multiline and oversized names',async()=>{
 const s=await initialState();
 for(const displayName of ['', ' ', ' Lin', 'Lin ', 'x'.repeat(61),'Lin\nYue','Lin\0Yue','Lin\u2028Yue',42,null])await denied(s,payload('White Jade Initiate',{displayName}),'CHARACTER_NAME_INVALID');
 const data=payload('White Jade Initiate',{displayName:'林月 · 柳 😀'}),r=await created(data);
 assert.equal(r.nextState.actors.pc_001.displayName,data.displayName);assert.equal(r.nextState.characterStart.displayName,data.displayName);
});

test('E2C-09 wrong start, mismatched area, unsupported ruleset and world are denied',async()=>{
 const s=await initialState(),base=payload();
 for(const storyStart of ['The Heavens Take Notice','constructor','unknown',null])await denied(s,{...base,storyStart},'CHARACTER_STORY_NOT_SUPPORTED');
 for(const patch of [{locationId:'Amber Brew Village'},{areaId:'Main Hall'},{locationId:'Abyssal Still Point',areaId:'bottomless-still'}])await denied(s,{...base,...patch},'CHARACTER_START_LOCATION_INVALID');
 await denied(await initialState({rulesetId:'sample-xianxia'}),base,'CHARACTER_WORLD_NOT_SUPPORTED');
 await denied({...s,worldMapHash:'0'.repeat(64)},base,'CHARACTER_WORLD_NOT_SUPPORTED');
});

test('E2C-10 new creation requires manual player action at untouched genesis',async()=>{
 const s=await initialState(),base=payload();
 for(const origin of ['ai-model','gm-reviewed','system-admin'])await denied(s,base,'CHARACTER_REQUIRES_PLAYER',{origin});
 await denied(s,base,'CHARACTER_REQUIRES_PLAYER',{actorId:'npc_001'});
 await denied(s,base,'GM_SCHEMA_FORBIDDEN',{origin:'gm-reviewed',gmSchema:2});
 assert.throws(()=>parseGMJSON(JSON.stringify({version:2,action:{kind:'CHARACTER_CREATE',payload:base}})),/GM_ACTION_FORBIDDEN/);
 const moved=(await committed(s,'WAIT',{ticks:1})).nextState;await denied(moved,base,'CHARACTER_REQUIRES_GENESIS');
 await denied({...s,logicalTick:1},base,'CHARACTER_REQUIRES_GENESIS');
 const legacy=(await committed(s,'SOURCE_ATTACH',{storyStart:'A Seat at the Table',traits:[],skills:[]})).nextState;await denied(legacy,base,'CHARACTER_ALREADY_CREATED');
 await denied((await created()).nextState,base,'CHARACTER_ALREADY_CREATED');
});

test('E2C-11 preview snapshots inputs and reducer rejects forged plans before mutation',async()=>{
 const s=await initialState(),data=payload(),plan=previewCharacterCreation(s,command(s,'CHARACTER_CREATE',data));
 data.displayName='changed';data.traits.push('Alchemist');data.attributes.body=1;
 assert.equal(plan.payload.displayName,'Lin Yue');assert.deepEqual(plan.payload.traits,['Qi Condensation']);assert.equal(plan.payload.attributes.body,13);
 for(const edit of [x=>x.hp=999,x=>x.startingStones=1000,x=>x.inventory['Iron Practice Sword']=1,x=>x.sourcePlan.abilities.push('Qi Ward'),x=>x.policy='forged']){
  const bad=clone(plan);edit(bad);const target=clone(s),before=canonical(target);
  assert.throws(()=>applyCharacterCreation(target,bad),/CHARACTER_PLAN_INVALID/);assert.equal(canonical(target),before);
 }
 const target=clone(s);applyCharacterCreation(target,plan);assert.equal(target.actors.pc_001.displayName,'Lin Yue');
});

test('E2C-12 rehashed creation events cannot change grant, identity, position, receipt or command',async()=>{
 const {genesis,events}=await created();
 for(const edit of [
  e=>delete e.payload.combatCommand,
  e=>e.payload.combatCommand.payload.displayName='Different person',
  e=>e.payload.changes.push({path:['wallets','pc_001','spirit_stones'],op:'set',value:1000}),
  e=>e.payload.changes.push({path:['inventories','pc_001','items','spirit_pill'],op:'set',value:1}),
  e=>e.payload.changes.push({path:['actors','pc_001','locationId'],op:'set',value:'Amber Brew Village'}),
  e=>e.payload.changes.push({path:['actors','pc_001','displayName'],op:'set',value:'Different person'}),
  e=>e.payload.changes.push({path:['characterStart'],op:'remove'}),
  e=>e.payload.changes.push({path:['characterStart','policy'],op:'set',value:'forged'}),
  e=>{e.payload.changes.push({path:['actors','pc_001','displayName'],op:'set',value:'Different person'},{path:['characterStart','displayName'],op:'set',value:'Different person'});}
 ])await forged(genesis,events[0],edit);
});

test('E2C-13 all later events preserve full semantic replay and receipt validation',async()=>{
 const {nextState:start}=await created(),wait=await committed(start,'WAIT',{ticks:1});
 assert.ok(wait.events[0].payload.combatCommand);assert.deepEqual(await replay(start,wait.events),wait.nextState);
 for(const edit of [
  e=>delete e.payload.combatCommand,
  e=>e.payload.changes.push({path:['wallets','pc_001','spirit_stones'],op:'set',value:500}),
  e=>e.payload.changes.push({path:['actors','pc_001','locationId'],op:'set',value:'Amber Brew Village'}),
  e=>e.payload.changes.push({path:['characterStart'],op:'remove'})
 ])await forged(start,wait.events[0],edit);
 for(const edit of [x=>x.characterStart.extra=true,x=>x.characterStart.startRevision=2,x=>x.characterStart.sourceHash='0'.repeat(64),x=>x.characterStart.realmId='Foundation Establishment',x=>x.sourceSystems.currencyRedeemed=1]){
  const bad=clone(wait.nextState);edit(bad);assert.throws(()=>assertCharacterCreation(bad),/CHARACTER_START_STATE_INVALID/);
 }
 const genesis=await initialState();assert.doesNotThrow(()=>assertCharacterCreation(genesis));
});

test('E2C-14 actual authored origin supports area movement and ordinary paid transit',async()=>{
 let s=(await created(payload('A Seat at the Table'))).nextState;
 const initial=clone(s.characterStart),hub=CURRENT_TRAVEL_HUBS[s.actors.pc_001.locationId],route=routeWithinLocation(s.actors.pc_001.locationId,s.actors.pc_001.areaId,hub);
 assert.ok(route);assert.ok(areaNeighbors(s.actors.pc_001.locationId,s.actors.pc_001.areaId).length);
 for(const toArea of route.slice(1)){const r=await committed(s,'MOVE_AREA',{toArea});assert.deepEqual(await replay(s,r.events),r.nextState);s=r.nextState;}
 const option=travelOptions(s).find(t=>t.ready);assert.ok(option);const before=s,r=await committed(s,'TRAVEL_LOCATION',{toLocation:option.toLocation});s=r.nextState;
 assert.equal(s.wallets.pc_001.spirit_stones,before.wallets.pc_001.spirit_stones-option.fare);assert.equal(s.actors.pc_001.locationId,option.toLocation);
 assert.deepEqual(s.characterStart,initial);assert.deepEqual(await replay(before,r.events),s);
});

test('E2C-15 legacy SOURCE_ATTACH retains historical position, starter resources and wider skill selection',async()=>{
 const s=await initialState(),data={storyStart:'A Seat at the Table',traits:[],skills:['Sword Art','Qi Circulation','Meditation','Insight']};
 const r=await committed(s,'SOURCE_ATTACH',data);
 assert.deepEqual(r.nextState.actors,s.actors);assert.deepEqual(r.nextState.wallets,s.wallets);assert.deepEqual(r.nextState.inventories,s.inventories);
 assert.equal(r.nextState.sourceSystems.format,'jianghu-main-source-v1');assert.equal(r.nextState.characterStart,undefined);
 assert.equal(r.events[0].payload.combatCommand,undefined);assert.deepEqual(await replay(s,r.events),r.nextState);
});
