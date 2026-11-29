import test from 'node:test';
import assert from 'node:assert/strict';
import {initialState} from '../src/core/rulesets.js';
import {apply,replay,assertState} from '../src/core/kernel.js';
import {CampaignRepository,MemoryStorage} from '../src/core/repository.js';
import {canonical,hashObject} from '../src/core/crypto.js';
import {roll} from '../src/core/rng.js';
import {getCharacterStart} from '../src/source-systems/character-starts.js';
import {sourceAbilityProfile,sourceCharacterProgress} from '../src/source-systems/canonical-source.js';
import {TRAINABLE_SKILLS,EXTENDED_SKILLS,GENERALIZED_SKILLS} from '../src/source-systems/training.js';
import {CURRICULUM_SKILLS} from '../src/source-systems/skill-curriculum.js';
import {rpgProgressionView,rpgAwakeningValid,RPG_SECLUSION_AREAS} from '../src/source-systems/rpg-progression.js';
import {AREA_PATHS} from '../src/world/area-rules.js';
import {EXPLORATION_LOCATIONS,EXPLORATION_LINKS} from '../src/world/exploration.js';

const attrs={body:13,agility:13,endurance:13,spirit:13,comprehension:13,presence:11};
const clone=structuredClone;
function command(s,kind,payload={},over={}){return {commandId:`rpgi_${s.revision}_${kind}`,campaignId:s.campaignId,branchId:s.branchId,actorId:'pc_001',origin:'manual-ui',expectedRevision:s.revision,kind,payload,...over};}
function creation(name='Turned Away at the Gate'){const p=getCharacterStart(name);return {storyStart:name,displayName:'RPG campaign',traits:[...p.requiredTraits],skills:['Commerce','Qi Circulation','Meditation'],attributes:{...attrs},locationId:p.locationId,areaId:p.areaId};}
async function go(s,kind,payload={},over={}){const r=await apply(s,command(s,kind,payload,over));assert.equal(r.ok,true,`${kind}: ${r.code}`);assert.deepEqual(await replay(s,r.events),r.nextState);return r;}
async function step(s,kind,payload={},over={}){return (await go(s,kind,payload,over)).nextState;}
async function prepareRepository(){
 const storage=new MemoryStorage(),repo=new CampaignRepository(storage);let s=(await repo.create()).state;
 const dispatch=async(kind,payload={},over={})=>{const r=await repo.dispatch(command(s,kind,payload,over));assert.equal(r.ok,true,`${kind}: ${r.code}`);s=r.nextState;return r;};
 await dispatch('CHARACTER_CREATE',creation());await dispatch('RPG_ENABLE');await dispatch('MEET_NPC',{name:'Headmaster Liang'});
 for(let i=0;i<2;i++){await dispatch('SOURCE_TRAIN_SKILL',{name:'Qi Circulation'});await dispatch('SOURCE_TRAIN_SKILL',{name:'Meditation'});}
 await dispatch('RPG_AWAKEN_PREPARE');await dispatch('SOURCE_TRAIN_SKILL',{name:'Qi Circulation'});await dispatch('SOURCE_TRAIN_SKILL',{name:'Meditation'});
 return {storage,repo,state:s};
}
function path(from,to,neighbors){const queue=[[from]],seen=new Set([from]);for(let i=0;i<queue.length;i++){const row=queue[i],last=row.at(-1);if(last===to)return row;for(const next of neighbors(last))if(!seen.has(next)){seen.add(next);queue.push([...row,next]);}}throw Error(`No source route ${from} -> ${to}`);}
async function moveTo(s,area){for(const toArea of path(s.actors.pc_001.areaId,area,a=>AREA_PATHS[s.actors.pc_001.locationId][a]).slice(1))s=await step(s,'MOVE_AREA',{toArea});return s;}

