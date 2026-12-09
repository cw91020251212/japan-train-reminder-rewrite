#!/usr/bin/env python3
"""Standalone real-UI journey QA, no route/state injection and no app edits.
BASE=<public or local URL> QA=<evidence directory> MODE=baseline|candidate
WIDTHS=320,390 CASES=transfer,direct,maponly GPS=waiting|denied
Counted endpoint searches are NOT a no-typing test. Native select_option is
reported separately as a UI selection, never falsely counted as a touch.
Mock GPS tests ownership/denial only, not actual OS prompts or live train data.
"""
import json, os, re, time, traceback
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
BASE=os.getenv('BASE','http://127.0.0.1:4312/japan-train-reminder-rewrite/').rstrip('/')+'/'
QA=Path(os.getenv('QA','/tmp/jtr-simple/qa/baseline'))
MODE=os.getenv('MODE','baseline')
WIDTHS=[int(x) for x in os.getenv('WIDTHS','320,390').split(',')]
CASES=os.getenv('CASES','transfer,direct,maponly').split(',')
GPS=os.getenv('GPS','waiting')
GOAL=os.getenv('GOAL','both')
SERVICE='jre-chuo-rapid-weekday-tokyo-mitaka'
MOCK="""(()=>{let n=0;const w=new Map();window.qaGPS=[];
Object.defineProperty(navigator,'geolocation',{value:{getCurrentPosition:(ok,err)=>{qaGPS.push({get:true});err?.({code:1,message:'QA denied'});},watchPosition:(ok,err)=>{const id=++n;w.set(id,{ok,err});qaGPS.push({watch:id});if(window.qaDenied)setTimeout(()=>err?.({code:1,message:'QA denied'}),0);return id;},clearWatch:id=>{w.delete(id);qaGPS.push({clear:id});}}});
window.qaWatchCount=()=>w.size;window.qaFix=(lat,lng)=>{for(const c of w.values())c.ok({coords:{latitude:lat,longitude:lng,accuracy:15},timestamp:Date.now()})};})();"""

def state(page):
 return page.evaluate("""()=>({ride:document.querySelector('[data-ride]')?.dataset.ride,reminder:window.JTRHistory?.reminderActive,gps:window.qaGPS,watches:window.qaWatchCount(),endpoints:[...document.querySelectorAll('.journey-station-name')].map(e=>e.textContent),directStops:[...document.querySelectorAll('[data-journey-stops] button')].map(e=>e.textContent),transferStops:[...document.querySelectorAll('[data-auto-route-station]')].map(e=>e.dataset.autoRouteStation),labels:[...document.querySelectorAll('[data-remaining],[data-next],[data-alert],.journey-map-count,.journey-live-window,.journey-live-time,.journey-live-status')].map(e=>e.innerText),timeControls:[...document.querySelectorAll('button,summary,input')].filter(e=>/時間|分鐘|時刻|省電|鎖屏|熄屏/.test(e.innerText||e.getAttribute('aria-label')||'')).map(e=>({text:e.innerText,visible:!!e.getClientRects().length})),scroll:scrollY})""")

class Run:
 def __init__(self,page,e):self.page=page;self.e=e;self.actions=[];self.t0=time.monotonic();e['actions']=self.actions
 def record(self,kind,label,category,**extra):self.actions.append(dict(kind=kind,label=label,category=category,elapsed=round(time.monotonic()-self.t0,3),**extra))
 def tap(self,l,category='post-selection',strict=False):
  expect(l).to_have_count(1);expect(l).to_be_visible();expect(l).to_be_enabled()
  box=l.bounding_box();v=self.page.viewport_size
  inside=bool(box and box['x']>=0 and box['y']>=0 and box['x']+box['width']<=v['width']+1 and box['y']+box['height']<=v['height']+1)
  label=(l.inner_text() or l.get_attribute('aria-label') or l.get_attribute('id') or '')[:250]
  if strict:
   assert inside,('Control is not in the first viewport',label,box)
   hit=l.evaluate('(e)=>{const r=e.getBoundingClientRect(),h=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return h===e||e.contains(h)}')
   assert hit,('Control covered',label)
  if not inside:self.record('scroll-assisted',label,category,box=box)
  l.tap();self.record('tap',label,category,firstViewport=inside)
 def shot(self,phase):
  self.page.screenshot(path=str(QA/f"{self.e['case']}-{self.e['width']}-{phase}.png"));self.e[phase]=state(self.page)
 def milestone(self,name):
  a=list(self.actions);self.e[name]={'actions':len(a),'taps':sum(x['kind']=='tap' for x in a),'textEntries':sum(x['kind']=='text' for x in a),'nativeSelections':sum(x['kind']=='native-select' for x in a),'scrollAssists':sum(x['kind']=='scroll-assisted' for x in a),'elapsed':round(time.monotonic()-self.t0,3),'ledgerIndex':len(a)}

