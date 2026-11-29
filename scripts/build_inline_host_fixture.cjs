/** Build a networkless Chromium integration fixture from the actual extension ESM files.
 * Test-only CJS conversion via TypeScript (not distributed as runtime code).
 */
const fs=require('node:fs'),path=require('node:path');
const root=process.env.JH_FIXTURE_ROOT?path.resolve(process.env.JH_FIXTURE_ROOT):path.resolve(__dirname,'..');
const {execFileSync}=require('node:child_process');
const globalModules=execFileSync('npm',['root','-g'],{encoding:'utf8'}).trim();
const ts=require(require.resolve('typescript',{paths:[globalModules,root]}));
const out=[];
function files(dir){return fs.readdirSync(dir,{withFileTypes:true}).flatMap(d=>d.isDirectory()?files(path.join(dir,d.name)):[path.join(dir,d.name)]);}
for(const file of files(path.join(root,'src'))){
 if(!file.endsWith('.js'))continue;
 const rel=path.relative(root,file).replaceAll(path.sep,'/');
 // Browser ES module import.meta.url is replaced with a same-origin URL for
 // this self-contained test; runtime ESM files are NOT modified.
 const src=fs.readFileSync(file,'utf8').replaceAll('import.meta.url',JSON.stringify('https://jianghu.fixture/'+rel))+(process.env.JH_TEST_RENDER==='1'&&rel==='src/index.js'?'\nexport {render as __renderForTest};':'');
 const compiled=ts.transpileModule(src,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,allowJs:true}}).outputText;
 out.push(JSON.stringify('/'+rel)+':function(require,module,exports){\n'+compiled+'\n}');
}
const data={};
for(const name of ['geography.json','image-assets.json','context-index.json'])data['/worldpack/'+name]=JSON.parse(fs.readFileSync(path.join(root,'worldpack',name),'utf8'));
const text=`(function(){\nconst __files={${out.join(',\n')}};\nconst __json=${JSON.stringify(data)};\nconst __cache=new Map();\nfunction load(from,p){\n let dir=from.slice(0,from.lastIndexOf('/')+1);const parts=(p.startsWith('/')?p:dir+p).split('/'),stack=[];\n for(const seg of parts){if(!seg||seg==='.')continue;if(seg==='..')stack.pop();else stack.push(seg);}\n let full='/'+stack.join('/');if(!full.endsWith('.js'))full+='.js';\n if(__cache.has(full))return __cache.get(full).exports;\n const fn=__files[full];if(!fn)throw Error('TEST_MODULE_NOT_FOUND '+full);\n const mod={exports:{}};__cache.set(full,mod);fn(req=>load(full,req),mod,mod.exports);return mod.exports;\n}\nconst __disk=new Map(),__slots=new Map(),__events=new Map();
const __ctx=window.__JH_ST_CONTEXT;
Object.assign(__ctx,{characterId:0,characters:[{name:'Fixture',avatar:'fixture.png'}],getRequestHeaders:()=>({'Content-Type':'application/json'}),
 eventTypes:Object.fromEntries(['CHAT_CHANGED','MESSAGE_SWIPED','MESSAGE_EDITED','MESSAGE_DELETED','MESSAGE_RECEIVED','GENERATION_STARTED','GENERATION_ENDED','GENERATION_STOPPED'].map(x=>[x,x])),
 eventSource:{on(t,fn){if(!__events.has(t))__events.set(t,new Set());__events.get(t).add(fn);},removeListener(t,fn){__events.get(t)?.delete(fn);}},
 async saveMetadata(){__disk.set(__ctx.chatId,JSON.parse(JSON.stringify(__ctx.chatMetadata)));},
 setExtensionPrompt(key,value,position,depth,scan,role,filter){__slots.set(key,{value,position,depth,scan,role,filter});}});
window.__JH_HOST_EMIT=(t)=>{for(const fn of __events.get(t)||[])fn();};
window.__JH_HOST_SLOT=()=>__slots.get('jianghu.engine.v1.narrator');
window.__JH_HOST_OUT=async (chat)=>{const slot=window.__JH_HOST_SLOT();return slot?.value&&(!slot.filter||await slot.filter())?[{role:'system',content:slot.value},...chat]:[...chat];};
window.fetch=async function(url,opts){const pathname=new URL(String(url),'https://jianghu.fixture/').pathname;
 if(pathname==='/api/chats/get'){const id=JSON.parse(opts.body).file_name;return {ok:true,json:async()=>[{chat_metadata:__disk.get(id)||{}}]};}\n return Object.hasOwn(__json,pathname)?{ok:true,json:async()=>__json[pathname]}:{ok:false,status:404,json:async()=>null};};\nwindow.SillyTavern={getContext:()=>({...window.__JH_ST_CONTEXT})};\nwindow.__JH_ENTRY=load('/src/index.js','/src/index.js');
window.__JH_MODULES=()=>[...__cache.keys()];
window.__JH_REGISTRY_PENDING=()=>Object.entries(Object.getOwnPropertyDescriptors(load('/src/index.js','/src/source-systems/data/public-registry.js').REGISTRY)).filter(([,d])=>typeof d.get==='function').map(([k])=>k);\nwindow.__JH_HOST_LISTENER_COUNT=()=>[...__events.values()].reduce((n,set)=>n+set.size,0);\n})();`;
process.stdout.write(text);
