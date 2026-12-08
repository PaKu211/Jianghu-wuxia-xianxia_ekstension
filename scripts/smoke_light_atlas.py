"""Verify no artwork resources are requested by default; artwork remains opt-in."""
import json
from pathlib import Path
from playwright.sync_api import sync_playwright
from browser_executable import launch_chromium
from atlas_smoke_fixture import build_fixture
root=Path(__file__).resolve().parents[1]
assets=json.loads((root/'worldpack/image-assets.json').read_text())
html=build_fixture().replace('<script>window.__GEO__=', '<script>window.__ASSETS__='+json.dumps(assets,ensure_ascii=False).replace('</','<\\/')+';window.__GEO__=',1)
with sync_playwright() as p:
    browser=launch_chromium(p.chromium, headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
    for width in (390,1280):
        page=browser.new_page(viewport={'width':width,'height':844});requests=[];errors=[]
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.route('https://thesealedheavens.pages.dev/**',lambda route:(requests.append(route.request.url),route.abort()))
        page.set_content(html,wait_until='domcontentloaded');page.wait_for_function("document.body.dataset.ready==='yes'")
        assert not errors,errors
        assert page.locator('.jh-atlas-region').count()==16
        check=page.locator('.jh-atlas-art-toggle input');assert not check.is_checked()
        assert page.locator('.jh-map image,.jh-map img').count()==0
        assert not requests,requests
        check.check();page.wait_for_function("document.querySelectorAll('.jh-atlas-authored-art').length>0")
        images=page.locator('.jh-atlas-authored-art').count()
        check.uncheck();assert page.locator('.jh-map image,.jh-map img').count()==0
        assert page.locator('.jh-atlas-region').count()==16
        print(f'PASS {width}px: zero default artwork nodes/requests; {images} opt-in region tiles; map retained after disabling',flush=True)
        page.close()
    browser.close()
