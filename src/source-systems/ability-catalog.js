import {absorbNpcTacticalGuard} from '../world/npc-tactics.js';
/** Versioned ability components and an honest, structured catalog compiler.
 * Descriptions are reference data, never executable scripts. Only the explicit
 * table below can change state. Historical COMBAT_CAST mappings are unchanged.
 */
import {studioCombatModifiers,absorbStudioWard} from '../creator/studio-combat.js';
import {REGISTRY,SOURCE_SHA256} from './data/public-registry.js';
import {canonical,safeAdd} from '../core/crypto.js';
import {exactKeys as exact,boundedInteger as integer} from './gameplay-contracts.js';
import {sourceAbilityProfile} from './ability-profile.js';
import {checkAbilityUse} from './source-rules.js';
import {SOURCE_CONSUMABLES} from './consumables.js';
import {sameCombatArea} from './combat-location.js';
import {powerModifiers,powerHit,powerRawDamage,powerHpDamage} from './combat-power.js';
import {manualOrReviewedV3} from '../ai/reviewed-actions-v3.js';
import {rpgResourcePool,rpgSpendResources,rpgCombatModifiers} from './rpg-progression.js';

export const ABILITY_KINDS=Object.freeze(['ABILITY_EFFECTS_ENABLE','ABILITY_EXECUTE']);
export const ABILITY_EFFECTS_FORMAT='jianghu-ability-effects-v1';
export const ABILITY_EFFECTS_POLICY='jianghu-ability-components-v1';
const REQUIRED_TYPES=new Set(['skill','attribute','trait','resource','characterLevel']);
const BONUS_TYPES=new Set(['skill','attribute','resource','stat']);
const ACTIVE_SLOTS=Object.freeze(['ward','resistance','bind','silence','weaken']);
// Historical names are pinned here to keep the dependency graph one-way when
// combat-effects consumes the new mitigation hooks. Tests compare this list
// against the original resolver; an accidental divergence fails acceptance.
export const LEGACY_ABILITY_NAMES=Object.freeze(['Qi Ward','Qi Burst','Qi Reinforcement','Qi Healing Circulation','Ice Prison Bind','Qi Infusion Strike','Qi Circulation - Emergency Meridian Reset','Flame Palm Strike','Flame Blade - Azure Lotus','Ice Blade - Frozen Star Slash','Basic Iron Fist','Stone Palm Strike','Mountain-Crushing Palm','Sword Qi Slash','Sword Art - Crescent Moon Slash','Plum Blossom First Form Morning Dew','Plum Blossom Second Form Wind Through Branches']);
/** @typedef {'restore'|'ward'|'resistance'|'bind'|'silence'|'strike'} EffectKind */
/** @typedef {{kind:EffectKind,target:'self'|'enemy'|'living',duration:number,amount:number,meridian:number,hits:number,halve:boolean,rooted:boolean,qiPerTick:number,qiTransferPerHit:number,vitalityTransferPerHit?:number,bonus:number,armorPierce:number,hit:number,defense:number,damageType:string,masterySkill:string,blocksRecovery:boolean,scope:string,limits:readonly string[]}} AbilityEffect */
/** @typedef {{name:string,targetId:string,castTick:number,expiresAt:number,hitsRemaining:number}} ActiveAbilityEffect */
/** @typedef {{format:string,policy:string,sourceHash:string,enabledRevision:number,enabledTick:number,uses:number,lastCast:{name:string,targetId:string,tick:number,revision:number}|null,active:Record<string,ActiveAbilityEffect>}} AbilityEffectsLedger */
/** @typedef {import('./ability-profile.js').ProfileState & import('./gameplay-contracts.js').CombatPowerState & import('./rpg-contracts.js').RpgState & {abilityEffects?:AbilityEffectsLedger,worldStudio?:{combat?:import('../creator/studio-combat.js').StudioCombat}}} AbilityState */
/** @typedef {import('./gameplay-contracts.js').ActionCommand} ActionCommand */
/** @typedef {{kind:'ABILITY_EFFECTS_ENABLE',tick:number,revision:number}|{kind:'ABILITY_EXECUTE',name:string,targetId:string,tick:number,revision:number,costs:Record<string,number>,effect:AbilityEffect}} AbilityGate */
/** @typedef {{techniques:{basic_sword:{hitThreshold:number,baseDamage:number}}}} AbilityRules */
/** @param {string} code @returns {never} */
function fail(code){throw Error(code);}
/** @param {EffectKind} kind @param {Partial<Omit<AbilityEffect,'kind'>>} options @returns {AbilityEffect} */
function effect(kind,options){return Object.freeze({kind,target:'self',duration:0,amount:0,meridian:0,hits:0,halve:false,rooted:false,qiPerTick:0,qiTransferPerHit:0,bonus:0,armorPierce:0,hit:0,defense:0,damageType:'physical',masterySkill:'Qi Circulation',blocksRecovery:false,scope:'Explicit bounded component',...options,limits:Object.freeze([...(options.limits??[])])});}
/** Local transfer amounts are explicit when source prose does not specify one. */
const ABYSS_BLADE_QI_TRANSFER_PER_HIT=5;
const HARVEST_STRIKE_QI_TRANSFER_PER_HIT=3;
const CRIMSON_PETALS_VITALITY_TRANSFER_PER_HIT=8;
const BLOOD_BLADE_CRIMSON_DRAIN_VITALITY_TRANSFER_PER_HIT=11;
/** Every number that is not a source prerequisite, cooldown, or strike bonus is
 * local balance for this immutable v1 policy. Scope omissions are user-visible.
 * @type {Record<string,AbilityEffect>} */
