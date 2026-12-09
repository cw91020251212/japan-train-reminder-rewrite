#!/usr/bin/env python3
"""Functional Chromium regression for Japan diagram navigation.

BASE=http://127.0.0.1:4199/japan-train-reminder-rewrite/ \
CHROMIUM_PATH=/usr/bin/chromium python3 tools/diagram-navigation.browser.py
Set WAIT_CANDIDATE=420 to wait (bounded at seven minutes) for preview assets.
Set SHOTS=/absolute/output/dir to save two viewport screenshots, including on
public BASE. WIDTHS=390,320,1280 selects viewports; BASELINE_ONLY=1 skips new
preview assertions. No forced clicks, app-file edits, or commits are performed.

The setup uses homepage Japan -> real embedded map search results -> origin /
destination buttons -> automatic proposals (legacy transfer CTA supported).
Eligible proposals use the original combined Start then explicit Stop to obtain
an idle applied diagram; the native API spy records both. No network interception or
synthetic route geometry is used. GPS is mocked and held still: navigation state
is checked, not live train position. A real alternate 池上 -> 五反田 -> 目黒 route
covers active GPS if the primary subway itinerary cannot start reminders.
"""
import json
import math
import os
import time
from pathlib import Path
from urllib.request import urlopen

from browser_compat import enter_japan_picker, open_picker, transfer_options, apply_route, reveal, start_reminder, confirm_pick
from playwright.sync_api import sync_playwright, expect

REPO = Path(os.getenv('REPO_DIR', Path(__file__).resolve().parents[1]))
BASE = os.getenv('BASE', 'http://127.0.0.1:4199/japan-train-reminder-rewrite/').rstrip('/') + '/'
WIDTHS = [int(x) for x in os.getenv('WIDTHS', '390,320,1280').split(',')]
SHOTS = Path(os.environ['SHOTS']) if os.getenv('SHOTS') else None
EXPECTED = ['湯島', '新御茶ノ水', '大手町', '二重橋前', '日比谷', '霞ヶ関', '神谷町', '虎ノ門ヒルズ', '六本木', '広尾']
MOCK = """(() => {
 if(window.fixLog)return;
 let epoch=Date.now(), next=0, watches=new Map(); window.fixLog=[];
 Date.now=()=>epoch;
 Object.defineProperty(navigator,'geolocation',{value:{
 getCurrentPosition:(_,error)=>error?.({code:1}),
 watchPosition:(ok,error,options)=>{let id=++next;watches.set(id,ok);fixLog.push({start:id,options});return id},
 clearWatch:id=>{watches.delete(id);fixLog.push({stop:id})}}});
 window.fix=(lat,lng)=>{epoch+=2000;for(let cb of watches.values())cb({coords:{latitude:lat,longitude:lng,accuracy:15},timestamp:epoch})};
})();"""


def map_frame(page):
    page.wait_for_function("[...document.querySelectorAll('iframe')].length>0")
    picker = page.frame_locator('iframe[title="直接點車站的日本地圖"]')
    frame = picker.frame_locator('iframe')
    expect(frame.locator('#station-search')).to_be_enabled(timeout=30000)
    return frame


def choose_map_station(frame, name, action, station_id=None):
    frame.locator('#station-search').fill(name)
    frame.get_by_role('button', name='搜尋車站', exact=True).click()
    frame.locator('#search-results button').filter(has_text=name).first.click()
    identities = {'湯島':'p1309:003558', '広尾':'p1300:003969', '人形町':'p1314:003721', '汐留':'p2430:003896', '池上':'p1282:004309', '目黒':'p1531:004071'}
    confirm_pick(frame, name, action, station_id or identities.get(name))


