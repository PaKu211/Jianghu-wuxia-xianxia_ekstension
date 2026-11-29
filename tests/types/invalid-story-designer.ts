import {type StoryAction,type DesignerProposal,type SocialStory} from '../../src/world/procedural-story.js';
const p:DesignerProposal={campaignId:'a',branchId:'b',revision:1,eventHeadHash:'h',candidateId:'freight:1:0',template:'freight',framing:'Draft'};
const mode:StoryAction={kind:'STORY_DESIGNER_MODE',payload:{manual:'true'}};
const forged:DesignerProposal={...p,template:'invented'};
const rev:DesignerProposal={...p,revision:'1'};
const extra:DesignerProposal={...p,reward:9};
const malformed:StoryAction={kind:'STORY_DESIGNER_PUBLISH',payload:{candidateId:'x'}};
const social:SocialStory['status']='reconciled';
