#!/usr/bin/env python3
"""Public quest names and condition *types* only; never publish private story predicates or event IDs."""
import json,pathlib,sys,collections
root=pathlib.Path(__file__).resolve().parents[1]
w=json.loads((root/'worldpack/New World.json').read_text())
public=json.JSONDecoder().raw_decode((root/'src/source-systems/data/public-quest-index.js').read_text().split('export const PUBLIC_START_QUESTS=',1)[1])[0]
rows={k:w['quests'][k]['completionCondition']['type'] for k in sorted(public)}
assert set(rows.values())=={'story','narrative-event-completed'}
for k,v in rows.items():
 if v=='narrative-event-completed':assert w['quests'][k]['completionCondition']['eventId'] in w['narrativeEvents']
text='// Generated public starter quest condition TYPES only; no hidden predicates or event IDs.\nexport const PUBLIC_QUEST_CONDITION_TYPES=Object.freeze('+json.dumps(rows,ensure_ascii=False,separators=(',',':'))+');\n'
p=root/'src/world/quest-condition-index.js'
if '--check' in sys.argv:
 assert p.read_text()==text,'QUEST_CONDITION_INDEX_DRIFT'
else:p.write_text(text)
print(f'PASS {len(rows)} public starter quest types: {dict(collections.Counter(rows.values()))}')
