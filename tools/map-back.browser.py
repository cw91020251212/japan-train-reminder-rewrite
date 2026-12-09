"""Exercise real browser history, dialog Back and embedded advanced line selection.
Run BASE=https://.../ CHROMIUM_PATH=/usr/bin/chromium python3 tools/map-back.browser.py
"""
import os
from browser_compat import enter_japan_picker
from playwright.sync_api import sync_playwright, expect

BASE=os.getenv('BASE','http://127.0.0.1:4199/japan-train-reminder-rewrite/').rstrip('/')+'/'

def run(p,width):
    b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/usr/bin/chromium'))
    ctx=b.new_context(viewport={'width':width,'height':844},has_touch=True,is_mobile=True)
    page=ctx.new_page();errs=[];page.on('pageerror',lambda e:errs.append(str(e)));page.set_default_timeout(12000)
    # The browser must still be allowed to leave the genuine entry level.
    page.goto(BASE+'icon.svg');page.goto(BASE,wait_until='networkidle');enter_japan_picker(page)
    picker=page.locator('.station-map-dialog');expect(picker).to_be_visible()
    rail=page.frame_locator('.station-map-dialog iframe').frame_locator('#rail-map-frame')
    summary=rail.locator('.map-more > summary'); advanced=rail.locator('a[href="./line-browser.html"]')
    tokyo=rail.locator('.station-marker .station-name').get_by_text('東京',exact=True).first
    tokyo.tap();expect(rail.locator('#selected-name')).to_have_text('東京');summary.tap();advanced.tap()
    panel=page.locator('[data-jtr-advanced][open]');expect(panel).to_be_visible();assert len(ctx.pages)==1
    inside=page.frame_locator('[data-jtr-advanced] iframe');line=inside.locator('#line-filter');expect(line.locator('option[value=p37]')).to_be_attached(timeout=20000)
    line.select_option('p37');expect(inside.locator('#station-sequence li').first).to_be_visible();page.go_back()
    expect(panel).to_have_count(0);expect(picker).to_be_visible();expect(rail.locator('#selected-name')).to_have_text('東京')
    # Browser Forward restores the child's selected line without replacing its parent map.
    page.go_forward();expect(panel).to_be_visible();expect(line).to_have_value('p37');inside.locator('.back-link').tap();expect(panel).to_have_count(0)
    expect(rail.locator('#selected-name')).to_have_text('東京');advanced.tap();expect(panel).to_be_visible()
    line.select_option('p37');opts=inside.locator('#origin-select option').evaluate_all('a=>a.filter(x=>x.value&&!x.disabled).map(x=>[x.value,x.textContent])');assert len(opts)>=2,opts
    inside.locator('#origin-select').select_option(opts[0][0]);inside.locator('#destination-select').select_option(opts[1][0]);inside.locator('#apply-destination').tap();expect(panel).to_have_count(0);expect(picker).to_be_visible()
    resulting=rail.locator('#selected-name').inner_text();assert resulting.split(' · ')[0]==opts[1][1].split(' · ',1)[-1],(resulting,opts[1])
    expect(rail.locator('#pick-destination')).to_be_enabled();page.go_back();expect(picker).to_have_count(0);expect(page.locator('[data-map-open]')).to_be_visible()
    page.go_back();expect(page.locator('[data-place=jp]')).to_be_visible();page.go_back();expect(page).to_have_url(BASE+'icon.svg');assert not errs,errs
    print(width,'same-tab advanced list, Back/Forward, UI Back, original map selection retained, chosen destination shown on map, picker→Japan→regions→previous document',flush=True)
    ctx.close();b.close()

with sync_playwright() as p:
    for width in (320,390):run(p,width)
