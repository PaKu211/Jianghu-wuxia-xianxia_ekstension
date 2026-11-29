import test from 'node:test';
import assert from 'node:assert/strict';
import '../src/core/kernel.js';
import {REGISTRY,PUBLIC_INDEX_SHA256,PUBLIC_CATALOG_COUNTS} from '../src/source-systems/data/public-registry.js';
import {catalogCounts,catalogSearch,previewCharacterStart} from '../src/source-systems/source-rules.js';
import {checkAbilityLearning} from '../src/source-systems/progression.js';
import {hashObject} from '../src/core/crypto.js';
const pending=()=>Object.entries(Object.getOwnPropertyDescriptors(REGISTRY)).filter(([,d])=>typeof d.get==='function').map(([k])=>k);
test('G103H-01 kernel startup and catalog counts leave four public groups unmaterialized; each group loads once',()=>{
 assert.deepEqual(pending(),['gameModes','premadeCharacters','traitCategories','traits']);
 assert.equal(catalogCounts,PUBLIC_CATALOG_COUNTS);assert.equal(catalogCounts.traits,709);
 const traits=REGISTRY.traits;assert.equal(REGISTRY.traits,traits);assert.equal(Object.keys(traits).length,709);
 assert.equal(Object.getOwnPropertyDescriptor(REGISTRY,'traits').writable,true);
 assert.deepEqual(pending(),['gameModes','premadeCharacters','traitCategories']);
 assert.equal(REGISTRY.premadeCharacters.length,25);assert.equal(REGISTRY.premadeCharacters,REGISTRY.premadeCharacters);
});
test('G103H-02 full projection and all section counts match SHA-pinned historical registry',async()=>{
 assert.equal(await hashObject(REGISTRY),PUBLIC_INDEX_SHA256);
 assert.equal(PUBLIC_INDEX_SHA256,'fa22572d3d2fec7aae6b455e8be483e107768dd540c33de407ec135b3afd9d68');
 for(const [group,count] of Object.entries(catalogCounts))assert.equal(Object.keys(REGISTRY[group]).length,count);
 assert.deepEqual(pending(),[]);
});
test('G103H-03 bounded source catalog search matches prior scan and returns detached records',()=>{
 const old=(group,query,limit,category='')=>{const n=Number.isSafeInteger(limit)&&limit>=0&&limit<=100?limit:30;const needle=String(query).normalize('NFKC').toLowerCase().trim().slice(0,90);return Object.entries(REGISTRY[group]).filter(([name,item])=>(!category||item.category===category)&&(!needle||(name+' '+(item.description||'')).toLowerCase().includes(needle))).slice(0,n).map(([key,row])=>({key,...structuredClone(row)}));};
 for(const group of ['traits','abilities','itemTypes','skills','storyStarts','gameModes','traitCategories'])for(const q of ['','Qi','Ｓｗｏｒｄ','not present abc','heaven'])for(const n of [0,1,12,100,101,-1])assert.deepEqual(catalogSearch(group,q,{limit:n}),old(group,q,n));
 assert.deepEqual(catalogSearch('itemTypes','',{limit:5,category:'Pill'}),old('itemTypes','',5,'Pill'));
 const result=catalogSearch('traits','',{limit:1})[0],original=REGISTRY.traits[result.key].description;result.description='test mutation';assert.equal(REGISTRY.traits[result.key].description,original);
 assert.equal(previewCharacterStart({storyStart:'A Seat at the Table',traits:[],skills:[]}).ok,true);
});
test('G103H-04 character level requirements without variable remain valid',()=>{
 const name="Death's Tempering Art";const profile={learnedAbilities:[],skills:{},attributes:{},traits:[],characterLevel:39};
 // Additional requirements, if any, are satisfied by this profile.
 for(const r of REGISTRY.abilities[name].requirements){if(r.type==='skill')profile.skills[r.variable]=r.amount;if(r.type==='attribute')profile.attributes[r.variable]=r.amount;if(r.type==='trait')profile.traits.push(r.variable);}
 assert.equal(checkAbilityLearning(profile,name).ok,false);assert.equal(checkAbilityLearning({...profile,characterLevel:40},name).ok,true);
});
