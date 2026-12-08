#!/usr/bin/env python3
"""Narrow, idempotent JSX patch; no entry HTML, history, GPS or selection edits."""
from pathlib import Path
import sys
import subprocess
ROOT = Path(__file__).resolve().parents[1]
p = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / '_next/static/chunks/app/page-26001aa893165ba5-lite-map-v1.js'
s = p.read_text()
if 'jtrDiagramPreviewV1' in s:
    print('Diagram preview patch already applied')
    subprocess.run([sys.executable, str(ROOT / 'tools/patch_diagram_preview_v2.py'), str(p)], check=True)
    raise SystemExit(0)


def replace(old, new):
    global s
    count = s.count(old)
    if count != 1:
        raise SystemExit(f'Expected one diagram anchor; found {count}: {old[:100]}')
    s = s.replace(old, new, 1)

# Exact row IDs resolve the source line/index; cropped/reversed route rows only
# use positional coordinates from their own baseLine, never a station-name search.
helper = '''jtrDiagramPreviewV1=(point,event)=>{let id=point.transfer&&point.transfer.sameName&&n.legs[point.legIndex]?.option.origin.id===point.transfer.to.id?point.transfer.to.id:point.id,row=eI.get(id),line=row&&row.pathId?A(row.pathId):null,coord=line&&Number.isInteger(row.lineIndex)?line.stations[row.lineIndex]:null;if(!coord){for(let leg of n.legs){let index=leg.rows.findIndex(item=>item.id===id);if(index>=0){row=leg.rows[index];line=leg.option.baseLine;coord=line.stations[index];break}}}window.JTRStationPreview?.open({id:row?.id||id,name:row?.name||point.name,company:row?.company||point.company,line:row?.line||point.line,pathId:row?.pathId,lineIndex:row?.lineIndex,lat:coord?.lat,lng:coord?.lng,color:point.color,tracks:line?.vertices?[line.vertices]:[]},event.currentTarget)}'''
replace('function eY(e){let{route:n,activeLegIndex:t=null,onChangeOrigin:i,onChangeDestination:r}=e,s=',
        'function eY(e){let{route:n,activeLegIndex:t=null,onChangeOrigin:i,onChangeDestination:r}=e,' + helper + ',s=')
replace('let t=e[e.length-1],l=t?"transfer"===n.kind||"transfer"===t.kind||n.transfer||t.transfer?58:38:0;',
        'let t=e[e.length-1],l=t?"transfer"===n.kind||"transfer"===t.kind||n.transfer||t.transfer?76:48:0;')
replace('return(0,l.jsxs)("div",{className:["auto-route-row","is-".concat(e.kind),',
        'return(0,l.jsxs)("button",{type:"button","data-station-preview-trigger":e.id,"aria-label":"查看車站位置："+e.name+" · "+e.company+" · "+e.line,onClick:event=>jtrDiagramPreviewV1(e,event),className:["auto-route-row","is-".concat(e.kind),')

# Pass exact station row identities from the active diagram into the SVG only.
replace('(eW,{line:th,here:', '(eW,{line:th,stationRows:nK?nK.rows:tu&&tu.pathId?S(tu.pathId):[],here:')
svghelper = '''jtrSvgPreview=(index,event)=>{let coord=o.stations[index],row=jtrRows[index];if(!coord)return;window.JTRStationPreview?.open({id:row?.id,name:coord.name,company:row?.company,line:row?.line,pathId:row?.pathId,lineIndex:row?.lineIndex,lat:coord.lat,lng:coord.lng,color:row?eu(row.company,row.line):"#12645d",tracks:o.vertices?[o.vertices]:[]},event.currentTarget)}'''
replace('let{line:o,here:d,nextIndex:c,destinationIndex:u,chainage:h,officialRouteIds:m=[]}=e,[p,f]=',
        'let{line:o,stationRows:jtrRows=[],here:d,nextIndex:c,destinationIndex:u,chainage:h,officialRouteIds:m=[]}=e,' + svghelper + ',[p,f]=')
