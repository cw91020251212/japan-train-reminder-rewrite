#!/usr/bin/env python3
"""Mobile Chromium QA of the actual passenger page and its nested map iframe.

BASE=http://localhost:3000 QA=/tmp/jtr-national-map python3 tools/prefecture-qa/national-map.browser.py
CASES=manual,gps,denied,overseas,cancel,hidden,all47 selects independent cases.
`all47` exercises the standalone map's accessible selector and real region markers.
Only the OS geolocation provider is mocked; the Permissions API is real Chromium
(permission is granted by the browser context for gps/hidden). No app state,
selection, ranking, geography, station assets, fetches or map results are injected.
Screenshots, trace.zip per case, console/network diagnostics and evidence.json go
into QA. No uploaded images or physical device are required.
"""
import json
import os
import re
import traceback
from pathlib import Path
from playwright.sync_api import expect, sync_playwright

BASE = os.getenv('BASE', 'http://localhost:3000').rstrip('/')
APP = BASE + '/japan-train-reminder-rewrite/?open=jp'
MAP = BASE + '/japan-train-reminder-rewrite/route-map/index.html'
QA = Path(os.getenv('QA', '/tmp/jtr-national-map'))
CASES = [c.strip() for c in os.getenv('CASES', 'manual,gps,denied,overseas,cancel,hidden,all47').split(',') if c.strip()]
NAMES = ('北海道 青森縣 岩手縣 宮城縣 秋田縣 山形縣 福島縣 茨城縣 栃木縣 群馬縣 '
         '埼玉縣 千葉縣 東京都 神奈川縣 新潟縣 富山縣 石川縣 福井縣 山梨縣 長野縣 '
         '岐阜縣 靜岡縣 愛知縣 三重縣 滋賀縣 京都府 大阪府 兵庫縣 奈良縣 和歌山縣 '
         '鳥取縣 島根縣 岡山縣 廣島縣 山口縣 德島縣 香川縣 愛媛縣 高知縣 福岡縣 '
         '佐賀縣 長崎縣 熊本縣 大分縣 宮崎縣 鹿兒島縣 沖繩縣').split()
PREFS = {f'{i + 1:02}': name for i, name in enumerate(NAMES)}
SAPPORO = {'lat': 43.06871357, 'lng': 141.35081793, 'accuracy': 120}
OVERSEAS = {'lat': 22.31931357, 'lng': 114.16941793, 'accuracy': 20}
expect.set_options(timeout=15000)

OS_MOCK = r'''(() => {
  let next=1;
  const active=new Map(), saved=new Map();
  window.qaGPS=[];
  Object.defineProperty(navigator,'geolocation',{configurable:true,value:{
    watchPosition(ok,error,options){
      const id=next++;active.set(id,{ok,error});saved.set(id,{ok,error});
      qaGPS.push({kind:'watch',id,options});return id;
    },
    clearWatch(id){active.delete(id);qaGPS.push({kind:'clear',id});},
    getCurrentPosition(ok,error,options){
      const id=next++;active.set(id,{ok,error});saved.set(id,{ok,error});
      qaGPS.push({kind:'get',id,options});
    }
  }});
  window.qaGPSState=()=>({calls:qaGPS,active:[...active.keys()]});
  window.qaEmit=(fix,late=false)=>{
    for(const h of (late?saved:active).values()) h.ok({coords:{
      latitude:fix.lat,longitude:fix.lng,accuracy:fix.accuracy},timestamp:Date.now()});
  };
  window.qaDeny=()=>{for(const h of [...active.values()])h.error({code:1,message:'QA OS permission denied'});};
})();'''

