#!/usr/bin/env python3
"""Only public starter quests with exact public NPC/location source; no hidden story text."""
import json, pathlib, sys
root=pathlib.Path(__file__).resolve().parents[1]
w=json.loads((root/'worldpack/New World.json').read_text())
# Read generated public index JSON literals, not private quest bodies.
def literal(path, symbol):
 s=(root/path).read_text(); start=s.index('=',s.index(symbol))+1; s=s[start:].strip(); return json.JSONDecoder().raw_decode(s.removeprefix('Object.freeze(').lstrip())[0]
public=literal('src/source-systems/data/public-quest-index.js','PUBLIC_START_QUESTS')
npcs=literal('src/world/living-index.js','AUTHORED_PRESENCE')['npcs']
rows={k:[q['questSource'],q['questLocation']] for k,q in w['quests'].items() if k in public and any(n[0]==q.get('questSource') and n[2]==q.get('questLocation') and n[3] for n in npcs)}
text='// Generated public exact-match quest leads; no objective or hidden text.\nexport const LIFE_QUEST_LEADS = Object.freeze(Object.fromEntries(Object.entries('+json.dumps(rows,ensure_ascii=False,sort_keys=True,separators=(',',':'))+').map(([k,v])=>[k,Object.freeze(v)])));\n'
p=root/'src/world/life-quest-index.js'
if '--check' in sys.argv:
 assert p.read_text()==text,'life quest index drift'
else:p.write_text(text)
print('public exact quest leads:',len(rows))
