/** Differential compatibility against the supplied, unmodified rc.1 source.
 * Both implementations execute the same commands; every committed event/state,
 * denial, exported history and continuation must agree before new opt-ins.
 */
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {performance} from 'node:perf_hooks';
import {CampaignRepository,MemoryStorage} from '../src/core/repository.js';
import {canonical} from '../src/core/crypto.js';
import {getCharacterStart} from '../src/source-systems/character-starts.js';
import {npcPositionAt} from '../src/world/npc-autonomy.js';
import {routeWithinLocation} from '../src/world/geography.js';
import {stageGMProposal,approveGMProposal} from '../src/ai/gm-orchestrator.js';

assert.equal(process.argv.length,3,'Pass an extracted, unmodified 0.40.0-rc.1 source directory');
const oldRoot=resolve(process.argv[2]);
assert.equal(JSON.parse(await readFile(resolve(oldRoot,'package.json'),'utf8')).version,'0.40.0-rc.1');
const load=name=>import(pathToFileURL(resolve(oldRoot,name)).href);
const [oldRepo,oldGM]=await Promise.all([load('src/core/repository.js'),load('src/ai/gm-orchestrator.js')]);
const attributes={body:13,agility:13,endurance:13,spirit:13,comprehension:13,presence:11};
const results=[],started=performance.now();
const modes=['plain','legacy-source-v1','source-v4','combat-v2','world-transit','white-jade-chapter','mortal-origin'];
for(const mode of modes){
 const current=new CampaignRepository(new MemoryStorage()),old=new oldRepo.CampaignRepository(new oldRepo.MemoryStorage());
 const options={campaignId:`rpg-upgrade-${mode}`,seed:'12121212121212121212121212121212'};
 await old.create(options);await current.create(options);let commands=0,rejections=0;
 const state=async()=> (await current.read()).state;
 async function same(){const [a,b]=await Promise.all([old.read(),current.read()]);assert.equal(canonical(b.state),canonical(a.state),`${mode}: state`);assert.equal(b.stateHash,a.stateHash);}
 async function go(kind,payload={},extra={}){
  const s=await state(),c={campaignId:s.campaignId,branchId:s.branchId,actorId:'pc_001',expectedRevision:s.revision,commandId:`compat_${s.revision}_${kind}`,origin:'manual-ui',kind,payload,...extra};
  const [a,b]=await Promise.all([old.dispatch(c),current.dispatch(c)]);
  assert.equal(canonical(b),canonical(a),`${mode}: ${kind}`);assert.ok(b.ok,`${mode}: ${kind}: ${b.code}`);commands++;await same();return b;
 }
 async function deny(kind,payload,extra={}){
  const s=await state(),c={campaignId:s.campaignId,branchId:s.branchId,actorId:'pc_001',expectedRevision:s.revision,commandId:`deny_${rejections}`,origin:'manual-ui',kind,payload,...extra};
  const [a,b]=await Promise.all([old.dispatch(c),current.dispatch(c)]);assert.equal(a.ok,false);assert.equal(canonical(b),canonical(a));rejections++;await same();
 }
 async function move(area){const s=await state(),pc=s.actors.pc_001,path=routeWithinLocation(pc.locationId,pc.areaId,area);assert.ok(path);for(const toArea of path.slice(1))await go('MOVE_AREA',{toArea});}
 async function meet(name){for(let i=0;i<16;i++){const s=await state(),n=npcPositionAt(name,s.logicalTick,{seed:s.seed});assert.ok(n);await move(n.areaId);const after=await state();if(npcPositionAt(name,after.logicalTick,{seed:after.seed}).areaId!==after.actors.pc_001.areaId)continue;await go('MEET_NPC',{name});return;}throw Error('Rendezvous failed');}
 await same();
 if(['legacy-source-v1','source-v4','combat-v2','world-transit'].includes(mode)){
  await go('SOURCE_ATTACH',{storyStart:'Hearth and Home',traits:[],skills:['Qi Circulation','Meditation','Sword Art']});
  if(mode!=='legacy-source-v1'){await go('SOURCE_ASSIGN_ATTRIBUTES',{attributes});await go('SOURCE_ENABLE_PROGRESSION');}
  for(let i=0;i<3;i++)await go('SOURCE_TRAIN_SKILL',{name:'Qi Circulation'});
 }
 if(mode==='combat-v2'){
  for(let i=0;i<8;i++)await go('SOURCE_TRAIN_SKILL',{name:'Qi Circulation'});
  await go('SOURCE_LEARN_ABILITY',{name:'Qi Ward'});await go('COMBAT_POWER_ENABLE');await go('COMBAT_CAST',{name:'Qi Ward'});
  await go('ATTACK',{targetId:'pc_001',techniqueId:'basic_sword'},{actorId:'npc_001',origin:'system-admin'});
  await go('MEDITATE');await deny('COMBAT_CAST',{name:'Qi Ward',targetId:'npc_001'});
 }
 if(mode==='world-transit'){
  await go('WORLD_LIFE_ENABLE');await go('TRAVEL_LOCATION',{toLocation:'Spirit Herb Market'});
  await go('WALK_LOCATION',{toLocation:'Amber Brew Village'});
  await go('SKILL_LEARN',{name:'Alchemy'});await go('SOURCE_TRAIN_EXTENDED',{name:'Alchemy'});
 }
 if(['white-jade-chapter','mortal-origin'].includes(mode)){
  const story=mode==='white-jade-chapter'?'White Jade Initiate':'Letters for a Living',p=getCharacterStart(story);
  await go('CHARACTER_CREATE',{storyStart:story,displayName:'Compatibility traveller',traits:[...p.requiredTraits],skills:[],attributes,locationId:p.locationId,areaId:p.areaId});
  if(mode==='white-jade-chapter'){
   await meet('Headmaster Liang');await go('FIRST_LESSON_ACCEPT');await go('FIRST_LESSON_STUDY');
   await meet('Disciple Yeon-Ah');await go('SPAR_TRAINING',{opponent:'Disciple Yeon-Ah'});
   await meet('Headmaster Liang');await go('FIRST_LESSON_COMPLETE',{dao:'Patient practice'});
   await move('Meditation Gardens');await go('REST_RECOVER');await move('Lecture Hall');
  }
  await go('CHARACTER_DEPART');await go('WORLD_LIFE_ENABLE');await meet('Ferry Captain Yoon');
  for(const kind of ['CONTRACT_ACCEPT','CONTRACT_FULFILL','CONTRACT_CLAIM']){await meet('Ferry Captain Yoon');await go(kind,{contractId:'market-day-labor'});}
 }
 await go('WAIT',{ticks:3});await go('MEDITATE');
 await deny('ADMIN_GRANT',{resource:'spirit_stones',amount:10});
 const reviewed={kind:'WAIT',payload:{ticks:2}};
 const a=await oldGM.stageGMProposal((await old.read()).state,reviewed),b=await stageGMProposal(await state(),reviewed);
 assert.equal(canonical(a),canonical(b));await oldGM.approveGMProposal(old,a);await approveGMProposal(current,b);commands++;await same();
 const s=await state();
 for(const format of ['v1','v2']){
  const oldSave=await old.exportBundle('branch-main',{format});assert.equal(canonical(await current.exportBundle('branch-main',{format})),canonical(oldSave));
  const imported=new CampaignRepository(new MemoryStorage());assert.equal((await imported.importBundle(oldSave)).stateHash,(await old.read()).stateHash);assert.equal((await imported.verifyReplay()).stateHash,(await old.verifyReplay()).stateHash);
  const c={campaignId:s.campaignId,branchId:s.branchId,actorId:'pc_001',expectedRevision:s.revision,commandId:'continue_legacy',origin:'manual-ui',kind:'WAIT',payload:{ticks:1}};
  const branchOld=new oldRepo.CampaignRepository(new oldRepo.MemoryStorage());await branchOld.importBundle(oldSave);
  assert.equal(canonical(await imported.dispatch(c)),canonical(await branchOld.dispatch(c)));
 }
 results.push({mode,commands,rejections,revision:s.revision,eventHash:s.eventHeadHash,exactEvents:true,exactStates:true,imports:['v1','v2'],continuation:true});
}
console.log(JSON.stringify({suite:'RPG_RC1_DIFFERENTIAL_COMPATIBILITY',baseline:'0.40.0-rc.1',scenarios:results.length,failures:0,elapsedMs:performance.now()-started,results},null,2));
