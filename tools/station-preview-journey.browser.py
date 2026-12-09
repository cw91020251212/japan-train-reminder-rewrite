#!/usr/bin/env python3
"""Selected real trial route: exact adjacent picks, no history/GPS/trip mutation."""
import json
import os
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
BASE = os.getenv('BASE', 'http://127.0.0.1:4199/japan-train-reminder-rewrite/')
ROOT = Path(__file__).resolve().parents[1]
STATIONS = {s['id']: s for s in json.loads((ROOT / 'data/stations.json').read_text())}
LINES = {s['id']: s for s in json.loads((ROOT / 'data/lines.json').read_text())}
SHOTS = Path(os.getenv('SHOTS', '/tmp/station-preview-journey-tests'))
SHOTS.mkdir(exist_ok=True)


def setup(page):
    page.goto(BASE, wait_until='networkidle')
    page.locator('[data-place=jp]').click()
    page.locator('[data-map-open]').click()
    m = page.frame_locator('iframe[title="直接點車站的日本地圖"]').frame_locator('iframe')
    expect(m.locator('#station-search')).to_be_enabled(timeout=30000)
    for name, action in [('湯島', '#pick-origin'), ('広尾', '#pick-destination')]:
        m.locator('#station-search').fill(name)
        m.get_by_role('button', name='搜尋車站', exact=True).click()
        m.locator('#search-results button').filter(has_text=name).first.click()
        m.locator(action).click()
    expect(page.locator('.station-map-dialog')).to_have_count(0)
    # A failed direct connection is NOT a selected itinerary.
    page.locator('.jtr-direct-detail > summary').click()
    failure = page.locator('.route-failure-all-stations[data-line-path="x9028"]')
    failure.locator('summary').click()
    failure.locator('button').filter(has_text='二重橋前').click()
    expect(page.locator('.station-preview-journey')).to_be_hidden()
    page.locator('[data-station-preview-back]').click()
    expect(page.locator('[data-station-preview]')).to_have_count(0)
    page.get_by_role('button', name='查看轉車路線', exact=True).click()
    candidate = page.locator('[data-auto-route="options"] [data-auto-route-station]').first
    candidate.scroll_into_view_if_needed()
    candidate.click()
    # Proposed itineraries may be mapped; they must not claim to be applied.
    expect(page.locator('.station-preview-journey')).to_be_visible()
    expect(page.locator('[data-station-preview][open]')).to_have_attribute('data-journey-map', 'overview')
    expect(page.locator('.journey-map-stop')).to_have_count(10)
    candidate_context = page.locator('.station-preview-journey')
    assert not any(label in candidate_context.inner_text() + (candidate_context.get_attribute('aria-label') or '')
                   for label in ['已選行程', '已套用', '已應用', '已应用']), 'proposed route labelled applied'
    page.locator('[data-station-preview-back]').click()
    expect(page.locator('[data-station-preview]')).to_have_count(0)
    page.get_by_role('button', name='用這條路線', exact=True).click()
    expect(page.locator('[data-auto-route-station]')).to_have_count(10)


def state(page):
    return page.evaluate('''() => ({
      inputs:[...document.querySelectorAll('[data-destination-input]')].map(e=>e.value),
      ride:document.querySelector('[data-ride]')?.dataset.ride,
      next:document.querySelector('[data-next]')?.textContent,
      leg:document.querySelector('[data-auto-route="current"]')?.textContent,
      gps:window.previewGPSCalls,
      reminder:window.JTRHistory.reminderActive,
      diagram:[...document.querySelectorAll('.auto-route-viewport')].map(e=>[e.scrollTop,e.scrollLeft])
    })''')


def assert_identity(page, name):
    view = page.locator('[data-station-preview][open]')
    expect(view).to_have_attribute('data-station-preview', name)
    payload = page.evaluate('window.JTRStationPreview.station')
    source = STATIONS[payload['id']]
    point = LINES[source['pathId']]['stations'][source['lineIndex']]
    assert payload['name'] == name
    assert (payload['lat'], payload['lng']) == (point['lat'], point['lng'])
    expect(view.locator('.station-preview-pin-label')).to_have_text(name)
    return payload


