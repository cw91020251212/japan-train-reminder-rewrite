#!/usr/bin/env python3
"""Real Tokyo→Mitaka map UI, native GPS mock, geographic live-marker regression.

BASE=http://127.0.0.1:4199/japan-train-reminder-rewrite/ \
 SHOTS=/tmp/jtr-live/qa/local WIDTHS=390,320 python3 tools/journey-live-location.browser.py
Use BASE=<original public URL> SHOTS=/tmp/jtr-live/qa/public for deployed proof.
Only synthetic GPS coordinates from served catalog/geometry are used. No app
state mutation, app-file edits, fake tiles, forced clicks, commits or deployment.
STALE_MS defaults to 95000; REQUIRE_STREETS=1 requires genuine geography.
"""
import json
import math
import os
import runpy
import traceback
from pathlib import Path
from browser_compat import enter_japan_picker, open_picker, transfer_options, apply_route, reveal, start_reminder, reminder_control
from playwright.sync_api import sync_playwright, expect, TimeoutError as PWTimeout

DIRECT = runpy.run_path(str(Path(__file__).with_name('direct-journey-map.browser.py')))
BASE = os.getenv('BASE', 'http://127.0.0.1:4199/japan-train-reminder-rewrite/').rstrip('/') + '/'
SHOTS = Path(os.getenv('SHOTS', '/tmp/jtr-live/qa/local'))
WIDTHS = [int(x) for x in os.getenv('WIDTHS', '390,320').split(',')]
MOCK = r"""(() => {
 const watches=new Map();let serial=0;
 window.liveGPSLog=[];
 Object.defineProperty(navigator,'geolocation',{value:{
  getCurrentPosition:(ok,error,options)=>{liveGPSLog.push({get:true,options});error?.({code:1,message:'Synthetic test permission'})},
  watchPosition:(ok,error,options)=>{const id=++serial;watches.set(id,{ok,error});liveGPSLog.push({watch:id,options});return id},
  clearWatch:id=>{watches.delete(id);liveGPSLog.push({clear:id})}
 }});
 window.liveGPSFix=(lat,lng,accuracy=15,age=0)=>{
  const timestamp=Date.now()-age;
  liveGPSLog.push({fix:true,lat,lng,accuracy,timestamp,synthetic:true});
  for(const cb of [...watches.values()])cb.ok({coords:{latitude:lat,longitude:lng,accuracy,altitude:null,altitudeAccuracy:null,heading:null,speed:null},timestamp});
 };
 window.liveGPSError=code=>{liveGPSLog.push({error:code});for(const cb of [...watches.values()])cb.error?.({code,message:'Synthetic browser geolocation error'})};
 window.liveGPSWatchCount=()=>watches.size;
})();"""


def distance(a, b):
    return math.hypot((b[1]-a[1])*math.cos(math.radians((a[0]+b[0])/2)), b[0]-a[0])*111195