const mapped={
 'Bruise-Fading Breath':effect('restore',{amount:12,scope:'Self: restores up to 12 HP',limits:['No bone repair, poison cure, or regeneration of severed parts']}),
 'Marrow-Deep Recovery Pulse':effect('restore',{amount:24,scope:'Self: restores up to 24 HP',limits:['Hairline-fracture recovery is represented by HP; no limb reconstruction']}),
 'Undying Marrow Recovery':effect('restore',{amount:60,scope:'Self: restores up to 60 HP',limits:['Cannot revive; hunger and anatomy are not simulated']}),
 'Divine Qi - Healing Radiance':effect('restore',{target:'living',amount:18,meridian:10,scope:'One living local patient: HP and meridian recovery',limits:['No revival, body-part reconstruction, or permanent maximum increase']}),
 // shortcut: source gives no recovery values; use bounded local caps and omit body reconstruction/revival.
 'Phoenix Renewal':effect('restore',{target:'self',amount:24,meridian:15,scope:'Self: restores up to 24 HP and 15 meridian',limits:['Local caps: 24 HP and 15 meridian','No revival, body reconstruction, permanent maximum increase, or body alteration']}),
 'Wind Barrier':effect('ward',{duration:4,amount:21,hits:1,scope:'Self: one incoming hit absorbs up to 21 damage',limits:['No projectile redirection or knockback']}),
 'Blade Qi Armor':effect('ward',{duration:7,amount:10,hits:3,scope:'Self: three plates, each absorbs up to 10 from one hit',limits:['No retaliatory sword damage']}),
 'Formation Armor':effect('ward',{duration:6,amount:9,hits:3,scope:'Self: three protective marks, 9 absorption per hit',limits:['No permanent tattoo or crafting system']}),
 'Earthen Fortress':effect('ward',{duration:5,amount:27,hits:1,scope:'Self: one defensive earth barrier',limits:['No terrain alteration or group protection']}),
 'Golden Bell Shield':effect('ward',{duration:6,amount:24,hits:2,scope:'Self: two guarded hits',limits:['No sound propagation or projectile deflection simulation']}),
 'Thickened Blood Ward':effect('ward',{duration:4,amount:38,hits:1,scope:'Self: one heavy-blow ward; cannot renew while active',limits:['No blood physiology simulation']}),
 'Iron Bell Stance':effect('ward',{duration:2,amount:0,hits:1,halve:true,rooted:true,scope:'Self: halves the next incoming strike',limits:['No offensive counterattack is generated']}),
 'Eight Trigram Barrier':effect('ward',{duration:8,amount:11,hits:3,scope:'Self: three rotating barrier layers',limits:['Yin/yang damage-type rotation is not simulated']}),
 'Root Fortress':effect('ward',{duration:7,amount:30,hits:2,scope:'Self: two layers of living-root protection',limits:['No ally protection, terrain creation, or regenerating roots']}),
 'Defensive Qi Circulation':effect('resistance',{duration:3,amount:3,scope:'Self: reduces each incoming hit by up to 3',limits:['No automatic defense against every narrative disruption']}),
 'Iron Body Stance':effect('resistance',{duration:3,amount:4,rooted:true,masterySkill:'Body Tempering',scope:'Self: rooted stance with 4 damage reduction',limits:['Does not grant invulnerability']}),
 'Iron Skin Refinement':effect('resistance',{duration:5,amount:6,masterySkill:'Body Tempering',scope:'Self: reduces each incoming hit by up to 6',limits:['No permanent skin alteration']}),
 'Forge-Iron Guard Stance':effect('resistance',{duration:5,amount:8,rooted:true,masterySkill:'Body Tempering',scope:'Self: stationary guard with 8 damage reduction',limits:['Slow movement is conservatively represented as a stationary stance']}),
 'Metal Qi - Body of Ten Thousand Blades':effect('resistance',{duration:6,amount:12,masterySkill:'Metal Qi Cultivation',scope:'Self: reduces each incoming hit by up to 12',limits:['No metallic anatomy or passive retaliation']}),
 'Root Binding':effect('bind',{target:'enemy',duration:3,qiPerTick:2,scope:'One local target: movement restraint and 2 Qi drain per tick',limits:['No soil enrichment, strength escape, or fire escape']}),
 'Binding Chain Snare':effect('bind',{target:'enemy',duration:3,scope:'One local target: movement restraint',limits:['No escalating constriction or automatic escape checks']}),
 'Wood Qi - Rooting Grasp':effect('bind',{target:'enemy',duration:5,masterySkill:'Wood Qi Cultivation',scope:'One local target: non-damaging restraint',limits:['No area capture or disarm']}),
 'Soul Chain Bind':effect('silence',{target:'enemy',duration:4,masterySkill:'Soul Cultivation',scope:'One local target: blocks Qi technique use',limits:['No suppression of ordinary physical actions or non-Qi powers']}),
 'Sealing Formation Bind':effect('silence',{target:'enemy',duration:4,blocksRecovery:true,masterySkill:'Formation Mastery',scope:'One local target: blocks Qi use and Qi recovery',limits:['No permanent realm reduction or cultivation seal']}),
 'Bone-Cracking Fist':effect('strike',{target:'enemy',bonus:11,armorPierce:2,masterySkill:'Body Tempering',scope:'One local target: direct fist impact, ignores 2 armor',limits:['No persistent fractures or aching-hand injury']}),
 'Silver-Boned Palm Strike':effect('strike',{target:'enemy',bonus:18,armorPierce:4,masterySkill:'Body Tempering',scope:'One local target: palm impact, ignores 4 armor',limits:['No armor destruction or arm-recoil injury']}),
 'Ringing Fist':effect('strike',{target:'enemy',bonus:22,armorPierce:4,masterySkill:'Body Tempering',scope:'One local target: direct fist impact',limits:['No sound propagation, armor destruction, or arm numbness']}),
 "Legend's Fist":effect('strike',{target:'enemy',bonus:27,masterySkill:'Body Tempering',scope:'One local target: direct fist impact with realm protections',limits:['No terrain destruction or guaranteed victory']}),
 'Fist Art - Iron Bone Breaker':effect('strike',{target:'enemy',bonus:8,armorPierce:100,masterySkill:'Fist Technique',scope:'One local target: direct resonance impact bypasses armor up to 100',limits:['No fracture status; a miss still deals no damage']}),
 'Deep Sea Fist - Pressure Crusher':effect('strike',{target:'enemy',bonus:10,duration:2,hit:-2,masterySkill:'Fist Technique',scope:'One local target: impact and short attack suppression',limits:['No broken bones, lung simulation, or healing prohibition']}),
 'Fist Art - Celestial Hammer Strike':effect('strike',{target:'enemy',bonus:14,masterySkill:'Fist Technique',scope:'One local target: direct ethereal-fist impact',limits:['No crater creation or area damage']}),
 'Lightning Qi - Nine Heavens Judgment Bolt':effect('strike',{target:'enemy',bonus:40,damageType:'lightning',masterySkill:'Lightning Qi Cultivation',scope:'One local target: direct lightning impact',limits:['No valley-wide propagation, environmental damage, or automatic hit']}),
 'Fist Art - Meridian Seal Strike':effect('strike',{target:'enemy',bonus:9,duration:3,blocksRecovery:false,masterySkill:'Fist Technique',scope:'One local target: direct strike and temporary Qi-use seal',limits:['No cumulative permanent meridian shutdown']}),
 'Regeneration Technique':effect('restore',{amount:16,scope:'Self: immediately restores up to 16 HP',limits:['No regeneration over time, vulnerability window, or Qi recovery']}),
 'Shield Art - Qi Barrier Projection':effect('ward',{duration:2,amount:6,hits:1,scope:'Self: one incoming hit absorbs up to 6 damage',limits:['No ally coverage, damage distribution, or redirection']}),
 'Saber Art - Qi Sever Strike':effect('silence',{target:'enemy',duration:3,masterySkill:'Saber Art',scope:'One local target: Qi technique use sealed for 3 ticks',limits:['No HP damage or suppression of ordinary physical actions and non-Qi powers']}),
 'Dagger Art - Shadow Pierce':effect('strike',{target:'enemy',bonus:7,armorPierce:4,masterySkill:'Dagger Art',scope:'One local target: direct strike ignores up to 4 armor',limits:['No extended reach, shadow injury, or meridian damage']}),
 // shortcut: preserve one Qi dagger hit; paired-vital resonance lacks second-hit state.
 'Dagger Art - Twin Fang Strike':effect('strike',{target:'enemy',bonus:9,damageType:'qi',masterySkill:'Dagger Art',scope:'One local target: Qi-infused dagger strike represented as one hit',limits:['Only one normally rolled strike is modeled; no simultaneous second dagger or opposing-current resonance','No internal tissue tearing or meridian-parallel susceptibility is modeled']}),
 'Dagger Art - Heartseeker Lunge':effect('strike',{target:'enemy',bonus:15,damageType:'qi',masterySkill:'Dagger Art',scope:'One local target: one Qi-focused dagger lunge',limits:['No five-meter lunge, extended projection, or guaranteed fatal result is modeled']}),
 'Abyss Blade - Qi Devour Slash':effect('strike',{target:'enemy',bonus:10,qiTransferPerHit:ABYSS_BLADE_QI_TRANSFER_PER_HIT,masterySkill:'Sword Art',scope:'One local target: a damaging strike transfers up to 5 Qi to the wielder',limits:['5 Qi per landed strike is local balance; source specifies no amount','Transfer is limited by target Qi and wielder max Qi','Misses and strikes dealing zero HP damage transfer no Qi']}),
 'Harvest Strike':effect('strike',{target:'enemy',bonus:7,qiTransferPerHit:HARVEST_STRIKE_QI_TRANSFER_PER_HIT,masterySkill:'Spirit Farming',scope:'One local target: a damaging harvest strike transfers up to 3 Qi to the wielder',limits:['3 Qi per landed strike is local balance; source specifies no amount','Transfer is limited by target Qi and wielder max Qi','Misses and strikes dealing zero HP damage transfer no Qi','No crop growth, harvest yield, or terrain effects']}),
 'Blood Art Crimson Petals':effect('strike',{target:'enemy',bonus:8,damageType:'physical',vitalityTransferPerHit:CRIMSON_PETALS_VITALITY_TRANSFER_PER_HIT,masterySkill:'Sword Art',scope:'One local target: one crystallized-blood blade strike transfers up to 8 Vitality to the caster',limits:['8 Vitality per landed damaging hit is local balance derived from source bonus','Transfer is bounded by actual HP damage and caster max HP headroom','No multi-petal volley, homing, or ranged targeting is modeled']}),
 'Blood Blade - Crimson Drain':effect('strike',{target:'enemy',bonus:11,damageType:'physical',vitalityTransferPerHit:BLOOD_BLADE_CRIMSON_DRAIN_VITALITY_TRANSFER_PER_HIT,masterySkill:'Sword Art',scope:'One local target: one blood-threaded sword slash transfers up to 11 Vitality to the wielder',limits:['11 HP per landed damaging hit is local balance derived from source bonus','Transfer is bounded by actual HP damage and caster max HP headroom','No escalating next-slash damage or wound-dependent targeting is modeled','No extended blood-thread reach or repeated slashes are modeled']}),
 'Bow Art - Lightning Call Arrow':effect('strike',{target:'enemy',bonus:7,damageType:'lightning',masterySkill:'Bow Art',scope:'One local target: one arrow delivers a localized lightning strike',limits:['No arrow trajectory, launch delay, or area lightning is modeled']}),
 'Chain Art - Qi Link Saw':effect('strike',{target:'enemy',bonus:8,damageType:'qi',armorPierce:4,masterySkill:'Chain Fighting',scope:'One local target: one Qi-projected chain-saw strike ignores up to 4 armor',limits:['Armor pierce 4 is local balance; no Qi-barrier bypass or structural destruction','No adjustable chain reach, climbing grip, or anchor-swing movement is modeled']}),
 'Meteor Hammer Crash':effect('strike',{target:'enemy',bonus:10,masterySkill:'Chain Fighting',scope:'One local target: direct overhead physical impact',limits:['No Qi-barrier bypass, ground shockwave, area damage, knockback, or extended chain reach']}),
 'Axe Art - Titan Split':effect('strike',{target:'enemy',bonus:4,masterySkill:'Axe Art',scope:'One local target: overhead axe strike',limits:['Does not split formation barriers or Qi constructs; no terrain effects']}),
 // shortcut: charge distance is not tracked; upgrade when distance becomes a journaled combat input.
 'Saber Art - Storm Rider Slash':effect('strike',{target:'enemy',bonus:3,damageType:'physical',masterySkill:'Saber Art',scope:'One local target: fixed-strength charging saber strike',limits:['No charge-distance movement or momentum scaling']}),
 // shortcut: the inscription's spell payload is unspecified; extend when the source defines its effect.
 'Qi Inscription Strike':effect('strike',{target:'enemy',bonus:2,damageType:'qi',masterySkill:'Talisman Craft',scope:'One local target: contact-activated Qi inscription strike',limits:['No inscription placement, persistent mark, or separate spell payload']}),
 // shortcut: fracture and Qi-defense breaking lack explicit combat rules; upgrade when those mechanics exist.
 'Axe Art - Bone Crusher':effect('strike',{target:'enemy',bonus:4,damageType:'qi',masterySkill:'Axe Art',scope:'One local target: Qi-focused axe impact',limits:['No fracture status, body-refinement-specific bonus, or Qi-defense bypass']}),
 // shortcut: projectile deflection and reach need explicit projectile events; this strike stays local.
 'Saber Art - Wind Edge Draw':effect('strike',{target:'enemy',bonus:2,damageType:'qi',masterySkill:'Saber Art',scope:'One local target: quick wind-pressure saber draw',limits:['No projectile deflection or attacks beyond the local combat area']}),
 // shortcut: the source's decisive framing has no kill rule; normal hit and realm checks remain authoritative.
 'Saber Art - Crescent Moon Severance':effect('strike',{target:'enemy',bonus:18,damageType:'physical',masterySkill:'Saber Art',scope:'One local target: decisive rising crescent saber cut',limits:['No guaranteed kill; normal hit and realm protections remain']}),
 // shortcut: “absolute commitment” defines no kill or sacrifice rule; shared combat safety remains authoritative.
 'Saber Art - One Saber, One Life':effect('strike',{target:'enemy',bonus:34,damageType:'physical',masterySkill:'Saber Art',scope:'One local target: single committed drawn saber stroke',limits:['No guaranteed kill or self-sacrifice; normal hit and realm protections remain']}),
 // shortcut: the source gives no pierce amount; four armor points reuse the bounded Shadow Pierce scale.
 'Spear Art - Serpent Coil':effect('strike',{target:'enemy',bonus:9,armorPierce:4,damageType:'physical',masterySkill:'Spear Art',scope:'One local target: precise spear thrust through a guard gap',limits:['Armor pierce 4 is local balance; no guaranteed hit or full defense bypass']}),
 // shortcut: six armor points model a limited shield split; stance and injury rules aren't represented.
 'Axe Art - Mountain-Splitting Arc':effect('strike',{target:'enemy',bonus:18,armorPierce:6,damageType:'physical',masterySkill:'Axe Art',scope:'One local target: committed overhead axe arc',limits:['Armor pierce 6 is local balance; no guaranteed hit, stance collapse, bone injury, or total shield destruction']}),
 // shortcut: one arriving verdict is actionable; height/weight scaling and formation cleaving aren't simulated.
 'Axe Art - Timberfall Guillotine':effect('strike',{target:'enemy',bonus:32,damageType:'physical',masterySkill:'Axe Art',scope:'One local target: leaping descending axe strike',limits:['One normally resolved hit only; no formation cleave or terrain effects','No height, body-weight, or Qi-conversion scaling; no guaranteed hit']}),
 // shortcut: the dome is self-only and single-hit; no ally protection or defensive retaliation.
 'Qi Shield Dome':effect('ward',{target:'self',duration:4,amount:4,hits:1,scope:'Self only: one hit absorbs up to 4 damage',limits:['No nearby allies, focus lock, or attack restriction','No adaptive defense, reflection, or retaliation']}),
 // shortcut: local cap3/duration2; dimensional force routing is not modeled.
 'Void Walking - Void Shield':effect('ward',{target:'self',duration:2,amount:3,hits:1,scope:'Self only: one incoming hit absorbs up to 3 damage',limits:['Local absorption only; no dimensional force routing, displacement, or reflection']}),
 // shortcut: represent absorption only; the source's returning blast/knockback has no resolver.
 'Shield Art - Impact Return':effect('ward',{target:'self',duration:2,amount:2,hits:1,scope:'Self only: one incoming hit absorbs up to 2 damage',limits:['Absorbs one hit only; no counterblast or knockback']}),
 // shortcut: fixed self protection only; retaliation and rage/wound adaptation are not modeled.
 'Demonic Qi Armor':effect('ward',{target:'self',duration:7,amount:10,hits:3,scope:'Self only: three fixed 10-point layers, one per hit',limits:['No corruptive Qi retaliation, rage/wound scaling, or adaptive absorption']}),
 // shortcut: reflection and Qi freezing are not modeled; this shield only absorbs one hit.
 'Ice Mirror Shield':effect('ward',{target:'self',duration:7,amount:10,hits:1,scope:'Self only: one incoming hit absorbs up to 10 damage',limits:['No reflection, Qi freezing, or damage-type-specific filtering']}),
 // shortcut: only a brief self ward is represented; anchoring and Qi recovery are not modeled.
 'Shield Art - Fortress Stance':effect('ward',{target:'self',duration:1,amount:3,hits:1,scope:'Self only: one incoming hit absorbs up to 3 damage',limits:['No rooting or immobility','No Qi recovery']}),
 // shortcut: local armor penetration is modeled; Qi barriers and internal injury are not.
 'Sword Art - Penetrating Spiral':effect('strike',{target:'enemy',bonus:9,armorPierce:4,damageType:'physical',masterySkill:'Sword Art',scope:'One local target: spiraling sword drill pierces up to 4 armor',limits:['Armor pierce 4 is local balance; no guaranteed hit or full defense bypass','No Qi-barrier bypass or internal injury']}),
 // shortcut: reuse source bonus 5 as local one-hit absorption; redirect and counter are unavailable.
 'Sword Art - Reverse Edge Parry':effect('ward',{target:'self',duration:2,amount:5,hits:1,scope:'Self only: one incoming hit absorbs up to 5 damage',limits:['No force redirection, counterstrike, or near-invulnerability']}),
 // shortcut: source specifies no duration or absorption amount; use a local 4-tick window and bonus-18 one-hit cap.
 'Shield Art - Immovable Gate Stance':effect('ward',{target:'self',duration:4,amount:18,hits:1,rooted:true,scope:'Self only: rooted shield stance absorbs up to 18 damage from one hit',limits:['No ally protection, charge-breaking, or technique deflection','No selective damage filtering or attack redirection']}),
 // shortcut: represent the Qi crescent as one local strike; projectile travel and range are unsupported.
 'Saber Art - Crescent Moon Slash':effect('strike',{target:'enemy',bonus:3,damageType:'qi',masterySkill:'Saber Art',scope:'One local target: saber crescent translated into a Qi strike',limits:['No projectile travel or ranged reach beyond the local combat area','No distance scaling or remote target selection']}),
 // shortcut: silence models meridian sealing; palm damage and comprehension-scaled duration are unavailable.
 'Fist Art - Sage\'s Sealing Palm':effect('silence',{target:'enemy',duration:2,blocksRecovery:false,masterySkill:'Fist Technique',scope:'One local target: meridian seal blocks Qi-costing techniques; Qi-free physical actions remain available',limits:['No palm damage or source bonus 13 is modeled','No comprehension-scaled duration is modeled','No passive NPC Qi-recovery suppression is modeled']}),
 'Demonic Seal':effect('silence',{target:'enemy',duration:2,blocksRecovery:false,masterySkill:'Sealing Art',scope:'One local target: blood-ink seal blocks Qi-costing techniques for 2 ticks',limits:['Two-tick duration is a local choice; source gives no duration','No demonic Qi corruption or self-damaging struggle is modeled','No direct HP damage or blood-ink item is modeled']}),
 'Explosive Body Detonation':effect('strike',{target:'enemy',bonus:10,damageType:'qi',masterySkill:'Fist Technique',scope:'One local target: one explosive Qi fist strike',limits:['No five-meter shockwave or area damage is modeled','No overuse-related muscle fiber injury is modeled']}),
 'Hammer Art - Anvil Drop':effect('strike',{target:'enemy',bonus:18,damageType:'qi',masterySkill:'Hammer Art',scope:'One local target: one descending Qi hammer strike',limits:['No crater, upward force pillar, or airborne-target reach is modeled']}),
 'Hammer Art - Mountain Shatter':effect('strike',{target:'enemy',bonus:10,damageType:'qi',masterySkill:'Hammer Art',scope:'One local target: one ground-reinforced Qi hammer impact',limits:['No meter-scale shockwave, stone mining, or terrain/vein changes are modeled','No solid-ground-dependent damage scaling is modeled']}),
 'Moon Dagger - Crescent Shadow Slash':effect('strike',{target:'enemy',bonus:12,damageType:'qi',masterySkill:'Dagger Art',scope:'One local target: one moonlit Qi dagger strike resolves as a normal hit',limits:['No separate physical dagger hit or secondary-angle attack is modeled','No invisibility, moonlight scaling, or darkness penalty is modeled']}),
 'Mountain Root Stance':effect('resistance',{target:'self',duration:5,amount:0,rooted:true,masterySkill:'Earth Qi Cultivation',scope:'Self only: roots the stance and blocks movement for 5 ticks',limits:['Five-tick duration is a local bound because the source gives no duration','No forced displacement or knockdown prevention is modeled']}),
 'Pill Throw Detonation':effect('strike',{target:'enemy',bonus:5,damageType:'qi',masterySkill:'Alchemy',scope:'One local target: one Qi-packed pill detonates as a normal strike',limits:['No blast radius, multi-target damage, or pill-grade scaling is modeled','No separate pill inventory item is consumed']}),
 'Qi Ink Binding':effect('bind',{target:'enemy',duration:3,qiPerTick:2,masterySkill:'Formation Mastery',scope:'One local target: formation chains restrain movement and drain 2 Qi per tick',limits:['Three-tick duration and 2 Qi per tick are local bounds; source gives no values','No Qi drain scaling from struggle or multi-target chain coverage is modeled']}),
 'Silence Bow - Muted Death Arrow':effect('strike',{target:'enemy',bonus:10,damageType:'qi',masterySkill:'Bow Art',scope:'One local target: one silence-Qi arrow resolves as a normal strike',limits:['No soundless flight, muted impact, or area hush is modeled']}),
 'Spear Art - Dragon Lunge':effect('strike',{target:'enemy',bonus:7,damageType:'qi',masterySkill:'Spear Art',scope:'One local target: one lunging Qi spear thrust',limits:['No ten-meter lunge or multi-target line piercing is modeled']}),
 'Spear Art - Earthsplitter Thrust':effect('strike',{target:'enemy',bonus:15,damageType:'qi',masterySkill:'Spear Art',scope:'One local target: one Qi spear thrust resolves as a ground impact',limits:['No shockwave, geyser, terrain fracture, or pass destruction is modeled']}),
 'Spear Art - Meteor Fall':effect('strike',{target:'enemy',bonus:14,damageType:'qi',masterySkill:'Spear Art',scope:'One local target: one thrown meteor-like Qi spear strike',limits:['No castle-wall penetration, crater, or wide shockwave is modeled']}),
 'Staff Art - Heaven Pillar Strike':effect('strike',{target:'enemy',bonus:12,damageType:'qi',masterySkill:'Staff Art',scope:'One local target: one vertical Qi staff thrust',limits:['No sky-reaching projection or layered-defense penetration is modeled']}),
 'Storm Spear - Lightning Lance':effect('strike',{target:'enemy',bonus:10,damageType:'lightning',masterySkill:'Spear Art',scope:'One local target: one lightning-conduit spear hit',limits:['No area thunderclap, deafening, disorientation, or residual lightning arcs are modeled']}),
 'Sword Art - Heaven Splitting Strike':effect('strike',{target:'enemy',bonus:15,damageType:'qi',masterySkill:'Sword Art',scope:'One local target: one overhead sword-intent Qi strike',limits:['No sky-splitting pillar or cultivation-dependent meridian recoil is modeled']}),
 'Sword Flash Step':effect('strike',{target:'enemy',bonus:6,damageType:'physical',masterySkill:'Sword Art',scope:'One local target: one fast physical sword slash',limits:['No dash movement or initiative/first-strike advantage is modeled']}),
 'Tidal Wave Slash':effect('strike',{target:'enemy',bonus:11,damageType:'qi',masterySkill:'Sword Art',scope:'One local target: one water-Qi sword slash',limits:['No water-proximity scaling or formation-clearing effect is modeled']}),
 'Whip Art - Thundercrack Lash':effect('strike',{target:'enemy',bonus:8,damageType:'qi',masterySkill:'Whip Art',scope:'One local target: one Qi-crackling whip lash',limits:['No sonic boom, area disorientation, or Qi-enabled armor bypass is modeled']}),
 'Wind Blade - Zephyr Cut':effect('strike',{target:'enemy',bonus:8,damageType:'qi',masterySkill:'Sword Art',scope:'One local target: one compressed wind-Qi sword slash',limits:['No extended reach, near-undodgeable accuracy, or rapid multi-cut wall is modeled']}),
 // shortcut: model the defense-eroding cut as partial armor pierce; erosion does not persist.
 'Sword Art - Flowing Water Cut':effect('strike',{target:'enemy',bonus:8,armorPierce:4,damageType:'physical',masterySkill:'Sword Art',scope:'One local target: a flowing sword cut that partially erodes armor',limits:['Armor pierce 4 is local balance, not an authored value','No sustained sawing, defense degradation, or adaptive damage']}),
 // shortcut: adapt the sweep to one direct hit; knockdown and its area are unsupported.
 'Staff Art - Sweeping River':effect('strike',{target:'enemy',bonus:6,damageType:'physical',masterySkill:'Staff Art',scope:'One local target: a flowing staff sweep as a physical strike',limits:['No knockdown or forced movement','No multi-target sweep or area damage','No sustained pressure between strikes']}),
 // shortcut: adapt surface-placed, Qi-selective protection to one short-lived self ward.
 'Rune of Warding':effect('ward',{target:'self',duration:2,amount:5,hits:1,masterySkill:'Rune Carving',scope:'Self only: one incoming hit absorbs up to 5 damage for 2 ticks',limits:['The ward is not a surface-anchored rune and protects no other actor or object','No Qi-only damage filter; physical hits can consume the ward','Multiple rune layers do not stack']}),
 // shortcut: preserve one-target movement restraint; lashes and projections don't resolve.
 'Whip Art - Serpent Coil Bind':effect('bind',{target:'enemy',duration:3,masterySkill:'Whip Art',scope:'One local target: movement restrained by a coiling whip',limits:['No lash damage or independently striking projections','No multi-target cage or damage for resisted movement']}),
 // shortcut: silence blocks new Qi techniques; there is no in-progress cast state to interrupt.
 'Wind Severing Blade':effect('silence',{target:'enemy',duration:1,blocksRecovery:false,masterySkill:'Sword Art',scope:'One local target: Qi-costing techniques sealed for one tick',limits:['No damage or source bonus 7 is modeled','Cannot interrupt an action already resolving','No charged-technique timing or special targeting']}),
 // shortcut: preserve movement restraint only; soul binding and realm-scaled torment are unsupported.
 'Abyssal Chains of Torment':effect('bind',{target:'enemy',duration:3,scope:'One local target: movement restrained by abyssal chains',limits:['Three-tick duration is a local balance choice','No spiritual agony, HP damage, or realm-scaled suffering','No body-and-soul binding or Qi-based escape mechanic']}),
 // shortcut: model only the single-target divine-Qi impact; sealed-power attention is narrative.
 'Divine Qi - Wrathful Edict':effect('strike',{target:'enemy',bonus:34,damageType:'qi',masterySkill:'Divine Qi Cultivation',scope:'One local target: a spoken divine-Qi edict strikes with force',limits:['No sealed-power attention or narrative retaliation is simulated','No area effect or automatic hit']}),
 'Divine Wrath Lightning':effect('strike',{target:'enemy',bonus:12,damageType:'lightning',masterySkill:'Divine Qi Cultivation',scope:'One local target: a divine-Qi lightning bolt resolves as one normal strike',limits:['No corruption/innocence judgment scaling is modeled','No heavenly attention or tribulation aftermath is modeled']}),
 'Earth Hammer - Seismic Crash':effect('strike',{target:'enemy',bonus:12,damageType:'qi',masterySkill:'Hammer Art',scope:'One local target: one seismic Qi impact erupts beneath the target',limits:['No knock-up, forced movement, or landing damage is modeled','No area ground disruption or formation-anchor destruction is modeled']}),
 'Lightning Dao - Thunder Emperor\'s Decree':effect('strike',{target:'enemy',bonus:15,damageType:'lightning',masterySkill:'Lightning Qi Cultivation',scope:'One local target: one heaven-called lightning bolt resolves as a normal strike',limits:['No guaranteed heavenly response or tribulation punishment is modeled']}),
 // shortcut: use source bonus 9 as a local immediate-recovery cap; blood-specific drawbacks are unsupported.
 'Blood Qi Regeneration':effect('restore',{target:'self',amount:9,scope:'Self: immediately restores up to 9 HP',limits:['9 HP is a local cap derived from source bonus; source gives no healing amount','No regeneration over time, tendon reconstruction, or blood-loss reversal','No vulnerability to blood-attuned attacks is simulated']}),
 // shortcut: restore meridian integrity only; deviation and inflammation need dedicated mechanics.
 'Meridian Restoration Art':effect('restore',{target:'living',amount:0,meridian:11,scope:'One living local patient: restores up to 11 meridian',limits:['11 meridian is a local cap derived from source bonus','No HP restoration, reverse deviation, or treatment of ongoing inflammation']}),
 // shortcut: model the block as one brief self ward; the runtime has no attack-type filter.
 'Iron Forearm Block':effect('ward',{target:'self',duration:1,amount:9,hits:1,masterySkill:'Body Tempering',scope:'Self only: forearm block absorbs up to 9 damage from one hit for 1 tick',limits:['9 absorption and 1-tick duration are local choices derived from source bonus and next-hit resolution','No attack-type filter; a Qi hit can consume the ward','No limb injury or counterattack is modeled']}),
 // shortcut: model the mesh as repeated hit reduction; its projectile and cut filters aren't represented.
  'Iron Silk Weave':effect('resistance',{target:'self',duration:3,amount:7,masterySkill:'Sword Art',scope:'Self only: reduces each incoming hit by up to 7 for 3 ticks',limits:['7 reduction is a local cap based on source bonus; 3-tick duration is local','No projectile deflection or cutting-damage filter; all hit damage types are reduced']}),
  // shortcut: model one brief exchange of protection; force redirection isn't represented.
  'Wudang Flowing Silk Guard':effect('resistance',{target:'self',duration:1,amount:12,masterySkill:'Water Qi Cultivation',scope:'Self only: reduces each incoming hit by up to 12 for 1 tick',limits:['12 reduction cap is local and based on source bonus; 1-tick duration is local','No force redirection or attack-type filtering; all hit damage types are reduced']}),
  // shortcut: retain the barrier's absorption; reflection and heart-demon scaling are unsupported.
  'Demonic Soul Shield':effect('ward',{target:'self',duration:2,amount:10,hits:1,masterySkill:'Soul Cultivation',scope:'Self only: one incoming hit absorbs up to 10 damage for 2 ticks',limits:['10 absorption and 2-tick duration are local choices based on source bonus and ward expiry','No spiritual-damage filter or reflection; any hit type can consume the ward','Heart-demon scaling and corruption side effects are not modeled']}),
  // shortcut: preserve direct healing only; Qi transfer and demonic corruption lack supported state effects.
  'Corrupted Healing Light':effect('restore',{target:'living',amount:8,scope:'One living local target: restores up to 8 HP',limits:['8 HP is a local cap derived from source bonus; source gives no healing amount','No Qi restoration or demonic corruption is modeled','No faction/ally distinction; any valid living local target is eligible']}),
  // shortcut: adapt hardened flesh to repeated damage reduction; its demonic cost is unsupported.
  'Demonic Body Hardening':effect('resistance',{target:'self',duration:3,amount:10,masterySkill:'Fist Technique',scope:'Self only: reduces each incoming hit by up to 10 for 3 ticks',limits:['10 reduction cap is local and based on source bonus; 3-tick duration is local','No damage-type filtering; all hit damage types are reduced','Demonic meridian corruption and increased purification difficulty are not modeled']}),
  // shortcut: retain immediate self-healing; ongoing repair and hardened-flesh bonuses aren't modeled.
  'Phoenix Rebirth Flames':effect('restore',{target:'self',amount:14,scope:'Self: immediately restores up to 14 HP',limits:['14 HP is a local cap derived from source bonus; source gives no healing amount','No ongoing regeneration or stronger-flesh durability is modeled','Pain and Phoenix Heart narrative references do not add extra mechanics']}),
  // shortcut: adapt wound regeneration to capped immediate healing; demonic taint has no state effect.
  'Demonic Regeneration':effect('restore',{target:'self',amount:9,scope:'Self: immediately restores up to 9 HP',limits:['9 HP is a local cap derived from source bonus; source gives no healing amount','No continuing regeneration, tissue change, or demonic taint is modeled']}),
  // shortcut: preserve self-protection as brief resistance; redirection and spin interruption aren't modeled.
  'Staff Art - Spinning Wind Defense':effect('resistance',{target:'self',duration:1,amount:7,masterySkill:'Staff Art',scope:'Self only: reduces each incoming hit by up to 7 for 1 tick',limits:['7 reduction cap is local and based on source bonus; 1-tick duration is local','No force redirection or projectile deflection; all hit damage types receive the same reduction','No rhythm-break or concentration interruption mechanic is modeled']}),
  // shortcut: preserve self-healing only; the overnight rest and appetite effects need separate state.
  'Century Root Meditation':effect('restore',{target:'self',amount:22,scope:'Self: immediately restores up to 22 HP',limits:['22 HP is a local cap derived from source bonus; source gives no healing amount','No overnight delay, appetite cost, or anatomical repair is modeled']}),
  // shortcut: preserve direct HP healing; poison recovery, tissue regrowth, and scaling costs are unsupported.
  'Regeneration Mastery':effect('restore',{target:'self',amount:12,scope:'Self: immediately restores up to 12 HP',limits:['12 HP is a local cap derived from source bonus; source gives no healing amount','No poison recovery, tissue regrowth, or damage-proportional Qi cost is modeled']}),
  // shortcut: adapt broad defense to one brief resistance window; no dome or reflection is modeled.
  'Sword Art - Golden Lotus Guard':effect('resistance',{target:'self',duration:1,amount:12,masterySkill:'Sword Art',scope:'Self only: reduces each incoming hit by up to 12 for 1 tick',limits:['12 reduction cap is local and based on source bonus; 1-tick duration is local','No dome, reflection, or energy-scattering mechanic is modeled','No ongoing Qi upkeep beyond the source cast cost is modeled']}),
  // shortcut: adapt the guard lattice to brief damage reduction; parry arcs and morale aren't modeled.
  'Plum Blossom Fourth Form Winter Endurance':effect('resistance',{target:'self',duration:2,amount:14,masterySkill:'Sword Art',scope:'Self only: reduces each incoming hit by up to 14 for 2 ticks',limits:['14 reduction cap is local and based on source bonus; 2-tick duration is local','No attack deflection, parry counter, or siege-morale effect is modeled']}),
  // shortcut: represent the puppet's one-hit protection as a self ward; no puppet actor is spawned.
  'Ironwood Guard':effect('ward',{target:'self',duration:1,amount:3,hits:1,scope:'Self only: one incoming hit absorbs up to 3 damage for 1 tick',limits:['3 absorption and 1-tick duration are local choices based on source bonus and next-hit resolution','No puppet entity, interception movement, or higher-skill blade parry is modeled']}),
  // shortcut: retain the avatar's protective function as one ward; autonomous attacks are omitted.
  'Dao Guardian Avatar':effect('ward',{target:'self',duration:2,amount:13,hits:1,scope:'Self only: one incoming hit absorbs up to 13 damage for 2 ticks',limits:['13 absorption and 2-tick duration are local choices based on source bonus and ward expiry','No guardian avatar, autonomous action, or counterattack is modeled']}),
  // shortcut: retain the wound-sealing portion as capped HP restoration; no pill or Qi refill is created.
  'Emergency Qi Pill Synthesis':effect('restore',{target:'self',amount:7,scope:'Self: immediately restores up to 7 HP',limits:['7 HP is a local cap derived from source bonus; source gives no healing amount','No pill item is created and no Qi is restored']}),
  // shortcut: adapt healing to one patient; sustained aura and heart-demon effects lack runtime state.
  'Healing Harmony':effect('restore',{target:'living',amount:7,meridian:7,scope:'One living local patient: restores up to 7 HP and 7 meridian',limits:['7 HP and 7 meridian are local caps based on source bonus; source gives no recovery amounts','No sustained aura, nearby group healing, or heart-demon symptom relief is modeled','No faction/ally distinction; any valid living local target is eligible']}),
  // shortcut: map the ally's wound-healing portion; Qi transfer and ally-only selection are unsupported.
  'Qi Pulse Heal':effect('restore',{target:'living',amount:5,scope:'One living local target: restores up to 5 HP',limits:['5 HP is a local cap derived from source bonus; source gives no healing amount','No target Qi restoration is modeled','No faction/ally distinction; any valid living local target is eligible']}),
  // shortcut: retain single-hit absorption as a self ward; Qi filtering/refund and overload aren't modeled.
  'Qi Absorption Ward':effect('ward',{target:'self',duration:1,amount:7,hits:1,scope:'Self only: one incoming hit absorbs up to 7 damage for 1 tick',limits:['7 absorption and 1-tick duration are local choices based on source bonus and ward resolution','No Qi-only filter or Qi conversion is modeled; any hit can consume the ward','No meridian overload or strain is modeled']}),
  // shortcut: retain the companion-healing portion; Qi transfer and bond checks have no target-state route.
  'Qi Transfer to Companion':effect('restore',{target:'living',amount:6,scope:'One living local target: restores up to 6 HP',limits:['6 HP is a local cap derived from source bonus; source gives no healing amount','No target Qi transfer or bonded-companion validation is modeled','Any living local target is eligible; no beast/faction distinction is enforced']}),
  // shortcut: represent one-way Vitality transfer to a local patient; bond reciprocity is unsupported.
  'Beast Bond Shared Vitality':effect('restore',{target:'living',amount:12,scope:'One living local recipient: restores up to 12 HP; caster pays 30 Vitality',limits:['12 HP is a local cap derived from source bonus; source gives no healing amount','The 30 Vitality cost exceeds the local restore cap, preserving donor weakening','No bonded-companion validation or reciprocal beast-to-tamer transfer is modeled','Any living local target is eligible; no bond/faction distinction is enforced']}),
  // shortcut: one combined strike is actionable; no separate beast actor or bond-state validation is available.
  'Beast Bond Strike':effect('strike',{target:'enemy',bonus:3,masterySkill:'Beast Taming',scope:'One local target: synchronized tamer-and-beast strike',limits:['One normally resolved hit only; no separate beast actor or follow-up strike','No bonded-companion validation or bond-strength scaling is modeled']}),
  // shortcut: model one deflected exchange as a small ward; mounted state and true evasion are unavailable.
  'Beast Riding - Aerial Dodge':effect('ward',{target:'self',duration:1,amount:2,hits:1,scope:'Self: one incoming hit absorbs up to 2 damage for 1 tick',limits:['2 absorption and 1-tick duration are local choices based on source bonus and next-hit resolution','No mount state or mount/Qi-sail identity validation; the ability can be cast unmounted','No mount Qi expenditure or guaranteed evasion/full attack deflection is modeled']}),
  // shortcut: the combined charge is one normal Qi impact; mount checks and movement are not modeled.
  'Beast Riding - Spirit Charge':effect('strike',{target:'enemy',bonus:3,damageType:'qi',masterySkill:'Beast Riding',scope:'One local target: combined rider-and-mount Qi charge impact',limits:['One normally resolved Qi strike; rider and mount share one attack roll, with no separate beast action','No mounted-state or mount validation','No charge movement, distance scaling, or momentum bonus; target must already be local']}),
  // shortcut: preserve one-target restraint and Qi drain; escape checks are unsupported.
  'Chain Art - Binding Serpent Wrap':effect('bind',{target:'enemy',duration:3,qiPerTick:2,masterySkill:'Chain Fighting',scope:'One local target: movement restrained and 2 Qi drained per tick',limits:['2 Qi per tick and 3-tick duration are local bounded values; source specifies no amounts or duration','No constriction damage, strength-based escape, or Qi-severing escape is modeled']})
};
for(const [name,e] of Object.entries(mapped)){
 const source=REGISTRY.abilities[name];
 if(!source||LEGACY_ABILITY_NAMES.includes(name)||(e.kind==='strike'&&e.bonus!==source.bonus))fail('ABILITY_MAPPING_DRIFT');
}
export const ABILITY_EFFECTS=Object.freeze(mapped);
export const NEW_ABILITY_NAMES=Object.freeze(Object.keys(ABILITY_EFFECTS).sort());
/** @param {unknown} name @returns {AbilityEffect|null} */
export function abilityEffect(name){return typeof name==='string'&&Object.hasOwn(ABILITY_EFFECTS,name)?ABILITY_EFFECTS[name]:null;}
/** @param {unknown} name */
export function abilityRequiresRoll(name){return abilityEffect(name)?.target==='enemy';}

