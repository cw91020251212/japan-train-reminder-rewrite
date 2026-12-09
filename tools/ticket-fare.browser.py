#!/usr/bin/env python3
"""Synthetic fare UI tests; never upload a ticket or contact Google.

BASE=http://127.0.0.1:4199/japan-train-reminder-rewrite/ \
OUT=/tmp/jtr-fare/browser python3 tools/ticket-fare.browser.py
CASES=normal-short,structured-short selects independent cases.
MAP_MODE=message uses catalog-exact messages instead of the real map click case.
Evidence explicitly distinguishes real picker clicks from iframe messages.
"""
import json
import os
import re
import traceback
from pathlib import Path
from urllib.parse import urlparse

from playwright.sync_api import expect, sync_playwright

BASE = os.getenv('BASE', 'http://127.0.0.1:4199/japan-train-reminder-rewrite/').rstrip('/') + '/'
OUT = Path(os.getenv('OUT', '/tmp/jtr-fare/browser'))
ROOT = Path(__file__).resolve().parents[1]
REVIEW = '[data-ticket-review]'
PASTE = '[data-ticket-gemini-result]'
STATUS = '[data-ticket-fare-status]'
OPTIONS = '[data-ticket-fare-options]'
CHOICE = '[data-ticket-fare-choice]'
MAP = '.station-map-dialog[open]'
GPS = '[data-ride=on], [data-gps=watching]'
COMPANY = '大阪市高速電気軌道'
SOURCE = 'https://subway.osakametro.co.jp/guide/fare/fare/price.php'
RAW = 'Osaka Metro\n東三国から100円区間'
STRUCTURED = '\n'.join([
    '=== 車票原文 ===', RAW, '=== 車資查詢 ===',
    '公司|' + COMPANY, '上車站|東三国', '票面|100', '票種|成人',
    '日期|2026-12-10', '來源|' + SOURCE,
    '站|御堂筋線|天王寺方面|天王寺|290|',
])


def expand(page):
    panel = page.locator('[data-ticket-gemini]')
    parents = panel.locator('xpath=ancestor::details[not(@open)]')
    while parents.count():
        parents.last.locator(':scope > summary').tap()
    if panel.get_attribute('open') is None:
        panel.locator(':scope > summary').tap()
    expect(page.locator(PASTE)).to_be_visible()


def paste(page, text):
    expand(page)
    page.locator(PASTE).fill(text)
    page.locator('[data-ticket-gemini-review]').tap()
    review = page.locator(REVIEW)
    expect(review).to_be_visible()
    if text.startswith('領収書'):
        expect(review.locator('h2')).to_have_text('收據')
        expect(review).not_to_contain_text('票面車費')
    else:
        expect(review).to_contain_text('¥100' if '100円' in text else '¥300')
    expect(review.locator('[data-ticket-source=gemini]')).to_be_visible()
    return review


def assert_idle(page):
    expect(page.locator(GPS)).to_have_count(0)
    for frame in page.frames:
        assert frame.evaluate('window.__gpsCalls || []') == [], frame.url


def fare_status(page, state, *prices):
    status = page.locator(STATUS + ':visible').first
    expect(status).to_be_visible()
    expect(status).to_have_attribute('data-ticket-fare-status', state)
    card = status.locator('xpath=ancestor::section[1]')
    for price in prices:
        expect(card).to_contain_text('¥' + str(price))
    assert_idle(page)
    return status.inner_text()


def station(name, path_id='x9008'):
    catalog = json.loads((ROOT / 'data/stations.json').read_text())
    lines = json.loads((ROOT / 'data/lines.json').read_text())
    matches = [s for s in catalog if s['name'] == name and s['pathId'] == path_id]
    assert len(matches) == 1, (name, path_id, matches)
    record = matches[0]
    line = next(line for line in lines if line['id'] == path_id)
    point = line['stations'][record['lineIndex']]
    assert point['name'] == name
    return {key: record[key] for key in ('id', 'name', 'company', 'line')} | {
        'lat': point['lat'], 'lng': point['lng'], 'ids': [record['id']],
    }


