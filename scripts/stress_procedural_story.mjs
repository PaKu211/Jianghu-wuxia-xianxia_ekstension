import assert from 'node:assert/strict';
import {initialState} from '../src/core/rulesets.js';
import {apply,replay,assertState} from '../src/core/kernel.js';
import {CampaignRepository,MemoryStorage} from '../src/core/repository.js';
import {canonical,clone} from '../src/core/crypto.js';
import {changes} from '../src/core/state-patch.js';
import {sealEvent} from '../src/core/event-contracts.js';
import {getCharacterStart} from '../src/source-systems/character-starts.js';
import {localScheduledNPCs} from '../src/world/npc-autonomy.js';
import {routeWithinLocation} from '../src/world/geography.js';
import {WORLD_EXPEDITION_LOCATIONS as LOCATIONS} from '../src/world/world-expedition-map.js';
import {GRAIN_ROUTE,FARM,MARKET,FARMER,MERCHANT,grainCustody,grainPrices} from '../src/world/regional-market.js';
import {proceduralStoryView,STORY_CAP,STORY_INTERVAL,OFFER_TICKS,ARC_TICKS,advanceProceduralStory} from '../src/world/procedural-story.js';
import {composeNarratorContext} from '../src/world/context.js';
import {worldDirectorView} from '../src/world/world-director.js';
import {regionalFoodBalance} from '../src/world/regional-agriculture.js';
const seed='0123456789abcdef0123456789abcdef';
const cmd=(s,kind,payload={},extra={})=>({commandId:`story_${s.revision}_${kind}`,actorId:'pc_001',origin:'manual-ui',campaignId:s.campaignId,branchId:s.branchId,expectedRevision:s.revision,kind,payload,...extra});
export async function fixture({repo=null,story='A Field to Tend',activate=true,market=true}={}){
 let s=repo?(await repo.create({campaignId:'procedural-story',seed})).state:await initialState({campaignId:'procedural-story',seed}),genesis=clone(s),events=[];
 const f={get s(){return s},genesis,events,async go(kind,payload={},extra={}){const c=cmd(s,kind,payload,extra),before=canonical(s),r=repo?await repo.dispatch(c):await apply(s,c);assert.ok(r.ok,kind+': '+r.code);assert.equal(canonical(s),before);s=r.nextState;events.push(...r.events);return {r,c};}};
 const p=getCharacterStart(story);await f.go('CHARACTER_CREATE',{storyStart:p.name,displayName:'Story traveler',traits:p.requiredTraits,skills:[],attributes:{body:13,agility:13,endurance:13,spirit:13,comprehension:13,presence:11},locationId:p.locationId,areaId:p.areaId});
 if(activate){await f.go('WORLD_EXPEDITION_ENABLE');await f.go('NPC_NETWORK_ENABLE');await f.go('REGIONAL_AGRICULTURE_ENABLE');if(market)await f.go('REGIONAL_MARKET_ENABLE');}return f;
}
const wait=(f,ticks)=>f.go('WAIT',{ticks});const active=f=>proceduralStoryView(f.s).active;const ledger=f=>f.s.proceduralStory;
const storyEnable=f=>f.go('PROCEDURAL_STORY_ENABLE');const action=(f,k)=>f.go('PROCEDURAL_STORY_'+k,{storyId:active(f).id});
const assets=s=>[s.wallets,s.inventories,s.sourceSystems.inventory,s.regionalMarket];
async function deny(s,kind,payload={},code,extra={}){const old=canonical(s),r=await apply(s,cmd(s,kind,payload,extra));assert.equal(r.ok,false,kind);if(code)assert.equal(r.code,code);assert.equal(canonical(s),old);assert.equal(canonical(r.nextState),old);assert.deepEqual(r.events,[]);}
async function move(f,area){const p=f.s.actors.pc_001;if(p.areaId===area)return;const route=routeWithinLocation(p.locationId,p.areaId,area);assert.ok(route?.length,`${p.locationId}/${p.areaId} -> ${area}`);for(const a of route.slice(1))await f.go('MOVE_AREA',{toArea:a});}
async function present(f,name){for(let i=0;i<64;i++){if(localScheduledNPCs(f.s,{limit:32}).some(n=>n.name===name))return;await wait(f,1);}throw Error('NPC absent '+name);}
async function meet(f,name){await present(f,name);await f.go('MEET_NPC',{name});}
async function travel(f,to){const from=GRAIN_ROUTE.indexOf(f.s.actors.pc_001.locationId),end=GRAIN_ROUTE.indexOf(to);assert.ok(from>=0&&end>=0);for(let i=from;i!==end;){const entry=LOCATIONS[GRAIN_ROUTE[i]].entryArea;if(entry)await move(f,entry);i+=Math.sign(end-from);await f.go('WORLD_EXPEDITION_TRAVEL',{toLocation:GRAIN_ROUTE[i]});}}
async function fill(f){for(let i=0;i<6;i++)await wait(f,960);}
async function farmReady(f){await fill(f);await move(f,'farmhouse');await meet(f,FARMER);}
async function offer(f){await storyEnable(f);await wait(f,STORY_INTERVAL);await present(f,FARMER);if(!active(f))await wait(f,1);assert.equal(active(f)?.kind,'freight');}
async function dispatch(f,q=4){await present(f,FARMER);await f.go('REGIONAL_GRAIN_DISPATCH',{quantity:q});}
const context=(f,budgetTokens=4000)=>composeNarratorContext(f.s,{query:'I look around quietly',budgetTokens}).text;

