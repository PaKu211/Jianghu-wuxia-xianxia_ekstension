import type {FirstWaveAction,BeastPassage,Witness,Terminal} from '../../src/world/first-wave.js';
const badChoice:FirstWaveAction={kind:'FIRST_WAVE_DEFEND',payload:{choice:'kill'}};
const badAction:FirstWaveAction={kind:'FIRST_WAVE_REPORT',payload:{complete:true}};
const badBeast:BeastPassage={id:'a',from:'Outpost Clearing',to:'Eastern Approach',disposition:'hunting',woundedBefore:true,woundedAfter:true,leader:false,tacticalAttack:false};
const badWitness:Witness={revision:2,tick:2,eventId:'nq_bt_den',objectives:['hold_the_palisades','carry_out_proof'],sourceRevision:1,sourceTick:1,leaderRevision:1,woundedRevision:1,exitRevision:1,hpAtReport:1};
const badTerminal:Terminal={revision:2,tick:2,phase:'failed',reason:'magic',integrity:12,evacuated:6};
