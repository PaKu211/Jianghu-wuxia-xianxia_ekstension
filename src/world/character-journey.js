/** E2 one-time departure from a character's authored opening.
 * Walking time and the common destination are explicit local playability rules,
 * not authored roads, recurring free transit, or permission to enter a sect.
 * The existing paid travel graph and historical events are unchanged.
 */
import {canonical,safeAdd} from '../core/crypto.js';
import {AREA_PATHS} from './area-rules.js';
import {exactKeys as exact,integer as int} from './world-contracts.js';
import {getCharacterStart,listCharacterStarts} from '../source-systems/character-starts.js';
import {assertCharacterCreation} from '../source-systems/character-creation.js';
import {isCombatImmobilized} from '../source-systems/combat-effects.js';

export const CHARACTER_JOURNEY_FORMAT='jianghu-character-departure-v1';
export const CHARACTER_DEPARTURE_TICKS=32;
export const CHARACTER_DEPARTURE_DESTINATION=Object.freeze({locationId:'Amber Brew Village',areaId:'Market Square'});
/** No new arrival privileges: these locations may only be exited by a character
 * whose creation receipt already puts them there. The area names are authored.
 * @type {Readonly<Record<string,string>>} */
export const CHARACTER_DEPARTURE_AREAS=Object.freeze({
 'Spice Quarter':'Tea Square','Murim Alliance Headquarters':'courtyard',
 'Everspring Gardens':'Garden of Ages','Spirit Beast Sanctuary':'Beast Meadow',
 'Red River Junction':'Dock District','Shaolin Temple':'Training Courtyard',
 'Spirit Herb Market':'Main Market','Celestial Pill Tower':'Auction Hall',
 'Mount Hua Peak':'Plum Grove','White Jade Academy':'Lecture Hall',
 'Spirit Grain Farm':'Main Field','Eternal Forge Mountain':'showroom',
 'Jade Throne City':'Grain Market','Black Anvil Roadhouse':'Tavern Room',
 'Cloud Bridge Pavilion':'Main Hall',"Wayfarer's Rest Inn":'Common Room','The Inkwell':'Shop Floor'
});
/** @typedef {{format:string,from:string,to:string,departureTick:number,arrivalTick:number}} CharacterJourneyReceipt */
/** @typedef {import('../source-systems/character-creation.js').CharacterCreationState & {characterJourney?:CharacterJourneyReceipt,worldTravel?:unknown,worldWalking?:unknown,exploration?:{trips:number},worldExploration?:{trips:number},sourceCombat?:import('../source-systems/combat-effects.js').CombatLedger}} CharacterJourneyState */
/** @typedef {{from:string,to:string,toArea:string,departureArea:string,ticks:number,departureTick:number,arrivalTick:number}} CharacterDepartureGate */
/** @param {string} code @returns {never} */
function fail(code){throw Error(code);}
const receiptKeys=['format','from','to','departureTick','arrivalTick'];

/** @param {CharacterJourneyState} state */
export function assertCharacterJourney(state){
 const receipt=state.characterJourney;if(receipt===undefined)return;
 const origin=state.characterStart,preset=getCharacterStart(origin?.storyStart);
 if(!origin||!preset||!exact(receipt,receiptKeys)||receipt.format!==CHARACTER_JOURNEY_FORMAT||
  receipt.from!==preset.locationId||origin.locationId!==preset.locationId||
  !Object.hasOwn(CHARACTER_DEPARTURE_AREAS,receipt.from)||
  receipt.to!==CHARACTER_DEPARTURE_DESTINATION.locationId||
  !int(receipt.departureTick)||!int(receipt.arrivalTick)||
  receipt.arrivalTick-receipt.departureTick!==CHARACTER_DEPARTURE_TICKS||
  receipt.arrivalTick>state.logicalTick||!int(state.revision,2))fail('CHARACTER_JOURNEY_STATE_INVALID');
}

