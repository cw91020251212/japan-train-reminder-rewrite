#!/usr/bin/env python3
"""Native single-finger ordinary-diagram/page-scroll regression, no app injections.

BASE=https://cw91020251212.github.io/japan-train-reminder-rewrite/ \
WIDTHS=390,320 EXPECT_BASELINE=1 SHOTS=/tmp/diagram-swipe-public \
python3 tools/diagram-page-swipe.browser.py

BASE=http://127.0.0.1:4199/japan-train-reminder-rewrite/ \
WIDTHS=390,320 SHOTS=/tmp/diagram-swipe-candidate \
python3 tools/diagram-page-swipe.browser.py

EXPECT_BASELINE=1 asserts the old contrast: gutter moves the OUTER scroller,
blank/label do not. Default asserts all three move it in both directions.
Every drag is CDP touchStart, 180ms held, 20 spaced touchMove, touchEnd.
Only initial positioning writes native scrollTop; no styles, assets, route,
app listeners, dispatchEvent, network overrides, or handler modifications.
Only native geolocation is mocked for combined proposal Start/Stop setup.
Each width gets an independent fresh mobile Chromium context. JSON evidence
is printed even on assertion failures; SHOTS optionally saves PNG and JSON.
"""
import importlib.util
import json
import os
from pathlib import Path
import sys
from browser_compat import enter_japan_picker, open_picker, transfer_options, apply_route, reveal, start_reminder, confirm_pick
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location('diagram_nav', ROOT / 'tools/diagram-navigation.browser.py')
nav = importlib.util.module_from_spec(spec)
spec.loader.exec_module(nav)
BASE = os.getenv('BASE', 'http://127.0.0.1:4199/japan-train-reminder-rewrite/').rstrip('/') + '/'
WIDTHS = [int(x) for x in os.getenv('WIDTHS', '390,320').split(',')]
OLD = os.getenv('EXPECT_BASELINE', '0') == '1'
SHOTS = Path(os.environ['SHOTS']) if os.getenv('SHOTS') else None
NAMES = ['神田', '秋葉原', '小伝馬町', '人形町', '茅場町', '八丁堀', '築地', '東銀座', '銀座', '日比谷', '霞ヶ関', '神谷町', '虎ノ門ヒルズ', '六本木', '広尾']


def setup(page):
    # Only native geolocation is simulated for combined proposal setup/Stop.
    page.add_init_script(nav.MOCK)
    page.goto(BASE, wait_until='networkidle', timeout=45000)
    enter_japan_picker(page)
    frame = nav.map_frame(page)
    # 神田 also has valid 中央線快速 identities. Exercise the original rider's
    # 山手線→日比谷線 trip explicitly instead of taking the first same-name line.
    frame.locator('#station-search').fill('神田')
    frame.get_by_role('button', name='搜尋車站', exact=True).click()
    frame.locator('#search-results button').filter(has=frame.locator('span').get_by_text('神田', exact=True)).filter(has_text='山手線').first.click()
    if frame.locator('body').evaluate("e=>e.classList.contains('journey-picker')"):
        confirm_pick(frame, '神田', '#pick-origin', 'x9042:map-index:29')
    else:
        expect(frame.locator('#selected-name')).to_have_text('神田')
        frame.locator('#line-panel-summary').click()
        choices = frame.locator('#line-chooser option').evaluate_all('(es)=>es.map(e=>[e.value,e.textContent])')
        yamanote = [value for value, label in choices if '山手線' in label and '東日本旅客鉄道' in label]
        assert len(yamanote) == 1, choices
        frame.locator('#line-chooser').select_option(yamanote[0])
        frame.locator('#pick-origin').click()
    nav.choose_map_station(frame, '広尾', '#pick-destination')
    expect(page.locator('.station-map-dialog')).to_have_count(0)
    transfer_options(page)
    apply_route(page)
    expect(page.locator('[data-auto-route="current"]')).to_contain_text('第 1/2 段')
    actual = page.locator('[data-auto-route-station]').evaluate_all('(es)=>es.map(e=>e.dataset.autoRouteStation)')
    assert actual == NAMES, ('wrong itinerary', actual)
    expect(page.locator('[data-auto-route-station="秋葉原"]')).to_contain_text('234')
    # Ordinary schematic only, not fullscreen and not the disclosure reader.
    expect(page.locator('[data-auto-route-fullscreen="on"]')).to_be_visible()
    if page.locator('[data-jp-diagram-reader]').count():
        assert not page.locator('[data-jp-diagram-reader]').evaluate('e=>e.open')
    # Actual UI uses 20% steps (65 -> 85 -> 105); never force 100% via CSS.
    page.locator('[data-auto-route-zoom="fit"]').tap()
    for _ in range(8):
        zoom = int(page.locator('.auto-route-zoom-level').inner_text().strip('%'))
        if zoom >= 100:
            break
        page.locator('[data-auto-route-zoom="in"]').tap()
    zoom = int(page.locator('.auto-route-zoom-level').inner_text().strip('%'))
    assert 100 <= zoom <= 120, ('unachievable native zoom', zoom)


