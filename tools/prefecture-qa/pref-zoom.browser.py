#!/usr/bin/env python3
"""Real nested-iframe mobile QA; no app state, events, or fetches are injected.

BASE=http://localhost:3000 QA=/tmp/jtr-pref-zoom python3 tools/prefecture-qa/pref-zoom.browser.py
BASE must be an origin (host only), including for production. CASES defaults to
labels,gestures,buttons,webkit. Chromium uses real CDP touch sequences in PAGE
coordinates, translated from the map frame. WebKit uses Playwright touch taps
and optional zoom buttons; it does not claim multi-touch coverage. QA contains
screenshots, traces and evidence.json. A missing WebKit installation is reported
as skipped; failures in an installed WebKit browser fail the suite.
"""
import json
import math
import os
import traceback
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import expect, sync_playwright

BASE = os.getenv('BASE', 'http://localhost:3000').rstrip('/')
parsed = urlsplit(BASE)
assert parsed.scheme in ('http', 'https') and parsed.netloc and parsed.path in ('', '/'), 'BASE must be an origin, not an app path'
APP = BASE + '/japan-train-reminder-rewrite/?open=jp'
QA = Path(os.getenv('QA', '/tmp/jtr-pref-zoom'))
CASES = [x.strip() for x in os.getenv('CASES', 'labels,gestures,buttons,webkit').split(',') if x.strip()]
PREFS = dict(zip((f'{i:02}' for i in range(1, 48)), ('北海道 青森縣 岩手縣 宮城縣 秋田縣 山形縣 福島縣 茨城縣 栃木縣 群馬縣 埼玉縣 千葉縣 東京都 神奈川縣 新潟縣 富山縣 石川縣 福井縣 山梨縣 長野縣 岐阜縣 靜岡縣 愛知縣 三重縣 滋賀縣 京都府 大阪府 兵庫縣 奈良縣 和歌山縣 鳥取縣 島根縣 岡山縣 廣島縣 山口縣 德島縣 香川縣 愛媛縣 高知縣 福岡縣 佐賀縣 長崎縣 熊本縣 大分縣 宮崎縣 鹿兒島縣 沖繩縣').split()))
expect.set_options(timeout=15000)

# Read-only geometry. getBBox is transformed into root SVG coordinates, removing
# viewport pan/zoom while preserving individual label transforms.
LABELS = r'''() => {
 const root=document.querySelector('#jp-pref-figure svg');
 const rootInv=root.getScreenCTM().inverse();
 return [...root.querySelectorAll('[data-pref-code]')].map(g=>{
  const names=[...g.querySelectorAll('.pref-name')],t=names[0];
  if(!t)return {code:g.dataset.prefCode,count:0};
  const b=t.getBBox(),m=rootInv.multiply(t.getScreenCTM());
  const corners=[[b.x,b.y],[b.x+b.width,b.y],[b.x,b.y+b.height],[b.x+b.width,b.y+b.height]].map(([x,y])=>new DOMPoint(x,y).matrixTransform(m));
  const r=t.getBoundingClientRect(),s=getComputedStyle(t),x=r.x+r.width/2,y=r.y+r.height/2;
  const hit=document.elementFromPoint(x,y),owner=hit&&hit.closest('[data-pref-code]');
  return {code:g.dataset.prefCode,count:names.length,tag:t.localName,namespace:t.namespaceURI,
   text:t.textContent.trim(),aria:g.getAttribute('aria-label'),display:s.display,visibility:s.visibility,opacity:s.opacity,fill:s.fill,
   box:{x:Math.min(...corners.map(p=>p.x)),y:Math.min(...corners.map(p=>p.y)),right:Math.max(...corners.map(p=>p.x)),bottom:Math.max(...corners.map(p=>p.y))},
   screen:{x:r.x,y:r.y,width:r.width,height:r.height},fontPx:parseFloat(s.fontSize)*Math.hypot(t.getScreenCTM().a,t.getScreenCTM().b),
   center:{x,y},inViewport:r.x>=0&&r.y>=0&&r.right<=innerWidth&&r.bottom<=innerHeight,
   hitCode:owner&&owner.dataset.prefCode,hitTag:hit&&hit.localName};
 });
}'''

