const __vite__mapDeps=(i,m=__vite__mapDeps,d=(m.f||(m.f=["./station-map-BTjdqtio.js","./station-map-jESrd-b_.css"])))=>i.map(i=>d[i]);
var En=Object.defineProperty;var Nn=(e,t,n)=>t in e?En(e,t,{enumerable:!0,configurable:!0,writable:!0,value:n}):e[t]=n;var B=(e,t,n)=>Nn(e,typeof t!="symbol"?t+"":t,n);(function(){const t=document.createElement("link").relList;if(t&&t.supports&&t.supports("modulepreload"))return;for(const i of document.querySelectorAll('link[rel="modulepreload"]'))o(i);new MutationObserver(i=>{for(const s of i)if(s.type==="childList")for(const r of s.addedNodes)r.tagName==="LINK"&&r.rel==="modulepreload"&&o(r)}).observe(document,{childList:!0,subtree:!0});function n(i){const s={};return i.integrity&&(s.integrity=i.integrity),i.referrerPolicy&&(s.referrerPolicy=i.referrerPolicy),i.crossOrigin==="use-credentials"?s.credentials="include":i.crossOrigin==="anonymous"?s.credentials="omit":s.credentials="same-origin",s}function o(i){if(i.ep)return;i.ep=!0;const s=n(i);fetch(i.href,s)}})();const qn="modulepreload",Rn=function(e,t){return new URL(e,t).href},qt={},Pn=function(t,n,o){let i=Promise.resolve();if(n&&n.length>0){let r=function(l){return Promise.all(l.map(u=>Promise.resolve(u).then(f=>({status:"fulfilled",value:f}),f=>({status:"rejected",reason:f}))))};const a=document.getElementsByTagName("link"),d=document.querySelector("meta[property=csp-nonce]"),p=(d==null?void 0:d.nonce)||(d==null?void 0:d.getAttribute("nonce"));i=r(n.map(l=>{if(l=Rn(l,o),l in qt)return;qt[l]=!0;const u=l.endsWith(".css"),f=u?'[rel="stylesheet"]':"";if(!!o)for(let x=a.length-1;x>=0;x--){const w=a[x];if(w.href===l&&(!u||w.rel==="stylesheet"))return}else if(document.querySelector(`link[href="${l}"]${f}`))return;const y=document.createElement("link");if(y.rel=u?"stylesheet":qn,u||(y.as="script"),y.crossOrigin="",y.href=l,p&&y.setAttribute("nonce",p),document.head.appendChild(y),u)return new Promise((x,w)=>{y.addEventListener("load",x),y.addEventListener("error",()=>w(new Error(`Unable to preload CSS for ${l}`)))})}))}function s(r){const a=new Event("vite:preloadError",{cancelable:!0});if(a.payload=r,window.dispatchEvent(a),!a.defaultPrevented)throw r}return i.then(r=>{for(const a of r||[])a.status==="rejected"&&s(a.reason);return t().catch(s)})},On=6;function Gt(e,t){if(t.index<0){const n=t.pendingFrom??0;return e<n?"before":e===n?"start":"future"}return e<t.index?"before":e===t.index?t.signal==="confirmed"?"here":"last":e===t.index+1&&t.signal==="confirmed"?"next":"future"}function Fn(e,t,n){const o=Gt(e,n),i=o==="here"?"附近車站":o==="last"?"上次確認站":o==="next"?"沿線下一站":o==="before"?n.observed?n.observed.has(e)?"曾定位":"定位未確認":"已過":"",s=e===0?"上車站":e===t-1?"落車站":"";return[i,s].filter(Boolean).join(" · ")}function Dn(e){const t=Math.max(0,e-2);return`全段 ${e} 站 · ${t?`中途 ${t} 站`:"冇中途站"}`}const Jt=(e,t,n,o)=>n.signal==="confirmed"&&e===n.index+1&&n.index===o?e===t-1?"落車站":"":Fn(e,t,n),Yt=(e,t,n)=>e===t.index+1&&t.index===n?"future":Gt(e,t),Rt=e=>e.replace(/[&<>]/g,t=>({"&":"&amp;","<":"&lt;",">":"&gt;"})[t]);function Zt(e,t,n,o,i){const s=e.length>On,r=e.map((a,d)=>{const p=Yt(d,t,i==null?void 0:i.activeEnd),l=i==null?void 0:i.transfers[d],u=l?`<span class="route-strip-transfer">${o("arrow-right")}${Rt(l)}</span>`:d===0&&i?`<span class="route-strip-transfer route-strip-first-line">${Rt(i.firstLine)}</span>`:"";return`<li class="route-strip-stop" data-progress="${p}"${l?' data-transfer="true"':""}${d===e.length-1?' data-destination="true"':""}${p==="here"?' aria-current="location"':""}>
      <span class="route-strip-node" aria-hidden="true"><span class="route-strip-number">${d+1}</span><span class="route-strip-glyph">${o("locate-fixed")}</span></span>
      <div class="route-strip-label">${n(a)}<span class="route-strip-tag">${Jt(d,e.length,t,i==null?void 0:i.activeEnd)}</span>${u}</div></li>`}).join("");return`<section class="route-strip" aria-labelledby="ride-route-title">
    <div class="route-strip-head"><div><h3 id="ride-route-title">乘車路線圖</h3><p>${Dn(e.length)}${i?` · ${i.transfers.filter(Boolean).length} 次轉車`:""}</p></div>${s?`<button type="button" class="route-strip-button" data-action="rail-focus">${t.index<0?"返上車站":"返定位站"}</button>`:""}</div>
    ${s?'<p id="route-browse-hint" class="route-browse-hint">向上或向下掃，睇晒全段車站。</p>':""}
    <div class="route-strip-window${s?" route-strip-scroll":""}"${s?' role="region" aria-label="沿線站序" aria-describedby="route-browse-hint" tabindex="0"':""}><ol class="route-strip-stops" role="list">${r}</ol></div>
    <p class="route-strip-caption">按乘車方向排列。快車未必站站停。</p></section>`}function at(e){return e.querySelector(".route-strip-scroll")}function Hn(e,t,n){const o=e.querySelectorAll(".route-strip-stop");o.forEach((s,r)=>{const a=Yt(r,t,n);s.dataset.progress!==a&&(s.dataset.progress=a),a==="here"?s.setAttribute("aria-current","location"):s.removeAttribute("aria-current");const d=s.querySelector(".route-strip-tag"),p=Jt(r,o.length,t,n);d&&d.textContent!==p&&(d.textContent=p)});const i=e.querySelector('[data-action="rail-focus"]');i&&(i.textContent=t.index<0?"返上車站":"返定位站")}function $t(e,t,n=!1){const o=at(e);if(!o)return;const i=o.querySelectorAll(".route-strip-stop"),s=t.index>=0?t.index:t.pendingFrom??0,r=i[s];if(!r)return;const a=o.getBoundingClientRect(),d=r.getBoundingClientRect(),p=(i[s+1]??r).getBoundingClientRect();(n||d.top<a.top+o.clientTop-1||p.bottom>a.top+o.clientTop+o.clientHeight+1)&&o.scrollTo({top:o.scrollTop+d.top-a.top-o.clientTop,behavior:"instant"})}const Ze={jp:"日本",hk:"香港"},Te={jp:"日本時間",hk:"香港時間"},Wn={jp:"Asia/Tokyo",hk:"Asia/Hong_Kong"},Qt={jp:9,hk:8},ct=6e4,Un=45e3,Xt={sound:!0,vibration:!0,voice:!1,screen:!1,gpsScreen:!0},de=(e="jp")=>({region:e,routeId:"",from:-1,to:-1,direction:1,mode:"duration",minutes:"",clock:"",lead:2}),en=e=>e==="jp"||e==="hk";function He(e){return e.normalize("NFKC").toLowerCase().replace(/[\s・·/／（）()'-]/g,"").replaceAll("綫","線")}const tn=e=>[e.name,e.zh||"",e.english||"",...e.aliases||[]];function Vn(e,t){const n=t.trim().split(/\s+/).map(He).filter(Boolean),o=[e.name,e.operator,e.id,...e.aliases||[],...e.stops.flatMap(tn)].map(He);return n.every(i=>o.some(s=>s.includes(i)))}function Pt(e,t){const n=He(t);return tn(e).some(o=>He(o).includes(n))}function nn(e,t,n){const o=e.stops.length;return t<0||t>=o?[]:e.loop?Array.from({length:o-1},(i,s)=>(t+n*(s+1)+o)%o):e.stops.map((i,s)=>s).filter(i=>i!==t).sort((i,s)=>i-s)}function wt(e,t){return e.loop?t.direction:t.to>=t.from?1:-1}function Se(e,t){const n=e.stops.length;if(!Number.isInteger(t.from)||!Number.isInteger(t.to)||t.from<0||t.to<0||t.from===t.to||t.from>=n||t.to>=n)return[];const o=wt(e,t),i=[e.stops[t.from]];for(let s=t.from,r=1;r<n;r++)if(s=(s+n+o)%n,i.push(e.stops[s]),s===t.to)return i;return[]}function on(e,t){return new Intl.DateTimeFormat("en-GB",{timeZone:Wn[t],hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).format(e)}function ke(e,t,n){const o=r=>Math.floor((r+Qt[n]*36e5)/864e5),i=o(e)-o(t);return`${i===1?"翌日 ":i>1?`+${i}日 `:""}${on(e,n)}`}function zn(e,t,n){if(!/^\d{2}:\d{2}$/.test(e))return null;const[o,i]=e.split(":").map(Number);if(o>23||i>59)return null;const s=Qt[n]*36e5,a=Math.floor((t+s)/864e5)*864e5-s+(o*60+i)*ct;return a<=t?a+864e5:a}function bt(e,t){let n;if(e.mode==="duration"){const i=Number(e.minutes);if(!/^\d+$/.test(e.minutes)||!Number.isInteger(i)||i<1||i>720)return{error:"請輸入 1 至 720 分鐘。"};n=t+i*ct}else if(n=zn(e.clock,t,e.region),n===null)return{error:"請輸入預計到站時間。"};if(![0,1,2,3,5,10,15].includes(e.lead))return{error:"請選擇提前提醒時間。"};const o=n-e.lead*ct;return o<=t?{error:"提前時間要少過乘車時間，請調整後再試。"}:{arrival:n,alertAt:o}}function sn(e,t){return e.result?e.result:t<e.alertAt?"waiting":t-e.alertAt>Un?"late":"due"}function Kn(e,t,n,o){const i=sn(e,t);if(i==="late")return"missed";if(!(i!=="due"||n))return o>0&&e.alertAt>=o&&t-e.alertAt>15e3?"missed":"shown"}function rn(e){const t=Math.max(0,Math.ceil(e/1e3)),n=String(t%60).padStart(2,"0"),o=Math.floor(t/60)%60,i=Math.floor(t/3600);return i>0?`${i}:${String(o).padStart(2,"0")}:${n}`:`${String(o).padStart(2,"0")}:${n}`}function an(e){if(!e||typeof e!="object")return!1;const t=e;return en(t.region)&&typeof t.routeId=="string"&&Number.isInteger(t.from)&&Number.isInteger(t.to)&&(t.direction===1||t.direction===-1)&&(t.mode==="duration"||t.mode==="clock")&&typeof t.minutes=="string"&&typeof t.clock=="string"&&[0,1,2,3,5,10,15].includes(t.lead)}function cn(e){if(!e||typeof e!="object")return!1;const t=e;return typeof t.id=="string"&&an(t.draft)&&Number.isFinite(t.startedAt)&&Number.isFinite(t.arrival)&&Number.isFinite(t.alertAt)&&t.arrival>=t.alertAt&&t.alertAt>t.startedAt&&(t.result===void 0||t.result==="shown"||t.result==="missed")}const me=22e3,Gn=150,Jn=20;function z(e){return typeof e.lat=="number"&&typeof e.lng=="number"&&Number.isFinite(e.lat)&&Number.isFinite(e.lng)&&Math.abs(e.lat)<=90&&Math.abs(e.lng)<=180}function xe(e,t){const n=Math.PI/180,o=Math.sin((t.lat-e.lat)*n/2)**2+Math.cos(e.lat*n)*Math.cos(t.lat*n)*Math.sin((t.lng-e.lng)*n/2)**2;return 12742e3*Math.asin(Math.sqrt(Math.max(0,Math.min(1,o))))}function N(e){return e?e.zh||(/^[\p{Script=Han}々・ー0-9]+$/u.test(e.name)?e.name:e.english||e.name):""}function Yn(e){if(!e)return"";const t=N(e);return[...new Set([e.name,e.english].filter(n=>!!(n&&n!==t)))].join(" · ")}function Zn(e,t){if(e===0&&!t.has("arrive"))return"arrive";if(e===1&&!t.has("one"))return"one";if(e===2&&!t.has("one")&&!t.has("two"))return"two"}class lt{constructor(t,n){B(this,"reading",{signal:"waiting",index:-1,stationAt:0});B(this,"proposed");B(this,"lastFix",0);B(this,"sent",new Set);B(this,"stops");B(this,"route");this.stops=t,this.route=n}snapshot(){return{...this.reading,alert:void 0}}setSignal(t){return this.proposed=void 0,this.reading={...this.reading,signal:t,accuracy:void 0,alert:void 0},this.snapshot()}stale(t){return!this.lastFix||t-this.lastFix<=me||["waiting","paused","denied","unsupported","unavailable"].includes(this.reading.signal)?!1:(this.setSignal("unavailable"),!0)}accept(t,n){var S,y;if(!([t.lat,t.lng,t.accuracy,t.at].every(Number.isFinite)&&Math.abs(t.lat)<=90&&Math.abs(t.lng)<=180)||t.at<=this.lastFix||t.at<n-me||t.at>n+2e3)return this.snapshot();this.lastFix=t.at;const i=(x,w=!0)=>(w&&(this.proposed=void 0),this.reading={...this.reading,signal:x,accuracy:t.accuracy,alert:void 0},this.snapshot());if(t.accuracy<=0||t.accuracy>Gn)return i("weak");const s=this.route.map(x=>({stop:x,distance:xe(x,t)})).sort((x,w)=>x.distance-w.distance),r=s[0],a=s[1];if(!r||r.distance>230)return i("between");const d=Math.max(t.accuracy,Jn);if(a&&a.distance-r.distance<2*d+28)return i("ambiguous");if(r.distance+d>250)return i("weak");const p=this.stops.indexOf(r.stop);if(p<0)return i("off-path");if(p<this.reading.index)return i("backwards");const l=t.accuracy<=35&&r.distance<=85&&(!a||a.distance-r.distance>=140),u=((S=this.proposed)==null?void 0:S.index)===p&&t.at-this.proposed.at>=1500&&t.at-this.proposed.at<=me;if(!l&&!u&&p!==this.reading.index)return(((y=this.proposed)==null?void 0:y.index)!==p||t.at-this.proposed.at>me)&&(this.proposed={index:p,at:t.at}),i("checking",!1);this.proposed=void 0;const f=Zn(this.stops.length-1-p,this.sent);return f&&this.sent.add(f),this.reading={signal:"confirmed",index:p,stationAt:t.at,accuracy:t.accuracy},{...this.reading,alert:f}}}const ln={x9042:"山手線",x9022:"銀座線",x9023:"丸之內線",x9021:"日比谷線",x9025:"東西線",x9008:"御堂筋線",x9009:"谷町線",x9010:"四橋線",x9011:"中央線",x9012:"千日前線",x9013:"堺筋線",x9014:"長堀鶴見綠地線",x9015:"今里筋線",p1041:"新電車（南港港城線）"},Qn=[[["x9042","渋谷"],["x9022","渋谷"]],[["x9042","新橋"],["x9022","新橋"]],[["x9042","神田"],["x9022","神田"]],[["x9042","上野"],["x9022","上野"]],[["x9042","東京"],["x9023","東京"]],[["x9042","新宿"],["x9023","新宿"]],[["x9042","池袋"],["x9023","池袋"]],[["x9022","銀座"],["x9023","銀座"]],[["x9022","赤坂見附"],["x9023","赤坂見附"]],[["x9022","溜池山王"],["x9023","国会議事堂前"]],[["x9021","虎ノ門ヒルズ"],["x9022","虎ノ門"]],[["x9021","霞ヶ関"],["x9023","霞ヶ関"]],[["x9021","銀座"],["x9022","銀座"]],[["x9021","銀座"],["x9023","銀座"]],[["x9021","仲御徒町"],["x9022","上野広小路"]],[["x9021","上野"],["x9022","上野"]],[["x9025","大手町"],["x9023","大手町"]],[["x9025","日本橋"],["x9022","日本橋"]],[["x9025","茅場町"],["x9021","茅場町"]],[["x9008","梅田"],["x9009","東梅田"]],[["x9008","梅田"],["x9010","西梅田"]],[["x9008","本町"],["x9010","本町"]],[["x9008","心斎橋"],["x9014","心斎橋"]],[["x9008","心斎橋"],["x9010","四ツ橋"]],[["x9008","難波"],["x9012","難波"]],[["x9008","難波"],["x9010","難波"]],[["x9008","大国町"],["x9010","大国町"]],[["x9008","天王寺"],["x9009","天王寺"]],[["x9009","東梅田"],["x9010","西梅田"]],[["x9011","コスモスクエア"],["p1041","コスモスクエア"]],[["x9011","阿波座"],["x9012","阿波座"]],[["x9011","本町"],["x9008","本町"]],[["x9011","本町"],["x9010","本町"]],[["x9011","堺筋本町"],["x9013","堺筋本町"]],[["x9011","谷町四丁目"],["x9009","谷町四丁目"]],[["x9011","森ノ宮"],["x9014","森ノ宮"]],[["x9011","緑橋"],["x9015","緑橋"]],[["x9012","難波"],["x9010","難波"]],[["x9012","谷町九丁目"],["x9009","谷町九丁目"]],[["x9013","天神橋筋六丁目"],["x9009","天神橋筋六丁目"]],[["x9013","南森町"],["x9009","南森町"]],[["x9013","長堀橋"],["x9014","長堀橋"]],[["x9013","日本橋"],["x9012","日本橋"]],[["x9013","動物園前"],["x9008","動物園前"]],[["x9014","西長堀"],["x9012","西長堀"]],[["x9014","心斎橋"],["x9010","四ツ橋"]],[["x9014","谷町六丁目"],["x9009","谷町六丁目"]],[["x9015","太子橋今市"],["x9009","太子橋今市"]],[["x9015","蒲生四丁目"],["x9014","蒲生四丁目"]],[["x9015","今里"],["x9012","今里"]],[["p1041","住之江公園"],["x9010","住之江公園"]]];function Q(e){return ln[e.id]||e.name}function dn(e){const t=new Map,n=new Map,o=new Map,i=(u,f)=>`${u.id}:${f}`,s=(u,f,S)=>{var y,x;(y=n.get(u))==null||y.push({to:f,ride:S}),(x=n.get(f))==null||x.push({to:u,ride:S})},r=[];for(const u of e)u.region!=="jp"||!Object.hasOwn(ln,u.id)||u.stops.length<2||!u.stops.every(z)||(r.push(u.id),u.stops.forEach((f,S)=>{const y=i(u,S);t.set(y,{id:y,line:u,n:S,stop:f}),n.set(y,[]),o.set(y,{id:y,stop:f,lines:[u],members:[y]}),S>0&&s(i(u,S-1),y,!0)}),u.loop&&u.stops.length>2&&s(i(u,0),i(u,u.stops.length-1),!0));const a=new Map([...t.keys()].map(u=>[u,u]));let d=0;for(const u of Qn){const f=u.map(([C,P])=>[...t.values()].filter(A=>A.line.id===C&&A.stop.name===P));if(f.some(C=>C.length!==1))continue;const[S,y]=f.map(C=>C[0]);if(s(S.id,y.id,!1),d++,S.stop.name!==y.stop.name)continue;const x=o.get(a.get(S.id)),w=o.get(a.get(y.id));if(x===w)continue;const M={...x,stop:x.stop.zh||x.stop.english?x.stop:w.stop,lines:[...x.lines,...w.lines],members:[...x.members,...w.members]};o.set(x.id,M),o.delete(w.id);for(const C of M.members)a.set(C,x.id)}const p=[...o.values()].sort((u,f)=>u.stop.name.localeCompare(f.stop.name,"ja")||u.id.localeCompare(f.id));function l(u,f){var R;const S=o.get(a.get(u)??u),y=o.get(a.get(f)??f);if(!S||!y||S===y)return;const x=v=>{var _;return v.rode?`${v.at}/ride/${(_=v.prev)==null?void 0:_.at}`:`${v.at}/board`},w=S.members.map(v=>({at:v,rode:!1,cost:0,changes:0})),M=new Map(w.map(v=>[x(v),v]));let C;const P=(v,_)=>v.cost-_.cost||v.changes-_.changes;for(;w.length;){w.sort(P);const v=w.shift();if(M.get(x(v))===v){if(v.rode&&y.members.includes(v.at)){C=v;break}for(const _ of n.get(v.at)||[]){if(_.to===((R=v.prev)==null?void 0:R.at)||S.members.includes(_.to)||!_.ride&&!v.rode)continue;const L={at:_.to,rode:_.ride,cost:v.cost+(_.ride?1:3),changes:v.changes+(_.ride?0:1),prev:v},ue=M.get(x(L));ue&&P(ue,L)<=0||(M.set(x(L),L),w.push(L))}}}if(!C)return;const A=[];for(let v=C;v;v=v.prev)A.unshift(t.get(v.at));const T=[];for(let v=0;v<A.length;){let _=v+1;const L=A[v];for(;_<A.length&&A[_].line===L.line;)_++;if(_-v<2)return;const ue=A[v+1].n,Re=L.line.stops.length,Bn=(L.line.loop?(L.n+1)%Re===ue:ue>L.n)?1:-1,Et={...de(),routeId:L.line.id,from:L.n,to:A[_-1].n,direction:Bn},Nt=Se(L.line,Et);if(Nt.length!==_-v)return;T.push({line:L.line,draft:Et,stops:Nt}),v=_}return{from:S,to:y,legs:T,hops:T.reduce((v,_)=>v+_.stops.length-1,0)}}return{stations:p,lineIds:r,linkCount:d,station:u=>o.get(a.get(u)??u),plan:l}}function Ee(e,t,n=!1){return!!(e&&e.name===t.name&&z(e)&&z(t)&&(!n||xe(e,t)<=450))}function un(e){const t=[],n=[],o=[];return e.legs.forEach((i,s)=>{const r=i.stops[0],a=t.at(-1),d=Ee(a,r,e.custom);n.push(t.length-(d?1:0)),s&&a&&(o[t.length-1]=`轉 ${Q(i.line)}${d?"":` · 喺${N(r)}上車`}`),t.push(...d?i.stops.slice(1):i.stops)}),{stops:t,offsets:n,transfers:o}}function pn(e){const t=(n,o)=>{var i;return(i=e.stations.find(s=>s.stop.name===n&&s.lines.some(r=>r.id===o)))==null?void 0:i.id};return e.plan(t("田町","x9042")||"",t("京橋","x9022")||"")}function dt(e,t){if(!e||e.region!=="jp"||t.region!=="jp")return;const n=e.stops,o=Se(e,t);if(o.length>1&&o.every(z)&&n.every(z))return{stops:o,route:n}}class Xn{constructor(t,n,o,i,s,r){B(this,"tracker");B(this,"warning");B(this,"watch");B(this,"generation",0);B(this,"demoCursor",-1);B(this,"demoPoints");B(this,"draft");B(this,"line");B(this,"demo");B(this,"update");this.draft=t,this.line=n,this.demo=i,this.update=s,this.tracker=(r==null?void 0:r.tracker)??new lt(o.stops,o.route),this.demoPoints=(r==null?void 0:r.demoPoints)??o.stops}receive(t){t.alert&&(this.warning=t.alert),this.update(t)}accept(t,n,o=!1){const i="leg"in this.tracker?this.tracker.leg:0;let s=this.tracker.accept(t,n);o&&s.signal==="checking"&&(s=this.tracker.accept({...t,at:t.at+1500},n+1500)),"leg"in this.tracker&&this.tracker.leg!==i&&(this.warning=void 0),this.receive(s)}clear(){this.generation++,this.watch!==void 0&&(navigator.geolocation.clearWatch(this.watch),this.watch=void 0)}pause(){this.demo||(this.clear(),["denied","unsupported"].includes(this.tracker.snapshot().signal)||this.receive(this.tracker.setSignal("paused")))}open(t=!1){if(this.demo||document.hidden||!t&&this.tracker.snapshot().signal==="denied")return;if(this.clear(),!window.isSecureContext||!navigator.geolocation){this.receive(this.tracker.setSignal("unsupported"));return}this.receive(this.tracker.setSignal("waiting"));const n=this.generation,o=Date.now(),i=()=>n===this.generation&&!document.hidden;try{this.watch=navigator.geolocation.watchPosition(({coords:s,timestamp:r})=>{!i()||r<o-1e3||this.accept({lat:s.latitude,lng:s.longitude,accuracy:s.accuracy,at:r},Date.now())},s=>{i()&&(s.code===1&&this.clear(),this.receive(this.tracker.setSignal(s.code===1?"denied":"unavailable")))},{enableHighAccuracy:!0,maximumAge:0,timeout:16e3})}catch{this.receive(this.tracker.setSignal("unsupported"))}}check(){!this.demo&&!document.hidden&&this.tracker.stale(Date.now())&&this.update()}get canSimulate(){return this.demo&&this.demoCursor<this.demoPoints.length-1}simulate(){if(!this.canSimulate)return;const t=this.demoPoints[++this.demoCursor],n=1e3+3e3*this.demoCursor;this.accept({...t,at:n,accuracy:15},n,!0)}}const h=e=>String(e??"").replace(/[&<>"']/g,t=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[t]);function D(e,t=""){const n=N(e)||t,o=Yn(e);return`<span class="display-name">${h(n)}</span>${o?`<span class="station-native">${h(o)}</span>`:""}`}const eo={waiting:{level:"warn",name:"正在搵定位",detail:"請允許使用位置，並保持本頁開啟。"},confirmed:{level:"good",name:"已配對附近車站",detail:"依手機位置判斷，唔代表列車已停站。"},weak:{level:"warn",name:"定位唔夠準",detail:"未能確認車站，唔會估下一站。"},between:{level:"warn",name:"未能確認附近車站",detail:"目前未配對到所選路線嘅車站，請等下一個可靠位置。"},ambiguous:{level:"warn",name:"附近有多個站，未能分辨",detail:"先保留上次確認結果，唔報新站。"},checking:{level:"warn",name:"再核對位置中",detail:"收到第二個吻合位置後先更新。"},"off-path":{level:"bad",name:"位置唔吻合所選路段",detail:"請核對路線、方向，或者有冇坐過站。"},backwards:{level:"bad",name:"位置似係往相反方向",detail:"唔會倒推站序，請核對列車方向。"},paused:{level:"warn",name:"定位已暫停",detail:"返回頁面後會重新取得位置。"},unavailable:{level:"warn",name:"暫時收唔到新位置",detail:"地底、隧道或鎖屏可能收唔到；可試近車窗並保持本頁開啟。"},denied:{level:"bad",name:"未允許使用位置",detail:"請喺瀏覽器網站設定允許「位置」，再撳重新定位。"},unsupported:{level:"bad",name:"目前頁面用唔到定位",detail:"請直接用手機瀏覽器開啟 GitHub Pages 原網址。"}};function ut(e,t){return t?e==="arrive"?"已接近轉車站":e==="one"?"沿線下一站就係轉車站":"沿線距離轉車站仲有兩站":e==="arrive"?"已接近落車站":e==="one"?"沿線下一站就係落車站":"沿線距離落車站仲有兩站"}function yt(e,t,n,o){const i=e.signal==="confirmed"&&e.index>=0;return!t||t!=="arrive"&&!i?"":`<div class="gps-alert"><strong>${n?"示範：":""}${t==="arrive"&&!i?`上次定位曾接近${o?"轉車":"落車"}站`:ut(t,o)}</strong><p>${o?`請對照站牌。轉乘 <b>${h(o.line)}</b>，${h(o.direction)}。`:t==="arrive"?"請對照車內顯示或月台站牌，再決定落車。":"只係路線站序，快車未必站站停。請準備對照站牌。"}</p></div>`}function to(e,t,n,o,i,s,r){const a=e.at(-1),d=e[t.index],p=e[t.index+1],l=eo[t.signal],u=t.signal==="confirmed"&&d,f=t.index===-1?"你揀嘅上車站":u?"沿線下一站":"上次確認站之後嘅沿線站";return`${o?yt(t,n,!0,s):""}<div class="gps-destination"><div class="gps-station"><span class="overline">${s?"全程終點":"你要落車嘅站"}</span><h3>${D(r??a)}</h3></div></div>${o?"":`<div class="gps-status" data-level="${l.level}"><strong>${l.name}</strong><p>${l.detail}${t.accuracy!==void 0?`（手機估計誤差約 ${Math.round(t.accuracy)} 米）`:""}</p></div>`}
  <div class="gps-guide"><div><span>${u?"定位配對到嘅附近站":"上次確認站"}</span><strong>${D(d,"未確認到車站")}</strong></div><div><span>${f}</span><strong>${D(p,t.index>=0?"所選路段已無下一站":"未確認")}</strong></div></div>
  ${i?'<p class="gps-setup-note">提示聲未就緒，可撳「試聽提示」啟用。</p>':""}`}const We=140;function hn(e,t,n){const o=e[t-1],i=e[t],s=e[t+1];return s&&n!==i.stops.at(-1)?[...o.route,...s.route.filter(r=>!i.route.includes(r))]:o.route}function no(e,t){const n=e[t];return n.stops.slice(1).filter(o=>n.route.every(i=>i===o||xe(o,i)>=We)&&hn(e,t,o).every(i=>xe(o,i)>=We))}function mn(e){return e.legs.map(({stops:t,line:n})=>{if(t.length<2||!t.every(z)||!n.stops.every(z))throw new Error("Untrackable itinerary");return{stops:t,route:n.stops}})}function oo(e){const t=mn(e);return t.slice(1).map((n,o)=>({leg:o+1,clear:no(t,o+1),all:n.stops.slice(1)})).filter(n=>n.clear.length!==n.all.length)}const so=35;class io{constructor(t,n){B(this,"points");B(this,"lastFix",0);B(this,"proposal");B(this,"active",0);B(this,"current");B(this,"previousEndMissed");B(this,"seen",new Set);B(this,"offsets");this.points=mn(t),this.offsets=n,this.current=new lt(this.points[0].stops,this.points[0].route)}get leg(){return this.active}get stops(){return this.current.stops}get observed(){return this.seen}get missedTransfer(){return this.previousEndMissed}get awaitingTransfer(){return this.active+1<this.points.length&&this.current.snapshot().index===this.stops.length-1}snapshot(){return this.current.snapshot()}setSignal(t){return this.proposal=void 0,this.current.setSignal(t)}stale(t){return!this.lastFix||t-this.lastFix<=me||["waiting","paused","denied","unsupported","unavailable"].includes(this.snapshot().signal)?!1:(this.setSignal("unavailable"),!0)}advanceCandidate(t,n){if(t.accuracy<=0||t.accuracy>so)return;let o=1/0,i=1/0,s;for(const a of n.route){const d=xe(a,t);d<o?(i=o,o=d,s=a):d<i&&(i=d)}const r=s?n.stops.indexOf(s):-1;if(!(!s||r<1||o>85||i-o<We)){for(const a of hn(this.points,this.active+1,s))if(xe(a,t)-o<We)return;return r}}accept(t,n){if(![t.lat,t.lng,t.at,t.accuracy,n].every(Number.isFinite)||Math.abs(t.lat)>90||Math.abs(t.lng)>180||t.at<=this.lastFix||t.at<n-me||t.at>n+2e3)return this.snapshot();this.lastFix=t.at;const o=this.points[this.active+1],i=this.snapshot();if(o){const s=this.advanceCandidate(t,o);if(s!==void 0){const r=this.proposal;if((r==null?void 0:r.index)===s&&t.at-r.at>=1500&&t.at-r.at<=me){const a=this.stops.length-1;return i.index<a&&(this.previousEndMissed=this.stops[a]),this.active++,this.current=new lt(o.stops,o.route),this.proposal=void 0,this.record(this.current.accept(t,n))}return((r==null?void 0:r.index)!==s||t.at-r.at>me)&&(this.proposal={index:s,at:t.at}),this.current.setSignal("checking")}}return this.proposal=void 0,this.record(this.current.accept(t,n))}record(t){return t.signal==="confirmed"&&this.seen.add(this.offsets[this.active]+t.index),t}}const Ue=()=>({routeId:"",from:-1,to:-1,direction:1});function pt(e,t){var i;if(!e.length)return;const n=[];for(const s of e){const r=t(s.routeId);if(!r||r.id!==s.routeId||r.region!=="jp"||((i=n.at(-1))==null?void 0:i.line.id)===r.id||s.direction!==1&&s.direction!==-1||r.stops.length<2||!r.stops.every(z))return;const a={...de("jp"),routeId:s.routeId,from:s.from,to:s.to,direction:s.direction},d=Se(r,a);if(d.length<2)return;a.direction=wt(r,a),n.push({line:r,draft:a,stops:d})}const o=(s,r)=>{const a=`${s.line.id}:${s.draft[r]}`;return{id:a,stop:r==="from"?s.stops[0]:s.stops[s.stops.length-1],lines:[s.line],members:[a]}};return{from:o(n[0],"from"),to:o(n[n.length-1],"to"),legs:n,custom:!0,hops:n.reduce((s,r)=>s+r.stops.length-1,0)}}function ro(e,t,n=()=>""){const o=e.length?e:[Ue()];return`<section class="custom-journey journey-picker" aria-labelledby="custom-journey-title" aria-describedby="custom-journey-note"><h3 id="custom-journey-title">自行設定轉車行程</h3><p id="custom-journey-note" class="journey-cover">按乘車先後逐段揀路線、上車站同落車站。轉乘由你自行選擇，未核實連接、步行通道或班次；請對照官方資訊。站序唔代表實際班次停站，每段需有完整可用座標。</p><ol class="custom-journey-legs">${o.map((s,r)=>{const a=t(s.routeId),d=(a==null?void 0:a.region)==="jp"&&a.id===s.routeId?a:void 0,p=T=>!!(d&&Number.isInteger(T)&&T>=0&&T<d.stops.length),l=p(s.from)?d.stops[s.from]:void 0,u=p(s.to)?d.stops[s.to]:void 0,f=`custom-leg-${r}`,S=(T,R,v,_,L=!1)=>{const ue=`${f}-${T}`,Re=n(T,r,L);return`<div class="custom-${T}-field"><label class="tiny-label" for="${ue}">${R}</label>${T==="route"?Re:""}<button id="${ue}" type="button" class="chooser${v?" is-set":""}" data-action="custom-${T}" data-index="${r}" aria-label="${h(`第 ${r+1} 段 ${R}${v?`：${v}`:""}`)}"${L?" disabled":""}>${_}</button>${T==="route"?"":Re}</div>`},y=S("route","路線",d?`${Q(d)} · ${d.operator}`:"",d?`<span class="line-copy"><strong>${h(Q(d))}</strong><small>${h(d.operator)}</small></span>`:"<span>揀日本路線</span>"),x=S("from","上車站",N(l),D(l,"揀上車站"),!d)+S("to","落車站",N(u),D(u,"揀落車站"),!d||!l),w=d!=null&&d.loop?`<div class="segmented" role="group" aria-labelledby="${f}-direction">${[1,-1].map(T=>{const R=l?d.stops[(s.from+d.stops.length+T)%d.stops.length]:void 0,v=R?`下一站：${N(R)}`:T===1?"沿站序方向":"逆站序方向";return`<button type="button" class="seg${s.direction===T?" active":""}" data-action="custom-dir" data-index="${r}" data-value="${T}" aria-pressed="${s.direction===T}" aria-label="${h(`第 ${r+1} 段 ${v}`)}"${l?"":" disabled"}>${R?`下一站：${D(R)}`:h(v)}</button>`}).join("")}</div>`:`<p aria-labelledby="${f}-direction">${d&&l&&u&&s.from!==s.to?`往 ${D(d.stops[s.to>s.from?d.stops.length-1:0])} 方向`:"揀上車站同落車站後顯示方向"}</p>`,M=r?t(o[r-1].routeId):void 0,C=r?o[r-1].to:-1,P=(M==null?void 0:M.region)==="jp"&&Number.isInteger(C)&&C>=0?M.stops[C]:void 0,A=P&&l&&!Ee(P,l,!0)?`<p class="field-hint">上段喺 ${D(P)} 落車；下一段喺 ${D(l)} 上車。請自行確認兩站之間點去。</p>`:"";return`<li><fieldset class="form-step custom-leg" data-index="${r}"><legend>第 ${r+1} 段乘車</legend>${y}<div class="station-fields">${x}</div><div class="custom-direction"><span id="${f}-direction" class="tiny-label">乘車方向${d!=null&&d.loop?"：請對照車上顯示":""}</span>${w}</div>${A}<button type="button" class="text-button" data-action="custom-remove" data-index="${r}" aria-label="移除第 ${r+1} 段乘車"${o.length===1?" disabled":""}>移除此段</button></fieldset></li>`}).join("")}</ol><button type="button" class="button secondary" data-action="custom-add" data-index="${o.length}">加入下一段乘車</button></section>`}function fn(e,t){return e.flatMap(n=>{if(n.region!=="jp"||n.stops.length<2||!n.stops.every(z))return[];const o=`${t(n)} · ${N(n.stops[0])} — ${N(n.stops.at(-1))}`;return n.stops.map((i,s)=>({id:`${n.id}:${s}`,stop:i,label:`${o} · 第 ${s+1} 站`,routeId:n.id,index:s}))})}function ao(e,t,n,o){if(t.routeId!==e.id)return[];const i=n==="to"?new Set(nn(e,t.from,t.direction)):null;return fn([e],o).filter(s=>!i||i.has(s.index))}function co(e,t,n){return e.filter(({id:o,stop:i})=>o!==t&&z(i)).map(({id:o,stop:i,lines:s})=>({id:o,stop:i,label:s.map(n).join(" · ")}))}function Ot(e,t){const n=e.routeId===t.routeId;return{...e,routeId:t.routeId,from:t.index,to:n&&e.to!==t.index?e.to:-1,direction:n?e.direction:1}}const lo=`<!-- @license lucide-static v0.577.0 - ISC -->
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
`,uo=`<!-- @license lucide-static v0.577.0 - ISC -->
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
`,po=`<!-- @license lucide-static v0.577.0 - ISC -->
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
`,ho=`<!-- @license lucide-static v0.577.0 - ISC -->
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
`,mo=`<!-- @license lucide-static v0.577.0 - ISC -->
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
`,fo=`<!-- @license lucide-static v0.577.0 - ISC -->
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
`,go=`<!-- @license lucide-static v0.577.0 - ISC -->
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
`,vo=`<!-- @license lucide-static v0.577.0 - ISC -->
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
`,$o=`<!-- @license lucide-static v0.577.0 - ISC -->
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
`,wo=`<!-- @license lucide-static v0.577.0 - ISC -->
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
`,bo=`<!-- @license lucide-static v0.577.0 - ISC -->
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
`,yo=`<!-- @license lucide-static v0.577.0 - ISC -->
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
`,ko=`<!-- @license lucide-static v0.577.0 - ISC -->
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
`,xo=`<!-- @license lucide-static v0.577.0 - ISC -->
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
`,_o=`<!-- @license lucide-static v0.577.0 - ISC -->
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
`,So=`<!-- @license lucide-static v0.577.0 - ISC -->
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
`,jo=`<!-- @license lucide-static v0.577.0 - ISC -->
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
`,Co=`<!-- @license lucide-static v0.577.0 - ISC -->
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
`,Io=`<!-- @license lucide-static v0.577.0 - ISC -->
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
`,Mo=`<!-- @license lucide-static v0.577.0 - ISC -->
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
`,Ao=`<!-- @license lucide-static v0.577.0 - ISC -->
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
`,To=`<!-- @license lucide-static v0.577.0 - ISC -->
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
`,Lo=`<!-- @license lucide-static v0.577.0 - ISC -->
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
`,Bo=`<!-- @license lucide-static v0.577.0 - ISC -->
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
`,Eo=`<!-- @license lucide-static v0.577.0 - ISC -->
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
`,No=`<!-- @license lucide-static v0.577.0 - ISC -->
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
`,qo=`<!-- @license lucide-static v0.577.0 - ISC -->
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
`,Ro=`<!-- @license lucide-static v0.577.0 - ISC -->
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
`,Po=`<!-- @license lucide-static v0.577.0 - ISC -->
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
`,Oo=`<!-- @license lucide-static v0.577.0 - ISC -->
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
`,Fo=`<!-- @license lucide-static v0.577.0 - ISC -->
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
`,Do=Object.assign({"/node_modules/lucide-static/icons/alarm-clock.svg":lo,"/node_modules/lucide-static/icons/arrow-down-up.svg":uo,"/node_modules/lucide-static/icons/arrow-down.svg":po,"/node_modules/lucide-static/icons/arrow-left.svg":ho,"/node_modules/lucide-static/icons/arrow-right.svg":mo,"/node_modules/lucide-static/icons/arrow-up-right.svg":fo,"/node_modules/lucide-static/icons/bell-ring.svg":go,"/node_modules/lucide-static/icons/bell.svg":vo,"/node_modules/lucide-static/icons/check-circle-2.svg":$o,"/node_modules/lucide-static/icons/check.svg":wo,"/node_modules/lucide-static/icons/chevron-down.svg":bo,"/node_modules/lucide-static/icons/chevron-right.svg":yo,"/node_modules/lucide-static/icons/circle-help.svg":ko,"/node_modules/lucide-static/icons/clock-3.svg":xo,"/node_modules/lucide-static/icons/clock-4.svg":_o,"/node_modules/lucide-static/icons/compass.svg":So,"/node_modules/lucide-static/icons/history.svg":jo,"/node_modules/lucide-static/icons/info.svg":Co,"/node_modules/lucide-static/icons/locate-fixed.svg":Io,"/node_modules/lucide-static/icons/map-pin.svg":Mo,"/node_modules/lucide-static/icons/map.svg":Ao,"/node_modules/lucide-static/icons/minus.svg":To,"/node_modules/lucide-static/icons/plus.svg":Lo,"/node_modules/lucide-static/icons/search.svg":Bo,"/node_modules/lucide-static/icons/settings-2.svg":Eo,"/node_modules/lucide-static/icons/smartphone.svg":No,"/node_modules/lucide-static/icons/timer.svg":qo,"/node_modules/lucide-static/icons/train-front.svg":Ro,"/node_modules/lucide-static/icons/volume-2.svg":Po,"/node_modules/lucide-static/icons/x.svg":Oo,"/node_modules/lucide-static/icons/zap.svg":Fo});function k(e,t=""){return(Do[`/node_modules/lucide-static/icons/${e}.svg`]||"").replace(/<!--[\s\S]*?-->/g,"").replace(/<svg\b/,`<svg aria-hidden="true" focusable="false" class="icon ${t}"`)}const je="railmate:v1:active",Qe="railmate:v1:recent",kt="railmate:v1:prefs";let xt=!0;try{localStorage.setItem("railmate:probe","1"),localStorage.removeItem("railmate:probe")}catch{xt=!1}const Ho=()=>xt;function Ce(e,t){try{const n=localStorage.getItem(e);return n?JSON.parse(n):t}catch{return t}}function se(e,t){try{t===null?localStorage.removeItem(e):localStorage.setItem(e,JSON.stringify(t))}catch{xt=!1}}function _t(){const e=Ce(je,null);return cn(e)?e:null}function gn(){const e=Ce(Qe,[]);return Array.isArray(e)?e.filter(cn).slice(0,6):[]}function vn(){const e=Ce(kt,null);return Object.fromEntries(Object.entries(Xt).map(([t,n])=>[t,typeof(e==null?void 0:e[t])=="boolean"?e[t]:n]))}function St(){return window.self!==window.top}function Ne(){return!window.isSecureContext||!("Notification"in window)?"no":St()&&Notification.permission!=="granted"?"embedded":Notification.permission}const $n={no:"此瀏覽器不支援",embedded:"請在新分頁開啟",default:"尚未授權",denied:"已封鎖",granted:"已允許"},Wo="serviceWorker"in navigator&&window.isSecureContext&&!St()?navigator.serviceWorker.register("./rail-alert-sw.js",{scope:"./"}).then(e=>e.active?e:navigator.serviceWorker.ready).catch(()=>{}):Promise.resolve(void 0);async function jt(e,t,n){if(Ne()!=="granted")return!1;try{const o={body:t,tag:n,icon:"./railmate-192.png"},i=await Promise.race([Wo,new Promise(s=>setTimeout(s,1200))]);return i!=null&&i.active?await i.showNotification(e,o):new Notification(e,o),!0}catch{return!1}}let oe;function Ve(){return(oe==null?void 0:oe.state)==="running"}async function Xe(){try{const e=window.AudioContext||window.webkitAudioContext;return e?(oe||(oe=new e),oe.state!=="running"&&await oe.resume(),oe.state==="running"):!1}catch{return!1}}function Ct(){if(!oe||oe.state!=="running")return!1;const e=oe;return[659.25,783.99,987.77].forEach((t,n)=>{const o=e.currentTime+n*.14,i=e.createOscillator(),s=e.createGain();i.type="sine",i.frequency.value=t,s.gain.setValueAtTime(.001,o),s.gain.exponentialRampToValueAtTime(.22,o+.025),s.gain.exponentialRampToValueAtTime(.001,o+.35),i.connect(s).connect(e.destination),i.start(o),i.stop(o+.37)}),!0}function It(){return typeof navigator.vibrate=="function"?navigator.vibrate([170,90,220]):!1}function Mt(e){if(!("speechSynthesis"in window)||!("SpeechSynthesisUtterance"in window))return!1;const t=window.speechSynthesis.getVoices().find(o=>/^(zh[-_]HK|yue)/i.test(o.lang));if(!t)return!1;const n=new SpeechSynthesisUtterance(e);return n.voice=t,n.lang=t.lang,window.speechSynthesis.cancel(),window.speechSynthesis.speak(n),!0}let J,st=!1,Ft=!1;async function Uo(e,t){if(Ft=e,!e){J&&!J.released&&await J.release().catch(()=>{});return}if(!(!("wakeLock"in navigator)||document.hidden||st||J&&!J.released)){st=!0;try{J=await navigator.wakeLock.request("screen"),!Ft&&!J.released&&await J.release().catch(()=>{}),J.addEventListener("release",t,{once:!0})}catch{}finally{st=!1,t()}}}function wn(){return!!(J&&!J.released)}const ye="https://cw91020251212.github.io/japan-train-reminder-rewrite/",fe=document.querySelector("#app"),Vo=[0,1,2,3,5,10,15],bn={jp:["x9042","p1188","x9022","x9008"],hk:["hk-TWL","hk-ISL","hk-TML","hk-KTL","TWL","ISL","TML","KTL"]},zo={x9042:"JR 東日本",p1188:"JR 東海",x9022:"東京地下鐵",x9008:"大阪 Metro"},Ko={x9022:"銀座線",x9008:"御堂筋線"},yn={x9042:"#78a730",p1188:"#4c76a0",x9022:"#c7802a",x9008:"#ae4147"};let Le=[],V="loading";const et="railmate:v2:jp-recents",ze="railmate:v2:type",be=e=>`${e.routeId}:${e.from}:${e.to}:${e.direction}`,kn=()=>{const e=_t();return(e==null?void 0:e.draft.region)==="hk"?e:null};function xn(){const e=Ce(et,[]);return Array.isArray(e)?e.filter(an).filter(t=>t.region==="jp").slice(0,6):[]}let $=kn(),ie=gn(),we=xn(),I=vn();var Kt;const ee=(Kt=_t())==null?void 0:Kt.draft;let c=$?{...$.draft}:(ee==null?void 0:ee.region)==="jp"?{...de(),routeId:ee.routeId,from:ee.from,to:ee.to,direction:ee.direction}:de(),m=null,Ke="",_n=null,Fe=-1,ht="waiting",O=dn([]),Z="direct",q=[Ue()],ae=-1;const E={from:"",to:""};let pe,b,ce=(ee==null?void 0:ee.region)==="jp",De,le=Ce(ze,"large")==="xl"?"xl":"large";document.documentElement.dataset.typeScale=le;let G=null,X="plan",Dt=0,Sn="",mt="",it=!1,Ge=null;const Je={route:"搜尋路線或站名",from:"揀上車站",to:"揀落車站","journey-from":"揀起點","journey-to":"揀終點","custom-route":"搜尋日本路線或站名","custom-from":"揀本段上車站","custom-to":"揀本段落車站"};let F=null,$e="",te=35,Me,Ht,jn,Y=Ne(),ft=document.hidden?Date.now():0;const Ye=(e,t)=>e===t?" active":"",he=(e,t)=>N(e==null?void 0:e.stops[t]),W=e=>Le.find(t=>t.id===e),K=e=>Ko[e.id]||e.name,Ie=e=>zo[e.id]||e.operator,At=()=>W(c.routeId),Ae=()=>(m!==null||$!==null)&&G===null,qe=e=>{const t=W(e.routeId);return{from:he(t,e.from),to:he(t,e.to),r:t}};function g(e,t,n="",o="",i=""){return`<button type="button" class="${o}" data-action="${t}" ${i}>${n?k(n):""}${e}</button>`}function Wt(e,t,n){return g(e,t,n,"nav-item"+Ye(X,t),X===t?'aria-current="page"':"")}function Go(){return'<span class="brand-icon"><img src="./railmate.svg" width="40" height="40" alt=""></span><span class="brand-copy"><strong>到站提醒</strong><small>RAILMATE</small></span>'}function Jo(){return'<svg class="rail-graphic" viewBox="0 0 390 224" fill="none" aria-hidden="true"><path d="M8 210H190c70 0 70-90 130-90h100M126 228h130c87 0 87-158 180-158M34 190h102c56 0 61-120 141-120h126M211 245c70-14 77-47 104-60 29-14 50-17 111-17" stroke="currentColor" stroke-width="1.15"/><g fill="#f2ead8" stroke="currentColor" stroke-width="1.3"><circle cx="138" cy="190" r="5"/><circle cx="190" cy="210" r="5"/><circle cx="320" cy="120" r="5"/><circle cx="277" cy="70" r="5"/><circle cx="365" cy="70" r="5"/><circle cx="370" cy="172" r="5"/></g></svg>'}function Yo(){return`<section class="hero" aria-labelledby="hero-title"><div class="hero-art" aria-hidden="true"></div>${Jo()}<div class="hero-copy"><span class="hero-note"><span></span> 日本・香港鐵路</span><h1 id="hero-title">落車前，提你一聲。</h1><p>${c.region==="jp"?"用手機定位查看附近車站，接近落車站時會收到提示。":"用你設定嘅時間，喺香港搭車時提醒你。"}</p></div><div class="hero-caption" aria-hidden="true"><span>01</span><span>RAILMATE JOURNEY GUIDE</span></div></section>`}function Zo(){return`<div class="region-switch" role="group" aria-label="鐵路地區">${["jp","hk"].map(e=>`<button type="button" data-action="region" data-value="${e}" aria-pressed="${c.region===e}" class="region${Ye(c.region,e)}"><span aria-hidden="true" class="flag ${e}">${e==="hk"?"✿":""}</span><span>${Ze[e]}</span></button>`).join("")}</div>`}function Qo(e,t=!1){const n=N(e.stops[0]),o=N(e.stops.at(-1));return`<span class="line-bullet" style="--line-color:${/^#[\da-f]{6}$/i.test(e.color||"")?e.color:yn[e.id]||"#638078"}">${k("train-front")}</span><span class="line-copy"><strong>${h(K(e))}</strong><small>${h(Ie(e))}${e.tag?` · ${h(e.tag)}`:""}${t?"":` · ${e.loop?`${e.stops.length} 站環線`:`${h(n)} — ${h(o)}`}`}</small></span>`}function Pe(e,t,n=""){return`<div class="step-head"><span class="step-number">${e}</span><div><h3>${t}</h3>${n?`<p>${n}</p>`:""}</div></div>`}function Oe(e,t,n,o,i=!1,s){return`<button type="button" class="chooser${n?" is-set":""}" data-action="pick-${e}" ${i?"disabled":""} aria-label="${h(t)}${n?`：${h(n)}`:""}">${k(o)}<span>${s?D(s):h(n||t)}</span>${k(e==="route"?"search":"chevron-down","end-icon")}</button>`}function Be(e,t,n=!1,o=-1){return g(t,"pick-map","map",`button ${e.endsWith("route")?"primary":"secondary"} map-entry`,`data-value="${e}"${o>=0?` data-index="${o}"`:""}${n?" disabled":""}`)}function Tt(e){return e.line.loop?`${e.draft.direction===1?"外環":"內環"} · 下一站 ${N(e.stops[1])}`:`往 ${N(e.line.stops.at(e.draft.to>e.draft.from?-1:0))} 方向`}function Xo(){const e=l=>{var S;const u=l==="from"?"起點":"終點",f=(S=O.station(E[l]))==null?void 0:S.stop;return`<div><span class="tiny-label">${u}</span>${g(f?`<span>${D(f)}</span>`:`揀${u}`,`pick-journey-${l}`,"map-pin",`chooser${f?" is-set":""}`,`aria-label="${h(f?`${u}：${N(f)}`:`揀${u}`)}"${O.stations.length?"":" disabled"}`)}${Be(`journey-${l}`,`地圖揀${u}`,!O.stations.length)}</div>`},t=Z==="custom",n=t?pt(q,W):pe,o=n?oo(n):[],i=o.filter(l=>!l.clear.length),s=n?`<section class="journey-plan" aria-label="全程站序"><h3>${t?"已選行程":"建議行程"} · ${n.legs.length-1} 次轉車</h3>${t?"":"<p>按站數同轉車次數規劃，唔代表最快班次。</p>"}<ol>${n.legs.map((l,u)=>{const f=n.legs[u-1];return`<li>${f?`<span class="journey-transfer">${h(N(f.stops.at(-1)))}轉乘${h(Q(l.line))}${Ee(f.stops.at(-1),l.stops[0],t)?"":` · 喺${h(N(l.stops[0]))}上車`}</span>`:""}<strong>${h(Q(l.line))} · ${h(Tt(l))}</strong>${h(N(l.stops[0]))} → ${h(N(l.stops.at(-1)))} · ${l.stops.length-1} 段站距</li>`}).join("")}</ol></section>`:t?q.some((l,u)=>u>0&&l.routeId&&l.routeId===q[u-1].routeId)?'<p class="field-message">相鄰兩段用咗同一路段。請合併成一段，或者改揀轉乘路線。</p>':"":E.from&&E.to?`<p class="field-message">呢兩站暫時未能自動連接。已知行程可以${g("自行設定各段","jp-custom","","text-button")}。</p>`:"",r=n?un(n):void 0,a=r&&n?Zt(r.stops,{index:-1,signal:"waiting"},D,k,{transfers:r.transfers,firstLine:Q(n.legs[0].line),activeEnd:r.stops.length-1}):"",d=t?ro(q,W,(l,u,f)=>Be(`custom-${l}`,l==="route"?"地圖揀上車站及路線":l==="from"?"地圖揀上車站":"地圖揀落車站",f||V!=="ready",u)):`<div class="form-step journey-picker"><h3>揀起點同終點</h3><div class="station-fields">${e("from")}${g("","journey-swap","arrow-down-up","swap icon-button",`aria-label="對調起點與終點" ${E.from&&E.to?"":"disabled"}`)}${e("to")}</div></div>`,p=i.length?`<p class="field-message">第 ${i.map(l=>l.leg+1).join("、")} 段站位太近，手機未必分到路線，可能冇提示。請對照站序同站牌，或揀另一個行程。</p>`:o.length?'<p class="field-hint">部分站位太近，定位可能要等到下一個可分辨嘅車站先更新。</p>':"";return`${d}${s}${p}<div class="journey-options">${g("開始行程定位","journey-start","map-pin","button primary",n?"":"disabled")}${t?"":g("試玩轉車示範","journey-demo","train-front","button secondary",O.stations.length&&!($&&!$.result)?"":"disabled")}</div>${a}`}function es(){const e=At(),{from:t,to:n}=qe(c),o=bn[c.region].map(W).filter(w=>!!w).slice(0,4),i=e&&c.from>=0?e.loop?"":c.to>=0?`往 ${he(e,wt(e,c)===1?e.stops.length-1:0)} 方向`:"":"",s=e&&e.loop&&c.from>=0?(c.from+e.stops.length+1)%e.stops.length:-1,r=e&&e.loop&&c.from>=0?(c.from+e.stops.length-1)%e.stops.length:-1,a=(e==null?void 0:e.id)==="x9042"?"外環 ":"",d=(e==null?void 0:e.id)==="x9042"?"內環 ":"",p=e?Se(e,c):[],l=!!(e&&p.length>1),u=!!(c.region==="jp"&&(e!=null&&e.loop)&&!ce),f=c.region==="jp",S=!!dt(e,c)&&!u,y=f&&Z!=="direct",x=(w,M,C,P)=>`<div><label>${M}${Oe(w,`揀${M}`,C,"map-pin",P,e==null?void 0:e.stops[c[w]])}</label>${f&&e?Be(w,`地圖揀${M}`,P):""}</div>`;return`<section class="card plan-card" id="plan"><div class="section-header"><div class="section-id"><span class="section-icon">${k("route")}</span><div><h2>${G?"修改提醒":"設定行程"}</h2><p>${y?Z==="custom"?"出發前設定全程，沿途自動提示。":"揀起點同終點，睇轉車站同乘車方向。":f?"揀路線、上車站同落車站。":"先揀路線同車站，再設定提醒時間。"}</p></div></div>${Zo()}</div>
  ${G?`<div class="inline-note edit-note">${k("info")}<span>確認新設定之前，香港倒數繼續運行。</span>${g("返回倒數","discard","","text-button")}</div>`:""}
  ${f?`<div class="journey-options" role="group" aria-label="日本行程設定方式">${[["journey","規劃轉車"],["direct","單線定位"],["custom","自訂全程"]].map(([w,M])=>g(M,`jp-${w}`,"","button "+(Z===w?"primary":"secondary"),`aria-pressed="${Z===w}"`)).join("")}</div>${Z==="journey"&&O.lineIds.length?`<p class="journey-cover">自動規劃：東京、大阪 ${O.lineIds.length} 條路線。其他路段可用「自訂全程」。</p>`:""}`:""}
  ${y?Xo()+"</section>":`
  <div class="form-step">${Pe("01","揀路線")}${f?`<div class="map-entry-row">${Be("route","地圖揀上車站及路線",V!=="ready")}</div>`:""}${Oe("route","搜尋路線或站名",e?`${K(e)} · ${Ie(e)}`:"","search",V!=="ready")}
    ${V==="failed"?`<div class="field-message">未能載入站序。${g("再試一次","reload-data","","text-button")}</div>`:V==="loading"?'<p class="field-message">載入鐵路資料中…</p>':e?`<p class="field-hint">${k("info")} ${h(e.loop?`${e.stops.length} 站環線`:`${he(e,0)} ↔ ${he(e,e.stops.length-1)}`)} · 站序不代表實際班次停站</p>`:`<div class="route-popular"><span class="tiny-label">常用路線</span><div class="chips">${o.map(w=>`<button type="button" class="chip" data-action="select-route" data-value="${h(w.id)}"><span class="chip-dot" style="--dot:${/^#[\da-f]{6}$/i.test(w.color||"")?w.color:yn[w.id]||"#648379"}"></span>${h(K(w))}</button>`).join("")}</div></div>`}</div>
  <div class="form-step">${Pe("02","揀上車站同落車站")}
    <div class="station-fields">${f?x("from","上車站",t,!e):`<label>上車站${Oe("from","揀上車站",t,"map-pin",!e,e==null?void 0:e.stops[c.from])}</label>`}<button type="button" aria-label="對調上車站與落車站" title="對調車站" class="swap icon-button" data-action="swap" ${l?"":"disabled"}>${k("arrow-down-up")}</button>${f?x("to","落車站",n,!e||!t):`<label>落車站${Oe("to","揀落車站",n,"map-pin",!e||!t,e==null?void 0:e.stops[c.to])}</label>`}</div>
    ${e!=null&&e.loop&&s!==-1?`<div class="loop"><span class="tiny-label">環線方向：跟車上顯示揀啱方向</span><div class="segmented">${g(`${a}下一站：${h(he(e,s))}`,"direction","","seg"+(!u&&c.direction===1?" active":""),`aria-pressed="${!u&&c.direction===1}" data-value="1"`)}${g(`${d}下一站：${h(he(e,r))}`,"direction","","seg"+(!u&&c.direction===-1?" active":""),`aria-pressed="${!u&&c.direction===-1}" data-value="-1"`)}</div></div>`:""}
    ${l&&!u?`<div class="trip-strip"><span class="dot-hollow"></span><b>${h(t)}</b><span class="trip-dash"></span><span>${p.length-1} 段站距</span><span class="trip-dash"></span><span class="dot-solid"></span><b>${h(n)}</b>${i?`<small>${h(i)}</small>`:""}</div>`:""}
  </div>
  ${f?`<div class="form-step gps-setup-note">${Pe("03","開始手機定位","手機會用可用嘅 GPS、Wi-Fi 或流動網絡定位。乘車時請保持頁面開啟。")}
    ${l&&u?'<p class="field-message">請先揀環線方向。</p>':""}
    ${l&&!u&&!S?'<p class="field-message">此路段欠缺可用站點座標，請選其他路段。</p>':""}
    <div class="gps-setup-actions">${g("開始定位","start-gps","map-pin","button primary",S?"":"disabled")}${g("試玩山手線示範","demo","train-front","button secondary",V==="ready"&&!($&&!$.result)?"":"disabled")}</div></div>`:`<div class="form-step time-step">${Pe("03","設定提醒時間")}
    <div class="time-controls"><div><div class="segmented mode" role="group" aria-label="到站時間輸入方式">${g("乘車需時","duration","","seg"+Ye(c.mode,"duration"),`aria-pressed="${c.mode==="duration"}"`)}${g("預計到站","clock","","seg"+Ye(c.mode,"clock"),`aria-pressed="${c.mode==="clock"}"`)}</div>
    ${c.mode==="duration"?`<label class="time-input"><input id="minutes" inputmode="numeric" type="number" min="1" max="720" placeholder="例如 25" value="${h(c.minutes)}" aria-label="乘車時間，分鐘"><span>分鐘</span></label>`:`<label class="time-input"><input id="clock" type="time" value="${h(c.clock)}" aria-label="預計到站時間"><span>${Te[c.region]}</span></label>`}</div>
    <div><label class="tiny-label" for="lead">提前幾耐提醒</label><select id="lead" class="full-select">${Vo.map(w=>`<option value="${w}" ${w===c.lead?"selected":""}>${w===0?"預計到站時間提醒":`提前 ${w} 分鐘`}</option>`).join("")}</select></div></div>
    <p class="field-hint">${k("info")} 自行按車票或官方班次輸入；本站不提供即時到站時間。</p>
    <p><a class="button secondary" href="${ye}hk/" target="_blank" rel="noopener">香港定位及轉線（舊版） ${k("arrow-up-right")}</a></p>
    <div class="time-preview" id="time-preview"></div>
  </div><div class="form-actions"><p>${k("smartphone")} 操作期間建議保持頁面開啟。</p>${g("確認提醒","review","bell","button primary",l?"":"disabled")}</div>`}</section>`}`}function ts(){const e=$,{from:t,to:n,r:o}=qe(e.draft),i=sn(e,Date.now()),s=i==="shown"||i==="missed";return`<section class="card monitor-card" id="plan"><div class="section-header"><div class="section-id"><span class="section-icon">${k("timer")}</span><div><h2>乘車倒數</h2><p>${h(o?`${K(o)} · ${Ie(o)}`:Ze[e.draft.region])}</p></div></div><span class="status-tag ${s?"finished":"running"}"><span></span>${i==="missed"?"提醒時間已過":i==="shown"?"頁內已提示":"倒數中"}</span></div>
    <div class="countdown-block ${i==="shown"?"alerted":""}"><span class="overline">目的地 ／ DESTINATION</span><h3>${h(n||"已設定的落車站")}</h3><p>${i==="missed"?"頁面可能在背景或已關閉，未能確認提示有送出。":i==="shown"?"到咗預設提醒時間，請留意車上廣播及站牌。":"距離預設提醒仲有"}</p><strong class="digits" id="countdown" aria-live="off">${s?"00:00":rn(e.alertAt-Date.now())}</strong><div class="progress" aria-hidden="true"><span id="time-progress"></span></div><div class="monitor-meta"><span>${k("bell")} <strong>${ke(e.alertAt,e.startedAt,e.draft.region)}</strong> 提醒</span><span>${k("map-pin")} <strong>${ke(e.arrival,e.startedAt,e.draft.region)}</strong> 預計到站</span></div><span class="count-note">${Te[e.draft.region]} · ${t?h(`${t} → ${n} · `):""}並非即時定位</span></div>
    <div class="inline-note" id="sound-warning" ${s||!I.sound||Ve()?"hidden":""}>${k("volume-2")}<span>重開或重新整理網頁後，可能需要再啟用提示聲。</span>${g("試聽並啟用","test","","text-button")}</div>
    <div class="monitor-bar">${g("修改提醒","edit","settings-2","button secondary")}${g(s?"完成行程":"取消提醒",s?"finish":"confirm-cancel",s?"check":"x",s?"button primary":"button outline-danger")}</div></section>`}function tt(){const e=b==null?void 0:b.plan.legs[b.tracker.leg+1];if(e)return{line:Q(e.line),board:e.stops[0],direction:Tt(e)}}function nt(e){if(!b)return e;const t=b.map.offsets[b.tracker.leg];return{index:e.index<0?-1:t+e.index,signal:e.signal,pendingFrom:t,observed:b.tracker.observed}}function Cn(){if(b)return b.map.offsets[b.tracker.leg]+b.tracker.stops.length-1}function gt(e){if(!b)return"";const t=tt(),n=b.tracker.missedTransfer,o=n?`<p class="field-hint journey-missed">定位未確認曾經過 ${h(N(n))} 轉車站。</p>`:"";if(!t)return o;const i=e.tracker.stops.at(-1),s=!Ee(i,t.board,b.plan.custom);return`<section class="journey-change" aria-label="下一次轉車"><h3>轉車站</h3>${D(i)}<p>轉乘 <b>${h(t.line)}</b> · ${h(t.direction)}${s?`<br>請跟指示去 <b>${h(N(t.board))}</b> 上車。`:""}</p>${b.tracker.awaitingTransfer?'<p class="journey-await">等緊下一段嘅可靠位置。請對照站牌轉車。</p>':""}</section>${o}`}function ns(e){return(b==null?void 0:b.plan.legs[b.tracker.leg].line)??e.line}function In(e){const t=ns(e);if(b){const{plan:n,tracker:o}=b;return`${h(Q(t))} · 第 ${o.leg+1} 段／共 ${n.legs.length} 段${e.demo?"":` · ${h(Tt(n.legs[o.leg]))}`}`}return`${h(K(t))} · ${h(Ie(t))}`}function Mn(e){var t;return to(e.tracker.stops,e.tracker.snapshot(),e.warning,e.demo,!e.demo&&I.sound&&!Ve(),tt(),(t=b==null?void 0:b.plan.legs.at(-1))==null?void 0:t.stops.at(-1))}function os(){const e=m;Ke=Mn(e);const t=e.tracker.snapshot(),n=nt(t),o=Cn();_n=e,Fe=n.index,ht=n.signal;const i=e.demo&&b;return`<section class="card monitor-card gps-monitor${e.demo?" gps-demo":""}${i?" gps-transfer-demo":""}" id="plan"><div class="section-header"><div class="section-id"><span class="section-icon">${k(e.demo?"train-front":"map-pin")}</span><div><h2>${e.demo?b?"東京轉車示範":"山手線示範":"日本乘車定位"}</h2><p id="gps-segment"${b?' class="journey-segment"':""}>${In(e)}</p></div></div></div>
    <div id="gps-live" role="status" aria-live="polite" class="sr-only"></div>
    ${e.demo?`<div class="gps-status" data-level="warn"><strong>模擬位置・唔係真實定位</strong>${i?"":"<p>每撳一次，前進一站。</p>"}</div><div class="gps-demo-toolbar">${g("模擬下一站","demo-next","arrow-down","button primary",e.canSimulate?"":"disabled")}${g("由頭再試","demo-restart","","button secondary")}</div>`:`<div id="gps-warning">${yt(t,e.warning,!1,tt())}</div>`}
    ${b&&!e.demo?`<div id="gps-change">${gt(e)}</div>`:""}
    <div id="gps-route">${Zt((b==null?void 0:b.map.stops)??e.tracker.stops,n,D,k,b&&o!==void 0?{transfers:b.map.transfers,firstLine:Q(b.plan.legs[0].line),activeEnd:o}:void 0)}</div>
    ${i?`<div id="gps-change">${gt(e)}</div>`:""}
    <div id="gps-body">${Ke}</div>
    <div class="monitor-bar gps-actions">${e.demo?"":g("重新定位","restart-gps","map-pin","button secondary")}${e.demo?"":g("試聽提示","test","volume-2","button secondary")}${g(e.demo?"離開示範":"結束定位","stop-gps","x","button outline-danger")}</div>
    ${e.demo?"":'<p class="gps-setup-note">請保持頁面開啟。鎖屏、切換分頁或隧道內未必有定位或提醒。</p>'}</section>`}function vt(e,t){var M;if(m!==e)return;const n=(C,P)=>{const A=document.querySelector(C);A&&A.dataset.rendered!==P&&(A.innerHTML=P,A.dataset.rendered=P)},o=document.querySelector("#gps-body");if(o){const C=Mn(e);C!==Ke&&(o.innerHTML=C,Ke=C)}const i=document.querySelector('[data-action="demo-next"]');i&&(i.disabled=!e.canSimulate);const s=t??e.tracker.snapshot(),r=tt(),a=nt(s);n("#gps-segment",In(e)),n("#gps-change",gt(e)),n("#gps-warning",yt(s,e.warning,!1,r));const d=document.querySelector("#gps-route");d&&(Fe!==a.index||ht!==a.signal)&&(Hn(d,a,Cn()),Fe!==a.index&&$t(d,a),Fe=a.index,ht=a.signal);const p=document.querySelector("#gps-live"),l=N(e.tracker.stops[s.index]),u=s.signal==="confirmed"&&e.warning?ut(e.warning,r):"",f=s.signal==="confirmed"?`${u?u+"。":""}附近車站：${l}`:((M=document.querySelector("#gps-body .gps-status strong"))==null?void 0:M.textContent)||"";if(p&&p.textContent!==f&&(p.textContent=f),(s.signal==="denied"||s.signal==="unsupported")&&U(),!(t!=null&&t.alert)||e.demo||document.hidden)return;const S=N(e.tracker.stops.at(-1)),y=`${ut(t.alert,r)}：${S}`,x=r&&!Ee(e.tracker.stops.at(-1),r.board,b==null?void 0:b.plan.custom)?`，喺${N(r.board)}上車`:"",w=r?`請對照站牌，轉乘${r.line}${x}，${r.direction}。`:"請對照車內顯示或站牌。";I.sound&&Ct(),I.vibration&&It(),I.voice&&Mt(`${y}。${w}`),jt(y,`${r?w:""}按手機位置配對站序，唔代表列車已停站。`,`railmate-location-${be(e.draft)}-${(b==null?void 0:b.tracker.leg)??0}`)}function re(e,t){var d,p,l;const n=((d=t==null?void 0:t.legs[0])==null?void 0:d.draft)??(e?{...de(),routeId:"x9042",from:0,to:4}:c),o=W(n.routeId),i=dt(o,n);if(!o||!i||t&&!t.legs.every(u=>dt(u.line,u.draft))||!t&&!e&&o.loop&&!ce)return;const s=t?un(t):void 0,r=t&&s?new io(t,s.offsets):void 0;b=t&&s&&r?{plan:t,map:s,tracker:r}:void 0;let a;a=new Xn({...n},o,i,e,u=>vt(a,u),r?{tracker:r,demoPoints:(s==null?void 0:s.stops.filter(z))??[]}:void 0),m==null||m.clear(),m=a,e||(G=null,($||((p=_t())==null?void 0:p.draft.region)==="jp")&&($=null,se(je,null)),I.sound&&Xe().then(()=>vt(a)),t||(we=[{...de(),routeId:n.routeId,from:n.from,to:n.to,direction:n.direction},...we.filter(u=>be(u)!==be(n))].slice(0,6),se(et,we))),X="plan",j(e?'[data-action="demo-next"]':'[data-action="stop-gps"]'),e?a.simulate():document.hidden?a.pause():a.open(!0),U(),(l=document.querySelector(".monitor-card"))==null||l.scrollIntoView({block:"start",behavior:"instant"})}function ss(){const e=m==null?void 0:m.demo,t=!!b;if(m==null||m.clear(),m=null,b=void 0,e){const n=new URL(location.href);["yamanote","transfer"].includes(n.searchParams.get("demo")??"")&&(n.searchParams.delete("demo"),history.replaceState(history.state,"",n))}X="plan",j(`[data-action="${t?e?"journey-demo":"journey-start":e?"demo":"start-gps"}"]`),U(),e||ge("已結束本次定位。")}function Ut(e){var t;m==null||m.clear(),m=null,b=void 0,Z="direct",c=e.region==="jp"?{...de(),routeId:e.routeId,from:e.from,to:e.to,direction:e.direction}:{...e,clock:e.mode==="clock"?"":e.clock},ce=e.region==="jp",G=($==null?void 0:$.id)??null,X="plan",j(),U(),(t=document.querySelector(".plan-card"))==null||t.scrollIntoView({block:"nearest"})}function An(e=!1){const t=[...we,...ie.filter(s=>s.draft.region==="jp").map(s=>s.draft)],n=new Map;for(const s of t)n.has(be(s))||n.set(be(s),s);const i=[...[...n].map(([s,r])=>({id:s,draft:r})),...ie.filter(s=>s.draft.region==="hk")].filter(s=>{const r=W(s.draft.routeId);return!!(r&&r.region===s.draft.region&&Se(r,s.draft).length>1)});return`<section class="card ${e?"recent-full":"rail-card"}"><div class="side-head"><span class="side-icon history">${k("history")}</span><div><h2>最近行程</h2>${e?"<p>重新使用之前揀過嘅路線同車站。</p>":""}</div>${!e&&i.length?g("全部","recent","chevron-right","text-button side-link"):""}</div>
    ${i.length?`<div class="recent-items">${i.slice(0,e?6:2).map(s=>{const{from:r,to:a,r:d}=qe(s.draft);return`<button type="button" class="recent-row" data-action="reuse" data-value="${h(s.id)}" data-region="${s.draft.region}"><span><b>${h(r)} → ${h(a)}</b><small>${h(d&&K(d))} · ${s.draft.region==="jp"?"日本定位":s.draft.lead?`提前 ${s.draft.lead} 分鐘`:"預計到站提醒"}</small></span>${k("chevron-right")}</button>`}).join("")}</div>`:`<div class="recent-empty"><div class="empty-icon">${k("train-front")}</div><strong>${V==="loading"&&ie.length?"載入最近行程…":"未有行程紀錄"}</strong><p>完成第一次設定後，就可以喺呢度直接重用。</p>${e?g("設定行程","plan","arrow-right","button secondary"):""}</div>`}
    ${e&&i.length?`<div class="recent-actions">${g("返回設定","plan","arrow-left","button secondary")}${g("清除最近行程","clear-recent","","button outline-danger")}</div>`:""}</section>`}function is(){return`<aside class="side" aria-label="提醒狀態與最近行程"><section class="card rail-card status-card"><div class="side-head"><span class="side-icon">${k("bell-ring")}</span><div><h2>提醒狀態</h2><p>上車前試一試</p></div></div><div class="status-rows"><div><span>${k("bell")} 系統通知</span><button type="button" class="pill ${Y==="granted"?"ok":""}" data-action="settings">${$n[Y]}</button></div><div><span>${k("volume-2")} 頁內提示聲</span><span class="status-value" id="sound-state"></span></div></div>${g("試聽提示","test","volume-2","button secondary full")}<div class="inline-note">${k("info")}<span>切換分頁、關閉頁面或鎖屏後，提醒可能延遲或無法送出。</span></div></section>
 ${An()}<section class="legacy-box"><span class="legacy-icon">${k("map")}</span><div><h3>舊版工具</h3><p>喺舊版揀嘅站會套用到舊版行程。</p><div><a href="${ye}route-map/index.html" target="_blank" rel="noopener">完整鐵路地圖 ${k("arrow-up-right")}</a><a href="${ye}route-map/line-browser.html" target="_blank" rel="noopener">單線站序（進階） ${k("arrow-up-right")}</a><a href="${ye}" target="_blank" rel="noopener">日本舊版及車票相片 ${k("arrow-up-right")}</a><a href="${ye}hk/" target="_blank" rel="noopener">香港舊版 ${k("arrow-up-right")}</a></div></div></section></aside>`}function Tn(){Lt(),fe.innerHTML=`<header class="topbar"><div class="wrap top-inner"><button type="button" class="brand" data-action="plan" aria-label="到站提醒首頁">${Go()}</button><nav aria-label="主導覽">${Wt("行程設定","plan","compass")}${Wt("最近行程","recent","history")}</nav><div class="header-actions">${g(le==="xl"?"還原大字":"放大字體","type","","type-button",`aria-pressed="${le==="xl"}"`)}${g("<span>提醒設定</span>","settings","settings-2","settings-button",'aria-label="提醒設定"')}</div></div></header>
  <main id="main" class="wrap"><div class="rail-meta"><span><span class="meta-dot"></span> ${X==="plan"&&Ae()?"乘車模式":"鐵路出行工具"}</span>${!m&&c.region==="hk"?'<span class="region-clock" id="region-clock"></span>':""}</div>${X==="plan"?Ae()?"":Yo():'<div class="page-title"><span class="overline">JOURNEY HISTORY</span><h1>最近行程</h1><p>唔使由頭揀站，搵返上次嘅設定。</p></div>'}
  <div class="workspace"><div id="primary">${X==="recent"?An(!0):m?os():Ae()?ts():es()}</div>${is()}</div></main>
  <footer class="wrap foot"><div><strong>到站提醒 <span>RAILMATE</span></strong><p>非鐵路營運商官方服務 · 不提供即時班次</p></div><div><button type="button" class="text-button" data-action="help">使用說明與資料來源 ${k("arrow-up-right")}</button><span class="foot-sep"></span><a href="${ye}" target="_blank" rel="noopener">原有網站 ${k("arrow-up-right")}</a></div></footer>
  <div id="toast" class="toast" role="status" aria-live="polite" hidden></div><dialog id="modal" class="modal" aria-labelledby="modal-title"></dialog>`;const e=document.querySelector("#gps-route");e&&m&&$t(e,nt(m.tracker.snapshot())),_e()}function _e(){m&&m.check();const e=Date.now(),t=Ae()&&$?$.draft.region:c.region,n=document.querySelector("#region-clock");n&&(n.textContent=`${Te[t]} ${on(e,t)} · UTC+${t==="jp"?9:8}`);const o=document.querySelector("#sound-state");o&&(o.textContent=I.sound?Ve()?"已就緒":"待啟用":"已關閉");const i=document.querySelector("#sound-warning");i&&(i.hidden=!$||!!$.result||!I.sound||Ve());const s=document.querySelector("#time-preview");if(s){const r=(c.mode==="clock"?c.clock:c.minutes)!=="",a=bt(c,e),d=r?"error"in a?`<p class="field-message">${h(a.error)}</p>`:`<div class="mini-time">${k("clock-3")} <span><b>${ke(a.alertAt,e,c.region)}</b> 提醒 <i></i> <b>${ke(a.arrival,e,c.region)}</b> 預計到站 <small>（${Te[c.region]}）</small></span></div>`:"";s.innerHTML!==d&&(s.innerHTML=d)}if($){const r=document.querySelector("#countdown");r&&(r.textContent=rn($.alertAt-e));const a=document.querySelector("#time-progress");a&&(a.style.width=`${Math.min(100,Math.max(0,100*(e-$.startedAt)/($.alertAt-$.startedAt)))}%`)}}function j(e=null){var r;const t=document.activeElement,n=_n===m?at(fe):null,o=n==null?void 0:n.scrollTop,i=e||(t!=null&&t.dataset.action?`[data-action="${CSS.escape(t.dataset.action)}"]${t.dataset.value?`[data-value="${CSS.escape(t.dataset.value)}"]`:""}`:t!=null&&t.id?`#${CSS.escape(t.id)}`:"");Tn();const s=at(fe);o!==void 0&&s&&s.scrollTo({top:o,behavior:"instant"}),i?(r=document.querySelector(i))==null||r.focus({preventScroll:!0}):n&&n===t&&(s==null||s.focus({preventScroll:!0}))}function ge(e){const t=document.querySelector("#toast");t.textContent=e,t.hidden=!1,clearTimeout(Dt),Dt=window.setTimeout(()=>{t.hidden=!0},4700)}function Lt(){Me==null||Me(),Me=void 0}function ne(e,t,n,o=""){Lt();const i=document.querySelector("#modal");if(!i.open){const s=document.activeElement;mt=s!=null&&s.dataset.action?`[data-action="${CSS.escape(s.dataset.action)}"]${s.dataset.value?`[data-value="${CSS.escape(s.dataset.value)}"]`:""}${s.dataset.index?`[data-index="${CSS.escape(s.dataset.index)}"]`:""}`:""}return i.className=`modal ${o}`,i.innerHTML=`<div class="modal-head"><div><span class="overline">${t}</span><h2 id="modal-title">${e}</h2></div>${g("","close","x","icon-button",'aria-label="關閉視窗"')}</div>${n}`,i.open||i.showModal(),i}function H(){var t;Lt();const e=document.querySelector("#modal");e==null||e.close(),F=null,Ge=null,De=void 0,mt&&((t=document.querySelector(mt))==null||t.focus({preventScroll:!0}))}function Bt(){const e=document.querySelector("#picker-results");if(!(!e||!F))if(F==="journey-from"||F==="journey-to"){const t=F==="journey-from"?"from":"to",n=t==="from"?"to":"from",o=O.stations.filter(i=>i.id!==E[n]&&(!$e||Pt(i.stop,$e)));e.innerHTML=o.length?`<p class="results-count">${o.length} 個候選站</p>${o.slice(0,te).map(i=>`<button type="button" class="result-row" data-action="select-journey-${t}" data-value="${h(i.id)}"><span class="line-copy"><strong>${D(i.stop)}</strong><small>${h(i.lines.map(Q).join(" · "))}</small></span>${k("chevron-right","end-icon")}</button>`).join("")}${o.length>te?g("查看更多車站","more","chevron-down","button secondary full"):""}`:'<p class="no-results">支援路線入面搵唔到呢個站。</p>'}else if(F==="route"||F==="custom-route"){const t=F==="custom-route",o=Le.filter(r=>t?r.region==="jp"&&r.stops.length>1&&r.stops.every(z):r.region===c.region).filter(r=>!$e||Vn({...r,aliases:[...r.aliases||[],K(r),Ie(r)]},$e)),i=bn[c.region],s=r=>{const a=i.indexOf(r.id);return a===-1?99:a};o.sort((r,a)=>s(r)-s(a)||K(r).localeCompare(K(a),c.region==="jp"?"ja":"zh-HK")||r.id.localeCompare(a.id)),e.innerHTML=o.length?`<p class="results-count">${o.length} 個路段 · 同名路線可能有不同起訖</p>${o.slice(0,te).map(r=>`<button type="button" class="result-row" data-action="${t?"select-custom-route":"select-route"}" data-value="${h(r.id)}">${Qo(r)}${k(r.id===c.routeId?"check":"chevron-right","end-icon")}</button>`).join("")}${o.length>te?g("查看更多路段","more","chevron-down","button secondary full"):""}`:'<p class="no-results">搵唔到符合嘅路線。試下用站名、營運商或較短嘅關鍵字。</p>'}else{const t=F==="custom-from"||F==="custom-to",n=t?q[ae]:c,o=n&&W(n.routeId);if(!o)return;const i=F.endsWith("from")?"from":"to",r=(i==="from"?o.stops.map((a,d)=>d):nn(o,n.from,n.direction)).filter(a=>Pt(o.stops[a],$e));e.innerHTML=r.length?`<p class="results-count">${h(K(o))} · ${r.length} 個候選站</p>${r.slice(0,te).map(a=>`<button type="button" class="result-row" data-action="select-${t?"custom-":""}${i}" data-value="${a}"><span class="number-dot">${String(a+1).padStart(2,"0")}</span><span class="line-copy"><strong>${D(o.stops[a])}</strong><small>${i==="to"&&!o.loop?`往 ${h(he(o,a>n.from?o.stops.length-1:0))} 方向`:h(K(o))}</small></span>${k(n[i]===a?"check":"chevron-right","end-icon")}</button>`).join("")}${r.length>te?g("查看更多車站","more","chevron-down","button secondary full"):""}`:'<p class="no-results">搵唔到符合嘅車站。請試另一個字。</p>'}}function ve(e){var n;F=e,$e="",te=35;const t=c.region==="jp"?Be(e,"改用地圖揀站",V!=="ready",e.startsWith("custom-")?ae:-1):"";ne(Je[e],e==="route"?`${Ze[c.region]}鐵路`:"沿線選站",`${t}<label class="picker-search">${k("search")}<input id="picker-query" type="search" autocomplete="off" placeholder="${e==="route"?"例如 山手線、東京、JR":"輸入車站名稱"}" aria-label="${Je[e]}"></label><div class="picker-results" id="picker-results" aria-label="搜尋結果"></div>`,"picker-modal"),Bt(),(n=document.querySelector("#picker-query"))==null||n.focus()}const rt=e=>`${Q(e)} · ${Ie(e)}`,rs=e=>e.endsWith("to")?"to":"from",as=e=>e.endsWith("route"),cs=e=>e.startsWith("custom-"),ls=e=>e.startsWith("journey-");async function ds(e,t=-1){var P;if(c.region!=="jp"||V!=="ready"||m)return;const n=cs(e),o=ls(e),i=as(e),s=rs(e),r=s==="from"?"to":"from",a=n?q[t]:c;if(!a)return;const d=W(a.routeId),p=i?jn??(jn=fn(Le,rt)):!o&&d?ao(d,a,s,rt):[],l=o?co(O.stations,E[r],rt):p;if(!l.length){ge("暫時冇可以喺地圖揀嘅站。");return}const u=new Map(p.map(A=>[A.id,A])),f=new Set(o?O.stations.flatMap(A=>A.lines.map(T=>T.id)):p.map(A=>A.routeId)),S=o?(P=O.station(E[s])??O.station(E[r]))==null?void 0:P.stop:(d==null?void 0:d.stops[a[s]])??(d==null?void 0:d.stops[a[r]]);n&&(ae=t),F=e;const y=i?"地圖揀上車站及路線":`地圖${Je[e]}`,w=ne(y,"日本車站地圖",`<p class="map-picker-note">${o?"自動規劃地圖只顯示東京、大阪已核對路線。":i?"點上車站，再確認你會搭嘅路線。":"只顯示你已揀路線嘅可選站。"}</p><div id="station-map-root" aria-busy="true"><p role="status">載入地圖中…</p></div><div class="modal-actions">${g("改用列表或搜尋","map-list","search","button secondary")}${g("取消","close","","button secondary")}</div>`,"station-map-modal"),M=w.querySelector("#station-map-root"),C=()=>w.open&&M.isConnected&&w.contains(M);try{const{mountStationMap:A}=await Pn(async()=>{const{mountStationMap:R}=await import("./station-map-BTjdqtio.js");return{mountStationMap:R}},__vite__mapDeps([0,1]),import.meta.url);if(!C())return;const T=await A(M,{choices:l,trackRoutes:f,initial:Ht,focus:S,focusZoom:o&&S&&!E[s]?13:void 0,fitLine:!i&&!o,moved:R=>{C()&&(Ht=R)},choose:R=>{if(!C()||F!==e)return;let v="";if(o){if(!l.some(_=>_.id===R)||R===E[r])return;E[s]=R,pe=O.plan(E.from,E.to),v=pe?'[data-action="journey-start"]':`[data-action="pick-map"][data-value="journey-${r}"]`}else{const _=u.get(R);if(!_)return;if(n){const L=q[t];if(!L)return;i?q[t]=Ot(L,_):L.routeId===_.routeId&&(L[s]=_.index,s==="from"&&L.to===_.index&&(L.to=-1)),v=s==="from"?`[data-action="pick-map"][data-value="custom-to"][data-index="${t}"]`:`#custom-leg-${t}-to`}else i?(c.routeId!==_.routeId&&(ce=!1),c=Ot(c,_)):c.routeId===_.routeId&&(c[s]=_.index,s==="from"&&c.to===_.index&&(c.to=-1)),v=s==="from"?'[data-action="pick-map"][data-value="to"]':d!=null&&d.loop&&!ce?'[data-action="direction"]':'[data-action="start-gps"]'}H(),j(v)}});C()?Me=T:T()}catch{C()&&(M.innerHTML='<p class="field-message" role="status">未能開啟地圖，可以改用列表揀站。</p>')}finally{M.removeAttribute("aria-busy")}}function Vt(){Y=Ne();const e=Y==="embedded"?"內嵌預覽可能禁止授權；可用下方按鈕在新分頁重試。":Y==="denied"?"可喺瀏覽器網站設定解除封鎖，然後返回重試。":"只有網頁正在運作並收到可用資料，先會嘗試送出提示。",t=[["sound","頁內提示聲","短促三聲提示，請先試聽。","volume-2"],["vibration","震動","只喺有支援嘅裝置生效。","smartphone"],["voice","粵語讀出落車站","需要裝置提供粵語語音。","bell"],["gpsScreen","日本定位時嘗試保持螢幕常亮","視乎瀏覽器及電量，鎖屏後仍可能中斷定位。","zap"],["screen","香港倒數時嘗試保持螢幕常亮","視乎瀏覽器及電量，唔等於背景提醒。","zap"]].map(([o,i,s,r])=>`<label class="toggle-row">${k(r)}<span><b>${i}</b><small>${s}</small></span><input type="checkbox" id="setting-${o}" ${I[o]?"checked":""} role="switch"></label>`).join(""),n=St()?`<a class="button secondary" href="${h(new URL("./",location.href).href)}" target="_blank" rel="noopener">在新分頁開啟 ${k("arrow-up-right")}</a>`:"";ne("提醒設定","裝置與權限",`<div class="settings-body"><div class="permission-box"><div><b>系統通知</b><span class="pill">${$n[Y]}</span></div><p>${e}</p><div class="modal-actions mini">${n}${Y==="default"?g("要求通知權限","permission","bell","button primary"):Y==="granted"?g("試送通知","test-notify","bell","button secondary"):""}</div><p id="permission-result" role="status">${h(Sn)}</p></div>${t}<p class="field-hint" id="wake-state">${(m?I.gpsScreen:I.screen)?wn()?"螢幕常亮已啟動。":"未啟動螢幕常亮；需開始行程並獲瀏覽器允許。":""}</p>${Ho()?"":'<p class="field-message">未能使用本機儲存；設定可能唔會保留。</p>'}</div><div class="modal-actions">${g("試聽提示","test","volume-2","button secondary")}${g("完成","close","check","button primary")}</div>`)}function us(){var s;const e=At();if(c.region!=="hk"||!e||Se(e,c).length<2)return;const t=Date.now(),n=bt(c,t);if("error"in n){ge(n.error),(s=document.querySelector(c.mode==="clock"?"#clock":"#minutes"))==null||s.focus();return}Ge=n;const{from:o,to:i}=qe(c);ne("確認到站提醒","準備乘車",`<div class="review-journey"><small>${h(K(e))} · ${Ze[c.region]}</small><b>${h(o)} ${k("arrow-right")} ${h(i)}</b></div><div class="review-times"><div><span>提醒時間</span><strong>${ke(n.alertAt,t,c.region)}</strong></div><div><span>預計到站</span><strong>${ke(n.arrival,t,c.region)}</strong></div></div><p class="field-hint">${Te[c.region]} · ${c.mode==="duration"?"時間以撳「開始倒數」嗰刻起計。":"以你輸入嘅時間為準。"}</p><div class="inline-note">${k("info")}<span>唔係即時列車位置。保持頁面開啟；鎖屏、換分頁、關閉後或會收唔到提醒。</span></div><div class="modal-actions">${g("返回修改","close","","button secondary")}${g("開始倒數","start","timer","button primary")}</div>`)}async function Ln(){var e;V="loading",j();try{const t=await fetch("./rail-data.json");if(!t.ok)throw new Error("data unavailable");const n=await t.json();if(!Array.isArray(n)||!n.length)throw new Error("invalid data");Le=n,O=dn(Le),jn=void 0,V="ready"}catch{V="failed"}if(!((e=document.querySelector("#modal"))!=null&&e.open)){const t=new URLSearchParams(location.search).get("demo");if(V==="ready"&&!m&&!($&&!$.result)){if(t==="yamanote"){re(!0);return}const n=t==="transfer"?pn(O):void 0;if(n){Z="journey",re(!0,n);return}}j()}}async function ps(){const e=await Xe(),t=I.sound&&e&&Ct(),n=I.vibration&&It(),o=I.voice&&Mt("提示測試，請留意下一個落車站。"),i=[I.sound?t?"已播放提示聲":"未能播放聲音，請檢查瀏覽器及媒體音量":"提示聲已關閉",I.vibration?n?"已要求震動":"未能使用震動":"",I.voice?o?"已要求粵語提示":"裝置沒有可用粵語語音":""].filter(Boolean).join(" · ");_e(),m&&vt(m);const s=document.querySelector("#permission-result");s?s.textContent=i:ge(i)}function zt(e){X=e,j(),window.scrollTo({top:0,behavior:"instant"})}function U(){Uo(!!(!document.hidden&&(m&&I.gpsScreen&&!m.demo&&!["denied","unsupported"].includes(m.tracker.snapshot().signal)||$&&!$.result&&I.screen)),()=>{const e=document.querySelector("#wake-state");e&&(m?I.gpsScreen:I.screen)&&(e.textContent=wn()?"螢幕常亮已啟動。":"瀏覽器未有維持螢幕常亮。")})}function hs(e){ie=[e,...ie.filter(t=>t.draft.routeId!==e.draft.routeId||t.draft.from!==e.draft.from||t.draft.to!==e.draft.to||t.draft.direction!==e.draft.direction)].slice(0,6),se(Qe,ie)}function ms(){var o,i;if(c.region!=="hk")return;const e=Date.now(),t=c.mode==="clock"&&Ge?Ge:bt(c,e);if("error"in t||t.alertAt<=e){H(),ge("提醒時間已過或設定不適用，請重新確認。");return}I.sound&&Xe();const n={id:((o=crypto.randomUUID)==null?void 0:o.call(crypto))||`${e}-${Math.random()}`,draft:{...c},startedAt:e,...t};$=n,G=null,X="plan",se(je,n),hs(n),H(),j(),U(),(i=document.querySelector(".monitor-card"))==null||i.scrollIntoView({block:"nearest"})}function fs(){var t;const e=((t=$==null?void 0:$.draft)==null?void 0:t.region)??c.region;$=null,G=null,c=de(e),se(je,null),H(),j(),U(),ge("已結束本次倒數。")}function ot(){var i;if(_e(),!$||it||$.result)return;const e=Kn($,Date.now(),document.hidden,ft);if(!e)return;const t=$;if(it=!0,t.result=e,se(je,t),e==="shown"){const s=qe(t.draft).to||"設定的落車站";I.sound&&Ct(),I.vibration&&It(),I.voice&&Mt(`預計接近${s}，請準備落車。`),jt(`準備落車：${s}`,"已到你設定嘅提示時間。請留意實際車站。",t.id)}const n=e==="shown"?"已到預設提醒時間，請留意車站。":"提醒時間已過，未能確認提示有送出。",o=document.querySelector("#modal[open]");if(o){const s=document.createElement("p");s.className="inline-note",s.setAttribute("role","alert"),s.textContent=n,(i=o.querySelector(".modal-head"))==null||i.after(s)}else j(),(!Ae()||X==="recent")&&ge(n);U(),it=!1}function gs(){ne("使用說明與資料來源","關於到站提醒",`<div class="help-copy"><h3>日本：用手機位置配對附近車站</h3><p>自動規劃可揀起點及終點；其他路段可喺出發前自訂全程。全程只需開始定位一次，轉車唔使重新撳掣。瀏覽器可能使用 GPS、Wi-Fi 或流動網絡，網站唔可以選擇定位來源。位置唔夠準時，畫面會標明上次確認嘅車站。</p><p>提示只按所選路線及手機位置，無法識別列車、月台或者班次停站。快車未必站站停。請對照車內顯示、月台站牌或車票。鎖屏、切換分頁、地底或隧道可能收唔到定位；即使允許通知都唔保證有提示。</p><h3>香港：倒數提醒</h3><p>時間按香港當地計算。輸入時刻已過會顯示為翌日。呢個功能唔係手機定位。</p><h3>站點資料及私隱</h3><p>日本站序及座標承接原站整理的 <a href="https://nlftp.mlit.go.jp/ksj/gml/datalist/KsjTmplt-N02-2025.html" target="_blank" rel="noopener">日本國土交通省鐵路資料</a>（<a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>）；香港站序承接原版。手機位置只喺瀏覽器內比對，網站唔會上傳或儲存手機座標。所選路線、車站及設定存於呢部裝置。</p></div><div class="modal-actions">${g("關閉","close","check","button primary")}</div>`)}fe.addEventListener("input",e=>{const t=e.target;t.id==="picker-query"&&($e=t.value,te=35,Bt()),t.id==="minutes"&&(c.minutes=t.value,_e()),t.id==="clock"&&(c.clock=t.value,_e())});fe.addEventListener("change",e=>{const t=e.target;if(t.id==="lead"&&(c.lead=Number(t.value),_e()),t.id.startsWith("setting-")){const n=t.id.slice(8);n in Xt&&(I[n]=t.checked,se(kt,I),n==="sound"&&t.checked&&Xe(),U())}});fe.addEventListener("keydown",e=>{var n,o;const t=e;t.target instanceof HTMLInputElement&&t.target.id==="picker-query"&&(t.key==="ArrowDown"&&(t.preventDefault(),(n=document.querySelector(".result-row"))==null||n.focus()),t.key==="Enter"&&(t.preventDefault(),(o=document.querySelector(".result-row"))==null||o.click()))});fe.addEventListener("click",async e=>{var s,r,a,d;const t=e.target.closest("button[data-action]");if(!t||t.disabled||t.getAttribute("aria-disabled")==="true")return;const n=t.dataset.action,o=t.dataset.value??"",i=Number(t.dataset.index);switch(n){case"plan":zt("plan");break;case"type":le=le==="large"?"xl":"large",document.documentElement.dataset.typeScale=le,se(ze,le),j('[data-action="type"]');break;case"start-gps":$&&!$.result?ne("改用日本定位？","今次香港倒數會結束",`<p class="dialog-copy">只能同時運行一個正式行程。開始日本定位後，香港倒數唔會再提示。</p><div class="modal-actions">${g("返回","close","","button secondary")}${g("開始日本定位","confirm-gps","map-pin","button primary")}</div>`):re(!1);break;case"confirm-gps":H(),re(!1);break;case"jp-direct":case"jp-journey":case"jp-custom":Z=n==="jp-direct"?"direct":n==="jp-journey"?"journey":"custom",j(`[data-action="${n}"]`);break;case"pick-map":Object.hasOwn(Je,o)&&ds(o,i);break;case"map-list":F&&ve(F);break;case"custom-route":case"custom-from":case"custom-to":q[i]&&(ae=i,ve(n));break;case"select-custom-route":{const p=W(o),l=q[ae];if(!l||!p||p.region!=="jp"||!p.stops.every(z))break;l.routeId!==o&&(q[ae]={...Ue(),routeId:o}),H(),j(`#custom-leg-${ae}-from`);break}case"select-custom-from":case"select-custom-to":{const p=q[ae],l=p&&W(p.routeId),u=Number(o);if(!l||!Number.isInteger(u)||!l.stops[u])break;n==="select-custom-from"?(p.from=u,p.to===u&&(p.to=-1)):p.from!==u&&(p.to=u),H(),j(n==="select-custom-from"?`#custom-leg-${ae}-to`:'[data-action="journey-start"]:not([disabled])');break}case"custom-dir":q[i]&&(q[i].direction=o==="-1"?-1:1,j(`.custom-leg[data-index="${i}"] [data-action="custom-dir"][data-value="${o}"]`));break;case"custom-add":q.push(Ue()),j(`#custom-leg-${q.length-1}-route`);break;case"custom-remove":q.length>1&&q[i]&&(q.splice(i,1),j(`#custom-leg-${Math.min(i,q.length-1)}-route`));break;case"pick-journey-from":ve("journey-from");break;case"pick-journey-to":ve("journey-to");break;case"select-journey-from":case"select-journey-to":{const p=n==="select-journey-from"?"from":"to",l=p==="from"?"to":"from";if(!O.station(o)||E[l]===o)break;E[p]=o,pe=O.plan(E.from,E.to),H(),j(pe?'[data-action="journey-start"]':`[data-action="pick-journey-${l}"]`);break}case"journey-swap":[E.from,E.to]=[E.to,E.from],pe=O.plan(E.from,E.to),j();break;case"journey-start":{const p=Z==="custom"?pt(q,W):pe;if(!p)break;$&&!$.result?ne("改用日本定位？","今次香港倒數會結束",`<p class="dialog-copy">只能同時運行一個正式行程。開始日本定位後，香港倒數唔會再提示。</p><div class="modal-actions">${g("返回","close","","button secondary")}${g("開始行程定位","confirm-journey","map-pin","button primary")}</div>`):re(!1,p);break}case"confirm-journey":{const p=Z==="custom"?pt(q,W):pe;p&&(H(),re(!1,p));break}case"journey-demo":{const p=pn(O);p&&re(!0,p);break}case"demo":re(!0);break;case"demo-next":m==null||m.simulate();break;case"demo-restart":m!=null&&m.demo&&re(!0,b==null?void 0:b.plan);break;case"rail-focus":$t(fe,m?nt(m.tracker.snapshot()):{index:-1},!0);break;case"restart-gps":m==null||m.open(!0),U();break;case"stop-gps":ss();break;case"recent":zt("recent");break;case"settings":Sn="",Vt();break;case"close":H(),j();break;case"help":gs();break;case"region":en(o)&&c.region!==o&&(c=de(o),ce=!1,j());break;case"reload-data":Ln();break;case"pick-route":ve("route");break;case"pick-from":ve("from");break;case"pick-to":ve("to");break;case"select-route":((s=W(o))==null?void 0:s.region)===c.region&&(c.routeId!==o&&(c={...c,routeId:o,from:-1,to:-1,direction:1},ce=!1),H(),j('[data-action="pick-from"]'));break;case"select-from":case"select-to":{const p=At(),l=Number(o);if(!p||!Number.isInteger(l)||l<0||l>=p.stops.length)break;n==="select-from"?(c.from=l,c.to===l&&(c.to=-1)):l!==c.from&&(c.to=l),H(),j(n==="select-from"?'[data-action="pick-to"]':c.region==="jp"?p.loop&&!ce?'[data-action="direction"]':'[data-action="start-gps"]':`[data-action="${c.mode}"]`);break}case"direction":c.direction=o==="-1"?-1:1,ce=!0,j();break;case"swap":[c.from,c.to]=[c.to,c.from],c.direction=c.direction===1?-1:1,j();break;case"more":te+=55,Bt(),(r=document.querySelectorAll(".result-row")[Math.max(0,te-55)])==null||r.focus();break;case"duration":case"clock":c.mode=n,j(n==="duration"?"#minutes":"#clock");break;case"review":us();break;case"start":ms();break;case"confirm-cancel":ne("取消今次提醒？","結束倒數",`<p class="dialog-copy">取消後，今次唔會再提示。你仍可喺最近行程重用路線。</p><div class="modal-actions">${g("保留倒數","close","","button secondary")}${g("取消提醒","finish","x","button outline-danger")}</div>`);break;case"finish":fs();break;case"edit":$&&(c={...$.draft},G=$.id,j('[data-action="pick-route"]'));break;case"discard":$&&(c={...$.draft},G=null,j());break;case"reuse":{const p=t.dataset.region==="jp"?we.find(l=>be(l)===o)??((a=ie.find(l=>l.draft.region==="jp"&&be(l.draft)===o))==null?void 0:a.draft):(d=ie.find(l=>l.id===o&&l.draft.region==="hk"))==null?void 0:d.draft;p&&m&&!m.demo?(De=p,ne("結束今次定位？","重用最近行程",`<p class="dialog-copy">重用其他行程會結束今次定位及提示。</p><div class="modal-actions">${g("繼續定位","close","","button secondary")}${g("結束並重用","confirm-reuse","","button outline-danger")}</div>`)):p&&Ut(p);break}case"confirm-reuse":if(De){const p=De;H(),Ut(p)}break;case"clear-recent":ne("清除最近行程？","本機紀錄",`<p class="dialog-copy">只會清除呢部裝置嘅最近行程；已啟動嘅行程不受影響。</p><div class="modal-actions">${g("取消","close","","button secondary")}${g("清除紀錄","erase","","button outline-danger")}</div>`);break;case"erase":ie=[],we=[],se(Qe,[]),se(et,[]),H(),j(),ge("已清除最近行程。");break;case"test":ps();break;case"permission":try{await Notification.requestPermission()}catch{}Y=Ne(),document.querySelector("#modal[open] #permission-result")?Vt():document.querySelector("#modal[open]")||j();break;case"test-notify":{const p=await jt("到站提醒測試","呢個係一則測試通知，並非列車到站。","railmate-test"),l=document.querySelector("#permission-result");l&&(l.textContent=p?"已要求顯示通知；請檢查系統通知中心。":"未能送出測試通知，請檢查裝置設定。");break}}});window.addEventListener("storage",e=>{var t;e.key===je&&!m&&($=kn(),(!$||G!==($==null?void 0:$.id))&&(G=null),$&&!G&&(c={...$.draft})),e.key===Qe&&(ie=gn()),e.key===et&&(we=xn()),e.key===ze&&(le=Ce(ze,"large")==="xl"?"xl":"large",document.documentElement.dataset.typeScale=le),e.key===kt&&(I=vn()),(t=document.querySelector("#modal"))!=null&&t.open||j(),U()});document.addEventListener("cancel",e=>{e.target.id==="modal"&&(e.preventDefault(),H(),j())},!0);document.addEventListener("visibilitychange",()=>{if(document.hidden){ft=Date.now(),m==null||m.pause(),U();return}m==null||m.open(),ot(),ft=0,U()});window.addEventListener("pagehide",()=>{m==null||m.pause()});window.addEventListener("pageshow",e=>{e.persisted&&(m==null||m.open(),U())});window.addEventListener("focus",()=>{var t;const e=Ne();e!==Y&&(Y=e,(t=document.querySelector("#modal"))!=null&&t.open||j()),ot()});Tn();Ln();ot();window.setInterval(ot,400);U();export{h as e,D as s};
