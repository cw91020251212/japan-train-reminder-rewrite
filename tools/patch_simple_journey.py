#!/usr/bin/env python3
"""Simplify the original static host; never replace picker, maps or GPS internals.

Each substitution is unique, all work stays in memory until syntax validation.
Re-runs verify installed anchors and are byte-identical. Optional argv[1] is a
host bundle for reproduction/QA; no HTML, CSS loading or other patch is applied.
"""
from pathlib import Path
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[1]
HOST = ROOT / '_next/static/chunks/app/page-26001aa893165ba5-lite-map-v1.js'
MARK = 'function jtrSimpleSecondaryV1('
HELPERS = '''function jtrSimpleSecondaryV1({children,label="其他操作",collapse=true}){
  return collapse?(0,l.jsxs)("details",{className:"simple-secondary",children:[(0,l.jsx)("summary",{children:label}),children]}):children;
}
function jtrSimpleProposalReadyV1(route){
  const leg=route?.legs?.[0];
  return !!leg&&!!leg.line&&Number.isInteger(leg.destinationIndex)&&leg.destinationIndex>=0&&leg.destinationIndex<leg.line.stations.length&&leg.rows?.length===leg.line.stations.length&&("auto"===leg.startMode||"warn"===leg.startMode);
}
function jtrSimpleProposalV1({route,index,onApply,onStart}){
  const ready=jtrSimpleProposalReadyV1(route),journey=jtrJourneyMapPayloadV1(route,jtrJourneyMapPointsV1(route).points,0,true);
  return(0,l.jsxs)("article",{className:"simple-route-proposal",children:[
    (0,l.jsxs)("h3",{children:[index===0?"路線 1":"路線 "+(index+1)," · ",eD(route)===0?"直達":"轉 "+eD(route)+" 次"]}),
    (0,l.jsx)("ol",{className:"simple-route-summary",children:route.legs.map((leg,i)=>(0,l.jsxs)("li",{children:[
      (0,l.jsx)("strong",{children:leg.option.origin.company+" · "+leg.option.origin.line}),
      (0,l.jsx)("span",{children:leg.option.origin.name+" → "+leg.option.destination.name}),
      route.transfers[i]&&(0,l.jsx)("span",{className:"simple-route-walk",children:"轉乘 "+route.transfers[i].to.line+(route.transfers[i].distanceM>0?" · 步行約 "+Math.round(route.transfers[i].distanceM)+" 米":"")})
    ]},leg.option.key+":"+i))}),
    (0,l.jsx)("p",{className:"note tight simple-route-count",children:(journey?.stops?.length?"全程 "+journey.stops.length+" 站（連上落車站）":"乘搭 "+route.totalStops+" 個站距")+(route.walkingM>0&&route.transfers.length>1?" · 共步行約 "+Math.round(route.walkingM)+" 米":"")}),
    !route.alertable&&(0,l.jsx)("p",{className:"journey-warn",children:"有路段不足兩站，該段不能提前兩站提醒。"}),
    (0,l.jsx)("p",{className:"note tight",children:"按所列各站停車路線；特急請先核對實際停站。"}),
    (0,l.jsx)("button",{type:"button",className:"action primary auto-route-apply","data-auto-route":String(index),"data-simple-route-start":ready?route.key:void 0,onClick:event=>ready?onStart(route,event.currentTarget):onApply(route),children:ready?"選這條路線・開始提醒並開地圖":"用這條路線（先核對／預覽）"}),
    (0,l.jsx)(jtrJourneyMapButtonV1,{journey})
  ]});
}
'''


