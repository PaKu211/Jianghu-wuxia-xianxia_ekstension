import assert from 'node:assert/strict';
import {CampaignRepository,MemoryStorage} from '../src/core/repository.js';
import {productionView,HERB,PILL} from '../src/source-systems/production.js';
import {supplyView} from '../src/source-systems/faction-supply.js';
import {localScheduledNPCs} from '../src/world/npc-autonomy.js';
const stats={attempts:0,commits:0,denials:0,factionPurchases:0,playerPurchases:0,donations:0,factionSpent:0,retries:0,exports:0,forks:0};
const N='Noh Su-Ah';
for(let i=0;i<3;i++){
 const repo=new CampaignRepository(new MemoryStorage());let s=(await repo.create({campaignId:`m96b-stress-${i}`,seed:(i+1).toString(16).padStart(32,'0')})).state;let sequence=0;
 async function go(kind,payload={},denial){const c={commandId:`s${i}_${++sequence}`,campaignId:s.campaignId,branchId:s.branchId,actorId:'pc_001',origin:'manual-ui',expectedRevision:s.revision,kind,payload};stats.attempts++;const r=await repo.dispatch(c);if(denial){assert.equal(r.code,denial,kind);assert.equal(r.ok,false);stats.denials++;return;}assert.ok(r.ok,`${kind}: ${r.code}`);stats.commits++;s=r.nextState;if(sequence%7===0){assert.equal((await repo.dispatch(c)).duplicate,true);stats.retries++;}}
 async function vendor(){for(let j=0;j<32;j++){if(localScheduledNPCs(s,{limit:32}).some(n=>n.name===N))return;await go('WAIT',{ticks:1});}throw Error('no vendor');}
 for(const [k,p] of [['SOURCE_ATTACH',{storyStart:'A Seat at the Table',traits:[],skills:['Alchemy']}],['WORLD_LIFE_ENABLE'],['PRODUCTION_ENABLE'],['SHOP_RESTOCK_ENABLE'],['FACTION_SUPPLY_ENABLE'],['MOVE_AREA',{toArea:'Spring Path'}]])await go(k,p??{});
 const before=s.revision;
 for(let j=0;j<2;j++){
  await go('HERB_GATHER');await go('HERB_GATHER',{},'PRODUCTION_GATHER_COOLDOWN');await go('WAIT',{ticks:16});await go('HERB_GATHER');await go('MOVE_AREA',{toArea:'Market Square'});await go('TRAVEL_LOCATION',{toLocation:'Spirit Herb Market'});await vendor();await go('MEET_NPC',{name:N});await vendor();await go('SOCIAL_APPROACH',{name:N,topic:'trade'});await vendor();await go('SOURCE_PURCHASE_ITEM',{merchant:N,itemId:PILL,quantity:1});await vendor();await go('HERB_SELL');await go('WAIT',{ticks:8});await vendor();await go('HERB_SELL');await go('WAIT',{ticks:256});await vendor();assert.equal(productionView(s).producedStock,2);assert.equal(productionView(s).producedPrice,12);const beforeBuy=s.wallets.pc_001.spirit_stones;await go('PRODUCED_PILL_BUY');assert.equal(s.wallets.pc_001.spirit_stones,beforeBuy-12);await vendor();await go('FACTION_SUPPLY_CONTRIBUTE',{amount:15});await go('TRAVEL_LOCATION',{toLocation:'Amber Brew Village'});await go('WAIT',{ticks:256});assert.equal(supplyView(s).supplies,j+1);assert.equal(supplyView(s).balance,0);assert.equal(productionView(s).producedStock,0);assert.equal(productionView(s).merchantReserve,(j+1)*36);await go('MOVE_AREA',{toArea:'Spring Path'});await go('MEDITATE');await go('MEDITATE');
 }
 const t=supplyView(s);stats.factionPurchases+=t.supplies;stats.playerPurchases+=s.productionEconomy.bought;stats.donations+=t.donated;stats.factionSpent+=t.spent;assert.equal(s.sourceSystems.inventory[PILL],4);assert.equal(s.sourceSystems.inventory[HERB],undefined);
 const head=await repo.read();assert.equal((await repo.verifyReplay()).stateHash,head.stateHash);for(const format of ['v1','v2']){const target=new CampaignRepository(new MemoryStorage());assert.equal((await target.importBundle(await repo.exportBundle('branch-main',{format}))).stateHash,head.stateHash);assert.equal((await target.verifyReplay()).stateHash,head.stateHash);stats.exports++;}const fork=await repo.fork({fromRevision:before,newBranchId:`supply-fork-${i}`});assert.equal(fork.state.factionTreasury.donated,0);stats.forks++;
}
console.log(JSON.stringify(stats,null,2));
