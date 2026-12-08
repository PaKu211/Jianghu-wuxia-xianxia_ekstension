#!/usr/bin/env python3
"""Actual atlas JS/graph in Chromium fixture, no native certification."""
from playwright.sync_api import sync_playwright
from browser_executable import launch_chromium
from atlas_smoke_fixture import build_fixture
html=build_fixture()
with sync_playwright() as p:
 browser=launch_chromium(p.chromium, headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
 for width in (390,1280):
  page=browser.new_page(viewport={'width':width,'height':850});errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.set_default_timeout(15000)
  page.route('https://thesealedheavens.pages.dev/**',lambda route:route.abort())
  page.set_content(html,wait_until='domcontentloaded');page.wait_for_function("document.body.dataset.ready==='yes'")
  def select(name):
   page.locator('.jh-atlas-search').fill(name);page.locator('.jh-atlas-search').dispatch_event('change');assert name in page.locator('.jh-map-details h4').inner_text()
  select('Amber Brew Village');page.locator('.jh-atlas-road-actions button').first.click()
  select('Spirit Beast Sanctuary');page.locator('.jh-atlas-road-actions button').nth(1).click()
  text=page.locator('.jh-atlas-road-status').inner_text();assert 'NOT an authored road' in text;assert 'Local playable itinerary: Amber Brew Village → Verdant Exchange → Hot Spring Pass → Spirit Beast Sanctuary' in text,text;assert '24 ticks' in text and '15 Spirit Stones' in text;assert 'separate confirmation' in text
  page.locator('.jh-atlas-road-status button').click();assert 'Local playable itinerary' not in page.locator('.jh-atlas-road-status').inner_text()
  select('Amber Brew Village');page.locator('.jh-atlas-road-actions button').first.click();select('Jade River Crossing');page.locator('.jh-atlas-road-actions button').nth(1).click();assert 'Local playable itinerary' not in page.locator('.jh-atlas-road-status').inner_text();assert not errors,errors
  print(f'PASS E1 atlas {width}px: exact 3-leg quote; sketch distinction; unsupported destination; clear',flush=True);page.close()
 browser.close()
