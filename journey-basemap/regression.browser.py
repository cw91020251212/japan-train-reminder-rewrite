#!/usr/bin/env python3
"""Standalone basemap contract tests; real original UI evidence uses diagnose.browser.py.
Finite external tile deadlines are enforced in production; outer run: timeout 110s.
The empty-response case deliberately intercepts HTTP 200 zero-byte tiles. It is
not geographic proof. The live case uses actual provider bytes, no interception.
"""
import json,os
from playwright.sync_api import sync_playwright
BASE=os.getenv('BASE','http://127.0.0.1:4199/japan-train-reminder-rewrite/')
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path='/usr/bin/chromium')
 for case in ['live','empty','offline']:
  context=browser.new_context(viewport={'width':390,'height':844},is_mobile=True,has_touch=True,device_scale_factor=2)
  page=context.new_page();page.set_default_timeout(18000);urls=[]
  page.on('request',lambda r:urls.append(r.url) if '.pbf' in r.url else None)
  if case=='empty': context.route('https://tiles.openfreemap.org/**/*.pbf',lambda r:r.fulfill(status=200,content_type='application/vnd.mapbox-vector-tile',body=b''))
  if case=='offline': context.route('https://tiles.openfreemap.org/**',lambda r:r.abort())
  page.goto(BASE,wait_until='domcontentloaded',timeout=25000);page.wait_for_function('!!window.L&&!!window.JTRJourneyBasemap')
  page.evaluate('''()=>{document.body.innerHTML='<div id="test-map" style="width:364px;height:363px"></div>';window.events=[];window.map=L.map('test-map',{zoomSnap:.25}).setView([35.679,139.752],12.25);window.layer=JTRJourneyBasemap.add(map,{onReady:i=>events.push({ready:i.mode}),onError:e=>events.push({error:e.message,notice:e.notice})})}''')
  page.wait_for_function('events.length>0',timeout=18000)
  if case=='live':
   page.wait_for_function('events.some(e=>e.ready)',timeout=18000)
   assert urls and all('/12/' in u for u in urls),urls
   assert all(3600<int(u.split('/')[-2])<3700 for u in urls),urls
   page.evaluate('layer.redraw()');page.wait_for_function('Object.values(layer._tiles).every(t=>t.el.dataset.geography==="painted")',timeout=18000)
  else:
   page.wait_for_timeout(700)
   assert not page.evaluate('events.some(e=>e.ready)'),case
   assert page.evaluate('events.some(e=>e.error && e.notice.includes("not a real map"))'),case
  state=page.evaluate('''()=>({events,status:layer.status,zoom:map.getZoom(),tileZoom:layer._tileZoom,tiles:[...document.querySelectorAll('canvas')].map(c=>{let colors=new Set(),ctx=c.getContext('2d');for(let x=0;x<c.width;x+=7)for(let y=0;y<c.height;y+=7)colors.add([...ctx.getImageData(x,y,1,1).data].join(','));return {colors:colors.size,geography:c.dataset.geography,features:c.dataset.features,width:c.width}})})''')
  if case=='live': assert state['zoom']==12.25 and state['tileZoom']==12 and all(t['colors']>20 and t['width']==512 for t in state['tiles']),state
  else: assert state['status']=='fallback',state
  print('PASS '+case+' '+json.dumps(state),flush=True);context.close()
 browser.close()
