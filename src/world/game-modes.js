/** Player-selected narrative policy. Canonical public labels and curated
 * guidance are data; private narrator/intent prompts are never distributed.
 * This module does not invent numeric difficulty, spawn, XP or loot resolvers. */
import {canonical,safeAdd} from '../core/crypto.js';
import {REGISTRY,SOURCE_SHA256} from '../source-systems/data/public-registry.js';
import {exactKeys as exact,boundedInteger as integer} from '../source-systems/gameplay-contracts.js';

export const GAME_MODE_KINDS=Object.freeze(['GAME_MODE_SELECT']);
export const GAME_MODE_FORMAT='jianghu-game-mode-v1';
export const GAME_MODE_POLICY='jianghu-mode-guidance-v1';
/** @typedef {{optionalHookTurns?:readonly number[],maxOptionalHooks?:number,majorCrisisForeshadowTurns?:readonly number[],combatPerArcApprox?:number,uninvitedCombat?:number}} ModePacing */
/** @typedef {{tierBias?:number,forbiddenMaterialsTierBias?:number,cleanGoodsTierBias?:number,physicalTierBias?:number,informationTierBias?:number,tierBiasRange?:readonly number[],regularTiers?:readonly number[],eventTiers?:readonly number[],climaxTiers?:readonly number[],encounterFrequencyRange?:readonly number[]}} ModeLootGuidance */
/** @typedef {{tone:string,focus:string,npcIntent:string,pacing:ModePacing,lootGuidance:ModeLootGuidance}} ModeRules */
/** @typedef {ModeRules & {name:string,difficulty:string,description:string,numericGameplay:false,guidanceOnly:true}} GameModeProfile */
/** @typedef {{format:string,policy:string,sourceHash:string,name:string,enabledRevision:number,enabledTick:number,selectedRevision:number,selectedTick:number,selections:number}} GameModeLedger */
/** @typedef {{revision:number,logicalTick:number,rulesetId:string,actors:Record<string,import('../core/event-contracts.js').ActorState>,sourceSystems?:{format:string},gameMode?:GameModeLedger}} GameModeState */
/** @typedef {import('../source-systems/gameplay-contracts.js').ActionCommand} ModeCommand */
/** @typedef {{name:string,revision:number,tick:number,selections:number}} GameModeGate */
/** @type {Record<string,ModeRules>} */
const rules={
 '☕ Lotus Hearth':{tone:'Warm, peaceful and unhurried',focus:'Domestic cultivation, meals, farming, craft and chosen relationships; no unsolicited danger or world-ending urgency',npcIntent:'Keep ordinary social and domestic goals. Offer optional invitations through familiar people; respect refusal and the player’s chosen pace.',pacing:{optionalHookTurns:[15,20],maxOptionalHooks:1,uninvitedCombat:0},lootGuidance:{tierBias:-1}},
 '🌱 Wandering Disciple':{tone:'Patient, approachable and forgiving',focus:'Learning cultivation and sect life through small, clearly signposted challenges',npcIntent:'Teachers explain and rivals leave room to learn. Warn about danger and keep the player’s choices open; do not invent a successful check.',pacing:{optionalHookTurns:[15,20],maxOptionalHooks:1},lootGuidance:{tierBias:0,regularTiers:[1,2],eventTiers:[3]}},
 '⚖️ Jianghu Roads':{tone:'Balanced adventure with breathing room',focus:'Prepared travel, faction relationships and danger that is foreshadowed; respect safe places',npcIntent:'Give people understandable goals and fair opportunities to negotiate or prepare. Stronger opposition remains subject to committed realm rules.',pacing:{majorCrisisForeshadowTurns:[2,3]},lootGuidance:{tierBias:0}},
 '⛰️ Iron Sect Trial':{tone:'Disciplined, demanding sect life',focus:'Hierarchy, earned contribution, reputation, responsibilities and elder expectations',npcIntent:'Use rank, duties and institutional interests to guide proposals. Rewards must be earned through existing checks; no invented contribution points.',pacing:{majorCrisisForeshadowTurns:[2,3]},lootGuidance:{tierBias:0}},
 '🩸 Bloodied Jianghu':{tone:'Dangerous roads and cautious survival',focus:'Hostile territory, grudges and prepared travel; protected places depend on credible power',npcIntent:'Let hostiles act from coherent interests, with danger signposted before a major crisis. Keep actual combat and resource outcomes authoritative.',pacing:{majorCrisisForeshadowTurns:[2,3]},lootGuidance:{tierBias:0}},
 '⚡ Heavenly Calamity':{tone:'Epic, unstable and high stakes',focus:'An ending age, faction conflict and world-scale threats as narrative context',npcIntent:'Show competing responses to upheaval and give major events meaningful consequences in prose. Do not fabricate map changes, enemies or rewards.',pacing:{},lootGuidance:{tierBias:1}},
 '💀 Nine Deaths, One Dao':{tone:'Severe, scarce and unsentimental',focus:'Survival, preparation and the weight of realm gaps',npcIntent:'Treat trust and resources as valuable. Powerful people pursue their interests; do not soften or magnify damage beyond the committed rules.',pacing:{},lootGuidance:{tierBias:-1}},
 '😈 Demonic Path':{tone:'Dark, transactional and morally costly',focus:'Forbidden cultivation, rivalry, corruption and the price of shortcuts',npcIntent:'Give factions self-interested offers and credible risks. Present moral choices to the player; never assign their consent, allegiance or corruption state.',pacing:{},lootGuidance:{forbiddenMaterialsTierBias:1,cleanGoodsTierBias:-1}},
 '🌸 Red Thread':{tone:'Heartfelt, intimate and emotionally consequential',focus:'Relationships, rivalries and romance alongside the adventure',npcIntent:'Give relationships their own goals and boundaries. Leave the player’s speech, feelings and consent to the player; do not mechanically grant bonds.',pacing:{},lootGuidance:{tierBias:0}},
 '🍜 Jianghu Nights':{tone:'Warm, absurd and played straight',focus:'Everyday sect comedy, reputation disputes and sincere people in ridiculous situations',npcIntent:'Let comedy arise from consistent goals and misunderstandings. Preserve dignity and agency; embarrassment does not rewrite combat or inventory.',pacing:{},lootGuidance:{tierBias:0}},
 '🕸️ Court of Whispers':{tone:'Subtle, political and information driven',focus:'Networks, oaths, reputation and social intrigue with rare combat',npcIntent:'Use credible interests and carefully limited knowledge. Offer secrets as narrative leads, never reveal undiscovered private lore or fabricate resolved social checks.',pacing:{combatPerArcApprox:1},lootGuidance:{physicalTierBias:-1,informationTierBias:2}},
 "⭐ Heaven's Chosen":{tone:'Serious, triumphant power fantasy',focus:'A rising legend, fortuitous opportunities and meaningful opposition',npcIntent:'Let others react to earned achievements and offer opportunities. Favorable narration never bypasses ownership, costs, realm gaps, failure or player consent.',pacing:{},lootGuidance:{tierBiasRange:[1,2],regularTiers:[4,5],climaxTiers:[6,7],encounterFrequencyRange:[3,4]}}
};
for(const r of Object.values(rules)){
 for(const o of [r.pacing,r.lootGuidance]){for(const v of Object.values(o))if(Array.isArray(v))Object.freeze(v);Object.freeze(o);}Object.freeze(r);
}
Object.freeze(rules);
export const GAME_MODE_NAMES=Object.freeze(Object.keys(rules));
const names=new Set(GAME_MODE_NAMES);
/** Lazy public metadata keeps unused mode descriptions out of cold kernel work.
 * @type {Record<string,GameModeProfile>} */
