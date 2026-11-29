/** Player-authored campaign edits. Commands use the ordinary event transaction,
 * hashes and replay; no arbitrary JavaScript or mutation of earned receipts. */
import {canonical,clone,safeAdd} from '../core/crypto.js';
import {REGISTRY} from '../source-systems/data/public-registry.js';
import {exactKeys as exact,boundedInteger as int} from '../source-systems/gameplay-contracts.js';
import {CREATOR_FORMAT,CREATOR_CUSTOM_ITEM_LIMIT,CREATOR_ITEM_SLOTS,CREATOR_BONUS_VARIABLES,creatorItemDefinition,creatorItemNameValid,validateCreatorBonuses,validateCustomItem,assertCreatorItemData} from './items.js';
export {CREATOR_FORMAT,CREATOR_CUSTOM_ITEM_LIMIT,CREATOR_ITEM_SLOTS,CREATOR_BONUS_VARIABLES,creatorItemDefinition};
/** @typedef {import('./items.js').CreatorLedger} CreatorLedger */
/** @typedef {import('./items.js').CustomItem} CustomItem */
/** @typedef {'add'|'remove'|'set'} EditOperation */
/** @typedef {'hp'|'qi'|'willpower'|'meridians'} CreatorResource */
/** @typedef {{CREATOR_CONFIG:{agentMode:'off'|'review'|'auto'},CREATOR_ITEM:{itemId:string,operation:EditOperation,quantity:number},CREATOR_CURRENCY:{currency:'spirit_stones'|'copper',operation:EditOperation,amount:number},CREATOR_RESOURCE:{resource:CreatorResource,operation:EditOperation|'refill',amount:number},CREATOR_RESTORE:Record<string,never>,CREATOR_DEFINE_ITEM:{itemId:string,description:string,slot:string,bonuses:CustomItem['bonuses'],quantity:number}}} CreatorPayloads */
/** @typedef {import('../source-systems/gameplay-contracts.js').ActionCommand} ActionCommand */
/** @typedef {{[K in keyof CreatorPayloads]: Omit<ActionCommand,'kind'|'payload'> & {kind:K,payload:CreatorPayloads[K]}}[keyof CreatorPayloads]} VerifiedCreatorCommand */
/** @typedef {{revision:number,logicalTick:number,actors:Record<string,import('../core/event-contracts.js').ActorState>,wallets:Record<string,Record<string,number>>,sourceSystems?:{inventory:Record<string,number>,equipped:Record<string,string>},rpgProgression?:{willpower:number,maxWillpower:number},creatorTools?:CreatorLedger}} CreatorState */
/** @typedef {{command:VerifiedCreatorCommand,revision:number,next:number,adjustment:number,definition:CustomItem|null}} CreatorGate */
export const CREATOR_FIELDS=Object.freeze({CREATOR_CONFIG:Object.freeze(['agentMode']),CREATOR_ITEM:Object.freeze(['itemId','operation','quantity']),CREATOR_CURRENCY:Object.freeze(['currency','operation','amount']),CREATOR_RESOURCE:Object.freeze(['resource','operation','amount']),CREATOR_RESTORE:Object.freeze([]),CREATOR_DEFINE_ITEM:Object.freeze(['itemId','description','slot','bonuses','quantity'])});
export const CREATOR_KINDS=Object.freeze(Object.keys(CREATOR_FIELDS));
export const CREATOR_EDIT_KINDS=Object.freeze(CREATOR_KINDS.filter(k=>k!=='CREATOR_CONFIG'));
const modes=['off','review','auto'],operations=['add','remove','set'];
/** @param {Record<string,number>|undefined} map @param {string} key */
const ownCount=(map,key)=>map&&Object.hasOwn(map,key)?map[key]:0;
/** @param {string} code @returns {never} */
function fail(code){throw Error(code);}
/** @param {number} a @param {number} b */
function signedAdd(a,b){const n=a+b;if(!Number.isSafeInteger(a)||!Number.isSafeInteger(b)||!Number.isSafeInteger(n))fail('CREATOR_NUMERIC_OVERFLOW');return n;}
/** Schema-only validation for UI and model action parsing. No campaign access.
 * @param {unknown} kind @param {unknown} payload @returns {asserts payload is CreatorPayloads[keyof CreatorPayloads]} */
