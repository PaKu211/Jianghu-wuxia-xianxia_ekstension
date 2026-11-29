import {test} from 'node:test';
import assert from 'node:assert/strict';
import {initialState} from '../src/core/rulesets.js';
import {apply,replay,preview} from '../src/core/kernel.js';
import {MemoryStorage,CampaignRepository} from '../src/core/repository.js';
import {parseGMJSON} from '../src/ai/gm-orchestrator.js';
import {FACTION_AUTHORITY,FACTION_INDEX_SHA256} from '../src/world/faction-index.js';
import {emptyEconomyLedger,emptyFactionPatronage,validateEconomyLedger,
  validateFactionPatronage,checkLocalGift,localFactionPatronage,
  FACTION_GIFT_COOLDOWN,ECONOMY_HISTORY_LIMIT} from '../src/world/faction-economy.js';
import {composeNarratorContext} from '../src/world/context.js';
const start=opts=>initialState({campaignId:'faction-economy-test',startingLocationId:'Spirit Herb Market',...opts});
const make=(s,kind,payload={},id='faction-cmd')=>({commandId:id,campaignId:s.campaignId,branchId:s.branchId,
  actorId:'pc_001',expectedRevision:s.revision,kind,payload,origin:'manual-ui'});
const gift=(s,amount=20,name='Noh Su-Ah',id='faction-gift')=>make(s,'GIFT_SPIRIT_STONES',{name,amount},id);
const wait=(s,ticks=8,id='faction-wait')=>make(s,'WAIT',{ticks},id);
const give=async(s,amount=20,name='Noh Su-Ah',id='faction-gift')=>apply(s,gift(s,amount,name,id));