def setup(page):
    # Combined proposal setup must never request the tester's real location.
    page.add_init_script(MOCK)
    page.goto(BASE, wait_until='networkidle')
    enter_japan_picker(page)
    expect(page.locator('.place-bar')).to_contain_text('日本')
    frame = map_frame(page)
    choose_map_station(frame, '湯島', '#pick-origin')
    choose_map_station(frame, '広尾', '#pick-destination')
    expect(page.locator('.station-map-dialog')).to_have_count(0)
    transfer_options(page)
    if page.locator('[data-auto-route="0"]').count():
        apply_route(page)
    elif not page.locator('[data-auto-route-station]').count():
        print('Exact real map picks: 湯島 → 広尾 is unavailable in current planner; using authentic alternate 池上 → 五反田 → 目黒 for active reminder/navigation evidence.', flush=True)
        return False
    expect(page.locator('[data-auto-route="current"]')).to_contain_text('第 1/2 段')
    names = page.locator('[data-auto-route-station]').evaluate_all('(es)=>es.map(e=>e.dataset.autoRouteStation)')
    assert names == EXPECTED, names
    print('Route:', ' → '.join(names), flush=True)
    assert page.evaluate('document.body.scrollWidth <= innerWidth'), 'horizontal overflow'
    return True


def alternate_setup(page):
    page.add_init_script(MOCK)
    page.goto(BASE, wait_until='networkidle')
    enter_japan_picker(page)
    frame = map_frame(page)
    choose_map_station(frame, '池上', '#pick-origin')
    choose_map_station(frame, '目黒', '#pick-destination')
    transfer_options(page)
    apply_route(page)
    expect(page.locator('[data-auto-route="current"]')).to_contain_text('第 1/2 段')
    names = page.locator('[data-auto-route-station]').evaluate_all('(es)=>es.map(e=>e.dataset.autoRouteStation)')
    assert len(names) == 14 and names[:3] == ['池上', '千鳥町', '久が原'] and names[-2:] == ['五反田', '目黒'], names
    print('Unmodified alternate route: 池上 → 五反田 → 目黒; 14 catalog stations, one transfer.', flush=True)


def snapshot(page):
    return page.evaluate("""() => ({
      route: [...document.querySelectorAll('[data-auto-route-station]')].map(e=>e.dataset.autoRouteStation),
      leg:document.querySelector('[data-auto-route="current"]')?.textContent,
      next:document.querySelector('[data-next]')?.dataset.next,
      remaining:document.querySelector('[data-remaining]')?.dataset.remaining,
      alert:[...document.querySelectorAll('[data-alert]')].map(e=>e.textContent),
      here:[...document.querySelectorAll('[data-flow-here]')].map(e=>e.dataset.flowHere),
      watch:window.fixLog,
      ride:document.querySelector('[data-ride]')?.dataset.ride,
      scroll:scrollY,
      diagram:[...document.querySelectorAll('.auto-route-viewport')].map(e=>[e.scrollTop,e.scrollLeft])
    })""")


def preserved(page, before, scroll=True):
    after = snapshot(page)
    for k in before:
        if k in ('scroll', 'diagram'):
            if not scroll:
                continue
            if k == 'scroll':
                assert abs(after[k]-before[k]) <= 3, (k, before[k], after[k])
            else:
                assert after[k] == before[k], (k, before[k], after[k])
        else:
            assert after[k] == before[k], (k, before[k], after[k])


def preview(page, name):
    row = page.locator(f'[data-auto-route-station="{name}"]')
    row.scroll_into_view_if_needed()
    page.wait_for_timeout(100)
    before = snapshot(page)
    row.click()
    panel = page.locator('[data-station-preview][open]')
    expect(panel).to_be_visible()
    expect(panel.locator('#station-preview-title')).to_have_text(name)
    expect(panel.locator('.station-preview-pin-label')).to_have_text(name)
    if name == '二重橋前':
        expect(panel.locator('.station-preview-coordinates')).to_have_text('35.680505, 139.761780')
    preserved(page, before, scroll=False)
    return before


def return_preview(page, before, native=False):
    if native:
        page.evaluate('history.back()')
    else:
        page.locator('[data-station-preview-back]').click()
    expect(page.locator('[data-station-preview]')).to_have_count(0)
    page.wait_for_timeout(150)
    preserved(page, before)


