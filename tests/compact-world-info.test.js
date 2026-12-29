import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {buildWorldInfo} from '../scripts/export-compact-world-info.mjs';

const demo={
  realms:{},regions:{},factions:{},
  locations:{Pier:{name:'River Pier',basicInfo:'Ferry stop.',hiddenInfo:'NO EXPORT',areas:{Dock:{description:'NO EXPORT'}}}},
  npcs:{boat:{name:'Boat Seller',basicInfo:'Sells boats. {{user}}',portraitUrl:'NO EXPORT',hiddenInfo:'NO EXPORT'},secret:{name:'NO EXPORT',initialKnown:false,basicInfo:'NO EXPORT'}},
  aiInstructions:{extra:'NO EXPORT'},worldLore:{'tea-culture':{text:'---\n# Tea\n\nA cup.'},secret:{text:'NO EXPORT'}}
};
test('ignores hidden records, non-whitelisted fields and macro delimiters',()=>{
  const book=buildWorldInfo(demo);
  assert.doesNotMatch(JSON.stringify(book),/NO EXPORT|\{\{/);
  const [pier,person,tea]=Object.values(book.entries);
  assert.match(pier.content,/Dock/);
  assert.deepEqual(person.key,['Boat Seller']);
  assert.ok(tea.key.includes('teh hijau'));
  assert.match(tea.content,/A cup\./);
  assert.deepEqual(buildWorldInfo(demo),book);
});
test('rejects unsupported formats',()=>{
  assert.throws(()=>buildWorldInfo({entries:{}}),/Voyage/);
});
test('checks the supplied private Voyage file if available',{skip:!process.env.VOYAGE_WORLD},()=>{
  const source=JSON.parse(readFileSync(process.env.VOYAGE_WORLD,'utf8'));
  const book=buildWorldInfo(source);
  const list=Object.values(book.entries);
  for(const [index,e] of list.entries()){
    assert.equal(e.uid,index);
    assert.ok(e.key.length>0 && e.content.trim().length>0);
    assert.ok(e.excludeRecursion && e.preventRecursion && !e.constant && !e.ignoreBudget);
    assert.doesNotMatch(e.content,/https?:|\{\{|hiddenInfo|portraitUrl|\bapi_key\b/i);
  }
  const byKey=k=>list.find(e=>e.key.includes(k));
  assert.match(byKey('Jade River Crossing').content,/Old Ro/);
  assert.match(byKey('Old Ro').content,/2 Spirit Stones/);
  assert.match(byKey('Spice Quarter').content,/Noodle Row/);
  assert.match(byKey('tingkat kultivasi').content,/True Immortal/);
  assert.equal(byKey('Wol-Seong'),undefined);
  assert.equal(byKey('Bleed River'),undefined);
});
