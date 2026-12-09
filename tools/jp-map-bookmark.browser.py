#!/usr/bin/env python3
"""Homepage, Japan functions menu, manual map and optional map bookmark."""
import json
import os
from pathlib import Path
from urllib.parse import urljoin
from browser_compat import open_picker
from playwright.sync_api import expect, sync_playwright

BASE = os.getenv('BASE', 'http://127.0.0.1:4199/japan-train-reminder-rewrite/').rstrip('/') + '/'
SHOTS = Path(os.getenv('SHOTS', '/tmp/jp-map-bookmark-tests'))
MOCK = '''(() => {window.__gpsCalls=[]; Object.defineProperty(navigator,'geolocation',{value:{getCurrentPosition(){__gpsCalls.push('get')},watchPosition(){__gpsCalls.push('watch');return 1},clearWatch(){__gpsCalls.push('clear')}}})})()'''
SHOTS.mkdir(parents=True, exist_ok=True)
results = []


def expect_menu(pg, fresh=False):
    expect(pg.locator('.place-bar')).to_contain_text('日本')
    for sel in ('[data-map-open]', '[data-line-picker-open]', '[data-ticket-camera]', '[data-photo-open]'):
        button = pg.locator(sel).first
        expect(button).to_be_visible()
        expect(button).to_be_in_viewport()
    expect(pg.locator('.station-map-dialog')).to_have_count(0)
    # The original app holds an iframe off-screen after the first map close.
    map_frame = pg.locator('iframe[title="直接點車站的日本地圖"]')
    if fresh:
        expect(map_frame).to_have_count(0)
    else:
        expect(map_frame).to_be_hidden()
    assert pg.evaluate('JTRHistory.layers') == ['jp']


with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH', '/usr/bin/chromium'))
    for w in (320, 390):
        c = b.new_context(viewport={'width': w, 'height': 844}, is_mobile=True, has_touch=True)
        c.add_init_script(MOCK)
        pg = c.new_page(); errors = []; pg.on('pageerror', lambda e: errors.append(str(e)))
        evidence = {'width':w, 'base':BASE, 'passed':False}
        results.append(evidence)
        try:
            pg.goto(BASE, wait_until='networkidle')
            expect(pg.locator('[data-place=jp]')).to_be_visible()
            expect(pg.locator('[data-place=hk]')).to_be_visible()
            pg.locator('[data-place=jp]').tap()
            expect_menu(pg, fresh=True)
            pg.screenshot(path=str(SHOTS / f'menu-{w}.png'))
            view = pg.locator('.station-map-dialog[open]')
            open_picker(pg)
            expect(view).to_be_visible()
            pg.go_back()
            expect_menu(pg)
            pg.go_back()
            expect(pg.locator('[data-place=jp]')).to_be_visible()
            pg.reload(wait_until='networkidle')
            expect(pg.locator('[data-place=jp]')).to_be_visible()
            pg.locator('[data-place=jp]').tap()
            expect_menu(pg, fresh=True)
            pg.goto(urljoin(BASE, '?open=jp-map'))
            expect(view).to_be_visible(timeout=30000)
            f = pg.frame_locator('iframe[title="直接點車站的日本地圖"]').frame_locator('iframe')
            expect(f.locator('#station-search')).to_be_enabled(timeout=30000)
            assert pg.evaluate('JTRHistory.layers') == ['jp','picker']
            assert not any(frame.evaluate('window.__gpsCalls||[]') for frame in pg.frames)
            pg.screenshot(path=str(SHOTS / f'bookmark-{w}.png'))
            pg.go_back()
            expect(view).to_have_count(0)
            expect(pg.locator('[data-map-open]')).to_be_visible()
            pg.screenshot(path=str(SHOTS / f'bookmark-back-{w}.png'))
            pg.go_back()
            expect(pg.locator('[data-place=jp]')).to_be_visible()
            pg.locator('[data-place=jp]').tap()
            # Returning to the same mounted Japan view must not force a new picker.
            expect_menu(pg)
            assert not pg.evaluate('JTRHistory.reminderActive')
            assert not errors, errors
            evidence['passed'] = True
            print(f'{w}px PASS fresh/reloaded region → Japan functions menu; manual map and bookmark work; Back/menu/region; no forced reopen or GPS', flush=True)
        except Exception as exc:
            evidence['failure'] = str(exc)
            pg.screenshot(path=str(SHOTS / f'bookmark-{w}-failure.png'))
            raise
        finally:
            evidence['pageErrors'] = errors
            (SHOTS / 'evidence.json').write_text(json.dumps(results, ensure_ascii=False, indent=2) + '\n')
            c.close()
    b.close()
