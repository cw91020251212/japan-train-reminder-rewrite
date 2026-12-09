#!/usr/bin/env python3
"""Test public UI with synthetic replies. Never sends a photo or text to Gemini.
BASE=<GitHub Pages or local URL> OUT=<evidence directory> python3 tools/ticket-gemini.browser.py
"""
import json
import os
from pathlib import Path
from urllib.parse import urlparse

from playwright.sync_api import expect, sync_playwright

BASE = os.getenv('BASE', 'http://127.0.0.1:4199/japan-train-reminder-rewrite/').rstrip('/') + '/'
OUT = Path(os.getenv('OUT', '/tmp/jtr-gemini/candidate-browser'))
GEMINI = 'https://gemini.google.com/app?hl=zh-HK'
PAYLOAD = '乗車券\n東京 → 横浜'
REVIEW = '[data-ticket-review]'
PASTE = '[data-ticket-gemini-result]'
PANEL = '[data-ticket-gemini]'
MAP = '.station-map-dialog[open]'
GPS = '[data-ride=on], [data-gps=watching]'
READY = '[data-ticket-start=gps][data-start-ready=true]'


def expand(page):
    panel = page.locator(PANEL)
    parent = panel.locator('xpath=ancestor::details[not(@open)]').first
    if parent.count():
        parent.locator(':scope > summary').tap()
    if panel.get_attribute('open') is None:
        panel.locator(':scope > summary').tap()
    expect(page.locator(PASTE)).to_be_visible()
    return panel


def paste(page, text):
    expand(page)
    page.locator(PASTE).fill(text)
    page.locator('[data-ticket-gemini-review]').tap()


def check_layout(page, panel, width):
    for selector in (PANEL + '>summary', '[data-ticket-gemini-open]', PASTE,
                     '[data-ticket-gemini-review]'):
        control = page.locator(selector)
        control.scroll_into_view_if_needed()
        rect = control.bounding_box()
        assert rect['height'] >= 44 and rect['x'] >= 0 and rect['x'] + rect['width'] <= width + 1, (selector, rect, width)
        assert control.evaluate('el => { const r=el.getBoundingClientRect(); return el.contains(document.elementFromPoint(r.x+r.width/2, r.y+r.height/2)); }'), selector
    assert panel.evaluate('el=> el.scrollWidth <= el.clientWidth + 1')


