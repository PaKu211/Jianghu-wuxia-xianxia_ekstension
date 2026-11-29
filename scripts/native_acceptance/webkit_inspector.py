"""Small client for the official WebKit remote inspector Target protocol."""
import json,time,sys,pathlib
sys.path.insert(0,str(pathlib.Path(__file__).resolve().parents[1]/'python-tools'))
import websocket
class Inspector:
 def __init__(self,url):
  self.ws=websocket.create_connection(url,timeout=15);self.seq=0;self.events=[]
  while True:
   event=json.loads(self.ws.recv())
   if event.get('method')=='Target.targetCreated':self.target=event['params']['targetInfo']['targetId'];break
  self.call('Runtime.enable',{});self.call('Console.enable',{})
 def call(self,method,params):
  self.seq+=1;ident=self.seq
  command={'id':ident,'method':method,'params':params};self.ws.send(json.dumps({'id':ident,'method':'Target.sendMessageToTarget','params':{'targetId':self.target,'message':json.dumps(command)}}))
  while True:
   event=json.loads(self.ws.recv())
   if event.get('method')=='Target.dispatchMessageFromTarget':
    msg=json.loads(event['params']['message'])
    if msg.get('id')==ident:
     if msg.get('error'):raise RuntimeError(json.dumps(msg['error']))
     return msg['result']
    self.events.append(msg)
   elif event.get('error'):raise RuntimeError(json.dumps(event['error']))
 def eval(self,expression):
  result=self.call('Runtime.evaluate',{'expression':expression,'returnByValue':True})
  if result.get('wasThrown'):raise RuntimeError(str(result['result']))
  return result.get('result',{}).get('value')
 def async_eval(self,expression,timeout=45):
  self.eval('globalThis.__JH_NATIVE_RESULT={pending:true};Promise.resolve().then(()=>('+expression+')).then(value=>{globalThis.__JH_NATIVE_RESULT={value}},error=>{globalThis.__JH_NATIVE_RESULT={error:String(error),stack:error?.stack}});void 0')
  end=time.monotonic()+timeout
  while time.monotonic()<end:
   result=self.eval('globalThis.__JH_NATIVE_RESULT')
   if not result.get('pending'):
    if result.get('error'):raise RuntimeError(result['error']+'\n'+(result.get('stack') or ''))
    return result.get('value')
   time.sleep(.1)
  raise TimeoutError(expression[:120])
 def wait(self,expression,timeout=45):
  end=time.monotonic()+timeout
  while time.monotonic()<end:
   if self.eval(expression):return
   time.sleep(.1)
  raise TimeoutError(expression)
 def click(self,selector):
  return self.eval('(()=>{const e=document.querySelector('+json.dumps(selector)+');if(!e||e.disabled)throw Error("Unavailable control");e.scrollIntoView({block:"center"});e.click();return true;})()')
 def fill(self,selector,value):
  return self.eval('(()=>{const e=document.querySelector('+json.dumps(selector)+');if(!e||e.disabled)throw Error("Unavailable input");e.value='+json.dumps(value)+';e.dispatchEvent(new Event("input",{bubbles:true}));e.dispatchEvent(new Event("change",{bubbles:true}));return true;})()')
 def close(self):self.ws.close()
