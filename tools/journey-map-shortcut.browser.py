#!/usr/bin/env python3
"""Real original Japan UI shortcut QA. No app-state/route injection or forced clicks.

BASE=http://127.0.0.1:4199/japan-train-reminder-rewrite/ \
 QA=/tmp/jtr-shortcut/qa/local python3 tools/journey-map-shortcut.browser.py
WIDTHS=390,320; CASES=direct,transfer,negative (default); HEIGHT=844.
BASE may be the official public URL. Each case owns a fresh mobile Chromium
context; run this standalone, never via the shared interactive browser.
GPS is a native-API spy with synthetic fixes only; no real position is requested.
Shortcut inputs use touchscreen coordinates AFTER viewport/hit-test assertions:
Playwright locator auto-scroll cannot mask a below-fold or obscured shortcut.
Read-only payload and rendered markers/tracks are compared to the existing map.
"""
import importlib.util
import json
import os
import re
import traceback
from pathlib import Path
from browser_compat import enter_japan_picker, open_picker, transfer_options, apply_route, reveal, start_reminder
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1]
BASE = os.getenv('BASE', 'http://127.0.0.1:4199/japan-train-reminder-rewrite/').rstrip('/') + '/'
QA = Path(os.getenv('QA', os.getenv('SHOTS', '/tmp/jtr-shortcut/qa/local')))
WIDTHS = [int(v) for v in os.getenv('WIDTHS', '390,320').split(',')]
CASES = os.getenv('CASES', 'direct,transfer,negative').split(',')
HEIGHT = int(os.getenv('HEIGHT', '844'))


def load(name, filename):
    spec = importlib.util.spec_from_file_location(name, ROOT / 'tools' / filename)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    module.BASE = BASE
    return module


direct = load('shortcut_direct', 'direct-journey-map.browser.py')
nav = load('shortcut_nav', 'diagram-navigation.browser.py')
MOCK = r"""(() => {
 const watches=new Map();let serial=0;
 window.shortcutGPS=[];window.shortcutInputs=[];
 Object.defineProperty(navigator,'geolocation',{value:{
  getCurrentPosition:(ok,error,options)=>{shortcutGPS.push({get:true,options});error?.({code:1,message:'QA synthetic permission'})},
  watchPosition:(ok,error,options)=>{const id=++serial;watches.set(id,{ok,error});shortcutGPS.push({watch:id,options});return id},
  clearWatch:id=>{watches.delete(id);shortcutGPS.push({clear:id})}
 }});
 window.shortcutWatchCount=()=>watches.size;
 window.shortcutFix=(lat,lng)=>{for(const c of watches.values())c.ok({coords:{latitude:lat,longitude:lng,accuracy:15,altitude:null,altitudeAccuracy:null,heading:null,speed:null},timestamp:Date.now()})};
 for(const type of ['pointerdown','pointerup','click'])addEventListener(type,e=>{
  const q=e.target.closest?.('[data-jtr-map-quick],[data-simple-route-start]');
  if(q)shortcutInputs.push({type,action:q.dataset.jtrMapQuick||'start',scroll:scrollY,trusted:e.isTrusted,x:e.clientX,y:e.clientY});
 },true);
})();"""


def state(page):
    return page.evaluate("""() => ({
      endpoints:[...document.querySelectorAll('.journey-station-name')].map(e=>e.textContent),
      directStops:[...document.querySelectorAll('[data-journey-stops] button')].map(e=>e.textContent),
      transferStops:[...document.querySelectorAll('[data-auto-route-station]')].map(e=>e.dataset.autoRouteStation),
      chosen:[...document.querySelectorAll('.journey-choices button.active')].map(e=>e.textContent),
      line:[...document.querySelectorAll('.journey-line')].map(e=>e.textContent),
      destination:document.querySelector('[data-destination-input]')?.value,
      ride:document.querySelector('[data-ride]')?.dataset.ride,
      reminder:window.JTRHistory?.reminderActive,
      gps:window.shortcutGPS,watches:window.shortcutWatchCount(),
      inputs:window.shortcutInputs,scroll:scrollY,history:history.state,
      layers:window.JTRHistory?.layers,
      previews:document.querySelectorAll('[data-station-preview][open]').length
    })""")


def stable_route(s):
    return {k:s.get(k) for k in ['endpoints','directStops','transferStops','chosen','line','destination']}


