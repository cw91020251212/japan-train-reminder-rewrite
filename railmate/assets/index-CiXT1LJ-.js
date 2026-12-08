var qt=Object.defineProperty;var Bt=(e,t,n)=>t in e?qt(e,t,{enumerable:!0,configurable:!0,writable:!0,value:n}):e[t]=n;var w=(e,t,n)=>Bt(e,typeof t!="symbol"?t+"":t,n);(function(){const t=document.createElement("link").relList;if(t&&t.supports&&t.supports("modulepreload"))return;for(const s of document.querySelectorAll('link[rel="modulepreload"]'))i(s);new MutationObserver(s=>{for(const o of s)if(o.type==="childList")for(const a of o.addedNodes)a.tagName==="LINK"&&a.rel==="modulepreload"&&i(a)}).observe(document,{childList:!0,subtree:!0});function n(s){const o={};return s.integrity&&(o.integrity=s.integrity),s.referrerPolicy&&(o.referrerPolicy=s.referrerPolicy),s.crossOrigin==="use-credentials"?o.credentials="include":s.crossOrigin==="anonymous"?o.credentials="omit":o.credentials="same-origin",o}function i(s){if(s.ep)return;s.ep=!0;const o=n(s);fetch(s.href,o)}})();function he(e,t){return t.index<0?e===0?"start":"future":e<t.index?"before":e===t.index?t.signal==="confirmed"?"here":"last":e===t.index+1&&t.signal==="confirmed"?"next":"future"}function at(e,t,n){const i=he(e,n),s=i==="here"?"附近車站":i==="last"?"上次確認站":i==="next"?"沿線下一站":e===0?"上車站":"";return e===t-1?[s,"落車站"].filter(Boolean).join(" · "):s}function Nt(e,t,n,i){const s=e.map((o,a)=>`<li class="route-strip-stop" data-progress="${he(a,t)}"${a===e.length-1?' data-destination="true"':""}${he(a,t)==="here"?' aria-current="location"':""}><span class="route-strip-node" aria-hidden="true"><span class="route-strip-glyph" data-route-glyph="location">${i("locate-fixed")}</span><span class="route-strip-glyph" data-route-glyph="destination">${i("map-pin")}</span></span><div class="route-strip-label">${n(o)}<span class="route-strip-tag">${at(a,e.length,t)}</span></div></li>`).join("");return`<section class="route-strip" aria-labelledby="ride-route-title"><div class="route-strip-head"><h3 id="ride-route-title">乘車路線圖</h3><span>上車站 ${i("arrow-right")} 落車站</span></div>
  <div class="route-strip-window" role="region" aria-label="沿線站序，可左右滑動" tabindex="0"><ol class="route-strip-stops" role="list">${s}</ol></div>
  <div class="route-strip-nav"><button type="button" class="route-strip-button" data-action="rail-prev" aria-label="向上車站方向翻閱" aria-disabled="true">${i("arrow-left")}<span>上一頁</span></button><button type="button" class="route-strip-button" data-action="rail-focus" aria-disabled="true">${t.index<0?"返上車站":"返定位站"}</button><button type="button" class="route-strip-button" data-action="rail-next" aria-label="向落車站方向翻閱" aria-disabled="true"><span>下一頁</span>${i("arrow-right")}</button></div>
  <p class="route-strip-caption">按所選方向排列。沿線車站唔等於班次停站。</p></section>`}function se(e){return e.querySelector(".route-strip-window")}function Z(e,t){const n=se(e);if(!n)return;const i=n.parentElement,s=i==null?void 0:i.querySelector('[data-action="rail-prev"]'),o=i==null?void 0:i.querySelector('[data-action="rail-next"]'),a=i==null?void 0:i.querySelector('[data-action="rail-focus"]'),p=n.scrollWidth-n.clientWidth;s==null||s.setAttribute("aria-disabled",String(n.scrollLeft<=2)),o==null||o.setAttribute("aria-disabled",String(n.scrollLeft>=p-2)),a==null||a.setAttribute("aria-disabled",String(p<=2)),t&&a&&(a.textContent=t.index<0?"返上車站":"返定位站")}function Et(e,t){const n=e.querySelectorAll(".route-strip-stop");n.forEach((i,s)=>{const o=he(s,t);i.dataset.progress!==o&&(i.dataset.progress=o),o==="here"?i.setAttribute("aria-current","location"):i.removeAttribute("aria-current");const a=i.querySelector(".route-strip-tag"),p=at(s,n.length,t);a&&a.textContent!==p&&(a.textContent=p)}),Z(e,t)}function Oe(e,t){const n=se(e);if(!n)return;const i=n.querySelectorAll(".route-strip-stop")[Math.max(0,t.index)];i&&n.scrollTo({left:n.scrollLeft+i.getBoundingClientRect().left-n.getBoundingClientRect().left-n.clientLeft,behavior:"instant"}),Z(e,t)}function Qe(e,t){const n=se(e);n&&(n.scrollBy({left:t*Math.max(1,n.clientWidth),behavior:"instant"}),Z(e))}const ke={jp:"日本",hk:"香港"},ie={jp:"日本時間",hk:"香港時間"},Rt={jp:"Asia/Tokyo",hk:"Asia/Hong_Kong"},ct={jp:9,hk:8},qe=6e4,Pt=45e3,lt={sound:!0,vibration:!0,voice:!1,screen:!1,gpsScreen:!0},W=(e="jp")=>({region:e,routeId:"",from:-1,to:-1,direction:1,mode:"duration",minutes:"",clock:"",lead:2}),dt=e=>e==="jp"||e==="hk";function ge(e){return e.normalize("NFKC").toLowerCase().replace(/[\s・·/／（）()'-]/g,"").replaceAll("綫","線")}const ut=e=>[e.name,e.zh||"",e.english||"",...e.aliases||[]];function Dt(e,t){const n=t.trim().split(/\s+/).map(ge).filter(Boolean),i=[e.name,e.operator,e.id,...e.aliases||[],...e.stops.flatMap(ut)].map(ge);return n.every(s=>i.some(o=>o.includes(s)))}function Ot(e,t){const n=ge(t);return ut(e).some(i=>ge(i).includes(n))}function Ht(e,t,n){const i=e.stops.length;return t<0||t>=i?[]:e.loop?Array.from({length:i-1},(s,o)=>(t+n*(o+1)+i)%i):e.stops.map((s,o)=>o).filter(s=>s!==t).sort((s,o)=>s-o)}function pt(e,t){return e.loop?t.direction:t.to>=t.from?1:-1}function $e(e,t){const n=e.stops.length;if(!Number.isInteger(t.from)||!Number.isInteger(t.to)||t.from<0||t.to<0||t.from===t.to||t.from>=n||t.to>=n)return[];const i=pt(e,t),s=[e.stops[t.from]];for(let o=t.from,a=1;a<n;a++)if(o=(o+n+i)%n,s.push(e.stops[o]),o===t.to)return s;return[]}function ht(e,t){return new Intl.DateTimeFormat("en-GB",{timeZone:Rt[t],hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).format(e)}function J(e,t,n){const i=a=>Math.floor((a+ct[n]*36e5)/864e5),s=i(e)-i(t);return`${s===1?"翌日 ":s>1?`+${s}日 `:""}${ht(e,n)}`}function zt(e,t,n){if(!/^\d{2}:\d{2}$/.test(e))return null;const[i,s]=e.split(":").map(Number);if(i>23||s>59)return null;const o=ct[n]*36e5,p=Math.floor((t+o)/864e5)*864e5-o+(i*60+s)*qe;return p<=t?p+864e5:p}function He(e,t){let n;if(e.mode==="duration"){const s=Number(e.minutes);if(!/^\d+$/.test(e.minutes)||!Number.isInteger(s)||s<1||s>720)return{error:"請輸入 1 至 720 分鐘。"};n=t+s*qe}else if(n=zt(e.clock,t,e.region),n===null)return{error:"請輸入預計到站時間。"};if(![0,1,2,3,5,10,15].includes(e.lead))return{error:"請選擇提前提醒時間。"};const i=n-e.lead*qe;return i<=t?{error:"提前時間要少過乘車時間，請調整後再試。"}:{arrival:n,alertAt:i}}function gt(e,t){return e.result?e.result:t<e.alertAt?"waiting":t-e.alertAt>Pt?"late":"due"}function Wt(e,t,n,i){const s=gt(e,t);if(s==="late")return"missed";if(!(s!=="due"||n))return i>0&&e.alertAt>=i&&t-e.alertAt>15e3?"missed":"shown"}function vt(e){const t=Math.max(0,Math.ceil(e/1e3)),n=String(t%60).padStart(2,"0"),i=Math.floor(t/60)%60,s=Math.floor(t/3600);return s>0?`${s}:${String(i).padStart(2,"0")}:${n}`:`${String(i).padStart(2,"0")}:${n}`}function mt(e){if(!e||typeof e!="object")return!1;const t=e;return dt(t.region)&&typeof t.routeId=="string"&&Number.isInteger(t.from)&&Number.isInteger(t.to)&&(t.direction===1||t.direction===-1)&&(t.mode==="duration"||t.mode==="clock")&&typeof t.minutes=="string"&&typeof t.clock=="string"&&[0,1,2,3,5,10,15].includes(t.lead)}function ft(e){if(!e||typeof e!="object")return!1;const t=e;return typeof t.id=="string"&&mt(t.draft)&&Number.isFinite(t.startedAt)&&Number.isFinite(t.arrival)&&Number.isFinite(t.alertAt)&&t.arrival>=t.alertAt&&t.alertAt>t.startedAt&&(t.result===void 0||t.result==="shown"||t.result==="missed")}const le=22e3,Ft=150,Kt=20;function Xe(e){return typeof e.lat=="number"&&typeof e.lng=="number"&&Number.isFinite(e.lat)&&Number.isFinite(e.lng)&&Math.abs(e.lat)<=90&&Math.abs(e.lng)<=180}function Vt(e,t){const n=Math.PI/180,i=Math.sin((t.lat-e.lat)*n/2)**2+Math.cos(e.lat*n)*Math.cos(t.lat*n)*Math.sin((t.lng-e.lng)*n/2)**2;return 12742e3*Math.asin(Math.sqrt(Math.max(0,Math.min(1,i))))}function F(e){return e?e.zh||(/^[\p{Script=Han}々・ー0-9]+$/u.test(e.name)?e.name:e.english||e.name):""}function Ut(e){if(!e)return"";const t=F(e);return[...new Set([e.name,e.english].filter(n=>!!(n&&n!==t)))].join(" · ")}function Gt(e,t){if(e===0&&!t.has("arrive"))return"arrive";if(e===1&&!t.has("one"))return"one";if(e===2&&!t.has("one")&&!t.has("two"))return"two"}class Jt{constructor(t,n){w(this,"reading",{signal:"waiting",index:-1,stationAt:0});w(this,"proposed");w(this,"lastFix",0);w(this,"sent",new Set);w(this,"stops");w(this,"route");this.stops=t,this.route=n}snapshot(){return{...this.reading,alert:void 0}}setSignal(t){return this.proposed=void 0,this.reading={...this.reading,signal:t,accuracy:void 0,alert:void 0},this.snapshot()}stale(t){return!this.lastFix||t-this.lastFix<=le||["waiting","paused","denied","unsupported","unavailable"].includes(this.reading.signal)?!1:(this.setSignal("unavailable"),!0)}accept(t,n){var N,b;if(!([t.lat,t.lng,t.accuracy,t.at].every(Number.isFinite)&&Math.abs(t.lat)<=90&&Math.abs(t.lng)<=180)||t.at<=this.lastFix||t.at<n-le||t.at>n+2e3)return this.snapshot();this.lastFix=t.at;const s=(U,Me=!0)=>(Me&&(this.proposed=void 0),this.reading={...this.reading,signal:U,accuracy:t.accuracy,alert:void 0},this.snapshot());if(t.accuracy<=0||t.accuracy>Ft)return s("weak");const o=this.route.map(U=>({stop:U,distance:Vt(U,t)})).sort((U,Me)=>U.distance-Me.distance),a=o[0],p=o[1];if(!a||a.distance>230)return s("between");const v=Math.max(t.accuracy,Kt);if(p&&p.distance-a.distance<2*v+28)return s("ambiguous");if(a.distance+v>250)return s("weak");const h=this.stops.indexOf(a.stop);if(h<0)return s("off-path");if(h<this.reading.index)return s("backwards");const S=t.accuracy<=35&&a.distance<=85&&(!p||p.distance-a.distance>=140),y=((N=this.proposed)==null?void 0:N.index)===h&&t.at-this.proposed.at>=1500&&t.at-this.proposed.at<=le;if(!S&&!y&&h!==this.reading.index)return(((b=this.proposed)==null?void 0:b.index)!==h||t.at-this.proposed.at>le)&&(this.proposed={index:h,at:t.at}),s("checking",!1);this.proposed=void 0;const B=Gt(this.stops.length-1-h,this.sent);return B&&this.sent.add(B),this.reading={signal:"confirmed",index:h,stationAt:t.at,accuracy:t.accuracy},{...this.reading,alert:B}}}function wt(e,t){if(!e||e.region!=="jp"||t.region!=="jp")return;const n=e.stops,i=$e(e,t);if(i.length>1&&i.every(Xe)&&n.every(Xe))return{stops:i,route:n}}class Yt{constructor(t,n,i,s,o){w(this,"tracker");w(this,"warning");w(this,"watch");w(this,"generation",0);w(this,"demoCursor",-1);w(this,"draft");w(this,"line");w(this,"demo");w(this,"update");this.draft=t,this.line=n,this.demo=s,this.update=o,this.tracker=new Jt(i.stops,i.route)}receive(t){t.alert&&(this.warning=t.alert),this.update(t)}clear(){this.generation++,this.watch!==void 0&&(navigator.geolocation.clearWatch(this.watch),this.watch=void 0)}pause(){this.demo||(this.clear(),["denied","unsupported"].includes(this.tracker.snapshot().signal)||this.receive(this.tracker.setSignal("paused")))}open(t=!1){if(this.demo||document.hidden||!t&&this.tracker.snapshot().signal==="denied")return;if(this.clear(),!window.isSecureContext||!navigator.geolocation){this.receive(this.tracker.setSignal("unsupported"));return}this.receive(this.tracker.setSignal("waiting"));const n=this.generation,i=Date.now(),s=()=>n===this.generation&&!document.hidden;try{this.watch=navigator.geolocation.watchPosition(({coords:o,timestamp:a})=>{!s()||a<i-1e3||this.receive(this.tracker.accept({lat:o.latitude,lng:o.longitude,accuracy:o.accuracy,at:a},Date.now()))},o=>{s()&&(o.code===1&&this.clear(),this.receive(this.tracker.setSignal(o.code===1?"denied":"unavailable")))},{enableHighAccuracy:!0,maximumAge:0,timeout:16e3})}catch{this.receive(this.tracker.setSignal("unsupported"))}}check(){!this.demo&&!document.hidden&&this.tracker.stale(Date.now())&&this.update()}get canSimulate(){return this.demo&&this.demoCursor<this.tracker.stops.length-1}simulate(){if(!this.canSimulate)return;const t=this.tracker.stops[++this.demoCursor],n=1e3+3e3*this.demoCursor,i=this.tracker.accept({...t,at:n,accuracy:15},n),s=i.signal==="checking"?this.tracker.accept({...t,at:n+1500,accuracy:15},n+1500):i;this.receive(s)}}const u=e=>String(e??"").replace(/[&<>"']/g,t=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[t]);function G(e,t=""){const n=F(e)||t,i=Ut(e);return`<span class="display-name">${u(n)}</span>${i?`<span class="station-native">${u(i)}</span>`:""}`}const Zt={waiting:{level:"warn",name:"正在搵定位",detail:"請允許使用位置，並保持本頁開啟。"},confirmed:{level:"good",name:"已配對附近車站",detail:"依手機位置判斷，唔代表列車已停站。"},weak:{level:"warn",name:"定位唔夠準",detail:"未能確認車站，唔會估下一站。"},between:{level:"warn",name:"未能確認附近車站",detail:"目前未配對到所選路線嘅車站，請等下一個可靠位置。"},ambiguous:{level:"warn",name:"附近有多個站，未能分辨",detail:"先保留上次確認結果，唔報新站。"},checking:{level:"warn",name:"再核對位置中",detail:"收到第二個吻合位置後先更新。"},"off-path":{level:"bad",name:"位置唔吻合所選路段",detail:"請核對路線、方向，或者有冇坐過站。"},backwards:{level:"bad",name:"位置似係往相反方向",detail:"唔會倒推站序，請核對列車方向。"},paused:{level:"warn",name:"定位已暫停",detail:"返回頁面後會重新取得位置。"},unavailable:{level:"warn",name:"暫時收唔到新位置",detail:"地底、隧道或鎖屏可能收唔到；可試近車窗並保持本頁開啟。"},denied:{level:"bad",name:"未允許使用位置",detail:"請喺瀏覽器網站設定允許「位置」，再撳重新定位。"},unsupported:{level:"bad",name:"目前頁面用唔到定位",detail:"請直接用手機瀏覽器開啟 GitHub Pages 原網址。"}};function Be(e){return e==="arrive"?"已接近落車站":e==="one"?"沿線下一站就係落車站":"沿線距離落車站仲有兩站"}function Qt(e,t,n,i,s){const o=e.at(-1),a=e[t.index],p=e[t.index+1],v=Zt[t.signal],h=t.signal==="confirmed"&&a,S=t.index===-1?"你揀嘅上車站":h?"沿線下一站":"上次確認站之後嘅沿線站";return`<div class="gps-destination"><div class="gps-station"><span class="overline">你要落車嘅站</span><h3>${G(o)}</h3></div></div><div class="gps-status" data-level="${i?"warn":v.level}"><strong>${i?"模擬位置・唔係真實定位":v.name}</strong><p>${i?"用按鈕試行站序，唔會要求位置權限或發出真實提醒。":v.detail}${!i&&t.accuracy!==void 0?`（手機估計誤差約 ${Math.round(t.accuracy)} 米）`:""}</p></div>
  ${n&&(n==="arrive"||t.signal==="confirmed")?`<div class="gps-alert"><strong>${i?"示範：":""}${n==="arrive"&&!h?"上次定位曾接近落車站":Be(n)}</strong><p>${n==="arrive"?"請對照車內顯示或月台站牌，再決定落車。":"只係路線站序，快車未必站站停。請準備對照站牌。"}</p></div>`:""}
  <div class="gps-guide"><div><span>${h?"定位配對到嘅附近站":"上次確認站"}</span><strong>${G(a,"未確認到車站")}</strong></div><div><span>${S}</span><strong>${G(p,t.index>=0?"所選路段已無下一站":"未確認")}</strong></div></div>
  ${s?'<p class="gps-setup-note">提示聲未就緒，可撳「試聽提示」啟用。</p>':""}`}const Xt=`<!-- @license lucide-static v0.577.0 - ISC -->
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
`,en=`<!-- @license lucide-static v0.577.0 - ISC -->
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
`,tn=`<!-- @license lucide-static v0.577.0 - ISC -->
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
`,nn=`<!-- @license lucide-static v0.577.0 - ISC -->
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
`,on=`<!-- @license lucide-static v0.577.0 - ISC -->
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
`,sn=`<!-- @license lucide-static v0.577.0 - ISC -->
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
`,rn=`<!-- @license lucide-static v0.577.0 - ISC -->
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
`,an=`<!-- @license lucide-static v0.577.0 - ISC -->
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
`,cn=`<!-- @license lucide-static v0.577.0 - ISC -->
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
`,ln=`<!-- @license lucide-static v0.577.0 - ISC -->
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
`,dn=`<!-- @license lucide-static v0.577.0 - ISC -->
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
`,un=`<!-- @license lucide-static v0.577.0 - ISC -->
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
`,pn=`<!-- @license lucide-static v0.577.0 - ISC -->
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
`,hn=`<!-- @license lucide-static v0.577.0 - ISC -->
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
`,gn=`<!-- @license lucide-static v0.577.0 - ISC -->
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
`,vn=`<!-- @license lucide-static v0.577.0 - ISC -->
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
`,mn=`<!-- @license lucide-static v0.577.0 - ISC -->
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
`,fn=`<!-- @license lucide-static v0.577.0 - ISC -->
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
`,wn=`<!-- @license lucide-static v0.577.0 - ISC -->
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
`,bn=`<!-- @license lucide-static v0.577.0 - ISC -->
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
`,kn=`<!-- @license lucide-static v0.577.0 - ISC -->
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
`,$n=`<!-- @license lucide-static v0.577.0 - ISC -->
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
`,yn=`<!-- @license lucide-static v0.577.0 - ISC -->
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
`,_n=`<!-- @license lucide-static v0.577.0 - ISC -->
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
`,xn=`<!-- @license lucide-static v0.577.0 - ISC -->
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
`,Sn=`<!-- @license lucide-static v0.577.0 - ISC -->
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
`,Cn=`<!-- @license lucide-static v0.577.0 - ISC -->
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
`,Mn=`<!-- @license lucide-static v0.577.0 - ISC -->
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
`,jn=`<!-- @license lucide-static v0.577.0 - ISC -->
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
`,In=`<!-- @license lucide-static v0.577.0 - ISC -->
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
`,An=`<!-- @license lucide-static v0.577.0 - ISC -->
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
`,Tn=Object.assign({"/node_modules/lucide-static/icons/alarm-clock.svg":Xt,"/node_modules/lucide-static/icons/arrow-down-up.svg":en,"/node_modules/lucide-static/icons/arrow-down.svg":tn,"/node_modules/lucide-static/icons/arrow-left.svg":nn,"/node_modules/lucide-static/icons/arrow-right.svg":on,"/node_modules/lucide-static/icons/arrow-up-right.svg":sn,"/node_modules/lucide-static/icons/bell-ring.svg":rn,"/node_modules/lucide-static/icons/bell.svg":an,"/node_modules/lucide-static/icons/check-circle-2.svg":cn,"/node_modules/lucide-static/icons/check.svg":ln,"/node_modules/lucide-static/icons/chevron-down.svg":dn,"/node_modules/lucide-static/icons/chevron-right.svg":un,"/node_modules/lucide-static/icons/circle-help.svg":pn,"/node_modules/lucide-static/icons/clock-3.svg":hn,"/node_modules/lucide-static/icons/clock-4.svg":gn,"/node_modules/lucide-static/icons/compass.svg":vn,"/node_modules/lucide-static/icons/history.svg":mn,"/node_modules/lucide-static/icons/info.svg":fn,"/node_modules/lucide-static/icons/locate-fixed.svg":wn,"/node_modules/lucide-static/icons/map-pin.svg":bn,"/node_modules/lucide-static/icons/map.svg":kn,"/node_modules/lucide-static/icons/minus.svg":$n,"/node_modules/lucide-static/icons/plus.svg":yn,"/node_modules/lucide-static/icons/search.svg":_n,"/node_modules/lucide-static/icons/settings-2.svg":xn,"/node_modules/lucide-static/icons/smartphone.svg":Sn,"/node_modules/lucide-static/icons/timer.svg":Cn,"/node_modules/lucide-static/icons/train-front.svg":Mn,"/node_modules/lucide-static/icons/volume-2.svg":jn,"/node_modules/lucide-static/icons/x.svg":In,"/node_modules/lucide-static/icons/zap.svg":An});function g(e,t=""){return(Tn[`/node_modules/lucide-static/icons/${e}.svg`]||"").replace(/<!--[\s\S]*?-->/g,"").replace(/<svg\b/,`<svg aria-hidden="true" focusable="false" class="icon ${t}"`)}const Q="railmate:v1:active",ye="railmate:v1:recent",ze="railmate:v1:prefs";let We=!0;try{localStorage.setItem("railmate:probe","1"),localStorage.removeItem("railmate:probe")}catch{We=!1}const Ln=()=>We;function X(e,t){try{const n=localStorage.getItem(e);return n?JSON.parse(n):t}catch{return t}}function L(e,t){try{t===null?localStorage.removeItem(e):localStorage.setItem(e,JSON.stringify(t))}catch{We=!1}}function Fe(){const e=X(Q,null);return ft(e)?e:null}function bt(){const e=X(ye,[]);return Array.isArray(e)?e.filter(ft).slice(0,6):[]}function kt(){const e=X(ze,null);return Object.fromEntries(Object.entries(lt).map(([t,n])=>[t,typeof(e==null?void 0:e[t])=="boolean"?e[t]:n]))}function Ke(){return window.self!==window.top}function re(){return!window.isSecureContext||!("Notification"in window)?"no":Ke()&&Notification.permission!=="granted"?"embedded":Notification.permission}const $t={no:"此瀏覽器不支援",embedded:"請在新分頁開啟",default:"尚未授權",denied:"已封鎖",granted:"已允許"},qn="serviceWorker"in navigator&&window.isSecureContext&&!Ke()?navigator.serviceWorker.register("./rail-alert-sw.js",{scope:"./"}).then(e=>e.active?e:navigator.serviceWorker.ready).catch(()=>{}):Promise.resolve(void 0);async function Ve(e,t,n){if(re()!=="granted")return!1;try{const i={body:t,tag:n,icon:"./railmate-192.png"},s=await Promise.race([qn,new Promise(o=>setTimeout(o,1200))]);return s!=null&&s.active?await s.showNotification(e,i):new Notification(e,i),!0}catch{return!1}}let T;function ve(){return(T==null?void 0:T.state)==="running"}async function _e(){try{const e=window.AudioContext||window.webkitAudioContext;return e?(T||(T=new e),T.state!=="running"&&await T.resume(),T.state==="running"):!1}catch{return!1}}function Ue(){if(!T||T.state!=="running")return!1;const e=T;return[659.25,783.99,987.77].forEach((t,n)=>{const i=e.currentTime+n*.14,s=e.createOscillator(),o=e.createGain();s.type="sine",s.frequency.value=t,o.gain.setValueAtTime(.001,i),o.gain.exponentialRampToValueAtTime(.22,i+.025),o.gain.exponentialRampToValueAtTime(.001,i+.35),s.connect(o).connect(e.destination),s.start(i),s.stop(i+.37)}),!0}function Ge(){return typeof navigator.vibrate=="function"?navigator.vibrate([170,90,220]):!1}function Je(e){if(!("speechSynthesis"in window)||!("SpeechSynthesisUtterance"in window))return!1;const t=window.speechSynthesis.getVoices().find(i=>/^(zh[-_]HK|yue)/i.test(i.lang));if(!t)return!1;const n=new SpeechSynthesisUtterance(e);return n.voice=t,n.lang=t.lang,window.speechSynthesis.cancel(),window.speechSynthesis.speak(n),!0}let C,je=!1,et=!1;async function Bn(e,t){if(et=e,!e){C&&!C.released&&await C.release().catch(()=>{});return}if(!(!("wakeLock"in navigator)||document.hidden||je||C&&!C.released)){je=!0;try{C=await navigator.wakeLock.request("screen"),!et&&!C.released&&await C.release().catch(()=>{}),C.addEventListener("release",t,{once:!0})}catch{}finally{je=!1,t()}}}function yt(){return!!(C&&!C.released)}const Ne="https://cw91020251212.github.io/japan-train-reminder-rewrite/",k=document.querySelector("#app"),Nn=[0,1,2,3,5,10,15],_t={jp:["x9042","p1188","x9022","x9008"],hk:["hk-TWL","hk-ISL","hk-TML","hk-KTL","TWL","ISL","TML","KTL"]},En={x9042:"JR 東日本",p1188:"JR 東海",x9022:"東京地下鐵",x9008:"大阪 Metro"},Rn={x9022:"銀座線",x9008:"御堂筋線"},xt={x9042:"#78a730",p1188:"#4c76a0",x9022:"#c7802a",x9008:"#ae4147"};let Ye=[],P="loading";const xe="railmate:v2:jp-recents",me="railmate:v2:type",K=e=>`${e.routeId}:${e.from}:${e.to}:${e.direction}`,St=()=>{const e=Fe();return(e==null?void 0:e.draft.region)==="hk"?e:null};function Ct(){const e=X(xe,[]);return Array.isArray(e)?e.filter(mt).filter(t=>t.region==="jp").slice(0,6):[]}let l=St(),q=bt(),z=Ct(),m=kt();var rt;const I=(rt=Fe())==null?void 0:rt.draft;let r=l?{...l.draft}:(I==null?void 0:I.region)==="jp"?{...W(),routeId:I.routeId,from:I.from,to:I.to,direction:I.direction}:W(),c=null,fe="",Mt=null,ue=-1,Ee="waiting",H=(I==null?void 0:I.region)==="jp",pe,E=X(me,"large")==="xl"?"xl":"large";document.documentElement.dataset.typeScale=E;let x=null,j="plan",tt=0,jt="",Re="",Ie=!1,we=null,te=null,ne="",D=35,M=re(),Pe=document.hidden?Date.now():0;const be=(e,t)=>e===t?" active":"",R=(e,t)=>F(e==null?void 0:e.stops[t]),ee=e=>Ye.find(t=>t.id===e),_=e=>Rn[e.id]||e.name,ae=e=>En[e.id]||e.operator,Se=()=>ee(r.routeId),oe=()=>(c!==null||l!==null)&&x===null,ce=e=>{const t=ee(e.routeId);return{from:R(t,e.from),to:R(t,e.to),r:t}};function d(e,t,n="",i="",s=""){return`<button type="button" class="${i}" data-action="${t}" ${s}>${n?g(n):""}${e}</button>`}function nt(e,t,n){return d(e,t,n,"nav-item"+be(j,t),j===t?'aria-current="page"':"")}function Pn(){return'<span class="brand-icon"><img src="./railmate.svg" width="40" height="40" alt=""></span><span class="brand-copy"><strong>到站提醒</strong><small>RAILMATE</small></span>'}function Dn(){return'<svg class="rail-graphic" viewBox="0 0 390 224" fill="none" aria-hidden="true"><path d="M8 210H190c70 0 70-90 130-90h100M126 228h130c87 0 87-158 180-158M34 190h102c56 0 61-120 141-120h126M211 245c70-14 77-47 104-60 29-14 50-17 111-17" stroke="currentColor" stroke-width="1.15"/><g fill="#f2ead8" stroke="currentColor" stroke-width="1.3"><circle cx="138" cy="190" r="5"/><circle cx="190" cy="210" r="5"/><circle cx="320" cy="120" r="5"/><circle cx="277" cy="70" r="5"/><circle cx="365" cy="70" r="5"/><circle cx="370" cy="172" r="5"/></g></svg>'}function On(){return`<section class="hero" aria-labelledby="hero-title"><div class="hero-art" aria-hidden="true"></div>${Dn()}<div class="hero-copy"><span class="hero-note"><span></span> 日本・香港鐵路</span><h1 id="hero-title">落車前，提你一聲。</h1><p>${r.region==="jp"?"用手機定位查看附近車站，接近落車站時會收到提示。":"用你設定嘅時間，喺香港搭車時提醒你。"}</p></div><div class="hero-caption" aria-hidden="true"><span>01</span><span>RAILMATE JOURNEY GUIDE</span></div></section>`}function Hn(){return`<div class="region-switch" role="group" aria-label="鐵路地區">${["jp","hk"].map(e=>`<button type="button" data-action="region" data-value="${e}" aria-pressed="${r.region===e}" class="region${be(r.region,e)}"><span aria-hidden="true" class="flag ${e}">${e==="hk"?"✿":""}</span><span>${ke[e]}</span></button>`).join("")}</div>`}function zn(e,t=!1){const n=F(e.stops[0]),i=F(e.stops.at(-1));return`<span class="line-bullet" style="--line-color:${/^#[\da-f]{6}$/i.test(e.color||"")?e.color:xt[e.id]||"#638078"}">${g("train-front")}</span><span class="line-copy"><strong>${u(_(e))}</strong><small>${u(ae(e))}${e.tag?` · ${u(e.tag)}`:""}${t?"":` · ${e.loop?`${e.stops.length} 站環線`:`${u(n)} — ${u(i)}`}`}</small></span>`}function de(e,t,n=""){return`<div class="step-head"><span class="step-number">${e}</span><div><h3>${t}</h3>${n?`<p>${n}</p>`:""}</div></div>`}function Ae(e,t,n,i,s=!1,o){return`<button type="button" class="chooser${n?" is-set":""}" data-action="pick-${e}" ${s?"disabled":""} aria-label="${u(t)}${n?`：${u(n)}`:""}">${g(i)}<span>${o?G(o):u(n||t)}</span>${g(e==="route"?"search":"chevron-down","end-icon")}</button>`}function Wn(){const e=Se(),{from:t,to:n}=ce(r),i=_t[r.region].map(ee).filter(b=>!!b).slice(0,4),s=e&&r.from>=0?e.loop?"":r.to>=0?`往 ${R(e,pt(e,r)===1?e.stops.length-1:0)} 方向`:"":"",o=e&&e.loop&&r.from>=0?(r.from+e.stops.length+1)%e.stops.length:-1,a=e&&e.loop&&r.from>=0?(r.from+e.stops.length-1)%e.stops.length:-1,p=(e==null?void 0:e.id)==="x9042"?"外環 ":"",v=(e==null?void 0:e.id)==="x9042"?"內環 ":"",h=e?$e(e,r):[],S=!!(e&&h.length>1),y=!!(r.region==="jp"&&(e!=null&&e.loop)&&!H),B=r.region==="jp",N=!!wt(e,r)&&!y;return`<section class="card plan-card" id="plan"><div class="section-header"><div class="section-id"><span class="section-icon">${g("route")}</span><div><h2>${x?"修改提醒":"設定行程"}</h2><p>${B?"揀路線、上車站同落車站。":"先揀路線同車站，再設定提醒時間。"}</p></div></div>${Hn()}</div>
  ${x?`<div class="inline-note edit-note">${g("info")}<span>確認新設定之前，香港倒數繼續運行。</span>${d("返回倒數","discard","","text-button")}</div>`:""}
  <div class="form-step">${de("01","揀路線")}${Ae("route","搜尋路線或站名",e?`${_(e)} · ${ae(e)}`:"","search",P!=="ready")}
    ${P==="failed"?`<div class="field-message">未能載入站序。${d("再試一次","reload-data","","text-button")}</div>`:P==="loading"?'<p class="field-message">載入鐵路資料中…</p>':e?`<p class="field-hint">${g("info")} ${u(e.loop?`${e.stops.length} 站環線`:`${R(e,0)} ↔ ${R(e,e.stops.length-1)}`)} · 站序不代表實際班次停站</p>`:`<div class="route-popular"><span class="tiny-label">常用路線</span><div class="chips">${i.map(b=>`<button type="button" class="chip" data-action="select-route" data-value="${u(b.id)}"><span class="chip-dot" style="--dot:${/^#[\da-f]{6}$/i.test(b.color||"")?b.color:xt[b.id]||"#648379"}"></span>${u(_(b))}</button>`).join("")}</div></div>`}</div>
  <div class="form-step">${de("02","揀上車站同落車站")}
    <div class="station-fields"><label>上車站${Ae("from","揀上車站",t,"map-pin",!e,e==null?void 0:e.stops[r.from])}</label><button type="button" aria-label="對調上車站與落車站" title="對調車站" class="swap icon-button" data-action="swap" ${S?"":"disabled"}>${g("arrow-down-up")}</button><label>落車站${Ae("to","揀落車站",n,"map-pin",!e||!t,e==null?void 0:e.stops[r.to])}</label></div>
    ${e!=null&&e.loop&&o!==-1?`<div class="loop"><span class="tiny-label">環線方向：跟車上顯示揀啱方向</span><div class="segmented">${d(`${p}下一站：${u(R(e,o))}`,"direction","","seg"+(!y&&r.direction===1?" active":""),`aria-pressed="${!y&&r.direction===1}" data-value="1"`)}${d(`${v}下一站：${u(R(e,a))}`,"direction","","seg"+(!y&&r.direction===-1?" active":""),`aria-pressed="${!y&&r.direction===-1}" data-value="-1"`)}</div></div>`:""}
    ${S&&!y?`<div class="trip-strip"><span class="dot-hollow"></span><b>${u(t)}</b><span class="trip-dash"></span><span>${h.length-1} 段站距</span><span class="trip-dash"></span><span class="dot-solid"></span><b>${u(n)}</b>${s?`<small>${u(s)}</small>`:""}</div>`:""}
  </div>
  ${B?`<div class="form-step gps-setup-note">${de("03","開始手機定位","手機會用可用嘅 GPS、Wi-Fi 或流動網絡定位。乘車時請保持頁面開啟。")}
    ${S&&y?'<p class="field-message">請先揀環線方向。</p>':""}
    ${S&&!y&&!N?'<p class="field-message">此路段欠缺可用站點座標，請選其他路段。</p>':""}
    <div class="gps-setup-actions">${d("開始定位","start-gps","map-pin","button primary",N?"":"disabled")}${d("試玩山手線示範","demo","train-front","button secondary",P==="ready"&&!(l&&!l.result)?"":"disabled")}</div></div>`:`<div class="form-step time-step">${de("03","設定提醒時間")}
    <div class="time-controls"><div><div class="segmented mode" role="group" aria-label="到站時間輸入方式">${d("乘車需時","duration","","seg"+be(r.mode,"duration"),`aria-pressed="${r.mode==="duration"}"`)}${d("預計到站","clock","","seg"+be(r.mode,"clock"),`aria-pressed="${r.mode==="clock"}"`)}</div>
    ${r.mode==="duration"?`<label class="time-input"><input id="minutes" inputmode="numeric" type="number" min="1" max="720" placeholder="例如 25" value="${u(r.minutes)}" aria-label="乘車時間，分鐘"><span>分鐘</span></label>`:`<label class="time-input"><input id="clock" type="time" value="${u(r.clock)}" aria-label="預計到站時間"><span>${ie[r.region]}</span></label>`}</div>
    <div><label class="tiny-label" for="lead">提前幾耐提醒</label><select id="lead" class="full-select">${Nn.map(b=>`<option value="${b}" ${b===r.lead?"selected":""}>${b===0?"預計到站時間提醒":`提前 ${b} 分鐘`}</option>`).join("")}</select></div></div>
    <p class="field-hint">${g("info")} 自行按車票或官方班次輸入；本站不提供即時到站時間。</p>
    <div class="time-preview" id="time-preview"></div>
  </div><div class="form-actions"><p>${g("smartphone")} 操作期間建議保持頁面開啟。</p>${d("確認提醒","review","bell","button primary",S?"":"disabled")}</div>`}</section>`}function Fn(){const e=l,{from:t,to:n,r:i}=ce(e.draft),s=gt(e,Date.now()),o=s==="shown"||s==="missed";return`<section class="card monitor-card" id="plan"><div class="section-header"><div class="section-id"><span class="section-icon">${g("timer")}</span><div><h2>乘車倒數</h2><p>${u(i?`${_(i)} · ${ae(i)}`:ke[e.draft.region])}</p></div></div><span class="status-tag ${o?"finished":"running"}"><span></span>${s==="missed"?"提醒時間已過":s==="shown"?"頁內已提示":"倒數中"}</span></div>
    <div class="countdown-block ${s==="shown"?"alerted":""}"><span class="overline">目的地 ／ DESTINATION</span><h3>${u(n||"已設定的落車站")}</h3><p>${s==="missed"?"頁面可能在背景或已關閉，未能確認提示有送出。":s==="shown"?"到咗預設提醒時間，請留意車上廣播及站牌。":"距離預設提醒仲有"}</p><strong class="digits" id="countdown" aria-live="off">${o?"00:00":vt(e.alertAt-Date.now())}</strong><div class="progress" aria-hidden="true"><span id="time-progress"></span></div><div class="monitor-meta"><span>${g("bell")} <strong>${J(e.alertAt,e.startedAt,e.draft.region)}</strong> 提醒</span><span>${g("map-pin")} <strong>${J(e.arrival,e.startedAt,e.draft.region)}</strong> 預計到站</span></div><span class="count-note">${ie[e.draft.region]} · ${t?u(`${t} → ${n} · `):""}並非即時定位</span></div>
    <div class="inline-note" id="sound-warning" ${o||!m.sound||ve()?"hidden":""}>${g("volume-2")}<span>重開或重新整理網頁後，可能需要再啟用提示聲。</span>${d("試聽並啟用","test","","text-button")}</div>
    <div class="monitor-bar">${d("修改提醒","edit","settings-2","button secondary")}${d(o?"完成行程":"取消提醒",o?"finish":"confirm-cancel",o?"check":"x",o?"button primary":"button outline-danger")}</div></section>`}function It(e){return Qt(e.tracker.stops,e.tracker.snapshot(),e.warning,e.demo,!e.demo&&m.sound&&!ve())}function Kn(){const e=c;fe=It(e);const t=e.tracker.snapshot();return Mt=e,ue=t.index,Ee=t.signal,`<section class="card monitor-card gps-monitor" id="plan"><div class="section-header"><div class="section-id"><span class="section-icon">${g("map-pin")}</span><div><h2>${e.demo?"山手線示範":"日本乘車定位"}</h2><p>${u(_(e.line))} · ${u(ae(e.line))}</p></div></div></div>
    <div id="gps-live" role="status" aria-live="polite" class="sr-only"></div>
    <div id="gps-route">${Nt(e.tracker.stops,t,G,g)}</div>
    ${e.demo?d("模擬下一站","demo-next","arrow-right","button primary full",e.canSimulate?"":"disabled"):""}
    <div id="gps-body">${fe}</div>
    <div class="monitor-bar gps-actions">${e.demo?"":d("重新定位","restart-gps","map-pin","button secondary")}${e.demo?"":d("試聽提示","test","volume-2","button secondary")}${d(e.demo?"離開示範":"結束定位","stop-gps","x","button outline-danger")}</div>
    ${e.demo?"":'<p class="gps-setup-note">請保持頁面開啟。鎖屏、切換分頁或隧道內未必有定位或提醒。</p>'}</section>`}function De(e,t){var B;if(c!==e)return;const n=document.querySelector("#gps-body");if(n){const N=It(e);N!==fe&&(n.innerHTML=N,fe=N)}const i=document.querySelector('[data-action="demo-next"]');i&&(i.disabled=!e.canSimulate);const s=t??e.tracker.snapshot(),o=document.querySelector("#gps-route");o&&(ue!==s.index||Ee!==s.signal)&&(Et(o,s),ue!==s.index&&Oe(o,s),ue=s.index,Ee=s.signal);const a=document.querySelector("#gps-live"),p=F(e.tracker.stops[s.index]),v=s.signal==="confirmed"&&e.warning?Be(e.warning):"",h=s.signal==="confirmed"?`${v?v+"。":""}附近車站：${p}`:((B=document.querySelector(".gps-status strong"))==null?void 0:B.textContent)||"";if(a&&a.textContent!==h&&(a.textContent=h),(s.signal==="denied"||s.signal==="unsupported")&&$(),!(t!=null&&t.alert)||e.demo||document.hidden)return;const S=F(e.tracker.stops.at(-1)),y=`${Be(t.alert)}：${S}`;m.sound&&Ue(),m.vibration&&Ge(),m.voice&&Je(`${y}。請對照車內顯示或站牌。`),Ve(y,"按手機位置配對站序，唔代表列車已停站。",`railmate-location-${K(e.draft)}`)}function Te(e){var o,a;const t=e?{...W(),routeId:"x9042",from:0,to:4}:r,n=ee(t.routeId),i=wt(n,t);if(!n||!i||!e&&n.loop&&!H)return;let s;s=new Yt({...t},n,i,e,p=>De(s,p)),c==null||c.clear(),c=s,e||(x=null,(l||((o=Fe())==null?void 0:o.draft.region)==="jp")&&(l=null,L(Q,null)),m.sound&&_e().then(()=>De(s)),z=[{...W(),routeId:t.routeId,from:t.from,to:t.to,direction:t.direction},...z.filter(p=>K(p)!==K(t))].slice(0,6),L(xe,z)),j="plan",f(e?'[data-action="demo-next"]':'[data-action="stop-gps"]'),e?s.simulate():document.hidden?s.pause():s.open(!0),$(),(a=document.querySelector(".monitor-card"))==null||a.scrollIntoView({block:"start",behavior:"instant"})}function Vn(){const e=c==null?void 0:c.demo;c==null||c.clear(),c=null,j="plan",f(e?'[data-action="demo"]':'[data-action="start-gps"]'),$(),e||V("已結束本次定位。")}function ot(e){var t;c==null||c.clear(),c=null,r=e.region==="jp"?{...W(),routeId:e.routeId,from:e.from,to:e.to,direction:e.direction}:{...e,clock:e.mode==="clock"?"":e.clock},H=e.region==="jp",x=(l==null?void 0:l.id)??null,j="plan",f(),$(),(t=document.querySelector(".plan-card"))==null||t.scrollIntoView({block:"nearest"})}function At(e=!1){const t=[...z,...q.filter(o=>o.draft.region==="jp").map(o=>o.draft)],n=new Map;for(const o of t)n.has(K(o))||n.set(K(o),o);const s=[...[...n].map(([o,a])=>({id:o,draft:a})),...q.filter(o=>o.draft.region==="hk")].filter(o=>{const a=ee(o.draft.routeId);return!!(a&&a.region===o.draft.region&&$e(a,o.draft).length>1)});return`<section class="card ${e?"recent-full":"rail-card"}"><div class="side-head"><span class="side-icon history">${g("history")}</span><div><h2>最近行程</h2>${e?"<p>重新使用之前揀過嘅路線同車站。</p>":""}</div>${!e&&s.length?d("全部","recent","chevron-right","text-button side-link"):""}</div>
    ${s.length?`<div class="recent-items">${s.slice(0,e?6:2).map(o=>{const{from:a,to:p,r:v}=ce(o.draft);return`<button type="button" class="recent-row" data-action="reuse" data-value="${u(o.id)}" data-region="${o.draft.region}"><span><b>${u(a)} → ${u(p)}</b><small>${u(v&&_(v))} · ${o.draft.region==="jp"?"日本定位":o.draft.lead?`提前 ${o.draft.lead} 分鐘`:"預計到站提醒"}</small></span>${g("chevron-right")}</button>`}).join("")}</div>`:`<div class="recent-empty"><div class="empty-icon">${g("train-front")}</div><strong>${P==="loading"&&q.length?"載入最近行程…":"未有行程紀錄"}</strong><p>完成第一次設定後，就可以喺呢度直接重用。</p>${e?d("設定行程","plan","arrow-right","button secondary"):""}</div>`}
    ${e&&s.length?`<div class="recent-actions">${d("返回設定","plan","arrow-left","button secondary")}${d("清除最近行程","clear-recent","","button outline-danger")}</div>`:""}</section>`}function Un(){return`<aside class="side" aria-label="提醒狀態與最近行程"><section class="card rail-card status-card"><div class="side-head"><span class="side-icon">${g("bell-ring")}</span><div><h2>提醒狀態</h2><p>上車前試一試</p></div></div><div class="status-rows"><div><span>${g("bell")} 系統通知</span><button type="button" class="pill ${M==="granted"?"ok":""}" data-action="settings">${$t[M]}</button></div><div><span>${g("volume-2")} 頁內提示聲</span><span class="status-value" id="sound-state"></span></div></div>${d("試聽提示","test","volume-2","button secondary full")}<div class="inline-note">${g("info")}<span>切換分頁、關閉頁面或鎖屏後，提醒可能延遲或無法送出。</span></div></section>
 ${At()}<section class="legacy-box"><span class="legacy-icon">${g("map")}</span><div><h3>想用進階功能？</h3><p>地圖揀站、車票相片等進階工具仍可喺舊版使用。</p><div><a href="${Ne}" target="_blank" rel="noopener">日本舊版 ${g("arrow-up-right")}</a><a href="${Ne}hk/" target="_blank" rel="noopener">香港舊版 ${g("arrow-up-right")}</a></div></div></section></aside>`}function Tt(){k.innerHTML=`<header class="topbar"><div class="wrap top-inner"><button type="button" class="brand" data-action="plan" aria-label="到站提醒首頁">${Pn()}</button><nav aria-label="主導覽">${nt("行程設定","plan","compass")}${nt("最近行程","recent","history")}</nav><div class="header-actions">${d(E==="xl"?"還原大字":"放大字體","type","","type-button",`aria-pressed="${E==="xl"}"`)}${d("<span>提醒設定</span>","settings","settings-2","settings-button",'aria-label="提醒設定"')}</div></div></header>
  <main id="main" class="wrap"><div class="rail-meta"><span><span class="meta-dot"></span> ${j==="plan"&&oe()?"乘車模式":"鐵路出行工具"}</span>${!c&&r.region==="hk"?'<span class="region-clock" id="region-clock"></span>':""}</div>${j==="plan"?oe()?"":On():'<div class="page-title"><span class="overline">JOURNEY HISTORY</span><h1>最近行程</h1><p>唔使由頭揀站，搵返上次嘅設定。</p></div>'}
  <div class="workspace"><div id="primary">${j==="recent"?At(!0):c?Kn():oe()?Fn():Wn()}</div>${Un()}</div></main>
  <footer class="wrap foot"><div><strong>到站提醒 <span>RAILMATE</span></strong><p>非鐵路營運商官方服務 · 不提供即時班次</p></div><div><button type="button" class="text-button" data-action="help">使用說明與資料來源 ${g("arrow-up-right")}</button><span class="foot-sep"></span><a href="${Ne}" target="_blank" rel="noopener">原有網站 ${g("arrow-up-right")}</a></div></footer>
  <div id="toast" class="toast" role="status" aria-live="polite" hidden></div><dialog id="modal" class="modal" aria-labelledby="modal-title"></dialog>`;const e=document.querySelector("#gps-route");e&&c&&Oe(e,c.tracker.snapshot()),Y()}function Y(){c&&c.check();const e=Date.now(),t=oe()&&l?l.draft.region:r.region,n=document.querySelector("#region-clock");n&&(n.textContent=`${ie[t]} ${ht(e,t)} · UTC+${t==="jp"?9:8}`);const i=document.querySelector("#sound-state");i&&(i.textContent=m.sound?ve()?"已就緒":"待啟用":"已關閉");const s=document.querySelector("#sound-warning");s&&(s.hidden=!l||!!l.result||!m.sound||ve());const o=document.querySelector("#time-preview");if(o){const a=(r.mode==="clock"?r.clock:r.minutes)!=="",p=He(r,e),v=a?"error"in p?`<p class="field-message">${u(p.error)}</p>`:`<div class="mini-time">${g("clock-3")} <span><b>${J(p.alertAt,e,r.region)}</b> 提醒 <i></i> <b>${J(p.arrival,e,r.region)}</b> 預計到站 <small>（${ie[r.region]}）</small></span></div>`:"";o.innerHTML!==v&&(o.innerHTML=v)}if(l){const a=document.querySelector("#countdown");a&&(a.textContent=vt(l.alertAt-e));const p=document.querySelector("#time-progress");p&&(p.style.width=`${Math.min(100,Math.max(0,100*(e-l.startedAt)/(l.alertAt-l.startedAt)))}%`)}}function f(e=null){var a;const t=document.activeElement,n=Mt===c?se(k):null,i=n==null?void 0:n.scrollLeft,s=e||(t!=null&&t.dataset.action?`[data-action="${CSS.escape(t.dataset.action)}"]${t.dataset.value?`[data-value="${CSS.escape(t.dataset.value)}"]`:""}`:t!=null&&t.id?`#${CSS.escape(t.id)}`:"");Tt();const o=se(k);i!==void 0&&o&&(o.scrollTo({left:i,behavior:"instant"}),Z(k)),s?(a=document.querySelector(s))==null||a.focus({preventScroll:!0}):n&&n===t&&(o==null||o.focus({preventScroll:!0}))}function V(e){const t=document.querySelector("#toast");t.textContent=e,t.hidden=!1,clearTimeout(tt),tt=window.setTimeout(()=>{t.hidden=!0},4700)}function O(e,t,n,i=""){const s=document.querySelector("#modal");if(!s.open){const o=document.activeElement;Re=o!=null&&o.dataset.action?`[data-action="${CSS.escape(o.dataset.action)}"]`:""}return s.className=`modal ${i}`,s.innerHTML=`<div class="modal-head"><div><span class="overline">${t}</span><h2 id="modal-title">${e}</h2></div>${d("","close","x","icon-button",'aria-label="關閉視窗"')}</div>${n}`,s.open||s.showModal(),s}function A(){var t;const e=document.querySelector("#modal");e==null||e.close(),te=null,we=null,pe=void 0,Re&&((t=document.querySelector(Re))==null||t.focus({preventScroll:!0}))}function Ze(){const e=document.querySelector("#picker-results");if(!(!e||!te))if(te==="route"){const n=Ye.filter(o=>o.region===r.region).filter(o=>!ne||Dt({...o,aliases:[...o.aliases||[],_(o),ae(o)]},ne)),i=_t[r.region],s=o=>{const a=i.indexOf(o.id);return a===-1?99:a};n.sort((o,a)=>s(o)-s(a)||_(o).localeCompare(_(a),r.region==="jp"?"ja":"zh-HK")||o.id.localeCompare(a.id)),e.innerHTML=n.length?`<p class="results-count">${n.length} 個路段 · 同名路線可能有不同起訖</p>${n.slice(0,D).map(o=>`<button type="button" class="result-row" data-action="select-route" data-value="${u(o.id)}">${zn(o)}${g(o.id===r.routeId?"check":"chevron-right","end-icon")}</button>`).join("")}${n.length>D?d("查看更多路段","more","chevron-down","button secondary full"):""}`:'<p class="no-results">搵唔到符合嘅路線。試下用站名、營運商或較短嘅關鍵字。</p>'}else{const t=Se();if(!t)return;const n=te,s=(n==="from"?t.stops.map((o,a)=>a):Ht(t,r.from,r.direction)).filter(o=>Ot(t.stops[o],ne));e.innerHTML=s.length?`<p class="results-count">${u(_(t))} · ${s.length} 個候選站</p>${s.slice(0,D).map(o=>`<button type="button" class="result-row" data-action="select-${n}" data-value="${o}"><span class="number-dot">${String(o+1).padStart(2,"0")}</span><span class="line-copy"><strong>${G(t.stops[o])}</strong><small>${n==="to"&&!t.loop?`往 ${u(R(t,o>r.from?t.stops.length-1:0))} 方向`:u(_(t))}</small></span>${g(r[n]===o?"check":"chevron-right","end-icon")}</button>`).join("")}${s.length>D?d("查看更多車站","more","chevron-down","button secondary full"):""}`:'<p class="no-results">搵唔到符合嘅車站。請試另一個字。</p>'}}function Le(e){var n;te=e,ne="",D=35;const t={route:"搜尋路線或站名",from:"揀上車站",to:"揀落車站"};O(t[e],e==="route"?`${ke[r.region]}鐵路`:"沿線選站",`<label class="picker-search">${g("search")}<input id="picker-query" type="search" autocomplete="off" placeholder="${e==="route"?"例如 山手線、東京、JR":"輸入車站名稱"}" aria-label="${t[e]}"></label><div class="picker-results" id="picker-results" aria-label="搜尋結果"></div>`,"picker-modal"),Ze(),(n=document.querySelector("#picker-query"))==null||n.focus()}function st(){M=re();const e=M==="embedded"?"內嵌預覽可能禁止授權；可用下方按鈕在新分頁重試。":M==="denied"?"可喺瀏覽器網站設定解除封鎖，然後返回重試。":"只有網頁正在運作並收到可用資料，先會嘗試送出提示。",t=[["sound","頁內提示聲","短促三聲提示，請先試聽。","volume-2"],["vibration","震動","只喺有支援嘅裝置生效。","smartphone"],["voice","粵語讀出落車站","需要裝置提供粵語語音。","bell"],["gpsScreen","日本定位時嘗試保持螢幕常亮","視乎瀏覽器及電量，鎖屏後仍可能中斷定位。","zap"],["screen","香港倒數時嘗試保持螢幕常亮","視乎瀏覽器及電量，唔等於背景提醒。","zap"]].map(([i,s,o,a])=>`<label class="toggle-row">${g(a)}<span><b>${s}</b><small>${o}</small></span><input type="checkbox" id="setting-${i}" ${m[i]?"checked":""} role="switch"></label>`).join(""),n=Ke()?`<a class="button secondary" href="${u(new URL("./",location.href).href)}" target="_blank" rel="noopener">在新分頁開啟 ${g("arrow-up-right")}</a>`:"";O("提醒設定","裝置與權限",`<div class="settings-body"><div class="permission-box"><div><b>系統通知</b><span class="pill">${$t[M]}</span></div><p>${e}</p><div class="modal-actions mini">${n}${M==="default"?d("要求通知權限","permission","bell","button primary"):M==="granted"?d("試送通知","test-notify","bell","button secondary"):""}</div><p id="permission-result" role="status">${u(jt)}</p></div>${t}<p class="field-hint" id="wake-state">${(c?m.gpsScreen:m.screen)?yt()?"螢幕常亮已啟動。":"未啟動螢幕常亮；需開始行程並獲瀏覽器允許。":""}</p>${Ln()?"":'<p class="field-message">未能使用本機儲存；設定可能唔會保留。</p>'}</div><div class="modal-actions">${d("試聽提示","test","volume-2","button secondary")}${d("完成","close","check","button primary")}</div>`)}function Gn(){var o;const e=Se();if(r.region!=="hk"||!e||$e(e,r).length<2)return;const t=Date.now(),n=He(r,t);if("error"in n){V(n.error),(o=document.querySelector(r.mode==="clock"?"#clock":"#minutes"))==null||o.focus();return}we=n;const{from:i,to:s}=ce(r);O("確認到站提醒","準備乘車",`<div class="review-journey"><small>${u(_(e))} · ${ke[r.region]}</small><b>${u(i)} ${g("arrow-right")} ${u(s)}</b></div><div class="review-times"><div><span>提醒時間</span><strong>${J(n.alertAt,t,r.region)}</strong></div><div><span>預計到站</span><strong>${J(n.arrival,t,r.region)}</strong></div></div><p class="field-hint">${ie[r.region]} · ${r.mode==="duration"?"時間以撳「開始倒數」嗰刻起計。":"以你輸入嘅時間為準。"}</p><div class="inline-note">${g("info")}<span>唔係即時列車位置。保持頁面開啟；鎖屏、換分頁、關閉後或會收唔到提醒。</span></div><div class="modal-actions">${d("返回修改","close","","button secondary")}${d("開始倒數","start","timer","button primary")}</div>`)}async function Lt(){var e;P="loading",f();try{const t=await fetch("./rail-data.json");if(!t.ok)throw new Error("data unavailable");const n=await t.json();if(!Array.isArray(n)||!n.length)throw new Error("invalid data");Ye=n,P="ready"}catch{P="failed"}(e=document.querySelector("#modal"))!=null&&e.open||f()}async function Jn(){const e=await _e(),t=m.sound&&e&&Ue(),n=m.vibration&&Ge(),i=m.voice&&Je("提示測試，請留意下一個落車站。"),s=[m.sound?t?"已播放提示聲":"未能播放聲音，請檢查瀏覽器及媒體音量":"提示聲已關閉",m.vibration?n?"已要求震動":"未能使用震動":"",m.voice?i?"已要求粵語提示":"裝置沒有可用粵語語音":""].filter(Boolean).join(" · ");Y(),c&&De(c);const o=document.querySelector("#permission-result");o?o.textContent=s:V(s)}function it(e){j=e,f(),window.scrollTo({top:0,behavior:"instant"})}function $(){Bn(!!(!document.hidden&&(c&&m.gpsScreen&&!c.demo&&!["denied","unsupported"].includes(c.tracker.snapshot().signal)||l&&!l.result&&m.screen)),()=>{const e=document.querySelector("#wake-state");e&&(c?m.gpsScreen:m.screen)&&(e.textContent=yt()?"螢幕常亮已啟動。":"瀏覽器未有維持螢幕常亮。")})}function Yn(e){q=[e,...q.filter(t=>t.draft.routeId!==e.draft.routeId||t.draft.from!==e.draft.from||t.draft.to!==e.draft.to||t.draft.direction!==e.draft.direction)].slice(0,6),L(ye,q)}function Zn(){var i,s;if(r.region!=="hk")return;const e=Date.now(),t=r.mode==="clock"&&we?we:He(r,e);if("error"in t||t.alertAt<=e){A(),V("提醒時間已過或設定不適用，請重新確認。");return}m.sound&&_e();const n={id:((i=crypto.randomUUID)==null?void 0:i.call(crypto))||`${e}-${Math.random()}`,draft:{...r},startedAt:e,...t};l=n,x=null,j="plan",L(Q,n),Yn(n),A(),f(),$(),(s=document.querySelector(".monitor-card"))==null||s.scrollIntoView({block:"nearest"})}function Qn(){var t;const e=((t=l==null?void 0:l.draft)==null?void 0:t.region)??r.region;l=null,x=null,r=W(e),L(Q,null),A(),f(),$(),V("已結束本次倒數。")}function Ce(){var s;if(Y(),!l||Ie||l.result)return;const e=Wt(l,Date.now(),document.hidden,Pe);if(!e)return;const t=l;if(Ie=!0,t.result=e,L(Q,t),e==="shown"){const o=ce(t.draft).to||"設定的落車站";m.sound&&Ue(),m.vibration&&Ge(),m.voice&&Je(`預計接近${o}，請準備落車。`),Ve(`準備落車：${o}`,"已到你設定嘅提示時間。請留意實際車站。",t.id)}const n=e==="shown"?"已到預設提醒時間，請留意車站。":"提醒時間已過，未能確認提示有送出。",i=document.querySelector("#modal[open]");if(i){const o=document.createElement("p");o.className="inline-note",o.setAttribute("role","alert"),o.textContent=n,(s=i.querySelector(".modal-head"))==null||s.after(o)}else f(),(!oe()||j==="recent")&&V(n);$(),Ie=!1}function Xn(){O("使用說明與資料來源","關於到站提醒",`<div class="help-copy"><h3>日本：用手機位置配對附近車站</h3><p>揀路線、上車站同落車站；環線要揀啱方向。瀏覽器可能使用 GPS、Wi-Fi 或流動網絡，網站唔可以選擇定位來源。位置唔夠準時，畫面會標明上次確認嘅車站。</p><p>提示只按所選路線及手機位置，無法識別列車、月台或者班次停站。快車未必站站停。請對照車內顯示、月台站牌或車票。鎖屏、切換分頁、地底或隧道可能收唔到定位；即使允許通知都唔保證有提示。</p><h3>香港：倒數提醒</h3><p>時間按香港當地計算。輸入時刻已過會顯示為翌日。呢個功能唔係手機定位。</p><h3>站點資料及私隱</h3><p>日本站序及座標承接原站整理的 <a href="https://nlftp.mlit.go.jp/ksj/gml/datalist/KsjTmplt-N02-2025.html" target="_blank" rel="noopener">日本國土交通省鐵路資料</a>（<a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>）；香港站序承接原版。手機位置只喺瀏覽器內比對，網站唔會上傳或儲存手機座標。所選路線、車站及設定存於呢部裝置。</p></div><div class="modal-actions">${d("關閉","close","check","button primary")}</div>`)}k.addEventListener("input",e=>{const t=e.target;t.id==="picker-query"&&(ne=t.value,D=35,Ze()),t.id==="minutes"&&(r.minutes=t.value,Y()),t.id==="clock"&&(r.clock=t.value,Y())});k.addEventListener("change",e=>{const t=e.target;if(t.id==="lead"&&(r.lead=Number(t.value),Y()),t.id.startsWith("setting-")){const n=t.id.slice(8);n in lt&&(m[n]=t.checked,L(ze,m),n==="sound"&&t.checked&&_e(),$())}});k.addEventListener("scroll",e=>{var t;(t=e.target.classList)!=null&&t.contains("route-strip-window")&&Z(k)},!0);window.addEventListener("resize",()=>Z(k));k.addEventListener("keydown",e=>{var n,i;const t=e;t.target instanceof HTMLInputElement&&t.target.id==="picker-query"&&(t.key==="ArrowDown"&&(t.preventDefault(),(n=document.querySelector(".result-row"))==null||n.focus()),t.key==="Enter"&&(t.preventDefault(),(i=document.querySelector(".result-row"))==null||i.click()))});k.addEventListener("click",async e=>{var s,o,a,p;const t=e.target.closest("button[data-action]");if(!t||t.disabled||t.getAttribute("aria-disabled")==="true")return;const n=t.dataset.action,i=t.dataset.value??"";switch(n){case"plan":it("plan");break;case"type":E=E==="large"?"xl":"large",document.documentElement.dataset.typeScale=E,L(me,E),f('[data-action="type"]');break;case"start-gps":l&&!l.result?O("改用日本定位？","今次香港倒數會結束",`<p class="dialog-copy">只能同時運行一個正式行程。開始日本定位後，香港倒數唔會再提示。</p><div class="modal-actions">${d("返回","close","","button secondary")}${d("開始日本定位","confirm-gps","map-pin","button primary")}</div>`):Te(!1);break;case"confirm-gps":A(),Te(!1);break;case"demo":Te(!0);break;case"demo-next":c==null||c.simulate();break;case"rail-prev":Qe(k,-1);break;case"rail-next":Qe(k,1);break;case"rail-focus":c&&Oe(k,c.tracker.snapshot());break;case"restart-gps":c==null||c.open(!0),$();break;case"stop-gps":Vn();break;case"recent":it("recent");break;case"settings":jt="",st();break;case"close":A(),f();break;case"help":Xn();break;case"region":dt(i)&&r.region!==i&&(r=W(i),H=!1,f());break;case"reload-data":Lt();break;case"pick-route":Le("route");break;case"pick-from":Le("from");break;case"pick-to":Le("to");break;case"select-route":((s=ee(i))==null?void 0:s.region)===r.region&&(r.routeId!==i&&(r={...r,routeId:i,from:-1,to:-1,direction:1},H=!1),A(),f('[data-action="pick-from"]'));break;case"select-from":case"select-to":{const v=Se(),h=Number(i);if(!v||!Number.isInteger(h)||h<0||h>=v.stops.length)break;n==="select-from"?(r.from=h,r.to===h&&(r.to=-1)):h!==r.from&&(r.to=h),A(),f(n==="select-from"?'[data-action="pick-to"]':r.region==="jp"?v.loop&&!H?'[data-action="direction"]':'[data-action="start-gps"]':`[data-action="${r.mode}"]`);break}case"direction":r.direction=i==="-1"?-1:1,H=!0,f();break;case"swap":[r.from,r.to]=[r.to,r.from],r.direction=r.direction===1?-1:1,f();break;case"more":D+=55,Ze(),(o=document.querySelectorAll(".result-row")[Math.max(0,D-55)])==null||o.focus();break;case"duration":case"clock":r.mode=n,f(n==="duration"?"#minutes":"#clock");break;case"review":Gn();break;case"start":Zn();break;case"confirm-cancel":O("取消今次提醒？","結束倒數",`<p class="dialog-copy">取消後，今次唔會再提示。你仍可喺最近行程重用路線。</p><div class="modal-actions">${d("保留倒數","close","","button secondary")}${d("取消提醒","finish","x","button outline-danger")}</div>`);break;case"finish":Qn();break;case"edit":l&&(r={...l.draft},x=l.id,f('[data-action="pick-route"]'));break;case"discard":l&&(r={...l.draft},x=null,f());break;case"reuse":{const v=t.dataset.region==="jp"?z.find(h=>K(h)===i)??((a=q.find(h=>h.draft.region==="jp"&&K(h.draft)===i))==null?void 0:a.draft):(p=q.find(h=>h.id===i&&h.draft.region==="hk"))==null?void 0:p.draft;v&&c&&!c.demo?(pe=v,O("結束今次定位？","重用最近行程",`<p class="dialog-copy">重用其他行程會結束今次定位及提示。</p><div class="modal-actions">${d("繼續定位","close","","button secondary")}${d("結束並重用","confirm-reuse","","button outline-danger")}</div>`)):v&&ot(v);break}case"confirm-reuse":if(pe){const v=pe;A(),ot(v)}break;case"clear-recent":O("清除最近行程？","本機紀錄",`<p class="dialog-copy">只會清除呢部裝置嘅最近行程；已啟動嘅行程不受影響。</p><div class="modal-actions">${d("取消","close","","button secondary")}${d("清除紀錄","erase","","button outline-danger")}</div>`);break;case"erase":q=[],z=[],L(ye,[]),L(xe,[]),A(),f(),V("已清除最近行程。");break;case"test":Jn();break;case"permission":try{await Notification.requestPermission()}catch{}M=re(),document.querySelector("#modal[open] #permission-result")?st():document.querySelector("#modal[open]")||f();break;case"test-notify":{const v=await Ve("到站提醒測試","呢個係一則測試通知，並非列車到站。","railmate-test"),h=document.querySelector("#permission-result");h&&(h.textContent=v?"已要求顯示通知；請檢查系統通知中心。":"未能送出測試通知，請檢查裝置設定。");break}}});window.addEventListener("storage",e=>{var t;e.key===Q&&!c&&(l=St(),(!l||x!==(l==null?void 0:l.id))&&(x=null),l&&!x&&(r={...l.draft})),e.key===ye&&(q=bt()),e.key===xe&&(z=Ct()),e.key===me&&(E=X(me,"large")==="xl"?"xl":"large",document.documentElement.dataset.typeScale=E),e.key===ze&&(m=kt()),(t=document.querySelector("#modal"))!=null&&t.open||f(),$()});document.addEventListener("cancel",e=>{e.target.id==="modal"&&(e.preventDefault(),A(),f())},!0);document.addEventListener("visibilitychange",()=>{if(document.hidden){Pe=Date.now(),c==null||c.pause(),$();return}c==null||c.open(),Ce(),Pe=0,$()});window.addEventListener("pagehide",()=>{c==null||c.pause()});window.addEventListener("pageshow",e=>{e.persisted&&(c==null||c.open(),$())});window.addEventListener("focus",()=>{var t;const e=re();e!==M&&(M=e,(t=document.querySelector("#modal"))!=null&&t.open||f()),Ce()});Tt();Lt();Ce();window.setInterval(Ce,400);$();
