import {parsePhysicalRecord,isDelta} from '../../src/core/record-contracts.js';
import {CampaignRepository} from '../../src/core/repository.js';
declare const repo:CampaignRepository;
const row=parsePhysicalRecord({});
row.state.revision;
if(isDelta(row))row.state;
const saved=await repo.read();
saved.state.revision;
if(saved)saved.state.revision='3';
