import {validateNpcProfile} from '../world/npc-roster.js';
import {NPC_TACTIC_PROFILES} from '../world/npc-tactics-index.js';
import {validateNpcVitals} from '../world/npc-combat.js';
/** Creator requests are a separate, opt-in action vocabulary. Ordinary roleplay
 * and V1–V3 gameplay keep their existing interpretation and review behavior. */
import {canonical} from '../core/crypto.js';
import {REGISTRY} from '../source-systems/data/public-registry.js';
import {CREATOR_ITEM_SLOTS,validateCreatorPayload} from '../creator/creator-tools.js';
import {validateStudioDefinition} from '../creator/world-studio.js';
import {validateQuestStudioPayload} from '../creator/quest-studio.js';
import {isV4Action} from './reviewed-actions-v4.js';
import {GMProposalError,requireGM} from './gm-contracts.js';
/** @typedef {import('./gm-contracts.js').GMState} GMState */
/** @typedef {import('./gm-contracts.js').GMCreatorProposal} CreatorProposal */
/** @param {unknown} value */
function freezeJSON(value){if(value&&typeof value==='object'){for(const v of Object.values(value))freezeJSON(v);Object.freeze(value);}return value;}
/** Validate nested item bonuses without broadening the legacy literal schema.
 * @param {unknown} kind @param {unknown} payload @param {string} explanation
 * @returns {CreatorProposal} */
export function parseCreatorProposal(kind,payload,explanation=''){
 requireGM(isV4Action(kind),'GM_ACTION_FORBIDDEN');
 try{if(kind==='CREATOR_NPC_PROFILE')validateNpcProfile(payload);else if(kind==='CREATOR_NPC_VITALS')validateNpcVitals(payload);else if(kind==='CREATOR_DEFINE_NPC'||kind==='CREATOR_DEFINE_ABILITY')validateStudioDefinition(kind,payload);else if(kind==='CREATOR_QUEST_DEFINE')validateQuestStudioPayload(kind,payload);else validateCreatorPayload(kind,payload);}catch(e){throw new GMProposalError(e instanceof Error?e.message:'GM_INVALID_PAYLOAD');}
 const result=JSON.parse(canonical({version:4,kind,payload,explanation}));
 freezeJSON(result);
 return /** @type {CreatorProposal} */(result);
}
/** @param {string} raw */
const normalize=raw=>raw.trim().toLowerCase().replace(/\s+/g,' ');
/** @param {GMState} state */
const itemNames=state=>[...Object.keys(REGISTRY.itemTypes),...Object.keys(state.creatorTools?.customItems??{})];
/** @param {GMState} state @param {string} raw */
function findItem(state,raw){const wanted=normalize(raw),hits=itemNames(state).filter(n=>normalize(n)===wanted);return hits.length===1?hits[0]:null;}
/** @param {string} raw @returns {import('../creator/creator-tools.js').CreatorResource|null} */
function resourceName(raw){const n=normalize(raw);return /^(?:hp|health|vitality|darah)$/.test(n)?'hp':/^(?:qi|chi)$/.test(n)?'qi':/^(?:wp|willpower)$/.test(n)?'willpower':/^(?:meridian|meridians)$/.test(n)?'meridians':null;}
/** Anchored English and Indonesian shortcuts. Only enabled creator requests
 * enter this parser; a dialogue line cannot activate its own permission.
 * @param {string} text @param {GMState} state @returns {CreatorProposal|null} */
