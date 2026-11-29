import {type LocalWorkAction,type LocalWorkTask,type LocalWorkLedger,type ObjectiveReceipt} from '../../src/world/quest-resolution.js';
declare const ledger: LocalWorkLedger;
declare const objective: ObjectiveReceipt;
const task:LocalWorkTask='slay-master';
const forged:LocalWorkAction={kind:'QUEST_LOCAL_WORK',payload:{task:'fort-drill',reward:5}};
ledger.policy='raid-victory';
ledger.receipts[0].hpCost='free';
objective.kind='siege-won';
