#!/usr/bin/env python3
"""Real mobile passenger UI regression for selected prefecture borders.

BASE=http://localhost:3000 QA=/tmp/jtr-pref-border python3 tools/prefecture-qa/pref-border.browser.py
BASE=https://cw91020251212.github.io reruns against public GitHub Pages.
CASES=tokyo,kanagawa,okinawa; WIDTH=390 (also run WIDTH=320).
No station/state/fetch/GPS injection and no forced or DOM-dispatched clicks.
Read-only DOM/canvas inspection is calibrated against local station coordinates;
PNG pixels prove the border is actually painted, not just attached. Screenshots
are generated as QA evidence, never opened as screenshot attachments.
"""
import io
import base64
import json
import math
import os
import re
import statistics
import subprocess
import traceback
from pathlib import Path
from PIL import Image
from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parent
BASE = os.getenv('BASE', 'http://localhost:3000').rstrip('/')
APP = BASE + '/japan-train-reminder-rewrite/?open=jp'
ASSETS = BASE + '/japan-train-reminder-rewrite/route-map/'
QA = Path(os.getenv('QA', '/tmp/jtr-pref-border'))
CASES = os.getenv('CASES', 'tokyo,kanagawa,okinawa').split(',')
WIDTH = int(os.getenv('WIDTH', '390'))
FIXTURES = json.loads(subprocess.check_output(['node', str(ROOT/'pref-border.test.cjs'), '--fixtures'], text=True))
POINTS = {p['id']: p for p in FIXTURES['points']}
STATIONS = {p['name']: p for p in FIXTURES['stations']}
NAMES = {'13': '東京都', '14': '神奈川縣', '47': '沖繩縣',
         '38': '愛媛縣', '34': '廣島縣', '12': '千葉縣', '39': '高知縣', '16': '富山縣', '28': '兵庫縣'}
expect.set_options(timeout=15000)

# This reads actual painted canvas pixels through their screen transform, without
# touching a Leaflet instance or manufacturing a view/station/selection.
OUTLINE = r'''() => {
 const pane=document.querySelector('.leaflet-prefectureOutline-pane'), map=document.querySelector('#map');
 if(!pane)return null;
 const box=map.getBoundingClientRect(), style=getComputedStyle(pane);
 const canvases=[...pane.querySelectorAll('canvas')].map(canvas=>{
   const r=canvas.getBoundingClientRect(),ctx=canvas.getContext('2d'), image=ctx.getImageData(0,0,canvas.width,canvas.height);
   const pixels=[],colors=new Map(); let neutral=0;
   for(let y=0;y<canvas.height;y++)for(let x=0;x<canvas.width;x++){
     const i=(y*canvas.width+x)*4,[red,green,blue,alpha]=image.data.subarray(i,i+4);
     if(alpha<100)continue;
     if(Math.max(red,green,blue)-Math.min(red,green,blue)<20){neutral++;continue;}
     // Only the purple dot cores belong in strict geographic stroke checks.
     // The new lavender area fill deliberately covers points far from the edge.
     if(!(red<155 && green<110 && blue<200 && red-green>25 && blue-red>15))continue;
     const px=r.left+(x+.5)*r.width/canvas.width,py=r.top+(y+.5)*r.height/canvas.height;
     if(px<box.left||px>box.right||py<box.top||py>box.bottom)continue;
     const key=[red,green,blue].join(',');colors.set(key,(colors.get(key)||0)+1);
     pixels.push([px,py,red,green,blue]);
   }
   const stride=Math.max(1,Math.ceil(pixels.length/600));
   return {pixelCount:pixels.length,neutralPixels:neutral,pixels:pixels.filter((p,i)=>i%stride===0),png:canvas.toDataURL(),
     rect:{left:r.left,top:r.top,width:r.width,height:r.height},width:canvas.width,height:canvas.height,
     colors:[...colors].sort((a,b)=>b[1]-a[1]).slice(0,3)};
 });
 const markers=[...document.querySelectorAll('.station-marker')].map(e=>{
   const r=e.getBoundingClientRect(),s=getComputedStyle(e);
   return {id:e.dataset.pointId,name:e.dataset.mapStation,x:r.left-parseFloat(s.marginLeft),y:r.top-parseFloat(s.marginTop)};
 }).filter(p=>p.x>box.left&&p.x<box.right&&p.y>box.top&&p.y<box.bottom);
 return {code:document.querySelector('#prefecture-outline-key')?.dataset.prefCode,
   snapshot:window.JTRPrefectureOutline?.snapshot(),panePointer:style.pointerEvents,zIndex:style.zIndex,canvases,markers,
   box:{left:box.left,right:box.right,top:box.top,bottom:box.bottom}};
}'''


