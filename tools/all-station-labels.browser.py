#!/usr/bin/env python3
"""Real original map label QA; only read the chosen UI/application data.

BASE=http://127.0.0.1:4199/japan-train-reminder-rewrite/ \
  SHOTS=/tmp/all-station-labels WIDTHS=320,390 \
  python3 tools/all-station-labels.browser.py
Public Pages BASE works. CASES=weekday,holiday,transfer (default all).
WIDTHS accepts additional desktop/landscape widths; HEIGHT=844 is configurable.
SCREENSHOT=0 disables PNGs, not JSON evidence. WAIT_LABELS=8 bounds readiness;
CASE_TIMEOUT=65 and MAX_SECONDS=420 bound the entire run, including setup.
No shared browser, synthetic journeys, app edits, forced clicks or commits.
Fixtures choose actual original-map endpoints and explicitly offered services.
This certifies rendered selected stopping patterns, NOT live train schedules.
"""
import importlib.util
import json
import os
from pathlib import Path
import signal
import time
import traceback
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1]
BASE = os.getenv('BASE', 'http://127.0.0.1:4199/japan-train-reminder-rewrite/').rstrip('/') + '/'
SHOTS = Path(os.getenv('SHOTS', '/tmp/all-station-labels'))
WIDTHS = [int(v) for v in os.getenv('WIDTHS', '320,390').split(',')]
CASES = [v.strip() for v in os.getenv('CASES', 'weekday,holiday,transfer').split(',')]
HEIGHT = int(os.getenv('HEIGHT', '844'))
SCREENSHOT = os.getenv('SCREENSHOT', '1') != '0'
WAIT_LABELS = min(30, max(0.1, float(os.getenv('WAIT_LABELS', '8'))))
CASE_TIMEOUT = min(120, max(10, float(os.getenv('CASE_TIMEOUT', '65'))))
MAX_SECONDS = min(900, max(10, float(os.getenv('MAX_SECONDS', '420'))))
COUNTS = {'weekday': 12, 'holiday': 9, 'transfer': 15}
ROLE_TEXT = {'origin': '起點', 'destination': '目的地', 'transfer': '轉車', 'stop': ''}


def load(name, filename):
    spec = importlib.util.spec_from_file_location(name, ROOT / 'tools' / filename)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    module.BASE = BASE
    return module


direct = load('all_labels_direct', 'direct-journey-map.browser.py')
journey = load('all_labels_journey', 'journey-map.browser.py')
journey.swipe.BASE = journey.swipe.nav.BASE = BASE


def view(page):
    return page.locator('[data-station-preview][open]')


# Actual DOM rectangles, not app layout/geometry helpers or hidden station rows.
MEASURE = r'''map => {
 const box=e=>{const b=e.getBoundingClientRect();return {x:b.x,y:b.y,w:b.width,h:b.height}};
 const painted=e=>{if(!e)return false;for(let n=e;n&&n.nodeType===1;n=n.parentElement){
   const s=getComputedStyle(n);if(s.display==='none'||s.visibility!=='visible'||Number(s.opacity)===0||n.hidden)return false;
 }return e.getClientRects().length>0};
 const textBoxes=e=>{if(!e)return [];const walker=document.createTreeWalker(e,NodeFilter.SHOW_TEXT);let n,out=[];
 while(n=walker.nextNode()){if(!n.textContent.trim())continue;const r=document.createRange();r.selectNodeContents(n);
 out.push(...[...r.getClientRects()].map(b=>({x:b.x,y:b.y,w:b.width,h:b.height})));}return out};
 const labels=[...map.querySelectorAll('[data-journey-label]')].map(e=>{
   const name=e.querySelector('.journey-label-name'),role=e.querySelector('.journey-label-role');
   return {index:e.dataset.journeyLabel,role:e.dataset.role,text:e.innerText,
     name:name?.textContent,roleText:role?.textContent||'',box:box(e),painted:painted(e)&&painted(name),
     nameBoxes:textBoxes(name),roleBoxes:textBoxes(role),rolePainted:painted(role),
     fontSize:name?parseFloat(getComputedStyle(name).fontSize):0,
     active:!!name?.matches('.station-preview-pin-label')};
 });
 const markers=[...map.querySelectorAll('.journey-map-stop[data-index]')].map(e=>({
   index:e.dataset.index,name:e.dataset.name,role:e.dataset.role,box:box(e),painted:painted(e)}));
 const controls=[...map.querySelectorAll('.leaflet-control')].filter(painted).map(e=>({
   class:e.className,text:e.innerText,box:box(e)}));
 // Include controls positioned outside map DOM but visually laid over the map.
 const panel=map.closest('[data-station-preview]');
 for(const e of panel.querySelectorAll('button'))if(!map.contains(e)&&painted(e))controls.push({class:e.className,text:e.innerText,box:box(e)});
 const v=visualViewport;
 return {map:box(map),viewport:{x:v?.offsetLeft||0,y:v?.offsetTop||0,w:v?.width||innerWidth,h:v?.height||innerHeight},
   labels,markers,controls,mode:panel.dataset.journeyMap,title:panel.querySelector('h2')?.textContent};
}'''


