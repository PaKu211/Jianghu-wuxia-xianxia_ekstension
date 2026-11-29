import type {AlphaAction,Receipt,Speech,Truce} from '../../src/world/alpha-plea.js';
const invalidPlan:AlphaAction={kind:'ALPHA_PLAN',payload:{plan:'alliance'}};
const forged:AlphaAction={kind:'ALPHA_HEAR',payload:{speaker:'alpha'}};
const badSpeech:Speech={revision:4,tick:4,fromTick:2,speaker:'narrator',npc:null};
const truce:Truce={revision:2,tick:2,fromTick:0,stance:'respectful',draw:1,response:'obedient'};
const receipt:Receipt={revision:4,tick:4,fromTick:3,eventId:'nq_bt_alpha',objectives:[],sourceRevision:1,truceRevision:2,communicationRevisions:[],plan:'heal',alphaResponse:'automatic-alliance',hpAtCommit:1};
