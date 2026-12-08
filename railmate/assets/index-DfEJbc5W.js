var xn=Object.defineProperty;var _n=(e,t,n)=>t in e?xn(e,t,{enumerable:!0,configurable:!0,writable:!0,value:n}):e[t]=n;var I=(e,t,n)=>_n(e,typeof t!="symbol"?t+"":t,n);(function(){const t=document.createElement("link").relList;if(t&&t.supports&&t.supports("modulepreload"))return;for(const o of document.querySelectorAll('link[rel="modulepreload"]'))s(o);new MutationObserver(o=>{for(const i of o)if(i.type==="childList")for(const r of i.addedNodes)r.tagName==="LINK"&&r.rel==="modulepreload"&&s(r)}).observe(document,{childList:!0,subtree:!0});function n(o){const i={};return o.integrity&&(i.integrity=o.integrity),o.referrerPolicy&&(i.referrerPolicy=o.referrerPolicy),o.crossOrigin==="use-credentials"?i.credentials="include":o.crossOrigin==="anonymous"?i.credentials="omit":i.credentials="same-origin",i}function s(o){if(o.ep)return;o.ep=!0;const i=n(o);fetch(o.href,i)}})();const Sn=6;function Ft(e,t){if(t.index<0){const n=t.pendingFrom??0;return e<n?"before":e===n?"start":"future"}return e<t.index?"before":e===t.index?t.signal==="confirmed"?"here":"last":e===t.index+1&&t.signal==="confirmed"?"next":"future"}function jn(e,t,n){const s=Ft(e,n),o=s==="here"?"附近車站":s==="last"?"上次確認站":s==="next"?"沿線下一站":s==="before"?n.observed?n.observed.has(e)?"曾定位":"定位未確認":"已過":"",i=e===0?"上車站":e===t-1?"落車站":"";return[o,i].filter(Boolean).join(" · ")}function Cn(e){const t=Math.max(0,e-2);return`全段 ${e} 站 · ${t?`中途 ${t} 站`:"冇中途站"}`}const Dt=(e,t,n,s)=>n.signal==="confirmed"&&e===n.index+1&&n.index===s?e===t-1?"落車站":"":jn(e,t,n),Ot=(e,t,n)=>e===t.index+1&&t.index===n?"future":Ft(e,t),At=e=>e.replace(/[&<>]/g,t=>({"&":"&amp;","<":"&lt;",">":"&gt;"})[t]);function Ht(e,t,n,s,o){const i=e.length>Sn,r=e.map((a,h)=>{const d=Ot(h,t,o==null?void 0:o.activeEnd),u=o==null?void 0:o.transfers[h],l=u?`<span class="route-strip-transfer">${s("arrow-right")}${At(u)}</span>`:h===0&&o?`<span class="route-strip-transfer route-strip-first-line">${At(o.firstLine)}</span>`:"";return`<li class="route-strip-stop" data-progress="${d}"${u?' data-transfer="true"':""}${h===e.length-1?' data-destination="true"':""}${d==="here"?' aria-current="location"':""}>
      <span class="route-strip-node" aria-hidden="true"><span class="route-strip-number">${h+1}</span><span class="route-strip-glyph">${s("locate-fixed")}</span></span>
      <div class="route-strip-label">${n(a)}<span class="route-strip-tag">${Dt(h,e.length,t,o==null?void 0:o.activeEnd)}</span>${l}</div></li>`}).join("");return`<section class="route-strip" aria-labelledby="ride-route-title">
    <div class="route-strip-head"><div><h3 id="ride-route-title">乘車路線圖</h3><p>${Cn(e.length)}${o?` · ${o.transfers.filter(Boolean).length} 次轉車`:""}</p></div>${i?`<button type="button" class="route-strip-button" data-action="rail-focus">${t.index<0?"返上車站":"返定位站"}</button>`:""}</div>
    ${i?'<p id="route-browse-hint" class="route-browse-hint">向上或向下掃，睇晒全段車站。</p>':""}
    <div class="route-strip-window${i?" route-strip-scroll":""}"${i?' role="region" aria-label="沿線站序" aria-describedby="route-browse-hint" tabindex="0"':""}><ol class="route-strip-stops" role="list">${r}</ol></div>
    <p class="route-strip-caption">按乘車方向排列。快車未必站站停。</p></section>`}function tt(e){return e.querySelector(".route-strip-scroll")}function Mn(e,t,n){const s=e.querySelectorAll(".route-strip-stop");s.forEach((i,r)=>{const a=Ot(r,t,n);i.dataset.progress!==a&&(i.dataset.progress=a),a==="here"?i.setAttribute("aria-current","location"):i.removeAttribute("aria-current");const h=i.querySelector(".route-strip-tag"),d=Dt(r,s.length,t,n);h&&h.textContent!==d&&(h.textContent=d)});const o=e.querySelector('[data-action="rail-focus"]');o&&(o.textContent=t.index<0?"返上車站":"返定位站")}function ht(e,t,n=!1){const s=tt(e);if(!s)return;const o=s.querySelectorAll(".route-strip-stop"),i=t.index>=0?t.index:t.pendingFrom??0,r=o[i];if(!r)return;const a=s.getBoundingClientRect(),h=r.getBoundingClientRect(),d=(o[i+1]??r).getBoundingClientRect();(n||h.top<a.top+s.clientTop-1||d.bottom>a.top+s.clientTop+s.clientHeight+1)&&s.scrollTo({top:s.scrollTop+h.top-a.top-s.clientTop,behavior:"instant"})}const We={jp:"日本",hk:"香港"},Me={jp:"日本時間",hk:"香港時間"},In={jp:"Asia/Tokyo",hk:"Asia/Hong_Kong"},zt={jp:9,hk:8},nt=6e4,An=45e3,Ut={sound:!0,vibration:!0,voice:!1,screen:!1,gpsScreen:!0},ce=(e="jp")=>({region:e,routeId:"",from:-1,to:-1,direction:1,mode:"duration",minutes:"",clock:"",lead:2}),Wt=e=>e==="jp"||e==="hk";function Ee(e){return e.normalize("NFKC").toLowerCase().replace(/[\s・·/／（）()'-]/g,"").replaceAll("綫","線")}const Vt=e=>[e.name,e.zh||"",e.english||"",...e.aliases||[]];function Tn(e,t){const n=t.trim().split(/\s+/).map(Ee).filter(Boolean),s=[e.name,e.operator,e.id,...e.aliases||[],...e.stops.flatMap(Vt)].map(Ee);return n.every(o=>s.some(i=>i.includes(o)))}function Tt(e,t){const n=Ee(t);return Vt(e).some(s=>Ee(s).includes(n))}function Ln(e,t,n){const s=e.stops.length;return t<0||t>=s?[]:e.loop?Array.from({length:s-1},(o,i)=>(t+n*(i+1)+s)%s):e.stops.map((o,i)=>i).filter(o=>o!==t).sort((o,i)=>o-i)}function gt(e,t){return e.loop?t.direction:t.to>=t.from?1:-1}function xe(e,t){const n=e.stops.length;if(!Number.isInteger(t.from)||!Number.isInteger(t.to)||t.from<0||t.to<0||t.from===t.to||t.from>=n||t.to>=n)return[];const s=gt(e,t),o=[e.stops[t.from]];for(let i=t.from,r=1;r<n;r++)if(i=(i+n+s)%n,o.push(e.stops[i]),i===t.to)return o;return[]}function Kt(e,t){return new Intl.DateTimeFormat("en-GB",{timeZone:In[t],hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).format(e)}function be(e,t,n){const s=r=>Math.floor((r+zt[n]*36e5)/864e5),o=s(e)-s(t);return`${o===1?"翌日 ":o>1?`+${o}日 `:""}${Kt(e,n)}`}function Bn(e,t,n){if(!/^\d{2}:\d{2}$/.test(e))return null;const[s,o]=e.split(":").map(Number);if(s>23||o>59)return null;const i=zt[n]*36e5,a=Math.floor((t+i)/864e5)*864e5-i+(s*60+o)*nt;return a<=t?a+864e5:a}function mt(e,t){let n;if(e.mode==="duration"){const o=Number(e.minutes);if(!/^\d+$/.test(e.minutes)||!Number.isInteger(o)||o<1||o>720)return{error:"請輸入 1 至 720 分鐘。"};n=t+o*nt}else if(n=Bn(e.clock,t,e.region),n===null)return{error:"請輸入預計到站時間。"};if(![0,1,2,3,5,10,15].includes(e.lead))return{error:"請選擇提前提醒時間。"};const s=n-e.lead*nt;return s<=t?{error:"提前時間要少過乘車時間，請調整後再試。"}:{arrival:n,alertAt:s}}function Gt(e,t){return e.result?e.result:t<e.alertAt?"waiting":t-e.alertAt>An?"late":"due"}function Nn(e,t,n,s){const o=Gt(e,t);if(o==="late")return"missed";if(!(o!=="due"||n))return s>0&&e.alertAt>=s&&t-e.alertAt>15e3?"missed":"shown"}function Jt(e){const t=Math.max(0,Math.ceil(e/1e3)),n=String(t%60).padStart(2,"0"),s=Math.floor(t/60)%60,o=Math.floor(t/3600);return o>0?`${o}:${String(s).padStart(2,"0")}:${n}`:`${String(s).padStart(2,"0")}:${n}`}function Yt(e){if(!e||typeof e!="object")return!1;const t=e;return Wt(t.region)&&typeof t.routeId=="string"&&Number.isInteger(t.from)&&Number.isInteger(t.to)&&(t.direction===1||t.direction===-1)&&(t.mode==="duration"||t.mode==="clock")&&typeof t.minutes=="string"&&typeof t.clock=="string"&&[0,1,2,3,5,10,15].includes(t.lead)}function Zt(e){if(!e||typeof e!="object")return!1;const t=e;return typeof t.id=="string"&&Yt(t.draft)&&Number.isFinite(t.startedAt)&&Number.isFinite(t.arrival)&&Number.isFinite(t.alertAt)&&t.arrival>=t.alertAt&&t.alertAt>t.startedAt&&(t.result===void 0||t.result==="shown"||t.result==="missed")}const de=22e3,qn=150,En=20;function J(e){return typeof e.lat=="number"&&typeof e.lng=="number"&&Number.isFinite(e.lat)&&Number.isFinite(e.lng)&&Math.abs(e.lat)<=90&&Math.abs(e.lng)<=180}function ye(e,t){const n=Math.PI/180,s=Math.sin((t.lat-e.lat)*n/2)**2+Math.cos(e.lat*n)*Math.cos(t.lat*n)*Math.sin((t.lng-e.lng)*n/2)**2;return 12742e3*Math.asin(Math.sqrt(Math.max(0,Math.min(1,s))))}function T(e){return e?e.zh||(/^[\p{Script=Han}々・ー0-9]+$/u.test(e.name)?e.name:e.english||e.name):""}function Rn(e){if(!e)return"";const t=T(e);return[...new Set([e.name,e.english].filter(n=>!!(n&&n!==t)))].join(" · ")}function Pn(e,t){if(e===0&&!t.has("arrive"))return"arrive";if(e===1&&!t.has("one"))return"one";if(e===2&&!t.has("one")&&!t.has("two"))return"two"}class st{constructor(t,n){I(this,"reading",{signal:"waiting",index:-1,stationAt:0});I(this,"proposed");I(this,"lastFix",0);I(this,"sent",new Set);I(this,"stops");I(this,"route");this.stops=t,this.route=n}snapshot(){return{...this.reading,alert:void 0}}setSignal(t){return this.proposed=void 0,this.reading={...this.reading,signal:t,accuracy:void 0,alert:void 0},this.snapshot()}stale(t){return!this.lastFix||t-this.lastFix<=de||["waiting","paused","denied","unsupported","unavailable"].includes(this.reading.signal)?!1:(this.setSignal("unavailable"),!0)}accept(t,n){var x,_;if(!([t.lat,t.lng,t.accuracy,t.at].every(Number.isFinite)&&Math.abs(t.lat)<=90&&Math.abs(t.lng)<=180)||t.at<=this.lastFix||t.at<n-de||t.at>n+2e3)return this.snapshot();this.lastFix=t.at;const o=($,C=!0)=>(C&&(this.proposed=void 0),this.reading={...this.reading,signal:$,accuracy:t.accuracy,alert:void 0},this.snapshot());if(t.accuracy<=0||t.accuracy>qn)return o("weak");const i=this.route.map($=>({stop:$,distance:ye($,t)})).sort(($,C)=>$.distance-C.distance),r=i[0],a=i[1];if(!r||r.distance>230)return o("between");const h=Math.max(t.accuracy,En);if(a&&a.distance-r.distance<2*h+28)return o("ambiguous");if(r.distance+h>250)return o("weak");const d=this.stops.indexOf(r.stop);if(d<0)return o("off-path");if(d<this.reading.index)return o("backwards");const u=t.accuracy<=35&&r.distance<=85&&(!a||a.distance-r.distance>=140),l=((x=this.proposed)==null?void 0:x.index)===d&&t.at-this.proposed.at>=1500&&t.at-this.proposed.at<=de;if(!u&&!l&&d!==this.reading.index)return(((_=this.proposed)==null?void 0:_.index)!==d||t.at-this.proposed.at>de)&&(this.proposed={index:d,at:t.at}),o("checking",!1);this.proposed=void 0;const w=Pn(this.stops.length-1-d,this.sent);return w&&this.sent.add(w),this.reading={signal:"confirmed",index:d,stationAt:t.at,accuracy:t.accuracy},{...this.reading,alert:w}}}const Qt={x9042:"山手線",x9022:"銀座線",x9023:"丸之內線",x9021:"日比谷線",x9025:"東西線",x9008:"御堂筋線",x9009:"谷町線",x9010:"四橋線",x9011:"中央線",x9012:"千日前線",x9013:"堺筋線",x9014:"長堀鶴見綠地線",x9015:"今里筋線",p1041:"新電車（南港港城線）"},Fn=[[["x9042","渋谷"],["x9022","渋谷"]],[["x9042","新橋"],["x9022","新橋"]],[["x9042","神田"],["x9022","神田"]],[["x9042","上野"],["x9022","上野"]],[["x9042","東京"],["x9023","東京"]],[["x9042","新宿"],["x9023","新宿"]],[["x9042","池袋"],["x9023","池袋"]],[["x9022","銀座"],["x9023","銀座"]],[["x9022","赤坂見附"],["x9023","赤坂見附"]],[["x9022","溜池山王"],["x9023","国会議事堂前"]],[["x9021","虎ノ門ヒルズ"],["x9022","虎ノ門"]],[["x9021","霞ヶ関"],["x9023","霞ヶ関"]],[["x9021","銀座"],["x9022","銀座"]],[["x9021","銀座"],["x9023","銀座"]],[["x9021","仲御徒町"],["x9022","上野広小路"]],[["x9021","上野"],["x9022","上野"]],[["x9025","大手町"],["x9023","大手町"]],[["x9025","日本橋"],["x9022","日本橋"]],[["x9025","茅場町"],["x9021","茅場町"]],[["x9008","梅田"],["x9009","東梅田"]],[["x9008","梅田"],["x9010","西梅田"]],[["x9008","本町"],["x9010","本町"]],[["x9008","心斎橋"],["x9014","心斎橋"]],[["x9008","心斎橋"],["x9010","四ツ橋"]],[["x9008","難波"],["x9012","難波"]],[["x9008","難波"],["x9010","難波"]],[["x9008","大国町"],["x9010","大国町"]],[["x9008","天王寺"],["x9009","天王寺"]],[["x9009","東梅田"],["x9010","西梅田"]],[["x9011","コスモスクエア"],["p1041","コスモスクエア"]],[["x9011","阿波座"],["x9012","阿波座"]],[["x9011","本町"],["x9008","本町"]],[["x9011","本町"],["x9010","本町"]],[["x9011","堺筋本町"],["x9013","堺筋本町"]],[["x9011","谷町四丁目"],["x9009","谷町四丁目"]],[["x9011","森ノ宮"],["x9014","森ノ宮"]],[["x9011","緑橋"],["x9015","緑橋"]],[["x9012","難波"],["x9010","難波"]],[["x9012","谷町九丁目"],["x9009","谷町九丁目"]],[["x9013","天神橋筋六丁目"],["x9009","天神橋筋六丁目"]],[["x9013","南森町"],["x9009","南森町"]],[["x9013","長堀橋"],["x9014","長堀橋"]],[["x9013","日本橋"],["x9012","日本橋"]],[["x9013","動物園前"],["x9008","動物園前"]],[["x9014","西長堀"],["x9012","西長堀"]],[["x9014","心斎橋"],["x9010","四ツ橋"]],[["x9014","谷町六丁目"],["x9009","谷町六丁目"]],[["x9015","太子橋今市"],["x9009","太子橋今市"]],[["x9015","蒲生四丁目"],["x9014","蒲生四丁目"]],[["x9015","今里"],["x9012","今里"]],[["p1041","住之江公園"],["x9010","住之江公園"]]];function ee(e){return Qt[e.id]||e.name}function Xt(e){const t=new Map,n=new Map,s=new Map,o=(l,w)=>`${l.id}:${w}`,i=(l,w,x)=>{var _,$;(_=n.get(l))==null||_.push({to:w,ride:x}),($=n.get(w))==null||$.push({to:l,ride:x})},r=[];for(const l of e)l.region!=="jp"||!Object.hasOwn(Qt,l.id)||l.stops.length<2||!l.stops.every(J)||(r.push(l.id),l.stops.forEach((w,x)=>{const _=o(l,x);t.set(_,{id:_,line:l,n:x,stop:w}),n.set(_,[]),s.set(_,{id:_,stop:w,lines:[l],members:[_]}),x>0&&i(o(l,x-1),_,!0)}),l.loop&&l.stops.length>2&&i(o(l,0),o(l,l.stops.length-1),!0));const a=new Map([...t.keys()].map(l=>[l,l]));let h=0;for(const l of Fn){const w=l.map(([A,Y])=>[...t.values()].filter(S=>S.line.id===A&&S.stop.name===Y));if(w.some(A=>A.length!==1))continue;const[x,_]=w.map(A=>A[0]);if(i(x.id,_.id,!1),h++,x.stop.name!==_.stop.name)continue;const $=s.get(a.get(x.id)),C=s.get(a.get(_.id));if($===C)continue;const P={...$,stop:$.stop.zh||$.stop.english?$.stop:C.stop,lines:[...$.lines,...C.lines],members:[...$.members,...C.members]};s.set($.id,P),s.delete(C.id);for(const A of P.members)a.set(A,$.id)}const d=[...s.values()].sort((l,w)=>l.stop.name.localeCompare(w.stop.name,"ja")||l.id.localeCompare(w.id));function u(l,w){var se;const x=s.get(a.get(l)??l),_=s.get(a.get(w)??w);if(!x||!_||x===_)return;const $=b=>{var M;return b.rode?`${b.at}/ride/${(M=b.prev)==null?void 0:M.at}`:`${b.at}/board`},C=x.members.map(b=>({at:b,rode:!1,cost:0,changes:0})),P=new Map(C.map(b=>[$(b),b]));let A;const Y=(b,M)=>b.cost-M.cost||b.changes-M.changes;for(;C.length;){C.sort(Y);const b=C.shift();if(P.get($(b))===b){if(b.rode&&_.members.includes(b.at)){A=b;break}for(const M of n.get(b.at)||[]){if(M.to===((se=b.prev)==null?void 0:se.at)||x.members.includes(M.to)||!M.ride&&!b.rode)continue;const B={at:M.to,rode:M.ride,cost:b.cost+(M.ride?1:3),changes:b.changes+(M.ride?0:1),prev:b},je=P.get($(B));je&&Y(je,B)<=0||(P.set($(B),B),C.push(B))}}}if(!A)return;const S=[];for(let b=A;b;b=b.prev)S.unshift(t.get(b.at));const U=[];for(let b=0;b<S.length;){let M=b+1;const B=S[b];for(;M<S.length&&S[M].line===B.line;)M++;if(M-b<2)return;const je=S[b+1].n,yn=B.line.stops.length,kn=(B.line.loop?(B.n+1)%yn===je:je>B.n)?1:-1,Mt={...ce(),routeId:B.line.id,from:B.n,to:S[M-1].n,direction:kn},It=xe(B.line,Mt);if(It.length!==M-b)return;U.push({line:B.line,draft:Mt,stops:It}),b=M}return{from:x,to:_,legs:U,hops:U.reduce((b,M)=>b+M.stops.length-1,0)}}return{stations:d,lineIds:r,linkCount:h,station:l=>s.get(a.get(l)??l),plan:u}}function Ie(e,t,n=!1){return!!(e&&e.name===t.name&&J(e)&&J(t)&&(!n||ye(e,t)<=450))}function en(e){const t=[],n=[],s=[];return e.legs.forEach((o,i)=>{const r=o.stops[0],a=t.at(-1),h=Ie(a,r,e.custom);n.push(t.length-(h?1:0)),i&&a&&(s[t.length-1]=`轉 ${ee(o.line)}${h?"":` · 喺${T(r)}上車`}`),t.push(...h?o.stops.slice(1):o.stops)}),{stops:t,offsets:n,transfers:s}}function tn(e){const t=(n,s)=>{var o;return(o=e.stations.find(i=>i.stop.name===n&&i.lines.some(r=>r.id===s)))==null?void 0:o.id};return e.plan(t("田町","x9042")||"",t("京橋","x9022")||"")}function ot(e,t){if(!e||e.region!=="jp"||t.region!=="jp")return;const n=e.stops,s=xe(e,t);if(s.length>1&&s.every(J)&&n.every(J))return{stops:s,route:n}}class Dn{constructor(t,n,s,o,i,r){I(this,"tracker");I(this,"warning");I(this,"watch");I(this,"generation",0);I(this,"demoCursor",-1);I(this,"demoPoints");I(this,"draft");I(this,"line");I(this,"demo");I(this,"update");this.draft=t,this.line=n,this.demo=o,this.update=i,this.tracker=(r==null?void 0:r.tracker)??new st(s.stops,s.route),this.demoPoints=(r==null?void 0:r.demoPoints)??s.stops}receive(t){t.alert&&(this.warning=t.alert),this.update(t)}accept(t,n,s=!1){const o="leg"in this.tracker?this.tracker.leg:0;let i=this.tracker.accept(t,n);s&&i.signal==="checking"&&(i=this.tracker.accept({...t,at:t.at+1500},n+1500)),"leg"in this.tracker&&this.tracker.leg!==o&&(this.warning=void 0),this.receive(i)}clear(){this.generation++,this.watch!==void 0&&(navigator.geolocation.clearWatch(this.watch),this.watch=void 0)}pause(){this.demo||(this.clear(),["denied","unsupported"].includes(this.tracker.snapshot().signal)||this.receive(this.tracker.setSignal("paused")))}open(t=!1){if(this.demo||document.hidden||!t&&this.tracker.snapshot().signal==="denied")return;if(this.clear(),!window.isSecureContext||!navigator.geolocation){this.receive(this.tracker.setSignal("unsupported"));return}this.receive(this.tracker.setSignal("waiting"));const n=this.generation,s=Date.now(),o=()=>n===this.generation&&!document.hidden;try{this.watch=navigator.geolocation.watchPosition(({coords:i,timestamp:r})=>{!o()||r<s-1e3||this.accept({lat:i.latitude,lng:i.longitude,accuracy:i.accuracy,at:r},Date.now())},i=>{o()&&(i.code===1&&this.clear(),this.receive(this.tracker.setSignal(i.code===1?"denied":"unavailable")))},{enableHighAccuracy:!0,maximumAge:0,timeout:16e3})}catch{this.receive(this.tracker.setSignal("unsupported"))}}check(){!this.demo&&!document.hidden&&this.tracker.stale(Date.now())&&this.update()}get canSimulate(){return this.demo&&this.demoCursor<this.demoPoints.length-1}simulate(){if(!this.canSimulate)return;const t=this.demoPoints[++this.demoCursor],n=1e3+3e3*this.demoCursor;this.accept({...t,at:n,accuracy:15},n,!0)}}const p=e=>String(e??"").replace(/[&<>"']/g,t=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[t]);function q(e,t=""){const n=T(e)||t,s=Rn(e);return`<span class="display-name">${p(n)}</span>${s?`<span class="station-native">${p(s)}</span>`:""}`}const On={waiting:{level:"warn",name:"正在搵定位",detail:"請允許使用位置，並保持本頁開啟。"},confirmed:{level:"good",name:"已配對附近車站",detail:"依手機位置判斷，唔代表列車已停站。"},weak:{level:"warn",name:"定位唔夠準",detail:"未能確認車站，唔會估下一站。"},between:{level:"warn",name:"未能確認附近車站",detail:"目前未配對到所選路線嘅車站，請等下一個可靠位置。"},ambiguous:{level:"warn",name:"附近有多個站，未能分辨",detail:"先保留上次確認結果，唔報新站。"},checking:{level:"warn",name:"再核對位置中",detail:"收到第二個吻合位置後先更新。"},"off-path":{level:"bad",name:"位置唔吻合所選路段",detail:"請核對路線、方向，或者有冇坐過站。"},backwards:{level:"bad",name:"位置似係往相反方向",detail:"唔會倒推站序，請核對列車方向。"},paused:{level:"warn",name:"定位已暫停",detail:"返回頁面後會重新取得位置。"},unavailable:{level:"warn",name:"暫時收唔到新位置",detail:"地底、隧道或鎖屏可能收唔到；可試近車窗並保持本頁開啟。"},denied:{level:"bad",name:"未允許使用位置",detail:"請喺瀏覽器網站設定允許「位置」，再撳重新定位。"},unsupported:{level:"bad",name:"目前頁面用唔到定位",detail:"請直接用手機瀏覽器開啟 GitHub Pages 原網址。"}};function it(e,t){return t?e==="arrive"?"已接近轉車站":e==="one"?"沿線下一站就係轉車站":"沿線距離轉車站仲有兩站":e==="arrive"?"已接近落車站":e==="one"?"沿線下一站就係落車站":"沿線距離落車站仲有兩站"}function ft(e,t,n,s){const o=e.signal==="confirmed"&&e.index>=0;return!t||t!=="arrive"&&!o?"":`<div class="gps-alert"><strong>${n?"示範：":""}${t==="arrive"&&!o?`上次定位曾接近${s?"轉車":"落車"}站`:it(t,s)}</strong><p>${s?`請對照站牌。轉乘 <b>${p(s.line)}</b>，${p(s.direction)}。`:t==="arrive"?"請對照車內顯示或月台站牌，再決定落車。":"只係路線站序，快車未必站站停。請準備對照站牌。"}</p></div>`}function Hn(e,t,n,s,o,i,r){const a=e.at(-1),h=e[t.index],d=e[t.index+1],u=On[t.signal],l=t.signal==="confirmed"&&h,w=t.index===-1?"你揀嘅上車站":l?"沿線下一站":"上次確認站之後嘅沿線站";return`${s?ft(t,n,!0,i):""}<div class="gps-destination"><div class="gps-station"><span class="overline">${i?"全程終點":"你要落車嘅站"}</span><h3>${q(r??a)}</h3></div></div>${s?"":`<div class="gps-status" data-level="${u.level}"><strong>${u.name}</strong><p>${u.detail}${t.accuracy!==void 0?`（手機估計誤差約 ${Math.round(t.accuracy)} 米）`:""}</p></div>`}
  <div class="gps-guide"><div><span>${l?"定位配對到嘅附近站":"上次確認站"}</span><strong>${q(h,"未確認到車站")}</strong></div><div><span>${w}</span><strong>${q(d,t.index>=0?"所選路段已無下一站":"未確認")}</strong></div></div>
  ${o?'<p class="gps-setup-note">提示聲未就緒，可撳「試聽提示」啟用。</p>':""}`}const Re=140;function nn(e,t,n){const s=e[t-1],o=e[t],i=e[t+1];return i&&n!==o.stops.at(-1)?[...s.route,...i.route.filter(r=>!o.route.includes(r))]:s.route}function zn(e,t){const n=e[t];return n.stops.slice(1).filter(s=>n.route.every(o=>o===s||ye(s,o)>=Re)&&nn(e,t,s).every(o=>ye(s,o)>=Re))}function sn(e){return e.legs.map(({stops:t,line:n})=>{if(t.length<2||!t.every(J)||!n.stops.every(J))throw new Error("Untrackable itinerary");return{stops:t,route:n.stops}})}function Un(e){const t=sn(e);return t.slice(1).map((n,s)=>({leg:s+1,clear:zn(t,s+1),all:n.stops.slice(1)})).filter(n=>n.clear.length!==n.all.length)}const Wn=35;class Vn{constructor(t,n){I(this,"points");I(this,"lastFix",0);I(this,"proposal");I(this,"active",0);I(this,"current");I(this,"previousEndMissed");I(this,"seen",new Set);I(this,"offsets");this.points=sn(t),this.offsets=n,this.current=new st(this.points[0].stops,this.points[0].route)}get leg(){return this.active}get stops(){return this.current.stops}get observed(){return this.seen}get missedTransfer(){return this.previousEndMissed}get awaitingTransfer(){return this.active+1<this.points.length&&this.current.snapshot().index===this.stops.length-1}snapshot(){return this.current.snapshot()}setSignal(t){return this.proposal=void 0,this.current.setSignal(t)}stale(t){return!this.lastFix||t-this.lastFix<=de||["waiting","paused","denied","unsupported","unavailable"].includes(this.snapshot().signal)?!1:(this.setSignal("unavailable"),!0)}advanceCandidate(t,n){if(t.accuracy<=0||t.accuracy>Wn)return;let s=1/0,o=1/0,i;for(const a of n.route){const h=ye(a,t);h<s?(o=s,s=h,i=a):h<o&&(o=h)}const r=i?n.stops.indexOf(i):-1;if(!(!i||r<1||s>85||o-s<Re)){for(const a of nn(this.points,this.active+1,i))if(ye(a,t)-s<Re)return;return r}}accept(t,n){if(![t.lat,t.lng,t.at,t.accuracy,n].every(Number.isFinite)||Math.abs(t.lat)>90||Math.abs(t.lng)>180||t.at<=this.lastFix||t.at<n-de||t.at>n+2e3)return this.snapshot();this.lastFix=t.at;const s=this.points[this.active+1],o=this.snapshot();if(s){const i=this.advanceCandidate(t,s);if(i!==void 0){const r=this.proposal;if((r==null?void 0:r.index)===i&&t.at-r.at>=1500&&t.at-r.at<=de){const a=this.stops.length-1;return o.index<a&&(this.previousEndMissed=this.stops[a]),this.active++,this.current=new st(s.stops,s.route),this.proposal=void 0,this.record(this.current.accept(t,n))}return((r==null?void 0:r.index)!==i||t.at-r.at>de)&&(this.proposal={index:i,at:t.at}),this.current.setSignal("checking")}}return this.proposal=void 0,this.record(this.current.accept(t,n))}record(t){return t.signal==="confirmed"&&this.seen.add(this.offsets[this.active]+t.index),t}}const Pe=()=>({routeId:"",from:-1,to:-1,direction:1});function rt(e,t){var o;if(!e.length)return;const n=[];for(const i of e){const r=t(i.routeId);if(!r||r.id!==i.routeId||r.region!=="jp"||((o=n.at(-1))==null?void 0:o.line.id)===r.id||i.direction!==1&&i.direction!==-1||r.stops.length<2||!r.stops.every(J))return;const a={...ce("jp"),routeId:i.routeId,from:i.from,to:i.to,direction:i.direction},h=xe(r,a);if(h.length<2)return;a.direction=gt(r,a),n.push({line:r,draft:a,stops:h})}const s=(i,r)=>{const a=`${i.line.id}:${i.draft[r]}`;return{id:a,stop:r==="from"?i.stops[0]:i.stops[i.stops.length-1],lines:[i.line],members:[a]}};return{from:s(n[0],"from"),to:s(n[n.length-1],"to"),legs:n,custom:!0,hops:n.reduce((i,r)=>i+r.stops.length-1,0)}}function Kn(e,t){const n=e.length?e:[Pe()];return`<section class="custom-journey journey-picker" aria-labelledby="custom-journey-title" aria-describedby="custom-journey-note"><h3 id="custom-journey-title">自行設定轉車行程</h3><p id="custom-journey-note" class="journey-cover">按乘車先後逐段揀路線、上車站同落車站。轉乘由你自行選擇，未核實連接、步行通道或班次；請對照官方資訊。站序唔代表實際班次停站，每段需有完整可用座標。</p><ol class="custom-journey-legs">${n.map((o,i)=>{const r=t(o.routeId),a=(r==null?void 0:r.region)==="jp"&&r.id===o.routeId?r:void 0,h=S=>!!(a&&Number.isInteger(S)&&S>=0&&S<a.stops.length),d=h(o.from)?a.stops[o.from]:void 0,u=h(o.to)?a.stops[o.to]:void 0,l=`custom-leg-${i}`,w=(S,U,se,b,M=!1)=>{const B=`${l}-${S}`;return`<div class="custom-${S}-field"><label class="tiny-label" for="${B}">${U}</label><button id="${B}" type="button" class="chooser${se?" is-set":""}" data-action="custom-${S}" data-index="${i}" aria-label="${p(`第 ${i+1} 段 ${U}${se?`：${se}`:""}`)}"${M?" disabled":""}>${b}</button></div>`},x=w("route","路線",a?`${ee(a)} · ${a.operator}`:"",a?`<span class="line-copy"><strong>${p(ee(a))}</strong><small>${p(a.operator)}</small></span>`:"<span>揀日本路線</span>"),_=w("from","上車站",T(d),q(d,"揀上車站"),!a)+w("to","落車站",T(u),q(u,"揀落車站"),!a||!d),$=a!=null&&a.loop?`<div class="segmented" role="group" aria-labelledby="${l}-direction">${[1,-1].map(S=>{const U=d?a.stops[(o.from+a.stops.length+S)%a.stops.length]:void 0,se=U?`下一站：${T(U)}`:S===1?"沿站序方向":"逆站序方向";return`<button type="button" class="seg${o.direction===S?" active":""}" data-action="custom-dir" data-index="${i}" data-value="${S}" aria-pressed="${o.direction===S}" aria-label="${p(`第 ${i+1} 段 ${se}`)}"${d?"":" disabled"}>${U?`下一站：${q(U)}`:p(se)}</button>`}).join("")}</div>`:`<p aria-labelledby="${l}-direction">${a&&d&&u&&o.from!==o.to?`往 ${q(a.stops[o.to>o.from?a.stops.length-1:0])} 方向`:"揀上車站同落車站後顯示方向"}</p>`,C=i?t(n[i-1].routeId):void 0,P=i?n[i-1].to:-1,A=(C==null?void 0:C.region)==="jp"&&Number.isInteger(P)&&P>=0?C.stops[P]:void 0,Y=A&&d&&!Ie(A,d,!0)?`<p class="field-hint">上段喺 ${q(A)} 落車；下一段喺 ${q(d)} 上車。請自行確認兩站之間點去。</p>`:"";return`<li><fieldset class="form-step custom-leg" data-index="${i}"><legend>第 ${i+1} 段乘車</legend>${x}<div class="station-fields">${_}</div><div class="custom-direction"><span id="${l}-direction" class="tiny-label">乘車方向${a!=null&&a.loop?"：請對照車上顯示":""}</span>${$}</div>${Y}<button type="button" class="text-button" data-action="custom-remove" data-index="${i}" aria-label="移除第 ${i+1} 段乘車"${n.length===1?" disabled":""}>移除此段</button></fieldset></li>`}).join("")}</ol><button type="button" class="button secondary" data-action="custom-add" data-index="${n.length}">加入下一段乘車</button></section>`}const Gn=`<!-- @license lucide-static v0.577.0 - ISC -->
<svg
  class="lucide lucide-alarm-clock"
  xmlns="http://www.w3.org/2000/svg"
  width="24"
  height="24"
  viewBox="0 0 24 24"
  fill="none"
  stroke="currentColor"
  stroke-width="2"
  stroke-linecap="round"
  stroke-linejoin="round"
>
  <circle cx="12" cy="13" r="8" />
  <path d="M12 9v4l2 2" />
  <path d="M5 3 2 6" />
  <path d="m22 6-3-3" />
  <path d="M6.38 18.7 4 21" />
  <path d="M17.64 18.67 20 21" />
</svg>
`,Jn=`<!-- @license lucide-static v0.577.0 - ISC -->
<svg
  class="lucide lucide-arrow-down-up"
  xmlns="http://www.w3.org/2000/svg"
  width="24"
  height="24"
  viewBox="0 0 24 24"
  fill="none"
  stroke="currentColor"
  stroke-width="2"
  stroke-linecap="round"
  stroke-linejoin="round"
>
  <path d="m3 16 4 4 4-4" />
  <path d="M7 20V4" />
  <path d="m21 8-4-4-4 4" />
  <path d="M17 4v16" />
</svg>
`,Yn=`<!-- @license lucide-static v0.577.0 - ISC -->
<svg
  class="lucide lucide-arrow-down"
  xmlns="http://www.w3.org/2000/svg"
  width="24"
  height="24"
  viewBox="0 0 24 24"
  fill="none"
  stroke="currentColor"
  stroke-width="2"
  stroke-linecap="round"
  stroke-linejoin="round"
>
  <path d="M12 5v14" />
  <path d="m19 12-7 7-7-7" />
</svg>
`,Zn=`<!-- @license lucide-static v0.577.0 - ISC -->
<svg
  class="lucide lucide-arrow-left"
  xmlns="http://www.w3.org/2000/svg"
  width="24"
  height="24"
  viewBox="0 0 24 24"
  fill="none"
  stroke="currentColor"
  stroke-width="2"
  stroke-linecap="round"
  stroke-linejoin="round"
>
  <path d="m12 19-7-7 7-7" />
  <path d="M19 12H5" />
</svg>
`,Qn=`<!-- @license lucide-static v0.577.0 - ISC -->
<svg
  class="lucide lucide-arrow-right"
  xmlns="http://www.w3.org/2000/svg"
  width="24"
  height="24"
  viewBox="0 0 24 24"
  fill="none"
  stroke="currentColor"
  stroke-width="2"
  stroke-linecap="round"
  stroke-linejoin="round"
>
  <path d="M5 12h14" />
  <path d="m12 5 7 7-7 7" />
</svg>
`,Xn=`<!-- @license lucide-static v0.577.0 - ISC -->
<svg
  class="lucide lucide-arrow-up-right"
  xmlns="http://www.w3.org/2000/svg"
  width="24"
  height="24"
  viewBox="0 0 24 24"
  fill="none"
  stroke="currentColor"
  stroke-width="2"
  stroke-linecap="round"
  stroke-linejoin="round"
>
  <path d="M7 7h10v10" />
  <path d="M7 17 17 7" />
</svg>
`,es=`<!-- @license lucide-static v0.577.0 - ISC -->
<svg
  class="lucide lucide-bell-ring"
  xmlns="http://www.w3.org/2000/svg"
  width="24"
  height="24"
  viewBox="0 0 24 24"
  fill="none"
  stroke="currentColor"
  stroke-width="2"
  stroke-linecap="round"
  stroke-linejoin="round"
>
  <path d="M10.268 21a2 2 0 0 0 3.464 0" />
  <path d="M22 8c0-2.3-.8-4.3-2-6" />
  <path d="M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326" />
  <path d="M4 2C2.8 3.7 2 5.7 2 8" />
</svg>
`,ts=`<!-- @license lucide-static v0.577.0 - ISC -->
<svg
  class="lucide lucide-bell"
  xmlns="http://www.w3.org/2000/svg"
  width="24"
  height="24"
  viewBox="0 0 24 24"
  fill="none"
  stroke="currentColor"
  stroke-width="2"
  stroke-linecap="round"
  stroke-linejoin="round"
>
  <path d="M10.268 21a2 2 0 0 0 3.464 0" />
  <path d="M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326" />
</svg>
`,ns=`<!-- @license lucide-static v0.577.0 - ISC -->
<svg
  class="lucide lucide-check-circle-2"
  xmlns="http://www.w3.org/2000/svg"
  width="24"
  height="24"
  viewBox="0 0 24 24"
  fill="none"
  stroke="currentColor"
  stroke-width="2"
  stroke-linecap="round"
  stroke-linejoin="round"
>
  <circle cx="12" cy="12" r="10" />
  <path d="m9 12 2 2 4-4" />
</svg>
`,ss=`<!-- @license lucide-static v0.577.0 - ISC -->
<svg
  class="lucide lucide-check"
  xmlns="http://www.w3.org/2000/svg"
  width="24"
  height="24"
  viewBox="0 0 24 24"
  fill="none"
  stroke="currentColor"
  stroke-width="2"
  stroke-linecap="round"
  stroke-linejoin="round"
>
  <path d="M20 6 9 17l-5-5" />
</svg>
`,os=`<!-- @license lucide-static v0.577.0 - ISC -->
<svg
  class="lucide lucide-chevron-down"
  xmlns="http://www.w3.org/2000/svg"
  width="24"
  height="24"
  viewBox="0 0 24 24"
  fill="none"
  stroke="currentColor"
  stroke-width="2"
  stroke-linecap="round"
  stroke-linejoin="round"
>
  <path d="m6 9 6 6 6-6" />
</svg>
`,is=`<!-- @license lucide-static v0.577.0 - ISC -->
<svg
  class="lucide lucide-chevron-right"
  xmlns="http://www.w3.org/2000/svg"
  width="24"
  height="24"
  viewBox="0 0 24 24"
  fill="none"
  stroke="currentColor"
  stroke-width="2"
  stroke-linecap="round"
  stroke-linejoin="round"
>
  <path d="m9 18 6-6-6-6" />
</svg>
`,rs=`<!-- @license lucide-static v0.577.0 - ISC -->
<svg
  class="lucide lucide-circle-help"
  xmlns="http://www.w3.org/2000/svg"
  width="24"
  height="24"
  viewBox="0 0 24 24"
  fill="none"
  stroke="currentColor"
  stroke-width="2"
  stroke-linecap="round"
  stroke-linejoin="round"
>
  <circle cx="12" cy="12" r="10" />
  <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3" />
  <path d="M12 17h.01" />
</svg>
`,as=`<!-- @license lucide-static v0.577.0 - ISC -->
<svg
  class="lucide lucide-clock-3"
  xmlns="http://www.w3.org/2000/svg"
  width="24"
  height="24"
  viewBox="0 0 24 24"
  fill="none"
  stroke="currentColor"
  stroke-width="2"
  stroke-linecap="round"
  stroke-linejoin="round"
>
  <circle cx="12" cy="12" r="10" />
  <path d="M12 6v6h4" />
</svg>
`,cs=`<!-- @license lucide-static v0.577.0 - ISC -->
<svg
  class="lucide lucide-clock-4"
  xmlns="http://www.w3.org/2000/svg"
  width="24"
  height="24"
  viewBox="0 0 24 24"
  fill="none"
  stroke="currentColor"
  stroke-width="2"
  stroke-linecap="round"
  stroke-linejoin="round"
>
  <circle cx="12" cy="12" r="10" />
  <path d="M12 6v6l4 2" />
</svg>
`,ls=`<!-- @license lucide-static v0.577.0 - ISC -->
<svg
  class="lucide lucide-compass"
  xmlns="http://www.w3.org/2000/svg"
  width="24"
  height="24"
  viewBox="0 0 24 24"
  fill="none"
  stroke="currentColor"
  stroke-width="2"
  stroke-linecap="round"
  stroke-linejoin="round"
>
  <circle cx="12" cy="12" r="10" />
  <path d="m16.24 7.76-1.804 5.411a2 2 0 0 1-1.265 1.265L7.76 16.24l1.804-5.411a2 2 0 0 1 1.265-1.265z" />
</svg>
`,ds=`<!-- @license lucide-static v0.577.0 - ISC -->
<svg
  class="lucide lucide-history"
  xmlns="http://www.w3.org/2000/svg"
  width="24"
  height="24"
  viewBox="0 0 24 24"
  fill="none"
  stroke="currentColor"
  stroke-width="2"
  stroke-linecap="round"
  stroke-linejoin="round"
>
  <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
  <path d="M3 3v5h5" />
  <path d="M12 7v5l4 2" />
</svg>
`,us=`<!-- @license lucide-static v0.577.0 - ISC -->
<svg
  class="lucide lucide-info"
  xmlns="http://www.w3.org/2000/svg"
  width="24"
  height="24"
  viewBox="0 0 24 24"
  fill="none"
  stroke="currentColor"
  stroke-width="2"
  stroke-linecap="round"
  stroke-linejoin="round"
>
  <circle cx="12" cy="12" r="10" />
  <path d="M12 16v-4" />
  <path d="M12 8h.01" />
</svg>
`,ps=`<!-- @license lucide-static v0.577.0 - ISC -->
<svg
  class="lucide lucide-locate-fixed"
  xmlns="http://www.w3.org/2000/svg"
  width="24"
  height="24"
  viewBox="0 0 24 24"
  fill="none"
  stroke="currentColor"
  stroke-width="2"
  stroke-linecap="round"
  stroke-linejoin="round"
>
  <line x1="2" x2="5" y1="12" y2="12" />
  <line x1="19" x2="22" y1="12" y2="12" />
  <line x1="12" x2="12" y1="2" y2="5" />
  <line x1="12" x2="12" y1="19" y2="22" />
  <circle cx="12" cy="12" r="7" />
  <circle cx="12" cy="12" r="3" />
</svg>
`,hs=`<!-- @license lucide-static v0.577.0 - ISC -->
<svg
  class="lucide lucide-map-pin"
  xmlns="http://www.w3.org/2000/svg"
  width="24"
  height="24"
  viewBox="0 0 24 24"
  fill="none"
  stroke="currentColor"
  stroke-width="2"
  stroke-linecap="round"
  stroke-linejoin="round"
>
  <path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0" />
  <circle cx="12" cy="10" r="3" />
</svg>
`,gs=`<!-- @license lucide-static v0.577.0 - ISC -->
<svg
  class="lucide lucide-map"
  xmlns="http://www.w3.org/2000/svg"
  width="24"
  height="24"
  viewBox="0 0 24 24"
  fill="none"
  stroke="currentColor"
  stroke-width="2"
  stroke-linecap="round"
  stroke-linejoin="round"
>
  <path d="M14.106 5.553a2 2 0 0 0 1.788 0l3.659-1.83A1 1 0 0 1 21 4.619v12.764a1 1 0 0 1-.553.894l-4.553 2.277a2 2 0 0 1-1.788 0l-4.212-2.106a2 2 0 0 0-1.788 0l-3.659 1.83A1 1 0 0 1 3 19.381V6.618a1 1 0 0 1 .553-.894l4.553-2.277a2 2 0 0 1 1.788 0z" />
  <path d="M15 5.764v15" />
  <path d="M9 3.236v15" />
</svg>
`,ms=`<!-- @license lucide-static v0.577.0 - ISC -->
<svg
  class="lucide lucide-minus"
  xmlns="http://www.w3.org/2000/svg"
  width="24"
  height="24"
  viewBox="0 0 24 24"
  fill="none"
  stroke="currentColor"
  stroke-width="2"
  stroke-linecap="round"
  stroke-linejoin="round"
>
  <path d="M5 12h14" />
</svg>
`,fs=`<!-- @license lucide-static v0.577.0 - ISC -->
<svg
  class="lucide lucide-plus"
  xmlns="http://www.w3.org/2000/svg"
  width="24"
  height="24"
  viewBox="0 0 24 24"
  fill="none"
  stroke="currentColor"
  stroke-width="2"
  stroke-linecap="round"
  stroke-linejoin="round"
>
  <path d="M5 12h14" />
  <path d="M12 5v14" />
</svg>
`,vs=`<!-- @license lucide-static v0.577.0 - ISC -->
<svg
  class="lucide lucide-search"
  xmlns="http://www.w3.org/2000/svg"
  width="24"
  height="24"
  viewBox="0 0 24 24"
  fill="none"
  stroke="currentColor"
  stroke-width="2"
  stroke-linecap="round"
  stroke-linejoin="round"
>
  <path d="m21 21-4.34-4.34" />
  <circle cx="11" cy="11" r="8" />
</svg>
`,$s=`<!-- @license lucide-static v0.577.0 - ISC -->
<svg
  class="lucide lucide-settings-2"
  xmlns="http://www.w3.org/2000/svg"
  width="24"
  height="24"
  viewBox="0 0 24 24"
  fill="none"
  stroke="currentColor"
  stroke-width="2"
  stroke-linecap="round"
  stroke-linejoin="round"
>
  <path d="M14 17H5" />
  <path d="M19 7h-9" />
  <circle cx="17" cy="17" r="3" />
  <circle cx="7" cy="7" r="3" />
</svg>
`,ws=`<!-- @license lucide-static v0.577.0 - ISC -->
<svg
  class="lucide lucide-smartphone"
  xmlns="http://www.w3.org/2000/svg"
  width="24"
  height="24"
  viewBox="0 0 24 24"
  fill="none"
  stroke="currentColor"
  stroke-width="2"
  stroke-linecap="round"
  stroke-linejoin="round"
>
  <rect width="14" height="20" x="5" y="2" rx="2" ry="2" />
  <path d="M12 18h.01" />
</svg>
`,bs=`<!-- @license lucide-static v0.577.0 - ISC -->
<svg
  class="lucide lucide-timer"
  xmlns="http://www.w3.org/2000/svg"
  width="24"
  height="24"
  viewBox="0 0 24 24"
  fill="none"
  stroke="currentColor"
  stroke-width="2"
  stroke-linecap="round"
  stroke-linejoin="round"
>
  <line x1="10" x2="14" y1="2" y2="2" />
  <line x1="12" x2="15" y1="14" y2="11" />
  <circle cx="12" cy="14" r="8" />
</svg>
`,ys=`<!-- @license lucide-static v0.577.0 - ISC -->
<svg
  class="lucide lucide-train-front"
  xmlns="http://www.w3.org/2000/svg"
  width="24"
  height="24"
  viewBox="0 0 24 24"
  fill="none"
  stroke="currentColor"
  stroke-width="2"
  stroke-linecap="round"
  stroke-linejoin="round"
>
  <path d="M8 3.1V7a4 4 0 0 0 8 0V3.1" />
  <path d="m9 15-1-1" />
  <path d="m15 15 1-1" />
  <path d="M9 19c-2.8 0-5-2.2-5-5v-4a8 8 0 0 1 16 0v4c0 2.8-2.2 5-5 5Z" />
  <path d="m8 19-2 3" />
  <path d="m16 19 2 3" />
</svg>
`,ks=`<!-- @license lucide-static v0.577.0 - ISC -->
<svg
  class="lucide lucide-volume-2"
  xmlns="http://www.w3.org/2000/svg"
  width="24"
  height="24"
  viewBox="0 0 24 24"
  fill="none"
  stroke="currentColor"
  stroke-width="2"
  stroke-linecap="round"
  stroke-linejoin="round"
>
  <path d="M11 4.702a.705.705 0 0 0-1.203-.498L6.413 7.587A1.4 1.4 0 0 1 5.416 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.416a1.4 1.4 0 0 1 .997.413l3.383 3.384A.705.705 0 0 0 11 19.298z" />
  <path d="M16 9a5 5 0 0 1 0 6" />
  <path d="M19.364 18.364a9 9 0 0 0 0-12.728" />
</svg>
`,xs=`<!-- @license lucide-static v0.577.0 - ISC -->
<svg
  class="lucide lucide-x"
  xmlns="http://www.w3.org/2000/svg"
  width="24"
  height="24"
  viewBox="0 0 24 24"
  fill="none"
  stroke="currentColor"
  stroke-width="2"
  stroke-linecap="round"
  stroke-linejoin="round"
>
  <path d="M18 6 6 18" />
  <path d="m6 6 12 12" />
</svg>
`,_s=`<!-- @license lucide-static v0.577.0 - ISC -->
<svg
  class="lucide lucide-zap"
  xmlns="http://www.w3.org/2000/svg"
  width="24"
  height="24"
  viewBox="0 0 24 24"
  fill="none"
  stroke="currentColor"
  stroke-width="2"
  stroke-linecap="round"
  stroke-linejoin="round"
>
  <path d="M4 14a1 1 0 0 1-.78-1.63l9.9-10.2a.5.5 0 0 1 .86.46l-1.92 6.02A1 1 0 0 0 13 10h7a1 1 0 0 1 .78 1.63l-9.9 10.2a.5.5 0 0 1-.86-.46l1.92-6.02A1 1 0 0 0 11 14z" />
</svg>
`,Ss=Object.assign({"/node_modules/lucide-static/icons/alarm-clock.svg":Gn,"/node_modules/lucide-static/icons/arrow-down-up.svg":Jn,"/node_modules/lucide-static/icons/arrow-down.svg":Yn,"/node_modules/lucide-static/icons/arrow-left.svg":Zn,"/node_modules/lucide-static/icons/arrow-right.svg":Qn,"/node_modules/lucide-static/icons/arrow-up-right.svg":Xn,"/node_modules/lucide-static/icons/bell-ring.svg":es,"/node_modules/lucide-static/icons/bell.svg":ts,"/node_modules/lucide-static/icons/check-circle-2.svg":ns,"/node_modules/lucide-static/icons/check.svg":ss,"/node_modules/lucide-static/icons/chevron-down.svg":os,"/node_modules/lucide-static/icons/chevron-right.svg":is,"/node_modules/lucide-static/icons/circle-help.svg":rs,"/node_modules/lucide-static/icons/clock-3.svg":as,"/node_modules/lucide-static/icons/clock-4.svg":cs,"/node_modules/lucide-static/icons/compass.svg":ls,"/node_modules/lucide-static/icons/history.svg":ds,"/node_modules/lucide-static/icons/info.svg":us,"/node_modules/lucide-static/icons/locate-fixed.svg":ps,"/node_modules/lucide-static/icons/map-pin.svg":hs,"/node_modules/lucide-static/icons/map.svg":gs,"/node_modules/lucide-static/icons/minus.svg":ms,"/node_modules/lucide-static/icons/plus.svg":fs,"/node_modules/lucide-static/icons/search.svg":vs,"/node_modules/lucide-static/icons/settings-2.svg":$s,"/node_modules/lucide-static/icons/smartphone.svg":ws,"/node_modules/lucide-static/icons/timer.svg":bs,"/node_modules/lucide-static/icons/train-front.svg":ys,"/node_modules/lucide-static/icons/volume-2.svg":ks,"/node_modules/lucide-static/icons/x.svg":xs,"/node_modules/lucide-static/icons/zap.svg":_s});function y(e,t=""){return(Ss[`/node_modules/lucide-static/icons/${e}.svg`]||"").replace(/<!--[\s\S]*?-->/g,"").replace(/<svg\b/,`<svg aria-hidden="true" focusable="false" class="icon ${t}"`)}const _e="railmate:v1:active",Ve="railmate:v1:recent",vt="railmate:v1:prefs";let $t=!0;try{localStorage.setItem("railmate:probe","1"),localStorage.removeItem("railmate:probe")}catch{$t=!1}const js=()=>$t;function Se(e,t){try{const n=localStorage.getItem(e);return n?JSON.parse(n):t}catch{return t}}function te(e,t){try{t===null?localStorage.removeItem(e):localStorage.setItem(e,JSON.stringify(t))}catch{$t=!1}}function wt(){const e=Se(_e,null);return Zt(e)?e:null}function on(){const e=Se(Ve,[]);return Array.isArray(e)?e.filter(Zt).slice(0,6):[]}function rn(){const e=Se(vt,null);return Object.fromEntries(Object.entries(Ut).map(([t,n])=>[t,typeof(e==null?void 0:e[t])=="boolean"?e[t]:n]))}function bt(){return window.self!==window.top}function Ae(){return!window.isSecureContext||!("Notification"in window)?"no":bt()&&Notification.permission!=="granted"?"embedded":Notification.permission}const an={no:"此瀏覽器不支援",embedded:"請在新分頁開啟",default:"尚未授權",denied:"已封鎖",granted:"已允許"},Cs="serviceWorker"in navigator&&window.isSecureContext&&!bt()?navigator.serviceWorker.register("./rail-alert-sw.js",{scope:"./"}).then(e=>e.active?e:navigator.serviceWorker.ready).catch(()=>{}):Promise.resolve(void 0);async function yt(e,t,n){if(Ae()!=="granted")return!1;try{const s={body:t,tag:n,icon:"./railmate-192.png"},o=await Promise.race([Cs,new Promise(i=>setTimeout(i,1200))]);return o!=null&&o.active?await o.showNotification(e,s):new Notification(e,s),!0}catch{return!1}}let X;function Fe(){return(X==null?void 0:X.state)==="running"}async function Ke(){try{const e=window.AudioContext||window.webkitAudioContext;return e?(X||(X=new e),X.state!=="running"&&await X.resume(),X.state==="running"):!1}catch{return!1}}function kt(){if(!X||X.state!=="running")return!1;const e=X;return[659.25,783.99,987.77].forEach((t,n)=>{const s=e.currentTime+n*.14,o=e.createOscillator(),i=e.createGain();o.type="sine",o.frequency.value=t,i.gain.setValueAtTime(.001,s),i.gain.exponentialRampToValueAtTime(.22,s+.025),i.gain.exponentialRampToValueAtTime(.001,s+.35),o.connect(i).connect(e.destination),o.start(s),o.stop(s+.37)}),!0}function xt(){return typeof navigator.vibrate=="function"?navigator.vibrate([170,90,220]):!1}function _t(e){if(!("speechSynthesis"in window)||!("SpeechSynthesisUtterance"in window))return!1;const t=window.speechSynthesis.getVoices().find(s=>/^(zh[-_]HK|yue)/i.test(s.lang));if(!t)return!1;const n=new SpeechSynthesisUtterance(e);return n.voice=t,n.lang=t.lang,window.speechSynthesis.cancel(),window.speechSynthesis.speak(n),!0}let W,Qe=!1,Lt=!1;async function Ms(e,t){if(Lt=e,!e){W&&!W.released&&await W.release().catch(()=>{});return}if(!(!("wakeLock"in navigator)||document.hidden||Qe||W&&!W.released)){Qe=!0;try{W=await navigator.wakeLock.request("screen"),!Lt&&!W.released&&await W.release().catch(()=>{}),W.addEventListener("release",t,{once:!0})}catch{}finally{Qe=!1,t()}}}function cn(){return!!(W&&!W.released)}const at="https://cw91020251212.github.io/japan-train-reminder-rewrite/",ue=document.querySelector("#app"),Is=[0,1,2,3,5,10,15],ln={jp:["x9042","p1188","x9022","x9008"],hk:["hk-TWL","hk-ISL","hk-TML","hk-KTL","TWL","ISL","TML","KTL"]},As={x9042:"JR 東日本",p1188:"JR 東海",x9022:"東京地下鐵",x9008:"大阪 Metro"},Ts={x9022:"銀座線",x9008:"御堂筋線"},dn={x9042:"#78a730",p1188:"#4c76a0",x9022:"#c7802a",x9008:"#ae4147"};let De=[],re="loading";const Ge="railmate:v2:jp-recents",Oe="railmate:v2:type",fe=e=>`${e.routeId}:${e.from}:${e.to}:${e.direction}`,un=()=>{const e=wt();return(e==null?void 0:e.draft.region)==="hk"?e:null};function pn(){const e=Se(Ge,[]);return Array.isArray(e)?e.filter(Yt).filter(t=>t.region==="jp").slice(0,6):[]}let f=un(),ne=on(),me=pn(),j=rn();var Pt;const Z=(Pt=wt())==null?void 0:Pt.draft;let c=f?{...f.draft}:(Z==null?void 0:Z.region)==="jp"?{...ce(),routeId:Z.routeId,from:Z.from,to:Z.to,direction:Z.direction}:ce(),g=null,He="",hn=null,Ne=-1,ct="waiting",H=Xt([]),K="direct",L=[Pe()],pe=-1;const N={from:"",to:""};let we,v,ge=(Z==null?void 0:Z.region)==="jp",qe,ae=Se(Oe,"large")==="xl"?"xl":"large";document.documentElement.dataset.typeScale=ae;let z=null,G="plan",Bt=0,gn="",lt="",Xe=!1,ze=null,D=null,he="",Q=35,V=Ae(),dt=document.hidden?Date.now():0;const Ue=(e,t)=>e===t?" active":"",le=(e,t)=>T(e==null?void 0:e.stops[t]),F=e=>De.find(t=>t.id===e),O=e=>Ts[e.id]||e.name,Te=e=>As[e.id]||e.operator,St=()=>F(c.routeId),Ce=()=>(g!==null||f!==null)&&z===null,Le=e=>{const t=F(e.routeId);return{from:le(t,e.from),to:le(t,e.to),r:t}};function m(e,t,n="",s="",o=""){return`<button type="button" class="${s}" data-action="${t}" ${o}>${n?y(n):""}${e}</button>`}function Nt(e,t,n){return m(e,t,n,"nav-item"+Ue(G,t),G===t?'aria-current="page"':"")}function Ls(){return'<span class="brand-icon"><img src="./railmate.svg" width="40" height="40" alt=""></span><span class="brand-copy"><strong>到站提醒</strong><small>RAILMATE</small></span>'}function Bs(){return'<svg class="rail-graphic" viewBox="0 0 390 224" fill="none" aria-hidden="true"><path d="M8 210H190c70 0 70-90 130-90h100M126 228h130c87 0 87-158 180-158M34 190h102c56 0 61-120 141-120h126M211 245c70-14 77-47 104-60 29-14 50-17 111-17" stroke="currentColor" stroke-width="1.15"/><g fill="#f2ead8" stroke="currentColor" stroke-width="1.3"><circle cx="138" cy="190" r="5"/><circle cx="190" cy="210" r="5"/><circle cx="320" cy="120" r="5"/><circle cx="277" cy="70" r="5"/><circle cx="365" cy="70" r="5"/><circle cx="370" cy="172" r="5"/></g></svg>'}function Ns(){return`<section class="hero" aria-labelledby="hero-title"><div class="hero-art" aria-hidden="true"></div>${Bs()}<div class="hero-copy"><span class="hero-note"><span></span> 日本・香港鐵路</span><h1 id="hero-title">落車前，提你一聲。</h1><p>${c.region==="jp"?"用手機定位查看附近車站，接近落車站時會收到提示。":"用你設定嘅時間，喺香港搭車時提醒你。"}</p></div><div class="hero-caption" aria-hidden="true"><span>01</span><span>RAILMATE JOURNEY GUIDE</span></div></section>`}function qs(){return`<div class="region-switch" role="group" aria-label="鐵路地區">${["jp","hk"].map(e=>`<button type="button" data-action="region" data-value="${e}" aria-pressed="${c.region===e}" class="region${Ue(c.region,e)}"><span aria-hidden="true" class="flag ${e}">${e==="hk"?"✿":""}</span><span>${We[e]}</span></button>`).join("")}</div>`}function Es(e,t=!1){const n=T(e.stops[0]),s=T(e.stops.at(-1));return`<span class="line-bullet" style="--line-color:${/^#[\da-f]{6}$/i.test(e.color||"")?e.color:dn[e.id]||"#638078"}">${y("train-front")}</span><span class="line-copy"><strong>${p(O(e))}</strong><small>${p(Te(e))}${e.tag?` · ${p(e.tag)}`:""}${t?"":` · ${e.loop?`${e.stops.length} 站環線`:`${p(n)} — ${p(s)}`}`}</small></span>`}function Be(e,t,n=""){return`<div class="step-head"><span class="step-number">${e}</span><div><h3>${t}</h3>${n?`<p>${n}</p>`:""}</div></div>`}function et(e,t,n,s,o=!1,i){return`<button type="button" class="chooser${n?" is-set":""}" data-action="pick-${e}" ${o?"disabled":""} aria-label="${p(t)}${n?`：${p(n)}`:""}">${y(s)}<span>${i?q(i):p(n||t)}</span>${y(e==="route"?"search":"chevron-down","end-icon")}</button>`}function jt(e){return e.line.loop?`${e.draft.direction===1?"外環":"內環"} · 下一站 ${T(e.stops[1])}`:`往 ${T(e.line.stops.at(e.draft.to>e.draft.from?-1:0))} 方向`}function Rs(){const e=u=>{var x;const l=u==="from"?"起點":"終點",w=(x=H.station(N[u]))==null?void 0:x.stop;return`<div><span class="tiny-label">${l}</span>${m(w?`<span>${q(w)}</span>`:`揀${l}`,`pick-journey-${u}`,"map-pin",`chooser${w?" is-set":""}`,`aria-label="${p(w?`${l}：${T(w)}`:`揀${l}`)}"${H.stations.length?"":" disabled"}`)}</div>`},t=K==="custom",n=t?rt(L,F):we,s=n?Un(n):[],o=s.filter(u=>!u.clear.length),i=n?`<section class="journey-plan" aria-label="全程站序"><h3>${t?"已選行程":"建議行程"} · ${n.legs.length-1} 次轉車</h3>${t?"":"<p>按站數同轉車次數規劃，唔代表最快班次。</p>"}<ol>${n.legs.map((u,l)=>{const w=n.legs[l-1];return`<li>${w?`<span class="journey-transfer">${p(T(w.stops.at(-1)))}轉乘${p(ee(u.line))}${Ie(w.stops.at(-1),u.stops[0],t)?"":` · 喺${p(T(u.stops[0]))}上車`}</span>`:""}<strong>${p(ee(u.line))} · ${p(jt(u))}</strong>${p(T(u.stops[0]))} → ${p(T(u.stops.at(-1)))} · ${u.stops.length-1} 段站距</li>`}).join("")}</ol></section>`:t?L.some((u,l)=>l>0&&u.routeId&&u.routeId===L[l-1].routeId)?'<p class="field-message">相鄰兩段用咗同一路段。請合併成一段，或者改揀轉乘路線。</p>':"":N.from&&N.to?`<p class="field-message">呢兩站暫時未能自動連接。已知行程可以${m("自行設定各段","jp-custom","","text-button")}。</p>`:"",r=n?en(n):void 0,a=r&&n?Ht(r.stops,{index:-1,signal:"waiting"},q,y,{transfers:r.transfers,firstLine:ee(n.legs[0].line),activeEnd:r.stops.length-1}):"",h=t?Kn(L,F):`<div class="form-step journey-picker"><h3>揀起點同終點</h3><div class="station-fields">${e("from")}${m("","journey-swap","arrow-down-up","swap icon-button",`aria-label="對調起點與終點" ${N.from&&N.to?"":"disabled"}`)}${e("to")}</div></div>`,d=o.length?`<p class="field-message">第 ${o.map(u=>u.leg+1).join("、")} 段站位太近，手機未必分到路線，可能冇提示。請對照站序同站牌，或揀另一個行程。</p>`:s.length?'<p class="field-hint">部分站位太近，定位可能要等到下一個可分辨嘅車站先更新。</p>':"";return`${h}${i}${d}<div class="journey-options">${m("開始行程定位","journey-start","map-pin","button primary",n?"":"disabled")}${t?"":m("試玩轉車示範","journey-demo","train-front","button secondary",H.stations.length&&!(f&&!f.result)?"":"disabled")}</div>${a}`}function Ps(){const e=St(),{from:t,to:n}=Le(c),s=ln[c.region].map(F).filter($=>!!$).slice(0,4),o=e&&c.from>=0?e.loop?"":c.to>=0?`往 ${le(e,gt(e,c)===1?e.stops.length-1:0)} 方向`:"":"",i=e&&e.loop&&c.from>=0?(c.from+e.stops.length+1)%e.stops.length:-1,r=e&&e.loop&&c.from>=0?(c.from+e.stops.length-1)%e.stops.length:-1,a=(e==null?void 0:e.id)==="x9042"?"外環 ":"",h=(e==null?void 0:e.id)==="x9042"?"內環 ":"",d=e?xe(e,c):[],u=!!(e&&d.length>1),l=!!(c.region==="jp"&&(e!=null&&e.loop)&&!ge),w=c.region==="jp",x=!!ot(e,c)&&!l,_=w&&K!=="direct";return`<section class="card plan-card" id="plan"><div class="section-header"><div class="section-id"><span class="section-icon">${y("route")}</span><div><h2>${z?"修改提醒":"設定行程"}</h2><p>${_?K==="custom"?"出發前設定全程，沿途自動提示。":"揀起點同終點，睇轉車站同乘車方向。":w?"揀路線、上車站同落車站。":"先揀路線同車站，再設定提醒時間。"}</p></div></div>${qs()}</div>
  ${z?`<div class="inline-note edit-note">${y("info")}<span>確認新設定之前，香港倒數繼續運行。</span>${m("返回倒數","discard","","text-button")}</div>`:""}
  ${w?`<div class="journey-options" role="group" aria-label="日本行程設定方式">${[["journey","規劃轉車"],["direct","單線定位"],["custom","自訂全程"]].map(([$,C])=>m(C,`jp-${$}`,"","button "+(K===$?"primary":"secondary"),`aria-pressed="${K===$}"`)).join("")}</div>${K==="journey"&&H.lineIds.length?`<p class="journey-cover">自動規劃：東京、大阪 ${H.lineIds.length} 條路線。其他路段可用「自訂全程」。</p>`:""}`:""}
  ${_?Rs()+"</section>":`
  <div class="form-step">${Be("01","揀路線")}${et("route","搜尋路線或站名",e?`${O(e)} · ${Te(e)}`:"","search",re!=="ready")}
    ${re==="failed"?`<div class="field-message">未能載入站序。${m("再試一次","reload-data","","text-button")}</div>`:re==="loading"?'<p class="field-message">載入鐵路資料中…</p>':e?`<p class="field-hint">${y("info")} ${p(e.loop?`${e.stops.length} 站環線`:`${le(e,0)} ↔ ${le(e,e.stops.length-1)}`)} · 站序不代表實際班次停站</p>`:`<div class="route-popular"><span class="tiny-label">常用路線</span><div class="chips">${s.map($=>`<button type="button" class="chip" data-action="select-route" data-value="${p($.id)}"><span class="chip-dot" style="--dot:${/^#[\da-f]{6}$/i.test($.color||"")?$.color:dn[$.id]||"#648379"}"></span>${p(O($))}</button>`).join("")}</div></div>`}</div>
  <div class="form-step">${Be("02","揀上車站同落車站")}
    <div class="station-fields"><label>上車站${et("from","揀上車站",t,"map-pin",!e,e==null?void 0:e.stops[c.from])}</label><button type="button" aria-label="對調上車站與落車站" title="對調車站" class="swap icon-button" data-action="swap" ${u?"":"disabled"}>${y("arrow-down-up")}</button><label>落車站${et("to","揀落車站",n,"map-pin",!e||!t,e==null?void 0:e.stops[c.to])}</label></div>
    ${e!=null&&e.loop&&i!==-1?`<div class="loop"><span class="tiny-label">環線方向：跟車上顯示揀啱方向</span><div class="segmented">${m(`${a}下一站：${p(le(e,i))}`,"direction","","seg"+(!l&&c.direction===1?" active":""),`aria-pressed="${!l&&c.direction===1}" data-value="1"`)}${m(`${h}下一站：${p(le(e,r))}`,"direction","","seg"+(!l&&c.direction===-1?" active":""),`aria-pressed="${!l&&c.direction===-1}" data-value="-1"`)}</div></div>`:""}
    ${u&&!l?`<div class="trip-strip"><span class="dot-hollow"></span><b>${p(t)}</b><span class="trip-dash"></span><span>${d.length-1} 段站距</span><span class="trip-dash"></span><span class="dot-solid"></span><b>${p(n)}</b>${o?`<small>${p(o)}</small>`:""}</div>`:""}
  </div>
  ${w?`<div class="form-step gps-setup-note">${Be("03","開始手機定位","手機會用可用嘅 GPS、Wi-Fi 或流動網絡定位。乘車時請保持頁面開啟。")}
    ${u&&l?'<p class="field-message">請先揀環線方向。</p>':""}
    ${u&&!l&&!x?'<p class="field-message">此路段欠缺可用站點座標，請選其他路段。</p>':""}
    <div class="gps-setup-actions">${m("開始定位","start-gps","map-pin","button primary",x?"":"disabled")}${m("試玩山手線示範","demo","train-front","button secondary",re==="ready"&&!(f&&!f.result)?"":"disabled")}</div></div>`:`<div class="form-step time-step">${Be("03","設定提醒時間")}
    <div class="time-controls"><div><div class="segmented mode" role="group" aria-label="到站時間輸入方式">${m("乘車需時","duration","","seg"+Ue(c.mode,"duration"),`aria-pressed="${c.mode==="duration"}"`)}${m("預計到站","clock","","seg"+Ue(c.mode,"clock"),`aria-pressed="${c.mode==="clock"}"`)}</div>
    ${c.mode==="duration"?`<label class="time-input"><input id="minutes" inputmode="numeric" type="number" min="1" max="720" placeholder="例如 25" value="${p(c.minutes)}" aria-label="乘車時間，分鐘"><span>分鐘</span></label>`:`<label class="time-input"><input id="clock" type="time" value="${p(c.clock)}" aria-label="預計到站時間"><span>${Me[c.region]}</span></label>`}</div>
    <div><label class="tiny-label" for="lead">提前幾耐提醒</label><select id="lead" class="full-select">${Is.map($=>`<option value="${$}" ${$===c.lead?"selected":""}>${$===0?"預計到站時間提醒":`提前 ${$} 分鐘`}</option>`).join("")}</select></div></div>
    <p class="field-hint">${y("info")} 自行按車票或官方班次輸入；本站不提供即時到站時間。</p>
    <div class="time-preview" id="time-preview"></div>
  </div><div class="form-actions"><p>${y("smartphone")} 操作期間建議保持頁面開啟。</p>${m("確認提醒","review","bell","button primary",u?"":"disabled")}</div>`}</section>`}`}function Fs(){const e=f,{from:t,to:n,r:s}=Le(e.draft),o=Gt(e,Date.now()),i=o==="shown"||o==="missed";return`<section class="card monitor-card" id="plan"><div class="section-header"><div class="section-id"><span class="section-icon">${y("timer")}</span><div><h2>乘車倒數</h2><p>${p(s?`${O(s)} · ${Te(s)}`:We[e.draft.region])}</p></div></div><span class="status-tag ${i?"finished":"running"}"><span></span>${o==="missed"?"提醒時間已過":o==="shown"?"頁內已提示":"倒數中"}</span></div>
    <div class="countdown-block ${o==="shown"?"alerted":""}"><span class="overline">目的地 ／ DESTINATION</span><h3>${p(n||"已設定的落車站")}</h3><p>${o==="missed"?"頁面可能在背景或已關閉，未能確認提示有送出。":o==="shown"?"到咗預設提醒時間，請留意車上廣播及站牌。":"距離預設提醒仲有"}</p><strong class="digits" id="countdown" aria-live="off">${i?"00:00":Jt(e.alertAt-Date.now())}</strong><div class="progress" aria-hidden="true"><span id="time-progress"></span></div><div class="monitor-meta"><span>${y("bell")} <strong>${be(e.alertAt,e.startedAt,e.draft.region)}</strong> 提醒</span><span>${y("map-pin")} <strong>${be(e.arrival,e.startedAt,e.draft.region)}</strong> 預計到站</span></div><span class="count-note">${Me[e.draft.region]} · ${t?p(`${t} → ${n} · `):""}並非即時定位</span></div>
    <div class="inline-note" id="sound-warning" ${i||!j.sound||Fe()?"hidden":""}>${y("volume-2")}<span>重開或重新整理網頁後，可能需要再啟用提示聲。</span>${m("試聽並啟用","test","","text-button")}</div>
    <div class="monitor-bar">${m("修改提醒","edit","settings-2","button secondary")}${m(i?"完成行程":"取消提醒",i?"finish":"confirm-cancel",i?"check":"x",i?"button primary":"button outline-danger")}</div></section>`}function Je(){const e=v==null?void 0:v.plan.legs[v.tracker.leg+1];if(e)return{line:ee(e.line),board:e.stops[0],direction:jt(e)}}function Ye(e){if(!v)return e;const t=v.map.offsets[v.tracker.leg];return{index:e.index<0?-1:t+e.index,signal:e.signal,pendingFrom:t,observed:v.tracker.observed}}function mn(){if(v)return v.map.offsets[v.tracker.leg]+v.tracker.stops.length-1}function ut(e){if(!v)return"";const t=Je(),n=v.tracker.missedTransfer,s=n?`<p class="field-hint journey-missed">定位未確認曾經過 ${p(T(n))} 轉車站。</p>`:"";if(!t)return s;const o=e.tracker.stops.at(-1),i=!Ie(o,t.board,v.plan.custom);return`<section class="journey-change" aria-label="下一次轉車"><h3>轉車站</h3>${q(o)}<p>轉乘 <b>${p(t.line)}</b> · ${p(t.direction)}${i?`<br>請跟指示去 <b>${p(T(t.board))}</b> 上車。`:""}</p>${v.tracker.awaitingTransfer?'<p class="journey-await">等緊下一段嘅可靠位置。請對照站牌轉車。</p>':""}</section>${s}`}function Ds(e){return(v==null?void 0:v.plan.legs[v.tracker.leg].line)??e.line}function fn(e){const t=Ds(e);if(v){const{plan:n,tracker:s}=v;return`${p(ee(t))} · 第 ${s.leg+1} 段／共 ${n.legs.length} 段${e.demo?"":` · ${p(jt(n.legs[s.leg]))}`}`}return`${p(O(t))} · ${p(Te(t))}`}function vn(e){var t;return Hn(e.tracker.stops,e.tracker.snapshot(),e.warning,e.demo,!e.demo&&j.sound&&!Fe(),Je(),(t=v==null?void 0:v.plan.legs.at(-1))==null?void 0:t.stops.at(-1))}function Os(){const e=g;He=vn(e);const t=e.tracker.snapshot(),n=Ye(t),s=mn();hn=e,Ne=n.index,ct=n.signal;const o=e.demo&&v;return`<section class="card monitor-card gps-monitor${e.demo?" gps-demo":""}${o?" gps-transfer-demo":""}" id="plan"><div class="section-header"><div class="section-id"><span class="section-icon">${y(e.demo?"train-front":"map-pin")}</span><div><h2>${e.demo?v?"東京轉車示範":"山手線示範":"日本乘車定位"}</h2><p id="gps-segment"${v?' class="journey-segment"':""}>${fn(e)}</p></div></div></div>
    <div id="gps-live" role="status" aria-live="polite" class="sr-only"></div>
    ${e.demo?`<div class="gps-status" data-level="warn"><strong>模擬位置・唔係真實定位</strong>${o?"":"<p>每撳一次，前進一站。</p>"}</div><div class="gps-demo-toolbar">${m("模擬下一站","demo-next","arrow-down","button primary",e.canSimulate?"":"disabled")}${m("由頭再試","demo-restart","","button secondary")}</div>`:`<div id="gps-warning">${ft(t,e.warning,!1,Je())}</div>`}
    ${v&&!e.demo?`<div id="gps-change">${ut(e)}</div>`:""}
    <div id="gps-route">${Ht((v==null?void 0:v.map.stops)??e.tracker.stops,n,q,y,v&&s!==void 0?{transfers:v.map.transfers,firstLine:ee(v.plan.legs[0].line),activeEnd:s}:void 0)}</div>
    ${o?`<div id="gps-change">${ut(e)}</div>`:""}
    <div id="gps-body">${He}</div>
    <div class="monitor-bar gps-actions">${e.demo?"":m("重新定位","restart-gps","map-pin","button secondary")}${e.demo?"":m("試聽提示","test","volume-2","button secondary")}${m(e.demo?"離開示範":"結束定位","stop-gps","x","button outline-danger")}</div>
    ${e.demo?"":'<p class="gps-setup-note">請保持頁面開啟。鎖屏、切換分頁或隧道內未必有定位或提醒。</p>'}</section>`}function pt(e,t){var P;if(g!==e)return;const n=(A,Y)=>{const S=document.querySelector(A);S&&S.dataset.rendered!==Y&&(S.innerHTML=Y,S.dataset.rendered=Y)},s=document.querySelector("#gps-body");if(s){const A=vn(e);A!==He&&(s.innerHTML=A,He=A)}const o=document.querySelector('[data-action="demo-next"]');o&&(o.disabled=!e.canSimulate);const i=t??e.tracker.snapshot(),r=Je(),a=Ye(i);n("#gps-segment",fn(e)),n("#gps-change",ut(e)),n("#gps-warning",ft(i,e.warning,!1,r));const h=document.querySelector("#gps-route");h&&(Ne!==a.index||ct!==a.signal)&&(Mn(h,a,mn()),Ne!==a.index&&ht(h,a),Ne=a.index,ct=a.signal);const d=document.querySelector("#gps-live"),u=T(e.tracker.stops[i.index]),l=i.signal==="confirmed"&&e.warning?it(e.warning,r):"",w=i.signal==="confirmed"?`${l?l+"。":""}附近車站：${u}`:((P=document.querySelector("#gps-body .gps-status strong"))==null?void 0:P.textContent)||"";if(d&&d.textContent!==w&&(d.textContent=w),(i.signal==="denied"||i.signal==="unsupported")&&R(),!(t!=null&&t.alert)||e.demo||document.hidden)return;const x=T(e.tracker.stops.at(-1)),_=`${it(t.alert,r)}：${x}`,$=r&&!Ie(e.tracker.stops.at(-1),r.board,v==null?void 0:v.plan.custom)?`，喺${T(r.board)}上車`:"",C=r?`請對照站牌，轉乘${r.line}${$}，${r.direction}。`:"請對照車內顯示或站牌。";j.sound&&kt(),j.vibration&&xt(),j.voice&&_t(`${_}。${C}`),yt(_,`${r?C:""}按手機位置配對站序，唔代表列車已停站。`,`railmate-location-${fe(e.draft)}-${(v==null?void 0:v.tracker.leg)??0}`)}function oe(e,t){var h,d,u;const n=((h=t==null?void 0:t.legs[0])==null?void 0:h.draft)??(e?{...ce(),routeId:"x9042",from:0,to:4}:c),s=F(n.routeId),o=ot(s,n);if(!s||!o||t&&!t.legs.every(l=>ot(l.line,l.draft))||!t&&!e&&s.loop&&!ge)return;const i=t?en(t):void 0,r=t&&i?new Vn(t,i.offsets):void 0;v=t&&i&&r?{plan:t,map:i,tracker:r}:void 0;let a;a=new Dn({...n},s,o,e,l=>pt(a,l),r?{tracker:r,demoPoints:(i==null?void 0:i.stops.filter(J))??[]}:void 0),g==null||g.clear(),g=a,e||(z=null,(f||((d=wt())==null?void 0:d.draft.region)==="jp")&&(f=null,te(_e,null)),j.sound&&Ke().then(()=>pt(a)),t||(me=[{...ce(),routeId:n.routeId,from:n.from,to:n.to,direction:n.direction},...me.filter(l=>fe(l)!==fe(n))].slice(0,6),te(Ge,me))),G="plan",k(e?'[data-action="demo-next"]':'[data-action="stop-gps"]'),e?a.simulate():document.hidden?a.pause():a.open(!0),R(),(u=document.querySelector(".monitor-card"))==null||u.scrollIntoView({block:"start",behavior:"instant"})}function Hs(){const e=g==null?void 0:g.demo,t=!!v;if(g==null||g.clear(),g=null,v=void 0,e){const n=new URL(location.href);["yamanote","transfer"].includes(n.searchParams.get("demo")??"")&&(n.searchParams.delete("demo"),history.replaceState(history.state,"",n))}G="plan",k(`[data-action="${t?e?"journey-demo":"journey-start":e?"demo":"start-gps"}"]`),R(),e||ve("已結束本次定位。")}function qt(e){var t;g==null||g.clear(),g=null,v=void 0,K="direct",c=e.region==="jp"?{...ce(),routeId:e.routeId,from:e.from,to:e.to,direction:e.direction}:{...e,clock:e.mode==="clock"?"":e.clock},ge=e.region==="jp",z=(f==null?void 0:f.id)??null,G="plan",k(),R(),(t=document.querySelector(".plan-card"))==null||t.scrollIntoView({block:"nearest"})}function $n(e=!1){const t=[...me,...ne.filter(i=>i.draft.region==="jp").map(i=>i.draft)],n=new Map;for(const i of t)n.has(fe(i))||n.set(fe(i),i);const o=[...[...n].map(([i,r])=>({id:i,draft:r})),...ne.filter(i=>i.draft.region==="hk")].filter(i=>{const r=F(i.draft.routeId);return!!(r&&r.region===i.draft.region&&xe(r,i.draft).length>1)});return`<section class="card ${e?"recent-full":"rail-card"}"><div class="side-head"><span class="side-icon history">${y("history")}</span><div><h2>最近行程</h2>${e?"<p>重新使用之前揀過嘅路線同車站。</p>":""}</div>${!e&&o.length?m("全部","recent","chevron-right","text-button side-link"):""}</div>
    ${o.length?`<div class="recent-items">${o.slice(0,e?6:2).map(i=>{const{from:r,to:a,r:h}=Le(i.draft);return`<button type="button" class="recent-row" data-action="reuse" data-value="${p(i.id)}" data-region="${i.draft.region}"><span><b>${p(r)} → ${p(a)}</b><small>${p(h&&O(h))} · ${i.draft.region==="jp"?"日本定位":i.draft.lead?`提前 ${i.draft.lead} 分鐘`:"預計到站提醒"}</small></span>${y("chevron-right")}</button>`}).join("")}</div>`:`<div class="recent-empty"><div class="empty-icon">${y("train-front")}</div><strong>${re==="loading"&&ne.length?"載入最近行程…":"未有行程紀錄"}</strong><p>完成第一次設定後，就可以喺呢度直接重用。</p>${e?m("設定行程","plan","arrow-right","button secondary"):""}</div>`}
    ${e&&o.length?`<div class="recent-actions">${m("返回設定","plan","arrow-left","button secondary")}${m("清除最近行程","clear-recent","","button outline-danger")}</div>`:""}</section>`}function zs(){return`<aside class="side" aria-label="提醒狀態與最近行程"><section class="card rail-card status-card"><div class="side-head"><span class="side-icon">${y("bell-ring")}</span><div><h2>提醒狀態</h2><p>上車前試一試</p></div></div><div class="status-rows"><div><span>${y("bell")} 系統通知</span><button type="button" class="pill ${V==="granted"?"ok":""}" data-action="settings">${an[V]}</button></div><div><span>${y("volume-2")} 頁內提示聲</span><span class="status-value" id="sound-state"></span></div></div>${m("試聽提示","test","volume-2","button secondary full")}<div class="inline-note">${y("info")}<span>切換分頁、關閉頁面或鎖屏後，提醒可能延遲或無法送出。</span></div></section>
 ${$n()}<section class="legacy-box"><span class="legacy-icon">${y("map")}</span><div><h3>想用進階功能？</h3><p>地圖揀站、車票相片等進階工具仍可喺舊版使用。</p><div><a href="${at}" target="_blank" rel="noopener">日本舊版 ${y("arrow-up-right")}</a><a href="${at}hk/" target="_blank" rel="noopener">香港舊版 ${y("arrow-up-right")}</a></div></div></section></aside>`}function wn(){ue.innerHTML=`<header class="topbar"><div class="wrap top-inner"><button type="button" class="brand" data-action="plan" aria-label="到站提醒首頁">${Ls()}</button><nav aria-label="主導覽">${Nt("行程設定","plan","compass")}${Nt("最近行程","recent","history")}</nav><div class="header-actions">${m(ae==="xl"?"還原大字":"放大字體","type","","type-button",`aria-pressed="${ae==="xl"}"`)}${m("<span>提醒設定</span>","settings","settings-2","settings-button",'aria-label="提醒設定"')}</div></div></header>
  <main id="main" class="wrap"><div class="rail-meta"><span><span class="meta-dot"></span> ${G==="plan"&&Ce()?"乘車模式":"鐵路出行工具"}</span>${!g&&c.region==="hk"?'<span class="region-clock" id="region-clock"></span>':""}</div>${G==="plan"?Ce()?"":Ns():'<div class="page-title"><span class="overline">JOURNEY HISTORY</span><h1>最近行程</h1><p>唔使由頭揀站，搵返上次嘅設定。</p></div>'}
  <div class="workspace"><div id="primary">${G==="recent"?$n(!0):g?Os():Ce()?Fs():Ps()}</div>${zs()}</div></main>
  <footer class="wrap foot"><div><strong>到站提醒 <span>RAILMATE</span></strong><p>非鐵路營運商官方服務 · 不提供即時班次</p></div><div><button type="button" class="text-button" data-action="help">使用說明與資料來源 ${y("arrow-up-right")}</button><span class="foot-sep"></span><a href="${at}" target="_blank" rel="noopener">原有網站 ${y("arrow-up-right")}</a></div></footer>
  <div id="toast" class="toast" role="status" aria-live="polite" hidden></div><dialog id="modal" class="modal" aria-labelledby="modal-title"></dialog>`;const e=document.querySelector("#gps-route");e&&g&&ht(e,Ye(g.tracker.snapshot())),ke()}function ke(){g&&g.check();const e=Date.now(),t=Ce()&&f?f.draft.region:c.region,n=document.querySelector("#region-clock");n&&(n.textContent=`${Me[t]} ${Kt(e,t)} · UTC+${t==="jp"?9:8}`);const s=document.querySelector("#sound-state");s&&(s.textContent=j.sound?Fe()?"已就緒":"待啟用":"已關閉");const o=document.querySelector("#sound-warning");o&&(o.hidden=!f||!!f.result||!j.sound||Fe());const i=document.querySelector("#time-preview");if(i){const r=(c.mode==="clock"?c.clock:c.minutes)!=="",a=mt(c,e),h=r?"error"in a?`<p class="field-message">${p(a.error)}</p>`:`<div class="mini-time">${y("clock-3")} <span><b>${be(a.alertAt,e,c.region)}</b> 提醒 <i></i> <b>${be(a.arrival,e,c.region)}</b> 預計到站 <small>（${Me[c.region]}）</small></span></div>`:"";i.innerHTML!==h&&(i.innerHTML=h)}if(f){const r=document.querySelector("#countdown");r&&(r.textContent=Jt(f.alertAt-e));const a=document.querySelector("#time-progress");a&&(a.style.width=`${Math.min(100,Math.max(0,100*(e-f.startedAt)/(f.alertAt-f.startedAt)))}%`)}}function k(e=null){var r;const t=document.activeElement,n=hn===g?tt(ue):null,s=n==null?void 0:n.scrollTop,o=e||(t!=null&&t.dataset.action?`[data-action="${CSS.escape(t.dataset.action)}"]${t.dataset.value?`[data-value="${CSS.escape(t.dataset.value)}"]`:""}`:t!=null&&t.id?`#${CSS.escape(t.id)}`:"");wn();const i=tt(ue);s!==void 0&&i&&i.scrollTo({top:s,behavior:"instant"}),o?(r=document.querySelector(o))==null||r.focus({preventScroll:!0}):n&&n===t&&(i==null||i.focus({preventScroll:!0}))}function ve(e){const t=document.querySelector("#toast");t.textContent=e,t.hidden=!1,clearTimeout(Bt),Bt=window.setTimeout(()=>{t.hidden=!0},4700)}function ie(e,t,n,s=""){const o=document.querySelector("#modal");if(!o.open){const i=document.activeElement;lt=i!=null&&i.dataset.action?`[data-action="${CSS.escape(i.dataset.action)}"]`:""}return o.className=`modal ${s}`,o.innerHTML=`<div class="modal-head"><div><span class="overline">${t}</span><h2 id="modal-title">${e}</h2></div>${m("","close","x","icon-button",'aria-label="關閉視窗"')}</div>${n}`,o.open||o.showModal(),o}function E(){var t;const e=document.querySelector("#modal");e==null||e.close(),D=null,ze=null,qe=void 0,lt&&((t=document.querySelector(lt))==null||t.focus({preventScroll:!0}))}function Ct(){const e=document.querySelector("#picker-results");if(!(!e||!D))if(D==="journey-from"||D==="journey-to"){const t=D==="journey-from"?"from":"to",n=t==="from"?"to":"from",s=H.stations.filter(o=>o.id!==N[n]&&(!he||Tt(o.stop,he)));e.innerHTML=s.length?`<p class="results-count">${s.length} 個候選站</p>${s.slice(0,Q).map(o=>`<button type="button" class="result-row" data-action="select-journey-${t}" data-value="${p(o.id)}"><span class="line-copy"><strong>${q(o.stop)}</strong><small>${p(o.lines.map(ee).join(" · "))}</small></span>${y("chevron-right","end-icon")}</button>`).join("")}${s.length>Q?m("查看更多車站","more","chevron-down","button secondary full"):""}`:'<p class="no-results">支援路線入面搵唔到呢個站。</p>'}else if(D==="route"||D==="custom-route"){const t=D==="custom-route",s=De.filter(r=>t?r.region==="jp"&&r.stops.length>1&&r.stops.every(J):r.region===c.region).filter(r=>!he||Tn({...r,aliases:[...r.aliases||[],O(r),Te(r)]},he)),o=ln[c.region],i=r=>{const a=o.indexOf(r.id);return a===-1?99:a};s.sort((r,a)=>i(r)-i(a)||O(r).localeCompare(O(a),c.region==="jp"?"ja":"zh-HK")||r.id.localeCompare(a.id)),e.innerHTML=s.length?`<p class="results-count">${s.length} 個路段 · 同名路線可能有不同起訖</p>${s.slice(0,Q).map(r=>`<button type="button" class="result-row" data-action="${t?"select-custom-route":"select-route"}" data-value="${p(r.id)}">${Es(r)}${y(r.id===c.routeId?"check":"chevron-right","end-icon")}</button>`).join("")}${s.length>Q?m("查看更多路段","more","chevron-down","button secondary full"):""}`:'<p class="no-results">搵唔到符合嘅路線。試下用站名、營運商或較短嘅關鍵字。</p>'}else{const t=D==="custom-from"||D==="custom-to",n=t?L[pe]:c,s=n&&F(n.routeId);if(!s)return;const o=D.endsWith("from")?"from":"to",r=(o==="from"?s.stops.map((a,h)=>h):Ln(s,n.from,n.direction)).filter(a=>Tt(s.stops[a],he));e.innerHTML=r.length?`<p class="results-count">${p(O(s))} · ${r.length} 個候選站</p>${r.slice(0,Q).map(a=>`<button type="button" class="result-row" data-action="select-${t?"custom-":""}${o}" data-value="${a}"><span class="number-dot">${String(a+1).padStart(2,"0")}</span><span class="line-copy"><strong>${q(s.stops[a])}</strong><small>${o==="to"&&!s.loop?`往 ${p(le(s,a>n.from?s.stops.length-1:0))} 方向`:p(O(s))}</small></span>${y(n[o]===a?"check":"chevron-right","end-icon")}</button>`).join("")}${r.length>Q?m("查看更多車站","more","chevron-down","button secondary full"):""}`:'<p class="no-results">搵唔到符合嘅車站。請試另一個字。</p>'}}function $e(e){var n;D=e,he="",Q=35;const t={route:"搜尋路線或站名",from:"揀上車站",to:"揀落車站","journey-from":"揀起點","journey-to":"揀終點","custom-route":"搜尋日本路線或站名","custom-from":"揀本段上車站","custom-to":"揀本段落車站"};ie(t[e],e==="route"?`${We[c.region]}鐵路`:"沿線選站",`<label class="picker-search">${y("search")}<input id="picker-query" type="search" autocomplete="off" placeholder="${e==="route"?"例如 山手線、東京、JR":"輸入車站名稱"}" aria-label="${t[e]}"></label><div class="picker-results" id="picker-results" aria-label="搜尋結果"></div>`,"picker-modal"),Ct(),(n=document.querySelector("#picker-query"))==null||n.focus()}function Et(){V=Ae();const e=V==="embedded"?"內嵌預覽可能禁止授權；可用下方按鈕在新分頁重試。":V==="denied"?"可喺瀏覽器網站設定解除封鎖，然後返回重試。":"只有網頁正在運作並收到可用資料，先會嘗試送出提示。",t=[["sound","頁內提示聲","短促三聲提示，請先試聽。","volume-2"],["vibration","震動","只喺有支援嘅裝置生效。","smartphone"],["voice","粵語讀出落車站","需要裝置提供粵語語音。","bell"],["gpsScreen","日本定位時嘗試保持螢幕常亮","視乎瀏覽器及電量，鎖屏後仍可能中斷定位。","zap"],["screen","香港倒數時嘗試保持螢幕常亮","視乎瀏覽器及電量，唔等於背景提醒。","zap"]].map(([s,o,i,r])=>`<label class="toggle-row">${y(r)}<span><b>${o}</b><small>${i}</small></span><input type="checkbox" id="setting-${s}" ${j[s]?"checked":""} role="switch"></label>`).join(""),n=bt()?`<a class="button secondary" href="${p(new URL("./",location.href).href)}" target="_blank" rel="noopener">在新分頁開啟 ${y("arrow-up-right")}</a>`:"";ie("提醒設定","裝置與權限",`<div class="settings-body"><div class="permission-box"><div><b>系統通知</b><span class="pill">${an[V]}</span></div><p>${e}</p><div class="modal-actions mini">${n}${V==="default"?m("要求通知權限","permission","bell","button primary"):V==="granted"?m("試送通知","test-notify","bell","button secondary"):""}</div><p id="permission-result" role="status">${p(gn)}</p></div>${t}<p class="field-hint" id="wake-state">${(g?j.gpsScreen:j.screen)?cn()?"螢幕常亮已啟動。":"未啟動螢幕常亮；需開始行程並獲瀏覽器允許。":""}</p>${js()?"":'<p class="field-message">未能使用本機儲存；設定可能唔會保留。</p>'}</div><div class="modal-actions">${m("試聽提示","test","volume-2","button secondary")}${m("完成","close","check","button primary")}</div>`)}function Us(){var i;const e=St();if(c.region!=="hk"||!e||xe(e,c).length<2)return;const t=Date.now(),n=mt(c,t);if("error"in n){ve(n.error),(i=document.querySelector(c.mode==="clock"?"#clock":"#minutes"))==null||i.focus();return}ze=n;const{from:s,to:o}=Le(c);ie("確認到站提醒","準備乘車",`<div class="review-journey"><small>${p(O(e))} · ${We[c.region]}</small><b>${p(s)} ${y("arrow-right")} ${p(o)}</b></div><div class="review-times"><div><span>提醒時間</span><strong>${be(n.alertAt,t,c.region)}</strong></div><div><span>預計到站</span><strong>${be(n.arrival,t,c.region)}</strong></div></div><p class="field-hint">${Me[c.region]} · ${c.mode==="duration"?"時間以撳「開始倒數」嗰刻起計。":"以你輸入嘅時間為準。"}</p><div class="inline-note">${y("info")}<span>唔係即時列車位置。保持頁面開啟；鎖屏、換分頁、關閉後或會收唔到提醒。</span></div><div class="modal-actions">${m("返回修改","close","","button secondary")}${m("開始倒數","start","timer","button primary")}</div>`)}async function bn(){var e;re="loading",k();try{const t=await fetch("./rail-data.json");if(!t.ok)throw new Error("data unavailable");const n=await t.json();if(!Array.isArray(n)||!n.length)throw new Error("invalid data");De=n,H=Xt(De),re="ready"}catch{re="failed"}if(!((e=document.querySelector("#modal"))!=null&&e.open)){const t=new URLSearchParams(location.search).get("demo");if(re==="ready"&&!g&&!(f&&!f.result)){if(t==="yamanote"){oe(!0);return}const n=t==="transfer"?tn(H):void 0;if(n){K="journey",oe(!0,n);return}}k()}}async function Ws(){const e=await Ke(),t=j.sound&&e&&kt(),n=j.vibration&&xt(),s=j.voice&&_t("提示測試，請留意下一個落車站。"),o=[j.sound?t?"已播放提示聲":"未能播放聲音，請檢查瀏覽器及媒體音量":"提示聲已關閉",j.vibration?n?"已要求震動":"未能使用震動":"",j.voice?s?"已要求粵語提示":"裝置沒有可用粵語語音":""].filter(Boolean).join(" · ");ke(),g&&pt(g);const i=document.querySelector("#permission-result");i?i.textContent=o:ve(o)}function Rt(e){G=e,k(),window.scrollTo({top:0,behavior:"instant"})}function R(){Ms(!!(!document.hidden&&(g&&j.gpsScreen&&!g.demo&&!["denied","unsupported"].includes(g.tracker.snapshot().signal)||f&&!f.result&&j.screen)),()=>{const e=document.querySelector("#wake-state");e&&(g?j.gpsScreen:j.screen)&&(e.textContent=cn()?"螢幕常亮已啟動。":"瀏覽器未有維持螢幕常亮。")})}function Vs(e){ne=[e,...ne.filter(t=>t.draft.routeId!==e.draft.routeId||t.draft.from!==e.draft.from||t.draft.to!==e.draft.to||t.draft.direction!==e.draft.direction)].slice(0,6),te(Ve,ne)}function Ks(){var s,o;if(c.region!=="hk")return;const e=Date.now(),t=c.mode==="clock"&&ze?ze:mt(c,e);if("error"in t||t.alertAt<=e){E(),ve("提醒時間已過或設定不適用，請重新確認。");return}j.sound&&Ke();const n={id:((s=crypto.randomUUID)==null?void 0:s.call(crypto))||`${e}-${Math.random()}`,draft:{...c},startedAt:e,...t};f=n,z=null,G="plan",te(_e,n),Vs(n),E(),k(),R(),(o=document.querySelector(".monitor-card"))==null||o.scrollIntoView({block:"nearest"})}function Gs(){var t;const e=((t=f==null?void 0:f.draft)==null?void 0:t.region)??c.region;f=null,z=null,c=ce(e),te(_e,null),E(),k(),R(),ve("已結束本次倒數。")}function Ze(){var o;if(ke(),!f||Xe||f.result)return;const e=Nn(f,Date.now(),document.hidden,dt);if(!e)return;const t=f;if(Xe=!0,t.result=e,te(_e,t),e==="shown"){const i=Le(t.draft).to||"設定的落車站";j.sound&&kt(),j.vibration&&xt(),j.voice&&_t(`預計接近${i}，請準備落車。`),yt(`準備落車：${i}`,"已到你設定嘅提示時間。請留意實際車站。",t.id)}const n=e==="shown"?"已到預設提醒時間，請留意車站。":"提醒時間已過，未能確認提示有送出。",s=document.querySelector("#modal[open]");if(s){const i=document.createElement("p");i.className="inline-note",i.setAttribute("role","alert"),i.textContent=n,(o=s.querySelector(".modal-head"))==null||o.after(i)}else k(),(!Ce()||G==="recent")&&ve(n);R(),Xe=!1}function Js(){ie("使用說明與資料來源","關於到站提醒",`<div class="help-copy"><h3>日本：用手機位置配對附近車站</h3><p>自動規劃可揀起點及終點；其他路段可喺出發前自訂全程。全程只需開始定位一次，轉車唔使重新撳掣。瀏覽器可能使用 GPS、Wi-Fi 或流動網絡，網站唔可以選擇定位來源。位置唔夠準時，畫面會標明上次確認嘅車站。</p><p>提示只按所選路線及手機位置，無法識別列車、月台或者班次停站。快車未必站站停。請對照車內顯示、月台站牌或車票。鎖屏、切換分頁、地底或隧道可能收唔到定位；即使允許通知都唔保證有提示。</p><h3>香港：倒數提醒</h3><p>時間按香港當地計算。輸入時刻已過會顯示為翌日。呢個功能唔係手機定位。</p><h3>站點資料及私隱</h3><p>日本站序及座標承接原站整理的 <a href="https://nlftp.mlit.go.jp/ksj/gml/datalist/KsjTmplt-N02-2025.html" target="_blank" rel="noopener">日本國土交通省鐵路資料</a>（<a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>）；香港站序承接原版。手機位置只喺瀏覽器內比對，網站唔會上傳或儲存手機座標。所選路線、車站及設定存於呢部裝置。</p></div><div class="modal-actions">${m("關閉","close","check","button primary")}</div>`)}ue.addEventListener("input",e=>{const t=e.target;t.id==="picker-query"&&(he=t.value,Q=35,Ct()),t.id==="minutes"&&(c.minutes=t.value,ke()),t.id==="clock"&&(c.clock=t.value,ke())});ue.addEventListener("change",e=>{const t=e.target;if(t.id==="lead"&&(c.lead=Number(t.value),ke()),t.id.startsWith("setting-")){const n=t.id.slice(8);n in Ut&&(j[n]=t.checked,te(vt,j),n==="sound"&&t.checked&&Ke(),R())}});ue.addEventListener("keydown",e=>{var n,s;const t=e;t.target instanceof HTMLInputElement&&t.target.id==="picker-query"&&(t.key==="ArrowDown"&&(t.preventDefault(),(n=document.querySelector(".result-row"))==null||n.focus()),t.key==="Enter"&&(t.preventDefault(),(s=document.querySelector(".result-row"))==null||s.click()))});ue.addEventListener("click",async e=>{var i,r,a,h;const t=e.target.closest("button[data-action]");if(!t||t.disabled||t.getAttribute("aria-disabled")==="true")return;const n=t.dataset.action,s=t.dataset.value??"",o=Number(t.dataset.index);switch(n){case"plan":Rt("plan");break;case"type":ae=ae==="large"?"xl":"large",document.documentElement.dataset.typeScale=ae,te(Oe,ae),k('[data-action="type"]');break;case"start-gps":f&&!f.result?ie("改用日本定位？","今次香港倒數會結束",`<p class="dialog-copy">只能同時運行一個正式行程。開始日本定位後，香港倒數唔會再提示。</p><div class="modal-actions">${m("返回","close","","button secondary")}${m("開始日本定位","confirm-gps","map-pin","button primary")}</div>`):oe(!1);break;case"confirm-gps":E(),oe(!1);break;case"jp-direct":case"jp-journey":case"jp-custom":K=n==="jp-direct"?"direct":n==="jp-journey"?"journey":"custom",k(`[data-action="${n}"]`);break;case"custom-route":case"custom-from":case"custom-to":L[o]&&(pe=o,$e(n));break;case"select-custom-route":{const d=F(s),u=L[pe];if(!u||!d||d.region!=="jp"||!d.stops.every(J))break;u.routeId!==s&&(L[pe]={...Pe(),routeId:s}),E(),k(`#custom-leg-${pe}-from`);break}case"select-custom-from":case"select-custom-to":{const d=L[pe],u=d&&F(d.routeId),l=Number(s);if(!u||!Number.isInteger(l)||!u.stops[l])break;n==="select-custom-from"?(d.from=l,d.to===l&&(d.to=-1)):d.from!==l&&(d.to=l),E(),k(n==="select-custom-from"?`#custom-leg-${pe}-to`:'[data-action="journey-start"]:not([disabled])');break}case"custom-dir":L[o]&&(L[o].direction=s==="-1"?-1:1,k(`.custom-leg[data-index="${o}"] [data-action="custom-dir"][data-value="${s}"]`));break;case"custom-add":L.push(Pe()),k(`#custom-leg-${L.length-1}-route`);break;case"custom-remove":L.length>1&&L[o]&&(L.splice(o,1),k(`#custom-leg-${Math.min(o,L.length-1)}-route`));break;case"pick-journey-from":$e("journey-from");break;case"pick-journey-to":$e("journey-to");break;case"select-journey-from":case"select-journey-to":{const d=n==="select-journey-from"?"from":"to",u=d==="from"?"to":"from";if(!H.station(s)||N[u]===s)break;N[d]=s,we=H.plan(N.from,N.to),E(),k(we?'[data-action="journey-start"]':`[data-action="pick-journey-${u}"]`);break}case"journey-swap":[N.from,N.to]=[N.to,N.from],we=H.plan(N.from,N.to),k();break;case"journey-start":{const d=K==="custom"?rt(L,F):we;if(!d)break;f&&!f.result?ie("改用日本定位？","今次香港倒數會結束",`<p class="dialog-copy">只能同時運行一個正式行程。開始日本定位後，香港倒數唔會再提示。</p><div class="modal-actions">${m("返回","close","","button secondary")}${m("開始行程定位","confirm-journey","map-pin","button primary")}</div>`):oe(!1,d);break}case"confirm-journey":{const d=K==="custom"?rt(L,F):we;d&&(E(),oe(!1,d));break}case"journey-demo":{const d=tn(H);d&&oe(!0,d);break}case"demo":oe(!0);break;case"demo-next":g==null||g.simulate();break;case"demo-restart":g!=null&&g.demo&&oe(!0,v==null?void 0:v.plan);break;case"rail-focus":ht(ue,g?Ye(g.tracker.snapshot()):{index:-1},!0);break;case"restart-gps":g==null||g.open(!0),R();break;case"stop-gps":Hs();break;case"recent":Rt("recent");break;case"settings":gn="",Et();break;case"close":E(),k();break;case"help":Js();break;case"region":Wt(s)&&c.region!==s&&(c=ce(s),ge=!1,k());break;case"reload-data":bn();break;case"pick-route":$e("route");break;case"pick-from":$e("from");break;case"pick-to":$e("to");break;case"select-route":((i=F(s))==null?void 0:i.region)===c.region&&(c.routeId!==s&&(c={...c,routeId:s,from:-1,to:-1,direction:1},ge=!1),E(),k('[data-action="pick-from"]'));break;case"select-from":case"select-to":{const d=St(),u=Number(s);if(!d||!Number.isInteger(u)||u<0||u>=d.stops.length)break;n==="select-from"?(c.from=u,c.to===u&&(c.to=-1)):u!==c.from&&(c.to=u),E(),k(n==="select-from"?'[data-action="pick-to"]':c.region==="jp"?d.loop&&!ge?'[data-action="direction"]':'[data-action="start-gps"]':`[data-action="${c.mode}"]`);break}case"direction":c.direction=s==="-1"?-1:1,ge=!0,k();break;case"swap":[c.from,c.to]=[c.to,c.from],c.direction=c.direction===1?-1:1,k();break;case"more":Q+=55,Ct(),(r=document.querySelectorAll(".result-row")[Math.max(0,Q-55)])==null||r.focus();break;case"duration":case"clock":c.mode=n,k(n==="duration"?"#minutes":"#clock");break;case"review":Us();break;case"start":Ks();break;case"confirm-cancel":ie("取消今次提醒？","結束倒數",`<p class="dialog-copy">取消後，今次唔會再提示。你仍可喺最近行程重用路線。</p><div class="modal-actions">${m("保留倒數","close","","button secondary")}${m("取消提醒","finish","x","button outline-danger")}</div>`);break;case"finish":Gs();break;case"edit":f&&(c={...f.draft},z=f.id,k('[data-action="pick-route"]'));break;case"discard":f&&(c={...f.draft},z=null,k());break;case"reuse":{const d=t.dataset.region==="jp"?me.find(u=>fe(u)===s)??((a=ne.find(u=>u.draft.region==="jp"&&fe(u.draft)===s))==null?void 0:a.draft):(h=ne.find(u=>u.id===s&&u.draft.region==="hk"))==null?void 0:h.draft;d&&g&&!g.demo?(qe=d,ie("結束今次定位？","重用最近行程",`<p class="dialog-copy">重用其他行程會結束今次定位及提示。</p><div class="modal-actions">${m("繼續定位","close","","button secondary")}${m("結束並重用","confirm-reuse","","button outline-danger")}</div>`)):d&&qt(d);break}case"confirm-reuse":if(qe){const d=qe;E(),qt(d)}break;case"clear-recent":ie("清除最近行程？","本機紀錄",`<p class="dialog-copy">只會清除呢部裝置嘅最近行程；已啟動嘅行程不受影響。</p><div class="modal-actions">${m("取消","close","","button secondary")}${m("清除紀錄","erase","","button outline-danger")}</div>`);break;case"erase":ne=[],me=[],te(Ve,[]),te(Ge,[]),E(),k(),ve("已清除最近行程。");break;case"test":Ws();break;case"permission":try{await Notification.requestPermission()}catch{}V=Ae(),document.querySelector("#modal[open] #permission-result")?Et():document.querySelector("#modal[open]")||k();break;case"test-notify":{const d=await yt("到站提醒測試","呢個係一則測試通知，並非列車到站。","railmate-test"),u=document.querySelector("#permission-result");u&&(u.textContent=d?"已要求顯示通知；請檢查系統通知中心。":"未能送出測試通知，請檢查裝置設定。");break}}});window.addEventListener("storage",e=>{var t;e.key===_e&&!g&&(f=un(),(!f||z!==(f==null?void 0:f.id))&&(z=null),f&&!z&&(c={...f.draft})),e.key===Ve&&(ne=on()),e.key===Ge&&(me=pn()),e.key===Oe&&(ae=Se(Oe,"large")==="xl"?"xl":"large",document.documentElement.dataset.typeScale=ae),e.key===vt&&(j=rn()),(t=document.querySelector("#modal"))!=null&&t.open||k(),R()});document.addEventListener("cancel",e=>{e.target.id==="modal"&&(e.preventDefault(),E(),k())},!0);document.addEventListener("visibilitychange",()=>{if(document.hidden){dt=Date.now(),g==null||g.pause(),R();return}g==null||g.open(),Ze(),dt=0,R()});window.addEventListener("pagehide",()=>{g==null||g.pause()});window.addEventListener("pageshow",e=>{e.persisted&&(g==null||g.open(),R())});window.addEventListener("focus",()=>{var t;const e=Ae();e!==V&&(V=e,(t=document.querySelector("#modal"))!=null&&t.open||k()),Ze()});wn();bn();Ze();window.setInterval(Ze,400);R();
