#!/usr/bin/env python3
"""Reproducible fare bridge for the GitHub Pages export, after patch_ticket_review."""
import subprocess
import sys
from pathlib import Path

root = Path(__file__).resolve().parents[1]
path = Path(sys.argv[1]) if len(sys.argv) > 1 else root / '_next/static/chunks/app/page-26001aa893165ba5-lite-map-v1.js'
original = s = path.read_text()
marker = 'function jtrFareCardV1('


def one(old, new):
    global s
    if s.count(old) != 1:
        raise SystemExit('No write: unexpected fare anchor '+old[:150])
    s = s.replace(old, new, 1)


if marker not in s:
    one('function e7(){', 'const jtrFareCatalogV1=e1,jtrFareValidateV1=e3,jtrFareCoordinatesV1=e5;function e7(){')
    one('jtrGeminiPanel=(0,a.useRef)(null),', 'jtrGeminiPanel=(0,a.useRef)(null),[jtrFareRef,jtrSetFareRef]=(0,a.useState)(null),[jtrFareTables,jtrSetFareTables]=(0,a.useState)(null),[jtrFarePassenger,jtrSetFarePassenger]=(0,a.useState)("adult"),')
    one('function jtrTicketReadV1(file){return tz(file)}', '''function jtrTicketReadV1(file){return tz(file)}
(0,a.useEffect)(()=>{if(!jtrFareRef?.usable||!window.JTRTicketFare)return;let active=true;window.JTRTicketFare.datasets().then(t=>{if(active)jtrSetFareTables(t)});return()=>{active=false}},[!!jtrFareRef?.usable]);
function jtrUseFareV1(draft){
 const ref=window.JTRTicketFare?.bindReference(draft?.parsed,draft?.lookup);jtrSetFareRef(ref||null);
 jtrSetFarePassenger(ref?.passenger||"adult");return ref;
}
function jtrMapPointV1(row){
 const xy=row&&jtrFareCoordinatesV1(row);return xy?{...xy,id:row.id,ids:[row.id],name:row.name,company:row.company,line:row.line}:null;
}
function jtrFareOriginV1(ref){
 if(!ref?.usable)return null;
 if(nW)return window.JTRTicketFare?.mapRow(nW,jtrFareCatalogV1)?nW:null;
 if(nU||!ref.operator||!ref.origin)return null;
 const candidates=N.filter(row=>row.company===ref.operator&&row.name===ref.origin&&row.pathId&&row.lineIndex!=null);
 return candidates.length===1?jtrMapPointV1(candidates[0]):null;
}
function jtrFareChooseV1(from,row){
 if(ek!=="idle"||tl.current!=="idle"||nI||nO)return;
 const pick=jtrFareValidateV1({origin:from,destination:jtrMapPointV1(row)});
 if(!pick?.origin||!pick.destination)return;
 tV(pick);
 requestAnimationFrame(()=>document.querySelector("[data-ticket-fare-status]")?.scrollIntoView({block:"nearest"}));
}
function jtrFareGroupsV1(heading,entries,origin,key){
 if(!entries.length)return null;
 const groups=new Map();for(const row of entries){const k=row.line+(row.direction?" · "+row.direction:"");if(!groups.has(k))groups.set(k,[]);groups.get(k).push(row)}
 return (0,l.jsxs)("section",{children:[(0,l.jsx)("h3",{children:heading}),...[...groups].map(([label,rows])=>(0,l.jsxs)("div",{children:[(0,l.jsx)("h4",{children:label}),(0,l.jsx)("ul",{children:rows.map((row,i)=>{const children=[row.name," · ",window.JTRTicketFare.yen(row.yen),row.last&&row.yen<=jtrFareRef.yen?" · 最遠":"",row.yen>jtrFareRef.yen?" · 差 "+window.JTRTicketFare.yen(row.yen-jtrFareRef.yen):""];return (0,l.jsx)("li",{children:row.row&&origin?(0,l.jsxs)("button",{type:"button","data-ticket-fare-choice":key,onClick:()=>jtrFareChooseV1(origin,row.row),children}):(0,l.jsxs)("span",{children})},i)})})]},label))]});
}
function jtrFareCardV1(){
 const ref=jtrFareRef,api=window.JTRTicketFare;if(!ref||!api||ek!=="idle"||jtrTicketDraft)return null;
 const from=jtrFareOriginV1(ref),actual=nW?.id===from?.id?nW:null,s=api.compare(ref,actual,nU,jtrFareCatalogV1,jtrFareTables||[],jtrFarePassenger),kind=s.kind;
 const usableOrigin=from&&!ref.mixed&&(!ref.operator||from.company===ref.operator)&&(!ref.origin||from.name===ref.origin)&&(!ref.bound||ref.bound.company===from.company&&ref.bound.name===from.name&&ref.bound.ids.some(id=>from.ids.includes(id)))?from:null;
 const lookup=api.lookupFor(ref,nW||null);const q=lookup?.passenger===jtrFarePassenger?lookup:null;
 const local=usableOrigin&&jtrFareTables?api.localOptions(ref,usableOrigin,jtrFareCatalogV1,jtrFareTables,jtrFarePassenger):[];
 const suggested=q?.entries.map(row=>{const station=api.suggestionStation(row,q.company,jtrFareCatalogV1),pick=jtrMapPointV1(station),price=usableOrigin&&pick&&api.compare(ref,usableOrigin,pick,jtrFareCatalogV1,jtrFareTables||[],jtrFarePassenger);return {...row,row:station,yen:price?.kind==="short"||price?.kind==="within"?price.fare:row.yen}})||[];
 const official=kind==="short"||kind==="within",estimate=kind.startsWith("estimate-"),short=kind.endsWith("short");
 const label=kind==="waiting"?(nU?"揀上車站，核對今程車費":usableOrigin?"揀落車站，核對今程車費":"揀上落車站，核對今程車費"):kind==="unknown"?(!jtrFareTables?"正在讀取本地車資…":"呢程暫未有可核對嘅車資"):kind==="reference"?"":null;
 return(0,l.jsxs)("section",{className:"jtr-fare-card","aria-label":"車票同今程車費",children:[
 (0,l.jsxs)("div",{className:"jtr-fare-title",children:[(0,l.jsx)("h2",{children:"票面車費 "+api.yen(ref.yen)}),(0,l.jsx)("button",{type:"button",onClick:()=>jtrSetFareRef(null),"aria-label":"移除票價","data-ticket-fare-clear":"on",children:"移除票價"})]}),
 ref.usable&&(ref.passenger?(0,l.jsx)("p",{className:"jtr-fare-basis",children:ref.passenger==="child"?"小童紙票":"成人紙票"}):(0,l.jsxs)("label",{className:"jtr-fare-basis",children:["按紙票比較：",(0,l.jsxs)("select",{"data-ticket-fare-passenger":"on",value:jtrFarePassenger,onChange:event=>jtrSetFarePassenger(event.currentTarget.value),children:[(0,l.jsx)("option",{value:"adult",children:"成人"}),(0,l.jsx)("option",{value:"child",children:"小童"})]})]})),
 (0,l.jsxs)("div",{role:"status","aria-live":"polite","data-ticket-fare-status":kind,children:[label&&(0,l.jsx)("p",{children:label}),(official||estimate)&&(0,l.jsxs)(l.Fragment,{children:[(0,l.jsxs)("p",{className:"jtr-fare-verdict",children:[estimate?"Gemini 查價：":"",nU?.name," ",api.yen(s.fare)," · ",short?"差 "+api.yen(s.gap):"票價足夠"]}),(0,l.jsx)("a",{href:s.source,target:"_blank",rel:"noopener noreferrer",children:estimate?"睇官方來源核對":"官方紙票車資"})]})]}),
 ref.usable&&kind==="waiting"&&(0,l.jsx)("button",{type:"button",className:"secondary","data-ticket-fare-map":"on",onClick:()=>tG(nU&&!nW?"origin":nW?"destination":"origin"),children:nU?"在地圖確認上車站":"在地圖揀站"}),
 (local.length>0||suggested.length>0)&&(0,l.jsxs)("details",{"data-ticket-fare-options":"on",children:[(0,l.jsx)("summary",{children:local.length?"睇夠車費嘅站":"睇 Gemini 查到嘅站"}),
 jtrFareGroupsV1("已核對：夠車費嘅站",local.map(row=>({...row,row})),usableOrigin,"official"),
 jtrFareGroupsV1("Gemini 建議 · 選站前睇來源",suggested,usableOrigin,"gemini"),
 q&&(0,l.jsxs)("p",{children:["查價日期 "+q.date+" · ",q.sources.map((source,i)=>(0,l.jsx)("a",{href:source,target:"_blank",rel:"noopener noreferrer",children:"官方來源 "+(i+1)},source))]})]})]});
}
''')
    one('const text=view?.readGeminiText?.(box?.value);', 'const {raw:text,lookup}=view?.splitGemini?.(box?.value)||{};')
    one('jtrSetTicketDraft({parsed,match,source:"gemini"});', 'jtrSetTicketDraft({parsed,match,lookup,source:"gemini"});')
    one('ex(m.arrivalStation||m.query||"");nL(m.query||null);nA(m);jtrDropTicketV1();','jtrUseFareV1(jtrTicketDraft);ex(m.arrivalStation||m.query||"");nL(m.query||null);nA(m);jtrDropTicketV1();')
    one('children:"確認，套用站名"','children:parsed.fareUse?"確認票價及上車站":"確認，套用站名"')
    one('onClick:()=>jtrDropTicketV1(()=>{nk(null);tG("origin")}),children:can?"改用地圖揀站":"在地圖揀上落車站"','onClick:()=>{const ref=jtrUseFareV1(jtrTicketDraft);if(ref?.usable){tA();tU();eq(null);n$(null);n_(null);nA(null);nL(null);ex("");ej(null)}jtrDropTicketV1(()=>{nk(null);tG("origin")})},children:parsed.fareUse?"保留票價，在地圖揀站":can?"改用地圖揀站":"在地圖揀上落車站"')
    one('children:"呢份文字由 Gemini 提供。請對返原票，核對車站同方向，先套用站名。"','children:"Gemini 讀票：請對照原票核對。"')
    one('(0,l.jsx)("p",{className:"jtr-ticket-guidance",children:v.guidance}),','v.guidance&&(0,l.jsx)("p",{className:"jtr-ticket-guidance",children:v.guidance}),')
    one('nE?.jtrGeminiSource?(nA(null),n$(e.origin)):', 'jtrFareRef?.usable?(e.origin&&(nA(null),n$(e.origin),jtrSetFareRef(window.JTRTicketFare.rememberOrigin(jtrFareRef,e.origin,jtrFareCatalogV1)))):nE?.jtrGeminiSource?(nA(null),n$(e.origin)):')
    one('nV(e),nB(!0)}function tV(e){','nV(jtrFareRef?.usable&&!nW?"origin":e),nB(!0)}function tV(e){')
    one('function tV(e){var n;if("idle"!==ek)return;jtrClearGeminiV1();','function tV(e){var n;if("idle"!==ek)return;if(jtrFareRef?.usable&&nG==="destination"&&nW?.company===e.origin?.company&&nW?.line===e.origin?.line&&e.origin?.ids.some(id=>nW.ids.includes(id)))e={...e,origin:nW};jtrClearGeminiV1();')
    one('let e=nC.current;jtrClearGeminiV1();','let e=nC.current;jtrSetFareRef(null);jtrClearGeminiV1();')
    one('function tO(e,n){n$(e.point)', 'function tO(e,n){jtrSetFareRef(null);n$(e.point)')
    one('jtrTicketReviewV1(),(0,l.jsx)(jtrSimpleSecondaryV1,','jtrTicketReviewV1(),jtrFareCardV1(),(0,l.jsx)(jtrSimpleSecondaryV1,')
    one('children:"去 Gemini 貼上指示，再附加已遮好資料嘅車票相。複製佢嘅文字回覆，返呢頁貼上。"','children:"喺 Gemini 貼上指示同車票相。複製完整回覆（票面原文同車資查詢），返呢度貼上。"')
    one('請貼上 Gemini 回覆嘅純文字，唔好貼相片、程式碼或空白內容。','請貼上 Gemini 嘅文字回覆。')
    one('children:"貼上 Gemini 回覆"','children:"貼上 Gemini 讀票及車資回覆"')
    one('children:"核對車票資料"','children:"核對車票及車費"')
    one('children:"免費 Gemini 需登入，有用量限制。由你決定係咪喺 Gemini 將相片交畀 Google，本站唔會自動傳相。遮好姓名、訂位編號、付款資料同 QR／條碼先上傳。"','children:"Gemini 要登入。上傳前遮住姓名、訂位編號、付款資料同 QR 碼。"')
    # Show the same ordinary-fare selection copy whether OCR was local or pasted.
    one('children:"已套用票面站名。請對照今程實際乘搭嘅路線同停站。"','children:u.ticketDetails?.fareUse?"在地圖確認今程上落車站。":"揀返今程實際路線同停站。"')
    one('children:u.ticketDetails?(!u.departureStation||!h?"站名未齊，請用地圖補上今程嘅車站。":"票面未能確認列車嘅實際停站，請核對路線再設定提醒。")', 'children:u.ticketDetails?(!u.departureStation||!h?"在地圖補齊上落車站。":"請核對路線同停站。")')
if s.count(marker) != 1:
    raise SystemExit('Incomplete fare bridge')
subprocess.run(['node','--check'],input=s,text=True,check=True)
if s != original:
    path.write_text(s)
print('Ticket fare bridge ready:',path)
