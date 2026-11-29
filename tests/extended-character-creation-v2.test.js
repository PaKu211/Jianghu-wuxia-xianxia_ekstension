import test from 'node:test';
import assert from 'node:assert/strict';
import {initialState} from '../src/core/rulesets.js';
import {apply,replay,assertState} from '../src/core/kernel.js';
import {CampaignRepository,MemoryStorage} from '../src/core/repository.js';
import {canonical,hashObject} from '../src/core/crypto.js';
import {REGISTRY} from '../src/source-systems/data/public-registry.js';
import {listCharacterStarts} from '../src/source-systems/character-starts.js';
import {listExtendedStarts,getExtendedStart,requiredTraitsV2,creationTraitOptionsV2,sourceOriginUnlocks,allCharacterOpeningNames,verifyExtendedStarts} from '../src/source-systems/extended-starts.js';
import {planExtendedCharacterCreation,previewExtendedCharacterCreation,applyExtendedCharacterCreation,assertExtendedCharacterCreation,CHARACTER_CREATION_FORMAT_V2} from '../src/source-systems/extended-character-creation.js';
import {assertCharacterCreation,planCharacterCreation} from '../src/source-systems/character-creation.js';
import {sourceAbilityProfile,sourceCharacterProgress,assertSourceState} from '../src/source-systems/canonical-source.js';
import {MORTAL_CULTIVATION_FORMAT_V2,mortalOriginStartStep} from '../src/source-systems/origin-cultivation.js';
import {HIGHER_CULTIVATION_FORMAT_V2,HIGHER_REALMS,assertHigherCultivation} from '../src/source-systems/higher-cultivation.js';
import {REALMS} from '../src/core/realms.js';

const attrs={body:13,agility:13,endurance:13,spirit:13,comprehension:13,presence:11},clone=structuredClone;
function payload(name="Clan Head's War",over={}){
 const p=getExtendedStart(name);assert.ok(p);
 const realmId=over.realmId??p.suggestedRealm;
 return {version:2,storyStart:p.name,displayName:'林月 · Origin',traits:[...new Set([...requiredTraitsV2(p.name,realmId),...p.suggestedTraits])],skills:[...p.suggestedSkills],attributes:{...attrs},locationId:p.locationId,areaId:p.areaOptions[0]??null,realmId,...over};
}
function command(s,kind='CHARACTER_CREATE_V2',data=payload(),over={}){return {campaignId:s.campaignId,branchId:s.branchId,commandId:`e2v2_${s.revision}_${kind}`,actorId:'pc_001',origin:'manual-ui',expectedRevision:s.revision,kind,payload:data,...over};}
async function commit(s,kind,data={},over={}){const r=await apply(s,command(s,kind,data,over));assert.ok(r.ok,`${kind}: ${r.code}`);return r;}
async function created(data=payload()){const genesis=await initialState(),r=await commit(genesis,'CHARACTER_CREATE_V2',data);return {genesis,...r};}
async function deny(s,data,code,over={}){const before=canonical(s),r=await apply(s,command(s,'CHARACTER_CREATE_V2',data,over));assert.equal(r.ok,false);if(code)assert.equal(r.code,code);assert.equal(canonical(s),before);assert.equal(r.nextState,s);assert.equal(r.events.length,0);}

test('STARTV2-01 all 94 origins are disjoint, audited, public mappings with explicit missing-area choices',()=>{
 assert.deepEqual(verifyExtendedStarts(),{extended:71,legacy:23,total:94,exactAreas:38,chosenAreas:11,simple:22});
 assert.deepEqual(allCharacterOpeningNames(),Object.keys(REGISTRY.storyStarts).sort());
 const legacy=new Set(listCharacterStarts().map(p=>p.name));assert.ok(listExtendedStarts().every(p=>!legacy.has(p.name)));
 for(const p of listExtendedStarts()){assert.equal(REGISTRY.storyStarts[p.name].locations[0],p.locationId);assert.ok(Object.isFrozen(p));assert.ok(Object.isFrozen(p.areaOptions));assert.ok(Object.isFrozen(p.realmOptions));}
 assert.deepEqual(getExtendedStart('Three Shadows at Dusk').realmOptions,['Earth Immortal','Celestial Foundation','Saint Transformation']);
 assert.equal(getExtendedStart('Imperial Vanguard').suggestedRealm,'Uncultivated');assert.equal(getExtendedStart('Siege Engineer').suggestedRealm,'Uncultivated');
});

