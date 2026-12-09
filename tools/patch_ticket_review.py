#!/usr/bin/env python3
"""Adapt the original static export to the local OCR interpreter; no planner or GPS changes."""
import subprocess
import sys
from pathlib import Path
root = Path(__file__).resolve().parents[1]
path = Path(sys.argv[1]) if len(sys.argv) > 1 else root / '_next/static/chunks/app/page-26001aa893165ba5-lite-map-v1.js'
s = path.read_text()
anchors = ['function jtrTicketReadV1(', 'function jtrTicketAcceptV1(', 'data-ticket-review', 'data-ticket-picker-photo', 't.u(939)+"?v=ticket-read-v1"']
def one(old, new):
    global s
    if s.count(old) != 1:
        raise SystemExit('No write: unexpected original OCR anchor '+old[:125])
    s = s.replace(old, new, 1)
if anchors[0] not in s:
    one('new URL(t.p+t.u(939),t.b)','new URL(t.p+t.u(939)+"?v=ticket-read-v1",t.b)')
    one('[nI,nM]=(0,a.useState)(!1),','[nI,nM]=(0,a.useState)(!1),[jtrTicketDraft,jtrSetTicketDraft]=(0,a.useState)(null),jtrCamera=(0,a.useRef)(null),jtrReviewRef=(0,a.useRef)(null),jtrLastReview=(0,a.useRef)(null),jtrAfterReview=(0,a.useRef)(null),')
    a=s.index('async function tz(e){');b=s.index('function tO(e,n){',a)
    one(s[a:b],'''function jtrTicketReadV1(file){return tz(file)}
(0,a.useEffect)(()=>{const h=window.JTRHistory;if(!h)return;return h.bind("ticket-review",open=>{if(open){if(jtrLastReview.current)jtrSetTicketDraft(jtrLastReview.current);else setTimeout(()=>{if(h.layers.at(-1)==="ticket-review")h.back("ticket-review")},0)}else{jtrSetTicketDraft(null);const f=jtrAfterReview.current;jtrAfterReview.current=null;if(f)setTimeout(f,0)}})},[]);
function jtrDropTicketV1(next){jtrLastReview.current=null;jtrSetTicketDraft(null);const h=window.JTRHistory;if(h?.layers.includes("ticket-review")){jtrAfterReview.current=typeof next==="function"?next:null;h.back("ticket-review")}else if(typeof next==="function")next()}
(0,a.useEffect)(()=>{if(jtrTicketDraft){jtrLastReview.current=jtrTicketDraft;window.JTRHistory?.enter("ticket-review",true)}},[jtrTicketDraft]);
(0,a.useEffect)(()=>{if(!jtrTicketDraft||nO||ek!=="idle")return;const id=requestAnimationFrame(()=>{if(jtrReviewRef.current?.isConnected&&jtrReviewRef.current.getClientRects().length)jtrReviewRef.current.scrollIntoView({block:"start",behavior:"instant"})});return()=>cancelAnimationFrame(id)},[jtrTicketDraft,nO,ek]);
async function tz(file){
 if(!file||nC.current||ek!=="idle"||tl.current!=="idle")return;
 const token=new AbortController();nC.current=token;nM(!0);nS(0);jtrDropTicketV1();nk("正在讀取車票。相片只在這部裝置處理。");
 if(nO){nB(!1)}jtrSetOverview(!1);
 try{
  const old=await Z(file,{signal:token.signal,onProgress:({stage,percent})=>{if(nC.current===token&&!token.signal.aborted){nS(percent);nk(stage)}}});
  if(nC.current!==token||token.signal.aborted||tl.current!=="idle")return;
  const api=window.RailTicketParser;if(!api?.parse||!api?.toLegacyMatch||!window.JTRTicketView?.describe)throw new Error("車票格式未能載入。請重新開頁再試；亦可直接在地圖揀站。");
  const parsed=api.parse(old.rawText||"",{stations:N,primaryMatch:old});
  const match=api.toLegacyMatch(parsed);
  jtrSetTicketDraft({parsed,match});nk(null);
 }catch(error){if(nC.current===token){let message=error instanceof Error?error.message:"未能讀取圖片。";if(/could not be decoded|invalid image|unsupported image|decode.*image/i.test(message))message="呢張相未能開啟。可由相簿揀 JPG 或 PNG；如果係 HEIC，可以截圖再揀。";nk(token.signal.aborted?"已取消。原有行程冇改動。":message+" 亦可重影或用地圖揀站。")}}
 finally{if(nC.current===token){nC.current=null;nM(!1);if(n5.current)n5.current.value="";if(jtrCamera.current)jtrCamera.current.value=""}}
}
function jtrTicketAcceptV1(choice){
 if(!jtrTicketDraft||nI||ek!=="idle"||tl.current!=="idle")return;
 let m=jtrTicketDraft.match;
 const d=jtrTicketDraft.parsed, pair=(d.directionChoices||[]).map(s=>s?.stationName);
 if(choice===0||choice===1){if(!Array.isArray(pair)||pair.length!==2||pair.some(s=>typeof s!=="string"||!s)||pair[0]===pair[1])return;m={...m,departureStation:pair[choice],arrivalStation:pair[1-choice],departureStationText:pair[choice],arrivalStationText:pair[1-choice],query:pair[1-choice],selected:null,ticketKind:"destination",requiresRouteVerification:d.ticketKind!=="base-fare"||d.blocked||!!d.reservation?.trainName};}
 if(!m||!m.departureStation&&!m.arrivalStation&&!m.query)return;
 t_();tA();tU();eq(null);n$(null);n_(null);nz(null);nP(null);nF(!1);nH(!1);nB(!1);ej(null);
 ex(m.arrivalStation||m.query||"");nL(m.query||null);nA(m);jtrDropTicketV1();
 nk(m.departureStation&&m.arrivalStation?"已套用票面站名。請核對路線及停站。":"已保留讀到嘅資料，請喺地圖補站。");
}
function jtrTicketReviewV1(){
 if(!jtrTicketDraft)return null;
 const {parsed,match}=jtrTicketDraft,v=window.JTRTicketView.describe(parsed,match),can=!!(match?.departureStation||match?.arrivalStation||match?.query);
 return(0,l.jsxs)("section",{className:"jtr-ticket-review","data-ticket-review":"on",ref:jtrReviewRef,"aria-label":"核對車票",children:[
 (0,l.jsx)("h2",{children:v.title}),(0,l.jsx)("p",{className:"jtr-ticket-guidance",children:v.guidance}),
 v.rows.length>0&&(0,l.jsx)("dl",{children:v.rows.map(([label,value])=>(0,l.jsxs)("div",{children:[(0,l.jsx)("dt",{children:label}),(0,l.jsx)("dd",{children:value})]},label))}),
 ...v.warnings.map((text,i)=>(0,l.jsx)("p",{className:"jtr-ticket-caution",children:text},i)),
 Array.isArray(parsed.directionChoices)&&parsed.directionChoices.length===2&&(0,l.jsxs)("div",{className:"jtr-ticket-directions",children:[(0,l.jsx)("strong",{children:"你今程搭邊個方向？"}),...[0,1].map(i=>(0,l.jsx)("button",{type:"button","data-ticket-direction":String(i),onClick:()=>jtrTicketAcceptV1(i),children:parsed.directionChoices[i].stationName+" → "+parsed.directionChoices[1-i].stationName},i))]}),
 can&&(0,l.jsx)("button",{type:"button",className:"action primary","data-ticket-accept":"on",onClick:jtrTicketAcceptV1,children:"確認，套用站名"}),
 (0,l.jsx)("button",{type:"button",className:can?"secondary":"action primary","data-ticket-map-fallback":"on",onClick:()=>jtrDropTicketV1(()=>{nk(null);tG("origin")}),children:can?"改用地圖揀站":"在地圖揀上落車站"}),
 (0,l.jsxs)("div",{className:"jtr-ticket-retry",children:[(0,l.jsx)("button",{type:"button",onClick:()=>jtrCamera.current?.click(),children:"再影一張"}),(0,l.jsx)("button",{type:"button",onClick:()=>n5.current?.click(),children:"由相簿再揀"}),(0,l.jsx)("button",{type:"button",onClick:()=>{jtrDropTicketV1();nk(null)},children:"唔用呢張"})]}),
 parsed.rawText&&(0,l.jsxs)("details",{"data-ticket-ocr":"review",children:[(0,l.jsx)("summary",{children:"查看辨認原文"}),(0,l.jsx)("pre",{children:parsed.rawText})]})]});
}
''')
    one('children:"已讀到起訖站，但特急行經路線與停站尚未核實；為免誤報，暫不提供此車票的自動提醒。請核對實際班次，再另行設定。"', 'children:u.ticketDetails?(!u.departureStation||!h?"站名未齊，請用地圖補上今程嘅車站。":"票面未能確認列車嘅實際停站，請核對路線再設定提醒。") : "已讀到起訖站，但特急行經路線與停站尚未核實；為免誤報，暫不提供此車票的自動提醒。請核對實際班次，再另行設定。"')
    one('children:"改用轉乘設定"})]});return', 'children:"改用轉乘設定"}),u.ticketDetails&&v&&(0,l.jsx)("button",{type:"button",className:"action primary","data-ticket-complete-map":"on",onClick:u.departureStation?v:x,children:u.departureStation?"在地圖揀落車站":"在地圖揀上車站"})]});return')
    one('jtrPickerOpen=!0}=e,c=', 'jtrPickerOpen=!0,jtrPickPhoto}=e,c=')
    one('(0,l.jsx)("div",{className:"station-map-heading-actions",children:', '(0,l.jsx)("div",{className:"station-map-heading-actions",children:')
    one('(0,l.jsx)("div",{className:"station-map-heading-actions"', 'jtrPickPhoto&&(0,l.jsx)("button",{type:"button",className:"jtr-picker-ticket","data-ticket-picker-photo":"on",onClick:jtrPickPhoto,children:"讀車票"}),(0,l.jsx)("div",{className:"station-map-heading-actions"')
    one('onSelect:tV,onClose:()=>nB(!1)', 'onSelect:tV,jtrPickPhoto:!nI&&ek==="idle"?()=>n5.current?.click():null,onClose:()=>nB(!1)')
    one('collapse:!nI&&!!(nW||nU||nE||nv||nK||e1)','collapse:!nI&&!nN&&!!(nW||nU||nE||nv||nK||e1)')
    one('"idle"===ek&&(0,l.jsxs)(l.Fragment,{children:[(0,l.jsx)(jtrSimpleSecondaryV1,{label:"更改車站', '"idle"===ek&&(0,l.jsxs)(l.Fragment,{children:[jtrTicketReviewV1(),(0,l.jsx)(jtrSimpleSecondaryV1,{label:"更改車站')
    one('className:"home-actions",children:[','className:"home-actions",children:[(0,l.jsx)("button",{className:"secondary","data-ticket-camera":"on",type:"button",disabled:nI,onClick:()=>jtrCamera.current?.click(),children:"影車票"}),')
    one('children:"車票相片"})]}),nI&&','children:"由相簿揀車票"})]}),nI&&')
    one('(0,l.jsx)("input",{ref:n5,type:"file",accept:"image/*",hidden:!0,onChange:e=>{var n;tz(null==(n=e.target.files)?void 0:n[0])}})', '(0,l.jsx)("input",{ref:n5,type:"file",accept:"image/*","data-ticket-library-input":"on",hidden:!0,onChange:e=>jtrTicketReadV1(e.target.files?.[0])}),(0,l.jsx)("input",{ref:jtrCamera,type:"file",accept:"image/*",capture:"environment","data-ticket-camera-input":"on",hidden:!0,onChange:e=>jtrTicketReadV1(e.target.files?.[0])})')
    one('function tV(e){var n;if("idle"!==ek)return;t_()', 'function tV(e){var n;if("idle"!==ek)return;jtrSetTicketDraft(null);t_()')
    one('let e=nC.current;nC.current=null,null==e||e.abort(),t_()', 'let e=nC.current;jtrSetTicketDraft(null);nC.current=null,null==e||e.abort(),t_()')
if any(s.count(i)!=1 for i in anchors): raise SystemExit('Incomplete ticket-review patch, nothing written')
subprocess.run(['node','--check'],input=s,text=True,check=True)
if s!=path.read_text(): path.write_text(s)
print('Ticket review host ready:',path)
