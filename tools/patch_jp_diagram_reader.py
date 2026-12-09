#!/usr/bin/env python3
"""Add a native, large-type itinerary reader to the original JP React diagram.

The export has no Next source checkout. This explicit-anchor patch is reproducible
against its existing page chunk (after patch_diagram_preview.py/v2.py). It never
rewrites index.html, history, station-preview or picker code. Include the adjacent
jp-diagram-reader.css after original-readability.css in the host page.
"""
from pathlib import Path
import sys

path = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(__file__).resolve().parents[1] / '_next/static/chunks/app/page-26001aa893165ba5-lite-map-v1.js'
s = path.read_text()
if 'data-jp-diagram-reader' in s:
    print('JP diagram reader already applied:', path)
    raise SystemExit(0)

def replace(old, new):
    global s
    if s.count(old) != 1:
        raise SystemExit('Non-unique JP diagram anchor; no file written: ' + old[:160])
    s = s.replace(old, new, 1)

replace('[f,g]=(0,a.useState)(!1),x=(0,a.useRef)(1);',
        '[f,g]=(0,a.useState)(!1),[jtrReader,jtrSetReader]=(0,a.useState)(!1),x=(0,a.useRef)(1);')
replace('className:["auto-route-diagram",f?"is-expanded":""].filter(Boolean).join(" "),',
        'className:["auto-route-diagram",f?"is-expanded":"",jtrReader?"has-jp-reader":""].filter(Boolean).join(" "),')
reader = '''(0,l.jsxs)("details",{className:"jp-diagram-reader","data-jp-diagram-reader":"",open:jtrReader,onToggle:event=>jtrSetReader(event.currentTarget.open),children:[(0,l.jsxs)("summary",{children:[(0,l.jsx)("strong",{children:"大字逐站清單"}),(0,l.jsx)("span",{className:"jp-reader-summary-note",children:jtrReader?"收起 · 顯示原線路圖":"展開 · 點站名睇車站地圖"})]}),(0,l.jsxs)("div",{className:"jp-reader-body",children:[(0,l.jsx)("p",{className:"jp-reader-help",children:"按行程順序向下捲動；點任何一站，查看車站位置。清單不會改動路線或縮放。"}),(0,l.jsx)("ol",{className:"jp-reader-stations","aria-label":"行程全部車站，按乘車順序",children:s.points.map((point,index)=>(0,l.jsx)("li",{children:(0,l.jsxs)("button",{type:"button",className:"jp-reader-station","data-jp-reader-station":point.name,"data-station-preview-trigger":point.id,"data-jp-reader-id":point.id,style:{"--jp-reader-line":point.color},onClick:event=>jtrDiagramPreviewV1(point,event),children:[(0,l.jsx)("span",{className:"jp-reader-number","aria-hidden":"true",children:index+1}),(0,l.jsxs)("span",{className:"jp-reader-station-content",children:[(0,l.jsx)("span",{className:"jp-reader-role",children:"origin"===point.kind?"上車站":"destination"===point.kind?"落車站":"transfer"===point.kind?"轉車站":"沿途車站"}),(0,l.jsx)("strong",{className:"jp-reader-name",children:point.name}),(0,l.jsx)("span",{className:"jp-reader-line",children:point.company+" · "+point.line}),point.transfer&&(0,l.jsxs)("span",{className:"jp-reader-transfer",children:[(0,l.jsx)("strong",{children:point.transfer.from.line+" → "+point.transfer.to.line}),(0,l.jsx)("span",{children:point.transfer.sameName?"站內步行約 "+Math.round(point.transfer.distanceM)+" 米":"由 "+point.transfer.from.name+" 步行約 "+Math.round(point.transfer.distanceM)+" 米"})]}),null!==t&&point.legIndex===t&&(0,l.jsx)("span",{className:"jp-reader-current",children:"目前路段"}),(0,l.jsx)("span",{className:"jp-reader-map-affordance",children:"查看車站地圖 →"})]})]})},point.key))})]})]}),'''
replace(']}),(0,l.jsx)("div",{ref:o,className:"auto-route-viewport",',
        ']}),' + reader + '(0,l.jsx)("div",{ref:o,className:"auto-route-viewport",')
path.write_text(s)
print('Patched JP diagram reader:', path)
