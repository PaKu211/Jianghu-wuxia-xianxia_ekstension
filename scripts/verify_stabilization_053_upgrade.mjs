/** Cold differential against the actual 0.53 source archive. Controlled
 * proposal outputs, not live model inference. All actions through real repositories. */
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {CampaignRepository,MemoryStorage} from '../src/core/repository.js';
import * as gm from '../src/ai/gm-orchestrator.js';
import {canonical} from '../src/core/crypto.js';
import {getCharacterStart} from '../src/source-systems/character-starts.js';
const baseline=resolve(process.env.JIANGHU_BASELINE_053??'../baseline_053/jianghu-engine');
const load=p=>import(pathToFileURL(resolve(baseline,p)).href);
const old=await load('src/core/repository.js'),oldGM=await load('src/ai/gm-orchestrator.js');
const seed='0123456789abcdef0123456789abcdef',opts={campaignId:'stabilization-cold-differential',seed};
const a=new old.CampaignRepository(new old.MemoryStorage()),b=new CampaignRepository(new MemoryStorage());
let manual=0,reviewed=0,calls=0,denials=0,duplicates=0;
const commands=[];
const same=(x,y,label)=>assert.equal(canonical(x),canonical(y),label);
same(await a.create(opts),await b.create(opts),'create');
const get=async()=>{const x=await a.read(),y=await b.read();same(x,y,'read');return y.state;};
async function go(kind,payload={}){const s=await get(),cmd={commandId:`stable_cold_${s.revision}_${kind}`,campaignId:s.campaignId,branchId:s.branchId,actorId:'pc_001',expectedRevision:s.revision,origin:'manual-ui',kind,payload};const x=await a.dispatch(cmd),y=await b.dispatch(cmd);assert.ok(y.ok,kind+': '+y.code);same(x,y,kind);manual++;commands.push(cmd);return y;}
async function review(text,version,kind,payload={},scope='gameplay'){const s=await get(),raw=JSON.stringify({version,action:{kind,payload}}),o=await oldGM.requestGMProposal({state:s,playerText:text,preferLocal:false,strategy:'adaptive',scope,model:async()=>{calls++;return raw;}}),n=await gm.requestGMProposal({state:s,playerText:text,preferLocal:false,strategy:'adaptive',scope,model:async()=>{calls++;return raw;}});same(o,n,'proposal '+kind);const x=await oldGM.stageGMProposal(s,o),y=await gm.stageGMProposal(s,n);same(x,y,'dry run '+kind);assert.ok(y.ok,kind+': '+y.code);same(await get(),s,'dry run read-only');const r=await oldGM.approveGMProposal(a,x),t=await gm.approveGMProposal(b,y);same(r,t,'review '+kind);reviewed++;return t;}
const p=getCharacterStart('Hearth and Home');await go('CHARACTER_CREATE',{storyStart:p.name,displayName:'Cold adaptive witness',traits:[...p.requiredTraits],skills:['Qi Circulation','Alchemy'],attributes:{body:13,agility:13,endurance:13,spirit:13,comprehension:13,presence:11},locationId:p.locationId,areaId:p.areaId});
for(const kind of ['COMBAT_POWER_ENABLE','STUDIO_ENABLE','NPC_COMBAT_ENABLE','NPC_TACTICS_ENABLE','NPC_SOCIAL_ENABLE','NPC_GROUP_ENABLE','NPC_PARTY_ENABLE','NPC_TRAINING_ENABLE','NPC_RESOURCES_ENABLE','NPC_ACTIVITY_ENABLE','NPC_WITNESSES_ENABLE'])await go(kind);
await go('CREATOR_CONFIG',{agentMode:'review'});await go('MOVE_AREA',{toArea:'Market Square'});await go('MOVE_AREA',{toArea:'Spring Path'});
for(const [slug,name] of [['buyer','Buyer Friend'],['seller','Seller Friend'],['rival-one','Rival One'],['rival-two','Rival Two']])await go('CREATOR_DEFINE_NPC',{npcId:slug,name,role:'Wanderer',description:'Cold differential fixture.'});
const buyer='encnpc_c_buyer',seller='encnpc_c_seller';
for(const [slug,id,name] of [['buyer',buyer,'Buyer Friend'],['seller',seller,'Seller Friend']]){await review('creator: set NPC '+name+' profile realm Qi Condensation',4,'CREATOR_NPC_PROFILE',{npcId:id,realmId:'Qi Condensation',abilities:[]},'creator');await go('STUDIO_MEET',{npcId:slug});await review('Please recruit '+name+' to the party',3,'NPC_PARTY_RECRUIT',{npcId:id});await review('Please assign '+name+' to herb gathering work',3,'NPC_ACTIVITY_START',{npcId:id});}
await review('Please pause work for Seller Friend',3,'NPC_ACTIVITY_PAUSE',{npcId:seller});
await review('I choose to wait for 128 ticks.',1,'WAIT',{ticks:128});
await review('Please buy 3 Spirit Herb Bundle from Buyer Friend',3,'NPC_ACTIVITY_TRADE',{npcId:buyer,direction:'buy_herb',itemId:'Spirit Herb Bundle',quantity:3});
await review('I choose to wait for 128 ticks.',1,'WAIT',{ticks:128});
await review('Please buy 2 Spirit Herb Bundle from Buyer Friend',3,'NPC_ACTIVITY_TRADE',{npcId:buyer,direction:'buy_herb',itemId:'Spirit Herb Bundle',quantity:2});
await review('cheat: add 3 Healing Qi Pill items',4,'CREATOR_ITEM',{itemId:'Healing Qi Pill',operation:'add',quantity:3},'creator');
await review('Please give Seller Friend 3 Healing Qi Pill',3,'NPC_RESOURCE_GIVE',{npcId:seller,itemId:'Healing Qi Pill',quantity:3});
await go('NPC_MARKET_ENABLE');const until=16-(await get()).logicalTick%16;
await review(`I choose to wait for ${until} ticks.`,1,'WAIT',{ticks:until});assert.equal((await get()).npcCombat.activity.market.receipts.length,1);
await review('Please pause work for Buyer Friend',3,'NPC_ACTIVITY_PAUSE',{npcId:buyer});
await review('Please start cultivation training for Buyer Friend',3,'NPC_TRAINING_START',{npcId:buyer});
await review('I choose to wait for 64 ticks.',1,'WAIT',{ticks:64});
await review('Please pause cultivation training for Buyer Friend',3,'NPC_TRAINING_PAUSE',{npcId:buyer});
await review('I want to fight a group with Rival One and Rival Two and Buyer Friend',3,'NPC_GROUP_BEGIN',{npcId:'encnpc_c_rival-one',secondId:'encnpc_c_rival-two',thirdId:'none',companionId:buyer});
await review('Change focus to Rival Two',3,'NPC_GROUP_FOCUS',{targetId:'encnpc_c_rival-two'});
await review('Please retreat from combat',3,'NPC_COMBAT_RETREAT');
// Extend the original active differential through combat reward, revival and a longer campaign.
await go('CREATOR_DEFINE_ABILITY',{abilityId:'stable-hammer',name:'Stability Hammer',description:'Explicit stress fixture.',effect:'damage_physical',amount:1000000,qiCost:0,cooldown:1});
const rival='encnpc_c_rival-one';
await go('CREATOR_RESOURCE',{resource:'hp',operation:'refill',amount:0});
await go('WAIT',{ticks:32});
await go('NPC_COMBAT_BEGIN',{npcId:rival,stakes:'hostile'});
// Force a reproducible successful d20 by choosing a command identity, not editing dice.
const {roll}=await import('../src/core/rng.js');
async function strike(){const s=await get();let commandId;for(let i=0;i<1000;i++){const id=`stable_hit_${s.revision}_${i}`;if((await roll({seed:s.seed,branchId:s.branchId,commandId:id})).face===20){commandId=id;break;}}assert.ok(commandId);const cmd={commandId,campaignId:s.campaignId,branchId:s.branchId,actorId:'pc_001',expectedRevision:s.revision,origin:'manual-ui',kind:'STUDIO_CAST_TARGET',payload:{abilityId:'stable-hammer',targetId:rival}};const x=await a.dispatch(cmd),y=await b.dispatch(cmd);assert.ok(y.ok,y.code);same(x,y,'strike');commands.push(cmd);manual++;}
await strike();assert.equal((await get()).actors[rival].alive,false);await go('NPC_LOOT_CLAIM',{npcId:rival});const first=(await get()).npcCombat.rewards[rival];await go('WAIT',{ticks:8});await go('CREATOR_NPC_VITALS',{npcId:rival,hp:1,qi:0});await go('NPC_COMBAT_BEGIN',{npcId:rival,stakes:'hostile'});await strike();same((await get()).npcCombat.rewards[rival],first,'revival reward');
{const s=await get(),cmd={commandId:'stable-deny-second-claim',campaignId:s.campaignId,branchId:s.branchId,actorId:'pc_001',expectedRevision:s.revision,origin:'manual-ui',kind:'NPC_LOOT_CLAIM',payload:{npcId:rival}};const x=await a.dispatch(cmd),y=await b.dispatch(cmd);same(x,y,'duplicate entitlement denial');assert.equal(y.code,'NPC_LOOT_ALREADY_CLAIMED');denials++;}
for(let i=0;i<80;i++){await go('WAIT',{ticks:1+i%5});if(i%8===0){const cmd=commands.at(-1);const x=await a.dispatch(cmd),y=await b.dispatch(cmd);same(x,y,'duplicate request');assert.ok(y.duplicate);duplicates++;}}
const s=await get();assert.ok(s.npcCombat.social.witnesses);assert.equal(s.npcCombat.activity.market.receipts.length,1);
const forkRevision=43;const xfork=await a.fork({fromRevision:forkRevision,newBranchId:'stable-fork'}),yfork=await b.fork({fromRevision:forkRevision,newBranchId:'stable-fork'});same(xfork,yfork,'fork');for(let i=0;i<20;i++){const st=(await b.read('stable-fork')).state;const c={commandId:`fork_${i}`,campaignId:st.campaignId,branchId:st.branchId,actorId:'pc_001',expectedRevision:st.revision,origin:'manual-ui',kind:'WAIT',payload:{ticks:1}};const x=await a.dispatch(c),y=await b.dispatch(c);assert.ok(y.ok,y.code);same(x,y,'fork action');}same(await a.exportBundle('stable-fork'),await b.exportBundle('stable-fork'),'fork save');
for(const format of ['v1','v2']){const x=await a.exportBundle('branch-main',{format}),y=await b.exportBundle('branch-main',{format});same(x,y,'export '+format);const imported=new CampaignRepository(new MemoryStorage());const r=await imported.importBundle(x);assert.equal(r.stateHash,(await b.read()).stateHash);assert.equal((await imported.verifyReplay()).stateHash,r.stateHash);}
const head=await b.read();assert.equal((await a.verifyReplay()).stateHash,head.stateHash);assert.equal((await b.verifyReplay()).stateHash,head.stateHash);
console.log(JSON.stringify({status:'PASS',manual,reviewed,requests:manual+reviewed+denials+duplicates+20,denials,duplicates,forkCommits:20,controlledModelCalls:calls,marketReceipts:s.npcCombat.activity.market.receipts.length,eyewitnessOptIn:true,head:head.stateHash,revision:s.revision,saveV1V2Identical:true},null,2));
