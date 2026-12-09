#!/usr/bin/env python3
"""Bridge the ORIGINAL JP watch to a private ephemeral feed; no UI/alert changes.

Run after patch_journey_map_payload.py. Embeds journey-live-feed.js in the page
bundle so async Next loading cannot miss the feed installer; loading the standalone
file before map consumers is also safe (installer is idempotent). No HTML edits.
"""
from pathlib import Path
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[1]
HOST = ROOT / '_next/static/chunks/app/page-26001aa893165ba5-lite-map-v1.js'
MARKER = '/* JTR_ORIGINAL_WATCH_BRIDGE_V1 */'

# Exact original watch options, alert update and lifecycle remain in place.
PATCHES = [
    ('n9.current=window.setTimeout(()=>n3(!0),45e3)',
     'n9.current=window.setTimeout(()=>{if(document.querySelector("[data-station-preview][open] [data-journey-live]")){a();return}n3(!0)},45e3)'),
    ('ti=(0,a.useRef)(()=>{});tl.current=ek;',
     'ti=(0,a.useRef)(()=>{}),jtrLiveSessionV1=(0,a.useRef)(null);tl.current=ek;'),
    ('function t_(){tn.current+=1,',
     'function t_(){window.__JTRLiveFeedV1.stop(jtrLiveSessionV1.current),jtrLiveSessionV1.current=null,tn.current+=1,'),
    ('let s=tn.current;if(!navigator.geolocation)return void tQ(s,{code:1});',
     'let s=tn.current,jtrLiveTokenV1=window.__JTRLiveFeedV1.begin(nv?String(nv.key):n?.option?String(n.option.key):nK?.option?String(nK.option.key):"");jtrLiveSessionV1.current=jtrLiveTokenV1;if(!navigator.geolocation)return void tQ(s,{code:1});'),
    ('s===tn.current&&ee(document.visibilityState)&&tJ(ea(tt.current,{nowMs:Date.now()},a,i,2),a,i,r)',
     's===tn.current&&(window.__JTRLiveFeedV1.tick(jtrLiveTokenV1),ee(document.visibilityState)&&tJ(ea(tt.current,{nowMs:Date.now()},a,i,2),a,i,r))'),
    ('n=>{s===tn.current&&(eX("精度 ".concat(Math.round(n.coords.accuracy)," 公尺")),e&&eO(null),tZ(a,i,r,{lat:n.coords.latitude,lng:n.coords.longitude,accuracyM:n.coords.accuracy,atMs:n.timestamp},Date.now()))}',
     'n=>{if(s!==tn.current)return;const jtrPreviousGoodV1=tt.current.lastGood;eX("精度 ".concat(Math.round(n.coords.accuracy)," 公尺")),e&&eO(null),tZ(a,i,r,{lat:n.coords.latitude,lng:n.coords.longitude,accuracyM:n.coords.accuracy,atMs:n.timestamp},Date.now());window.__JTRLiveFeedV1.fix(jtrLiveTokenV1,{lat:n.coords.latitude,lng:n.coords.longitude,accuracy:n.coords.accuracy,ts:n.timestamp,source:"gps"},ee(document.visibilityState)&&!tt.current.estimated&&tt.current.lastFixAtMs===n.timestamp&&tt.current.lastGood!==jtrPreviousGoodV1,Date.now(),document.visibilityState==="visible")}'),
    ('function tQ(e,n){if(e!==tn.current)return;eX(null),',
     'function tQ(e,n){if(e!==tn.current)return;window.__JTRLiveFeedV1.error(jtrLiveSessionV1.current,n?.code);eX(null),'),
    ('jtrDirectJourneyMapV1(nK.option,nK.rows,!1):null;let tR=',
     'jtrDirectJourneyMapV1(nK.option,nK.rows,!1):null;(0,a.useEffect)(()=>{window.__JTRLiveFeedV1.select(jtrSelectedJourneyV1?.key||"")},[jtrSelectedJourneyV1?.key]);let tR='),
]


LIVE_CALLBACK = next(new for old,new in PATCHES if old.startswith('n=>{s===tn.current'))
LEGACY_CALLBACK = LIVE_CALLBACK.replace(',source:"gps"', '').replace(',Date.now(),document.visibilityState==="visible")}', ')}')
END_MARKER = '/* JTR_ORIGINAL_WATCH_BRIDGE_END_V1 */'


def main():
    path = Path(sys.argv[1]) if len(sys.argv) > 1 else HOST
    text = path.read_text()
    installer = (ROOT / 'journey-live-feed.js').read_text()
    if MARKER in text:
        if text.count(LEGACY_CALLBACK) == 1 and text.count(LIVE_CALLBACK) == 0:
            text = text.replace(LEGACY_CALLBACK, LIVE_CALLBACK, 1)
        if not text.startswith(MARKER + '\n') or text.count(MARKER) != 1 or text.count(END_MARKER) != 1 or any(text.count(new) != 1 for _, new in PATCHES):
            raise SystemExit('Incomplete live-feed bridge; no file written')
        # Refresh the embedded installer if standalone implementation changes.
        end = text.index(END_MARKER)
        next_text = MARKER + '\n' + installer + '\n' + text[end:]
        if next_text == path.read_text():
            print('Original-watch live feed already applied:', path)
            return
        text = next_text
    else:
        if END_MARKER in text or '__JTRLiveFeedV1' in text:
            raise SystemExit('Unexpected partial live-feed bridge; no file written')
        for old, new in PATCHES:
            if text.count(old) != 1:
                raise SystemExit('Expected exactly one lifecycle anchor; no file written: ' + old[:120])
            text = text.replace(old, new, 1)
        text = MARKER + '\n' + installer + '\n' + END_MARKER + '\n' + text
    subprocess.run(['node', '--check'], input=text, text=True, check=True)
    path.write_text(text)
    print('Patched original-watch ephemeral live feed:', path)


if __name__ == '__main__':
    main()
