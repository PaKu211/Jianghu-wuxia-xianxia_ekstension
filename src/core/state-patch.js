// @ts-check
import {canonical,clone} from './crypto.js';
/** @typedef {import('./event-contracts.js').StatePatch} StatePatch */
/** @param {unknown} v @returns {v is Record<string,unknown>} */
function objectRecord(v){return v!==null&&typeof v==='object'&&!Array.isArray(v);}
/** Preserve historical ordering and whole-ledger replacement boundaries.
 * @param {unknown} before @param {unknown} after @param {string[]} [path] @returns {StatePatch[]} */
export function changes(before,after,path=[]){
  // Validate the entire JSON domain once, including unchanged branches.
  if(canonical(before)===canonical(after))return [];
  return diffValidated(before,after,path);
}
/** @param {unknown} before @param {unknown} after @param {string[]} path @returns {StatePatch[]} */
function diffValidated(before,after,path){
  if(before===after)return [];
  if(path.length===1&&['sourceSystems','worldLife','npcRelationships'].includes(path[0]))
    return canonical(before)===canonical(after)?[]:[{path,op:'set',value:clone(after)}];
  if(objectRecord(before)&&objectRecord(after)){
    const paths=[...new Set([...Object.keys(before),...Object.keys(after)])].sort();
    return paths.flatMap((key)=>{
      const p=[...path,key];
      if(!Object.hasOwn(after,key))return [{path:p,op:'remove'}];
      if(!Object.hasOwn(before,key))return [{path:p,op:'set',value:clone(after[key])}];
      return diffValidated(before[key],after[key],p);
    });
  }
  // Historical array semantics: replace as a whole, never index-wise.
  if((Array.isArray(before)||Array.isArray(after))&&canonical(before)===canonical(after))return [];
  return [{path,op:'set',value:clone(after)}];
}
/** Apply to a clone. Runtime paths may address nested arrays as in legacy replay;
 * the kernel still validates the resulting complete state and semantic replay.
 * A patch can change value types; the return is intentionally unknown until validated.
 * @param {unknown} state @param {StatePatch[]} patch @param {ReadonlySet<string>} ownedPaths @returns {unknown} */
export function applyPatch(state,patch,ownedPaths){
  const out=clone(state);
  for(const p of patch){
    if(!p||!Array.isArray(p.path)||p.path.length<1||p.path.length>8||!ownedPaths.has(p.path[0])||p.path.some(s=>typeof s!=='string'||s==='__proto__'||s==='prototype'||s==='constructor'||s.length>80))throw new Error('INVALID_PATCH');
    /** @type {unknown} */ let parent=out;
    for(const name of p.path.slice(0,-1)){
      if(!parent||typeof parent!=='object'||!Object.hasOwn(parent,name))throw new Error('INVALID_PATCH');
      parent=(/** @type {Record<string,unknown>} */(parent))[name];
    }
    const last=p.path[p.path.length-1];
    if(!parent||typeof parent!=='object')throw new Error('INVALID_PATCH');
    const record=/** @type {Record<string,unknown>} */(parent);
    if(p.op==='set')record[last]=clone(p.value);
    else if(p.op==='remove'&&Object.hasOwn(record,last))delete record[last];
    else throw new Error('INVALID_PATCH');
  }
  return out;
}
