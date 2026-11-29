import {type AgricultureAction,type AgricultureLedger,type Adoption,regionalFoodBalance} from '../../src/world/regional-agriculture.js';
declare const ledger: AgricultureLedger;
declare const adoption: Adoption;
const badEnable: AgricultureAction={kind:'REGIONAL_AGRICULTURE_ENABLE',payload:{stock:999}};
const badPause: AgricultureAction={kind:'REGIONAL_AGRICULTURE_PAUSE',payload:{paused:'true'}};
ledger.version=2;
ledger.activeTicks='100';
adoption.choice='narrated';
regionalFoodBalance(ledger,'Heaven Realm');
