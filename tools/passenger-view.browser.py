#!/usr/bin/env python3
"""Check original Japan UI with real buttons, route data and browser Back/Forward.
BASE=... WIDTHS=320,390,1280 SHOTS=/tmp/jtr-public python3 tools/passenger-view.browser.py
Location is always simulated; neither app assets nor styles are injected.
"""
import json, os, runpy
from pathlib import Path
from browser_compat import enter_japan_picker, reveal, start_reminder
from playwright.sync_api import sync_playwright,expect
nav = runpy.run_path(str(Path(__file__).with_name('diagram-navigation.browser.py')))
shots=Path(os.getenv('SHOTS','/tmp/jtr-passenger-results'));shots.mkdir(parents=True,exist_ok=True)

def box(e): return e.bounding_box()
def unobscured(page,loc):
    r=box(loc); assert r
    page.screenshot(path=str(shots / f'layout-last-{page.viewport_size["width"]}.png'))
    (shots / f'layout-last-{page.viewport_size["width"]}.json').write_text(json.dumps({'scrollY':page.evaluate('scrollY'),'viewport':page.viewport_size,'lastInput':page.evaluate('window.passengerLastInput||null'),'state':state(page),'target':r,'placeBar':box(page.locator('.place-bar')),'dock':box(page.locator('.dock')),'centerHit':loc.evaluate('e=>{const r=e.getBoundingClientRect(),h=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);return !!h&&(h===e||e.contains(h))}')},indent=2))
    assert r['y']>=box(page.locator('.place-bar'))['height']-1 and r['y']+r['height']<=box(page.locator('.dock'))['y']+1, (loc,r,box(page.locator('.dock')))
    assert loc.evaluate('e=>{const r=e.getBoundingClientRect(),p=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);return !!p&&(e===p||e.contains(p))}')
def state(pg):return {k:v for k,v in nav['snapshot'](pg).items() if k not in ('scroll','diagram')}
with sync_playwright() as p:
    b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/usr/bin/chromium'))
    for w in [int(i) for i in os.getenv('WIDTHS','320,390,1280').split(',')]:
        ctx=b.new_context(viewport={'width':w,'height':844},has_touch=True,is_mobile=w<700);ctx.add_init_script(nav['MOCK']);page=ctx.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.set_default_timeout(12000)
        page.goto(nav['BASE']);enter_japan_picker(page);page.go_back();expect(page.locator('.station-map-dialog')).to_have_count(0);large=page.get_by_role('button',name='特大字',exact=True);large.tap();expect(large).to_have_attribute('aria-pressed','true');page.reload();enter_japan_picker(page);page.go_back();expect(page.locator('.station-map-dialog')).to_have_count(0);expect(large).to_have_attribute('aria-pressed','true');assert page.evaluate('getComputedStyle(document.documentElement).fontSize')=='23px';assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'); assert box(page.locator('[data-map-open]'))['y']<box(page.locator('[data-line-picker-open]'))['y']
        assert nav['setup'](page);page.evaluate("window.passengerLastInput=null;document.addEventListener('pointerdown',e=>{window.passengerLastInput={scroll:scrollY,target:e.target.closest('button,summary')?.outerHTML,trusted:e.isTrusted}},{capture:true})");page.wait_for_timeout(150);trip=page.locator('[data-jtr-trip-view=trip]');expect(trip).to_be_visible();expect(page.locator('[data-destination-input]')).to_be_hidden();expect(trip.locator('.auto-route-title')).to_have_text('湯島 → 広尾');unobscured(page,trip.locator('.auto-route-title'));unobscured(page,trip.locator('.jtr-action-stop'));expect(trip.locator('.jtr-action-stop')).to_contain_text('霞ヶ関');expect(trip.locator('.jtr-action-stop')).to_contain_text('日比谷線');page.screenshot(path=str(shots/f'trip-{w}.png'))
        reveal(page.locator('[data-jtr-itinerary-back=back]')).tap();expect(reveal(page.locator('[data-map-open]'))).to_be_visible();expect(page.locator('[data-destination-input]')).to_have_value('広尾');page.go_forward();expect(trip.locator('.auto-route-title')).to_be_visible(); assert page.evaluate('document.body.scrollWidth<=innerWidth');start_reminder(page, '.dock [data-gps=ready]');nav['reach_alert'](page);page.wait_for_timeout(200);alert=page.locator('.ride [data-alert]');unobscured(page,alert);assert box(alert)['y']<box(page.locator('.ride .line-map'))['y']; assert '本票' not in page.locator('.ride-source').inner_text();page.screenshot(path=str(shots/f'alert-{w}.png'));before=state(page)
        for _ in range(2): reveal(large).tap()
        expect(large).to_have_attribute('aria-pressed','true');assert before==state(page)
        page.locator('[data-auto-route-fullscreen=on]').tap();reader=page.locator('[data-jp-diagram-reader]');reader.locator('summary').tap();row=reader.locator('[data-jp-reader-station="霞ヶ関"]');row.tap();view=page.locator('[data-station-preview][open]');expect(view.locator('h2')).to_have_text('霞ヶ関');expect(view.locator('.station-preview-position')).to_have_text('行程第 6 / 10 站');expect(view.locator('.station-preview-line-change')).to_contain_text('160 米');expect(view.locator('[data-station-preview-next]')).to_contain_text('神谷町');awaited=page.evaluate('history.length');view.locator('[data-station-preview-previous]').tap();view.locator('[data-station-preview-previous]').tap();expect(view.locator('h2')).to_have_text('二重橋前');expect(view.locator('.station-preview-position')).to_have_text('行程第 4 / 10 站');expect(view.locator('.station-preview-pin-label')).to_have_text('二重橋前');assert page.evaluate('history.length')==awaited;assert state(page)==before;page.screenshot(path=str(shots/f'preview-{w}.png'))
        page.go_back();expect(view).to_have_count(0);expect(reader).to_have_attribute('open','');expect(page.locator('[data-auto-route-fullscreen=off]')).to_be_visible();page.go_forward();expect(view.locator('h2')).to_have_text('二重橋前');expect(view.locator('.station-preview-position')).to_have_text('行程第 4 / 10 站');page.locator('[data-station-preview-back]').tap();expect(view).to_have_count(0);assert state(page)==before;assert not errors,errors;print(f'{w}px PASS: real persistent 23px font; retained setup; route, transfer and alert not occluded; active watch preserved; reader→transfer map→adjacent→Back/Forward.',flush=True);ctx.close()
    b.close()
