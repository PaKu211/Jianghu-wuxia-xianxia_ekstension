"""Atlas navigation should stay legible and never move the player."""
from playwright.sync_api import sync_playwright
from browser_executable import launch_chromium
from scripts.atlas_smoke_fixture import build_fixture

html = build_fixture().replace("window.map=mountWorldMap", "window.pc={locationId:'Spice Quarter',areaId:'Noodle Row'};window.map=mountWorldMap").replace(
    "pc_001:{locationId:'Amber Brew Village',areaId:'Market Square'}","pc_001:pc")
with sync_playwright() as pw:
    browser=launch_chromium(pw.chromium,headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
    for width in (390,1280):
        page=browser.new_page(viewport={'width':width,'height':900})
        errors=[]
        page.on('pageerror',lambda error: errors.append(str(error)))
        page.set_content(html,wait_until='domcontentloaded')
        page.set_default_timeout(3500)
        page.locator('.jh-atlas-location-player').wait_for()
        home=page.locator('.jh-atlas-home')
        assert home.count()==1, 'Missing player locator'
        assert 'Spice Quarter' in home.inner_text() and 'Noodle Row' in home.inner_text()
        page.locator('[data-realm="Earth Realm"]').click()
        page.locator('[data-filter="wilds"]').click()
        search=page.locator('.jh-atlas-search')
        search.fill('Jade River')
        home.click()
        assert search.input_value()==''
        assert page.locator('.jh-atlas-location-player.jh-atlas-location-active').count()==1
        assert page.locator('[data-filter="all"]').get_attribute('aria-pressed')=='true'
        search.fill('Jade River Crossing')
        search.press('Enter')
        assert 'Jade River Crossing' in page.locator('.jh-atlas-destination').inner_text()
        assert page.evaluate('pc.locationId')=='Spice Quarter'
        assert page.locator('.jh-map').evaluate('e=>e.scrollWidth<=e.clientWidth+1')
        page.evaluate("pc.locationId='Bleed River';window.map.refresh()")
        assert not home.is_visible()
        assert not errors,errors
        page.close()
        print('Atlas player UI passed',width)
    browser.close()
