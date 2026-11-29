import test from 'node:test';
import assert from 'node:assert/strict';
import {initialState} from '../src/core/rulesets.js';
import {canonical} from '../src/core/crypto.js';
import {getCharacterStart} from '../src/source-systems/character-starts.js';
import {planCharacterCreation,applyCharacterCreation} from '../src/source-systems/character-creation.js';
import {emptyNPCMemory} from '../src/world/npc-autonomy.js';
import {characterProgress} from '../src/source-systems/progression.js';
import {skillProgress} from '../src/source-systems/training.js';
import {RPG_KINDS,RPG_POLICY,RPG_TRAIT_POOL,RPG_AWAKENING_MENTOR,RPG_AWAKENING_LOCATION,RPG_AWAKENING_AREA,RPG_SECLUSION_AREAS,verifyRpgMappings,assertRpgProgression,previewRpgProgression,applyRpgProgression,advanceRpgProgression,rpgEffectiveTraits,rpgProfileAdjustment,rpgResourcePool,rpgSpendResources,rpgCombatModifiers,rpgProgressionView,rpgAwakeningValid} from '../src/source-systems/rpg-progression.js';

const clone=structuredClone;
const attrs={body:13,agility:13,endurance:13,spirit:13,comprehension:13,presence:11};
async function fixture(name='White Jade Initiate'){
 const s=await initialState(),preset=getCharacterStart(name);
 applyCharacterCreation(s,planCharacterCreation({storyStart:name,displayName:'RPG tester',traits:[...preset.requiredTraits],skills:['Qi Circulation','Meditation','Insight'],attributes:{...attrs},locationId:preset.locationId,areaId:preset.areaId}));
 s.revision=1;return s;
}
function practice(s,name,sessions){s.logicalTick+=sessions*8;s.revision+=sessions;s.sourceSystems.training[name]={sessions,lastTick:s.logicalTick};return s;}
function cmd(kind,payload={},over={}){return {kind,payload,actorId:'pc_001',origin:'manual-ui',...over};}
function perform(state,kind,payload={}){
 const c=cmd(kind,payload),gate=previewRpgProgression(state,c),draft=clone(state),summary=applyRpgProgression(draft,c,gate);
 const settlement=advanceRpgProgression(state,draft,c);draft.revision++;assertRpgProgression(draft);
 return {state:draft,summary,settlement,gate};
}
function run(state,kind,payload={}){return perform(state,kind,payload).state;}
function external(state,kind,ticks,edit=()=>{}){
 const draft=clone(state);edit(draft);draft.logicalTick+=ticks;const note=advanceRpgProgression(state,draft,cmd(kind));draft.revision++;assertRpgProgression(draft);return {state:draft,note};
}
function meet(s){s.actors.pc_001.locationId=RPG_AWAKENING_LOCATION;s.actors.pc_001.areaId=RPG_AWAKENING_AREA;s.npcMemory=emptyNPCMemory();s.npcMemory.contacts[RPG_AWAKENING_MENTOR]={firstSeenTick:s.logicalTick,lastSeenTick:s.logicalTick,visits:1};return s;}
function cave(s){const [locationId,areaId]=Object.entries(RPG_SECLUSION_AREAS)[0];s.actors.pc_001.locationId=locationId;s.actors.pc_001.areaId=areaId;return s;}
async function readyCave({sessions=10,trait=false}={}){
 let s=practice(await fixture(),'Meditation',trait?1000:sessions);cave(s);s=run(s,'RPG_ENABLE');
 if(trait)s=run(s,'RPG_SELECT_TRAIT',{name:'Unshaken Will'});
 s=external(s,'WAIT',100).state;return s;
}
function deny(s,kind,payload,code,over={}){const original=canonical(s);assert.throws(()=>previewRpgProgression(s,cmd(kind,payload,over)),code?new RegExp(code):undefined);assert.equal(canonical(s),original);}

test('RPG01 public mappings are exactly 20 progression traits and eight real cave areas',()=>{
 assert.deepEqual(verifyRpgMappings(),{traits:20,seclusionAreas:8,mentor:'Headmaster Liang'});
 assert.equal(new Set(RPG_KINDS).size,RPG_KINDS.length);assert.equal(RPG_TRAIT_POOL.length,20);
});

