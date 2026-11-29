import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync,writeFileSync,cpSync,rmSync,mkdirSync,readdirSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import {RELEASE_VERSION} from '../src/version.js';
const root=dirname(dirname(fileURLToPath(import.meta.url)));
const installNotes=readdirSync(root).filter(name=>/^INSTALL_.*\.txt$/.test(name)&&readFileSync(join(root,name),'utf8').split(/\r?\n/)[0].includes(RELEASE_VERSION));
assert.equal(installNotes.length,1,'Exactly one installation note must identify the current release');
const installNote=installNotes[0];
const run=(script,out,cwd=root)=>spawnSync('python3',[join(cwd,'scripts',script),out],{cwd,encoding:'utf8',timeout:60000});
const temporary=()=>mkdtempSync(join(tmpdir(),'jh-g10-'));
test('G10-01 current and legacy packagers produce identical privacy-filtered archives',()=>{
 const dir=temporary();try{
  const a=join(dir,'a'),b=join(dir,'b');
  const x=run('package_main_release.py',a),y=run('package_release.py',b);
  assert.equal(x.status,0,x.stderr);assert.equal(y.status,0,y.stderr);
  const files=JSON.parse(x.stdout);assert.deepEqual(files,JSON.parse(y.stdout));assert.equal(files.length,3);
  for(const f of files){assert.ok(f.filename.includes(RELEASE_VERSION));assert.deepEqual(readFileSync(join(a,f.filename)),readFileSync(join(b,f.filename)));}
  const z=spawnSync('python3',['-c',`import zipfile,sys,json\nfrom pathlib import Path\np=Path(sys.argv[1]);v=sys.argv[2];note='jianghu-engine/'+sys.argv[3]\nfor kind in ['MAIN_EXTENSION','MAIN_SOURCE','PUBLIC_LOREBOOKS']:\n z=zipfile.ZipFile(p/f'JIANGHU_ENGINE_{kind}_{v}.zip');n=z.namelist();assert z.testzip() is None\n if kind=='MAIN_SOURCE': assert any('GM PRIVATE' in s for s in n) and any(s.endswith('New World.json') for s in n)\n else: assert not any('PRIVATE' in s.upper() or s.endswith('New World.json') for s in n)\n if kind=='MAIN_EXTENSION': assert json.loads(z.read('jianghu-engine/manifest.json'))['version']==v and note in n and v in z.read(note).decode().splitlines()[0]\n if kind=='PUBLIC_LOREBOOKS': assert len(n)==2`,a,RELEASE_VERSION,installNote],{encoding:'utf8'});assert.equal(z.status,0,z.stderr);
 }finally{rmSync(dir,{recursive:true,force:true});}
});
test('G10-02 fail closed on version drift and output within source',()=>{
 const dir=temporary();try{
  for(const n of ['scripts/package_main_release.py','manifest.json','package.json','src/version.js',installNote]){mkdirSync(dirname(join(dir,n)),{recursive:true});cpSync(join(root,n),join(dir,n));}
  const p=join(dir,'package.json'),original=readFileSync(p,'utf8');const meta=JSON.parse(original);meta.version='0.0.0';writeFileSync(p,JSON.stringify(meta));
  let r=run('package_main_release.py',dir+'-out',dir);assert.notEqual(r.status,0);assert.match(r.stderr,/RELEASE_VERSION_MISMATCH/);
  writeFileSync(p,original);r=run('package_main_release.py',join(dir,'out'),dir);assert.notEqual(r.status,0);assert.match(r.stderr,/RELEASE_OUTPUT_INSIDE_SOURCE/);
 }finally{rmSync(dir,{recursive:true,force:true});}
});
