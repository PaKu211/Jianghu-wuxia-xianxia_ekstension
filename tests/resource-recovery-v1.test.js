import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {initialState} from '../src/core/rulesets.js';
import {apply} from '../src/core/kernel.js';
import {canonical,clone} from '../src/core/crypto.js';
import {advanceRpgProgression} from '../src/source-systems/rpg-progression.js';
import {routeWithinLocation} from '../src/world/geography.js';
import {RESOURCE_RECOVERY_TERMS,RESOURCE_RECOVERY_KINDS,RESOURCE_RECOVERY_SHELTERS,previewResourceRecovery,applyResourceRecovery,advanceResourceRecovery,assertResourceRecovery,resourceQiRecoveryTicks,resourceRecoveryView} from '../src/source-systems/resource-recovery.js';

const cmd=(kind,payload={},over={})=>({kind,payload,actorId:'pc_001',origin:'manual-ui',...over});
let basePromise;
async function base(){
 basePromise??=(async()=>{
  let s=await initialState({campaignId:'resource-unit-v1'});
  const step=async(kind,payload={})=>{const c={...cmd(kind,payload),campaignId:s.campaignId,branchId:s.branchId,commandId:`unit_${s.revision}_${kind}`,expectedRevision:s.revision},r=await apply(s,c);assert.ok(r.ok,`${kind}: ${r.code}`);s=r.nextState;};
  await step('SOURCE_ATTACH',{storyStart:'The Heavens Take Notice',traits:[],skills:['Qi Circulation','Meditation']});
  await step('SOURCE_ASSIGN_ATTRIBUTES',{attributes:{body:13,agility:13,endurance:13,spirit:13,comprehension:13,presence:11}});await step('SOURCE_ENABLE_PROGRESSION');
  const p=s.actors.pc_001;for(const toArea of routeWithinLocation(p.locationId,p.areaId,'cottage').slice(1))await step('MOVE_AREA',{toArea});
  await step('RPG_ENABLE');return s;
 })();return clone(await basePromise);
}
function act(s,kind,payload={},over={}){
 const d=clone(s),c=cmd(kind,payload,over),g=previewResourceRecovery(d,c),summary=applyResourceRecovery(d,c,g);
 const note=advanceResourceRecovery(s,d,c);advanceRpgProgression(s,d,c);d.revision++;assertResourceRecovery(d);return {state:d,summary:summary+note,command:c};
}
async function enabled(){return act(await base(),'RESOURCE_RECOVERY_ENABLE').state;}
// These local probes deliberately change deficits/statuses to test a pure
// settler. They are not evidence of an in-game injury or status acquisition.
function elapsed(s,ticks,kind='WAIT',edit=()=>{},over={},rpg=true){
 const d=clone(s),c=cmd(kind,{},over);d.logicalTick+=ticks;edit(d);const summary=advanceResourceRecovery(s,d,c);if(rpg)advanceRpgProgression(s,d,c);d.revision++;assertResourceRecovery(d);return {state:d,summary,command:c};
}
function deny(s,c,code){const before=canonical(s);assert.throws(()=>previewResourceRecovery(s,c),new RegExp(code));assert.equal(canonical(s),before);}
function seal(state,{cast=state.logicalTick-1,expires=state.logicalTick+3,name='Sealing Formation Bind',targetId='pc_001'}={}){
 state.abilityEffects={active:{silence:{name,targetId,castTick:cast,expiresAt:expires,hitsRemaining:0}}};
}

test('REC-01 numerical rates and explicit resource recovery clauses match independent source fields',()=>{
 const source=JSON.parse(readFileSync(new URL('../worldpack/New World.json',import.meta.url),'utf8')),r=source.resourceSettings,t=RESOURCE_RECOVERY_TERMS;
 assert.equal(t.hpPerTick,r.Vitality.rechargeRate);assert.equal(t.qiPerTick,r.Qi.rechargeRate);assert.equal(t.hpRestMultiplier,r.Vitality.restRechargeMultiplier);assert.equal(t.qiRestMultiplier,r.Qi.restRechargeMultiplier);
 assert.equal(r.Willpower.rechargeRate,4);assert.equal(r.Willpower.restRechargeMultiplier,2);assert.match(r.Qi.usageInstructions,/Consuming a Spirit Stone \(explicit player action\): \+30/);assert.match(r.Qi.usageInstructions,/Combat victory surge: \+20 to \+30/);assert.match(r.Vitality.usageInstructions,/Victory second wind: \+10 to \+15/);
 assert.deepEqual(RESOURCE_RECOVERY_KINDS,['RESOURCE_RECOVERY_ENABLE','RESOURCE_FULL_REST','RESOURCE_CONSUME_STONE']);assert.equal(Object.keys(RESOURCE_RECOVERY_SHELTERS).length,10);
});

