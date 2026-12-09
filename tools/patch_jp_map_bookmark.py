#!/usr/bin/env python3
"""Optional ?open=jp-map cold entry for the original static export, not a saved ride.

Use normal jp/picker history layers and the same tG() as 地圖自由揀站.
The unmodified root remains the two-region selector. No new permission, GPS
handler, local storage, backend or station selection. Re-running is a no-op.
"""
from pathlib import Path
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[1]
HOST = next((ROOT / '_next/static/chunks/app').glob('page-*-lite-map-v1.js'))
MARK = 'function jtrIsJPMapBookmarkV1()'
PAIRS = [
    ('function nn(){let[e,n]=',
     MARK + '{const p=new URLSearchParams(window.location.search);return p.get("open")==="jp-map"&&p.get("railmap_apply")!=="1"}function nn(){let[e,n]='),
    ('(0,a.useEffect)(()=>{"1"===new URLSearchParams(window.location.search).get("railmap_apply")&&n("jp")},[])',
     '(0,a.useEffect)(()=>{if(jtrIsJPMapBookmarkV1()){if(window.JTRHistory){window.JTRHistory.enter("jp")}else n("jp")}else if("1"===new URLSearchParams(window.location.search).get("railmap_apply"))n("jp")},[])'),
    ('jtrHistoryLayer("picker",nO,e=>nB(e)),(0,a.useEffect)(()=>{if(nv||"idle"!==ek)',
     'jtrHistoryLayer("picker",nO,e=>nB(e));const jtrBookmarkUsedV1=(0,a.useRef)(!1);(0,a.useEffect)(()=>{if(!jtrBookmarkUsedV1.current&&jtrIsJPMapBookmarkV1()){jtrBookmarkUsedV1.current=!0;tG()}},[]);(0,a.useEffect)(()=>{if(nv||"idle"!==ek)'),
]

def main():
    path = Path(sys.argv[1]) if len(sys.argv) > 1 else HOST
    text = path.read_text()
    if MARK in text:
        if any(text.count(new) != 1 for _, new in PAIRS):
            raise SystemExit('Partial Japan map bookmark patch; no file written')
        print('Japan map bookmark already applied')
        return
    for before, after in PAIRS:
        if text.count(before) != 1:
            raise SystemExit('Missing or ambiguous bookmark anchor: ' + before)
        text = text.replace(before, after, 1)
    subprocess.run(['node', '--check'], input=text, text=True, check=True)
    path.write_text(text)
    print('Applied optional Japan map bookmark:', path)

if __name__ == '__main__':
    main()
