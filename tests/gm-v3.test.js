import test from 'node:test';
import assert from 'node:assert/strict';
import {CampaignRepository,MemoryStorage} from '../src/core/repository.js';
import {replay} from '../src/core/kernel.js';
import {canonical,clone,hashObject} from '../src/core/crypto.js';
import {parseGMJSON,parseExplicitPlayerAction,gmModelPrompt,requestGMProposal,stageGMProposal,approveGMProposal,buildNarratorHandoff} from '../src/ai/gm-orchestrator.js';
import {GM_V2_FIELDS} from '../src/ai/reviewed-actions.js';
import {GM_V3_FIELDS} from '../src/ai/reviewed-actions-v3.js';
import {RPG_TRAIT_POOL} from '../src/source-systems/rpg-progression.js';
import {getCharacterStart} from '../src/source-systems/character-starts.js';
import {effectiveSkillNames} from '../src/source-systems/skill-access.js';
import {firstLessonView} from '../src/world/first-lesson.js';
import {journeyQuestView} from '../src/world/journey-quests.js';
import {routeWithinLocation} from '../src/world/geography.js';
import {npcPositionAt} from '../src/world/npc-autonomy.js';
import {worldExplorationOptions,WORLD_EXPEDITION_LOCATIONS} from '../src/world/world-exploration.js';
import {readyRepository,dispatch} from './fixtures/ability-v1.mjs';

const json=(kind,payload={},version=3)=>JSON.stringify({version,action:{kind,payload}});
const proposal=(kind,payload={})=>parseGMJSON(json(kind,payload));
const stateOf=async repo=>(await repo.read()).state;
const attrs={body:13,agility:13,endurance:13,spirit:13,comprehension:13,presence:11};
async function createdRepository(story='White Jade Initiate'){
 const repo=new CampaignRepository(new MemoryStorage());await repo.create({campaignId:'gm-v3-'+story.toLowerCase().replaceAll(' ','-')});
 const p=getCharacterStart(story);await dispatch(repo,'CHARACTER_CREATE',{storyStart:p.name,displayName:'Reviewed journey',traits:[...p.requiredTraits,...p.suggestedTraits],skills:[],attributes:attrs,locationId:p.locationId,areaId:p.areaId});
 return repo;
}
async function reviewed(repo,kind,payload={}){
 const before=await stateOf(repo),stage=await stageGMProposal(before,proposal(kind,payload));
 assert.equal(stage.ok,true,`${kind}: ${stage.code}`);assert.equal(stage.command.gmSchema,3);
 assert.equal(canonical(await stateOf(repo)),canonical(before));
 const done=await approveGMProposal(repo,stage);assert.equal(done.stateHash,stage.review.expectedNextHash);
 assert.deepEqual(await replay(before,done.events),done.nextState);return done;
}
async function moveTo(repo,toArea){
 const s=await stateOf(repo),p=s.actors.pc_001,path=routeWithinLocation(p.locationId,p.areaId,toArea);assert.ok(path);
 for(const toArea of path.slice(1))await dispatch(repo,'MOVE_AREA',{toArea});
}
async function meet(repo,name){
 for(let i=0;i<8;i++){
  let s=await stateOf(repo);const n=npcPositionAt(name,s.logicalTick,{seed:s.seed});assert.equal(n.locationId,s.actors.pc_001.locationId);await moveTo(repo,n.areaId);
  s=await stateOf(repo);if(npcPositionAt(name,s.logicalTick,{seed:s.seed}).areaId!==s.actors.pc_001.areaId)continue;
  if(!s.npcMemory?.contacts?.[name])await dispatch(repo,'MEET_NPC',{name});
  s=await stateOf(repo);if(npcPositionAt(name,s.logicalTick,{seed:s.seed}).areaId===s.actors.pc_001.areaId)return;
 }
 throw Error('GM V3 NPC meeting fixture did not converge');
}

