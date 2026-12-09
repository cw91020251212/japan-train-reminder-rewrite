#!/usr/bin/env python3
"""Shorten access to the installed journey map in the original static export.

Only React entry actions change. Watcher, alerts, estimator, map and history are
untouched. Exact anchors and node --check fail closed before writing; repeat
runs verify the complete installed patch and leave the bundle byte-identical.
"""
from pathlib import Path
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[1]
HOST = ROOT / '_next/static/chunks/app/page-26001aa893165ba5-lite-map-v1.js'
MARKER = 'function jtrMapQuickActionsV1('

HELPER = '''function jtrMapQuickActionsV1({journey,ready=false,onStart,running=false,preview=true,note="",openLabel="即時行程地圖"}){
  if(!journey)return null;
  return(0,l.jsxs)("div",{className:"jtr-map-quick-actions",children:[
    (running||ready)&&(0,l.jsx)("button",{type:"button",className:"action primary jtr-map-quick","data-jtr-map-quick":running?"open":"start",onClick:event=>running?jtrOpenJourneyMapV1({...journey,proposed:false},0,event):onStart(event.currentTarget),children:running?openLabel:"開始提醒並開地圖"}),
    note&&(0,l.jsx)("p",{className:"jtr-map-quick-note",children:note}),
    preview&&(0,l.jsx)(jtrJourneyMapButtonV1,{journey})
  ]});
}
'''