/** Metadata compiles lazily once per name; importing the kernel does not open
 * the large lazy trait registry or allocate 943 secondary metadata objects.
 * @template T @param {string[]} names @param {(name:string)=>T} compile @returns {Readonly<Record<string,T>>} */
function lazyCatalog(names,compile){
 /** @type {Record<string,T>} */ const result=Object.create(null);
 for(const name of [...names].sort()){
  /** @type {T|undefined} */ let cached;
  Object.defineProperty(result,name,{enumerable:true,get(){return cached??=(compile(name));}});
 }
 return Object.freeze(result);
}
const compiledAbilities=lazyCatalog(Object.keys(REGISTRY.abilities),name=>{
 const a=REGISTRY.abilities[name];
 if(a.name!==name||!integer(a.bonus,0,1_000_000)||!integer(a.cooldown,0,1_000_000)||!Array.isArray(a.requirements))fail('ABILITY_CATALOG_INVALID');
 for(const r of a.requirements){
  if(!REQUIRED_TYPES.has(r.type)||!integer(r.amount,0,100_000_000)||
   (r.type!=='characterLevel'&&(typeof r.variable!=='string'||!r.variable)))fail('ABILITY_REQUIREMENT_INVALID');
  if(r.type==='skill'&&!Object.hasOwn(REGISTRY.skills,r.variable??''))fail('ABILITY_REQUIREMENT_INVALID');
  if(r.type==='attribute'&&!REGISTRY.settings.attributeNames.includes(r.variable??''))fail('ABILITY_REQUIREMENT_INVALID');
  if(r.type==='trait'&&!Object.hasOwn(REGISTRY.traits,r.variable??''))fail('ABILITY_REQUIREMENT_INVALID');
  if(r.type==='resource'&&!REGISTRY.settings.resourceNames.includes(r.variable??''))fail('ABILITY_REQUIREMENT_INVALID');
 }
 return Object.freeze({name,bonus:a.bonus,cooldown:a.cooldown,requirements:Object.freeze(a.requirements.map(r=>Object.freeze({...r}))),effectRoute:LEGACY_ABILITY_NAMES.includes(name)?'legacy-combat':abilityEffect(name)?'ability-components-v1':'unsupported',effect:abilityEffect(name)});
});
const compiledItems=lazyCatalog(Object.keys(REGISTRY.itemTypes),name=>{
 const x=REGISTRY.itemTypes[name];if(x.name!==name||!Array.isArray(x.bonuses))fail('ITEM_CATALOG_INVALID');
 for(const b of x.bonuses){
  if(!BONUS_TYPES.has(b.type)||typeof b.variable!=='string'||!b.variable||!Number.isSafeInteger(b.value))fail('ITEM_BONUS_INVALID');
  if(b.type==='skill'&&!Object.hasOwn(REGISTRY.skills,b.variable))fail('ITEM_BONUS_INVALID');
  if(b.type==='attribute'&&!REGISTRY.settings.attributeNames.includes(b.variable))fail('ITEM_BONUS_INVALID');
  if(b.type==='resource'&&!REGISTRY.settings.resourceNames.includes(b.variable))fail('ITEM_BONUS_INVALID');
  if(b.type==='stat'&&!['damage','armor'].includes(b.variable))fail('ITEM_BONUS_INVALID');
 }
 return Object.freeze({name,category:x.category,slot:x.slot||null,tier:x.tier??null,bonuses:Object.freeze(x.bonuses.map(b=>Object.freeze({...b}))),legacyConsumable:Object.hasOwn(SOURCE_CONSUMABLES,name)});
});
export const ABILITY_CATALOG=compiledAbilities;
export const ITEM_CATALOG=compiledItems;
/** Read-only source prerequisite evaluation for any of the 632 names. A ready
 * prerequisite result is deliberately not an executable-effect approval.
 * @param {import('./source-rules.js').AbilityProfile|null|undefined} profile @param {string} name @param {{tick?:number}} options */
