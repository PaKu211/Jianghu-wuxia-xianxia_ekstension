#!/usr/bin/env python3
"""Reproducibly package current release public extension and owner-only source; fail closed."""
import hashlib, json, pathlib, stat, sys, zipfile, re
ROOT=pathlib.Path(__file__).resolve().parents[1]
DEST=(pathlib.Path(sys.argv[1]) if len(sys.argv)>1 else ROOT.parent).resolve()
def release_version():
  manifest=json.loads((ROOT/'manifest.json').read_text())['version']
  package=json.loads((ROOT/'package.json').read_text())['version']
  runtime=re.search(r"export const RELEASE_VERSION='([^']+)';",(ROOT/'src/version.js').read_text())
  if not isinstance(manifest,str) or not re.fullmatch(r'[0-9]+\.[0-9]+\.[0-9]+(?:-[A-Za-z0-9.]+)?',manifest) or manifest!=package or not runtime or runtime.group(1)!=manifest:raise ValueError('RELEASE_VERSION_MISMATCH')
  return manifest
VERSION=release_version()
INSTALL_NOTES=[p.name for p in ROOT.glob('INSTALL_*.txt') if VERSION in p.read_text().splitlines()[0]]
if len(INSTALL_NOTES)!=1:raise ValueError('RELEASE_INSTALL_NOTE_MISMATCH')
if DEST==ROOT or ROOT in DEST.parents:raise ValueError('RELEASE_OUTPUT_INSIDE_SOURCE')
EXT_NAME=f'JIANGHU_ENGINE_MAIN_EXTENSION_{VERSION}.zip'
SOURCE_NAME=f'JIANGHU_ENGINE_MAIN_SOURCE_{VERSION}.zip'
LORE_NAME=f'JIANGHU_ENGINE_PUBLIC_LOREBOOKS_{VERSION}.zip'
PUBLIC_FILES={'manifest.json',INSTALL_NOTES[0],'src/ui/style.css',
 *{'worldpack/'+f for f in ['catalog.json','codex-region-urls.json','context-index.json','geography-audit.json','geography.json','image-assets.json']}}
PUBLIC_FILES.update(p.relative_to(ROOT).as_posix() for p in (ROOT/'src').rglob('*.js'))
LORE_FILES={p.relative_to(ROOT).as_posix() for p in (ROOT/'lorebooks').glob('*PUBLIC*.json')}
EXCLUDES={'.codegraph','__pycache__','.git','.DS_Store','node_modules','.pytest_cache'}
STAMP=(2026,11,24,0,0,0)
def hash_bytes(data):return hashlib.sha256(data).hexdigest()
def select(files):
  out={}
  for rel in sorted(files):
    p=ROOT/rel
    if not p.exists() or not p.is_file() or p.is_symlink() or any(v in EXCLUDES for v in p.parts):raise ValueError(f'BAD_PACK_PATH: {rel}')
    if p.stat().st_size>15_000_000:raise ValueError(f'FILE_TOO_LARGE: {rel}')
    out['jianghu-engine/'+rel]=p.read_bytes()
  return out
def zip_out(name,files):
  dest=DEST/name
  with zipfile.ZipFile(dest,'w',compression=zipfile.ZIP_DEFLATED,compresslevel=9,allowZip64=False) as out:
    for rel,data in sorted(files.items()):
      info=zipfile.ZipInfo(rel,STAMP);info.compress_type=zipfile.ZIP_DEFLATED
      info.external_attr=(stat.S_IFREG|0o644)<<16
      out.writestr(info,data,compress_type=zipfile.ZIP_DEFLATED,compresslevel=9)
  with zipfile.ZipFile(dest,'r') as archive:
    if archive.testzip() is not None:raise RuntimeError('ZIP_BAD_CRC')
    if set(archive.namelist())!=set(files):raise RuntimeError('ZIP_FILE_LIST_MISMATCH')
    for n,data in files.items():
      if archive.read(n)!=data:raise RuntimeError('ZIP_CONTENT_MISMATCH')
  return {'filename':name,'entries':len(files),'bytes':dest.stat().st_size,'sha256':hash_bytes(dest.read_bytes())}
def main():
  DEST.mkdir(parents=True,exist_ok=True)
  public=select(PUBLIC_FILES)
  assert len(LORE_FILES)==2,LORE_FILES
  if any('New World.json' in n or 'PRIVATE' in n.upper() or n.startswith('jianghu-engine/tests/') for n in public):raise RuntimeError('LEAKED_PUBLIC_FILE')
  for name,data in public.items():
    if name.endswith('.json') and b'"hiddenInfo"' in data:raise RuntimeError('HIDDEN_INFO_JSON_IN_PUBLIC_ZIP: '+name)
  all_files={p.relative_to(ROOT).as_posix() for p in ROOT.rglob('*') if p.is_file() and not p.is_symlink() and not any(part in EXCLUDES for part in p.relative_to(ROOT).parts) and p.suffix not in {'.pyc','.zip'}}
  source=select(all_files)
  rawworld=source['jianghu-engine/worldpack/New World.json']
  if hash_bytes(rawworld)!='c5990bafbc0f76fedc5594219d5c7dbe612f011f4d07cecb6d9e16b45b6e0072':raise RuntimeError('WRONG_WORLD_SOURCE')
  results=[zip_out(EXT_NAME,public),zip_out(SOURCE_NAME,source),zip_out(LORE_NAME,select(LORE_FILES))]
  (DEST/f'JIANGHU_{VERSION}_SHA256SUMS.txt').write_text(''.join(r['sha256']+'  '+r['filename']+'\n' for r in results))
  (DEST/f'JIANGHU_{VERSION}_RELEASE_MANIFEST.json').write_text(json.dumps({'version':VERSION,'world_sha256':hash_bytes(rawworld),'extension_private_source_absent':True,'artifacts':results},indent=2)+'\n')
  print(json.dumps(results,indent=2))
if __name__=='__main__':main()