const profiles=Object.create(null);
for(const name of GAME_MODE_NAMES){
 /** @type {GameModeProfile|undefined} */let cached;
 Object.defineProperty(profiles,name,{enumerable:true,get(){
  if(cached)return cached;
  const row=REGISTRY.gameModes[name];if(!row||row.name!==name||typeof row.difficulty!=='string'||typeof row.description!=='string')throw Error('GAME_MODE_MAPPING_DRIFT');
  return cached=Object.freeze({name,difficulty:row.difficulty,description:row.description,...rules[name],numericGameplay:false,guidanceOnly:true});
 }});
}
export const GAME_MODE_PROFILES=Object.freeze(profiles);
/** @param {string} code @returns {never} */
function fail(code){throw Error(code);}
/** @param {unknown} n @param {number} min @param {number} max */
const int=(n,min=0,max=Number.MAX_SAFE_INTEGER)=>integer(n,min,max);
/** @param {unknown} name @returns {name is string} */
const supported=name=>typeof name==='string'&&names.has(name);

/** @param {GameModeState} state */
export function assertGameMode(state){
 const x=state.gameMode;if(x===undefined)return;
 if(state.rulesetId!=='murim-starter'||state.sourceSystems?.format!=='jianghu-main-source-v4'||!exact(x,['format','policy','sourceHash','name','enabledRevision','enabledTick','selectedRevision','selectedTick','selections'])||
  x.format!==GAME_MODE_FORMAT||x.policy!==GAME_MODE_POLICY||x.sourceHash!==SOURCE_SHA256||!supported(x.name)||
  !int(x.enabledRevision,1,state.revision)||!int(x.enabledTick,0,state.logicalTick)||!int(x.selectedRevision,x.enabledRevision,state.revision)||!int(x.selectedTick,x.enabledTick,state.logicalTick)||!int(x.selections,1,x.selectedRevision-x.enabledRevision+1))fail('GAME_MODE_STATE_INVALID');
 if(x.selections===1&&(x.selectedRevision!==x.enabledRevision||x.selectedTick!==x.enabledTick))fail('GAME_MODE_STATE_INVALID');
}
/** @param {GameModeState} state @param {ModeCommand} command @returns {GameModeGate} */
export function previewGameMode(state,command){
 if(command.kind!=='GAME_MODE_SELECT')fail('GAME_MODE_COMMAND_UNKNOWN');
 if(command.actorId!=='pc_001'||command.origin!=='manual-ui'||Object.hasOwn(command,'gmSchema'))fail('GAME_MODE_MANUAL_REQUIRED');
 if(!exact(command.payload,['name'])||!supported(command.payload.name))fail('GAME_MODE_PAYLOAD_INVALID');
 if(state.rulesetId!=='murim-starter'||state.sourceSystems?.format!=='jianghu-main-source-v4')fail('GAME_MODE_PROFILE_REQUIRED');
 if(!state.actors.pc_001?.alive||state.actors.pc_001.hp<1)fail('ACTOR_INCAPACITATED');
 assertGameMode(state);const name=command.payload.name;
 if(state.gameMode?.name===name)fail('GAME_MODE_ALREADY_SELECTED');
 if(!GAME_MODE_PROFILES[name])fail('GAME_MODE_MAPPING_DRIFT');
 return {name,revision:safeAdd(state.revision,1),tick:state.logicalTick,selections:safeAdd(state.gameMode?.selections??0,1)};
}
/** @param {GameModeState} draft @param {ModeCommand} command @param {GameModeGate} gate */
export function applyGameMode(draft,command,gate){
 const checked=previewGameMode(draft,command);if(!gate||canonical(checked)!==canonical(gate))fail('GAME_MODE_GATE_INVALID');
 const old=draft.gameMode;
 draft.gameMode={format:GAME_MODE_FORMAT,policy:GAME_MODE_POLICY,sourceHash:SOURCE_SHA256,name:checked.name,enabledRevision:old?.enabledRevision??checked.revision,enabledTick:old?.enabledTick??checked.tick,selectedRevision:checked.revision,selectedTick:checked.tick,selections:checked.selections};
 return `Selected ${checked.name}: narration and intent guidance; numeric combat, loot, experience and resources unchanged`;
}

