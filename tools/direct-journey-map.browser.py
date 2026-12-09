#!/usr/bin/env python3
"""Real Japan map -> explicit offered JR Chuo -> Tokyo to Mitaka direct map QA.

BASE=http://127.0.0.1:4199/japan-train-reminder-rewrite/ SHOTS=/tmp/direct-map \
  python3 tools/direct-journey-map.browser.py
WIDTHS=390,320; SERVICE=中央線; SERVICE_ID=<optional exact map route ID>.
No demo, fake route injection, app-file edits, commits, or real geolocation.
Stops are compared with the served application catalog and actual chosen UI.
A service stopping pattern is not asserted to be a live train schedule.
"""
import json
import os
import re
from pathlib import Path
from browser_compat import enter_japan_picker, open_picker, transfer_options, apply_route, reveal, start_reminder, reminder_control, confirm_pick
from playwright.sync_api import sync_playwright, expect, TimeoutError as PlaywrightTimeout

BASE = os.getenv('BASE', 'http://127.0.0.1:4199/japan-train-reminder-rewrite/').rstrip('/') + '/'
SHOTS = Path(os.getenv('SHOTS', '/tmp/direct-journey-map-tests'))
WIDTHS = [int(v) for v in os.getenv('WIDTHS', '390,320').split(',')]
SERVICE = os.getenv('SERVICE', '中央線')
SERVICE_ID = os.getenv('SERVICE_ID', 'jre-chuo-rapid-weekday-tokyo-mitaka')
MOCK = """(() => {
 let serial=0; const watches=new Map(); window.directGPS=[];
 Object.defineProperty(navigator,'geolocation',{value:{
 getCurrentPosition:(_,error)=>{directGPS.push(['get']);error?.({code:1})},
 watchPosition:callback=>{const id=++serial;watches.set(id,callback);directGPS.push(['watch',id]);return id},
 clearWatch:id=>{watches.delete(id);directGPS.push(['clear',id])}}});
 window.directWatchCount=()=>watches.size;
})();"""


def snapshot(page):
    return page.evaluate("""() => ({
      endpoints:[...document.querySelectorAll('.journey-station-name')].map(e=>e.textContent),
      inputs:[...document.querySelectorAll('input:not([type=file])')].map(e=>[e.getAttribute('data-destination-input'),e.value,e.checked]),
      chosen:[...document.querySelectorAll('.journey-choices button.active')].map(e=>e.textContent),
      line:[...document.querySelectorAll('.journey-line')].map(e=>e.textContent),
      stopNames:[...document.querySelectorAll('[data-journey-stops] button')].map(e=>e.textContent),
      ride:document.querySelector('[data-ride]')?.dataset.ride,
      next:document.querySelector('[data-next]')?.textContent,
      remaining:document.querySelector('[data-remaining]')?.textContent,
      alert:[...document.querySelectorAll('[data-alert]')].map(e=>e.textContent),
      gps:window.directGPS, watches:window.directWatchCount(),
      reminder:window.JTRHistory?.reminderActive
    })""")


def route_option(frame, selector, endpoint):
    options = frame.locator(selector + ' option').evaluate_all('(es)=>es.map(e=>({id:e.value,text:e.textContent}))')
    journey = frame.locator('body').evaluate("e=>e.classList.contains('journey-picker')")
    matches = [v for v in options if (v['id'].startswith(SERVICE_ID + ':stop:') if journey and SERVICE_ID else v['id'] == SERVICE_ID if SERVICE_ID else SERVICE in v['text'] and '東日本旅客鉄道' in v['text'])]
    assert matches, f'{endpoint}: no explicit offered JR {SERVICE}; options={options}'
    # Require an explicit ID if more than one Chuo service is offered: do not
    # silently choose a local / rapid / weekend service by position.
    assert len(matches) == 1, f'{endpoint}: ambiguous service; set SERVICE_ID from {matches}'
    if journey:
        button = frame.locator(f'#journey-services button[data-service-id="{matches[0]["id"]}"]')
        expect(button).to_have_count(1)
        button.click()
    else:
        frame.locator(selector).select_option(matches[0]['id'])
    return matches[0]