with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH', '/usr/bin/chromium'))
    for width, scale, offline in [(320, 1, False), (390, 1, False), (320, 2, True), (390, 2, False)]:
        context = browser.new_context(viewport={'width': width, 'height': 844}, is_mobile=True, has_touch=True)
        context.add_init_script('''window.previewGPSCalls=[];window.previewOpenCount=0;window.previewChanges=[];
        Object.defineProperty(navigator,'geolocation',{value:{getCurrentPosition:(ok,err)=>{previewGPSCalls.push('get');err?.({code:1})},watchPosition:(ok,err)=>{previewGPSCalls.push('watch');err?.({code:1});return 1},clearWatch:()=>previewGPSCalls.push('clear')}});
        window.addEventListener('jtr:preview-open',()=>previewOpenCount++);
        window.addEventListener('jtr:preview-change',e=>previewChanges.push(e.detail.station));''')
        if offline:
            # Keep local route data available; deny network basemap and official
            # geometry to prove exact itinerary readout needs neither.
            context.route('**/data/official-geometry/**', lambda route: route.abort())
            context.route('**/data/official-geometry-region/**', lambda route: route.abort())
            context.route('**/data/osm-derived/**', lambda route: route.abort())
            context.route('https://*.tile.openstreetmap.org/**', lambda route: route.abort())
            context.route('https://tiles.openfreemap.org/**', lambda route: route.abort())
        page = context.new_page()
        errors = []
        page.on('pageerror', lambda e: errors.append(str(e)))
        setup(page)
        rows = page.locator('[data-auto-route-station]')
        names = rows.evaluate_all('(es)=>es.map(e=>e.dataset.autoRouteStation)')
        first = rows.first
        first.scroll_into_view_if_needed()
        before = state(page)
        first.click()
        # Enlarge after opening: this test owns preview readability, not the
        # underlying diagram's separately observed 200%-text row overlaps.
        root_font = page.evaluate('parseFloat(getComputedStyle(document.documentElement).fontSize)')
        enlarged_style = page.add_style_tag(content=f'html {{ font-size: {root_font * scale}px !important; }}') if scale > 1 else None
        if enlarged_style:
            before = state(page)
        view = page.locator('[data-station-preview][open]')
        expect(view.locator('.station-preview-journey')).to_be_visible()
        expect(view.locator('[data-station-preview-previous]')).to_be_disabled()
        length = page.evaluate('history.length')
        opened = page.evaluate('previewOpenCount')
        for i, name in enumerate(names):
            assert_identity(page, name)
            expect(view.locator('.station-preview-position')).to_have_text(f'行程第 {i + 1} / {len(names)} 站')
            expect(view.locator('.station-preview-trip')).to_have_text(f'{names[0]} → {names[-1]}')
            assert state(page) == before
            assert page.evaluate('history.length') == length
            assert page.evaluate('previewOpenCount') == opened
            if rows.nth(i).evaluate('(e)=>e.classList.contains("is-transfer")'):
                expect(view.locator('.station-preview-role')).to_contain_text('轉車')
                expect(view.locator('.station-preview-line-change')).to_contain_text('轉線：')
                expect(view.locator('.station-preview-line-change')).to_contain_text('千代田線')
                expect(view.locator('.station-preview-line-change')).to_contain_text('日比谷線')
            if i == 3:
                page.screenshot(path=str(SHOTS / f'journey-{width}-{scale}x.png'))
                back = view.locator('[data-station-preview-back]').bounding_box()
                assert 0 <= back['y'] and back['y'] + back['height'] <= 844
                assert view.evaluate('(e)=>e.scrollWidth<=e.clientWidth')
                assert view.locator('.station-preview-content').evaluate('(e)=>e.scrollWidth<=e.clientWidth')
                for selector in ['[data-station-preview-back]', '[data-station-preview-next]', '[data-station-preview-previous]']:
                    box = view.locator(selector).bounding_box()
                    assert box['width'] >= 44 and box['height'] >= 44
                if offline:
                    expect(view.locator('.station-preview-status')).to_contain_text('底圖暫時未能載入')
                    # Explicit guide paths are now valid without official geometry;
                    # station markers remain interactive and are not railway tracks.
                    expect(view.locator('.station-preview-status')).to_contain_text('示意')
                    expect(view.locator('.journey-map-track[data-kind="track"]')).to_have_count(0)
                    assert view.locator('.journey-map-track[data-kind="guide"]').count() > 0
                if scale > 1:
                    view.locator('.station-preview-map').scroll_into_view_if_needed()
                    page.screenshot(path=str(SHOTS / f'journey-map-{width}-{scale}x.png'))
                    back = view.locator('[data-station-preview-back]').bounding_box()
                    assert 0 <= back['y'] and back['y'] + back['height'] <= 844
            if i < len(names) - 1:
                view.locator('[data-station-preview-next]').click()
        expect(view.locator('[data-station-preview-next]')).to_be_disabled()
        # Back closes the map once; Forward restores LAST visited exact station,
        # not the station originally used to open the preview.
        page.go_back()
        expect(page.locator('[data-station-preview]')).to_have_count(0)
        page.go_forward()
        assert_identity(page, names[-1])
        expect(page.locator('.station-preview-position')).to_have_text('行程第 10 / 10 站')
        page.locator('[data-station-preview-previous]').click()
        assert_identity(page, names[-2])
        page.locator('[data-station-preview-back]').click()
        expect(page.locator('[data-station-preview]')).to_have_count(0)
        assert state(page) == before
        if enlarged_style:
            enlarged_style.evaluate('(e)=>e.remove()')
        # Parent full-screen diagram remains open and unobscured on return.
        page.locator('[data-auto-route-fullscreen="on"]').click()
        rows.first.scroll_into_view_if_needed()
        rows.first.click()
        page.locator('[data-station-preview-next]').click()
        page.locator('[data-station-preview-back]').click()
        expect(page.locator('[data-auto-route-fullscreen="off"]')).to_be_visible()
        page.locator('[data-auto-route-fullscreen="off"]').click()
        assert not errors, errors
        print(width, scale, 'offline' if offline else 'online', 'PASS exact 10-stop navigation, transfer lines, one history entry, last-station Forward, no trip/GPS mutation, pinned return, large targets', flush=True)
        context.close()
    browser.close()
print('PASS station-preview-journey.browser.py', flush=True)
