import {type AntidoteAction,type AntidoteCase,type AntidoteLot,type ObjectiveReceipt} from '../../src/world/quest-resolution.js';
declare const receipt: AntidoteCase;
declare const objective: ObjectiveReceipt;
const badLot: AntidoteLot='invented';
const forged: AntidoteAction={kind:'QUEST_ANTIDOTE_GATHER',payload:{lot:'gardenA',quantity:9}};
const unsafe: AntidoteAction={kind:'QUEST_ANTIDOTE_TREAT',payload:{cure:true}};
receipt.policy='free-antidote';
receipt.lots[0].hpCost='zero';
objective.kind='patient-cured';
