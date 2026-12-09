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
anchors += ['function jtrGeminiReviewV1(', 'function jtrGeminiPanelV1(', '"data-ticket-gemini":"on"']
if anchors[-1] not in s:
    one('jtrAfterReview=(0,a.useRef)(null),', 'jtrAfterReview=(0,a.useRef)(null),jtrGeminiPanel=(0,a.useRef)(null),[jtrGeminiError,jtrSetGeminiError]=(0,a.useState)(""),')
    one('function tV(e){var n;if("idle"!==ek)return;jtrSetTicketDraft(null);t_()', 'function tV(e){var n;if("idle"!==ek)return;jtrClearGeminiV1();jtrLastReview.current=null;jtrSetTicketDraft(null);t_()')
    one('(null==nE?void 0:nE.departureStation)&&(null==(n=e.origin)?void 0:n.name)!==nE.departureStation||n$(e.origin)', 'nE?.jtrGeminiSource?(nA(null),n$(e.origin)):(null==nE?void 0:nE.departureStation)&&(null==(n=e.origin)?void 0:n.name)!==nE.departureStation||n$(e.origin)')
    one('let e=nC.current;jtrSetTicketDraft(null);nC.current=null,null==e||e.abort(),t_()', 'let e=nC.current;jtrClearGeminiV1();jtrLastReview.current=null;jtrSetTicketDraft(null);nC.current=null,null==e||e.abort(),t_()')
    one('message+" 亦可重影或用地圖揀站。"', 'message+" 可以重影、改用 Gemini，或者用地圖揀站。"')
    one('if(!m||!m.departureStation&&!m.arrivalStation&&!m.query)return;', 'if(!m||!m.departureStation&&!m.arrivalStation&&!m.query)return;\n if(jtrTicketDraft.source==="gemini")m={...m,jtrGeminiSource:true,requiresRouteVerification:true};')
    one('onChooseDestination:v,onStart:j', 'onChooseDestination:v,onGeminiRoute:jtrVerifyGemini,onStart:j')
    one('if(u.requiresRouteVerification)return(0,l.jsxs)("section",', '''if(u.requiresRouteVerification&&u.jtrGeminiSource)return(0,l.jsxs)("section",{className:"panel ticket-journey","data-ticket-journey":"on",children:[
 (0,l.jsxs)("h2",{className:"journey-stations","data-journey-stations":"on",children:[(0,l.jsx)("span",{children:"上車站 "+(u.departureStation||"未讀到")})," → ",(0,l.jsx)("span",{children:"落車站 "+(h||"未選")})]}),
 (0,l.jsx)("p",{className:"journey-warn",children:"已套用票面站名。請對照今程實際乘搭嘅路線同停站。"}),
 jtrVerifyGemini&&q.options.length>0&&u.ticketDetails?.ticketKind==="base-fare"&&!u.trainName&&(0,l.jsx)("button",{type:"button",className:"action primary","data-ticket-gemini-route":"on",onClick:jtrVerifyGemini,children:"核對路線及停站"}),
 b&&(0,l.jsx)("button",{type:"button",className:"secondary","data-ticket-gemini-map":"on",onClick:b,children:"在地圖揀上落車站"})
]});
if(u.requiresRouteVerification)return(0,l.jsxs)("section",''')
    one('onChooseDestination:()=>tG(),onStart:', 'onChooseDestination:()=>tG(),onGeminiRoute:()=>{if(ek==="idle"&&tl.current==="idle")nA(prev=>prev?.jtrGeminiSource&&prev.ticketDetails?.ticketKind==="base-fare"&&!prev.trainName?{...prev,requiresRouteVerification:false}:prev)},onStart:')
    one('onTransfer:()=>{var e,n,t,l;let a=', 'onTransfer:()=>{if(nZ?.jtrGeminiSource){if(ek==="idle"&&tl.current==="idle")tG("origin");return}var e,n,t,l;let a=')
    one('function jtrTicketReviewV1(){', '''function jtrGeminiReviewV1(event){
 event.preventDefault();
 if(nI||nO||nC.current||ek!=="idle"||tl.current!=="idle")return;
 const form=event.currentTarget,box=form.querySelector("[data-ticket-gemini-result]"),view=window.JTRTicketView,api=window.RailTicketParser;
 const text=view?.readGeminiText?.(box?.value);
 if(!text){jtrSetGeminiError("請貼上 Gemini 回覆嘅純文字，唔好貼相片、程式碼或空白內容。");box?.focus();return}
 try{
  const parsed=api.parse(text,{stations:N});
  const match=api.toLegacyMatch(parsed);
  jtrClearGeminiV1();
  jtrSetTicketDraft({parsed,match,source:"gemini"});nk(null);
 }catch{jtrSetGeminiError("未能處理呢段文字。可再複製 Gemini 嘅票面原文，或者用地圖揀站。")}
}
function jtrClearGeminiV1(){
 const panel=jtrGeminiPanel.current;
 if(panel){panel.querySelector("form")?.reset();panel.open=false}
 jtrSetGeminiError("");
}
function jtrOpenGeminiPanelV1(){
 const panel=jtrGeminiPanel.current;if(!panel)return;
 for(let parent=panel.parentElement?.closest("details:not([open])");parent;parent=panel.parentElement?.closest("details:not([open])"))parent.open=true;
 panel.open=true;panel.querySelector("summary")?.focus({preventScroll:true});panel.scrollIntoView({block:"start",behavior:"instant"});
}
function jtrGeminiPanelV1(){
 const view=window.JTRTicketView;
 if(nI||ek!=="idle"||!view?.geminiPrompt)return null;
 return(0,l.jsxs)("details",{className:"jtr-ticket-gemini","data-ticket-gemini":"on",ref:jtrGeminiPanel,children:[
  (0,l.jsx)("summary",{children:"車票讀唔到？用 Gemini"}),
  (0,l.jsxs)("form",{onSubmit:jtrGeminiReviewV1,children:[
   (0,l.jsx)("p",{children:"免費 Gemini 需登入，有用量限制。由你決定係咪喺 Gemini 將相片交畀 Google，本站唔會自動傳相。遮好姓名、訂位編號、付款資料同 QR／條碼先上傳。"}),
   (0,l.jsx)("a",{className:"jtr-gemini-open","data-ticket-gemini-open":"on",href:"https://gemini.google.com/app?hl=zh-HK",target:"_blank",rel:"noopener noreferrer",onClick:event=>{
    const guide=event.currentTarget.parentElement.querySelector("[data-ticket-gemini-manual]");
    try{if(!navigator.clipboard?.writeText){guide.open=true;return}navigator.clipboard.writeText(view.geminiPrompt).catch(()=>{guide.open=true})}catch{guide.open=true}
   },children:"複製指示並開 Gemini ↗"}),
   (0,l.jsx)("p",{children:"去 Gemini 貼上指示，再附加已遮好資料嘅車票相。複製佢嘅文字回覆，返呢頁貼上。"}),
   (0,l.jsxs)("details",{"data-ticket-gemini-manual":"on",children:[(0,l.jsx)("summary",{children:"未複製到？手動複製指示"}),(0,l.jsx)("textarea",{readOnly:true,value:view.geminiPrompt,"aria-label":"Gemini 讀票指示",rows:4})]}),
   (0,l.jsx)("label",{htmlFor:"ticket-gemini-result",children:"貼上 Gemini 回覆"}),
   (0,l.jsx)("textarea",{id:"ticket-gemini-result","data-ticket-gemini-result":"on",rows:4,maxLength:view.maxExternalLength,spellCheck:false,autoComplete:"off",autoCapitalize:"off",placeholder:"長按呢度貼上，唔使打日文"}),
   jtrGeminiError&&(0,l.jsx)("p",{role:"alert","data-ticket-gemini-error":"on",children:jtrGeminiError}),
   (0,l.jsx)("button",{type:"submit","data-ticket-gemini-review":"on",children:"核對車票資料"})
  ]})]});
}
function jtrTicketReviewV1(){''')
    one('(0,l.jsx)("h2",{children:v.title}),(0,l.jsx)("p",{className:"jtr-ticket-guidance",children:v.guidance}),', '(0,l.jsx)("h2",{children:v.title}),jtrTicketDraft.source==="gemini"&&(0,l.jsx)("p",{className:"jtr-ticket-caution","data-ticket-source":"gemini",children:"呢份文字由 Gemini 提供。請對返原票，核對車站同方向，先套用站名。"}),(0,l.jsx)("p",{className:"jtr-ticket-guidance",children:v.guidance}),')
    one('children:"由相簿再揀"}),(0,l.jsx)("button",{type:"button",onClick:()=>{jtrDropTicketV1();nk(null)}', 'children:"由相簿再揀"}),jtrTicketDraft.source!=="gemini"&&(0,l.jsx)("button",{type:"button","data-ticket-gemini-retry":"on",onClick:jtrOpenGeminiPanelV1,children:"改用 Gemini"}),(0,l.jsx)("button",{type:"button",onClick:()=>{jtrDropTicketV1();nk(null)}')
    one('children:"由相簿揀車票"})]}),nI&&', 'children:"由相簿揀車票"})]}),jtrGeminiPanelV1(),nI&&')
if any(s.count(i)!=1 for i in anchors): raise SystemExit('Incomplete ticket-review patch, nothing written')
subprocess.run(['node','--check'],input=s,text=True,check=True)
if s!=path.read_text(): path.write_text(s)
print('Ticket review host ready:',path)
