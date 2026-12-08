"""Local HK panel regression. Run BASE=http://127.0.0.1:4198/hk/ python3 tools/hk-panel-back.browser.py.
Uses fresh browser contexts and deterministic simulated GPS; never publishes or edits journey logic.
"""
import json
import os
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright, expect

BASE = os.getenv('BASE', 'http://127.0.0.1:4198/hk/').rstrip('/') + '/'
if urlsplit(BASE).hostname not in ('localhost', '127.0.0.1', '::1'):
    raise SystemExit('Local-only regression: BASE must point to the local mirror.')


def run(playwright, width):
    browser = playwright.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE', '/usr/bin/chromium'), args=['--no-sandbox'])
    context = browser.new_context(viewport={'width': width, 'height': 844}, has_touch=True, is_mobile=True)
    context.add_init_script("""window.__watchCalls=0;window.__clearCalls=0;
      Object.defineProperty(navigator,'geolocation',{value:{
        watchPosition(callback){window.__watchCalls++;const c=MTR_NETWORK.stationCoords.TWO;
          callback({coords:{latitude:c[0],longitude:c[1],accuracy:10}});return 7},
        clearWatch(){window.__clearCalls++}
      }});""")
    page = context.new_page()
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.set_default_timeout(15000)
    marker = BASE + 'manifest.json'
    page.goto(marker)
    page.goto(BASE, wait_until='networkidle')
    initial_length = page.evaluate('history.length')
    page.evaluate("() => { Object.defineProperty(Notification,'permission',{get:()=> 'denied'}); }")
    page.locator('#settingsBtn').tap()
    page.locator('#screenSaverDelay').select_option('0')
    page.locator('#backSettings').tap()
    expect(page.locator('#settingsPanel')).to_be_hidden()
    page.locator('#start').tap()
    expect(page.locator('#stop')).to_be_enabled()
    page.wait_for_function('journey.active && journey.current && !startBusy')
    page.wait_for_timeout(200)
    snapshot = page.evaluate('JSON.stringify(journey)')

    def retained():
        assert page.evaluate('JSON.stringify(journey)') == snapshot
        assert page.evaluate('watchId') == 7
        assert page.evaluate('window.__watchCalls') == 1
        assert page.evaluate('window.__clearCalls') == 0
        expect(page.locator('#stop')).to_be_enabled()

    for panel, opener, back, cross, backdrop in (
        ('#settingsPanel', '#settingsBtn', '#backSettings', '#closeSettings', '#settingsOverlay'),
        ('#estimateOverlay', '#officialTimeButton', '#backEstimate', '#closeEstimate', '#estimateOverlay'),
    ):
        root_length = page.evaluate('history.length')
        page.locator(opener).tap()
        expect(page.locator(panel)).to_be_visible()
        opened_length = page.evaluate('history.length')
        # Repeated opening does not add entries.
        page.locator(opener).evaluate('(button)=>{button.click();button.click()}')
        assert page.evaluate('history.length') == opened_length
        page.go_back()
        expect(page.locator(panel)).to_be_hidden()
        retained()
        page.go_forward()
        expect(page.locator(panel)).to_be_visible()
        page.locator(back).tap()
        expect(page.locator(panel)).to_be_hidden()
        page.wait_for_function("history.state.hkPanelBack.panels.length === 0")
        retained()
        # Forward must work after the visible Back button too.
        page.go_forward()
        expect(page.locator(panel)).to_be_visible()
        page.locator(cross).tap()
        expect(page.locator(panel)).to_be_hidden()
        page.wait_for_function("history.state.hkPanelBack.panels.length === 0")
        page.locator(opener).tap()
        page.locator(backdrop).tap(position={'x': 2, 'y': 2})
        expect(page.locator(panel)).to_be_hidden()
        page.wait_for_function("history.state.hkPanelBack.panels.length === 0")
        page.locator(opener).tap()
        page.keyboard.press('Escape')
        expect(page.locator(panel)).to_be_hidden()
        page.wait_for_function("history.state.hkPanelBack.panels.length === 0")
        # Synchronous repeated visible-Back activation must not leave the HK document.
        page.locator(opener).tap()
        page.locator(back).evaluate('(button)=>{button.click();button.click();button.click()}')
        expect(page.locator(panel)).to_be_hidden()
        page.wait_for_function("history.state.hkPanelBack.panels.length === 0")
        expect(page).to_have_url(BASE)
        retained()
        # An immediate reopen is queued until the pending traversal completes.
        page.locator(opener).tap()
        page.evaluate(f"document.querySelector('{back}').click();document.querySelector('{opener}').click()")
        expect(page.locator(panel)).to_be_visible()
        page.wait_for_function('history.state.hkPanelBack.panels.length === 1')
        page.go_back()
        expect(page.locator(panel)).to_be_hidden()
        retained()

    # An automatic saver sits above settings and Back reveals the settings underneath.
    page.locator('#settingsBtn').tap()
    page.evaluate('settings.screenSaverIdle=40;scheduleScreenSaver()')
    expect(page.locator('#screenSaver')).to_be_visible()
    page.evaluate('settings.screenSaverIdle=0')
    assert page.evaluate('document.body.style.overflow') == 'hidden'
    page.go_back()
    expect(page.locator('#screenSaver')).to_be_hidden()
    expect(page.locator('#settingsPanel')).to_be_visible()
    assert page.evaluate('document.body.style.overflow') == ''
    retained()
    page.go_forward()
    expect(page.locator('#screenSaver')).to_be_visible()
    page.locator('.screen-saver-hint').tap()
    expect(page.locator('#screenSaver')).to_be_hidden()
    page.wait_for_function("history.state.hkPanelBack.panels.join() === 'settings'")
    retained()
    page.go_forward()
    page.keyboard.press('Escape')
    expect(page.locator('#screenSaver')).to_be_hidden()
    expect(page.locator('#settingsPanel')).to_be_visible()
    page.wait_for_function("history.state.hkPanelBack.panels.join() === 'settings'")
    retained()
    page.go_back()
    expect(page.locator('#settingsPanel')).to_be_hidden()

    # Reload on a panel entry restores it and leaves a real base entry behind it.
    page.locator('#officialTimeButton').tap()
    page.reload(wait_until='networkidle')
    expect(page.locator('#estimateOverlay')).to_be_visible()
    expect(page.locator('#stop')).to_be_enabled()
    page.go_back()
    expect(page.locator('#estimateOverlay')).to_be_hidden()
    # No popstate handler pushes a sentinel or traps ordinary page exit.
    page.go_back()
    expect(page).to_have_url(marker)
    page.go_forward()
    expect(page).to_have_url(BASE)
    expect(page.locator('#estimateOverlay')).to_be_hidden()
    expect(page.locator('#settingsPanel')).to_be_hidden()
    page.go_back()
    expect(page).to_have_url(marker)
    page.go_forward()
    page.evaluate('navigator.serviceWorker.ready')
    page.wait_for_function('navigator.serviceWorker.controller !== null')
    assert page.evaluate("async () => { const keys=await caches.keys(); const key=keys.find(k=>k.startsWith('mtr-hk:')&&k.endsWith(':v16')); return !!(await (await caches.open(key)).match(new URL('./panel-back.js',location.href).href)); }")
    context.set_offline(True)
    response = page.goto(BASE + 'offline-panel-back-check', wait_until='load')
    assert response.status == 200
    page.locator('#settingsBtn').tap()
    expect(page.locator('#settingsPanel')).to_be_visible()
    page.go_back()
    expect(page.locator('#settingsPanel')).to_be_hidden()
    page.go_forward()
    expect(page.locator('#settingsPanel')).to_be_visible()
    page.locator('#backSettings').tap()
    expect(page.locator('#settingsPanel')).to_be_hidden()
    page.wait_for_function('history.state.hkPanelBack.panels.length === 0')
    context.set_offline(False)
    assert not errors, errors
    print(json.dumps({'width': width, 'settings_and_estimate': 'browser/UI Back, Forward, cross, backdrop, Escape, repeats and immediate reopen pass', 'screen_saver': 'automatic nested saver, browser Back/Forward, visible return and Escape pass', 'journey': 'active journey and GPS watch unchanged across closes', 'reload': 'panel restored', 'root': 'untrapped Back exit and Forward return pass', 'offline': 'cached panel-back.js, panel Back/Forward and visible Back pass', 'page_errors': errors}, ensure_ascii=False), flush=True)
    context.close()
    browser.close()


with sync_playwright() as playwright:
    for width in (320, 390):
        run(playwright, width)
