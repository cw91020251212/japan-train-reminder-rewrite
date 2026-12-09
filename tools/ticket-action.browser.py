#!/usr/bin/env python3
"""Mobile ticket-to-journey checks with synthetic inputs, using the real original planner."""
import os
import re
from pathlib import Path
from urllib.parse import parse_qs, urlparse
from playwright.sync_api import expect, sync_playwright

BASE = os.getenv('BASE', 'http://127.0.0.1:4199/japan-train-reminder-rewrite/').rstrip('/') + '/'
REVIEW = '[data-ticket-review]'
PICKER = '.station-map-dialog[open]'
STATIONS = '[data-journey-stations]'
GPS_START = '[data-jtr-map-quick=start]'
SOURCE = 'https://subway.osakametro.co.jp/guide/fare/fare/price.php'
FARE = ('=== 車票原文 ===\n大阪メトロ\n東三国→100円区間\n発売日 2026-12-10\n=== 車資查詢 ===\n'
        '公司|大阪市高速電気軌道\n上車站|東三国\n票面|100\n票種|成人\n日期|2026-12-10\n來源|'+SOURCE+'\n'
        '站|御堂筋線|天王寺方面|天王寺|290|\n站|御堂筋線|天王寺方面|試驗不存在駅|200|')


def read(page, text):
    panel = page.locator('[data-ticket-gemini]')
    while panel.locator('xpath=ancestor::details[not(@open)]').count():
        panel.locator('xpath=ancestor::details[not(@open)]').last.locator(':scope > summary').tap()
    if not panel.get_attribute('open') == '':
        panel.locator(':scope > summary').tap()
    panel.locator('textarea[data-ticket-gemini-result]').fill(text)
    panel.locator('[type=submit]').tap()
    review = page.locator(REVIEW)
    expect(review).to_be_visible()
    expect(review.locator('dl,pre')).to_have_count(0)
    assert page.evaluate('window.__watches') == 0
    return review


def simulate_fix():
    return '''window.__watches=0;Object.defineProperty(navigator,'geolocation',{value:{
       watchPosition(ok){window.__watches++;window.__fix=ok;return 1;},
       getCurrentPosition(){throw Error('Unexpected setup location request');},clearWatch(){}}});'''


