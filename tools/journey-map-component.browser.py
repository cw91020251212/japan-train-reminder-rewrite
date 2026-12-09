#!/usr/bin/env python3
"""Controlled offline component fixtures; not a substitute for planner/UI tests.

Run with BASE set to the static site's root. Exercises real Leaflet SVG and
rendering without deciding what services exist or querying browser location.
"""
import os
from playwright.sync_api import sync_playwright, expect
BASE=os.getenv('BASE','http://127.0.0.1:4199/japan-train-reminder-rewrite/')
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/usr/bin/chromium'))
    context=browser.new_context(viewport={'width':390,'height':844},has_touch=True,is_mobile=True)
    page=context.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    page.goto(BASE,wait_until='domcontentloaded');page.wait_for_function('!!window.JTRJourneyMap&&!!window.JTRStationPreview&&!!window.L')
    page.evaluate('''() => { const coords=[[35.69,139.71],[35.68,139.72],[35.67,139.73],[35.66,139.74]];
      window.testJourney = {key:'component-fixture',index:2,stops:coords.map(([lat,lng],i)=>({lat,lng,id:'test:'+i,name:'測試'+i,role:i===0?'origin':i===3?'destination':i===1?'transfer':'stop',legIndex:i===0?0:1}))};
      let j=testJourney;j.legs=[{pathId:'test-a',line:'甲線',company:'測試',color:'#196b71',stops:j.stops.slice(0,2)},{pathId:'test-b',line:'乙線',company:'測試',color:'#645b90',stops:j.stops.slice(1)}];
      let t=document.createElement('button');t.dataset.openJourneyMap='yes';document.body.append(t);window.componentOpen=()=>JTRStationPreview.open({...j.stops[2],journey:{...j}},t);componentOpen(); }''')
    view=page.locator('[data-station-preview][open]');expect(view).to_have_attribute('data-journey-map','overview');expect(view).to_have_attribute('data-journey-drawn','yes',timeout=20000)
    expect(view.locator('.journey-map-stop')).to_have_count(4);expect(view.locator('.journey-map-legend > div')).to_have_count(2);expect(view.locator('.journey-map-count')).to_contain_text('中途 2 站')
    assert set(view.locator('.journey-map-track').evaluate_all('(es)=>es.map(e=>e.dataset.kind)'))=={'guide'}
    view.locator('.journey-map-stop[data-index="1"]').press('Enter');expect(view.locator('h2')).to_have_text('測試1');expect(view.locator('.station-preview-role')).to_have_text('轉車站')
    view.locator('[data-station-preview-center]').click();expect(view).to_have_attribute('data-journey-map','station');view.locator('[data-journey-map-fit]').click();expect(view).to_have_attribute('data-journey-map','overview');expect(view.locator('.journey-map-stop')).to_have_count(4)
    view.locator('[data-station-preview-back]').click();expect(view).to_have_count(0);page.evaluate('componentOpen()');expect(view.locator('.station-preview-pin-label')).to_have_text('測試2');assert errors==[],errors
    print('PASS geographic component fixture: four exact station rings, logical transfer, one row per leg, marked missing geometry guides, keyboard selection, station/full-trip camera switch, close/reopen')
    browser.close()