test('REC-02 optional activation costs no tick or refill and requires explicit manual RPG consent',async()=>{
 const s=await base();s.actors.pc_001.hp=30;s.actors.pc_001.qi=20;
 const d=clone(s);d.logicalTick+=30;assert.equal(advanceResourceRecovery(s,d,cmd('WAIT')), '');assert.deepEqual(d.actors,s.actors);
 const r=act(s,'RESOURCE_RECOVERY_ENABLE');assert.deepEqual(r.state.actors,s.actors);assert.equal(r.state.logicalTick,s.logicalTick);assert.deepEqual(r.state.wallets,s.wallets);assert.equal(r.state.rpgProgression.willpower,s.rpgProgression.willpower);assert.equal(r.state.resourceRecovery.hpRecovered,0);
 deny(r.state,cmd('RESOURCE_RECOVERY_ENABLE'),'RESOURCE_RECOVERY_ALREADY_ENABLED');
 for(const over of [{origin:'ai-model'},{origin:'gm-reviewed',gmSchema:3},{gmSchema:3},{actorId:'npc_001'}])deny(s,cmd('RESOURCE_RECOVERY_ENABLE',{},over),'RESOURCE_RECOVERY_PLAYER_REQUIRED');
 const noRpg=clone(s);delete noRpg.rpgProgression;deny(noRpg,cmd('RESOURCE_RECOVERY_ENABLE'),'RESOURCE_RECOVERY_RPG_REQUIRED');
 deny(s,cmd('RESOURCE_FULL_REST'),'RESOURCE_RECOVERY_NOT_ENABLED');
});

test('REC-03 passive HP/Qi uses elapsed time once; NPC meters and WP belong to other systems',async()=>{
 const s=await enabled();s.actors.pc_001.hp=50;s.actors.pc_001.qi=20;s.actors.npc_001.hp=30;s.actors.npc_001.qi=10;
 const d=clone(s);d.logicalTick++;d.actors.pc_001.qi=0;const wp=d.rpgProgression.willpower,c=cmd('ATTACK',{targetId:'npc_001'}),note=advanceResourceRecovery(s,d,c);
 assert.equal(d.actors.pc_001.hp,51);assert.equal(d.actors.pc_001.qi,10);assert.equal(d.rpgProgression.willpower,wp);assert.deepEqual(d.actors.npc_001,s.actors.npc_001);assert.match(note,/1 HP, 10 Qi/);
 const done=canonical(d);assert.equal(advanceResourceRecovery(s,d,c),'');assert.equal(canonical(d),done);
});

test('REC-04 explicit rest multipliers are distinct from ordinary waiting and do not replace legacy heal',async()=>{
 const s=await enabled();s.actors.pc_001.hp=10;s.actors.pc_001.qi=0;
 const wait=elapsed(s,2),rest=elapsed(s,2,'REST_RECOVER',d=>{d.actors.pc_001.hp+=20;});
 assert.equal(wait.state.actors.pc_001.hp,12);assert.equal(wait.state.actors.pc_001.qi,20);assert.equal(rest.state.actors.pc_001.hp,34);assert.equal(rest.state.actors.pc_001.qi,60);
});

