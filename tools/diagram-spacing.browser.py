#!/usr/bin/env python3
"""Test the original zoomable diagram, not the alternative station list."""
import os, runpy
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
nav=runpy.run_path(str(Path(__file__).with_name('diagram-navigation.browser.py')))
with sync_playwright() as p:
    b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/usr/bin/chromium'))
    for width in [int(w) for w in os.getenv('WIDTHS','320,390').split(',')]:
        c=b.new_context(viewport={'width':width,'height':844},is_mobile=True,has_touch=True);page=c.new_page();assert nav['setup'](page)
        for large in (False,True):
            if large:page.get_by_role('button',name='特大字',exact=True).tap()
            for fs in (False,True):
                if fs:page.locator('[data-auto-route-fullscreen=on]').tap()
                page.wait_for_function('''()=>{const canvas=document.querySelector('.auto-route-canvas');const rows=[...canvas.querySelectorAll('.auto-route-row')].map(e=>e.getBoundingClientRect());return rows.length===10&&rows.every((r,i)=>i===0||r.top>=rows[i-1].bottom+1)}''')
                zoom=page.locator('.auto-route-zoom-level').inner_text();info=page.locator('.auto-route-canvas').evaluate('''e=>{const rows=[...e.querySelectorAll('.auto-route-row')], dots=[...e.querySelectorAll('.auto-route-dot')], center=el=>{const r=el.getBoundingClientRect();return r.top+r.height/2};return {maxOffset:Math.max(...rows.map((row,i)=>Math.abs(center(row)-center(dots[i])))),lastInside:rows.at(-1).getBoundingClientRect().bottom<=e.getBoundingClientRect().bottom+1}}''');assert info['maxOffset']<1.5 and info['lastInside'],info
                for name in ('新御茶ノ水','霞ヶ関','虎ノ門ヒルズ'):
                    page.locator(f'[data-auto-route-station="{name}"]').tap();expect(page.locator('#station-preview-title')).to_have_text(name);page.go_back();expect(page.locator('[data-station-preview][open]')).to_have_count(0);expect(page.locator('.auto-route-zoom-level')).to_have_text(zoom)
                if fs:page.locator('[data-auto-route-fullscreen=off]').tap()
            print(f'{width}px {"large" if large else "standard"}: normal + fullscreen ten real rows non-overlapping, 10 matching dot centers, transfer and long-name previews and back/zoom unchanged',flush=True)
        c.close()
    b.close()