# Find a point on painted land, not a group's bounding-box centre (Okinawa has
# a sea/inset hit rectangle). Every sample must hit THIS SVG path in the DOM.
LAND_POINT = r'''path => {
  const r=path.getBoundingClientRect(),inv=path.getScreenCTM().inverse();
  const valid=(x,y)=>{
    const p=new DOMPoint(x,y).matrixTransform(inv);
    return x>=0&&y>=0&&x<innerWidth&&y<innerHeight&&path.isPointInFill(p)&&document.elementFromPoint(x,y)===path;
  };
  let best=null,score=-1;
  const step=Math.max(.7,Math.min(r.width,r.height)/45);
  for(let y=Math.max(.5,r.top)+step/2;y<Math.min(innerHeight-.5,r.bottom);y+=step)
    for(let x=Math.max(.5,r.left)+step/2;x<Math.min(innerWidth-.5,r.right);x+=step){
      if(!valid(x,y))continue;
      let margin=0;
      for(let d=1;d<=10;d++){
        if(![[d,0],[-d,0],[0,d],[0,-d]].every(([dx,dy])=>valid(x+dx,y+dy)))break;
        margin=d;
      }
      if(margin>score){score=margin;best={x:x-r.left,y:y-r.top,clientX:x,clientY:y,margin,
        code:path.closest('[data-pref-code]').dataset.prefCode,hitTag:document.elementFromPoint(x,y).localName};}
    }
  return best;
}'''

VISIBLE_MARKERS = r'''() => [...document.querySelectorAll('.station-marker')].map(e=>{
  const dot=e.querySelector('.station-dot'),r=dot.getBoundingClientRect(),s=getComputedStyle(dot);
  const x=r.x+r.width/2,y=r.y+r.height/2,hit=document.elementFromPoint(x,y);
  return {name:e.dataset.mapStation,id:e.dataset.pointId,x,y,width:r.width,height:r.height,
    visible:r.width>0&&r.height>0&&x>=0&&y>=0&&x<innerWidth&&y<innerHeight&&s.visibility!=='hidden',
    hit:!!hit&&(hit===e||e.contains(hit))};
}).filter(e=>e.visible)'''


