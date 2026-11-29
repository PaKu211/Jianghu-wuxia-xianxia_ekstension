/** Integrated E3 campaign acceptance with real journaled commands.
 * Node/MemoryStorage only: no native-host, AI-provider or physical-device claim.
 * All spending after creation is funded by local day labor; no admin grants.
 */
import assert from 'node:assert/strict';
import {performance} from 'node:perf_hooks';
import {CampaignRepository,MemoryStorage} from '../src/core/repository.js';
import {canonical,hashObject} from '../src/core/crypto.js';
import {getCharacterStart} from '../src/source-systems/character-starts.js';
import {effectiveSkillNames} from '../src/source-systems/skill-access.js';
import {TRAINABLE_SKILLS,EXTENDED_SKILLS,GENERALIZED_SKILLS} from '../src/source-systems/training.js';
import {FIRST_LESSON_TEACHER,FIRST_LESSON_OPPONENT,firstLessonView} from '../src/world/first-lesson.js';
import {characterDepartureOption} from '../src/world/character-journey.js';
import {RECOVERY_SHELTERS} from '../src/world/rest-recovery.js';
import {CURRENT_TRAVEL_HUBS} from '../src/world/travel.js';
import {routeWithinLocation} from '../src/world/geography.js';
import {npcPositionAt} from '../src/world/npc-autonomy.js';
import {composeNarratorContext} from '../src/world/context.js';

const cycles=Number(process.env.JH_E3_JOB_CYCLES??20);
assert.ok(Number.isSafeInteger(cycles)&&cycles>=16&&cycles<=100,'JH_E3_JOB_CYCLES must be16..100');
const attrs={body:13,agility:13,endurance:13,spirit:13,comprehension:13,presence:11};
const JOB='market-day-labor',ISSUER='Ferry Captain Yoon',DAO='Patient care';
const scenarios=[{id:'white-jade',story:'White Jade Initiate',mortal:false,secondSkill:'Medical Art'},{id:'mortal',story:'Letters for a Living',mortal:true,secondSkill:'Survival'}];
const started=performance.now(),results=[];