def picker(r):
 p=r.page;p.goto(BASE,wait_until='networkidle');r.shot('home');r.tap(p.locator('[data-place=jp]'),'entry');p.wait_for_timeout(250)
 if not p.locator('.station-map-dialog:visible').count():r.tap(p.locator('[data-map-open]'),'entry')
 f=p.frame_locator('iframe[title="直接點車站的日本地圖"]').frame_locator('iframe');expect(f.locator('#station-search')).to_be_enabled(timeout=30000);r.shot('picker');return f

def choose(r,f,name,action,direct=False,maponly=False):
 guided=bool(f.locator('body.journey-picker').count())
 if maponly:
  l=f.locator('.station-marker').filter(has=f.get_by_text(name,exact=True)).locator('.station-dot').first
  expect(l).to_be_visible();r.tap(l,'station-identification')
  expect(f.locator('#station-search')).to_have_value('')
 else:
  f.locator('#station-search').fill(name);r.record('text',name,'station-identification')
  # Automatic search in a candidate is preferred if real exact results appear.
  results=f.locator('#search-results button').filter(has=f.locator('span').get_by_text(name,exact=True))
  r.page.wait_for_timeout(350)
  if not results.count():r.tap(f.get_by_role('button',name='搜尋車站',exact=True),'station-identification')
  expect(results.first).to_be_visible();candidates=results.filter(has_text='中央線') if direct else results
  r.tap(candidates.first if candidates.count() else results.first,'station-identification')
 if guided and action=='#pick-origin' and f.locator('body').get_attribute('data-pick-stage')=='destination':
  r.e['uniqueOriginAutoAdvanced']=True;return
 if guided:expect(f.locator('#selected-name')).to_contain_text(name)
 else:expect(f.locator('#selected-name')).to_have_text(name)
 if guided:
  service_buttons=f.locator('#journey-services button[data-service-id]:visible')
  if service_buttons.count():
   target='平日' if direct else '1号線浅草線' if name=='人形町' else '東京臨海新交通臨海線' if name=='汐留' else None
   matches=service_buttons.filter(has_text=target) if target else service_buttons
   expect(matches).to_have_count(1)
   if matches.get_attribute('aria-pressed')!='true':r.tap(matches,'service-choice')
   r.e.setdefault('services',[]).append({'id':matches.get_attribute('data-service-id'),'text':matches.inner_text()}) if action!='#pick-origin' else None
   if action=='#pick-origin':return
  chooser=f.locator('#destination-line-chooser')
  if chooser.is_visible() and not chooser.input_value():
   opts=chooser.locator('option').evaluate_all('es=>es.map(e=>({id:e.value,text:e.textContent}))')
   target='平日' if direct else '1号線浅草線' if name=='人形町' else '東京臨海新交通臨海線' if name=='汐留' else None
   matches=[o for o in opts if o['id'] and target and target in o['text']];assert len(matches)==1,('Explicit identity required',opts)
   chooser.select_option(matches[0]['id']);r.record('native-select',matches[0]['text'],'service-choice',note='Required exact station identity; native touches not measured')
 elif direct:
  selector='#line-chooser' if action=='#pick-origin' else '#destination-line-chooser'
  if action=='#pick-origin' and not f.locator(selector).is_visible():r.tap(f.locator('#line-panel-summary'),'service-choice')
  if not f.locator(selector+' option').count():selector='#line-chooser'
  options=f.locator(selector+' option').evaluate_all('es=>es.map(e=>({id:e.value,text:e.textContent}))');match=[o for o in options if o['id']==SERVICE];assert len(match)==1,options
  if f.locator(selector).input_value()!=SERVICE:
   f.locator(selector).select_option(SERVICE);r.record('native-select',match[0]['text'],'service-choice',note='Native UI selection; touch count not measured')
  r.e.setdefault('services',[]).append(match[0])
 # Candidate may advance on station selection; only tap still-visible enabled button.
 if f.locator(action).is_visible() and f.locator(action).is_enabled():r.tap(f.locator(action),'endpoint-confirmation')

