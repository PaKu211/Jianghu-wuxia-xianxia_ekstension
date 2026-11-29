import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {initialState} from '../src/core/rulesets.js';
import {apply,replay,assertState} from '../src/core/kernel.js';
import {CampaignRepository,MemoryStorage} from '../src/core/repository.js';
import {canonical,hashObject} from '../src/core/crypto.js';
import {getCharacterStart} from '../src/source-systems/character-starts.js';
import {TRAINABLE_SKILLS,EXTENDED_SKILLS,GENERALIZED_SKILLS,MAX_TRAINING_SESSIONS} from '../src/source-systems/training.js';
import {REGISTRY,SOURCE_SHA256} from '../src/source-systems/data/public-registry.js';
import {sourceAbilityProfile,sourceCharacterProgress} from '../src/source-systems/canonical-source.js';
import {effectiveSkillNames,effectiveTraining} from '../src/source-systems/skill-access.js';
import {CURRICULUM_SKILLS,CURRICULUM_POLICY,assertSkillCurriculum,previewSkillCurriculum,applySkillCurriculum,skillCurriculumOptions} from '../src/source-systems/skill-curriculum.js';

const attrs={body:13,agility:13,endurance:13,spirit:13,comprehension:13,presence:11},clone=structuredClone;
function command(s,kind,payload={},over={}){return {campaignId:s.campaignId,branchId:s.branchId,commandId:`curriculum_${s.revision}_${kind}`,actorId:'pc_001',origin:'manual-ui',expectedRevision:s.revision,kind,payload,...over};}
async function go(s,kind,payload={},over={}){const r=await apply(s,command(s,kind,payload,over));assert.ok(r.ok,`${kind}: ${r.code}`);assert.deepEqual(await replay(s,r.events),r.nextState);return r;}
async function step(s,kind,payload={},over={}){return (await go(s,kind,payload,over)).nextState;}
async function source(skills=[],enable=true){let s=await step(await initialState(),'SOURCE_ATTACH',{storyStart:'A Seat at the Table',traits:[],skills});s=await step(s,'SOURCE_ASSIGN_ATTRIBUTES',{attributes:attrs});s=await step(s,'SOURCE_ENABLE_PROGRESSION');if(enable)s=await step(s,'CURRICULUM_ENABLE');return s;}
async function created(name='White Jade Initiate',skills=['Commerce']){const p=getCharacterStart(name);return step(await initialState(),'CHARACTER_CREATE',{storyStart:name,displayName:'Curriculum tester',traits:[...p.requiredTraits],skills,attributes:{...attrs},locationId:p.locationId,areaId:p.areaId});}
async function deny(s,kind,payload,code,over={}){const before=canonical(s),r=await apply(s,command(s,kind,payload,over));assert.equal(r.ok,false);if(code)assert.equal(r.code,code);assert.equal(canonical(r.nextState),before);assert.equal(canonical(s),before);assert.deepEqual(r.events,[]);return r;}

test('CUR01 additional curriculum covers the remaining 30 source skills, with Luck deliberately innate',()=>{
 const w=JSON.parse(readFileSync(new URL('../worldpack/New World.json',import.meta.url))),legacy=[...TRAINABLE_SKILLS,...EXTENDED_SKILLS,...GENERALIZED_SKILLS],all=[...legacy,...CURRICULUM_SKILLS];
 assert.equal(CURRICULUM_SKILLS.length,30);assert.equal(new Set(all).size,88);assert.deepEqual(Object.keys(w.skills).filter(n=>n!=='Luck').sort(),all.sort());assert.ok(!CURRICULUM_SKILLS.includes('Luck'));
 assert.equal(CURRICULUM_POLICY.practiceTicks,w.skillSettings.trainingCooldown);assert.equal(CURRICULUM_POLICY.studyPrice,20);assert.equal(CURRICULUM_POLICY.internalQi,5);
});