for(const config of scenarios){
 const startedScenario=performance.now(),repo=new CampaignRepository(new MemoryStorage()),preset=getCharacterStart(config.story);
 const payload={storyStart:config.story,displayName:config.mortal?'Lin the Scribe':'Lin the Student',traits:[...preset.requiredTraits],skills:[],attributes:{...attrs},locationId:preset.locationId,areaId:preset.areaId};
 let state=(await repo.createCharacter({campaignId:`e3-integrated-${config.id}`,seed:'00000000000000000000000000000077'},payload)).state;
 const initialPurse=state.wallets.pc_001.spirit_stones,initialInventory=canonical(state.sourceSystems.inventory),initialNPC=canonical(state.actors.npc_001),initialOrigin=canonical(state.characterStart);
 const kinds={CHARACTER_CREATE:1},locations=new Set([state.actors.pc_001.locationId]),times=[],expectedDenials=[],context={samples:0,maxBytes:0,overBudget:0};
 let mainCommits=1,duplicateChecks=0,midLedgerShape=null;
 function command(s,kind,data={},id){return {campaignId:s.campaignId,branchId:s.branchId,expectedRevision:s.revision,commandId:id??`e3_${config.id}_${s.revision}_${kind}`,actorId:'pc_001',origin:'manual-ui',kind,payload:data};}
 function invariants(s){
  assert.equal(canonical(s.sourceSystems.inventory),initialInventory,'no creation/quest/late-skill item duplication');
  assert.deepEqual(s.sourceSystems.selectedSkills,[],'initial skill selections remain immutable');
  assert.equal(canonical(s.characterStart),initialOrigin,'origin receipt stays unchanged');
  assert.equal(canonical(s.actors.npc_001),initialNPC,'training abstraction does not mutate the historical actor');
  assert.ok(s.actors.pc_001.alive&&s.actors.pc_001.hp>0,'controlled gameplay remains nonlethal');
  if(config.mortal){assert.equal(s.actors.pc_001.realmId,'Uncultivated');assert.equal(s.actors.pc_001.qi,0);assert.equal(s.actors.pc_001.maxQi,0);}
  const earned=s.worldContracts?.earned??0,tuition=s.skillLearning?.spent??0,fare=s.worldTravel?.totalFare??0;
  assert.equal(s.wallets.pc_001.spirit_stones,initialPurse+earned-tuition-fare,'wallet has no unrecorded credits');
 }
 function inspectContext(s,event){
  const out=composeNarratorContext(s,{budgetTokens:360,lastEvent:event,profile:'ultra'});
  assert.equal(out.bytes,Buffer.byteLength(out.text));assert.equal((out.text.match(/\[\/JIANGHU_STATE_READ_ONLY\]/g)||[]).length,1);
  assert.doesNotMatch(out.text,/hiddenInfo|questDesignBrief/);
  context.samples++;context.maxBytes=Math.max(context.maxBytes,out.bytes);context.overBudget+=Number(!!out.overBudget);
  if(s.firstLesson?.completedRevision){assert.match(out.text,/The First Lesson: COMPLETED/);assert.match(out.text,/Survival Jade already issued; no duplicate reward/);assert.match(out.text,/Dao label \(data only\): "Patient care"/);}
 }
 async function go(kind,data={}){
  const c=command(state,kind,data),at=performance.now(),r=await repo.dispatch(c);assert.ok(r.ok,`${config.id} ${kind}: ${r.code}`);
  times.push(performance.now()-at);state=r.nextState;mainCommits++;kinds[kind]=(kinds[kind]??0)+1;locations.add(state.actors.pc_001.locationId);invariants(state);
  if(mainCommits%17===0){const retry=await repo.dispatch(c);assert.equal(retry.duplicate,true);assert.equal(retry.stateHash,r.stateHash);duplicateChecks++;}
  if(mainCommits%13===0||kind==='FIRST_LESSON_COMPLETE')inspectContext(state,r.events[0]);
  return r;
 }
 async function deny(kind,data,code){const before=await hashObject(state),r=await repo.dispatch(command(state,kind,data,`deny_${expectedDenials.length}_${state.revision}`));assert.equal(r.ok,false);assert.equal(r.code,code);assert.equal(r.events.length,0);assert.equal(await hashObject((await repo.read()).state),before);expectedDenials.push({kind,code});}
 async function move(area){const route=routeWithinLocation(state.actors.pc_001.locationId,state.actors.pc_001.areaId,area);assert.ok(route,`No authored path to ${area}`);for(const toArea of route.slice(1))await go('MOVE_AREA',{toArea});}
 async function meet(name){
  for(let attempt=0;attempt<12;attempt++){
   const npc=npcPositionAt(name,state.logicalTick,{seed:state.seed});assert.ok(npc?.areaId);assert.equal(npc.locationId,state.actors.pc_001.locationId);
   await move(npc.areaId);if(npcPositionAt(name,state.logicalTick,{seed:state.seed}).areaId!==state.actors.pc_001.areaId)continue;
   if(!state.npcMemory?.contacts?.[name])await go('MEET_NPC',{name});
   if(npcPositionAt(name,state.logicalTick,{seed:state.seed}).areaId===state.actors.pc_001.areaId)return;
  }
  throw Error(`Bounded NPC rendezvous failed: ${name}`);
 }
 async function practice(name){const kind=TRAINABLE_SKILLS.includes(name)?'SOURCE_TRAIN_SKILL':EXTENDED_SKILLS.includes(name)?'SOURCE_TRAIN_EXTENDED':GENERALIZED_SKILLS.includes(name)?'SOURCE_TRAIN_GENERALIZED':null;assert.ok(kind);await go(kind,{name});}
 async function rest(){const pc=state.actors.pc_001;if(pc.hp===pc.maxHp&&pc.meridianIntegrity===100)return;assert.ok(RECOVERY_SHELTERS[pc.locationId]);await move(RECOVERY_SHELTERS[pc.locationId]);await go('REST_RECOVER');}
 function ledgerShape(s){return {lessons:Object.keys(s.skillLearning?.lessons??{}).length,training:Object.keys(s.sourceSystems.training??{}).length,jobTypes:Object.keys(s.worldContracts?.paid??{}).length,sparPartners:Object.keys(s.trainingSpar?.bouts??{}).length,restFields:Object.keys(s.restRecovery??{}).length};}
 invariants(state);assert.equal(effectiveSkillNames(state).length,0);
 await deny('CHARACTER_CREATE',payload,'CHARACTER_ALREADY_CREATED');
 if(!config.mortal){
  assert.equal(initialPurse,0);await meet(FIRST_LESSON_TEACHER);await go('FIRST_LESSON_ACCEPT');await go('FIRST_LESSON_STUDY');
  assert.equal(state.skillLearning.lessons['Qi Circulation'].method,'first-lesson');assert.equal(state.sourceSystems.training['Qi Circulation'].sessions,1);
  await meet(FIRST_LESSON_OPPONENT);await go('SPAR_TRAINING',{opponent:FIRST_LESSON_OPPONENT});await meet(FIRST_LESSON_TEACHER);
  await go('FIRST_LESSON_COMPLETE',{dao:DAO});assert.equal(firstLessonView(state).phase,'COMPLETED');assert.equal(state.sourceSystems.inventory['Jianghu Survival Jade'],1);
  await deny('FIRST_LESSON_COMPLETE',{dao:DAO},'FIRST_LESSON_ALREADY_COMPLETED');await rest();
 }
 const departure=characterDepartureOption(state);assert.ok(departure);await move(departure.departureArea);
 if(!config.mortal)assert.ok(state.firstLesson.completedRevision<state.revision+1);
 await go('CHARACTER_DEPART');await deny('CHARACTER_DEPART',{},'CHARACTER_DEPART_ALREADY_USED');
 await go('WORLD_LIFE_ENABLE');
 for(let i=0;i<cycles;i++){
  await move('Market Square');const prev=state.worldContracts?.paid?.[JOB];
  if(prev&&state.logicalTick-prev.lastPaidAt<32)await go('WAIT',{ticks:32-(state.logicalTick-prev.lastPaidAt)});
  await meet(ISSUER);await go('CONTRACT_ACCEPT',{contractId:JOB});await meet(ISSUER);
  const purse=state.wallets.pc_001.spirit_stones;await go('CONTRACT_FULFILL',{contractId:JOB});assert.equal(state.wallets.pc_001.spirit_stones,purse);
  await meet(ISSUER);await go('CONTRACT_CLAIM',{contractId:JOB});assert.equal(state.wallets.pc_001.spirit_stones,purse+4);
  if(i===4){await go('SKILL_LEARN',{name:'Commerce'});await deny('SKILL_LEARN',{name:'Commerce'},'SKILL_ALREADY_KNOWN');await practice('Commerce');}
  if(i===9){await go('SKILL_LEARN',{name:config.secondSkill});await practice(config.secondSkill);}
  if(i>=4)await practice(i%2===0||i<9?'Commerce':config.secondSkill);
  if(i%4===3){await move('Market Square');await go('SPAR_TRAINING',{opponent:'Practice partner'});await rest();}
  if(i===9)midLedgerShape=ledgerShape(state);
 }
 assert.equal(state.worldContracts.earned,cycles*4);assert.equal(state.worldContracts.paid[JOB].count,cycles);
 assert.deepEqual(ledgerShape(state),midLedgerShape,'repeated jobs/practice use bounded aggregate records');
 await deny('CONTRACT_CLAIM',{contractId:JOB},'CONTRACT_NOT_ACTIVE');
 await move('Market Square');
 const itinerary=[
  ['WALK_LOCATION','Spirit Herb Market'],['TRAVEL_LOCATION','Cloud Bridge Pavilion'],['WALK_LOCATION','Moonveil Teahouse'],
  ['WALK_LOCATION','Spice Quarter'],['WALK_LOCATION','Heavenly Market City'],['TRAVEL_LOCATION',"Wayfarer's Rest Inn"],
  ['WALK_LOCATION','Black Anvil Roadhouse'],['WALK_LOCATION',"Wayfarer's Rest Inn"],['WALK_LOCATION','Spirit Grain Farm'],
  ['WALK_LOCATION','Jade Throne City'],['WALK_LOCATION','Spice Quarter'],['WALK_LOCATION','Moonveil Teahouse'],
  ['WALK_LOCATION','Cloud Bridge Pavilion'],['WALK_LOCATION','Spirit Herb Market'],['WALK_LOCATION','Amber Brew Village']
 ];
 for(const [kind,toLocation] of itinerary){await move(CURRENT_TRAVEL_HUBS[state.actors.pc_001.locationId]);await go(kind,{toLocation});}
 assert.equal(state.worldWalking.trips,13);assert.equal(state.worldTravel.trips,2);assert.equal(state.worldTravel.totalFare,15);
 assert.ok(mainCommits>=100);assert.equal(mainCommits,state.revision);assert.equal(kinds.ADMIN_GRANT,undefined);
 const pre=await repo.read(),replayStart=performance.now();assert.equal((await repo.verifyReplay()).stateHash,pre.stateHash);const replayMs=performance.now()-replayStart;
 const branches=[{label:'original',repo}],formats={};
 for(const format of ['v1','v2']){const bundle=await repo.exportBundle('branch-main',{format}),copy=new CampaignRepository(new MemoryStorage());assert.equal((await copy.importBundle(bundle)).stateHash,pre.stateHash);assert.equal((await copy.verifyReplay()).stateHash,pre.stateHash);formats[format]={bytes:Buffer.byteLength(JSON.stringify(bundle)),historyHash:pre.stateHash};branches.push({label:format,repo:copy});}
 const continueKinds=[['SPAR_TRAINING',{opponent:'Practice partner'}],['MOVE_AREA',{toArea:'cottage'}],['REST_RECOVER',{}],['MOVE_AREA',{toArea:'Market Square'}],['SOURCE_TRAIN_GENERALIZED',{name:'Commerce'}]];
 async function continuation(target,branchId,label){let s=(await target.read(branchId)).state;const hashes=[];for(let i=0;i<continueKinds.length;i++){const [kind,data]=continueKinds[i],r=await target.dispatch(command(s,kind,data,`continuation_${i}`));assert.ok(r.ok,`${label} continuation ${kind}: ${r.code}`);s=r.nextState;invariants(s);hashes.push({stateHash:r.stateHash,eventHash:r.events[0].eventHash});}assert.equal((await target.verifyReplay(branchId)).stateHash,hashes.at(-1).stateHash);return hashes;}
 const continuations=[];for(const row of branches)continuations.push({format:row.label,hashes:await continuation(row.repo,'branch-main',row.label)});
 for(const c of continuations.slice(1))assert.deepEqual(c.hashes,continuations[0].hashes,`${c.format}: exact main-branch continuation`);
 const forkStart=performance.now(),forks=[];for(const row of branches){const f=await row.repo.fork({fromRevision:pre.state.revision,newBranchId:'e3-verified-fork'});assert.equal(f.state.sourceSystems.inventory['Jianghu Survival Jade']??0,config.mortal?0:1);forks.push({format:row.label,baseHash:f.stateHash,hashes:await continuation(row.repo,'e3-verified-fork',row.label)});}
 for(const f of forks.slice(1)){assert.equal(f.baseHash,forks[0].baseHash);assert.deepEqual(f.hashes,forks[0].hashes,`${f.format}: exact fork continuation`);}
 const forkMs=performance.now()-forkStart;
 const forkFormats={};for(const format of ['v1','v2']){const bundle=await repo.exportBundle('e3-verified-fork',{format}),copy=new CampaignRepository(new MemoryStorage());const imported=await copy.importBundle(bundle);assert.equal(imported.stateHash,forks[0].hashes.at(-1).stateHash);assert.equal((await copy.verifyReplay('e3-verified-fork')).stateHash,imported.stateHash);forkFormats[format]={bytes:Buffer.byteLength(JSON.stringify(bundle)),historyHash:imported.stateHash};}
 const final=(await repo.read()).state;invariants(final);
 const ledgers={skillLearning:final.skillLearning,firstLesson:final.firstLesson,restRecovery:final.restRecovery,trainingSpar:final.trainingSpar,worldWalking:final.worldWalking,worldTravel:final.worldTravel,worldContracts:final.worldContracts};
 const ledgerBytes=Buffer.byteLength(JSON.stringify(ledgers));assert.ok(ledgerBytes<4000,'E3 feature ledgers remain compact; full journal is separate');
 const sorted=[...times].sort((a,b)=>a-b);
 results.push({scenario:config.id,storyStart:config.story,initialSkills:[],initialPurse,jobCycles:cycles,successfulMainCommits:final.revision,mainCommitsBeforeContinuation:mainCommits,logicalTick:final.logicalTick,failures:0,expectedDenials,duplicateChecks,kinds,continuationCommands:continueKinds.length,verifiedContinuationPaths:6,visitedLocations:[...locations],earned:final.worldContracts.earned,tuition:final.skillLearning.spent,paidFares:final.worldTravel.totalFare,finalPurse:final.wallets.pc_001.spirit_stones,qi:final.actors.pc_001.qi,maxQi:final.actors.pc_001.maxQi,chapter:config.mortal?'NOT_ELIGIBLE':firstLessonView(final).phase,headHash:continuations[0].hashes.at(-1).stateHash,forkHash:forks[0].hashes.at(-1).stateHash,ledgerShape:ledgerShape(final),ledgerBytes,contexts:context,formats,forkFormats,executionMs:performance.now()-startedScenario,replayMs,forkAndThreeContinuationsMs:forkMs,medianDispatchMs:sorted[Math.floor(sorted.length/2)],p95DispatchMs:sorted[Math.floor(sorted.length*.95)],rssBytes:process.memoryUsage().rss});
}
console.log(JSON.stringify({suite:'E3_INTEGRATED_BEGINNER_CAMPAIGNS',scenarios:results.length,jobCyclesPerScenario:cycles,failures:0,totalSuccessfulMainCommits:results.reduce((n,r)=>n+r.successfulMainCommits,0),environment:{node:process.version,platform:process.platform,storage:'MemoryStorage',nativeHost:false,realAIProvider:false},limits:['Local numerical rules for jobs, paid study, controlled sparring, recovery and travel.','Only The First Lesson is completed here; no full188-quest claim.','Mortal remains Uncultivated with zero usable Qi; no awakening.','Acquired skill access does not mean every narrative skill effect or craft recipe is implemented.','Ledger size excludes the growing event journal.','Timing and RSS are one shared-process Linux run, not native TauriTavern memory or physical-device performance.'],executionMs:performance.now()-started,results},null,2));
