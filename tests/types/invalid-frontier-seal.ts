import {type SealAction,type SealReceipt,type SealChoice} from '../../src/world/quest-resolution.js';
declare const receipt:SealReceipt;
const forged:SealAction={kind:'QUEST_SEAL_INSPECT',payload:{reward:50}};
const invalid:SealChoice='destroy';
const free:SealAction={kind:'QUEST_SEAL_RESOLVE',payload:{choice:'repair',stones:0}};
receipt.policy='global-seal-repair';
receipt.decision={revision:2,tick:12,choice:'report',fromTick:8,stones:'four',qi:0};
