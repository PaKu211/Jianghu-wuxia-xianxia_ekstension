"""Mock Chromium: skip redundant atlas DOM work, defer asset metadata, coalesce open."""
import json
from pathlib import Path
from playwright.sync_api import sync_playwright
from browser_executable import launch_chromium
from atlas_smoke_fixture import build_fixture
root=Path(__file__).resolve().parents[1]
html=build_fixture().replace('<script>window.__GEO__=', '<script>window.__geoCalls=0;window.__assetCalls=0;window.__player={locationId:"Amber Brew Village",areaId:"Market Square"};window.__ASSETS__='+json.dumps(json.loads((root/'worldpack/image-assets.json').read_text())).replace('</','<\\/')+';window.__GEO__=',1)
html=html.replace('return Promise.resolve(window.__GEO__);','window.__geoCalls++;return new Promise(resolve=>setTimeout(()=>resolve(window.__GEO__),30));')
html=html.replace('return Promise.resolve(window.__ASSETS__||{regions:{},locations:{}});','window.__assetCalls++;return new Promise(resolve=>setTimeout(()=>resolve(window.__ASSETS__),80));')
html=html.replace("pc_001:{locationId:'Amber Brew Village',areaId:'Market Square'}",'pc_001:window.__player')
html=html.replace('window.map.open().then(', 'Promise.all([window.map.open(),window.map.open(),window.map.open()]).then(')
with sync_playwright() as p:
    browser=launch_chromium(p.chromium, headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
    for width in (390,1280):
        page=browser.new_page(viewport={'width':width,'height':844});errors=[]
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.route('https://thesealedheavens.pages.dev/**',lambda route:route.abort())
        page.set_content(html,wait_until='domcontentloaded');page.wait_for_function("document.body.dataset.ready==='yes'")
        assert page.evaluate('window.__geoCalls')==1
        assert page.evaluate('window.__assetCalls')==0
        assert page.locator('#jh-atlas-suggestions option').count()==346
        result=page.evaluate('''()=>{const root=document.querySelector('.jh-atlas-region');const detail=document.querySelector('.jh-map-details h4');for(let i=0;i<100;i++)window.map.refresh();return root===document.querySelector('.jh-atlas-region')&&detail===document.querySelector('.jh-map-details h4');}''')
        assert result
        assert page.evaluate('''()=>{const root=document.querySelector('.jh-atlas-region');window.__player.areaId='Spring Path';window.map.refresh();return root!==document.querySelector('.jh-atlas-region')&&document.querySelector('.jh-current-position')?.textContent.includes('Spring Path');}''')
        check=page.locator('.jh-atlas-art-toggle input');check.check();check.uncheck();page.wait_for_timeout(150)
        assert page.locator('.jh-atlas-authored-art').count()==0
        check.check();page.wait_for_function("document.querySelectorAll('.jh-atlas-authored-art').length===16")
        check.uncheck();assert page.locator('.jh-atlas-authored-art').count()==0
        assert not errors,errors
        print(f'PASS {width}px: 3 concurrent opens -> 1 load; 100 unchanged refreshes retain nodes; movement repaints; artwork lazy/race-safe',flush=True)
        page.close()
    browser.close()
