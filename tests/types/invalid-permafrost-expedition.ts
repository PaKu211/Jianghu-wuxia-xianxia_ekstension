import type {ExpeditionAction,PhaseReceipt,TerminalReceipt} from '../../src/world/quest-expedition.js';
const badApproach: ExpeditionAction={kind:'QUEST_EXPEDITION_PRESS',payload:{questId:'Delve - Permafrost Ruins',approach:'invented'}};
const badEscape: ExpeditionAction={kind:'QUEST_EXPEDITION_OPEN',payload:{questId:'Delve - Permafrost Ruins',eventId:'fake'}};
const badPhase: PhaseReceipt={revision:1,tick:1,fromTick:0,realm:'Qi Condensation',hpBefore:100,hpCost:'0',eventId:'fake'};
const badTerminal: TerminalReceipt={revision:1,tick:1,fromTick:0,from:'x',to:'y',travel:true,cause:'elapsed',approach:null,combatProtected:false,realm:'Qi Condensation',hpBefore:100,hpCost:0,alive:true,outcome:'complete',eventId:'fake'};
