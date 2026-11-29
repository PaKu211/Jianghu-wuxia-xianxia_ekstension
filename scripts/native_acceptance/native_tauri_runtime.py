"""Starts the pinned, unmodified TauriTavern AppImage in an isolated native session."""
import os,pathlib,secrets,subprocess,time,urllib.request,json,signal,re
from webkit_inspector import Inspector
HOST=pathlib.Path(os.environ['JH_NATIVE_HOSTS']).resolve();BASE=HOST.parent
class NativeTauri:
 def __init__(self,out):self.out=pathlib.Path(out);self.out.mkdir(parents=True,exist_ok=True);self.processes=[];self.logs=[];self.ins=None;self.restart_count=0
 def __enter__(self):
  self.env=os.environ.copy();display=200+secrets.randbelow(600);self.env.update(DISPLAY=f'127.0.0.1:{display}',TAURITAVERN_RUNTIME_MODE='portable',WEBKIT_INSPECTOR_HTTP_SERVER='127.0.0.1:9223',WEBKIT_DISABLE_DMABUF_RENDERER='1',XDG_DATA_HOME=str(HOST/'tt-native-profile/data'),XDG_CONFIG_HOME=str(HOST/'tt-native-profile/config'),XDG_CACHE_HOME=str(HOST/'tt-native-profile/cache'))
  auth=self.out/'xauthority';self.env['XAUTHORITY']=str(auth);subprocess.run(['xauth','-f',str(auth),'add',self.env['DISPLAY'],'MIT-MAGIC-COOKIE-1',secrets.token_hex(16)],check=True,stderr=subprocess.DEVNULL)
  self.start([str(HOST/'deps/usr/bin/Xvfb'),f':{display}','-screen','0','1280x960x24','-nolisten','unix','-nolisten','local','-listen','tcp','-auth',str(auth)],'xvfb.log')
  time.sleep(.5)
  dbuslog=(self.out/'dbus.log').open('w');self.logs.append(dbuslog);self.bus=subprocess.Popen(['dbus-daemon','--nofork','--print-address=1','--config-file='+str(pathlib.Path(__file__).with_name('tt-session-bus.conf'))],stdout=subprocess.PIPE,stderr=dbuslog,text=True,env=self.env);self.processes.append(self.bus);self.env['DBUS_SESSION_BUS_ADDRESS']=self.bus.stdout.readline().strip();assert self.env['DBUS_SESSION_BUS_ADDRESS'].startswith('tcp:')
  self.app=self.start([str(HOST/'squashfs-root/AppRun')],'native.log',group=True)
  self.connect()
  return self
 def connect(self):
  for _ in range(180):
   if self.app.poll() is not None:raise RuntimeError('Native app exited '+str(self.app.returncode))
   try:
    with urllib.request.urlopen('http://127.0.0.1:9223/',timeout=1) as r:html=r.read().decode()
    match=re.search(r"/socket/\d+/\d+/WebPage",html)
    if match:self.ins=Inspector('ws://127.0.0.1:9223'+match.group());return self.ins
   except Exception:pass
   time.sleep(.25)
  raise TimeoutError('Native inspector target not ready')
 def restart(self):
  self.ins.close();self.ins=None
  os.killpg(self.app.pid,signal.SIGTERM);self.app.wait(timeout=10)
  self.restart_count+=1
  self.app=self.start([str(HOST/'squashfs-root/AppRun')],f'native-restart-{self.restart_count}.log',group=True)
  return self.connect()
 def resize(self,width,height=900):
  env=self.env.copy();env['LD_LIBRARY_PATH']=str(HOST/'deps/usr/lib/x86_64-linux-gnu')
  cmd=[str(HOST/'deps/usr/bin/xdotool')]
  ids=subprocess.check_output(cmd+['search','--onlyvisible','--name','TauriTavern'],env=env,text=True,timeout=5).splitlines()
  if not ids:raise RuntimeError('No visible native Tauri window')
  subprocess.run(cmd+['windowsize',ids[-1],str(width),str(height)],env=env,check=True,timeout=5)
  subprocess.run(cmd+['windowmove',ids[-1],'0','0'],env=env,check=True,timeout=5)
  time.sleep(.4)
  return self.ins.eval('({width:innerWidth,height:innerHeight})')
 def xdo(self,*args,capture=False):
  env=self.env.copy();env['LD_LIBRARY_PATH']=str(HOST/'deps/usr/lib/x86_64-linux-gnu')
  cmd=[str(HOST/'deps/usr/bin/xdotool'),*map(str,args)]
  if capture:return subprocess.check_output(cmd,env=env,text=True,timeout=5).strip()
  subprocess.run(cmd,env=env,check=True,timeout=5)
 def focus_dialog(self,word):
  end=time.monotonic()+10
  while time.monotonic()<end:
   ids=self.xdo('search','--onlyvisible','--name','.',capture=True).splitlines()
   for ident in ids:
    if word.lower() in self.xdo('getwindowname',ident,capture=True).lower():
     self.xdo('windowfocus',ident);return ident
   time.sleep(.1)
  raise TimeoutError('Native '+word+' dialog not found')
 def save_dialog(self,destination):
  self.focus_dialog('Save File');self.xdo('key','ctrl+a');self.xdo('type','--clearmodifiers','--delay','1',str(destination));self.xdo('key','Return')
  end=time.monotonic()+10
  while time.monotonic()<end:
   if pathlib.Path(destination).exists():return
   time.sleep(.1)
  raise TimeoutError('Native save did not produce destination')
 def start(self,args,filename,group=False):
  log=(self.out/filename).open('w');self.logs.append(log);p=subprocess.Popen(args,stdout=log,stderr=subprocess.STDOUT,env=self.env,start_new_session=group);self.processes.append(p);return p
 def screenshot(self,name):subprocess.run(['import','-window','root',str(self.out/name)],env=self.env,check=True)
 def __exit__(self,*args):
  if self.ins:
   try:self.ins.close()
   except Exception:pass
  for p in reversed(self.processes):
   if p.poll() is None:
    try:
     if p==getattr(self,'app',None):os.killpg(p.pid,signal.SIGTERM)
     else:p.terminate()
     p.wait(timeout=5)
    except Exception:p.kill()
  for log in self.logs:log.close()
