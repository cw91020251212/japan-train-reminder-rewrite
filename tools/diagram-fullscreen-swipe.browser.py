#!/usr/bin/env python3
"""Focused original Japan schematic QA; no app edits, mocks or forced clicks.

BASE=http://127.0.0.1:4199/japan-train-reminder-rewrite/ python3 tools/diagram-fullscreen-swipe.browser.py
WIDTHS=390,320 FONT=36 checks enlarged type. JSON_OUT=/tmp/report.json saves evidence.
REQUIRE_CUSTOM_PINCH=1 additionally requires app zoom to change on a CDP pinch.
Desktop drag and pinch are diagnostic (baseline has no custom mouse drag hook).
"""
import importlib.util
import json
import os
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location('nav', ROOT / 'tools/diagram-navigation.browser.py')
nav = importlib.util.module_from_spec(spec)
spec.loader.exec_module(nav)
RESULTS, FAILURES = [], []


def record(name, **details):
    row = {'test': name, **details}
    RESULTS.append(row)
    print(json.dumps(row, ensure_ascii=False), flush=True)


def check(condition, name, **details):
    record(name, passed=bool(condition), **details)
    if not condition:
        FAILURES.append(name)


def zoom(page):
    return page.locator('.auto-route-zoom-level').inner_text()


def state(page):
    return page.evaluate('''() => { const v=document.querySelector('.auto-route-viewport');
      return {scrollTop:v.scrollTop,scrollHeight:v.scrollHeight,clientHeight:v.clientHeight,
      documentY:scrollY,zoom:document.querySelector('.auto-route-zoom-level').textContent,
      browserScale:visualViewport.scale,touch:getComputedStyle(v).touchAction,
      overscroll:getComputedStyle(v).overscrollBehaviorY}; }''')


def swipe(page, cdp, x, start, end):
    hit = page.evaluate('''({x,y})=>{const e=document.elementFromPoint(x,y);return {
      diagram:!!e?.closest('.auto-route-viewport'),tag:e?.tagName,cls:e?.className};}''', {'x':x,'y':start})
    assert hit['diagram'], hit
    cdp.send('Input.dispatchTouchEvent', {'type':'touchStart','touchPoints':[{'x':x,'y':start}]})
    for i in range(1, 13):
        cdp.send('Input.dispatchTouchEvent', {'type':'touchMove','touchPoints':[{'x':x,'y':start+(end-start)*i/12}]})
        page.wait_for_timeout(25)
    cdp.send('Input.dispatchTouchEvent', {'type':'touchEnd','touchPoints':[]})
    page.wait_for_timeout(450)
    return hit


def controls(page, touch, label):
    boxes = {}
    for key in ('out', 'in', 'fit'):
        el = page.locator(f'[data-auto-route-zoom="{key}"]')
        el.scroll_into_view_if_needed()
        box = el.bounding_box()
        boxes[key] = box
        owner = page.evaluate('''({x,y})=>document.elementFromPoint(x,y)?.closest('[data-auto-route-zoom]')?.dataset.autoRouteZoom''', {'x':box['x']+box['width']/2,'y':box['y']+box['height']/2})
        check(owner == key, f'{label}: {key} center hit', owner=owner, box=box)
    for a,b in (('out','in'),('out','fit'),('in','fit')):
        r,s=boxes[a],boxes[b]
        overlap=max(0,min(r['x']+r['width'],s['x']+s['width'])-max(r['x'],s['x']))*max(0,min(r['y']+r['height'],s['y']+s['height'])-max(r['y'],s['y']))
        check(overlap == 0, f'{label}: {a}/{b} distinct', overlap=overlap)
    page.locator('[data-auto-route-zoom="fit"]').tap() if touch else page.locator('[data-auto-route-zoom="fit"]').click()
    base=zoom(page)
    page.locator('[data-auto-route-zoom="in"]').tap() if touch else page.locator('[data-auto-route-zoom="in"]').click()
    increased=zoom(page)
    page.locator('[data-auto-route-zoom="out"]').tap() if touch else page.locator('[data-auto-route-zoom="out"]').click()
    check(int(increased.rstrip('%')) > int(base.rstrip('%')) and zoom(page)==base, f'{label}: +/- and fit', fit=base, increased=increased, restored=zoom(page))