export function dryRunCatalogAbility(profile,name,options={}){
 const metadata=Object.hasOwn(ABILITY_CATALOG,name)?ABILITY_CATALOG[name]:null;
 if(!metadata)return {ok:false,code:'UNKNOWN_ABILITY',effectAvailable:false,effectRoute:'unsupported'};
 const gate=checkAbilityUse(profile??null,name,options);
 return {...gate,effectAvailable:metadata.effectRoute!=='unsupported',effectRoute:metadata.effectRoute,sourceHash:SOURCE_SHA256};
}
/** Coverage is multidimensional: compile != availability != effects != full prose.
 * @returns {{sourceHash:string,abilities:object[],items:object[],counts:Record<string,number>}} */
export function implementationCoverage(){
 const abilities=Object.values(ABILITY_CATALOG).map(a=>({name:a.name,metadata:true,structuredPrerequisites:true,requiredResources:a.requirements.filter(r=>r.type==='resource').map(r=>r.variable),effectRoute:a.effectRoute,executableComponent:a.effectRoute!=='unsupported',fullSourceEffect:false,scope:a.effect?.scope??(a.effectRoute==='legacy-combat'?'Legacy bounded component':'No executable effect'),omissions:a.effect?.limits??[],ownershipAndAcquisition:'requires campaign evidence'}));
 const items=Object.values(ITEM_CATALOG).map(x=>({name:x.name,metadata:true,structuredBonuses:x.bonuses.length,equipmentProjection:!!x.slot,bonusTypes:[...new Set(x.bonuses.map(b=>b.type))],legacyConsumable:x.legacyConsumable,fullSourceEffect:false,acquisition:'requires campaign evidence'}));
 return {sourceHash:SOURCE_SHA256,abilities,items,counts:{abilities:abilities.length,items:items.length,legacyAbilityComponents:LEGACY_ABILITY_NAMES.length,newAbilityComponents:NEW_ABILITY_NAMES.length,unsupportedAbilityEffects:abilities.filter(a=>!a.executableComponent).length,itemBonusEntries:Object.values(ITEM_CATALOG).reduce((n,x)=>n+x.bonuses.length,0),legacyConsumables:Object.keys(SOURCE_CONSUMABLES).length}};
}

