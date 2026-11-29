import assert from 'node:assert/strict';
import {CampaignRepository,MemoryStorage} from '../src/core/repository.js';
import {productionView,HERB,PILL} from '../src/source-systems/production.js';
import {localScheduledNPCs} from '../src/world/npc-autonomy.js';
const stats={attempts:0,commits:0,denials:0,gathered:0,crafted:0,sold:0,npcProduced:0,bought:0,retries:0,exports:0,forks:0};
const N='Noh Su-Ah',attrs={body:13,agility:13,endurance:13,spirit:13,comprehension:13,presence:11};
for(let i=0;i<3;i++){
 const repo=new CampaignRepository(new MemoryStorage());let s=(await repo.create({campaignId:`m96-stress-${i}`,seed:(i+1).toString(16).padStart(32,'0')})).state;
 let sequence=0;
 async function go(kind,payload={},denial){const c={commandId:`p${i}_${++sequence}`,campaignId:s.campaignId,branchId:s.branchId,actorId:'pc_001',origin:'manual-ui',expectedRevision:s.revision,kind,payload};stats.attempts++;const r=await repo.dispatch(c);if(denial){assert.equal(r.code,denial,kind);assert.equal(r.ok,false);stats.denials++;return;}assert.ok(r.ok,`${kind}: ${r.code}`);stats.commits++;s=r.nextState;if(sequence%7===0){assert.equal((await repo.dispatch(c)).duplicate,true);stats.retries++;}}
 async function vendor(){for(let j=0;j<32;j++){if(localScheduledNPCs(s,{limit:32}).some(n=>n.name===N))return;await go('WAIT',{ticks:1});}throw Error('no vendor');}
 for(const [k,p] of [['SOURCE_ATTACH',{storyStart:'A Seat at the Table',traits:[],skills:['Alchemy']}],['SOURCE_ASSIGN_ATTRIBUTES',{attributes:attrs}],['SOURCE_ENABLE_PROGRESSION'],['WORLD_LIFE_ENABLE'],['SOURCE_TRAIN_EXTENDED',{name:'Alchemy'}],['SOURCE_TRAIN_EXTENDED',{name:'Alchemy'}],['SOURCE_EQUIP',{itemId:'Alchemy Cauldron'}],['PRODUCTION_ENABLE'],['SHOP_RESTOCK_ENABLE'],['MOVE_AREA',{toArea:'Spring Path'}]])await go(k,p??{});
 const before=s.revision;
 for(let j=0;j<3;j++){
   await go('HERB_GATHER');await go('HERB_GATHER',{},'PRODUCTION_GATHER_COOLDOWN');await go('PILL_CRAFT');await go('WAIT',{ticks:16});await go('HERB_GATHER');await go('MOVE_AREA',{toArea:'Market Square'});await go('TRAVEL_LOCATION',{toLocation:'Spirit Herb Market'});await vendor();await go('MEET_NPC',{name:N});await vendor();await go('SOCIAL_APPROACH',{name:N,topic:'trade'});await vendor();await go('SOURCE_PURCHASE_ITEM',{merchant:N,itemId:PILL,quantity:1});await vendor();await go('HERB_SELL');assert.equal(s.sourceSystems.inventory[HERB],undefined);await go('WAIT',{ticks:256});await vendor();assert.equal(productionView(s).producedStock,1);await go('PRODUCED_PILL_BUY');await vendor();await go('PRODUCED_PILL_BUY',{},'PRODUCTION_NO_STOCK');await go('TRAVEL_LOCATION',{toLocation:'Amber Brew Village'});await go('MOVE_AREA',{toArea:'Spring Path'});await go('MEDITATE');await go('MEDITATE');assert.equal(productionView(s).merchantReserve,(j+1)*24);
 }
 const v=productionView(s);for(const [k,field] of [['gathered','gathered'],['crafted','crafted'],['sold','sold'],['npcProduced','produced'],['bought','bought']])stats[k]+=v[field];assert.equal(v.producedStock,0);assert.equal(v.pendingHerbs,0);assert.equal(s.sourceSystems.inventory[PILL],9);
 const head=await repo.read();assert.equal((await repo.verifyReplay()).stateHash,head.stateHash);for(const format of ['v1','v2']){const r=new CampaignRepository(new MemoryStorage());assert.equal((await r.importBundle(await repo.exportBundle('branch-main',{format}))).stateHash,head.stateHash);assert.equal((await r.verifyReplay()).stateHash,head.stateHash);stats.exports++;}const fork=await repo.fork({fromRevision:before,newBranchId:`prod-fork-${i}`});assert.equal(fork.state.productionEconomy.gathered,0);stats.forks++;
}
console.log(JSON.stringify(stats,null,2));