def mobile(browser, width):
    ctx=browser.new_context(viewport={'width':width,'height':844},is_mobile=True,has_touch=True)
    page=ctx.new_page();page.set_default_timeout(15000)
    try:
        assert nav.setup(page), 'real itinerary unavailable'
        if os.getenv('FONT'):
            page.add_style_tag(content=f':root{{font-size:{int(os.environ["FONT"])}px}}')
        view=page.locator('.auto-route-viewport')
        expect(view).to_be_visible()
        controls(page, True, f'{width} ordinary')
        ordinary_zoom=zoom(page)
        page.locator('[data-auto-route-fullscreen="on"]').tap()
        expect(page.locator('.auto-route-diagram.is-expanded')).to_be_visible()
        check(zoom(page)=='100%', f'{width}: fullscreen initial scale', zoom=zoom(page))
        controls(page, True, f'{width} fullscreen')
        # Make genuine overflow independent of route length and fit scale.
        for _ in range(8):
            if int(zoom(page).rstrip('%'))>=180: break
            page.locator('[data-auto-route-zoom="in"]').tap()
        view.evaluate('e=>e.scrollTop=0')
        before=state(page);rect=view.bounding_box()
        cdp=ctx.new_cdp_session(page)
        page.evaluate('''()=>{window.qaPointerCancels=0;document.querySelector('.auto-route-viewport').addEventListener('pointercancel',()=>window.qaPointerCancels++,{passive:true});}''')
        x=rect['x']+rect['width']*.5
        hit=swipe(page,cdp,x,rect['y']+rect['height']*.78,rect['y']+rect['height']*.30)
        after=state(page)
        check(after['scrollTop']>before['scrollTop']+40 and after['documentY']==before['documentY'] and after['zoom']==before['zoom'], f'{width}: fullscreen native vertical finger swipe', before=before,after=after,hit=hit,pointerCancels=page.evaluate('qaPointerCancels'))
        check(page.locator('.station-preview-dialog').count()==0, f'{width}: swipe does not navigate')
        if page.locator('.station-preview-dialog').count():
            # Keep the failed gesture evidence; do not time out behind a modal.
            return
        # Native browser zoom and app zoom are distinct observations.
        page.locator('[data-auto-route-zoom="fit"]').tap()
        view.evaluate('e=>e.scrollTop=0');rect=view.bounding_box();x=rect['x']+rect['width']*.5;y=rect['y']+rect['height']*.5
        before=state(page)
        points=lambda distance:[{'x':x-distance/2,'y':y,'id':0},{'x':x+distance/2,'y':y,'id':1}]
        cdp.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':points(40)})
        for i in range(1,11):
            cdp.send('Input.dispatchTouchEvent',{'type':'touchMove','touchPoints':points(40+i*8)})
            page.wait_for_timeout(30)
        cdp.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]});page.wait_for_timeout(300)
        after=state(page)
        record(f'{width}: genuine CDP pinch diagnostic',before=before,after=after,customZoomChanged=before['zoom']!=after['zoom'])
        if os.getenv('REQUIRE_CUSTOM_PINCH')=='1':
            check(before['zoom']!=after['zoom'], f'{width}: custom pinch preserved')
        page.locator('[data-auto-route-zoom="fit"]').tap()
        view.evaluate('e=>e.scrollTop=0')
        view.locator('[data-auto-route-station="湯島"]').tap()
        expect(page.locator('.station-preview-dialog')).to_be_visible()
        check(page.locator('.station-preview-dialog').get_attribute('data-station-preview')=='湯島', f'{width}: fullscreen station tap navigates to exact station')
        page.go_back()
        expect(page.locator('.station-preview-dialog')).to_have_count(0)
        expect(page.locator('[data-auto-route-fullscreen="off"]')).to_be_visible()
        page.go_back()
        expect(page.locator('[data-auto-route-fullscreen="on"]')).to_be_visible()
        check(zoom(page)==ordinary_zoom, f'{width}: Back restores ordinary zoom',before=ordinary_zoom,after=zoom(page))
        expect(page.locator('[data-auto-route="current"]')).to_contain_text('第 1/2 段')
    finally:
        ctx.close()


def desktop(browser):
    ctx=browser.new_context(viewport={'width':1280,'height':900});page=ctx.new_page();page.set_default_timeout(15000)
    try:
        assert nav.setup(page)
        controls(page,False,'desktop ordinary')
        page.locator('[data-auto-route-fullscreen="on"]').click()
        for _ in range(8):
            if int(zoom(page).rstrip('%'))>=200:break
            page.locator('[data-auto-route-zoom="in"]').click()
        view=page.locator('.auto-route-viewport');view.evaluate('e=>e.scrollTop=0');r=view.bounding_box()
        page.mouse.move(r['x']+r['width']/2,r['y']+r['height']/2)
        before=state(page);page.mouse.wheel(0,240);page.wait_for_timeout(350);after=state(page)
        check(after['scrollTop']>before['scrollTop'] and before['zoom']==after['zoom'],'desktop fullscreen wheel',before=before,after=after)
        before=state(page);page.mouse.down();page.mouse.move(r['x']+r['width']/2,r['y']+r['height']*.25,steps=10);page.mouse.up();after=state(page)
        record('desktop mouse drag baseline diagnostic',before=before,after=after)
        page.keyboard.press('Escape');expect(page.locator('[data-auto-route-fullscreen="on"]')).to_be_visible()
    finally:
        ctx.close()


if __name__=='__main__':
    with sync_playwright() as p:
        browser=p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/usr/bin/chromium'))
        try:
            for width in [int(v) for v in os.getenv('WIDTHS','390,320').split(',')]:
                try:
                    mobile(browser,width)
                except Exception as error:
                    check(False, f'{width}: execution exception', error=str(error))
            if os.getenv('SKIP_DESKTOP')!='1':
                try:
                    desktop(browser)
                except Exception as error:
                    check(False, 'desktop: execution exception', error=str(error))
        finally: browser.close()
    report={'base':nav.BASE,'font':os.getenv('FONT','default'),'results':RESULTS,'failures':FAILURES}
    if os.getenv('JSON_OUT'):Path(os.environ['JSON_OUT']).write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n')
    assert not FAILURES, FAILURES
    print('PASS focused fullscreen swipe and distinct zoom controls',flush=True)
