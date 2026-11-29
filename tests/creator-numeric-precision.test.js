import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync,mkdirSync,writeFileSync} from 'node:fs';
import vm from 'node:vm';
import {CampaignRepository,MemoryStorage} from '../src/core/repository.js';
import {canonical,hashObject} from '../src/core/crypto.js';
import {preview} from '../src/core/kernel.js';
import {dispatchManual} from '../src/ui/action-controller.js';
import {parseGMJSON,stageGMProposal,approveGMProposal,applyCreatorProposal,requestGMProposal} from '../src/ai/gm-orchestrator.js';
import {getCharacterStart} from '../src/source-systems/character-starts.js';
import {projectEquipmentBonuses} from '../src/source-systems/source-rules.js';
import {rpgCombatModifiers} from '../src/source-systems/rpg-progression.js';
const ui=readFileSync(new URL('../src/ui/creator-tools.js',import.meta.url),'utf8');
const legacy=vm.runInNewContext(ui.match(/^const integer=(.*);$/m)[1]);
const numeric=existsSync(new URL('../src/creator/numeric-input.js',import.meta.url))?await import('../src/creator/numeric-input.js'):null;
// Exercise the converter actually wired to each UI field; no DOM or browser claim.
function text(field,raw){
 const old=field==='bonus'?'integer(row.value)':`integer(input('${field}'))`;
 const modern=field==='bonus'?'parseCreatorNumericText(row.value.value)':`parseCreatorNumericText(input('${field}').value)`;
 if(ui.includes(modern)){assert.ok(numeric);return numeric.parseCreatorNumericText(raw);}
 assert.ok(ui.includes(old),`missing UI wiring ${field}`);return legacy({value:raw});
}
const attrs={body:13,agility:13,endurance:13,spirit:13,comprehension:13,presence:11};
const max=Number.MAX_SAFE_INTEGER;
const wallet=(currency,amount,operation='set')=>({currency,operation,amount});
const res=(resource,amount,operation='set')=>({resource,operation,amount});
const gear=(bonuses,itemId='Numeric QA sword',slot='weapon')=>({itemId,description:'Synthetic QA item; literal "value":1.00000000000000001',slot,bonuses,quantity:1});
const raw=(kind,payload)=>`{"version":4,"action":{"kind":${JSON.stringify(kind)},"payload":${payload}}}`;
const tok=(payload,field,value)=>JSON.stringify(payload).replace(`"${field}":777777`,`"${field}":${value}`);
const digest=s=>hashObject(Object.fromEntries(s.data));
async function fixture(id){const storage=new MemoryStorage(),repo=new CampaignRepository(storage),p=getCharacterStart('White Jade Initiate');await repo.createCharacter({campaignId:id,seed:'0123456789abcdef0123456789abcdef'},{storyStart:p.name,displayName:'Creator numeric QA',traits:[...p.requiredTraits],skills:[],attributes:{...attrs},locationId:p.locationId,areaId:p.areaId});return {repo,storage};}
const task=(repo,s,kind,payload)=>({repo,state:s,kind,payload,actorId:'pc_001',commandId:`numeric-${s.revision}-${kind}`,isCurrent:()=>true,reconcile:async()=>true});
const cmd=(s,kind,payload,extra={})=>({kind,payload,actorId:'pc_001',origin:'manual-ui',commandId:`numeric-${s.revision}-${kind}`,branchId:s.branchId,campaignId:s.campaignId,expectedRevision:s.revision,...extra});
async function go(f,kind,payload){const s=(await f.repo.read()).state,r=await dispatchManual(task(f.repo,s,kind,payload));assert.ok(r?.ok,`${kind}: ${r?.code}`);return r.saved.state;}
async function snapshot(f){return {head:await f.repo.read(),digest:await digest(f.storage)};}
async function unchanged(f,b){assert.deepEqual(await f.repo.read(),b.head);assert.equal(await digest(f.storage),b.digest);}
async function saves(f,tag){const h=await f.repo.read();assert.equal((await f.repo.verifyReplay()).stateHash,h.stateHash);for(const format of ['v1','v2']){const b=await f.repo.exportBundle('branch-main',{format}),r=new CampaignRepository(new MemoryStorage()),loaded=await r.importBundle(b);assert.equal(loaded.stateHash,h.stateHash);assert.equal((await r.verifyReplay()).stateHash,h.stateHash);assert.equal(canonical(await r.exportBundle('branch-main',{format})),canonical(b));if(process.env.JH_NUMERIC_FIXTURES){mkdirSync(process.env.JH_NUMERIC_FIXTURES,{recursive:true});writeFileSync(`${process.env.JH_NUMERIC_FIXTURES}/${tag}-${format}.json`,JSON.stringify(b)+'\n');}}}
async function npc(f){let s=(await f.repo.read()).state;if(!s.sourcePower)s=await go(f,'COMBAT_POWER_ENABLE',{});if(!s.worldStudio)s=await go(f,'STUDIO_ENABLE',{});if(!s.npcCombat)s=await go(f,'NPC_COMBAT_ENABLE',{});await go(f,'CREATOR_DEFINE_NPC',{npcId:'numeric-rival',name:'Numeric rival QA',role:'Wanderer',description:'Synthetic fixture'});const id='encnpc_c_numeric-rival';await go(f,'NPC_COMBAT_BEGIN',{npcId:id,stakes:'duel'});await go(f,'NPC_COMBAT_RETREAT',{});return id;}
async function deny(f,kind,p){const b=await snapshot(f),r=await f.repo.dispatch(cmd(b.head.state,kind,p));assert.equal(r.ok,false,JSON.stringify(p));assert.equal(r.events?.length??0,0);await unchanged(f,b);}
async function badManual(f,kind,p,tag){const b=await snapshot(f),pr=preview(b.head.state,cmd(b.head.state,kind,p));let r;try{r=await dispatchManual(task(f.repo,b.head.state,kind,p));}catch(e){assert.match(e.message,/UNSAFE_NUMBER/);}
 if(r?.ok){console.log('BASELINE_MUTATION',tag,JSON.stringify({payload:p,before:b.head.stateHash,after:r.saved.stateHash,revision:[b.head.state.revision,r.saved.state.revision],event:r.saved.event.kind}));await saves(f,'historical-'+tag);}
 assert.equal(pr.ok,false,tag);assert.ok(!r?.ok,tag);await unchanged(f,b);}