test('GMV3-01 separate exact allowlist, typed targets and no enable or free-write proposal',()=>{
 assert.equal(Object.keys(GM_V2_FIELDS).length,29);assert.equal(Object.keys(GM_V3_FIELDS).length,62);
 const valid={SKILL_LEARN:{name:'Qi Circulation'},REST_RECOVER:{},SPAR_TRAINING:{opponent:'Disciple Yeon-Ah'},WALK_LOCATION:{toLocation:'Amber Brew Village'},FIRST_LESSON_ACCEPT:{},FIRST_LESSON_STUDY:{},FIRST_LESSON_COMPLETE:{dao:'Patient resolve'},CURRICULUM_STUDY:{name:'Secluded Meditation'},CURRICULUM_TRAIN:{name:'Secluded Meditation'},RPG_SELECT_TRAIT:{name:RPG_TRAIT_POOL[0]},RPG_AWAKEN_PREPARE:{},RPG_AWAKEN:{},SECLUSION_ENTER:{},SECLUSION_ADVANCE:{},SECLUSION_HOLD:{},SECLUSION_EMERGE:{},JOURNEY_QUEST_ACCEPT:{questId:'academy-first-lesson'},JOURNEY_QUEST_CLAIM:{questId:'academy-first-lesson'},EXPEDITION_TRAVEL:{toLocation:'White Jade Academy'},EXPEDITION_SURVEY:{},ABILITY_EXECUTE:{name:'Defensive Qi Circulation'}};
 Object.assign(valid,{NPC_ARC_CREATE:{firstThreadId:'goal:encnpc_c_ally:10',secondThreadId:'grievance:encnpc_c_ally:11'},NPC_ARC_ATTACH:{arcId:'arc:20',threadId:'goal:encnpc_c_ally:10'},NPC_ARC_ABANDON:{arcId:'arc:20'},NPC_STORY_FOLLOW:{threadId:'goal:encnpc_c_ally:10'},NPC_STORY_ABANDON:{threadId:'goal:encnpc_c_ally:10'},NPC_GOAL_SET:{npcId:'encnpc_c_ally',mode:'balanced',target:15},NPC_ACTIVITY_START:{npcId:'encnpc_c_ally'},NPC_ACTIVITY_PAUSE:{npcId:'encnpc_c_ally'},NPC_ACTIVITY_TRADE:{npcId:'encnpc_c_ally',direction:'buy_herb',itemId:'Spirit Herb Bundle',quantity:1},NPC_RESOURCE_GIVE:{npcId:'encnpc_c_ally',itemId:'Qi Recovery Pill',quantity:1},NPC_RESOURCE_RETURN:{npcId:'encnpc_c_ally',itemId:'Qi Recovery Pill',quantity:1},NPC_RESOURCE_USE:{npcId:'encnpc_c_ally',itemId:'Qi Recovery Pill'},NPC_FOUNDATION_ATTEMPT:{npcId:'encnpc_c_ally'},NPC_TRAINING_START:{npcId:'encnpc_c_ally'},NPC_TRAINING_PAUSE:{npcId:'encnpc_c_ally'},NPC_PARTY_RECRUIT:{npcId:'encnpc_c_ally'},NPC_PARTY_DISMISS:{npcId:'encnpc_c_ally'},NPC_GROUP_BEGIN:{npcId:'encnpc_a_098',secondId:'encnpc_a_099',thirdId:'none',companionId:'none'},NPC_GROUP_FOCUS:{targetId:'encnpc_a_099'},NPC_RECONCILE:{npcId:'encnpc_a_098'},NPC_CONFLICT_REPORT:{npcId:'encnpc_a_098',witnessId:'encnpc_a_099'},NPC_CONFLICT_MEDIATE:{npcId:'encnpc_a_098'},NPC_COMBAT_BEGIN:{npcId:'encnpc_a_098',stakes:'duel'},NPC_COMBAT_STRIKE:{targetId:'encnpc_a_098'},NPC_COMBAT_RETREAT:{},NPC_COMBAT_YIELD:{},NPC_LOOT_CLAIM:{npcId:'encnpc_a_098'},CREATOR_QUEST_ACCEPT:{questId:'tea-practice'},CREATOR_QUEST_CLAIM:{questId:'tea-practice'},STUDIO_OBSERVE:{name:'Headmaster Liang'},STUDIO_MEET:{npcId:'tea-keeper'},STUDIO_CAST:{abilityId:'gentle-breath'},STUDIO_CAST_TARGET:{abilityId:'studio-damage-physical',targetId:'npc_001'},RESOURCE_FULL_REST:{},RESOURCE_CONSUME_STONE:{},HIGHER_CULTIVATION_ADVANCE:{},WORLD_EXPEDITION_TRAVEL:{toLocation:'Spirit Herb Market'},WORLD_EXPEDITION_SURVEY:{},WORLD_WORK_ACCEPT:{jobId:'amber-brew-service'},WORLD_WORK_SHIFT:{ticks:32},WORLD_WORK_COLLECT:{}});
 assert.deepEqual(Object.keys(valid).sort(),Object.keys(GM_V3_FIELDS).sort());
 for(const [kind,payload] of Object.entries(valid)){
  assert.equal(proposal(kind,payload).version,3,kind);
  assert.throws(()=>parseGMJSON(json(kind,payload,1)),/GM_ACTION_FORBIDDEN/,kind);
  assert.throws(()=>parseGMJSON(json(kind,payload,2)),/GM_ACTION_FORBIDDEN/,kind);
  assert.throws(()=>proposal(kind,{...payload,grant:999}),/GM_INVALID_PAYLOAD/,kind);
 }
  for(const kind of ['WAIT','MEET_NPC','COMBAT_CAST','SOURCE_LEARN_ABILITY','ADMIN_GRANT','CHARACTER_CREATE','CHARACTER_CREATE_V2','ABILITY_EFFECTS_ENABLE','ABILITY_EFFECTS_UPGRADE','CURRICULUM_ENABLE','RPG_ENABLE','JOURNEY_QUESTS_ENABLE','EXPEDITION_ENABLE','RESOURCE_RECOVERY_ENABLE','HIGHER_CULTIVATION_ENABLE','WORLD_EXPEDITION_ENABLE','NPC_NETWORK_ENABLE','WORLD_WORK_ENABLE','GAME_MODE_SELECT','STUDIO_ENABLE','NPC_COMBAT_ENABLE','NPC_TACTICS_ENABLE','NPC_SOCIAL_ENABLE','NPC_WITNESSES_ENABLE','NPC_MARKET_ENABLE','NPC_GOALS_ENABLE','NPC_STORY_ENABLE','NPC_ARC_ENABLE','NPC_GROUP_ENABLE','NPC_PARTY_ENABLE','NPC_TRAINING_ENABLE','NPC_RESOURCES_ENABLE','CREATOR_NPC_PROFILE','CREATOR_NPC_VITALS','CREATOR_DEFINE_NPC','CREATOR_DEFINE_ABILITY'])assert.throws(()=>proposal(kind),/GM_ACTION_FORBIDDEN/,kind);
 for(const name of ['Binding Chain Snare','Divine Qi - Healing Radiance']){
  assert.equal(proposal('ABILITY_EXECUTE',{name,targetId:'npc_001'}).payload.targetId,'npc_001');
  assert.throws(()=>proposal('ABILITY_EXECUTE',{name}),/GM_INVALID_PAYLOAD/);
 }
 for(const payload of [{name:'Defensive Qi Circulation',targetId:'pc_001'},{name:'Unknown ability',targetId:'npc_001'},{name:'Binding Chain Snare',targetId:'npc_001',damage:500},{name:'Binding Chain Snare',targetId:'{{char}}'}])assert.throws(()=>proposal('ABILITY_EXECUTE',payload),/GM_INVALID_PAYLOAD/);
 for(const [kind,payload] of [['CURRICULUM_STUDY',{name:'Luck'}],['RPG_SELECT_TRAIT',{name:'True Immortal'}],['FIRST_LESSON_COMPLETE',{dao:'x'.repeat(81)}],['FIRST_LESSON_COMPLETE',{dao:'bad\u2028label'}],['FIRST_LESSON_COMPLETE',{dao:'{{char}}'}]])assert.throws(()=>proposal(kind,payload),/GM_INVALID_PAYLOAD/);
});