def options(p):
 return p.locator('button[data-auto-route]').evaluate_all("es=>es.filter(e=>/^\\d+$/.test(e.dataset.autoRoute)).map(e=>({id:e.dataset.autoRoute,key:e.dataset.simpleRouteStart,text:e.innerText,card:e.closest('.simple-route-proposal')?.innerText,stops:[...e.closest('.simple-route-proposal')?.querySelectorAll('[data-auto-route-station]')||[]].map(s=>s.dataset.autoRouteStation)}))")

def map_signature(r,phase):
 p=r.page;panel=p.locator('[data-station-preview][open]');expect(panel).to_have_count(1);expect(panel).to_have_attribute('data-journey-drawn','yes',timeout=30000)
 p.wait_for_function("()=>[...document.querySelectorAll('[data-station-preview][open] .journey-map-track')].some(e=>e.dataset.kind==='track')",timeout=30000);p.wait_for_timeout(500)
 sig=p.evaluate("""()=>({journey:window.JTRStationPreview.station.journey,count:document.querySelector('.journey-map-count')?.innerText,status:document.querySelector('.station-preview-status')?.innerText,live:document.querySelector('[data-journey-live]')?.dataset.state,liveText:document.querySelector('[data-journey-live]')?.innerText,tracks:[...document.querySelectorAll('.journey-map-track')].map(e=>({leg:e.dataset.leg,kind:e.dataset.kind,d:e.getAttribute('d')})),markers:[...document.querySelectorAll('.journey-map-stop')].map(e=>e.dataset.name)})""")
 names=[s['name'] for s in sig['journey']['stops']];case=r.e['case']
 if case=='transfer':
  assert names[0]=='人形町' and names[-1]=='汐留',names;assert '新橋' in names,names;assert len(sig['journey']['legs'])==2,sig['journey']
 if case=='direct':assert sig['journey']['legs'][0]['pathId']==SERVICE,sig['journey']
 assert sorted(sig['markers'])==sorted(names),(sig['markers'],names)
 assert any(len(re.findall(r'-?\d+(?:\.\d+)?',t['d'] or ''))>8 for t in sig['tracks'] if t['kind']=='track'),'Bent actual track missing'
 assert p.evaluate('document.documentElement.scrollWidth<=innerWidth'),'Horizontal overflow'
 r.e[phase+'Map']=sig;r.shot(phase);return sig

