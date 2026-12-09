#!/usr/bin/env python3
"""Run actual host > wrapper > map UI at 390x844, without destination retyping.
BASE=http://127.0.0.1:4199/japan-train-reminder-rewrite/ python3 tools/map-selection.browser.py
"""
import json
import os
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

BASE = os.getenv('BASE', 'http://127.0.0.1:4199/japan-train-reminder-rewrite/')
OUT = Path(os.getenv('SHOTS', '/tmp/rail-selection-tests'))
OUT.mkdir(parents=True, exist_ok=True)


def start(browser, mode='[data-map-open]'):
    page = browser.new_page(viewport={'width': 390, 'height': 844})
    page.set_default_timeout(10000)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.add_init_script("window.mapMessages=[];addEventListener('message',e=>{if(e.data?.type==='jtr-map-destination')mapMessages.push(e.data.selection)})")
    page.goto(BASE, wait_until='networkidle')
    page.locator('[data-place="jp"]').click()
    page.locator(mode).click()
    frame = map_frame(page)
    return page, frame, errors


def map_frame(page):
    frame = page.frame_locator('iframe[title="直接點車站的日本地圖"]').frame_locator('#rail-map-frame')
    expect(frame.locator('#station-search')).to_be_enabled(timeout=30000)
    return frame


def choose(frame, name, id):
    frame.locator('#station-search').fill(name)
    frame.get_by_role('button', name='搜尋車站', exact=True).click()
    frame.locator(f'#search-results button[data-point-id="{id}"]').first.click()
    expect(frame.locator('#selected-name')).to_have_text(name)


def closed(page):
    expect(page.locator('.station-map-dialog')).to_have_count(0)


with sync_playwright() as p:
    browser = p.chromium.launch(executable_path='/usr/bin/chromium', headless=True, args=['--no-sandbox'])
    # Parent-reported first click: same first-result helper, from the empty free picker.
    for attempt in range(3):
        page, frame, errors = start(browser)
        frame.locator('#station-search').fill('湯島')
        frame.get_by_role('button', name='搜尋車站', exact=True).click()
        frame.locator('#search-results button').filter(has_text='湯島').first.click()
        expect(frame.locator('#selected-name')).to_have_text('湯島')
        expect(frame.locator('#pick-origin')).to_be_visible()
        assert not errors, errors
        print('first 湯島 result selected, origin button visible:', attempt + 1, flush=True)
        page.close()

    for route_id, station_id in [('p1299', 'p1299:004074'), ('p1531', 'p1531:004071'), ('x9026', 'p1305:004073'), ('x9032', 'p1316:004072')]:
        page, frame, errors = start(browser)
        choose(frame, '目黒', 'p1299:004074')
        frame.locator('#line-panel > summary').click()
        frame.locator('#line-chooser').select_option(route_id)
        frame.locator('#pick-destination').click()
        closed(page)
        expect(page.locator('[data-map-choose-origin]')).to_be_visible()
        selection = page.evaluate('mapMessages.at(-1)')
        assert selection['destination']['id'] == station_id, selection
        assert 'x9042:map-index:09' not in selection['destination']['ids'], selection
        assert not errors, errors
        print('real 目黒 line applied:', json.dumps(selection, ensure_ascii=False), flush=True)
        page.screenshot(path=str(OUT / f'meguro-{route_id}.png'))
        page.close()

    page, frame, errors = start(browser)
    choose(frame, '広尾', 'p1300:003969')
    frame.locator('#pick-destination').click()
    closed(page)
    destination = page.evaluate('mapMessages.at(-1).destination')
    page.locator('[data-map-choose-origin]').click()
    frame = map_frame(page)
    expect(frame.locator('#selected-name')).to_have_text('')
    choose(frame, '湯島', 'p1309:003558')
    expect(frame.locator('#pick-origin')).to_contain_text('保留「広尾」')
    expect(frame.locator('#pick-destination')).to_be_hidden()
    frame.locator('#pick-origin').click()
    closed(page)
    selection = page.evaluate('mapMessages.at(-1)')
    assert selection['destination'] == destination, (selection, destination)
    assert selection['origin']['id'] == 'p1309:003558', selection
    print('destination-only 広尾 + 湯島 origin applied unchanged:', json.dumps(selection, ensure_ascii=False), flush=True)
    page.screenshot(path=str(OUT / 'hiroo-origin-preserved.png'))
    transfer = page.locator('[data-journey-transfer]')
    expect(transfer).to_be_visible()
    transfer.click()
    expect(page.locator('[data-auto-route="0"]')).to_be_visible()
    page.locator('[data-auto-route="0"]').click()
    expect(page.locator('[data-auto-route="active"]')).to_contain_text('湯島 → 広尾')
    print('preserved destination route works through actual transfer CTA', flush=True)
    assert not errors, errors
    page.screenshot(path=str(OUT / 'hiroo-transfer-route.png'))
    page.close()

    # Normal origin-first flow remains unchanged.
    page, frame, errors = start(browser, '[data-line-picker-open]')
    choose(frame, '湯島', 'p1309:003558')
    frame.locator('#pick-origin').click()
    expect(frame.locator('#origin-label')).to_contain_text('湯島')
    expect(frame.locator('#selected-name')).to_have_text('')
    choose(frame, '広尾', 'p1300:003969')
    frame.locator('#pick-destination').click()
    closed(page)
    selection = page.evaluate('mapMessages.at(-1)')
    assert selection['origin']['id'] == 'p1309:003558'
    assert selection['destination']['id'] == 'p1300:003969'
    page.locator('[data-journey-transfer]').click()
    page.locator('[data-auto-route="0"]').click()
    expect(page.locator('[data-auto-route="active"]')).to_contain_text('湯島 → 広尾')
    assert not errors, errors
    print('normal origin-first + transfer CTA passed', flush=True)
    page.close()

    page, frame, errors = start(browser)
    choose(frame, '目黒', 'p1299:004074')
    frame.locator('#line-panel > summary').click()
    frame.locator('#line-chooser').select_option('x9042')
    frame.locator('#pick-destination').click()
    expect(frame.locator('#selection-error')).to_be_visible()
    expect(frame.locator('#selection-error')).to_contain_text('只供地圖查看')
    assert page.evaluate('mapMessages.length') == 0
    page.screenshot(path=str(OUT / 'map-only-rejected.png'))
    print('actual geometry-only 山手線 choice visibly rejected, no substitution', flush=True)
    # Exercise real host trust boundary with a malformed payload from its actual wrapper.
    wrapper = page.frames[1]
    wrapper.evaluate("parent.postMessage({type:'jtr-map-destination',selection:{origin:null,destination:{id:'unknown',name:'目黒',lat:35.632485,lng:139.71566,ids:['unknown']}}},location.origin)")
    expect(page.locator('[data-map-selection-rejected]')).to_be_visible()
    expect(frame.locator('#selection-error')).to_contain_text('重新選擇正確公司／路線')
    expect(page.locator('.station-map-dialog')).to_be_visible()
    page.screenshot(path=str(OUT / 'host-malformed-rejected.png'))
    assert not errors, errors
    print('malformed host payload visibly rejected; picker remains open', flush=True)
    page.close()
    browser.close()
print('map-selection browser regressions passed', flush=True)