def outer_handle(page):
    return page.locator('.auto-route-viewport').evaluate_handle('''v=>{
      for(let e=v.parentElement;e;e=e.parentElement){
        if(e!==document.body && e!==document.documentElement &&
          /(auto|scroll)/.test(getComputedStyle(e).overflowY) && e.scrollHeight>e.clientHeight+20) return e;
      }
      return document.scrollingElement;
    }''')


def snapshot(page, outer):
    state = page.evaluate('''()=>({route:[...document.querySelectorAll('[data-auto-route-station]')].map(e=>e.dataset.autoRouteStation),
      leg:document.querySelector('[data-auto-route="current"]')?.textContent,
      zoom:document.querySelector('.auto-route-zoom-level')?.textContent,
      preview:document.querySelectorAll('[data-station-preview][open]').length,
      page:scrollY,inner:document.querySelector('.auto-route-viewport').scrollTop})''')
    state['outer'] = outer.evaluate('e=>e.scrollTop')
    return state


def position(page, outer):
    # Establish screenshot-like first/transfer rows with >180px outer runway
    # in BOTH directions. This is setup only; movement checks use touch only.
    page.locator('.auto-route-diagram').scroll_into_view_if_needed()
    page.locator('.auto-route-viewport').evaluate('e=>e.scrollTop=(e.scrollHeight-e.clientHeight)/2')
    page.wait_for_timeout(120)
    max_scroll = outer.evaluate('e=>e.scrollHeight-e.clientHeight')
    assert max_scroll >= 400, ('insufficient real page runway', max_scroll)
    target = min(max_scroll-200, max(200, max_scroll*.44))
    outer.evaluate('(e,y)=>e.scrollTop=y', target)
    page.wait_for_timeout(180)
    runway = outer.evaluate('e=>({up:e.scrollTop,down:e.scrollHeight-e.clientHeight-e.scrollTop,tag:e.tagName,cls:e.className})')
    assert runway['up'] >= 180 and runway['down'] >= 180, runway
    runway['inner'] = page.locator('.auto-route-viewport').evaluate('e=>({up:e.scrollTop,down:e.scrollHeight-e.clientHeight-e.scrollTop})')
    if sum(runway['inner'].values()) > 0:
        assert min(runway['inner'].values()) >= 80, ('insufficient bidirectional inner runway',runway)
    return runway


def hit(page, x, y):
    return page.evaluate('''({x,y})=>{
      let e=document.elementFromPoint(x,y), chain=[];
      for(let n=e;n;n=n.parentElement)chain.push({tag:n.tagName,cls:n.className,touch:getComputedStyle(n).touchAction,overflow:getComputedStyle(n).overflowY});
      return {x,y,inside:!!e?.closest('.auto-route-viewport'),row:!!e?.closest('[data-auto-route-station]'),
        name:e?.closest('[data-auto-route-station]')?.dataset.autoRouteStation,
        onLabel:!!e?.closest('.auto-route-name'),text:e?.textContent?.slice(0,120),chain};
    }''', {'x':x,'y':y})


def gesture(page, cdp, x, start, end):
    cdp.send('Input.dispatchTouchEvent', {'type':'touchStart','touchPoints':[{'x':x,'y':start}]})
    page.wait_for_timeout(180)
    for step in range(1, 21):
        cdp.send('Input.dispatchTouchEvent', {'type':'touchMove','touchPoints':[{'x':x,'y':start+(end-start)*step/20}]})
        page.wait_for_timeout(25)
    cdp.send('Input.dispatchTouchEvent', {'type':'touchEnd','touchPoints':[]})
    page.wait_for_timeout(650)