class Check:
    def __init__(self, browser, case):
        self.case = case
        self.context = browser.new_context(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True)
        if case in ('gps', 'hidden'):
            self.context.grant_permissions(['geolocation'], origin=BASE)
        self.context.add_init_script(OS_MOCK)
        self.context.tracing.start(screenshots=True, snapshots=True, sources=True)
        self.page = self.context.new_page()
        self.page.set_default_timeout(15000)
        self.frame = None
        self.errors = []
        self.console = []
        self.bad_responses = []
        self.requests = []
        self.fixes = []
        self.result = {'case': case, 'url': APP, 'passed': False, 'phases': {}}
        self.page.on('pageerror', lambda error: self.errors.append(str(error)))
        self.page.on('console', lambda msg: self.console.append({'type': msg.type, 'text': msg.text}) if msg.type in ('warning', 'error') else None)
        self.context.on('response', lambda response: self.bad_responses.append({'status': response.status, 'url': response.url}) if response.status >= 400 else None)
        self.context.on('request', lambda request: self.requests.append((request.url, request.post_data or '')))

    def gps(self):
        return [{'url': f.url, **f.evaluate('qaGPSState()')} for f in self.page.frames]

    def no_gps(self):
        states = self.gps()
        assert all(not f['calls'] and not f['active'] for f in states), ('Geolocation called without explicit activation', states)

    def snapshot(self, phase):
        self.page.screenshot(path=str(QA / f'{self.case}-{phase}.png'))
        state = {'gps': self.gps(), 'frames': [f.url for f in self.page.frames]}
        if self.frame and not self.frame.is_detached():
            state.update(self.frame.evaluate('''() => ({overview:!document.querySelector('#jp-overview').hidden,
                region:document.querySelector('#jp-region-name').textContent,
                locateNote:document.querySelector('#jp-locate-note').textContent,
                localNote:document.querySelector('#jp-local-note').textContent,
                selected:document.querySelector('#selected-name').textContent,
                bodyClass:document.body.className})'''))
            state['visibleMarkers'] = self.frame.evaluate(VISIBLE_MARKERS)
        self.result['phases'][phase] = state

    def open(self, standalone=False):
        self.page.goto(MAP if standalone else APP, wait_until='domcontentloaded')
        if not standalone:
            expect(self.page.locator('[data-map-open]:visible')).to_have_count(1)
            self.no_gps()  # Japan home itself must never locate, even if granted.
            self.page.locator('[data-map-open]:visible').tap()
            expect(self.page.locator('dialog[open] iframe')).to_have_count(1)
        for _ in range(200):
            matches = [f for f in self.page.frames if f.locator('#jp-overview').count()]
            if matches:
                self.frame = matches[0]
                break
            self.page.wait_for_timeout(100)
        assert self.frame, 'National picker never loaded in passenger iframe chain'
        if not standalone:
            assert self.frame.parent_frame and self.frame.parent_frame.parent_frame == self.page.main_frame, ('Expected genuine nested passenger map iframe', [f.url for f in self.page.frames])
            expect(self.frame.locator('body[data-map-first]')).to_have_count(1)
        expect(self.frame.locator('#station-search')).to_be_enabled(timeout=30000)
        expect(self.frame.locator('#jp-overview')).to_be_visible()
        expect(self.frame.locator('#jp-pref-figure [data-pref-code]')).to_have_count(47, timeout=30000)
        return self.frame

    def overview(self):
        f = self.frame
        expect(f.locator('#jp-overview')).to_be_visible()
        expect(f.locator('#jp-region-return')).to_be_hidden()
        expect(f.locator('#jp-local-note')).to_be_hidden()
        select = f.get_by_role('combobox', name='按名稱選都道府縣', exact=True)
        expect(select).to_be_visible()
        expect(select).to_be_enabled()
        rows = select.locator('option').evaluate_all('es=>es.filter(e=>e.value).map(e=>[e.value,e.textContent])')
        assert dict(rows) == PREFS and len(rows) == 47, ('Incorrect prefecture selector', rows)
        polygons = f.locator('#jp-pref-figure [data-pref-code]').evaluate_all(r'''es=>es.map(e=>{
          const paths=[...e.querySelectorAll('path.prefecture-shape')],r=e.getBoundingClientRect();
          const fill=paths[0]&&getComputedStyle(paths[0]).fill;
          return {code:e.dataset.prefCode,label:e.getAttribute('aria-label'),role:e.getAttribute('role'),
            tab:e.getAttribute('tabindex'),paths:paths.map(p=>p.getAttribute('d')),fill,
            width:r.width,height:r.height};
        })''')
        assert len(polygons) == 47 and {p['code'] for p in polygons} == set(PREFS), polygons
        assert len({tuple(p['paths']) for p in polygons}) == 47, 'Duplicate prefecture geometry'
        colors = set()
        for p in polygons:
            assert p['label'] == PREFS[p['code']] and p['role'] == 'button' and p['tab'] == '0', p
            assert p['width'] > 0 and p['height'] > 0 and p['paths'], p
            assert any(len(d) > 200 and len(re.findall(r'[ML]', d)) > 15 for d in p['paths']), ('Expected detailed real land polygon, not schematic box', p)
            rgb = [int(v) for v in re.findall(r'\d+', p['fill'])[:3]]
            assert len(rgb) == 3 and max(rgb) - min(rgb) >= 10, ('Uncolored prefecture', p)
            colors.add(p['fill'])
        # Adjacent areas may share a small palette; 47 unique colors are not required.
        assert len(colors) >= 3, ('Missing prefecture color distinctions', colors)
        self.result['svg'] = [{k: v for k, v in p.items() if k != 'paths'} | {'pathLengths': [len(d) for d in p['paths']]} for p in polygons]
        self.result['colors'] = sorted(colors)
        expect(f.locator('#jp-locate-note')).to_contain_text(re.compile(r'開啟.*定位.*GPS'))
        assert f.evaluate('document.documentElement.scrollWidth<=innerWidth'), 'National map has horizontal overflow'

    def land(self, code):
        paths = self.frame.locator(f'#jp-pref-figure [data-pref-code="{code}"] path.prefecture-shape')
        candidates = [(paths.nth(i), paths.nth(i).evaluate(LAND_POINT)) for i in range(paths.count())]
        candidates = [(p, point) for p, point in candidates if point]
        assert candidates, ('No genuine painted land can be hit', code)
        path, point = max(candidates, key=lambda candidate: candidate[1]['margin'])
        assert point['code'] == code and point['hitTag'] == 'path', point
        self.result.setdefault('landTaps', []).append(point)
        path.tap(position={'x': point['x'], 'y': point['y']})

    def local(self, code, station=None):
        f = self.frame
        expect(f.locator('#jp-overview')).to_be_hidden(timeout=30000)
        expect(f.locator('#jp-region-return')).to_be_visible()
        expect(f.locator('#jp-region-name')).to_have_text(PREFS[code])
        expect(f.locator('#jp-local-note')).to_be_visible()
        expect(f.locator('#jp-local-note')).to_contain_text(PREFS[code])
        f.wait_for_function('''() => [...document.querySelectorAll('.station-marker .station-dot')].some(e=>{
          const r=e.getBoundingClientRect();return r.width>0&&r.height>0&&r.x>=0&&r.y>=0&&r.right<innerWidth&&r.bottom<innerHeight;
        })''', timeout=30000)
        if station:
            dot = f.locator(f'.station-marker[data-map-station="{station}"] .station-dot').first
            expect(dot).to_be_visible(timeout=30000)
            f.wait_for_function('''name => [...document.querySelectorAll('.station-marker')].some(e=>{
                if(e.dataset.mapStation!==name)return false;const dot=e.querySelector('.station-dot'),r=dot.getBoundingClientRect();
                const hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);
                return r.width>0&&r.height>0&&r.x>=0&&r.y>=0&&r.right<=innerWidth&&r.bottom<=innerHeight&&!!hit&&e.contains(hit);
            })''', arg=station, timeout=30000)
        return f.evaluate(VISIBLE_MARKERS)

    def pick(self, name):
        dot = self.frame.locator(f'.station-marker[data-map-station="{name}"] .station-dot').first
        dot.tap()  # Genuine touch hit-testing, no force or DOM dispatch.
        expect(self.frame.locator('#selected-name')).to_contain_text(name)
        expect(self.frame.locator('footer.selection')).to_be_visible()
        self.snapshot('selected-' + name)
        close = self.frame.locator('#map-first-selection-close')
        if close.count() and close.is_visible():
            close.tap()

    def back(self):
        self.frame.locator('#jp-region-return').tap()
        self.overview()

    def emit(self, fix=SAPPORO, late=False):
        self.fixes.append(fix)
        self.frame.evaluate('([fix,late])=>qaEmit(fix,late)', [fix, late])

    def started(self):
        self.frame.wait_for_function('qaGPSState().active.length === 1')
        state = self.frame.evaluate('qaGPSState()')
        assert len([c for c in state['calls'] if c['kind'] in ('watch', 'get')]) == 1, state
        call = state['calls'][0]
        assert call['kind'] == 'watch', ('Expected cancellable OS watch', state)
        assert call['options']['maximumAge'] == 0 and call['options']['enableHighAccuracy'] is True, call
        assert call['options']['timeout'] <= 12000, call
        for f in self.page.frames:
            if f != self.frame:
                assert not f.evaluate('qaGPSState().calls.length'), ('Non-picker iframe located', f.url)

    def stopped(self):
        self.frame.wait_for_function('qaGPSState().active.length === 0')
        state = self.frame.evaluate('qaGPSState()')
        watches = [c['id'] for c in state['calls'] if c['kind'] == 'watch']
        clears = [c['id'] for c in state['calls'] if c['kind'] == 'clear']
        assert sorted(watches) == sorted(clears), ('Uncleared or duplicate-cleared location watch', state)

    def unselected(self):
        expect(self.frame.locator('#selected-name')).to_have_text('')
        expect(self.frame.locator('.station-marker.picked,.station-marker.origin')).to_have_count(0)
        if self.frame.locator('body[data-map-first]').count():
            assert not self.frame.locator('footer.selection:visible').count(), 'Station silently selected by location'

    def finish(self):
        assert not self.errors, ('Browser JS errors', self.errors)
        for url, body in self.requests:
            for fix in self.fixes:
                assert str(fix['lat']) not in url + body and str(fix['lng']) not in url + body, ('Raw GPS transmitted', url)
        for f in self.page.frames:
            stored = f.evaluate('JSON.stringify({local:{...localStorage},session:{...sessionStorage}})')
            for fix in self.fixes:
                assert str(fix['lat']) not in stored and str(fix['lng']) not in stored, ('Raw GPS persisted', f.url)
        self.result['passed'] = True