def midpoint_fixture(page, stops):
    """Take a point halfway along actual served certified geometry, not a chord."""
    response = page.request.get(BASE+'data/chuo-service/chuo-tokyo-mitaka-n02.geojson')
    assert response.ok, f'Actual corridor source missing: {response.status}'
    features = response.json()['features']
    sources = [f for f in features if f['properties'].get('routeId') == DIRECT['SERVICE_ID']]
    assert sources, 'Exact chosen service geometry missing'
    candidates = []
    for feature in sources:
        geom = feature['geometry']
        lines = [geom['coordinates']] if geom['type']=='LineString' else geom['coordinates']
        for raw in lines:
            line = [[p[1],p[0]] for p in raw]
            for k in range(1, len(stops)-2):
                a,b = ([stops[i]['lat'],stops[i]['lng']] for i in [k,k+1])
                ai = min(range(len(line)), key=lambda i:distance(a,line[i]))
                bi = min(range(len(line)), key=lambda i:distance(b,line[i]))
                if distance(a,line[ai])>250 or distance(b,line[bi])>250 or ai==bi:
                    continue
                step = 1 if bi>ai else -1
                arc = [line[i] for i in range(ai,bi+step,step)]
                lengths = [distance(x,y) for x,y in zip(arc,arc[1:])]
                total = sum(lengths)
                if total>distance(a,b)*3+300:
                    continue
                def along(fraction):
                    remaining=total*fraction
                    for n,length in enumerate(lengths):
                        if remaining<=length:
                            t=remaining/length
                            return [arc[n][j]+(arc[n+1][j]-arc[n][j])*t for j in [0,1]]
                        remaining-=length
                    return arc[-1]
                calibration=[along(f) for f in [.25,.30,.35,.40,.45]]
                left = total/2
                for n,length in enumerate(lengths):
                    if left<=length:
                        t=left/length
                        p=[arc[n][j]+(arc[n+1][j]-arc[n][j])*t for j in [0,1]]
                        clearance=min(distance(p,[s['lat'],s['lng']]) for s in stops)
                        candidates.append({'point':p,'calibration':calibration,'from':k,'to':k+1,'clearanceMeters':clearance,'arcMeters':total,'source':'served N02 corridor'})
                        break
                    left-=length
    assert candidates, 'No actual track midpoint fixture available; do not substitute synthetic route geometry'
    fixture=max(candidates,key=lambda x:x['clearanceMeters'])
    assert fixture['clearanceMeters']>400, fixture
    return fixture


def route_state(page):
    return page.evaluate("""() => ({
      endpoints:[...document.querySelectorAll('.journey-station-name')].map(e=>e.textContent),
      stops:[...document.querySelectorAll('[data-journey-stops] button')].map(e=>e.textContent),
      chosen:[...document.querySelectorAll('.journey-choices button.active')].map(e=>e.textContent),
      line:[...document.querySelectorAll('.journey-line')].map(e=>e.textContent),
      destination:document.querySelector('[data-destination-input]')?.value,
      ride:document.querySelector('[data-ride]')?.dataset.ride
    })""")


def capture(page):
    return page.evaluate("""() => ({
      state:document.querySelector('[data-journey-live]')?.dataset.state,
      title:document.querySelector('[data-live-title]')?.textContent,
      source:document.querySelector('[data-live-source]')?.textContent,
      note:document.querySelector('[data-live-note]')?.textContent,
      banner:document.querySelector('[data-journey-live]')?.textContent,
      selected:[...document.querySelectorAll('.journey-map-stop.is-selected')].map(e=>e.dataset.index),
      near:[...document.querySelectorAll('.journey-map-stop.is-gps-near')].map(e=>({index:+e.dataset.index,name:e.dataset.name})),
      estimates:[...document.querySelectorAll('.journey-gps-estimate')].map(e=>{const r=e.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2,html:e.outerHTML}}),
      lastknown:[...document.querySelectorAll('.journey-gps-lastknown')].map(e=>{const r=e.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2,html:e.outerHTML}}),
      glyphs:[...document.querySelectorAll('.journey-gps-marker')].map(e=>{const r=e.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2,w:r.width,h:r.height,transform:e.getAttribute('transform'),d:e.getAttribute('d'),html:e.outerHTML}}),
      watches:window.liveGPSWatchCount(),log:window.liveGPSLog,
      ride:document.querySelector('[data-ride]')?.dataset.ride,
      reminderActive:window.JTRHistory?.reminderActive,
      historyLayers:window.JTRHistory?.layers,
      historyState:history.state,
      previewTitle:document.querySelector('[data-station-preview] h2')?.textContent,
      drawn:document.querySelector('[data-station-preview]')?.dataset.journeyDrawn,
      basemap:document.querySelector('[data-station-preview]')?.dataset.basemap
    })""")