/** @param {AbilityState} state */
export function assertAbilityEffects(state){
 const x=state.abilityEffects;if(x===undefined)return;
 if(!exact(x,['format','policy','sourceHash','enabledRevision','enabledTick','uses','lastCast','active'])||x.format!==ABILITY_EFFECTS_FORMAT||x.policy!==ABILITY_EFFECTS_POLICY||x.sourceHash!==SOURCE_SHA256||state.sourceSystems?.format!=='jianghu-main-source-v4'||state.rulesetId!=='murim-starter'||
  !integer(x.enabledRevision,1,state.revision)||!integer(x.enabledTick,0,state.logicalTick)||!integer(x.uses,0,state.revision-x.enabledRevision)||!x.active||Array.isArray(x.active)||typeof x.active!=='object'||Object.keys(x.active).some(k=>!ACTIVE_SLOTS.includes(k)))fail('ABILITY_EFFECTS_STATE_INVALID');
 if(x.uses===0){if(x.lastCast!==null||Object.keys(x.active).length)fail('ABILITY_EFFECTS_STATE_INVALID');}
 else{
  const c=x.lastCast;
  if(!c||!exact(c,['name','targetId','tick','revision'])||!abilityEffect(c.name)||!Object.hasOwn(state.actors,c.targetId)||!integer(c.tick,x.enabledTick+1,state.logicalTick)||!integer(c.revision,x.enabledRevision+1,state.revision)||(state.sourceSystems.lastUsed[c.name]??-1)<c.tick)fail('ABILITY_EFFECTS_STATE_INVALID');
 }
 for(const [slot,row] of Object.entries(x.active)){
  const e=abilityEffect(row?.name),target=state.actors[row?.targetId];
  const expectedSlot=e?.kind==='strike'?(row?.name==='Fist Art - Meridian Seal Strike'?'silence':'weaken'):e?.kind;
  if(!e||slot!==expectedSlot||!exact(row,['name','targetId','castTick','expiresAt','hitsRemaining'])||!state.actors.pc_001.alive||!target?.alive||!state.sourceSystems.learnedAbilities.includes(row.name)||!integer(row.castTick,x.enabledTick+1,state.logicalTick)||!integer(row.expiresAt,state.logicalTick+1,Number.MAX_SAFE_INTEGER)||row.expiresAt!==safeAdd(row.castTick,e.duration)||(state.sourceSystems.lastUsed[row.name]??-1)<row.castTick||!integer(row.hitsRemaining,slot==='ward'?1:0,slot==='ward'?e.hits:0)||(e.target==='self'?row.targetId!=='pc_001':row.targetId==='pc_001'))fail('ABILITY_EFFECTS_STATE_INVALID');
 }
}
/** @param {AbilityState} state @param {ActionCommand} command @returns {AbilityGate} */
export function previewAbilityEffect(state,command){
 if(!ABILITY_KINDS.includes(command.kind))fail('ABILITY_COMMAND_UNKNOWN');
 if(command.actorId!=='pc_001'||!manualOrReviewedV3(command))fail('ABILITY_PLAYER_REQUIRED');
 if(state.rulesetId!=='murim-starter'||state.sourceSystems?.format!=='jianghu-main-source-v4')fail('ABILITY_PROFILE_REQUIRED');
 if(!state.actors.pc_001?.alive||state.actors.pc_001.hp<1)fail('ACTOR_INCAPACITATED');
 assertAbilityEffects(state);
 const revision=safeAdd(state.revision,1);
 if(command.kind==='ABILITY_EFFECTS_ENABLE'){
  if(command.origin!=='manual-ui'||Object.hasOwn(command,'gmSchema')||!exact(command.payload,[]))fail('ABILITY_ENABLE_PAYLOAD_INVALID');
  if(state.abilityEffects)fail('ABILITY_EFFECTS_ALREADY_ENABLED');
  return {kind:'ABILITY_EFFECTS_ENABLE',tick:state.logicalTick,revision};
 }
 if(!state.abilityEffects)fail('ABILITY_EFFECTS_NOT_ENABLED');
 const name=command.payload.name,e=abilityEffect(name);if(typeof name!=='string'||!e)fail('ABILITY_EFFECT_UNSUPPORTED');
 if(!exact(command.payload,e.target==='self'?['name']:['name','targetId']))fail('ABILITY_PAYLOAD_INVALID');
 const targetId=e.target==='self'?'pc_001':command.payload.targetId;
 if(typeof targetId!=='string'||!Object.hasOwn(state.actors,targetId)||!state.actors[targetId].alive||(e.target==='enemy'&&targetId==='pc_001'))fail('INVALID_TARGET');
 if(!sameCombatArea(state.actors.pc_001,state.actors[targetId]))fail('OUT_OF_RANGE');
 if(e.target==='enemy'&&!state.sourcePower)fail('ABILITY_COMBAT_POWER_REQUIRED');
 const tick=safeAdd(state.logicalTick,1);if(e.duration)safeAdd(tick,e.duration);
 const profile=sourceAbilityProfile(state);profile.resources={...profile.resources,...rpgResourcePool(state)};
 const gate=checkAbilityUse(profile,name,{tick});if(!gate.ok)fail(gate.code);
 if(abilityQiBlocked(state,'pc_001')&&(gate.costs.Qi??0)>0)fail('ABILITY_QI_SEALED');
 if((gate.costs.Vitality??0)>=state.actors.pc_001.hp)fail('ABILITY_VITALITY_SAFETY');
 if(name==='Thickened Blood Ward'&&state.abilityEffects.active.ward?.name===name)fail('ABILITY_WARD_ALREADY_ACTIVE');
 const target=state.actors[targetId];
 if(e.kind==='restore'&&Math.min(e.amount,target.maxHp-target.hp)===0&&Math.min(e.meridian,100-target.meridianIntegrity)===0)fail('ABILITY_RESTORE_AT_CAP');
 return {kind:'ABILITY_EXECUTE',name,targetId,tick,revision,costs:{...gate.costs},effect:e};
}
/** @param {AbilityState} draft @param {ActionCommand} command @param {AbilityGate} gate @param {{face:number}|null} dice @param {AbilityRules|undefined} rules */
export function applyAbilityEffect(draft,command,gate,dice=null,rules=undefined){
 const checked=previewAbilityEffect(draft,command);
 if(canonical(checked)!==canonical(gate))fail('ABILITY_GATE_MISMATCH');
 if(checked.kind==='ABILITY_EFFECTS_ENABLE'){
  draft.abilityEffects={format:ABILITY_EFFECTS_FORMAT,policy:ABILITY_EFFECTS_POLICY,sourceHash:SOURCE_SHA256,enabledRevision:checked.revision,enabledTick:checked.tick,uses:0,lastCast:null,active:{}};
  return `Enabled ${NEW_ABILITY_NAMES.length} additional bounded ability components; unsupported effects remain explicit`;
 }
 const e=checked.effect,x=draft.abilityEffects,source=draft.sourceSystems;
 if(!x||!source)fail('ABILITY_EFFECTS_NOT_ENABLED');
 if(e.target==='enemy'&&(!dice||!integer(dice.face,1,20)||!rules))fail('ABILITY_ROLL_REQUIRED');
 rpgSpendResources(draft,checked.costs);
 draft.logicalTick=checked.tick;source.lastUsed[checked.name]=checked.tick;
 x.uses=safeAdd(x.uses,1);x.lastCast={name:checked.name,targetId:checked.targetId,tick:checked.tick,revision:checked.revision};
 const actor=draft.actors.pc_001,target=draft.actors[checked.targetId];
 /** @param {string} slot */
 const install=slot=>{x.active[slot]={name:checked.name,targetId:checked.targetId,castTick:checked.tick,expiresAt:safeAdd(checked.tick,e.duration),hitsRemaining:e.kind==='ward'?e.hits:0};};
 if(e.kind==='restore'){
  const hp=Math.min(e.amount,target.maxHp-target.hp),meridian=Math.min(e.meridian,100-target.meridianIntegrity);
  target.hp+=hp;target.meridianIntegrity+=meridian;
  return `${checked.name}: restored ${hp} HP and ${meridian} meridian to ${target.displayName}; bounded recovery, no revival`;
 }
 if(e.kind==='ward'||e.kind==='resistance'){install(e.kind);return `${checked.name}: ${e.scope}; expires tick ${checked.tick+e.duration}`;}
 if(!dice||!rules)fail('ABILITY_ROLL_REQUIRED');
 const skill=rules.techniques.basic_sword,mastery=actor.masteryByTechnique.basic_sword??0;
 const power=powerModifiers(draft,'pc_001',checked.targetId,e.masterySkill);
 const mods=abilityCombatModifiers(draft,'pc_001',checked.targetId,checked.tick);
 const attackerRpg=rpgCombatModifiers(draft,'pc_001'),targetRpg=rpgCombatModifiers(draft,checked.targetId);
 const hit=powerHit(actor,target,mastery,dice.face,skill.hitThreshold,{hit:power.hit+mods.hit-mods.defense+attackerRpg.hit-targetRpg.defense});
 if(!hit)return `${checked.name} missed ${target.displayName}; source resource cost and cooldown paid`;
 if(e.kind==='bind'||e.kind==='silence'){
  if(power.gap<0)return `${checked.name}: higher realm resisted ${e.kind}; source resource cost and cooldown paid`;
  install(e.kind);return `${checked.name}: ${target.displayName} ${e.kind==='bind'?'movement restrained':'Qi technique use sealed'} until tick ${checked.tick+e.duration}`;
 }
 const armor=Math.max(0,target.armorRating+targetRpg.armor-e.armorPierce),rpgDamage=e.damageType==='physical'?attackerRpg.physicalDamage:attackerRpg.qiDamage;
 const raw=powerRawDamage(skill.baseDamage+Math.floor(mastery/10)+e.bonus+rpgDamage-armor,power);
 const defended=absorbAbilityDefense(draft,checked.targetId,raw,checked.tick,e.damageType);
 const dealt=powerHpDamage(defended.damage,target,power);target.hp-=dealt;target.alive=target.hp>0;
 const vitalityTransfer=dealt>0?Math.min(e.vitalityTransferPerHit??0,dealt,actor.maxHp-actor.hp):0;
 if(vitalityTransfer>0)actor.hp+=vitalityTransfer;
 const qiTransfer=dealt>0?Math.min(e.qiTransferPerHit,target.qi,Math.max(0,actor.maxQi-actor.qi)):0;
 if(qiTransfer>0)draft.actors={...draft.actors,pc_001:{...actor,qi:actor.qi+qiTransfer},[checked.targetId]:{...target,qi:target.qi-qiTransfer}};
 if(target.alive&&dealt>0&&power.gap>=0&&e.duration)install(checked.name==='Fist Art - Meridian Seal Strike'?'silence':'weaken');
 return `${checked.name}: ${dealt} ${e.damageType} HP damage to ${target.displayName}${vitalityTransfer?`; transferred ${vitalityTransfer} Vitality from ${target.displayName}`:''}${qiTransfer?`; transferred ${qiTransfer} Qi from ${target.displayName}`:''}; ${e.scope}${power.gap<0?'; upward defeat blocked':''}`;
}
/** @param {ActiveAbilityEffect|undefined} row @param {number} tick */
const activeAt=(row,tick)=>!!row&&tick<=row.expiresAt;
/** @param {Pick<AbilityState,'abilityEffects'|'logicalTick'>} state @param {string} actorId */
export function abilityMovementBlocked(state,actorId){
 const x=state.abilityEffects;if(!x)return false;const tick=safeAdd(state.logicalTick,1);
 if(x.active.bind?.targetId===actorId&&activeAt(x.active.bind,tick))return true;
 return ['ward','resistance'].some(slot=>x.active[slot]?.targetId===actorId&&activeAt(x.active[slot],tick)&&abilityEffect(x.active[slot].name)?.rooted);
}
/** @param {Pick<AbilityState,'abilityEffects'|'logicalTick'>} state @param {string} actorId @param {boolean} recovery */
export function abilityQiBlocked(state,actorId,recovery=false){const row=state.abilityEffects?.active.silence;return !!row&&row.targetId===actorId&&activeAt(row,safeAdd(state.logicalTick,1))&&(!recovery||!!abilityEffect(row.name)?.blocksRecovery);}
/** @param {Pick<AbilityState,'abilityEffects'|'logicalTick'|'worldStudio'>} state @param {string} actorId @param {string} targetId @param {number} tick */
export function abilityCombatModifiers(state,actorId,targetId,tick=state.logicalTick+1){
 const row=state.abilityEffects?.active.weaken,e=row&&activeAt(row,tick)?abilityEffect(row.name):null;
 const custom=studioCombatModifiers(state,actorId,targetId,tick);
 return {hit:(row?.targetId===actorId?(e?.hit??0):0)+custom.hit,defense:(row?.targetId===targetId?(e?.defense??0):0)+custom.defense};
}
/** Hit-only mitigation. Call after armor/legacy wards and before the realm HP
 * floor. Misses must not call this function or consume a layer.
 * @param {Pick<AbilityState,'abilityEffects'|'worldStudio'> & {npcCombat?:import('../world/npc-combat-contracts.js').NpcCombatLedger}} draft @param {string} targetId @param {number} damage @param {number} impactTick @param {string} damageType */