def measure(page, locator):
    assert locator.count() == 1, f'Expected one control, found {locator.count()}'
    return locator.evaluate("""e=>{
      const r=e.getBoundingClientRect(),v=visualViewport;
      const x=r.left+r.width/2,y=r.top+r.height/2,hit=document.elementFromPoint(x,y);
      return {text:e.innerText,x:r.x,y:r.y,w:r.width,h:r.height,scroll:scrollY,
        viewport:{x:v.offsetLeft,y:v.offsetTop,width:v.width,height:v.height},
        visible:getComputedStyle(e).display!=='none'&&getComputedStyle(e).visibility!=='hidden',
        disabled:e.disabled||e.getAttribute('aria-disabled')==='true',hit:!!hit&&(hit===e||e.contains(hit))};
    }""")


def in_view(page, selector):
    locator=page.locator(selector).filter(visible=True)
    expect(locator).to_have_count(1)
    box=measure(page,locator);v=box['viewport']
    assert box['visible'] and not box['disabled'] and box['hit'], ('shortcut hidden/disabled/covered',box)
    assert box['w']>0 and box['h']>=44, ('shortcut not a usable mobile hit target',box)
    assert box['x']>=v['x']-1 and box['y']>=v['y']-1 and box['x']+box['w']<=v['x']+v['width']+1 and box['y']+box['h']<=v['y']+v['height']+1, ('shortcut outside current viewport; NO auto-scroll permitted',box)
    return box


def tap_shortcut(page, action, selector=None):
    selector=selector or f'[data-jtr-map-quick="{action}"]'
    box=in_view(page,selector)
    previous=len(state(page)['inputs'])
    page.touchscreen.tap(box['x']+box['w']/2,box['y']+box['h']/2)
    events=state(page)['inputs'][previous:]
    assert [e['type'] for e in events]==['pointerdown','pointerup','click'], ('Not exactly one real trusted tap',events)
    assert all(e['trusted'] and e['action']==action for e in events),events
    assert abs(events[0]['scroll']-box['scroll'])<=1, ('input scrolled before tap',box,events)
    return {'box':box,'events':events}


def no_false_start(page, phase):
    controls=page.locator('[data-jtr-map-quick=start]').filter(visible=True)
    for i in range(controls.count()):
        e=controls.nth(i)
        assert not e.is_enabled() or e.get_attribute('aria-disabled')=='true', f'False ready shortcut during {phase}'
    assert state(page)['watches']==0 and not state(page)['gps'], f'{phase} requested GPS'
    assert not page.locator('[data-jtr-map-quick=open]:visible').count(), f'False running shortcut during {phase}'
    return {'phase':phase,'state':state(page),'visibleStartCount':controls.count()}


def original_action(page):
    # The preserved original map-only action, never the shortcut or an app helper.
    controls=page.locator('[data-open-journey-map]:visible').filter(has_text=re.compile('全程地圖|預覽地圖'))
    assert controls.count(), 'Missing original map-only control'
    return controls.first


def map_signature(page, expected_names, leg_count):
    panel=page.locator('[data-station-preview][open]')
    expect(panel).to_have_count(1)
    expect(panel).to_have_attribute('data-journey-drawn','yes',timeout=30000)
    expect(panel).to_have_attribute('data-journey-map','overview')
    expect(panel.locator('.leaflet-container')).to_have_count(1)
    expect(panel.locator('.journey-map-stop')).to_have_count(len(expected_names))
    # Allow real asynchronous official geometry to settle, but never inject it.
    page.wait_for_function("""()=>[...document.querySelectorAll('[data-station-preview][open] .journey-map-track')].some(e=>e.dataset.kind==='track')""",timeout=30000)
    page.wait_for_timeout(350)
    result=page.evaluate(r"""()=>({
      journey:window.JTRStationPreview.station.journey,
      markers:[...document.querySelectorAll('[data-station-preview][open] .journey-map-stop')].map(e=>({name:e.dataset.name,index:+e.dataset.index,leg:e.dataset.leg,role:e.dataset.role})).sort((a,b)=>a.index-b.index),
      tracks:[...document.querySelectorAll('[data-station-preview][open] .journey-map-track')].map(e=>({leg:e.dataset.leg,kind:e.dataset.kind,d:e.getAttribute('d')})),
      legend:document.querySelector('[data-station-preview][open] .journey-map-legend')?.innerText,
      mode:document.querySelector('[data-station-preview][open]')?.dataset.journeyMap,
      renderer:[...document.scripts].map(e=>e.src).filter(x=>/\/(station-preview|journey-map|journey-track)\.js/.test(x)),
      live:document.querySelector('[data-station-preview][open] [data-journey-live]')?.dataset.state,
      feedKey:window.JTRLiveFeed?.get()?.key
    })""")
    journey=result['journey']
    assert len(journey['legs'])==leg_count, journey
    assert [s['name'] for s in journey['stops']]==expected_names,journey
    assert [m['name'] for m in result['markers']]==expected_names,result['markers']
    assert {t['leg'] for t in result['tracks']}=={str(i) for i in range(leg_count)},result['tracks']
    assert all(t['kind'] in ['track','guide'] and t['d'] for t in result['tracks'])
    assert any(len(re.findall(r'-?\d+(?:\.\d+)?',t['d']))>8 for t in result['tracks'] if t['kind']=='track'), 'Original bent track geometry missing'
    assert panel.evaluate('e=>e.scrollWidth<=e.clientWidth'), 'Map horizontal overflow'
    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'), 'Page horizontal overflow'
    return result


