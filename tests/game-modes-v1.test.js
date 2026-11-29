import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {initialState} from '../src/core/rulesets.js';
import {apply,replay} from '../src/core/kernel.js';
import {canonical,clone,hashObject} from '../src/core/crypto.js';
import {CampaignRepository,MemoryStorage} from '../src/core/repository.js';
import {GAME_MODE_NAMES,GAME_MODE_PROFILES,previewGameMode,applyGameMode,assertGameMode,gameModeView,modeGuidance,verifyGameModeMappings} from '../src/world/game-modes.js';
import {parseGMJSON,gmModelPrompt,stageGMProposal,approveGMProposal} from '../src/ai/gm-orchestrator.js';
import {composeNarratorContext} from '../src/world/context.js';
import {command,dispatch} from './fixtures/ability-v1.mjs';

const source=JSON.parse(readFileSync(new URL('../worldpack/New World.json',import.meta.url),'utf8'));
const c=(name,over={})=>({kind:'GAME_MODE_SELECT',actorId:'pc_001',origin:'manual-ui',payload:{name},...over});
let cached;
async function base(){
 cached??=(async()=>{let s=await initialState({campaignId:'mode-unit'});for(const [kind,payload] of [['SOURCE_ATTACH',{storyStart:'The Heavens Take Notice',traits:[],skills:[]}],['SOURCE_ASSIGN_ATTRIBUTES',{attributes:{body:13,agility:13,endurance:13,spirit:13,comprehension:13,presence:11}}],['SOURCE_ENABLE_PROGRESSION',{}]]){const r=await apply(s,command(s,kind,payload));assert.ok(r.ok,r.code);s=r.nextState;}return s;})();return clone(await cached);
}
function select(s,name){const d=clone(s),cmd=c(name);applyGameMode(d,cmd,previewGameMode(d,cmd));d.revision++;assertGameMode(d);return d;}
async function repo(){const r=new CampaignRepository(new MemoryStorage());await r.create({campaignId:'mode-repo'});await dispatch(r,'SOURCE_ATTACH',{storyStart:'The Heavens Take Notice',traits:[],skills:[]});await dispatch(r,'SOURCE_ASSIGN_ATTRIBUTES',{attributes:{body:13,agility:13,endurance:13,spirit:13,comprehension:13,presence:11}});await dispatch(r,'SOURCE_ENABLE_PROGRESSION');return r;}

test('MODE-01 all twelve public identities match source; private prompt fields are not projected',()=>{
 assert.deepEqual([...GAME_MODE_NAMES].sort(),Object.keys(source.gameModes).sort());assert.equal(GAME_MODE_NAMES.length,12);assert.equal(verifyGameModeMappings().activeNumericDifficultyPolicies,0);
 for(const name of GAME_MODE_NAMES){const p=GAME_MODE_PROFILES[name],s=source.gameModes[name];for(const k of ['name','description','difficulty'])assert.equal(p[k],s[k]);assert.equal(p.guidanceOnly,true);assert.equal(p.numericGameplay,false);assert.ok(Object.isFrozen(p));assert.ok(Object.isFrozen(p.pacing));assert.ok(Object.isFrozen(p.lootGuidance));for(const k of ['instructions','askTheNarratorPrompt','npcIntentInstructions','hiddenInfo'])assert.equal(Object.hasOwn(p,k),false);}
 assert.doesNotMatch(JSON.stringify(GAME_MODE_PROFILES),/askTheNarratorPrompt|npcIntentInstructions|hiddenInfo/);
});

