import type {FieldEventAction,FieldEventReceipt} from '../../src/world/quest-field-event.js';
const badChoice: FieldEventAction={kind:'QUEST_FIELD_EVENT_HELP',payload:{questId:'Beast Tide Rising',choice:'attack'}};
const badPayload: FieldEventAction={kind:'QUEST_FIELD_EVENT_HELP',payload:{questId:'Beast Tide Rising',choice:'path',eventId:'fake'}};
const badReceipt: FieldEventReceipt={policy:'local-relief-v1',eventId:'nq_bt_rising',location:'Spirit Beast Forest',area:'Outpost Clearing',witnessRevision:1,outpostRevision:2,choice:'path',fromTick:2,tick:14,revision:3,hpBefore:180,hpCost:'0'};