def test_drag(page, outer, cdp, kind, direction, width, evidence):
    runway = position(page, outer)
    r = page.locator('.auto-route-viewport').bounding_box()
    assert r and r['y'] < 550 and r['y']+r['height'] > 400, r
    low = max(220, r['y']+45)
    high = min(690, r['y']+r['height']-45)
    assert high-low >= 200, ('not enough visible diagram', r, low, high)
    start = high if direction == 'down' else low
    end = start-200 if direction == 'down' else start+200
    if kind == 'gutter':
        x = r['x']+r['width']+(width-r['x']-r['width'])/2
        h = hit(page, x, start)
        assert not h['inside'], h
    elif kind == 'blank':
        # User screenshot's red center: exactly 56% across the diagram.
        # A transparent portion of a full-width station button is still blank
        # VISUALLY; report that hit instead of quietly switching to an edge.
        x = r['x']+r['width']*.56
        h = hit(page,x,start)
        assert h['inside'] and not h['onLabel'], ('center is not visual blank space',h,r)
    else:
        # Use actual station NAME pixels, not its row's unused area.
        labels = page.locator('.auto-route-viewport .auto-route-name').evaluate_all('''es=>es.map(e=>{
          const r=e.getBoundingClientRect();return {name:e.textContent,x:r.x+r.width/2,y:r.y+r.height/2};})''')
        candidates = [e for e in labels if low+10 <= e['y'] <= high-10 and
          (e['y']-200 >= 130 if direction=='down' else e['y']+200 <= 720)]
        assert candidates, ('no visible station name with swipe runway',labels,r)
        chosen = min(candidates, key=lambda e:abs(e['y']-start))
        x,start = chosen['x'],chosen['y']
        end = start-200 if direction=='down' else start+200
        h = hit(page,x,start)
        assert h['inside'] and h['row'] and h['name'] == chosen['name'], h
    before = snapshot(page,outer)
    assert before['preview'] == 0
    if SHOTS:
        page.screenshot(path=str(SHOTS/f'{width}-{kind}-{direction}-before.png'))
    gesture(page,cdp,x,start,end)
    after = snapshot(page,outer)
    delta = after['outer']-before['outer']
    rec = {'width':width,'kind':kind,'direction':direction,'runway':runway,'hit':h,
           'finger':{'start':start,'end':end,'hold_ms':180,'moves':20},'before':before,'after':after,
           'outer_delta':delta,'inner_delta':after['inner']-before['inner']}
    evidence.append(rec)
    print('MEASURE '+json.dumps(rec,ensure_ascii=False),flush=True)
    if SHOTS:
        page.screenshot(path=str(SHOTS/f'{width}-{kind}-{direction}-after.png'))
    assert after['preview'] == 0, ('drag opened station preview',rec)
    for key in ('route','leg','zoom'):
        assert after[key] == before[key], ('gesture changed '+key,rec)
    if OLD and kind != 'gutter':
        assert abs(delta) <= 3, ('old blocked page swipe not reproduced',rec)
    else:
        signed = delta if direction=='down' else -delta
        assert signed >= 70, ('OUTER/page did not scroll in requested direction; inner-only is not a pass',rec)


def test_tap_back(page,outer,width,evidence):
    position(page,outer)
    label = page.locator('[data-auto-route-station="八丁堀"] .auto-route-name')
    label.scroll_into_view_if_needed()
    page.wait_for_timeout(150)
    before = snapshot(page,outer)
    # Locator tap can adjust a partly obscured row after initial positioning.
    # Back must restore the actual trusted input point, not its earlier scroll.
    page.evaluate("outer=>{window.jtrSwipeInput=null;addEventListener('pointerdown',()=>{window.jtrSwipeInput={page:scrollY,outer:outer.scrollTop,inner:document.querySelector('.auto-route-viewport').scrollTop}},{capture:true,once:true})}",outer)
    label.tap()
    finger=page.evaluate('window.jtrSwipeInput')
    assert finger is not None, 'No actual pointer input on the station label'
    before.update(finger)
    panel = page.locator('[data-station-preview][open]')
    expect(panel).to_be_visible()
    expect(panel.locator('#station-preview-title')).to_have_text('八丁堀')
    if SHOTS:
        page.screenshot(path=str(SHOTS/f'{width}-tap-preview.png'))
    page.go_back()
    expect(page.locator('[data-station-preview]')).to_have_count(0)
    page.wait_for_timeout(250)
    after = snapshot(page,outer)
    for key in ('route','leg','zoom','preview'):
        assert after[key] == before[key], (key,before,after)
    assert abs(after['outer']-before['outer']) <= 3, ('Back lost outer scroll',before,after)
    assert abs(after['inner']-before['inner']) <= 3, ('Back lost inner scroll',before,after)
    evidence.append({'width':width,'kind':'tap-and-browser-Back','before':before,'after':after,'pass':True})


def main():
    if SHOTS:
        SHOTS.mkdir(parents=True,exist_ok=True)
    evidence, failures = [], []
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/usr/bin/chromium'))
        for width in WIDTHS:
            ctx = browser.new_context(viewport={'width':width,'height':844},is_mobile=True,has_touch=True)
            page = ctx.new_page()
            page.set_default_timeout(15000)
            try:
                setup(page)
                outer = outer_handle(page)
                cdp = ctx.new_cdp_session(page)
                for kind in ('gutter','blank','label'):
                    for direction in ('down','up'):
                        try:
                            test_drag(page,outer,cdp,kind,direction,width,evidence)
                        except Exception as exc:
                            failures.append({'width':width,'kind':kind,'direction':direction,'error':str(exc)})
                try:
                    test_tap_back(page,outer,width,evidence)
                except Exception as exc:
                    failures.append({'width':width,'kind':'tap-and-browser-Back','error':str(exc)})
            except Exception as exc:
                failures.append({'width':width,'kind':'setup','error':str(exc)})
            finally:
                ctx.close()
        browser.close()
    result = {'base':BASE,'widths':WIDTHS,'expect_baseline':OLD,'evidence':evidence,'failures':failures}
    if SHOTS:
        (SHOTS/'results.json').write_text(json.dumps(result,ensure_ascii=False,indent=2)+'\n')
    print('RESULT '+json.dumps(result,ensure_ascii=False),flush=True)
    assert not failures, json.dumps(failures,ensure_ascii=False)
    print('PASS '+('old contrast reproduced' if OLD else 'outer/page swipe regression')+'; both directions, station-name drag, tap, browser Back',flush=True)


if __name__ == '__main__':
    main()