test('MODE-02 numerical prose remains accurately labeled advisory data, without a loot or spawn resolver',()=>{
 for(const name of ['☕ Lotus Hearth','🌱 Wandering Disciple']){assert.deepEqual(GAME_MODE_PROFILES[name].pacing.optionalHookTurns,[15,20]);assert.equal(GAME_MODE_PROFILES[name].pacing.maxOptionalHooks,1);assert.match(source.gameModes[name].instructions,/15-20 turns/);}
 for(const name of ['⚖️ Jianghu Roads','⛰️ Iron Sect Trial','🩸 Bloodied Jianghu']){assert.deepEqual(GAME_MODE_PROFILES[name].pacing.majorCrisisForeshadowTurns,[2,3]);assert.match(source.gameModes[name].instructions,/2-3 turns/);}
 assert.equal(GAME_MODE_PROFILES['☕ Lotus Hearth'].pacing.uninvitedCombat,0);assert.equal(GAME_MODE_PROFILES['🕸️ Court of Whispers'].pacing.combatPerArcApprox,1);
 assert.deepEqual(GAME_MODE_PROFILES['😈 Demonic Path'].lootGuidance,{forbiddenMaterialsTierBias:1,cleanGoodsTierBias:-1});
 assert.deepEqual(GAME_MODE_PROFILES['🕸️ Court of Whispers'].lootGuidance,{physicalTierBias:-1,informationTierBias:2});
 const chosen=GAME_MODE_PROFILES["⭐ Heaven's Chosen"].lootGuidance;assert.deepEqual(chosen.tierBiasRange,[1,2]);assert.deepEqual(chosen.encounterFrequencyRange,[3,4]);assert.deepEqual(chosen.regularTiers,[4,5]);assert.deepEqual(chosen.climaxTiers,[6,7]);assert.match(source.gameModes["⭐ Heaven's Chosen"].instructions,/3-4x normal frequency/);
});

test('MODE-03 mode selection is manual, zero tick and no numeric/inventory mutation across all profiles',async()=>{
 let s=await base();const original=clone(s);
 for(const name of GAME_MODE_NAMES){s=select(s,name);assert.equal(s.gameMode.name,name);assert.equal(s.logicalTick,original.logicalTick);assert.deepEqual(s.actors,original.actors);assert.deepEqual(s.wallets,original.wallets);assert.deepEqual(s.inventories,original.inventories);assert.deepEqual(s.sourceSystems,original.sourceSystems);}
 assert.equal(s.gameMode.selections,12);assert.equal(s.gameMode.enabledRevision,original.revision+1);assert.equal(s.gameMode.selectedRevision,s.revision);assert.equal(s.gameMode.enabledTick,s.gameMode.selectedTick);
 assert.throws(()=>previewGameMode(s,c(s.gameMode.name)),/GAME_MODE_ALREADY_SELECTED/);
});

test('MODE-04 forged provenance, unknown mode, extra fields and altered gates cannot change a campaign',async()=>{
 const s=await base(),name=GAME_MODE_NAMES[0],original=canonical(s);
 for(const over of [{origin:'ai-model'},{origin:'gm-reviewed'},{origin:'gm-reviewed',gmSchema:3},{origin:'system-admin'},{gmSchema:3},{actorId:'npc_001'}])assert.throws(()=>previewGameMode(s,c(name,over)),/GAME_MODE_MANUAL_REQUIRED/);
 for(const payload of [{name:'God mode'},{name:'__proto__'},{name,multiplier:99},{name,loot:'free'},{name:42}])assert.throws(()=>previewGameMode(s,c(name,{payload})),/GAME_MODE_PAYLOAD_INVALID/);
 const gate=previewGameMode(s,c(name));for(const edit of [{name:GAME_MODE_NAMES[1]},{selections:9},{tick:s.logicalTick+1},{revision:s.revision+2}])assert.throws(()=>applyGameMode(s,c(name),{...gate,...edit}),/GAME_MODE_GATE_INVALID/);
 assert.equal(canonical(s),original);const empty=await initialState();assert.throws(()=>previewGameMode(empty,c(name)),/GAME_MODE_PROFILE_REQUIRED/);
 for(const version of [1,2,3])assert.throws(()=>parseGMJSON(JSON.stringify({version,action:{kind:'GAME_MODE_SELECT',payload:{name}}})),/GM_ACTION_FORBIDDEN/);
});

