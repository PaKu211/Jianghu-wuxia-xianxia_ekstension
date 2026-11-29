/** Explicit public-NPC memory upgrade. No contacts, trust, faction membership,
 * rewards, schedules or raw source lore are invented by activation. */
import {canonical,safeAdd} from '../core/crypto.js';
import {SOURCE_SHA256} from '../source-systems/data/public-registry.js';
import {exactKeys as exact} from './world-contracts.js';
import {WORLD_EXPEDITION_NETWORK_HASH} from './world-expedition-network.js';
import {AREA_RULES_SHA256} from './area-rules.js';
import {NPC_NETWORK_FORMAT,NPC_NETWORK_POLICY,NPC_NETWORK_WORLD_FORMAT,NPC_CONTACT_LIMIT,NPC_CONTACT_LIMIT_V2,NPC_VISITS_LIMIT,NPC_NETWORK_COUNTS,emptyNPCMemory,validateNPCMemory,validateNpcNetworkState} from './npc-autonomy.js';

export const NPC_NETWORK_KINDS=Object.freeze(['NPC_NETWORK_ENABLE']);
/** @typedef {import('./npc-autonomy.js').NPCState & {revision:number,rulesetId:string,worldMapHash?:string,sourceSystems?:{format:string},actors:Record<string,import('../core/event-contracts.js').ActorState>}} NpcNetworkState */
/** @typedef {import('../source-systems/gameplay-contracts.js').ActionCommand} NetworkCommand */
/** @typedef {{revision:number,tick:number,contacts:number}} NpcNetworkGate */
/** @param {string} code @returns {never} */
function fail(code){throw Error(code);}
/** @param {NpcNetworkState} state */
export function assertNpcNetwork(state){validateNPCMemory(state.npcMemory,state.logicalTick);if(state.npcMemory?.version===2){if(state.rulesetId!=='murim-starter'||state.worldMapHash!==AREA_RULES_SHA256||state.sourceSystems?.format!=='jianghu-main-source-v4')fail('NPC_NETWORK_STATE_INVALID');validateNpcNetworkState(state);}}
/** @param {NpcNetworkState} state @param {NetworkCommand} command @returns {NpcNetworkGate} */
export function previewNpcNetwork(state,command){
 if(command.kind!=='NPC_NETWORK_ENABLE')fail('NPC_NETWORK_COMMAND_UNKNOWN');
 if(command.actorId!=='pc_001'||command.origin!=='manual-ui'||Object.hasOwn(command,'gmSchema'))fail('NPC_NETWORK_MANUAL_REQUIRED');
 if(!exact(command.payload,[]))fail('NPC_NETWORK_PAYLOAD_INVALID');
 if(state.rulesetId!=='murim-starter'||state.worldMapHash!==AREA_RULES_SHA256||state.sourceSystems?.format!=='jianghu-main-source-v4')fail('NPC_NETWORK_PROFILE_REQUIRED');
 const p=state.actors.pc_001,w=state.worldExploration;if(!p?.alive||p.hp<1)fail('ACTOR_INCAPACITATED');
 if(!w||w.format!==NPC_NETWORK_WORLD_FORMAT||w.networkHash!==WORLD_EXPEDITION_NETWORK_HASH)fail('NPC_NETWORK_WORLD_REQUIRED');
 assertNpcNetwork(state);if(state.npcMemory?.version===2)fail('NPC_NETWORK_ALREADY_ENABLED');
 return {revision:safeAdd(state.revision,1),tick:state.logicalTick,contacts:Object.keys(state.npcMemory?.contacts??{}).length};
}
/** @param {NpcNetworkState} draft @param {NetworkCommand} command @param {NpcNetworkGate} gate */
export function applyNpcNetwork(draft,command,gate){
 const checked=previewNpcNetwork(draft,command);if(!gate||canonical(gate)!==canonical(checked))fail('NPC_NETWORK_GATE_INVALID');
 const previous=draft.npcMemory??emptyNPCMemory();
 draft.npcMemory={...previous,version:2,network:{format:NPC_NETWORK_FORMAT,policy:NPC_NETWORK_POLICY,sourceHash:SOURCE_SHA256,worldMapHash:WORLD_EXPEDITION_NETWORK_HASH,enabledRevision:checked.revision,enabledTick:checked.tick}};
 return `Enabled public NPC network: ${NPC_CONTACT_LIMIT_V2} contact capacity, ${NPC_VISITS_LIMIT} visit cap; ${checked.contacts} existing contacts preserved, no new acquaintance or reward`;
}
/** @param {NpcNetworkState|null|undefined} state */
export function npcNetworkView(state){
 const enabled=state?.npcMemory?.version===2;
 if(enabled&&state)assertNpcNetwork(state);
 let reason='';if(!state)reason='NPC_NETWORK_PROFILE_REQUIRED';else try{previewNpcNetwork(state,{kind:'NPC_NETWORK_ENABLE',actorId:'pc_001',origin:'manual-ui',payload:{}});}catch(e){reason=e instanceof Error?e.message:String(e);}
 return {enabled,contacts:Object.keys(state?.npcMemory?.contacts??{}).length,capacity:enabled?NPC_CONTACT_LIMIT_V2:NPC_CONTACT_LIMIT,visitsLimit:NPC_VISITS_LIMIT,...NPC_NETWORK_COUNTS,ready:!reason,reason,kind:'NPC_NETWORK_ENABLE'};
}
