import type {HuaResponseAction,HuaResponseLedger,Consent,Support,Closure} from '../../src/world/mount-hua-response.js';
const forgedAction:HuaResponseAction={kind:'HUA_RESPONSE_SUPPORT',payload:{receipt:true}};
const invalidPolicy:HuaResponseLedger['policy']='global-seal-repair';
const forgedConsent:Consent['npc']='Sword Saint Han';
const invalidCost:Support['qiPaid']='free';
const falseClosure:Closure['reason']='rumors-unlocked';
