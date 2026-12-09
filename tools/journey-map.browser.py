#!/usr/bin/env python3
"""Independent live-UI itinerary-map regression; never inject a journey or geometry.

BASE=http://127.0.0.1:4199/japan-train-reminder-rewrite/ \
WIDTHS=390,320 SHOTS=/tmp/journey-map-candidate python3 tools/journey-map.browser.py
Public BASE is supported. CASES=screenshot,transfer,proposed,offline,active selects
cases (default all); each case gets a private fresh Chromium context. The first
route uses diagram-page-swipe.setup; the second uses diagram-navigation.setup.
Offline aborts real geometry/tile requests, not route data or app responses.
GPS uses diagram-navigation's stationary API mock; active runs a real alternate
route when necessary. No app edits, geometry unit-test duplication, shared Web
browser state, forced clicks, synthetic route payloads, or candidate waiting.
Failures always include live DOM diagnostics; SHOTS saves screenshots and JSON.
"""
import importlib.util
import json
import os
from pathlib import Path
import re
import traceback
from browser_compat import enter_japan_picker, open_picker, transfer_options, apply_route, reveal, start_reminder, reminder_control
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1]
BASE = os.getenv('BASE', 'http://127.0.0.1:4199/japan-train-reminder-rewrite/').rstrip('/') + '/'
WIDTHS = [int(x) for x in os.getenv('WIDTHS', '390,320').split(',')]
CASES = os.getenv('CASES', 'screenshot,transfer,proposed,offline,active').split(',')
SHOTS = Path(os.environ['SHOTS']) if os.getenv('SHOTS') else None


def load(name, filename):
    spec = importlib.util.spec_from_file_location(name, ROOT / 'tools' / filename)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    module.BASE = BASE
    return module


nav = load('journey_nav', 'diagram-navigation.browser.py')
swipe = load('journey_swipe', 'diagram-page-swipe.browser.py')
swipe.nav.BASE = BASE


def state(page):
    # DOM and the GPS API spy are read-only; do not consult app geometry helpers.
    return page.evaluate('''()=>({
      route:[...document.querySelectorAll('[data-auto-route-station]')].map(e=>e.dataset.autoRouteStation),
      leg:document.querySelector('[data-auto-route="current"]')?.textContent,
      inputs:[...document.querySelectorAll('[data-destination-input]')].map(e=>e.value),
      ride:document.querySelector('[data-ride]')?.dataset.ride,
      next:document.querySelector('[data-next]')?.textContent,
      remaining:document.querySelector('[data-remaining]')?.textContent,
      alert:[...document.querySelectorAll('[data-alert]')].map(e=>e.textContent),
      here:[...document.querySelectorAll('[data-flow-here]')].map(e=>e.dataset.flowHere),
      watch:window.fixLog,scroll:scrollY,
      diagram:[...document.querySelectorAll('.auto-route-viewport')].map(e=>[e.scrollTop,e.scrollLeft])
    })''')


def unchanged(page, before, scroll=False):
    after = state(page)
    for key in before:
        if key in ('scroll', 'diagram') and not scroll:
            continue
        if key == 'scroll':
            assert abs(after[key] - before[key]) <= 3, (key, before, after)
        elif key == 'diagram':
            assert len(after[key]) == len(before[key]) and all(
                abs(a-b) <= 3 for aa, bb in zip(after[key], before[key]) for a, b in zip(aa, bb)), (key, before, after)
        else:
            assert after[key] == before[key], (key, before, after)


def panel(page):
    return page.locator('[data-station-preview][open]')


