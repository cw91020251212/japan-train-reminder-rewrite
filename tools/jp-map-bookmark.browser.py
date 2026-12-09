#!/usr/bin/env python3
"""Original Pages: normal homepage and optional map-picker bookmark; no app-state injection."""
import os
from urllib.parse import urljoin
from playwright.sync_api import expect, sync_playwright

BASE = os.getenv('BASE', 'http://127.0.0.1:4199/japan-train-reminder-rewrite/').rstrip('/') + '/'
MOCK = '''(() => {window.__gpsCalls=[]; Object.defineProperty(navigator,'geolocation',{value:{getCurrentPosition(){__gpsCalls.push('get')},watchPosition(){__gpsCalls.push('watch');return 1},clearWatch(){__gpsCalls.push('clear')}}})})()'''

with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH', '/usr/bin/chromium'))
    for w in (320, 390):
        c = b.new_context(viewport={'width': w, 'height': 844}, is_mobile=True, has_touch=True)
        c.add_init_script(MOCK)
        pg = c.new_page(); errors = []; pg.on('pageerror', lambda e: errors.append(str(e)))
        # Normal URL stays the two-region homepage. Existing users are not redirected.
        pg.goto(BASE); expect(pg.locator('[data-place=jp]')).to_be_visible(); expect(pg.locator('[data-place=hk]')).to_be_visible()
        pg.goto(urljoin(BASE, '?open=jp-map')); view = pg.locator('.station-map-dialog[open]'); expect(view).to_be_visible(timeout=30000)
        f = pg.frame_locator('iframe[title="直接點車站的日本地圖"]').frame_locator('iframe'); expect(f.locator('#station-search')).to_be_enabled(timeout=30000)
        assert pg.evaluate('JTRHistory.layers') == ['jp','picker']; assert not any(frame.evaluate('window.__gpsCalls||[]') for frame in pg.frames)
        pg.go_back(); expect(view).to_have_count(0); expect(pg.locator('[data-map-open]')).to_be_visible()
        pg.go_back(); expect(pg.locator('[data-place=jp]')).to_be_visible(); pg.locator('[data-place=jp]').tap(); expect(pg.locator('[data-map-open]')).to_be_visible(); expect(view).to_have_count(0)
        assert not pg.evaluate('JTRHistory.reminderActive'); assert not errors, errors
        print(f'{w}px PASS original two-region root, bookmark directly opens same station picker, no GPS, Back to Japan then region, no forced reopen', flush=True)
        c.close()
    b.close()
