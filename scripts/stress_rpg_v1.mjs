/** Actual, funded campaigns with the playable RPG modules enabled; higher cultivation has its own full-chain gate.
 * No ADMIN_GRANT, edited actor stats, free items, fabricated XP or chosen rolls.
 * MemoryStorage + Node evidence; this is not native/physical-device certification.
 */
import assert from 'node:assert/strict';
import {performance} from 'node:perf_hooks';
import {CampaignRepository,MemoryStorage} from '../src/core/repository.js';
import {hashObject,canonical} from '../src/core/crypto.js';
import {getCharacterStart} from '../src/source-systems/character-starts.js';
import {sourceCharacterProgress,sourceAbilityProfile} from '../src/source-systems/canonical-source.js';
import {skillProgress} from '../src/source-systems/training.js';
import {CURRICULUM_SKILLS} from '../src/source-systems/skill-curriculum.js';
import {EXPLORATION_LOCATIONS,planExpedition} from '../src/world/exploration.js';
import {npcPositionAt} from '../src/world/npc-autonomy.js';
import {routeWithinLocation} from '../src/world/geography.js';
import {composeNarratorContext} from '../src/world/context.js';

const minimum=Number(process.env.JH_RPG_COMMITS??1000);
assert.ok(Number.isSafeInteger(minimum)&&minimum>=400&&minimum<=10000);
const attributes={body:13,agility:13,endurance:13,spirit:13,comprehension:13,presence:11};
const started=performance.now(),results=[];
for(const story of ['White Jade Initiate','Turned Away at the Gate']){
 const scenarioStart=performance.now(),p=getCharacterStart(story),repo=new CampaignRepository(new MemoryStorage());
 let state=(await repo.createCharacter({campaignId:story==='White Jade Initiate'?'rpg-jade':'rpg-mortal',seed:'87878787878787878787878787878787'},
  {storyStart:story,displayName:'Lin of the Patient Road',traits:[...p.requiredTraits],skills:['Qi Circulation','Meditation','Body Tempering'],attributes,locationId:p.locationId,areaId:p.areaId})).state;
 const origin=canonical(state.characterStart),initialSourceInventory=canonical(state.sourceSystems.inventory),initialStones=state.wallets.pc_001.spirit_stones;
 const times=[],kinds={CHARACTER_CREATE:1},denials=[],contexts=[];let duplicateChecks=0,shopSpent=0,tuition=0;
 function cmd(s,kind,payload={},id){return {campaignId:s.campaignId,branchId:s.branchId,actorId:'pc_001',origin:'manual-ui',expectedRevision:s.revision,commandId:id??`rpg_${s.revision}_${kind}`,kind,payload};}
 function invariants(){
  assert.equal(canonical(state.characterStart),origin);assert.equal(canonical(state.sourceSystems.inventory),initialSourceInventory);
  assert.deepEqual(state.sourceSystems.selectedSkills,['Qi Circulation','Meditation','Body Tempering']);
  assert.ok(state.actors.pc_001.alive&&state.actors.pc_001.hp>0);
  const expected=initialStones+(state.worldContracts?.earned??0)-shopSpent-tuition-(state.rpgProgression?.awakeningPreparation?20:0)-(state.resourceRecovery?.stonesConsumed??0);
  assert.equal(state.wallets.pc_001.spirit_stones,expected,'Every stone has a recorded source and sink');
  assert.equal(state.rpgProgression?.lastSettledRevision??state.revision,state.revision);
  assert.equal(state.rpgProgression?.lastSettledTick??state.logicalTick,state.logicalTick);
 }
 async function go(kind,payload={},extra={}){
  const c={...cmd(state,kind,payload),...extra},at=performance.now(),r=await repo.dispatch(c);assert.ok(r.ok,`${story}: ${kind}: ${r.code}`);
  times.push(performance.now()-at);state=r.nextState;kinds[kind]=(kinds[kind]??0)+1;
  if(kind==='PURCHASE')shopSpent+=100*payload.quantity;
  if(kind==='CURRICULUM_STUDY'||kind==='SKILL_LEARN')tuition+=20;
  invariants();
  if(state.revision%97===0){const repeated=await repo.dispatch(c);assert.equal(repeated.duplicate,true);assert.equal(repeated.stateHash,r.stateHash);duplicateChecks++;}
  if(state.revision%101===0){const out=composeNarratorContext(state,{profile:'ultra',budgetTokens:360,lastEvent:r.events[0]});assert.doesNotMatch(out.text,/hiddenInfo|questDesignBrief/);contexts.push({bytes:out.bytes,overBudget:!!out.overBudget});}
  return r;
 }
 async function reject(kind,payload,expected){const before=await hashObject(state),r=await repo.dispatch(cmd(state,kind,payload,`rejected_${denials.length}_${state.revision}`));assert.equal(r.ok,false);assert.equal(r.code,expected);assert.equal(await hashObject((await repo.read()).state),before);denials.push({kind,code:r.code});}
 async function move(area){const pc=state.actors.pc_001,path=routeWithinLocation(pc.locationId,pc.areaId,area);assert.ok(path,`${pc.locationId} / ${pc.areaId} to ${area}`);for(const toArea of path.slice(1))await go('MOVE_AREA',{toArea});}
 async function meet(name){for(let i=0;i<16;i++){const pos=npcPositionAt(name,state.logicalTick,{seed:state.seed});assert.equal(pos.locationId,state.actors.pc_001.locationId);await move(pos.areaId);if(npcPositionAt(name,state.logicalTick,{seed:state.seed}).areaId!==state.actors.pc_001.areaId)continue;if(!state.npcMemory?.contacts[name])await go('MEET_NPC',{name});return;}throw Error(`Meeting route failed ${name}`);}
 async function journey(to){const route=planExpedition(state.actors.pc_001.locationId,to);assert.ok(route,`Expedition to ${to}`);for(const destination of route.path.slice(1)){await move(EXPLORATION_LOCATIONS[state.actors.pc_001.locationId].entryArea);await go('EXPEDITION_TRAVEL',{toLocation:destination});}}
 async function earn(target){
  assert.equal(state.actors.pc_001.locationId,'Amber Brew Village');
  while(state.wallets.pc_001.spirit_stones<target){
   const last=state.worldContracts?.paid['market-day-labor']?.lastPaidAt;
   if(last!==undefined&&state.logicalTick-last<32)await go('WAIT',{ticks:32-(state.logicalTick-last)});
   for(const kind of ['CONTRACT_ACCEPT','CONTRACT_FULFILL','CONTRACT_CLAIM']){await meet('Ferry Captain Yoon');await go(kind,{contractId:'market-day-labor'});}
  }
 }
 async function restore(){await move('cottage');while(state.actors.pc_001.hp<state.actors.pc_001.maxHp||state.actors.pc_001.meridianIntegrity<100)await go('REST_RECOVER');}
 async function practice(name){const kind=name==='Body Tempering'?'SOURCE_TRAIN_EXTENDED':'SOURCE_TRAIN_SKILL';await go(kind,{name});}
 for(const kind of ['RPG_ENABLE','CURRICULUM_ENABLE','ABILITY_EFFECTS_ENABLE','JOURNEY_QUESTS_ENABLE','EXPEDITION_ENABLE'])await go(kind);
 await reject('RPG_ENABLE',{},'RPG_ALREADY_ENABLED');await reject('CURRICULUM_STUDY',{name:'Luck'},'LUCK_IS_INNATE');
 if(story==='White Jade Initiate'){
  await go('JOURNEY_QUEST_ACCEPT',{questId:'academy-first-lesson'});await meet('Headmaster Liang');await go('FIRST_LESSON_ACCEPT');await go('FIRST_LESSON_STUDY');
  await meet('Disciple Yeon-Ah');await go('SPAR_TRAINING',{opponent:'Disciple Yeon-Ah'});await meet('Headmaster Liang');await go('FIRST_LESSON_COMPLETE',{dao:'Patient effort'});
  await go('JOURNEY_QUEST_CLAIM',{questId:'academy-first-lesson'});
 }
 await journey('Amber Brew Village');await go('WORLD_LIFE_ENABLE');
 await earn(story==='White Jade Initiate'?140:160);
 const extra=CURRICULUM_SKILLS.find(n=>n==='Soul Cultivation');assert.ok(extra);await go('CURRICULUM_STUDY',{name:extra});
 if(story!=='White Jade Initiate'){
  await reject('CURRICULUM_TRAIN',{name:extra},'CURRICULUM_QI_REQUIRED');
  for(let i=0;i<3;i++){await practice('Qi Circulation');await practice('Meditation');}
  await journey('White Jade Academy');await move('Lecture Hall');await meet('Headmaster Liang');await go('RPG_AWAKEN_PREPARE');await go('RPG_AWAKEN');
  assert.equal(state.actors.pc_001.realmId,'Qi Condensation');assert.ok(state.sourceSystems.selectedTraits.includes('Broken Spirit Root'));
  await reject('RPG_AWAKEN',{},'RPG_AWAKENING_MORTAL_REQUIRED');await journey('Amber Brew Village');
 }
 await go('CURRICULUM_TRAIN',{name:extra});await go('JOURNEY_QUEST_ACCEPT',{questId:'foundation-breakthrough'});
 while(skillProgress(state.sourceSystems.training['Qi Circulation']?.sessions??0).level<5)await practice('Qi Circulation');
 await go('SOURCE_LEARN_ABILITY',{name:'Defensive Qi Circulation'});await go('COMBAT_POWER_ENABLE');
 await restore();await move('Market Square');await go('ABILITY_EXECUTE',{name:'Defensive Qi Circulation'});
 await go('RESOURCE_RECOVERY_ENABLE');await go('RESOURCE_CONSUME_STONE');
 assert.equal(state.resourceRecovery.stonesConsumed,1);
 const stoneRecoveryProbe={qiAfterFirstStone:state.actors.pc_001.qi,maxQi:state.actors.pc_001.maxQi,meditationRefillCommits:0};
 // A mortal awakened with a partly filled pool can still need more than one
 // stone. Establish a full pool through actual recovery before testing the
 // no-effect rejection; do not assume the first stone necessarily filled it.
 while(state.actors.pc_001.qi<state.actors.pc_001.maxQi){await go('MEDITATE');stoneRecoveryProbe.meditationRefillCommits++;}
 await reject('RESOURCE_CONSUME_STONE',{},'RESOURCE_RECOVERY_NO_EFFECT');
 await go('ATTACK',{targetId:'pc_001',techniqueId:'basic_sword'},{actorId:'npc_001',origin:'system-admin'});
 await go('WAIT',{ticks:3});
 if(state.actors.pc_001.hp<state.actors.pc_001.maxHp){await move('cottage');await go('RESOURCE_FULL_REST');}
 await restore();
 for(let attempt=0;state.actors.pc_001.realmId==='Qi Condensation';attempt++){
  assert.ok(attempt<10,'Unexpected repeated breakthrough failures');await earn(100);await go('PURCHASE',{itemId:'spirit_pill',quantity:1});await restore();
  while(state.actors.pc_001.qi<80||state.actors.pc_001.cultivationProgress<100)await go('MEDITATE');
  await go('BREAKTHROUGH');
 }
 await go('JOURNEY_QUEST_CLAIM',{questId:'foundation-breakthrough'});assert.equal(state.actors.pc_001.hp,state.actors.pc_001.maxHp);
 const skills=['Qi Circulation','Meditation','Body Tempering'];let drill=0;
 while(state.revision<minimum||sourceCharacterProgress(state).level<10){await practice(skills[drill++%skills.length]);}
 await go('RPG_SELECT_TRAIT',{name:'Unshaken Will'});await reject('RPG_SELECT_TRAIT',{name:'Unshaken Will'},'RPG_TRAIT_ALREADY_OWNED');
 await journey('Stillwind Seclusion Cave');await move('meditation-chamber');await go('SECLUSION_ENTER');
 for(let i=0;i<3;i++)await go('SECLUSION_ADVANCE');assert.equal(state.rpgProgression.meditationDepth,4);
 await go('WAIT',{ticks:40});assert.equal(state.rpgProgression.meditationDepth,0);assert.equal(state.rpgProgression.lastSeclusion.result,'deviation');
 await go('SECLUSION_ENTER');await go('SECLUSION_ADVANCE');await go('SECLUSION_EMERGE');
 await journey('White Jade Academy');await journey('Amber Brew Village');await restore();
 assert.equal(kinds.ADMIN_GRANT,undefined);
 const before=await repo.read(),replayStart=performance.now();assert.equal((await repo.verifyReplay()).stateHash,before.stateHash);const replayMs=performance.now()-replayStart,formats={};
 const branches=[{label:'original',repo}];
 for(const format of ['v1','v2']){const bundle=await repo.exportBundle('branch-main',{format}),copy=new CampaignRepository(new MemoryStorage());assert.equal((await copy.importBundle(bundle)).stateHash,before.stateHash);assert.equal((await copy.verifyReplay()).stateHash,before.stateHash);formats[format]={bytes:Buffer.byteLength(JSON.stringify(bundle)),stateHash:before.stateHash};branches.push({label:format,repo:copy});}
 const next=[];for(const row of branches){const r=await row.repo.dispatch(cmd(before.state,'MEDITATE',{},'same_continuation'));assert.ok(r.ok,r.code);next.push(r.stateHash);}
 assert.equal(new Set(next).size,1);
 const forks=[];for(const row of branches){const f=await row.repo.fork({fromRevision:before.state.revision,newBranchId:'rpg-verified-fork'});const r=await row.repo.dispatch(cmd(f.state,'WAIT',{ticks:1},'same_fork_continuation'));assert.ok(r.ok,r.code);assert.equal((await row.repo.verifyReplay('rpg-verified-fork')).stateHash,r.stateHash);forks.push(r.stateHash);}
 assert.equal(new Set(forks).size,1);
 const ledgerBytes=Buffer.byteLength(JSON.stringify({rpg:state.rpgProgression,curriculum:state.skillCurriculum,abilities:state.abilityEffects,quests:state.journeyQuests,exploration:state.exploration,recovery:state.resourceRecovery}));assert.ok(ledgerBytes<12000);
 const sorted=[...times].sort((a,b)=>a-b);
 results.push({story,commits:state.revision,logicalTick:state.logicalTick,level:sourceCharacterProgress(state).level,realm:state.actors.pc_001.realmId,traitPicks:Object.keys(state.rpgProgression.earnedTraits),earnedStones:state.worldContracts.earned,remainingStones:state.wallets.pc_001.spirit_stones,sourceGrantsUnchanged:true,stoneRecoveryProbe,sourceProfileResources:sourceAbilityProfile(state).resources,denials,duplicateChecks,kinds,ledgerBytes,formats,exactContinuation:next[0],exactForkContinuation:forks[0],contextSamples:contexts.length,contextMaxBytes:Math.max(0,...contexts.map(c=>c.bytes)),contextOverBudget:contexts.filter(c=>c.overBudget).length,replayMs,medianDispatchMs:sorted[Math.floor(sorted.length/2)],p95DispatchMs:sorted[Math.floor(sorted.length*.95)],elapsedMs:performance.now()-scenarioStart});
 console.error(JSON.stringify({progress:story,commits:state.revision,status:'PASS'}));
}
console.log(JSON.stringify({suite:'RPG_V1_FUNDED_CAMPAIGNS',environment:{node:process.version,platform:process.platform,storage:'MemoryStorage',nativeHost:false,physicalDevice:false},failures:0,totalCommits:results.reduce((n,r)=>n+r.commits,0),elapsedMs:performance.now()-started,results},null,2));
