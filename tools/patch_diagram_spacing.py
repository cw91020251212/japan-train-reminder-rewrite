#!/usr/bin/env python3
"""Reflow the original zoomable route canvas as its actual row labels wrap.
Uses CSS layout pixels (offsetHeight), not screen pixels after zoom/pinch. The
same derived point centers feed the names, dot, track, walking and line labels.
Never adjust the chosen zoom, history, route data or map identity on remeasure.
"""
import sys
from pathlib import Path
p=Path(sys.argv[1]) if len(sys.argv)>1 else next((Path(__file__).resolve().parents[1]/'_next/static/chunks/app').glob('page-*-lite-map-v1.js'))
s=p.read_text()
if 'jtrRowSizes' in s:print('Diagram spacing already installed');sys.exit(0)
def replace(before,after):
    global s
    assert s.count(before)==1,before
    s=s.replace(before,after,1)
replace('},event.currentTarget)},s=(0,a.useMemo)(()=>(function(e){var n,t,l,a,i,r;let s=[],o=[],d=e.legs[0];', '},event.currentTarget)},jtrBase=(0,a.useMemo)(()=>(function(e){var n,t,l,a,i,r;let s=[],o=[],d=e.legs[0];')
anchor='})(n),[n]),o=(0,a.useRef)(null),d=(0,a.useRef)(null),c=Math.min(520,Math.max(190,s.contentHeight+10))'
layout='''[jtrRowSizes,jtrSetRowSizes]=(0,a.useState)(null),s=(0,a.useMemo)(()=>{
  if(jtrRowSizes?.key!==n.key||jtrRowSizes.values.length!==jtrBase.points.length)return jtrBase;
  const heights=jtrRowSizes.values, points=[]; let bottom=4;
  jtrBase.points.forEach((p,i)=>{const h=heights[i];const top=Math.max(bottom+h/2,i?points[i-1].top+p.top-jtrBase.points[i-1].top:p.top);points.push({...p,top});bottom=top+h/2+5});
  return {...jtrBase,points,contentHeight:Math.ceil(Math.max(jtrBase.contentHeight,bottom+5)),legs:jtrBase.legs.map(leg=>({...leg,startTop:points[leg.startIndex]?.top??leg.startTop,endTop:points[leg.endIndex]?.top??leg.endTop}))};
},[jtrBase,jtrRowSizes,n.key])'''
replace(anchor,'})(n),[n]),'+layout+',o=(0,a.useRef)(null),d=(0,a.useRef)(null),c=Math.min(520,Math.max(190,s.contentHeight+10))')
old='(0,a.useLayoutEffect)(()=>{let e=eZ(Math.min(1,(c-10)/Math.max(1,s.contentHeight)));p(e),h(e)},[c,s.contentHeight,n.key]);'
measure='''(0,a.useLayoutEffect)(()=>{
  const view=o.current;if(!view)return;const rows=[...view.querySelectorAll(".auto-route-row")];if(!rows.length)return;
  function measure(){const values=rows.map(el=>el.offsetHeight);if(values.some(height=>height<=0))return;jtrSetRowSizes(prev=>prev?.key===n.key&&prev.values.length===values.length&&values.every((height,i)=>prev.values[i]===height)?prev:{key:n.key,values})}
  measure();if(typeof ResizeObserver!=="function"){window.addEventListener("resize",measure);return()=>window.removeEventListener("resize",measure)}
  const observer=new ResizeObserver(measure);rows.forEach(row=>observer.observe(row));return()=>observer.disconnect();
},[n.key,jtrBase]);
(0,a.useLayoutEffect)(()=>{const fit=eZ(Math.min(1,(Math.min(520,Math.max(190,jtrBase.contentHeight+10))-10)/Math.max(1,jtrBase.contentHeight)));h(fit)},[n.key]);
(0,a.useLayoutEffect)(()=>{p(eZ(Math.min(1,(c-10)/Math.max(1,s.contentHeight))))},[c,s.contentHeight]);'''
replace(old,measure)
p.write_text(s);print('Installed measured diagram spacing')
