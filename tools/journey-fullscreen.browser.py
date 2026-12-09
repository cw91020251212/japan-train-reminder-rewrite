#!/usr/bin/env python3
"""Real pictured itinerary / fullscreen regression in isolated mobile Chromium.

BASE=http://127.0.0.1:4199/japan-train-reminder-rewrite/ \
 QA=/tmp/jtr-fullscreen/qa WIDTHS=390,320,844x390 \
 python3 tools/journey-fullscreen.browser.py
SHOTS is an alias for QA. WIDTHS accepts widths (height 844) or WIDTHxHEIGHT.
LARGE_TYPE=1 uses the application's actual 特大字 button in an extra 390px case.
CHROMIUM_PATH defaults to /usr/bin/chromium; TILES_TIMEOUT_MS defaults to 30000.
NATIVE_EXIT=1 tests document.exitFullscreen when genuine native entry succeeds.
DENY_NATIVE=1 is a separate diagnostic context that rejects only the browser
Fullscreen API; it tests viewport fallback, not actual Android permission UI.

Only genuine map-picker search, route planning, offered diagrams, station pins,
buttons, and browser Back are used. App state, route data, tiles and assets are
never injected or intercepted. The active-reminder case replaces ONLY the
native geolocation API, clearly recording synthetic coordinates from the served
selected itinerary. No shared browser, app edits, commits, or deployment.
Clean screenshots require real visible loaded basemap tiles with pixel variation.
JSON records layout checks separately so a CSS failure does not skip navigation.
Exit 1 means a functional/layout check failed; see QA/evidence.json.
"""
import json
import os
import runpy
import traceback
from pathlib import Path
from browser_compat import enter_japan_picker, open_picker, transfer_options, apply_route, reveal, start_reminder
from playwright.sync_api import sync_playwright, expect, TimeoutError as PWTimeout

BASE = os.getenv('BASE', 'http://127.0.0.1:4199/japan-train-reminder-rewrite/').rstrip('/') + '/'
QA = Path(os.getenv('QA', os.getenv('SHOTS', '/tmp/jtr-fullscreen/qa')))
EXPECTED = ['人形町', '日本橋', '宝町', '東銀座', '新橋', '汐留']
NAV = runpy.run_path(str(Path(__file__).with_name('diagram-navigation.browser.py')))
GPS = r"""(() => {
 const watches=new Map();let serial=0;window.fullscreenGPSLog=[];
 Object.defineProperty(navigator,'geolocation',{value:{
  getCurrentPosition:(ok,err)=>{fullscreenGPSLog.push({get:true});err?.({code:1,message:'Synthetic test API'})},
  watchPosition:(ok,err,options)=>{let id=++serial;watches.set(id,{ok,err});fullscreenGPSLog.push({watch:id,options});return id},
  clearWatch:id=>{watches.delete(id);fullscreenGPSLog.push({clear:id})}
 }});
 window.fullscreenGPSCount=()=>watches.size;
 window.fullscreenGPSFix=(lat,lng)=>{const timestamp=Date.now();fullscreenGPSLog.push({fix:true,lat,lng,timestamp,synthetic:true});for(const w of watches.values())w.ok({coords:{latitude:lat,longitude:lng,accuracy:15,altitude:null,altitudeAccuracy:null,heading:null,speed:null},timestamp})};
})();"""


def check(evidence, label, passed, detail=None):
    evidence.setdefault('checks', []).append({'check': label, 'passed': bool(passed), 'detail': detail})
    print(('PASS ' if passed else 'FAIL ') + label, flush=True)


