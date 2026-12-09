#!/usr/bin/env python3
"""Black-box ticket OCR QA. No OCR mocks, injected text, or app-state mutation.
BASE=http://127.0.0.1:4201/japan-train-reminder-rewrite/ \
  OUT=/tmp/jtr-ocr/qa/baseline-run python3 tools/ticket-ocr.browser.py
Optional CASES=normal,rotated; TIMEOUT=90; WIDTH=390. Nonzero = observed QA failure.
Use a fresh output directory for each build. Public same-origin BASE is supported.
"""
import hashlib,json,os,time,traceback
from pathlib import Path
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright,expect

ROOT=Path(__file__).resolve().parent/'ticket-ocr-fixtures'
BASE=os.getenv('BASE','http://127.0.0.1:4199/japan-train-reminder-rewrite/').rstrip('/')+'/'
OUT=Path(os.getenv('OUT','/tmp/jtr-ocr/qa/candidate-run'));OUT.mkdir(parents=True,exist_ok=True)
LIMIT=float(os.getenv('TIMEOUT','90'));WIDTH=int(os.getenv('WIDTH','390'))
manifest=json.loads((ROOT/'manifest.json').read_text())
cases=os.getenv('CASES','normal,normal-labeled,normal-fields,low-contrast,rotated,small,no-match,unreadable,amount-only,admission,cancel-retry,invalid-file,corrupt-image,direction-reverse,camera-normal').split(',')
fixtures={f['name']:f for f in manifest['fixtures']}


def reveal(control):
    for _ in range(8):
        if control.is_visible():return control
        ancestor=control.locator('xpath=ancestor::details[not(@open)]').first
        if not ancestor.count():break
        ancestor.locator(':scope > summary').click()
    expect(control).to_be_visible()
    return control


def status(page):
    # One atomic DOM read: status can disappear in the same tick as review mounts.
    return page.locator('.ocr-status').evaluate_all('es=>es[0]?.textContent || ""')


def capture(page):
    box=page.locator('[data-ticket-ocr]')
    fields={}
    if box.count():
        for li in box.locator('li').all():
            text=li.text_content() or ''
            if '：' in text:
                key,value=text.split('：',1);fields[key.strip()]=value.strip()
    pair=[fields.get('上車站'),fields.get('到站')]
    # Only matched endpoints count. Unmatched text remains separately preserved.
    matched=[v if v and '未匹配' not in v else None for v in pair]
    review=page.locator('[data-ticket-review]')
    return {'status':status(page),'raw_text':box.locator('pre').text_content() if box.count() and box.locator('pre').count() else None,'fields':fields,'observed_pair':matched,'review_text':review.text_content() if review.count() else None,'review_attributes':review.evaluate('e=>Object.fromEntries([...e.attributes].map(a=>[a.name,a.value]))') if review.count() else None,'accept_visible':page.locator('[data-ticket-accept]:visible').count()>0,'journey':page.locator('[data-journey-stations]').all_text_contents(),'file_input_value':page.locator('input[type=file]').first.input_value(),'cancel_visible':page.get_by_role('button',name='取消辨識',exact=True).is_visible(),'photo_enabled':page.locator('[data-photo-open]').first.is_enabled(),'manual_fallback_present':page.locator('[data-line-picker-open], [data-map-open], [data-ticket-map-fallback], [data-map-choose-origin], input[placeholder]').count()>0,'active_gps_ui':page.locator('[data-ride=on], [data-gps=watching]').count()>0,'ready_concrete_gps':page.locator('[data-ticket-start=gps][data-start-ready=true]').count()>0,'auto_route_applied':page.locator('[data-auto-route=current]').count()>0,'file_inputs':page.locator('input[type=file]').evaluate_all('es=>es.map(e=>({accept:e.accept,capture:e.getAttribute("capture"),hidden:e.hidden}))'),'camera_button_present':page.locator('[data-ticket-camera]').count()>0}


def upload(page,path=None,payload=None,camera=False):
    button=page.locator('[data-ticket-camera]' if camera else '[data-photo-open]').first
    reveal(button)
    with page.expect_file_chooser() as fc:button.click()
    fc.value.set_files(payload if payload is not None else str(path))


def wait_ocr(page,events,start):
    last=None
    while time.monotonic()-start<LIMIT:
        text=status(page)
        if text!=last:events.append({'seconds':round(time.monotonic()-start,3),'status':text});last=text
        if (text or page.locator('[data-ticket-review]:visible').count()) and not page.get_by_role('button',name='取消辨識',exact=True).is_visible():return
        page.wait_for_timeout(200)
    raise TimeoutError(f'OCR did not settle in {LIMIT}s; last stage: {last}')


def check_fallback(page,row):
    """After OCR failure, use original UI map action; no coordinate/data injection."""
    button=page.locator('[data-ticket-map-fallback]').first
    if not button.count():button=page.locator('[data-map-open]').first
    if not button.count():button=page.locator('[data-line-picker-open]').first
    if button.count():
        reveal(button).click()
        expect(page.locator('.station-map-dialog[open]')).to_be_visible(timeout=12000)
        row['original_fallback_opened']=True
        page.locator('.station-map-close').click()
    else:row['original_fallback_opened']=False