test('STARTV2-02 all 71 openings and all 73 realm choices commit exact grants and replay from untouched genesis',async()=>{
 let total=0;
 for(const p of listExtendedStarts())for(const realmId of p.realmOptions){
  const data=payload(p.name,{realmId}),plan=planExtendedCharacterCreation(data),{genesis,nextState:s,events}=await created(data),pc=s.actors.pc_001;
  assert.equal(s.revision,1);assert.equal(s.logicalTick,0);assert.equal(events[0].rollReceipt,null);assert.equal(s.characterStart.format,CHARACTER_CREATION_FORMAT_V2);
  assert.equal(pc.realmId,realmId);assert.equal(pc.locationId,p.locationId);assert.equal(pc.areaId??null,data.areaId);if(data.areaId===null)assert.equal(Object.hasOwn(pc,'areaId'),false);
  assert.equal(pc.hp,plan.hp);assert.equal(pc.maxHp,plan.maxHp);assert.equal(pc.qi,plan.qi);assert.equal(pc.maxQi,plan.maxQi);assert.equal(pc.meridianIntegrity,plan.meridianIntegrity);
  assert.deepEqual(s.wallets.pc_001,{spirit_stones:plan.startingStones});assert.deepEqual(s.sourceSystems.inventory,plan.inventory);assert.deepEqual(s.inventories.pc_001,{capacity:5,items:{}});assert.equal(s.sourceSystems.inventory['Spirit Stones'],undefined);
  assert.deepEqual(s.sourceSystems.originV2,plan.origin);assert.deepEqual(s.sourceSystems.selectedTraits,data.traits);assert.deepEqual(s.sourceSystems.training,{});assert.deepEqual(s.sourceSystems.progression,{attributeIncreases:{}});assert.equal(sourceCharacterProgress(s).totalXP,0);assert.equal(sourceAbilityProfile(s).characterLevel,1);
  assert.equal(s.rpgProgression.enabledRevision,1);assert.equal(s.rpgProgression.enabledTick,0);assert.equal(s.rpgProgression.willpower,Math.min(40,s.rpgProgression.maxWillpower));
  assert.deepEqual(s.characterStart.openingQuests,REGISTRY.storyStarts[p.name].startingQuests);assert.deepEqual(s.characterStart.partyAssociations,REGISTRY.storyStarts[p.name].startingPartyNPCs);assert.deepEqual(s.sourceSystems.tracked,{});assert.deepEqual(s.actors.npc_001,genesis.actors.npc_001);assert.deepEqual(Object.keys(s.actors),Object.keys(genesis.actors));
  const startStep=mortalOriginStartStep(realmId);
  if(startStep!==null){assert.equal(s.sourceCultivation.format,MORTAL_CULTIVATION_FORMAT_V2);assert.equal(s.sourceCultivation.startStep,startStep);assert.equal(s.sourceCultivation.step,startStep);assert.equal(s.sourceCultivation.lastAdvanceTick,0);}
  else if(HIGHER_REALMS.includes(realmId)){assert.equal(s.higherCultivation.format,HIGHER_CULTIVATION_FORMAT_V2);assert.equal(s.higherCultivation.origin.startStep,1+4*HIGHER_REALMS.indexOf(realmId));assert.equal(s.higherCultivation.attempts,0);assert.equal(s.higherCultivation.feesSpent,0);assert.deepEqual(s.higherCultivation.attemptsByTier,[0,0,0,0,0,0]);assert.equal(s.sourceCultivation,undefined);}
  assert.deepEqual(await replay(genesis,events),s);assertState(s);total++;
 }
 assert.equal(total,73);
});