test('RPG02 legacy reads/settlement are neutral, and opt-in preserves current HP/Qi and origin',async()=>{
 const s=await fixture(),before=canonical(s),d=clone(s);
 assertRpgProgression(s);assert.equal(advanceRpgProgression(s,d,cmd('WAIT')),'');
 assert.deepEqual(rpgEffectiveTraits(s),s.sourceSystems.selectedTraits);
 assert.deepEqual(rpgCombatModifiers(s),{hit:0,defense:0,physicalDamage:0,qiDamage:0,armor:0});
 assert.deepEqual(rpgResourcePool(s),{Qi:s.actors.pc_001.qi,Vitality:s.actors.pc_001.hp});assert.equal(canonical(s),before);assert.equal(canonical(d),before);
 const n=run(s,'RPG_ENABLE');assert.equal(n.actors.pc_001.hp,s.actors.pc_001.hp);assert.equal(n.actors.pc_001.qi,s.actors.pc_001.qi);assert.equal(n.rpgProgression.willpower,40);
 assert.deepEqual(n.characterStart,s.characterStart);assert.deepEqual(n.sourceSystems,s.sourceSystems);assert.equal(n.rpgProgression.meditationDepth,0);
 deny(n,'RPG_ENABLE',{},'RPG_ALREADY_ENABLED');
});

test('RPG03 exact payload, provenance, state prerequisites and overflow fail atomically',async()=>{
 const s=await fixture();
 deny(s,'RPG_ENABLE',{extra:1},'RPG_PAYLOAD_INVALID');deny(s,'RPG_ENABLE',{},'RPG_REQUIRES_PLAYER',{origin:'gm-reviewed'});deny(s,'RPG_ENABLE',{},'RPG_REQUIRES_PLAYER',{gmSchema:2});deny(s,'RPG_ENABLE',{},'RPG_REQUIRES_PLAYER',{actorId:'npc_001'});
 deny({...s,logicalTick:Number.MAX_SAFE_INTEGER},'RPG_ENABLE',{},'INVALID_INTEGER');
 const dead=clone(s);dead.actors.pc_001.alive=false;dead.actors.pc_001.hp=0;deny(dead,'RPG_ENABLE',{},'ACTOR_INCAPACITATED');
 const conflict=clone(s);conflict.sourceCombat={bind:{}};deny(conflict,'RPG_ENABLE',{},'RPG_ACTIVE_CONFLICT');
 deny(s,'SECLUSION_ENTER',{},'RPG_NOT_ENABLED');deny(s,'NOT_RPG',{},'RPG_COMMAND_UNKNOWN');
});

test('RPG04 reducer revalidates immutable gates before mutation',async()=>{
 const s=await fixture(),c=cmd('RPG_ENABLE'),gate=previewRpgProgression(s,c);
 for(const patch of [{tick:gate.tick+1},{price:100},{kind:'RPG_AWAKEN'},{nextDepth:5},{root:'Heavenly Spirit Root'},{extra:true}]){
  const draft=clone(s),before=canonical(draft);assert.throws(()=>applyRpgProgression(draft,c,{...gate,...patch}),/RPG_GATE_INVALID/);assert.equal(canonical(draft),before);
 }
 assert.throws(()=>applyRpgProgression(clone(s),c,gate,{face:20}),/RPG_UNEXPECTED_ROLL/);
});

test('RPG05 resource costs validate all fields first and reserve one HP',async()=>{
 const s=run(await fixture(),'RPG_ENABLE');
 for(const costs of [{Qi:1,Willpower:1000},{Vitality:s.actors.pc_001.hp},{Qi:-1},{Willpower:1.5},{Mana:1},{Qi:Number.MAX_SAFE_INTEGER},{Vitality:NaN}]){
  const d=clone(s),before=canonical(d);assert.throws(()=>rpgSpendResources(d,costs));assert.equal(canonical(d),before);
 }
 const d=clone(s);rpgSpendResources(d,{Qi:7,Vitality:3,Willpower:40});assert.equal(d.actors.pc_001.qi,s.actors.pc_001.qi-7);assert.equal(d.actors.pc_001.hp,s.actors.pc_001.hp-3);assert.equal(d.rpgProgression.willpower,0);assert.equal(d.logicalTick,s.logicalTick);
 assert.throws(()=>rpgSpendResources(awaitless(s),{Willpower:0}),/RPG_RESOURCE_COST_INVALID/);
 function awaitless(x){const n=clone(x);delete n.rpgProgression;return n;}
});

