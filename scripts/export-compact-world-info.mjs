// Offline Voyage → SillyTavern World Info projection. No third-party dependencies.
// node scripts/export-compact-world-info.mjs New-World.json Sealed-Heaven.json
// Intentionally excludes hiddenInfo, undiscovered records, story starts, scripted
// effects and instructions. Use as reference context, never as campaign state.
import {readFileSync,writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';

const topics = {
  'the-thirteen-stages':['cultivation stages','cultivation realms','tahap kultivasi','tingkat kultivasi','Qi Condensation','Foundation Establishment','Core Formation','Nascent Soul','Spirit Severing','Dao Seeking','Earth Immortal','Celestial Foundation','Saint Transformation','Heaven Immortal','True Immortal'],
  'breakthrough-mechanics':['breakthrough','menembus ranah','terobosan kultivasi'],
  'bottlenecks-and-half-steps':['bottleneck','half-step','hambatan kultivasi'],
  'sect-initiation-rituals':['sect initiation','join the sect','inisiasi sekte','bergabung dengan sekte'],
  'sect-daily-life-routine':['morning bell','sect routine','rutinitas sekte','lonceng pagi'],
  'tea-culture':['tea ceremony','jasmine tea','green tea','oolong','upacara teh','teh melati','teh hijau'],
  'spirit-stone-economy':['Spirit Stones','Spirit Stone','batu roh','batu spiritual'],
  'mortal-iron-body':['Mortal Iron Body','tubuh besi fana'],
  'what-mortals-know':['what mortals know','mortal folklore','cerita rakyat'],
  'duel-of-honor-system':['duel of honor','duel kehormatan'],
  'spirit-beast-bonding':['beast bonding','spirit beast bond','ikatan binatang roh'],
  'culinary-dao-depth':['Culinary Dao','Spirit Chef','Dao Kuliner'],
  'sect-daily-life-hierarchy':['outer disciple','inner disciple','murid luar','murid dalam'],
  'body-tempering-path':['body tempering','penempaan tubuh'],
  'heart-demon-system':['heart demon','iblis hati'],
  'heavenly-tribulation-mechanics':['heavenly tribulation','kesengsaraan langit'],
  'blood-oaths-and-binding':['blood oath','sumpah darah'],
  'jianghu-social-customs':['Jianghu etiquette','adat Jianghu'],
};
const clean=s=>typeof s==='string'?s.replace(/\r/g,'').replace(/^(?:---\s*|#+ +[^\n]*\n\s*)+/,'').replaceAll('{{','｛｛').trim():'';
function excerpt(raw, max){
  const text=clean(raw);
  if(text.length<=max) return text;
  const head=text.slice(0,max);
  const boundary=[...head.matchAll(/[.!?](?=\s)|\n(?=\n)/g)].at(-1);
  return boundary?.index>max/3 ? head.slice(0,boundary.index+1).trim() : head.slice(0,head.lastIndexOf(' ')>0?head.lastIndexOf(' '):max)+'…';
}
export function buildWorldInfo(world) {
  const entries={}; let next=0;
  function add(category,name,keys,body,order){
    if(!body || !name) return;
    const key=[...new Set(keys.map(clean).filter(k=>k.length>2 && !k.startsWith('/')))];
    if(!key.length) return;
    const uid=next++;
    entries[uid]={uid,key,keysecondary:[],comment:category+' · '+name,content:'['+category+' | '+name+'] '+body,
      constant:false,vectorized:false,selective:true,selectiveLogic:0,addMemo:false,order,position:0,
      disable:false,ignoreBudget:false,excludeRecursion:true,preventRecursion:true,delayUntilRecursion:0,
      probability:100,useProbability:true,depth:4,group:'',groupOverride:false,groupWeight:100,
      scanDepth:3,caseSensitive:false,matchWholeWords:true,useGroupScoring:null,automationId:'',
      role:0,sticky:null,cooldown:null,delay:null,triggers:[]};
  }
  for(const [section,category,order] of [['realms','Realm',65],['regions','Region',75],['locations','Location',110],['factions','Faction',95],['npcs','NPC',120]]){
    const records=world?.[section];
    if(!records || typeof records!=='object'||Array.isArray(records)) throw new Error('Expected Voyage records: '+section);
    for(const [id,row] of Object.entries(records)){
      if(row.initialKnown===false || !clean(row.basicInfo)) continue;
      const name=clean(row.name)||clean(id);
      const tags=[row.realm,row.region,row.type,row.faction].map(clean).filter(Boolean);
      if(section==='npcs' && Array.isArray(row.personality)) tags.push(...row.personality.map(clean).filter(Boolean).slice(0,4));
      const areas=section==='locations'?Object.keys(row.areas??{}).map(clean).filter(Boolean).slice(0,6):[];
      const text=[tags.length?tags.join(', ')+'.':'',excerpt(row.basicInfo,560),areas.length?'Areas: '+areas.join(', ')+'.':''].filter(Boolean).join(' ');
      add(category,name,[name],text,order);
    }
  }
  for(const [slug,keys] of Object.entries(topics)){
    const name=slug.replaceAll('-',' ');
    add('Lore',name,[name,...keys],excerpt(world.worldLore?.[slug]?.text,slug==='the-thirteen-stages'?850:640),90);
  }
  if(!next) throw new Error('No visible entries found');
  return {entries};
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href){
  const [, ,input,output]=process.argv;
  if(!input||!output) throw new Error('Usage: node scripts/export-compact-world-info.mjs input.json NEW-output.json');
  const book=buildWorldInfo(JSON.parse(readFileSync(input,'utf8').replace(/^\uFEFF/,'')));
  writeFileSync(output,JSON.stringify(book,null,2)+'\n',{flag:'wx',mode:0o600});
  console.log(Object.keys(book.entries).length+' World Info entries');
}
