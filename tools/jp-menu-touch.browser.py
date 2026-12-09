#!/usr/bin/env python3
"""Real touch regression: a tap at the old region button cannot activate a menu action."""
import os

from playwright.sync_api import expect, sync_playwright

BASE = os.getenv('BASE', 'http://127.0.0.1:4199/japan-train-reminder-rewrite/').rstrip('/') + '/'
ACTIONS = ('[data-map-open]', '[data-line-picker-open]', '[data-ticket-camera]', '[data-photo-open]')
SIZE_KEY = 'jtr.reading.large.v1'


def repeat_region_touch(page):
    japan = page.locator('[data-place=jp]')
    picker = page.locator('.station-map-dialog[open]')
    expect(japan).to_be_visible()
    japan.scroll_into_view_if_needed()
    rect = japan.bounding_box()
    x, y = round(rect['x'] + rect['width'] / 2), round(rect['y'] + rect['height'] - 4)
    page.touchscreen.tap(x, y)
    expect(page.locator(ACTIONS[0])).to_be_visible()
    assert page.evaluate('JTRHistory.layers') == ['jp']

    # Formerly this exact point moved from Japan to the map button in one render.
    page.evaluate('''() => {
        window.menuTouchHits = [];
        const actions = '[data-map-open],[data-line-picker-open],[data-ticket-camera],[data-photo-open]';
        document.addEventListener('click', event => {
            const button = event.target.closest?.(actions);
            if (button) window.menuTouchHits.push(button.textContent);
        }, {capture:true, once:true});
    }''')
    page.touchscreen.tap(x, y)
    hits = page.evaluate('window.menuTouchHits')
    assert not hits, f'Repeated touch at {(x, y)} reached {hits}'
    assert page.evaluate('JTRHistory.layers') == ['jp']
    expect(picker).to_have_count(0)
    # No menu action can replace any lower-edge portion of the old region card.
    for selector in ACTIONS:
        target = page.locator(selector)
        expect(target).to_be_visible()
        box = target.bounding_box()
        assert box['y'] >= rect['y'] + rect['height'], (selector, rect, box)


def run():
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH', '/usr/bin/chromium'))
        for w, h in ((320, 568), (390, 844), (430, 932), (568, 320)):
            for large in (False, True):
                with browser.new_context(viewport={'width': w, 'height': h}, has_touch=True, is_mobile=True) as context:
                    context.add_init_script(f'localStorage.setItem("{SIZE_KEY}", "{int(large)}")')
                    page = context.new_page()
                    errors = []
                    page.on('pageerror', lambda error: errors.append(str(error)))
                    page.goto(BASE, wait_until='load')
                    large_layout = "document.documentElement.hasAttribute('data-jtr-large')"
                    if large:
                        page.wait_for_function(large_layout)
                    repeat_region_touch(page)
                    page.go_back()
                    repeat_region_touch(page)

                    # A deliberate tap goes straight to the map without a timer or extra step.
                    page.locator(ACTIONS[0]).tap()
                    picker = page.locator('.station-map-dialog[open]')
                    expect(picker).to_be_visible()
                    assert page.evaluate('JTRHistory.layers') == ['jp', 'picker']
                    page.go_back()
                    expect(picker).to_have_count(0)
                    assert page.evaluate('JTRHistory.layers') == ['jp']
                    assert not errors, errors
                    print(f'{w}x{h}, large={large}: PASS repeated touch, purposeful map tap, native Back', flush=True)
        browser.close()


if __name__ == '__main__':
    run()