test('RPG06 settlement recharges Willpower boundedly and is idempotent including zero tick actions',async()=>{
 let s=run(await fixture(),'RPG_ENABLE');s.rpgProgression.willpower=0;
 const d=clone(s);d.logicalTick+=3;advanceRpgProgression(s,d,cmd('WAIT'));assert.equal(d.rpgProgression.willpower,12);const once=canonical(d);advanceRpgProgression(s,d,cmd('WAIT'));assert.equal(canonical(d),once);
 d.revision++;assertRpgProgression(d);
 const rest=external(d,'REST_RECOVER',2).state;assert.equal(rest.rpgProgression.willpower,28);
 const long=external(rest,'WAIT',Number.MAX_SAFE_INTEGER-rest.logicalTick).state;assert.equal(long.rpgProgression.willpower,long.rpgProgression.maxWillpower);
 const zero=clone(rest);advanceRpgProgression(rest,zero,cmd('COMBAT_POWER_ENABLE'));const z=canonical(zero);advanceRpgProgression(rest,zero,cmd('COMBAT_POWER_ENABLE'));assert.equal(canonical(zero),z);assert.equal(zero.rpgProgression.willpower,rest.rpgProgression.willpower);
});

test('RPG07 trait point spending applies each of all 20 source traits without initial grants or refill',async()=>{
 const base=practice(await fixture(),'Meditation',1000),level=characterProgress(base.sourceSystems,[]).level;assert.ok(level>=10&&level<20);
 const enabled=run(base,'RPG_ENABLE');
 for(const name of RPG_TRAIT_POOL){
  const n=run(enabled,'RPG_SELECT_TRAIT',{name});assert.equal(Object.keys(n.rpgProgression.earnedTraits).length,1);assert.ok(rpgEffectiveTraits(n).includes(name));
  assert.deepEqual(n.sourceSystems.inventory,enabled.sourceSystems.inventory);assert.deepEqual(n.sourceSystems.learnedAbilities,enabled.sourceSystems.learnedAbilities);assert.deepEqual(n.sourceSystems.selectedTraits,enabled.sourceSystems.selectedTraits);assert.equal(n.actors.pc_001.hp,enabled.actors.pc_001.hp);assert.equal(n.actors.pc_001.qi,enabled.actors.pc_001.qi);
  deny(n,'RPG_SELECT_TRAIT',{name},'RPG_TRAIT_ALREADY_OWNED');const other=RPG_TRAIT_POOL.find(x=>x!==name);deny(n,'RPG_SELECT_TRAIT',{name:other},'RPG_TRAIT_POINT_REQUIRED');
 }
 deny(run(await fixture(),'RPG_ENABLE'),'RPG_SELECT_TRAIT',{name:RPG_TRAIT_POOL[0]},'RPG_TRAIT_POINT_REQUIRED');deny(enabled,'RPG_SELECT_TRAIT',{name:'True Immortal'},'RPG_TRAIT_NOT_ELIGIBLE');
});

test('RPG08 active realm capacities and profile deltas are derived once, major breakthrough refills',async()=>{
 let s=run(await fixture(),'RPG_ENABLE');const initialTraits=[...s.sourceSystems.selectedTraits];s.actors.pc_001.hp=50;s.actors.pc_001.qi=20;s.rpgProgression.willpower=5;
 const n=external(s,'BREAKTHROUGH',1,d=>{d.actors.pc_001.realmId='Foundation Establishment';}).state;
 assert.equal(n.actors.pc_001.maxHp,300);assert.equal(n.actors.pc_001.maxQi,110);assert.equal(n.rpgProgression.maxWillpower,70);
 assert.equal(n.actors.pc_001.hp,300);assert.equal(n.actors.pc_001.qi,110);assert.equal(n.rpgProgression.willpower,70);
 assert.deepEqual(n.sourceSystems.selectedTraits,initialTraits);assert.ok(rpgEffectiveTraits(n).includes('Foundation Establishment'));assert.ok(!rpgEffectiveTraits(n).includes('Qi Condensation'));
 assert.equal(rpgProfileAdjustment(n).resources.Vitality,120);
 n.actors.pc_001.hp=40;n.actors.pc_001.qi=10;const minor=external(n,'CULTIVATION_ADVANCE',1).state;assert.equal(minor.actors.pc_001.hp,40);assert.equal(minor.actors.pc_001.qi,10);
 const before=canonical(minor);for(let i=0;i<4;i++){rpgProgressionView(minor);rpgProfileAdjustment(minor);rpgCombatModifiers(minor);}assert.equal(canonical(minor),before);
});

