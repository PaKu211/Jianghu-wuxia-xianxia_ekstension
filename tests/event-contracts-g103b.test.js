import {test} from 'node:test';
import assert from 'node:assert/strict';
import {canonical,hashObject,clone} from '../src/core/crypto.js';
import {changes,applyPatch} from '../src/core/state-patch.js';
import {sealEvent} from '../src/core/event-contracts.js';
import {initialState} from '../src/core/rulesets.js';
import {apply,replay} from '../src/core/kernel.js';
const paths=new Set(['actors','sourceSystems','worldLife','npcRelationships','logicalTick']);
test('G103B-01 stable sorted diff, removal, array replacement, and whole-feature boundary',()=>{
  const before={actors:{z:[1,2],a:{hp:10,old:1}},sourceSystems:{v:1},worldLife:{v:1},npcRelationships:{v:1},logicalTick:0};
  const after={actors:{z:[2,3],a:{hp:8,new:2}},sourceSystems:{v:2},worldLife:{v:2},npcRelationships:{v:2},logicalTick:1};
  const patch=changes(before,after);
  assert.deepEqual(patch,[{path:['actors','a','hp'],op:'set',value:8},{path:['actors','a','new'],op:'set',value:2},{path:['actors','a','old'],op:'remove'},{path:['actors','z'],op:'set',value:[2,3]},{path:['logicalTick'],op:'set',value:1},{path:['npcRelationships'],op:'set',value:{v:2}},{path:['sourceSystems'],op:'set',value:{v:2}},{path:['worldLife'],op:'set',value:{v:2}}]);
  assert.deepEqual(applyPatch(before,patch,paths),after);assert.equal(before.actors.a.hp,10);
  patch[3].value[0]=99;assert.equal(after.actors.z[0],2);
});
test('G103B-02 replay patch rejects forbidden paths, missing parent, bad op and null entries atomically',()=>{
  const before={actors:{pc:{hp:10}}};const snapshot=clone(before);
  for(const patch of [null,{path:[],op:'set',value:0},{path:['seed'],op:'set',value:'a'},{path:['actors','__proto__','polluted'],op:'set',value:1},{path:['actors','constructor'],op:'set',value:1},{path:['actors','prototype'],op:'set',value:1},{path:['actors','missing','hp'],op:'set',value:1},{path:['actors','pc','hp'],op:'merge',value:0},{path:['actors','pc','missing'],op:'remove'},{path:['actors',1],op:'set',value:0},{path:['actors',...Array(8).fill('x')],op:'set',value:0}]){
    assert.throws(()=>applyPatch(before,[{path:['actors','pc','hp'],op:'set',value:5},patch],paths),/INVALID_PATCH/);assert.deepEqual(before,snapshot);
  }
  assert.equal({}.polluted,undefined);
});
test('G103B-03 event seal preserves canonical wire shape and historical digest',async()=>{
  const body={eventId:'branch-main_1',commandId:'x',sequence:1,branchId:'branch-main',turnIndex:1,kind:'WAIT',payload:{changes:[{path:['logicalTick'],op:'set',value:1}],summary:'Wait',origin:'manual-ui'},rollReceipt:null,prevHash:'genesis',beforeHash:'before'};
  const sealed=await sealEvent(body);assert.equal(sealed.eventHash,await hashObject(body));assert.equal(Object.hasOwn(body,'eventHash'),false);const {eventHash,...rest}=sealed;assert.equal(canonical(rest),canonical(body));
});
test('G103B-04 rehashed malicious patch rejected by kernel, original state unchanged',async()=>{
  const s=await initialState();const r=await apply(s,{commandId:'g103b_wait',campaignId:s.campaignId,branchId:s.branchId,actorId:'pc_001',origin:'manual-ui',expectedRevision:0,kind:'WAIT',payload:{ticks:1}});assert.ok(r.ok);assert.deepEqual(await replay(s,r.events),r.nextState);
  const {eventHash,...body}=clone(r.events[0]);body.payload.changes.push(null);const forged=await sealEvent(body);
  await assert.rejects(replay(s,[forged]),/INVALID_PATCH/);assert.equal(s.revision,0);assert.equal(s.logicalTick,0);
});

test('G103B-05 event sealing snapshots before async hashing and rejects invalid JSON',async()=>{
  const body={eventId:'e',commandId:'c',sequence:1,branchId:'branch-main',turnIndex:1,kind:'WAIT',payload:{changes:[],summary:'original',origin:'manual-ui'},rollReceipt:null,prevHash:'genesis',beforeHash:'before'};
  const expected=await hashObject(body);const pending=sealEvent(body);body.payload.summary='changed';const event=await pending;assert.equal(event.eventHash,expected);assert.equal(event.payload.summary,'original');
  await assert.rejects(sealEvent({...body,extra:undefined}),/UNSAFE_JSON_VALUE/);
});