def setup(page, large=False):
    page.goto(BASE, wait_until='networkidle')
    enter_japan_picker(page)
    if large:
        page.go_back()
        expect(page.locator('.station-map-dialog')).to_have_count(0)
        button = page.get_by_role('button', name='特大字', exact=True)
        button.click()
        expect(button).to_have_attribute('aria-pressed', 'true')
    open_picker(page)
    frame = NAV['map_frame'](page)
    NAV['choose_map_station'](frame, '人形町', '#pick-origin')
    NAV['choose_map_station'](frame, '汐留', '#pick-destination')
    expect(page.locator('.station-map-dialog')).to_have_count(0)
    transfer_options(page)
    rows = page.locator('[data-auto-route="options"] [data-auto-route-station]')
    names = rows.evaluate_all('(es)=>es.map(e=>e.dataset.autoRouteStation)')
    if rows.count():
        assert names == EXPECTED, f'Actual first proposed topology changed: {names}'
        return rows
    proposal = page.locator('[data-auto-route=options] .simple-route-proposal').first
    expect(proposal).to_contain_text('人形町')
    expect(proposal).to_contain_text('新橋')
    expect(proposal).to_contain_text('汐留')
    return proposal.locator('[data-open-journey-map]')


def state(page):
    return page.evaluate("""() => ({
      route:[...document.querySelectorAll('[data-auto-route-station]')].map(e=>e.dataset.autoRouteStation),
      endpoints:[...document.querySelectorAll('.journey-station-name')].map(e=>e.textContent),
      inputs:[...document.querySelectorAll('[data-destination-input]')].map(e=>e.value),
      leg:document.querySelector('[data-auto-route="current"]')?.textContent,
      ride:document.querySelector('[data-ride]')?.dataset.ride,
      reminder:window.JTRHistory?.reminderActive,
      next:document.querySelector('[data-next]')?.textContent,
      remaining:document.querySelector('[data-remaining]')?.textContent,
      alert:[...document.querySelectorAll('[data-alert]')].map(e=>e.textContent),
      watches:window.fullscreenGPSCount(),
      lifecycle:window.fullscreenGPSLog.filter(x=>x.watch||x.clear),
      scroll:scrollY
    })""")


def stable(page, before, evidence, label):
    after = state(page)
    check(evidence, label, {k:v for k,v in after.items() if k!='scroll'} == {k:v for k,v in before.items() if k!='scroll'}, {'before':before,'after':after})


def identity(page, evidence):
    journey = page.evaluate('window.JTRStationPreview.station.journey')  # read only
    names = [s['name'] for s in journey['stops']]
    assert names == EXPECTED, names
    assert [leg['pathId'] for leg in journey['legs']] == ['x9031', 'p2430'], journey['legs']
    response = page.request.get(BASE + 'data/lines.json')
    assert response.ok
    catalog = {line['id']:line for line in response.json()}
    for leg in journey['legs']:
        for stop in leg['stops']:
            original = catalog[leg['pathId']]['stations'][stop['lineIndex']]
            assert (stop['name'],stop['lat'],stop['lng']) == (original['name'],original['lat'],original['lng'])
    evidence['itinerary'] = {'names':names,'proposed':journey.get('proposed',False),'key':journey['key'], 'legs':[{'pathId':leg['pathId'],'names':[s['name'] for s in leg['stops']]} for leg in journey['legs']]}
    return journey


def tiles_ready(page):
    try:
        page.wait_for_function("""() => {
          const map=document.querySelector('[data-station-preview] .leaflet-container');if(!map)return false;
          const bounds=map.getBoundingClientRect();
          const tiles=[...map.querySelectorAll('.leaflet-tile')].filter(c=>{const b=c.getBoundingClientRect();return b.right>bounds.left&&b.left<bounds.right&&b.bottom>bounds.top&&b.top<bounds.bottom});
          if(!tiles.length||tiles.some(c=>!c.classList.contains('leaflet-tile-loaded')))return false;
          return tiles.every(c=>{
            if(c.tagName==='IMG')return c.complete&&c.naturalWidth>0;
            if(c.tagName!=='CANVAS')return false;
            try {const pixels=c.getContext('2d').getImageData(0,0,c.width,c.height).data,colors=new Set();for(let i=0;i<pixels.length;i+=16){colors.add(`${pixels[i]},${pixels[i+1]},${pixels[i+2]}`);if(colors.size>12)return true}return false;}catch(e){return false}
          });
        }""", timeout=int(os.getenv('TILES_TIMEOUT_MS','30000')))
        return True
    except PWTimeout:
        return False


