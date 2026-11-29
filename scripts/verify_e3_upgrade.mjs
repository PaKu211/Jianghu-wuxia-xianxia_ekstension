/** Reproduce historical alpha.75/alpha.76 histories with their own code, then
 * require exact V1/V2 import, replay and multi-command continuation in E3.
 * Usage: node scripts/verify_e3_upgrade.mjs <alpha75-dir> <alpha76-dir>
 */
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {performance} from 'node:perf_hooks';
import {CampaignRepository,MemoryStorage} from '../src/core/repository.js';
import {canonical} from '../src/core/crypto.js';

assert.equal(process.argv.length,4,'Pass extracted alpha.75 and alpha.76 source directories');
const started=performance.now(),attributes={body:13,agility:13,endurance:13,spirit:13,comprehension:13,presence:11};
const newLedgers=['skillLearning','firstLesson','trainingSpar','restRecovery','worldWalking'];
const modes=['plain','legacy-source-v1','source-v4','e1-transit','legacy-cost-only','e1-sword-cast'];
const e2modes=['e2-white-jade-created','e2-white-jade-trained','e2-white-jade-departed',
 'e2-mortal-created','e2-mortal-departed-work','e2-custom-starting-grants'];
const results=[];

async function load(directory,version){
 const root=resolve(directory),pkg=JSON.parse(await readFile(resolve(root,'package.json'),'utf8'));
 assert.equal(pkg.version,version,'Historical baseline version mismatch');
 const module=path=>import(pathToFileURL(resolve(root,path)).href);
 const [repository,training,npcs,geography]=await Promise.all([
  module('src/core/repository.js'),module('src/source-systems/training.js'),
  module('src/world/npc-autonomy.js'),module('src/world/geography.js')]);
 return {root,version,repository,training,npcs,geography,module};
}

async function go(repo,kind,payload={},commandId){
 const {state:s}=await repo.read();
 const command={campaignId:s.campaignId,branchId:s.branchId,
  commandId:commandId??`e3-upgrade-${s.revision}-${kind}`,actorId:'pc_001',
  origin:'manual-ui',expectedRevision:s.revision,kind,payload};
 const result=await repo.dispatch(command);assert.ok(result.ok,`${kind}: ${result.code}`);
 return {command,result};
}

function practice(old,name){
 const t=old.training;
 const kind=t.TRAINABLE_SKILLS.includes(name)?'SOURCE_TRAIN_SKILL':
  t.EXTENDED_SKILLS.includes(name)?'SOURCE_TRAIN_EXTENDED':
   t.GENERALIZED_SKILLS.includes(name)?'SOURCE_TRAIN_GENERALIZED':null;
 assert.ok(kind,`Historical training support missing: ${name}`);return [kind,{name}];
}

async function issuerPresent(repo,old){
 for(let i=0;i<64;i++){
  const s=(await repo.read()).state,n=old.npcs.npcPositionAt('Ferry Captain Yoon',s.logicalTick,{seed:s.seed}),pc=s.actors.pc_001;
  if(n?.locationId===pc.locationId&&n.areaId===pc.areaId)return;
  await go(repo,'WAIT',{ticks:1});
 }
 throw Error('Historical issuer did not return within two schedule cycles');
}

async function shift(repo,old){
 let state=(await repo.read()).state;
 const paid=state.worldContracts?.paid?.['market-day-labor'];
 if(paid&&state.logicalTick-paid.lastPaidAt<32)await go(repo,'WAIT',{ticks:32-(state.logicalTick-paid.lastPaidAt)});
 await issuerPresent(repo,old);state=(await repo.read()).state;
 if(!state.npcMemory?.contacts?.['Ferry Captain Yoon'])await go(repo,'MEET_NPC',{name:'Ferry Captain Yoon'});
 for(const kind of ['CONTRACT_ACCEPT','CONTRACT_FULFILL','CONTRACT_CLAIM']){
  await issuerPresent(repo,old);await go(repo,kind,{contractId:'market-day-labor'});
 }
}

