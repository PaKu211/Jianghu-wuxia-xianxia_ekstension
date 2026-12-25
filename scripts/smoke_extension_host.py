#!/usr/bin/env python3
"""SillyTavern-shaped frontend integration smoke on a local same-origin HTTP host.
This does not certify a real SillyTavern or TauriTavern installation."""
import contextlib
import http.server
import pathlib
import socketserver
import threading
import sys
from playwright.sync_api import sync_playwright
from browser_executable import launch_chromium

ROOT=pathlib.Path(__file__).resolve().parents[1]
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*args): pass

with contextlib.ExitStack() as stack:
    handler=lambda *args,**kwargs:Quiet(*args,directory=str(ROOT),**kwargs)
    server=socketserver.TCPServer(('127.0.0.1',0),handler)
    stack.callback(server.server_close)
    thread=threading.Thread(target=server.serve_forever,daemon=True);thread.start();stack.callback(server.shutdown)
    url=f'http://127.0.0.1:{server.server_address[1]}/tests/browser-smoke.html'
    with sync_playwright() as playwright:
        browser=launch_chromium(playwright.chromium, headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
        try:
            for width,height in [(390,844),(1280,800)]:
                page=browser.new_page(viewport={'width':width,'height':height})
                errors=[];page.on('pageerror',lambda exc:errors.append(str(exc)))
                page.goto(url,wait_until='domcontentloaded')
                page.wait_for_function("document.body.dataset.smoke === 'passed' || document.body.dataset.smoke === 'failed'",timeout=20000)
                assert page.locator('body').get_attribute('data-smoke')=='passed',page.locator('#smoke-results').inner_text()
                assert not errors,f'Browser JS failures: {errors}'
                assert page.locator('#jh-atlas-suggestions option').count()==346
                print(f'PASS EXT-HOST-{width}: {page.locator("#smoke-results").inner_text()}')
                page.close()
        finally:
            browser.close()
    print('EXTENSION FRONTEND SMOKE PASS (mock host, Chromium)')
