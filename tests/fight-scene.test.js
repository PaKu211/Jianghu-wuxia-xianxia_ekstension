import test from 'node:test';
import assert from 'node:assert/strict';
import {initialState} from '../src/core/rulesets.js';
import {apply,replay} from '../src/core/kernel.js';
import {composeNarratorContext} from '../src/world/context.js';
import {fightChoices} from '../src/ui/fight.js';
test('local choices depend on the actors and learned techniques, no scripted opponent',async()=>{
 const s=await initialState(),pc=s.actors.pc_001;
 const row=fightChoices(s).find(r=>r.kind==='ATTACK');assert.equal(row.kind,'ATTACK');assert.equal(row.payload.targetId,'npc_001');assert.match(row.label,/10 Qi/);
 pc.qi=0;assert.equal(fightChoices(s).filter(r=>r.kind==='ATTACK').length,0);pc.qi=100;
 s.actors.npc_001.areaId='Elsewhere';assert.equal(fightChoices(s).filter(r=>r.kind==='ATTACK').length,0);
});
test('the GM receives one exchange and returns agency to the player',async()=>{
 const s=await initialState(),row=fightChoices(s).find(r=>r.kind==='ATTACK');
 const r=await apply(s,{campaignId:s.campaignId,branchId:s.branchId,actorId:'pc_001',kind:row.kind,payload:row.payload,expectedRevision:s.revision,origin:'manual-ui',commandId:'exchange_v1_test'});
 assert.ok(r.ok,r.code);
 const event=r.events[0];
 assert.deepEqual(await replay(s,r.events),r.nextState);
 assert.match(composeNarratorContext(r.nextState,{lastEvent:event}).text,/basic sword.*Training Disciple HP/);
 for(const profile of ['ultra','lean','balanced']){
 const view=lastEvent=>composeNarratorContext(r.nextState,{profile,lastEvent,budgetTokens:600}).text;
 assert.match(view(event),/Player decides the next move/);
 assert.ok(view(event).includes(event.payload.summary));
 assert.doesNotMatch(view({...event,eventHash:'stale'}),/Player decides/);
 }
});
test('the same exchange changes emphasis with context and respects small budgets',async()=>{
 const s=await initialState();
 s.eventHeadHash='aa04';
 const view=(kind,summary,budgetTokens=600)=>composeNarratorContext(s,{budgetTokens,lastEvent:{
  kind,sequence:s.revision,branchId:s.branchId,eventHash:s.eventHeadHash,payload:{summary}
 }});
 assert.match(view('SPAR_TRAINING','Practice').text,/controlled practice/);
 assert.match(view('ATTACK','Missed rival').text,/without resolving a counter/);
 s.actors.pc_001.qi=1;
 assert.match(view('ATTACK','Missed rival').text,/strain of low Qi/);
 assert.match(view('ATTACK','Hit rival (Qi Ward absorbed 4)').text,/defense changed/);
 assert.match(view('NPC_COMBAT_RETREAT','Retreated').text,/disengagement/);
 const small=view('ATTACK','Missed rival',115);
 assert.ok(small.bytes<=345);
 assert.match(small.text,/Missed rival/);
 assert.doesNotMatch(view('WAIT','Waited').text,/Player decides/);
});
