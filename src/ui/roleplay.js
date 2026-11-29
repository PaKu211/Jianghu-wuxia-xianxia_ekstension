import {rpgCombatModifiers,rpgEffectiveTraits} from '../source-systems/rpg-progression.js';
import {abilityEffectsView} from '../source-systems/ability-catalog.js';
import {CURRICULUM_SKILLS} from '../source-systems/skill-curriculum.js';
import {sourceAbilityProfile} from '../source-systems/ability-profile.js';
import {effectiveSkillNames,effectiveTraining} from '../source-systems/skill-access.js';
/** @typedef {import('../world/context-contracts.js').PresentationRecord} PresentationRecord */
/** @typedef {{name:string,value:string|number}} SheetRow */
/** @typedef {NonNullable<ReturnType<typeof projectRoleplay>>} RoleplayView */
import {canonicalQuestView} from '../world/canonical-quests.js';
import {cultivationLabel} from '../source-systems/cultivation.js';
/** M8.1: bounded, read-only presentation of committed campaign state.
 * No model, storage, mutation, private lore, or new gameplay rules. */
import {localScheduledNPCs} from '../world/npc-autonomy.js';
import {localSocialEvidence} from '../world/social-consequences.js';
import {localWorldPulse,formatWorldPulse} from '../world/living-world.js';
import {sourceCharacterProgress} from '../source-systems/canonical-source.js';
import {canPractice,skillProgress} from '../source-systems/training.js';
import {combatExtraSummary,COMBAT_PILOT} from '../source-systems/combat-effects.js';
const LIMIT=24;
/** @param {unknown} v */
const text=(v,max=160)=>String(v??'').slice(0,max);
/** @param {Record<string,unknown>|null|undefined} v */
const rows=(v,limit=LIMIT)=>Object.entries(v??{}).slice(0,limit).map(([k,value])=>({name:text(k),value:typeof value==='number'?value:text(value)}));
/** @param {object|null|undefined} v */
const count=v=>Object.keys(v??{}).length;
/** @param {string} name @param {number} value @param {number} max */
function meter(name,value,max){return {name,value,max,percent:Number.isFinite(value)&&Number.isFinite(max)&&max>0?Math.max(0,Math.min(100,100*value/max)):0};}
/** @param {PresentationRecord|null|undefined} record */
export function projectRoleplay(record){
 const s=record?.state,p=s?.actors?.pc_001;if(!s||!p)return null;
 const x=s.sourceSystems,progress=x?sourceCharacterProgress(s):null,training=effectiveTraining(s);
 const traits=x?rpgEffectiveTraits(s):[],mods=rpgCombatModifiers(s),rpg=s.rpgProgression;
 const locals=localScheduledNPCs(s,{limit:32}),social=localSocialEvidence(s,{limit:5});
 const inventory=s.inventories.pc_001,ward=s.sourceCombat?.ward;
 const event=record.event;
 const recent=event&&event.branchId===s.branchId&&event.sequence===s.revision?text(event.payload?.summary,320):'';
 return {name:text(p.displayName),realm:text(cultivationLabel(s)),alive:p.alive,location:text(p.locationId),area:text(p.areaId),tick:s.logicalTick,revision:s.revision,
  meters:[meter('HP',p.hp,p.maxHp),meter('Qi',p.qi,p.maxQi),meter('Cultivation',p.cultivationProgress,100),meter('Meridians',p.meridianIntegrity,100),...(rpg?[meter('Willpower',rpg.willpower,rpg.maxWillpower)]:[])],
  wallet:rows(s.wallets.pc_001),inventory:rows(inventory.items),inventoryCount:count(inventory.items),capacity:inventory.capacity,
  attributes:[{name:'Attack',value:p.attackRating},{name:'Defense',value:p.defenseRating},{name:'Armor',value:p.armorRating},...(rpg?[{name:'RPG hit modifier',value:mods.hit},{name:'RPG defense modifier',value:mods.defense},{name:'RPG physical damage',value:mods.physicalDamage},{name:'RPG Qi damage',value:mods.qiDamage},{name:'RPG armor modifier',value:mods.armor}]:[])],
  effects:[...(ward?[`Qi Ward: ${COMBAT_PILOT.wardCapacity} HP barrier · expires t${ward.expiresAt}`]:[]),...combatExtraSummary(s),...(s.sourcePower?['Realm combat hierarchy active']:[]),...(rpg?[`Meditation Depth ${rpg.meditationDepth}/5`]:[]),...abilityEffectsView(s).active.map(e=>`${e.name}: ${e.targetId}, expires t${e.expiresAt}${e.hitsRemaining?`, ${e.hitsRemaining} hits`:''}`)],
  source:x?{story:text(x.storyStart),inventory:rows(x.inventory),inventoryCount:count(x.inventory),equipped:rows(x.equipped),equipmentCount:count(x.equipped),
   traits:traits.slice(0,LIMIT).map(v=>text(v)),traitCount:traits.length,
   skills:effectiveSkillNames(s).slice(0,LIMIT).map(name=>({name:text(name),practice:canPractice(name,!!progress)||(!!s.skillCurriculum&&CURRICULUM_SKILLS.includes(name))?skillProgress(training[name]?.sessions??0):null})),skillCount:effectiveSkillNames(s).length,
   attributes:rows(rpg?sourceAbilityProfile(s).attributes:x.attributeAllocation),effectiveAttributes:!!rpg,learned:x.learnedAbilities.slice(0,LIMIT).map(v=>text(v)),learnedCount:x.learnedAbilities.length,
   quests:Object.keys(x.tracked).slice(0,LIMIT).map(v=>text(v)),questCount:count(x.tracked),canonicalQuest:s.canonicalQuest?canonicalQuestView(s):null,narrativeAttested:Object.keys(s.narrativeAdjudication?.records??{}).slice(0,LIMIT).map(v=>text(v)),
   progress:progress?{level:progress.level,totalXP:progress.totalXP,progressXP:progress.progressXP,nextXP:progress.nextXP,abilityAvailable:progress.abilityAvailable,attributeAvailable:progress.attributeAvailable}:null}:null,
  nearby:locals.slice(0,8).map(n=>({name:text(n.name),role:text(n.role),visits:s.npcMemory?.contacts?.[n.name]?.visits??0,simulated:n.kind==='SIMULATED_LOCAL_ERRAND',
   lastSocial:social.filter(e=>e.name===n.name).at(-1)?.response??null})),nearbyCount:locals.length,
  pulses:localWorldPulse(s,3).map(e=>({tick:e.tick,text:text(formatWorldPulse(e),240)})),recent};
}
/** @type {Record<string,string>} */
const ESCAPES={'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'};
// Escape every dynamic string (including imported names and event summaries).
/** @param {unknown} v */
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>(ESCAPES[c]??c));
/** @param {readonly SheetRow[]} entries */
const list=(entries,empty='None recorded')=>entries.length?`<dl class="jh-sheet-list">${entries.map(r=>`<div><dt>${esc(r.name)}</dt><dd>${esc(r.value)}</dd></div>`).join('')}</dl>`:`<p class="jh-muted">${esc(empty)}</p>`;
/** @param {readonly string[]} entries @param {number} total */
const names=(entries,total)=>entries.length?`${entries.map(esc).join(' · ')}${total>entries.length?` · +${total-entries.length} more`:''}`:'None recorded';
/** @param {readonly unknown[]} entries @param {number} total */
const capped=(entries,total)=>total>entries.length?`<p class="jh-muted">Showing ${entries.length} of ${total}.</p>`:'';
/** @param {RoleplayView|null|undefined} v */
export function hudMarkup(v){if(!v)return '<p class="jh-muted">No campaign saved in this chat. Create a new campaign to begin.</p>';
 return `<div class="jh-hud"><div class="jh-hud-top"><div class="jh-hud-emblem" aria-hidden="true">江</div><div class="jh-hud-name"><strong>${esc(v.name)}</strong><span>${esc(v.realm)} · ${v.alive?'Alive':'Dead'}</span></div><div class="jh-hud-time">Tick ${esc(v.tick)} · Rev ${esc(v.revision)}</div></div>
 <div class="jh-scene-location"><span class="jh-eyebrow">Current scene</span><strong>${esc(v.location)}${v.area?' / '+esc(v.area):''}</strong></div>
 <div class="jh-meter-grid">${v.meters.map((m,i)=>`<div class="jh-meter jh-meter-${i}"><div><span>${esc(m.name)}</span><strong>${esc(m.value)}/${esc(m.max)}${m.name==='Cultivation'||m.name==='Meridians'?'%':''}</strong></div><progress aria-label="${esc(m.name)}" value="${esc(m.percent)}" max="100"></progress></div>`).join('')}</div>
 <div class="jh-wallet">${v.wallet.map(r=>`<span>${esc(r.name.replaceAll('_',' '))} <b>${esc(r.value)}</b></span>`).join('')}<span>Nearby <b>${v.nearbyCount===32?'32+':v.nearbyCount}</b></span></div>
 ${v.effects.length?`<div class="jh-effect-list">${v.effects.map(e=>`<span>${esc(e)}</span>`).join('')}</div>`:''}
 <div class="jh-last-event"><span class="jh-eyebrow">Last committed action</span><div>${esc(v.recent||'No action on this revision.')}</div></div></div>`;
}
/** @param {RoleplayView|null|undefined} v */
export function sheetMarkup(v){if(!v)return '<p class="jh-muted">No campaign active.</p>';
 const x=v.source;
 return `<div class="jh-sheet-grid"><section><h3>Character</h3>${list(v.attributes)}${x?`<p class="jh-muted">Source profile: ${esc(x.story)}</p><h4>${x.effectiveAttributes?'Effective':'Allocated'} source attributes</h4>${list(x.attributes,'Not allocated')}<h4>Traits</h4><p>${names(x.traits,x.traitCount)}</p>`:'<p class="jh-muted">No source profile attached.</p>'}</section>
 <section><h3>Progression</h3>${x?.progress?`<p>Level ${x.progress.level} · ${x.progress.totalXP} total XP</p><p>${x.progress.nextXP===null?'MAX':`${x.progress.progressXP}/${x.progress.nextXP} XP to next level`}</p><p>${x.progress.abilityAvailable} ability / ${x.progress.attributeAvailable} attribute points available</p>`:'<p class="jh-muted">Character XP progression not enabled.</p>'}${x?`<h4>Known skills</h4>${list(x.skills.map(s=>({name:s.name,value:s.practice?`Lv ${s.practice.level} · ${s.practice.totalXP} XP`:'Practice not mapped'})))}${capped(x.skills,x.skillCount)}<h4>Learned techniques</h4><p>${names(x.learned,x.learnedCount)}</p>`:''}</section>
 <section><h3>Starter inventory</h3><p class="jh-muted">Capacity: ${esc(v.capacity)}</p>${list(v.inventory)}${capped(v.inventory,v.inventoryCount)}</section>
 <section><h3>Source inventory &amp; equipment</h3>${x?`${list(x.inventory)}${capped(x.inventory,x.inventoryCount)}<h4>Equipped slots</h4>${list(x.equipped)}${capped(x.equipped,x.equipmentCount)}`:'<p class="jh-muted">No source inventory attached.</p>'}<p class="jh-muted">Separate from starter inventory; no merged balances.</p></section>
 <section><h3>Quest notebook</h3>${x?`<p>${names(x.quests,x.questCount)}</p>`:'<p class="jh-muted">No source quest notebook attached.</p>'}${x?.canonicalQuest?`<p>${esc(x.canonicalQuest.questId)} · ${esc(x.canonicalQuest.phase)}</p>`:''}${x?.narrativeAttested?.length?`<p>Player-attested (unverified): ${x.narrativeAttested.map(esc).join(' · ')}</p>`:''}<p class="jh-muted">Tracked only for unmapped quests unless player adjudicated; no invented rewards.</p></section></div>`;
}
/** @param {RoleplayView|null|undefined} v */
export function sceneMarkup(v){if(!v)return '<p class="jh-muted">No campaign active.</p>';
 return `<h3>Nearby people</h3><div class="jh-scene-roster">${v.nearby.length?v.nearby.map(n=>`<article><span class="jh-npc-monogram" aria-hidden="true">${esc(Array.from(n.name)[0]||'?')}</span><div><strong>${esc(n.name)}</strong><span>${esc(n.role)}${n.simulated?' · simulated visit':''}</span><span>${n.visits?`Met ${esc(n.visits)}×`:'Not yet met'}${n.lastSocial?' · '+esc(n.lastSocial)+' (simulated)':''}</span></div></article>`).join(''):'<p class="jh-muted">No public NPC projected in this area.</p>'}</div>${v.nearbyCount>v.nearby.length?`<p class="jh-muted">Showing ${v.nearby.length} of ${v.nearbyCount===32?'32+':v.nearbyCount} nearby NPCs.</p>`:''}<p class="jh-muted">Meeting and conversation evidence are not affection, trust, or consent.</p><h3>Local world activity</h3>${v.pulses.length?`<ul class="jh-scene-pulses">${v.pulses.map(p=>`<li>Tick ${esc(p.tick)}: ${esc(p.text)}</li>`).join('')}</ul>`:'<p class="jh-muted">No public local activity recorded yet.</p>'}`;
}
