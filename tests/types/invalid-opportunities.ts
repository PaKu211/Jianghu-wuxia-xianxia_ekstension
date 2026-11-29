import {assertWorldOpportunities, type Opportunity, type OpportunityLedger} from '../../src/world/dynamic-opportunities.js';
declare const row: Opportunity;
declare const ledger: OpportunityLedger;
row.kind = 'arbitrary';
row.status = 'rewarded';
row.workRevision = '5';
ledger.paused = 'true';
assertWorldOpportunities({worldOpportunities: ledger});
