import {type NpcPeerAgreement,type NpcPeerAgreements} from '../../src/world/npc-combat-contracts.js';
import {type Attendance,type SourceCheck,type Inquiry} from '../../src/world/authored-event-runtime.js';
import {type CausalEvidence} from '../../src/world/procedural-story.js';
const status:NpcPeerAgreement['status']='compelled';
const tick:NpcPeerAgreements['enabledTick']='now';
const presence:Attendance={eventId:'x',name:'npc',revision:3,tick:'rumor'};
const check:SourceCheck={eventId:'x',revision:3,tick:4};
const inquiry:Inquiry={eventId:'x',name:'npc',attendanceRevision:3,revision:4,tick:5,area:42};
const evidence:CausalEvidence={kind:'news',eventId:'x',sourceRevision:3,source:'confirmed-truth',parentId:null,parentClosedRevision:null};
