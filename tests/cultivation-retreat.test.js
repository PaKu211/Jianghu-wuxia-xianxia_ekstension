import test from 'node:test';
import assert from 'node:assert/strict';
import {retreatStop} from '../src/ui/retreat.js';
import {initialState} from '../src/core/rulesets.js';
import {apply,replay} from '../src/core/kernel.js';
test('target uses existing meditation ticks, stops before breakthrough and replays',async()=>{
 const start=await initialState(),events=[];start.actors.pc_001.cultivationProgress=0;let s=start;
 while(!retreatStop(s,15)){
  assert.ok(events.length<10);
  const r=await apply(s,{kind:'MEDITATE',payload:{},actorId:'pc_001',origin:'manual-ui',campaignId:s.campaignId,branchId:s.branchId,commandId:'retreat_test_'+s.revision,expectedRevision:s.revision});
  assert.ok(r.ok,r.code);events.push(...r.events);s=r.nextState;
 }
 assert.equal(s.logicalTick,3);assert.equal(s.actors.pc_001.cultivationProgress,15);
 assert.equal(s.actors.pc_001.realmId,start.actors.pc_001.realmId);
 assert.ok(retreatStop(s,101));assert.ok(retreatStop({...s,npcCombat:{active:{}}},90));
 assert.ok(retreatStop({...s,rpgProgression:{seclusion:{}}},90));
 assert.deepEqual(await replay(start,events),s);
});
test('only the final meditation receipt needs a compact progress cue',async()=>{
 const {composeNarratorContext}=await import('../src/world/context.js');
 const state=await initialState();state.actors.pc_001.cultivationProgress=20;
 const lastEvent={sequence:state.revision,branchId:state.branchId,kind:'MEDITATE'};
 for(const profile of ['ultra','lean','balanced']){
  const r=composeNarratorContext(state,{profile,lastEvent,budgetTokens:360});
  assert.match(r.text,/Cultivation 20%/);
 }
});
