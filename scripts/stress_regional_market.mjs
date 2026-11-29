import assert from 'node:assert/strict';
import {initialState} from '../src/core/rulesets.js';
import {apply,replay,assertState,preview} from '../src/core/kernel.js';
import {CampaignRepository,MemoryStorage} from '../src/core/repository.js';
import {clone,canonical} from '../src/core/crypto.js';
import {changes} from '../src/core/state-patch.js';
import {sealEvent} from '../src/core/event-contracts.js';
import {getCharacterStart} from '../src/source-systems/character-starts.js';
import {localScheduledNPCs} from '../src/world/npc-autonomy.js';
import {routeWithinLocation} from '../src/world/geography.js';
import {WORLD_EXPEDITION_LOCATIONS as LOCATIONS} from '../src/world/world-expedition-map.js';
import {regionalFoodBalance,regionalAgricultureView} from '../src/world/regional-agriculture.js';
import {regionalMarketView,grainCustody,grainPrices,GRAIN_ROUTE,FARM,MARKET,FARMER,MERCHANT,TRANSIT_TICKS,FARM_CAP,MARKET_CAP,CARGO_CAP,MARKET_OPENING_CASH,FARM_PRICE,advanceRegionalMarket} from '../src/world/regional-market.js';
import {composeNarratorContext} from '../src/world/context.js';
import {worldDirectorView} from '../src/world/world-director.js';
import {npcCombatCandidates} from '../src/world/npc-combat.js';
const seed='0123456789abcdef0123456789abcdef';
const cmd=(s,kind,payload={},extra={})=>({commandId:`market_${s.revision}_${kind}`,actorId:'pc_001',origin:'manual-ui',campaignId:s.campaignId,branchId:s.branchId,expectedRevision:s.revision,kind,payload,...extra});
export async function fixture({repo=null,enable=true,fill=true}={}){
 let s=repo?(await repo.create({campaignId:'regional-market',seed})).state:await initialState({campaignId:'regional-market',seed}),genesis=clone(s),events=[];
 const f={get s(){return s},genesis,events,async go(kind,payload={},extra={}){const c=cmd(s,kind,payload,extra),before=canonical(s),r=repo?await repo.dispatch(c):await apply(s,c);assert.equal(r.ok,true,kind+': '+r.code);assert.equal(canonical(s),before);s=r.nextState;events.push(...r.events);if(s.regionalMarket)conserve(s);return {r,c};}};
 const p=getCharacterStart('A Field to Tend');await f.go('CHARACTER_CREATE',{storyStart:p.name,displayName:'Grain trader',traits:p.requiredTraits,skills:[],attributes:{body:13,agility:13,endurance:13,spirit:13,comprehension:13,presence:11},locationId:p.locationId,areaId:p.areaId});
 if(enable){await f.go('WORLD_EXPEDITION_ENABLE');await f.go('NPC_NETWORK_ENABLE');await f.go('REGIONAL_AGRICULTURE_ENABLE');await f.go('REGIONAL_MARKET_ENABLE');if(fill)await fillFarm(f);}
 return f;
}
const wait=(f,ticks)=>f.go('WAIT',{ticks});
export async function fillFarm(f){for(let i=0;i<6;i++)await wait(f,960);assert.equal(custody(f).farm,FARM_CAP);}
const custody=f=>grainCustody(f.s.regionalMarket);
const price=f=>grainPrices(custody(f).market);
const farmBuy=(f,quantity=1)=>f.go('REGIONAL_GRAIN_FARM_BUY',{quantity,unitPrice:FARM_PRICE});
const buy=(f,quantity=1)=>f.go('REGIONAL_GRAIN_BUY',{quantity,unitPrice:price(f).ask});
const sell=(f,quantity=1)=>f.go('REGIONAL_GRAIN_SELL',{quantity,unitPrice:price(f).bid});
async function deny(s,kind,payload={},code,extra={}){const before=canonical(s),r=await apply(s,cmd(s,kind,payload,extra));assert.equal(r.ok,false,kind);if(code)assert.equal(r.code,code);assert.equal(canonical(s),before);assert.equal(canonical(r.nextState),before);assert.deepEqual(r.events,[]);}
async function move(f,area){const p=f.s.actors.pc_001;if(p.areaId===area)return;const route=routeWithinLocation(p.locationId,p.areaId,area);assert.ok(route?.length,`${p.locationId}/${p.areaId} -> ${area}`);for(const a of route.slice(1))await f.go('MOVE_AREA',{toArea:a});}
async function meet(f,name){for(let i=0;i<64;i++){if(localScheduledNPCs(f.s,{limit:32}).some(n=>n.name===name)){await f.go('MEET_NPC',{name});return;}await wait(f,1);}throw Error('NPC absent '+name);}
async function dispatch(f,quantity=8){await move(f,'farmhouse');if(!f.s.npcMemory?.contacts[FARMER])await meet(f,FARMER);for(let i=0;i<64;i++){if(localScheduledNPCs(f.s,{limit:32}).some(n=>n.name===FARMER))return f.go('REGIONAL_GRAIN_DISPATCH',{quantity});await wait(f,1);}throw Error('farmer absent');}
async function travel(f,to){const from=GRAIN_ROUTE.indexOf(f.s.actors.pc_001.locationId),end=GRAIN_ROUTE.indexOf(to);assert.ok(from>=0&&end>=0);for(let i=from;i!==end;){const entry=LOCATIONS[GRAIN_ROUTE[i]].entryArea;if(entry)await move(f,entry);i+=Math.sign(end-from);await f.go('WORLD_EXPEDITION_TRAVEL',{toLocation:GRAIN_ROUTE[i]});}}
async function market(f,quantity=8){await dispatch(f,quantity);await travel(f,MARKET);await meet(f,MERCHANT);assert.equal(custody(f).market,quantity);}
function conserve(s){const x=s.regionalMarket,b=grainCustody(x),gross=regionalFoodBalance(s.regionalAgriculture,'Central Plains');assert.equal(b.farm+b.transit+b.market+b.cargo,x.diverted);assert.equal(gross.initial+gross.production,gross.stock+gross.consumed+(gross.waste-x.diverted)+b.farm+b.transit+b.market+b.cargo);assert.ok(b.farm>=0&&b.farm<=FARM_CAP&&b.market>=0&&b.market+b.transit<=MARKET_CAP&&b.cargo>=0&&b.cargo<=CARGO_CAP&&b.cash>=0);assert.equal(MARKET_OPENING_CASH+x.revenue-x.refunds,b.cash);}
function assets(s){return [s.wallets,s.inventories,s.sourceSystems.inventory];}