def run(browser, width, height, large, mode, name):
    print('START', name, BASE, flush=True)
    context = browser.new_context(viewport={'width': width, 'height': height}, is_mobile=True,
                                  has_touch=True, service_workers='block')
    context.add_init_script('''window.__gpsCalls=[];
      Object.defineProperty(navigator,'geolocation',{value:{
        watchPosition(){window.__gpsCalls.push('watch');return 1},
        getCurrentPosition(){window.__gpsCalls.push('get')},
        clearWatch(){window.__gpsCalls.push('clear')}
      }});
      window.__copies=[];
      Object.defineProperty(navigator,'clipboard',{value:{writeText(s){__copies.push(s);return __denyCopy?Promise.reject(new Error('denied for test')):Promise.resolve()}}});''')
    context.add_init_script(f'window.__denyCopy={json.dumps(large)};')
    if large:
        origin = urlparse(BASE).netloc
        context.add_init_script(f'if(location.host==={json.dumps(origin)})localStorage.setItem("jtr.reading.large.v1","1");')
    requests, external, errors = [], [], []
    context.on('request', lambda req: requests.append((req.method, req.url, req.post_data, req.headers.get('referer'))))
    def intercept(route):
        external.append((route.request.method, route.request.url))
        route.fulfill(body='Gemini link intercepted for test. No external service contacted.', content_type='text/plain')
    context.route('https://gemini.google.com/**', intercept)
    page = context.new_page()
    page.set_default_timeout(13000)
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.goto(BASE, wait_until='networkidle', timeout=30000)
    page.locator('[data-place=jp]').tap()
    expect(page.locator('[data-map-open]')).to_be_visible()
    expect(page.locator(MAP)).to_have_count(0)
    if large:
        page.wait_for_function("document.documentElement.hasAttribute('data-jtr-large')")
    storage = page.evaluate('Object.keys(localStorage).sort()')
    initial_destination = page.locator('[data-destination-input]').input_value()
    if mode == 'known':
        panel = expand(page)
        check_layout(page, panel, width)
        link = page.locator('[data-ticket-gemini-open]')
        expect(link).to_have_attribute('href', GEMINI)
        expect(link).to_have_attribute('rel', 'noopener noreferrer')
        assert not external
        # Put a distinct marker in the draft so the popup URL and clipboard checks
        # can prove the handoff copies the fixed guide, rather than the user's text.
        page.locator(PASTE).fill('LOCAL ONLY TICKET TEST 3940')
        with page.expect_popup() as opened:
            link.tap()
        popup = opened.value
        popup.wait_for_load_state('domcontentloaded')
        assert popup.url == GEMINI and popup.evaluate('window.opener === null')
        popup.close()
        expect(page.locator(PASTE)).to_have_value('LOCAL ONLY TICKET TEST 3940')
        assert page.evaluate('__copies') == [page.evaluate('JTRTicketView.geminiPrompt')]
        assert external == [('GET', GEMINI)]
        if large:
            expect(page.locator('[data-ticket-gemini-manual] textarea')).to_be_visible()
        paste(page, '```text\n乗車券\n東京 → 新宿\n```')
        review = page.locator(REVIEW)
        expect(review.locator('[data-ticket-source=gemini]')).to_be_visible()
        expect(review.locator('dd')).to_have_text(['東京', '新宿'])
        assert page.locator('[data-destination-input]').input_value() == initial_destination
        expect(page.locator(GPS)).to_have_count(0)
        page.go_back()
        expect(review).to_have_count(0)
        assert page.evaluate('JTRHistory.layers') == ['jp']
        page.go_forward()
        expect(review).to_be_visible()
        review.locator('[data-ticket-accept]').tap()
        expect(review).to_have_count(0)
        expect(page.locator('[data-journey-stations]')).to_contain_text('上車站 東京')
        expect(page.locator('[data-journey-stations]')).to_contain_text('落車站 新宿')
        expect(page.locator('[data-ticket-gemini-map]')).to_be_visible()
        expect(page.locator(READY)).to_have_count(0)
        page.wait_for_function("!JTRHistory.layers.includes('ticket-review')")
        page.go_forward()
        page.wait_for_function("!JTRHistory.layers.includes('ticket-review')")
        expect(review).to_have_count(0)
        assert not page.evaluate('history.state.__jtrNavigation.layers.includes("ticket-review")')
        page.locator('[data-ticket-gemini-route]').tap()
        choices = page.locator('.journey-choices button')
        expect(choices.first).to_be_visible()
        expect(page.locator('.journey-choices .active')).to_have_count(0)
        choices.get_by_text('山手線', exact=False).tap()
        expect(page.locator('.journey-line')).to_contain_text('山手線')
        expect(page.locator('.journey-stop-choice')).to_be_visible()
    elif mode == 'direction':
        paste(page, '乗車券\n東京 横浜')
        review = page.locator(REVIEW)
        expect(review.locator('[data-ticket-accept]')).to_have_count(0)
        expect(review.locator('[data-ticket-direction]')).to_have_text(['東京 → 横浜', '横浜 → 東京'])
        assert page.locator('[data-destination-input]').input_value() == initial_destination
        expect(page.locator(GPS)).to_have_count(0)
        review.get_by_role('button', name='横浜 → 東京', exact=True).tap()
        expect(page.locator('[data-journey-stations]')).to_contain_text('上車站 横浜')
        expect(page.locator('[data-journey-stations]')).to_contain_text('落車站 東京')
        expect(page.locator('[data-ticket-gemini-route]')).to_have_count(0)
        page.locator('[data-ticket-gemini-map]').tap()
        expect(page.locator(MAP)).to_be_visible()
        page.go_back()
        expect(page.locator(MAP)).to_have_count(0)
        expect(page.locator('[data-journey-stations]')).to_contain_text('上車站 横浜')
        expect(page.locator('[data-journey-stations]')).to_contain_text('落車站 東京')
    elif mode == 'invalid':
        for value in ('   ', '<script>window.__ticketExecuted=1</script>\n'+PAYLOAD,
                      '{"departureStation":"東京"}', '駅\n' * 102):
            paste(page, value)
            expect(page.locator('[data-ticket-gemini-error]')).to_be_visible()
            expect(page.locator(REVIEW)).to_have_count(0)
        assert page.evaluate('typeof window.__ticketExecuted') == 'undefined'
        for value in ('領収書\n東京 → 横浜', '乗車券\n未收錄牌坊 → 純虛構站', '入場券\n東京 → 横浜'):
            paste(page, value)
            review = page.locator(REVIEW)
            expect(review.locator('[data-ticket-accept], [data-ticket-direction]')).to_have_count(0)
            expect(review.locator('[data-ticket-source=gemini]')).to_be_visible()
            if value.startswith('入場券'):
                expect(review.locator('h2')).to_have_text('入場券')
                review.locator('[data-ticket-map-fallback]').tap()
                expect(page.locator(MAP)).to_be_visible()
                page.go_back()
                expect(page.locator(MAP)).to_have_count(0)
                expect(review).to_have_count(0)
            else:
                review.get_by_role('button', name='唔用呢張', exact=True).tap()
                page.wait_for_function("!JTRHistory.layers.includes('ticket-review')")
        assert page.locator('[data-destination-input]').input_value() == initial_destination
    else:
        with page.expect_file_chooser() as chooser:
            page.locator('[data-photo-open]').tap()
        if mode == 'retry-failure':
            chooser.value.set_files({'name': 'not-a-ticket.png', 'mimeType': 'image/png', 'buffer': b'Test only; invalid image bytes.'})
            expect(page.locator('.ocr-status')).to_contain_text('改用 Gemini', timeout=20000)
        else:
            chooser.value.set_files(str(Path(__file__).with_name('ticket-ocr-fixtures') / 'normal.png'))
            expect(page.locator(REVIEW)).to_be_visible(timeout=45000)
            expect(page.locator('[data-ticket-source]')).to_have_count(0)
            page.locator('[data-ticket-gemini-retry]').tap()
            expect(page.locator(PASTE)).to_be_visible()
        paste(page, PAYLOAD)
        expect(page.locator('[data-ticket-source=gemini]')).to_be_visible()
        assert page.evaluate('JTRHistory.layers.filter(x=>x==="ticket-review").length') == 1
        page.go_back()
        expect(page.locator(REVIEW)).to_have_count(0)
        expect(page.locator(MAP)).to_have_count(0)
    expect(page.locator(GPS)).to_have_count(0)
    assert page.evaluate('__gpsCalls') == [], page.evaluate('__gpsCalls')
    assert page.evaluate('Object.keys(localStorage).sort()') == storage
    assert page.evaluate('Object.keys(sessionStorage).length') == 0
    assert not errors, errors
    assert all(method in ('GET','HEAD') and body is None for method, _, body, _ in requests)
    assert all('LOCAL ONLY' not in url and not urlparse(url).query.startswith('gemini_ticket=') for _, url, _, _ in requests)
    assert all(ref is None for _, url, _, ref in requests if url == GEMINI)
    if mode != 'known':
        assert not external
    context.close()
    print('PASS', name, 'no GPS, no upload', flush=True)
    return {'name': name, 'width': width, 'height': height, 'large': large, 'mode': mode,
            'passed': True, 'request_count': len(requests), 'external_navigation_intercepted': external}


def main():
    cases = [(320, 700, False, 'known', 'plain-320'), (390, 844, True, 'known', 'large-390'),
             (667, 375, True, 'known', 'large-landscape'), (390, 844, False, 'direction', 'reverse'),
             (320, 700, True, 'invalid', 'invalid-and-map'), (390, 844, False, 'retry-failure', 'broken-image'),
             (390, 844, False, 'retry-review', 'replace-local-review')]
    names = os.getenv('CASES', '').split(',')
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH', '/usr/bin/chromium'), args=['--disable-dev-shm-usage'])
        evidence = [run(browser, *case) for case in cases if not names[0] or case[-1] in names]
        browser.close()
    assert evidence, names
    OUT.mkdir(parents=True, exist_ok=True)
    (OUT/'results.json').write_text(json.dumps({'base': BASE, 'scope': 'Synthetic Gemini replies; no Gemini API or real upload.', 'results': evidence}, ensure_ascii=False, indent=2)+'\n')


if __name__ == '__main__':
    main()
