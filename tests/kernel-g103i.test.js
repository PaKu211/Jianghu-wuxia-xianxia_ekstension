import {test} from 'node:test';
import assert from 'node:assert/strict';
import {initialState} from '../src/core/rulesets.js';
import {apply,preview,replay} from '../src/core/kernel.js';
import {clone,canonical} from '../src/core/crypto.js';
import {captureCommand,coreCommand} from '../src/core/command-contracts.js';
import {changes,applyPatch} from '../src/core/state-patch.js';
const command=(s,kind='WAIT',payload={ticks:1})=>({commandId:'g103i',campaignId:s.campaignId,branchId:s.branchId,actorId:'pc_001',origin:'manual-ui',expectedRevision:s.revision,kind,payload});
test('G103I-01 kernel captures command and state before asynchronous hashing',async()=>{
 const s=await initialState(),original=clone(s),c=command(s),expected=await apply(original,clone(c));
 const pending=apply(s,c);c.payload.ticks=999999;c.kind='ADMIN_GRANT';s.wallets.pc_001.spirit_stones=999999;
 const actual=await pending;assert.deepEqual(actual,expected);assert.deepEqual(await replay(original,actual.events),actual.nextState);
});
test('G103I-02 actor and item lookup reject inherited properties and non-string IDs',async()=>{
 const s=await initialState();for(const id of ['constructor','toString','__proto__']){
  assert.equal(preview(s,{...command(s),actorId:id}).code,'ACTOR_NOT_FOUND');
  assert.equal(preview(s,command(s,'PURCHASE',{itemId:id,quantity:1})).code,'UNKNOWN_ITEM');
  assert.equal(preview(s,command(s,'ATTACK',{targetId:id,techniqueId:'basic_sword'})).code,'INVALID_TARGET');
 }
 assert.equal(preview(s,command(s,'ATTACK',{targetId:['npc_001'],techniqueId:'basic_sword'})).code,'INVALID_TARGET');
 assert.equal(preview(s,command(s,'USE_ITEM',{itemId:['training_herb']})).code,'UNKNOWN_ITEM_EFFECT');
});
test('G103I-03 wire snapshot preserves JSON fields, rejects unsafe input',async()=>{
 const s=await initialState(),c=command(s);assert.deepEqual(coreCommand(c),c);const snapshot=captureCommand(c);c.payload.ticks=3;assert.equal(snapshot.payload.ticks,1);
 for(const invalid of [{...c,payload:{ticks:1,extra:undefined}},{...c,origin:1},{...c,payload:{ticks:1.5}}])assert.throws(()=>captureCommand(invalid));
 const result=await apply(s,{...command(s),payload:{ticks:1,extra:undefined}});assert.equal(result.ok,false);assert.equal(result.events.length,0);
});
test('G103I-04 patch equality preserves arrays, whole ledgers, ordering and unsafe JSON rejection',()=>{
 const a={actors:{pc:{hp:10,items:[1,{z:3,a:2}]}},sourceSystems:{a:1,b:2},worldLife:{x:1},logicalTick:0};
 const b={logicalTick:1,worldLife:{x:2},sourceSystems:{b:2,a:1},actors:{pc:{items:[1,{a:2,z:3}],hp:9}}};
 const patch=changes(a,b);assert.deepEqual(patch,[{path:['actors','pc','hp'],op:'set',value:9},{path:['logicalTick'],op:'set',value:1},{path:['worldLife'],op:'set',value:{x:2}}]);
 assert.equal(canonical(applyPatch(a,patch,new Set(Object.keys(a)))),canonical(b));assert.throws(()=>changes({x:undefined},{x:undefined}),/UNSAFE_JSON_VALUE/);
});
