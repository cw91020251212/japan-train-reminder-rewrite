"""Run from the repo root with a server at the original Pages prefix.
BASE and CHROMIUM_PATH may override defaults. Set SHOTS to save screenshots.
Requires Python Playwright. No simulated DOM state and no forced clicks.
"""
import os
from pathlib import Path
from playwright.sync_api import expect, sync_playwright

BASE = os.getenv('BASE', 'http://127.0.0.1:4199/japan-train-reminder-rewrite/').rstrip('/') + '/'
SHOTS = os.getenv('SHOTS')
CHECK = '''footer => {
 const fields = footer.querySelector('.selection-fields');
 const active = [...footer.querySelectorAll('#selected-name,#origin-label,summary,button,select')]
   .filter(e => e.checkVisibility() && e.getBoundingClientRect().width && e.getBoundingClientRect().height);
 const fieldRect = fields.getBoundingClientRect();
 const clipped=(e,r)=>fields.contains(e)?{left:Math.max(r.left,fieldRect.left),right:Math.min(r.right,fieldRect.right),top:Math.max(r.top,fieldRect.top),bottom:Math.min(r.bottom,fieldRect.bottom)}:r;
 const issues = [], boxes = active.map(e=>[e.id,clipped(e,e.getBoundingClientRect())]);
 for(let i=0;i<boxes.length;i++) for(let j=i+1;j<boxes.length;j++) {
  const [a,r]=boxes[i], [b,s]=boxes[j];
  if(Math.min(r.right,s.right)-Math.max(r.left,s.left)>1 && Math.min(r.bottom,s.bottom)-Math.max(r.top,s.top)>1)
   issues.push(`${a} overlaps ${b}`);
 }
 const fr=footer.getBoundingClientRect(), map=document.querySelector('#map').getBoundingClientRect();
 if(fr.bottom>innerHeight+1 || map.bottom>fr.top+1 || map.height<55) issues.push('map/footer viewport');
 if(fields.scrollWidth>fields.clientWidth+1 || footer.scrollWidth>footer.clientWidth+1) issues.push('horizontal overflow');
 const name=footer.querySelector('#selected-name');
 if(name.textContent){ const range=document.createRange();range.selectNodeContents(name);
  for(const text of [...range.getClientRects()].map(r=>clipped(name,r))) for(const [id,ctrl] of boxes) if(id!=='selected-name' &&
   Math.min(ctrl.right,text.right)-Math.max(ctrl.left,text.left)>1 && Math.min(ctrl.bottom,text.bottom)-Math.max(ctrl.top,text.top)>1)
    issues.push(`station text overlaps ${id}`);
 }
 return issues;
}'''


def bounds(m, label):
    problems = m.locator('.selection').evaluate(CHECK)
    assert not problems, (label, problems)
    for el in m.locator('.selection summary, .selection select, .selection button').all():
        if not el.is_visible(): continue
        el.scroll_into_view_if_needed()
        hit=el.evaluate('''e=>{const r=e.getBoundingClientRect(),h=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return {ok:h===e||e.contains(h),height:r.height,size:parseFloat(getComputedStyle(e).fontSize),id:e.id,hit:h&&h.id}}''')
        assert hit['ok'] and hit['height']>=44 and hit['size']>=16, (label,hit)
    for button in ('#pick-origin', '#pick-destination'):
        loc = m.locator(button)
        if loc.is_visible():
            assert loc.evaluate('''e=>{const r=e.getBoundingClientRect();const hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return r.height>=44&&r.top>=0&&r.bottom<=innerHeight+1&&(e===hit||e.contains(hit))}'''), (label, button)


def run(browser, width, height, name):
    ctx = browser.new_context(viewport={'width':width,'height':height}, is_mobile=True, has_touch=True)
    page = ctx.new_page(); page.set_default_timeout(15000); errors=[]
    page.on('pageerror',lambda err:errors.append(str(err)))
    page.goto(BASE,wait_until='networkidle')
    page.locator('[data-place="jp"]').tap(); page.locator('[data-map-open]').tap()
    m=page.frame_locator('.station-map-dialog iframe').frame_locator('#rail-map-frame')
    expect(m.locator('#station-search')).to_be_enabled()
    station=m.locator('.station-marker .station-name').get_by_text('東京',exact=True).first
    if name=='phone':
        # Reproduce a longer Japanese station label via a real search result.
        field=m.locator('#station-search'); field.fill('六本木一丁目'); m.locator('#search-results button').filter(has_text='六本木一丁目').first.tap()
        expect(m.locator('#selected-name')).to_have_text('六本木一丁目')
        field.fill(''); m.locator('.station-marker.picked .station-name').tap()
        m.locator('#line-panel-summary').tap(); m.locator('#line-list-toggle').tap()
        expect(m.locator('#line-station-chooser')).to_be_visible()
        expect(m.locator('#pick-origin')).to_be_visible(); expect(m.locator('#pick-destination')).to_be_visible()
        bounds(m,'long station + both expanded')
        if SHOTS:
            Path(SHOTS).mkdir(parents=True,exist_ok=True)
            page.screenshot(path=str(Path(SHOTS)/'map-footer-390.png'))
        # Return to a fresh no-origin dialog for the separate zero-typing flow.
        page.reload(wait_until='networkidle')
        if not page.locator('[data-map-open]').count(): page.locator('[data-place=jp]').tap()
        page.locator('[data-map-open]').tap()
    station.tap(); expect(m.locator('#selected-name')).to_have_text('東京')
    bounds(m,'picked + collapsed')
    summary=m.locator('#line-panel-summary'); toggle=m.locator('#line-list-toggle'); chooser=m.locator('#line-station-chooser')
    summary.tap(); bounds(m,'picked + route open')
    toggle.tap(); expect(chooser).to_be_visible(); bounds(m,'picked + station chooser open')
    summary.tap(); expect(chooser).not_to_be_visible(); bounds(m,'picked + collapse again')
    m.locator('#pick-origin').tap(); expect(m.locator('#origin-label')).to_contain_text('東京')
    bounds(m,'origin only'); summary.tap(); expect(m.locator('#line-chooser')).to_be_visible()
    line=m.locator('#line-chooser'); opts=line.locator('option').all_text_contents(); line.select_option(label=next(n for n in opts if '山手線' in n))
    if toggle.get_attribute('aria-expanded')!='true': toggle.tap()
    choice=chooser.locator('option').filter(has_text='浜松町').first
    chooser.select_option(choice.get_attribute('value')); expect(m.locator('#selected-name')).to_have_text('浜松町')
    bounds(m,'origin + picked'); summary.tap(); toggle.tap(); bounds(m,'origin + picked + both expanded')
    m.locator('#pick-destination').tap(); expect(page.locator('.station-map-dialog')).to_have_count(0)
    expect(page.locator('main.app')).to_contain_text('浜松町')
    assert not errors, errors
    print(f'{width}x{height}: distinct controls, real taps, collapse/reopen, origin + destination, original-page return',flush=True)
    ctx.close()


with sync_playwright() as p:
    b=p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/usr/bin/chromium'))
    for spec in ((390,844,'phone'),(320,640,'narrow'),(440,720,'boundary'),(441,720,'boundary+1'),(740,390,'short'),(1280,900,'wide')):
        run(b,*spec)
    b.close()
