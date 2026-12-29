/** Recognize a single narrated player action. Only review may resolve it.
 * @param {unknown} value
 * @returns {{kind:string,payload:Record<string,string|number>,label:string}|null} */
export function quickIntent(value){
  if(typeof value!=='string'||value.length>600||/[\n\r\u2028\u2029]/.test(value))return null;
  let s=value.trim();
  if(s.startsWith('*')&&s.endsWith('*'))s=s.slice(1,-1).trim();
  s=s.replace(/[.!]+$/,'').trim();
  if(/^(?:(?:aku|saya) )?(?:(?:duduk bersila (?:dan|lalu)|mulai) )?(?:bermeditasi|meditasi|berkultivasi|kultivasi)$/i.test(s)||
    /^(?:i )?(?:sit down and )?(?:meditate|cultivate)$/i.test(s))return {kind:'MEDITATE',payload:{},label:'Meditate'};
  const wait=s.match(/^(?:(?:aku|saya) (?:menunggu|tunggu)|menunggu|tunggu|(?:i )?wait) ([1-9]\d?) *(?:giliran|ticks?)?$/i);
  if(wait)return {kind:'WAIT',payload:{ticks:Number(wait[1])},label:'Wait · '+wait[1]};
  if(/^(?:(?:aku|saya) (?:mencoba|coba) (?:breakthrough|menembus ranah)|i attempt (?:a )?breakthrough)$/i.test(s))
    return {kind:'BREAKTHROUGH',payload:{},label:'Attempt breakthrough'};
  return null;
}

/** Show the kernel's projection, never estimate a gain from the action label.
 * @param {import('../core/event-contracts.js').StatePatch[]} patches
 * @param {{logicalTick:number,actors:Record<string,{qi?:number,hp?:number,cultivationProgress?:number}>}} state */
export function turnPreview(patches,state){
  const pc=state.actors.pc_001;
  const fields=new Map([
    ['logicalTick',{label:'Time',before:state.logicalTick}],
    ['actors.pc_001.qi',{label:'Qi',before:pc.qi}],
    ['actors.pc_001.hp',{label:'HP',before:pc.hp}],
    ['actors.pc_001.cultivationProgress',{label:'Cultivation',before:pc.cultivationProgress}]
  ]);
  const lines=[];
  for(const patch of patches){
    const field=fields.get(patch.path.join('.'));
    if(!field||patch.op!=='set'||typeof patch.value!=='number'||typeof field.before!=='number'||patch.value===field.before)continue;
    const unit=field.label==='Cultivation'?'%':'';
    lines.push(field.label+' '+field.before+unit+' → '+patch.value+unit);
  }
  return lines.join(' · ');
}
