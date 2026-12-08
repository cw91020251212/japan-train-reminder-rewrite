#!/usr/bin/env python3
"""Add full catalogued station viewing to failure-diagram JSX only."""
from pathlib import Path
import sys
p = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(__file__).resolve().parents[1] / '_next/static/chunks/app/page-26001aa893165ba5-lite-map-v1.js'
s = p.read_text()
if 'route-failure-all-stations' in s:
    print('Failure station details already applied')
    raise SystemExit(0)

def replace(old,new):
    global s
    if s.count(old)!=1: raise SystemExit('Non-unique diagram anchor: '+old[:100])
    s=s.replace(old,new,1)
replace('endpoint:e.name,stations:o,totalStops:l.length,hiddenStops:', 'endpoint:e.name,stations:o,allStations:l,pathId:e.pathId,totalStops:l.length,hiddenStops:')
replace('children:["… 其餘 ",n.hiddenStops," 站"]})]})}function eQ',
        'children:["… 其餘 ",n.hiddenStops," 站"]}),(0,l.jsxs)("details",{className:"route-failure-all-stations diagram-station-list","data-line-path":n.pathId,children:[(0,l.jsx)("summary",{children:"查看此線全部車站"}),(0,l.jsx)("div",{children:(n.allStations||[]).map((station,index)=>(0,l.jsx)("button",{type:"button","data-station-preview-trigger":station.id,"data-station-id":station.id,"aria-label":"查看車站位置："+station.name+" · "+n.company+" · "+n.line,onClick:event=>jtrFailurePreview(station,event),children:station.name},station.id||index))})]})]})}function eQ')
p.write_text(s)
print('Patched failure diagram full station details:',p)
