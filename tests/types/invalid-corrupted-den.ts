import type {DenAction,Evidence,Terminal} from '../../src/world/corrupted-den.js';
const wrong:DenAction={kind:'DEN_INVESTIGATE',payload:{approach:'teleport'}};
const forged:DenAction={kind:'DEN_REPORT',payload:{clueId:'vein-source'}};
const invalid:Evidence={revision:2,tick:2,index:1,clueId:'x',approach:'press',fromTick:1,hpBefore:10,hpCost:'free',hpAfter:9};
const end:Terminal={revision:2,tick:2,phase:'completed',reason:'magic'};
