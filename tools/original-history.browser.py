"""Real Chromium regression checks, no screenshots or external user browser access."""
import json, os
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
BASE=os.getenv('BASE','http://127.0.0.1:4199/japan-train-reminder-rewrite/').rstrip('/')+'/'
DATA=json.loads((Path(__file__).resolve().parents[1]/'data/lite-stations.json').read_text())
def point(name):
    p=next(p for p in DATA['points'] if p[1]==name and any(('銀座線' if name=='京橋' else '山手線') in DATA['routes'][i] for i in p[6]))
    return dict(id=p[0],name=p[1],lat=p[2],lng=p[3],ids=p[5])
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/chromium')
    for width in (320,390):
        ctx=b.new_context(viewport={'width':width,'height':844},has_touch=True,is_mobile=True)
        page=ctx.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.set_default_timeout(12000)
        page.add_init_script('''window.__watches=0;window.__clears=0;
        Object.defineProperty(navigator,'geolocation',{value:{watchPosition(ok){window.__watches++;window.__gps=ok;return window.__watches},clearWatch(){window.__clears++},getCurrentPosition(ok){ok({coords:{latitude:35.681103,longitude:139.76788,accuracy:10},timestamp:Date.now()})}}});''')
        page.goto(BASE+'icon.svg');page.goto(BASE,wait_until='networkidle');page.locator('[data-place=jp]').tap()
        # Root form remains mounted, with typed text preserved through chooser and Forward.
        field=page.locator('input[placeholder]').first;field.fill('保存文字')
        page.locator('.place-switch').tap();expect(page.locator('[data-place=jp]')).to_be_visible();page.go_forward();expect(field).to_have_value('保存文字')
        page.locator('[data-map-open]').tap();picker=page.locator('.station-map-dialog');expect(picker).to_be_visible()
        rail=page.frame_locator('.station-map-dialog iframe').frame_locator('#rail-map-frame')
        tokyo=rail.locator('.station-marker .station-name').get_by_text('東京',exact=True).first;tokyo.tap();expect(rail.locator('#selected-name')).to_have_text('東京')
        rail.locator('#fullscreen-toggle').tap();expect(picker).to_have_class('station-map-dialog is-expanded')
        page.go_back();expect(picker).not_to_have_class('station-map-dialog is-expanded');expect(picker).to_be_visible();expect(rail.locator('#selected-name')).to_have_text('東京')
        page.go_forward();expect(picker).to_have_class('station-map-dialog is-expanded')
        page.locator('.station-map-close').tap();expect(picker).not_to_have_class('station-map-dialog is-expanded');expect(picker).to_be_visible()
        # Native modal cancel has exactly the same one-level semantics.
        picker.evaluate("d=>d.dispatchEvent(new Event('cancel',{cancelable:true}))");expect(picker).to_have_count(0)
        page.go_forward();expect(picker).to_be_visible();expect(rail.locator('#selected-name')).to_have_text('東京')
        frame=page.locator('.station-map-dialog iframe').element_handle().content_frame()
        frame.evaluate("selection=>parent.postMessage({type:'jtr-map-destination',selection},location.origin)", {'origin':point('田町'),'destination':point('京橋')})
        expect(picker).to_have_count(0)
        page.locator('[data-journey-transfer]').tap()
        apply=page.locator('[data-auto-route="0"]').first;expect(apply).to_be_visible();apply.tap()
        active=page.locator('.auto-route-active');expect(active).to_be_visible();assert page.evaluate('JTRHistory.layers')==['jp','itinerary']
        diagram=active.locator('[data-auto-route="diagram"]');diagram.locator('[data-auto-route-fullscreen=on]').tap();expect(diagram).to_have_class('auto-route-diagram is-expanded')
        trigger=diagram.locator('[data-station-preview-trigger]:visible').first;trigger.tap();preview=page.locator('[data-station-preview][open]');expect(preview).to_be_visible();station=preview.locator('h2').inner_text()
        page.go_back();expect(preview).to_have_count(0);expect(diagram).to_have_class('auto-route-diagram is-expanded')
        page.go_forward();expect(preview).to_be_visible();expect(preview.locator('h2')).to_have_text(station)
        page.locator('[data-station-preview-back]').tap();expect(preview).to_have_count(0);expect(diagram).to_have_class('auto-route-diagram is-expanded')
        page.keyboard.press('Escape');expect(diagram).not_to_have_class('auto-route-diagram is-expanded')
        page.go_forward();expect(diagram).to_have_class('auto-route-diagram is-expanded');diagram.locator('[data-auto-route-fullscreen=off]').tap();expect(diagram).not_to_have_class('auto-route-diagram is-expanded')
        # Start a mocked genuine GPS reminder, then traverse without clearing the watcher.
        accept_dialog=lambda d:d.accept()
        page.on('dialog',accept_dialog)
        gps=page.locator('[data-gps=ready]');expect(gps).to_be_enabled();gps.tap();page.wait_for_function('JTRHistory.reminderActive')
        assert page.evaluate('__watches')>=1
        baseline=page.evaluate('__clears');ride=page.locator('.ride');expect(ride).to_be_visible()
        page.go_back();expect(ride).to_be_hidden();expect(page.locator('[data-jtr-itinerary-back=show]')).to_contain_text('提醒仍進行中')
        assert page.evaluate('__clears')==baseline
        page.go_forward();expect(ride).to_be_visible();assert page.evaluate('__clears')==baseline
        diagram=page.locator('.auto-route-active [data-auto-route=diagram]');diagram.locator('[data-station-preview-trigger]:visible').first.tap();expect(preview).to_be_visible();page.go_back();expect(preview).to_have_count(0);assert page.evaluate('__clears')==baseline
        page.go_back();expect(ride).to_be_hidden();page.go_back();expect(page.locator('[data-place=jp]')).to_be_visible();expect(page.locator('[data-jtr-resume-ride]')).to_be_visible();assert page.evaluate('__clears')==baseline
        page.locator('[data-jtr-resume-ride]').tap();expect(ride).to_be_visible();assert page.evaluate('__clears')==baseline
        # A genuine native full-screen transition adds/removes only its own layer.
        page.evaluate("""()=>{const b=document.createElement('button');b.id='native-history-test';b.textContent='native';b.style='position:fixed;bottom:0;right:0;z-index:999999';b.onclick=()=>document.querySelector('.auto-route-active').requestFullscreen();document.body.append(b)}""")
        page.locator('#native-history-test').tap();page.wait_for_function("JTRHistory.layers.at(-1)==='native-fullscreen'")
        page.go_back();page.wait_for_function('!document.fullscreenElement');expect(ride).to_be_visible();assert page.evaluate('__clears')==baseline
        page.locator('#native-history-test').tap();page.wait_for_function("JTRHistory.layers.at(-1)==='native-fullscreen'")
        page.evaluate('document.exitFullscreen()');page.wait_for_function("JTRHistory.layers.at(-1)==='itinerary'");assert page.evaluate('__clears')==baseline
        # Genuine departure offers a warning, but cancelling does not stop the reminder.
        page.locator('.place-switch').tap();expect(ride).to_be_hidden();page.locator('.place-switch').tap();expect(page.locator('[data-place=jp]')).to_be_visible()
        page.remove_listener('dialog',accept_dialog);dialogs=[]
        def dismiss_dialog(d): dialogs.append((d.type,d.message));d.dismiss()
        page.on('dialog',dismiss_dialog);page.locator('[data-place=hk]').tap();assert dialogs and dialogs[-1][0]=='confirm';expect(page.locator('[data-place=jp]')).to_be_visible()
        page.evaluate('history.back()');page.wait_for_timeout(300)
        assert any(t=='beforeunload' for t,m in dialogs),dialogs
        expect(page.locator('[data-jtr-resume-ride]')).to_be_visible();assert page.evaluate('__clears')==baseline
        assert not errors, errors
        print(width,'PASS: retained form/picker, expansion and native fullscreen, modal cancel, preview/diagram stack, active GPS unchanged through chooser/resume and cancelled HK/browser departures',flush=True)
        ctx.close()
    b.close()
