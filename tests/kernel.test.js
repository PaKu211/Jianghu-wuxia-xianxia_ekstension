import{test}from'node:test';import assert from'node:assert/strict';
import{initialState}from'../src/core/rulesets.js';
import{apply,preview,replay}from'../src/core/kernel.js';
import{hashObject,clone}from'../src/core/crypto.js';
const cmd=(s,kind,payload={},id='cmd-test-001', extra={})=>({commandId:id,campaignId:s.campaignId,branchId:s.branchId,expectedRevision:s.revision,actorId:'pc_001',origin:'manual-ui',kind,payload,...extra});
const make=()=>initialState({rulesetId:'sample-xianxia'});

test('M1-T01 deterministic same inputs, independent clones, replay',async()=>{
  const s=await make(),command=cmd(s,'BREAKTHROUGH',{},'cmd-breakthrough-001');
  const a=await apply(clone(s),command),b=await apply(clone(s),command);
  assert.deepEqual(a,b);assert.equal(a.ok,true);
  assert.deepEqual(await replay(s,a.events),a.nextState);
  assert.deepEqual(s,await make());
});
test('M1-T03 invalid commands atomic and zero events',async()=>{
  const s=await make(),h=await hashObject(s);
  for(const [kind,payload] of [['BROKEN',{}],['WAIT',{ticks:-1}],['WAIT',{ticks:1.5}],['ATTACK',{targetId:'does-not-exist',techniqueId:'basic_sword'}]]){
    const a=await apply(s,cmd(s,kind,payload));assert.equal(a.ok,false);assert.equal(a.events.length,0);assert.equal(await hashObject(s),h);
  }
});
test('M1-T06 stale revisions rejected',async()=>{
  const s=await make(),r=await apply(s,cmd(s,'WAIT',{ticks:1},'cmd-a',{expectedRevision:7}));
  assert.equal(r.code,'REVISION_CONFLICT');assert.deepEqual(r.nextState,s);
});
test('M1-T08 invalid breakthrough does not spend Qi, pill or RNG',async()=>{
  const s=await make();s.actors.pc_001.qi=79;const h=await hashObject(s);
  const result=await apply(s,cmd(s,'BREAKTHROUGH',{},'cmd-invalid-break'));
  assert.equal(result.code,'PRECONDITION_FAILED');assert.equal(result.events.length,0);assert.equal(await hashObject(s),h);
});
test('M1-T09 success breakthrough exact fixture',async()=>{
  const s=await make(),r=await apply(s,cmd(s,'BREAKTHROUGH',{},'cmd-breakthrough-001'));
  assert.equal(r.receipt.dice.face,15);assert.equal(r.nextState.actors.pc_001.qi,40);
  assert.equal(r.nextState.actors.pc_001.realmId,'qi_condensation');assert.equal(r.nextState.actors.pc_001.cultivationProgress,0);
  assert.equal(r.nextState.inventories.pc_001.items.spirit_pill,undefined);assert.equal(r.revision,1);
});
test('M1-T10 failed breakthrough exact fixture',async()=>{
  const s=await make(),r=await apply(s,cmd(s,'BREAKTHROUGH',{},'cmd-breakthrough-002'));
  assert.equal(r.receipt.dice.face,9);assert.equal(r.nextState.actors.pc_001.hp,85);
  assert.equal(r.nextState.actors.pc_001.qi,40);assert.equal(r.nextState.actors.pc_001.meridianIntegrity,70);
  assert.equal(r.nextState.actors.pc_001.realmId,'body_tempering');assert.equal(r.nextState.actors.pc_001.cultivationProgress,100);
});
test('M1-T11 realm jump blocked on first transition',async()=>{
  const s=await make();s.actors.pc_001.realmId='qi_condensation';
  const r=await apply(s,cmd(s,'BREAKTHROUGH',{},'cmd-jump'));assert.equal(r.code,'PRECONDITION_FAILED');
});
test('M1-T12 combat miss spends Qi but no target HP',async()=>{
  const s=await make();const before=s.actors.npc_001.hp;
  // attacker attack rating 10 + mastery 2 + roll - defender 8 >= 12 iff face >= 8
  let found=null;
  for(let i=0;i<80;i++){
    const c=cmd(s,'ATTACK',{targetId:'npc_001',techniqueId:'basic_sword'},`cmd-miss-${i}`);
    const r=await apply(s,c);if(r.receipt.dice.face<8){found=r;break;}
  }
  assert.ok(found,'Find a deterministic low roll');assert.equal(found.nextState.actors.pc_001.qi,90);
  assert.equal(found.nextState.actors.npc_001.hp,before);
});
test('M1-T13 successful hit uses exact damage calculation',async()=>{
  const s=await make();let found=null;
  for(let i=0;i<80;i++){
    const r=await apply(s,cmd(s,'ATTACK',{targetId:'npc_001',techniqueId:'basic_sword'},`cmd-hit-${i}`));
    if(r.receipt.dice.face>=8){found=r;break;}
  }
  assert.ok(found);assert.equal(found.nextState.actors.npc_001.hp,34); // 10 + floor(40/10) - 3 = 11 damage
  assert.equal(found.nextState.actors.pc_001.qi,90);
});
test('M1-T14 insufficient Qi combat reject',async()=>{
  const s=await make();s.actors.pc_001.qi=9;
  const r=await apply(s,cmd(s,'ATTACK',{targetId:'npc_001',techniqueId:'basic_sword'}));assert.equal(r.code,'INSUFFICIENT_QI');
});
test('M1-T15 dead actor cannot act',async()=>{
  const s=await make();s.actors.pc_001.hp=0;s.actors.pc_001.alive=false;
  const r=await apply(s,cmd(s,'MEDITATE'));assert.equal(r.code,'ACTOR_INCAPACITATED');
});
test('M1-T16 purchase atomically decrements balance and adds inventory',async()=>{
  const s=await make();const r=await apply(s,cmd(s,'PURCHASE',{itemId:'training_herb',quantity:2}));
  assert.equal(r.ok,true);assert.equal(r.nextState.wallets.pc_001.copper,210);assert.equal(r.nextState.inventories.pc_001.items.training_herb,2);
});
test('M1-T17 insufficient funds and capacity rejects without spend',async()=>{
  const s=await make();s.wallets.pc_001.copper=10;
  const r=await apply(s,cmd(s,'PURCHASE',{itemId:'training_herb',quantity:2}));assert.equal(r.code,'INSUFFICIENT_FUNDS');assert.equal(s.wallets.pc_001.copper,10);
  s.wallets.pc_001.copper=250;s.inventories.pc_001.capacity=1;
  const r2=await apply(s,cmd(s,'PURCHASE',{itemId:'training_herb',quantity:1}));assert.equal(r2.code,'CAPACITY_EXCEEDED');
});
test('M1-T18 meditate resource caps and time advances once',async()=>{
  const s=await make();s.actors.pc_001.qi=99;s.actors.pc_001.cultivationProgress=99;
  const r=await apply(s,cmd(s,'MEDITATE'));
  assert.equal(r.ok,true);assert.equal(r.nextState.actors.pc_001.qi,100);assert.equal(r.nextState.actors.pc_001.cultivationProgress,100);assert.equal(r.nextState.logicalTick,1);
});
test('M1-T23 generic kernel supports source-faithful Murim realm list and Xianxia fixture',async()=>{
  const a=await initialState(),b=await make();
  assert.equal(a.rulesetId,'murim-starter');assert.equal(a.actors.pc_001.realmId,'Qi Condensation');
  assert.equal(b.rulesetId,'sample-xianxia');assert.equal(b.actors.pc_001.realmId,'body_tempering');
  const c=await apply(a,cmd(a,'BREAKTHROUGH',{},'cmd-breakthrough-001'));
  assert.equal(c.ok,true);assert.equal(c.nextState.actors.pc_001.realmId,'Foundation Establishment');
});
test('M1-T26 cannot grant from manual-ui or unknown resources',async()=>{
  const s=await make();const one=await apply(s,cmd(s,'ADMIN_GRANT',{resource:'copper',amount:500}));assert.equal(one.code,'PERMISSION_DENIED');
  const two=await apply(s,cmd(s,'ADMIN_GRANT',{resource:'other',amount:500},'cmd-admin',{origin:'system-admin'}));assert.equal(two.code,'INVALID_RESOURCE');
});
test('M1-T28 integer overflows and malformed payloads fail cleanly',async()=>{
  const s=await make();s.wallets.pc_001.copper=Number.MAX_SAFE_INTEGER;
  const r=await apply(s,cmd(s,'ADMIN_GRANT',{resource:'copper',amount:500},'cmd-admin',{origin:'system-admin'}));assert.equal(r.ok,false);
  const bad=await apply(await make(),cmd(await make(),'PURCHASE',{itemId:'training_herb',quantity:1.5}));assert.equal(bad.code,'INVALID_INTEGER');
});
test('M1-T24 no network, fetch, or LLM use in kernel',async()=>{
  const prior=globalThis.fetch;globalThis.fetch=()=>{throw new Error('NETWORK_CALLED');};
  try{const s=await make(),r=await apply(s,cmd(s,'MEDITATE'));assert.equal(r.ok,true);}finally{globalThis.fetch=prior;}
});