def open_fare_map(page):
    review = page.locator(REVIEW)
    fallback = review.locator('[data-ticket-map-fallback]')
    legacy = False
    if fallback.count():
        fallback.tap()
    else:
        # Historically fare-only confirmation opened the picker. It must still
        # preserve the ticket amount; it is never permission to start GPS.
        review.locator('[data-ticket-accept]').tap()
        legacy = True
    expect(page.locator(MAP)).to_be_visible()
    assert_idle(page)
    return legacy


def wrapper(page):
    # FrameLocator has no evaluate; obtain the actual direct child Frame.
    element = page.locator(MAP + ' iframe').element_handle()
    actual = element.content_frame()
    assert actual is not None
    actual.wait_for_load_state('domcontentloaded')
    return actual


def select_message(page, destination, origin=None):
    """Send from the real direct iframe, with real IDs and exact coordinates."""
    selection = {'origin': origin or station('東三国'), 'destination': destination}
    direct = wrapper(page)
    direct.evaluate("selection => parent.postMessage({type:'jtr-map-destination',selection}, location.origin)", selection)
    expect(page.locator(MAP)).to_have_count(0)
    expect(page.locator('[data-map-selection-rejected]')).to_have_count(0)
    assert_idle(page)
    return {'mode': 'catalog-exact-direct-iframe-message', 'selection': selection}


def select_real(page):
    """One genuine UI path: search, select exact station/line, confirm."""
    rail = page.frame_locator(MAP + ' iframe').frame_locator('#rail-map-frame')
    expect(rail.locator('#station-search')).to_be_enabled(timeout=45000)
    groups = json.loads((ROOT / 'data/lite-stations.json').read_text())['points']

    def choose(name, action):
        exact = station(name)
        point = next(group[0] for group in groups if exact['id'] in group[5])
        rail.locator('#station-search').fill(name)
        rail.get_by_role('button', name='搜尋車站', exact=True).tap()
        button = rail.locator('#search-results button[data-point-id="' + point + '"]').first
        expect(button).to_be_visible(timeout=20000)
        button.tap()
        expect(rail.locator('#selected-name')).to_contain_text(name)
        service = rail.locator('#journey-services button[data-service-id="' + exact['id'] + '"]')
        if service.is_visible():
            service.tap()
            if action == '#pick-origin':
                return  # Exact origin service selection advances to destination.
        rail.locator(action).tap()

    # The host may prefill the printed origin; selecting it again verifies the
    # ordinary origin-first confirmation path rather than relying on prefill.
    choose('東三国', '#pick-origin')
    choose('天王寺', '#pick-destination')
    expect(page.locator(MAP)).to_have_count(0)
    assert_idle(page)
    return {'mode': 'real-map-search-and-confirm', 'origin': station('東三国'),
            'destination': station('天王寺')}


def expand_options(page):
    options = page.locator(OPTIONS).first
    expect(options).to_be_visible()
    if options.evaluate("e=>e.tagName==='DETAILS'") and options.get_attribute('open') is None:
        options.locator(':scope > summary').tap()
    for details in options.locator('details').all():
        if details.get_attribute('open') is None:
            details.locator(':scope > summary').tap()
    return options


