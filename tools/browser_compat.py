"""Real-input compatibility for maintained browser regressions; no app-state edits."""
from playwright.sync_api import expect


def reveal(control):
    """Open native details ancestors through their actual summary controls."""
    for _ in range(8):
        if control.is_visible():
            return control
        details = control.locator('xpath=ancestor::details[not(@open)]').first
        if not details.count():
            break
        # Outer details must be opened before a nested summary can receive input.
        outer = control.locator('xpath=ancestor::details[not(@open)]').first
        outer.locator(':scope > summary').click()
    expect(control).to_be_visible()
    return control


def enter_japan_picker(page):
    page.locator('[data-place=jp]').click()
    picker = page.locator('.station-map-dialog[open]')
    # New entry opens via a React intent/effect; do not race it with a second tap.
    if page.locator('link[href*="simple-journey.css"]').count():
        expect(picker).to_be_visible(timeout=30000)
    else:
        open_picker(page)
    expect(picker).to_be_visible(timeout=30000)


def open_picker(page):
    picker = page.locator('.station-map-dialog[open]')
    if picker.is_visible():
        return
    reveal(page.locator('[data-map-open]')).click()
    expect(picker).to_be_visible(timeout=30000)


def transfer_options(page):
    """Await auto-computed proposals, or use the retained legacy transfer action."""
    options = page.locator('[data-auto-route=options]')
    if not page.locator('link[href*="simple-journey.css"]').count():
        reveal(page.locator('[data-journey-transfer]')).click()
    expect(options).to_be_visible(timeout=30000)
    return options


def apply_route(page, route='0'):
    """Reach an idle applied diagram via legacy apply or explicit start/Stop.

    New eligible proposals intentionally have no apply-only action. Compatibility
    therefore uses the genuine combined action and Stop, recording GPS lifecycle
    in the caller's API spy rather than pretending setup never started a watch.
    """
    button = page.locator(f'button[data-auto-route="{route}"]')
    combined = button.get_attribute('data-simple-route-start') is not None
    if combined:
        assert page.evaluate("!navigator.geolocation.watchPosition.toString().includes('[native code]')"), 'Combined setup requires an explicitly mocked geolocation API'
    reveal(button).click()
    if combined:
        expect(page.locator('[data-ride=on]')).to_be_visible()
        preview = page.locator('[data-station-preview][open]')
        expect(preview).to_be_visible(timeout=30000)
        preview.locator('[data-station-preview-back]').click()
        expect(page.locator('[data-station-preview]')).to_have_count(0)
        page.get_by_role('button', name='停止提醒', exact=True).click()
        expect(page.locator('[data-ride=on]')).to_have_count(0)
    expect(page.locator('[data-auto-route=current]')).to_be_visible(timeout=30000)


def reminder_control(page, selector='[data-ticket-start=gps]'):
    control = page.locator(selector)
    if not control.count():
        control = page.locator('[data-jtr-map-quick=start]')
    expect(control).to_have_count(1)
    return reveal(control)


def start_reminder(page, selector='[data-ticket-start=gps]'):
    control = reminder_control(page, selector)
    combined = control.get_attribute('data-jtr-map-quick') == 'start'
    control.click()
    expect(page.locator('[data-ride=on]')).to_be_visible()
    if combined:
        preview = page.locator('[data-station-preview][open]')
        expect(preview).to_be_visible(timeout=30000)
        preview.locator('[data-station-preview-back]').click()
        expect(page.locator('[data-station-preview]')).to_have_count(0)


def confirm_pick(frame, name, action, station_id=None):
    """Confirm an offered identity, or observe an already advanced map-origin tap."""
    body = frame.locator('body')
    if not body.evaluate("e=>e.classList.contains('journey-picker')"):
        expect(frame.locator('#selected-name')).to_have_text(name)
        frame.locator(action).click()
        return
    if action == '#pick-origin' and body.get_attribute('data-pick-stage') == 'destination':
        expect(frame.locator('#origin-label')).to_contain_text(name)
        return
    expect(frame.locator('#selected-name')).to_contain_text(name)
    choices = frame.locator('#journey-services button[data-service-id]:visible')
    if choices.count():
        offered = choices.evaluate_all('es=>es.map(e=>({id:e.dataset.serviceId,text:e.textContent}))')
        assert station_id is not None, f'{name}: ambiguous identity; specify station_id: {offered}'
        button = frame.locator(f'#journey-services button[data-service-id="{station_id}"]')
        expect(button).to_have_count(1)
        button.click()
        if action == '#pick-origin':
            expect(body).to_have_attribute('data-pick-stage', 'destination')
            expect(frame.locator('#origin-label')).to_contain_text(name)
            return
    chooser = frame.locator('#destination-line-chooser')
    if chooser.is_visible():
        offered = chooser.locator('option').evaluate_all('es=>es.filter(e=>e.value).map(e=>({id:e.value,text:e.textContent}))')
        if station_id is None:
            assert len(offered) == 1, f'{name}: ambiguous exact identity; specify station_id: {offered}'
            station_id = offered[0]['id']
        assert any(row['id'] == station_id for row in offered), f'{name}: exact offered identity {station_id} missing: {offered}'
        chooser.select_option(station_id)
    expect(frame.locator(action)).to_be_enabled()
    frame.locator(action).click()
    if action == '#pick-origin':
        expect(body).to_have_attribute('data-pick-stage', 'destination')
        expect(frame.locator('#origin-label')).to_contain_text(name)
