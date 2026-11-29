import {gmModelPrompt,requestGMProposal} from '../../src/ai/gm-proposal.js';
import type {GMProposal,GMState,GMRequest} from '../../src/ai/gm-contracts.js';
declare const state:GMState;
const a:GMProposal={version:4,kind:'WAIT',payload:{ticks:1}};
const b:GMProposal={kind:'WAIT',payload:{ticks:true}};
gmModelPrompt(state,12);
requestGMProposal({state,playerText:'wait',model:async()=>1,preferLocal:'yes'});
const c:GMRequest={state,playerText:'wait',signal:'cancel'};