export function absorbAbilityDefense(draft,targetId,damage,impactTick,damageType='physical'){
 if(!integer(damage,0,Number.MAX_SAFE_INTEGER)||!integer(impactTick,0,Number.MAX_SAFE_INTEGER))fail('ABILITY_DAMAGE_INVALID');
 const x=draft.abilityEffects;if(damage===0)return {damage,absorbed:0,reduced:0};
 if(!x){const studio=absorbStudioWard(draft,targetId,damage,impactTick);const absorbed=studio+absorbNpcTacticalGuard(draft,targetId,damage-studio,impactTick);return {damage:damage-absorbed,absorbed,reduced:0};}
 let reduced=0,absorbed=0;
 const resistance=x.active.resistance;
 if(resistance?.targetId===targetId&&activeAt(resistance,impactTick))reduced=Math.min(damage,abilityEffect(resistance.name)?.amount??0);
 damage-=reduced;const ward=x.active.ward;
 if(damage>0&&ward?.targetId===targetId&&activeAt(ward,impactTick)){
  const e=abilityEffect(ward.name);if(!e)fail('ABILITY_EFFECTS_STATE_INVALID');
  absorbed=e.halve?Math.floor(damage/2):Math.min(damage,e.amount);
  if(--ward.hitsRemaining<=0)delete x.active.ward;
 }
 absorbed+=absorbStudioWard(draft,targetId,damage-absorbed,impactTick);
 absorbed+=absorbNpcTacticalGuard(draft,targetId,damage-absorbed,impactTick);
 return {damage:damage-absorbed,absorbed,reduced};
}
/** Advance only explicit spell components. General recharge belongs to RPG.
 * @param {AbilityState} before @param {AbilityState} draft */
