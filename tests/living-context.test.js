import {test} from 'node:test';
import assert from 'node:assert/strict';
import {initialState} from '../src/core/rulesets.js';
import {apply} from '../src/core/kernel.js';
import {composeNarratorContext} from '../src/world/context.js';
const command=(s,ticks)=>({commandId:'context-ambient',campaignId:s.campaignId,branchId:s.branchId,expectedRevision:s.revision,actorId:'pc_001',kind:'WAIT',payload:{ticks},origin:'manual-ui'});
test('LC-T01 default read-only prompt does not inflate due to living world',async()=>{
 const s=await initialState();const r=await apply(s,command(s,8));assert.equal(r.ok,true);
 const ctx=composeNarratorContext(r.nextState,{budgetTokens:240});
 assert.doesNotMatch(ctx.text,/ambient hint/);assert.ok(ctx.estimatedTokens<=240);
});
test('LC-T02 opt-in local hint is factual and stays within budget',async()=>{
 const s=await initialState();const r=await apply(s,command(s,8));
 const aligned=structuredClone(r.nextState);aligned.actors.pc_001.areaId=aligned.worldPulse.entries[0].areaId;
 const ctx=composeNarratorContext(aligned,{budgetTokens:240,includeAmbient:true,profile:'balanced'});
 assert.match(ctx.text,/source-backed ambient hint/);assert.match(ctx.text,/Brew Sister Yoon|Ferry Captain Yoon/);
 assert.doesNotMatch(ctx.text,/hiddenInfo|ADMIN_GRANT/);assert.ok(ctx.estimatedTokens<=240);
});
test('LC-T03 old saves remain valid with ambient on but no pulse',async()=>{
 const s=await initialState();delete s.worldPulse;
 const ctx=composeNarratorContext(s,{includeAmbient:true,budgetTokens:240});
 assert.doesNotMatch(ctx.text,/ambient hint/);assert.ok(ctx.estimatedTokens<=240);
});
test('LC-T04 low budget never exceeds its own conservative ceiling',async()=>{
 const s=await initialState(),r=await apply(s,command(s,800));
 for(const n of [100,120,180,240,360,600]){
  const x=composeNarratorContext(r.nextState,{includeAmbient:true,budgetTokens:n});
  assert.ok(x.estimatedTokens<=n,`${n} got ${x.estimatedTokens}`);
 }
});