def metrics(page):
    return page.evaluate("""() => {
      const view=document.querySelector('[data-station-preview]'),map=view.querySelector('.leaflet-container'),content=view.querySelector('.station-preview-content');
      const box=e=>{const r=e.getBoundingClientRect();return {x:r.x,y:r.y,width:r.width,height:r.height,right:r.right,bottom:r.bottom}};
      const visible=r=>Math.max(0,Math.min(r.right,innerWidth)-Math.max(r.x,0))*Math.max(0,Math.min(r.bottom,innerHeight)-Math.max(r.y,0));
      const m=box(map),c=box(content),clip={x:Math.max(m.x,c.x,0),y:Math.max(m.y,c.y,0),right:Math.min(m.right,c.right,innerWidth),bottom:Math.min(m.bottom,c.bottom,innerHeight)};
      const inMap=e=>{const r=box(e);return r.x>=m.x&&r.right<=m.right&&r.y>=m.y&&r.bottom<=m.bottom};
      const controls=[...view.querySelectorAll('button[data-journey-fullscreen],button[data-journey-map-fit],[data-station-preview-back],.leaflet-control-zoom a,[data-journey-fullscreen-details]')].filter(e=>e.getClientRects().length).map(e=>{
        const r=box(e),x=r.x+r.width/2,y=r.y+r.height/2,hit=document.elementFromPoint(x,y),style=getComputedStyle(e);
            return {selector:e.dataset.journeyFullscreen!==undefined?'fullscreen':e.classList.contains('leaflet-control-zoom-in')?'zoom-in':e.classList.contains('leaflet-control-zoom-out')?'zoom-out':e.dataset.journeyMapFit!==undefined?'fit':e.dataset.stationPreviewBack!==undefined?'back':'details',text:e.textContent,box:r,fontSize:parseFloat(style.fontSize),lineHeight:style.lineHeight,actualCenterHit:!!hit&&(hit===e||e.contains(hit)),inViewport:visible(r)>=r.width*r.height-.1,disabled:!!e.disabled};
      });
      const zoomCaps=[...view.querySelectorAll('.leaflet-control-zoom a > span')].map(e=>({text:e.textContent,box:box(e),fontSize:parseFloat(getComputedStyle(e).fontSize)}));
      const attrs=[...view.querySelectorAll('.leaflet-control-attribution,.journey-credit-strip,.journey-map-attribution,[data-journey-attribution],.journey-attribution')].filter(e=>e.getClientRects().length).map(e=>({text:e.textContent,box:box(e),fontSize:parseFloat(getComputedStyle(e).fontSize),inMap:map.contains(e),visible:visible(box(e))>0,links:[...e.querySelectorAll('a')].map(a=>({text:a.textContent,href:a.href,tabIndex:a.tabIndex,box:box(a)}))}));
      return {viewport:{width:innerWidth,height:innerHeight,area:innerWidth*innerHeight},map:m,mapArea:m.width*m.height,visibleMapArea:Math.max(0,clip.right-clip.x)*Math.max(0,clip.bottom-clip.y),visibleMapFraction:Math.max(0,clip.right-clip.x)*Math.max(0,clip.bottom-clip.y)/(innerWidth*innerHeight),dialog:box(view),controls,attribution:attrs,
      zoomCaps,nativeFullscreen:{enabled:document.fullscreenEnabled,element:document.fullscreenElement?.tagName||null,ownsDocumentRoot:document.fullscreenElement===document.documentElement,nativeOwner:document.documentElement.dataset.jtrNativeFullscreen||null},historyLayers:window.JTRHistory?.layers,historyState:history.state,payload:{key:window.JTRStationPreview.station.journey.key,index:window.JTRStationPreview.station.journey.index,proposed:!!window.JTRStationPreview.station.journey.proposed},fullscreenLayer:view.dataset.journeyFullscreen||null,
      gpsMarkerBoxes:[...view.querySelectorAll('.journey-gps-marker')].map(e=>({box:box(e),insideMap:inMap(e),insideViewport:visible(box(e))>0})),nativeDenialCalls:window.nativeDenialCalls||0,
      rings:[...view.querySelectorAll('.journey-map-stop')].map(e=>({name:e.dataset.name,index:e.dataset.index,box:box(e),insideMap:inMap(e),insideViewport:visible(box(e))>0})),
      labels:[...view.querySelectorAll('.journey-name-card')].filter(e=>!e.hidden).map(e=>({name:e.dataset.index,text:e.textContent,box:box(e),insideMap:inMap(e)})),
      selected:[...view.querySelectorAll('.journey-map-stop.is-selected')].map(e=>e.dataset.index),title:view.querySelector('h2').textContent,live:view.querySelector('[data-journey-live]')?.dataset.state,liveText:view.querySelector('[data-live-title]')?.textContent,gpsMarkers:view.querySelectorAll('.journey-gps-marker').length,focus:{tag:document.activeElement?.tagName,fullscreen:document.activeElement?.hasAttribute('data-journey-fullscreen'),back:document.activeElement?.hasAttribute('data-station-preview-back'),insideDialog:view.contains(document.activeElement)},horizontalOverflow:view.scrollWidth>view.clientWidth||document.documentElement.scrollWidth>innerWidth,fontSize:getComputedStyle(document.documentElement).fontSize};
    }""")