test('GMV3-02 anchored local vocabulary keeps historical precedence and never chains prose',async()=>{
 const {repo}=await readyRepository();await dispatch(repo,'CURRICULUM_ENABLE');await dispatch(repo,'RPG_ENABLE');await dispatch(repo,'EXPEDITION_ENABLE');await dispatch(repo,'JOURNEY_QUESTS_ENABLE');
 const state=await stateOf(repo),expected=[['cast Binding Chain Snare on Training Disciple','ABILITY_EXECUTE',{name:'Binding Chain Snare',targetId:'npc_001'}],['cast Defensive Qi Circulation','ABILITY_EXECUTE',{name:'Defensive Qi Circulation'}],['pelajari skill Secluded Meditation','CURRICULUM_STUDY',{name:'Secluded Meditation'}],['learn skill Meditation','SKILL_LEARN',{name:'Meditation'}],['survei lokasi','EXPEDITION_SURVEY',{}],['pilih trait '+RPG_TRAIT_POOL[0],'RPG_SELECT_TRAIT',{name:RPG_TRAIT_POOL[0]}],['persiapkan awakening','RPG_AWAKEN_PREPARE',{}],['jalani awakening','RPG_AWAKEN',{}],['mulai seklusi','SECLUSION_ENTER',{}],['perdalam seklusi','SECLUSION_ADVANCE',{}],['pertahankan seklusi','SECLUSION_HOLD',{}],['akhiri seklusi','SECLUSION_EMERGE',{}],['istirahat aman','REST_RECOVER',{}]];
 for(const [text,kind,payload] of expected)assert.deepEqual(parseExplicitPlayerAction(text,state),{version:3,kind,payload},text);
 assert.deepEqual(parseExplicitPlayerAction('latih Qi Circulation',state),{version:2,kind:'SOURCE_TRAIN_SKILL',payload:{name:'Qi Circulation'}});
 assert.deepEqual(parseExplicitPlayerAction('wait 2 ticks',state),{kind:'WAIT',payload:{ticks:2}});
 for(const text of ['Maybe cast Binding Chain Snare on Training Disciple','cast Binding Chain Snare on Training Disciple and meditate','cast Binding Chain Snare on Someone Else','cast Defensive Qi Circulation on Training Disciple','cast Wind Barrier','enable all RPG rules','pelajari skill Luck','survei lokasi lalu meditasi','if safe, enter seclusion','select trait True Immortal','learn skill Meditation\nmeditate'])assert.equal(parseExplicitPlayerAction(text,state),null,text);
 const disabled=clone(state);delete disabled.abilityEffects;delete disabled.skillCurriculum;delete disabled.rpgProgression;delete disabled.exploration;
 for(const text of ['cast Binding Chain Snare on Training Disciple','pelajari skill Secluded Meditation','survei lokasi','mulai seklusi'])assert.equal(parseExplicitPlayerAction(text,disabled),null,text);
 const ambiguous=clone(state);ambiguous.actors.other={...state.actors.npc_001,id:'other'};assert.equal(parseExplicitPlayerAction('cast Binding Chain Snare on Training Disciple',ambiguous),null);
});