def status(page, state, trustworthy=False):
    banner=page.locator('[data-journey-live]')
    expect(banner).to_be_visible()
    expect(banner).to_have_attribute('data-state',state,timeout=12000)
    assert page.locator('[data-live-title]').inner_text().strip(), f'Empty {state} title'
    assert page.locator('[data-live-source]').inner_text().strip(), f'Empty {state} source'
    if trustworthy:
        expect(page.locator('.journey-gps-marker')).to_have_count(1)
        expect(page.locator('.journey-gps-marker')).to_be_visible()
        expect(page.locator('.journey-gps-estimate')).to_have_count(0)
        expect(page.locator('.journey-gps-lastknown')).to_have_count(0)
    else:
        expect(page.locator('.journey-gps-marker')).to_have_count(0)
        expect(page.locator('.journey-map-stop.is-gps-near')).to_have_count(0)
        if state != 'estimated':
            expect(page.locator('.journey-gps-estimate')).to_have_count(0)
        if state in ['idle','waiting','denied','estimated']:
            expect(page.locator('.journey-gps-lastknown')).to_have_count(0)
        if state=='lastknown':
            expect(page.locator('.journey-gps-lastknown')).to_have_count(1)
            expect(page.locator('.journey-gps-lastknown')).to_be_visible()
    return capture(page)


def fix(page, point, accuracy=15, age=0):
    page.evaluate('(p)=>window.liveGPSFix(...p)',[*point,accuracy,age])


def assert_denial(page,evidence):
    # Permission denial stops the original reminder asynchronously through React.
    # It may legitimately close the map and expose the original permission UI.
    expect(page.locator('[data-ride=on]')).to_have_count(0)
    page.wait_for_timeout(200)
    closed=page.locator('[data-station-preview][open]').count()==0
    evidence['denialClosedPreview']=closed
    assert page.evaluate('window.liveGPSWatchCount()')==0
    expect(page.locator('.journey-gps-marker')).to_have_count(0)
    expect(page.locator('.journey-gps-estimate')).to_have_count(0)
    expect(page.locator('.journey-gps-lastknown')).to_have_count(0)
    if not closed:
        return status(page,'denied')
    message=page.locator('body').inner_text()
    assert '定位權限' in message or '未能使用定位' in message, 'Denied permission hid map without a visible permission explanation'
    return {'closed':True,'permissionMessage':message,'watches':0}


def streets_ready(page):
    try:
        page.wait_for_function("""() => {
          const map=document.querySelector('[data-station-preview] .leaflet-container');if(!map)return false;
          const bounds=map.getBoundingClientRect();
          const tiles=[...map.querySelectorAll('canvas.leaflet-tile')].filter(c=>{const b=c.getBoundingClientRect();return b.right>bounds.left&&b.left<bounds.right&&b.bottom>bounds.top&&b.top<bounds.bottom});
          if(!tiles.length||tiles.some(c=>!c.classList.contains('leaflet-tile-loaded')))return false;
          return tiles.every(c=>{const px=c.getContext('2d').getImageData(0,0,c.width,c.height).data,colors=new Set();for(let i=0;i<px.length;i+=16){colors.add(`${px[i]},${px[i+1]},${px[i+2]}`);if(colors.size>12)return true}return false});
        }""", timeout=int(os.getenv('TILES_TIMEOUT_MS','30000')))
        return True
    except PWTimeout:
        return False


def screenshot(page, width, phase):
    ready=streets_ready(page)
    panel=page.locator('[data-station-preview][open]')
    assert panel.evaluate('e=>e.scrollWidth<=e.clientWidth'), 'Panel horizontal overflow'
    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'), 'Page horizontal overflow'
    page.locator('[data-journey-live]').scroll_into_view_if_needed()
    # All native GPS comes from MOCK; station coordinate details remain closed.
    assert page.locator('.station-preview-coordinate-details[open]').count()==0
    name=f'live-{width}-{phase}'+('' if ready else '-no-streets')+'.png'
    page.screenshot(path=str(SHOTS/name))
    if os.getenv('REQUIRE_STREETS')=='1':
        assert ready, 'GPS checks passed to this stage but genuine tiles unavailable'
    return {'file':name,'genuineGeographyReady':ready,'gpsIsSynthetic':True}


