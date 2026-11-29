import {type FrontierBeginAction,type FrontierDefense,type ObjectiveReceipt} from '../../src/world/quest-resolution.js';
declare const defense:FrontierDefense;
declare const objective:ObjectiveReceipt;
const forged:FrontierBeginAction={kind:'QUEST_FRONTIER_BEGIN',payload:{reward:50}};
defense.policy='full-siege';
defense.resourceEdited='no';
defense.watch={revision:10,tick:100,status:'held',reason:'automatic-win'};
defense.closed={revision:11,tick:101,status:'won',outcome:'kill',playerHp:10,opponentHp:0};
objective.kind='seal-repaired';