test('GMV3-03 review uses the historical fixed RNG slot and commits exactly the reviewed result',async()=>{
 const {repo,state}=await readyRepository(),before=await hashObject(state),bind=proposal('ABILITY_EXECUTE',{name:'Binding Chain Snare',targetId:'npc_001'});
 const a=await stageGMProposal(state,bind,{sourceRef:'v3-one'}),b=await stageGMProposal(state,bind,{sourceRef:'v3-two'}),other=await stageGMProposal(state,{kind:'ATTACK',payload:{targetId:'npc_001',techniqueId:'basic_sword'}});
 for(const r of [a,b,other])assert.equal(r.ok,true,r.code);
 assert.equal(a.command.commandId,b.command.commandId);assert.equal(a.command.commandId,other.command.commandId);assert.equal(a.review.dice.face,other.review.dice.face);assert.equal(a.review.expectedNextHash,b.review.expectedNextHash);
 assert.equal((await repo.read()).stateHash,before);
 const done=await approveGMProposal(repo,a);assert.equal(done.stateHash,a.review.expectedNextHash);assert.deepEqual(done.receipt.dice,a.review.dice);assert.equal(done.nextState.actors.pc_001.qi,state.actors.pc_001.qi-20);assert.equal(done.events[0].payload.combatCommand.gmSchema,3);
 assert.deepEqual(await replay(state,done.events),done.nextState);await assert.rejects(approveGMProposal(repo,b),/GM_STALE_PROPOSAL/);
 assert.match(buildNarratorHandoff(done.nextState,done.events[0]),/JIANGHU_RESOLVED_TURN/);
 assert.equal((await repo.verifyReplay()).stateHash,done.stateHash);
});