def exercise(page,width,evidence):
    # setup/catalog helpers perform genuine offered map choices; they do not inject state.
    evidence['selections']=DIRECT['setup'](page)
    DIRECT['visible_action'](page).click()
    panel=page.locator('[data-station-preview][open]')
    expect(panel).to_have_attribute('data-journey-drawn','yes',timeout=30000)
    journey=page.evaluate('window.JTRStationPreview.station.journey') # read only
    stops=DIRECT['catalog_segment'](page,journey)
    evidence['catalogStops']=[s['name'] for s in stops]
    evidence['idle']=status(page,'idle')
    assert page.evaluate('window.liveGPSWatchCount()')==0
    panel.locator('[data-station-preview-back]').click()
    expect(page.locator('[data-station-preview]')).to_have_count(0)
    start=reminder_control(page)
    if start.get_attribute('data-jtr-map-quick') != 'start':
        expect(start).to_have_attribute('data-start-ready','true')
    start_reminder(page)
    expect(page.locator('[data-ride=on]')).to_be_visible()
    assert page.evaluate('window.liveGPSWatchCount()')==1, 'Reminder must own exactly one native watch'
    stable=route_state(page)
    DIRECT['visible_action'](page).click()
    expect(panel).to_have_attribute('data-journey-drawn','yes',timeout=30000)
    evidence['waiting']=status(page,'waiting')
    assert page.evaluate('window.liveGPSWatchCount()')==1, 'Map opened a duplicate native watch'
    fixture=midpoint_fixture(page,stops)
    evidence['fixture']=fixture
    a,b=fixture['from'],fixture['to']
    selected=next(i for i in range(1,len(stops)-1) if i not in [a,b])
    panel.locator(f'.journey-map-stop[data-index="{selected}"]').click()
    expect(panel.locator('h2')).to_have_text(stops[selected]['name'])
    def preserve():
        assert route_state(page)==stable, 'Map/live presentation changed selected route or ride'
        assert capture(page)['selected']==[str(selected)], 'GPS stole manual station focus'
        assert capture(page)['previewTitle']==stops[selected]['name'], 'GPS changed selected station title'
        assert page.evaluate('window.liveGPSWatchCount()')==1, 'Native watch duplicated or cleared'
    point_a=[stops[a]['lat'],stops[a]['lng']]
    fix(page,point_a)
    near_a=status(page,'near',True)
    assert near_a['near']==[{'index':a,'name':stops[a]['name']}], near_a
    assert stops[a]['name'] in near_a['title'], near_a['title']
    preserve()
    evidence['nearA']=near_a
    evidence['nearScreenshot']=screenshot(page,width,'near')
    first=capture(page)['glyphs'][0]
    page.clock.fast_forward(round(distance(point_a,fixture['point'])/15*1000))
    fix(page,fixture['point'])
    between=status(page,'between',True)
    assert between['near']==[], 'Between must not claim proximity to a station'
    assert all(stops[i]['name'] in between['title'] for i in [a,b]), between['title']
    preserve()
    second=between['glyphs'][0]
    assert math.hypot(first['x']-second['x'],first['y']-second['y'])>2, 'New fix changed text but did not move actual rendered GPS glyph'
    evidence['between']=between
    evidence['betweenScreenshot']=screenshot(page,width,'between')
    point_b=[stops[b]['lat'],stops[b]['lng']]
    page.clock.fast_forward(round(distance(fixture['point'],point_b)/15*1000))
    fix(page,[stops[b]['lat'],stops[b]['lng']])
    near_b=status(page,'near',True)
    assert near_b['near']==[{'index':b,'name':stops[b]['name']}], near_b
    assert math.hypot(second['x']-near_b['glyphs'][0]['x'],second['y']-near_b['glyphs'][0]['y'])>2
    preserve()
    evidence['nearB']=near_b
    fix(page,fixture['point'],accuracy=1000)
    evidence['weak']=status(page,'weak')
    expect(page.locator('.journey-gps-lastknown')).to_have_count(1)
    preserve()
    page.clock.fast_forward(round(distance(point_b,point_a)/15*1000))
    fix(page,point_a)
    evidence['weakRecovery']=status(page,'near',True)
    # Browser clock advances real app timers; no app tracker/live state is edited.
    page.clock.fast_forward(int(os.getenv('STALE_MS','95000')))
    evidence['stale']=status(page,'lastknown')
    preserve()
    page.clock.fast_forward(round(distance(point_a,fixture['point'])/15*1000))
    fix(page,fixture['point'])
    evidence['staleRecovery']=status(page,'between',True)
    offpoint=[fixture['point'][0]+.05,fixture['point'][1]+.05]
    page.clock.fast_forward(2000)
    fix(page,offpoint)
    expect(page.locator('.journey-gps-marker')).to_have_count(0)
    evidence['rejectedTeleport']=capture(page)
    assert evidence['rejectedTeleport']['state'] in ['weak','estimated','rechecking','lastknown'], evidence['rejectedTeleport']
    page.clock.fast_forward(2500)
    fix(page,[offpoint[0]+.000005,offpoint[1]])
    evidence['offroute']=status(page,'offroute',True)
    assert evidence['offroute']['near']==[], 'Accurate offroute fix must not claim a nearby route station'
    preserve()
    page.clock.fast_forward(2000)
    fix(page,point_a)
    expect(page.locator('.journey-gps-marker')).to_have_count(0)
    evidence['rejectedReturnTeleport']=capture(page)
    page.clock.fast_forward(2500)
    fix(page,point_a)
    evidence['offrouteRecovery']=status(page,'near',True)
    page.evaluate('window.liveGPSError(2)')
    evidence['error']=status(page,'error')
    preserve()
    fix(page,point_a)
    evidence['errorRecovery']=status(page,'near',True)
    page.clock.fast_forward(round(distance(point_a,fixture['point'])/15*1000))
    fix(page,fixture['point'])
    evidence['beforeBack']=status(page,'between',True)
    before_back=capture(page)
    page.go_back()
    expect(page.locator('[data-station-preview]')).to_have_count(0)
    assert route_state(page)==stable
    assert page.evaluate('window.liveGPSWatchCount()')==1, 'Back destroyed active tracker'
    assert page.evaluate('window.liveGPSLog')==before_back['log'], 'Back touched native tracker lifecycle'
    DIRECT['visible_action'](page).click()
    expect(panel).to_have_attribute('data-journey-drawn','yes',timeout=30000)
    evidence['reopen']=status(page,'between',True)
    assert page.evaluate('window.liveGPSWatchCount()')==1
    page.evaluate('window.liveGPSError(1)')
    evidence['denied']=assert_denial(page,evidence)
    fix(page,fixture['point'])
    evidence['deniedIgnoresOldWatch']=assert_denial(page,evidence)
    if panel.count():
        panel.locator('[data-station-preview-back]').click()
    expect(page.locator('[data-station-preview]')).to_have_count(0)
    if page.locator('.dock .stop').count():
        page.locator('.dock .stop').click()
    assert page.evaluate('window.liveGPSWatchCount()')==0, 'Stop left native watch alive'
    start_reminder(page)
    assert page.evaluate('window.liveGPSWatchCount()')==1, 'Restart must own exactly one new watch'
    DIRECT['visible_action'](page).click()
    evidence['restartWaiting']=status(page,'waiting')
    fix(page,point_a)
    evidence['deniedRecovery']=status(page,'near',True)
    assert route_state(page)==stable, 'Stop/restart changed actual route'
    evidence['passed']=True