def setup(page):
    page.goto(BASE, wait_until='networkidle')
    enter_japan_picker(page)
    frame = page.frame_locator('iframe[title="直接點車站的日本地圖"]').frame_locator('iframe')
    expect(frame.locator('#station-search')).to_be_enabled(timeout=30000)
    selections = []
    for name, action in [('東京', '#pick-origin'), ('三鷹', '#pick-destination')]:
        frame.locator('#station-search').fill(name)
        frame.get_by_role('button', name='搜尋車站', exact=True).click()
        results = frame.locator('#search-results button').filter(has=frame.locator('span').get_by_text(name, exact=True))
        assert results.count(), f'No exact map search endpoint: {name}'
        candidates = results.filter(has_text=SERVICE)
        (candidates.first if candidates.count() else results.first).click()
        journey_picker = frame.locator('body').evaluate("e=>e.classList.contains('journey-picker')")
        if journey_picker:
            expect(frame.locator('#selected-name')).to_contain_text(name)
            selection = route_option(frame, '#destination-line-chooser', name)
        elif name == '東京':
            frame.locator('#line-panel-summary').click()
            selection = route_option(frame, '#line-chooser', name)
        else:
            # Destination chooser contains routes at this actual picked station.
            selector = '#destination-line-chooser'
            if not frame.locator(selector + ' option').count():
                selector = '#line-chooser'
            selection = route_option(frame, selector, name)
        selections.append(selection)
        if not (journey_picker and name == '東京'):
            frame.locator(action).click()
    expect(page.locator('.station-map-dialog')).to_have_count(0)
    expect(page.locator('.journey-station-name')).to_have_text(['東京', '三鷹'])
    if page.locator('.journey-choices button').count():
        choices = page.locator('.journey-choices button').filter(has_text=SERVICE)
        assert choices.count() == 1, 'Must explicitly select one offered direct service'
        choices.click()
    expect(page.locator('.journey-line')).to_contain_text(SERVICE)
    assert page.locator('[data-auto-route="current"]').count() == 0, 'Not a transfer itinerary'
    return selections


def visible_action(page):
    # During a ride the primary shortcut opens the already-selected full map;
    # this must not be the combined 'start' button (that would alter the case).
    running = page.locator('[data-jtr-map-quick="open"]:visible')
    if running.count():
        expect(running).to_have_count(1)
        expect(running).to_be_enabled()
        return running
    action = page.locator('[data-open-journey-map]:visible')
    if not action.count():
        action = page.get_by_role('button', name='全程地圖', exact=True).filter(visible=True)
    assert action.count(), 'Chosen ordinary direct trip has no standalone 全程地圖 action'
    expect(action.first).to_be_visible()
    expect(action.first).to_have_text(re.compile('全程地圖|預覽地圖'))
    return action.first


def catalog_segment(page, journey):
    response = page.request.get(BASE + 'data/lines.json')
    assert response.ok, f'Unable to load served route catalog: {response.status}'
    lines = {line['id']: line for line in response.json()}
    leg = journey['legs'][0]
    assert leg['pathId'] in lines, f'Unknown served line: {leg["pathId"]}'
    line = lines[leg['pathId']]
    names = [s['name'] for s in line['stations']]
    assert names.count('東京') == names.count('三鷹') == 1, names
    a, b = names.index('東京'), names.index('三鷹')
    indices = list(range(a, b + (1 if b > a else -1), 1 if b > a else -1))
    segment = [line['stations'][i] for i in indices]
    assert [s['name'] for s in leg['stops']] == [s['name'] for s in segment], 'Map leg must be exactly the ridden catalog portion, not whole line'
    for actual, source in zip(leg['stops'], segment):
        assert (actual['lat'], actual['lng']) == (source['lat'], source['lng']), (actual, source)
    return segment