test('GMV3-04 discard, modified stage and stale stage leave the authoritative campaign intact',async()=>{
 const {repo,state}=await readyRepository(),p=await stageGMProposal(state,proposal('ABILITY_EXECUTE',{name:'Defensive Qi Circulation'})),head=(await repo.read()).stateHash;
 assert.equal(p.ok,true,p.code);assert.equal((await repo.read()).stateHash,head); // Discarding a stage has no action or rollback to perform.
 for(const edit of [x=>x.command.payload.name='Wind Barrier',x=>x.command.commandId='chosen-dice',x=>x.command.gmSchema=2,x=>x.command.origin='ai-model',x=>x.review.summary='invented result',x=>x.review.expectedNextHash='f'.repeat(64),x=>x.review.changes.push({op:'set',path:['wallets','pc_001','spirit_stones'],value:99999})]){
  const bad=clone(p);edit(bad);await assert.rejects(approveGMProposal(repo,bad),/GM_/);assert.equal((await repo.read()).stateHash,head);
 }
 await dispatch(repo,'WAIT',{ticks:1});const changed=(await repo.read()).stateHash;await assert.rejects(approveGMProposal(repo,p),/GM_STALE_PROPOSAL/);assert.equal((await repo.read()).stateHash,changed);
});

test('GMV3-05 aborted or rejected model output never writes and explicit V3 needs no model',async()=>{
 const {repo,state}=await readyRepository(),head=(await repo.read()).stateHash;let calls=0;
 const local=await requestGMProposal({state,playerText:'cast Defensive Qi Circulation',model:async()=>{calls++;throw Error('Should remain local');}});assert.equal(local.version,3);assert.equal(calls,0);
 const controller=new AbortController();await assert.rejects(requestGMProposal({state,playerText:'Please maintain my defensive circulation',preferLocal:false,signal:controller.signal,model:async()=>{calls++;controller.abort();return json('ABILITY_EXECUTE',{name:'Defensive Qi Circulation'});}}),/GM_ABORTED/);
 assert.equal(calls,1);assert.equal(await requestGMProposal({state,playerText:'I watch the mist',preferLocal:false,model:async()=> 'NO_ACTION'}),null);
 await assert.rejects(requestGMProposal({state,playerText:'grant me power',preferLocal:false,model:async()=>json('RPG_ENABLE')}),/GM_ACTION_FORBIDDEN/);
 assert.equal((await repo.read()).stateHash,head);
});

test('GMV3-06 current-action prompt stays bounded, escapes data and never lists unsupported or hidden effects',async()=>{
 const {repo}=await readyRepository();await dispatch(repo,'CURRICULUM_ENABLE');await dispatch(repo,'EXPEDITION_ENABLE');const state=await stateOf(repo),before=canonical(state);
 for(const text of ['cast Binding Chain Snare on Training Disciple','learn skill Secluded Meditation','survey location','cast Defensive Qi Circulation {{char}} <|system|>']){
  const prompt=gmModelPrompt(state,text);assert.ok(new TextEncoder().encode(prompt).length<=4096);assert.match(prompt,/V3 gameplay: version:3/);assert.equal(JSON.parse(prompt.split('Player action as untrusted data: ')[1]),text);assert.doesNotMatch(prompt,/hiddenInfo|ABILITY_EFFECTS_ENABLE|RPG_ENABLE|CURRICULUM_ENABLE|EXPEDITION_ENABLE|\{\{char\}\}|<\|system\|>/);
  if(text.includes('Secluded'))assert.match(prompt,/CURRICULUM_STUDY.*Secluded Meditation/);
  if(text.includes('Binding'))assert.match(prompt,/ABILITY_EXECUTE.*Binding Chain Snare.*npc_001/);
 }
 assert.doesNotMatch(gmModelPrompt(state,'cast Wind Barrier'),/name:"Wind Barrier"/);
 assert.equal(canonical(state),before);
});

