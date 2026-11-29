import type {CanonicalProgressionAction,ResponseReceipt,Terminal} from '../../src/world/canonical-progression.js';
const badChoice:CanonicalProgressionAction={kind:'CANON_PROGRESSION_RESPOND',payload:{eventId:'nq_beasthall_wander',choice:'force'}};
const badTrial:CanonicalProgressionAction={kind:'CANON_PROGRESSION_WANDER',payload:{eventId:'nq_bt_firstwave'}};
const badReceipt:ResponseReceipt={revision:2,tick:2,choice:'bond',hpBefore:180,hpCost:'0'};
const badTerminal:Terminal={revision:2,tick:2,reason:'auto',npcId:null,scrollBefore:0};
