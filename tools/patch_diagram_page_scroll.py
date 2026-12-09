#!/usr/bin/env python3
"""Reapply the inline/expanded gesture split to the published static Japan bundle.

Run after tools/patch_diagram_spacing.py. Keep UI state, route IDs, presses,
keyboard handlers and history intact. No document-level touch listeners.
"""
import argparse
from pathlib import Path

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--root', type=Path, default=Path(__file__).resolve().parents[1])
root = parser.parse_args().root
bundle = root / '_next/static/chunks/app/page-26001aa893165ba5-lite-map-v1.js'
entry = root / 'index.html'


def replace_once(source, before, after):
    if source.count(after) == 1 and before not in source:
        return source
    if source.count(before) != 1 or after in source:
        raise SystemExit(f'Missing or ambiguous patch anchor: {before[:100]}')
    return source.replace(before, after, 1)


replacements = [
    # Normal view is document-sized. Keep the manual 全覽 value (m) and all
    # +/- controls, but do not shrink an entire long journey on first open.
    ('const fit=eZ(Math.min(1,(Math.min(520,Math.max(190,jtrBase.contentHeight+10))-10)/Math.max(1,jtrBase.contentHeight)));h(fit)',
     'h(1)'),
    # Only fullscreen has a bounded scrolling pane and application pinch.
    # Outside fullscreen touch/pinch is native; no app handler runs on drag.
    ('style:{height:"".concat(c,"px")},onTouchStart:b,onTouchMove:N,onTouchEnd:k,onTouchCancel:k,',
     'style:f?{height:"".concat(c,"px")}:void 0,onTouchStart:f?b:void 0,onTouchMove:f?N:void 0,onTouchEnd:f?k:void 0,onTouchCancel:f?k:void 0,'),
    ('d.current.distance>0&&(e.preventDefault(),h(eZ(d.current.scale*(l/d.current.distance))))',
     'd.current.distance>0&&h(eZ(d.current.scale*(l/d.current.distance)))'),
    ('"雙指縮放 \\xb7 拖動睇全程；按「全覽」一次睇晒，或按「全畫面」放大"',
     '"單指上下掃可捲動行程；輕按站名睇地圖。按「全畫面」可單獨睇線路圖。"'),
]
js = bundle.read_text()
for before, after in replacements:
    # The first replacement uses a surrounding unique effect to disambiguate h(1).
    if after == 'h(1)':
        before = '(0,a.useLayoutEffect)(()=>{' + before + '},[n.key]);'
        after = '(0,a.useLayoutEffect)(()=>{' + after + '},[n.key]);'
    js = replace_once(js, before, after)
html = entry.read_text()
for name in [bundle.name, 'jp-diagram-reader.css']:
    html = replace_once(html, name + '?v=trip-reader-v2', name + '?v=diagram-page-scroll-v1')
if bundle.read_text() != js:
    bundle.write_text(js)
if entry.read_text() != html:
    entry.write_text(html)
print('Japan diagram scroll patch present in the bundle and page entry.')
