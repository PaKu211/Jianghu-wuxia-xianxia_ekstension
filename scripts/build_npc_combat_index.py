#!/usr/bin/env python3
"""Derive only public NPC combat facts. No hiddenInfo, aliases or prose exported."""
import hashlib, json, pathlib, re, sys
root=pathlib.Path(__file__).resolve().parents[1]
raw=(root/'worldpack/New World.json').read_bytes()
assert hashlib.sha256(raw).hexdigest()=='c5990bafbc0f76fedc5594219d5c7dbe612f011f4d07cecb6d9e16b45b6e0072'
world=json.loads(raw)
presence=json.loads(re.search(r'export const AUTHORED_PRESENCE=(.*);', (root/'src/world/living-index.js').read_text()).group(1))
realms=['Uncultivated','Qi Condensation','Foundation Establishment','Core Formation','Nascent Soul','Spirit Severing','Dao Seeking','Earth Immortal','Celestial Foundation','Saint Transformation','Heaven Immortal','Ascendant','True Immortal']
rows={}
for i,(name,*_) in enumerate(presence['npcs']):
    npc=world['npcs'][name]
    label=re.search(r'(?m)^\**Cultivation:\**\s*(.*)',npc['basicInfo']).group(1)
    realm=next((r for r in realms if r in label),None)
    if label.startswith('Half-Step Saint'):realm='Celestial Foundation'
    assert realm and 1<=npc['level']<=200,(name,label)
    rows[f'encnpc_a_{i:03}']=[name,realm,npc['level'],npc['tier'],npc.get('healthMultiplier',1),label.startswith('Half-Step Saint')]
text='// Generated public mechanical projection; source SHA pinned by generator. No hidden text.\n/** @type {Record<string,[string,string,number,string,number,boolean]>} */\nexport const PUBLIC_NPC_COMBAT='+json.dumps(rows,ensure_ascii=False,separators=(',',':'))+';\n'
p=root/'src/world/npc-combat-index.js'
if '--check' in sys.argv: assert p.read_text()==text, 'NPC combat index drift'
else:p.write_text(text)
print(f'{len(rows)} public NPCs')
