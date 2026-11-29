import test from 'node:test';
import assert from 'node:assert/strict';
import {CampaignRepository,MemoryStorage} from '../src/core/repository.js';
import {apply,assertState,replay} from '../src/core/kernel.js';
import {canonical,clone} from '../src/core/crypto.js';
import {sealEvent} from '../src/core/event-contracts.js';
import {getCharacterStart} from '../src/source-systems/character-starts.js';
import {routeWithinLocation} from '../src/world/geography.js';
import {WORLD_EXPEDITION_LOCATIONS as L} from '../src/world/world-expedition-map.js';
import {planWorldExpedition} from '../src/world/world-exploration.js';
import {localScheduledNPCs} from '../src/world/npc-autonomy.js';
import {CANONICAL_PROGRESSION_CATALOG as C} from '../src/world/canonical-progression-catalog.js';
import {INIT_EVENT,canonicalProgressionView} from '../src/world/canonical-progression.js';
import {BEAST_HEALING_PILL as P,beastHealingReady,verifiedBeastBond,npcResourceCount} from '../src/world/npc-resources.js';
import {roll} from '../src/core/rng.js';
import {parseGMJSON} from '../src/ai/gm-orchestrator.js';
import {fresh,bond,custom,verify,deny,move,cmd} from '../scripts/beast_care_fixture.mjs';
test('BEAST-CARE-01 earned bond, real starter inventory, bounded manual HP and persistent custody',async()=>{const f=await fresh();const id=await bond(f);assert.ok(verifiedBeastBond(f.s,id));assert.equal(f.s.sourceSystems.inventory[P],2);assert.equal(beastHealingReady(f.s,id),false);await deny(f.s,'NPC_BEAST_HEAL',{npcId:id},'BEAST_HEALING_UNAVAILABLE');
 // Controlled injury to a real earned companion; then actual group combat makes an additional wound.
 const a=clone(f.s.actors[id]);await f.go('CREATOR_NPC_VITALS',{npcId:id,hp:Math.floor(a.maxHp/2),qi:a.qi});
 const foeA=await custom(f,'care-foe-a'),foeB=await custom(f,'care-foe-b');
 await f.go('NPC_GROUP_BEGIN',{npcId:foeA,secondId:foeB,thirdId:'none',companionId:id});await deny(f.s,'NPC_BEAST_HEAL',{npcId:id},'NPC_RESOURCE_LOCAL_MEMBER_REQUIRED');
 let damage=0;
 for(let i=0;i<3&&!damage&&f.s.npcCombat.active;i++){let commandId;for(let n=0;n<200;n++){const x=`care_round_${f.s.revision}_${n}`,q=await roll({seed:f.s.seed,branchId:f.s.branchId,commandId:x,drawIndex:10});if(q.face>=17){commandId=x;break;}}await f.go('WAIT',{ticks:1},{commandId});damage=f.s.npcCombat.party.encounter.lastRound?.actions.filter(x=>x.targetId===id).reduce((n,x)=>n+x.damage,0)??0;}
 assert.ok(damage>0,'expected actual combat wound');assert.ok(f.s.actors[id].alive);if(f.s.npcCombat.active)await f.go('NPC_COMBAT_RETREAT');
 // Pick a non-recovery boundary so the one-tick action cannot include passive 4-tick recovery.
 if((f.s.logicalTick+1)%4===0)await f.go('WAIT',{ticks:1});const before=clone(f.s);assert.ok(beastHealingReady(before,id));const expected=Math.min(20,before.actors[id].maxHp-before.actors[id].hp);const {r,c}=await f.go('NPC_BEAST_HEAL',{npcId:id});assert.equal(f.s.actors[id].hp,before.actors[id].hp+expected);assert.equal(f.s.actors[id].qi,before.actors[id].qi);assert.equal(f.s.actors[id].meridianIntegrity,before.actors[id].meridianIntegrity);assert.equal(f.s.logicalTick,before.logicalTick+1);assert.equal(f.s.sourceSystems.inventory[P],1);assert.deepEqual(f.s.npcCombat.resources.holdings[id][P],{received:1,returned:0,consumed:1});assert.equal(npcResourceCount(f.s.npcCombat.resources,id,P),0);assert.deepEqual(f.s.eventProgression,before.eventProgression);assert.ok((await f.repo.dispatch(c)).duplicate);assert.equal((await f.repo.read()).stateHash,r.stateHash);await verify(f);
 console.log('CARE_EVIDENCE',JSON.stringify({starterPills:2,bond:id,actualCombatDamage:damage,before:before.actors[id].hp,after:f.s.actors[id].hp,pillRestored:expected,consumed:1,head:r.stateHash}));
 const bad=clone(f.s);bad.npcCombat.resources.holdings[id][P].returned=1;assert.throws(()=>assertState(bad));
 const event=clone(r.events[0]);const p=event.payload.changes.find(x=>x.path.join('/')===`actors/${id}/hp`);assert.ok(p,"expected HP patch");p.value--;const {eventHash,...body}=event;await assert.rejects(async()=>replay(before,[await sealEvent(body)]));
});