async function badGM(f,kind,payload,code,tag){await go(f,'CREATOR_CONFIG',{agentMode:'review'});const b=await snapshot(f);let p;try{p=parseGMJSON(raw(kind,payload));}catch(e){assert.equal(e.message,code);await unchanged(f,b);return;}
 const staged=await stageGMProposal(b.head.state,p);if(staged.ok){await unchanged(f,b);const r=await approveGMProposal(f.repo,staged);assert.ok(r.ok);console.log('BASELINE_MUTATION',tag,JSON.stringify({payload:p.payload,before:b.head.stateHash,after:(await f.repo.read()).stateHash}));await saves(f,'historical-'+tag);}
 assert.fail(`${tag}: parsed ${JSON.stringify(p.payload)} stage=${staged.ok}`);}
const frac='1.00000000000000001';
for(const [tag,kind,field,payload,token,code] of [
 ['currency','CREATOR_CURRENCY','currency-amount',n=>wallet('copper',n),frac,'CREATOR_AMOUNT_INVALID'],
 ['resource','CREATOR_RESOURCE','resource-amount',n=>res('hp',n),frac,'CREATOR_AMOUNT_INVALID'],
 ['bonus','CREATOR_DEFINE_ITEM','bonus',n=>gear([{type:'resource',variable:'Qi',value:n}]),'-1.00000000000000001','CREATOR_ITEM_BONUSES_INVALID']
]){
 test(`PRECISION manual ${tag} rejects raw fractional input atomically`,async()=>{const f=await fixture(`manual-${tag}`);await badManual(f,kind,payload(text(field,token)),`manual-${tag}`);});
 test(`PRECISION V4 ${tag} rejects raw fractional input before approval`,async()=>{const f=await fixture(`gm-${tag}`);const key=tag==='bonus'?'value':'amount';await badGM(f,kind,tok(payload(777777),key,token),code,`gm-${tag}`);});
}
test('PRECISION manual NPC hp rejects raw fractional input',async()=>{const f=await fixture('manual-npc'),id=await npc(f);await badManual(f,'CREATOR_NPC_VITALS',{npcId:id,hp:text('npc-combat-edit-hp',frac),qi:0},'manual-npc');});
test('PRECISION V4 NPC qi rejects raw fractional input',async()=>{const f=await fixture('gm-npc'),id=await npc(f);await badGM(f,'CREATOR_NPC_VITALS',tok({npcId:id,hp:1,qi:777777},'qi','1e-400'),'NPC_COMBAT_EDIT_INVALID','gm-npc');});
test('CONTRACT money valid decimal integers, both currencies, range and overflow, preview and replay',async()=>{
 const f=await fixture('valid-money'),b=await snapshot(f);for(const [token,n] of [['1.0',1],['0.5e1',5],['100e-2',1],['9007199254740991',max],['0',0]])assert.equal(text('currency-amount',token),n);
 assert.ok(preview(b.head.state,cmd(b.head.state,'CREATOR_CURRENCY',wallet('copper',5))).ok);await unchanged(f,b);assert.equal(await dispatchManual({...task(f.repo,b.head.state,'CREATOR_CURRENCY',wallet('copper',5)),reconcile:async()=>false}),null);await unchanged(f,b);
 let s=await go(f,'CREATOR_CURRENCY',wallet('copper',text('currency-amount','0.5e1')));assert.equal(s.wallets.pc_001.copper,5);assert.equal(s.logicalTick,b.head.state.logicalTick);s=await go(f,'CREATOR_CURRENCY',wallet('copper',2,'remove'));assert.equal(s.wallets.pc_001.copper,3);
 s=await go(f,'CREATOR_CURRENCY',wallet('spirit_stones',max));assert.equal(s.wallets.pc_001.spirit_stones,max);for(const p of [wallet('spirit_stones',1,'add'),wallet('copper',4,'remove'),wallet('copper',-1),wallet('copper',1.5),wallet('copper',max+1),wallet('copper','2')])await deny(f,'CREATOR_CURRENCY',p);await saves(f,'money-valid');
});
test('CONTRACT PC hp qi meridian willpower: absolute and delta bounds; refill is zero; signed effects not signed amounts',async()=>{
 const f=await fixture('valid-resource');let s=(await f.repo.read()).state;if(!s.rpgProgression)s=await go(f,'RPG_ENABLE',{});assert.ok(s.rpgProgression);const tick=s.logicalTick;
 for(const [resource,cap] of [['hp',s.actors.pc_001.maxHp],['qi',s.actors.pc_001.maxQi],['meridians',100],['willpower',s.rpgProgression.maxWillpower]]){
  s=await go(f,'CREATOR_RESOURCE',res(resource,0));const get=s=>resource==='meridians'?s.actors.pc_001.meridianIntegrity:resource==='willpower'?s.rpgProgression.willpower:s.actors.pc_001[resource];assert.equal(get(s),0);
  if(cap>0){s=await go(f,'CREATOR_RESOURCE',res(resource,text('resource-amount','1.0'),'add'));assert.equal(get(s),1);}
  s=await go(f,'CREATOR_RESOURCE',res(resource,0,'refill'));assert.equal(get(s),cap);
  for(const p of [res(resource,cap+1),res(resource,1,'add'),res(resource,cap+1,'remove'),res(resource,-1),res(resource,0.5),res(resource,1,'refill')])await deny(f,'CREATOR_RESOURCE',p);
 }assert.equal(s.logicalTick,tick);assert.equal(s.actors.pc_001.alive,true);await saves(f,'resources-valid');
});
test('CONTRACT signed gear bonuses are legitimate; equip has real resource/combat projection and overflow guard',async()=>{
 const f=await fixture('valid-bonus');let s=(await f.repo.read()).state;if(!s.rpgProgression)s=await go(f,'RPG_ENABLE',{});assert.ok(s.rpgProgression);if(s.sourceSystems.equipped.weapon)s=await go(f,'SOURCE_UNEQUIP',{slot:'weapon'});const before=s.actors.pc_001.maxQi;
 const bonuses=[{type:'attribute',variable:'body',value:text('bonus','-2.0')},{type:'skill',variable:'Sword Art',value:text('bonus','-1e0')},{type:'resource',variable:'Qi',value:text('bonus','-7.0')},{type:'stat',variable:'damage',value:text('bonus','3e0')}];
 s=await go(f,'CREATOR_DEFINE_ITEM',gear(bonuses));s=await go(f,'SOURCE_EQUIP',{itemId:'Numeric QA sword'});const p=projectEquipmentBonuses(s.sourceSystems.inventory,s.sourceSystems.equipped,s.creatorTools.customItems).bonuses;
 assert.equal(s.actors.pc_001.maxQi,Math.max(0,before-7));assert.equal(s.creatorTools.customItems['Numeric QA sword'].bonuses[1].value,-1);assert.ok(p.stat.damage>=3);assert.ok(Number.isSafeInteger(rpgCombatModifiers(s).physicalDamage));console.log('GEAR_CONSUMER',JSON.stringify({maxQi:[before,s.actors.pc_001.maxQi],bonuses:s.creatorTools.customItems['Numeric QA sword'].bonuses,physicalDamage:rpgCombatModifiers(s).physicalDamage}));
 for(const b of [{type:'stat',variable:'armor',value:-1},{type:'stat',variable:'damage',value:1.5},{type:'resource',variable:'Qi',value:max+1},{type:'resource',variable:'Qi',value:'2'}])await deny(f,'CREATOR_DEFINE_ITEM',gear([b],'Invalid QA item'));
 await deny(f,'CREATOR_DEFINE_ITEM',gear([{type:'resource',variable:'Qi',value:max}],'Numeric QA sword'));await saves(f,'bonus-valid');
});
test('CONTRACT NPC vitals bound, caps and replay; zero and integer exponent accepted',async()=>{const f=await fixture('valid-npc'),id=await npc(f);const b=await snapshot(f),a=b.head.state.actors[id];let s=await go(f,'CREATOR_NPC_VITALS',{npcId:id,hp:0,qi:0});assert.equal(s.actors[id].alive,false);s=await go(f,'CREATOR_NPC_VITALS',{npcId:id,hp:text('npc-combat-edit-hp','1e0'),qi:text('npc-combat-edit-qi','0.0')});assert.equal(s.actors[id].hp,1);assert.equal(s.actors[id].alive,true);for(const p of [{hp:a.maxHp+1,qi:0},{hp:1,qi:a.maxQi+1},{hp:-1,qi:0},{hp:0.5,qi:0},{hp:0,qi:1000001}])await deny(f,'CREATOR_NPC_VITALS',{npcId:id,...p});await saves(f,'npc-valid');});
test('CONTRACT V4 permission unchanged and valid signed bonuses/amounts retain approval and replay',async()=>{const f=await fixture('valid-gm'),off=await snapshot(f),p=parseGMJSON(raw('CREATOR_CURRENCY',tok(wallet('copper',777777),'amount','1.0')));assert.equal((await stageGMProposal(off.head.state,p)).ok,false);await unchanged(f,off);
 await go(f,'CREATOR_CONFIG',{agentMode:'review'});const b=await snapshot(f);await assert.rejects(requestGMProposal({state:b.head.state,playerText:'wait',scope:'gameplay',strategy:'adaptive',preferLocal:false,model:async()=>raw('CREATOR_CURRENCY',tok(wallet('copper',777777),'amount','1.0'))}),/GM_ACTION_SCOPE_MISMATCH/);await unchanged(f,b);
 const proposals=[p,parseGMJSON(raw('CREATOR_RESOURCE',tok(res('qi',777777),'amount','0e-400'))),parseGMJSON(raw('CREATOR_DEFINE_ITEM',tok(gear([{type:'resource',variable:'Qi',value:777777}]),'value','-1.0')))];for(const q of proposals){const head=await snapshot(f),st=await stageGMProposal(head.head.state,q);assert.ok(st.ok,st.code);await unchanged(f,head);await assert.rejects(applyCreatorProposal(f.repo,q),/GM_CREATOR_AUTO_DISABLED/);await unchanged(f,head);assert.ok((await approveGMProposal(f.repo,st)).ok);}await saves(f,'gm-valid');});