def run(check):
    f = check.open(standalone=check.case == 'all47')
    p = check.page
    if check.case == 'manual':
        check.overview()
        p.wait_for_timeout(500)
        check.no_gps()
        check.snapshot('fresh-47-prefectures')
        for code, station in [('01', '札幌'), ('47', '県庁前')]:
            previous = f.locator('#selected-name').text_content()
            check.land(code)
            check.local(code, station)
            assert f.locator('#selected-name').text_content() == previous, 'Manual region choice silently selected a station'
            check.no_gps()
            check.snapshot('land-' + code)
            check.pick(station)
            check.back()
        for code, station in [('13', '東京'), ('27', '大阪')]:
            f.get_by_role('combobox', name='按名稱選都道府縣', exact=True).select_option(code)
            check.local(code, station)
            check.no_gps()
            check.snapshot('dropdown-' + code)
            check.back()
        check.no_gps()
    elif check.case == 'gps':
        assert f.evaluate("navigator.permissions.query({name:'geolocation'}).then(p=>p.state)") == 'granted'
        check.started()  # No explicit locate button is tapped.
        check.emit()
        markers = check.local('01', '札幌')
        check.stopped()
        check.unselected()
        expect(f.locator('#jp-local-note')).to_contain_text(re.compile(r'按定位估計.*北海道.*最近.*札幌.*約.*(米|公里)'))
        assert any(m['name'] in ('さっぽろ', '札幌', '北１２条', '北１３条東') for m in markers), markers
        check.snapshot('granted-sapporo-nearby')
        calls = f.evaluate('qaGPSState().calls.length')
        check.back()
        p.wait_for_timeout(500)
        assert f.evaluate('qaGPSState().calls.length') == calls, 'Return to national map silently located again'
    elif check.case in ('denied', 'overseas', 'cancel'):
        check.overview()
        check.no_gps()
        f.locator('#jp-locate').tap()
        check.started()
        expect(f.locator('#jp-locate')).to_be_disabled()
        if check.case == 'denied':
            f.evaluate('qaDeny()')
            check.stopped()
            expect(f.locator('#jp-locate-note')).to_contain_text(re.compile(r'未獲定位權限.*手機設定'))
            expect(f.locator('#jp-locate')).to_be_enabled()
            check.snapshot('explicit-denied')
            f.get_by_role('combobox', name='按名稱選都道府縣', exact=True).select_option('13')
            check.local('13', '東京')
        elif check.case == 'overseas':
            check.emit(OVERSEAS)
            check.stopped()
            expect(f.locator('#jp-locate-note')).to_contain_text(re.compile(r'唔喺日本|不在日本|日本.*範圍'))
            expect(f.locator('#jp-overview')).to_be_visible()
            check.unselected()
            check.snapshot('overseas-remains-national')
            f.get_by_role('combobox', name='按名稱選都道府縣', exact=True).select_option('47')
            check.local('47', '県庁前')
        else:
            # User chooses Tokyo while a Sapporo OS fix is still pending.
            f.get_by_role('combobox', name='按名稱選都道府縣', exact=True).select_option('13')
            check.local('13', '東京')
            check.stopped()
            before = f.evaluate(VISIBLE_MARKERS)
            note = f.locator('#jp-local-note').text_content()
            check.emit(late=True)
            p.wait_for_timeout(600)
            check.local('13', '東京')
            assert f.locator('#jp-local-note').text_content() == note, 'Late location changed manual region note'
            assert f.evaluate(VISIBLE_MARKERS) == before, 'Late location moved/rebuilt the manually selected region'
            check.unselected()
            check.snapshot('late-fix-inert')
        check.back()
        check.stopped()
    elif check.case == 'hidden':
        check.started()
        dialog = p.locator('dialog[open]').filter(has=p.locator('iframe')).first
        close = p.locator('.station-map-close:visible').first
        expect(close).to_be_visible()
        close.tap()  # Actual host dismissal, not synthetic reset/visibility.
        expect(dialog).not_to_be_visible()
        expect(p.locator('dialog[open] iframe')).to_have_count(0)
        assert not f.is_detached(), 'Expected retained nested iframe for lifecycle coverage'
        check.stopped()
        calls = f.evaluate('qaGPSState().calls.length')
        note = f.locator('#jp-locate-note').text_content()
        check.emit(late=True)
        p.wait_for_timeout(700)
        assert f.evaluate('qaGPSState().calls.length') == calls, 'Hidden retained iframe started location'
        assert f.locator('#jp-locate-note').text_content() == note, 'Hidden retained iframe consumed a late fix'
        assert not f.locator('#jp-overview').get_attribute('hidden'), 'Hidden late fix selected a region'
        check.unselected()
        check.snapshot('retained-hidden-no-location')
        # Real reopen may resume already-granted GPS; it must not create two watches.
        p.locator('[data-map-open]:visible').tap()
        expect(p.locator('dialog[open] iframe')).to_have_count(1)
        f.wait_for_function('qaGPSState().active.length===1')
        check.emit()
        check.local('01', '札幌')
        check.stopped()
        check.unselected()
        check.snapshot('reopened-granted-sapporo')
    elif check.case == 'all47':
        check.overview()
        check.no_gps()
        response = check.context.request.get(BASE + '/japan-train-reminder-rewrite/route-map/station-prefectures.json')
        assert response.ok, 'Station prefecture metadata not available'
        station_codes = response.json()
        rows = []
        for code in PREFS:
            f.get_by_role('combobox', name='按名稱選都道府縣', exact=True).select_option(code)
            markers = check.local(code)
            local = [m for m in markers if station_codes.get(m['id']) == code]
            assert local, ('Selected region has no visible authoritative in-prefecture markers', code, markers)
            check.unselected()
            rows.append({'code': code, 'name': PREFS[code], 'visibleStations': local})
            if code in ('01', '13', '27', '47'):
                check.snapshot('standalone-' + code)
            check.back()
            check.no_gps()
            print('  all47', code, PREFS[code], len(local), 'local markers', flush=True)
        check.result['regions'] = rows
    else:
        raise AssertionError('Unknown CASES entry: ' + check.case)
    check.finish()


