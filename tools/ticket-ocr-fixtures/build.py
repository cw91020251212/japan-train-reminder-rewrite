"""Synthetic QA images only: not real tickets, no ticket/passenger numbers.
Requires Pillow and Playwright/Chromium. Run python3 tools/ticket-ocr-fixtures/build.py.
Exact text is rendered by HTML/CSS; degradations preserve the complete image.
"""
from pathlib import Path
import json, hashlib
from PIL import Image, ImageEnhance, ImageFilter
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent
HTML = '''<!doctype html><meta charset="utf-8"><style>
body{margin:0;background:#fff;font-family:"Noto Sans CJK JP",sans-serif;color:#111}
main{width:1000px;padding:40px;box-sizing:border-box;border:2px solid #444;background:#f8faf4}
header{font-size:28px;letter-spacing:2px;border-bottom:2px solid;padding-bottom:10px}
.route{display:flex;justify-content:space-around;align-items:center;font-size:70px;margin:35px 0}
.meta{font-size:35px;line-height:1.7}footer{font-size:18px;margin-top:25px;color:#555}
</style><main><header>乗車券　　普通列車</header><div class="route"><span>東京</span><span>→</span><span>横浜</span></div>
<div class="meta">経由：東海道線<br>12月9日　10:30 発<br>普通　自由席</div>
<footer>TEST ONLY · SYNTHETIC QA IMAGE · NOT VALID FOR TRAVEL</footer></main>'''

def main():
    ROOT.mkdir(parents=True, exist_ok=True)
    (ROOT/'normal.html').write_text(HTML, encoding='utf-8')
    with sync_playwright() as p:
        browser=p.chromium.launch(executable_path='/usr/bin/chromium')
        page=browser.new_page(viewport={'width':1100,'height':850},device_scale_factor=1)
        page.goto((ROOT/'normal.html').as_uri());page.evaluate('document.fonts.ready')
        page.locator('main').screenshot(path=str(ROOT/'normal.png'))
        labeled=HTML.replace('<span>東京</span><span>→</span><span>横浜</span>','<span>東京 発</span><span>→</span><span>横浜 着</span>')
        (ROOT/'normal-labeled.html').write_text(labeled,encoding='utf-8');page.goto((ROOT/'normal-labeled.html').as_uri());page.evaluate('document.fonts.ready');page.locator('main').screenshot(path=str(ROOT/'normal-labeled.png'))
        explicit=HTML.replace('<span>東京</span><span>→</span><span>横浜</span>','<div style="font-size:52px;line-height:1.6">出発駅：東京<br>到着駅：横浜</div>')
        (ROOT/'normal-fields.html').write_text(explicit,encoding='utf-8');page.goto((ROOT/'normal-fields.html').as_uri());page.evaluate('document.fonts.ready');page.locator('main').screenshot(path=str(ROOT/'normal-fields.png'))
        no=HTML.replace('東京','虹の村').replace('横浜','星の町').replace('東海道線','架空線')
        (ROOT/'no-match.html').write_text(no,encoding='utf-8');page.goto((ROOT/'no-match.html').as_uri());page.evaluate('document.fonts.ready')
        page.locator('main').screenshot(path=str(ROOT/'no-match.png'))
        for name,title,route,meta in [('amount-only','乗車券','東京 → 230円区間','大人　1名<br>発行駅：横浜<br>普通列車'),('admission','入場券','東京駅','発売駅：横浜<br>列車には乗車できません<br>当日限り有効')]:
            html=HTML.replace('乗車券　　普通列車',title).replace('<span>東京</span><span>→</span><span>横浜</span>',route).replace('経由：東海道線<br>12月9日　10:30 発<br>普通　自由席',meta)
            (ROOT/(name+'.html')).write_text(html,encoding='utf-8');page.goto((ROOT/(name+'.html')).as_uri());page.evaluate('document.fonts.ready');page.locator('main').screenshot(path=str(ROOT/(name+'.png')))
        browser.close()
    im=Image.open(ROOT/'normal.png').convert('RGB')
    ImageEnhance.Contrast(im).enhance(.12).save(ROOT/'low-contrast.png')
    im.rotate(12,resample=Image.Resampling.BICUBIC,expand=True,fillcolor='white').save(ROOT/'rotated.png')
    im.resize((250,round(im.height*.25)),Image.Resampling.LANCZOS).save(ROOT/'small.png')
    Image.new('RGB',(1000,600),'white').save(ROOT/'unreadable.png')
    rows=[]
    for name in ['normal','normal-labeled','normal-fields','low-contrast','rotated','small','no-match','unreadable','amount-only','admission']:
        path=ROOT/(name+'.png')
        pair=['東京',None] if name=='amount-only' else [None,None] if name in ['no-match','unreadable','admission'] else ['東京','横浜']
        rows.append({'name':name,'file':path.name,'expected_pair':pair, 'forbid_concrete_route':name in ['amount-only','admission'], 'expected_text_pair':['虹の村','星の町'] if name=='no-match' else None, 'sha256':hashlib.sha256(path.read_bytes()).hexdigest(),'size':Image.open(path).size,'test_only':True})
    (ROOT/'manifest.json').write_text(json.dumps({'provenance':'Reproducible synthetic QA-only images; no real ticket or private data. Normal fixture is representative neutral typography, not an authentic JR facsimile. Negative no-match names are fictional. White unreadable tests empty-image fallback.', 'fixtures':rows},ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    print(json.dumps(rows,ensure_ascii=False))
if __name__=='__main__':main()