export function advanceAbilityEffects(before,draft){
 const x=draft.abilityEffects;if(!x)return '';
 let summary='';const row=before.abilityEffects?.active.bind,e=row?abilityEffect(row.name):null;
 if(row&&e?.qiPerTick&&draft.actors[row.targetId]?.alive){
  const elapsed=Math.max(0,Math.min(draft.logicalTick,row.expiresAt)-Math.max(before.logicalTick,row.castTick));
  const target=draft.actors[row.targetId],lost=Math.min(target.qi,elapsed*e.qiPerTick);target.qi-=lost;
  if(lost)summary=`; ${row.name} drained ${lost} Qi`;
 }
 for(const [slot,a] of Object.entries(x.active))if(!draft.actors.pc_001.alive||!draft.actors[a.targetId]?.alive||draft.logicalTick>=a.expiresAt)delete x.active[slot];
 return summary;
}
/** @param {AbilityState|null|undefined} state */
export function abilityEffectOptions(state){
 if(!state?.sourceSystems)return [];
 return NEW_ABILITY_NAMES.filter(name=>state.sourceSystems?.learnedAbilities.includes(name)).map(name=>{
  const e=ABILITY_EFFECTS[name],targets=e.target==='self'?['pc_001']:Object.keys(state.actors).filter(id=>state.actors[id].alive&&(e.target==='living'||id!=='pc_001')&&sameCombatArea(state.actors.pc_001,state.actors[id]));
  const targetId=targets[0]??'',payload=e.target==='self'?{name}:{name,targetId};let reason='';
  try{previewAbilityEffect(state,{actorId:'pc_001',origin:'manual-ui',kind:'ABILITY_EXECUTE',payload});}catch(error){reason=error instanceof Error?error.message:String(error);}
  return {name,target:e.target,targetIds:targets,scope:e.scope,limits:e.limits,ready:!reason,reason};
 });
}
/** @param {AbilityState|null|undefined} state */
export function abilityEffectsView(state){
 const x=state?.abilityEffects;if(!x)return {enabled:false,mapped:NEW_ABILITY_NAMES.length,uses:0,active:[]};
 return {enabled:true,mapped:NEW_ABILITY_NAMES.length,uses:x.uses,active:Object.entries(x.active).map(([kind,row])=>({kind,name:row.name,targetId:row.targetId,expiresAt:row.expiresAt,hitsRemaining:row.hitsRemaining,scope:abilityEffect(row.name)?.scope??''}))};
}