def identity(page, names, index):
    view = panel(page)
    name = names[index]
    expect(view).to_have_attribute('data-station-preview', name)
    expect(view.locator('#station-preview-title')).to_have_text(name)
    expect(view.locator('.station-preview-pin-label')).to_have_text(name)
    expect(view.locator('.station-preview-position')).to_have_text(f'行程第 {index+1} / {len(names)} 站')
    expect(view.locator('.station-preview-trip')).to_have_text(f'{names[0]} → {names[-1]}')
    selected = view.locator('.journey-map-stop').evaluate_all('''es=>es.filter(e=>
      e.classList.contains('is-selected') || e.classList.contains('selected') ||
      e.getAttribute('aria-pressed')==='true' ||
      e.getAttribute('aria-current')==='true' || e.getAttribute('data-selected')==='true'
    ).map(e=>({index:e.dataset.index,name:e.dataset.name}))''')
    assert selected == [{'index': str(index), 'name': name}], ('selected marker', selected, index, name)
    if index == 0:
        expect(view.locator('[data-station-preview-previous]')).to_be_disabled()
    else:
        expect(view.locator('[data-station-preview-previous]')).to_contain_text(names[index-1])
    if index == len(names)-1:
        expect(view.locator('[data-station-preview-next]')).to_be_disabled()
    else:
        expect(view.locator('[data-station-preview-next]')).to_contain_text(names[index+1])


def framing(page):
    canvas = panel(page).locator('.station-preview-map')
    canvas.scroll_into_view_if_needed()
    page.wait_for_timeout(400)
    result = canvas.evaluate('''map=>{
      const r=map.getBoundingClientRect(), v=visualViewport;
      const points=[...map.querySelectorAll('.journey-map-stop')].map(e=>{
        const b=e.getBoundingClientRect(),x=b.x+b.width/2,y=b.y+b.height/2;
        const hit=document.elementFromPoint(x,y);
        const s=getComputedStyle(e);
        return {index:e.dataset.index,name:e.dataset.name,x,y,width:b.width,height:b.height,
          painted:s.display!=='none'&&s.visibility!=='hidden'&&Number(s.opacity)>0,
          within:x>=r.left&&x<=r.right&&y>=r.top&&y<=r.bottom,
          screen:x>=0&&x<=v.width&&y>=0&&y<=v.height,
          hit:!!hit&&map.contains(hit)};
      });return {map:{x:r.x,y:r.y,width:r.width,height:r.height},points};
    }''')
    assert result['points'], ('no visible markers', result)
    assert all(p['painted'] and p['width'] > 0 and p['height'] > 0 and p['within'] and p['screen'] and p['hit']
               for p in result['points']), ('not true visible all-station framing', result)
    return result


