import assert from 'node:assert/strict';
import {skillProgress} from '../src/source-systems/training.js';
import {roll} from '../src/core/rng.js';
export const fire='Flame Palm Strike',ice='Ice Blade - Frozen Star Slash',targetId='npc_001';
export function command(s,kind,payload={},commandId=`fixture_${s.revision}`,actorId='pc_001'){return {commandId,campaignId:s.campaignId,branchId:s.branchId,actorId,origin:'manual-ui',expectedRevision:s.revision,kind,payload};}
export async function setup(repo,campaignId){let s=(await repo.create({campaignId})).state;async function go(k,p={}){const r=await repo.dispatch(command(s,k,p));assert.ok(r.ok,r.code);s=r.nextState;}
 await go('SOURCE_ATTACH',{storyStart:'The Heavens Take Notice',traits:[],skills:['Fist Technique','Sword Art','Qi Circulation']});await go('SOURCE_ASSIGN_ATTRIBUTES',{attributes:{body:13,agility:13,endurance:13,spirit:13,comprehension:13,presence:11}});await go('SOURCE_ENABLE_PROGRESSION');
 for(const [name,level] of [['Fist Technique',8],['Sword Art',10]]){let sessions=0;while(skillProgress(sessions).level<level){await go('SOURCE_TRAIN_EXTENDED',{name});sessions++;}}
 for(const name of [fire,ice])await go('SOURCE_LEARN_ABILITY',{name});await go('COMBAT_POWER_ENABLE');return s;
}
export async function hitId(s,face=20){for(let i=0;i<2000;i++){const id=`hit_${s.revision}_${i}`;if((await roll({seed:s.seed,branchId:s.branchId,commandId:id})).face===face)return id;}throw Error('NO_ROLL');}
