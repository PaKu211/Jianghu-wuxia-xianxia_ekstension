#!/usr/bin/env python3
"""Lightpanda CDP DOM smoke for the Jianghu Engine atlas.

No screenshot assertions: Lightpanda deliberately has no graphical renderer.
The same hermetic (no external tiles or HTTP requests) atlas fixture is also
used by smoke_atlas_browser.py (Chromium visual test).

Usage:
  python3 scripts/smoke_atlas_lightpanda.py --optional
  python3 scripts/smoke_atlas_lightpanda.py --binary ~/.local/bin/lightpanda
  LIGHTPANDA_CDP_URL=ws://127.0.0.1:9222 python3 scripts/smoke_atlas_lightpanda.py
  python3 scripts/smoke_atlas_lightpanda.py --engine chromium  # same DOM assertions
"""
import argparse
import json
import os
import pathlib
import shutil
import socket
import subprocess
import sys
import time
from urllib.error import URLError
from urllib.request import urlopen

from playwright.sync_api import sync_playwright
from browser_executable import launch_chromium
from atlas_smoke_fixture import build_fixture

ROOT = pathlib.Path(__file__).resolve().parents[1]


def free_port():
    with socket.socket() as s:
        s.bind(('127.0.0.1', 0))
        return s.getsockname()[1]


def start_lightpanda(binary):
    port = free_port()
    proc = subprocess.Popen([binary, 'serve', '--host', '127.0.0.1', '--port', str(port)],
                            stdout=subprocess.DEVNULL, stderr=subprocess.PIPE)
    for _ in range(35):
        if proc.poll() is not None:
            err = (proc.stderr.read() or b'').decode('utf-8', errors='replace')
            raise RuntimeError(f'Lightpanda serve exited {proc.returncode}: {err[:1200]}')
        try:
            with urlopen(f'http://127.0.0.1:{port}/json/version', timeout=0.4) as response:
                if response.status == 200:
                    return proc, f'http://127.0.0.1:{port}'
        except (URLError, TimeoutError, OSError):
            time.sleep(0.15)
    proc.terminate()
    raise RuntimeError(f'Lightpanda CDP did not become ready on 127.0.0.1:{port}')


