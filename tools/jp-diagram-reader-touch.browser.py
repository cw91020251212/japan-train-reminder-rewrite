#!/usr/bin/env python3
"""Mobile touch-input check (Chromium CDP), real map route, idle GPS context."""
import importlib.util
import os
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location('nav', ROOT / 'tools/diagram-navigation.browser.py')
nav = importlib.util.module_from_spec(spec); spec.loader.exec_module(nav)
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH', '/usr/bin/chromium'))
    ctx = b.new_context(viewport={'width':320,'height':844}, is_mobile=True, has_touch=True)
    page = ctx.new_page(); page.set_default_timeout(15000)
    assert nav.setup(page)
    assert page.locator('link[rel="stylesheet"][href*="jp-diagram-reader.css"]').count() == 1
    font = int(os.getenv('FONT', '36'))
    page.add_style_tag(content=f':root {{font-size:{font}px}}')
    reader = page.locator('[data-jp-diagram-reader]')
    reader.locator('summary').tap()
    expect(reader.locator('[data-jp-reader-station="湯島"]')).to_be_visible()
    page.locator('[data-auto-route-fullscreen="on"]').tap()
    expect(reader).to_have_attribute('open', '')
    reader.evaluate('e=>e.scrollTop=0')
    rect = reader.bounding_box()
    cdp = ctx.new_cdp_session(page)
    x = rect['x'] + rect['width'] / 2
    start = rect['y'] + rect['height'] * .88
    end = rect['y'] + rect['height'] * .36
    hit = page.evaluate('''({x,y})=>{const e=document.elementFromPoint(x,y);return {
      reader:!!e?.closest('[data-jp-diagram-reader]'),hit:e?.className,
      visual:visualViewport.width,layout:innerWidth,body:document.body.scrollWidth,
      root:document.documentElement.scrollWidth}}''', {'x':x,'y':start})
    assert hit['reader'], hit
    assert all(abs(hit[k]-320)<=1 for k in ('visual','layout','body','root')), hit
    cdp.send('Input.dispatchTouchEvent', {'type':'touchStart','touchPoints':[{'x':x,'y':start}]})
    for i in range(1,13):
        y = start + (end-start)*i/12
        cdp.send('Input.dispatchTouchEvent', {'type':'touchMove','touchPoints':[{'x':x,'y':y}]})
        page.wait_for_timeout(25)
    cdp.send('Input.dispatchTouchEvent', {'type':'touchEnd','touchPoints':[]})
    page.wait_for_timeout(500)
    after = reader.evaluate('e=>e.scrollTop')
    assert after > 50, after
    assert page.locator('.auto-route-zoom-level').inner_text() == '100%'
    expect(page.locator('[data-auto-route="current"]')).to_contain_text('第 1/2 段')
    page.go_back()
    expect(page.locator('[data-auto-route-fullscreen="on"]')).to_be_visible()
    expect(reader).to_have_attribute('open', '')
    print(f'PASS 320px/{font}px idle-context mobile native one-finger touch swipe: scrollTop 0 → {after}; hit={hit}; diagram zoom 100%, route and disclosure preserved; fullscreen Back has no added list layer.')
    ctx.close(); b.close()