def record(page, evidence, phase, fullscreen=False):
    ready = tiles_ready(page)
    # A genuine geography wait may outlive the freshness window. Keep the
    # explicitly synthetic stationary API source current; never relabel stale GPS.
    if page.evaluate('fullscreenGPSCount()') == 1:
        point = page.evaluate('window.JTRStationPreview.station.journey.stops[0]')
        page.evaluate('(p)=>fullscreenGPSFix(p.lat,p.lng)', point)
        expect(page.locator('[data-journey-live]')).to_have_attribute('data-state','near')
    page.wait_for_timeout(200)
    data = metrics(page)
    data['genuineBasemapTilesReady'] = ready
    data['basemapDiagnostics'] = page.locator('[data-station-preview] .leaflet-container').evaluate('''map=>({tiles:[...map.querySelectorAll('.leaflet-tile')].map(c=>{const r=c.getBoundingClientRect(),b=map.getBoundingClientRect();let colors=null;if(c.tagName==='CANVAS'){try{const p=c.getContext('2d').getImageData(0,0,c.width,c.height).data,s=new Set();for(let i=0;i<p.length;i+=16)s.add(`${p[i]},${p[i+1]},${p[i+2]}`);colors=s.size}catch(e){colors=String(e)}}return {geography:c.dataset.geography||null,features:c.dataset.features||null,position:c.style.transform,tag:c.tagName,loaded:c.classList.contains('leaflet-tile-loaded'),src:c.src||null,colors,visible:r.right>b.left&&r.left<b.right&&r.bottom>b.top&&r.top<b.bottom}}),status:document.querySelector('.station-preview-status')?.innerText})''')
    evidence.setdefault('measurements',{})[phase] = data
    check(evidence, phase+' no horizontal overflow', not data['horizontalOverflow'])
    check(evidence, phase+' genuine basemap ready', ready)
    # Real user-facing screenshots never contain mocked tiles/route assets.
    if ready:
        file = QA / f"journey-{evidence['case']}-{phase}.png"
        page.screenshot(path=str(file))
        evidence.setdefault('screenshots',[]).append(str(file))
    for target in data['controls']:
        if target['selector'] in ['zoom-in','zoom-out','fullscreen','back']:
            check(evidence, phase+' '+target['selector']+' >=44px rendered target', min(target['box']['width'],target['box']['height'])>=43.9, target)
            if fullscreen:
                check(evidence, phase+' '+target['selector']+' actual visible center hit',target['actualCenterHit'] and target['inViewport'],target)
    for cap in data['zoomCaps']:
        check(evidence,phase+' zoom visible cap <=28px (touch anchor still >=44px)',cap['box']['width']<=28.1 and cap['box']['height']<=28.1,cap)
    if fullscreen:
        check(evidence, phase+' viewport-bounded map', data['map']['y']>=0 and data['map']['bottom']<=data['viewport']['height']+.5 and data['map']['right']<=data['viewport']['width']+.5, data['map'])
        check(evidence, phase+' all six real station rings visible',len(data['rings'])==6 and all(s['insideMap'] and s['insideViewport'] for s in data['rings']),data['rings'])
        check(evidence, phase+' endpoint labels visible', all(any(name in label['text'] and label['insideMap'] for label in data['labels']) for name in [EXPECTED[0],EXPECTED[-1]]),data['labels'])
        attribution = [a for a in data['attribution'] if a['text'].strip()]
        check(evidence,phase+' accessible visible attribution below map',bool(attribution) and any(not a['inMap'] and a['visible'] and a['box']['y']>=data['map']['bottom']-1 and a['fontSize']>=10 and any(link['tabIndex']>=0 and link['href'].startswith('http') for link in a['links']) for a in attribution),attribution)
        check(evidence,phase+' no huge wrapped attribution overlay',all(not a['inMap'] or a['box']['height']<=48 for a in attribution),attribution)
    return data