/** @param {GameModeState|null|undefined} state */
export function gameModeView(state){
 const selected=state?.gameMode?.name??null;
 const options=GAME_MODE_NAMES.map(name=>{
  const p=GAME_MODE_PROFILES[name];let reason='';if(!state)reason='GAME_MODE_PROFILE_REQUIRED';else try{previewGameMode(state,{kind:'GAME_MODE_SELECT',actorId:'pc_001',origin:'manual-ui',payload:{name}});}catch(e){reason=e instanceof Error?e.message:String(e);}
  return {name,difficulty:p.difficulty,description:p.description,selected:name===selected,ready:!reason,reason};
 });
 return {enabled:!!state?.gameMode,selected,guidanceOnly:true,numericGameplayPolicies:0,profile:selected&&supported(selected)?GAME_MODE_PROFILES[selected]:null,options};
}

/** A complete bounded block. Numeric prose heuristics remain explicitly
 * advisory because there is no canonical baseline rarity/spawn/arc resolver.
 * @param {Pick<GameModeState,'gameMode'>|null|undefined} state @param {{channel?:'narrator'|'intent'|'gm',maxBytes?:number}} options */
export function modeGuidance(state,{channel='narrator',maxBytes=900}={}){
 const x=state?.gameMode;if(!x)return '';
 if(!supported(x.name)||x.format!==GAME_MODE_FORMAT||x.policy!==GAME_MODE_POLICY||x.sourceHash!==SOURCE_SHA256)fail('GAME_MODE_STATE_INVALID');
 if(!['narrator','intent','gm'].includes(channel)||!int(maxBytes,512,1600))fail('GAME_MODE_GUIDANCE_BUDGET');
 const p=GAME_MODE_PROFILES[x.name],head=`[JIANGHU_MODE_GUIDANCE]\nSelected mode: ${p.name}. Difficulty label: ${p.difficulty}.\n`,tail='Guidance only: preserve committed state and explicit player intent. No automatic loot, XP, spawn or numeric combat changes.\n[/JIANGHU_MODE_GUIDANCE]';
 const enc=new TextEncoder(),bytes=(/** @type {string} */ s)=>enc.encode(s).length;
 if(bytes(head+tail)>maxBytes)fail('GAME_MODE_GUIDANCE_BUDGET');
 const intent=`NPC intent: ${p.npcIntent}\n`,tone=`Tone: ${p.tone}. Focus: ${p.focus}.\n`;
 const pacing=Object.keys(p.pacing).length?`Advisory pacing, not a scheduler: ${JSON.stringify(p.pacing)}.\n`:'';
 const loot=`Unexecuted loot/encounter heuristics: ${JSON.stringify(p.lootGuidance)}.\n`;
 let body='';for(const line of channel==='intent'?[intent,tone,pacing,loot]:[tone,intent,pacing,loot])if(bytes(head+body+line+tail)<=maxBytes)body+=line;
 return head+body+tail;
}
export function verifyGameModeMappings(){
 const sourceNames=Object.keys(REGISTRY.gameModes).sort();if(canonical([...GAME_MODE_NAMES].sort())!==canonical(sourceNames))fail('GAME_MODE_MAPPING_DRIFT');
 for(const name of GAME_MODE_NAMES)if(!GAME_MODE_PROFILES[name])fail('GAME_MODE_MAPPING_DRIFT');
 return {selectableGuidancePolicies:GAME_MODE_NAMES.length,activeNumericDifficultyPolicies:0,sourceHash:SOURCE_SHA256};
}