def map_contract(page, names, legs, offline=False):
    view = panel(page)
    expect(view).to_have_attribute('data-journey-map', 'overview', timeout=5000)
    expect(view.locator('.station-preview-map')).to_be_visible()
    expect(view.locator('.journey-map-stop')).to_have_count(len(names))
    markers = view.locator('.journey-map-stop').evaluate_all('(es)=>es.map(e=>({tag:e.tagName,index:e.dataset.index,name:e.dataset.name}))')
    # Painting selected rings last is legitimate; data-index defines trip order.
    markers.sort(key=lambda marker: int(marker['index']))
    assert markers == [{'tag': 'path', 'index': str(i), 'name': name} for i, name in enumerate(names)], ('ordered unique SVG station paths', markers)
    # Async official geometry may replace explicitly labelled guide paths.
    expect(view.locator('.journey-map-track').first).to_be_attached(timeout=10000)
    if offline:
        page.wait_for_timeout(600)
    tracks = view.locator('.journey-map-track').evaluate_all('(es)=>es.map(e=>({leg:e.dataset.leg,kind:e.dataset.kind,d:e.getAttribute("d")}))')
    styles = view.locator('.journey-map-track').evaluate_all('''es=>es.map(e=>({kind:e.dataset.kind,
      dash:getComputedStyle(e).strokeDasharray,opacity:getComputedStyle(e).opacity,
      stroke:getComputedStyle(e).stroke}))''')
    assert all(s['stroke'] != 'none' and float(s['opacity']) > 0 and
               (s['dash'] != 'none' if s['kind'] == 'guide' else s['dash'] == 'none')
               for s in styles), ('track/guide visible style distinction', styles)
    assert tracks and {t['leg'] for t in tracks} == {str(i) for i in range(legs)}, ('journey legs only', tracks)
    tones = view.locator('.journey-legend-leg i').evaluate_all('(es)=>es.map(e=>getComputedStyle(e).backgroundColor)')
    assert len(set(tones))==legs, ('legs visually indistinguishable',tones)
    assert all(t['kind'] in ('track', 'guide') and t['d'] for t in tracks), ('unclassified/empty journey line', tracks)
    if offline:
        assert all(t['kind'] == 'guide' for t in tracks), ('missing geometry falsely labelled official track', tracks)
    # A full-line or nearby-line overlay must not survive behind journey tracks.
    # White casings are allowed ONLY with an identical classified journey path;
    # explicitly marked transfer walks are journey connections, not extra rail.
    extras = view.locator('.station-preview-map svg.leaflet-zoom-animated path').evaluate_all('''es=>{
      const tracks=es.filter(e=>e.classList.contains('journey-map-track')).map(e=>e.getAttribute('d'));
      return es.filter(e=>!e.classList.contains('journey-map-stop')&&
        !e.classList.contains('journey-map-track')&&!e.classList.contains('journey-map-walk')&&
        !(e.getAttribute('stroke')==='#fff'&&tracks.includes(e.getAttribute('d')))
      ).map(e=>({class:e.getAttribute('class'),d:e.getAttribute('d')}));}''')
    assert not extras, ('nonjourney SVG paths', extras)
    assert view.locator('.journey-map-walk').count() <= legs-1, 'extra transfer connections'
    expect(view.locator('.journey-map-legend')).to_be_visible()
    expect(view.locator('.journey-map-legend')).to_contain_text(names[0])
    expect(view.locator('.journey-map-legend')).to_contain_text(names[-1])
    if offline:
        expect(view.locator('.station-preview-status')).to_contain_text(re.compile('示意|直線|guide', re.I))
        expect(view.locator('.station-preview-status')).to_contain_text('底圖暫時未能載入')
    expect(view.locator('[data-journey-map-fit]')).to_be_visible()
    expect(view.locator('[data-station-preview-center]')).to_be_visible()
    return {'markers': markers, 'tracks': tracks, 'framing': framing(page)}


def real_setup(page, case):
    if case == 'screenshot':
        swipe.setup(page)
        return swipe.NAMES, 2, False
    if case == 'proposed':
        page.goto(BASE, wait_until='networkidle', timeout=45000)
        enter_japan_picker(page)
        frame = nav.map_frame(page)
        nav.choose_map_station(frame, '湯島', '#pick-origin')
        nav.choose_map_station(frame, '広尾', '#pick-destination')
        expect(page.locator('.station-map-dialog')).to_have_count(0)
        transfer_options(page)
        if page.locator('[data-simple-route-start]').count():
            expect(page.locator('[data-auto-route=options] .simple-route-proposal').first.locator('[data-open-journey-map]')).to_be_visible()
        else:
            expect(page.locator('[data-auto-route="options"] [data-auto-route-station]')).to_have_count(10)
        expect(page.locator('[data-auto-route="active"]')).to_have_count(0)
        return nav.EXPECTED, 2, False
    assert nav.setup(page), 'real 湯島 → 霞ヶ関 → 広尾 route unavailable'
    if case == 'active':
        ready = reminder_control(page, '.dock [data-gps="ready"]')
        if not ready.count() or not ready.is_enabled():
            nav.alternate_setup(page)
            names = page.locator('[data-auto-route-station]').evaluate_all('(es)=>es.map(e=>e.dataset.autoRouteStation)')
        else:
            names = nav.EXPECTED
        start_reminder(page, '.dock [data-gps="ready"]')
        expect(page.locator('[data-ride="on"]')).to_be_visible()
        assert page.evaluate('fixLog.some(e=>e.start)'), 'no real GPS watcher started'
        if names == nav.EXPECTED:
            nav.reach_alert(page)
        return names, 2, True
    return nav.EXPECTED, 2, False


