import {type StoryAction,type Outcome,type StoryRecord} from '../../src/world/procedural-story.js';
const badEnable:StoryAction={kind:'PROCEDURAL_STORY_ENABLE',payload:{reward:1}};
const badPause:StoryAction={kind:'PROCEDURAL_STORY_PAUSE',payload:{paused:'true'}};
const badAccept:StoryAction={kind:'PROCEDURAL_STORY_ACCEPT',payload:{questId:'x'}};
const badObserve:StoryAction={kind:'PROCEDURAL_STORY_OBSERVE',payload:{storyId:'x',reward:2}};
const badOutcome:Outcome={kind:'harvest',choice:'fiction',activeTick:0,stock:0,yieldPerCycle:10};
const badStatus:StoryRecord['status']='rewarded';