test('REC-05 a Spirit Stone spends one wallet unit, adds up to 30 Qi and then one ordinary tick',async()=>{
 const s=await enabled();s.actors.pc_001.qi=10;s.actors.pc_001.hp=50;const balance=s.wallets.pc_001.spirit_stones;
 const r=act(s,'RESOURCE_CONSUME_STONE');assert.equal(r.state.wallets.pc_001.spirit_stones,balance-1);assert.equal(r.state.actors.pc_001.qi,50);assert.equal(r.state.actors.pc_001.hp,51);assert.equal(r.state.resourceRecovery.stonesConsumed,1);assert.equal(r.state.resourceRecovery.lastStone.qi,30);assert.equal(r.state.resourceRecovery.qiRecovered,40);assert.deepEqual(r.state.sourceSystems.inventory,s.sourceSystems.inventory);
 const c=cmd('RESOURCE_CONSUME_STONE'),gate=previewResourceRecovery(s,c),before=canonical(s);assert.throws(()=>applyResourceRecovery(s,c,{...gate,price:0}),/RESOURCE_RECOVERY_GATE_INVALID/);assert.equal(canonical(s),before);
 const poor=clone(s);poor.wallets.pc_001.spirit_stones=0;deny(poor,c,'RESOURCE_RECOVERY_STONE_REQUIRED');
 const cap=clone(s);cap.actors.pc_001.qi=cap.actors.pc_001.maxQi;deny(cap,c,'RESOURCE_RECOVERY_NO_EFFECT');
 deny(s,cmd('RESOURCE_CONSUME_STONE',{quantity:20}),'RESOURCE_RECOVERY_PAYLOAD_INVALID');
 for(const over of [{origin:'ai-model'},{origin:'gm-reviewed',gmSchema:2},{gmSchema:3}])deny(s,cmd('RESOURCE_CONSUME_STONE',{},over),'RESOURCE_RECOVERY_PLAYER_REQUIRED');
 assert.equal(act(s,'RESOURCE_CONSUME_STONE',{}, {origin:'gm-reviewed',gmSchema:3}).state.resourceRecovery.stonesConsumed,1);
});

test('REC-06 full rest restores HP/Qi via recovery and WP once through RPG without a meridian rewrite',async()=>{
 const s=await enabled();s.actors.pc_001.hp=20;s.actors.pc_001.qi=0;s.actors.pc_001.meridianIntegrity=61;s.rpgProgression.willpower=0;
 const r=act(s,'RESOURCE_FULL_REST');assert.equal(r.state.logicalTick,s.logicalTick+16);assert.equal(r.state.actors.pc_001.hp,r.state.actors.pc_001.maxHp);assert.equal(r.state.actors.pc_001.qi,r.state.actors.pc_001.maxQi);assert.equal(r.state.rpgProgression.willpower,r.state.rpgProgression.maxWillpower);assert.equal(r.state.actors.pc_001.meridianIntegrity,61);assert.deepEqual(r.state.wallets,s.wallets);assert.equal(r.state.resourceRecovery.fullRests,1);assert.equal(r.state.resourceRecovery.hpRecovered,s.actors.pc_001.maxHp-20);assert.equal(r.state.resourceRecovery.qiRecovered,s.actors.pc_001.maxQi);
 deny(r.state,cmd('RESOURCE_FULL_REST'),'RESOURCE_RECOVERY_NO_EFFECT');
});

test('REC-07 shelter, active encounter and life gates prevent unsafe or useless full rest',async()=>{
 const s=await enabled();s.actors.pc_001.hp=50;
 const remote=clone(s);remote.actors.pc_001.areaId='Market Square';deny(remote,cmd('RESOURCE_FULL_REST'),'RESOURCE_RECOVERY_SHELTER_REQUIRED');
 for(const edit of [d=>d.sourceCombat={bind:{}},d=>d.sourceStatuses={burn:{}},d=>d.sourceStatuses={frost:{}},d=>d.abilityEffects={active:{bind:{}}},d=>seal(d)]){const d=clone(s);edit(d);deny(d,cmd('RESOURCE_FULL_REST'),'RESOURCE_RECOVERY_ACTIVE_CONFLICT');}
 const dead=clone(s);dead.actors.pc_001.hp=0;dead.actors.pc_001.alive=false;deny(dead,cmd('RESOURCE_FULL_REST'),'ACTOR_INCAPACITATED');assert.equal(elapsed(dead,100).state.actors.pc_001.hp,0);
 const killed=elapsed(s,50,'ATTACK',d=>{d.actors.pc_001.hp=0;d.actors.pc_001.alive=false;});assert.equal(killed.state.actors.pc_001.hp,0);assert.equal(killed.state.actors.pc_001.qi,s.actors.pc_001.qi);
});

