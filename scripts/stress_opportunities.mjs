import assert from 'node:assert/strict';
import {initialState} from '../src/core/rulesets.js';
import {apply,replay,assertState} from '../src/core/kernel.js';
import {canonical,hashObject} from '../src/core/crypto.js';
import {worldOpportunitiesView,OPPORTUNITY_CAP} from '../src/world/dynamic-opportunities.js';
import {worldDirectorHints} from '../src/world/world-director.js';
async function run(){let s=await initialState({campaignId:'opportunity-stress'});const genesis=s,events=[];let roots=0,completed=0,children=0,projections=0;
 async function go(kind,payload={}){const out=await apply(s,{kind,payload,commandId:`stress_${s.revision}`,campaignId:s.campaignId,branchId:s.branchId,actorId:'pc_001',origin:'manual-ui',expectedRevision:s.revision});assert.ok(out.ok,kind+': '+out.code);s=out.nextState;events.push(...out.events);assertState(s);assert.ok((s.worldOpportunities?.records.length??0)<=OPPORTUNITY_CAP);}
 await go('WORLD_OPPORTUNITIES_ENABLE');
 for(let i=0;i<200;i++){
  await go('WAIT',{ticks:32});let a=worldOpportunitiesView(s).active;if(!a)continue;roots++;
  const snap=canonical(s);for(const focus of ['all','story','social','economy','explore']){assert.deepEqual(worldDirectorHints(s,{focus}),worldDirectorHints(s,{focus}));projections+=2;}assert.equal(canonical(s),snap);
  if(i%4===0){await go('WAIT',{ticks:96});continue;}
  if(i%4===1){await go('WORLD_OPPORTUNITY_DISMISS',{opportunityId:a.id});continue;}
  for(let depth=0;depth<2&&a;depth++){
   if(!a.available){await go('WORLD_OPPORTUNITY_DISMISS',{opportunityId:a.id});break;}
   await go('WORLD_OPPORTUNITY_ACCEPT',{opportunityId:a.id});await go(a.kind==='meet'?'MEET_NPC':'MOVE_AREA',a.kind==='meet'?{name:a.target}:{toArea:a.target});completed++;a=worldOpportunitiesView(s).active;if(a)children++;
  }
  if(a)await go('WORLD_OPPORTUNITY_DISMISS',{opportunityId:a.id});
 }
 assert.deepEqual(await replay(genesis,events),s);assert.deepEqual(s.wallets,genesis.wallets);assert.deepEqual(s.inventories,genesis.inventories);
 return {commits:events.length,ticks:s.logicalTick,roots,children,completed,projections,retained:s.worldOpportunities.records.length,head:await hashObject(s)};
}
const a=await run(),b=await run();assert.deepEqual(a,b);console.log(JSON.stringify({pass:true,runs:2,...a,identical:true,fullReplay:true,noExtraAssets:true},null,2));