test('CUR02 enabling is manual, exact and neutral to stats/items/money/access',async()=>{
 let s=await source(['Qi Circulation'],false);const old=s;s=await step(s,'CURRICULUM_ENABLE');assert.deepEqual(s.actors,old.actors);assert.deepEqual(s.wallets,old.wallets);assert.deepEqual(s.sourceSystems,old.sourceSystems);assert.deepEqual(s.inventories,old.inventories);assert.deepEqual(effectiveSkillNames(s),['Qi Circulation']);assert.equal(s.logicalTick,old.logicalTick);assert.equal(s.skillCurriculum.sourceHash,SOURCE_SHA256);
 await deny(s,'CURRICULUM_ENABLE',{},'CURRICULUM_ALREADY_ENABLED');await deny(old,'CURRICULUM_ENABLE',{name:'Secluded Meditation'},'CURRICULUM_PAYLOAD_INVALID');
 for(const over of [{origin:'gm-reviewed',gmSchema:3},{origin:'gm-reviewed',gmSchema:2},{origin:'ai-model'},{actorId:'npc_001'}])await deny(old,'CURRICULUM_ENABLE',{},undefined,over);
 const manualMalformed={actorId:'pc_001',origin:'manual-ui',gmSchema:3,kind:'CURRICULUM_ENABLE',payload:{}};assert.throws(()=>previewSkillCurriculum(old,manualMalformed),/CURRICULUM_PLAYER_REQUIRED/);
 await deny(await initialState(),'CURRICULUM_ENABLE',{},'CURRICULUM_PROFILE_REQUIRED');
});

test('CUR03 all 30 selected skills train through real commands, share XP and pay internal Qi',async()=>{
 let s=await source(CURRICULUM_SKILLS),initial=clone(s);let spent=0,meditations=0;
 for(const name of CURRICULUM_SKILLS){for(let i=0;i<2;i++){
  if(REGISTRY.skills[name].type==='internal'&&s.actors.pc_001.qi<5){s=await step(s,'MEDITATE');meditations++;}
  const old=s;s=await step(s,'CURRICULUM_TRAIN',{name});const cost=REGISTRY.skills[name].type==='internal'?5:0;spent+=cost;assert.equal(s.actors.pc_001.qi,old.actors.pc_001.qi-cost);assert.equal(s.logicalTick,old.logicalTick+8);
 }assert.equal(sourceAbilityProfile(s).skills[name],1,name);}
 assert.equal(Object.keys(s.skillCurriculum.training).length,30);assert.equal(sourceCharacterProgress(s).totalXP,2400);assert.equal(sourceCharacterProgress(s).level,4);assert.equal(s.logicalTick,initial.logicalTick+30*2*8+meditations);assert.equal(s.actors.pc_001.qi,100+meditations*10-spent);
 assert.deepEqual(s.sourceSystems.training,{});assert.deepEqual(s.sourceSystems.inventory,initial.sourceSystems.inventory);assert.deepEqual(s.wallets,initial.wallets);assert.equal(s.actors.pc_001.hp,initial.actors.pc_001.hp);assertState(s);
});

test('CUR04 paid study grants access at zero earned level, never source starting items or points',async()=>{
 let s=await created();s=await step(s,'ADMIN_GRANT',{resource:'spirit_stones',amount:400},{origin:'system-admin'});s=await step(s,'CURRICULUM_ENABLE');const before=clone(s),balance=s.wallets.pc_001.spirit_stones;
 for(const name of CURRICULUM_SKILLS){s=await step(s,'CURRICULUM_STUDY',{name});assert.ok(effectiveSkillNames(s).includes(name));assert.equal(sourceAbilityProfile(s).skills[name],0,name);assert.deepEqual(s.sourceSystems.inventory,before.sourceSystems.inventory,name);assert.equal(sourceCharacterProgress(s).totalXP,0);assert.deepEqual(s.sourceSystems.selectedSkills,['Commerce']);}
 assert.equal(s.skillCurriculum.spent,600);assert.equal(s.wallets.pc_001.spirit_stones,balance-600);assert.equal(s.logicalTick,before.logicalTick+480);assert.deepEqual(s.skillCurriculum.training,{});
 await deny(s,'CURRICULUM_STUDY',{name:CURRICULUM_SKILLS[0]},'SKILL_ALREADY_KNOWN');
});