test('MODE-05 bounded immutable views and guidance preserve authority even for power-fantasy or peaceful preferences',async()=>{
 const s=await base();assert.equal(modeGuidance(s),'');assert.equal(gameModeView(null).options.length,12);
 for(const name of GAME_MODE_NAMES){
  const state=select(s,name),before=canonical(state),v=gameModeView(state);assert.equal(v.selected,name);assert.equal(v.options.filter(x=>x.selected).length,1);assert.equal(v.options.find(x=>x.name===name).ready,false);assert.equal(v.numericGameplayPolicies,0);
  for(const channel of ['narrator','intent','gm']){const block=modeGuidance(state,{channel,maxBytes:700});assert.ok(new TextEncoder().encode(block).length<=700);assert.ok(block.includes(name));assert.match(block,/Guidance only: preserve committed state and explicit player intent/);assert.match(block,/No automatic loot, XP, spawn or numeric combat changes/);assert.match(block,/\[\/JIANGHU_MODE_GUIDANCE\]$/);}
  assert.match(modeGuidance(state,{maxBytes:1600}),/Unexecuted loot\/encounter heuristics/);assert.equal(canonical(state),before);
  v.options[0].description='changed';assert.equal(canonical(state),before);assert.notEqual(gameModeView(state).options[0].description,'changed');
 }
 const active=select(s,GAME_MODE_NAMES[0]);assert.throws(()=>modeGuidance(active,{maxBytes:100}),/GAME_MODE_GUIDANCE_BUDGET/);
});

test('MODE-06 malformed receipt history is rejected',async()=>{
 const s=select(await base(),GAME_MODE_NAMES[0]);
 for(const edit of [d=>d.gameMode.sourceHash='bad',d=>d.gameMode.policy='bad',d=>d.gameMode.name='Unknown',d=>d.gameMode.selectedRevision++,d=>d.gameMode.selectedTick++,d=>d.gameMode.selections=0,d=>d.gameMode.selections=5,d=>d.gameMode.enabledRevision=0,d=>d.gameMode.extra=true]){const d=clone(s);edit(d);assert.throws(()=>assertGameMode(d));}
});

test('MODE-07 same underlying combat roll and numeric outcome survive both cozy and power-fantasy choices',async()=>{
 const s=await base(),modes=[s,select(s,'☕ Lotus Hearth'),select(s,"⭐ Heaven's Chosen")],results=[];
 for(const x of modes){const r=await apply(x,{...command(x,'ATTACK',{targetId:'npc_001',techniqueId:'basic_sword'}),commandId:'mode-neutral-combat'});assert.equal(r.ok,true,r.code);results.push(r);assert.deepEqual(await replay(x,r.events),r.nextState);}
 for(const r of results.slice(1)){assert.deepEqual(r.receipt.dice,results[0].receipt.dice);assert.deepEqual(r.nextState.actors,results[0].nextState.actors);assert.deepEqual(r.nextState.wallets,results[0].nextState.wallets);assert.deepEqual(r.nextState.inventories,results[0].nextState.inventories);}
});

test('MODE-08 repository choices alter bounded prompt guidance, invalidate pending review and persist with replay',async()=>{
 const r=await repo(),before=(await r.read()).state,at=before.revision,pending=await stageGMProposal(before,{kind:'WAIT',payload:{ticks:1}});
 const selected=await dispatch(r,'GAME_MODE_SELECT',{name:'☕ Lotus Hearth'});assert.equal(selected.receipt.dice,null);assert.equal(selected.nextState.logicalTick,before.logicalTick);await assert.rejects(approveGMProposal(r,pending),/GM_STALE_PROPOSAL/);
 const prompt=gmModelPrompt(selected.nextState,'I ask about a quiet meal');assert.match(prompt,/JIANGHU_MODE_GUIDANCE/);assert.match(prompt,/Lotus Hearth/);assert.ok(new TextEncoder().encode(prompt).length<=4096);
 const context=await composeNarratorContext(selected.nextState);assert.match(typeof context==='string'?context:context.text,/Lotus Hearth/);
 const changed=await dispatch(r,'GAME_MODE_SELECT',{name:"⭐ Heaven's Chosen"});assert.equal(changed.nextState.gameMode.selections,2);assert.deepEqual(changed.nextState.actors,before.actors);
 for(const format of ['v1','v2']){const restored=new CampaignRepository(new MemoryStorage());assert.equal((await restored.importBundle(await r.exportBundle('branch-main',{format}))).stateHash,changed.stateHash);assert.equal((await restored.verifyReplay()).stateHash,changed.stateHash);}
 const fork=await r.fork({fromRevision:at,newBranchId:'mode-unselected'});assert.equal(fork.state.gameMode,undefined);assert.equal((await r.read()).stateHash,changed.stateHash);
 const forged=clone(selected.events[0]);forged.payload.changes.push({op:'set',path:['wallets','pc_001','spirit_stones'],value:99999});delete forged.eventHash;forged.eventHash=await hashObject(forged);await assert.rejects(replay(before,[forged]));
});