def inside(a, b, tolerance=0.6):
    return a['w'] > 0 and a['h'] > 0 and a['x'] >= b['x']-tolerance and a['y'] >= b['y']-tolerance and a['x']+a['w'] <= b['x']+b['w']+tolerance and a['y']+a['h'] <= b['y']+b['h']+tolerance


def center_inside(a, b):
    x, y = a['x']+a['w']/2, a['y']+a['h']/2
    return a['w'] > 0 and a['h'] > 0 and b['x'] <= x <= b['x']+b['w'] and b['y'] <= y <= b['y']+b['h']


def overlap(a, b):
    # Ignore only subpixel rounding, not visibly intersecting backgrounds/text.
    return min(a['x']+a['w'], b['x']+b['w'])-max(a['x'], b['x']) > 0.6 and min(a['y']+a['h'], b['y']+b['h'])-max(a['y'], b['y']) > 0.6


def capture(page, case, width, phase, record):
    measurement = view(page).locator('.station-preview-map').evaluate(MEASURE)
    record.setdefault('phases', []).append({'phase': phase, **measurement})
    if SCREENSHOT:
        page.screenshot(path=str(SHOTS / f'{case}-{width}-{phase}.png'))
    return measurement


def check_labels(page, names, roles, selected, case, width, phase, record, overview=True):
    canvas = view(page).locator('.station-preview-map')
    canvas.scroll_into_view_if_needed()
    page.wait_for_timeout(450)
    m = capture(page, case, width, phase, record)
    issues = []
    if overview and m['mode'] != 'overview':
        issues.append(f'Expected overview, got {m["mode"]}')
    labels = m['labels']
    indices = [e['index'] for e in labels]
    if overview and (len(indices) != len(names) or set(indices) != {str(i) for i in range(len(names))}):
        issues.append(f'Unique indexed labels missing: {indices}; expected 0..{len(names)-1}')
    if len(indices) != len(set(indices)):
        issues.append(f'Duplicate label indexes: {indices}')
    if not overview:
        for marker in m['markers']:
            if center_inside(marker['box'], m['map']) and center_inside(marker['box'], m['viewport']) and marker['index'] not in indices:
                issues.append(f'Visible real marker {marker["index"]} has no indexed label')
    for e in labels:
        if e['index'] not in {str(i) for i in range(len(names))}:
            issues.append(f'Unknown label index {e["index"]}'); continue
        i = int(e['index'])
        marker = next((v for v in m['markers'] if v['index'] == e['index']), None)
        if not overview and marker and not (center_inside(marker['box'], m['map']) and center_inside(marker['box'], m['viewport'])):
            continue  # A zoomed/panned offscreen station should not have a visible label.
        if e['name'] != names[i] or names[i] not in (e['text'] or ''):
            issues.append(f'Wrong actual overlaid text at {i}: {e["name"]!r}, {e["text"]!r}; expected {names[i]!r}')
        if e['role'] != roles[i]:
            issues.append(f'Role lost/incorrect at {i}: {e["role"]}; expected {roles[i]}')
        if ROLE_TEXT[roles[i]] and (e['roleText'].strip() != ROLE_TEXT[roles[i]] or not e['rolePainted'] or not e['roleBoxes']):
            issues.append(f'Role is not visible exact real text at {i}: {e["roleText"]!r}')
        if not e['painted'] or not e['nameBoxes'] or e['fontSize'] < 11:
            issues.append(f'Unpainted/missing/too-small name at {i}: font={e["fontSize"]}')
        # Overview: all labels fully visible. Zoom/pan: inspect visible labels only;
        # clipping offscreen stations is normal and is not reported as a failure.
        visible = inside(e['box'], m['map']) and inside(e['box'], m['viewport'])
        if not visible:
            issues.append(f'Label {i} clipped/offscreen: {e["box"]}')
        if visible:
            for b in e['nameBoxes'] + e['roleBoxes']:
                if not inside(b, m['map']) or not inside(b, m['viewport']):
                    issues.append(f'Real text box clipped at {i}: {b}')
            for control in m['controls']:
                if overlap(e['box'], control['box']):
                    issues.append(f'Label {i} overlaps control {control["class"]}: {control["text"]}')
            for marker in m['markers']:
                if marker['painted'] and overlap(e['box'], marker['box']):
                    issues.append(f'Label {i} overlaps actual marker {marker["index"]}')
    for a, first in enumerate(labels):
        for second in labels[a+1:]:
            if overlap(first['box'], second['box']) and (overview or (inside(first['box'], m['map']) and inside(second['box'], m['map']))):
                issues.append(f'Labels {first["index"]}/{second["index"]} overlap')
    active = [e['index'] for e in labels if e['active']]
    if overview and active != [str(selected)]:
        issues.append(f'Active name span selector does not identify selected index: {active}, expected {selected}')
    if overview:
        for marker in m['markers']:
            if not marker['painted'] or not inside(marker['box'], m['map']) or not inside(marker['box'], m['viewport']):
                issues.append(f'Actual map marker {marker["index"]} clipped/unpainted')
    record.setdefault('issues', []).extend({'phase': phase, 'message': v} for v in issues)
    # Keep testing interactions to collect more than the first layout failure.
    return m


