#!/usr/bin/env python3
"""Merge the isolated sourced service supplement before planner caches initialize.

Requires chuo-service-supplement.js loaded synchronously before app chunks.
Read-current/write-current; validates syntax and unchanged host marker counts.
"""
from pathlib import Path
import subprocess
import sys
ROOT = Path(__file__).resolve().parents[1]
HOST = ROOT/'_next/static/chunks/app/page-26001aa893165ba5-lite-map-v1.js'
OLD = 'var N=t(1118),k=t(7261);t(7505);let I=null;'
NEW = 'var N=t(1118),k=t(7261);/* JTR_CHUO_CATALOG_V1 */if(window.JTRChuoServiceSupplement){N=window.JTRChuoServiceSupplement.mergeCatalog(N);k=window.JTRChuoServiceSupplement.mergeLines(k)}t(7505);let I=null;'
MARKERS = ['function jtrJourneyMapPayloadV1(', 'function jtrJourneyMapLegsV1(', 'jtrDiagramPreviewV1=', 'jtrSvgPreview=']

def main():
    path=Path(sys.argv[1]) if len(sys.argv)>1 else HOST
    text=path.read_text()
    if 'JTR_CHUO_CATALOG_V1' in text:
        if text.count(NEW)!=1 or OLD in text:raise SystemExit('Partial/conflicting Chuo hook; no write')
        print('Chuo catalog hook already applied:',path);return
    if text.count(OLD)!=1:raise SystemExit('Expected one exact catalog initialization; no write')
    before={marker:text.count(marker) for marker in MARKERS}
    if before[MARKERS[0]]!=1 or before[MARKERS[1]]!=1:raise SystemExit('Host journey integration markers missing; no write')
    patched=text.replace(OLD,NEW,1)
    assert before=={marker:patched.count(marker) for marker in MARKERS}
    subprocess.run(['node','--check'],input=patched,text=True,check=True)
    if path.read_text()!=text:raise SystemExit('Host changed during validation; no write')
    path.write_text(patched)
    print('Applied Chuo catalog hook; all host journey markers unchanged:',path)
if __name__=='__main__':main()
