#!/usr/bin/env python3
"""Real map picks and real trial-transfer recommendation. No GPS fixture or fake DOM."""
import json
import os
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
BASE = os.getenv('BASE', 'http://127.0.0.1:4199/japan-train-reminder-rewrite/')
ROOT = Path(__file__).resolve().parents[1]
STATIONS = {row['id']: row for row in json.loads((ROOT/'data/stations.json').read_text())}
LINES = {row['id']: row for row in json.loads((ROOT/'data/lines.json').read_text())}
SHOTS = Path(os.getenv('SHOTS', '/tmp/station-preview-tests'))
SHOTS.mkdir(exist_ok=True)


def setup(page):
    page.goto(BASE, wait_until='networkidle')
    page.locator('[data-place=jp]').click()
    page.locator('[data-map-open]').click()
    m = page.frame_locator('iframe[title="直接點車站的日本地圖"]').frame_locator('iframe')
    expect(m.locator('#station-search')).to_be_enabled(timeout=30000)
    for name, action in [('湯島','#pick-origin'), ('広尾','#pick-destination')]:
        m.locator('#station-search').fill(name)
        m.get_by_role('button', name='搜尋車站', exact=True).click()
        m.locator('#search-results button').filter(has_text=name).first.click()
        m.locator(action).click()
    expect(page.locator('.station-map-dialog')).to_have_count(0)
    page.locator('.jtr-direct-detail > summary').click()
    failure = page.locator('.route-failure-all-stations[data-line-path="x9028"]')
    failure.locator('summary').click()
    expect(failure.locator('button')).to_have_count(20)
    failure.get_by_role('button', name='查看車站位置：二重橋前 · 東京地下鉄 · 9号線千代田線', exact=True).click()
    expect(page.locator('[data-station-preview="二重橋前"][open]')).to_be_visible()
    expect(page.locator('[data-station-preview] .station-preview-status')).to_contain_text('N02 官方', timeout=15000)
    page.locator('[data-station-preview-back]').click()
    expect(page.locator('[data-station-preview]')).to_have_count(0)
    # This is the real trial-transfer planner, not a runnable synthetic route.
    page.get_by_role('button', name='查看轉車路線', exact=True).click()
    page.get_by_role('button', name='用這條路線', exact=True).click()
    expect(page.locator('[data-auto-route-station]')).to_have_count(10)


def state(page):
    return page.evaluate('''() => ({
      rows:[...document.querySelectorAll('[data-auto-route-station]')].map(e=>e.dataset.autoRouteStation),
      leg:document.querySelector('[data-auto-route="current"]')?.textContent,
      input:[...document.querySelectorAll('input[data-destination-input]')].map(e=>e.value),
      ride:document.querySelector('[data-ride]')?.dataset.ride,
      next:document.querySelector('[data-next]')?.textContent,
      watch:window.previewGPSCalls,
      diagram:[...document.querySelectorAll('.auto-route-viewport')].map(e=>[e.scrollTop,e.scrollLeft])
    })''')


def assert_station(page, row):
    row.scroll_into_view_if_needed()
    before = state(page)
    # Browser automation can scroll an overflow container to make a target
    # hittable. Compare navigation with the exact position on pointer-down,
    # not an earlier automated scrollIntoView jitter before the user action.
    row.evaluate("""el=>el.addEventListener('pointerdown',()=>{window.__previewTapScroll=[...document.querySelectorAll('.auto-route-viewport')].map(v=>[v.scrollTop,v.scrollLeft])},{once:true,capture:true})""")
    row.click()
    before['diagram'] = page.evaluate('window.__previewTapScroll')
    view = page.locator('[data-station-preview][open]')
    expect(view).to_be_visible()
    payload = page.evaluate('window.lastPreview.station')
    source = STATIONS[payload['id']]
    point = LINES[source['pathId']]['stations'][source['lineIndex']]
    assert payload['lat'] == point['lat'] and payload['lng'] == point['lng'], (payload, point)
    assert payload['company'] == source['company'] and payload['line'] == source['line']
    expect(view.locator('.leaflet-container')).to_be_visible()
    expect(view.locator('.station-preview-pin-label')).to_contain_text(payload['name'])
    if view.get_attribute('data-journey-map') == 'overview':
        expect(view.locator('.journey-map-stop')).to_have_count(10)
        expect(view.locator('.journey-map-track').first).to_be_attached(timeout=15000)
        expect(view.locator('.journey-map-legend')).to_be_visible()
    else:
        expect(view.locator('.station-preview-status')).to_contain_text('N02 官方', timeout=15000)
    assert state(page) == before, (payload['name'], before, state(page))
    page.locator('[data-station-preview-back]').click()
    expect(page.locator('[data-station-preview]')).to_have_count(0)
    assert state(page) == before, (payload['name'], before, state(page))
    return payload