def exercise(page, case, width):
    names, legs, running = real_setup(page, case)
    scope = '[data-auto-route="options"] ' if case == 'proposed' else ''
    initial = len(names)//2
    row = page.locator(f'{scope}[data-auto-route-station="{names[initial]}"]')
    proposed_card = case == 'proposed' and not row.count()
    if proposed_card:
        row = page.locator('[data-auto-route=options] .simple-route-proposal').first.locator('[data-open-journey-map]')
    row.scroll_into_view_if_needed()
    page.wait_for_timeout(120)
    before = state(page)
    # Playwright tap may scroll a partly-obscured row *after* scroll_into_view.
    # Compare Back to the actual input point, not the state before that scroll.
    page.evaluate("window.jtrBeforeTap=null;window.addEventListener('pointerdown',()=>{window.jtrBeforeTap={scroll:scrollY,diagram:[...document.querySelectorAll('.auto-route-viewport')].map(e=>[e.scrollTop,e.scrollLeft])}},{capture:true,once:true})")
    row.tap()
    finger = page.evaluate('window.jtrBeforeTap')
    assert finger is not None, 'no real pointer input on the row'
    before.update(finger)
    expect(panel(page)).to_be_visible()
    evidence = map_contract(page, names, legs, case == 'offline')
    if proposed_card:
        panel(page).locator(f'.journey-map-stop[data-index="{initial}"]').tap()
    identity(page, names, initial)
    unchanged(page, before)
    if case == 'proposed':
        # It may be mapped, but it is not the applied itinerary.
        applied = re.compile(r'已套用|已应用|已應用|已選行程|applied (?:trip|journey|route)', re.I)
        assert not applied.search(panel(page).inner_text()), 'proposed route labelled applied'
        assert not applied.search(panel(page).locator('.station-preview-journey').get_attribute('aria-label') or ''), 'proposed route accessible label says applied'
    length = page.evaluate('history.length')
    for index in (0, names.index('秋葉原') if '秋葉原' in names else names.index('霞ヶ関') if '霞ヶ関' in names else names.index('五反田'), len(names)-1):
        marker = panel(page).locator(f'.journey-map-stop[data-index="{index}"]')
        # Real hit testing/tap on circle-shaped SVG path, not handler invocation.
        box = marker.bounding_box()
        assert box, ('missing marker hit box', index)
        page.touchscreen.tap(box['x']+box['width']/2, box['y']+box['height']/2)
        identity(page, names, index)
        expect(panel(page)).to_have_attribute('data-journey-map', 'overview')
        if index == 0:
            expect(panel(page).locator('.station-preview-role')).to_contain_text('上車')
        elif index == len(names)-1:
            expect(panel(page).locator('.station-preview-role')).to_contain_text('落車')
        else:
            expect(panel(page).locator('.station-preview-role')).to_contain_text('轉車')
            expect(panel(page).locator('.station-preview-line-change')).to_contain_text('轉線')
        framing(page)
        unchanged(page, before)
        assert page.evaluate('history.length') == length, 'marker tap pushed extra history entry'
    # Real keyboard focus and Enter use the map marker's accessible control.
    focus_index = 2
    marker = panel(page).locator(f'.journey-map-stop[data-index="{focus_index}"]')
    marker.focus()
    expect(marker).to_be_focused()
    marker.press('Enter')
    identity(page, names, focus_index)
    unchanged(page, before)
    panel(page).locator('[data-station-preview-center]').tap()
    expect(panel(page)).to_have_attribute('data-journey-map', 'station')
    identity(page, names, focus_index)
    panel(page).locator('[data-journey-map-fit]').tap()
    expect(panel(page)).to_have_attribute('data-journey-map', 'overview')
    evidence['refit'] = framing(page)
    identity(page, names, focus_index)
    if SHOTS:
        page.screenshot(path=str(SHOTS / f'{case}-{width}-overview.png'))
    panel(page).locator('[data-station-preview-next]').tap()
    identity(page, names, focus_index+1)
    panel(page).locator('[data-station-preview-previous]').tap()
    identity(page, names, focus_index)
    unchanged(page, before)
    assert page.evaluate('history.length') == length, 'preview controls pushed extra history'
    page.go_back()  # One browser Back, not repeatedly unwinding marker selection.
    expect(page.locator('[data-station-preview]')).to_have_count(0)
    page.wait_for_timeout(180)
    expect(row).to_be_visible()
    unchanged(page, before, scroll=True)
    page.go_forward()
    expect(panel(page)).to_be_visible()
    identity(page, names, focus_index)
    unchanged(page, before)
    panel(page).locator('[data-station-preview-back]').tap()
    expect(page.locator('[data-station-preview]')).to_have_count(0)
    page.wait_for_timeout(180)
    unchanged(page, before, scroll=True)
    if running:
        expect(page.locator('[data-ride="on"]')).to_be_visible()
        assert state(page)['watch'] == before['watch'], 'map navigation changed GPS watcher lifecycle'
    if SHOTS:
        page.screenshot(path=str(SHOTS / f'{case}-{width}-returned.png'))
    evidence.update({'names': names, 'running': running, 'before': before, 'after': state(page), 'pass': True})
    return evidence