def main():
    results=[]
    with sync_playwright() as p:
        browser=p.chromium.launch(executable_path=os.getenv('CHROMIUM','/usr/bin/chromium'),args=['--disable-dev-shm-usage'])
        for name in cases:
            print(f'START {name} {BASE}',flush=True)
            row={'case':name,'base':BASE,'expected_pair':fixtures.get(name,{}).get('expected_pair'),'width':WIDTH,'events':[],'requests':[],'responses':[],'page_errors':[],'console_errors':[],'checks':{}}
            ctx=browser.new_context(viewport={'width':WIDTH,'height':844},has_touch=True,is_mobile=True)
            page=ctx.new_page();page.set_default_timeout(12000)
            ctx.on('request',lambda req:row['requests'].append({'url':req.url,'method':req.method,'type':req.resource_type}))
            def response(res):
                item={'url':res.url,'status':res.status}
                if any(t in res.url for t in ('488.2ba7371ee36cb837.js','637.3c3b5df7d425f486.js','photo-ocr-engine.js','ticket-parser.js','ticket-review.js','page-26001aa893165ba5-lite-map-v1.js')):
                    try:item['sha256']=hashlib.sha256(res.body()).hexdigest()
                    except Exception as e:item['hash_error']=str(e)
                row['responses'].append(item)
            ctx.on('response',response)
            ctx.on('requestfailed',lambda req:row.setdefault('request_failures',[]).append({'url':req.url,'error':req.failure}))
            page.on('pageerror',lambda e:row['page_errors'].append(str(e)))
            page.on('console',lambda m:row['console_errors'].append(m.text) if m.type=='error' else None)
            start=None
            try:
                page.goto(BASE,wait_until='networkidle',timeout=30000)
                japan=page.locator('[data-place=jp]')
                old_first_entry='日本・地圖揀站' in japan.inner_text()
                japan.click()
                if old_first_entry:
                    # Historical before/after snapshots opened the picker on first entry.
                    expect(page.locator('.station-map-dialog[open]')).to_be_visible(timeout=12000)
                    page.locator('.station-map-close').click()
                else:
                    expect(page.locator('[data-map-open]').first).to_be_visible()
                    expect(page.locator('.station-map-dialog[open]')).to_have_count(0)
                start=time.monotonic()
                if name=='cancel-retry':
                    upload(page,ROOT/'normal.png')
                    cancel=page.get_by_role('button',name='取消辨識',exact=True);expect(cancel).to_be_visible();cancel.click()
                    wait_ocr(page,row['events'],start)
                    row['cancelled']=capture(page);row['checks']['cancel_restores_controls']=row['cancelled']['photo_enabled'] and not row['cancelled']['cancel_visible'] and '取消' in row['cancelled']['status']
                    start=time.monotonic();upload(page,ROOT/'normal.png');wait_ocr(page,row['events'],start)
                    row['expected_pair']=fixtures['normal']['expected_pair']
                elif name=='invalid-file':
                    upload(page,payload={'name':'test-only.txt','mimeType':'text/plain','buffer':b'TEST ONLY - no image'})
                    wait_ocr(page,row['events'],start)
                elif name=='corrupt-image':
                    upload(page,payload={'name':'test-only-corrupt.png','mimeType':'image/png','buffer':b'TEST ONLY - invalid PNG bytes'})
                    wait_ocr(page,row['events'],start)
                elif name=='direction-reverse':
                    upload(page,ROOT/'normal.png');wait_ocr(page,row['events'],start)
                    row['expected_pair']=['横浜','東京'];row['ocr_ground_truth_pair']=['東京','横浜'];row['user_direction_override']=True
                elif name=='camera-normal':
                    upload(page,ROOT/'normal.png',camera=True);wait_ocr(page,row['events'],start)
                    row['expected_pair']=['東京','横浜'];row['camera_scope']='Actual camera UI file chooser exercised with synthetic file; no camera hardware or permission test.'
                else:
                    fixture=ROOT/fixtures[name]['file'];row['fixture_sha256']=hashlib.sha256(fixture.read_bytes()).hexdigest()
                    upload(page,fixture);wait_ocr(page,row['events'],start)
                row['ocr_elapsed_seconds']=round(time.monotonic()-start,3)
                row['before_confirmation']=capture(page)
                row['review_feature_loaded']=page.locator('script[src*="ticket-review.js"]').count()>0
                if row['review_feature_loaded'] and name not in ('invalid-file','corrupt-image'):
                    row['checks']['valid_image_completed_review']=page.locator('[data-ticket-review]:visible').count()>0
                    row['checks']['no_caught_pipeline_error']=not row['before_confirmation']['status']
                row['completion_mode']='automatic-original-baseline'
                if page.locator('[data-ticket-review]').count():
                    row['checks']['review_before_apply']=not row['before_confirmation']['ready_concrete_gps'] and not row['before_confirmation']['auto_route_applied'] and not row['before_confirmation']['active_gps_ui']
                    row['review_rows']=page.locator('[data-ticket-review] dl > div').evaluate_all('es=>es.map(e=>({label:e.querySelector("dt")?.textContent,value:e.querySelector("dd")?.textContent}))')
                    row['direction_choices']=page.locator('[data-ticket-direction]').all_text_contents()
                    page.screenshot(path=str(OUT/(name+'-review.png')),full_page=True)
                    row['completion_mode']='review-only'
                    if row['expected_pair'] and any(row['expected_pair']) and name not in ('no-match','unreadable','admission'):
                        choices=page.locator('[data-ticket-direction]')
                        if choices.count():
                            row['checks']['both_direction_choices']=choices.count()==2 and all(' → '.join(pair) in ' '.join(row['direction_choices']) for pair in (['東京','横浜'],['横浜','東京']))
                            expected=' → '.join(row['expected_pair'])
                            chosen=[control for control in choices.all() if expected in (control.text_content() or '')]
                            if not chosen:raise AssertionError(f'Direction choice missing {expected}: {row["direction_choices"]}')
                            chosen[0].click();row['completion_mode']='manual-direction-assisted'
                        elif page.locator('[data-ticket-accept]:visible').count():
                            page.locator('[data-ticket-accept]').click();row['completion_mode']='explicit-confirmation'
                        page.wait_for_timeout(300)
                row.update(capture(page));row['elapsed_seconds']=round(time.monotonic()-start,3)
                row['failure_stage']=None if row['raw_text'] is not None else row['status']
                if row['raw_text'] is None:row['raw_text']=row['before_confirmation']['raw_text']
                if row.get('checks',{}).get('valid_image_completed_review') and row['raw_text'] is None:
                    row['empty_text_review']=True
                    row['failure_stage']=None
                if row['expected_pair'] is not None and row['observed_pair']!=row['expected_pair']:
                    if row['raw_text'] is None:row['failure_stage']='pipeline error: '+(row['status'] or 'no raw result exposed')
                    else:row['failure_stage']='endpoint interpretation' if all(v is None or v in row['raw_text'] for v in row['expected_pair']) else 'OCR text recognition'
                row['checks']['controls_restored']=row['photo_enabled'] and not row['cancel_visible']
                row['checks']['file_cleared']=not row['file_input_value']
                if row['expected_pair'] is not None:row['checks']['endpoint_pair_correct']=row['observed_pair']==row['expected_pair']
                row['checks']['no_automatic_gps']=not row['active_gps_ui']
                row['checks']['no_page_errors']=not row['page_errors']
                if fixtures.get(name,{}).get('forbid_concrete_route'):
                    row['checks']['no_concrete_route']=not row['ready_concrete_gps'] and not row['auto_route_applied']
                if name in ('unreadable','no-match','invalid-file','corrupt-image','amount-only','admission'):check_fallback(page,row);row['checks']['original_fallback_accessible']=row.get('original_fallback_opened',False)
                if page.locator('[data-ticket-ocr]').count():
                    reveal(page.locator('[data-ticket-ocr]'));reveal(page.locator('[data-ticket-ocr] pre'))
                page.screenshot(path=str(OUT/(name+'.png')),full_page=True)
            except Exception as e:
                row['exception']=str(e);row['traceback']=traceback.format_exc();row['failure_stage']=status(page) or 'navigation/UI';row['elapsed_seconds']=round(time.monotonic()-start,3) if start else None
                try:page.screenshot(path=str(OUT/(name+'-error.png')),full_page=True)
                except Exception:pass
            finally:
                # Observe all requests, including worker-owned model/wasm fetches.
                row['asset_responses']=[r for r in row['responses'] if any(t in r['url'] for t in ('ocr-v5/','ort/','tesseract/','tessdata/','worker'))]
                row['cross_origin_requests']=[r for r in row['requests'] if urlparse(r['url']).scheme in ('http','https') and urlparse(r['url']).netloc!=urlparse(BASE).netloc]
                row['checks']['ocr_assets_same_origin']=not any(urlparse(r['url']).netloc!=urlparse(BASE).netloc for r in row['asset_responses'])
                row['checks']['no_upload_requests']=not any(r['method'] not in ('GET','HEAD') for r in row['requests'])
                row['passed']=not row.get('exception') and all(row['checks'].values())
                (OUT/(name+'.json')).write_text(json.dumps(row,ensure_ascii=False,indent=2)+'\n');results.append(row)
                print(f"END {name} {row.get('elapsed_seconds')}s pair={row.get('observed_pair')} pass={row['passed']} stage={row.get('failure_stage')}",flush=True)
                ctx.close()
        browser.close()
    (OUT/'results.json').write_text(json.dumps({'base':BASE,'timeout_seconds':LIMIT,'fixture_provenance':manifest['provenance'],'results':results},ensure_ascii=False,indent=2)+'\n')
    return 0 if all(r['passed'] for r in results) else 1
if __name__=='__main__':raise SystemExit(main())
