#!/usr/bin/env python3
"""Check both real offered rapid services in the original UI; no route fixtures.
BASE=http://127.0.0.1:4199/japan-train-reminder-rewrite/ python3 tools/chuo-service.browser.py
Uses the shared direct-map QA's original UI setup, but deliberately tests service
catalog and source tracks only, not unrelated basemap street rendering.
"""
import importlib.util
import json
import os
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
ROOT=Path(__file__).resolve().parents[1]
spec=importlib.util.spec_from_file_location('directqa',ROOT/'tools/direct-journey-map.browser.py')
qa=importlib.util.module_from_spec(spec);spec.loader.exec_module(qa)
OUT=Path(os.getenv('SHOTS','/tmp/chuo-service-ui-evidence'));OUT.mkdir(parents=True,exist_ok=True)
results=[]
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/usr/bin/chromium'))
    for pattern in ['weekday','holiday']:
        qa.SERVICE_ID=f'jre-chuo-rapid-{pattern}-tokyo-mitaka'
        context=browser.new_context(viewport={'width':390,'height':844},is_mobile=True,has_touch=True)
        context.add_init_script(qa.MOCK)
        page=context.new_page();errors=[];page.on('pageerror',lambda error:errors.append(str(error)))
        selections=qa.setup(page)
        names=page.locator('[data-journey-stops] button').all_text_contents()
        before=qa.snapshot(page)
        qa.visible_action(page).click()
        panel=page.locator('[data-station-preview][open]')
        expect(panel).to_have_attribute('data-journey-drawn','yes',timeout=30000)
        journey=page.evaluate('window.JTRStationPreview.station.journey')
        assert len(journey['legs'])==1 and journey['legs'][0]['pathId']==qa.SERVICE_ID
        qa.catalog_segment(page,journey)
        assert [s['name'] for s in journey['stops']]==names
        tracks=panel.locator('.journey-map-track').evaluate_all('(es)=>es.map(e=>({kind:e.dataset.kind,leg:e.dataset.leg,dash:e.getAttribute("stroke-dasharray")}))')
        assert tracks and all(t['kind']=='track' for t in tracks),tracks
        assert not any(s.get('role')=='transfer' for s in journey['stops'])
        assert qa.snapshot(page)==before
        page.screenshot(path=str(OUT/f'{pattern}-full-journey.png'))
        panel.locator('[data-station-preview-back]').click()
        assert qa.snapshot(page)==before
        assert errors==[],errors
        start=page.locator('[data-ticket-start=gps]')
        expect(start).to_have_attribute('data-start-ready','true')
        expect(page.locator('[data-journey-warning=on]')).to_be_visible()
        page.screenshot(path=str(OUT/f'{pattern}-start-ready-warning.png'))
        # Keep the original user-confirmed custom-stop choice and its gate.
        choice=page.locator('.journey-stop-choice');choice.locator('summary').click()
        choice.get_by_label('各站停車',exact=True).uncheck()
        custom=[names[0],names[len(names)//2],names[-1]]
        choice.get_by_label(custom[1],exact=True).check()
        assert page.locator('[data-journey-stops] button').all_text_contents()==custom
        expect(start).to_have_attribute('data-start-ready','true')
        expect(page.locator('.journey-stops-details .note')).to_contain_text('你選的停站')
        start.click()
        expect(page.locator('[data-ride=on]')).to_be_visible()
        assert page.evaluate('window.directWatchCount()')==1
        active=qa.snapshot(page)
        qa.visible_action(page).click()
        expect(page.locator('[data-station-preview][open]')).to_have_attribute('data-journey-drawn','yes')
        assert qa.snapshot(page)==active
        page.locator('[data-station-preview-back]').click()
        assert qa.snapshot(page)==active
        page.screenshot(path=str(OUT/f'{pattern}-active-reminder.png'))
        result={'pattern':pattern,'serviceId':qa.SERVICE_ID,'offeredLabels':[x['text'] for x in selections],'names':names,'journey':journey,'tracks':tracks,'errors':errors,'gpsBeforeStart':before['gps'],'customStops':custom,'active':active}
        results.append(result)
        (OUT/'evidence.json').write_text(json.dumps(results,ensure_ascii=False,indent=2)+'\n')
        print(pattern,'PASS original map→Tokyo/Mitaka→one direct journey;',len(names),'stops;',len(tracks),'solid clipped source tracks; original warned/custom-stop start with exactly one simulated GPS watcher',flush=True)
        context.close()
    browser.close()
assert len(results[0]['names'])==12 and len(results[1]['names'])==9
print('Both original offered stopping patterns passed; no transfer suggestion or fake route injection.')