async function run(){
 const f=await fixture();await f.go('CREATOR_CURRENCY',{currency:'spirit_stones',operation:'add',amount:10000});
 const initial=f.s.wallets.pc_001.spirit_stones+MARKET_OPENING_CASH;let checks=0,projections=0,denials=0;
 function audit(){const b=custody(f),x=f.s.regionalMarket,g=regionalFoodBalance(f.s.regionalAgriculture,'Central Plains');assert.equal(b.cash+b.farmCash+f.s.wallets.pc_001.spirit_stones,initial);assert.equal(g.initial+g.production,g.stock+g.consumed+g.waste);assert.equal(b.farm+b.market+b.transit+b.cargo,x.diverted);checks++;const v=regionalMarketView(f.s);assert.equal(v.cargo,b.cargo);if(![FARM,MARKET].includes(f.s.actors.pc_001.locationId))assert.equal(v.local,null);projections++;}
 await meet(f,FARMER);await farmBuy(f,4);await dispatch(f,4);audit();await travel(f,MARKET);await meet(f,MERCHANT);await sell(f,4);audit();
 for(let i=0;i<100;i++){
  await buy(f,4);audit();await sell(f,4);audit();
  await deny(f.s,'REGIONAL_GRAIN_SELL',{quantity:1,unitPrice:price(f).bid},'REGIONAL_MARKET_CARGO_STOCK');denials++;
  if(i%10===0){await f.go('REGIONAL_MARKET_PAUSE',{paused:true});await wait(f,960);await f.go('REGIONAL_MARKET_PAUSE',{paused:false});audit();}
 }
 await travel(f,FARM);await meet(f,FARMER);await dispatch(f,4);await wait(f,101);audit();await wait(f,1);audit();await travel(f,MARKET);await meet(f,MERCHANT);await buy(f,2);audit();
 for(let i=0;i<20;i++){await wait(f,960);audit();const v=composeNarratorContext(f.s,{query:'grain market',budgetTokens:1600});assert.ok(v.text);worldDirectorView(f.s,{focus:'economy'});projections+=2;}
 const verified=await replay(f.genesis,f.events);assert.deepEqual(verified,f.s);return {commits:f.s.revision,ticks:f.s.logicalTick,checks,projections,denials,ledgerBytes:JSON.stringify(f.s.regionalMarket).length,head:f.s.eventHeadHash,custody:custody(f)};
}
const first=await run(),second=await run();assert.deepEqual(first,second);console.log(JSON.stringify({pass:true,identicalRuns:2,first,second},null,2));
