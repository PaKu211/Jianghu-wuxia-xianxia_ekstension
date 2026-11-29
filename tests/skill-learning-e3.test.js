import test from 'node:test';
import assert from 'node:assert/strict';
import {initialState} from '../src/core/rulesets.js';
import {apply,replay,assertState} from '../src/core/kernel.js';
import {canonical,clone,hashObject} from '../src/core/crypto.js';
import {roll} from '../src/core/rng.js';
import {getCharacterStart} from '../src/source-systems/character-starts.js';
import {sourceAbilityProfile} from '../src/source-systems/ability-profile.js';
import {sourceCharacterProgress} from '../src/source-systems/canonical-source.js';
import {effectiveSkillNames} from '../src/source-systems/skill-access.js';
import {LEARNABLE_SKILLS,SKILL_LEARNING_TERMS,previewSkillLearning,applySkillLearning,skillLearningOptions} from '../src/source-systems/skill-learning.js';
import {TRAINABLE_SKILLS,EXTENDED_SKILLS,GENERALIZED_SKILLS} from '../src/source-systems/training.js';
import {CampaignRepository,MemoryStorage} from '../src/core/repository.js';
import {parseExplicitPlayerAction,gmModelPrompt,requestGMProposal} from '../src/ai/gm-proposal.js';

const attrs={body:13,agility:13,endurance:13,spirit:13,comprehension:13,presence:11};
function creation(storyStart='Hearth and Home',skills=[]){const p=getCharacterStart(storyStart);return {storyStart,displayName:'Lin Yue',traits:[...p.requiredTraits,...p.suggestedTraits],skills,attributes:{...attrs},locationId:p.locationId,areaId:p.areaId};}
function command(s,kind,payload={},over={}){return {campaignId:s.campaignId,branchId:s.branchId,commandId:`e3skill_${s.revision}_${kind}`,actorId:'pc_001',origin:'manual-ui',expectedRevision:s.revision,kind,payload,...over};}
async function commit(s,kind,payload={},over={}){const r=await apply(s,command(s,kind,payload,over));assert.ok(r.ok,`${kind}: ${r.code}`);return r;}
async function created(storyStart='Hearth and Home',skills=[]){const genesis=await initialState();return {genesis,...await commit(genesis,'CHARACTER_CREATE',creation(storyStart,skills))};}
async function deny(s,kind,payload,code,over={}){const original=canonical(s),r=await apply(s,command(s,kind,payload,over));assert.equal(r.ok,false);assert.equal(r.code,code);assert.equal(canonical(r.nextState),original);assert.equal(canonical(s),original);assert.equal(r.events.length,0);}

test('E3L-01 all supported practice names have explicit one-time paid access',()=>{
 assert.equal(LEARNABLE_SKILLS.length,58);assert.equal(new Set(LEARNABLE_SKILLS).size,58);
 assert.deepEqual(LEARNABLE_SKILLS,[...TRAINABLE_SKILLS,...EXTENDED_SKILLS,...GENERALIZED_SKILLS]);
 assert.deepEqual(SKILL_LEARNING_TERMS,{price:20,ticks:16});
 assert.ok(Object.isFrozen(LEARNABLE_SKILLS));assert.ok(Object.isFrozen(SKILL_LEARNING_TERMS));
});

test('E3L-02 late Commerce and Alchemy unlock practice without duplicating authored starter grants',async()=>{
 const {genesis,nextState:initial,events}=await created();let s=initial;
 const source=clone(s.sourceSystems),receipt=clone(s.characterStart),xp=sourceCharacterProgress(s);
 for(const name of ['Commerce','Alchemy']){const r=await commit(s,'SKILL_LEARN',{name});events.push(...r.events);s=r.nextState;}
 assert.deepEqual(s.sourceSystems,source);assert.deepEqual(s.characterStart,receipt);
 assert.equal(s.wallets.pc_001.spirit_stones,110);assert.equal(s.logicalTick,32);assert.equal(s.skillLearning.spent,40);
 assert.equal(s.sourceSystems.inventory['Spirit Stones'],undefined);assert.equal(s.sourceSystems.inventory['Alchemy Cauldron'],undefined);
 assert.deepEqual(effectiveSkillNames(s),['Alchemy','Commerce']);assert.deepEqual(sourceCharacterProgress(s),xp);
 assert.equal(sourceAbilityProfile(s).skills.Alchemy,0);assert.equal(skillLearningOptions(s).some(o=>o.name==='Alchemy'),false);
 for(let i=0;i<2;i++){const r=await commit(s,'SOURCE_TRAIN_EXTENDED',{name:'Alchemy'});events.push(...r.events);s=r.nextState;}
 assert.equal(sourceAbilityProfile(s).skills.Alchemy,1);assert.deepEqual(s.sourceSystems.inventory,source.inventory);
 assert.deepEqual(await replay(genesis,events),s);assertState(s);
});