def setup(page, case):
    if case == 'transfer':
        journey.swipe.setup(page)
        names = page.locator('[data-auto-route-station]').evaluate_all('(es)=>es.map(e=>e.dataset.autoRouteStation)')
        assert names == journey.swipe.NAMES and len(names) == COUNTS[case], names
        before = journey.state(page)
        selected = names.index('秋葉原')
        page.locator('[data-auto-route-station="秋葉原"]').tap()
    else:
        direct.SERVICE_ID = f'jre-chuo-rapid-{case}-tokyo-mitaka'
        direct.setup(page)
        names = page.locator('[data-journey-stops] button').all_text_contents()
        assert len(names) == COUNTS[case], (case, names)
        before = direct.snapshot(page)
        direct.visible_action(page).tap()
        selected = 0
    expect(view(page)).to_have_attribute('data-journey-drawn', 'yes', timeout=20000)
    expect(view(page).locator('.journey-map-stop')).to_have_count(len(names))
    actual = page.evaluate('window.JTRStationPreview.station.journey.stops.map(s=>s.name)')
    assert actual == names, ('chosen UI and actual journey differ', actual, names)
    if case != 'transfer':
        direct.catalog_segment(page, page.evaluate('window.JTRStationPreview.station.journey'))
    markers = view(page).locator('.journey-map-stop').evaluate_all('(es)=>es.map(e=>({index:e.dataset.index,name:e.dataset.name,role:e.dataset.role})).sort((a,b)=>+a.index-+b.index)')
    assert [m['index'] for m in markers] == [str(i) for i in range(len(names))], markers
    assert [m['name'] for m in markers] == names, markers
    roles = [m['role'] for m in markers]
    expected_roles = ['origin'] + ['transfer' if case == 'transfer' and n == '秋葉原' else 'stop' for n in names[1:-1]] + ['destination']
    assert roles == expected_roles, ('incorrect actual marker endpoint/transfer roles', roles, expected_roles)
    selected = page.evaluate('window.JTRStationPreview.station.journey.index')
    assert isinstance(selected, int) and 0 <= selected < len(names), selected
    return names, roles, selected, before