async function history(old,mode){
 const repo=new old.repository.CampaignRepository(new old.repository.MemoryStorage());
 const campaignId=`e3-compat-${old.version.includes('75')?'a75':'a76'}-${mode}`;
 let continuation=[['WAIT',{ticks:3}],['MEDITATE',{}],['WAIT',{ticks:2}]];
 if(!mode.startsWith('e2-')){
  await repo.create({campaignId});
  if(mode==='e1-transit'){
   for(const toLocation of ['Verdant Exchange','Hot Spring Pass','Spirit Beast Sanctuary'])await go(repo,'TRAVEL_LOCATION',{toLocation});
   await go(repo,'WAIT',{ticks:7});continuation.push(['TRAVEL_LOCATION',{toLocation:'Hot Spring Pass'}]);
  }
  if(['legacy-source-v1','source-v4','legacy-cost-only','e1-sword-cast'].includes(mode)){
   await go(repo,'SOURCE_ATTACH',{storyStart:'The Heavens Take Notice',traits:[],skills:['Sword Art','Qi Circulation','Meditation']});
   if(mode!=='legacy-source-v1'){
    await go(repo,'SOURCE_ASSIGN_ATTRIBUTES',{attributes});await go(repo,'SOURCE_ENABLE_PROGRESSION');
    await go(repo,...practice(old,'Qi Circulation'));await go(repo,...practice(old,'Meditation'));
    continuation.push(practice(old,'Sword Art'));
   }else continuation.push(practice(old,'Qi Circulation'));
  }
  if(['legacy-cost-only','e1-sword-cast'].includes(mode)){
   let state=(await repo.read()).state;
   while(old.training.skillProgress(state.sourceSystems.training?.['Sword Art']?.sessions??0).level<5){
    const {result}=await go(repo,...practice(old,'Sword Art'));state=result.nextState;
   }
   await go(repo,'SOURCE_LEARN_ABILITY',{name:'Sword Qi Slash'});
   if(mode==='legacy-cost-only'){
    await go(repo,'SOURCE_ACTIVATE_ABILITY',{name:'Sword Qi Slash'});
    continuation.push(['SOURCE_ACTIVATE_ABILITY',{name:'Sword Qi Slash'}]);
   }else{
    await go(repo,'SOURCE_EQUIP',{itemId:'Iron Practice Sword'});await go(repo,'COMBAT_POWER_ENABLE');
    await go(repo,'COMBAT_CAST',{name:'Sword Qi Slash',targetId:'npc_001'});
    continuation.push(['COMBAT_CAST',{name:'Sword Qi Slash',targetId:'npc_001'}]);
   }
  }
  if(mode==='plain')continuation.push(['ATTACK',{targetId:'npc_001',techniqueId:'basic_sword'}]);
 }else{
  const {getCharacterStart}=await old.module('src/source-systems/character-starts.js');
  const {characterDepartureOption}=await old.module('src/world/character-journey.js');
  const mortal=mode.includes('mortal'),preset=getCharacterStart(mortal?'Letters for a Living':'White Jade Initiate');
  const skills=mode==='e2-white-jade-created'?[]:mode==='e2-custom-starting-grants'?['Qi Circulation','Commerce','Alchemy']:[...preset.suggestedSkills];
  await repo.createCharacter({campaignId},{storyStart:preset.name,displayName:'Historical Wanderer',
   traits:[...preset.requiredTraits],skills,attributes:{...attributes},locationId:preset.locationId,areaId:preset.areaId});
  if(mode==='e2-white-jade-trained'){
   await go(repo,'MEET_NPC',{name:'Headmaster Liang'});
   for(const name of skills)await go(repo,...practice(old,name));
  }
  if(mode.includes('departed')){
   const state=(await repo.read()).state,departure=characterDepartureOption(state);
   const route=old.geography.routeWithinLocation(state.actors.pc_001.locationId,state.actors.pc_001.areaId,departure.departureArea);
   assert.ok(route);for(const toArea of route.slice(1))await go(repo,'MOVE_AREA',{toArea});
   await go(repo,'CHARACTER_DEPART');await go(repo,'WORLD_LIFE_ENABLE');
   for(let i=0;i<(mortal?2:3);i++)await shift(repo,old);
   await go(repo,'TRAVEL_LOCATION',{toLocation:'Spirit Herb Market'});
  }
  if(mode==='e2-custom-starting-grants'){
   assert.ok((await repo.read()).state.wallets.pc_001.spirit_stones>=200);
   await go(repo,...practice(old,'Alchemy'));await go(repo,...practice(old,'Commerce'));
  }
  if(skills.length)continuation.push(practice(old,skills[0]));
  if(mode==='e2-custom-starting-grants')continuation.push(practice(old,'Commerce'));
 }
 return {repo,continuation};
}

