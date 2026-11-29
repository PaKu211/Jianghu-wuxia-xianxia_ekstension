import {defaultNarratorPreferences,defaultContextBudget,selectedContextBudget,assembleNarratorPrompt} from '../../src/ui/narrator-controller.js';
import type {NarratorPreferences} from '../../src/ui/narrator-controller.js';
const prefs=defaultNarratorPreferences();
prefs.lore=true;
defaultContextBudget('invalid');
const bad: NarratorPreferences={...prefs,budget:'180'};
assembleNarratorPrompt({state:null,query:'',preferences:prefs,isCurrent:()=>true,loadIndex:async()=>null});