test('RPG09 attributes influence bounded combat projection without mutating actor ratings',async()=>{
 const s=run(await fixture(),'RPG_ENABLE'),ratings={attack:s.actors.pc_001.attackRating,defense:s.actors.pc_001.defenseRating};
 const m=rpgCombatModifiers(s);assert.ok(m.hit>0&&m.physicalDamage>0&&m.qiDamage>0&&m.armor>0);
 const d=clone(s);d.sourceSystems.progression.attributeIncreases={body:87,agility:87,endurance:87,spirit:87};const top=rpgCombatModifiers(d);assert.deepEqual(top,{hit:6,defense:6,physicalDamage:10,qiDamage:10,armor:8});
 assert.deepEqual({attack:d.actors.pc_001.attackRating,defense:d.actors.pc_001.defenseRating},ratings);assert.deepEqual(rpgCombatModifiers(d,'npc_001'),{hit:0,defense:0,physicalDamage:0,qiDamage:0,armor:0});
});

test('RPG10 every current mortal start can prepare and awaken with Broken Spirit Root retained',async()=>{
 for(const start of ['A Field to Tend','A Place by the Stove','A Room for the Week','Letters for a Living',"The Smith's Spare Hands",'Turned Away at the Gate']){
  let s=practice(practice(await fixture(start),'Qi Circulation',3),'Meditation',3);meet(s);s.wallets.pc_001.spirit_stones=30;s=run(s,'RPG_ENABLE');
  assert.equal(s.actors.pc_001.maxQi,0);const origin=clone(s.characterStart),inventory=clone(s.sourceSystems.inventory),skills=[...s.sourceSystems.selectedSkills];
  deny(s,'RPG_AWAKEN',{},'RPG_AWAKENING_CONSULTATION_REQUIRED');s=run(s,'RPG_AWAKEN_PREPARE');assert.equal(s.wallets.pc_001.spirit_stones,10);assert.equal(s.actors.pc_001.maxQi,0);
  s=run(s,'RPG_AWAKEN');assert.ok(rpgAwakeningValid(s));assert.equal(s.actors.pc_001.realmId,'Qi Condensation');assert.equal(s.actors.pc_001.maxQi,95);assert.equal(s.actors.pc_001.qi,20);assert.equal(s.actors.pc_001.meridianIntegrity,70);
  assert.ok(s.sourceSystems.selectedTraits.includes('Uncultivated'));assert.ok(rpgEffectiveTraits(s).includes('Broken Spirit Root'));assert.ok(!rpgEffectiveTraits(s).includes('Uncultivated'));
  assert.deepEqual(s.characterStart,origin);assert.deepEqual(s.sourceSystems.inventory,inventory);assert.deepEqual(s.sourceSystems.selectedSkills,skills);deny(s,'RPG_AWAKEN',{},'RPG_AWAKENING_MORTAL_REQUIRED');
 }
});

