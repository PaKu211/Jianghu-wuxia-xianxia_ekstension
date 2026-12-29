import {preview} from '../core/kernel.js';
import {getRuleset} from '../core/rulesets.js';
import {npcCombatCandidates} from '../world/npc-combat.js';
import {trainingSparOptions} from '../world/training-spar.js';

/** @typedef {{kind:string,payload:Record<string,string|number>,label:string}} FightChoice */
/** Only offer actions the existing kernel can actually perform.
 * @param {import('../core/kernel.js').KernelState} state */
export function fightChoices(state){
  /** @type {FightChoice[]} */
  const rows=[];
  const pc=state.actors.pc_001,active=state.npcCombat?.active;
  if(!pc.alive)return rows;
  /** @param {string} kind @param {FightChoice['payload']} payload @param {string} label */
  const offer=(kind,payload,label)=>{
    if(preview(state,{campaignId:state.campaignId,branchId:state.branchId,expectedRevision:state.revision,
      commandId:'fight_preview',kind,payload,actorId:'pc_001',origin:'manual-ui'}).ok)rows.push({kind,payload,label});
  };
  if(!active){
    for(const spar of trainingSparOptions(state))if(spar.ready)offer('SPAR_TRAINING',{opponent:spar.opponent},'Controlled spar · '+spar.opponent);
    for(const rival of npcCombatCandidates(state))offer('NPC_COMBAT_BEGIN',{npcId:rival.id,stakes:'duel'},'Challenge · '+rival.name+' · '+rival.realmId);
  }
  const rules=getRuleset(state.rulesetId);
  for(const [targetId,enemy] of Object.entries(state.actors)){
    if(targetId==='pc_001'||!enemy.alive||enemy.locationId!==pc.locationId||enemy.areaId!==pc.areaId||(active&&targetId!==active.npcId))continue;
    const name=enemy.displayName+' · '+enemy.hp+'/'+enemy.maxHp+' HP';
    if(active)offer('NPC_COMBAT_STRIKE',{targetId},'Physical strike · 0 Qi · '+name);
    for(const [techniqueId,skill] of Object.entries(rules.techniques)){
      if(!Object.hasOwn(pc.masteryByTechnique,techniqueId))continue;
      offer('ATTACK',{targetId,techniqueId},techniqueId.replaceAll('_',' ')+' · '+skill.qiCost+' Qi · '+name);
    }
    if(state.sourceCombat)offer('COMBAT_EQUIPPED_ATTACK',{targetId},'Equipped weapon · '+name);
  }
  if(active){
    offer('NPC_COMBAT_YIELD',{},'Accept surrender');
    offer('NPC_COMBAT_RETREAT',{},'Retreat');
  }
  return rows;
}