test('REC-08 historical seal intervals remain blocked after expiry and overlapping intervals merge once',()=>{
 const a={logicalTick:10,abilityEffects:{active:{}}};seal(a,{cast:9,expires:13});
 const expired={logicalTick:20};assert.equal(resourceQiRecoveryTicks(a,expired),7);
 const same={logicalTick:20,abilityEffects:clone(a.abilityEffects)};assert.equal(resourceQiRecoveryTicks(a,same),7);
 const replaced={logicalTick:20,abilityEffects:{active:{}}};seal(replaced,{cast:13,expires:17});assert.equal(resourceQiRecoveryTicks(a,replaced),3);
 const future={logicalTick:20,abilityEffects:{active:{}}};seal(future,{cast:30,expires:34});assert.equal(resourceQiRecoveryTicks({logicalTick:10},future),10);
 const nonRecovery={logicalTick:10,abilityEffects:{active:{}}};seal(nonRecovery,{cast:9,expires:30,name:'Soul Chain Bind'});assert.equal(resourceQiRecoveryTicks(nonRecovery,expired),10);
 assert.throws(()=>resourceQiRecoveryTicks({logicalTick:20},{logicalTick:19}),/RESOURCE_RECOVERY_SETTLEMENT_ORDER/);
});

test('REC-09 Qi restoration never crosses a seal even when its ledger was already cleaned up',async()=>{
 const s=await enabled();s.actors.pc_001.qi=0;seal(s,{expires:s.logicalTick+3});deny(s,cmd('RESOURCE_CONSUME_STONE'),'RESOURCE_RECOVERY_QI_SEALED');
 const r=elapsed(s,10,'WAIT',d=>{delete d.abilityEffects;});assert.equal(r.state.actors.pc_001.qi,70);
 const all=await enabled();all.actors.pc_001.qi=0;seal(all,{expires:all.logicalTick+10});const still=elapsed(all,2);assert.equal(still.state.actors.pc_001.qi,0);
});

test('REC-10 capacity increases never retroactively refill awakening or trait gains',async()=>{
 const s=await enabled();s.actors.pc_001.hp=50;s.actors.pc_001.maxHp=100;s.actors.pc_001.qi=0;s.actors.pc_001.maxQi=0;
 const r=elapsed(s,16,'RPG_AWAKEN',d=>{d.actors.pc_001.maxQi=100;d.actors.pc_001.qi=20;d.actors.pc_001.maxHp=200;},{},false);
 assert.equal(r.state.actors.pc_001.qi,20);assert.equal(r.state.actors.pc_001.hp,66);
 const grown=elapsed(s,16,'RPG_SELECT_TRAIT',d=>{d.actors.pc_001.maxHp=200;d.actors.pc_001.hp=150;},{},false);assert.equal(grown.state.actors.pc_001.hp,150);
 const shrunk=elapsed(s,16,'WAIT',d=>{d.actors.pc_001.maxHp=60;},{},false);assert.equal(shrunk.state.actors.pc_001.hp,60);
});

test('REC-11 real transition condition awards one compact second-wind receipt and no XP or items',async()=>{
 const s=await enabled();s.actors.pc_001.hp=50;s.actors.pc_001.qi=0;
 const kill=d=>{d.actors.npc_001.hp=0;d.actors.npc_001.alive=false;};
 const r=elapsed(s,1,'ATTACK',kill,{payload:{targetId:'npc_001'}});assert.equal(r.state.actors.pc_001.hp,61);assert.equal(r.state.actors.pc_001.qi,30);assert.equal(r.state.resourceRecovery.victories,1);assert.deepEqual(r.state.resourceRecovery.lastVictory,{revision:r.state.revision,tick:r.state.logicalTick,targetId:'npc_001',hp:10,qi:20});assert.deepEqual(r.state.sourceSystems,s.sourceSystems);assert.deepEqual(r.state.wallets,s.wallets);assert.deepEqual(r.state.inventories,s.inventories);
 assert.equal(advanceResourceRecovery(s,r.state,r.command),'');const later=elapsed(r.state,1,'ATTACK',()=>{}, {payload:{targetId:'npc_001'}});assert.equal(later.state.resourceRecovery.victories,1);
 for(const kind of ['COMBAT_CAST','COMBAT_EQUIPPED_ATTACK','ABILITY_EXECUTE'])assert.equal(elapsed(s,1,kind,kill,{payload:{targetId:'npc_001'}}).state.resourceRecovery.victories,1);
 for(const [kind,over] of [['WAIT',{payload:{targetId:'npc_001'}}],['SPAR_TRAINING',{payload:{targetId:'npc_001'}}],['ATTACK',{actorId:'npc_001',payload:{targetId:'npc_001'}}],['COMBAT_CAST',{payload:{name:'Qi Ward'}}]])assert.equal(elapsed(s,1,kind,kill,over).state.resourceRecovery.victories,0);
});

