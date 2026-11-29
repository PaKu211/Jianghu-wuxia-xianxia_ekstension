#!/usr/bin/env python3
"""Reproducible public-only faction economy authority from the user's world JSON.
Does not contain hiddenInfo, balances, prices, faction wars or inferred alliances.
"""
import argparse
import hashlib
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / 'worldpack/New World.json'
OUT = ROOT / 'src/world/faction-index.js'


def generate():
    obj = json.loads(SRC.read_text(encoding='utf-8'))
    factions = sorted([[name, data['factionType']] for name, data in obj['factions'].items()
                       if data.get('initialKnown') is True])
    payload = {'factions': factions, 'currencyName': obj['itemSettings']['currencyName']}
    canon = json.dumps(payload, ensure_ascii=False, sort_keys=True, separators=(',', ':'))
    digest = hashlib.sha256(canon.encode('utf-8')).hexdigest()
    return ('// Generated from worldpack/New World.json. Public faction names/types + currency only.\n'
            f'export const FACTION_INDEX_SHA256={json.dumps(digest)};\n'
            f'export const FACTION_AUTHORITY={json.dumps(payload, ensure_ascii=False, separators=(",", ":"))};\n'), len(factions), digest


def main():
    p = argparse.ArgumentParser()
    p.add_argument('--check', action='store_true')
    args = p.parse_args()
    text, count, digest = generate()
    if args.check:
        if not OUT.exists() or OUT.read_text(encoding='utf-8') != text:
            raise SystemExit('FACTION_INDEX_OUTDATED')
    else:
        OUT.write_text(text, encoding='utf-8')
    print(f'FACTION_INDEX_OK count={count} sha256={digest}')


if __name__ == '__main__':
    main()