test('STARTV2-03 all 11 unspecified mapped openings require an explicit authored area and all 22 simple origins require null',async()=>{
 const genesis=await initialState();let chosen=0,simple=0;
 for(const p of listExtendedStarts()){
  if(REGISTRY.storyStarts[p.name].locationAreas.length)continue;
  if(p.areaOptions.length){chosen++;await deny(genesis,payload(p.name,{areaId:null}),'CHARACTER_START_LOCATION_INVALID');for(const areaId of p.areaOptions)assert.equal(planExtendedCharacterCreation(payload(p.name,{areaId})).payload.areaId,areaId);}
  else{simple++;const s=(await created(payload(p.name))).nextState;assert.equal(Object.hasOwn(s.actors.pc_001,'areaId'),false);await deny(genesis,payload(p.name,{areaId:'invented area'}),'CHARACTER_START_LOCATION_INVALID');}
 }
 assert.equal(chosen,11);assert.equal(simple,22);
});

test('STARTV2-04 advanced permissions validate only the selected realm and cannot grant ancestor stats, items or abilities',async()=>{
 for(const name of ['Clan Head\'s War','Three Shadows at Dusk','One Question, Prepared']){
  const data=payload(name,{skills:[],traits:requiredTraitsV2(name)}),plan=planExtendedCharacterCreation(data),s=(await created(data)).nextState;
  assert.deepEqual(sourceOriginUnlocks(s.sourceSystems),REALMS.slice(1,REALMS.indexOf(data.realmId)));assert.deepEqual(s.sourceSystems.selectedTraits,[data.realmId]);
  assert.deepEqual(s.sourceSystems.learnedAbilities,REGISTRY.traits[data.realmId].abilities.slice().sort());assert.deepEqual(s.sourceSystems.inventory,plan.inventory);
  assert.equal(s.actors.pc_001.maxHp,100+REGISTRY.traits[data.realmId].resources.filter(x=>x.resource==='Vitality').reduce((a,b)=>a+b.modifier,0));
  assert.deepEqual(sourceAbilityProfile(s).traits,[data.realmId]);assert.equal(sourceAbilityProfile(s).characterLevel,1);
 }
 const base=payload('One Question, Prepared'),g=await initialState();await deny(g,{...base,traits:[...base.traits,'Foundation Establishment']},'CHARACTER_TRAIT_NOT_AVAILABLE');await deny(g,{...base,realmId:'True Immortal'},'CHARACTER_REALM_INVALID');
});

test('STARTV2-05 ordinary mortals and source header conflicts have explicit zero-Qi starts; authored injuries use bounded local opening policy',async()=>{
 for(const name of ['An Ordinary Morning',"The Ferryman's Helper",'Imperial Vanguard','Siege Engineer']){let s=(await created(payload(name))).nextState;assert.equal(s.actors.pc_001.realmId,'Uncultivated');assert.equal(s.actors.pc_001.qi,0);assert.equal(s.actors.pc_001.maxQi,0);s=(await commit(s,'MEDITATE')).nextState;assert.equal(s.actors.pc_001.qi,0);assert.equal(sourceCharacterProgress(s).level,1);}
 for(const p of listExtendedStarts().filter(p=>p.condition!=='ordinary')){const s=(await created(payload(p.name))).nextState,pc=s.actors.pc_001;assert.equal(s.characterStart.initialCondition,p.condition);if(p.condition==='wounded'){assert.equal(pc.hp,Math.max(1,Math.floor(pc.maxHp/2)));assert.equal(pc.qi,Math.floor(pc.maxQi/4));assert.equal(pc.meridianIntegrity,50);}else if(p.condition==='qi-empty')assert.equal(pc.qi,0);else{assert.equal(pc.qi,Math.floor(pc.maxQi/2));assert.equal(pc.meridianIntegrity,50);}assert.equal(s.sourceStatuses,undefined,'opening condition does not invent a persistent poison effect');}
 const imperial=(await created(payload('Imperial Vanguard'))).nextState;assert.ok(imperial.sourceSystems.selectedTraits.includes('Imperial Service'));assert.ok(imperial.sourceSystems.inventory['Formation Spear']>=1);assert.equal(imperial.sourceSystems.equipped.weapon,undefined);
});