def exercise_estimation(page,width,evidence):
    evidence['selections']=DIRECT['setup'](page)
    start_reminder(page)
    assert page.evaluate('window.liveGPSWatchCount()')==1
    stable=route_state(page)
    DIRECT['visible_action'](page).click()
    panel=page.locator('[data-station-preview][open]')
    expect(panel).to_have_attribute('data-journey-drawn','yes',timeout=30000)
    status(page,'waiting')
    evidence['initialGeographyReady']=streets_ready(page)
    # An initial bad fix or error is not evidence of train movement.
    journey=page.evaluate('window.JTRStationPreview.station.journey')
    stops=DIRECT['catalog_segment'](page,journey)
    fixture=midpoint_fixture(page,stops)
    evidence['fixture']=fixture
    fix(page,fixture['point'],accuracy=1000)
    evidence['initialWeak']=status(page,'weak')
    page.evaluate('window.liveGPSError(2)')
    evidence['initialError']=status(page,'error')
    selected=next(i for i in range(1,len(stops)-1) if i not in [fixture['from'],fixture['to']])
    panel.locator(f'.journey-map-stop[data-index="{selected}"]').click()
    # The original reminder also needs an observed station anchor; do not jump
    # from its assumed origin to a moving point several kilometres away.
    origin=stops[fixture['from']]
    fix(page,[origin['lat'],origin['lng']])
    evidence['departureAnchor']=status(page,'near',True)
    page.clock.fast_forward(20000)
    calibration=[]
    for point in fixture['calibration']:
        page.clock.fast_forward(10000)
        fix(page,point)
        result=capture(page)
        assert result['state'] in ['near','between'], result
        expect(page.locator('.journey-gps-marker')).to_have_count(1)
        calibration.append(result)
    evidence['calibration']=calibration
    assert calibration[-1]['state']=='between', 'Calibration must end while moving between stops'
    def estimated():
        snap=status(page,'estimated')
        expect(page.locator('.journey-gps-estimate')).to_have_count(1)
        expect(page.locator('.journey-gps-estimate')).to_be_visible()
        assert '推算' in snap['source'], snap['source']
        assert snap['selected']==[str(selected)], 'Estimate stole manually selected stop'
        assert route_state(page)==stable, 'Estimate affected selected route/ride'
        assert snap['watches']==1, 'Estimation opened another watch'
        assert any(stops[i]['name'] in snap['title'] and stops[i+1]['name'] in snap['title'] for i in range(len(stops)-1)), snap['title']
        return capture(page)
    # Weak quality after a moving history must replace, never relabel, GPS glyph.
    page.clock.fast_forward(4000)
    fix(page,fixture['point'],accuracy=1000)
    evidence['weakEstimate']=estimated()
    first=evidence['weakEstimate']['estimates'][0]
    page.clock.fast_forward(10000)
    evidence['advancedEstimate']=estimated()
    second=evidence['advancedEstimate']['estimates'][0]
    assert math.hypot(first['x']-second['x'],first['y']-second['y'])>1, 'Estimated glyph never progressed'
    evidence['estimateScreenshot']=screenshot(page,width,'estimated')
    # Error does not resurrect the precise blue marker.
    page.evaluate('window.liveGPSError(2)')
    evidence['errorEstimate']=estimated()
    # Restore reliable coordinates: estimated glyph must be removed outright.
    fix(page,fixture['point'])
    evidence['reacquisition']=status(page,'between',True)
    # Keep the observed forward motion; silence means no callbacks at all.
    page.clock.fast_forward(int(os.getenv('ESTIMATE_OUTAGE_MS','16000')))
    evidence['silenceEstimate']=estimated()
    page.clock.fast_forward(int(os.getenv('LONG_OUTAGE_MS','650000')))
    evidence['longOutage']=estimated()
    long=evidence['longOutage']
    assert any(stops[i]['name'] in long['title'] for i in range(fixture['to']+1,len(stops))), 'Long calibrated outage stalled at first station interval instead of continuing within the ride leg'
    assert '推算' in long['source'] and long['note'].strip(), 'Long-outage estimate lost source/confidence disclosure'
    alerts=' '.join(page.locator('[data-alert]').all_text_contents())
    assert not any(term in alerts for term in ['行程結束。','進入三鷹。']), 'Display-only estimate produced a formal arrival'
    page.clock.fast_forward(10000)
    evidence['longOutageContinues']=estimated()
    # An early/late actual observation overrides prediction rather than silently
    # preserving the old predicted location or station index.
    fix(page,fixture['point'])
    evidence['longOutageRecovery']=status(page,'between',True)
    page.evaluate('window.liveGPSError(1)')
    evidence['deniedNoEstimate']=assert_denial(page,evidence)
    if panel.count():
        panel.locator('[data-station-preview-back]').click()
    if page.locator('.dock .stop').count():
        page.locator('.dock .stop').click()
    assert page.evaluate('window.liveGPSWatchCount()')==0
    start_reminder(page)
    assert page.evaluate('window.liveGPSWatchCount()')==1
    DIRECT['visible_action'](page).click()
    status(page,'waiting')
    fix(page,fixture['point'])
    status(page,'between',True)
    panel.locator('[data-station-preview-back]').click()
    page.locator('.dock .stop').click()
    assert page.evaluate('window.liveGPSWatchCount()')==0
    DIRECT['visible_action'](page).click()
    evidence['stoppedNoEstimate']=status(page,'idle')
    page.clock.fast_forward(20000)
    evidence['stoppedStillIdle']=status(page,'idle')
    evidence['passed']=True