# Sample actual painted path interiors, never a bounding-box centre or invisible
# hit rectangle. document.elementFromPoint must return that exact SVG path.
LAND = r'''paths => {
 let best=null,score=-1;
 for(const path of paths){
  const r=path.getBoundingClientRect(),inv=path.getScreenCTM().inverse();
  const valid=(x,y)=>x>1&&y>1&&x<innerWidth-1&&y<innerHeight-1&&path.isPointInFill(new DOMPoint(x,y).matrixTransform(inv))&&document.elementFromPoint(x,y)===path;
  const step=Math.max(.8,Math.min(r.width,r.height)/35);
  for(let y=Math.max(1,r.top)+step/2;y<Math.min(innerHeight-1,r.bottom);y+=step)
   for(let x=Math.max(1,r.left)+step/2;x<Math.min(innerWidth-1,r.right);x+=step){
    if(!valid(x,y))continue;
    let margin=0;
    for(let d=1;d<=12;d++){if(![[d,0],[-d,0],[0,d],[0,-d]].every(([dx,dy])=>valid(x+dx,y+dy)))break;margin=d;}
    if(margin>score){score=margin;best={x,y,margin,code:path.closest('[data-pref-code]').dataset.prefCode,hitTag:'path'};}
   }
 }
 return best;
}'''


