import test from 'node:test';
import assert from 'node:assert/strict';
import {initialState} from '../src/core/rulesets.js';
import {canonical} from '../src/core/crypto.js';
import {getCharacterStart} from '../src/source-systems/character-starts.js';
import {planCharacterCreation,applyCharacterCreation} from '../src/source-systems/character-creation.js';
import {cumulativeSkillXP} from '../src/source-systems/training.js';
import {REGISTRY,SOURCE_SHA256} from '../src/source-systems/data/public-registry.js';
import {previewRpgProgression,applyRpgProgression,advanceRpgProgression,assertRpgProgression,rpgEffectiveTraits} from '../src/source-systems/rpg-progression.js';
import {HIGHER_CULTIVATION_KINDS,HIGHER_REALMS,HIGHER_CULTIVATION_POLICY,previewHigherCultivation,applyHigherCultivation,assertHigherCultivation,higherCultivationValid,higherCultivationStage,higherCultivationView,higherCultivationRequiresRoll,verifyHigherCultivationMappings} from '../src/source-systems/higher-cultivation.js';

const clone=structuredClone,attrs={body:13,agility:13,endurance:13,spirit:13,comprehension:13,presence:11};
const cmd=(kind,payload={},over={})=>({kind,payload,actorId:'pc_001',origin:'manual-ui',...over});
// Synthetic, structurally valid reducer fixture. Acquisition and the complete
// historical v1 journey are separately tested through actual kernel commands.
async function fixture(){
 const s=await initialState(),p=getCharacterStart('White Jade Initiate');applyCharacterCreation(s,planCharacterCreation({storyStart:p.storyStart??'White Jade Initiate',displayName:'Higher cultivation tester',traits:[...p.requiredTraits],skills:['Qi Circulation','Meditation','Insight'],attributes:attrs,locationId:p.locationId,areaId:p.areaId}));s.revision=1;
 for(const [name,level] of [['Qi Circulation',65],['Meditation',25]]){const sessions=Math.ceil(cumulativeSkillXP(level)/50);s.logicalTick+=sessions*8;s.revision+=sessions;s.sourceSystems.training[name]={sessions,lastTick:s.logicalTick};}
 s.actors.pc_001.realmId='Dao Seeking';s.sourceCultivation={format:'jianghu-mortal-cultivation-v1',sourceHash:SOURCE_SHA256,step:19,startTick:0,lastAdvanceTick:19};s.wallets.pc_001.spirit_stones=5000;
 const before=clone(s),c=cmd('RPG_ENABLE');applyRpgProgression(s,c,previewRpgProgression(s,c));advanceRpgProgression(before,s,c);s.revision++;refill(s);assertRpgProgression(s);return s;
}
function refill(s){const p=s.actors.pc_001;p.hp=p.maxHp;p.qi=p.maxQi;p.meridianIntegrity=100;p.cultivationProgress=100;s.rpgProgression.willpower=s.rpgProgression.maxWillpower;return s;}
function act(s,kind='HIGHER_CULTIVATION_ADVANCE',face=null,over={}){const c=cmd(kind,{},over),g=previewHigherCultivation(s,c),d=clone(s),summary=applyHigherCultivation(d,c,g,face===null?null:{face});const settlement=advanceRpgProgression(s,d,c);d.revision++;assertHigherCultivation(d);assertRpgProgression(d);return {state:d,gate:g,summary,settlement};}
async function enabled(){return act(await fixture(),'HIGHER_CULTIVATION_ENABLE').state;}
function deny(s,kind,code,payload={},over={}){const before=canonical(s);assert.throws(()=>previewHigherCultivation(s,cmd(kind,payload,over)),new RegExp(code));assert.equal(canonical(s),before);}

test('HIGHER01 six exact source realms, 24 substages and immutable explicit local policy',()=>{
 assert.deepEqual(verifyHigherCultivationMappings(),{realms:6,steps:24,sourceHash:SOURCE_SHA256});assert.equal(HIGHER_CULTIVATION_KINDS.length,2);let previous='Dao Seeking';for(const n of HIGHER_REALMS){assert.ok(REGISTRY.traits[n].unlockedBy.includes(previous));previous=n;}
 assert.throws(()=>HIGHER_REALMS.push('Invented Realm'));assert.throws(()=>HIGHER_CULTIVATION_POLICY.majorQiCost=0);
});

