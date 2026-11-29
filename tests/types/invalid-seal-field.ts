import type {SealFieldAction,SealFieldLedger,Witness,Closure} from '../../src/world/seal-field.js';
const forgedAction:SealFieldAction={kind:'SEAL_FIELD_WITNESS',payload:{receipt:true}};
const wrongEvent:SealFieldLedger['eventId']='nq_bt_cleansing';
const badPlan:SealFieldLedger['plan']='repair';
const falseReceipt:Witness['observed']='yes';
const falseClosure:Closure['reason']='global-repair';
