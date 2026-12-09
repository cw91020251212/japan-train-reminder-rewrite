#!/usr/bin/env python3
"""Patch just the original static React export; preserve other installed patches.

This repo has no JSX source. Each substitution fails closed if its unique anchor
is missing. The ride component still owns the geolocation watch, state and alerts.
"""
import sys
from pathlib import Path
p = Path(sys.argv[1]) if len(sys.argv) > 1 else next((Path(__file__).resolve().parents[1] / '_next/static/chunks/app').glob('page-*-lite-map-v1.js'))
s = p.read_text()
if 'data-jtr-trip-view' in s:
    print('Passenger trip patch already installed'); sys.exit(0)

def one(old, new):
    global s
    if s.count(old) != 1:
        raise SystemExit('Missing or ambiguous trip anchor: '+old[:120])
    s = s.replace(old,new,1)

# Separate the overview from planning controls without unmounting inputs, map
# frames, the route, or the ride. The idle GPS failure panel stays outside any
# visually suppressed area. False states retain the original layout and flows.
one('"main",{className:"app",children:[(nv||', '"main",{className:"app","data-jtr-trip-view":nv&&jtrOverview?"trip":"setup",children:[(nv||')
one('ev&&e1&&(0,l.jsxs)("section",{className:"panel",children:', 'ev&&e1&&(0,l.jsxs)("section",{className:"panel jtr-transfer-planner",children:')
one('nK&&"idle"===ek&&eH&&eV&&(0,l.jsx)("div",{className:"panel",ref:nX,', 'nK&&"idle"===ek&&eH&&eV&&(0,l.jsx)("div",{className:"panel jtr-trip-error",ref:nX,')
one('nZ&&(0,l.jsx)("div",{ref:nY,', 'nZ&&(0,l.jsx)("div",{className:"jtr-setup-journey",ref:nY,')
one('nU&&!nZ&&!nq&&(0,l.jsx)("div",{ref:nY,', 'nU&&!nZ&&!nq&&(0,l.jsx)("div",{className:"jtr-setup-journey",ref:nY,')
# Go to the top only when the user actually applies a route: preview/GPS
# events and browser Forward/Back must never force a scroll.
one('function t3(e){var n,t,l;t_(),', 'function t3(e){var n,t,l;window.requestAnimationFrame(()=>{if(document.querySelector(\'[data-jtr-trip-view="trip"]\')&&!document.querySelector("dialog[open]"))window.scrollTo(0,0)});t_(),')
one('"data-auto-route":"active",children:[(0,l.jsxs)("div",{className:"auto-route-heading",children:[(0,l.jsx)("p",{className:"photo-label",children:"推薦路線"})', '"data-auto-route":"active",children:[(0,l.jsxs)("div",{className:"auto-route-heading",children:[(0,l.jsx)("p",{className:"photo-label",children:"我的行程"})')
header='(0,l.jsxs)("p",{className:"auto-route-title",children:[nv.origin.name," → ",nv.destination.name]})'
one(header,'(0,l.jsxs)("h1",{className:"auto-route-title",children:[nv.origin.name," → ",nv.destination.name]}),td&&(0,l.jsxs)("div",{className:"jtr-action-stop",children:[(0,l.jsx)("span",{className:"jtr-action-label",children:ny<nv.legs.length-1?"轉車站":"落車站"}),(0,l.jsx)("strong",{children:td.option.destination.name}),ny<nv.legs.length-1&&nv.legs[ny+1]&&(0,l.jsxs)("span",{className:"jtr-action-line",children:["轉乘 ",nv.legs[ny+1].option.origin.line]})]})')
# Never leave two vaguely named destructive controls in the itinerary. During
# reminders Back remains non-destructive; explicit Stop is the sole dock action.
one('(0,l.jsx)("button",{className:"text-button",type:"button","data-auto-route":"clear",onClick:()=>{t_(),eI("idle"),tA()},children:"取消"})', '"idle"===ek&&(0,l.jsx)("button",{className:"text-button",type:"button","data-auto-route":"clear",onClick:()=>{t_(),eI("idle"),tA()},children:"取消這條路線"})')
# The application previously placed the *actual* alert after both maps. Keep
# its single original text node, now before the map, with a stable live region.
alert='eV&&"manual"!==ek&&(0,l.jsx)("p",{className:eH?"ride-alert warn":"ride-alert","data-alert":"on",children:eV}),"manual"===ek&&eV&&(0,l.jsx)("p",{className:eH?"ride-alert warn":"ride-alert","data-alert":"on",children:eV}),'
one(alert,'')
source='(0,l.jsx)("p",{className:"ride-source","data-train-source":nK?'
one(source,'(0,l.jsx)("div",{role:"status","aria-live":"polite","aria-atomic":!0,className:"jtr-alert-slot",children:eV&&(0,l.jsx)("p",{className:eH?"ride-alert warn":"ride-alert","data-alert":"on",children:eV})}),'+source)
old='children:nK?"".concat((null==nE?void 0:nE.arrivalTime)?"票面到站時間 ".concat(nE.arrivalTime,"（日本時間），不是實時到站預測。"):"本票沒有逐站班表，不顯示虛構倒數。","位置以").concat(eb.estimated?"上車站、行駛方向及站序推算":"playback"===ek?"示範資料":"前景 GPS","為準。"):lc&&ld?'
new='children:nK?((null==nE?void 0:nE.arrivalTime)?"票面到站時間 "+nE.arrivalTime+"（日本時間）。":"")+("manual"===ek?"位置由你手動報站。":"cover"===ek?"定位已暫停。":"playback"===ek?"位置來自示範，並非實際定位。":eb.estimated?"位置按上車站、方向及站序推算。":"定位時請保持此頁開啟。") :lc&&ld?'
one(old,new)
# A per-browser reading preference, no trip coordinates or route data persisted.
one('t=ne.find(n=>n.id===e);(0,a.useEffect)(()=>{let e=()=>{jtrSetActive', '''[jtrLarge,jtrSetLarge]=(0,a.useState)(!1),t=ne.find(n=>n.id===e);(0,a.useEffect)(()=>{try{const large=localStorage.getItem("jtr.reading.large.v1")==="1";jtrSetLarge(large);document.documentElement.toggleAttribute("data-jtr-large",large)}catch{}},[]);(0,a.useEffect)(()=>{let e=()=>{jtrSetActive''')
back='(0,l.jsx)("span",{children:t.label}),(0,l.jsx)("button",{type:"button",className:"place-switch"'
one(back,'(0,l.jsx)("span",{children:t.label}),(0,l.jsx)("button",{type:"button",className:"jtr-type-button","aria-label":"特大字","aria-pressed":jtrLarge,onClick:()=>{const large=!jtrLarge;jtrSetLarge(large);document.documentElement.toggleAttribute("data-jtr-large",large);try{localStorage.setItem("jtr.reading.large.v1",large?"1":"0")}catch{}},children:"特大字"}),(0,l.jsx)("button",{type:"button",className:"place-switch"')
one('"返回上一頁":"返回地區選擇",children:"‹"','"返回上一頁":"返回地區選擇",children:"‹ 返回"')
# Preserve all map/photo options, but put tap-to-pick first in both DOM and
# visual order, and leave alternative input paths immediately underneath.
start=s.index('(0,l.jsxs)("div",{className:"home-actions",children:[')
free=s.index('(0,l.jsx)("button",{className:"text-button map-free",',start)
stop=s.index(',nI&&(0,l.jsx)("button",{className:"text-button cancel-ocr"',free)
secondary, primary=s[start:free-1],s[free:stop]
one(s[start:stop],primary+','+secondary)
one('children:"揀站設定行程，沿途查看站序同轉乘。"','children:"先喺地圖點上車站同落車站。"')
one('className:"text-button journey-transfer","data-journey-transfer":"on",type:"button",onClick:b,children:"試吓轉線"','className:"action primary journey-transfer","data-journey-transfer":"on",type:"button",onClick:b,children:"查看轉車路線"')
p.write_text(s)
print('Installed passenger trip/layout patch:',p)