test('REC-12 victory recovery observes caps, Qi suppression and PC death without resurrection',async()=>{
 const s=await enabled();s.actors.pc_001.hp=s.actors.pc_001.maxHp;s.actors.pc_001.qi=s.actors.pc_001.maxQi;
 const kill=d=>{d.actors.npc_001.hp=0;d.actors.npc_001.alive=false;};const r=elapsed(s,1,'ATTACK',kill,{payload:{targetId:'npc_001'}});assert.equal(r.state.resourceRecovery.lastVictory.hp,0);assert.equal(r.state.resourceRecovery.lastVictory.qi,0);assert.equal(r.state.resourceRecovery.victories,1);
 const sealed=clone(s);sealed.actors.pc_001.qi=0;seal(sealed,{expires:sealed.logicalTick+10});assert.equal(elapsed(sealed,1,'ATTACK',kill,{payload:{targetId:'npc_001'}}).state.actors.pc_001.qi,0);
 const dead=elapsed(s,1,'ATTACK',d=>{kill(d);d.actors.pc_001.hp=0;d.actors.pc_001.alive=false;},{payload:{targetId:'npc_001'}});assert.equal(dead.state.resourceRecovery.victories,0);assert.equal(dead.state.actors.pc_001.hp,0);
});

test('REC-13 long waits saturate in constant work and arithmetic failure precedes resource mutation',async()=>{
 const s=await enabled();s.actors.pc_001.hp=1;s.actors.pc_001.qi=0;
 const huge=elapsed(s,Number.MAX_SAFE_INTEGER-s.logicalTick-1);assert.equal(huge.state.actors.pc_001.hp,s.actors.pc_001.maxHp);assert.equal(huge.state.actors.pc_001.qi,s.actors.pc_001.maxQi);
 const overflow=clone(s);overflow.resourceRecovery.hpRecovered=Number.MAX_SAFE_INTEGER;const d=clone(overflow);d.logicalTick++;const before=canonical(d);assert.throws(()=>advanceResourceRecovery(overflow,d,cmd('WAIT')),/INVALID_INTEGER/);assert.equal(canonical(d),before);
 const bad=clone(s);bad.resourceRecovery.lastSettledRevision--;assert.throws(()=>advanceResourceRecovery(s,bad,cmd('WAIT')),/RESOURCE_RECOVERY_SETTLEMENT_ORDER/);
});

test('REC-14 counters and receipts are validated while projections remain read-only',async()=>{
 const s=await enabled();s.actors.pc_001.qi=10;const used=act(s,'RESOURCE_CONSUME_STONE').state;
 for(const edit of [d=>d.resourceRecovery.policy='wrong',d=>d.resourceRecovery.sourceHash='wrong',d=>d.resourceRecovery.enabledTick++,d=>d.resourceRecovery.lastSettledTick++,d=>d.resourceRecovery.stonesConsumed++,d=>d.resourceRecovery.lastStone.qi=31,d=>d.resourceRecovery.lastStone.tick=d.logicalTick+1,d=>d.resourceRecovery.fullRests=100,d=>d.resourceRecovery.extra=true]){const d=clone(used);edit(d);assert.throws(()=>assertResourceRecovery(d));}
 const before=canonical(used),view=resourceRecoveryView(used);view.options[0].payload.injected=999;view.rates.qi=999;assert.equal(canonical(used),before);assert.equal(resourceRecoveryView(null).enabled,false);assert.equal(resourceRecoveryView(used).shelter.areaId,'cottage');
});