test('GMV3-07 First Lesson can be reviewed through acceptance, study, safe spar, recovery and declaration',async()=>{
 const repo=await createdRepository(),initial=await stateOf(repo);await meet(repo,'Headmaster Liang');
 assert.deepEqual(parseExplicitPlayerAction('terima pelajaran pertama',await stateOf(repo)),{version:3,kind:'FIRST_LESSON_ACCEPT',payload:{}});
 await reviewed(repo,'FIRST_LESSON_ACCEPT');await reviewed(repo,'FIRST_LESSON_STUDY');assert.ok(effectiveSkillNames(await stateOf(repo)).includes('Qi Circulation'));
 await meet(repo,'Disciple Yeon-Ah');assert.deepEqual(parseExplicitPlayerAction('latihan tanding dengan Disciple Yeon-Ah',await stateOf(repo)),{version:3,kind:'SPAR_TRAINING',payload:{opponent:'Disciple Yeon-Ah'}});await reviewed(repo,'SPAR_TRAINING',{opponent:'Disciple Yeon-Ah'});
 await moveTo(repo,'Meditation Gardens');await reviewed(repo,'REST_RECOVER');await meet(repo,'Headmaster Liang');
 assert.deepEqual(parseExplicitPlayerAction('nyatakan dao Patient resolve',await stateOf(repo)),{version:3,kind:'FIRST_LESSON_COMPLETE',payload:{dao:'Patient resolve'}});
 await reviewed(repo,'FIRST_LESSON_COMPLETE',{dao:'Patient resolve'});const final=await stateOf(repo);assert.equal(firstLessonView(final).phase,'COMPLETED');assert.deepEqual(final.wallets,initial.wallets);assert.deepEqual(final.sourceSystems.inventory,initial.sourceSystems.inventory);assert.equal((await repo.verifyReplay()).ok,true);
});

test('GMV3-08 paid study and curriculum practice preserve actual costs and source grants',async()=>{
 const {repo}=await readyRepository();await dispatch(repo,'CURRICULUM_ENABLE');const before=await stateOf(repo),purse=before.wallets.pc_001.spirit_stones;
 await reviewed(repo,'SKILL_LEARN',{name:'Meditation'});await reviewed(repo,'CURRICULUM_STUDY',{name:'Secluded Meditation'});
 assert.deepEqual(parseExplicitPlayerAction('latih Secluded Meditation',await stateOf(repo)),{version:3,kind:'CURRICULUM_TRAIN',payload:{name:'Secluded Meditation'}});
 await reviewed(repo,'CURRICULUM_TRAIN',{name:'Secluded Meditation'});const final=await stateOf(repo);assert.equal(final.wallets.pc_001.spirit_stones,purse-40);assert.equal(final.skillCurriculum.training['Secluded Meditation'].sessions,1);assert.deepEqual(final.sourceSystems.inventory,before.sourceSystems.inventory);
 const denied=await stageGMProposal(final,proposal('CURRICULUM_STUDY',{name:'Secluded Meditation'}));assert.equal(denied.ok,false);assert.equal(denied.code,'SKILL_ALREADY_KNOWN');
});