def diagnostics(page):
    try:
        return page.evaluate('''()=>({url:location.href,title:document.title,
          previews:[...document.querySelectorAll('[data-station-preview]')].map(e=>({
            name:e.dataset.stationPreview,mode:e.dataset.journeyMap,text:e.innerText,
            markers:e.querySelectorAll('.journey-map-stop').length,tracks:e.querySelectorAll('.journey-map-track').length})),
          route:[...document.querySelectorAll('[data-auto-route-station]')].map(e=>e.dataset.autoRouteStation)})''')
    except Exception as exc:
        return {'diagnostic_error': str(exc)}


def main():
    if SHOTS:
        SHOTS.mkdir(parents=True, exist_ok=True)
    results, failures = [], []
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH', '/usr/bin/chromium'))
        for width in WIDTHS:
            for case in CASES:
                ctx = browser.new_context(viewport={'width': width, 'height': 844}, is_mobile=True, has_touch=True)
                ctx.add_init_script(nav.MOCK)
                if case == 'offline':
                    ctx.route('**/data/official-geometry/**', lambda route: route.abort())
                    ctx.route('**/data/official-geometry-region/**', lambda route: route.abort())
                    ctx.route('**/data/osm-derived/**', lambda route: route.abort())
                    ctx.route('https://*.tile.openstreetmap.org/**', lambda route: route.abort())
                    ctx.route('https://tiles.openfreemap.org/**', lambda route: route.abort())
                page = ctx.new_page()
                page.set_default_timeout(15000)
                errors = []
                page.on('pageerror', lambda e: errors.append(str(e)))
                try:
                    evidence = exercise(page, case, width)
                    assert not errors, errors
                    results.append({'case': case, 'width': width, **evidence})
                    print(f'PASS {case} {width}', flush=True)
                except Exception as exc:
                    failure = {'case': case, 'width': width, 'error': str(exc), 'traceback': traceback.format_exc(), 'pageerrors': errors, 'dom': diagnostics(page)}
                    failures.append(failure)
                    print('FAIL '+json.dumps(failure, ensure_ascii=False), flush=True)
                    if SHOTS:
                        try:
                            page.screenshot(path=str(SHOTS / f'{case}-{width}-failure.png'))
                        except Exception:
                            pass
                finally:
                    ctx.close()
        browser.close()
    report = {'base': BASE, 'widths': WIDTHS, 'cases': CASES, 'results': results, 'failures': failures,
              'direct': 'Single-line trials are covered separately by direct-journey-map.browser.py.'}
    if SHOTS:
        (SHOTS / 'results.json').write_text(json.dumps(report, ensure_ascii=False, indent=2)+'\n')
    print('RESULT '+json.dumps(report, ensure_ascii=False), flush=True)
    assert not failures, f'{len(failures)} live journey-map case(s) failed; see RESULT/SHOTS diagnostics'


if __name__ == '__main__':
    main()