def run(browser, case, width):
    print('START', case, BASE, flush=True)
    context = browser.new_context(viewport={'width':width,'height':844},is_mobile=True,has_touch=True,service_workers='block')
    context.add_init_script(simulate_fix())
    errors, outbound = [], []
    context.on('request',lambda r:outbound.append(r.url) if r.method not in ('GET','HEAD') or 'gemini.google.com' in r.url else None)
    page = context.new_page()
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.on('dialog',lambda d:d.accept())
    page.goto(BASE,wait_until='networkidle')
    page.locator('[data-place=jp]').tap()
    if case == 'exact':
        review = read(page, '=== 車票原文 ===\n東京メトロ\n乗車券\n東京 → 新宿\n路線：丸ノ内線\n3号車\n14A席\n=== 車資查詢 ===')
        button = review.locator('[data-ticket-accept=route]')
        expect(button).to_have_count(1)
        expect(button).to_contain_text('丸ノ内線')
        expect(review).not_to_contain_text('14A')
        expect(page.locator(PICKER)).to_have_count(0)
        box = button.bounding_box()
        assert box['width'] <= width and box['height'] >= 44, box
        button.tap()
        expect(review).to_have_count(0)
        expect(page.locator('[data-ticket-gemini-route], .journey-choices button')).to_have_count(0)
        expect(page.locator('.journey-line')).to_contain_text('丸ノ内線')
        expect(page.locator(STATIONS)).to_contain_text('新宿')
        expect(page.locator(GPS_START)).to_be_visible()
        assert page.evaluate('window.__watches') == 0
        page.locator(GPS_START).tap()
        page.wait_for_function('window.__watches === 1')
        expect(page.locator('[data-ride=on]')).to_be_visible()
    elif case == 'ambiguity':
        review = read(page, '乗車券\n東京 新宿')
        expect(review.locator('[data-ticket-direction="0"]').first).to_contain_text('東京 → 新宿')
        expect(review.locator('[data-ticket-direction="1"]').first).to_contain_text('新宿 → 東京')
        expect(review.locator('[data-ticket-direction="0"]').filter(has_text='山手線').first).to_be_visible()
        expect(review.locator('[data-ticket-direction="0"]').filter(has_text='丸ノ内線').first).to_be_visible()
        expect(page.locator(GPS_START)).to_have_count(0)
        page.go_back()
        expect(review).to_have_count(0)
        page.go_forward()
        expect(review).to_be_visible()
        review.locator('[data-ticket-direction="1"]').filter(has_text='丸ノ内線').first.tap()
        expect(page.locator(STATIONS)).to_contain_text(re.compile('新宿.*東京'))
        expect(page.locator('[data-ticket-gemini-route]')).to_have_count(0)
    elif case == 'train-no-route':
        review = read(page, 'JR東海\n乗車券・新幹線特急券\n東京→新大阪\nのぞみ123号\n14A席')
        expect(review).to_contain_text('未能核對呢班車嘅停站')
        expect(review.locator('[data-ticket-accept=route]')).to_have_count(0)
        expect(page.locator('.journey-stop-choice')).to_have_count(0)
        expect(page.locator(GPS_START)).to_have_count(0)
    elif case == 'unsupported':
        for raw in ('乗車券・新幹線特急券\n東京→新大阪\nひかり503号', '領収書\n東京→新宿',
                    '乗車券\n東京→新宿\n取消', '大阪メトロ\n乗車券\n東京 新宿\n路線：御堂筋線'):
            review = read(page, raw)
            expect(review.locator('[data-ticket-accept], [data-ticket-direction]')).to_have_count(0)
            expect(review.locator('h2')).not_to_have_text('揀今程方向')
            expect(review.locator('[data-ticket-map-fallback]')).to_be_visible()
            expect(page.locator(GPS_START)).to_have_count(0)
            review.get_by_role('button',name='取消',exact=True).tap()
            page.wait_for_function("!JTRHistory.layers.includes('ticket-review')")
    elif case == 'fare':
        review = read(page, FARE)
        choice = review.locator('[data-ticket-fare-choice="gemini"]').filter(has_text='天王寺')
        expect(choice).to_contain_text('差 ¥190')
        expect(review).not_to_contain_text('試驗不存在')
        expect(page.locator(STATIONS)).to_have_count(0)
        choice.tap()
        expect(review).to_have_count(0)
        expect(page.locator(STATIONS)).to_contain_text('天王寺')
        expect(page.locator('[data-ticket-fare-status=short]')).to_contain_text('差 ¥190')
        expect(page.locator(PICKER)).to_have_count(0)
    elif case == 'partial':
        review = read(page, '東京メトロ\n乗車券\n乗車駅：東京\n路線：丸ノ内線')
        use = review.locator('[data-ticket-accept=endpoints]')
        expect(use).to_contain_text('揀落車站')
        use.tap()
        expect(page.locator(PICKER)).to_be_visible()
        url = page.locator(PICKER+' iframe').get_attribute('src')
        params = parse_qs(urlparse(url).query)
        assert params.get('origin') == ['東京'] or '東京' in str(params), params
        assert 'p1302:003758' in str(params), params
        page.go_back()
        expect(page.locator(PICKER)).to_have_count(0)
        expect(page.locator(STATIONS)).to_contain_text('東京')
    elif case == 'local-image':
        page.locator('[data-ticket-camera-input]').set_input_files(str(Path(__file__).with_name('ticket-ocr-fixtures')/'amount-only.png'))
        review = page.locator(REVIEW)
        expect(review).to_be_visible(timeout=60000)
        expect(review).to_contain_text('¥230')
        review.locator('[data-ticket-map-fallback]').tap()
        expect(page.locator(PICKER)).to_be_visible()
        expect(page.locator('[data-ticket-fare-status=waiting]')).to_be_visible()
        expect(page.locator('.jtr-fare-title').first).to_contain_text('¥230')
    assert page.evaluate('window.__watches') == (1 if case == 'exact' else 0)
    assert not errors, errors
    assert not outbound, outbound
    context.close()
    print('PASS', case, flush=True)


if __name__ == '__main__':
    cases = [('exact',320),('ambiguity',390),('train-no-route',390),('unsupported',320),('fare',390),('partial',390),('local-image',390)]
    names = set(filter(None,os.getenv('CASES','').split(',')))
    assert names <= {case for case,_ in cases}
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/usr/bin/chromium'),args=['--disable-dev-shm-usage'])
        for case,width in cases:
            if not names or case in names:
                run(browser,case,width)
        browser.close()