test('CUR05 mortal can study theory and practise utility, but internal Qi cannot be fabricated',async()=>{
 const internal=CURRICULUM_SKILLS.find(n=>REGISTRY.skills[n].type==='internal'),utility=CURRICULUM_SKILLS.find(n=>REGISTRY.skills[n].type!=='internal');assert.ok(internal&&utility);
 let s=await created('Turned Away at the Gate',['Commerce','Luck']);s=await step(s,'CURRICULUM_ENABLE');s=await step(s,'CURRICULUM_STUDY',{name:internal});await deny(s,'CURRICULUM_TRAIN',{name:internal},'CURRICULUM_QI_REQUIRED');
 s=await step(s,'CURRICULUM_STUDY',{name:utility});s=await step(s,'CURRICULUM_TRAIN',{name:utility});assert.equal(s.actors.pc_001.qi,0);assert.equal(s.actors.pc_001.maxQi,0);assert.equal(s.actors.pc_001.realmId,'Uncultivated');assert.equal(s.skillCurriculum.training[utility].sessions,1);
 for(const kind of ['CURRICULUM_STUDY','CURRICULUM_TRAIN'])await deny(s,kind,{name:'Luck'},'LUCK_IS_INNATE');assert.ok(effectiveSkillNames(s).includes('Luck'));assert.equal(sourceAbilityProfile(s).skills.Luck,0);
});

test('CUR06 lack of access/funds, legacy skills, malformed names and insufficient Qi reject atomically',async()=>{
 let s=await source();const name=CURRICULUM_SKILLS[0];await deny(s,'CURRICULUM_TRAIN',{name},'SOURCE_SKILL_NOT_SELECTED');
 for(const n of ['Qi Circulation','Commerce','__proto__','constructor','Missing Skill',null])await deny(s,'CURRICULUM_STUDY',{name:n},'CURRICULUM_SKILL_UNSUPPORTED');
 await deny(s,'CURRICULUM_STUDY',{name,price:0},'CURRICULUM_PAYLOAD_INVALID');const poor=clone(s);poor.wallets.pc_001.spirit_stones=19;await deny(poor,'CURRICULUM_STUDY',{name},'SKILL_LEARNING_FUNDS_REQUIRED');
 const noEnable=await source([],false);await deny(noEnable,'CURRICULUM_STUDY',{name},'CURRICULUM_NOT_ENABLED');
 s=await step(s,'CURRICULUM_STUDY',{name:'Secluded Meditation'});const exhausted=clone(s);exhausted.actors.pc_001.qi=4;await deny(exhausted,'CURRICULUM_TRAIN',{name:'Secluded Meditation'},'CURRICULUM_QI_REQUIRED');
});

test('CUR07 preview gate snapshots and all gate tampering reject before reducer mutation',async()=>{
 const s=await source(),c=command(s,'CURRICULUM_STUDY',{name:CURRICULUM_SKILLS[0]}),gate=previewSkillCurriculum(s,c);
 for(const edit of [g=>g.price=0,g=>g.tick++,g=>g.revision++,g=>g.qi=99,g=>g.name='Luck',g=>g.extra=true]){const g=clone(gate);edit(g);const d=clone(s),before=canonical(d);assert.throws(()=>applySkillCurriculum(d,c,g),/CURRICULUM_GATE_INVALID/);assert.equal(canonical(d),before);}
 const d=clone(s),before=canonical(d);assert.throws(()=>applySkillCurriculum(d,c,null),/CURRICULUM_GATE_INVALID/);assert.equal(canonical(d),before);
});