def unchanged(page, case, before):
    if case == 'transfer':
        journey.unchanged(page, before)
    else:
        assert direct.snapshot(page) == before, 'Map changed chosen trip/reminder/GPS'


def tap_marker(page, index, name):
    marker = view(page).locator(f'.journey-map-stop[data-index="{index}"]')
    b = marker.bounding_box()
    assert b, f'No real hit box for marker {index}'
    page.touchscreen.tap(b['x']+b['width']/2, b['y']+b['height']/2)
    expect(view(page).locator('h2')).to_have_text(name)
    assert page.evaluate('window.JTRStationPreview.station.journey.index') == index


def exercise(page, case, width, record):
    names, roles, selected, before = setup(page, case)
    record.update({'names': names, 'roles': roles, 'initialSelected': selected})
    # Finite candidate-readiness wait only. No polling/reloading modified assets.
    try:
        expect(view(page).locator('.station-preview-map [data-journey-label]')).to_have_count(len(names), timeout=WAIT_LABELS*1000)
    except Exception:
        capture(page, case, width, 'labels-not-ready', record)
        raise AssertionError('Label contract not ready within WAIT_LABELS; this is a live UI failure, not synthetic fixture proof')
    check_labels(page, names, roles, selected, case, width, 'initial', record)
    unchanged(page, case, before)
    history = page.evaluate('history.length')
    targets = list(dict.fromkeys([len(names)//2, 0, names.index('秋葉原') if case == 'transfer' else len(names)-1, len(names)-1]))
    for index in targets:
        tap_marker(page, index, names[index])
        check_labels(page, names, roles, index, case, width, f'tap-{index}', record)
        unchanged(page, case, before)
        assert page.evaluate('history.length') == history, 'Selecting marker added navigation history'
    # Actual Leaflet UI zoom and drag. No app map methods or fake event dispatch.
    canvas = view(page).locator('.station-preview-map')
    zoom = canvas.locator('.leaflet-control-zoom-in')
    expect(zoom).to_be_visible()
    before_zoom = canvas.locator('.journey-map-stop').evaluate_all('(es)=>es.map(e=>{const b=e.getBoundingClientRect();return [b.x,b.y]})')
    zoom.tap()
    page.wait_for_timeout(450)
    after_zoom = canvas.locator('.journey-map-stop').evaluate_all('(es)=>es.map(e=>{const b=e.getBoundingClientRect();return [b.x,b.y]})')
    assert before_zoom != after_zoom, 'Zoom in control did not move actual marker geometry'
    capture(page, case, width, 'zoom-in', record)
    b = canvas.bounding_box()
    x, y = b['x']+b['width']*.5, b['y']+b['height']*.55
    page.mouse.move(x, y)
    page.mouse.down()
    page.mouse.move(x+55, y+35, steps=12)
    page.mouse.up()
    page.wait_for_timeout(500)
    after_pan = canvas.locator('.journey-map-stop').evaluate_all('(es)=>es.map(e=>{const b=e.getBoundingClientRect();return [b.x,b.y]})')
    assert after_pan != after_zoom, 'Real drag did not pan actual marker geometry'
    check_labels(page, names, roles, targets[-1], case, width, 'pan', record, overview=False)
    view(page).locator('[data-journey-map-fit]').tap()
    expect(view(page)).to_have_attribute('data-journey-map', 'overview')
    check_labels(page, names, roles, targets[-1], case, width, 'return-full-route', record)
    unchanged(page, case, before)
    if width == WIDTHS[0]:
        page.go_back()
    else:
        view(page).locator('[data-station-preview-back]').tap()
    expect(page.locator('[data-station-preview]')).to_have_count(0)
    unchanged(page, case, before)
    record['returned'] = True


def deadline(signum, frame):
    raise TimeoutError('Bounded case/run deadline reached')


def main():
    assert CASES and all(c in COUNTS for c in CASES), f'Unknown CASES: {CASES}'
    SHOTS.mkdir(parents=True, exist_ok=True)
    report = {'base': BASE, 'widths': WIDTHS, 'cases': CASES, 'results': [], 'failures': [],
              'scope': 'Actual chosen original-map journey; viewport DOM text/boxes, not live timetable certification'}
    start = time.monotonic()
    signal.signal(signal.SIGALRM, deadline)
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH', '/usr/bin/chromium'))
        try:
            for width in WIDTHS:
                for case in CASES:
                    remaining = MAX_SECONDS-(time.monotonic()-start)
                    if remaining <= 0:
                        report['failures'].append({'case': case, 'width': width, 'error': 'Run deadline; case NOT executed'})
                        continue
                    context = browser.new_context(viewport={'width': width, 'height': HEIGHT}, is_mobile=width < 768, has_touch=True)
                    context.add_init_script(direct.MOCK if case != 'transfer' else journey.nav.MOCK)
                    page = context.new_page()
                    page.set_default_timeout(10000)
                    errors = []
                    page.on('pageerror', lambda e: errors.append(str(e)))
                    record = {'case': case, 'width': width}
                    signal.setitimer(signal.ITIMER_REAL, min(CASE_TIMEOUT, remaining))
                    try:
                        exercise(page, case, width, record)
                        assert not errors, ('JavaScript errors', errors)
                        assert not record.get('issues'), json.dumps(record['issues'], ensure_ascii=False)
                        record['pass'] = True
                        print(f'PASS {case} {width}: {len(record["names"])} actual station labels; taps, roles, zoom/pan, full route, Back', flush=True)
                    except Exception as exc:
                        record.update({'pass': False, 'error': str(exc), 'traceback': traceback.format_exc(), 'pageerrors': errors})
                        report['failures'].append({'case': case, 'width': width, 'error': str(exc), 'issues': record.get('issues', [])})
                        print(f'FAIL {case} {width}: {exc}', flush=True)
                    finally:
                        signal.setitimer(signal.ITIMER_REAL, 0)
                        if not record.get('pass'):
                            try:
                                record['failureDOM'] = journey.diagnostics(page)
                                capture(page, case, width, 'failure', record)
                            except Exception as exc:
                                record['diagnosticError'] = str(exc)
                        report['results'].append(record)
                        (SHOTS / 'results.json').write_text(json.dumps(report, ensure_ascii=False, indent=2)+'\n')
                        context.close()
        finally:
            signal.setitimer(signal.ITIMER_REAL, 0)
            browser.close()
    report['elapsedSeconds'] = round(time.monotonic()-start, 2)
    (SHOTS / 'results.json').write_text(json.dumps(report, ensure_ascii=False, indent=2)+'\n')
    print('RESULT '+json.dumps({'base': BASE, 'passed': sum(r.get('pass', False) for r in report['results']),
                              'failed': len(report['failures']), 'evidence': str(SHOTS / 'results.json'),
                              'elapsedSeconds': report['elapsedSeconds']}, ensure_ascii=False), flush=True)
    if report['failures']:
        raise SystemExit(1)


if __name__ == '__main__':
    main()