def identity(sig):
    j=sig['journey']
    # Selected station focus may change; the exact selected path, legs, stop
    # order, source coordinates, and renderer must not change.
    return {'key':j.get('key'),'stops':j['stops'],'legs':j['legs'],
            'markers':sig['markers'],'renderer':sig['renderer']}


def close_native(page, before, evidence, phase, *, just_started=False):
    page.go_back()
    expect(page.locator('[data-station-preview]')).to_have_count(0)
    page.wait_for_timeout(900) # Catch effect-driven accidental reopen after popstate.
    after=state(page)
    assert after['previews']==0, 'Hardware/browser Back reopened the map'
    assert stable_route(after)==stable_route(before), 'Back changed selected path'
    for k in ['gps','watches','ride','reminder']:
        assert after.get(k)==before.get(k), ('Back altered original reminder lifecycle',k,before,after)
    if just_started:
        # Parent changed from setup to a running itinerary; their document scroll
        # offsets are not equivalent. Real navigation must focus its usable shortcut.
        assert after['layers'][-1]=='itinerary' and after['ride']=='on'
        assert page.evaluate('document.activeElement?.dataset.jtrMapQuick')=='open'
        in_view(page,'[data-jtr-map-quick=open]')
    else:
        # Ordinary preview and re-open return to the same document layout.
        assert abs(after['scroll']-before['scroll'])<=3, ('Back failed to restore original input scroll',before['scroll'],after['scroll'])
    evidence[phase]=after
    return after


def pick_transfer(page,evidence):
    page.goto(BASE,wait_until='networkidle')
    enter_japan_picker(page)
    no_false_start(page,'Japan without endpoints')
    frame=nav.map_frame(page)
    nav.choose_map_station(frame,'湯島','#pick-origin')
    nav.choose_map_station(frame,'広尾','#pick-destination')
    expect(page.locator('.station-map-dialog')).to_have_count(0)
    no_false_start(page,'unapplied transfer endpoints')
    transfer_options(page)
    options=page.locator('button[data-auto-route]').evaluate_all("es=>es.filter(e=>/^\\d+$/.test(e.dataset.autoRoute)).map(e=>({id:e.dataset.autoRoute,text:e.innerText}))")
    evidence['offeredItineraries']=options
    no_false_start(page,'unapplied route alternatives')
    offered_names=page.locator('[data-auto-route=options] [data-auto-route-station]').evaluate_all('es=>es.map(e=>e.dataset.autoRouteStation)')
    if page.locator('[data-simple-route-start]').count():
        proposal=page.locator('[data-auto-route=options] .simple-route-proposal').first
        for name in ['湯島','霞ヶ関','広尾']:
            expect(proposal).to_contain_text(name)
        evidence['selectedItinerary']={'id':'0','expectedStops':nav.EXPECTED,'interchange':'霞ヶ関','staging':'unapplied proposed map reference; exact stops asserted from original preview'}
        return nav.EXPECTED
    assert offered_names==nav.EXPECTED, f'Displayed offer is not the explicit expected 霞ヶ関 itinerary: {offered_names}'
    evidence['selectedItinerary']={'id':'0','displayedStops':offered_names,'interchange':'霞ヶ関'}
    apply_route(page)
    expect(page.locator('[data-auto-route="current"]')).to_contain_text('第 1/2 段')
    names=page.locator('[data-auto-route-station]').evaluate_all('es=>es.map(e=>e.dataset.autoRouteStation)')
    assert names==nav.EXPECTED,names
    return names


