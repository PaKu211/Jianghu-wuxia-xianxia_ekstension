/** Only for Jianghu-owned DOM. Retain nodes when their semantic content is unchanged. */
/** @typedef {{label:string,value:string}} OptionRow */
/** @param {HTMLSelectElement} select @param {readonly OptionRow[]} rows @returns {boolean} */
export function syncOptions(select,rows){
  if(select.options.length===rows.length&&rows.every((row,i)=>select.options[i].text===row.label&&select.options[i].value===row.value))return false;
  const previous=select.value;
  select.replaceChildren(...rows.map(row=>new Option(row.label,row.value)));
  if(rows.some(row=>row.value===previous))select.value=previous;
  return true;
}
/** @type {WeakMap<HTMLElement,string>} */
const lastKey=new WeakMap();
/** Render an owned region only when all inputs affecting its DOM change.
 * A failed render never advances the cache. The caller owns its event delegation.
 * @param {HTMLElement} node @param {string} key @param {()=>void} build @returns {boolean} */
export function renderOwned(node,key,build){
  if(lastKey.get(node)===key)return false;
  build();lastKey.set(node,key);return true;
}
/** @param {HTMLElement} node @param {string} markup */
export function syncMarkup(node,markup){return renderOwned(node,markup,()=>{node.innerHTML=markup;});}