test('RPGI01 actual repository awakening preserves receipt, uses effective realm and continues to Foundation',async()=>{
 const {repo,state:before}=await prepareRepository();let r=await repo.dispatch(command(before,'RPG_AWAKEN'));assert.ok(r.ok,r.code);let s=r.nextState;
 assert.ok(rpgAwakeningValid(s));assert.equal(s.actors.pc_001.maxQi,95);assert.equal(s.actors.pc_001.qi,20);assert.equal(s.actors.pc_001.maxHp,190);assert.equal(s.actors.pc_001.hp,115);
 assert.deepEqual(s.characterStart,before.characterStart);assert.deepEqual(s.sourceSystems.inventory,before.sourceSystems.inventory);assert.ok(sourceAbilityProfile(s).traits.includes('Qi Condensation'));assert.ok(!sourceAbilityProfile(s).traits.includes('Uncultivated'));
 assert.equal(sourceAbilityProfile(s).resources.Willpower,s.rpgProgression.willpower);
 assert.equal((await repo.dispatch(command(before,'RPG_AWAKEN'))).duplicate,true);
 const dispatch=async(kind,payload={},over={})=>{const out=await repo.dispatch(command(s,kind,payload,over));assert.ok(out.ok,`${kind}: ${out.code}`);s=out.nextState;return out;};
 for(let i=0;i<20;i++)await dispatch('MEDITATE');await dispatch('PURCHASE',{itemId:'spirit_pill',quantity:1});
 let commandId;for(let i=0;i<100;i++){const id=`rpgi_success_${i}`;if((await roll({seed:s.seed,branchId:s.branchId,commandId:id})).face>=11){commandId=id;break;}}
 assert.ok(commandId);await dispatch('BREAKTHROUGH',{}, {commandId});assert.equal(s.actors.pc_001.realmId,'Foundation Establishment');assert.equal(s.actors.pc_001.maxHp,310);assert.equal(s.actors.pc_001.hp,310);assert.equal(s.actors.pc_001.maxQi,105);assert.equal(s.actors.pc_001.qi,105);assert.equal(s.rpgProgression.willpower,s.rpgProgression.maxWillpower);assert.ok(sourceAbilityProfile(s).traits.includes('Foundation Establishment'));
 await dispatch('CULTIVATION_BEGIN');assert.equal(s.sourceCultivation.step,0);assert.equal((await repo.verifyReplay()).stateHash,await hashObject(s));
});

test('RPGI02 awakening storage failure, exact retry, V1/V2 import, fork and forged history',async()=>{
 const {storage,repo,state:before}=await prepareRepository(),c=command(before,'RPG_AWAKEN');storage.failOn='head/branch-main';await assert.rejects(repo.dispatch(c),/INJECTED_STORAGE_FAILURE/);storage.failOn=null;assert.equal((await repo.read()).stateHash,await hashObject(before));
 const result=await repo.dispatch(c);assert.ok(result.ok,result.code);const head=await repo.read();assert.equal((await repo.dispatch(c)).duplicate,true);
 for(const format of ['v1','v2']){const target=new CampaignRepository(new MemoryStorage()),imported=await target.importBundle(await repo.exportBundle('branch-main',{format}));assert.equal(imported.stateHash,head.stateHash);assert.equal((await target.verifyReplay()).stateHash,head.stateHash);const follow=await target.dispatch(command(imported.state,'MEDITATE'));assert.ok(follow.ok,follow.code);assert.equal(follow.nextState.actors.pc_001.qi,30);}
 const fork=await repo.fork({fromRevision:before.revision,newBranchId:'pre-awakening'});assert.equal(fork.state.actors.pc_001.realmId,'Uncultivated');assert.equal(fork.state.rpgProgression.awakening,null);assert.ok(fork.state.rpgProgression.awakeningPreparation);assert.equal((await repo.read()).stateHash,head.stateHash);
 for(const patch of [e=>e.payload.combatCommand.payload={free:true},e=>e.payload.changes.push({path:['rpgProgression','willpower'],op:'set',value:1}),e=>delete e.payload.combatCommand]){const e=clone(result.events[0]);patch(e);delete e.eventHash;e.eventHash=await hashObject(e);await assert.rejects(replay(before,[e]));}
});

test('RPGI03 playable regional expedition reaches a real cave, save and continuation retain depth',async()=>{
 let s=await step(await initialState(),'CHARACTER_CREATE',creation('White Jade Initiate'));
 s=await step(s,'RPG_ENABLE');for(let i=0;i<8;i++)s=await step(s,'SOURCE_TRAIN_SKILL',{name:'Meditation'});s=await step(s,'EXPEDITION_ENABLE');
 const target=Object.keys(RPG_SECLUSION_AREAS).find(n=>EXPLORATION_LOCATIONS[n]);assert.ok(target);
 const route=path(s.actors.pc_001.locationId,target,l=>EXPLORATION_LINKS.filter(e=>e.from===l||e.to===l).map(e=>e.from===l?e.to:e.from));
 for(const toLocation of route.slice(1)){s=await moveTo(s,EXPLORATION_LOCATIONS[s.actors.pc_001.locationId].entryArea);s=await step(s,'EXPEDITION_TRAVEL',{toLocation});}
 s=await moveTo(s,RPG_SECLUSION_AREAS[target]);s=await step(s,'SECLUSION_ENTER');s=await step(s,'SECLUSION_ADVANCE');s=await step(s,'SECLUSION_ADVANCE');assert.equal(s.rpgProgression.meditationDepth,3);assertState(s);
 const beforeMode=clone(s);s=await step(s,'GAME_MODE_SELECT',{name:'☕ Lotus Hearth'});assert.equal(s.logicalTick,beforeMode.logicalTick);assert.deepEqual(s.actors,beforeMode.actors);assert.equal(s.rpgProgression.willpower,beforeMode.rpgProgression.willpower);assert.equal(s.rpgProgression.meditationDepth,3);assert.deepEqual(s.rpgProgression.seclusion,beforeMode.rpgProgression.seclusion);
 for(const kind of ['WORLD_EXPEDITION_ENABLE','NPC_NETWORK_ENABLE','WORLD_WORK_ENABLE','CURRICULUM_ENABLE','ABILITY_EFFECTS_ENABLE','JOURNEY_QUESTS_ENABLE','RESOURCE_RECOVERY_ENABLE']){const before=clone(s);s=await step(s,kind);assert.equal(s.logicalTick,before.logicalTick,kind);assert.deepEqual(s.actors,before.actors,kind);assert.equal(s.rpgProgression.willpower,before.rpgProgression.willpower,kind);assert.equal(s.rpgProgression.meditationDepth,3,kind);assert.deepEqual(s.rpgProgression.seclusion,before.rpgProgression.seclusion,kind);}
 const restored=JSON.parse(canonical(s));assertState(restored);const a=await step(s,'SECLUSION_EMERGE'),b=await step(restored,'SECLUSION_EMERGE');assert.equal(await hashObject(a),await hashObject(b));assert.equal(a.rpgProgression.lastSeclusion.depth,3);assert.equal(a.rpgProgression.lastSeclusion.result,'emerged');
 const noLedger=clone(restored);delete noLedger.rpgProgression;const bad=await apply(noLedger,command(noLedger,'SECLUSION_ADVANCE'));assert.equal(bad.ok,false);
});

