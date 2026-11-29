#!/usr/bin/env python3
"""Compile user-provided AI Dungeon/Voyage world into player-safe and GM-private SillyTavern worldbooks.
No source changes and no AI-generated canonical facts.
"""
import argparse,hashlib,json,re,pathlib
ROOT=pathlib.Path(__file__).resolve().parents[1]
source=ROOT/'worldpack'/'New World.json'
out=ROOT/'lorebooks'
pack=json.loads(source.read_text(encoding='utf-8'))


def lore_entry(i,name,category,content,secret=False):
    aliases = [name]
    if category=='worldLore':
        aliases.append(name.replace('-',' '))
    keys=[x for x in dict.fromkeys(aliases) if len(x.strip())>=4]
    if not keys:keys=[name]
    return {
        'uid':i,'key':keys,'keysecondary':[],'comment':f'{category}: {name}' + (' [GM PRIVATE — do not enable in shared prompt]' if secret else ''),
        'content':content,'constant':False,'selective':False,'selectiveLogic':0,
        'order':100,'position':0,'disable':False,'excludeRecursion':False,
        'preventRecursion':False,'delayUntilRecursion':False,'probability':100,
        'useProbability':True,'depth':4,'scanDepth':None,'group':'','groupOverride':False,
        'groupWeight':100,'sticky':0,'cooldown':0,'delay':0
    }

def format_record(category,name,record):
    if not isinstance(record,dict):return str(record)
    if category=='worldLore':return str(record.get('text',''))
    if category in ('regions','locations','factions','npcs'):
        allowed=['basicInfo']
        if category=='regions':allowed+=['realm']
        if category=='locations':allowed+=['region']
        if category=='npcs':allowed+=['faction']
        values=[str(record.get(k,'')) for k in allowed if record.get(k)]
        return '\n\n'.join(values)
    if category=='itemTypes':return str(record.get('description',''))
    if category=='abilities':return str(record.get('description',''))
    return ''

def book(categories,private=False):
    entries={}
    for cat in categories:
        for name,record in pack.get(cat,{}).items():
            # Initially undiscovered people/places stay out of the public World Info export.
            if not private and cat in ('npcs','locations','regions') and isinstance(record,dict) and record.get('initialKnown') is False:continue
            if private:
                content=str(record.get('hiddenInfo','')).strip() if isinstance(record,dict) else ''
            else:
                content=format_record(cat,name,record).strip()
            if not content:continue
            entries[str(len(entries))]=lore_entry(len(entries),str(name),cat,content,private)
    return {'entries':entries}

# Public lore does not contain the hiddenInfo field of any NPC, faction or region.
books={
    'Jianghu - World & Characters (PUBLIC).json':book(['worldLore','regions','locations','factions','npcs']),
    'Jianghu - Items & Abilities (PUBLIC).json':book(['itemTypes','abilities']),
    'Jianghu - Secrets (GM PRIVATE).json':book(['regions','locations','factions','npcs'],True)
}
# The small lookup catalog is intentionally sanitized.
cat={category:[{'id':name,'title':str(rec.get('name',name)),'text':format_record(category,name,rec)[:2500]}
               for name,rec in pack[category].items() if isinstance(rec,dict)]
     for category in ('worldLore','regions','locations','factions','npcs','abilities','itemTypes')}
manifest={
    'name':'The Sealed Heavens / New World','format':'jianghu-worldpack-v1',
    'sourceSha256':hashlib.sha256(source.read_bytes()).hexdigest(),
    'sourceKeys':len(pack),'sourceCounts':{k:len(v) for k,v in pack.items() if isinstance(v,(dict,list))},
    'books':{name:len(book['entries']) for name,book in books.items()},
    'privacy':'PUBLIC excludes hiddenInfo; GM PRIVATE intentionally contains hiddenInfo and must not be attached indiscriminately'
}
contents={**{out/name:json.dumps(book,ensure_ascii=False,separators=(',',':'))+'\n' for name,book in books.items()},ROOT/'worldpack'/'catalog.json':json.dumps(cat,ensure_ascii=False,separators=(',',':'))+'\n',ROOT/'worldpack'/'manifest.json':json.dumps(manifest,ensure_ascii=False,indent=2)+'\n'}
parser=argparse.ArgumentParser();parser.add_argument('--check',action='store_true');args=parser.parse_args()
for path,data in contents.items():
    if args.check:
        assert path.exists() and path.read_text(encoding='utf8')==data,f'Output drift: {path}'
    else:path.write_text(data,encoding='utf8')
assert all('hiddenInfo' not in entry['content'] for b in (books['Jianghu - World & Characters (PUBLIC).json'],books['Jianghu - Items & Abilities (PUBLIC).json']) for entry in b['entries'].values()),'Unwanted raw field name in public text'
print(json.dumps(manifest,ensure_ascii=False,indent=2))