test('E3L-03 a character who omitted Qi Circulation can learn, practice and enter cultivation',async()=>{
 let {nextState:s}=await created();s=(await commit(s,'SKILL_LEARN',{name:'Qi Circulation'})).nextState;
 for(let i=0;i<4;i++)s=(await commit(s,'SOURCE_TRAIN_SKILL',{name:'Qi Circulation'})).nextState;
 s=(await commit(s,'PURCHASE',{itemId:'spirit_pill',quantity:1})).nextState;
 for(let i=0;i<20;i++)s=(await commit(s,'MEDITATE')).nextState;
 let commandId='';for(let i=0;i<100;i++){const id=`e3_break_${i}`;if((await roll({seed:s.seed,branchId:s.branchId,commandId:id})).face>=11){commandId=id;break;}}
 assert.ok(commandId);s=(await commit(s,'BREAKTHROUGH',{}, {commandId})).nextState;
 s=(await commit(s,'CULTIVATION_BEGIN')).nextState;
 assert.equal(s.sourceCultivation.step,0);assert.equal(s.actors.pc_001.realmId,'Foundation Establishment');
 assert.deepEqual(s.sourceSystems.selectedSkills,[]);assert.ok(effectiveSkillNames(s).includes('Qi Circulation'));
 for(let i=0;i<20;i++)s=(await commit(s,'MEDITATE')).nextState;
 s=(await commit(s,'CULTIVATION_ADVANCE')).nextState;assert.equal(s.sourceCultivation.step,1);assertState(s);
});

test('E3L-04 access does not awaken a mortal or retroactively grant Qi',async()=>{
 let {nextState:s}=await created('Letters for a Living',['Commerce']);const initialPurse=s.wallets.pc_001.spirit_stones;
 s=(await commit(s,'SKILL_LEARN',{name:'Qi Circulation'})).nextState;
 for(let i=0;i<4;i++)s=(await commit(s,'SOURCE_TRAIN_SKILL',{name:'Qi Circulation'})).nextState;
 s=(await commit(s,'MEDITATE')).nextState;
 assert.equal(s.wallets.pc_001.spirit_stones,initialPurse-20);assert.equal(s.actors.pc_001.qi,0);assert.equal(s.actors.pc_001.maxQi,0);assert.equal(s.actors.pc_001.realmId,'Uncultivated');
 await deny(s,'CULTIVATION_BEGIN',{},'CULTIVATION_BEGIN_REQUIRES_FOUNDATION');
});

test('E3L-05 invalid, repeated, unfunded and non-player acquisition fail without mutation',async()=>{
 let {nextState:s}=await created();
 for(const name of ['__proto__','constructor','not a source skill','Luck'])await deny(s,'SKILL_LEARN',{name},'SKILL_LEARNING_UNSUPPORTED');
 await deny(s,'SKILL_LEARN',{name:'Alchemy',price:0},'SKILL_LEARNING_UNSUPPORTED');
 await deny(s,'SKILL_LEARN',{name:'Alchemy'},'SKILL_LEARNING_PLAYER_REQUIRED',{origin:'gm-reviewed'});
 await deny(s,'SKILL_LEARN',{name:'Alchemy'},'SKILL_LEARNING_PLAYER_REQUIRED',{actorId:'npc_001'});
 s=(await commit(s,'SKILL_LEARN',{name:'Alchemy'})).nextState;
 await deny(s,'SKILL_LEARN',{name:'Alchemy'},'SKILL_ALREADY_KNOWN');
 const poor=(await created('White Jade Initiate')).nextState;await deny(poor,'SKILL_LEARN',{name:'Alchemy'},'SKILL_LEARNING_FUNDS_REQUIRED');
 const old=await initialState();await deny(old,'SKILL_LEARN',{name:'Alchemy'},'SKILL_LEARNING_PROFILE_REQUIRED');
 const c=command(s,'SKILL_LEARN',{name:'Commerce'}),g=previewSkillLearning(s,c),before=canonical(s);
 assert.throws(()=>applySkillLearning(s,c,{...g,price:0}),/SKILL_LEARNING_GATE_INVALID/);assert.equal(canonical(s),before);
});