// Separate authored-definition contracts: monetary reward and resource-effect/cost.
// Objective counts and cooldown are intentionally outside this numeric slice.
const quest=rewardStones=>({questId:'numeric-qa-quest',title:'QA authored reward',description:'Synthetic only',objectives:[{type:'training',target:'Qi Circulation',count:1}],rewardStones});
const technique=(amount,qiCost=0)=>({abilityId:'numeric-qa-breath',name:'QA authored breath',description:'Synthetic only',effect:'restore_hp',amount,qiCost,cooldown:3});
async function studio(f){const s=(await f.repo.read()).state;if(!s.worldStudio)await go(f,'STUDIO_ENABLE',{});}
for(const [tag,kind,field,key,payload,token,code] of [
 ['quest-reward','CREATOR_QUEST_DEFINE','quest-reward','rewardStones',n=>quest(n),frac,'QUEST_STUDIO_DEFINITION_INVALID'],
 ['ability-amount','CREATOR_DEFINE_ABILITY','studio-amount','amount',n=>technique(n),frac,'STUDIO_ABILITY_DEFINITION_INVALID'],
 ['ability-cost','CREATOR_DEFINE_ABILITY','studio-cost','qiCost',n=>technique(10,n),'1e-400','STUDIO_ABILITY_DEFINITION_INVALID']
]){
 test(`PRECISION manual ${tag} rejects raw fractional input`,async()=>{const f=await fixture(`manual-${tag}`);if(kind==='CREATOR_DEFINE_ABILITY')await studio(f);await badManual(f,kind,payload(text(field,token)),`manual-${tag}`);});
 test(`PRECISION V4 ${tag} rejects raw fractional input`,async()=>{const f=await fixture(`gm-${tag}`);if(kind==='CREATOR_DEFINE_ABILITY')await studio(f);await badGM(f,kind,tok(payload(777777),key,token),code,`gm-${tag}`);});
}
test('CONTRACT authored quest reward and custom resource technique have their own bounds and real consumers',async()=>{
 const f=await fixture('valid-authored');await studio(f);let s=await go(f,'CREATOR_QUEST_DEFINE',quest(text('quest-reward','1e4')));assert.equal(s.questStudio.records['numeric-qa-quest'].definition.rewardStones,10000);
 for(const n of [-1,10001,0.5,'1'])await deny(f,'CREATOR_QUEST_DEFINE',quest(n));s=await go(f,'CREATOR_QUEST_DEFINE',quest(0));assert.equal(s.questStudio.records['numeric-qa-quest'].definition.rewardStones,0);
 await go(f,'CREATOR_DEFINE_NPC',{npcId:'numeric-payee',name:'Numeric reward witness',role:'Wanderer',description:'Synthetic QA'});s=await go(f,'CREATOR_QUEST_DEFINE',{...quest(5),objectives:[{type:'custom_meeting',target:'numeric-payee',count:1}]});await go(f,'CREATOR_QUEST_ACCEPT',{questId:'numeric-qa-quest'});await go(f,'STUDIO_MEET',{npcId:'numeric-payee'});const money=(await f.repo.read()).state.wallets.pc_001.spirit_stones;s=await go(f,'CREATOR_QUEST_CLAIM',{questId:'numeric-qa-quest'});assert.equal(s.wallets.pc_001.spirit_stones,money+5);await deny(f,'CREATOR_QUEST_CLAIM',{questId:'numeric-qa-quest'});console.log('AUTHORED_REWARD',JSON.stringify({before:money,after:s.wallets.pc_001.spirit_stones}));
 s=await go(f,'CREATOR_DEFINE_ABILITY',technique(text('studio-amount','1e1'),text('studio-cost','0.5e1')));assert.equal(s.worldStudio.abilities['numeric-qa-breath'].definition.amount,10);assert.equal(s.worldStudio.abilities['numeric-qa-breath'].definition.qiCost,5);
 for(const p of [technique(0),technique(1000001),technique(1.5),technique(5,-1),technique(5,1000001),technique(5,0.5),{...technique(5,1),effect:'restore_qi'},{...technique(13,0),effect:'weaken'}])await deny(f,'CREATOR_DEFINE_ABILITY',p);
 s=await go(f,'CREATOR_RESOURCE',res('hp',1));s=await go(f,'CREATOR_RESOURCE',res('qi',0,'refill'));const qi=s.actors.pc_001.qi;if(qi>=5){s=await go(f,'STUDIO_CAST',{abilityId:'numeric-qa-breath'});assert.equal(s.actors.pc_001.hp,11);assert.equal(s.actors.pc_001.qi,qi-5);console.log('AUTHORED_TECHNIQUE',JSON.stringify({hp:[1,s.actors.pc_001.hp],qi:[qi,s.actors.pc_001.qi]}));}else assert.fail('fixture requires Qi for real technique use');
 await saves(f,'authored-valid');
});
test('TOKEN exact mathematical integers remain valid, fractions cannot disappear, targeted paths and strings stay distinct',()=>{
 const good=[['1.0',1],['0.5e1',5],['100e-2',1],['0e-400',0],['9007199254740991.0',max],['1.00000000000000000000',1],['1e2',100]];
 for(const [token,n] of good){assert.equal(text('currency-amount',token),n);assert.equal(parseGMJSON(raw('CREATOR_CURRENCY',tok(wallet('copper',777777),'amount',token))).payload.amount,n);}
 for(const token of ['1.00000000000000001','0.99999999999999999','9007199254740990.5','1e-400','1.5','9007199254740992','-0','1e999']){
  assert.equal(Number.isNaN(text('currency-amount',token)),true,token);assert.throws(()=>parseGMJSON(raw('CREATOR_CURRENCY',tok(wallet('copper',777777),'amount',token))),/CREATOR_AMOUNT_INVALID/);
 }
 for(const token of ['-1.00000000000000001','-0.99999999999999999','-1e-400'])assert.equal(Number.isNaN(text('bonus',token)),true,token);
 assert.equal(text('bonus','-1.0'),-1);assert.equal(text('bonus','-9007199254740991'),-max);
 const wrapped='```json\n'+raw('CREATOR_CURRENCY','{"currency":"copper","operation":"set","\\u0061mount":1.00000000000000001}')+'\n```';assert.throws(()=>parseGMJSON(wrapped),/CREATOR_AMOUNT_INVALID/);
 // Existing JSON.parse last-key semantics are retained for effective paths.
 const dup=raw('CREATOR_CURRENCY','{"currency":"copper","operation":"set","amount":1.00000000000000001,"amount":2}');assert.equal(parseGMJSON(dup).payload.amount,2);
 const reversed=raw('CREATOR_CURRENCY','{"currency":"copper","operation":"set","amount":2,"amount":1.00000000000000001}');assert.throws(()=>parseGMJSON(reversed),/CREATOR_AMOUNT_INVALID/);
 const payload=gear([{type:'resource',variable:'Qi',value:-2},{type:'stat',variable:'damage',value:777777}]);assert.throws(()=>parseGMJSON(raw('CREATOR_DEFINE_ITEM',tok(payload,'value','0.99999999999999999'))),/CREATOR_ITEM_BONUSES_INVALID/);assert.equal(parseGMJSON(raw('CREATOR_DEFINE_ITEM',tok(payload,'value','2.0'))).payload.bonuses[1].value,2);
 assert.throws(()=>parseGMJSON(raw('CREATOR_CURRENCY',tok(wallet('copper',777777),'amount','-1'))),/CREATOR_AMOUNT_INVALID/);
 assert.throws(()=>parseGMJSON(raw('CREATOR_DEFINE_ITEM',tok(gear([{type:'stat',variable:'armor',value:777777}]),'value','-1'))),/CREATOR_ITEM_BONUSES_INVALID/);
 // The helper does not impose a general JSON policy or change quantity/timing contracts.
 if(numeric){assert.equal(numeric.creatorNumericTokenError(raw('CREATOR_ITEM','{"quantity":1.00000000000000001}'),'CREATOR_ITEM'),null);assert.equal(numeric.creatorNumericTokenError(raw('CREATOR_DEFINE_ABILITY',JSON.stringify({...technique(10),cooldown:0.5})),'CREATOR_DEFINE_ABILITY'),null);assert.equal(numeric.creatorNumericTokenError(raw('CREATOR_QUEST_DEFINE',JSON.stringify({...quest(1),objectives:[{type:'training',target:'Qi Circulation',count:0.5}]})),'CREATOR_QUEST_DEFINE'),null);}
});