def exercise(page,width,case,evidence):
    if case=='transfer':
        names=pick_transfer(page,evidence);legs=2
    else:
        if case=='direct-holiday':direct.SERVICE_ID='jre-chuo-rapid-holiday-tokyo-mitaka'
        else:direct.SERVICE_ID='jre-chuo-rapid-weekday-tokyo-mitaka'
        evidence['selectedServices']=direct.setup(page)
        names=page.locator('[data-journey-stops] button').all_text_contents();legs=1
    page.wait_for_timeout(400)
    ready=state(page);evidence['decisionState']=ready
    # Ordinary decision controls may scroll naturally; no manual scroll/reset
    # is done here. Test the actual first visible viewport after that decision.
    assert ready['watches']==0 and not ready['gps'], 'Route selection requested native GPS'
    start_selector='[data-auto-route="0"][data-simple-route-start]' if case=='transfer' and page.locator('[data-simple-route-start]').count() else '[data-jtr-map-quick=start]'
    evidence['readyShortcut']=in_view(page,start_selector)
    assert not page.locator('[data-jtr-map-quick=open]:visible').count()
    page.screenshot(path=str(QA/f'{case}-{width}-ready.png'))
    # A separate context supplies the existing map-only reference. The actual
    # shortcut context has NEVER previewed a map before its first real tap.
    reference_context=page.context.browser.new_context(viewport={'width':width,'height':HEIGHT},is_mobile=True,has_touch=True)
    reference_context.add_init_script(MOCK)
    reference_page=reference_context.new_page();reference_page.set_default_timeout(15000)
    try:
        if legs==2:pick_transfer(reference_page,{})
        else:direct.setup(reference_page)
        reference_page.wait_for_timeout(400)
        reference_ready=state(reference_page)
        original_action(reference_page).click()
        reference=map_signature(reference_page,names,legs);evidence['originalPreview']=reference
        preview=state(reference_page)
        assert stable_route(preview)==stable_route(reference_ready) and preview['gps']==reference_ready['gps'] and preview['watches']==0, 'Map-only preview started/mutated reminder'
        assert reference['live']=='idle',reference['live']
        if legs==1:
            direct.catalog_segment(reference_page,reference['journey'])
            assert reference['journey']['legs'][0]['pathId']==direct.SERVICE_ID,reference['journey']['legs']
        else:
            assert bool(reference['journey'].get('proposed')) == bool(reference_page.locator('[data-simple-route-start]').count()), 'Reference proposal/applied status does not match real decision UI'
            evidence['chosenPathIds']=[leg['pathId'] for leg in reference['journey']['legs']]
        close_native(reference_page,reference_ready,evidence,'previewBack')
    finally:
        reference_context.close()
    assert state(page)==ready, 'Reference collection affected independent cold shortcut context'
    evidence['startTap']=tap_shortcut(page,'start',start_selector)
    expect(page.locator('[data-ride=on]')).to_be_visible()
    started=map_signature(page,names,legs);evidence['startedMap']=started
    active=state(page)
    assert active['watches']==1 and len([e for e in active['gps'] if 'watch' in e])==1, 'One tap must start exactly one original native watcher'
    assert not any('clear' in e for e in active['gps']),active['gps']
    assert active['reminder'] is True, 'Original reminder lifecycle did not start'
    # Starting the original ride unmounts its direct decision form. Exact
    # payload equality below checks selection across that genuine UI transition.
    assert identity(started)==identity(reference), 'Shortcut did not open identical original selected map'
    assert started['tracks']==reference['tracks'], 'Shortcut changed original rendered bent journey tracks'
    assert started['live']=='waiting',started['live']
    if started.get('feedKey'):
        assert started['feedKey']==started['journey']['key'], 'Map attached to a different ride feed'
    page.screenshot(path=str(QA/f'{case}-{width}-travelling.png'))
    # The original ride may scroll while starting. Back restores the actual
    # first-tap viewport without undoing its new running reminder state.
    expect(page.locator('[data-station-preview-back]')).to_have_attribute('aria-label','返回行程')
    close_native(page,active,evidence,'activeBack',just_started=True)
    evidence['runningShortcut']=in_view(page,'[data-jtr-map-quick=open]')
    assert not page.locator('[data-jtr-map-quick=start]:visible').count(), 'Running ride still advertises a start shortcut'
    for i in range(2):
        before=state(page)
        evidence[f'reopenTap{i}']=tap_shortcut(page,'open')
        reopened=map_signature(page,names,legs)
        assert identity(reopened)==identity(reference), 'Retap changed selected original map'
        after=state(page)
        assert after['gps']==before['gps'] and after['watches']==1, 'Retap restarted/duplicated native watcher'
        close_native(page,before,evidence,f'reopenBack{i}')
        in_view(page,'[data-jtr-map-quick=open]')
    evidence['finalState']=state(page)
    evidence['optionalSaverControls']=page.locator('[data-screen-saver], [data-screen-lock]').count()
    evidence['passed']=True