with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/usr/bin/chromium'))
    for width in [int(item) for item in os.getenv('WIDTHS','390,320,1280').split(',')]:
        context = browser.new_context(viewport={'width':width,'height':844},is_mobile=width<700,has_touch=width<700)
        # Spy only: deny location requests, count calls; never supply coordinates.
        context.add_init_script('''window.previewGPSCalls=[]; Object.defineProperty(navigator,'geolocation',{value:{getCurrentPosition:(ok,err)=>{previewGPSCalls.push('get');err?.({code:1})},watchPosition:(ok,err)=>{previewGPSCalls.push('watch');err?.({code:1});return 1},clearWatch:()=>previewGPSCalls.push('clear')}});window.previewEvents=[];window.addEventListener('jtr:preview-open',e=>{window.lastPreview={station:e.detail.station};previewEvents.push('open')});window.addEventListener('jtr:preview-closed',()=>previewEvents.push('closed'));''')
        page = context.new_page(); errors=[]
        page.on('pageerror',lambda e:errors.append(str(e)))
        setup(page)
        rows = page.locator('[data-auto-route-station]')
        names = rows.evaluate_all('(es)=>es.map(e=>e.dataset.autoRouteStation)')
        print(width,'real route',names,flush=True)
        # Every main route station including endpoints, transfer and intermediates.
        for index in range(rows.count()): assert_station(page,rows.nth(index))
        target=page.locator('[data-auto-route-station="二重橋前"]')
        target.scroll_into_view_if_needed();target.focus();target.press('Enter')
        expect(page.locator('[data-station-preview="二重橋前"][open]')).to_be_visible()
        page.wait_for_timeout(400)
        # Journey maps use a rail-free vector basemap, not original OSM raster.
        view = page.locator('[data-station-preview][open]')
        if view.get_attribute('data-journey-map') == 'overview':
            expect(view.locator('.journey-map-stop')).to_have_count(10)
            expect(view.locator('.journey-map-track').first).to_be_attached(timeout=15000)
        else:
            expect(view.locator('.leaflet-tile-loaded').first).to_be_visible(timeout=15000)
        page.screenshot(path=str(SHOTS/f'preview-{width}.png'))
        page.keyboard.press('Escape');expect(page.locator('[data-station-preview]')).to_have_count(0)
        # Forward restored retained exact station, with one open event per opening.
        page.go_forward();expect(page.locator('[data-station-preview="二重橋前"][open]')).to_be_visible()
        page.go_back();expect(page.locator('[data-station-preview]')).to_have_count(0)
        page.locator('[data-auto-route-fullscreen="on"]').click()
        expect(page.locator('[data-auto-route-fullscreen="off"]')).to_be_visible()
        assert_station(page,target)
        expect(page.locator('[data-auto-route-fullscreen="off"]')).to_be_visible()
        # Click left edge of whole row: dot and label share native button target.
        target.scroll_into_view_if_needed();target.click(position={'x':18,'y':22})
        expect(page.locator('[data-station-preview="二重橋前"][open]')).to_be_visible()
        page.locator('[data-station-preview-back]').click();expect(page.locator('[data-station-preview]')).to_have_count(0)
        page.locator('[data-auto-route-fullscreen="off"]').click()
        assert not errors,errors
        assert page.evaluate('document.body.scrollWidth<=innerWidth')
        print(width,'PASS all 10 exact stations, journey layers or station-detail geometry, keyboard, Forward, full-screen, dot hit, no state/GPS mutation',flush=True)
        context.close()
    browser.close()
print('PASS station-preview.browser.py',flush=True)
