#!/usr/bin/env python3
"""Real mobile Chromium JP itinerary reader regression.

BASE=http://127.0.0.1:4199/japan-train-reminder-rewrite/ python3 tools/jp-diagram-reader.browser.py
Uses the real map searches/planner from diagram-navigation.browser.py. GPS API
playback is synthetic, not field GPS. The host must load the reader and passenger
stylesheets; this test never injects a duplicate application stylesheet.
WIDTHS=320,390 FONTS=18,27,36 SHOTS=/tmp/jp-diagram-reader-evidence
"""
import importlib.util
import json
import os
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location('diagram_nav', ROOT / 'tools/diagram-navigation.browser.py')
nav = importlib.util.module_from_spec(spec)
spec.loader.exec_module(nav)
OUT = Path(os.getenv('SHOTS', '/tmp/jp-diagram-reader-evidence'))
OUT.mkdir(parents=True, exist_ok=True)
records = []


def state(page):
    result = nav.snapshot(page)
    # Scroll is checked separately because tapping the disclosure deliberately
    # changes the layout. Route, formal GPS alert and watches must not change.
    for key in ('scroll', 'diagram'):
        result.pop(key)
    return result


def touch(page, control):
    """Check the real center point after native scrolling, then use an unforced tap."""
    control.scroll_into_view_if_needed()
    hit = control.evaluate('''e => {
      const r=e.getBoundingClientRect(), x=r.x+r.width/2, y=r.y+r.height/2;
      const top=document.elementFromPoint(x,y);
      return {x,y,receives:top===e || e.contains(top),hit:top?.className,
        layout:innerWidth,visual:visualViewport.width,
        body:document.body.scrollWidth,root:document.documentElement.scrollWidth};
    }''')
    assert hit['receives'], hit
    assert abs(hit['layout'] - hit['visual']) <= 1, hit
    assert hit['body'] <= hit['visual'] + 1 and hit['root'] <= hit['visual'] + 1, hit
    control.tap()
    return hit