for(const old of await Promise.all([
 load(process.argv[2],'0.38.0-alpha.75'),load(process.argv[3],'0.39.0-alpha.76')])){
 for(const mode of [...modes,...(old.version.endsWith('76')?e2modes:[])]){
  const {repo:prior,continuation}=await history(old,mode),head=await prior.read();
  assert.equal((await prior.verifyReplay()).stateHash,head.stateHash);
  for(const key of newLedgers)assert.equal(head.state[key],undefined);
  const bundles=await Promise.all(['v1','v2'].map(format=>prior.exportBundle('branch-main',{format})));
  const expected=[];
  for(let step=0;step<continuation.length;step++){
   const [kind,payload]=continuation[step];expected.push(await go(prior,kind,payload,`e3-cont-${step}-${kind}`));
  }
  for(let i=0;i<bundles.length;i++){
   const current=new CampaignRepository(new MemoryStorage()),format=i===0?'v1':'v2';
   const imported=await current.importBundle(bundles[i]);
   assert.equal(imported.stateHash,head.stateHash);assert.equal(canonical(imported.state),canonical(head.state));
   assert.equal((await current.verifyReplay()).stateHash,head.stateHash);
   for(const {command,result:reference} of expected){
    const result=await current.dispatch(command);assert.ok(result.ok,`${mode}/${format}/${command.kind}: ${result.code}`);
    assert.equal(result.stateHash,reference.stateHash);assert.equal(canonical(result.events),canonical(reference.events));
    assert.equal(canonical(result.receipt),canonical(reference.receipt));
    for(const key of newLedgers)assert.equal(result.nextState[key],undefined,'Historical actions must not create E3 ledgers');
   }
   const final=await current.read();assert.equal((await current.verifyReplay()).stateHash,final.stateHash);
   assert.equal(canonical(final.state.sourceSystems?.selectedSkills??null),canonical(head.state.sourceSystems?.selectedSkills??null));
   assert.equal(canonical(final.state.characterStart??null),canonical(head.state.characterStart??null));
   const sourceInventory=head.state.sourceSystems?.inventory??null;
   assert.equal(canonical(final.state.sourceSystems?.inventory??null),canonical(sourceInventory));
   if(mode.includes('mortal')){assert.equal(final.state.actors.pc_001.qi,0);assert.equal(final.state.actors.pc_001.maxQi,0);}
   results.push({baseline:old.version,mode,format,revision:head.state.revision,stateHash:head.stateHash,
    characterCreated:!!head.state.characterStart,originDeparted:!!head.state.characterJourney,
    sourceFormat:head.state.sourceSystems?.format??null,continuationCommands:continuation.map(row=>row[0]),
    continuationHash:final.stateHash,continuationEventHeadHash:final.state.eventHeadHash,pass:true});
   console.error(`PASS ${old.version} ${mode} ${format}: exact history, ${continuation.length} continuation commands`);
  }
 }
}
assert.equal(results.length,36);
console.log(JSON.stringify({suite:'E3_HISTORICAL_UPGRADE',candidate:'working E3 source',cases:results.length,
 baselineHistories:18,baselines:['0.38.0-alpha.75','0.39.0-alpha.76'],formats:['v1','v2'],failures:0,
 alpha76CharacterCreationCases:results.filter(row=>row.characterCreated).length,
 alpha76DepartureCases:results.filter(row=>row.originDeparted).length,
 exactHistoryStateHash:true,exactContinuationStateAndEvents:true,automaticE3LedgerMigration:false,
 durationMs:performance.now()-started,results,
 limitations:['This is a two-baseline upgrade matrix, not a claim that every historical version was rerun.',
  'Histories are produced by each frozen source tree in Node.js with MemoryStorage; native storage is tested separately.']},null,2));