def main():
    SHOTS.mkdir(parents=True,exist_ok=True)
    results=[]
    with sync_playwright() as p:
        browser=p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/usr/bin/chromium'))
        scenarios=os.getenv('SCENARIOS','exact,estimated').split(',')
        for width,scenario in [(w,s) for w in WIDTHS for s in scenarios]:
            evidence={'base':BASE,'width':width,'scenario':scenario,'passed':False,'syntheticGPSOnly':True,'limitations':[]}
            results.append(evidence)
            context=browser.new_context(viewport={'width':width,'height':844},is_mobile=width<700,has_touch=True)
            context.add_init_script(MOCK)
            page=context.new_page()
            page.clock.install()
            page.set_default_timeout(15000)
            errors=[];failures=[];consoles=[]
            page.on('pageerror',lambda e:errors.append(str(e)))
            page.on('console',lambda m:consoles.append({'type':m.type,'text':m.text}))
            page.on('requestfailed',lambda r:failures.append({'url':r.url,'failure':r.failure}))
            try:
                (exercise_estimation if scenario=='estimated' else exercise)(page,width,evidence)
                assert not errors,errors
                print(f'{width}px {scenario} PASS',flush=True)
            except Exception as exc:
                evidence['failure']=str(exc)
                evidence['traceback']=traceback.format_exc()
                evidence['failureState']=capture(page)
                page.screenshot(path=str(SHOTS/f'live-{width}-{scenario}-failure.png'))
                (SHOTS/f'live-{width}-{scenario}-failure.txt').write_text(page.locator('body').inner_text()+'\n')
                print(f'{width}px {scenario} FAIL {exc}',flush=True)
            finally:
                evidence['pageErrors']=errors;evidence['networkFailures']=failures
                evidence['console']=consoles
                (SHOTS/'evidence.json').write_text(json.dumps(results,ensure_ascii=False,indent=2)+'\n')
                context.close()
        browser.close()
    assert all(e['passed'] for e in results), f'Regression failed; see {SHOTS}/evidence.json'


if __name__=='__main__':
    main()