def negative(page,evidence):
    page.goto(BASE,wait_until='networkidle')
    phases=[no_false_start(page,'homepage')]
    enter_japan_picker(page);phases.append(no_false_start(page,'Japan no route'))
    frame=nav.map_frame(page)
    nav.choose_map_station(frame,'湯島','#pick-origin')
    # The actual picker remains open while the origin alone is selected.
    phases.append(no_false_start(page,'origin only; destination absent'))
    nav.choose_map_station(frame,'広尾','#pick-destination')
    expect(page.locator('.station-map-dialog')).to_have_count(0)
    phases.append(no_false_start(page,'endpoints without applied transfer'))
    transfer_options(page)
    options=page.locator('button[data-auto-route]').evaluate_all("es=>es.filter(e=>/^\\d+$/.test(e.dataset.autoRoute)).map(e=>({id:e.dataset.autoRoute,text:e.innerText}))")
    assert options,'No real proposed route available for negative test'
    phases.append(no_false_start(page,'proposed alternatives not selected'))
    evidence.update(phases=phases,offeredAlternatives=options,passed=True,
      limitations=['Direct common-line ambiguity is not constructed in this negative case; unapplied real transfer choices are tested.'])


def main():
    QA.mkdir(parents=True,exist_ok=True)
    results=[]
    with sync_playwright() as p:
        browser=p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/usr/bin/chromium'))
        for width in WIDTHS:
            for case in CASES:
                context=browser.new_context(viewport={'width':width,'height':HEIGHT},is_mobile=True,has_touch=True)
                context.add_init_script(MOCK)
                page=context.new_page();page.set_default_timeout(15000)
                errors=[];network=[]
                page.on('pageerror',lambda e:errors.append(str(e)))
                page.on('requestfailed',lambda r:network.append({'url':r.url,'failure':r.failure}))
                evidence={'base':BASE,'width':width,'height':HEIGHT,'case':case,'passed':False,
                  'syntheticGPSOnly':True,'limitations':['Chromium browser Back models history popstate, not physical Android/iOS hardware.','Synthetic native GPS spy verifies ownership, not OS background location or sound delivery.','Street tile appearance is not a release gate here; original real bent journey tracks are required.','Screen saver/time control duplication is recorded only, not independently asserted.']}
                results.append(evidence)
                try:
                    if case=='negative':negative(page,evidence)
                    else:exercise(page,width,case,evidence)
                    assert not errors,errors
                    print(f'{width}px {case} PASS',flush=True)
                except Exception as exc:
                    evidence.update(passed=False,failure=str(exc),traceback=traceback.format_exc())
                    try:
                        evidence['failureState']=state(page)
                        page.screenshot(path=str(QA/f'{case}-{width}-failure.png'))
                        (QA/f'{case}-{width}-failure.txt').write_text(page.locator('body').inner_text()+'\n')
                    except Exception as diagnostic: evidence['diagnosticFailure']=str(diagnostic)
                    print(f'{width}px {case} FAIL {exc}',flush=True)
                finally:
                    evidence['pageErrors']=errors;evidence['networkFailures']=network
                    (QA/'evidence.json').write_text(json.dumps(results,ensure_ascii=False,indent=2)+'\n')
                    context.close()
        browser.close()
    assert all(e['passed'] for e in results), f'Shortcut regression failed; see {QA}/evidence.json'
    print('PASS journey-map-shortcut.browser.py; real selected UI, coordinate-only one tap, original map and one GPS watcher',flush=True)


if __name__=='__main__':
    main()