test('RPG11 awakening denies absent mentor, missing meeting, weak preparation, funds and forged receipts',async()=>{
 let s=practice(practice(await fixture('Turned Away at the Gate'),'Qi Circulation',3),'Meditation',3);s.wallets.pc_001.spirit_stones=30;s=run(s,'RPG_ENABLE');
 deny(s,'RPG_AWAKEN_PREPARE',{},'RPG_AWAKENING_MEETING_REQUIRED');meet(s);
 const away=clone(s);away.actors.pc_001.areaId='Meditation Gardens';deny(away,'RPG_AWAKEN_PREPARE',{},'RPG_AWAKENING_MENTOR_NOT_PRESENT');
 const poor=clone(s);poor.wallets.pc_001.spirit_stones=19;deny(poor,'RPG_AWAKEN_PREPARE',{},'RPG_AWAKENING_FUNDS_REQUIRED');
 const hurt=clone(s);hurt.actors.pc_001.meridianIntegrity=69;deny(hurt,'RPG_AWAKEN_PREPARE',{},'RPG_AWAKENING_HEALTH_REQUIRED');
 const untrained=clone(s);untrained.sourceSystems.training={};deny(untrained,'RPG_AWAKEN_PREPARE',{},'RPG_AWAKENING_PREPARATION_REQUIRED');
 const prepared=run(s,'RPG_AWAKEN_PREPARE');deny(prepared,'RPG_AWAKEN_PREPARE',{},'RPG_AWAKENING_ALREADY_PREPARED');
 const weak=clone(prepared);weak.rpgProgression.willpower=29;deny(weak,'RPG_AWAKEN',{},'RPG_RESOURCE_INSUFFICIENT');
 const awake=run(prepared,'RPG_AWAKEN');for(const change of [d=>d.rpgProgression.awakening.root='Heavenly Spirit Root',d=>d.rpgProgression.awakening.mentor='AI says so',d=>d.rpgProgression.awakeningPreparation=null,d=>d.rpgProgression.awakening.tick=d.rpgProgression.awakeningPreparation.tick]){const d=clone(awake);change(d);assert.throws(()=>assertRpgProgression(d),/RPG_AWAKENING_RECEIPT_INVALID/);assert.equal(rpgAwakeningValid(d),false);}
});

test('RPG12 all five seclusion depths, focus gates and deliberate emergence have real state effects',async()=>{
 let s=await readyCave({trait:true});s.actors.pc_001.qi=0;s.actors.pc_001.meridianIntegrity=80;s.actors.pc_001.cultivationProgress=0;
 s=run(s,'SECLUSION_ENTER');assert.equal(s.rpgProgression.meditationDepth,1);assert.equal(s.actors.pc_001.qi,5);
 for(let depth=2;depth<=5;depth++){s=run(s,'SECLUSION_ADVANCE');assert.equal(s.rpgProgression.meditationDepth,depth);}
 assert.equal(s.actors.pc_001.qi,75);assert.equal(s.actors.pc_001.meridianIntegrity,82);assert.equal(s.actors.pc_001.cultivationProgress,20);deny(s,'SECLUSION_ADVANCE',{},'RPG_SECLUSION_AT_MAX');
 s=run(s,'SECLUSION_EMERGE');assert.equal(s.rpgProgression.meditationDepth,0);assert.equal(s.rpgProgression.seclusion,null);assert.equal(s.rpgProgression.lastSeclusion.result,'emerged');assert.equal(s.rpgProgression.lastSeclusion.depth,5);assert.equal(s.actors.pc_001.qi,75);
 let shallow=await readyCave({sessions:2});assert.equal(skillProgress(2).level,1);shallow=run(run(shallow,'SECLUSION_ENTER'),'SECLUSION_ADVANCE');const old=shallow.rpgProgression.willpower,result=perform(shallow,'SECLUSION_ADVANCE');assert.equal(result.gate.falter,true);assert.equal(result.state.rpgProgression.meditationDepth,2);assert.equal(result.state.rpgProgression.willpower,old-4);
});

test('RPG13 depth-five reserve is strictly greater than 20 after cost',async()=>{
 let s=await readyCave({trait:true});s=run(run(run(run(s,'SECLUSION_ENTER'),'SECLUSION_ADVANCE'),'SECLUSION_ADVANCE'),'SECLUSION_ADVANCE');
 s.rpgProgression.willpower=45;deny(s,'SECLUSION_ADVANCE',{},'RPG_SECLUSION_WILLPOWER_REQUIRED');s.rpgProgression.willpower=46;s=run(s,'SECLUSION_ADVANCE');assert.equal(s.rpgProgression.meditationDepth,5);assert.equal(s.rpgProgression.willpower,25);
});

test('RPG14 long depth-four WAIT detects intermediate deviation and matches repeated holds',async()=>{
 let s=await readyCave({trait:true});s=run(run(run(run(s,'SECLUSION_ENTER'),'SECLUSION_ADVANCE'),'SECLUSION_ADVANCE'),'SECLUSION_ADVANCE');s.rpgProgression.willpower=20;s.actors.pc_001.qi=50;
 const startTick=s.logicalTick,long=external(s,'WAIT',8).state;let short=s;for(let i=0;i<8;i++)short=external(short,'WAIT',1).state;
 for(const k of ['hp','qi','alive'])assert.equal(long.actors.pc_001[k],short.actors.pc_001[k]);assert.equal(long.rpgProgression.willpower,short.rpgProgression.willpower);assert.equal(long.rpgProgression.meditationDepth,0);assert.equal(long.rpgProgression.lastSeclusion.tick,startTick+6);assert.equal(short.rpgProgression.lastSeclusion.tick,startTick+6);assert.equal(long.rpgProgression.willpower,16);
 const lethal=clone(s);lethal.actors.pc_001.hp=1;const dead=external(lethal,'WAIT',8).state;assert.equal(dead.actors.pc_001.alive,false);assert.equal(dead.actors.pc_001.hp,0);assert.equal(dead.rpgProgression.willpower,8);assert.equal(dead.rpgProgression.seclusion,null);
});