def run(browser, name, width, large=False):
    print('START', name, BASE, flush=True)
    context = browser.new_context(viewport={'width': width, 'height': 844},
                                  is_mobile=True, has_touch=True, service_workers='block')
    context.add_init_script("""window.__gpsCalls=[];
      Object.defineProperty(navigator,'geolocation',{value:{
        watchPosition(){window.__gpsCalls.push('watch');return 1},
        getCurrentPosition(){window.__gpsCalls.push('get')},
        clearWatch(){window.__gpsCalls.push('clear')}
      }});""")
    if large:
        context.add_init_script('if(location.host===' + json.dumps(urlparse(BASE).netloc) +
                                ')localStorage.setItem("jtr.reading.large.v1","1");')
    requests, google, errors = [], [], []
    context.on('request', lambda req: requests.append({'method': req.method, 'url': req.url,
                                                     'has_body': req.post_data is not None}))

    def block_google(route):
        google.append(route.request.url)
        route.fulfill(status=451, body='Google blocked: synthetic local-only fare test.')

    context.route(re.compile(r'https?://([^/]*\.)?(google\.com|googleapis\.com|googleusercontent\.com)/'), block_google)
    page = context.new_page()
    page.set_default_timeout(15000)
    page.on('pageerror', lambda error: errors.append(str(error)))
    result = {'name': name, 'width': width, 'large': large, 'passed': False}
    try:
        page.goto(BASE, wait_until='networkidle', timeout=30000)
        page.locator('[data-place=jp]').tap()
        if large:
            page.wait_for_function("document.documentElement.hasAttribute('data-jtr-large')")
        storage = page.evaluate('Object.keys(localStorage).sort()')
        initial_destination = page.locator('[data-destination-input]').input_value()
        structured = name.startswith('structured')
        text = STRUCTURED if structured else RAW
        if name in ('normal-within', 'structured-choice'):
            text = text.replace('100円', '300円').replace('票面|100', '票面|300')
        if name == 'normal-reference':
            text = '領収書\n' + RAW
        if name == 'structured-conflict':
            text = text.replace('|天王寺|290|', '|天王寺|190|')
        if name == 'structured-estimate':
            text = text.replace('|天王寺|290|', '|西中島南方|190|')
        destination_name = '西中島南方' if name in ('normal-unknown', 'structured-estimate') else '天王寺'
        amount = 300 if name in ('normal-within', 'structured-choice') else 100
        raw_text = text.split('=== 車資查詢 ===')[0].replace('=== 車票原文 ===\n', '').strip()
        review = paste(page, text)
        assert page.locator('[data-destination-input]').input_value() == initial_destination
        assert_idle(page)
        if name != 'normal-reference':
            expect(review.locator('dd').filter(has_text='東三国')).to_have_count(1)
        assert not review.locator('dd').filter(has_text='天王寺').count(), 'Lookup station leaked into OCR endpoints'
        raw = review.locator('[data-ticket-ocr]')
        if raw.count():
            assert raw.locator('pre').text_content() == raw_text
        if structured:
            # Review confirmation retains printed origin/amount, never chooses
            # a researched destination. Options live on the retained fare card.
            review.locator('[data-ticket-accept]').tap()
            fare_status(page, 'waiting', amount)
            options = expand_options(page)
            expect(options).to_contain_text(destination_name)
            price = options.locator('li').filter(has_text=destination_name).first
            expect(price).to_contain_text('¥190' if name == 'structured-estimate' else '¥290')
            expect(options).to_contain_text('天王寺方面')
            expect(options).to_contain_text('Gemini 建議')
            expect(options).to_contain_text('選站前睇來源')
            link = page.locator('a[href="' + SOURCE + '"]').first
            expect(link).to_be_visible()
            expect(page.locator('[data-journey-stations]')).to_contain_text('落車站 未選')
            if page.locator('[data-destination-input]').count():
                assert page.locator('[data-destination-input]').input_value() == initial_destination
            if name == 'structured-short':
                choice = options.locator(CHOICE).filter(has_text='天王寺').first
                expect(choice).to_be_enabled()
                expect(choice).to_contain_text('差 ¥190')
                choice.tap()
                result['selection'] = {'mode': 'explicit-gemini-over-budget-choice', 'destination': station('天王寺')}
                result['status'] = fare_status(page, 'short', 100, 290, 190)
            elif name == 'structured-choice':
                choice = options.locator(CHOICE).filter(has_text='天王寺').first
                expect(choice).to_be_visible()
                expect(choice).to_be_enabled()
                choice.tap()
                result['selection'] = {'mode': 'explicit-local-fare-choice', 'destination': station('天王寺')}
                result['status'] = fare_status(page, 'within', 300, 290)
            else:
                page.locator('[data-ticket-fare-map]').tap()
                expect(page.locator(MAP)).to_be_visible()
                result['selection'] = select_message(page, station(destination_name))
                if name == 'structured-estimate':
                    result['status'] = fare_status(page, 'estimate-short', 100, 190, 90)
                    expect(page.locator(STATUS)).to_contain_text('Gemini 查價')
                    expect(page.locator(STATUS)).to_contain_text('核對')
                else:
                    result['status'] = fare_status(page, 'short', 100, 290, 190)
        else:
            result['legacy_accept'] = open_fare_map(page)
            if name == 'normal-short' and os.getenv('MAP_MODE', 'click') == 'click':
                result['selection'] = select_real(page)
            elif name == 'normal-unknown':
                # No official pair in the small Osaka table: never estimate by
                # coordinates or number of stops, even on the same company.
                result['selection'] = select_message(page, station('西中島南方'))
            else:
                result['selection'] = select_message(page, station('天王寺'))
            if name == 'normal-unknown':
                result['status'] = fare_status(page, 'unknown', 100)
            elif name == 'normal-within':
                result['status'] = fare_status(page, 'within', 300, 290)
            elif name == 'normal-reference':
                expect(page.locator(STATUS)).to_have_count(0)
                result['status'] = 'receipt excluded'
            else:
                result['status'] = fare_status(page, 'short', 100, 290, 190)
        expect(page.locator('[data-journey-stations]')).to_contain_text('東三国')
        expect(page.locator('[data-journey-stations]')).to_contain_text(destination_name)
        if name != 'normal-reference':
            status = page.locator(STATUS + ':visible').first
            status.scroll_into_view_if_needed()
            rect = status.bounding_box()
            assert rect and rect['x'] >= -1 and rect['x'] + rect['width'] <= width + 1, rect
            assert status.evaluate('e=>e.scrollWidth<=e.clientWidth+1'), 'Fare status overflows'
        assert_idle(page)
        assert page.evaluate('Object.keys(localStorage).sort()') == storage
        assert page.evaluate('Object.keys(sessionStorage).length') == 0
        assert not errors, errors
        assert not google, google
        assert all(r['method'] in ('GET', 'HEAD') and not r['has_body'] for r in requests), requests
        assert not any('gemini_ticket=' in r['url'] for r in requests)
        page.screenshot(path=str(OUT / (name + '.png')), full_page=True)
        result['passed'] = True
        print('PASS', name, 'visible fare; no GPS; no Google/upload', flush=True)
    except Exception:
        result['error'] = traceback.format_exc()
        result['visible_text'] = page.locator('body').inner_text()[:14000]
        page.screenshot(path=str(OUT / (name + '-failure.png')), full_page=True)
        print('FAIL', name, result['error'], flush=True)
    finally:
        result.update(request_count=len(requests), google_requests=google, page_errors=errors)
        context.close()
    return result


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    cases = [('normal-short', 390, False), ('normal-within', 320, True),
             ('normal-unknown', 390, False), ('structured-short', 320, False),
             ('structured-map-short', 390, True), ('structured-choice', 390, False),
             ('structured-conflict', 390, False), ('structured-estimate', 320, True),
             ('normal-reference', 390, False)]
    names = set(filter(None, os.getenv('CASES', '').split(',')))
    selected = [case for case in cases if not names or case[0] in names]
    assert selected and (not names or names <= {c[0] for c in cases}), names
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH', '/usr/bin/chromium'),
                                    args=['--disable-dev-shm-usage'])
        results = [run(browser, *case) for case in selected]
        browser.close()
    (OUT / 'results.json').write_text(json.dumps({
        'base': BASE, 'scope': 'Synthetic paste only; no photo, model calls or Google uploads.',
        'results': results,
    }, ensure_ascii=False, indent=2) + '\n')
    assert all(r['passed'] for r in results), 'Fare regression failure; see ' + str(OUT / 'results.json')


if __name__ == '__main__':
    main()