async function run(){
 const f=await fixture();await farmReady(f);await offer(f);await action(f,'ACCEPT');await dispatch(f,4);await travel(f,MARKET);await meet(f,MERCHANT);await action(f,'OBSERVE');await f.go('CREATOR_CURRENCY',{currency:'spirit_stones',operation:'add',amount:1000});
 const total=f.s.wallets.pc_001.spirit_stones+grainCustody(f.s.regionalMarket).cash+grainCustody(f.s.regionalMarket).farmCash;
 let completed=1,dismissed=0,expired=0,denials=0,checks=0,maxLedger=0,projections=0;
 for(let i=0;i<80;i++){
  await present(f,MERCHANT);await f.go('REGIONAL_GRAIN_BUY',{quantity:1,unitPrice:grainPrices(grainCustody(f.s.regionalMarket).market).ask});await wait(f,96);await present(f,MERCHANT);if(!active(f))await wait(f,1);assert.equal(active(f).kind,'sale');
  if(i%5===0){await action(f,'DISMISS');dismissed++;}
  else if(i%5===1){await wait(f,OFFER_TICKS);assert.equal(active(f),null);expired++;}
  else{await action(f,'ACCEPT');await deny(f.s,'PROCEDURAL_STORY_OBSERVE',{storyId:active(f).id},'PROCEDURAL_STORY_NOT_OBSERVABLE');denials++;completed++;}
  await present(f,MERCHANT);await f.go('REGIONAL_GRAIN_SELL',{quantity:1,unitPrice:grainPrices(grainCustody(f.s.regionalMarket).market).bid});assert.equal(active(f),null);
  const b=grainCustody(f.s.regionalMarket);assert.equal(b.cash+b.farmCash+f.s.wallets.pc_001.spirit_stones,total);assert.equal(b.farm+b.market+b.transit+b.cargo,f.s.regionalMarket.diverted);checks+=2;
  assert.ok(ledger(f).records.length<=STORY_CAP);maxLedger=Math.max(maxLedger,JSON.stringify(ledger(f)).length);context(f,1600);worldDirectorView(f.s,{focus:'story'});projections+=2;
  if(i%10===0){await f.go('PROCEDURAL_STORY_PAUSE',{paused:true});await wait(f,960);await f.go('PROCEDURAL_STORY_PAUSE',{paused:false});}
 }
 assert.deepEqual(await replay(f.genesis,f.events),f.s);return {commits:f.s.revision,ticks:f.s.logicalTick,completed,dismissed,expired,denials,checks,projections,maxLedger,retained:ledger(f).records.length,head:f.s.eventHeadHash};
}
const first=await run(),second=await run();assert.deepEqual(first,second);console.log(JSON.stringify({pass:true,identicalRuns:2,first,second},null,2));
