#!/usr/bin/env python3
"""Use ticket evidence in the original planner; run after patch_ticket_fare.py."""
from pathlib import Path
import subprocess
import sys

root = Path(__file__).resolve().parents[1]
path = Path(sys.argv[1]) if len(sys.argv) > 1 else root / '_next/static/chunks/app/page-26001aa893165ba5-lite-map-v1.js'
initial = s = path.read_text()
marker = 'function jtrUseTicketRouteV2('


def one(old, new):
    global s
    if s.count(old) != 1:
        raise SystemExit('Ticket action anchor missing/ambiguous: ' + old[:140])
    s = s.replace(old, new, 1)


if marker not in s:
    # Reuse the original exact route search without making a second copy of it.
    start = s.index('function(e,n,t){let l=e.departureStation', s.index('function e0('))
    end = s.index('}({...u,departureStation', start) + 1
    matcher = s[start:end].replace('function(e,n,t)', 'function jtrTicketDirectOptionsV2(e,n,t)', 1)
    one(s[start:end] + '({...u,departureStation', 'jtrTicketDirectOptionsV2({...u,departureStation')
    one('function e0(e){', matcher + '\nfunction e0(e){')
    one('[jtrFarePassenger,jtrSetFarePassenger]=(0,a.useState)("adult"),', '[jtrFarePassenger,jtrSetFarePassenger]=(0,a.useState)("adult"),[jtrTicketPreviewPassenger,jtrSetTicketPreviewPassenger]=(0,a.useState)("adult"),')
    one('jtrSetTicketDraft({parsed,match});', 'jtrSetTicketPreviewPassenger("adult");jtrSetTicketDraft({parsed,match});')
    one('jtrSetTicketDraft({parsed,match,lookup,source:"gemini"});', 'jtrSetTicketPreviewPassenger("adult");jtrSetTicketDraft({parsed,match,lookup,source:"gemini"});')
    one('if(!jtrFareRef?.usable||!window.JTRTicketFare)return;', 'if(!(jtrFareRef?.usable||jtrTicketDraft?.parsed?.fareUse)||!window.JTRTicketFare)return;')
    one('[!!jtrFareRef?.usable]);', '[!!jtrFareRef?.usable,!!jtrTicketDraft?.parsed?.fareUse]);')
    one('function jtrFareCardV1(){\n const ref=jtrFareRef,api=window.JTRTicketFare;if(!ref||!api||ek!=="idle"||jtrTicketDraft)return null;\n const from=jtrFareOriginV1(ref),actual=nW?.id===from?.id?nW:null,s=api.compare(ref,actual,nU,jtrFareCatalogV1,jtrFareTables||[],jtrFarePassenger),kind=s.kind;', '''function jtrFareCardV1(reviewRef=null,reviewOrigin=null){
 const ref=reviewRef||jtrFareRef,api=window.JTRTicketFare;if(!ref||!api||ek!=="idle"||!reviewRef&&jtrTicketDraft)return null;
 const from=reviewRef?reviewOrigin:jtrFareOriginV1(ref),actual=!reviewRef&&nW?.id===from?.id?nW:null,passenger=reviewRef?ref.passenger||jtrTicketPreviewPassenger:jtrFarePassenger,s=api.compare(ref,actual,reviewRef?null:nU,jtrFareCatalogV1,jtrFareTables||[],passenger),kind=s.kind;
 const choice=reviewRef?(origin,row)=>jtrUseTicketEndpointsV2(origin,jtrMapPointV1(row)):jtrFareChooseV1;''')
    one('function jtrFareGroupsV1(heading,entries,origin,key){', 'function jtrFareGroupsV1(heading,entries,origin,key,choose,ref){')
    one('row.last&&row.yen<=jtrFareRef.yen?" · 最遠":"",row.yen>jtrFareRef.yen?" · 差 "+window.JTRTicketFare.yen(row.yen-jtrFareRef.yen)', 'row.last&&row.yen<=ref.yen?" · 最遠":"",row.yen>ref.yen?" · 差 "+window.JTRTicketFare.yen(row.yen-ref.yen)')
    one('onClick:()=>jtrFareChooseV1(origin,row.row)', 'onClick:()=>choose(origin,row.row)')
    one('const lookup=api.lookupFor(ref,nW||null);const q=lookup?.passenger===jtrFarePassenger?lookup:null;', 'const lookup=api.lookupFor(ref,reviewRef?from:nW||null);const q=lookup?.passenger===passenger?lookup:null;')
    one('api.localOptions(ref,usableOrigin,jtrFareCatalogV1,jtrFareTables,jtrFarePassenger)', 'api.localOptions(ref,usableOrigin,jtrFareCatalogV1,jtrFareTables,passenger)')
    one('api.compare(ref,usableOrigin,pick,jtrFareCatalogV1,jtrFareTables||[],jtrFarePassenger)', 'api.compare(ref,usableOrigin,pick,jtrFareCatalogV1,jtrFareTables||[],passenger)')
    one('(0,l.jsx)("button",{type:"button",onClick:()=>jtrSetFareRef(null),', '!reviewRef&&(0,l.jsx)("button",{type:"button",onClick:()=>jtrSetFareRef(null),')
    one('value:jtrFarePassenger,onChange:event=>jtrSetFarePassenger(event.currentTarget.value)', 'value:passenger,onChange:event=>(reviewRef?jtrSetTicketPreviewPassenger:jtrSetFarePassenger)(event.currentTarget.value)')
    one('(0,l.jsxs)("div",{role:"status","aria-live":"polite","data-ticket-fare-status":kind,', '!reviewRef&&(0,l.jsxs)("div",{role:"status","aria-live":"polite","data-ticket-fare-status":kind,')
    one('ref.usable&&kind==="waiting"&&', '!reviewRef&&ref.usable&&kind==="waiting"&&')
    one('"data-ticket-fare-options":"on",children:', '"data-ticket-fare-options":"on",open:reviewRef?true:void 0,children:')
    one('return {...row,row:station,yen:price?.kind==="short"||price?.kind==="within"?price.fare:row.yen}})||[];', 'return usableOrigin&&pick&&jtrFareValidateV1({origin:usableOrigin,destination:pick})?{...row,row:station,yen:price?.kind==="short"||price?.kind==="within"?price.fare:row.yen}:null}).filter(Boolean)||[];')
    one('usableOrigin,"official"),', 'usableOrigin,"official",choice,ref),')
    one('usableOrigin,"gemini"),', 'usableOrigin,"gemini",choice,ref),')
    # Reconcile route entry without trusting copied station IDs, GPS or stop list.
    start = s.index('function jtrTicketAcceptV1(')
    end = s.index('function jtrGeminiReviewV1(', start)
    one(s[start:end], '''function jtrTicketResetForUseV2(draft){
 t_();tA();tU();eq(null);n$(null);n_(null);nz(null);nP(null);nF(!1);nH(!1);nB(!1);ej(null);nA(null);nL(null);ex("");
 const ref=jtrUseFareV1(draft);if(!ref?.usable){jtrSetFareRef(null);return null}if(!ref.passenger)jtrSetFarePassenger(jtrTicketPreviewPassenger);return ref;
}
function jtrUseTicketRouteV2(option,plan){
 if(!jtrTicketDraft||nI||ek!=="idle"||tl.current!=="idle")return;
 const exact=jtrFareValidateV1({origin:jtrMapPointV1(option.origin),destination:jtrMapPointV1(option.destination)});
 if(!exact?.origin||!exact.destination)return;
 const draft=jtrTicketDraft;
 jtrTicketResetForUseV2(draft);n$(exact.origin);n_(exact.destination);ex(exact.destination.name);
 nA({departureStation:exact.origin.name,arrivalStation:exact.destination.name,trainName:plan.train||null,ticketKind:"destination",requiresRouteVerification:false,jtrTicketAppliedV2:true});
 nk(null);jtrDropTicketV1();
}
function jtrUseTicketEndpointsV2(origin,destination){
 if(!jtrTicketDraft||nI||ek!=="idle"||tl.current!=="idle")return;
 const exact=destination?jtrFareValidateV1({origin,destination}):origin?jtrFareValidateV1({destination:origin}):null;
 if((origin||destination)&&!exact)return;
 origin=destination?exact?.origin:exact?.destination;destination=destination?exact?.destination:null;
 const active=jtrTicketResetForUseV2(jtrTicketDraft);
 if(origin){n$(origin);if(active)jtrSetFareRef(window.JTRTicketFare.rememberOrigin(active,origin,jtrFareCatalogV1))}
 if(destination){n_(destination);ex(destination.name)}
 if(!origin||!destination){
   // Arm the picker in the same render as the validated fixed endpoint. Do not
   // call tG from a deferred render: its old closure still sees the old origin.
   const purpose=origin?"destination":"origin";
   jtrDropTicketV1(()=>{nk(null);nV(purpose);nB(!0)});
 }else{nk(null);jtrDropTicketV1()}
}
function jtrDismissTicketV2(){jtrDropTicketV1();nk(null)}
''')
    start = s.index('function jtrTicketReviewV1(){')
    end = s.index('function tO(e,n){', start)
    one(s[start:end], '''function jtrTicketReviewV1(){
 const draft=jtrTicketDraft,action=window.JTRTicketAction;if(!draft||!action)return null;
 const parsed=draft.parsed,plan=action.input(parsed),api=window.JTRTicketFare;
 const ref=plan.kind==="fare"?api.bindReference(parsed,draft.lookup):null;
 const lookup=ref&&plan.origin&&api.lookupFor(ref),farePlan=lookup&&!plan.operator?{...plan,operator:lookup.company}:plan;
 const find=(name,p)=>jtrMapPointV1(action.uniqueRow(name,p,jtrFareCatalogV1));
 const from=find(plan.origin,ref?farePlan:plan),to=find(plan.destination,plan);
 const routeOptions=p=>p.kind==="pair"?action.options(p,jtrTicketDirectOptionsV2({departureStation:p.origin,arrivalStation:p.destination,trainName:p.train||null},p.destination).options):[];
 const routeButtons=(options,p,direction=null)=>options.map(option=>(0,l.jsxs)("button",{type:"button",className:"action primary","data-ticket-accept":"route","data-ticket-direction":direction===null?void 0:String(direction),onClick:()=>jtrUseTicketRouteV2(option,p),children:[(0,l.jsx)("strong",{children:p.origin+" → "+p.destination}),(0,l.jsx)("span",{children:[option.origin.company," · ",option.origin.line,p.train?" · "+p.train:""]})]},option.key));
 const options=routeOptions(plan);
 const directions=plan.kind==="direction"?[0,1].flatMap(i=>{
   const p=action.input(parsed,i),choices=routeOptions(p);
   if(choices.length)return routeButtons(choices,p,i);
   const a=find(p.origin,p),b=find(p.destination,p);
   if(!a&&!b||p.train)return [];
   return [(0,l.jsx)("button",{type:"button","data-ticket-direction":String(i),onClick:()=>jtrUseTicketEndpointsV2(a,b),children:p.origin+" → "+p.destination},String(i))];
 }):[];
 const endpoints=(plan.kind==="pair"&&!plan.train||plan.kind==="partial")&&!options.length;
 const isUsable=!!ref||!!options.length||!!directions.length||endpoints&&!!(from||to);
 const title=ref?"用票價揀站":options.length?"用呢程設定提醒":directions.length?"揀今程方向":isUsable?"用車票設定行程":plan.reason==="empty"?"未讀到可用資料":plan.reason==="service"||plan.train?"未能核對呢班車嘅停站":"未能用呢張票設定行程";
 return(0,l.jsxs)("section",{className:"jtr-ticket-review","data-ticket-review":"on",ref:jtrReviewRef,"aria-label":title,children:[
 (0,l.jsx)("h2",{children:title}),draft.source==="gemini"&&(0,l.jsx)("span",{className:"jtr-ticket-input-source","data-ticket-source":"gemini",children:"Gemini"}),
 ...routeButtons(options,plan),
 !!directions.length&&(0,l.jsx)("div",{className:"jtr-ticket-directions",children:directions}),
 ref&&jtrFareCardV1(ref,from),
 endpoints&&(from||to)&&(0,l.jsx)("button",{type:"button",className:"action primary","data-ticket-accept":"endpoints",onClick:()=>jtrUseTicketEndpointsV2(from,to),children:from&&to?"用 "+from.name+" → "+to.name+" 搵路線":from?"由 "+from.name+" 出發，在地圖揀落車站":"去 "+to.name+"，在地圖揀上車站"}),
 (0,l.jsx)("button",{type:"button",className:isUsable?"secondary":"action primary","data-ticket-map-fallback":"on",onClick:()=>ref?jtrUseTicketEndpointsV2(from,null):jtrDropTicketV1(()=>{nk(null);nV("origin");nB(!0)}),children:ref&&from?"保留票價，在地圖揀落車站":"在地圖揀站"}),
 draft.source!=="gemini"&&!isUsable&&(0,l.jsx)("button",{type:"button","data-ticket-gemini-retry":"on",onClick:jtrOpenGeminiPanelV1,children:"改用 Gemini 設定行程"}),
 (0,l.jsx)("button",{type:"button",onClick:jtrDismissTicketV2,children:"取消"})]});
}
''')
    # Keep exact prefilled points if the picker returns the same service. A
    # manual edit explicitly exits the ticket-selected service, never downgrades
    # a recognized reserved train to all-stops under its original name.
    one('jtrFareRef?.usable&&nG==="destination"', '(jtrFareRef?.usable||nW?.company&&nW?.line)&&nG==="destination"')
    one(':nE?.jtrGeminiSource?(nA(null),n$(e.origin)):', ':nE?.jtrGeminiSource||nE?.jtrTicketAppliedV2?(nA(null),n$(e.origin)):')
    one('onDestinationChange:e=>{ex(e),n_(null),nL(null),nz(null),nk(null),ej(null),tA()}', 'onDestinationChange:e=>{if(nE?.jtrTicketAppliedV2)nA(null);ex(e),n_(null),nL(null),nz(null),nk(null),ej(null),tA()}')
    one('(u.departureTime||u.arrivalTime)&&(0,l.jsxs)("details",{className:"ticket-times"', '!u.jtrTicketAppliedV2&&(u.departureTime||u.arrivalTime)&&(0,l.jsxs)("details",{className:"ticket-times"')
    one('children:"核對車票及車費"', 'children:"用車票設定行程"')
    one('children:"車票讀唔到？用 Gemini"', 'children:"用 Gemini 設定行程"')
    one('children:"貼上 Gemini 讀票及車資回覆"', 'children:"貼上 Gemini 回覆"')
    one('children:"喺 Gemini 貼上指示同車票相。複製完整回覆（票面原文同車資查詢），返呢度貼上。"', 'children:"喺 Gemini 貼上指示同車票相，再複製回覆返嚟設定行程。"')
    one('!window.JTRTicketView?.describe)', '!window.JTRTicketAction?.input)')

if s.count(marker) != 1:
    raise SystemExit('Incomplete ticket action bridge')
subprocess.run(['node', '--check'], input=s, text=True, check=True)
if s != initial:
    path.write_text(s)
print('Ticket action bridge ready:', path)
