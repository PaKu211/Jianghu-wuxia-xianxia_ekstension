import {type MineralAction,type MineralReceipt,type MineralRoute,type ObjectiveReceipt} from '../../src/world/quest-resolution.js';
declare const receipt: MineralReceipt;
declare const objective: ObjectiveReceipt;
const badRoute: MineralRoute='arbitrary';
const forged: MineralAction={kind:'QUEST_MINERAL_DELIVER',payload:{quantity:9}};
const unsafe: MineralAction={kind:'QUEST_MINERAL_DECIDE',payload:{route:'research',reward:100}};
receipt.policy='free-stone';
receipt.transfer={kind:'sold',revision:4,tick:4,area:'Mining Shaft'};
objective.kind='model-verified';
