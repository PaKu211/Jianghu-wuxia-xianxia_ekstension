import type {CleansingAction,Receipt,Consent,Terminal} from '../../src/world/cleansing.js';
const switchPlan:CleansingAction={kind:'CLEANSING_HEAL',payload:{plan:'destroy'}};
const fakeConsent:CleansingAction={kind:'CLEANSING_CONSENT',payload:{npc:'Hall Master Jang',accepted:true}};
const badConsent:Consent={revision:3,tick:4,fromTick:2,npc:'Hall Master Jang',draw:2,accepted:'yes'};
const badTerminal:Terminal={revision:4,tick:4,phase:'allied',reason:'resolved',meridianBefore:80,corruptionInjury:0};
const badReceipt:Receipt={revision:4,tick:4,eventId:'nq_bt_alpha',objectives:[],sourceRevision:1,alphaRevision:2,plan:'heal',reachRevision:3,pulseRevisions:[],consentRevision:null,hpAtResolution:1,localRoots:[],localPressure:0};