export function parseExplicitCreatorAction(text,state){
 if(!state.creatorTools||state.creatorTools.agentMode==='off')return null;
 const s=text.replace(/^(?:cheat|creator)\s*:?\s+/i,'');
 let m;
 /** @param {string} kind @param {Record<string,unknown>} payload */
 const proposal=(kind,payload)=>{try{return parseCreatorProposal(kind,payload);}catch{return null;}};
 if(/^(?:restore character|full heal|heal me|revive|pulihkan karakter|pulihkan semua|hidupkan kembali)$/i.test(s))return proposal('CREATOR_RESTORE',{});
 if((m=s.match(/^(?:refill|restore|pulihkan|isi penuh) (hp|health|vitality|darah|qi|chi|wp|willpower|meridians?)$/i))){const resource=resourceName(m[1]);if(resource)return proposal('CREATOR_RESOURCE',{resource,operation:'refill',amount:0});}
 if((m=s.match(/^(add|give|tambah|tambahkan|beri|remove|kurangi|hapus) (\d+) (spirit stones?|ss|batu roh|copper|tembaga)$/i))){
  const operation=/^(?:remove|kurangi|hapus)$/i.test(m[1])?'remove':'add',currency=/^(?:copper|tembaga)$/i.test(m[3])?'copper':'spirit_stones';
  return proposal('CREATOR_CURRENCY',{currency,operation,amount:Number(m[2])});
 }
 if((m=s.match(/^(?:set|atur) (spirit stones?|ss|batu roh|copper|tembaga) (?:to |menjadi )?(\d+)$/i))){
  const currency=/^(?:copper|tembaga)$/i.test(m[1])?'copper':'spirit_stones';return proposal('CREATOR_CURRENCY',{currency,operation:'set',amount:Number(m[2])});
 }
 if((m=s.match(/^(add|tambah|tambahkan|remove|kurangi) (\d+) (hp|health|vitality|darah|qi|chi|wp|willpower|meridians?)$/i))){
  const resource=resourceName(m[3]),operation=/^(?:remove|kurangi)$/i.test(m[1])?'remove':'add';if(resource)return proposal('CREATOR_RESOURCE',{resource,operation,amount:Number(m[2])});
 }
 if((m=s.match(/^(?:set|atur) (hp|health|vitality|darah|qi|chi|wp|willpower|meridians?) (?:to |menjadi )?(\d+)$/i))){const resource=resourceName(m[1]);if(resource)return proposal('CREATOR_RESOURCE',{resource,operation:'set',amount:Number(m[2])});}
 if((m=s.match(/^(add item|give item|tambah item|tambahkan item|beri item|remove item|kurangi item|hapus item|set item|atur item) (.+?)(?:\s+(?:x|×)\s*(\d+))?$/i))){
  const itemId=findItem(state,m[2]);if(!itemId)return null;
  const operation=/^(?:remove|kurangi|hapus)/i.test(m[1])?'remove':/^(?:set|atur)/i.test(m[1])?'set':'add';
  return proposal('CREATOR_ITEM',{itemId,operation,quantity:m[3]?Number(m[3]):1});
 }
 if((m=s.match(/^(?:create item|buat item) (.+?)(?:\s+(?:x|×)\s*(\d+))?$/i))){
  if(findItem(state,m[1]))return null;
  return proposal('CREATOR_DEFINE_ITEM',{itemId:m[1],description:'',slot:'',bonuses:[],quantity:m[2]?Number(m[2]):1});
 }
 return null;
}
/** @param {unknown} value */
const data=value=>JSON.stringify(value).replace(/[{}<>]/g,c=>'\\u'+c.charCodeAt(0).toString(16).padStart(4,'0'));
/** Intent-scoped compact guidance; names and descriptions stay data. Does not
 * expose the source's hidden catalog or make a model request by itself.
 * @param {GMState} state @param {string} text
 * @param {(kinds:string[])=>void} [onKinds] */