def inspect_map(page, expected_names, phase, width):
    panel = page.locator('[data-station-preview][open]')
    expect(panel).to_be_visible()
    expect(panel).to_have_attribute('data-journey-drawn', 'yes', timeout=30000)
    journey = page.evaluate('window.JTRStationPreview.station.journey')
    assert journey and len(journey['legs']) == 1, journey
    assert SERVICE in journey['legs'][0]['line'], journey['legs']
    assert [s['name'] for s in journey['stops']] == expected_names
    assert expected_names[0] == '東京' and expected_names[-1] == '三鷹'
    assert not any(s.get('role') == 'transfer' for s in journey['stops'])
    segment = catalog_segment(page, journey)
    markers = panel.locator('.journey-map-stop').evaluate_all('(es)=>es.map(e=>({name:e.dataset.name,index:+e.dataset.index,role:e.dataset.role,leg:e.dataset.leg,fill:e.getAttribute("fill")})).sort((a,b)=>a.index-b.index)')
    assert [m['name'] for m in markers] == expected_names, markers
    assert [m['index'] for m in markers] == list(range(len(expected_names)))
    assert all(m['leg'] == '0' for m in markers)
    assert markers[0]['role'] == 'origin' and markers[-1]['role'] == 'destination'
    assert markers[0]['fill'] != markers[1]['fill'] and markers[-1]['fill'] != markers[1]['fill'], 'Endpoint rings must differ from intermediate rings'
    tracks = panel.locator('.journey-map-track').evaluate_all('(es)=>es.map(e=>({leg:e.dataset.leg,kind:e.dataset.kind,dash:e.getAttribute("stroke-dasharray")}))')
    assert tracks and all(t['leg'] == '0' and t['kind'] in ('track', 'guide') for t in tracks), tracks
    assert all(t['dash'] for t in tracks if t['kind'] == 'guide'), 'Unverified connecting guides must be dashed'
    expect(panel.locator('.journey-map-legend')).to_contain_text(SERVICE)
    expect(panel.locator('.journey-map-legend')).to_contain_text('東京 → 三鷹')
    expect(panel.locator('.journey-legend-leg')).to_have_count(1)
    count = panel.locator('.journey-map-count').inner_text()
    assert str(len(expected_names)) in count and '直達' in count, count
    # Distinguish total incl endpoints from intermediate stations; also accept
    # future explicit selected-stop / through-station wording.
    assert ('中途' in count or '停站' in count), f'Ambiguous total/intermediate count: {count}'
    if '中途' in count:
        assert re.search(r'中途\s*' + str(len(expected_names)-2) + r'\s*站', count), count
    if len(expected_names) != len(segment):
        assert '自訂站序' in count and '只圈出你揀嘅站' in count, count
        assert re.search(r'原有\s*' + str(len(segment)) + r'\s*個站', count), count
    if any(t['kind'] == 'guide' for t in tracks):
        expect(panel.locator('.station-preview-status')).to_contain_text('示意')
    expect(panel.locator('[data-journey-map-fit]')).to_be_visible()
    expect(panel.locator('[data-station-preview-back]')).to_be_visible()
    # Canvas tiles are locally rendered vector geography. A neutral grid alone
    # has only a few colors; require actual decoded streets/land/water before
    # taking the useful overview screenshot, without injecting network fixtures.
    streets = False
    try:
        page.wait_for_function("""() => {
          const map=document.querySelector('[data-station-preview] .leaflet-container');if(!map)return false;
          const bounds=map.getBoundingClientRect();
          const tiles=[...map.querySelectorAll('canvas.leaflet-tile')].filter(c=>{const b=c.getBoundingClientRect();return b.right>bounds.left&&b.left<bounds.right&&b.bottom>bounds.top&&b.top<bounds.bottom});
          if(!tiles.length||tiles.some(c=>!c.classList.contains('leaflet-tile-loaded')))return false;
          return tiles.every(c=>{
            const pixels=c.getContext('2d').getImageData(0,0,c.width,c.height).data,colors=new Set();
            for(let i=0;i<pixels.length;i+=16){colors.add(`${pixels[i]},${pixels[i+1]},${pixels[i+2]}`);if(colors.size>12)return true}
            return false;
          });
        }""", timeout=30000 if phase == 'early' else 5000)
        streets = True
    except PlaywrightTimeout:
        print(f'{width}px {phase}: geographic detail not ready; screenshot is diagnostic, not release proof', flush=True)
    assert panel.evaluate('(e)=>e.scrollWidth<=e.clientWidth'), 'Mobile dialog horizontal overflow'
    page.screenshot(path=str(SHOTS / f'direct-{width}-{phase}{"" if streets else "-no-streets"}.png'))
    return {'journey': journey, 'markers': markers, 'tracks': tracks, 'count': count,
            'streetsLoaded': streets,
            'status': panel.locator('.station-preview-status').inner_text(),
            'catalogNames': [s['name'] for s in segment]}


def exercise(page, names, phase, width, native_back=False):
    before = snapshot(page)
    action = visible_action(page)
    action.click()  # No station tap is used to open the whole journey.
    evidence = inspect_map(page, names, phase, width)
    assert snapshot(page) == before, 'Opening map mutated trip/reminder/GPS'
    panel = page.locator('[data-station-preview][open]')
    history_length = page.evaluate('history.length')
    target_index = len(names) // 2
    # Actual SVG circle click, no JS dispatch or forced click.
    panel.locator(f'.journey-map-stop[data-index="{target_index}"]').click()
    expect(panel.locator('h2')).to_have_text(names[target_index])
    assert page.evaluate('window.JTRStationPreview.station.journey.index') == target_index
    assert page.evaluate('history.length') == history_length
    assert snapshot(page) == before, 'Circle navigation mutated actual trip'
    panel.locator('[data-station-preview-center]').click()
    expect(panel).to_have_attribute('data-journey-map', 'station')
    panel.locator('[data-journey-map-fit]').click()
    expect(panel).to_have_attribute('data-journey-map', 'overview')
    if native_back:
        page.go_back()
    else:
        panel.locator('[data-station-preview-back]').click()
    expect(page.locator('[data-station-preview]')).to_have_count(0)
    assert snapshot(page) == before, 'Back did not restore actual selected trip and reminder'
    expect(visible_action(page)).to_be_visible()
    return evidence