test('RPG15 crossing danger threshold on descent resolves before passive recovery',async()=>{
 let s=await readyCave({sessions:3});s=run(run(s,'SECLUSION_ENTER'),'SECLUSION_ADVANCE');s.rpgProgression.willpower=20;const hp=s.actors.pc_001.hp;const result=perform(s,'SECLUSION_ADVANCE');assert.equal(result.state.rpgProgression.meditationDepth,0);assert.equal(result.state.rpgProgression.lastSeclusion.result,'deviation');assert.ok(result.state.actors.pc_001.hp<hp);assert.equal(result.state.rpgProgression.willpower,12);
});

test('RPG16 movement or other actions interrupt seclusion and do not change ordinary meditation depth',async()=>{
 let s=run(await readyCave(),'SECLUSION_ENTER');const wp=s.rpgProgression.willpower;
 const moved=external(s,'MOVE_AREA',1,d=>{d.actors.pc_001.areaId='entrance';}).state;assert.equal(moved.rpgProgression.meditationDepth,0);assert.equal(moved.rpgProgression.willpower,wp-6);assert.equal(moved.rpgProgression.lastSeclusion.result,'interrupted');
 let fresh=run(await fixture(),'RPG_ENABLE');fresh=external(fresh,'MEDITATE',1).state;assert.equal(fresh.rpgProgression.meditationDepth,0);deny(fresh,'SECLUSION_ENTER',{},'RPG_SECLUSION_CAVE_REQUIRED');
 const mortal=run(practice(await fixture('Turned Away at the Gate'),'Meditation',3),'RPG_ENABLE');cave(mortal);deny(mortal,'SECLUSION_ENTER',{},'RPG_SECLUSION_CULTIVATOR_REQUIRED');
});

test('RPG17 malformed or inflated ledger/caps/trait/settlement state is rejected',async()=>{
 const s=run(practice(await fixture(),'Meditation',1000),'RPG_ENABLE');
 const changes=[d=>d.rpgProgression.extra=true,d=>d.rpgProgression.sourceHash='forged',d=>d.rpgProgression.willpower=Infinity,d=>d.rpgProgression.willpower=-1,d=>d.rpgProgression.maxWillpower++,d=>d.actors.pc_001.maxHp++,d=>d.actors.pc_001.maxQi++,d=>d.rpgProgression.lastSettledTick--,d=>d.rpgProgression.lastSettledRevision--,d=>d.rpgProgression.earnedTraits['No Such Trait']={revision:d.revision,tick:d.logicalTick},d=>d.rpgProgression.earnedTraits[RPG_TRAIT_POOL[0]]=null,d=>d.rpgProgression.meditationDepth=1,d=>d.rpgProgression.seclusion={locationId:'Fake Cave',areaId:'Fake Area'}];
 for(const change of changes){const d=clone(s);change(d);assert.throws(()=>assertRpgProgression(d));}
 const selected=run(s,'RPG_SELECT_TRAIT',{name:RPG_TRAIT_POOL[0]});const forged=clone(selected);forged.rpgProgression.earnedTraits[RPG_TRAIT_POOL[1]]={revision:forged.revision,tick:forged.logicalTick};assert.throws(()=>assertRpgProgression(forged));
});

test('RPG18 serialization round-trip and continuation reproduce exact state; all view calls pure',async()=>{
 let s=await readyCave({trait:true});s=run(s,'SECLUSION_ENTER');s=run(s,'SECLUSION_ADVANCE');const restored=JSON.parse(canonical(s));assertRpgProgression(restored);
 const a=run(s,'SECLUSION_ADVANCE'),b=run(restored,'SECLUSION_ADVANCE');assert.equal(canonical(a),canonical(b));
 const before=canonical(a),v=rpgProgressionView(a);v.attributes.body=999;v.seclusion.deepestStep=5;v.traits.push('Fake Trait');v.seclusionAreas.fake='fake';assert.equal(canonical(a),before);
});

