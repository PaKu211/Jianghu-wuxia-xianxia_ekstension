/** Deterministic actual quest tour plus independent incremental regional stock oracle. */
import assert from 'node:assert/strict';
import {performance} from 'node:perf_hooks';
import {regionalFoodBalance,regionalAgricultureView,FOOD_REGIONS,FOOD_CYCLE,ADOPTION_YIELDS} from '../src/world/regional-agriculture.js';
import {initialState} from '../src/core/rulesets.js';
import {apply,replay,assertState} from '../src/core/kernel.js';
import {canonical,hashObject,clone} from '../src/core/crypto.js';
import {getCharacterStart} from '../src/source-systems/character-starts.js';
import {WORLD_EXPEDITION_LOCATIONS as locations} from '../src/world/world-expedition-map.js';
import {WORLD_EXPEDITION_LINKS as links} from '../src/world/world-expedition-network.js';
import {routeWithinLocation} from '../src/world/geography.js';
import {localScheduledNPCs} from '../src/world/npc-autonomy.js';
import {TRIGGER_QUEST_CATALOG as catalog} from '../src/world/trigger-quest-catalog.js';
import {questResolutionView,BLIGHT_CHOICES,BLIGHT_REWARD} from '../src/world/quest-resolution.js';
import {triggerQuestsView} from '../src/world/trigger-quests.js';
import {worldDirectorView} from '../src/world/world-director.js';
import {composeNarratorContext} from '../src/world/context.js';
const seed='0123456789abcdef0123456789abcdef';
function path(start,to){const q=[[start]],seen=new Set([start]);while(q.length){const p=q.shift(),n=p.at(-1);if(n===to)return p;for(const e of links){const x=e.from===n?e.to:e.to===n?e.from:null;if(x&&!seen.has(x)&&locations[x].realm===locations[start].realm){seen.add(x);q.push([...p,x]);}}}throw Error('NO_ROUTE');}
async function run(choice){const begin=performance.now(),genesis=await initialState({campaignId:'agriculture-stress',seed});let s=clone(genesis),events=[],denials=0,projections=0,accountingChecks=0;
 const oracle=Object.fromEntries(Object.entries(FOOD_REGIONS).map(([region,p])=>[region,{stock:p.initial,production:0,demand:0,consumed:0,waste:0,unmet:0,cycles:0}]));let activeTicks=0,adoption=null;
 function checkBalance(before){const ledger=s.regionalAgriculture;if(!ledger)return;
  if(before.regionalAgriculture&&!before.regionalAgriculture.paused&&!ledger.paused)activeTicks+=s.logicalTick-before.logicalTick;
  assert.equal(ledger.activeTicks,activeTicks);
  const v=s.questResolution?.records.find(r=>r.questId==='Spirit Grain Blight')?.trial;
  if(!adoption&&!ledger.paused&&v?.verified){adoption={atCycle:Math.ceil(activeTicks/FOOD_CYCLE),choice:v.intervention.choice};assert.equal(ledger.adoption.activeTick,activeTicks);}
  for(const [region,p] of Object.entries(FOOD_REGIONS)){const o=oracle[region];const target=Math.floor(activeTicks/FOOD_CYCLE);while(o.cycles<target){const y=region==='Everspring Basin'&&adoption&&o.cycles>=adoption.atCycle?ADOPTION_YIELDS[adoption.choice]:p.yield;o.production+=y;o.stock+=y;o.demand+=p.demand;const eat=Math.min(o.stock,p.demand);o.stock-=eat;o.consumed+=eat;o.unmet+=p.demand-eat;const waste=Math.max(0,o.stock-p.capacity);o.stock-=waste;o.waste+=waste;o.cycles++;}const b=regionalFoodBalance(ledger,region);for(const key of Object.keys(o))assert.equal(b[key],o[key],region+'/'+key);assert.equal(b.initial+b.production,b.stock+b.consumed+b.waste);assert.equal(b.demand,b.consumed+b.unmet);accountingChecks++;}
 }
 async function go(kind,payload={},ok=true){const prev=s,old=canonical(s),r=await apply(s,{commandId:`stress_${s.revision}_${kind}`,actorId:'pc_001',origin:'manual-ui',campaignId:s.campaignId,branchId:s.branchId,expectedRevision:s.revision,kind,payload});assert.equal(r.ok,ok,kind+': '+r.code);assert.equal(canonical(s),old);if(ok){events.push(...r.events);s=r.nextState;checkBalance(prev);}else{denials++;assert.equal(canonical(r.nextState),old);assert.equal(r.events.length,0);}}
 async function move(to){const p=s.actors.pc_001;if(!to||p.areaId===to)return;const route=routeWithinLocation(p.locationId,p.areaId,to);assert.ok(route);for(const a of route.slice(1))await go('MOVE_AREA',{toArea:a});}
 async function travel(to){for(const loc of path(s.actors.pc_001.locationId,to).slice(1)){await move(locations[s.actors.pc_001.locationId].entryArea);await go('WORLD_EXPEDITION_TRAVEL',{toLocation:loc});}}
 async function meet(name,area){await move(area);for(let i=0;i<64;i++){if(localScheduledNPCs(s,{limit:32}).some(n=>n.name===name)){await go('MEET_NPC',{name});return;}await go('WAIT',{ticks:1});}throw Error('CONTACT_NOT_AVAILABLE');}
 const p=getCharacterStart('Awakening in Foreign Flesh');await go('CHARACTER_CREATE',{storyStart:p.name,displayName:'Stress researcher',traits:p.requiredTraits,skills:[],attributes:{body:13,agility:13,endurance:13,spirit:13,comprehension:13,presence:11},locationId:p.locationId,areaId:p.areaId});await go('WORLD_EXPEDITION_ENABLE');await go('REGIONAL_AGRICULTURE_ENABLE');await go('TRIGGER_QUESTS_ENABLE');await go('WAIT',{ticks:3});const assets={wallets:clone(s.wallets),inventory:clone(s.sourceSystems.inventory),tracked:clone(s.sourceSystems.tracked)};
 const get=id=>s.triggerQuests.records.find(r=>r.questId===id);
 const names={'Farmer Soo-Jin':'Garden of Ages','Arena Champion Ryu':'Grand Arena','Beggar King Ryeon':'Main Bazaar'};
 // Each rule is reached through real location travel. Complete all ten preparation receipts.
 for(const d of [catalog[1],catalog[3],catalog[0],catalog[2],catalog[5],catalog[4]]){
  if(!get(d.quest.id)){const cond=d.conditions.find(c=>c.type==='party-location');await travel(cond?.value??d.quest.location);if(!get(d.quest.id))await go('WAIT',{ticks:3});}
  assert.equal(get(d.quest.id).status,'offered');await go('TRIGGER_QUEST_ACCEPT',{questId:d.quest.id});for(const o of d.quest.preparation){await travel(o.location);if(o.kind==='survey'){await move(o.area);await go('WAIT',{ticks:12});await go('WORLD_EXPEDITION_SURVEY');}else await meet(o.name,names[o.name]);}assert.equal(get(d.quest.id).status,'prepared');await go('TRIGGER_QUEST_ACCEPT',{questId:d.quest.id},false);
  if(d.quest.id==='Spirit Grain Blight'){
   async function farmer(){await move('Garden of Ages');for(let j=0;j<64;j++){if(localScheduledNPCs(s,{limit:32}).some(n=>n.name==='Farmer Soo-Jin'))return;await go('WAIT',{ticks:1});}throw Error('FARMER_MISSING');}
   await farmer();await go('QUEST_BLIGHT_INSPECT');await go('QUEST_BLIGHT_INTERVENE',{choice});await go('QUEST_BLIGHT_CLAIM',{},false);await go('WAIT',{ticks:32});await farmer();await go('QUEST_BLIGHT_VERIFY');await farmer();await go('QUEST_BLIGHT_CLAIM');await go('QUEST_BLIGHT_CLAIM',{},false);
  }
  while(questResolutionView(s).find(r=>r.id===d.quest.id).nextObjective){const objectiveId=questResolutionView(s).find(r=>r.id===d.quest.id).nextObjective;await go('QUEST_RESOLUTION_ATTEST',{questId:d.quest.id,objectiveId});}

 }
 assert.equal(s.triggerQuests.records.length,6);assert.equal(s.triggerQuests.records.reduce((n,r)=>n+r.evidence.length,0),10);
 for(let i=0;i<500;i++){
  if(i%25===0)await go('REGIONAL_AGRICULTURE_PAUSE',{paused:!s.regionalAgriculture.paused});else await go('WAIT',{ticks:(i*97)%1000+1});
  if(i%5===0){const before=canonical(s);regionalAgricultureView(s);questResolutionView(s);triggerQuestsView(s);worldDirectorView(s,{focus:'story'});composeNarratorContext(s,{query:'I observe the countryside',budgetTokens:1400});assert.equal(canonical(s),before);projections+=5;}
  if(i%20===0){await go('TRIGGER_QUEST_ABANDON',{questId:catalog[0].quest.id},false);await go('QUEST_BLIGHT_CLAIM',{},false);}
  if(i%50===0){await go('QUEST_RESOLUTION_RETRACT',{questId:'Spirit Grain Blight',objectiveId:'save_the_basin'});await go('QUEST_RESOLUTION_ATTEST',{questId:'Spirit Grain Blight',objectiveId:'save_the_basin'});}
 }
 assets.wallets.pc_001.spirit_stones+=BLIGHT_REWARD-BLIGHT_CHOICES[choice].stones;assert.deepEqual(s.wallets,assets.wallets);assert.equal(s.questResolution.records.length,6);assert.equal(s.questResolution.records.reduce((n,r)=>n+r.objectives.length,0),12);assert.deepEqual(s.sourceSystems.inventory,assets.inventory);assert.deepEqual(s.sourceSystems.tracked,assets.tracked);assert.equal(s.triggerQuests.records.length,6);assert.equal(s.triggerQuests.records.reduce((n,r)=>n+r.evidence.length,0),10);assertState(s);assert.deepEqual(await replay(genesis,events),s);
 assert.equal(s.regionalAgriculture.adoption.choice,choice);return {choice,accountingChecks,activeTicks,foodBalances:Object.keys(FOOD_REGIONS).map(region=>regionalFoodBalance(s.regionalAgriculture,region)),localPayment:BLIGHT_REWARD,objectiveReceipts:12,commits:events.length,ticks:s.logicalTick,offers:s.triggerQuests.records.length,prepared:s.triggerQuests.records.filter(r=>r.status==='prepared').length,receipts:10,denials,projections,head:await hashObject(s),eventHead:s.eventHeadHash,ledgerBytes:Buffer.byteLength(canonical(s.regionalAgriculture)),elapsedMs:Math.round(performance.now()-begin)};}
const results=[];for(const choice of Object.keys(BLIGHT_CHOICES)){const a=await run(choice),b=await run(choice);const stable=({elapsedMs,...r})=>r;assert.deepEqual(stable(a),stable(b));results.push(a,b);}console.log(JSON.stringify({pass:true,deterministic:true,runs:results},null,2));