/** @param {CharacterJourneyState} state @param {import('./world-contracts.js').WorldCommand} command @returns {CharacterDepartureGate} */
export function previewCharacterDeparture(state,command){
 if(command.kind!=='CHARACTER_DEPART')fail('CHARACTER_DEPART_COMMAND_UNKNOWN');
 if(command.actorId!=='pc_001'||command.origin!=='manual-ui'||Object.hasOwn(command,'gmSchema'))fail('CHARACTER_DEPART_REQUIRES_PLAYER');
 if(!exact(command.payload,[]))fail('CHARACTER_DEPART_PAYLOAD_INVALID');
 if(!state.characterStart)fail('CHARACTER_DEPART_CREATION_REQUIRED');
 assertCharacterCreation(state);assertCharacterJourney(state);
 const preset=getCharacterStart(state.characterStart.storyStart);
 if(!preset||!Object.hasOwn(CHARACTER_DEPARTURE_AREAS,preset.locationId))fail('CHARACTER_DEPART_NOT_AVAILABLE');
 if(state.characterJourney!==undefined)fail('CHARACTER_DEPART_ALREADY_USED');
 if(state.worldTravel!==undefined||state.worldWalking!==undefined||(state.exploration?.trips??0)>0||(state.worldExploration?.trips??0)>0)fail('CHARACTER_DEPART_AFTER_TRAVEL');
 const pc=state.actors.pc_001;
 if(!pc?.alive||pc.hp===0)fail('CHARACTER_DEPART_PLAYER_INCAPACITATED');
 if(pc.locationId!==preset.locationId)fail('CHARACTER_DEPART_ORIGIN_REQUIRED');
 const departureArea=CHARACTER_DEPARTURE_AREAS[preset.locationId];
 if(pc.areaId!==departureArea)fail('CHARACTER_DEPART_AREA_REQUIRED');
 if(isCombatImmobilized(state,'pc_001'))fail('COMBAT_IMMOBILIZED');
 return {from:preset.locationId,to:CHARACTER_DEPARTURE_DESTINATION.locationId,toArea:CHARACTER_DEPARTURE_DESTINATION.areaId,
  departureArea,ticks:CHARACTER_DEPARTURE_TICKS,departureTick:state.logicalTick,arrivalTick:safeAdd(state.logicalTick,CHARACTER_DEPARTURE_TICKS)};
}

/** Revalidate before any mutation, including calls outside the kernel.
 * @param {CharacterJourneyState} draft @param {CharacterDepartureGate} gate */
export function applyCharacterDeparture(draft,gate){
 const checked=previewCharacterDeparture(draft,{actorId:'pc_001',origin:'manual-ui',kind:'CHARACTER_DEPART',payload:{}});
 if(canonical(gate)!==canonical(checked))fail('CHARACTER_DEPART_GATE_INVALID');
 const pc=draft.actors.pc_001;
 pc.locationId=checked.to;pc.areaId=checked.toArea;draft.logicalTick=checked.arrivalTick;
 draft.characterJourney={format:CHARACTER_JOURNEY_FORMAT,from:checked.from,to:checked.to,
  departureTick:checked.departureTick,arrivalTick:checked.arrivalTick};
 return `Walked from ${checked.from} to ${checked.to} / ${checked.toArea}: ${checked.ticks} ticks, no fare; one-time origin departure used`;
}

/** @param {CharacterJourneyState|null|undefined} state */
export function characterDepartureOption(state){
 if(!state?.characterStart||state.characterJourney!==undefined)return null;
 const preset=getCharacterStart(state.characterStart.storyStart);
 if(!preset||!Object.hasOwn(CHARACTER_DEPARTURE_AREAS,preset.locationId))return null;
 let reason='';
 try{previewCharacterDeparture(state,{actorId:'pc_001',origin:'manual-ui',kind:'CHARACTER_DEPART',payload:{}});}
 catch(error){reason=error instanceof Error?error.message:'CHARACTER_DEPART_NOT_AVAILABLE';}
 return {from:preset.locationId,to:CHARACTER_DEPARTURE_DESTINATION.locationId,toArea:CHARACTER_DEPARTURE_DESTINATION.areaId,
  departureArea:CHARACTER_DEPARTURE_AREAS[preset.locationId],ticks:CHARACTER_DEPARTURE_TICKS,ready:!reason,reason};
}

/** Release check: every new character can walk along authored directed area
 * paths to the departure point without inventing a connecting area.
 */
export function verifyCharacterDepartureAreas(){
 /** @type {Record<string,Record<string,string[]>>} */const paths=AREA_PATHS;
 let origins=0;
 for(const preset of listCharacterStarts()){
  if(preset.locationId===CHARACTER_DEPARTURE_DESTINATION.locationId)continue;
  const target=CHARACTER_DEPARTURE_AREAS[preset.locationId],graph=paths[preset.locationId];
  if(!target||!graph||!Object.hasOwn(graph,target))fail('CHARACTER_DEPART_MAPPING_DRIFT');
  const visited=new Set([preset.areaId]),pending=[preset.areaId];
  for(let i=0;i<pending.length;i++)for(const next of graph[pending[i]]||[])if(!visited.has(next)){visited.add(next);pending.push(next);}
  if(!visited.has(target))fail('CHARACTER_DEPART_MAPPING_DRIFT');origins++;
 }
 return {origins,locations:Object.keys(CHARACTER_DEPARTURE_AREAS).length,ticks:CHARACTER_DEPARTURE_TICKS};
}