replace('role:"img","aria-label":"路線地圖",children:', 'role:"group","aria-label":"路線地圖；點車站查看位置",children:')
# Hit overlays are last in SVG so endpoint/special station marks work identically.
replace('r:9,className:"line-map-here"})]}),',
        'r:9,className:"line-map-here"}),(R?R.stations:S.stations).map((point,index)=>(0,l.jsx)("g",{role:"button",tabIndex:0,"data-station-preview-trigger":jtrRows[index]?.id||index,"aria-label":"查看車站位置："+o.stations[index].name,onClick:event=>jtrSvgPreview(index,event),onKeyDown:event=>{if(event.key==="Enter"||event.key===" "){event.preventDefault();jtrSvgPreview(index,event)}},children:(0,l.jsx)("circle",{cx:point.x,cy:point.y,r:11,fill:"transparent",stroke:"transparent",strokeWidth:10})},"preview-"+index))]}),')
replace('T&&(0,l.jsxs)("span",{"data-map-here-label":T,children:["現在 ",T]})',
        'T&&(0,l.jsxs)(null!==d?"button":"span",{type:null!==d?"button":void 0,"data-station-preview-trigger":null!==d?jtrRows[d]?.id||d:void 0,onClick:null!==d?event=>jtrSvgPreview(d,event):void 0,"data-map-here-label":T,children:["現在 ",T]})')
replace('L&&(0,l.jsxs)("span",{children:["下一站 ",L]})',
        'L&&(0,l.jsxs)("button",{type:"button","data-station-preview-trigger":jtrRows[c]?.id||c,onClick:event=>jtrSvgPreview(c,event),children:["下一站 ",L]})')
replace('E&&(0,l.jsxs)("span",{children:["目的地 ",E]})',
        'E&&(0,l.jsxs)("button",{type:"button","data-station-preview-trigger":jtrRows[u]?.id||u,onClick:event=>jtrSvgPreview(u,event),children:["目的地 ",E]})')
# A 44px station list avoids overlapping SVG dots on narrow phones and is keyboard usable.
replace('F&&(0,l.jsx)("p",{className:"official-geometry-note",children:"N02 2025（加工資料）：',
        '(0,l.jsxs)("details",{className:"diagram-station-list",children:[(0,l.jsx)("summary",{children:"全部車站位置（點站查看）"}),(0,l.jsx)("div",{children:o.stations.map((station,index)=>(0,l.jsx)("button",{type:"button","data-station-preview-trigger":jtrRows[index]?.id||index,onClick:event=>jtrSvgPreview(index,event),children:station.name},"station-preview-"+index))})]}),F&&(0,l.jsx)("p",{className:"official-geometry-note",children:"N02 2025（加工資料）：')

# Failure-diagram points also retain their exact source identities.
replace('o.push({name:l[n].name,endpoint:0===e,index:n})',
        'o.push({id:l[n].id,pathId:l[n].pathId,lineIndex:l[n].lineIndex,name:l[n].name,endpoint:0===e,index:n})')
replace('function eX(e){let{line:n,role:t}=e;return',
        'function eX(e){let{line:n,role:t}=e,jtrFailurePreview=(point,event)=>{let row=eI.get(point.id),line=row?.pathId?A(row.pathId):null,coord=row?e5(row):null;window.JTRStationPreview?.open({id:point.id,name:point.name,company:n.company,line:n.line,pathId:point.pathId,lineIndex:point.lineIndex,lat:coord?.lat,lng:coord?.lng,color:n.color,tracks:line?.vertices?[line.vertices]:[]},event.currentTarget)};return')
replace('(0,l.jsxs)("li",{className:e.endpoint?"is-endpoint":"",children:',
        '(0,l.jsxs)("li",{role:"button",tabIndex:0,"data-station-preview-trigger":e.id,"aria-label":"查看車站位置："+e.name+" · "+n.company+" · "+n.line,onClick:event=>jtrFailurePreview(e,event),onKeyDown:event=>{if(event.key==="Enter"||event.key===" "){event.preventDefault();jtrFailurePreview(e,event)}},className:e.endpoint?"is-endpoint":"",children:')
p.write_text(s)
print(f'Patched diagram JSX only: {p}')
subprocess.run([sys.executable, str(ROOT / 'tools/patch_diagram_preview_v2.py'), str(p)], check=True)