export function validateCreatorPayload(kind,payload){
 if(typeof kind!=='string'||!Object.hasOwn(CREATOR_FIELDS,kind))fail('CREATOR_COMMAND_UNKNOWN');
 if(!exact(payload,CREATOR_FIELDS[/** @type {keyof typeof CREATOR_FIELDS} */(kind)])||!payload||typeof payload!=='object'||Array.isArray(payload))fail('CREATOR_PAYLOAD_INVALID');
 const p=/** @type {Record<string,unknown>} */(payload);
 if(kind==='CREATOR_CONFIG'){if(typeof p.agentMode!=='string'||!modes.includes(p.agentMode))fail('CREATOR_AGENT_MODE_INVALID');return;}
 if(kind==='CREATOR_RESTORE')return;
 if(kind==='CREATOR_DEFINE_ITEM'){
  if(!creatorItemNameValid(p.itemId)||Object.hasOwn(REGISTRY.itemTypes,p.itemId)||typeof p.description!=='string'||p.description.length>2000||p.description.includes('\0')||typeof p.slot!=='string'||(p.slot!==''&&!CREATOR_ITEM_SLOTS.includes(p.slot))||!int(p.quantity,0,Number.MAX_SAFE_INTEGER))fail('CREATOR_ITEM_DEFINITION_INVALID');
  validateCreatorBonuses(p.bonuses);return;
 }
 if(typeof p.operation!=='string'||!(kind==='CREATOR_RESOURCE'?[...operations,'refill']:operations).includes(p.operation))fail('CREATOR_OPERATION_INVALID');
 const value=kind==='CREATOR_ITEM'?p.quantity:p.amount;
 if(!int(value,0,Number.MAX_SAFE_INTEGER)||(p.operation==='refill'&&value!==0))fail('CREATOR_AMOUNT_INVALID');
 if(kind==='CREATOR_ITEM'&&(typeof p.itemId!=='string'||!p.itemId.length||['__proto__','prototype','constructor'].includes(p.itemId)))fail('CREATOR_ITEM_INVALID');
 if(kind==='CREATOR_CURRENCY'&&(typeof p.currency!=='string'||!['spirit_stones','copper'].includes(p.currency)))fail('CREATOR_CURRENCY_INVALID');
 if(kind==='CREATOR_RESOURCE'&&(typeof p.resource!=='string'||!['hp','qi','willpower','meridians'].includes(p.resource)))fail('CREATOR_RESOURCE_INVALID');
}
/** @param {CreatorState} state */
export function assertCreatorState(state){
 const l=state.creatorTools;if(l===undefined)return;
 if(!state.sourceSystems||!state.actors.pc_001||!state.wallets.pc_001||!exact(l,['format','enabledRevision','changedRevision','agentMode','editCount','inventoryAdjustments','customItems'])||l.format!==CREATOR_FORMAT||!int(l.enabledRevision,1,state.revision)||!int(l.changedRevision,l.enabledRevision,state.revision)||!int(l.editCount,1,l.changedRevision-l.enabledRevision+1)||!modes.includes(l.agentMode))fail('CREATOR_STATE_INVALID');
 assertCreatorItemData(l);
}
/** @param {CreatorState} state @param {CreatorResource} resource */
function resourceValue(state,resource){
 const p=state.actors.pc_001;
 if(resource==='hp')return {current:p.hp,max:p.maxHp};
 if(resource==='qi')return {current:p.qi,max:p.maxQi};
 if(resource==='meridians')return {current:p.meridianIntegrity,max:100};
 if(!state.rpgProgression)fail('CREATOR_WILLPOWER_REQUIRES_RPG');
 return {current:state.rpgProgression.willpower,max:state.rpgProgression.maxWillpower};
}
/** @param {number} current @param {EditOperation|'refill'} operation @param {number} amount @param {number} max */
function nextValue(current,operation,amount,max=Number.MAX_SAFE_INTEGER){
 const n=operation==='refill'?max:operation==='set'?amount:operation==='remove'?signedAdd(current,-amount):signedAdd(current,amount);
 if(!int(n,0,max))fail('CREATOR_VALUE_OUT_OF_RANGE');return n;
}
/** @param {CreatorState} state @param {ActionCommand} command @returns {CreatorGate} */
export function previewCreatorCommand(state,command){
 validateCreatorPayload(command.kind,command.payload);
 if(command.actorId!=='pc_001')fail('CREATOR_REQUIRES_PLAYER');
 const manual=command.origin==='manual-ui'&&!Object.hasOwn(command,'gmSchema');
 const agent=command.origin==='gm-reviewed'&&command.gmSchema===4&&CREATOR_EDIT_KINDS.includes(command.kind);
 if(!manual&&!(agent&&state.creatorTools&&state.creatorTools.agentMode!=='off'))fail(command.kind==='CREATOR_CONFIG'?'CREATOR_CONFIG_MANUAL_REQUIRED':'CREATOR_AGENT_PERMISSION_REQUIRED');
 if(!state.sourceSystems||!state.actors.pc_001||!state.wallets.pc_001)fail('CREATOR_PROFILE_REQUIRED');
 assertCreatorState(state);
 const checked=/** @type {VerifiedCreatorCommand} */(clone(command));
 /** @type {CreatorGate} */ const gate={command:checked,revision:safeAdd(state.revision,1),next:0,adjustment:0,definition:null};
 if(state.creatorTools)safeAdd(state.creatorTools.editCount,1);
 const {kind,payload:p}=checked;
 if(kind==='CREATOR_CONFIG'||kind==='CREATOR_RESTORE')return gate;
 if(kind==='CREATOR_CURRENCY'){gate.next=nextValue(ownCount(state.wallets.pc_001,p.currency),p.operation,p.amount);return gate;}
 if(kind==='CREATOR_RESOURCE'){const v=resourceValue(state,p.resource);gate.next=nextValue(v.current,p.operation,p.amount,v.max);return gate;}
 const current=ownCount(state.sourceSystems.inventory,p.itemId);
 if(kind==='CREATOR_DEFINE_ITEM'){
  if(!Object.hasOwn(state.creatorTools?.customItems??{},p.itemId)&&Object.keys(state.creatorTools?.customItems??{}).length>=CREATOR_CUSTOM_ITEM_LIMIT)fail('CREATOR_CUSTOM_ITEM_LIMIT');
  gate.definition={name:p.itemId,description:p.description,category:'Custom',slot:p.slot,bonuses:clone(p.bonuses)};validateCustomItem(gate.definition,p.itemId);gate.next=p.quantity;
 }else{
  if(!creatorItemDefinition(state,p.itemId))fail('CREATOR_ITEM_UNKNOWN');
  gate.next=nextValue(current,p.operation,p.quantity);
 }
 gate.adjustment=signedAdd(ownCount(state.creatorTools?.inventoryAdjustments,p.itemId),signedAdd(gate.next,-current));
 return gate;
}
/** @param {CreatorState} draft @param {ActionCommand} command @param {CreatorGate} verified */
export function applyCreatorCommand(draft,command,verified){
 const gate=previewCreatorCommand(draft,command);
 if(canonical(gate)!==canonical(verified))fail('CREATOR_GATE_INVALID');
 const {kind,payload:p}=gate.command;
 const ledger=draft.creatorTools??={format:CREATOR_FORMAT,enabledRevision:gate.revision,changedRevision:gate.revision,agentMode:'off',editCount:0,inventoryAdjustments:{},customItems:{}};
 ledger.changedRevision=gate.revision;ledger.editCount=safeAdd(ledger.editCount,1);
 if(kind==='CREATOR_CONFIG'){ledger.agentMode=p.agentMode;return `Creator tools: agent edits ${p.agentMode==='off'?'disabled':p.agentMode==='review'?'require review':'apply from an explicit player request'}`;}
 if(kind==='CREATOR_CURRENCY'){draft.wallets.pc_001[p.currency]=gate.next;return `Creator edit: ${p.currency} set to ${gate.next}`;}
 const actor=draft.actors.pc_001;
 if(kind==='CREATOR_RESTORE'){
  actor.hp=actor.maxHp;actor.qi=actor.maxQi;actor.alive=true;actor.meridianIntegrity=100;
  if(draft.rpgProgression)draft.rpgProgression.willpower=draft.rpgProgression.maxWillpower;
  return 'Creator edit: restored HP, Qi, Willpower and meridians; character revived if needed';
 }
 if(kind==='CREATOR_RESOURCE'){
  if(p.resource==='hp'){actor.hp=gate.next;actor.alive=gate.next>0;}
  else if(p.resource==='qi')actor.qi=gate.next;
  else if(p.resource==='meridians')actor.meridianIntegrity=gate.next;
  else if(draft.rpgProgression)draft.rpgProgression.willpower=gate.next;
  return `Creator edit: ${p.resource} set to ${gate.next}`;
 }
 const x=draft.sourceSystems;if(!x)fail('CREATOR_PROFILE_REQUIRED');
 if(gate.definition)ledger.customItems[p.itemId]=gate.definition;
 if(gate.adjustment===0)delete ledger.inventoryAdjustments[p.itemId];else ledger.inventoryAdjustments[p.itemId]=gate.adjustment;
 if(gate.next===0)delete x.inventory[p.itemId];else x.inventory[p.itemId]=gate.next;
 const definition=creatorItemDefinition(draft,p.itemId);
 for(const [slot,name] of Object.entries(x.equipped))if(name===p.itemId&&(gate.next===0||definition?.slot!==slot))delete x.equipped[slot];
 return `Creator edit: ${gate.definition?'saved custom item ':''}${p.itemId}, owned quantity ${gate.next}`;
}
/** Read-only UI projection. No background permission changes or item grants.
 * @param {CreatorState|null|undefined} state */
