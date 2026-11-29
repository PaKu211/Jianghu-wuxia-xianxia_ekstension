import type {HuaCultivationAction,HuaCultivationLedger,MeditationReceipt} from '../../src/world/mount-hua-cultivation.js';
const forgedAction:HuaCultivationAction={kind:'HUA_CULTIVATION_ENABLE',payload:{receipt:true}};
const invalidPolicy:HuaCultivationLedger['policy']='global-seal-repair';
const forgedGain:MeditationReceipt['qiGain']='unlimited';
const badSource:HuaCultivationLedger['sourceRevision']='story-only';