def main():
    known = {'manual', 'gps', 'denied', 'overseas', 'cancel', 'hidden', 'all47'}
    assert CASES and all(c in known for c in CASES), 'CASES must be a comma-separated subset of ' + ','.join(sorted(known))
    QA.mkdir(parents=True, exist_ok=True)
    results = []
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH', '/usr/bin/chromium'))
        for case in CASES:
            check = Check(browser, case)
            results.append(check.result)
            try:
                run(check)
            except Exception as error:
                check.result.update(failure=str(error), traceback=traceback.format_exc())
                try:
                    check.snapshot('failure')
                except Exception as evidence_error:
                    check.result['evidenceError'] = str(evidence_error)
            finally:
                check.result.update(pageErrors=check.errors, console=check.console, badResponses=check.bad_responses)
                check.context.tracing.stop(path=str(QA / f'{case}-trace.zip'))
                check.context.close()
                (QA / 'evidence.json').write_text(json.dumps(results, ensure_ascii=False, indent=2) + '\n')
                print('PASS' if check.result['passed'] else 'FAIL', case, check.result.get('failure', ''), flush=True)
        browser.close()
    failures = [r['case'] for r in results if not r['passed']]
    if failures:
        raise SystemExit('Failed cases: ' + ', '.join(failures) + '; evidence: ' + str(QA / 'evidence.json'))
    print('PASS national map QA; evidence: ' + str(QA / 'evidence.json'), flush=True)


if __name__ == '__main__':
    main()