test('RPG19 additional curriculum training contributes to earned character trait points',async()=>{
 let s=await fixture();const sessions=1000;s.logicalTick=sessions*8;s.revision+=sessions;s.skillCurriculum={format:'jianghu-skill-curriculum-v1',sourceHash:s.sourceSystems.sourceHash,enabledRevision:2,enabledTick:0,lessons:{},training:{'Secluded Meditation':{sessions,lastTick:s.logicalTick}},spent:0};
 s=run(s,'RPG_ENABLE');assert.ok(rpgProgressionView(s).traitPoints>=1);s=run(s,'RPG_SELECT_TRAIT',{name:'Unshaken Will'});assert.ok(s.rpgProgression.earnedTraits['Unshaken Will']);
});

test('RPG21 exact equipped resource bonuses change caps without filling them; unequip clamps and mortal Qi stays zero',async()=>{
 let s=run(await fixture(),'RPG_ENABLE');
 // Module-only owned-item fixture. Item acquisition provenance is enforced by
 // the canonical source reducer and is intentionally not claimed here.
 for(const name of ['Fractal Qi Chamber','Jade Meridian Heart','Memory Crystal'])s.sourceSystems.inventory[name]=1;
 const baseQi=s.actors.pc_001.maxQi,baseWP=s.rpgProgression.maxWillpower,hp=s.actors.pc_001.hp;s.actors.pc_001.qi=20;s.rpgProgression.willpower=20;
 for(const [slot,name] of [['dantian','Fractal Qi Chamber'],['meridian','Jade Meridian Heart'],['soul','Memory Crystal']])s=external(s,'SOURCE_EQUIP',1,d=>d.sourceSystems.equipped[slot]=name).state;
 assert.equal(s.actors.pc_001.maxQi,baseQi+35);assert.equal(s.rpgProgression.maxWillpower,baseWP+5);assert.equal(s.actors.pc_001.qi,20);assert.equal(s.rpgProgression.willpower,32);assert.equal(s.actors.pc_001.hp,hp);
 s.actors.pc_001.qi=s.actors.pc_001.maxQi;s.rpgProgression.willpower=s.rpgProgression.maxWillpower;
 for(const slot of ['dantian','meridian','soul'])s=external(s,'SOURCE_UNEQUIP',1,d=>delete d.sourceSystems.equipped[slot]).state;
 assert.equal(s.actors.pc_001.maxQi,baseQi);assert.equal(s.actors.pc_001.qi,baseQi);assert.equal(s.rpgProgression.maxWillpower,baseWP);assert.equal(s.rpgProgression.willpower,baseWP);
 for(let i=0;i<3;i++){s=external(s,'SOURCE_EQUIP',1,d=>d.sourceSystems.equipped.dantian='Fractal Qi Chamber').state;s=external(s,'SOURCE_UNEQUIP',1,d=>delete d.sourceSystems.equipped.dantian).state;}assert.equal(s.actors.pc_001.qi,baseQi);assert.equal(s.actors.pc_001.hp,hp);
 let mortal=run(await fixture('Turned Away at the Gate'),'RPG_ENABLE');mortal.sourceSystems.inventory['Fractal Qi Chamber']=1;mortal=external(mortal,'SOURCE_EQUIP',1,d=>d.sourceSystems.equipped.dantian='Fractal Qi Chamber').state;assert.equal(mortal.actors.pc_001.maxQi,0);assert.equal(mortal.actors.pc_001.qi,0);
});