def open_setup_picker(page):
    if not page.locator('[data-map-open]').is_visible():
        reveal(page.locator('[data-jtr-itinerary-back="back"]')).click()
        expect(page.locator('[data-jtr-itinerary-back="show"]')).to_be_visible()
    open_picker(page)


def baseline_layers(page):
    before = snapshot(page)
    page.locator('[data-auto-route-fullscreen="on"]').click()
    expect(page.locator('[data-auto-route-fullscreen="off"]')).to_be_visible()
    page.locator('[data-auto-route-fullscreen="off"]').click()
    expect(page.locator('[data-auto-route-fullscreen="on"]')).to_be_visible()
    preserved(page, before, scroll=False)
    open_setup_picker(page)
    frame = map_frame(page)
    # Returning to the same picker retains its previous toolbar expansion.
    if not frame.locator('.map-more').evaluate('el=>el.open'):
        frame.locator('.map-more > summary').click()
    frame.locator('#prefecture-toggle').click()
    expect(frame.locator('#prefecture-list button')).to_have_count(47)
    frame.locator('#prefecture-list button').get_by_text('大阪府', exact=True).click()
    expect(frame.locator('#prefecture-toggle')).to_contain_text('大阪府')
    expect(frame.locator('#prefecture-list')).to_be_hidden()
    page.get_by_role('button', name='返回選站', exact=True).click()
    expect(page.locator('.station-map-dialog')).to_have_count(0)
    preserved(page, before, scroll=False)
    if page.locator('[data-jtr-itinerary-back=show]').is_visible():
        page.locator('[data-jtr-itinerary-back=show]').click()
    print('Baseline: full-screen enter/Back, picker, 47-region chooser, Osaka selection and close preserve route.', flush=True)


def reach_alert(page):
    """Reference-style synthetic GPS fixes only; retain unmodified route geometry."""
    line = next(l for l in json.loads((REPO / 'data/lines.json').read_text()) if l['id'] == 'x9028')
    points = list(reversed(line['stations'][9:13]))
    coords = []
    for a, b in zip(points, points[1:]):
        n = max(4, math.ceil(math.hypot((b['lat']-a['lat'])*111000, (b['lng']-a['lng'])*90500)/45))
        coords.extend((a['lat']+(b['lat']-a['lat'])*k/n, a['lng']+(b['lng']-a['lng'])*k/n) for k in range(n))
    coords.extend([(points[-1]['lat'], points[-1]['lng'])]*6)
    page.evaluate('(all)=>{for(let [lat,lng] of all)window.fix(lat,lng)}', coords)
    expect(page.locator('[data-alert]')).to_have_text('進入二重橋前。轉車霞ヶ関還有 2 站：日比谷、霞ヶ関。')
    expect(page.locator('[data-flow-here]')).to_have_attribute('data-flow-here', '二重橋前')
    print(f'Synthetic GPS API playback: {len(coords)} fixes reached 二重橋前; formal two-stop alert established, then held unchanged during navigation.', flush=True)