def main():
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH', '/usr/bin/chromium'))
        for width in map(int, os.getenv('WIDTHS', '320,390').split(',')):
            for font in map(int, os.getenv('FONTS', '18,27').split(',')):
                ctx = browser.new_context(viewport={'width': width, 'height': 844}, is_mobile=True, has_touch=True)
                ctx.add_init_script(nav.MOCK)
                page = ctx.new_page()
                page.set_default_timeout(15000)
                errors = []
                page.on('pageerror', lambda e: errors.append(str(e)))
                assert nav.setup(page)
                assert page.locator('link[rel="stylesheet"][href*="jp-diagram-reader.css"]').count() == 1
                assert page.locator('link[rel="stylesheet"][href*="jp-passenger.css"]').count() == 1
                page.add_style_tag(content=f':root {{font-size: {font}px}}')
                original = page.locator('[data-auto-route-station]').evaluate_all('es=>es.map(e=>[e.dataset.autoRouteStation,e.dataset.stationPreviewTrigger])')
                names = page.locator('[data-jp-reader-station]').evaluate_all('es=>es.map(e=>[e.dataset.jpReaderStation,e.dataset.jpReaderId])')
                assert names == original, (names, original)
                page.locator('.dock [data-gps="ready"]').tap()
                expect(page.locator('[data-ride="on"]')).to_be_visible()
                nav.reach_alert(page)
                before = state(page)
                # Existing user-selected diagram zoom must survive disclosure.
                zoom_hits = []
                for _ in range(2):
                    zoom_hits.append(touch(page, page.locator('[data-auto-route-zoom="in"]')))
                chosen_zoom = page.locator('.auto-route-zoom-level').inner_text()
                for mode in ('normal', 'fullscreen'):
                    if mode == 'fullscreen':
                        page.locator('[data-auto-route-fullscreen="on"]').tap()
                    diagram = page.locator('.auto-route-diagram')
                    reader = page.locator('[data-jp-diagram-reader]')
                    summary = reader.locator('summary')
                    summary.tap()
                    expect(reader).to_have_attribute('open', '')
                    expect(page.locator('.auto-route-viewport')).to_be_hidden()
                    assert state(page) == before
                    zoom = page.locator('.auto-route-zoom-level').inner_text()
                    history = page.evaluate('JSON.stringify(window.JTRHistory.layers)')
                    rows = reader.locator('[data-jp-reader-station]')
                    data = rows.evaluate_all('''es=>es.map(e=>({name:e.dataset.jpReaderStation,id:e.dataset.jpReaderId,text:e.innerText,rect:e.getBoundingClientRect().toJSON(),width:e.clientWidth,scrollWidth:e.scrollWidth,font:getComputedStyle(e.querySelector('.jp-reader-name')).fontSize}))''')
                    assert len(data) == 10
                    assert all(r['rect']['height'] >= 104 for r in data), data
                    assert all(r['scrollWidth'] <= r['width'] for r in data), data
                    assert all(a['rect']['bottom'] <= b['rect']['top'] for a,b in zip(data,data[1:])), data
                    layout = page.evaluate('''() => ({layout:innerWidth,visual:visualViewport.width,
                      body:document.body.scrollWidth,root:document.documentElement.scrollWidth})''')
                    assert layout['body'] <= width and layout['root'] <= width, layout
                    assert abs(layout['layout'] - width) <= 1 and abs(layout['visual'] - width) <= 1, layout
                    content = reader.locator('.jp-reader-station-content').evaluate_all('''es=>es.map(e=>({
                      width:e.clientWidth,scrollWidth:e.scrollWidth,
                      nameFont:parseFloat(getComputedStyle(e.querySelector('.jp-reader-name')).fontSize)}))''')
                    assert all(r['scrollWidth'] <= r['width'] for r in content), content
                    if width <= 380:
                        assert all(r['width'] >= 2*r['nameFont'] for r in content), content
                    transfer = reader.locator('[data-jp-reader-station="霞ヶ関"]')
                    expect(transfer).to_contain_text('9号線千代田線 → 2号線日比谷線')
                    expect(transfer).to_contain_text('站內步行約')
                    transfer.scroll_into_view_if_needed()
                    page.screenshot(path=str(OUT / f'candidate-{width}-{font}-{mode}.png'))
                    # Native scrolling reaches the last station without dragging
                    # the diagram canvas or pinch-zoom requirements.
                    last = rows.last
                    last.scroll_into_view_if_needed()
                    expect(last).to_be_in_viewport()
                    row = reader.locator('[data-jp-reader-station="二重橋前"]')
                    row.scroll_into_view_if_needed()
                    scroll = reader.evaluate('e=>e.scrollTop')
                    row.tap()
                    dlg = page.locator('[data-station-preview][open]')
                    expect(dlg.locator('#station-preview-title')).to_have_text('二重橋前')
                    expect(dlg).to_contain_text('35.680505, 139.761780')
                    assert state(page) == before
                    page.go_back()
                    expect(dlg).to_have_count(0)
                    expect(reader).to_have_attribute('open', '')
                    assert reader.evaluate('e=>e.scrollTop') == scroll
                    assert page.locator('.auto-route-zoom-level').inner_text() == zoom
                    assert state(page) == before
                    # Keyboard still uses native button semantics.
                    row.focus()
                    page.keyboard.press('Enter')
                    expect(dlg).to_be_visible()
                    page.locator('[data-station-preview-back]').tap()
                    expect(dlg).to_have_count(0)
                    summary.focus()
                    page.keyboard.press('Space')
                    expect(reader).not_to_have_attribute('open', '')
                    expect(page.locator('.auto-route-viewport')).to_be_visible()
                    assert page.locator('.auto-route-zoom-level').inner_text() == zoom
                    assert page.evaluate('JSON.stringify(window.JTRHistory.layers)') == history
                    assert state(page) == before
                    if mode == 'fullscreen':
                        # Summary is not a navigation layer: browser Back leaves
                        # fullscreen directly, even while reader is open.
                        summary.tap()
                        page.go_back()
                        expect(page.locator('[data-auto-route-fullscreen="on"]')).to_be_visible()
                        assert page.locator('.auto-route-zoom-level').inner_text() == chosen_zoom
                        assert state(page) == before
                        page.go_forward()
                        expect(page.locator('[data-auto-route-fullscreen="off"]')).to_be_visible()
                        page.keyboard.press('Escape')
                        expect(page.locator('[data-auto-route-fullscreen="on"]')).to_be_visible()
                        assert page.locator('.auto-route-zoom-level').inner_text() == chosen_zoom
                    records.append({'width':width,'rootFont':font,'mode':mode,'zoom':zoom,'zoomHits':zoom_hits,'layout':layout,'content':content,'rows':data,'transfer':transfer.inner_text()})
                assert not errors, errors
                ctx.close()
        browser.close()
    (OUT / 'candidate.json').write_text(json.dumps(records, ensure_ascii=False, indent=2))
    print(f'PASS {len(records)} normal/fullscreen cases: exact ten identities, nonoverlap, >=104px targets, full transfer/distance, native scroll, preview coordinates, keyboard, history, chosen zoom and active synthetic GPS state.')

if __name__ == '__main__':
    main()