test('HIGHER02 enable is explicit manual, exact, requires RPG plus legacy Dao Peak and grants nothing',async()=>{
 const s=await fixture(),before=clone(s),r=act(s,'HIGHER_CULTIVATION_ENABLE');assert.equal(r.state.logicalTick,s.logicalTick);assert.deepEqual(r.state.actors,s.actors);assert.deepEqual(r.state.wallets,s.wallets);assert.deepEqual(r.state.sourceSystems,s.sourceSystems);assert.deepEqual(r.state.sourceCultivation,s.sourceCultivation);assert.equal(r.state.higherCultivation.step,0);assert.ok(higherCultivationValid(r.state));assert.equal(higherCultivationStage(r.state).label,'Dao Seeking (Peak)');
 deny(s,'HIGHER_CULTIVATION_ENABLE','HIGHER_CULTIVATION_PLAYER_REQUIRED',{}, {origin:'gm-reviewed',gmSchema:3});deny(s,'HIGHER_CULTIVATION_ENABLE','HIGHER_CULTIVATION_PAYLOAD_INVALID',{free:true});deny(r.state,'HIGHER_CULTIVATION_ENABLE','HIGHER_CULTIVATION_ALREADY_ENABLED');
 for(const mutate of [d=>delete d.rpgProgression,d=>d.sourceCultivation.step=18,d=>d.sourceCultivation.sourceHash='fake']){const d=clone(before);mutate(d);deny(d,'HIGHER_CULTIVATION_ENABLE','HIGHER_CULTIVATION_DAO_PEAK_REQUIRED');}
});

test('HIGHER03 all 24 advances, six failed major attempts, source trait capacities and exact total fees',async()=>{
 let s=await enabled();const inventory=clone(s.sourceSystems.inventory),origin=clone(s.characterStart);
 for(let step=0;step<24;step++){
  refill(s);const q=higherCultivationView(s).next;assert.equal(q.major,step%4===0);assert.equal(q.qiCirculation,22+Math.floor(step/4)*8+step%4);assert.equal(q.meditation,10+Math.floor(step/4)*3);assert.equal(higherCultivationRequiresRoll(s,cmd('HIGHER_CULTIVATION_ADVANCE')),q.major);
  if(q.major){const old=clone(s),failed=act(s,'HIGHER_CULTIVATION_ADVANCE',11).state;assert.equal(failed.higherCultivation.step,step);assert.equal(failed.actors.pc_001.hp,old.actors.pc_001.hp-Math.floor(old.actors.pc_001.maxHp*.1));assert.equal(failed.actors.pc_001.qi,old.actors.pc_001.qi-80);assert.equal(failed.rpgProgression.willpower,old.rpgProgression.willpower-26);assert.equal(failed.actors.pc_001.meridianIntegrity,90);s=refill(failed);}
  const before=clone(s),r=act(s,'HIGHER_CULTIVATION_ADVANCE',q.major?12:null);s=r.state;
  assert.equal(s.higherCultivation.step,step+1);assert.equal(s.actors.pc_001.realmId,HIGHER_REALMS[Math.floor(step/4)]);assert.equal(s.actors.pc_001.cultivationProgress,0);
  assert.equal(s.actors.pc_001.qi,q.major?s.actors.pc_001.maxQi:before.actors.pc_001.qi-40);assert.equal(s.rpgProgression.willpower,q.major?s.rpgProgression.maxWillpower:before.rpgProgression.willpower-6);
  assert.ok(rpgEffectiveTraits(s).includes(s.actors.pc_001.realmId));assert.equal(s.sourceCultivation.step,19);
 }
 assert.deepEqual(s.higherCultivation.attemptsByTier,[2,2,2,2,2,2]);assert.equal(s.higherCultivation.attempts,30);assert.equal(s.higherCultivation.feesSpent,4200);assert.equal(s.wallets.pc_001.spirit_stones,800);assert.equal(s.actors.pc_001.realmId,'True Immortal');assert.ok(higherCultivationStage(s).complete);assert.equal(higherCultivationView(s).next,null);assert.deepEqual(s.sourceSystems.inventory,inventory);assert.deepEqual(s.characterStart,origin);deny(s,'HIGHER_CULTIVATION_ADVANCE','HIGHER_CULTIVATION_CAP');
});

test('HIGHER04 health, resource, skill and fee gates are exact and previews cannot mutate',async()=>{
 const s=await enabled();
 for(const [mutate,code] of [[d=>d.actors.pc_001.qi=99,'PRECONDITION_FAILED'],[d=>d.actors.pc_001.cultivationProgress=99,'PRECONDITION_FAILED'],[d=>d.actors.pc_001.meridianIntegrity=89,'PRECONDITION_FAILED'],[d=>d.rpgProgression.willpower=29,'PRECONDITION_FAILED'],[d=>d.wallets.pc_001.spirit_stones=99,'FUNDS_REQUIRED'],[d=>d.wallets.pc_001.spirit_stones=NaN,'FUNDS_REQUIRED'],[d=>d.actors.pc_001.meridianIntegrity=NaN,'STATE_INVALID']]){const d=clone(s);mutate(d);if(Number.isNaN(d.wallets.pc_001.spirit_stones)||Number.isNaN(d.actors.pc_001.meridianIntegrity))assert.throws(()=>previewHigherCultivation(d,cmd('HIGHER_CULTIVATION_ADVANCE')),new RegExp(code));else deny(d,'HIGHER_CULTIVATION_ADVANCE',code);}
 const weak=clone(s);weak.sourceSystems.training['Qi Circulation'].sessions=Math.ceil(cumulativeSkillXP(20)/50);deny(weak,'HIGHER_CULTIVATION_ADVANCE','PRACTICE_REQUIRED');
 const dead=clone(s);dead.actors.pc_001.hp=0;dead.actors.pc_001.alive=false;deny(dead,'HIGHER_CULTIVATION_ADVANCE','ACTOR_INCAPACITATED');
});