test('RPG22 source stat damage and armor add once to bounded attribute modifiers, legacy remains neutral',async()=>{
 const legacy=await fixture();for(const name of ['Formation Spear','Imperial Scale Armor','Qi-Reinforced Shield'])legacy.sourceSystems.inventory[name]=1;legacy.sourceSystems.equipped={weapon:'Formation Spear',body:'Imperial Scale Armor',hands:'Qi-Reinforced Shield'};
 assert.deepEqual(rpgCombatModifiers(legacy),{hit:0,defense:0,physicalDamage:0,qiDamage:0,armor:0});const s=run(legacy,'RPG_ENABLE'),plain=clone(s);plain.sourceSystems.equipped={};const a=rpgCombatModifiers(s),b=rpgCombatModifiers(plain);
 assert.equal(a.physicalDamage,b.physicalDamage+2);assert.equal(a.armor,b.armor+70);assert.equal(a.hit,b.hit);assert.equal(a.qiDamage,b.qiDamage);
 const out=external(s,'SOURCE_UNEQUIP',1,d=>delete d.sourceSystems.equipped.hands).state;assert.equal(rpgCombatModifiers(out).armor,b.armor+30);
});

test('RPG23 full rest restores WP once only with resource-recovery opt-in and never revives a dead actor',async()=>{
 const s=run(await fixture(),'RPG_ENABLE');s.rpgProgression.willpower=1;const noPolicy=external(s,'RESOURCE_FULL_REST',1).state;assert.equal(noPolicy.rpgProgression.willpower,5);
 const withPolicy=clone(s);withPolicy.resourceRecovery={format:'jianghu-resource-recovery-v1'};const rested=external(withPolicy,'RESOURCE_FULL_REST',1).state;assert.equal(rested.rpgProgression.willpower,rested.rpgProgression.maxWillpower);
 const dead=clone(withPolicy);dead.actors.pc_001.hp=0;dead.actors.pc_001.alive=false;const d=external(dead,'RESOURCE_FULL_REST',1).state;assert.equal(d.rpgProgression.willpower,1);assert.equal(d.actors.pc_001.alive,false);
});

test('RPG24 only zero-tick configuration commands preserve active meditation; physical actions still interrupt',async()=>{
 let s=run(await readyCave(),'SECLUSION_ENTER');s=run(s,'SECLUSION_ADVANCE');s=run(s,'SECLUSION_ADVANCE');
 for(const kind of ['GAME_MODE_SELECT','NPC_NETWORK_ENABLE','WORLD_EXPEDITION_ENABLE','WORLD_WORK_ENABLE','CURRICULUM_ENABLE','ABILITY_EFFECTS_ENABLE','JOURNEY_QUESTS_ENABLE','EXPEDITION_ENABLE','RESOURCE_RECOVERY_ENABLE']){const r=external(s,kind,0);assert.deepEqual(r.state.actors,s.actors);assert.deepEqual(r.state.rpgProgression.seclusion,s.rpgProgression.seclusion);assert.equal(r.state.rpgProgression.meditationDepth,3);assert.equal(r.state.rpgProgression.willpower,s.rpgProgression.willpower);assert.equal(r.note,'');}
 const physical=external(s,'SOURCE_EQUIP',0);assert.equal(physical.state.rpgProgression.seclusion,null);assert.equal(physical.state.rpgProgression.willpower,s.rpgProgression.willpower-10);
 const elapsed=external(s,'GAME_MODE_SELECT',1);assert.equal(elapsed.state.rpgProgression.seclusion,null);assert.equal(elapsed.state.rpgProgression.willpower,s.rpgProgression.willpower-10+4);
});

test('RPG20 reviewed V3 can propose supported gameplay but never enable the RPG policy',async()=>{
 const before=practice(await fixture(),'Meditation',1000);
 deny(before,'RPG_ENABLE',{},'RPG_REQUIRES_PLAYER',{origin:'gm-reviewed',gmSchema:3});
 const s=run(before,'RPG_ENABLE'),payload={name:'Unshaken Will'},manual=previewRpgProgression(s,cmd('RPG_SELECT_TRAIT',payload));
 assert.deepEqual(previewRpgProgression(s,cmd('RPG_SELECT_TRAIT',payload,{origin:'gm-reviewed',gmSchema:3})),manual);
 for(const over of [{origin:'gm-reviewed',gmSchema:2},{origin:'gm-reviewed'},{origin:'ai-model',gmSchema:3},{origin:'manual-ui',gmSchema:3}])deny(s,'RPG_SELECT_TRAIT',payload,'RPG_REQUIRES_PLAYER',over);
 const entered=run(await readyCave(),'SECLUSION_ENTER');assert.deepEqual(previewRpgProgression(entered,cmd('SECLUSION_HOLD',{}, {origin:'gm-reviewed',gmSchema:3})),previewRpgProgression(entered,cmd('SECLUSION_HOLD')));
});