test('STARTV2-06 exact schema, budgets, names, skills, realm/category conflicts and genesis provenance fail without mutation',async()=>{
 const s=await initialState(),base=payload();
 for(const bad of [{...base,version:1},{...base,version:'2'}])await deny(s,bad,'CHARACTER_VERSION_INVALID');
 for(const bad of [{...base,extra:1},Object.fromEntries(Object.entries(base).filter(([k])=>k!=='areaId'))])await deny(s,bad,'CHARACTER_PAYLOAD_INVALID');
 await deny(s,{...base,storyStart:'White Jade Initiate'},'CHARACTER_STORY_NOT_SUPPORTED');
 for(const displayName of ['', ' bad','bad\nname','x'.repeat(61),17])await deny(s,{...base,displayName},'CHARACTER_NAME_INVALID');
 for(const attributes of [null,{}, {...attrs,body:12},{...attrs,spirit:NaN},{...attrs,presence:20.5}])await deny(s,{...base,attributes},'CHARACTER_ATTRIBUTE_BUDGET_INVALID');
 await deny(s,{...base,skills:['Qi Circulation','Qi Circulation']},'INVALID_SKILLS');await deny(s,{...base,skills:['Qi Circulation','Meditation','Insight','Commerce']},'CHARACTER_SKILL_LIMIT');
 await deny(s,{...base,traits:[]},'CHARACTER_REQUIRED_TRAIT');await deny(s,{...base,traits:[base.realmId,base.realmId]},'DUPLICATE_TRAIT');await deny(s,{...base,traits:[base.realmId,'Mortal Spirit Root','Heavenly Spirit Root']},'TRAIT_CONFLICT');
 for(const over of [{origin:'ai-model'},{origin:'gm-reviewed'},{actorId:'npc_001'}])await deny(s,base,'CHARACTER_REQUIRES_PLAYER',over);
 const waited=(await commit(s,'WAIT',{ticks:1})).nextState;await deny(waited,base,'CHARACTER_REQUIRES_GENESIS');await deny((await created()).nextState,base,'CHARACTER_ALREADY_CREATED');
 const mortal=payload('An Ordinary Morning');await deny(s,{...mortal,traits:mortal.traits.filter(n=>n!=='Broken Spirit Root')},'CHARACTER_REQUIRED_TRAIT');assert.ok(!creationTraitOptionsV2(mortal.storyStart).includes('Reincarnated Soul'));
});

test('STARTV2-07 owned previews and stale or forged reducer gates cannot modify source grants, origin or runtime state',async()=>{
 const s=await initialState(),data=payload(),plan=previewExtendedCharacterCreation(s,command(s,'CHARACTER_CREATE_V2',data));data.traits.push('Alchemist');data.attributes.body=1;assert.notEqual(plan.payload.attributes.body,1);
 for(const edit of [p=>p.hp++,p=>p.startingStones++,p=>p.origin.realmId='True Immortal',p=>p.meridianIntegrity=100,p=>p.sourcePlan.startingPartyNPCs.push('Invented Companion'),p=>p.preset.note='altered',p=>p.inventory['Spirit Stones']=1000]){const bad=clone(plan);edit(bad);const target=clone(s),before=canonical(target);assert.throws(()=>applyExtendedCharacterCreation(target,bad),/CHARACTER_PLAN_INVALID/);assert.equal(canonical(target),before);}
 const target=clone(s);applyExtendedCharacterCreation(target,plan);assert.equal(target.actors.pc_001.realmId,plan.realmId);assert.equal(target.rpgProgression.enabledRevision,1);
});