test('CUR08 receipt shape, source identity, spent total, duplicates, overlap and inflated XP reject',async()=>{
 let s=await source();s=await step(s,'CURRICULUM_STUDY',{name:CURRICULUM_SKILLS[0]});s=await step(s,'CURRICULUM_TRAIN',{name:CURRICULUM_SKILLS[0]});const first=CURRICULUM_SKILLS[0];
 const mutations=[d=>d.skillCurriculum.sourceHash='wrong',d=>d.skillCurriculum.extra=true,d=>d.skillCurriculum.spent=0,d=>d.skillCurriculum.enabledRevision=1,d=>d.skillCurriculum.enabledTick=d.logicalTick+1,d=>d.skillCurriculum.lessons[first]=null,d=>d.skillCurriculum.lessons[first].tick=-1,d=>d.skillCurriculum.lessons.Luck={revision:d.revision,tick:d.logicalTick},d=>d.skillCurriculum.training[first].sessions=2,d=>d.skillCurriculum.training[first].lastTick++,d=>d.skillCurriculum.training[first].sessions=1.5,d=>d.skillCurriculum.training[first].sessions=-1,d=>d.skillCurriculum.training.Luck={sessions:1,lastTick:d.logicalTick},d=>d.skillCurriculum.training[first].extra=true];
 for(const change of mutations){const bad=clone(s);change(bad);assert.throws(()=>assertSkillCurriculum(bad),/CURRICULUM_STATE_INVALID/);}
 const selected=await source([first]);const duplicate=clone(selected);duplicate.logicalTick+=16;duplicate.revision++;duplicate.skillCurriculum.lessons[first]={revision:duplicate.revision,tick:duplicate.logicalTick};duplicate.skillCurriculum.spent=20;assert.throws(()=>assertSkillCurriculum(duplicate),/CURRICULUM_STATE_INVALID/);
});

test('CUR09 clock audit prevents original and additional training occupying the same ticks',async()=>{
 let s=await source(['Meditation',CURRICULUM_SKILLS[0]]);s=await step(s,'SOURCE_TRAIN_SKILL',{name:'Meditation'});s=await step(s,'CURRICULUM_TRAIN',{name:CURRICULUM_SKILLS[0]});assert.equal(s.logicalTick,16);assert.equal(Object.keys(effectiveTraining(s)).length,2);
 const forged=clone(s);forged.skillCurriculum.training[CURRICULUM_SKILLS[0]].lastTick=8;assert.throws(()=>assertSkillCurriculum(forged),/CURRICULUM_STATE_INVALID/);
});

test('CUR10 bounded training maximum and unsafe clock are rejected without consuming resources',async()=>{
 let s=await source(['Secluded Meditation']);s.skillCurriculum.training['Secluded Meditation']={sessions:MAX_TRAINING_SESSIONS,lastTick:MAX_TRAINING_SESSIONS*8};s.logicalTick=MAX_TRAINING_SESSIONS*8;assertSkillCurriculum(s);await deny(s,'CURRICULUM_TRAIN',{name:'Secluded Meditation'},'SOURCE_SKILL_MAX_LEVEL');
 const n=await source();n.logicalTick=Number.MAX_SAFE_INTEGER;await deny(n,'CURRICULUM_STUDY',{name:CURRICULUM_SKILLS[0]},'INVALID_INTEGER');
});

test('CUR11 reviewed V3 study/train share normal gates and V2/AI authority is rejected',async()=>{
 let s=await source();const name='Secluded Meditation';s=await step(s,'CURRICULUM_STUDY',{name},{origin:'gm-reviewed',gmSchema:3});s=await step(s,'CURRICULUM_TRAIN',{name},{origin:'gm-reviewed',gmSchema:3});assert.equal(s.skillCurriculum.training[name].sessions,1);
 for(const over of [{origin:'gm-reviewed',gmSchema:2},{origin:'gm-reviewed'},{origin:'ai-model',gmSchema:3},{origin:'manual-ui',gmSchema:3}])await deny(s,'CURRICULUM_TRAIN',{name},undefined,over);
});