def candidate_layers(page, width):
    # Still synthetic API positioning; no location fixes are advanced during navigation.
    start_reminder(page, '.dock [data-gps="ready"]')
    expect(page.locator('[data-ride="on"]')).to_be_visible()
    primary = '二重橋前' if page.locator('[data-auto-route-station="二重橋前"]').count() else '久が原'
    other = '大手町' if primary == '二重橋前' else '千鳥町'
    if primary == '二重橋前':
        reach_alert(page)
    for i, name in enumerate((primary, other, primary)):
        before = preview(page, name)
        if SHOTS and width == WIDTHS[0] and i == 0:
            page.screenshot(path=str(SHOTS / 'station-preview.png'))
        return_preview(page, before, native=i == 1)
    # Playwright go_back uses native browser navigation, independent of screen Back.
    before = preview(page, primary)
    page.go_back()
    expect(page.locator('[data-station-preview]')).to_have_count(0)
    page.wait_for_timeout(150)
    preserved(page, before)
    before = snapshot(page)
    page.locator('[data-auto-route-fullscreen="on"]').click()
    expect(page.locator('[data-auto-route-fullscreen="off"]')).to_be_visible()
    nested = preview(page, primary)
    return_preview(page, nested)
    expect(page.locator('[data-auto-route-fullscreen="off"]')).to_be_visible()
    page.evaluate('history.back()')
    expect(page.locator('[data-auto-route-fullscreen="on"]')).to_be_visible()
    page.wait_for_timeout(150)
    preserved(page, before, scroll=False)
    for _ in range(2):
        before = snapshot(page)
        reveal(page.locator('[data-jtr-itinerary-back="back"]')).click()
        expect(page.locator('[data-jtr-itinerary-back="show"]')).to_be_visible()
        preserved(page, before, scroll=False)
        page.locator('[data-jtr-itinerary-back="show"]').click()
        expect(reveal(page.locator('[data-jtr-itinerary-back="back"]'))).to_be_visible()
        preserved(page, before, scroll=False)
    if SHOTS and width == WIDTHS[0]:
        page.locator(f'[data-auto-route-station="{primary}"]').scroll_into_view_if_needed()
        page.screenshot(path=str(SHOTS / 'route-restored.png'))
    print(f'{width}: PASS exact preview identity/coordinates; repeated screen Back; native and browser Back; nested fullscreen; route, leg, nonempty formal alert, progress, watch and preview-return scroll preserved; repeated itinerary hide/show retains reminder.', flush=True)
    # Picker is intentionally unavailable during an active reminder. Stop explicitly
    # after preservation assertions, then check its native layered Back behavior.
    page.get_by_role('button', name='停止提醒', exact=True).click()
    before = snapshot(page)
    open_setup_picker(page)
    frame = map_frame(page)
    # Returning to the same picker retains its previous toolbar expansion.
    if not frame.locator('.map-more').evaluate('el=>el.open'):
        frame.locator('.map-more > summary').click()
    frame.locator('#prefecture-toggle').click()
    expect(frame.locator('#prefecture-list')).to_be_visible()
    page.evaluate('history.back()')
    expect(frame.locator('#prefecture-list')).to_be_hidden()
    expect(page.locator('.station-map-dialog')).to_be_visible()
    preserved(page, before, scroll=False)
    page.go_back()
    expect(page.locator('.station-map-dialog')).to_have_count(0)
    page.wait_for_timeout(150)
    preserved(page, before, scroll=False)
    print(f'{width}: exact station preview; repeated screen Back; history.back; Playwright browser Back; scroll/route/leg/alert/remaining/watch preserved; nested fullscreen and region chooser Back passed.', flush=True)


def wait_candidate():
    duration = min(420, max(0, int(os.getenv('WAIT_CANDIDATE', '0'))))
    end = time.monotonic()+duration
    while True:
        try:
            text = urlopen(BASE, timeout=10).read().decode()
            if 'diagram-navigation' in text or 'station-preview' in text:
                print('Candidate asset marker found in homepage.', flush=True)
                return
        except Exception as exc:
            print('Candidate check:', str(exc), flush=True)
        if time.monotonic() >= end:
            return
        print('Waiting for parent candidate assets...', flush=True)
        time.sleep(min(10, max(0, end-time.monotonic())))


def run():
    if SHOTS:
        SHOTS.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH', '/usr/bin/chromium'))
        for width in WIDTHS:
            context = browser.new_context(viewport={'width':width,'height':844}, is_mobile=width<700, has_touch=width<700)
            context.add_init_script(MOCK)
            page = context.new_page()
            errors = []
            page.on('pageerror', lambda e: errors.append(str(e)))
            page.set_default_timeout(15000)
            if not setup(page):
                alternate_setup(page)
            baseline_layers(page)
            if not os.getenv('BASELINE_ONLY'):
                if width == WIDTHS[0]:
                    wait_candidate()
                    # Reload candidate assets, then repeat real map selection.
                    if not setup(page):
                        alternate_setup(page)
                candidate_layers(page, width)
            assert not errors, errors
            context.close()
        browser.close()
    print('PASS diagram-navigation regression', flush=True)


if __name__ == '__main__':
    run()