test('STARTV2-08 immutable receipts, realm anchors and source-origin permissions reject structurally forged states',async()=>{
 const s=(await commit((await created(payload('Three Shadows at Dusk'))).nextState,'WAIT',{ticks:1})).nextState;
 for(const change of [d=>d.characterStart.openingQuests=[],d=>d.characterStart.partyAssociations=[],d=>d.characterStart.earnedStartingLevel=94,d=>d.characterStart.declaredLevels=[94],d=>d.characterStart.initialCondition='wounded',d=>d.characterStart.extra=1,d=>d.sourceSystems.originV2.realmId='Heaven Immortal',d=>d.sourceSystems.originV2.areaId='invented',d=>delete d.sourceSystems.originV2,d=>d.higherCultivation.origin.startStep=9,d=>d.higherCultivation.attempts=1,d=>d.higherCultivation.attemptsByTier[0]=1,d=>d.rpgProgression.enabledRevision=2]){const d=clone(s);change(d);assert.throws(()=>assertCharacterCreation(d));}
 const missing=clone(s);delete missing.characterStart;assert.throws(()=>assertSourceState(missing),/SOURCE_ORIGIN_V2_INVALID/);
 const genesis=(await created(payload('The Verdict Tree'))).nextState;for(const change of [d=>d.sourceSystems.inventory['Spirit Stones']=1,d=>d.sourceSystems.training.Meditation={sessions:1,lastTick:0},d=>d.rpgProgression.willpower=1]){const d=clone(genesis);change(d);assert.throws(()=>assertExtendedCharacterCreation(d));}
});

test('STARTV2-09 creation and later event replay reject rehashed grants, origin, party and genesis ledger tampering',async()=>{
 const {genesis,nextState:s,events}=await created(payload('One Question, Prepared'));
 for(const edit of [e=>delete e.payload.combatCommand,e=>e.payload.combatCommand.payload.realmId='True Immortal',e=>e.payload.changes.push({path:['wallets','pc_001','spirit_stones'],op:'set',value:999999}),e=>e.payload.changes.push({path:['higherCultivation','attempts'],op:'set',value:1}),e=>e.payload.changes.push({path:['characterStart','partyAssociations'],op:'set',value:['Invented']}),e=>e.payload.changes.push({path:['sourceSystems','originV2'],op:'remove'})]){const e=clone(events[0]);edit(e);delete e.eventHash;e.eventHash=await hashObject(e);await assert.rejects(replay(genesis,[e]));}
 const result=await commit(s,'WAIT',{ticks:1}),e=clone(result.events[0]);e.payload.changes.push({path:['characterStart','realmId'],op:'set',value:'True Immortal'});delete e.eventHash;e.eventHash=await hashObject(e);await assert.rejects(replay(s,[e]));
});

test('STARTV2-10 repository publishes V2 atomically, storage retry/export/import/fork preserve the origin and legacy choices stay legacy',async()=>{
 const storage=new MemoryStorage(),repo=new CampaignRepository(storage),data=payload('An Ordinary Morning');storage.failOn='head/branch-main';await assert.rejects(repo.createCharacter({},data),/INJECTED_STORAGE_FAILURE/);storage.failOn=null;
 const record=await repo.createCharacter({},data);assert.equal(record.state.revision,1);assert.equal(record.event.kind,'CHARACTER_CREATE_V2');assert.equal((await repo.verifyReplay()).stateHash,record.stateHash);assert.equal(record.state.characterStart.areaId,null);
 const result=await repo.dispatch(command(record.state,'MEDITATE',{}));assert.ok(result.ok,result.code);const head=await repo.read();
 for(const format of ['v1','v2']){const target=new CampaignRepository(new MemoryStorage()),imported=await target.importBundle(await repo.exportBundle('branch-main',{format}));assert.equal(imported.stateHash,head.stateHash);const follow=await target.dispatch(command(imported.state,'WAIT',{ticks:1}));assert.ok(follow.ok,follow.code);assert.deepEqual(follow.nextState.characterStart,record.state.characterStart);}
 const fork=await repo.fork({fromRevision:1,newBranchId:'origin-v2-fork'});assert.deepEqual(fork.state.sourceSystems.originV2,record.state.sourceSystems.originV2);assert.equal(fork.state.logicalTick,0);assert.equal((await repo.read()).stateHash,head.stateHash);
 const p=listCharacterStarts()[0],legacyPayload={storyStart:p.name,displayName:'Legacy',traits:[...p.requiredTraits],skills:[],attributes:{...attrs},locationId:p.locationId,areaId:p.areaId};assert.ok(planCharacterCreation(legacyPayload));const old=await new CampaignRepository(new MemoryStorage()).createCharacter({},legacyPayload);assert.equal(old.state.characterStart.format,'jianghu-character-start-v1');assert.equal(old.state.rpgProgression,undefined);assert.equal(old.state.sourceSystems.originV2,undefined);
});