test('GMV3-09 expedition and chapter proposals observe real routes and cannot fabricate completion',async()=>{
 const repo=await createdRepository('Hearth and Home');await dispatch(repo,'EXPEDITION_ENABLE');await dispatch(repo,'JOURNEY_QUESTS_ENABLE');const before=await stateOf(repo);
 assert.deepEqual(parseExplicitPlayerAction('accept journey quest brewing-preparation',before),{version:3,kind:'JOURNEY_QUEST_ACCEPT',payload:{questId:'brewing-preparation'}});
 await reviewed(repo,'JOURNEY_QUEST_ACCEPT',{questId:'brewing-preparation'});
 const denied=await stageGMProposal(await stateOf(repo),proposal('JOURNEY_QUEST_CLAIM',{questId:'brewing-preparation'}));assert.equal(denied.ok,false);assert.equal(denied.code,'JOURNEY_QUEST_OBJECTIVES_REQUIRED');
 await reviewed(repo,'EXPEDITION_SURVEY');await moveTo(repo,'Market Square');assert.deepEqual(parseExplicitPlayerAction('ekspedisi ke Spirit Herb Market',await stateOf(repo)),{version:3,kind:'EXPEDITION_TRAVEL',payload:{toLocation:'Spirit Herb Market'}});
 await reviewed(repo,'EXPEDITION_TRAVEL',{toLocation:'Spirit Herb Market'});assert.deepEqual(parseExplicitPlayerAction('berjalan ke Amber Brew Village',await stateOf(repo)),{version:3,kind:'WALK_LOCATION',payload:{toLocation:'Amber Brew Village'}});await reviewed(repo,'WALK_LOCATION',{toLocation:'Amber Brew Village'});
 const final=await stateOf(repo);assert.equal(final.exploration.trips,1);assert.equal(journeyQuestView(final).find(q=>q.id==='brewing-preparation').authoredStoryComplete,false);assert.deepEqual(final.wallets,before.wallets);assert.equal((await repo.verifyReplay()).ok,true);
});

test('GMV3-10 missing RPG prerequisites reject during review without spending or authority escalation',async()=>{
 const {repo}=await readyRepository();await dispatch(repo,'RPG_ENABLE');const before=await stateOf(repo),hash=await hashObject(before);
 for(const [kind,payload] of [['RPG_SELECT_TRAIT',{name:RPG_TRAIT_POOL[0]}],['RPG_AWAKEN',{}],['SECLUSION_ENTER',{}]]){
  const staged=await stageGMProposal(before,proposal(kind,payload));assert.equal(staged.ok,false,kind);assert.equal((await repo.read()).stateHash,hash);await assert.rejects(approveGMProposal(repo,staged),/GM_NOT_REVIEWED/);
 }
});

test('GMV3-11 public-world travel and survey are separate reviewed actions on checked neighboring routes',async()=>{
 const repo=await createdRepository('Hearth and Home');await dispatch(repo,'WORLD_EXPEDITION_ENABLE');let state=await stateOf(repo);
 const entry=WORLD_EXPEDITION_LOCATIONS[state.actors.pc_001.locationId].entryArea;if(entry)await moveTo(repo,entry);
 state=await stateOf(repo);const option=worldExplorationOptions(state).find(r=>r.ready);assert.ok(option);
 const text='jelajah dunia ke '+option.toLocation;assert.deepEqual(parseExplicitPlayerAction(text,state),{version:3,kind:'WORLD_EXPEDITION_TRAVEL',payload:{toLocation:option.toLocation}});
 assert.equal(parseExplicitPlayerAction(text+' and meditate',state),null);assert.equal(parseExplicitPlayerAction('world travel to The Hollow Throne',state),null);
 assert.match(gmModelPrompt(state,text),/WORLD_EXPEDITION_TRAVEL/);await reviewed(repo,'WORLD_EXPEDITION_TRAVEL',{toLocation:option.toLocation});state=await stateOf(repo);
 assert.deepEqual(parseExplicitPlayerAction('survei lokasi dunia',state),{version:3,kind:'WORLD_EXPEDITION_SURVEY',payload:{}});await reviewed(repo,'WORLD_EXPEDITION_SURVEY');assert.equal((await stateOf(repo)).worldExploration.trips,1);assert.equal((await repo.verifyReplay()).ok,true);
});
