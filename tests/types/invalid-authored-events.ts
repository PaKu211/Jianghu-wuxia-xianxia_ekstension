import {assertAuthoredEventRuntime, type Opening, type AuthoredEventLedger, type NewsReceipt} from '../../src/world/authored-event-runtime.js';
declare const event: Opening;
declare const ledger: AuthoredEventLedger;
declare const receipt: NewsReceipt;
event.status = 'rewarded';
ledger.notch = 'six';
receipt.arrivedTick = '250';
receipt.via = 42;
assertAuthoredEventRuntime({authoredEventRuntime: ledger});