test('RPGI04 real original and curriculum training share character XP and spend a trait pick once',async()=>{
 const basic=[...TRAINABLE_SKILLS,...EXTENDED_SKILLS,...GENERALIZED_SKILLS],chosen=[...basic,...CURRICULUM_SKILLS.slice(0,8)];let s=await initialState();
 s=await step(s,'SOURCE_ATTACH',{storyStart:'A Seat at the Table',traits:[],skills:chosen});s=await step(s,'SOURCE_ASSIGN_ATTRIBUTES',{attributes:attrs});s=await step(s,'SOURCE_ENABLE_PROGRESSION');s=await step(s,'CURRICULUM_ENABLE');s=await step(s,'RPG_ENABLE');
 for(const name of chosen){const kind=TRAINABLE_SKILLS.includes(name)?'SOURCE_TRAIN_SKILL':EXTENDED_SKILLS.includes(name)?'SOURCE_TRAIN_EXTENDED':GENERALIZED_SKILLS.includes(name)?'SOURCE_TRAIN_GENERALIZED':'CURRICULUM_TRAIN';for(let i=0;i<3;i++){if(kind==='CURRICULUM_TRAIN'&&s.actors.pc_001.qi<5)s=await step(s,'MEDITATE');s=await step(s,kind,{name});}}
 assert.equal(sourceCharacterProgress(s).totalXP,chosen.length*165);assert.equal(sourceAbilityProfile(s).characterLevel,sourceCharacterProgress(s).level);assert.ok(rpgProgressionView(s).traitPoints>=1);
 const before=s,wp=s.rpgProgression.maxWillpower;s=await step(s,'RPG_SELECT_TRAIT',{name:'Unshaken Will'},{origin:'gm-reviewed',gmSchema:3});assert.equal(s.rpgProgression.maxWillpower,wp+15);assert.equal(sourceAbilityProfile(s).traits.includes('Unshaken Will'),true);assert.deepEqual(s.sourceSystems.inventory,before.sourceSystems.inventory);
 const duplicate=await apply(s,command(s,'RPG_SELECT_TRAIT',{name:'Unshaken Will'}));assert.equal(duplicate.ok,false);assert.equal(duplicate.code,'RPG_TRAIT_ALREADY_OWNED');assert.equal(duplicate.nextState,s);
});

test('RPGI05 actual mortal awakening with passive recovery enabled cannot gain retroactive Qi from its new capacity',async()=>{
 const {repo,state:before}=await prepareRepository();assert.equal(before.actors.pc_001.maxQi,0);assert.equal(before.actors.pc_001.qi,0);
 const enabled=await repo.dispatch(command(before,'RESOURCE_RECOVERY_ENABLE'));assert.ok(enabled.ok,enabled.code);const ready=enabled.nextState;assert.equal(ready.actors.pc_001.qi,0);assert.equal(ready.resourceRecovery.qiRecovered,0);
 const awakened=await repo.dispatch(command(ready,'RPG_AWAKEN'));assert.ok(awakened.ok,awakened.code);const s=awakened.nextState;
 assert.equal(s.actors.pc_001.realmId,'Qi Condensation');assert.equal(s.actors.pc_001.maxQi,95);assert.equal(s.actors.pc_001.qi,20);assert.equal(s.resourceRecovery.qiRecovered,0);assert.equal(s.actors.pc_001.hp,ready.actors.pc_001.hp);assert.equal((await repo.verifyReplay()).stateHash,await hashObject(s));
 const follow=await repo.dispatch(command(s,'WAIT',{ticks:1}));assert.ok(follow.ok,follow.code);assert.equal(follow.nextState.actors.pc_001.qi,30);assert.equal(follow.nextState.resourceRecovery.qiRecovered,10);
});