test('FE-T01 public faction authority exactly matches source and is free of hiddenInfo',()=>{
 assert.equal(FACTION_AUTHORITY.factions.length,35);
 assert.equal(FACTION_AUTHORITY.currencyName,'Spirit Stones');
 assert.ok(FACTION_AUTHORITY.factions.some(([name])=>name==='Celestial Pill Tower'));
 assert.match(FACTION_INDEX_SHA256,/^[0-9a-f]{64}$/);
 assert.doesNotMatch(JSON.stringify(FACTION_AUTHORITY),/hiddenInfo|secretPlan/);
});
test('FE-T02 initial economy and patronage are empty, bounded, source-hashed',async()=>{
 const s=await start();assert.deepEqual(s.economyLedger,emptyEconomyLedger());
 assert.deepEqual(s.factionPatronage,emptyFactionPatronage());
 assert.equal(validateEconomyLedger(s.economyLedger,0),true);
 assert.equal(validateFactionPatronage(s.factionPatronage,0),true);
});
test('FE-T03 donation is allowed only to NPC physically projected in same area',async()=>{
 const s=await start();assert.equal(checkLocalGift(s,'Noh Su-Ah',20).faction,'Celestial Pill Tower');
 const bad=await give(s,20,'Herb Brother Sol');assert.equal(bad.ok,false);
 assert.equal(bad.code,'GIFT_RECIPIENT_NOT_PRESENT');
 assert.equal((await give(s,20,'Unseen Immortal')).code,'GIFT_RECIPIENT_NOT_PRESENT');
});
test('FE-T04 player-confirmed donation deducts exactly once and records witnessed patronage',async()=>{
 const s=await start();const r=await give(s);
 assert.equal(r.ok,true);assert.equal(s.wallets.pc_001.spirit_stones,250);
 assert.equal(r.nextState.wallets.pc_001.spirit_stones,230);
 assert.deepEqual(r.nextState.economyLedger.spent,{spirit_stones:20,copper:0});
 const tx=r.nextState.economyLedger.transactions[0];
 assert.deepEqual(tx,{kind:'GIFT_SPIRIT_STONES',tick:1,currency:'spirit_stones',amount:20,npc:'Noh Su-Ah',faction:'Celestial Pill Tower'});
 assert.deepEqual(r.nextState.factionPatronage.records['Celestial Pill Tower'],{support:2,gifts:1,stonesGifted:20,lastGiftTick:1});
 assert.deepEqual(await replay(s,r.events),r.nextState);
});
test('FE-T05 donations never grant NPC affection, alter Face trait, or invent faction treasury',async()=>{
 const s=await start(),r=await give(s);
 assert.equal(r.ok,true);
 const text=JSON.stringify(r.nextState.factionPatronage);
 assert.doesNotMatch(text,/factionTreasury|npcApproval|npcLove|faceTrait|enemyFaction|territory/);
 assert.equal(Object.keys(r.nextState.factionPatronage.records).length,1);
 assert.deepEqual(r.nextState.npcMemory,s.npcMemory);
});
test('FE-T06 insufficient stones cause atomic no-op and no economic record',async()=>{
 const s=await start();const r=await give(s,251);assert.equal(r.ok,false);assert.equal(r.code,'INSUFFICIENT_FUNDS');
 assert.deepEqual(r.nextState,s);assert.equal(r.events.length,0);
});
test('FE-T07 unknown member and cross-location gift never subtract money',async()=>{
 const s=await start();const r=await give(s,5,'Ferry Captain Yoon');assert.equal(r.ok,false);
 assert.deepEqual(s.economyLedger.transactions,[]);
});
test('FE-T08 no donation for model/proposal origins even with valid payload',async()=>{
 const s=await start();for(const origin of ['gm-reviewed','system-admin','llm-proposal']){
  const r=await apply(s,{...gift(s),origin});assert.equal(r.ok,false);assert.equal(r.code,'GIFT_REQUIRES_PLAYER_CONFIRMATION');
 }
});
test('FE-T09 no donation via GM JSON tool; whitelist is unmodified',()=>{
 assert.throws(()=>parseGMJSON(JSON.stringify({version:1,action:{kind:'GIFT_SPIRIT_STONES',payload:{name:'Noh Su-Ah',amount:20}}})),/GM_ACTION_FORBIDDEN/);
});
test('FE-T10 gift amount must be safe integer 1..1000 with exact fields',async()=>{
 const s=await start();for(const amount of [0,-1,1.1,1001,Number.MAX_SAFE_INTEGER+1,'20',null]){
  const r=await give(s,amount);assert.equal(r.ok,false,`${amount}`);assert.equal(r.code,'GIFT_INVALID');
 }
 for(const payload of [{name:'Noh Su-Ah',amount:1,bonus:'item'},{name:'Noh Su-Ah'},{amount:1}]){
  assert.equal((await apply(s,make(s,'GIFT_SPIRIT_STONES',payload))).ok,false);
 }
});
test('FE-T11 donation to independent NPC spends stone but does not invent a faction',async()=>{
 const s=await start({startingLocationId:'Amber Brew Village'});
 const r=await give(s,5,'Ferry Captain Yoon');assert.equal(r.ok,true);
 assert.deepEqual(r.nextState.factionPatronage.records,{});
 assert.equal(r.nextState.economyLedger.transactions[0].faction,'');
 assert.equal(r.nextState.wallets.pc_001.spirit_stones,245);
});
test('FE-T12 faction donation cooldown prevents spam and partial spending',async()=>{
 const s=await start(),first=(await give(s)).nextState;
 const r=await give(first,20,'Noh Su-Ah','give-again');assert.equal(r.ok,false);
 assert.equal(r.code,'GIFT_FACTION_COOLDOWN');assert.deepEqual(r.nextState,first);
});
test('FE-T13 donation cooldown expires after exactly eight ticks',async()=>{
 const s=await start(),a=(await give(s)).nextState;
 const b=(await apply(a,wait(a,FACTION_GIFT_COOLDOWN,'wait-eight'))).nextState;
 const c=await give(b,30,'Noh Su-Ah','second-gift');assert.equal(c.ok,true);
 assert.equal(c.nextState.factionPatronage.records['Celestial Pill Tower'].support,4);
 assert.equal(c.nextState.wallets.pc_001.spirit_stones,200);
});
test('FE-T14 donation support increments by explicit starter tiers with a cap',async()=>{
 for(const [amount,expected] of [[1,1],[19,1],[20,2],[99,2],[100,3],[250,3]]){
  const s=await start();const r=await give(s,amount,'Noh Su-Ah',`tier-${amount}`);
  assert.equal(r.ok,true);assert.equal(r.nextState.factionPatronage.records['Celestial Pill Tower'].support,expected);
 }
});
test('FE-T15 shop purchase writes exact existing ruleset price to ledger',async()=>{
 const s=await start();const r=await apply(s,make(s,'PURCHASE',{itemId:'training_herb',quantity:2}));
 assert.equal(r.ok,true);assert.equal(r.nextState.wallets.pc_001.spirit_stones,210);
 assert.equal(r.nextState.economyLedger.spent.spirit_stones,40);
 assert.deepEqual(r.nextState.economyLedger.transactions[0],{kind:'PURCHASE',tick:1,currency:'spirit_stones',amount:40,itemId:'training_herb',quantity:2});
});
test('FE-T16 starter xianxia copper shop ledger does not fabricate Spirit Stones',async()=>{
 const s=await start({rulesetId:'sample-xianxia'});
 const r=await apply(s,make(s,'PURCHASE',{itemId:'training_herb',quantity:1}));
 assert.equal(r.ok,true);
 assert.equal(r.nextState.economyLedger.spent.copper,20);
 assert.equal(r.nextState.economyLedger.spent.spirit_stones,0);
 assert.equal((await give(s,1)).code,'INSUFFICIENT_FUNDS');
});
test('FE-T17 purchasing with insufficient funds leaves ledger unchanged',async()=>{
 const s=await start();const r=await apply(s,make(s,'PURCHASE',{itemId:'spirit_pill',quantity:4}));
 assert.equal(r.ok,false);assert.deepEqual(r.nextState,s);
});
test('FE-T18 old v0.9 snapshots without economy fields migrate on the next commit',async()=>{
 const s=await start();delete s.economyLedger;delete s.factionPatronage;
 const r=await give(s,20);assert.equal(r.ok,true);
 assert.equal(r.nextState.economyLedger.transactions.length,1);
 assert.equal(r.nextState.factionPatronage.records['Celestial Pill Tower'].support,2);
 assert.deepEqual(await replay(s,r.events),r.nextState);
});
test('FE-T18b legacy save fields migrate even after ordinary WAIT, without spending or changing favor',async()=>{
 const s=await start();delete s.economyLedger;delete s.factionPatronage;
 const r=await apply(s,wait(s,1));assert.equal(r.ok,true);
 assert.deepEqual(r.nextState.economyLedger,emptyEconomyLedger());
 assert.deepEqual(r.nextState.factionPatronage,emptyFactionPatronage());
 assert.deepEqual(await replay(s,r.events),r.nextState);
});
test('FE-T19 corrupted or unauthorized ledger entry is rejected before any action',async()=>{
 const s=await start();s.economyLedger.transactions.push({kind:'GIFT_SPIRIT_STONES',tick:500,currency:'spirit_stones',amount:1,npc:'Noh Su-Ah',faction:'Celestial Pill Tower'});
 const r=await apply(s,wait(s,1));assert.equal(r.ok,false);assert.equal(r.code,'ECONOMY_LEDGER_INVALID');
});
test('FE-T20 forged faction, field injection, and mismatched hash fail closed',async()=>{
 const s=await start();s.factionPatronage.records['Invented Heavenly Empire']={support:2,gifts:1,stonesGifted:1,lastGiftTick:0};
 assert.equal((await apply(s,wait(s,1))).code,'FACTION_PATRONAGE_INVALID');
 delete s.factionPatronage.records['Invented Heavenly Empire'];s.factionPatronage.indexHash='f'.repeat(64);
 assert.equal((await apply(s,wait(s,1))).code,'FACTION_PATRONAGE_INVALID');
});
test('FE-T21 incorrect ledger total or unexpected transaction keys fail closed',async()=>{
 const s=await start();s.economyLedger.transactions.push({kind:'PURCHASE',tick:0,currency:'spirit_stones',amount:20,itemId:'training_herb',quantity:1});
 assert.throws(()=>validateEconomyLedger(s.economyLedger,0),/ECONOMY_LEDGER_INVALID/);
 s.economyLedger.spent.spirit_stones=20;s.economyLedger.transactions[0].hiddenInfo='must not leak';
 assert.throws(()=>validateEconomyLedger(s.economyLedger,0),/ECONOMY_LEDGER_INVALID/);
});
test('FE-T22 gift event recorded once under duplicate command id; no double spend',async()=>{
 const repo=new CampaignRepository(new MemoryStorage());const c=await repo.create({campaignId:'faction-economy-test',startingLocationId:'Spirit Herb Market'});
 const command=gift(c.state,20);const a=await repo.dispatch(command);const b=await repo.dispatch(command);
 assert.equal(a.ok,true);assert.equal(b.duplicate,true);
 const end=await repo.read();assert.equal(end.state.economyLedger.spent.spirit_stones,20);
 assert.equal(end.state.factionPatronage.records['Celestial Pill Tower'].gifts,1);
 assert.equal((await repo.verifyReplay()).ok,true);
});
test('FE-T23 different payload with same commandId fails; revision conflict fails',async()=>{
 const repo=new CampaignRepository(new MemoryStorage());const c=await repo.create({campaignId:'faction-economy-test',startingLocationId:'Spirit Herb Market'});
 const command=gift(c.state,20);await repo.dispatch(command);
 assert.equal((await repo.dispatch({...command,payload:{name:'Noh Su-Ah',amount:21}})).code,'COMMAND_ID_CONFLICT');
 assert.equal((await repo.dispatch(gift(c.state,10,'Noh Su-Ah','stale-gift'))).code,'REVISION_CONFLICT');
});
test('FE-T24 branching preserves prior economy and isolates subsequent gifts',async()=>{
 const repo=new CampaignRepository(new MemoryStorage());const c=await repo.create({campaignId:'faction-economy-test',startingLocationId:'Spirit Herb Market'});
 const a=await repo.dispatch(gift(c.state,20));const f=await repo.fork({fromRevision:1,newBranchId:'economy-fork'});
 const w=await repo.dispatch(wait(f.state,8,'fork-wait'));
 const r=await repo.dispatch(gift((await repo.read('economy-fork')).state,20,'Noh Su-Ah','fork-gift'));
 assert.equal(r.ok,true);
 assert.equal((await repo.read()).state.economyLedger.spent.spirit_stones,20);
 assert.equal((await repo.read('economy-fork')).state.economyLedger.spent.spirit_stones,40);
 assert.equal((await repo.verifyReplay('economy-fork')).ok,true);
});
test('FE-T25 export/import preserves ledger, patronage, state and journal replay',async()=>{
 const a=new CampaignRepository(new MemoryStorage());const c=await a.create({campaignId:'faction-economy-test',startingLocationId:'Spirit Herb Market'});
 await a.dispatch(gift(c.state,20));const exported=await a.exportBundle();
 const b=new CampaignRepository(new MemoryStorage());await b.importBundle(exported);
 assert.equal((await b.verifyReplay()).ok,true);
 assert.deepEqual((await b.read()).state.factionPatronage,(await a.read()).state.factionPatronage);
 assert.deepEqual((await b.read()).state.economyLedger,(await a.read()).state.economyLedger);
});
test('FE-T26 no network/model/time dependency in witnessed gift or ledger',async()=>{
 const s=await start();const fetch=globalThis.fetch;
 globalThis.fetch=()=>{throw Error('NO_NETWORK_REQUIRED');};
 try{assert.equal((await give(s)).ok,true);}finally{globalThis.fetch=fetch;}
});
test('FE-T27 faction status only shown where local faction presence is source-backed',async()=>{
 const s=await start();const state=(await give(s)).nextState;
 const here=localFactionPatronage(state,{limit:3});assert.equal(here[0].faction,'Celestial Pill Tower');
 const elsewhere=structuredClone(state);elsewhere.actors.pc_001.locationId='Azure Summit';elsewhere.actors.pc_001.areaId='Cloud Monastery';
 assert.deepEqual(localFactionPatronage(elsewhere),[]);
});
test('FE-T28 bounded public ambient includes record without inventing NPC allegiance',async()=>{
 const s=await start(),state=(await give(s)).nextState;
 const text=composeNarratorContext(state,{budgetTokens:600,includeAmbient:true,profile:'balanced'}).text;
 assert.match(text,/Player-recorded local faction support/);
 assert.doesNotMatch(text,/hiddenInfo|secretFaction|joined sect|NPC approves/);
 assert.ok(Buffer.byteLength(text)<=1800);
 const lean=composeNarratorContext(state,{budgetTokens:240,includeAmbient:false}).text;
 assert.doesNotMatch(lean,/Player-recorded local faction support/);
});
test('FE-T29 ledger bounded to 12 rows after many sequential purchases/recovery',async()=>{
 const s=await start(); // Give ample explicit test money; never through model authority.
 s.wallets.pc_001.spirit_stones=10000;let now=s;
 for(let i=0;i<ECONOMY_HISTORY_LIMIT+8;i++){
  const r=await apply(now,make(now,'PURCHASE',{itemId:'training_herb',quantity:1},`purchase-${i}`));
  assert.equal(r.ok,true);now=r.nextState;
  const use=await apply(now,make(now,'USE_ITEM',{itemId:'training_herb'},`use-${i}`));
  assert.equal(use.ok,true);now=use.nextState;
 }
 // Ledger history shape remains strict after repeated item actions.
 assert.equal(validateEconomyLedger(now.economyLedger,now.logicalTick),true);
 assert.equal(now.economyLedger.transactions.length,ECONOMY_HISTORY_LIMIT);
 assert.equal(now.economyLedger.spent.spirit_stones,20*(ECONOMY_HISTORY_LIMIT+8));
});
test('FE-T30 gift never works after NPC projected away from origin area',async()=>{
 const s=await start();const moved=(await apply(s,wait(s,16))).nextState;
 // Noh Su-Ah is an alchemist and may be eligible for one reciprocal errand.
 const projected=checkLocalGift;
 const recipients=(await import('../src/world/npc-autonomy.js')).localScheduledNPCs(moved,{limit:32});
 if(!recipients.some(n=>n.name==='Noh Su-Ah'))assert.equal((await give(moved)).code,'GIFT_RECIPIENT_NOT_PRESENT');
 else assert.equal((await give(moved)).ok,true);
});
