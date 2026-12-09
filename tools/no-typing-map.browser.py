#!/usr/bin/env python3
"""No fixtures, postMessage shortcuts, search input or location overrides."""
import os, runpy
from pathlib import Path
from browser_compat import enter_japan_picker, open_picker, transfer_options, apply_route, reveal, start_reminder, confirm_pick
from playwright.sync_api import sync_playwright,expect
nav=runpy.run_path(str(Path(__file__).with_name('diagram-navigation.browser.py')))
with sync_playwright() as p:
    b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/usr/bin/chromium'))
    c=b.new_context(is_mobile=True,has_touch=True,viewport={'width':390,'height':844});page=c.new_page()
    page.goto(nav['BASE']);enter_japan_picker(page);m=nav['map_frame'](page)
    for name,button in [('東京','#pick-origin'),('大手町','#pick-destination')]:
        m.locator('.station-marker').get_by_text(name,exact=True).first.tap()
        expect(m.locator('#station-search')).to_have_value('')
        confirm_pick(m, name, button, {'東京':'p1302:003758', '大手町':'p1302:003717'}[name])
        expect(m.locator('#station-search')).to_have_value('')
    expect(page.locator('.station-map-dialog')).to_have_count(0)
    card=page.locator('.journey-stations');expect(card).to_contain_text('東京');expect(card).to_contain_text('大手町')
    print('PASS 東京 → 大手町 selected using only visible map labels and touch buttons.');b.close()
