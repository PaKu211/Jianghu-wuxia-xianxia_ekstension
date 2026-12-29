/** A stop rule for the manual training loop. Rates, costs and time remain
 * entirely in the kernel. Never spend a breakthrough item here.
 * @param {import('../core/kernel.js').KernelState} state @param {number} target */
export function retreatStop(state,target){
  const pc=state.actors.pc_001;
  if(!Number.isInteger(target)||target<1||target>100)return 'Choose a target from 1 to 100%.';
  if(!pc.alive||state.npcCombat?.active)return 'Resolve combat or injury first.';
  if(state.rpgProgression?.seclusion)return 'Finish the current seclusion first.';
  if(pc.cultivationProgress>=target)return pc.cultivationProgress>=100?'Ready to review breakthrough requirements.':'Target reached.';
  return '';
}