def mercator(point):
    lat = math.radians(point['lat'])
    return (point['lng']/360, -math.log(math.tan(math.pi/4+lat/2))/(2*math.pi))


def segment_distance(p, a, b):
    dx, dy = b[0]-a[0], b[1]-a[1]
    length = dx*dx+dy*dy
    t = max(0, min(1, ((p[0]-a[0])*dx+(p[1]-a[1])*dy)/length)) if length else 0
    return math.hypot(p[0]-a[0]-t*dx, p[1]-a[1]-t*dy)


def coordinates(data):
    if isinstance(data, list):
        return data  # Runtime per-code assets are the GeoJSON MultiPolygon coordinate array.
    if data.get('type') == 'FeatureCollection':
        return [polygon for f in data['features'] for polygon in coordinates(f)]
    if data.get('type') == 'Feature':
        return coordinates(data['geometry'])
    if data.get('type') == 'MultiPolygon':
        return data['coordinates']
    if data.get('type') == 'Polygon':
        return [data['coordinates']]
    raise AssertionError('Expected actual geographic GeoJSON outline, not a schematic box')


class Check:
    def __init__(self, browser, case):
        self.case = case
        self.context = browser.new_context(viewport={'width': WIDTH, 'height': 844}, is_mobile=True, has_touch=True, device_scale_factor=1)
        self.context.tracing.start(screenshots=True, snapshots=True, sources=True)
        self.page = self.context.new_page()
        self.page.set_default_timeout(15000)
        self.errors, self.bad_responses = [], []
        self.page.on('pageerror', lambda e: self.errors.append(str(e)))
        self.context.on('response', lambda r: self.bad_responses.append({'status':r.status,'url':r.url}) if r.status>=400 else None)
        self.result = {'case':case,'url':APP,'width':WIDTH,'passed':False,'phases':{}}
        self.frame = None
        self.outlines = {}
        self.zoom_hint = None

    def snapshot(self, phase):
        self.page.screenshot(path=str(QA/f'{self.case}-{phase}.png'))
        self.result['phases'][phase] = self.frame.evaluate('''() => ({region:document.querySelector('#jp-region-name').textContent,
          note:document.querySelector('#jp-local-note').textContent,selected:document.querySelector('#selected-name').textContent,
          sheet:document.querySelector('footer.selection').innerText,bodyClass:document.body.className})''')

    def open(self):
        self.page.goto(APP, wait_until='domcontentloaded')
        self.page.locator('[data-map-open]:visible').tap()
        expect(self.page.locator('dialog[open] iframe')).to_have_count(1)
        for _ in range(200):
            matches = [f for f in self.page.frames if f.locator('#jp-pref-select').count()]
            if matches:
                self.frame = matches[0]
                break
            self.page.wait_for_timeout(100)
        assert self.frame, 'Passenger nested map failed to load'
        assert self.frame.parent_frame.parent_frame == self.page.main_frame, 'Not testing actual passenger nested map'
        expect(self.frame.locator('#station-search')).to_be_enabled(timeout=30000)
        expect(self.frame.locator('body[data-map-first]')).to_have_count(1)
        expect(self.frame.locator('#jp-overview')).to_be_visible()

    def region(self, code):
        f = self.frame
        if f.locator('#jp-region-return').is_visible():
            f.locator('#jp-region-return').tap()
        expect(f.locator('#jp-overview')).to_be_visible()
        f.get_by_role('combobox', name='按名稱選都道府縣', exact=True).select_option(code)
        expect(f.locator('#jp-overview')).to_be_hidden(timeout=30000)
        expect(f.locator('#jp-region-name')).to_have_text(NAMES[code])
        expect(f.locator('#prefecture-outline-key')).to_be_visible(timeout=30000)
        expect(f.locator('#prefecture-outline-key')).to_have_attribute('data-outline-state','ready',timeout=30000)
        f.wait_for_timeout(500)
        self.border(code, 'enter-'+code, painted=False)

    def tools(self):
        if not self.frame.locator('#station-search').is_visible():
            self.frame.locator('#map-first-tools-toggle').tap()
        expect(self.frame.locator('#station-search')).to_be_visible()

    def search(self, name, owner):
        f = self.frame
        self.tools()
        f.locator('#station-search').fill(name)
        row = f.locator(f'#search-results button[data-point-id="{STATIONS[name]["id"]}"]')
        expect(row).to_be_visible()
        expect(row).to_contain_text(name)
        expect(row).to_contain_text(NAMES[owner])
        # Visible content, not just an aria-label or hidden dataset owner.
        assert NAMES[owner] in row.inner_text(), ('Missing visible station owner', row.inner_text())
        self.result.setdefault('searchOwners',[]).append({'name':name,'owner':owner,'text':row.inner_text()})
        if name=='県庁前':
            exact_rows=f.locator('#search-results button[data-point-id]')
            assert exact_rows.first.get_attribute('data-point-id')==STATIONS[name]['id'], 'Regional Okinawa search must rank its own same-named station first'
            for station in FIXTURES['sameNamed']:
                other=f.locator(f'#search-results button[data-point-id="{station["id"]}"]')
                expect(other).to_be_visible()
                assert NAMES[station['prefCode']] in other.inner_text(), ('Same-named station missing true owner',station,other.inner_text())
        row.tap()
        expect(f.locator('#selected-name')).to_contain_text(name)
        expect(f.locator('footer.selection')).to_be_visible()
        expect(f.locator('#station-prefecture-label')).to_be_visible()
        expect(f.locator('#station-prefecture-label')).to_contain_text(NAMES[owner])
        if f.locator('#jp-region-name').text_content()!=NAMES[owner]:
            expect(f.locator('#station-prefecture-label')).to_contain_text('所選地區以外，仍可選站')
        self.snapshot('search-'+name)
        f.locator('#map-first-selection-close').tap()
        f.wait_for_timeout(500)

    def marker(self, name, owner):
        f = self.frame
        dot = f.locator(f'.station-marker[data-point-id="{STATIONS[name]["id"]}"] .station-dot')
        expect(dot).to_be_visible(timeout=30000)
        dot.tap()  # Genuine hit test: a blocking prefecture polygon fails here.
        expect(f.locator('#selected-name')).to_contain_text(name)
        expect(f.locator('#station-prefecture-label')).to_be_visible()
        expect(f.locator('#station-prefecture-label')).to_contain_text(NAMES[owner])
        if f.locator('#jp-region-name').text_content()!=NAMES[owner]:
            expect(f.locator('#station-prefecture-label')).to_contain_text('所選地區以外，仍可選站')
        self.snapshot('marker-'+name)
        f.locator('#map-first-selection-close').tap()
        f.wait_for_timeout(300)

    def border(self, code, phase, painted=True):
        state = self.frame.evaluate(OUTLINE)
        assert state, ('Selected outline missing',phase)
        assert state['code'] == code, ('Visible border key swapped to another region',phase,state['code'])
        assert state['snapshot']['code']==code and state['snapshot']['state']=='ready', ('Selected boundary not ready',phase,state['snapshot'])
        assert not state['snapshot']['approximate'], ('Precise official outline silently fell back to coarse location polygons',phase)
        assert state['panePointer'] == 'none', ('Outline can intercept map/station gestures',state)
        expect(self.frame.locator('#prefecture-outline-key')).to_be_visible()
        expect(self.frame.locator('#prefecture-outline-key')).to_contain_text(NAMES[code])
        canvases = [c for c in state['canvases'] if c['pixelCount']>0]
        self.result.setdefault('borders',[]).append({'phase':phase,'code':code,'snapshot':state['snapshot'],
          'canvas':[{k:v for k,v in c.items() if k not in ('pixels','png')} for c in state['canvases']]})
        # Regional entry may cluster every station; its state is checked here,
        # while pixel geography is calibrated in the real passenger station view.
        if phase.startswith('enter-'):
            return
        if painted:
            assert canvases, ('Selected border has no actual purple dot paint in visible mobile map',phase)
        markers = [p for p in state['markers'] if p['id'] in POINTS]
        assert markers, ('Cannot calibrate real station coordinates',phase)
        if code not in self.outlines:
            response = self.context.request.get(ASSETS+f'pref-outline/{code}.json')
            assert response.ok, ('Official per-prefecture outline unavailable',response.status,code)
            self.outlines[code] = coordinates(response.json())
        # Leaflet rounds marker anchors to pixels. At regional zoom, two nearby
        # station anchors cannot estimate continuous scale precisely; recover
        # the actual discrete EPSG:3857 zoom then fit translation to all markers.
        if len(markers)>1:
            a,b = max(((a,b) for a in markers for b in markers if a!=b),key=lambda pair:math.hypot(pair[0]['x']-pair[1]['x'],pair[0]['y']-pair[1]['y']))
            ma,mb = mercator(POINTS[a['id']]),mercator(POINTS[b['id']])
            denominator = (mb[0]-ma[0])**2+(mb[1]-ma[1])**2
            inferred_scale = ((b['x']-a['x'])*(mb[0]-ma[0])+(b['y']-a['y'])*(mb[1]-ma[1]))/denominator
            zoom=round(math.log2(inferred_scale/256))
        elif self.zoom_hint is not None:
            # A deep inland viewport can contain only the genuinely selected
            # marker. Scale was calibrated before actual zoom-button taps.
            zoom=self.zoom_hint
        else:
            assert state['snapshot']['boundaryView'], 'Station-level view must expose at least two coordinate anchors'
            # A narrow island overview can cluster every unpinned station. Use
            # the actual component bounds/viewport fit for scale and the genuine
            # remaining station marker for translation; never app-injected state.
            point=POINTS[markers[0]['id']]
            boxes=[]
            for polygon in self.outlines[code]:
                ring=polygon[0]
                w,s,e,n=min(p[0] for p in ring),min(p[1] for p in ring),max(p[0] for p in ring),max(p[1] for p in ring)
                distance=(max(w-point['lng'],0,point['lng']-e)*math.cos(math.radians(point['lat'])))**2+max(s-point['lat'],0,point['lat']-n)**2
                boxes.append((distance,(e-w)*(n-s),w,s,e,n))
            _,_,w,s,e,n=min(boxes)
            dx,dy=(e-w)*.08,(n-s)*.08
            west,north=mercator({'lng':w-dx,'lat':n+dy})
            east,south=mercator({'lng':e+dx,'lat':s-dy})
            box=state['box']
            fitted=min((box['right']-box['left'])/(east-west),(box['bottom']-box['top'])/(south-north))
            zoom=max(4,min(13,math.floor(math.log2(fitted/256))))
        scale=256*2**zoom
        offset_x=statistics.median(p['x']-mercator(POINTS[p['id']])[0]*scale for p in markers)
        offset_y=statistics.median(p['y']-mercator(POINTS[p['id']])[1]*scale for p in markers)
        def project(lnglat):
            x,y=mercator({'lng':lnglat[0],'lat':lnglat[1]})
            return (offset_x+x*scale,offset_y+y*scale)
        calibration=max(math.hypot(p['x']-project([POINTS[p['id']]['lng'],POINTS[p['id']]['lat']])[0],
                                   p['y']-project([POINTS[p['id']]['lng'],POINTS[p['id']]['lat']])[1]) for p in markers)
        assert calibration<2, ('Station-based coordinate calibration is inconsistent',phase,calibration)
        self.last_zoom=zoom
        self.result['borders'][-1]['calibration']={'zoom':zoom,'markers':len(markers),'maxMarkerErrorPx':calibration}
        expected = [(project(ring[i-1]),project(ring[i])) for polygon in self.outlines[code] for ring in polygon for i in range(1,len(ring))]
        projected = [[list(map(project,ring)) for ring in polygon] for polygon in self.outlines[code]]
        self.paint(state, projected, expected, phase, zoom)
        if not painted:
            self.snapshot(phase)
            return
        box=state['box']
        expected = [(x,y) for x,y in expected if max(x[0],y[0])>=box['left']-8 and min(x[0],y[0])<=box['right']+8
                    and max(x[1],y[1])>=box['top']-8 and min(x[1],y[1])<=box['bottom']+8]
        assert expected, ('Selected geographic boundary is not in the visible map',phase)
        expected_samples=[]
        for start,end in expected:
            steps=max(1,min(100,int(math.hypot(end[0]-start[0],end[1]-start[1])/4)))
            for n in range(steps+1):
                t=n/steps;p=[start[0]+t*(end[0]-start[0]),start[1]+t*(end[1]-start[1])]
                if box['left']+4<p[0]<box['right']-4 and box['top']+4<p[1]<box['bottom']-4:
                    expected_samples.append(p)
        stride=max(1,math.ceil(len(expected_samples)/1000))
        dash=self.frame.evaluate(r'''points=>{
          const canvas=document.querySelector('.leaflet-prefectureOutline-pane canvas'),r=canvas.getBoundingClientRect();
          const data=canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data;
          let painted=0,gaps=0;
          for(const [px,py] of points){
            const x=Math.round((px-r.left)*canvas.width/r.width),y=Math.round((py-r.top)*canvas.height/r.height);let hit=false;
            for(let yy=y;yy<=y;yy++)for(let xx=x;xx<=x;xx++){
              if(xx>=0&&yy>=0&&xx<canvas.width&&yy<canvas.height){
                const i=(yy*canvas.width+xx)*4,r=data[i],g=data[i+1],b=data[i+2];
                if(data[i+3]>100&&r<155&&g<110&&b<200&&r-g>25&&b-r>15)hit=true;
              }
            }
            if(hit)painted++;else gaps++;
          }
          return {painted,gaps};
        }''',expected_samples[::stride])
        # Area fills must not count as dots or hide the required real dot gaps.
        assert dash['painted']>=5 and (zoom<12 or dash['gaps']>=3), ('Expected distinct round administrative dots with visible gaps',phase,dash)
        self.result['borders'][-1]['dotPaint']=dash
        global_box=self.frame.locator('#map').bounding_box()
        offset_x,offset_y=global_box['x']-box['left'],global_box['y']-box['top']
        samples=[]
        image=Image.open(io.BytesIO(self.page.screenshot())).convert('RGB')
        painted_samples=0
        for canvas in canvases:
            color=tuple(int(c) for c in canvas['colors'][0][0].split(','))
            for px,py,red,green,blue in canvas['pixels']:
                p=(px,py)
                if not (max(2,box['left'])<px<min(WIDTH-2,box['right']) and max(2,box['top'])<py<min(842,box['bottom'])):
                    continue
                distance=min(segment_distance(p,x,y) for x,y in expected)
                samples.append(distance)
                x,y=round(px+offset_x),round(py+offset_y)
                if any(max(abs(image.getpixel((xx,yy))[k]-color[k]) for k in range(3))<45 for xx in range(max(0,x-3),min(image.width,x+4)) for yy in range(max(0,y-3),min(image.height,y+4))):
                    painted_samples+=1
        assert len(samples)>=8, ('No substantial selected boundary in the visible mobile map',phase,len(samples))
        assert max(samples)<5, ('Rendered border does not follow selected official geographic outline',phase,max(samples))
        assert painted_samples>=5, ('Canvas exists but selected boundary is not actually painted/uncovered',phase,painted_samples)
        self.result['borders'][-1].update(samples=len(samples),paintedSamples=painted_samples,maxGeographicErrorPx=max(samples))
        assert self.frame.evaluate('document.documentElement.scrollWidth<=innerWidth'), 'Mobile horizontal overflow'
        self.snapshot(phase)

    def paint(self, state, projected, expected, phase, zoom):
        """Classify actual renderer and passenger pixels, never snapshot state alone."""
        box = state['box']
        samples = self.frame.evaluate(r'''({polygons,box}) => {
          const inRing=(x,y,ring)=>{let inside=false;
            for(let i=0,j=ring.length-1;i<ring.length;j=i++){
              const [a,b]=ring[i],[c,d]=ring[j];
              if((b>y)!=(d>y)&&x<(c-a)*(y-b)/(d-b)+a)inside=!inside;
            }return inside;};
          const result=[];
          for(let y=box.top+48;y<box.bottom-80;y+=24)for(let x=box.left+18;x<box.right-18;x+=24){
            const hit=document.elementFromPoint(x,y);
            if(!hit?.closest('#map')||hit.closest('.leaflet-control,.leaflet-marker-icon,button,input'))continue;
            const inside=polygons.some(r=>inRing(x,y,r[0])&&!r.slice(1).some(h=>inRing(x,y,h)));
            result.push({x,y,inside});
          }return result;
        }''', {'polygons':projected,'box':box})
        # Exclude antialiasing near the real geographic edge, not an inferred box.
        near = [(a,b) for a,b in expected if max(a[0],b[0])>=box['left']-16 and min(a[0],b[0])<=box['right']+16
                and max(a[1],b[1])>=box['top']-16 and min(a[1],b[1])<=box['bottom']+16]
        samples = [p for p in samples if (not near or min(segment_distance((p['x'],p['y']),a,b) for a,b in near)>14)
                   and all(math.hypot(p['x']-m['x'],p['y']-m['y'])>16 for m in state['markers'])]
        raw = []
        for index,c in enumerate(state['canvases']):
            image=Image.open(io.BytesIO(base64.b64decode(c['png'].split(',')[1]))).convert('RGBA')
            image.save(QA/f'{self.case}-{phase}-renderer-{index}.png')
            raw.append((c,image))
        assert raw, ('Area tint must exist even when boundary dots are out of view',phase)
        screenshot=Image.open(io.BytesIO(self.page.screenshot())).convert('RGB')
        global_box=self.frame.locator('#map').bounding_box()
        ox,oy=global_box['x']-box['left'],global_box['y']-box['top']
        mode=self.frame.locator('#geometry-source').input_value()
        evidence={'style':mode,'inside':{'count':0,'rendererHits':0,'passengerHits':0},
                  'outside':{'count':0,'rendererHits':0,'passengerHits':0}}
        for p in samples:
            x,y=round(p['x']+ox),round(p['y']+oy)
            if not (2<=x<screenshot.width-2 and 2<=y<screenshot.height-2):continue
            pixels=[]
            for c,image in raw:
                r=c['rect'];x=int((p['x']-r['left'])*image.width/r['width']);y=int((p['y']-r['top'])*image.height/r['height'])
                if 0<=x<image.width and 0<=y<image.height:pixels.append(image.getpixel((x,y)))
            kind='inside' if p['inside'] else 'outside';e=evidence[kind];e['count']+=1
            if p['inside']:
                target=[232,225,242] if mode=='official' else [144,110,188]
                hit=any(max(abs(rgb[k]-target[k]) for k in range(3))<=12 and
                        (rgb[3]>=250 if mode=='official' else 45<=rgb[3]<=75) for rgb in pixels)
            else:
                # A transparent exterior is valid only when the actual passenger
                # compositor below is white/paper; the screenshot checks that.
                hit=bool(pixels) and all(rgb[3]<=5 or (min(rgb[:3])>=245 and rgb[3]>=250) for rgb in pixels)
            e['rendererHits']+=int(hit)
            x,y=round(p['x']+ox),round(p['y']+oy)
            rgb=tuple(statistics.median(screenshot.getpixel((xx,yy))[k] for xx in range(x-2,x+3) for yy in range(y-2,y+3)) for k in range(3))
            shown=(rgb[2]-rgb[1]>=6 and min(rgb)>=175) if p['inside'] else (min(rgb)>=(245 if mode=='official' else 205) and max(rgb)-min(rgb)<=12)
            e['passengerHits']+=int(shown)
        self.result['borders'][-1]['areaPaint']=evidence
        if phase in ('tokyo-side-tama-river','kanagawa-side-tama-river','switch-replaces-outline'):
            assert min(evidence['inside']['count'],evidence['outside']['count'])>=5, ('Tama crossing must sample both geographic fill sides',phase,evidence)
        for kind in ('inside','outside'):
            e=evidence[kind]
            if not e['count']:continue
            assert e['rendererHits']/e['count']>=.93, ('Wrong geographic fill side or incomplete viewport paint',phase,kind,evidence)
            # In a narrow regional overview the unobscured land may provide only
            # a few grid points. Still require actual passenger paint, while the
            # full majority check applies to substantial local/Tama samples.
            assert (e['passengerHits']/e['count']>=.55 if e['count']>=10 else e['passengerHits']>=1), ('Area tint/white paper not visible in passenger screenshot',phase,kind,evidence)
        assert evidence['inside']['count']+evidence['outside']['count']>=20, ('Insufficient actual area-paint samples',phase,evidence)
        # Connected purple core components prove circles, rather than clipped dashes.
        dots=[]
        for c,image in raw:
            r=c['rect'];sx,sy=r['width']/image.width,r['height']/image.height
            purple=set()
            for y in range(image.height):
                for x in range(image.width):
                    red,green,blue,alpha=image.getpixel((x,y))
                    px,py=r['left']+(x+.5)*sx,r['top']+(y+.5)*sy
                    if alpha>100 and red<155 and green<110 and blue<200 and red-green>25 and blue-red>15:
                        purple.add((x,y))
            while purple:
                seed=purple.pop();component={seed};todo=[seed]
                while todo:
                    x,y=todo.pop()
                    for dx,dy in ((-1,-1),(0,-1),(1,-1),(-1,0),(1,0),(-1,1),(0,1),(1,1)):
                        q=(x+dx,y+dy)
                        if q in purple:purple.remove(q);component.add(q);todo.append(q)
                if len(component)<3:continue
                xs,ys=zip(*component);w=(max(xs)-min(xs)+1)*sx;h=(max(ys)-min(ys)+1)*sy
                if not (box['left']+8<r['left']+min(xs)*sx and r['left']+(max(xs)+1)*sx<box['right']-8
                        and box['top']+8<r['top']+min(ys)*sy and r['top']+(max(ys)+1)*sy<box['bottom']-8):continue
                dots.append({'x':r['left']+(statistics.mean(xs)+.5)*sx,'y':r['top']+(statistics.mean(ys)+.5)*sy,
                             'w':w,'h':h,'ratio':max(w,h)/min(w,h),'coverage':len(component)*sx*sy/(w*h)})
        if len(dots)>=8:
            assert all(d['ratio']<=1.8 and max(d['w'],d['h'])<=7 and d['coverage']>=.55 for d in dots), ('Dots are elongated/clipped/merged instead of round',phase,dots)
            nearest=[min(math.hypot(a['x']-b['x'],a['y']-b['y']) for b in dots if a is not b) for a in dots]
            assert min(nearest)>=max(max(d['w'],d['h']) for d in dots)+.8, ('Dots overlap or lack a clear white gap on a geographic curve',phase,min(nearest),dots)
            assert 6<=statistics.median(nearest)<=12, ('Round dots are not normally spaced',phase,statistics.median(nearest))
            self.result['borders'][-1]['roundDots']={'count':len(dots),'maxAspect':max(d['ratio'] for d in dots),'minSpacing':min(nearest),'medianSpacing':statistics.median(nearest)}

    def inland(self, code, inside):
        f=self.frame
        self.border(code,'before-inland-zoom',painted=False)
        self.zoom_hint=self.last_zoom+3
        for _ in range(3):
            f.locator('.leaflet-control-zoom-in').tap();f.wait_for_timeout(400)
        for mode in ('official','site'):
            if f.locator('#geometry-source').input_value()!=mode:
                f.locator('#background-toggle').tap();f.wait_for_timeout(900)
            phase=('inland-inside-' if inside else 'inland-outside-')+mode
            self.border(code,phase,painted=False)
            state=f.evaluate(OUTLINE)
            assert sum(c['pixelCount'] for c in state['canvases'])==0, ('No-edge regression must actually have no boundary dots in the viewport',phase)
            evidence=self.result['borders'][-1]['areaPaint']
            assert evidence['outside' if inside else 'inside']['count']==0, ('No-edge viewport is not wholly on the intended geographic side',phase,evidence)
            self.marker('蒲田' if inside else '京急川崎','13' if inside else '14')
        if f.locator('#geometry-source').input_value()!='official':
            f.locator('#background-toggle').tap();f.wait_for_timeout(700)
        for _ in range(3):
            f.locator('.leaflet-control-zoom-out').tap();f.wait_for_timeout(400)
        self.zoom_hint=None

    def pan_zoom_modes(self, code):
        f=self.frame
        map_box=f.locator('#map').bounding_box()
        x,y=map_box['x']+map_box['width']*.45,map_box['y']+map_box['height']*.48
        before=f.locator('.leaflet-map-pane').get_attribute('style')
        cdp=self.context.new_cdp_session(self.page)
        cdp.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':x,'y':y}]})
        for dx in range(10,61,10):
            cdp.send('Input.dispatchTouchEvent',{'type':'touchMove','touchPoints':[{'x':x+dx,'y':y}]})
        cdp.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})
        cdp.detach()
        f.wait_for_timeout(600)
        assert before!=f.locator('.leaflet-map-pane').get_attribute('style'), 'Real mobile drag failed to pan'
        self.border(code,'touch-pan')
        f.locator('.leaflet-control-zoom-out').tap();f.wait_for_timeout(600)
        self.border(code,'zoom-out')
        f.locator('.leaflet-control-zoom-in').tap();f.wait_for_timeout(600)
        self.border(code,'zoom-in')
        for mode in ('site','official'):
            f.locator('#background-toggle').tap()
            expect(f.locator('#geometry-source')).to_have_value(mode)
            f.wait_for_timeout(900)
            self.border(code,'geometry-'+mode)

    def area_action(self, code):
        f=self.frame
        action=f.locator('#prefecture-outline-view')
        expect(action).to_be_visible()
        expect(action).to_have_text('睇縣界')
        selected=f.locator('#selected-name').text_content()
        before={p['id']:p for p in f.evaluate(OUTLINE)['markers']}
        action.tap();f.wait_for_timeout(700)
        self.border(code,'view-prefecture-border')
        assert f.locator('#selected-name').text_content()==selected, 'Area view changed the picked station'
        expect(action).to_have_text('返車站')
        action.tap();f.wait_for_timeout(700)
        expect(action).to_have_text('睇縣界')
        assert f.locator('#selected-name').text_content()==selected, 'Returning to station view changed the picked station'
        self.border(code,'return-to-station-view',painted=False)
        after={p['id']:p for p in f.evaluate(OUTLINE)['markers']}
        common=set(before)&set(after)
        assert len(common)>=2, 'Returning from area view did not retain station-level markers'
        assert all(math.hypot(before[i]['x']-after[i]['x'],before[i]['y']-after[i]['y'])<2 for i in common), 'Area action did not restore previous station geometry'

    def confirm_outside_origin(self, name, owner, selected_code):
        self.marker(name,owner)
        f=self.frame
        f.locator('#map-first-selection-toggle').tap()
        manual=f.locator('#map-route-manual')
        if manual.is_visible():
            options=manual.locator('option').evaluate_all('es=>es.filter(e=>e.value).map(e=>({id:e.value,label:e.textContent}))')
            assert options, 'Outside station has no confirmable passenger service'
            manual.select_option(options[0]['id'])
        else:
            confirm=f.locator('#pick-origin')
            expect(confirm).to_be_enabled();confirm.tap()
        expect(f.locator('#journey-stage')).to_contain_text('落車站')
        expect(f.locator('#origin-label')).to_contain_text(name)
        if not f.locator('footer.selection').is_visible():
            f.locator('#map-first-selection-toggle').tap()
        expect(f.locator('#origin-prefecture-label')).to_be_visible()
        expect(f.locator('#origin-prefecture-label')).to_contain_text(NAMES[owner])
        expect(f.locator('#origin-prefecture-label')).to_contain_text('所選地區以外，仍可選站')
        expect(f.locator('#jp-region-name')).to_have_text(NAMES[selected_code])
        self.snapshot('outside-station-confirmed')
        if f.locator('#map-first-selection-close').is_visible():
            f.locator('#map-first-selection-close').tap()
        self.border(selected_code,'outside-confirm-retains-border')

    def run(self):
        self.open()
        if self.case=='tokyo':
            self.region('13')
            self.search('蒲田','13')
            self.inland('13',inside=True)
            self.search('六郷土手','13')
            self.border('13','tokyo-side-tama-river')
            self.marker('六郷土手','13')
            self.search('京急川崎','14')
            expect(self.frame.locator('#jp-region-name')).to_have_text('東京都')
            self.border('13','kanagawa-station-tokyo-border')
            self.pan_zoom_modes('13')
            self.search('京急川崎','14')
            self.inland('13',inside=False)
            self.confirm_outside_origin('京急川崎','14','13')
            self.region('14')
            self.search('六郷土手','13')
            self.border('14','switch-replaces-outline')
            self.area_action('14')
        elif self.case=='kanagawa':
            self.region('14')
            self.search('京急川崎','14')
            self.border('14','kanagawa-side-tama-river')
            self.marker('京急川崎','14')
            self.search('六郷土手','13')
            self.border('14','tokyo-station-kanagawa-border')
            self.confirm_outside_origin('六郷土手','13','14')
        elif self.case=='okinawa':
            self.region('47')
            self.area_action('47')
            self.search('県庁前','47')
            self.marker('県庁前','47')
            self.frame.locator('.leaflet-control-zoom-out').tap();self.frame.wait_for_timeout(600)
            self.frame.locator('.leaflet-control-zoom-out').tap();self.frame.wait_for_timeout(600)
            self.border('47','okinawa-coastal-station-level')
            self.result['sameNamedOwners']=FIXTURES['sameNamed']
        else:
            raise AssertionError('Unknown CASES entry: '+self.case)
        assert not self.errors, ('Browser JS errors',self.errors)
        self.result['passed']=True


def main():
    QA.mkdir(parents=True,exist_ok=True)
    results=[]
    with sync_playwright() as playwright:
        browser=playwright.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/usr/bin/chromium'))
        for case in CASES:
            check=Check(browser,case);results.append(check.result)
            try:
                check.run()
            except Exception as error:
                check.result.update(failure=str(error),traceback=traceback.format_exc())
                if check.frame:
                    try: check.snapshot('failure')
                    except Exception: pass
            finally:
                check.result.update(pageErrors=check.errors,badResponses=check.bad_responses)
                check.context.tracing.stop(path=str(QA/f'{case}-trace.zip'))
                check.context.close()
                (QA/'evidence.json').write_text(json.dumps(results,ensure_ascii=False,indent=2)+'\n')
                print('PASS' if check.result['passed'] else 'FAIL',case,check.result.get('failure',''),flush=True)
        browser.close()
    if any(not r['passed'] for r in results):
        raise SystemExit('Failed border QA; evidence: '+str(QA/'evidence.json'))
    print('PASS mobile selected-prefecture border QA; evidence: '+str(QA/'evidence.json'),flush=True)


if __name__=='__main__':
    main()