def open_proposed(page, rows):
    rows.first.scroll_into_view_if_needed()
    rows.first.click()
    panel = page.locator('dialog[data-station-preview][open]')
    expect(panel).to_have_attribute('data-journey-drawn','yes',timeout=30000)
    expect(panel).to_have_attribute('data-journey-map','overview')
    return panel


def exercise(page, evidence, large=False):
    rows=setup(page,large)
    offered=state(page)
    panel=open_proposed(page,rows)
    identity(page,evidence)
    check(evidence,'pictured route is genuinely proposed',evidence['itinerary']['proposed'])
    normal=record(page,evidence,'proposed-normal')
    toggle=panel.locator('button[data-journey-fullscreen]')
    expect(toggle).to_be_visible()
    toggle.click()
    expect(panel).to_have_attribute('data-journey-fullscreen','on')
    expect(toggle).to_have_attribute('aria-pressed','true')
    full=record(page,evidence,'proposed-fullscreen',True)
    check(evidence,'fullscreen increases visible map area',full['visibleMapArea']>normal['visibleMapArea']*1.1,{'normal':normal['visibleMapArea'],'fullscreen':full['visibleMapArea']})
    evidence['nativeFullscreenAvailable']=full['nativeFullscreen']['ownsDocumentRoot']
    if os.getenv('DENY_NATIVE')=='1':
        check(evidence,'rejected native API falls back to viewport fullscreen',full['nativeDenialCalls']>0 and not full['nativeFullscreen']['ownsDocumentRoot'] and full['fullscreenLayer']=='on',full['nativeFullscreen'])
    if os.getenv('NATIVE_EXIT','1')=='1' and full['nativeFullscreen']['ownsDocumentRoot']:
        page.evaluate('document.exitFullscreen()')  # genuine browser API exit, no app state edit
        expect(panel).not_to_have_attribute('data-journey-fullscreen','on')
        evidence['measurements']['native-api-exit']=metrics(page)
        check(evidence,'native API exit removes only fullscreen layer',panel.is_visible() and metrics(page)['nativeFullscreen']['element'] is None)
        stable(page,offered,evidence,'native API exit retains original route')
        toggle.click()
        expect(panel).to_have_attribute('data-journey-fullscreen','on')
    stable(page,offered,evidence,'fullscreen retains proposed route and native GPS lifecycle')
    # A genuine tap on the actual SVG station ring, not a JavaScript selector call.
    panel.locator('.journey-map-stop[data-index="2"]').click()
    expect(panel.locator('h2')).to_have_text('宝町')
    expect(panel).to_have_attribute('data-journey-fullscreen','on')
    check(evidence,'station tap changes only map selection',metrics(page)['selected']==['2'])
    before_zoom=panel.locator('.journey-map-stop[data-index="0"]').bounding_box()
    panel.locator('.leaflet-control-zoom-in').click()
    page.wait_for_timeout(350)
    after_zoom=panel.locator('.journey-map-stop[data-index="0"]').bounding_box()
    check(evidence,'zoom changes actual rendered geography',before_zoom!=after_zoom,{'before':before_zoom,'after':after_zoom})
    panel.locator('.leaflet-control-zoom-out').click()
    panel.locator('[data-journey-map-fit]').click()
    expect(panel).to_have_attribute('data-journey-map','overview')
    page.wait_for_timeout(200)
    check(evidence,'whole-route fit preserves manual selected station',metrics(page)['selected']==['2'] and panel.locator('h2').inner_text()=='宝町')
    # Button exit must collapse one layer, never close the station preview.
    toggle.click()
    expect(panel).not_to_have_attribute('data-journey-fullscreen','on')
    expect(toggle).to_have_attribute('aria-pressed','false')
    check(evidence,'button exit returns focus inside existing dialog',metrics(page)['focus']['insideDialog'],metrics(page)['focus'])
    evidence['measurements']['button-exit']=metrics(page)
    stable(page,offered,evidence,'button exit preserves route')
    toggle.click()
    expect(panel).to_have_attribute('data-journey-fullscreen','on')
    page.go_back()
    expect(panel).not_to_have_attribute('data-journey-fullscreen','on')
    expect(panel).to_be_visible()
    check(evidence,'native Back from fullscreen retains last manual station',panel.locator('h2').inner_text()=='宝町' and metrics(page)['selected']==['2'])
    check(evidence,'native fullscreen Back restores dialog focus',metrics(page)['focus']['insideDialog'],metrics(page)['focus'])
    evidence['measurements']['browser-back-exit']=metrics(page)
    page.go_back()
    expect(page.locator('[data-station-preview]')).to_have_count(0)
    stable(page,offered,evidence,'second native Back closes only preview and preserves route')
    check(evidence,'preview Back restores real invoking control focus',rows.first.evaluate('e=>document.activeElement===e'))
    # Apply the same authentic offered route through its original application control.
    proposal_start = page.locator('[data-auto-route="0"]')
    if proposal_start.get_attribute('data-simple-route-start') is not None:
        proposal_start.click()
        expect(page.locator('[data-ride="on"]')).to_be_visible()
        expect(panel).to_be_visible(timeout=30000)
    else:
        apply_route(page)
        start_reminder(page, '.dock [data-gps="ready"]')
        current_rows = page.locator('[data-auto-route="current"] [data-auto-route-station]')
        current_rows.first.scroll_into_view_if_needed()
        current_rows.first.click()
    assert page.locator('[data-auto-route-station]').evaluate_all('(es)=>es.map(e=>e.dataset.autoRouteStation)') == EXPECTED
    check(evidence,'selected ride owns exactly one native watcher',page.evaluate('fullscreenGPSCount()')==1)
    expect(panel).to_have_attribute('data-journey-drawn','yes',timeout=30000)
    journey=identity(page,evidence)
    check(evidence,'applied ride map is not falsely proposed',not journey.get('proposed',False))
    point=journey['stops'][0]
    page.evaluate('(p)=>fullscreenGPSFix(p.lat,p.lng)',point)
    expect(panel.locator('[data-journey-live]')).to_have_attribute('data-state','near',timeout=12000)
    expect(panel.locator('.journey-gps-marker')).to_have_count(1)
    running=state(page)
    panel.locator('.journey-map-stop[data-index="2"]').click()
    expect(panel.locator('h2')).to_have_text('宝町')
    toggle.click()
    expect(panel).to_have_attribute('data-journey-fullscreen','on')
    panel.locator('[data-journey-map-fit]').click()
    live_map=record(page,evidence,'selected-live-fullscreen',True)
    check(evidence,'selected live blue GPS marker actually visible in map',len(live_map['gpsMarkerBoxes'])==1 and all(marker['insideMap'] and marker['insideViewport'] for marker in live_map['gpsMarkerBoxes']),live_map['gpsMarkerBoxes'])
    stable(page,running,evidence,'live fullscreen retains ride, reminder, route, one watch and formal status')
    page.go_back()
    expect(panel).not_to_have_attribute('data-journey-fullscreen','on')
    expect(panel.locator('[data-journey-live]')).to_have_attribute('data-state','near')
    expect(panel.locator('.journey-gps-marker')).to_have_count(1)
    check(evidence,'live Back retains manual station selection',panel.locator('h2').inner_text()=='宝町' and metrics(page)['selected']==['2'])
    stable(page,running,evidence,'live fullscreen Back retains one watcher and running status')
    page.go_back()
    expect(page.locator('[data-station-preview]')).to_have_count(0)
    stable(page,running,evidence,'live preview Back does not stop reminder')
    page.locator('[data-auto-route="active"] [data-auto-route-station]').first.click()
    expect(panel.locator('[data-journey-live]')).to_have_attribute('data-state','near')
    expect(panel.locator('.journey-gps-marker')).to_have_count(1)
    check(evidence,'reopened live map reuses only native ride watch',page.evaluate('fullscreenGPSCount()')==1)
    panel.locator('[data-station-preview-back]').click()
    expect(page.locator('[data-station-preview]')).to_have_count(0)
    page.get_by_role('button',name='停止提醒',exact=True).click()
    check(evidence,'explicit Stop clears sole native watch',page.evaluate('fullscreenGPSCount()')==0)


