import {type StoryAction,type ActionEvidence,type ActionStory,type ActionLedger,type DesignerProposal} from '../../src/world/procedural-story.js';
const enable:StoryAction={kind:'STORY_ACTIONABLE_ENABLE',payload:{reward:1}};
const direct:ActionEvidence={kind:'reconcile',npcId:'a',sourceRevision:3,hostileCount:2,apologyCount:'1'};
const report:ActionEvidence={kind:'mediate',npcId:'a',sourceRevision:3};
const wrongStatus:ActionStory['status']='automatically-forgiven';
const parent:ActionStory['parentId']=42;
const water:ActionLedger['lastSourceRevision']='4';
const proposal:DesignerProposal={campaignId:'a',branchId:'b',revision:1,eventHeadHash:'h',candidateId:'social-action:2',template:'grant-friendship',framing:'Draft'};