def run_case(r):
 p=r.page;case=r.e['case'];f=picker(r)
 pair=('人形町','汐留') if case=='transfer' else ('東京','三鷹') if case=='direct' else ('竹橋','神楽坂')
 if case=='maponly':
  # Genuine touchscreen drag, no map API/setView or text. Reveal western labels.
  cdp=p.context.new_cdp_session(p);cdp.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':110,'y':350}]})
  for x in range(122,231,12):cdp.send('Input.dispatchTouchEvent',{'type':'touchMove','touchPoints':[{'x':x,'y':350}]})
  cdp.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]});cdp.detach();p.wait_for_timeout(400);r.record('pan','Reveal western visible station markers','station-identification',fromXY=[110,350],toXY=[230,350]);r.shot('map-pan')
 choose(r,f,pair[0],'#pick-origin',case=='direct',case=='maponly');r.shot('origin-only');assert not state(p)['gps'],'Origin selection requested GPS'
 choose(r,f,pair[1],'#pick-destination',case=='direct',case=='maponly');expect(p.locator('.station-map-dialog')).to_have_count(0);p.wait_for_timeout(450);r.milestone('endpointPair');r.shot('endpoint-pair');assert not state(p)['gps'],'Endpoints requested GPS'
 if case=='direct':
  choices=p.locator('.journey-choices button').filter(has_text='中央線');
  if choices.count() and not choices.first.get_attribute('class').find('active')>=0:r.tap(choices.first,'service-choice')
 if case in ('transfer','maponly'):
  if not p.locator('[data-auto-route=options]').count() and p.locator('[data-journey-transfer]:visible').count():r.tap(p.locator('[data-journey-transfer]:visible'),'post-selection')
  r.e['offeredAlternatives']=options(p);r.shot('offers');assert not state(p)['gps'],'Offers started spontaneous GPS'
  # Actual pictured desired route must appear in an offered card before choosing.
  if case=='transfer':
   cards=p.locator('[data-auto-route=options]');assert cards.count(),'No actual proposed route';assert '新橋' in cards.inner_text(),cards.inner_text()
  # Preview can be proposed; it must remain pure, and cannot silently start.
 preview=p.locator('[data-open-journey-map]:visible').first
 if not preview.count():preview=p.get_by_role('button',name='全程地圖',exact=True).filter(visible=True).first
 if not preview.count() and p.locator('button[data-auto-route="0"]:visible').count():r.tap(p.locator('button[data-auto-route="0"]:visible'),'route-choice')
 preview=p.locator('[data-open-journey-map]:visible').first
 reference=None;preview_end=0;prefix=[]
 if GOAL!='start':
  r.tap(preview);r.milestone('homepageToPreview');reference=map_signature(r,'preview');assert not state(p)['gps'],'Pure preview requested GPS'
  r.tap(p.locator('[data-station-preview-back]'),'back');expect(p.locator('[data-station-preview]')).to_have_count(0)
  preview_end=r.e['homepageToPreview']['ledgerIndex'];prefix=r.actions[:preview_end-1];r.e['previewBack']=state(p)
  if GOAL=='preview':r.e['passed']=True;return
 combined=p.locator('[data-simple-route-start]:visible').first
 if combined.count():start=combined
 else:
  apply=p.locator('button[data-auto-route="0"]:visible')
  if apply.count():r.tap(apply.first,'route-choice')
  start=p.locator('[data-jtr-map-quick=start]:visible').first
  if not start.count():start=p.locator('[data-ticket-start=gps]:visible').first
 r.shot('start-ready');r.e['startControlCount']=p.locator('[data-simple-route-start]:visible,[data-jtr-map-quick=start]:visible,[data-ticket-start=gps]:visible').count()
 if combined.count():r.e['selectedProposal']=combined.evaluate("e=>({key:e.dataset.simpleRouteStart,count:e.closest('.simple-route-proposal')?.querySelector('.simple-route-count')?.innerText,text:e.closest('.simple-route-proposal')?.innerText})")
 r.tap(start,strict=MODE=='candidate');r.milestone('homepageToStarted' if GOAL=='start' else 'observedWithDiagnosticPreviewToStarted')
 if GPS=='denied':
  p.wait_for_timeout(600);r.shot('permission-denied');r.e['deniedMapRemainedOpen']=bool(p.locator('[data-station-preview][open]').count())
  if not r.e['deniedMapRemainedOpen']:
   assert '未能使用定位' in p.locator('body').inner_text(),'Missing actual permission feedback'
   r.tap(p.locator('[data-open-journey-map]:visible').first,'denied-preview')
  denied=map_signature(r,'denied-preview');before=state(p)
  assert before['reminder'] is False and before['watches']==0 and sum('watch' in x for x in before['gps'])==1,before
  r.tap(p.locator('[data-station-preview-back]'),'back');expect(p.locator('[data-station-preview]')).to_have_count(0);after=state(p)
  for key in ['ride','reminder','watches','gps','endpoints','directStops','transferStops']:assert before[key]==after[key],('Back changed denied state',key,before,after)
  r.shot('denied-back');r.e['denialOutcome']='Original app stops/clears denied watcher; Back retains exact chosen itinerary and non-active retry state.';r.e['passed']=True;return
 expect(p.locator('[data-ride=on]')).to_be_visible();started=map_signature(r,'started')
 if r.e.get('selectedProposal'):
  count=r.e['selectedProposal']['count'];assert re.search(r'全程\s*'+str(len(started['journey']['stops']))+r'\s*站',count),('Proposal and map count differ',count,started['count'])
 if reference:assert [s['name'] for s in started['journey']['stops']]==[s['name'] for s in reference['journey']['stops']]
 s=state(p);assert s['watches']==1 and sum('watch' in x for x in s['gps'])==1,s
 if GPS!='denied':
  origin=started['journey']['stops'][0];p.evaluate('([lat,lng])=>window.qaFix(lat,lng)',[origin['lat'],origin['lng']]);p.wait_for_timeout(1200)
  r.e['syntheticFix']={'lat':origin['lat'],'lng':origin['lng'],'source':'chosen UI journey origin'};map_signature(r,'synthetic-live')
  assert state(p)['watches']==1,'Live fix duplicated watcher'
 if GOAL!='start':
  cold=prefix+r.actions[preview_end+1:];r.e['coldStartedDerivedLedger']=cold;r.e['coldStartedDerivedTaps']=sum(x['kind']=='tap' for x in cold);r.e['coldStartedNote']='Derived from one observed path with diagnostic preview/Back removed; not a second cold run.'
 r.tap(p.locator('[data-station-preview-back]'),'back');expect(p.locator('[data-station-preview]')).to_have_count(0);after=state(p);assert after['ride']=='on' and after['watches']==1 and after['gps']==s['gps'],after;r.shot('ride-back')
 reopen=p.locator('[data-jtr-map-quick=open]:visible').first
 if reopen.count():r.tap(reopen,strict=MODE=='candidate');map_signature(r,'reopened');p.go_back();r.record('browser-back','Back','back');expect(p.locator('[data-station-preview]')).to_have_count(0);assert state(p)['gps']==s['gps'],'Reopen/Back duplicated GPS'
 r.e['final']=state(p);r.e['passed']=True