class Check:
    def __init__(self, browser, case, webkit=False):
        self.case, self.webkit = case, webkit
        self.context = browser.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, is_mobile=True, has_touch=True)
        self.context.tracing.start(screenshots=True, snapshots=True, sources=False)
        self.page = self.context.new_page()
        self.page.set_default_timeout(20000)
        self.errors, self.console, self.bad = [], [], []
        self.page.on('pageerror', lambda e: self.errors.append(str(e)))
        self.page.on('console', lambda m: self.console.append({'type': m.type, 'text': m.text}) if m.type in ('error', 'warning') else None)
        self.context.on('response', lambda r: self.bad.append({'url': r.url, 'status': r.status}) if r.status >= 400 else None)
        self.cdp = None if webkit else self.context.new_cdp_session(self.page)
        self.result = {'case': case, 'url': APP, 'browser': browser.version, 'passed': False, 'phases': {}, 'touches': []}
        self.frame = None

    def open(self):
        self.page.goto(APP, wait_until='domcontentloaded')
        expect(self.page.locator('[data-map-open]:visible')).to_have_count(1)
        self.page.locator('[data-map-open]:visible').tap()
        expect(self.page.locator('dialog[open] iframe')).to_have_count(1)
        for _ in range(300):
            found = [f for f in self.page.frames if f.locator('#jp-pref-figure svg').count()]
            if found:
                self.frame = found[0]
                break
            self.page.wait_for_timeout(100)
        assert self.frame, 'Prefecture SVG did not load'
        assert self.frame.parent_frame and self.frame.parent_frame.parent_frame == self.page.main_frame, ('Not the genuine nested map iframe', [f.url for f in self.page.frames])
        expect(self.frame.locator('#jp-overview')).to_be_visible()
        expect(self.frame.locator('#jp-pref-figure [data-pref-code]')).to_have_count(47)
        self.frame.wait_for_function('document.fonts.ready.then(()=>true)')
        self.zoom()
        response = self.context.request.get(BASE + '/japan-train-reminder-rewrite/route-map/station-prefectures.json')
        assert response.ok, 'Authoritative station prefecture metadata unavailable'
        self.station_codes = response.json()
        self.snapshot('fresh')

    def zoom(self):
        value = self.frame.locator('#jp-pref-figure').get_attribute('data-zoom')
        assert value is not None, 'Missing #jp-pref-figure[data-zoom] integration contract'
        z = float(value)
        assert math.isfinite(z) and z > 0, ('Invalid data-zoom', value)
        return z

    def snapshot(self, phase):
        self.page.screenshot(path=str(QA / f'{self.case}-{phase}.png'))
        if self.frame:
            overview = self.frame.locator('#jp-overview').is_visible()
            self.result['phases'][phase] = {'zoom': self.zoom(), 'overview': overview, 'region': self.frame.locator('#jp-region-name').text_content(), 'labels': self.frame.evaluate(LABELS) if overview else []}

    def labels(self):
        menu = self.frame.get_by_role('combobox', name='按名稱選都道府縣', exact=True)
        rows = menu.locator('option').evaluate_all('es=>es.filter(e=>e.value).map(e=>[e.value,e.textContent.trim()])')
        assert len(rows) == 47 and dict(rows) == PREFS, ('Incorrect native menu', rows)
        labels = self.frame.evaluate(LABELS)
        assert len(labels) == 47 and {l['code'] for l in labels} == set(PREFS), labels
        overlaps = []
        for l in labels:
            assert l['count'] == 1 and l['tag'] == 'text' and l['namespace'] == 'http://www.w3.org/2000/svg', ('Not one real SVG text label', l)
            name = PREFS[l['code']]
            # Full localized menu name or its unambiguous short prefecture stem.
            stem = name[:-1] if name[-1] in '縣府都' else name
            assert l['text'] in (name, stem) and l['aria'] == name, ('Label/menu mismatch', l, name)
            assert l['display'] != 'none' and l['visibility'] == 'visible' and float(l['opacity']) > 0 and l['fill'] != 'none', ('Hidden label', l)
            b = l['box']
            assert b['right'] > b['x'] and b['bottom'] > b['y'], ('Empty label geometry', l)
            if l['inViewport']:
                assert l['hitCode'] == l['code'], ('Label centre maps to wrong touch target', l)
        for i, a in enumerate(labels):
            for b in labels[i + 1:]:
                x = min(a['box']['right'], b['box']['right']) - max(a['box']['x'], b['box']['x'])
                y = min(a['box']['bottom'], b['box']['bottom']) - max(a['box']['y'], b['box']['y'])
                if x > .25 and y > .25:
                    overlaps.append({'a': a['code'], 'b': b['code'], 'intersection': [x, y]})
        self.result.update(labels=labels, labelOverlaps=overlaps, viewportHitCodes=[l['code'] for l in labels if l['inViewport']])
        assert not overlaps, ('Overlapping untransformed label bounding boxes', overlaps)

    def page_point(self, point):
        # Playwright bounding_box is page-main-frame-relative even for nested
        # frames. This avoids assuming iframe/dialog offsets are zero.
        element = self.frame.frame_element()
        box = element.bounding_box()
        assert box, 'Map iframe not visible'
        offset = element.evaluate('e=>({x:e.clientLeft,y:e.clientTop})')
        x, y = box['x'] + offset['x'] + point['x'], box['y'] + offset['y'] + point['y']
        vp = self.page.viewport_size
        assert 0 < x < vp['width'] and 0 < y < vp['height'], ('Touch outside PAGE viewport', point, box, x, y)
        return {'x': x, 'y': y}

    def touch(self, kind, points):
        translated = [dict(self.page_point(p), id=i + 1, radiusX=2, radiusY=2, force=.5) for i, p in enumerate(points)]
        self.cdp.send('Input.dispatchTouchEvent', {'type': kind, 'touchPoints': translated})
        self.result['touches'].append({'type': kind, 'mapPoints': points, 'pagePoints': translated})

    def tap(self, point):
        if self.webkit:
            p = self.page_point(point)
            self.page.touchscreen.tap(p['x'], p['y'])
        else:
            self.touch('touchStart', [point])
            self.page.wait_for_timeout(65)
            self.touch('touchEnd', [])

    def label(self, code):
        return next(l for l in self.frame.evaluate(LABELS) if l['code'] == code)

    def world(self, point):
        return self.frame.locator('#jp-pref-figure svg').evaluate('(s,p)=>{const q=new DOMPoint(p.x,p.y).matrixTransform(s.getScreenCTM().inverse());return {x:q.x,y:q.y}}', point)

    def screen(self, world):
        return self.frame.locator('#jp-pref-figure svg').evaluate('(s,p)=>{const q=new DOMPoint(p.x,p.y).matrixTransform(s.getScreenCTM());return {x:q.x,y:q.y}}', world)

    def stable_overview(self, phase):
        expect(self.frame.locator('#jp-overview')).to_be_visible()
        expect(self.frame.locator('#jp-region-return')).to_be_hidden()
        expect(self.frame.locator('#selected-name')).to_have_text('')
        before = self.label('13')['center']
        z = self.zoom()
        self.page.wait_for_timeout(700)
        expect(self.frame.locator('#jp-overview')).to_be_visible()
        expect(self.frame.locator('#jp-region-return')).to_be_hidden()
        after = self.label('13')['center']
        assert abs(self.zoom() - z) < .01 and math.dist(list(before.values()), list(after.values())) < 2, ('Ghost/inertial movement after fingers lifted', phase, before, after)
        self.snapshot(phase)

    def pinch(self, center, factor=2.5):
        before, world = self.zoom(), self.world(center)
        half = 16
        start = [{'x': center['x'] - half, 'y': center['y']}, {'x': center['x'] + half, 'y': center['y']}]
        self.touch('touchStart', start)
        end = start
        for i in range(1, 17):
            spread = half * (1 + (factor - 1) * i / 16)
            end = [{'x': center['x'] - spread, 'y': center['y']}, {'x': center['x'] + spread, 'y': center['y']}]
            self.touch('touchMove', end)
            self.page.wait_for_timeout(25)
        # Lift one finger first, then the other: catches pinch-to-tap ghosts.
        self.touch('touchEnd', [end[0]])
        self.page.wait_for_timeout(70)
        self.touch('touchEnd', [])
        self.page.wait_for_timeout(100)
        after = self.zoom()
        anchored = self.screen(world)
        self.result.setdefault('pinches', []).append({'before': before, 'after': after, 'center': center, 'anchoredAfter': anchored})
        assert after > before * 1.2, ('CDP two-finger gesture did not zoom', before, after)
        if math.dist(list(center.values()), list(anchored.values())) >= 12:
            self.result.setdefault('violations', []).append({'check': 'Pinch anchor jumped', 'center': center, 'after': anchored})
        self.stable_overview('pinch-' + str(len(self.result['pinches'])))

    def land(self, code):
        point = self.frame.locator(f'#jp-pref-figure [data-pref-code="{code}"] path.prefecture-shape').evaluate_all(LAND)
        assert point and point['code'] == code and point['hitTag'] == 'path', ('No hit-tested painted area', code, point)
        return point

    def dense(self):
        labels = [self.label(c) for c in ('11', '12', '13', '14')]
        rect = self.frame.locator('#jp-pref-figure').evaluate('e=>{const r=e.getBoundingClientRect();return {x:r.x,y:r.y,width:r.width,height:r.height}}')
        left = min(l['screen']['x'] for l in labels)
        right = max(l['screen']['x'] + l['screen']['width'] for l in labels)
        top = min(l['screen']['y'] for l in labels)
        bottom = max(l['screen']['y'] + l['screen']['height'] for l in labels)
        # Offscreen names at this magnification are not hidden/missing labels.
        # Reposition through actual touch input rather than changing viewBox.
        if right - left < rect['width'] - 16 and bottom - top < rect['height'] - 16:
            dx = rect['x'] + rect['width'] / 2 - (left + right) / 2
            dy = rect['y'] + rect['height'] / 2 - (top + bottom) / 2
            start = self.label('13')['center']
            self.touch('touchStart', [start])
            for i in range(1, 21):
                self.touch('touchMove', [{'x': start['x'] + dx * i / 20, 'y': start['y'] + dy * i / 20}])
                self.page.wait_for_timeout(25)
            self.touch('touchEnd', [])
            self.stable_overview('dense-reposition-no-ghost')
            labels = [self.label(c) for c in ('11', '12', '13', '14')]
        self.result['denseLabels'] = labels
        for l in labels:
            if not l['inViewport'] or l['hitCode'] != l['code']:
                self.result.setdefault('violations', []).append({'check': 'Dense label not visible/touchable at zoom', 'label': l})
            if l['fontPx'] < 12 or l['screen']['height'] < 10:
                self.result.setdefault('violations', []).append({'check': 'Dense label unreadably small after zoom', 'label': l})
        self.snapshot('dense-readable')

    def local(self, code, station=None):
        f = self.frame
        expect(f.locator('#jp-overview')).to_be_hidden(timeout=30000)
        expect(f.locator('#jp-region-name')).to_have_text(PREFS[code])
        expect(f.locator('#jp-local-note')).to_contain_text(PREFS[code])
        expect(f.locator('#jp-region-return')).to_be_visible()
        f.wait_for_function('''() => [...document.querySelectorAll('.station-marker .station-dot')].some(e=>{const r=e.getBoundingClientRect();return r.width>0&&r.height>0&&r.x>=0&&r.y>=0&&r.right<innerWidth&&r.bottom<innerHeight})''', timeout=30000)
        markers = f.locator('.station-marker').evaluate_all('''es=>es.map(e=>{const dot=e.querySelector('.station-dot'),r=dot.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2;return {name:e.dataset.mapStation,id:e.dataset.pointId,x,y,visible:r.width>0&&r.height>0&&x>0&&y>0&&x<innerWidth&&y<innerHeight}}).filter(m=>m.visible)''')
        local = [m for m in markers if self.station_codes.get(m['id']) == code]
        assert local, ('Touch selection has no visible authoritative local stations', code, markers)
        if station:
            expect(f.locator(f'.station-marker[data-map-station="{station}"] .station-dot').first).to_be_visible(timeout=30000)
        expect(f.locator('#selected-name')).to_have_text('')
        self.result.setdefault('selections', []).append({'code': code, 'name': PREFS[code], 'localStations': local})
        self.snapshot('local-' + code)

    def back(self):
        self.frame.locator('#jp-region-return').tap()
        expect(self.frame.locator('#jp-overview')).to_be_visible()

    def buttons(self):
        f = self.frame
        controls = [f.locator(x) for x in ('#jp-zoom-in', '#jp-zoom-out', '#jp-zoom-reset')]
        if not any(c.count() for c in controls):
            self.result['buttons'] = 'absent (optional)'
            return False
        assert all(c.count() == 1 for c in controls), 'Incomplete optional zoom controls'
        zin, zout, reset = controls
        if reset.is_enabled():
            reset.tap()
        base = self.zoom()
        point = self.label('13')['center']
        zin.tap()
        self.page.wait_for_timeout(150)
        high = self.zoom()
        assert high > base, ('Zoom-in button did not zoom', base, high)
        assert math.dist(list(point.values()), list(self.label('13')['center'].values())) > 1, 'data-zoom changed without transforming actual SVG'
        zout.tap()
        self.page.wait_for_timeout(150)
        low = self.zoom()
        assert low < high, ('Zoom-out button did not zoom', high, low)
        zin.tap()
        reset.tap()
        self.page.wait_for_timeout(150)
        assert abs(self.zoom() - base) < .01 and math.dist(list(point.values()), list(self.label('13')['center'].values())) < 2, 'Reset did not restore actual map geometry'
        self.result['buttons'] = {'baseline': base, 'in': high, 'out': low, 'reset': self.zoom()}
        self.stable_overview('buttons-reset')
        return True

    def gestures(self):
        self.labels()
        # A real land point near Tokyo anchors the initial pinch, not a page centre.
        center = self.land('13')
        self.result['initialTokyoLand'] = center
        self.pinch({'x': center['x'], 'y': center['y']})
        for _ in range(3):
            if min(self.label(c)['fontPx'] for c in ('11', '12', '13', '14')) >= 12:
                break
            self.pinch(self.label('13')['center'], factor=1.7)
        self.dense()
        start = self.label('13')['center']
        world = self.world(start)
        dx, dy = -30, -30
        z = self.zoom()
        self.touch('touchStart', [start])
        for i in range(1, 13):
            self.touch('touchMove', [{'x': start['x'] + dx * i / 12, 'y': start['y'] + dy * i / 12}])
            self.page.wait_for_timeout(25)
        self.touch('touchEnd', [])
        self.page.wait_for_timeout(100)
        end = self.screen(world)
        moved = {'x': end['x'] - start['x'], 'y': end['y'] - start['y']}
        self.result['pan'] = {'requested': [dx, dy], 'observed': moved}
        assert abs(moved['x'] - dx) < 10 and abs(moved['y'] - dy) < 10, ('One-finger drag did not pan actual SVG', moved)
        assert abs(self.zoom() - z) < .01, 'Pan changed zoom'
        self.stable_overview('pan-no-ghost')
        label = self.label('13')
        assert label['inViewport'] and label['hitCode'] == '13' and label['hitTag'] in ('text', 'tspan'), ('Tokyo label not real touch target', label)
        self.tap(label['center'])
        self.local('13', '東京')
        # Station touch must also work after transitioning out of the zoomed SVG.
        dot = self.frame.locator('.station-marker[data-map-station="東京"] .station-dot').first
        dot.tap()
        expect(self.frame.locator('#selected-name')).to_contain_text('東京')
        self.snapshot('station-tokyo')
        # A fresh actual home navigation avoids leaving station selection state.
        self.open()
        p = self.land('14')
        self.pinch({'x': p['x'], 'y': p['y']})
        p = self.land('14')
        self.result['rawAreaTap'] = p
        self.tap(p)
        self.local('14')