def main():
    path = Path(sys.argv[1]) if len(sys.argv) > 1 else HOST
    text = path.read_text()
    if MARKER in text:
        required = [MARKER, 'jtrQuickPendingV1=(0,a.useRef)(null)',
                    'onQuickStart:jtrQueueQuickStartV1',
                    'hideJourneyMapButton:!0', 'function jtrQueueQuickStartV1(']
        if any(text.count(anchor) != 1 for anchor in required):
            raise SystemExit('Incomplete quick-access patch; no file written')
        before = text
        legacy_guard = 'if(tl.current!=="gps"||!window.__JTRLiveFeedV1.get().active)return;'
        if text.count(legacy_guard) == 1:
            text = text.replace(legacy_guard, 'if(tl.current!=="gps")return;', 1)
        text = text.replace('preview=true,note=""}){', 'preview=true,note="",openLabel="即時行程地圖"}){', 1)
        text = text.replace('children:running?"即時行程地圖":"開始提醒並開地圖"', 'children:running?openLabel:"開始提醒並開地圖"', 1)
        text = text.replace('journey:jtrSelectedJourneyV1,running:!0,preview:!1}', 'journey:jtrSelectedJourneyV1,running:!0,preview:!1,openLabel:"gps"===ek?"即時行程地圖":"playback"===ek?"行程地圖（示範）":"manual"===ek?"行程地圖（手動報站）":"行程地圖（定位暫停）"}', 1)
        text = text.replace('ref:nQ,children:[(0,l.jsxs)("div",{className:"ride-toolbar",', 'ref:nQ,children:[(0,l.jsx)(jtrJourneyMapButtonV1,{journey:jtrSelectedJourneyV1}),(0,l.jsxs)("div",{className:"ride-toolbar",', 1)
        subprocess.run(['node', '--check'], input=text, text=True, check=True)
        if text != before:
            path.write_text(text)
            print('Updated quick-access compatibility/labels:', path)
            return
        print('Map quick access already installed:', path)
        return

    def one(old, new):
        nonlocal text
        if text.count(old) != 1:
            raise SystemExit('Missing/ambiguous quick-access anchor; no file written: ' + old[:140])
        text = text.replace(old, new, 1)

    one('function eY(e){', HELPER + 'function eY(e){')
    one('activeLegIndex:t=null,onChangeOrigin:i,onChangeDestination:r}=e,',
        'activeLegIndex:t=null,onChangeOrigin:i,onChangeDestination:r,hideJourneyMapButton:jtrHideMapQuickV1=false}=e,')
    one('(0,l.jsx)(jtrJourneyMapButtonV1,{journey:jtrJourneyMapPayloadV1(n,s.points,0,null===t)})',
        '!jtrHideMapQuickV1&&(0,l.jsx)(jtrJourneyMapButtonV1,{journey:jtrJourneyMapPayloadV1(n,s.points,0,null===t)})')
    one('onStart:j,onDiscard:y,onTransfer:b}=e,',
        'onStart:j,onQuickStart:jtrQuickStartV1,onDiscard:y,onTransfer:b}=e,')
    # Only explicitly selected alternatives qualify. Do not use H's legacy
    # first-option fallback to offer a new shortcut or skip the choice list.
    one('H&&(0,l.jsxs)(l.Fragment,{children:[(0,l.jsx)(jtrJourneyMapButtonV1,{journey:jtrDirectJourneyMapV1(H,U?U.rows:H.rows,!0)}),',
        'H&&(0,l.jsxs)(l.Fragment,{children:[')
    one('(0,l.jsxs)("div",{className:"journey-edit",children:',
        'H&&(q.options.length===1||q.options.some(option=>option.key===R))&&(0,l.jsx)(jtrMapQuickActionsV1,{journey:jtrDirectJourneyMapV1(H,U?U.rows:H.rows,!0),ready:_,onStart:trigger=>jtrQuickStartV1(U,trigger),note:H.origin.line+(U&&"warn"===U.startMode?" · 定位可能偏線，會按站序修正。":"")}), (0,l.jsxs)("div",{className:"journey-edit",children:')
    one('let[jtrOverview,jtrSetOverview]=(0,a.useState)(!0),',
        'let jtrQuickPendingV1=(0,a.useRef)(null);let[jtrOverview,jtrSetOverview]=(0,a.useState)(!0),')
    # Use the exact direct onStart callback, adding only an opt-in map intent.
    direct = 'onStart:function(e,n){("gps"!==n||"blocked"!==e.startMode)&&(t_(),tA(),ej(e.option.destination),nz(e),eq(null),eJ(null),tD.current=e.line,tP.current=e.destinationIndex,tK.current="destination","gps"===n?tX(!1,e):"manual"===n?t1(e):tY(e))}'
    one(direct, 'onStart:jtrOriginalDirectStartV1,onQuickStart:jtrQueueQuickStartV1')
    original = direct[len('onStart:'):]
    one('function tX(e,n){', '''function jtrOriginalDirectStartV1(e,n){'''+ original[len('function(e,n){'):] + '''
function jtrQueueQuickStartV1(leg,trigger){
  if("idle"!==ek||!leg||"blocked"===leg.startMode)return;
  jtrQuickPendingV1.current={key:String(leg.option.key),trigger};
  jtrOriginalDirectStartV1(leg,"gps");
}
function jtrTransferQuickStartV1(trigger){
  if("idle"!==ek||"ready"!==tF||!jtrSelectedJourneyV1)return;
  jtrQuickPendingV1.current={key:jtrSelectedJourneyV1.key,trigger};
  tX(!1);
}
function tX(e,n){''')
    # Consume once AFTER the original itinerary history effect. Immediate denied
    # starts, changed selections, or an unmounted component cannot reopen later.
    one('jtrHistoryLayer("screen-saver",n2&&"gps"===ek,e=>n3(e));',
        '''jtrHistoryLayer("screen-saver",n2&&"gps"===ek,e=>n3(e));
(0,a.useEffect)(()=>{
  const pending=jtrQuickPendingV1.current;if(!pending)return;
  jtrQuickPendingV1.current=null;
  if("gps"!==ek||jtrSelectedJourneyV1?.key!==pending.key)return;
  const frame=window.requestAnimationFrame(()=>{
    if(tl.current!=="gps")return;
    const trigger=document.querySelector('[data-jtr-map-quick="open"]')||pending.trigger;
    jtrOpenJourneyMapV1({...jtrSelectedJourneyV1,proposed:false},0,{currentTarget:trigger});
  });
  return()=>window.cancelAnimationFrame(frame);
},[ek,jtrSelectedJourneyV1?.key]);''')
    # Active map remains available even when Back has exposed setup controls.
    one('children:[(nv||"idle"!==ek)&&(0,l.jsx)("button",{type:"button",className:"text-button jtr-itinerary-return",',
        'children:["idle"!==ek&&(0,l.jsx)(jtrMapQuickActionsV1,{journey:jtrSelectedJourneyV1,running:!0,preview:!1,openLabel:"gps"===ek?"即時行程地圖":"playback"===ek?"行程地圖（示範）":"manual"===ek?"行程地圖（手動報站）":"行程地圖（定位暫停）"}),(nv||"idle"!==ek)&&(0,l.jsx)("button",{type:"button",className:"text-button jtr-itinerary-return",')
    one('(0,l.jsx)(eY,{route:nv,activeLegIndex:ny,onChangeOrigin:',
        '"idle"===ek&&(0,l.jsx)(jtrMapQuickActionsV1,{journey:jtrSelectedJourneyV1,ready:"ready"===tF,onStart:jtrTransferQuickStartV1,note:td?.option.origin.line+(td&&"warn"===td.startMode?" · 定位可能偏線，會按站序修正。":"")}),(0,l.jsx)(eY,{route:nv,activeLegIndex:ny,hideJourneyMapButton:!0,onChangeOrigin:')
    subprocess.run(['node', '--check'], input=text, text=True, check=True)
    path.write_text(text)
    print('Installed original React map quick access:', path)


if __name__ == '__main__':
    main()