test('HIGHER05 gate and roll tampering reject before any resources or counters change',async()=>{
 const s=await enabled(),c=cmd('HIGHER_CULTIVATION_ADVANCE'),g=previewHigherCultivation(s,c);
 for(const mutate of [x=>x.requirements.qiCost=0,x=>x.nextStep=24,x=>x.requirements.fee=0,x=>x.requirements.willpower=0,x=>x.tick++]){const d=clone(s),bad=clone(g),before=canonical(d);mutate(bad);assert.throws(()=>applyHigherCultivation(d,c,bad,{face:20}),/GATE_INVALID/);assert.equal(canonical(d),before);}
 for(const dice of [null,{face:0},{face:21},{face:1.5},{face:NaN}]){const d=clone(s),before=canonical(d);assert.throws(()=>applyHigherCultivation(d,c,g,dice),/ROLL_REQUIRED/);assert.equal(canonical(d),before);}
 const minor=refill(act(s,'HIGHER_CULTIVATION_ADVANCE',20).state),d=clone(minor),before=canonical(d);assert.throws(()=>applyHigherCultivation(d,c,previewHigherCultivation(d,c),{face:20}),/ROLL_UNEXPECTED/);assert.equal(canonical(d),before);
});

test('HIGHER06 exact ledger, fee derivation, future tiers and success/failure receipts reject corruption',async()=>{
 const s=act(await enabled(),'HIGHER_CULTIVATION_ADVANCE',20).state;
 for(const mutate of [d=>d.higherCultivation.feesSpent++,d=>d.higherCultivation.attempts++,d=>d.higherCultivation.attemptsByTier[5]=1,d=>d.higherCultivation.lastAttempt.face=1,d=>d.higherCultivation.lastAttempt.toStep=2,d=>d.higherCultivation.lastAttempt=null,d=>d.higherCultivation.step=2,d=>d.higherCultivation.extra=true,d=>d.higherCultivation.enabledRevision=d.revision,d=>d.higherCultivation.enabledTick=d.logicalTick,d=>d.higherCultivation.policy='future-policy']){const d=clone(s);mutate(d);assert.equal(higherCultivationValid(d),false);assert.throws(()=>assertHigherCultivation(d));}
 const same=JSON.parse(canonical(s));assertHigherCultivation(same);assert.deepEqual(act(refill(same)).state,act(refill(clone(s))).state);
});

test('HIGHER07 reviewed V3 advance only, resource exhaustion may kill, no retry after death',async()=>{
 const s=await enabled();assert.deepEqual(previewHigherCultivation(s,cmd('HIGHER_CULTIVATION_ADVANCE')),previewHigherCultivation(s,cmd('HIGHER_CULTIVATION_ADVANCE',{}, {origin:'gm-reviewed',gmSchema:3})));
 for(const over of [{origin:'ai-model'},{origin:'gm-reviewed',gmSchema:2},{origin:'manual-ui',gmSchema:3},{actorId:'npc_001'}])deny(s,'HIGHER_CULTIVATION_ADVANCE','PLAYER_REQUIRED',{},over);
 s.actors.pc_001.hp=1;const dead=act(s,'HIGHER_CULTIVATION_ADVANCE',1).state;assert.equal(dead.actors.pc_001.alive,false);assert.equal(dead.actors.pc_001.hp,0);assert.equal(dead.higherCultivation.attempts,1);assert.equal(dead.higherCultivation.feesSpent,100);assert.equal(dead.rpgProgression.willpower,s.rpgProgression.willpower-30);deny(dead,'HIGHER_CULTIVATION_ADVANCE','ACTOR_INCAPACITATED');
});

test('HIGHER08 preview/view are owned, clock overflow refuses, legacy absence stays neutral',async()=>{
 const s=await enabled(),before=canonical(s),v=higherCultivationView(s);v.next.fee=0;v.stage.realm='Forged';v.options[0].gate.requirements.qiCost=0;assert.equal(canonical(s),before);
 s.logicalTick=Number.MAX_SAFE_INTEGER;s.rpgProgression.lastSettledTick=s.logicalTick;deny(s,'HIGHER_CULTIVATION_ADVANCE','INVALID_INTEGER');
 const legacy=await fixture();assertHigherCultivation(legacy);assert.equal(higherCultivationValid(legacy),false);assert.equal(higherCultivationStage(legacy),null);assert.equal(higherCultivationRequiresRoll(legacy,cmd('HIGHER_CULTIVATION_ENABLE')),false);
});