export function creatorActionHints(state,text,onKinds){
 if(!state.creatorTools||state.creatorTools.agentMode==='off')return '';
 const q=text.toLowerCase();
 if(state.npcCombat?.roster&&!state.npcCombat.active&&/npc|companion|karakter/.test(q)&&/profile|profil|loadout|realm|jurus/.test(q)){const rows=Object.values(state.worldStudio?.npcs??{}).filter(n=>!Object.hasOwn(state.npcCombat?.bindings??{},'encnpc_c_'+n.definition.npcId)).sort((a,b)=>Number(q.includes(b.definition.name.toLowerCase())||q.includes(b.definition.npcId))-Number(q.includes(a.definition.name.toLowerCase())||q.includes(a.definition.npcId))).slice(0,5).map(n=>({id:'encnpc_c_'+n.definition.npcId,name:n.definition.name}));onKinds?.(['CREATOR_NPC_PROFILE']);return `Creator V4 explicit unbound custom NPC profile: CREATOR_NPC_PROFILE {npcId,realmId,abilities:string[] (0..3)}. Frozen upon first binding; no rewards. Candidate IDs=${data(rows)}, bounded profile names=${data(Object.keys(NPC_TACTIC_PROFILES))}. Use version:4.\n`;}
 if(state.npcCombat&&!state.npcCombat.active&&/npc|karakter/.test(q)&&/vital|hp|qi|revive|hidupkan|edit|ubah|cheat/.test(q)){const rows=Object.entries(state.npcCombat.bindings).filter(([id,b])=>q.includes(id)||q.includes(b.name.toLowerCase())).slice(0,3).map(([id,b])=>({id,name:b.name,maxHp:state.actors[id].maxHp,maxQi:state.actors[id].maxQi}));if(rows.length){onKinds?.(['CREATOR_NPC_VITALS']);return `Creator V4 explicit NPC edit only: CREATOR_NPC_VITALS {npcId,hp,qi}, absolute integer values in bounds; no active encounter, no reward. Named targets=${data(rows)}. Use version:4; no inference of a reward or edit.\n`;}}
 if(!/creator|cheat|give|add|set|remove|restore|refill|revive|heal|custom|item|quest|misi|sidequest|tambah|beri|atur|kurangi|hapus|pulih|hidupkan|buat|create|define/.test(q))return '';
 if(state.worldStudio&&/npc|ability|technique|teknik|jurus|character|karakter/.test(q)&&!/quest|misi|mission/.test(q)&&/\b(?:create|define|buat|membuat|ciptakan|edit|ubah)\b/.test(q)){onKinds?.(['CREATOR_DEFINE_NPC','CREATOR_DEFINE_ABILITY']);return 'Creator V4 (explicit creative requests only; no permission changes): CREATOR_DEFINE_NPC {npcId:lowercase slug 3..48,name:new unique name<=80,role:string<=80,description:string<=600}; anchors new NPC locally. CREATOR_DEFINE_ABILITY {abilityId:lowercase slug 3..48,name:new unique name<=80,description:string<=600,effect:restore_hp|restore_meridians|restore_qi|restore_willpower|damage_physical|damage_qi|drain_qi|damage_meridians|ward|weaken (combat requires realm hierarchy; weaken amount <=12; ward/weaken last 4 ticks; restore_qi requires qiCost=0; restore_willpower requires RPG at use),amount:1..1000000,qiCost:0..1000000,cooldown:1..1000 ticks}. Use version:4. No executable text or arbitrary effects. If unclear return NO_ACTION.\n';}
 const named=itemNames(state).filter(n=>q.includes(n.toLowerCase())).slice(0,4);
 const kinds=['CREATOR_ITEM','CREATOR_CURRENCY','CREATOR_RESOURCE','CREATOR_RESTORE'];
 let out='Creator V4: player enabled creative edits. Use version:4 ONLY for an explicit edit request. One action. CONFIG/permission changes and arbitrary state paths are unavailable. ';
 out+='CREATOR_ITEM {itemId,operation:add|remove|set,quantity:nonnegative safe integer}; CREATOR_CURRENCY {currency:spirit_stones|copper,operation:add|remove|set,amount:nonnegative safe integer}. ';
 out+='CREATOR_RESOURCE {resource:hp|qi|willpower|meridians,operation:add|remove|set|refill,amount:nonnegative safe integer;refill uses 0}; CREATOR_RESTORE {} restores all resources and revives. ';
 if(/custom|create|buat|item/.test(q)){kinds.push('CREATOR_DEFINE_ITEM');out+=`CREATOR_DEFINE_ITEM {itemId:new name<=80,description:string<=2000,slot:${data(['',...CREATOR_ITEM_SLOTS])},bonuses:[{type:attribute|skill|resource|stat,variable,value:safe integer}],quantity:nonnegative safe integer}; empty bonuses allowed. Known resource variables Vitality/Qi/Willpower; stat damage/armor. Copy explicitly requested bonuses only. `;}
 if(/quest|misi|sidequest|mission/.test(q)){kinds.push('CREATOR_QUEST_DEFINE');out+='CREATOR_QUEST_DEFINE {questId: lowercase slug 3..48 characters,title: nonempty text up to 80,description: text up to 600,objectives: 1..3 [{type:visit|training|meeting|survey|gather|craft|consume,target: EXACT public location/skill/NPC name or item,count:1..5}],rewardStones: integer 0..10000}. Quest progress only advances on actual committed travel, training, meeting, survey, gather Spirit Herb Bundle, craft Healing Qi Pill, or consume Healing Qi Pill / Qi Recovery Pill / Spirit Gathering Pill. Invent no hidden places, private NPCs, completed objectives, or rewards. Request exact public names when unclear; do not guess a location. ';}
 if(state.worldStudio&&/quest|misi|mission/.test(q))out+='World Studio quest objectives can also use type custom_meeting (target existing npcId) or custom_technique (target existing abilityId). Existing IDs only. ';
 if(named.length)out+=`Matching catalog/custom item names=${data(named)}. `;
 onKinds?.(kinds);
 return out+'Never infer an edit from dialogue or invent rewards.\n';
}