test('BEAST-CARE-02 no human use, no role spoof, no generic custody, no model authority, no resurrection or offsite care',async()=>{const f=await fresh();const id=await bond(f);await deny(f.s,'SOURCE_CONSUME_ITEM',{itemId:P},'SOURCE_CONSUMABLE_UNSUPPORTED');await deny(f.s,'NPC_BEAST_HEAL',{npcId:'pc_001'},'NPC_RESOURCE_LOCAL_MEMBER_REQUIRED');const fake=await custom(f,'fake-beast','Spirit Beast');await f.go('NPC_PARTY_RECRUIT',{npcId:fake});await f.go('CREATOR_NPC_VITALS',{npcId:fake,hp:1,qi:0});await deny(f.s,'NPC_BEAST_HEAL',{npcId:fake},'BEAST_HEALING_VERIFIED_BOND_REQUIRED');await deny(f.s,'NPC_RESOURCE_GIVE',{npcId:id,itemId:P,quantity:1},'NPC_RESOURCE_ITEM_UNSUPPORTED');await deny(f.s,'NPC_RESOURCE_USE',{npcId:id,itemId:P},'NPC_RESOURCE_ITEM_UNSUPPORTED');assert.throws(()=>parseGMJSON(JSON.stringify({version:3,action:{kind:'NPC_BEAST_HEAL',payload:{npcId:id}}})));await f.go('CREATOR_NPC_VITALS',{npcId:id,hp:1,qi:0});await deny(f.s,'NPC_BEAST_HEAL',{npcId:id,amount:100},'BEAST_HEALING_MANUAL_REQUIRED');await deny(f.s,'NPC_BEAST_HEAL',{npcId:id},'NPC_COMBAT_PLAYER_REQUIRED',{origin:'ai-model'});await f.go('NPC_PARTY_DISMISS',{npcId:id});await move(f,C.outpost);await deny(f.s,'NPC_BEAST_HEAL',{npcId:id},'NPC_RESOURCE_LOCAL_MEMBER_REQUIRED');await move(f,C.rookery);await f.go('NPC_PARTY_RECRUIT',{npcId:id});await f.go('CREATOR_NPC_VITALS',{npcId:id,hp:0,qi:0});await deny(f.s,'NPC_BEAST_HEAL',{npcId:id},'NPC_RESOURCE_LOCAL_MEMBER_REQUIRED');assert.equal(f.s.sourceSystems.inventory[P],2);await verify(f);});

test('BEAST-CARE-03 capped healing, inventory absence, rollback and fork',async()=>{const f=await fresh();const id=await bond(f);if((f.s.logicalTick+1)%4===0)await f.go('WAIT',{ticks:1});const a=f.s.actors[id];await f.go('CREATOR_NPC_VITALS',{npcId:id,hp:a.maxHp-3,qi:a.qi});const pre=await f.repo.read();const c=cmd(f.s,'NPC_BEAST_HEAL',{npcId:id});f.store.failOn='head/branch-main';await assert.rejects(f.repo.dispatch(c),/INJECTED_STORAGE_FAILURE/);f.store.failOn=null;assert.equal((await f.repo.read()).stateHash,pre.stateHash);const fork=await f.repo.fork({fromRevision:f.s.revision,newBranchId:'care-fork'});await f.go('NPC_BEAST_HEAL',{npcId:id});assert.equal(f.s.actors[id].hp,a.maxHp);assert.equal(f.s.sourceSystems.inventory[P],1);assert.equal((await f.repo.read('care-fork')).state.sourceSystems.inventory[P],2);assert.equal((await f.repo.read('care-fork')).state.npcCombat.resources.holdings[id]?.[P],undefined);await f.go('CREATOR_ITEM',{itemId:P,operation:'remove',quantity:1});await f.go('CREATOR_NPC_VITALS',{npcId:id,hp:1,qi:0});await deny(f.s,'NPC_BEAST_HEAL',{npcId:id},'BEAST_HEALING_UNAVAILABLE');assert.equal((await f.repo.verifyReplay('care-fork')).stateHash,(await f.repo.read('care-fork')).stateHash);await verify(f);});