def main():
    path = Path(sys.argv[1]) if len(sys.argv) > 1 else HOST
    text = path.read_text()
    if MARK in text:
        required = [MARK, 'function jtrSimpleProposalReadyV1(', 'function jtrSimpleProposalStartV1(',
                    'data-simple-route-start', 'jtrSimpleFirstEntry.current=!0', 'box.top-top-8',
                    'jtrSimpleAutoTransferV1=(0,a.useRef)("")', '?v=simple-journey-v1&',
                    'jtrSimpleProposalPendingV1=(0,a.useRef)(null)',
                    'className:"note tight simple-route-count"',
                    'window.JTRHistory.enter("jp");window.JTRHistory.enter("itinerary")',
                    'n?.code===1&&(jtrQuickPendingV1.current=null,jtrSimpleProposalPendingV1.current=null)',
                    'if(ek==="idle"&&tl.current==="gps")return;',
                    'children:"選其他路線"',
                    '!nv&&!nZ&&nK&&"idle"===ek&&(0,l.jsx)(jtrJourneyMapButtonV1,{journey:jtrSelectedJourneyV1})']
        if any(text.count(anchor) != 1 for anchor in required):
            raise SystemExit('Incomplete simple-journey patch; no file written')
        subprocess.run(['node', '--check'], input=text, text=True, check=True)
        print('Simple journey already installed:', path)
        return

    def one(old, new):
        nonlocal text
        if text.count(old) != 1:
            raise SystemExit('Missing/ambiguous simple-journey anchor; no file written: ' + old[:160])
        text = text.replace(old, new, 1)

    # Root's existing Japan button owns entry intent. A retained Japan component
    # consumes it only on first mount; Back/return never starts a blank picker.
    one('function e7(){var e,n,t,i,r,s,o,d,c,u,h,m,p,g,x,j,y,k,I,M,w,F,el,es,ed,ec,eu,eh,em,ep,ef;',
        'function e7({jtrSimpleEntry=false}={}){var e,n,t,i,r,s,o,d,c,u,h,m,p,g,x,j,y,k,I,M,w,F,el,es,ed,ec,eu,eh,em,ep,ef;')
    one('[jtrLarge,jtrSetLarge]=(0,a.useState)(!1),t=ne.find',
        '[jtrLarge,jtrSetLarge]=(0,a.useState)(!1),jtrSimpleFirstEntry=(0,a.useRef)(!1),t=ne.find')
    one('children:(0,l.jsx)(e7,{})', 'children:(0,l.jsx)(e7,{jtrSimpleEntry:jtrSimpleFirstEntry.current})')
    one(':n(e.id)},children:[(0,l.jsx)("strong",{children:e.label})',
        ':(()=>{if(!jtrSeen)jtrSimpleFirstEntry.current=!0;if(window.JTRHistory?.reminderActive){window.JTRHistory.enter("jp");window.JTRHistory.enter("itinerary")}else n(e.id)})()},children:[(0,l.jsx)("strong",{children:e.id==="jp"?"日本・地圖揀站":e.label})')
    one('!jtrBookmarkUsedV1.current&&jtrIsJPMapBookmarkV1()',
        '!jtrBookmarkUsedV1.current&&(jtrSimpleEntry||jtrIsJPMapBookmarkV1())')
    one('?v=journey-map-v1&', '?v=simple-journey-v1&')
    one('function eY(e){', HELPERS+'function eY(e){')

    # Direct matcher still owns exact options and stop proof. Never use the
    # legacy first-option fallback when there are genuine alternatives.
    one('H=null!=(i=null!=(t=q.options.find(e=>e.key===R))?t:q.options[0])?i:null;',
        'H=null!=(i=null!=(t=q.options.find(e=>e.key===R))?t:q.options.length===1?q.options[0]:null)?i:null;let jtrSimpleAutoTransferV1=(0,a.useRef)("");(0,a.useEffect)(()=>{const key=JSON.stringify([q.originName,q.destinationName,m,p]);if(f!=="map"||u.requiresRouteVerification||!b||q.options.length||!q.originName||!q.destinationName||q.originName===q.destinationName||jtrSimpleAutoTransferV1.current===key)return;jtrSimpleAutoTransferV1.current=key;b()},[f,u.requiresRouteVerification,q.originName,q.destinationName,q.options.length,m,p,b]);')
    one('children:"邊段？"', 'children:"選你乘搭的路線"')
    # Existing lower GPS button remains only the incomplete/readiness recovery
    # action; the selected ready direct route has one original combined action.
    one('!q.failure&&(0,l.jsxs)(l.Fragment,{children:[(0,l.jsx)("button",{className:_?',
        '!q.failure&&!_&&(0,l.jsxs)(l.Fragment,{children:[(0,l.jsx)("button",{className:_?')
    one('(0,l.jsxs)("div",{className:"journey-edit",children:[',
        '(0,l.jsxs)("details",{className:"journey-edit simple-secondary",children:[(0,l.jsx)("summary",{children:"更改上車／落車站"}),')
    demo='U&&(0,l.jsx)("button",{className:"text-button journey-demo","data-ticket-start":"demo",type:"button",onClick:()=>j(U,"demo"),children:"示範"}),(0,l.jsxs)("details",{className:"journey-more",children:[(0,l.jsx)("summary",{children:"更多"}),'
    one(demo, '(0,l.jsxs)("details",{className:"journey-more simple-secondary",children:[(0,l.jsx)("summary",{children:"其他方式／示範"}),U&&(0,l.jsx)("button",{className:"text-button journey-demo","data-ticket-start":"demo",type:"button",onClick:()=>j(U,"demo"),children:"示範"}),')

    # Apply exact original proposal first. Only after the state updater has
    # committed matching route + original readiness may the original GPS start
    # run. A ref blocks rapid taps and consumes intent once, including denial.
    one('let jtrQuickPendingV1=(0,a.useRef)(null);',
        'let jtrQuickPendingV1=(0,a.useRef)(null),jtrSimpleProposalPendingV1=(0,a.useRef)(null);')
    one('function jtrQueueQuickStartV1(leg,trigger){\n  if("idle"!==ek||!leg||"blocked"===leg.startMode)return;',
        'function jtrQueueQuickStartV1(leg,trigger){\n  if("idle"!==ek||tl.current!=="idle"||jtrQuickPendingV1.current||!leg||"blocked"===leg.startMode)return;')
    one('function jtrTransferQuickStartV1(trigger){\n  if("idle"!==ek||"ready"!==tF||!jtrSelectedJourneyV1)return;',
        'function jtrTransferQuickStartV1(trigger){\n  if("idle"!==ek||tl.current!=="idle"||jtrQuickPendingV1.current||"ready"!==tF||!jtrSelectedJourneyV1)return;')
    one('function tX(e,n){', '''function jtrSimpleProposalStartV1(route,trigger){
  if(ek!=="idle"||tl.current!=="idle"||jtrSimpleProposalPendingV1.current||jtrQuickPendingV1.current||!tC.some(candidate=>candidate===route)||!jtrSimpleProposalReadyV1(route))return;
  tq();jtrSimpleProposalPendingV1.current={key:route.key,trigger};t3(route);
}
(0,a.useEffect)(()=>{
  const pending=jtrSimpleProposalPendingV1.current;if(!pending)return;
  jtrSimpleProposalPendingV1.current=null;
  if(ek!=="idle"||nv?.key!==pending.key||tF!=="ready")return;
  jtrTransferQuickStartV1(pending.trigger);
},[nv?.key,tF,ek]);
function tX(e,n){''')
    # New formal alert already on screen, but under the sticky region bar:
    # expose its first line without forcing navigation or chasing user scroll.
    one('ti.current=()=>tX(!0);let t5=', '''ti.current=()=>tX(!0);(0,a.useEffect)(()=>{
      if(!eV||ek==="idle"||document.visibilityState!=="visible")return;
      const raf=window.requestAnimationFrame(()=>{
        if(document.querySelector("dialog[open]"))return;
        const alert=nQ.current?.querySelector("[data-alert]"),bar=document.querySelector(".place-bar");
        if(!alert||!bar)return;
        const box=alert.getBoundingClientRect(),top=bar.getBoundingClientRect().bottom;
        if(box.top<top+4&&box.bottom>top&&box.top>=-box.height)window.scrollBy({top:box.top-top-8,behavior:"instant"});
      });return()=>window.cancelAnimationFrame(raf);
    },[eV,ek]);let t5=''')
    # tA is also used by edit/reset/discard; cancel unconsumed start intent.
    one('function tA(){e2(!1),', 'function tA(){jtrSimpleProposalPendingV1.current=null;e2(!1),')
    # The proposal effect starts GPS in the same commit that selected nv. The
    # older map effect still sees idle for that commit: retain its one-shot
    # intent until the next GPS commit, but never retain an immediate denial.
    one('const pending=jtrQuickPendingV1.current;if(!pending)return;\n  jtrQuickPendingV1.current=null;',
        'const pending=jtrQuickPendingV1.current;if(!pending)return;\n  if(ek==="idle"&&tl.current==="gps")return;\n  jtrQuickPendingV1.current=null;')
    one('function tQ(e,n){if(e!==tn.current)return;window.__JTRLiveFeedV1.error(jtrLiveSessionV1.current,n?.code);eX(null),',
        'function tQ(e,n){if(e!==tn.current)return;window.__JTRLiveFeedV1.error(jtrLiveSessionV1.current,n?.code);eX(null),n?.code===1&&(jtrQuickPendingV1.current=null,jtrSimpleProposalPendingV1.current=null),')

    # Replace recommendation/hidden alternative chooser with comparable exact
    # summaries. Original route builder, data-auto-route indexes and t3 stay.
    begin='(0,l.jsxs)("div",{className:"panel auto-route-picker","data-auto-route":"options",children:['
    end=',!nv&&!na&&!nt&&ne&&ev&&!tT&&'
    pos=text.index(begin)
    stop=text.index(end,pos)
    old=text[pos:stop]
    new='(0,l.jsxs)("div",{className:"panel auto-route-picker simple-route-options","data-auto-route":"options",children:[(0,l.jsxs)("h2",{className:"auto-route-title",children:[ne.name," → ",ev.name]}),tC.map((route,index)=>(0,l.jsx)(jtrSimpleProposalV1,{route,index,onApply:t3,onStart:jtrSimpleProposalStartV1},route.key))]})'
    one(old,new)

    # Keep the single active map opener; remove the duplicate at ride top.
    one('ref:nQ,children:[(0,l.jsx)(jtrJourneyMapButtonV1,{journey:jtrSelectedJourneyV1}),', 'ref:nQ,children:[')
    one('!nv&&nK&&"idle"===ek&&(0,l.jsx)(jtrJourneyMapButtonV1,{journey:jtrSelectedJourneyV1})',
        '!nv&&!nZ&&nK&&"idle"===ek&&(0,l.jsx)(jtrJourneyMapButtonV1,{journey:jtrSelectedJourneyV1})')
    reset='(0,l.jsx)("button",{className:"ride-reset",type:"button",onClick:t8,children:"重置"})'
    one(reset,'(0,l.jsx)(jtrSimpleSecondaryV1,{label:"其他操作",children:'+reset+'})')
    itinerary='(0,l.jsx)("button",{type:"button",className:"text-button jtr-itinerary-return","data-jtr-itinerary-back":jtrOverview?"back":"show",onClick:()=>{window.JTRHistory?jtrOverview?window.JTRHistory.back("itinerary"):window.JTRHistory.enter("itinerary"):jtrSetOverview(!jtrOverview)},"data-jtr-reminder-active":"idle"!==ek?"on":void 0,children:jtrOverview?"← 返回設定（保留行程）":"idle"!==ek?"提醒仍進行中 · 返回目前行程":"查看目前行程"})'
    one(itinerary,'(0,l.jsx)(jtrSimpleSecondaryV1,{label:"設定／返回（保留行程）",collapse:jtrOverview,children:'+itinerary+'})')

    # Existing setup header, file input and callbacks stay mounted; when an
    # endpoint/route exists it becomes one native secondary disclosure.
    start=text.index('(0,l.jsxs)("header",{className:"top",children:[(0,l.jsxs)("div",{className:"top-heading"')
    finish=text.index(',ts&&!nD&&',start)
    header=text[start:finish]
    input_start=text.index('!nZ&&!(nU&&!nq)&&(0,l.jsxs)("div",{className:"panel",children:[')
    input_finish=text.index(',ev&&(0,l.jsxs)("section",{className:"confirm",ref:n8,',input_start)
    legacy_input=text[input_start:input_finish]
    one(legacy_input+',','')
    one(header,'(0,l.jsx)(jtrSimpleSecondaryV1,{label:"更改車站／車票／設定",collapse:!nI&&!!(nW||nU||nE||nv||nK||e1),children:(0,l.jsxs)(l.Fragment,{children:['+header+','+legacy_input+']})})')
    one('ev&&(0,l.jsxs)("section",{className:"confirm",ref:n8,',
        'ev&&!nv&&(!e1||!ne)&&(0,l.jsxs)("section",{className:"confirm",ref:n8,')
    one('"data-auto-route":"clear",onClick:()=>{t_(),eI("idle"),tA()},children:"取消這條路線"',
        '"data-auto-route":"clear",onClick:()=>{const origin=nv.origin;t_(),eI("idle"),tA(),e2(!0),nn(origin)},children:"選其他路線"')
    # The legacy ready dock duplicates selected-route GPS. Keep its original
    # demo callback under native disclosure; incomplete legacy paths stay as is.
    gps='(0,l.jsx)("button",{className:"watching"===tF?"action primary live":"action primary",type:"button","data-gps":tF,"aria-pressed":"watching"===tF,disabled:"ready"!==tF,onClick:function(){tX(!1)},children:"開始提醒"})'
    one(gps,'!nv&&'+gps)
    one('className:"dock",children:"idle"===ek?(0,l.jsxs)(l.Fragment,{children:[',
        'className:"dock",children:"idle"===ek?(0,l.jsxs)(jtrSimpleSecondaryV1,{label:"其他方式／示範",collapse:!!nv,children:[')

    subprocess.run(['node', '--check'], input=text, text=True, check=True)
    path.write_text(text)
    print('Installed simple journey:', path)


if __name__ == '__main__':
    main()