test('CUR12 repository study storage failure/retry, deduplication, export/import and fork',async()=>{
 const storage=new MemoryStorage(),repo=new CampaignRepository(storage);let s=(await repo.create()).state;const dispatch=async(kind,payload={})=>{const r=await repo.dispatch(command(s,kind,payload));assert.ok(r.ok,r.code);s=r.nextState;return r;};
 await dispatch('SOURCE_ATTACH',{storyStart:'A Seat at the Table',traits:[],skills:[]});await dispatch('SOURCE_ASSIGN_ATTRIBUTES',{attributes:attrs});await dispatch('SOURCE_ENABLE_PROGRESSION');await dispatch('CURRICULUM_ENABLE');
 const before=s,c=command(s,'CURRICULUM_STUDY',{name:'Secluded Meditation'});storage.failOn='head/branch-main';await assert.rejects(repo.dispatch(c),/INJECTED_STORAGE_FAILURE/);storage.failOn=null;assert.equal((await repo.read()).stateHash,await hashObject(before));let r=await repo.dispatch(c);assert.ok(r.ok,r.code);s=r.nextState;assert.equal((await repo.dispatch(c)).duplicate,true);await dispatch('CURRICULUM_TRAIN',{name:'Secluded Meditation'});const head=await repo.read();assert.equal((await repo.verifyReplay()).stateHash,head.stateHash);
 for(const format of ['v1','v2']){const target=new CampaignRepository(new MemoryStorage()),restored=await target.importBundle(await repo.exportBundle('branch-main',{format}));assert.equal(restored.stateHash,head.stateHash);assert.equal((await target.verifyReplay()).stateHash,head.stateHash);}
 const f=await repo.fork({fromRevision:before.revision,newBranchId:'before-study'});assert.equal(effectiveSkillNames(f.state).includes('Secluded Meditation'),false);assert.equal(f.state.skillCurriculum.spent,0);assert.equal((await repo.read()).stateHash,head.stateHash);
});

test('CUR13 rehashed fabricated free study/XP and missing command evidence cannot replay',async()=>{
 const before=await source(),r=await go(before,'CURRICULUM_STUDY',{name:'Secluded Meditation'});
 for(const edit of [e=>e.payload.changes.push({path:['wallets','pc_001','spirit_stones'],op:'set',value:before.wallets.pc_001.spirit_stones}),e=>e.payload.combatCommand.payload.name=CURRICULUM_SKILLS.find(n=>n!=='Secluded Meditation'),e=>delete e.payload.combatCommand]){const e=clone(r.events[0]);edit(e);delete e.eventHash;e.eventHash=await hashObject(e);await assert.rejects(replay(before,[e]));}
});

test('CUR14 options are owned, reflect actual cost/readiness and never create a source grant',async()=>{
 let s=await source(),original=canonical(s),rows=skillCurriculumOptions(s);assert.equal(rows.length,30);assert.ok(rows.every(r=>r.kind==='CURRICULUM_STUDY'&&r.price===20&&r.ready));rows[0].name='fake';rows[0].price=0;assert.equal(canonical(s),original);assert.deepEqual(skillCurriculumOptions(await source([],false)),[]);
 s=await step(s,'CURRICULUM_STUDY',{name:'Secluded Meditation'});const selected=skillCurriculumOptions(s).find(r=>r.name==='Secluded Meditation');assert.equal(selected.kind,'CURRICULUM_TRAIN');assert.equal(selected.qi,5);assert.equal(selected.price,0);assert.equal(selected.level,0);
});