def run():
    SHOTS.mkdir(parents=True, exist_ok=True)
    results = []
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH', '/usr/bin/chromium'))
        for width in WIDTHS:
            context = browser.new_context(viewport={'width': width, 'height': 844}, is_mobile=True, has_touch=True)
            context.add_init_script(MOCK)
            page = context.new_page()
            page.set_default_timeout(15000)
            errors = []
            network_failures = []
            page.on('pageerror', lambda e: errors.append(str(e)))
            page.on('requestfailed', lambda request: network_failures.append({'url': request.url, 'failure': request.failure}))
            try:
                selections = setup(page)
                names = page.locator('[data-journey-stops] button').all_text_contents()
                assert len(names) > 2, f'Actual selected stopping pattern missing: {names}'
                assert snapshot(page)['gps'] == [], 'Setup touched location unexpectedly'
                early = exercise(page, names, 'early', width, native_back=True)
                # No timetable train was selected: do not claim live schedule proof.
                proof = page.locator('.journey-stops-details .note').text_content()
                assert 'JR 班表' not in proof, f'Unexpected schedule claim for ordinary map picks: {proof}'
                stop_choice = page.locator('.journey-stop-choice')
                reveal(stop_choice.locator('summary')).click()
                stop_choice.get_by_label('各站停車', exact=True).uncheck()
                # Choose a real offered subset, not a synthetic journey. This
                # verifies stop rings/counts are not copied from the full leg.
                selected = [names[0], names[len(names)//2], names[-2], names[-1]]
                selected = list(dict.fromkeys(selected))
                for name in selected[1:-1]:
                    stop_choice.get_by_label(name, exact=True).check()
                chosen_names = page.locator('[data-journey-stops] button').all_text_contents()
                assert chosen_names == selected, (chosen_names, selected)
                selected_map = exercise(page, chosen_names, 'selected-stops', width)
                proof_selected = page.locator('.journey-stops-details .note').text_content()
                assert '你選的停站' in proof_selected, proof_selected
                start = reminder_control(page)
                active = None
                if start.get_attribute('data-start-ready') == 'true' or start.get_attribute('data-jtr-map-quick') == 'start':
                    start_reminder(page)
                    expect(page.locator('[data-ride=on]')).to_be_visible()
                    assert page.evaluate('window.directWatchCount()') > 0, 'Active reminder did not register simulated GPS watch'
                    active = exercise(page, chosen_names, 'active', width)
                else:
                    print(f'{width}px reminder unavailable; tested truthful early standalone action only', flush=True)
                assert not errors, errors
                result = {'width': width, 'base': BASE, 'selections': selections, 'proof': proof,
                          'names': names, 'early': early, 'selected': selected_map,
                          'proofSelected': proof_selected, 'active': active, 'errors': errors,
                          'networkFailures': network_failures}
                results.append(result)
                (SHOTS / 'evidence.json').write_text(json.dumps(results, ensure_ascii=False, indent=2) + '\n')
                print(f'{width}px PASS explicit {selections}; {len(names)} chosen stops; one clipped catalog segment; actual circle/fit/Back; early and ' + ('active mock-GPS reminder preserved' if active else 'early only'), flush=True)
            except Exception:
                page.screenshot(path=str(SHOTS / f'direct-{width}-failure.png'))
                (SHOTS / f'direct-{width}-failure.txt').write_text(page.locator('body').inner_text() + '\n')
                raise
            finally:
                context.close()
        browser.close()
    print('PASS direct-journey-map.browser.py; application-catalog consistency, not live timetable certification', flush=True)
    return results


if __name__ == '__main__':
    if os.getenv('SERVICE_ID'):
        run()
    else:
        root_shots = SHOTS
        combined = []
        for suffix in ['weekday', 'holiday']:
            SERVICE_ID = f'jre-chuo-rapid-{suffix}-tokyo-mitaka'
            SHOTS = root_shots / suffix
            combined.append(run())
        for weekday, holiday in zip(*combined):
            assert len(weekday['names']) - len(holiday['names']) == 3, (weekday['names'], holiday['names'])
            assert weekday['selections'][0]['text'] != holiday['selections'][0]['text']
        (root_shots / 'both-patterns.json').write_text(json.dumps(combined, ensure_ascii=False, indent=2) + '\n')
        print('PASS weekday vs Saturday/holiday offered labels differ and selected stopping counts differ by 3', flush=True)
        if os.getenv('REQUIRE_STREETS') == '1':
            assert all(result['early']['streetsLoaded'] for group in combined for result in group), 'Core tests passed, but release street-detail screenshot is unavailable'