def browser_smoke(page):
    failures = []
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.set_content(build_fixture(), wait_until='domcontentloaded', timeout=25000)
    # Poll using JS evaluate instead of Playwright selector-click: Lightpanda's
    # DOM and event model can be tested without assuming browser layout metrics.
    for _ in range(100):
        state = page.evaluate('document.body.dataset.ready || ""')
        if state in ('yes', 'fail'):
            break
        time.sleep(0.06)

    def evaluate(js):
        return page.evaluate(js)

    def check(name, ok):
        print(('PASS ' if ok else 'FAIL ') + name)
        if not ok:
            failures.append(name)

    check('Atlas initializes', state == 'yes' and not errors)
    if state != 'yes':
        return {'status': 'FAIL', 'failures': failures, 'errors': errors}
    check('Three realms', evaluate('document.querySelectorAll(".jh-atlas-tab").length') == 3)
    check('16 Mortal regions', evaluate('document.querySelectorAll(".jh-atlas-region").length') == 16)
    check('16 directory cards', evaluate('document.querySelectorAll(".jh-atlas-directory-card").length') == 16)
    check('Dense Central Plains clustered', evaluate('document.querySelectorAll(".jh-atlas-cluster").length >= 1'))
    # Snapshot terrain and directory element identity; filter/zoom must not
    # reconstruct hundreds of immutable SVG nodes and region cards.
    check('Terrain and directory preserved across filtering', evaluate('''() => {
       const oldTerrain=document.querySelector('.jh-atlas-terrain').firstChild;
       const oldCard=document.querySelector('.jh-atlas-directory-card');
       const b=document.querySelector('[data-filter="wilds"]'); b.click();
       const allWild=[...document.querySelectorAll('.jh-atlas-location')].every(x=>x.classList.contains('jh-atlas-pin-wilderness'));
       document.querySelector('[data-filter="all"]').click();
       return allWild && oldTerrain===document.querySelector('.jh-atlas-terrain').firstChild
         && oldCard===document.querySelector('.jh-atlas-directory-card');
    }'''))
    check('Search highlights public location', evaluate('''() => {
       const search=document.querySelector('.jh-atlas-search');
       search.value='Amber Brew Village';search.dispatchEvent(new Event('input',{bubbles:true}));
       const pins=[...document.querySelectorAll('.jh-atlas-location')];
       const matched=pins.length===1 && pins[0].getAttribute('aria-label').includes('Amber Brew Village');
       search.value='';search.dispatchEvent(new Event('input',{bubbles:true}));
       return matched;
    }'''))
    check('Zoom and fit', evaluate('''() => {
      document.querySelector('button[aria-label="Zoom in"]').click();
      const increased=document.querySelector('.jh-atlas-zoom-text').textContent!=='100%';
      document.querySelector('button[aria-label="Fit entire realm"]').click();
      return increased && document.querySelector('.jh-atlas-zoom-text').textContent==='100%';
    }'''))
    check('Region selection opens areas', evaluate('''() => {
      const r=document.querySelector('.jh-atlas-region');
      r.dispatchEvent(new Event('click',{bubbles:true}));
      return document.querySelectorAll('.jh-atlas-location-list button').length > 0;
    }'''))
    check('Earth layer has 16 regions', evaluate('''() => {
      document.querySelector('.jh-atlas-tab-earth').click();
      return document.querySelectorAll('.jh-atlas-region').length===16 && document.querySelector('.jh-atlas-title').textContent.includes('Earth Realm');
    }'''))
    check('Heaven layer has 16 regions', evaluate('''() => {
      document.querySelector('.jh-atlas-tab-heaven').click();
      return document.querySelectorAll('.jh-atlas-region').length===16 && document.querySelector('.jh-atlas-title').textContent.includes('Heaven Realm');
    }'''))
    check('Realm switching refreshes terrain', evaluate('''() => {
      const before=document.querySelector('.jh-atlas-terrain').firstChild;
      document.querySelector('.jh-atlas-tab-mortal').click();
      return before!==document.querySelector('.jh-atlas-terrain').firstChild;
    }'''))
    check('Repeated repaint stable', evaluate('''() => {
      const first=document.querySelector('.jh-atlas-terrain').firstChild;
      const count=document.querySelectorAll('.jh-atlas-terrain *').length;
      for(let i=0;i<20;i++){
        document.querySelector('button[aria-label="Zoom in"]').click();
        document.querySelector('button[aria-label="Fit entire realm"]').click();
      }
      return first===document.querySelector('.jh-atlas-terrain').firstChild && count===document.querySelectorAll('.jh-atlas-terrain *').length;
    }'''))
    check('No unhandled JavaScript exceptions', not errors)
    return {'status': 'PASS' if not failures else 'FAIL', 'failures': failures, 'errors': errors, 'checks': 12}


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--engine', choices=['lightpanda', 'chromium'], default='lightpanda')
    parser.add_argument('--binary', default=os.environ.get('LIGHTPANDA_BINARY'))
    parser.add_argument('--cdp-url', default=os.environ.get('LIGHTPANDA_CDP_URL'))
    parser.add_argument('--optional', action='store_true', help='SKIP (exit 0) if no Lightpanda binary/CDP available')
    parser.add_argument('--result', default=str(ROOT/'docs'/'ATLAS_CDP_SMOKE_RESULT.json'))
    args=parser.parse_args()
    proc=None
    try:
        with sync_playwright() as playwright:
            if args.engine=='chromium':
                browser=launch_chromium(playwright.chromium, headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
            else:
                endpoint=args.cdp_url
                if not endpoint:
                    binary=args.binary or shutil.which('lightpanda')
                    if not binary:
                        msg='Lightpanda binary not found; install from https://lightpanda.io/docs/open-source/installation/ or set LIGHTPANDA_CDP_URL.'
                        result={'engine':'lightpanda','status':'NOT_EXECUTED','reason':msg}
                        print('SKIP '+msg)
                        pathlib.Path(args.result).write_text(json.dumps(result,indent=2)+'\n')
                        return 0 if args.optional else 2
                    proc,endpoint=start_lightpanda(binary)
                browser=playwright.chromium.connect_over_cdp(endpoint,timeout=20000)
            try:
                context=browser.contexts[0] if browser.contexts else browser.new_context()
                page=context.new_page()
                result=browser_smoke(page)
            finally:
                browser.close()
        result['engine']=args.engine
        pathlib.Path(args.result).write_text(json.dumps(result,indent=2)+'\n')
        print(f"ATLAS CDP {args.engine.upper()} {result['status']}")
        return 0 if result['status']=='PASS' else 1
    except Exception as err:
        result={'engine':args.engine,'status':'FAIL','reason':repr(err)}
        pathlib.Path(args.result).write_text(json.dumps(result,indent=2)+'\n')
        print('FAIL '+str(err))
        return 1
    finally:
        if proc is not None:
            proc.terminate()
            try:proc.wait(timeout=3)
            except subprocess.TimeoutExpired:proc.kill()

if __name__=='__main__':
    sys.exit(main())
