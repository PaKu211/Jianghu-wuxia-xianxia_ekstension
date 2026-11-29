// @ts-check
import { sha256, safeId } from './crypto.js';

/** SHA-256 counter-based game dice; standard JH-RNG-v1.
 * @param {{seed:string,branchId:string,commandId:string,drawIndex?:number,sides?:number}} options */
export async function roll({ seed, branchId, commandId, drawIndex = 0, sides = 20 }) {
  if (typeof seed !== 'string' || !/^[a-f0-9]{32}$/.test(seed)) throw new Error('INVALID_SEED');
  safeId(branchId); safeId(commandId);
  if (!Number.isSafeInteger(drawIndex) || drawIndex < 0) throw new Error('INVALID_DRAW_INDEX');
  if (!Number.isSafeInteger(sides) || sides < 2 || sides > 1000) throw new Error('INVALID_SIDES');
  const bound = Math.floor(4294967296 / sides) * sides;
  for (let attempt = 0; attempt < 100; attempt++) {
    const digestHex = await sha256(`jianghu-rng-v1|${seed}|${branchId}|${commandId}|${drawIndex}|${attempt}`);
    const u32 = Number.parseInt(digestHex.slice(0, 8), 16);
    if (u32 < bound) return { sides, drawIndex, attempt, digestHex, u32, face: 1 + (u32 % sides) };
  }
  throw new Error('RNG_REJECTION_LIMIT');
}
