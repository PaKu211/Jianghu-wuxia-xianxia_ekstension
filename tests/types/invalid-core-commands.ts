import {coreCommand} from '../../src/core/command-contracts.js';
const base={commandId:'c',campaignId:'c',branchId:'b',actorId:'a',origin:'manual-ui',expectedRevision:0};
coreCommand({...base,kind:'WAIT',payload:{ticks:'1'}});
coreCommand({...base,kind:'ATTACK',payload:{targetId:'npc'}});
coreCommand({...base,kind:'PURCHASE',payload:{itemId:'herb',quantity:false}});
coreCommand({...base,kind:'ADMIN_GRANT',payload:{resource:'experience',amount:1}});
coreCommand({...base,kind:'MOVE_AREA',payload:{toArea:5}});
