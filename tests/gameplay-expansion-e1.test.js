import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {initialState} from '../src/core/rulesets.js';
import {apply,preview,replay} from '../src/core/kernel.js';
import {CampaignRepository,MemoryStorage} from '../src/core/repository.js';
import {clone,hashObject} from '../src/core/crypto.js';
import {CURRENT_TRAVEL_HUBS,CURRENT_TRANSIT_LINKS,EXPANSION_HUBS,EXPANSION_LINKS,TRAVEL_HUBS,TRANSIT_LINKS,travelOptions,planTransitJourney} from '../src/world/travel.js';
import {SWORD_STRIKES,combatEffect,CURRENT_COMBAT_ABILITIES} from '../src/source-systems/combat-effects.js';
import {skillProgress} from '../src/source-systems/training.js';
import {command,hitId} from '../scripts/typed_fixture.mjs';
import {parseExplicitPlayerAction,stageGMProposal,approveGMProposal,gmModelPrompt} from '../src/ai/gm-orchestrator.js';
import {localScheduledNPCs} from '../src/world/npc-autonomy.js';
const A='Amber Brew Village', V='Verdant Exchange', H='Hot Spring Pass', B='Spirit Beast Sanctuary';
const names=Object.keys(SWORD_STRIKES),targetId='npc_001';
const attrs={body:13,agility:13,endurance:13,spirit:13,comprehension:13,presence:11};
const world=JSON.parse(readFileSync(new URL('../worldpack/New World.json',import.meta.url)));
async function go(s,k,p={},over={}){const r=await apply(s,{...command(s,k,p),...over});assert.ok(r.ok,`${k}: ${r.code}`);return r;}
async function step(s,k,p={},over={}){return (await go(s,k,p,over)).nextState;}
async function deny(s,k,p,code,over={}){const before=await hashObject(s);const r=await apply(s,{...command(s,k,p),...over});assert.equal(r.ok,false);assert.equal(r.code,code);assert.equal(r.events.length,0);assert.equal(await hashObject(r.nextState),before);}
async function dispatch(repo,k,p={},over={}){const s=(await repo.read()).state;const r=await repo.dispatch({...command(s,k,p),...over});assert.ok(r.ok,`${k}: ${r.code}`);return r.nextState;}
test('E1-01 all expansion destinations and arrival areas are authored, known, mortal; legacy routes intact',()=>{
 assert.equal(Object.keys(CURRENT_TRAVEL_HUBS).length,16);assert.equal(CURRENT_TRANSIT_LINKS.length,18);
 assert.deepEqual(CURRENT_TRANSIT_LINKS.slice(0,7),TRANSIT_LINKS);for(const [k,v] of Object.entries(TRAVEL_HUBS))assert.equal(CURRENT_TRAVEL_HUBS[k],v);
 for(const [name,area] of Object.entries(EXPANSION_HUBS)){const l=world.locations[name];assert.equal(l.initialKnown,true);assert.equal(world.regions[l.region].realm,'Mortal Realm');assert.ok(Object.hasOwn(l.areas,area));assert.ok(planTransitJourney(A,name));}
 for(const row of EXPANSION_LINKS)assert.ok(Object.isFrozen(row));assert.ok(Object.isFrozen(CURRENT_TRAVEL_HUBS));
});
test('E1-02 planner matches independent Floyd-Warshall cost for every pair; no hidden routes or mutation',()=>{
 const hubs=Object.keys(CURRENT_TRAVEL_HUBS),n=hubs.length,d=Array.from({length:n},(_,i)=>Array.from({length:n},(_,j)=>i===j?0:Infinity));
 for(const [a,b,t,f] of CURRENT_TRANSIT_LINKS){const i=hubs.indexOf(a),j=hubs.indexOf(b);d[i][j]=d[j][i]=t*1000+f;}
 for(let k=0;k<n;k++)for(let i=0;i<n;i++)for(let j=0;j<n;j++)d[i][j]=Math.min(d[i][j],d[i][k]+d[k][j]);
 for(let i=0;i<n;i++)for(let j=0;j<n;j++){const p=planTransitJourney(hubs[i],hubs[j]);assert.equal(p.ticks*1000+p.fare,d[i][j]);assert.equal(p.path[0],hubs[i]);assert.equal(p.path.at(-1),hubs[j]);let cost=0;for(let z=1;z<p.path.length;z++){const a=p.path[z-1],b=p.path[z],row=CURRENT_TRANSIT_LINKS.find(r=>(r[0]===a&&r[1]===b)||(r[1]===a&&r[0]===b));assert.ok(row);cost+=row[2]*1000+row[3];}assert.equal(cost,d[i][j]);}
 for(const name of ['constructor','Abyssal Still Point','Imperial Bath House','invented'])assert.equal(planTransitJourney(A,name),null);
});
test('E1-03 every new link works in both directions, with actual time/fare and semantic replay',async()=>{
 for(const [a,b,t,f] of EXPANSION_LINKS){let s=await initialState();for(const dest of planTransitJourney(A,a).path.slice(1))s=await step(s,'TRAVEL_LOCATION',{toLocation:dest});for(const toLocation of [b,a]){const before=s;const r=await go(s,'TRAVEL_LOCATION',{toLocation});s=r.nextState;assert.equal(s.logicalTick,before.logicalTick+t);assert.equal(s.wallets.pc_001.spirit_stones,before.wallets.pc_001.spirit_stones-f);assert.equal(s.actors.pc_001.areaId,CURRENT_TRAVEL_HUBS[toLocation]);assert.deepEqual(s.actors.npc_001,before.actors.npc_001);assert.deepEqual(await replay(before,r.events),s);}}
});
test('E1-04 expanded transit reviewed GM, wrong area, nonadjacent, insufficient funds, forged event denied',async()=>{
 const repo=new CampaignRepository(new MemoryStorage());await repo.create();let s=await dispatch(repo,'TRAVEL_LOCATION',{toLocation:V});
 await deny(s,'TRAVEL_LOCATION',{toLocation:B},'TRAVEL_LINK_NOT_SUPPORTED');assert.equal(parseExplicitPlayerAction('pergi ke '+B,s),null);assert.ok(travelOptions(s).some(r=>r.toLocation===H&&r.ready));
 const p=parseExplicitPlayerAction('pergi ke '+H,s);assert.equal(p.kind,'TRAVEL_LOCATION');assert.match(gmModelPrompt(s,'pergi ke '+H),/Hot Spring Pass/);
 const review=await stageGMProposal(s,p);assert.ok(review.ok,review.code);assert.equal((await repo.read()).state.revision,s.revision);const r=await approveGMProposal(repo,review);assert.equal(r.nextState.actors.pc_001.locationId,H);const forged=clone(r.events[0]);forged.payload.changes.push({path:['wallets','pc_001','spirit_stones'],op:'set',value:250});delete forged.eventHash;forged.eventHash=await hashObject(forged);await assert.rejects(replay(s,[forged]));
 s=r.nextState;const wrong=await step(s,'MOVE_AREA',{toArea:'The Terraced Springs'});await deny(wrong,'TRAVEL_LOCATION',{toLocation:B},'TRAVEL_DEPARTURE_AREA_REQUIRED');const poor=clone(s);poor.wallets.pc_001.spirit_stones=0;await deny(poor,'TRAVEL_LOCATION',{toLocation:B},'TRAVEL_FUNDS_INSUFFICIENT');
});
test('E1-05 new hubs expose local authored NPCs and preserve save/replay/fork',async()=>{
 const repo=new CampaignRepository(new MemoryStorage());await repo.create();await dispatch(repo,'WORLD_LIFE_ENABLE');let s=(await repo.read()).state;
 for(const dest of planTransitJourney(A,'The Inkwell').path.slice(1))s=await dispatch(repo,'TRAVEL_LOCATION',{toLocation:dest});
 // Authored NPC may be on schedule away from the shop; wait bounded cycle.
 for(let i=0;i<32&&!localScheduledNPCs(s).some(x=>x.name==='Scribe Yun');i++)s=await dispatch(repo,'WAIT',{ticks:1});
 assert.ok(localScheduledNPCs(s).some(x=>x.name==='Scribe Yun'));s=await dispatch(repo,'MEET_NPC',{name:'Scribe Yun'});for(let i=0;i<32&&!localScheduledNPCs(s).some(x=>x.name==='Scribe Yun');i++)s=await dispatch(repo,'WAIT',{ticks:1});s=await dispatch(repo,'WORLD_LIFE_OBSERVE',{npc:'Scribe Yun'});
 const head=await repo.read();assert.equal((await repo.verifyReplay()).stateHash,head.stateHash);
 for(const format of ['v1','v2']){const dest=new CampaignRepository(new MemoryStorage());assert.equal((await dest.importBundle(await repo.exportBundle('branch-main',{format}))).stateHash,head.stateHash);assert.equal((await dest.verifyReplay()).stateHash,head.stateHash);}
 const fork=await repo.fork({fromRevision:0,newBranchId:'before-exploration'});assert.equal(fork.state.actors.pc_001.locationId,A);assert.equal((await repo.read()).stateHash,head.stateHash);
});
let cache;async function swordBase(){cache??=(async()=>{let s=await initialState();s=await step(s,'SOURCE_ATTACH',{storyStart:'The Heavens Take Notice',traits:[],skills:['Sword Art','Qi Circulation','Meditation','Insight']});s=await step(s,'SOURCE_ASSIGN_ATTRIBUTES',{attributes:attrs});s=await step(s,'SOURCE_ENABLE_PROGRESSION');for(const [name,level,kind] of [['Sword Art',10,'SOURCE_TRAIN_EXTENDED'],['Qi Circulation',20,'SOURCE_TRAIN_SKILL'],['Meditation',20,'SOURCE_TRAIN_SKILL'],['Insight',12,'SOURCE_TRAIN_SKILL']])while(skillProgress(s.sourceSystems.training?.[name]?.sessions??0).level<level)s=await step(s,kind,{name});for(const name of names)s=await step(s,'SOURCE_LEARN_ABILITY',{name});return s;})();return clone(await cache);}
test('E1-06 four new sword strikes use exact source requirements, bonuses and cooldown, no extra grants',()=>{
 assert.equal(CURRENT_COMBAT_ABILITIES.length,17);assert.equal(names.length,4);for(const name of names){const a=world.abilities[name],e=combatEffect(name);assert.equal(e.bonus,a.bonus);assert.equal(e.masterySkill,'Sword Art');assert.ok(a.requirements.some(r=>r.variable==='Qi'));assert.equal(e.requiresPower,true);assert.ok(Object.isFrozen(e));}
});
test('E1-07 all four sword techniques consume source Qi, deal single-target damage, preserve replay and gear',async()=>{
 let s=await swordBase();await deny(s,'COMBAT_CAST',{name:names[0],targetId},'GENERALIZED_COMBAT_POWER_REQUIRED');s=await step(s,'COMBAT_POWER_ENABLE');await deny(s,'COMBAT_CAST',{name:names[0],targetId},'SOURCE_BLADE_NOT_EQUIPPED');s=await step(s,'SOURCE_EQUIP',{itemId:'Iron Practice Sword'});
 for(const name of names){const r=await go(s,'COMBAT_CAST',{name,targetId},{commandId:await hitId(s)});assert.equal(s.actors.pc_001.qi-r.nextState.actors.pc_001.qi,world.abilities[name].requirements.find(x=>x.variable==='Qi').amount);assert.ok(r.nextState.actors.npc_001.hp<s.actors.npc_001.hp);assert.equal(r.nextState.actors.npc_001.meridianIntegrity,s.actors.npc_001.meridianIntegrity);assert.deepEqual(r.nextState.sourceSystems.inventory,s.sourceSystems.inventory);assert.deepEqual(await replay(s,r.events),r.nextState);await deny(r.nextState,'COMBAT_CAST',{name,targetId},'ABILITY_COOLDOWN');}
});
test('E1-08 miss spends Qi; upward immunity and nonlocal target enforced; cost-only historical action unchanged',async()=>{
 let s=await swordBase();s=await step(s,'COMBAT_POWER_ENABLE');s=await step(s,'SOURCE_EQUIP',{itemId:'Iron Practice Sword'});const name=names[0];const r=await go(s,'COMBAT_CAST',{name,targetId},{commandId:await hitId(s,1)});assert.equal(r.nextState.actors.npc_001.hp,s.actors.npc_001.hp);assert.equal(r.nextState.actors.pc_001.qi,s.actors.pc_001.qi-10);
 const strong=clone(s);strong.actors.npc_001.realmId='Core Formation';const high=await go(strong,'COMBAT_CAST',{name,targetId},{commandId:await hitId(strong)});assert.equal(high.nextState.actors.npc_001.hp,strong.actors.npc_001.hp);const away=await step(s,'TRAVEL_LOCATION',{toLocation:V});await deny(away,'COMBAT_CAST',{name,targetId},'OUT_OF_RANGE');const cost=await go(s,'SOURCE_ACTIVATE_ABILITY',{name});assert.equal(cost.nextState.actors.npc_001.hp,s.actors.npc_001.hp);assert.deepEqual(await replay(s,cost.events),cost.nextState);
});
