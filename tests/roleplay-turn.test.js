import test from 'node:test';
import assert from 'node:assert/strict';
import {initialState} from '../src/core/rulesets.js';
import {parseExplicitPlayerAction} from '../src/ai/gm-proposal.js';
import {quickIntent} from '../src/ai/quick-intent.js';
test('roleplay actions resolve locally without model calls',async()=>{
 const state=await initialState();
 for(const line of ['Aku bermeditasi.','*Aku duduk bersila dan bermeditasi.*','Saya mulai berkultivasi','I meditate.','*I sit down and meditate*']){
  assert.equal(quickIntent(line)?.kind,'MEDITATE',line);
  assert.equal(parseExplicitPlayerAction(line,state)?.kind,'MEDITATE');
 }
 for(const line of ['Aku menunggu 2 giliran.','I wait 2 ticks'])assert.equal(parseExplicitPlayerAction(line,state)?.payload.ticks,2);
 for(const line of ['Aku tidak bermeditasi','Ia bermeditasi','"Aku bermeditasi"','I meditate?','Aku bermeditasi lalu menyerang','*Aku bermeditasi','Aku menunggu 0 giliran','I wait 99999999 ticks','I meditate\nI wait','Aku mau menyerang'])assert.equal(quickIntent(line),null,line);
});
test('turn preview uses only actual numeric changes and keeps hidden data out',async()=>{
 const {turnPreview}=await import('../src/ai/quick-intent.js');
 assert.equal(turnPreview([{path:['logicalTick'],op:'set',value:5},{path:['actors','pc_001','cultivationProgress'],op:'set',value:15},{path:['secret'],op:'set',value:'hidden'}],{logicalTick:4,actors:{pc_001:{cultivationProgress:10}}}),'Time 4 → 5 · Cultivation 10% → 15%');
});