export function creatorToolsView(state){
 const x=state?.sourceSystems,pc=state?.actors.pc_001;
 if(!state||!x||!pc)return {available:false,agentMode:'off',editCount:0,items:[],currencies:[],resources:[],customItemLimit:CREATOR_CUSTOM_ITEM_LIMIT};
 const all={...REGISTRY.itemTypes,...state.creatorTools?.customItems};
 return {available:true,agentMode:state.creatorTools?.agentMode??'off',editCount:state.creatorTools?.editCount??0,customItemLimit:CREATOR_CUSTOM_ITEM_LIMIT,
  items:Object.entries(all).map(([itemId,i])=>({itemId,name:i.name,description:i.description,slot:i.slot??'',bonuses:i.bonuses.map(b=>({...b})),custom:Object.hasOwn(state.creatorTools?.customItems??{},itemId),quantity:ownCount(x.inventory,itemId),equipped:Object.values(x.equipped).includes(itemId)})),
  currencies:['spirit_stones','copper'].map(currency=>({currency,amount:ownCount(state.wallets.pc_001,currency)})),
  resources:/** @type {CreatorResource[]} */(['hp','qi',...(state.rpgProgression?['willpower']:[]),'meridians']).map(resource=>({resource,...resourceValue(state,resource)}))};
}