def main():
 QA.mkdir(parents=True,exist_ok=True);results=[]
 with sync_playwright() as pw:
  b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/usr/bin/chromium'))
  for width in WIDTHS:
   for case in CASES:
    c=b.new_context(viewport={'width':width,'height':844},is_mobile=True,has_touch=True);c.add_init_script(MOCK);c.add_init_script('window.qaDenied='+str(GPS=='denied').lower());p=c.new_page();p.set_default_timeout(12000)
    e={'base':BASE,'mode':MODE,'width':width,'case':case,'gpsMode':GPS,'passed':False,'syntheticGPS':True,'noTyping':case=='maponly','limitations':['OS permission taps not measured; synthetic native API only.','Native service selections are separate from observed taps.','Scroll assistance is listed; not hidden in tap counts.','Not live train timetable certification.']};results.append(e);r=Run(p,e)
    try:run_case(r)
    except Exception as x:
     e.update(failure=str(x),traceback=traceback.format_exc());r.shot('failure-state');(QA/f'{case}-{width}-failure.txt').write_text(p.locator('body').inner_text()+'\n')
    finally:
     (QA/'evidence.json').write_text(json.dumps(results,ensure_ascii=False,indent=2)+'\n');print(width,case,'PASS' if e['passed'] else 'FAIL',e.get('failure',''),flush=True);c.close()
  b.close()
 if not all(e['passed'] for e in results):raise SystemExit(1)
if __name__=='__main__':main()
