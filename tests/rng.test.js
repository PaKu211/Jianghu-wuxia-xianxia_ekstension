import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {roll} from '../src/core/rng.js';
import {canonical,hashObject} from '../src/core/crypto.js';
const fixtures=JSON.parse(fs.readFileSync(new URL('../fixtures/golden.json',import.meta.url),'utf8'));
for(const [i,vector] of fixtures.rng.vectors.entries()){
  test(`M1-T07 RNG golden vector ${i+1}`,async()=>{
    const actual=await roll({seed:fixtures.rng.campaignSeed,...vector});
    for(const key of ['sides','drawIndex','attempt','digestHex','u32','face'])assert.equal(actual[key],vector[key]);
  });
}
test('M1-T02 canonical object order and array preservation',async()=>{
  assert.equal(canonical({b:2,a:{z:1,m:2}}),canonical({a:{m:2,z:1},b:2}));
  assert.equal(await hashObject({a:1,b:2}),await hashObject({b:2,a:1}));
  assert.notEqual(canonical([1,2]),canonical([2,1]));
  assert.throws(()=>canonical({a:1.25}),/UNSAFE_NUMBER/);
  assert.throws(()=>canonical({a:NaN}),/UNSAFE_NUMBER/);
  assert.throws(()=>canonical({a:-0}),/UNSAFE_NUMBER/);
});
test('M1-T28 invalid dice inputs rejected',async()=>{
  await assert.rejects(roll({seed:'invalid',branchId:'branch-main',commandId:'cmd_test'}),/INVALID_SEED/);
  await assert.rejects(roll({seed:fixtures.rng.campaignSeed,branchId:'branch|main',commandId:'cmd_test'}),/INVALID_ID/);
  await assert.rejects(roll({seed:fixtures.rng.campaignSeed,branchId:'branch-main',commandId:'cmd_test',sides:0}),/INVALID_SIDES/);
});