def main():
    QA.mkdir(parents=True,exist_ok=True)
    sizes=[]
    for raw in os.getenv('WIDTHS','390,320,844x390').split(','):
        values=raw.lower().split('x');sizes.append((int(values[0]),int(values[1]) if len(values)>1 else 844,False))
    if os.getenv('LARGE_TYPE','1')=='1':sizes.append((390,844,True))
    results=[]
    with sync_playwright() as playwright:
        browser=playwright.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/usr/bin/chromium'))
        for width,height,large in sizes:
            case=f'{width}x{height}'+('-large-type' if large else '')
            evidence={'case':case,'base':BASE,'passed':False,'syntheticNativeGPSOnly':True,'simulatedFullscreenAPIDenial':os.getenv('DENY_NATIVE')=='1','appStateMutation':False,'networkInterception':False,'checks':[]}
            results.append(evidence)
            context=browser.new_context(viewport={'width':width,'height':height},is_mobile=True,has_touch=True,device_scale_factor=1)
            context.add_init_script(GPS)
            if os.getenv('DENY_NATIVE')=='1':
                context.add_init_script("window.nativeDenialCalls=0;Element.prototype.requestFullscreen=function(){window.nativeDenialCalls++;return Promise.reject(new DOMException('Synthetic browser API denial','NotAllowedError'))}")
            page=context.new_page();page.set_default_timeout(15000)
            errors=[];network=[]
            page.on('pageerror',lambda error:errors.append(str(error)))
            page.on('requestfailed',lambda request:network.append({'url':request.url,'error':request.failure,'kind':'transport'}))
            page.on('response',lambda response:network.append({'url':response.url,'status':response.status,'kind':'http'}) if response.status>=400 else None)
            try:
                exercise(page,evidence,large)
                check(evidence,'no uncaught page errors',not errors,errors)
                evidence['passed']=all(c['passed'] for c in evidence['checks'])
            except Exception as error:
                evidence['failure']=str(error);evidence['traceback']=traceback.format_exc()
                try:
                    (QA/f'{case}-failure.txt').write_text(page.locator('body').inner_text()+'\n')
                    page.screenshot(path=str(QA/f'{case}-diagnostic-failure.png'))
                except Exception:
                    pass
                print(f'{case} FUNCTIONAL FAIL {error}',flush=True)
            finally:
                evidence['pageErrors']=errors;evidence['networkFailures']=network
                evidence['nativeGPSLog']=page.evaluate('window.fullscreenGPSLog||[]') if not page.is_closed() else []
                (QA/'evidence.json').write_text(json.dumps(results,ensure_ascii=False,indent=2)+'\n')
                print(f'{case}: '+('PASS' if evidence['passed'] else 'FAIL'),flush=True)
                context.close()
        browser.close()
    assert all(result['passed'] for result in results),f'Regression failed; evidence: {QA}/evidence.json'
    print(f'PASS real pictured itinerary fullscreen / live reminder; evidence: {QA}/evidence.json',flush=True)


if __name__=='__main__':
    main()