test('E3L-06 rehashed free lessons, forged grants and historical training before acquisition are rejected',async()=>{
 const {nextState:s}=await created(),r=await commit(s,'SKILL_LEARN',{name:'Commerce'});
 for(const edit of [e=>delete e.payload.combatCommand,e=>e.payload.changes.push({path:['wallets','pc_001','spirit_stones'],op:'set',value:350}),e=>e.payload.changes.push({path:['sourceSystems','selectedSkills'],op:'set',value:['Commerce']})]){
  const e=clone(r.events[0]);edit(e);delete e.eventHash;e.eventHash=await hashObject(e);await assert.rejects(replay(s,[e]));
 }
 for(const edit of [x=>{x.skillLearning.spent=0;},x=>{x.skillLearning.lessons.Commerce.learnedTick=1;},x=>{x.skillLearning.lessons.Commerce.method='first-lesson';},x=>{x.sourceSystems.training.Commerce={sessions:1,lastTick:x.logicalTick};}]){
  const bad=clone(r.nextState);edit(bad);assert.throws(()=>assertState(bad),/SKILL_LEARNING_STATE_INVALID|SOURCE_STATE_INVALID/);
 }
});

test('E3L-07 acquisition survives idempotency, replay, save V1/V2 and fork without source-grant drift',async()=>{
 const repo=new CampaignRepository(new MemoryStorage());let s=(await repo.create()).state;
 let r=await repo.dispatch(command(s,'CHARACTER_CREATE',creation()));assert.ok(r.ok,r.code);s=r.nextState;
 const c=command(s,'SKILL_LEARN',{name:'Commerce'});r=await repo.dispatch(c);assert.ok(r.ok,r.code);s=r.nextState;
 assert.equal((await repo.dispatch(c)).duplicate,true);assert.equal((await repo.read()).state.wallets.pc_001.spirit_stones,130);
 for(const format of ['v1','v2']){const target=new CampaignRepository(new MemoryStorage()),bundle=await repo.exportBundle('branch-main',{format});const imported=await target.importBundle(bundle);assert.equal(imported.stateHash,(await repo.read()).stateHash);assert.equal((await target.verifyReplay()).stateHash,imported.stateHash);}
 const fork=await repo.fork({fromRevision:s.revision,newBranchId:'learned-fork'});assert.deepEqual(fork.state.skillLearning,s.skillLearning);assert.equal(fork.state.wallets.pc_001.spirit_stones,130);
});

test('E3L-08 frozen alpha76 legacy history keeps its exact state and event hashes without a learning ledger',async()=>{
 let s=await initialState({campaignId:'e3-golden',seed:'0123456789abcdef0123456789abcdef'});
 for(const [kind,payload] of [['SOURCE_ATTACH',{storyStart:'White Jade Initiate',traits:['Qi Condensation'],skills:['Qi Circulation']}],['SOURCE_ASSIGN_ATTRIBUTES',{attributes:attrs}],['SOURCE_ENABLE_PROGRESSION',{}],['WAIT',{ticks:3}],['MEDITATE',{}],['SOURCE_TRAIN_SKILL',{name:'Qi Circulation'}]])s=(await commit(s,kind,payload,{commandId:`e3gold_${s.revision}_${kind}`})).nextState;
 assert.equal(await hashObject(s),'f6d364bf1604086d508c103fd0a4422f2b953cd15293ca4d6e69364e597e5bc5');
 assert.equal(s.eventHeadHash,'68b855c3409bb4d18ce9d292c82c10fcfd53c7c6b8bfc9e540581baf6f89d8ae');assert.equal(s.skillLearning,undefined);
});

test('E3L-09 local explicit training and model practice lists include acquired skills without model calls',async()=>{
 let {nextState:s}=await created();assert.equal(parseExplicitPlayerAction('train Alchemy',s),null);
 for(const name of ['Alchemy','Commerce','Qi Circulation'])s=(await commit(s,'SKILL_LEARN',{name})).nextState;
 for(const [text,kind,name] of [['train Alchemy','SOURCE_TRAIN_EXTENDED','Alchemy'],['latih Commerce','SOURCE_TRAIN_GENERALIZED','Commerce'],['train Qi Circulation','SOURCE_TRAIN_SKILL','Qi Circulation']]){
  const expected={version:2,kind,payload:{name}};assert.deepEqual(parseExplicitPlayerAction(text,s),expected);
  assert.deepEqual(await requestGMProposal({state:s,playerText:text,model:async()=>{throw Error('must not call model for explicit acquired practice');}}),expected);
 }
 assert.equal(parseExplicitPlayerAction('Maybe I should train Alchemy someday',s),null);
 const before=canonical(s),prompt=gmModelPrompt(s,'train Alchemy');
 assert.match(prompt,/SOURCE_TRAIN_EXTENDED .*Alchemy/);assert.match(prompt,/SOURCE_TRAIN_GENERALIZED .*Commerce/);assert.match(prompt,/SOURCE_TRAIN_SKILL .*Qi Circulation/);
 assert.equal(canonical(s),before);assert.deepEqual(s.sourceSystems.selectedSkills,[]);
});
