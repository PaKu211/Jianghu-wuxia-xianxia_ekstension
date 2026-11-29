import {studioCombatTargets} from '../creator/studio-combat.js';
import {creatorItemDefinition} from '../creator/items.js';
import {effectiveSkillNames} from '../source-systems/skill-access.js';
import {errorMessage} from './action-controller.js';
import {syncOptions} from './render-stability.js';
import {supplyView} from '../source-systems/faction-supply.js';
import {productionView,previewProduction} from '../source-systems/production.js';
import {narrativeQuestView} from '../world/narrative-adjudication.js';
import {canonicalQuestView} from '../world/canonical-quests.js';
import {bladeCastAllowed,disciplineSummary,extraordinaryEvidence} from '../source-systems/equipment-discipline.js';
import {previewPowerEnable,previewDisciplineEnable,powerSummary,powerModifiers} from '../source-systems/combat-power.js';
import {cultivationStage,cultivationLabel,cultivationRequirements,previewCultivation} from '../source-systems/cultivation.js';
import {SOURCE_SHOP,SHOP_MERCHANT,shopStock,previewSourcePurchase,previewShopRestock,restockStatus,previewShopCompact} from '../source-systems/acquisition.js';
import {weaponDamageBonus} from '../source-systems/equipment-combat.js';
import {consumableEffect} from '../source-systems/consumables.js';
import {localScheduledNPCs} from '../world/npc-autonomy.js';
import {REGISTRY} from '../source-systems/data/public-registry.js';
import {PUBLIC_START_QUESTS} from '../source-systems/data/public-quest-index.js';
import {canPractice,skillProgress} from '../source-systems/training.js';
import {sourceCharacterProgress,sourceAbilityProfile} from '../source-systems/canonical-source.js';
import {checkAbilityLearning} from '../source-systems/progression.js';
import {CURRENT_COMBAT_ABILITIES,COMBAT_PILOT,sameCombatArea,combatEffect,combatExtraSummary} from '../source-systems/combat-effects.js';
import {projectEquipmentBonuses} from '../source-systems/source-rules.js';
/** @typedef {import('../world/context-contracts.js').PresentationState} SourceRenderState */
/** @typedef {{find:import('./controls.js').UIControls['find'],require:import('./controls.js').UIControls['require'],attributeControl:(key:string)=>HTMLInputElement,actionPending:boolean,gmPending:boolean,resetDraft:(key:string)=>void}} SourceRenderControls */
/** @param {SourceRenderState|null} s @param {SourceRenderControls} ui */
export function renderSourceCampaign(s,ui){
  const {find:qs,require:control,attributeControl,actionPending,gmPending,resetDraft}=ui;
  const setup=qs('jh-source-setup'),active=qs('jh-source-active'),summary=qs('jh-source-summary');
  if(!setup||!active||!summary)return;
  const x=s?.sourceSystems;
  setup.hidden=!!x;active.hidden=!x;
  control('jh-source-attach').disabled=!s||s.revision!==0||actionPending||gmPending;
  if(!s){summary.textContent='Create a campaign first. Source data is not attached by default.';return;}
  if(!x){summary.textContent=s.revision===0?'Select a canon story start, then attach it to this new campaign. No save is changed before confirmation.':'Source not attached. Attachment is restricted to the original genesis revision; existing campaigns are preserved.';return;}
  const item=control('jh-source-item'),slot=control('jh-source-slot'),ability=control('jh-source-ability'),quest=control('jh-source-quest');
  const allocated=x.attributeAllocation??null;
  const attributeBox=control('jh-source-attribute-fields');
  if(attributeBox)attributeBox.hidden=!!allocated;
  const inputs=REGISTRY.settings.attributeNames.map(k=>Number(attributeControl(k).value));
  control('jh-source-assign-attributes').disabled=!!allocated||actionPending||gmPending||
   !inputs.every(n=>Number.isSafeInteger(n)&&n>=8&&n<=16)||inputs.reduce((sum,n)=>sum+n-8,0)!==28;
  control('jh-source-attribute-summary').textContent=allocated?
    'Allocated source base attributes: '+JSON.stringify(allocated)+' · trait/equipment bonuses apply only to source prerequisites':
    'Not allocated · one valid 28-point allocation remains available (even for M7.0 saves).';
  const availableStones=x.inventory['Spirit Stones']||0;
  control('jh-source-redeem').disabled=!availableStones||actionPending||gmPending||
    !Object.hasOwn(s.wallets.pc_001,'spirit_stones');
  control('jh-source-stone-quantity').max=String(availableStones);
  const noteSelect=control('jh-source-note-select');
  /** @param {HTMLSelectElement} node @param {string[]} names */
  const fill=(node,names)=>{
    syncOptions(node,names.map(name=>({label:name,value:name})));
    node.disabled=!names.length;
  };
  const items=Object.keys(x.inventory).filter(name=>x.inventory[name]>0&&creatorItemDefinition(s,name)?.slot).sort();
  const slots=Object.keys(x.equipped).sort();
  const quests=REGISTRY.storyStarts[x.storyStart]?.startingQuests.filter(name=>Object.hasOwn(PUBLIC_START_QUESTS,name))||[];
  const live=x.observations.filter(n=>!n.retracted);
  fill(item,items);fill(slot,slots);fill(ability,x.learnedAbilities);fill(quest,quests);
  syncOptions(noteSelect,live.map(note=>({label:`${note.id} · ${note.kind} · ${note.text.slice(0,50)}`,value:note.id})));
  noteSelect.disabled=!live.length;
  control('jh-source-bonuses').textContent='Source equipment bonuses (prerequisites; explicit equipped-sword attack maps selected weapons only):\n'+JSON.stringify(projectEquipmentBonuses(x.inventory,x.equipped,s.creatorTools?.customItems).bonuses,null,2);
  const disable=actionPending||gmPending;
  const practice=control('jh-source-practice-skill'),eligible=effectiveSkillNames(s).filter(n=>canPractice(n,!!sourceCharacterProgress(s)));
  fill(practice,eligible);
  control('jh-source-practice').disabled=disable||!eligible.length||skillProgress(x.training?.[practice.value]?.sessions||0).nextXP===null;
  control('jh-source-practice-summary').textContent=eligible.length?eligible.map(n=>{const p=skillProgress(x.training?.[n]?.sessions||0);return `${n}: level ${p.level} · ${p.nextXP===null?'MAX':p.progressXP+'/'+p.nextXP+' XP'} · total XP ${p.totalXP}`;}).join('\n'):'No supported practice skill is known yet. Learn one in Your adventure; extended practice also requires character progression.';
  const stage=cultivationStage(s);let cultivationError='';
  /** @param {string} kind */
  const gate=kind=>{try{previewCultivation(s,{kind,actorId:'pc_001',origin:'manual-ui',payload:{}});return true;}catch(e){cultivationError=errorMessage(e);return false;}};
  const canBegin=gate('CULTIVATION_BEGIN'),beginError=cultivationError;
  control('jh-cultivation-begin').disabled=disable||!canBegin;
  cultivationError='';const canAdvance=gate('CULTIVATION_ADVANCE');
  control('jh-cultivation-advance').disabled=disable||!canAdvance;
  const req=cultivationRequirements(s);
  control('jh-cultivation-status').textContent=s.higherCultivation?
    `${cultivationLabel(s)} · ${s.sourceCultivation?'The mortal cultivation path is complete.':'This character began at an immortal realm; no mortal cultivation path is required.'} See RPG progression & journeys → Immortal cultivation for this path.`:
    stage?`${cultivationLabel(s)} · ${stage.complete?'Mortal cap':cultivationError||'Ready'}${req?`\nNext: ${req.next} · earned Qi Circulation ${req.earnedSkill}/${req.skill} · Qi ${s.actors.pc_001.qi}/${req.qi} · progress ${s.actors.pc_001.cultivationProgress}/${req.progress} · meridian ${s.actors.pc_001.meridianIntegrity}/${req.meridian} · cost ${req.cost} Qi${req.pill?' + 1 spirit pill; d20 >= 11':''}`:''}`:`Not enabled · ${canBegin?'Ready':beginError}. Requires Foundation Establishment, known Qi Circulation and character progression.`;
  const prog=sourceCharacterProgress(s),learn=control('jh-source-learn-ability'),increase=control('jh-source-increase-attribute');
  control('jh-source-progress-enable').disabled=disable||!allocated||!!prog;
  const profile=prog?sourceAbilityProfile(s,{permanent:true}):null;
  const choices=profile?Object.keys(REGISTRY.abilities).filter(n=>checkAbilityLearning(profile,n).ok).sort():[];
  const increases=x.progression?.attributeIncreases;
  const attrs=prog&&allocated&&increases?REGISTRY.settings.attributeNames.filter(n=>allocated[n]+(increases[n]||0)<100):[];
  fill(learn,choices);fill(increase,attrs);
  control('jh-source-learn').disabled=disable||!prog||prog.abilityAvailable<1||!choices.length;
  control('jh-source-increase').disabled=disable||!prog||prog.attributeAvailable<1||!attrs.length;
  control('jh-source-progress-summary').textContent=prog?`Character level ${prog.level} · total XP ${prog.totalXP} · ${prog.nextXP===null?'MAX':prog.progressXP+'/'+prog.nextXP+' XP'}\nAbility points: ${prog.abilityAvailable} / ${prog.abilityEarned} earned · attribute points: ${prog.attributeAvailable} / ${prog.attributeEarned} earned\nPending trait picks (not spendable): ${prog.traitPicksPending}\nPermanent attributes (incl. trait bonuses): ${JSON.stringify(profile?.attributes??{})}`:'Not enabled. Allocate starting attributes first, then explicitly enable progression.';
  control('jh-source-equip').disabled=disable||!items.length;
  control('jh-source-unequip').disabled=disable||!slots.length;
  control('jh-source-cast').disabled=disable||!x.learnedAbilities.length;
  const pc=s.actors.pc_001, npc=s.actors.npc_001,ward=s.sourceCombat?.ward;
  let powerReady=false;try{previewPowerEnable(s,{kind:'COMBAT_POWER_ENABLE',actorId:'pc_001',origin:'manual-ui',payload:{}});powerReady=pc.alive;}catch{}
  control('jh-power-enable').disabled=disable||!powerReady;
  control('jh-power-status').textContent=powerSummary(s)||'Optional local combat rules; requires character progression. No base-stat or resource changes.';
  let disciplineReady=false;try{previewDisciplineEnable(s,{kind:'COMBAT_DISCIPLINE_ENABLE',actorId:'pc_001',origin:'manual-ui',payload:{}});disciplineReady=pc.alive;}catch{}
  control('jh-discipline-enable').disabled=disable||!disciplineReady;
  control('jh-discipline-status').textContent=disciplineSummary(s)||'Optional: require equipped sword for blade casts; source armor reduces basic attacks. Extraordinary victory remains locked.';
  let canRestock=false;try{previewShopRestock(s,{kind:'SHOP_RESTOCK_ENABLE',actorId:'pc_001',origin:'manual-ui',payload:{}});canRestock=pc.alive;}catch{}
  control('jh-restock-enable').disabled=disable||!canRestock;const restock=restockStatus(s);control('jh-restock-status').textContent=restock?`Cycle ${restock.cycle} · next supply in ${restock.ticksUntilRestock} ticks · purchase records ${restock.purchaseRecords}${restock.compact?' · compact ledger':`/${restock.cap}`}`:'Finite stock. Enable living world before opting into replenishment.';
  let canCompact=false;try{previewShopCompact(s,{kind:'SHOP_LEDGER_COMPACT',actorId:'pc_001',origin:'manual-ui',payload:{}});canCompact=pc.alive;}catch{}
  control('jh-shop-compact').disabled=disable||!canCompact;
  const shopItem=control('jh-source-shop-item'),shopQty=Number(control('jh-source-shop-qty').value);
  fill(shopItem,Object.keys(SOURCE_SHOP));
  let shopStatus='Ready';let canBuy=false;
  try{if(!pc.alive)throw Error('ACTOR_INCAPACITATED');previewSourcePurchase(s,{kind:'SOURCE_PURCHASE_ITEM',actorId:'pc_001',origin:'manual-ui',payload:{merchant:SHOP_MERCHANT,itemId:shopItem.value,quantity:shopQty}});canBuy=true;}catch(e){shopStatus=errorMessage(e);}
  control('jh-source-shop-buy').disabled=disable||!canBuy;
  control('jh-source-shop-status').textContent=Object.entries(SOURCE_SHOP).map(([name,row])=>`${name}: ${row.price} stones each · ${shopStock(s,name)}/${row.stock} left`).join('\n')+`\nSelected total: ${Number.isSafeInteger(shopQty)&&shopQty>=1&&shopQty<=3?SOURCE_SHOP[shopItem.value].price*shopQty:'—'} · ${shopStatus}`;
  const localVendor=pc.locationId==='Spirit Herb Market'&&pc.areaId==='Main Market'&&localScheduledNPCs(s,{limit:32}).some(n=>n.name===SHOP_MERCHANT);
  const production=productionView(s), productionLines=[];
  for(const [id,kind] of /** @type {const} */ ([['jh-production-enable','PRODUCTION_ENABLE'],['jh-herb-gather','HERB_GATHER'],['jh-pill-craft','PILL_CRAFT'],['jh-herb-sell','HERB_SELL'],['jh-produced-buy','PRODUCED_PILL_BUY']])){let reason='Ready';try{if(!pc.alive)throw Error('ACTOR_INCAPACITATED');previewProduction(s,{actorId:'pc_001',origin:'manual-ui',kind,payload:{}});}catch(e){reason=errorMessage(e);}control(id).disabled=disable||reason!=='Ready';productionLines.push(`${kind}: ${reason}`);}
  control('jh-production-status').textContent=(production?`Gathered ${production.gathered} · Refined ${production.crafted} · Sold ${production.sold} · ${localVendor?`Merchant receipts available ${production.merchantReserve} SS · Pending herbs ${production.pendingHerbs} · Refined stock ${production.producedStock} · Unit price ${production.producedPrice} SS`:'Merchant stock visible at market when present'}\n`:'Not enabled\n')+productionLines.join('\n');
  const supply=supplyView(s);
  for(const [id,kind,payload] of /** @type {const} */ ([['jh-supply-enable','FACTION_SUPPLY_ENABLE',{}],['jh-supply-contribute','FACTION_SUPPLY_CONTRIBUTE',{amount:Number(control('jh-supply-amount').value)}]])){let reason='Ready';try{if(!pc.alive)throw Error('ACTOR_INCAPACITATED');previewProduction(s,{actorId:'pc_001',origin:'manual-ui',kind,payload});}catch(e){reason=errorMessage(e);}control(id).disabled=disable||reason!=='Ready';control(id).title=reason;}
  control('jh-supply-status').textContent=supply?(localVendor?`Celestial Pill Tower local supply fund · Balance ${supply.balance} SS · Purchased ${supply.supplies}/8 pills · Refined unit price ${supply.price} SS`:'Supply fund active · details visible at market when alchemist is present'):'Not enabled';
  const pill=control('jh-source-consumable');
  fill(pill,Object.keys(x.inventory).filter(n=>consumableEffect(n)).sort());
  const effect=consumableEffect(pill.value);
  control('jh-source-consume').disabled=disable||!pc.alive||!effect||pc[effect.field]>=pc[effect.cap];
  const localTargets=studioCombatTargets(s);
  fill(control('jh-combat-target'),localTargets.map(a=>a.id));
  const selectedEffect=combatEffect(ability.value);
  control('jh-combat-cast').disabled=disable||!pc.alive||!CURRENT_COMBAT_ABILITIES.includes(ability.value)||!bladeCastAllowed(s,ability.value)||((selectedEffect?.kind==='typed-strike'||(selectedEffect?.kind==='strike'&&selectedEffect.requiresPower))&&!s.sourcePower)||(selectedEffect?.target==='enemy'&&!localTargets.length);
  const weapon=weaponDamageBonus(s),extras=combatExtraSummary(s);
  control('jh-equipped-attack').disabled=disable||!pc.alive||!weapon||!localTargets.length||pc.qi<10;
  control('jh-equipped-attack').textContent=weapon?`Attack with ${weapon.name} (+${weapon.bonus} damage)`:'Attack with equipped source sword';
  control('jh-combat-spar').disabled=disable||!!s.npcCombat?.active||!(s.sourceCombat||s.sourcePower)||!pc.alive||!npc?.alive||npc.qi<10||!sameCombatArea(pc,npc);
  control('jh-combat-summary').textContent=`${s.sourceCombat?'Combat pilot active':'Combat pilot not yet used'} · Qi Ward: ${ward?`${COMBAT_PILOT.wardCapacity} HP, expires tick ${ward.expiresAt}`:'inactive'}${extras.length?' · '+extras.join(' · '):''}\nPlayer HP ${pc.hp}/${pc.maxHp} · Qi ${pc.qi}/${pc.maxQi}\n`+localTargets.map(a=>`${a.displayName}: HP ${a.hp}/${a.maxHp} · Qi ${a.qi}/${a.maxQi} · meridians ${a.meridianIntegrity}/100${s.sourcePower?` · realm ${a.realmId} · gap ${powerModifiers(s,'pc_001',a.id,'Sword Art').gap}`:''}${disciplineSummary(s)&&powerModifiers(s,'pc_001',a.id,'Sword Art').gap===-1?` · extraordinary evidence ${extraordinaryEvidence(s,'pc_001',a.id).count}/2 (victory locked)`:''}`).join('\n');
  const canon=canonicalQuestView(s);const cq=control('jh-canon-quest-status'),cb=control('jh-canon-quest-accept');
  cq.textContent=canon&&quest.value===canon.questId?`Canon quest: ${canon.phase}. Actual breakthrough required; no authored reward.`:'This quest is a notebook entry only; narrative predicates not implemented.';
  cb.hidden=!(canon&&quest.value===canon.questId);cb.disabled=disable||!canon?.ready;
  const ndk=`${s.campaignId}|${s.branchId}|${s.revision}|${quest.value}`;resetDraft(ndk);
  const nv=narrativeQuestView(s,quest.value);control('jh-narrative-review').hidden=!nv;control('jh-narrative-status').textContent=nv?`${nv.type} · ${nv.attested?'PLAYER ATTESTED — UNVERIFIED: '+nv.note:'Not adjudicated'}`:'';
  control('jh-narrative-attest').disabled=disable||!nv?.tracked||nv.attested||!control('jh-narrative-confirm').checked||!control('jh-narrative-note').value.trim();control('jh-narrative-retract').disabled=disable||!nv?.attested||!control('jh-narrative-confirm').checked;
  control('jh-source-track').disabled=disable||!quests.length||Boolean(x.tracked[quest.value]);
  control('jh-source-untrack').disabled=disable||!quests.length||!x.tracked[quest.value];
  control('jh-source-note-add').disabled=disable||!quests.length||!x.tracked[quest.value];
  control('jh-source-note-retract').disabled=disable||!live.length;
  summary.textContent=`Story: ${x.storyStart} | Source: ${x.sourceHash.slice(0,12)}…
`+
    `Owned source item types: ${Object.keys(x.inventory).length}; equipped slots: ${slots.length}
`+
    `Learned source abilities: ${x.learnedAbilities.length}; cooldown records: ${Object.keys(x.lastUsed).length}
`+
    `Tracked quests: ${Object.keys(x.tracked).length}; player notes: ${live.length} (unverified)
`+
    `Qi: ${s.actors.pc_001.qi}/${s.actors.pc_001.maxQi} (shared canonical actor resource)
`+
    `Source Spirit Stones: ${availableStones}; redeemed: ${x.currencyRedeemed||0}; wallet: ${s.wallets.pc_001.spirit_stones??'not mapped'}
`+
    `Main repository revision: ${s.revision} · status: source mechanics; unmapped story predicates remain unverified`;
}

