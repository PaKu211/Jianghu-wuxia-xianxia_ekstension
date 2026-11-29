import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {CHARACTER_STARTS,listCharacterStarts,getCharacterStart,verifyCharacterStarts} from '../src/source-systems/character-starts.js';
import {REGISTRY} from '../src/source-systems/data/public-registry.js';
import {checkTraitSelection,previewCharacterStart} from '../src/source-systems/source-rules.js';
import {TRAINABLE_SKILLS,EXTENDED_SKILLS,GENERALIZED_SKILLS} from '../src/source-systems/training.js';

const world=JSON.parse(await readFile(new URL('../worldpack/New World.json',import.meta.url),'utf8'));

test('E2 start presets agree with authored public location, area, world realm and exact grants',()=>{
 assert.deepEqual(verifyCharacterStarts(),{total:23,qi:17,uncultivated:6});
 for(const preset of listCharacterStarts()){
  const raw=world.storyStarts[preset.name],location=world.locations[preset.locationId];
  assert.ok(raw,preset.name);
  assert.deepEqual(raw.locations,[preset.locationId],preset.name);
  assert.deepEqual(raw.locationAreas,[preset.areaId],preset.name);
  assert.equal(location.initialKnown,true,preset.name);
  assert.equal(world.regions[location.region].realm,'Mortal Realm',preset.name);
  assert.ok(Object.hasOwn(location.areas,preset.areaId),preset.name);
  assert.ok(raw.description.includes(`Mortal Realm: ${preset.realmId}`),preset.name);
  assert.equal(preset.description,raw.description,preset.name);
  assert.deepEqual(REGISTRY.storyStarts[preset.name].startingItems,raw.startingItems,preset.name);
 }
});

test('E2 recommended choices satisfy source category and training gates without milestone traits',()=>{
 const traits=new Set(Object.values(REGISTRY.traitCategories).flatMap(c=>c.traits));
 const skills=new Set([...TRAINABLE_SKILLS,...EXTENDED_SKILLS,...GENERALIZED_SKILLS]);
 for(const preset of listCharacterStarts()){
  const choices=[...preset.requiredTraits,...preset.suggestedTraits];
  assert.equal(checkTraitSelection(choices).ok,true,preset.name);
  assert.equal(new Set(choices).size,choices.length,preset.name);
  assert.ok(choices.every(n=>traits.has(n)&&REGISTRY.traits[n].unlockedBy.length===0),preset.name);
  assert.ok(preset.suggestedSkills.length<=3,preset.name);
  assert.equal(new Set(preset.suggestedSkills).size,preset.suggestedSkills.length,preset.name);
  assert.ok(preset.suggestedSkills.every(n=>skills.has(n)),preset.name);
  if(preset.realmId==='Qi Condensation')assert.ok(preset.suggestedSkills.includes('Qi Circulation'),`${preset.name}: cultivation practice remains available`);
 }
});

test('E2 mortal openings preserve the explicit four-trait public character setup',()=>{
 const expected=['Uncultivated','Broken Spirit Root','Uncultivated Born','Mortal Frame'];
 const starts=listCharacterStarts().filter(s=>s.realmId==='Uncultivated');
 assert.equal(starts.length,6);
 for(const preset of starts){
  assert.deepEqual(preset.requiredTraits,expected,preset.name);
  assert.ok(expected.every(n=>preset.description.includes(n)),preset.name);
  assert.ok(preset.description.includes('Leave Extraordinary Origin empty'),preset.name);
  assert.equal(preset.suggestedTraits.length,0,preset.name);
  assert.deepEqual(world.storyStarts[preset.name].startingPartyNPCs,[],preset.name);
  assert.deepEqual(world.storyStarts[preset.name].startingQuests,[],preset.name);
  const plan=previewCharacterStart({storyStart:preset.name,traits:[...preset.requiredTraits],skills:[...preset.suggestedSkills]});
  assert.equal(plan.ok,true,preset.name);
  assert.deepEqual(plan.items,Object.fromEntries(world.storyStarts[preset.name].startingItems.map(x=>[x.item,x.quantity])),preset.name);
 }
});

test('E2 leaves contradictory, advanced and area-less starts outside executable creation',()=>{
 assert.equal(Object.keys(world.storyStarts).length,94);
 for(const name of ['Imperial Vanguard','Vermilion Magistrate','Siege Engineer','Reborn in the Gorge','The Heavens Take Notice','An Ordinary Morning',"The Ferryman's Helper",'One Question, Prepared']){
  assert.ok(REGISTRY.storyStarts[name],name);
  assert.equal(getCharacterStart(name),null,name);
 }
 const unresolved=Object.keys(world.storyStarts).filter(n=>getCharacterStart(n)===null);
 assert.equal(unresolved.length,71);
 assert.ok(world.storyStarts['Imperial Vanguard'].description.includes('not a cultivator'));
 assert.ok(world.storyStarts['Vermilion Magistrate'].description.includes('a mortal'));
});

test('E2 preset lookup fails closed and exported data cannot mutate future creation',()=>{
 for(const value of [undefined,null,0,{},[],new String('White Jade Initiate'),'__proto__','constructor','prototype','unknown'])assert.equal(getCharacterStart(value),null);
 assert.ok(Object.isFrozen(CHARACTER_STARTS));
 const start=getCharacterStart('White Jade Initiate');assert.ok(start);
 assert.ok(Object.isFrozen(start));assert.ok(Object.isFrozen(start.requiredTraits));assert.ok(Object.isFrozen(start.suggestedSkills));
 assert.throws(()=>{start.locationId='Heavenly Market City';},TypeError);
 assert.throws(()=>{start.requiredTraits.push('Earth Immortal');},TypeError);
 const first=listCharacterStarts();first.pop();
 assert.equal(listCharacterStarts().length,23);
 assert.deepEqual(listCharacterStarts().map(s=>s.name),Object.keys(CHARACTER_STARTS).sort());
});
