import {type StoryAction,type CausalEvidence,type CausalStory,type CausalLedger,type DesignerProposal} from '../../src/world/procedural-story.js';
const enable:StoryAction={kind:'STORY_CAUSAL_ENABLE',payload:{reward:1}};
const badTrade:CausalEvidence={kind:'trade',parentId:'story-1',parentClosedRevision:2,receiptIndex:'3'};
const badNews:CausalEvidence={kind:'news',eventId:'event',sourceRevision:4,source:'rumor-true',parentId:null,parentClosedRevision:null};
const badParent:CausalEvidence={kind:'news',eventId:'event',sourceRevision:4,source:'report',parentId:'story-1'};
const badStatus:CausalStory['status']='reconciled';
const badWater:CausalLedger['lastNewsParentRevision']='4';
const badProposal:DesignerProposal={campaignId:'a',branchId:'b',revision:1,eventHeadHash:'h',candidateId:'event-news:3',template:'war',framing:'Draft'};