def main():
    known = {'labels', 'gestures', 'buttons', 'webkit'}
    assert CASES and set(CASES) <= known, 'Unknown CASES'
    QA.mkdir(parents=True, exist_ok=True)
    results = []
    with sync_playwright() as pw:
        chromium = pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH', '/usr/bin/chromium'))
        webkit = None
        for case in CASES:
            browser = chromium
            if case == 'webkit':
                try:
                    webkit = pw.webkit.launch()
                    browser = webkit
                except Exception as error:
                    results.append({'case': case, 'skipped': True, 'reason': str(error)})
                    print('SKIP webkit unavailable:', str(error).splitlines()[0], flush=True)
                    continue
            check = Check(browser, case, webkit=case == 'webkit')
            results.append(check.result)
            try:
                check.open()
                if case == 'gestures':
                    check.gestures()
                else:
                    check.labels()
                    if case in ('buttons', 'webkit'):
                        check.buttons()
                        # Even without buttons, exercise an actual SVG label tap.
                        label = check.label('13')
                        assert label['inViewport'] and label['hitCode'] == '13', label
                        check.tap(label['center'])
                        check.local('13', '東京')
                assert not check.errors, ('Browser JavaScript errors', check.errors)
                assert not check.bad, ('HTTP errors', check.bad)
                assert not check.result.get('violations'), ('Measured gesture/readability regressions', check.result.get('violations'))
                check.result['passed'] = True
            except Exception as error:
                check.result.update(failure=str(error), traceback=traceback.format_exc())
                try:
                    check.snapshot('failure')
                except Exception as e:
                    check.result['evidenceError'] = str(e)
            finally:
                check.result.update(pageErrors=check.errors, console=check.console, badResponses=check.bad)
                (QA / 'evidence.json').write_text(json.dumps(results, ensure_ascii=False, indent=2) + '\n')
                try:
                    check.context.tracing.stop(path=str(QA / f'{case}-trace.zip'))
                except Exception as e:
                    check.result['traceError'] = str(e)
                    check.result['passed'] = False
                    check.result.setdefault('failure', 'Trace export failed: ' + str(e))
                check.context.close()
                (QA / 'evidence.json').write_text(json.dumps(results, ensure_ascii=False, indent=2) + '\n')
                print('PASS' if check.result['passed'] else 'FAIL', case, check.result.get('failure', ''), flush=True)
        chromium.close()
        if webkit:
            webkit.close()
    (QA / 'evidence.json').write_text(json.dumps(results, ensure_ascii=False, indent=2) + '\n')
    failures = [r['case'] for r in results if not r.get('passed') and not r.get('skipped')]
    if failures:
        raise SystemExit('Failed cases: ' + ', '.join(failures) + '; evidence: ' + str(QA / 'evidence.json'))
    print('PASS prefecture zoom QA; evidence: ' + str(QA / 'evidence.json'), flush=True)


if __name__ == '__main__':
    main()
