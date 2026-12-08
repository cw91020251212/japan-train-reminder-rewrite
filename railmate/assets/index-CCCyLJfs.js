var cn=Object.defineProperty;var ln=(e,t,n)=>t in e?cn(e,t,{enumerable:!0,configurable:!0,writable:!0,value:n}):e[t]=n;var M=(e,t,n)=>ln(e,typeof t!="symbol"?t+"":t,n);(function(){const t=document.createElement("link").relList;if(t&&t.supports&&t.supports("modulepreload"))return;for(const s of document.querySelectorAll('link[rel="modulepreload"]'))i(s);new MutationObserver(s=>{for(const o of s)if(o.type==="childList")for(const r of o.addedNodes)r.tagName==="LINK"&&r.rel==="modulepreload"&&i(r)}).observe(document,{childList:!0,subtree:!0});function n(s){const o={};return s.integrity&&(o.integrity=s.integrity),s.referrerPolicy&&(o.referrerPolicy=s.referrerPolicy),s.crossOrigin==="use-credentials"?o.credentials="include":s.crossOrigin==="anonymous"?o.credentials="omit":o.credentials="same-origin",o}function i(s){if(s.ep)return;s.ep=!0;const o=n(s);fetch(s.href,o)}})();const dn=6;function St(e,t){if(t.index<0){const n=t.pendingFrom??0;return e<n?"before":e===n?"start":"future"}return e<t.index?"before":e===t.index?t.signal==="confirmed"?"here":"last":e===t.index+1&&t.signal==="confirmed"?"next":"future"}function un(e,t,n){const i=St(e,n),s=i==="here"?"附近車站":i==="last"?"上次確認站":i==="next"?"沿線下一站":i==="before"?"已過":"",o=e===0?"上車站":e===t-1?"落車站":"";return[s,o].filter(Boolean).join(" · ")}function pn(e){const t=Math.max(0,e-2);return`全段 ${e} 站 · ${t?`中途 ${t} 站`:"冇中途站"}`}const jt=(e,t,n,i)=>n.signal==="confirmed"&&e===n.index+1&&n.index===i?e===t-1?"落車站":"":un(e,t,n),Ct=(e,t,n)=>e===t.index+1&&t.index===n?"future":St(e,t),mt=e=>e.replace(/[&<>]/g,t=>({"&":"&amp;","<":"&lt;",">":"&gt;"})[t]);function Mt(e,t,n,i,s){const o=e.length>dn,r=e.map((h,c)=>{const d=Ct(c,t,s==null?void 0:s.activeEnd),m=s==null?void 0:s.transfers[c],v=m?`<span class="route-strip-transfer">${i("arrow-right")}${mt(m)}</span>`:c===0&&s?`<span class="route-strip-transfer route-strip-first-line">${mt(s.firstLine)}</span>`:"";return`<li class="route-strip-stop" data-progress="${d}"${m?' data-transfer="true"':""}${c===e.length-1?' data-destination="true"':""}${d==="here"?' aria-current="location"':""}>
      <span class="route-strip-node" aria-hidden="true"><span class="route-strip-number">${c+1}</span><span class="route-strip-glyph">${i("locate-fixed")}</span></span>
      <div class="route-strip-label">${n(h)}<span class="route-strip-tag">${jt(c,e.length,t,s==null?void 0:s.activeEnd)}</span>${v}</div></li>`}).join("");return`<section class="route-strip" aria-labelledby="ride-route-title">
    <div class="route-strip-head"><div><h3 id="ride-route-title">乘車路線圖</h3><p>${pn(e.length)}${s?` · ${s.transfers.filter(Boolean).length} 次轉車`:""}</p></div>${o?`<button type="button" class="route-strip-button" data-action="rail-focus">${t.index<0?"返上車站":"返定位站"}</button>`:""}</div>
    ${o?'<p id="route-browse-hint" class="route-browse-hint">向上或向下掃，睇晒全段車站。</p>':""}
    <div class="route-strip-window${o?" route-strip-scroll":""}"${o?' role="region" aria-label="沿線站序" aria-describedby="route-browse-hint" tabindex="0"':""}><ol class="route-strip-stops" role="list">${r}</ol></div>
    <p class="route-strip-caption">按乘車方向排列。快車未必站站停。</p></section>`}function Ke(e){return e.querySelector(".route-strip-scroll")}function hn(e,t,n){const i=e.querySelectorAll(".route-strip-stop");i.forEach((o,r)=>{const h=Ct(r,t,n);o.dataset.progress!==h&&(o.dataset.progress=h),h==="here"?o.setAttribute("aria-current","location"):o.removeAttribute("aria-current");const c=o.querySelector(".route-strip-tag"),d=jt(r,i.length,t,n);c&&c.textContent!==d&&(c.textContent=d)});const s=e.querySelector('[data-action="rail-focus"]');s&&(s.textContent=t.index<0?"返上車站":"返定位站")}function Xe(e,t,n=!1){const i=Ke(e);if(!i)return;const s=i.querySelectorAll(".route-strip-stop"),o=t.index>=0?t.index:t.pendingFrom??0,r=s[o];if(!r)return;const h=i.getBoundingClientRect(),c=r.getBoundingClientRect(),d=(s[o+1]??r).getBoundingClientRect();(n||c.top<h.top+i.clientTop-1||d.bottom>h.top+i.clientTop+i.clientHeight+1)&&i.scrollTo({top:i.scrollTop+c.top-h.top-i.clientTop,behavior:"instant"})}const qe={jp:"日本",hk:"香港"},ve={jp:"日本時間",hk:"香港時間"},gn={jp:"Asia/Tokyo",hk:"Asia/Hong_Kong"},It={jp:9,hk:8},Ue=6e4,mn=45e3,At={sound:!0,vibration:!0,voice:!1,screen:!1,gpsScreen:!0},ne=(e="jp")=>({region:e,routeId:"",from:-1,to:-1,direction:1,mode:"duration",minutes:"",clock:"",lead:2}),Tt=e=>e==="jp"||e==="hk";function Ce(e){return e.normalize("NFKC").toLowerCase().replace(/[\s・·/／（）()'-]/g,"").replaceAll("綫","線")}const Lt=e=>[e.name,e.zh||"",e.english||"",...e.aliases||[]];function fn(e,t){const n=t.trim().split(/\s+/).map(Ce).filter(Boolean),i=[e.name,e.operator,e.id,...e.aliases||[],...e.stops.flatMap(Lt)].map(Ce);return n.every(s=>i.some(o=>o.includes(s)))}function ft(e,t){const n=Ce(t);return Lt(e).some(i=>Ce(i).includes(n))}function vn(e,t,n){const i=e.stops.length;return t<0||t>=i?[]:e.loop?Array.from({length:i-1},(s,o)=>(t+n*(o+1)+i)%i):e.stops.map((s,o)=>o).filter(s=>s!==t).sort((s,o)=>s-o)}function Bt(e,t){return e.loop?t.direction:t.to>=t.from?1:-1}function $e(e,t){const n=e.stops.length;if(!Number.isInteger(t.from)||!Number.isInteger(t.to)||t.from<0||t.to<0||t.from===t.to||t.from>=n||t.to>=n)return[];const i=Bt(e,t),s=[e.stops[t.from]];for(let o=t.from,r=1;r<n;r++)if(o=(o+n+i)%n,s.push(e.stops[o]),o===t.to)return s;return[]}function qt(e,t){return new Intl.DateTimeFormat("en-GB",{timeZone:gn[t],hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).format(e)}function le(e,t,n){const i=r=>Math.floor((r+It[n]*36e5)/864e5),s=i(e)-i(t);return`${s===1?"翌日 ":s>1?`+${s}日 `:""}${qt(e,n)}`}function wn(e,t,n){if(!/^\d{2}:\d{2}$/.test(e))return null;const[i,s]=e.split(":").map(Number);if(i>23||s>59)return null;const o=It[n]*36e5,h=Math.floor((t+o)/864e5)*864e5-o+(i*60+s)*Ue;return h<=t?h+864e5:h}function et(e,t){let n;if(e.mode==="duration"){const s=Number(e.minutes);if(!/^\d+$/.test(e.minutes)||!Number.isInteger(s)||s<1||s>720)return{error:"請輸入 1 至 720 分鐘。"};n=t+s*Ue}else if(n=wn(e.clock,t,e.region),n===null)return{error:"請輸入預計到站時間。"};if(![0,1,2,3,5,10,15].includes(e.lead))return{error:"請選擇提前提醒時間。"};const i=n-e.lead*Ue;return i<=t?{error:"提前時間要少過乘車時間，請調整後再試。"}:{arrival:n,alertAt:i}}function Nt(e,t){return e.result?e.result:t<e.alertAt?"waiting":t-e.alertAt>mn?"late":"due"}function $n(e,t,n,i){const s=Nt(e,t);if(s==="late")return"missed";if(!(s!=="due"||n))return i>0&&e.alertAt>=i&&t-e.alertAt>15e3?"missed":"shown"}function Et(e){const t=Math.max(0,Math.ceil(e/1e3)),n=String(t%60).padStart(2,"0"),i=Math.floor(t/60)%60,s=Math.floor(t/3600);return s>0?`${s}:${String(i).padStart(2,"0")}:${n}`:`${String(i).padStart(2,"0")}:${n}`}function Rt(e){if(!e||typeof e!="object")return!1;const t=e;return Tt(t.region)&&typeof t.routeId=="string"&&Number.isInteger(t.from)&&Number.isInteger(t.to)&&(t.direction===1||t.direction===-1)&&(t.mode==="duration"||t.mode==="clock")&&typeof t.minutes=="string"&&typeof t.clock=="string"&&[0,1,2,3,5,10,15].includes(t.lead)}function Pt(e){if(!e||typeof e!="object")return!1;const t=e;return typeof t.id=="string"&&Rt(t.draft)&&Number.isFinite(t.startedAt)&&Number.isFinite(t.arrival)&&Number.isFinite(t.alertAt)&&t.arrival>=t.alertAt&&t.alertAt>t.startedAt&&(t.result===void 0||t.result==="shown"||t.result==="missed")}const Dt={x9042:"山手線",x9022:"銀座線",x9023:"丸之內線"},bn=[[["x9042","渋谷"],["x9022","渋谷"]],[["x9042","新橋"],["x9022","新橋"]],[["x9042","神田"],["x9022","神田"]],[["x9042","上野"],["x9022","上野"]],[["x9042","東京"],["x9023","東京"]],[["x9042","新宿"],["x9023","新宿"]],[["x9042","池袋"],["x9023","池袋"]],[["x9022","銀座"],["x9023","銀座"]],[["x9022","赤坂見附"],["x9023","赤坂見附"]],[["x9022","溜池山王"],["x9023","国会議事堂前"]]];function X(e){return Dt[e.id]||e.name}function Ot(e){const t=new Map,n=new Map,i=new Map,s=(c,d)=>`${c.id}:${d}`,o=(c,d,m)=>{var v,y;(v=n.get(c))==null||v.push({to:d,ride:m}),(y=n.get(d))==null||y.push({to:c,ride:m})};for(const c of e)c.region!=="jp"||!Object.hasOwn(Dt,c.id)||(c.stops.forEach((d,m)=>{const v=s(c,m);t.set(v,{id:v,line:c,n:m,stop:d}),n.set(v,[]),i.set(v,{id:v,stop:d,lines:[c],members:[v]}),m>0&&o(s(c,m-1),v,!0)}),c.loop&&c.stops.length>2&&o(s(c,0),s(c,c.stops.length-1),!0));for(const c of bn){const d=c.map(([y,C])=>[...t.values()].filter(S=>S.line.id===y&&S.stop.name===C));if(d.some(y=>y.length!==1))continue;const[m,v]=d.map(y=>y[0]);o(m.id,v.id,!1),m.stop.name===v.stop.name&&(i.delete(m.id),i.delete(v.id),i.set(m.id,{id:m.id,stop:m.stop.zh||m.stop.english?m.stop:v.stop,lines:[m.line,v.line],members:[m.id,v.id]}))}const r=[...i.values()].sort((c,d)=>c.stop.name.localeCompare(d.stop.name,"ja")||c.id.localeCompare(d.id));function h(c,d){var pt;const m=i.get(c),v=i.get(d);if(!m||!v||m===v)return;const y=$=>`${$.at}/${$.rode}`,C=m.members.map($=>({at:$,rode:!1,cost:0,changes:0})),S=new Map(C.map($=>[y($),$]));let x;const Y=($,_)=>$.cost-_.cost||$.changes-_.changes;for(;C.length;){C.sort(Y);const $=C.shift();if(S.get(y($))===$){if($.rode&&v.members.includes($.at)){x=$;break}for(const _ of n.get($.at)||[]){if(_.to===((pt=$.prev)==null?void 0:pt.at)||m.members.includes(_.to)||!_.ride&&!$.rode)continue;const A={at:_.to,rode:_.ride,cost:$.cost+(_.ride?1:3),changes:$.changes+(_.ride?0:1),prev:$},ge=S.get(y(A));ge&&Y(ge,A)<=0||(S.set(y(A),A),C.push(A))}}}if(!x)return;const H=[];for(let $=x;$;$=$.prev)H.unshift(t.get($.at));const q=[];for(let $=0;$<H.length;){let _=$+1;const A=H[$];for(;_<H.length&&H[_].line===A.line;)_++;if(_-$<2)return;const ge=H[$+1].n,rn=A.line.stops.length,an=(A.line.loop?(A.n+1)%rn===ge:ge>A.n)?1:-1,ht={...ne(),routeId:A.line.id,from:A.n,to:H[_-1].n,direction:an},gt=$e(A.line,ht);if(gt.length!==_-$)return;q.push({line:A.line,draft:ht,stops:gt}),$=_}return{from:m,to:v,legs:q,hops:q.reduce(($,_)=>$+_.stops.length-1,0)}}return{stations:r,station:c=>i.get(c),plan:h}}function Ht(e){const t=[],n=[],i=[];return e.legs.forEach((s,o)=>{const r=s.stops[0],h=t.at(-1),c=!!(h&&h.name===r.name);n.push(t.length-(c?1:0)),o&&h&&(i[t.length-1]=`轉 ${X(s.line)}${c?"":` · 喺${r.zh||r.name}上車`}`),t.push(...c?s.stops.slice(1):s.stops)}),{stops:t,offsets:n,transfers:i}}function Ft(e){const t=(n,i)=>{var s;return(s=e.stations.find(o=>o.stop.name===n&&o.lines.some(r=>r.id===i)))==null?void 0:s.id};return e.plan(t("田町","x9042")||"",t("京橋","x9022")||"")}const xe=22e3,yn=150,kn=20;function vt(e){return typeof e.lat=="number"&&typeof e.lng=="number"&&Number.isFinite(e.lat)&&Number.isFinite(e.lng)&&Math.abs(e.lat)<=90&&Math.abs(e.lng)<=180}function xn(e,t){const n=Math.PI/180,i=Math.sin((t.lat-e.lat)*n/2)**2+Math.cos(e.lat*n)*Math.cos(t.lat*n)*Math.sin((t.lng-e.lng)*n/2)**2;return 12742e3*Math.asin(Math.sqrt(Math.max(0,Math.min(1,i))))}function T(e){return e?e.zh||(/^[\p{Script=Han}々・ー0-9]+$/u.test(e.name)?e.name:e.english||e.name):""}function _n(e){if(!e)return"";const t=T(e);return[...new Set([e.name,e.english].filter(n=>!!(n&&n!==t)))].join(" · ")}function Sn(e,t){if(e===0&&!t.has("arrive"))return"arrive";if(e===1&&!t.has("one"))return"one";if(e===2&&!t.has("one")&&!t.has("two"))return"two"}class jn{constructor(t,n){M(this,"reading",{signal:"waiting",index:-1,stationAt:0});M(this,"proposed");M(this,"lastFix",0);M(this,"sent",new Set);M(this,"stops");M(this,"route");this.stops=t,this.route=n}snapshot(){return{...this.reading,alert:void 0}}setSignal(t){return this.proposed=void 0,this.reading={...this.reading,signal:t,accuracy:void 0,alert:void 0},this.snapshot()}stale(t){return!this.lastFix||t-this.lastFix<=xe||["waiting","paused","denied","unsupported","unavailable"].includes(this.reading.signal)?!1:(this.setSignal("unavailable"),!0)}accept(t,n){var C,S;if(!([t.lat,t.lng,t.accuracy,t.at].every(Number.isFinite)&&Math.abs(t.lat)<=90&&Math.abs(t.lng)<=180)||t.at<=this.lastFix||t.at<n-xe||t.at>n+2e3)return this.snapshot();this.lastFix=t.at;const s=(x,Y=!0)=>(Y&&(this.proposed=void 0),this.reading={...this.reading,signal:x,accuracy:t.accuracy,alert:void 0},this.snapshot());if(t.accuracy<=0||t.accuracy>yn)return s("weak");const o=this.route.map(x=>({stop:x,distance:xn(x,t)})).sort((x,Y)=>x.distance-Y.distance),r=o[0],h=o[1];if(!r||r.distance>230)return s("between");const c=Math.max(t.accuracy,kn);if(h&&h.distance-r.distance<2*c+28)return s("ambiguous");if(r.distance+c>250)return s("weak");const d=this.stops.indexOf(r.stop);if(d<0)return s("off-path");if(d<this.reading.index)return s("backwards");const m=t.accuracy<=35&&r.distance<=85&&(!h||h.distance-r.distance>=140),v=((C=this.proposed)==null?void 0:C.index)===d&&t.at-this.proposed.at>=1500&&t.at-this.proposed.at<=xe;if(!m&&!v&&d!==this.reading.index)return(((S=this.proposed)==null?void 0:S.index)!==d||t.at-this.proposed.at>xe)&&(this.proposed={index:d,at:t.at}),s("checking",!1);this.proposed=void 0;const y=Sn(this.stops.length-1-d,this.sent);return y&&this.sent.add(y),this.reading={signal:"confirmed",index:d,stationAt:t.at,accuracy:t.accuracy},{...this.reading,alert:y}}}function zt(e,t){if(!e||e.region!=="jp"||t.region!=="jp")return;const n=e.stops,i=$e(e,t);if(i.length>1&&i.every(vt)&&n.every(vt))return{stops:i,route:n}}class Cn{constructor(t,n,i,s,o){M(this,"tracker");M(this,"warning");M(this,"watch");M(this,"generation",0);M(this,"demoCursor",-1);M(this,"draft");M(this,"line");M(this,"demo");M(this,"update");this.draft=t,this.line=n,this.demo=s,this.update=o,this.tracker=new jn(i.stops,i.route)}receive(t){t.alert&&(this.warning=t.alert),this.update(t)}clear(){this.generation++,this.watch!==void 0&&(navigator.geolocation.clearWatch(this.watch),this.watch=void 0)}pause(){this.demo||(this.clear(),["denied","unsupported"].includes(this.tracker.snapshot().signal)||this.receive(this.tracker.setSignal("paused")))}open(t=!1){if(this.demo||document.hidden||!t&&this.tracker.snapshot().signal==="denied")return;if(this.clear(),!window.isSecureContext||!navigator.geolocation){this.receive(this.tracker.setSignal("unsupported"));return}this.receive(this.tracker.setSignal("waiting"));const n=this.generation,i=Date.now(),s=()=>n===this.generation&&!document.hidden;try{this.watch=navigator.geolocation.watchPosition(({coords:o,timestamp:r})=>{!s()||r<i-1e3||this.receive(this.tracker.accept({lat:o.latitude,lng:o.longitude,accuracy:o.accuracy,at:r},Date.now()))},o=>{s()&&(o.code===1&&this.clear(),this.receive(this.tracker.setSignal(o.code===1?"denied":"unavailable")))},{enableHighAccuracy:!0,maximumAge:0,timeout:16e3})}catch{this.receive(this.tracker.setSignal("unsupported"))}}check(){!this.demo&&!document.hidden&&this.tracker.stale(Date.now())&&this.update()}get canSimulate(){return this.demo&&this.demoCursor<this.tracker.stops.length-1}simulate(){if(!this.canSimulate)return;const t=this.tracker.stops[++this.demoCursor],n=1e3+3e3*this.demoCursor,i=this.tracker.accept({...t,at:n,accuracy:15},n),s=i.signal==="checking"?this.tracker.accept({...t,at:n+1500,accuracy:15},n+1500):i;this.receive(s)}}const p=e=>String(e??"").replace(/[&<>"']/g,t=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[t]);function V(e,t=""){const n=T(e)||t,i=_n(e);return`<span class="display-name">${p(n)}</span>${i?`<span class="station-native">${p(i)}</span>`:""}`}const Mn={waiting:{level:"warn",name:"正在搵定位",detail:"請允許使用位置，並保持本頁開啟。"},confirmed:{level:"good",name:"已配對附近車站",detail:"依手機位置判斷，唔代表列車已停站。"},weak:{level:"warn",name:"定位唔夠準",detail:"未能確認車站，唔會估下一站。"},between:{level:"warn",name:"未能確認附近車站",detail:"目前未配對到所選路線嘅車站，請等下一個可靠位置。"},ambiguous:{level:"warn",name:"附近有多個站，未能分辨",detail:"先保留上次確認結果，唔報新站。"},checking:{level:"warn",name:"再核對位置中",detail:"收到第二個吻合位置後先更新。"},"off-path":{level:"bad",name:"位置唔吻合所選路段",detail:"請核對路線、方向，或者有冇坐過站。"},backwards:{level:"bad",name:"位置似係往相反方向",detail:"唔會倒推站序，請核對列車方向。"},paused:{level:"warn",name:"定位已暫停",detail:"返回頁面後會重新取得位置。"},unavailable:{level:"warn",name:"暫時收唔到新位置",detail:"地底、隧道或鎖屏可能收唔到；可試近車窗並保持本頁開啟。"},denied:{level:"bad",name:"未允許使用位置",detail:"請喺瀏覽器網站設定允許「位置」，再撳重新定位。"},unsupported:{level:"bad",name:"目前頁面用唔到定位",detail:"請直接用手機瀏覽器開啟 GitHub Pages 原網址。"}};function Ve(e,t){return t?e==="arrive"?"已接近轉車站":e==="one"?"沿線下一站就係轉車站":"沿線距離轉車站仲有兩站":e==="arrive"?"已接近落車站":e==="one"?"沿線下一站就係落車站":"沿線距離落車站仲有兩站"}function tt(e,t,n,i){const s=e.signal==="confirmed"&&e.index>=0;return!t||t!=="arrive"&&!s?"":`<div class="gps-alert"><strong>${n?"示範：":""}${t==="arrive"&&!s?`上次定位曾接近${i?"轉車":"落車"}站`:Ve(t,i)}</strong><p>${i?`請對照站牌。轉乘 <b>${p(i.line)}</b>，${p(i.direction)}。`:t==="arrive"?"請對照車內顯示或月台站牌，再決定落車。":"只係路線站序，快車未必站站停。請準備對照站牌。"}</p></div>`}function In(e,t,n,i,s,o,r){const h=e.at(-1),c=e[t.index],d=e[t.index+1],m=Mn[t.signal],v=t.signal==="confirmed"&&c,y=t.index===-1?"你揀嘅上車站":v?"沿線下一站":"上次確認站之後嘅沿線站";return`${i?tt(t,n,!0,o):""}<div class="gps-destination"><div class="gps-station"><span class="overline">${o?"全程終點":"你要落車嘅站"}</span><h3>${V(r??h)}</h3></div></div>${i?"":`<div class="gps-status" data-level="${m.level}"><strong>${m.name}</strong><p>${m.detail}${t.accuracy!==void 0?`（手機估計誤差約 ${Math.round(t.accuracy)} 米）`:""}</p></div>`}
  <div class="gps-guide"><div><span>${v?"定位配對到嘅附近站":"上次確認站"}</span><strong>${V(c,"未確認到車站")}</strong></div><div><span>${y}</span><strong>${V(d,t.index>=0?"所選路段已無下一站":"未確認")}</strong></div></div>
  ${s?'<p class="gps-setup-note">提示聲未就緒，可撳「試聽提示」啟用。</p>':""}`}const An=`<!-- @license lucide-static v0.577.0 - ISC -->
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
`,Tn=`<!-- @license lucide-static v0.577.0 - ISC -->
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
`,Ln=`<!-- @license lucide-static v0.577.0 - ISC -->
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
`,Bn=`<!-- @license lucide-static v0.577.0 - ISC -->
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
`,qn=`<!-- @license lucide-static v0.577.0 - ISC -->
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
`,Nn=`<!-- @license lucide-static v0.577.0 - ISC -->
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
`,En=`<!-- @license lucide-static v0.577.0 - ISC -->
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
`,Rn=`<!-- @license lucide-static v0.577.0 - ISC -->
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
`,Pn=`<!-- @license lucide-static v0.577.0 - ISC -->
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
`,Dn=`<!-- @license lucide-static v0.577.0 - ISC -->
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
`,On=`<!-- @license lucide-static v0.577.0 - ISC -->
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
`,Hn=`<!-- @license lucide-static v0.577.0 - ISC -->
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
`,Fn=`<!-- @license lucide-static v0.577.0 - ISC -->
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
`,zn=`<!-- @license lucide-static v0.577.0 - ISC -->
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
`,Wn=`<!-- @license lucide-static v0.577.0 - ISC -->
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
`,Kn=`<!-- @license lucide-static v0.577.0 - ISC -->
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
`,Un=`<!-- @license lucide-static v0.577.0 - ISC -->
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
`,Vn=`<!-- @license lucide-static v0.577.0 - ISC -->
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
`,Gn=`<!-- @license lucide-static v0.577.0 - ISC -->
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
`,Jn=`<!-- @license lucide-static v0.577.0 - ISC -->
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
`,Yn=`<!-- @license lucide-static v0.577.0 - ISC -->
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
`,Zn=`<!-- @license lucide-static v0.577.0 - ISC -->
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
`,Qn=`<!-- @license lucide-static v0.577.0 - ISC -->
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
`,Xn=`<!-- @license lucide-static v0.577.0 - ISC -->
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
`,eo=`<!-- @license lucide-static v0.577.0 - ISC -->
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
`,to=`<!-- @license lucide-static v0.577.0 - ISC -->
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
`,no=`<!-- @license lucide-static v0.577.0 - ISC -->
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
`,oo=`<!-- @license lucide-static v0.577.0 - ISC -->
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
`,so=`<!-- @license lucide-static v0.577.0 - ISC -->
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
`,io=`<!-- @license lucide-static v0.577.0 - ISC -->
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
`,ro=`<!-- @license lucide-static v0.577.0 - ISC -->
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
`,ao=Object.assign({"/node_modules/lucide-static/icons/alarm-clock.svg":An,"/node_modules/lucide-static/icons/arrow-down-up.svg":Tn,"/node_modules/lucide-static/icons/arrow-down.svg":Ln,"/node_modules/lucide-static/icons/arrow-left.svg":Bn,"/node_modules/lucide-static/icons/arrow-right.svg":qn,"/node_modules/lucide-static/icons/arrow-up-right.svg":Nn,"/node_modules/lucide-static/icons/bell-ring.svg":En,"/node_modules/lucide-static/icons/bell.svg":Rn,"/node_modules/lucide-static/icons/check-circle-2.svg":Pn,"/node_modules/lucide-static/icons/check.svg":Dn,"/node_modules/lucide-static/icons/chevron-down.svg":On,"/node_modules/lucide-static/icons/chevron-right.svg":Hn,"/node_modules/lucide-static/icons/circle-help.svg":Fn,"/node_modules/lucide-static/icons/clock-3.svg":zn,"/node_modules/lucide-static/icons/clock-4.svg":Wn,"/node_modules/lucide-static/icons/compass.svg":Kn,"/node_modules/lucide-static/icons/history.svg":Un,"/node_modules/lucide-static/icons/info.svg":Vn,"/node_modules/lucide-static/icons/locate-fixed.svg":Gn,"/node_modules/lucide-static/icons/map-pin.svg":Jn,"/node_modules/lucide-static/icons/map.svg":Yn,"/node_modules/lucide-static/icons/minus.svg":Zn,"/node_modules/lucide-static/icons/plus.svg":Qn,"/node_modules/lucide-static/icons/search.svg":Xn,"/node_modules/lucide-static/icons/settings-2.svg":eo,"/node_modules/lucide-static/icons/smartphone.svg":to,"/node_modules/lucide-static/icons/timer.svg":no,"/node_modules/lucide-static/icons/train-front.svg":oo,"/node_modules/lucide-static/icons/volume-2.svg":so,"/node_modules/lucide-static/icons/x.svg":io,"/node_modules/lucide-static/icons/zap.svg":ro});function w(e,t=""){return(ao[`/node_modules/lucide-static/icons/${e}.svg`]||"").replace(/<!--[\s\S]*?-->/g,"").replace(/<svg\b/,`<svg aria-hidden="true" focusable="false" class="icon ${t}"`)}const ue="railmate:v1:active",Ne="railmate:v1:recent",nt="railmate:v1:prefs";let ot=!0;try{localStorage.setItem("railmate:probe","1"),localStorage.removeItem("railmate:probe")}catch{ot=!1}const co=()=>ot;function pe(e,t){try{const n=localStorage.getItem(e);return n?JSON.parse(n):t}catch{return t}}function G(e,t){try{t===null?localStorage.removeItem(e):localStorage.setItem(e,JSON.stringify(t))}catch{ot=!1}}function st(){const e=pe(ue,null);return Pt(e)?e:null}function Wt(){const e=pe(Ne,[]);return Array.isArray(e)?e.filter(Pt).slice(0,6):[]}function Kt(){const e=pe(nt,null);return Object.fromEntries(Object.entries(At).map(([t,n])=>[t,typeof(e==null?void 0:e[t])=="boolean"?e[t]:n]))}function it(){return window.self!==window.top}function be(){return!window.isSecureContext||!("Notification"in window)?"no":it()&&Notification.permission!=="granted"?"embedded":Notification.permission}const Ut={no:"此瀏覽器不支援",embedded:"請在新分頁開啟",default:"尚未授權",denied:"已封鎖",granted:"已允許"},lo="serviceWorker"in navigator&&window.isSecureContext&&!it()?navigator.serviceWorker.register("./rail-alert-sw.js",{scope:"./"}).then(e=>e.active?e:navigator.serviceWorker.ready).catch(()=>{}):Promise.resolve(void 0);async function rt(e,t,n){if(be()!=="granted")return!1;try{const i={body:t,tag:n,icon:"./railmate-192.png"},s=await Promise.race([lo,new Promise(o=>setTimeout(o,1200))]);return s!=null&&s.active?await s.showNotification(e,i):new Notification(e,i),!0}catch{return!1}}let K;function Me(){return(K==null?void 0:K.state)==="running"}async function Ee(){try{const e=window.AudioContext||window.webkitAudioContext;return e?(K||(K=new e),K.state!=="running"&&await K.resume(),K.state==="running"):!1}catch{return!1}}function at(){if(!K||K.state!=="running")return!1;const e=K;return[659.25,783.99,987.77].forEach((t,n)=>{const i=e.currentTime+n*.14,s=e.createOscillator(),o=e.createGain();s.type="sine",s.frequency.value=t,o.gain.setValueAtTime(.001,i),o.gain.exponentialRampToValueAtTime(.22,i+.025),o.gain.exponentialRampToValueAtTime(.001,i+.35),s.connect(o).connect(e.destination),s.start(i),s.stop(i+.37)}),!0}function ct(){return typeof navigator.vibrate=="function"?navigator.vibrate([170,90,220]):!1}function lt(e){if(!("speechSynthesis"in window)||!("SpeechSynthesisUtterance"in window))return!1;const t=window.speechSynthesis.getVoices().find(i=>/^(zh[-_]HK|yue)/i.test(i.lang));if(!t)return!1;const n=new SpeechSynthesisUtterance(e);return n.voice=t,n.lang=t.lang,window.speechSynthesis.cancel(),window.speechSynthesis.speak(n),!0}let R,Fe=!1,wt=!1;async function uo(e,t){if(wt=e,!e){R&&!R.released&&await R.release().catch(()=>{});return}if(!(!("wakeLock"in navigator)||document.hidden||Fe||R&&!R.released)){Fe=!0;try{R=await navigator.wakeLock.request("screen"),!wt&&!R.released&&await R.release().catch(()=>{}),R.addEventListener("release",t,{once:!0})}catch{}finally{Fe=!1,t()}}}function Vt(){return!!(R&&!R.released)}const Ge="https://cw91020251212.github.io/japan-train-reminder-rewrite/",oe=document.querySelector("#app"),po=[0,1,2,3,5,10,15],Gt={jp:["x9042","p1188","x9022","x9008"],hk:["hk-TWL","hk-ISL","hk-TML","hk-KTL","TWL","ISL","TML","KTL"]},ho={x9042:"JR 東日本",p1188:"JR 東海",x9022:"東京地下鐵",x9008:"大阪 Metro"},go={x9022:"銀座線",x9008:"御堂筋線"},Jt={x9042:"#78a730",p1188:"#4c76a0",x9022:"#c7802a",x9008:"#ae4147"};let Ie=[],Z="loading";const Re="railmate:v2:jp-recents",Ae="railmate:v2:type",ae=e=>`${e.routeId}:${e.from}:${e.to}:${e.direction}`,Yt=()=>{const e=st();return(e==null?void 0:e.draft.region)==="hk"?e:null};function Zt(){const e=pe(Re,[]);return Array.isArray(e)?e.filter(Rt).filter(t=>t.region==="jp").slice(0,6):[]}let g=Yt(),J=Wt(),re=Zt(),b=Kt();var _t;const F=(_t=st())==null?void 0:_t.draft;let a=g?{...g.draft}:(F==null?void 0:F.region)==="jp"?{...ne(),routeId:F.routeId,from:F.from,to:F.to,direction:F.direction}:ne(),l=null,Te="",Qt=null,Se=-1,Je="waiting",U=Ot([]),Pe="direct";const I={from:"",to:""};let j,f,ie=(F==null?void 0:F.region)==="jp",je,Q=pe(Ae,"large")==="xl"?"xl":"large";document.documentElement.dataset.typeScale=Q;let E=null,O="plan",$t=0,Xt="",Ye="",ze=!1,Le=null,ee=null,se="",z=35,D=be(),Ze=document.hidden?Date.now():0;const Be=(e,t)=>e===t?" active":"",te=(e,t)=>T(e==null?void 0:e.stops[t]),he=e=>Ie.find(t=>t.id===e),N=e=>go[e.id]||e.name,ye=e=>ho[e.id]||e.operator,De=()=>he(a.routeId),fe=()=>(l!==null||g!==null)&&E===null,ke=e=>{const t=he(e.routeId);return{from:te(t,e.from),to:te(t,e.to),r:t}};function u(e,t,n="",i="",s=""){return`<button type="button" class="${i}" data-action="${t}" ${s}>${n?w(n):""}${e}</button>`}function bt(e,t,n){return u(e,t,n,"nav-item"+Be(O,t),O===t?'aria-current="page"':"")}function mo(){return'<span class="brand-icon"><img src="./railmate.svg" width="40" height="40" alt=""></span><span class="brand-copy"><strong>到站提醒</strong><small>RAILMATE</small></span>'}function fo(){return'<svg class="rail-graphic" viewBox="0 0 390 224" fill="none" aria-hidden="true"><path d="M8 210H190c70 0 70-90 130-90h100M126 228h130c87 0 87-158 180-158M34 190h102c56 0 61-120 141-120h126M211 245c70-14 77-47 104-60 29-14 50-17 111-17" stroke="currentColor" stroke-width="1.15"/><g fill="#f2ead8" stroke="currentColor" stroke-width="1.3"><circle cx="138" cy="190" r="5"/><circle cx="190" cy="210" r="5"/><circle cx="320" cy="120" r="5"/><circle cx="277" cy="70" r="5"/><circle cx="365" cy="70" r="5"/><circle cx="370" cy="172" r="5"/></g></svg>'}function vo(){return`<section class="hero" aria-labelledby="hero-title"><div class="hero-art" aria-hidden="true"></div>${fo()}<div class="hero-copy"><span class="hero-note"><span></span> 日本・香港鐵路</span><h1 id="hero-title">落車前，提你一聲。</h1><p>${a.region==="jp"?"用手機定位查看附近車站，接近落車站時會收到提示。":"用你設定嘅時間，喺香港搭車時提醒你。"}</p></div><div class="hero-caption" aria-hidden="true"><span>01</span><span>RAILMATE JOURNEY GUIDE</span></div></section>`}function wo(){return`<div class="region-switch" role="group" aria-label="鐵路地區">${["jp","hk"].map(e=>`<button type="button" data-action="region" data-value="${e}" aria-pressed="${a.region===e}" class="region${Be(a.region,e)}"><span aria-hidden="true" class="flag ${e}">${e==="hk"?"✿":""}</span><span>${qe[e]}</span></button>`).join("")}</div>`}function $o(e,t=!1){const n=T(e.stops[0]),i=T(e.stops.at(-1));return`<span class="line-bullet" style="--line-color:${/^#[\da-f]{6}$/i.test(e.color||"")?e.color:Jt[e.id]||"#638078"}">${w("train-front")}</span><span class="line-copy"><strong>${p(N(e))}</strong><small>${p(ye(e))}${e.tag?` · ${p(e.tag)}`:""}${t?"":` · ${e.loop?`${e.stops.length} 站環線`:`${p(n)} — ${p(i)}`}`}</small></span>`}function _e(e,t,n=""){return`<div class="step-head"><span class="step-number">${e}</span><div><h3>${t}</h3>${n?`<p>${n}</p>`:""}</div></div>`}function We(e,t,n,i,s=!1,o){return`<button type="button" class="chooser${n?" is-set":""}" data-action="pick-${e}" ${s?"disabled":""} aria-label="${p(t)}${n?`：${p(n)}`:""}">${w(i)}<span>${o?V(o):p(n||t)}</span>${w(e==="route"?"search":"chevron-down","end-icon")}</button>`}function dt(e){return e.line.loop?`${e.draft.direction===1?"外環":"內環"} · 下一站 ${T(e.stops[1])}`:`往 ${T(e.line.stops.at(e.draft.to>e.draft.from?-1:0))} 方向`}function bo(){const e=s=>{var h;const o=s==="from"?"起點":"終點",r=(h=U.station(I[s]))==null?void 0:h.stop;return`<div><span class="tiny-label">${o}</span>${u(r?`<span>${V(r)}</span>`:`揀${o}`,`pick-journey-${s}`,"map-pin",`chooser${r?" is-set":""}`,`aria-label="${p(r?`${o}：${T(r)}`:`揀${o}`)}"${U.stations.length?"":" disabled"}`)}</div>`},t=j?`<section class="journey-plan" aria-label="建議行程"><h3>建議行程 · ${j.legs.length-1} 次轉車</h3><p>按站數同轉車次數規劃，唔代表最快班次。</p><ol>${j.legs.map((s,o)=>{var c;const r=j==null?void 0:j.legs[o-1];return`<li>${r?`<span class="journey-transfer">${p(T(r.stops.at(-1)))}轉乘${p(X(s.line))}${((c=r.stops.at(-1))==null?void 0:c.name)!==s.stops[0].name?` · 喺${p(T(s.stops[0]))}上車`:""}</span>`:""}<strong>${p(X(s.line))} · ${p(dt(s))}</strong>${p(T(s.stops[0]))} → ${p(T(s.stops.at(-1)))} · ${s.stops.length-1} 段站距</li>`}).join("")}</ol></section>`:I.from&&I.to?'<p class="field-message">呢兩站暫時未能規劃，請核對所揀嘅站。</p>':"",n=j?Ht(j):void 0,i=n&&j?Mt(n.stops,{index:-1,signal:"waiting"},V,w,{transfers:n.transfers,firstLine:X(j.legs[0].line),activeEnd:n.stops.length-1}):"";return`<div class="form-step journey-picker"><h3>揀起點同終點</h3><div class="station-fields">${e("from")}${u("","journey-swap","arrow-down-up","swap icon-button",`aria-label="對調起點與終點" ${I.from&&I.to?"":"disabled"}`)}${e("to")}</div>${t}<div class="journey-options">${u("開始行程定位","journey-start","map-pin","button primary",j?"":"disabled")}${u("試玩轉車示範","journey-demo","train-front","button secondary",U.stations.length&&!(g&&!g.result)?"":"disabled")}</div>${i}</div>`}function yo(){const e=De(),{from:t,to:n}=ke(a),i=Gt[a.region].map(he).filter(x=>!!x).slice(0,4),s=e&&a.from>=0?e.loop?"":a.to>=0?`往 ${te(e,Bt(e,a)===1?e.stops.length-1:0)} 方向`:"":"",o=e&&e.loop&&a.from>=0?(a.from+e.stops.length+1)%e.stops.length:-1,r=e&&e.loop&&a.from>=0?(a.from+e.stops.length-1)%e.stops.length:-1,h=(e==null?void 0:e.id)==="x9042"?"外環 ":"",c=(e==null?void 0:e.id)==="x9042"?"內環 ":"",d=e?$e(e,a):[],m=!!(e&&d.length>1),v=!!(a.region==="jp"&&(e!=null&&e.loop)&&!ie),y=a.region==="jp",C=!!zt(e,a)&&!v,S=y&&Pe==="journey";return`<section class="card plan-card" id="plan"><div class="section-header"><div class="section-id"><span class="section-icon">${w("route")}</span><div><h2>${E?"修改提醒":"設定行程"}</h2><p>${S?"揀起點同終點，睇轉車站同乘車方向。":y?"揀路線、上車站同落車站。":"先揀路線同車站，再設定提醒時間。"}</p></div></div>${wo()}</div>
  ${E?`<div class="inline-note edit-note">${w("info")}<span>確認新設定之前，香港倒數繼續運行。</span>${u("返回倒數","discard","","text-button")}</div>`:""}
  ${y?`<div class="journey-options" role="group" aria-label="日本行程設定方式">${u("單線定位","jp-direct","","button "+(S?"secondary":"primary"),`aria-pressed="${!S}"`)}${u("規劃轉車","jp-journey","","button "+(S?"primary":"secondary"),`aria-pressed="${S}"`)}</div>${S?'<p class="journey-cover">轉車規劃現支援山手線、銀座線同丸之內線主線。其他路線可用單線定位。</p>':""}`:""}
  ${S?bo()+"</section>":`
  <div class="form-step">${_e("01","揀路線")}${We("route","搜尋路線或站名",e?`${N(e)} · ${ye(e)}`:"","search",Z!=="ready")}
    ${Z==="failed"?`<div class="field-message">未能載入站序。${u("再試一次","reload-data","","text-button")}</div>`:Z==="loading"?'<p class="field-message">載入鐵路資料中…</p>':e?`<p class="field-hint">${w("info")} ${p(e.loop?`${e.stops.length} 站環線`:`${te(e,0)} ↔ ${te(e,e.stops.length-1)}`)} · 站序不代表實際班次停站</p>`:`<div class="route-popular"><span class="tiny-label">常用路線</span><div class="chips">${i.map(x=>`<button type="button" class="chip" data-action="select-route" data-value="${p(x.id)}"><span class="chip-dot" style="--dot:${/^#[\da-f]{6}$/i.test(x.color||"")?x.color:Jt[x.id]||"#648379"}"></span>${p(N(x))}</button>`).join("")}</div></div>`}</div>
  <div class="form-step">${_e("02","揀上車站同落車站")}
    <div class="station-fields"><label>上車站${We("from","揀上車站",t,"map-pin",!e,e==null?void 0:e.stops[a.from])}</label><button type="button" aria-label="對調上車站與落車站" title="對調車站" class="swap icon-button" data-action="swap" ${m?"":"disabled"}>${w("arrow-down-up")}</button><label>落車站${We("to","揀落車站",n,"map-pin",!e||!t,e==null?void 0:e.stops[a.to])}</label></div>
    ${e!=null&&e.loop&&o!==-1?`<div class="loop"><span class="tiny-label">環線方向：跟車上顯示揀啱方向</span><div class="segmented">${u(`${h}下一站：${p(te(e,o))}`,"direction","","seg"+(!v&&a.direction===1?" active":""),`aria-pressed="${!v&&a.direction===1}" data-value="1"`)}${u(`${c}下一站：${p(te(e,r))}`,"direction","","seg"+(!v&&a.direction===-1?" active":""),`aria-pressed="${!v&&a.direction===-1}" data-value="-1"`)}</div></div>`:""}
    ${m&&!v?`<div class="trip-strip"><span class="dot-hollow"></span><b>${p(t)}</b><span class="trip-dash"></span><span>${d.length-1} 段站距</span><span class="trip-dash"></span><span class="dot-solid"></span><b>${p(n)}</b>${s?`<small>${p(s)}</small>`:""}</div>`:""}
  </div>
  ${y?`<div class="form-step gps-setup-note">${_e("03","開始手機定位","手機會用可用嘅 GPS、Wi-Fi 或流動網絡定位。乘車時請保持頁面開啟。")}
    ${m&&v?'<p class="field-message">請先揀環線方向。</p>':""}
    ${m&&!v&&!C?'<p class="field-message">此路段欠缺可用站點座標，請選其他路段。</p>':""}
    <div class="gps-setup-actions">${u("開始定位","start-gps","map-pin","button primary",C?"":"disabled")}${u("試玩山手線示範","demo","train-front","button secondary",Z==="ready"&&!(g&&!g.result)?"":"disabled")}</div></div>`:`<div class="form-step time-step">${_e("03","設定提醒時間")}
    <div class="time-controls"><div><div class="segmented mode" role="group" aria-label="到站時間輸入方式">${u("乘車需時","duration","","seg"+Be(a.mode,"duration"),`aria-pressed="${a.mode==="duration"}"`)}${u("預計到站","clock","","seg"+Be(a.mode,"clock"),`aria-pressed="${a.mode==="clock"}"`)}</div>
    ${a.mode==="duration"?`<label class="time-input"><input id="minutes" inputmode="numeric" type="number" min="1" max="720" placeholder="例如 25" value="${p(a.minutes)}" aria-label="乘車時間，分鐘"><span>分鐘</span></label>`:`<label class="time-input"><input id="clock" type="time" value="${p(a.clock)}" aria-label="預計到站時間"><span>${ve[a.region]}</span></label>`}</div>
    <div><label class="tiny-label" for="lead">提前幾耐提醒</label><select id="lead" class="full-select">${po.map(x=>`<option value="${x}" ${x===a.lead?"selected":""}>${x===0?"預計到站時間提醒":`提前 ${x} 分鐘`}</option>`).join("")}</select></div></div>
    <p class="field-hint">${w("info")} 自行按車票或官方班次輸入；本站不提供即時到站時間。</p>
    <div class="time-preview" id="time-preview"></div>
  </div><div class="form-actions"><p>${w("smartphone")} 操作期間建議保持頁面開啟。</p>${u("確認提醒","review","bell","button primary",m?"":"disabled")}</div>`}</section>`}`}function ko(){const e=g,{from:t,to:n,r:i}=ke(e.draft),s=Nt(e,Date.now()),o=s==="shown"||s==="missed";return`<section class="card monitor-card" id="plan"><div class="section-header"><div class="section-id"><span class="section-icon">${w("timer")}</span><div><h2>乘車倒數</h2><p>${p(i?`${N(i)} · ${ye(i)}`:qe[e.draft.region])}</p></div></div><span class="status-tag ${o?"finished":"running"}"><span></span>${s==="missed"?"提醒時間已過":s==="shown"?"頁內已提示":"倒數中"}</span></div>
    <div class="countdown-block ${s==="shown"?"alerted":""}"><span class="overline">目的地 ／ DESTINATION</span><h3>${p(n||"已設定的落車站")}</h3><p>${s==="missed"?"頁面可能在背景或已關閉，未能確認提示有送出。":s==="shown"?"到咗預設提醒時間，請留意車上廣播及站牌。":"距離預設提醒仲有"}</p><strong class="digits" id="countdown" aria-live="off">${o?"00:00":Et(e.alertAt-Date.now())}</strong><div class="progress" aria-hidden="true"><span id="time-progress"></span></div><div class="monitor-meta"><span>${w("bell")} <strong>${le(e.alertAt,e.startedAt,e.draft.region)}</strong> 提醒</span><span>${w("map-pin")} <strong>${le(e.arrival,e.startedAt,e.draft.region)}</strong> 預計到站</span></div><span class="count-note">${ve[e.draft.region]} · ${t?p(`${t} → ${n} · `):""}並非即時定位</span></div>
    <div class="inline-note" id="sound-warning" ${o||!b.sound||Me()?"hidden":""}>${w("volume-2")}<span>重開或重新整理網頁後，可能需要再啟用提示聲。</span>${u("試聽並啟用","test","","text-button")}</div>
    <div class="monitor-bar">${u("修改提醒","edit","settings-2","button secondary")}${u(o?"完成行程":"取消提醒",o?"finish":"confirm-cancel",o?"check":"x",o?"button primary":"button outline-danger")}</div></section>`}function we(){const e=f==null?void 0:f.plan.legs[((f==null?void 0:f.leg)??0)+1];if(e)return{line:X(e.line),board:e.stops[0],direction:dt(e)}}function Oe(e){if(!f)return e;const t=f.map.offsets[f.leg];return e.index<0?{index:-1,signal:e.signal,pendingFrom:t}:{index:t+e.index,signal:e.signal}}function en(){if(f)return f.map.offsets[f.leg]+f.plan.legs[f.leg].stops.length-1}function xo(e,t){if(!t||e.demo)return"";const n=e.tracker.stops.at(-1),i=(n==null?void 0:n.name)!==t.board.name;return`<section class="journey-change" aria-label="下一次轉車"><h3>轉車站</h3>${V(n)}<p>轉乘 <b>${p(t.line)}</b> · ${p(t.direction)}${i?`<br>請跟指示去 <b>${p(T(t.board))}</b> 上車。`:""}</p>${u("上車後開始下一段","journey-next","arrow-right","button secondary")}</section>`}function tn(e){var t;return In(e.tracker.stops,e.tracker.snapshot(),e.warning,e.demo,!e.demo&&b.sound&&!Me(),we(),(t=f==null?void 0:f.plan.legs.at(-1))==null?void 0:t.stops.at(-1))}function _o(){const e=l;Te=tn(e);const t=e.tracker.snapshot(),n=we(),i=Oe(t),s=en();Qt=e,Se=t.index,Je=t.signal;const o=e.demo&&f,r=o?`<p class="journey-segment">${p(X(e.line))} · 第 ${o.leg+1} 段／共 ${o.plan.legs.length} 段</p>`:`<p>${p(f?X(e.line):N(e.line))} · ${p(ye(e.line))}</p>`;return`<section class="card monitor-card gps-monitor${e.demo?" gps-demo":""}${o?" gps-transfer-demo":""}" id="plan"><div class="section-header"><div class="section-id"><span class="section-icon">${w(e.demo?"train-front":"map-pin")}</span><div><h2>${e.demo?f?"東京轉車示範":"山手線示範":"日本乘車定位"}</h2>${r}</div></div></div>
    <div id="gps-live" role="status" aria-live="polite" class="sr-only"></div>
    ${f&&!e.demo?`<p class="journey-segment">第 ${f.leg+1} 段／共 ${f.plan.legs.length} 段 · ${p(dt(f.plan.legs[f.leg]))}</p>`:""}
    ${e.demo?`<div class="gps-status" data-level="warn"><strong>模擬位置・唔係真實定位</strong>${o?"":"<p>每撳一次，前進一站。</p>"}</div><div class="gps-demo-toolbar">${u("模擬下一站","demo-next","arrow-down","button primary",e.canSimulate?"":`disabled${n?" hidden":""}`)}${n?u("模擬轉車","journey-next","arrow-right","button primary",e.canSimulate?"disabled hidden":""):""}${u("由頭再試","demo-restart","","button secondary")}</div>`:'<div id="gps-warning">'+tt(t,e.warning,!1,n)+"</div>"}
    ${xo(e,n)}
    <div id="gps-route">${Mt((f==null?void 0:f.map.stops)??e.tracker.stops,i,V,w,f&&s!==void 0?{transfers:f.map.transfers,firstLine:X(f.plan.legs[0].line),activeEnd:s}:void 0)}</div>
    <div id="gps-body">${Te}</div>
    <div class="monitor-bar gps-actions">${e.demo?"":u("重新定位","restart-gps","map-pin","button secondary")}${e.demo?"":u("試聽提示","test","volume-2","button secondary")}${u(e.demo?"離開示範":"結束定位","stop-gps","x","button outline-danger")}</div>
    ${e.demo?"":'<p class="gps-setup-note">請保持頁面開啟。鎖屏、切換分頁或隧道內未必有定位或提醒。</p>'}</section>`}function Qe(e,t){var H;if(l!==e)return;const n=document.querySelector("#gps-body");if(n){const q=tn(e);q!==Te&&(n.innerHTML=q,Te=q)}const i=document.querySelector('[data-action="demo-next"]');i&&(i.disabled=!e.canSimulate);const s=document.querySelector('[data-action="journey-next"]');if(e.demo&&s){const q=document.activeElement===i&&!e.canSimulate;s.disabled=e.canSimulate,s.hidden=e.canSimulate,i&&(i.hidden=!e.canSimulate),q&&s.focus({preventScroll:!0})}const o=t??e.tracker.snapshot(),r=we(),h=Oe(o),c=document.querySelector("#gps-warning");if(c){const q=tt(o,e.warning,!1,r);q!==c.innerHTML&&(c.innerHTML=q)}const d=document.querySelector("#gps-route");d&&(Se!==o.index||Je!==o.signal)&&(hn(d,h,en()),Se!==o.index&&Xe(d,h),Se=o.index,Je=o.signal);const m=document.querySelector("#gps-live"),v=T(e.tracker.stops[o.index]),y=o.signal==="confirmed"&&e.warning?Ve(e.warning,r):"",C=o.signal==="confirmed"?`${y?y+"。":""}附近車站：${v}`:((H=document.querySelector(".gps-status strong"))==null?void 0:H.textContent)||"";if(m&&m.textContent!==C&&(m.textContent=C),(o.signal==="denied"||o.signal==="unsupported")&&L(),!(t!=null&&t.alert)||e.demo||document.hidden)return;const S=T(e.tracker.stops.at(-1)),x=`${Ve(t.alert,r)}：${S}`,Y=r?`請對照站牌，轉乘${r.line}，${r.direction}。`:"請對照車內顯示或站牌。";b.sound&&at(),b.vibration&&ct(),b.voice&&lt(`${x}。${Y}`),rt(x,`${r?Y:""}按手機位置配對站序，唔代表列車已停站。`,`railmate-location-${ae(e.draft)}`)}function P(e,t,n=0){var h,c,d;const i=((h=t==null?void 0:t.legs[n])==null?void 0:h.draft)??(e?{...ne(),routeId:"x9042",from:0,to:4}:a),s=he(i.routeId),o=zt(s,i);if(!s||!o||!t&&!e&&s.loop&&!ie)return;f=t?{plan:t,leg:n,map:Ht(t)}:void 0;let r;r=new Cn({...i},s,o,e,m=>Qe(r,m)),l==null||l.clear(),l=r,e||(E=null,(g||((c=st())==null?void 0:c.draft.region)==="jp")&&(g=null,G(ue,null)),b.sound&&Ee().then(()=>Qe(r)),t||(re=[{...ne(),routeId:i.routeId,from:i.from,to:i.to,direction:i.direction},...re.filter(m=>ae(m)!==ae(i))].slice(0,6),G(Re,re))),O="plan",k(e?'[data-action="demo-next"]':'[data-action="stop-gps"]'),e?r.simulate():document.hidden?r.pause():r.open(!0),L(),(d=document.querySelector(".monitor-card"))==null||d.scrollIntoView({block:"start",behavior:"instant"})}function So(){const e=l==null?void 0:l.demo,t=!!f;if(l==null||l.clear(),l=null,f=void 0,e){const n=new URL(location.href);["yamanote","transfer"].includes(n.searchParams.get("demo")??"")&&(n.searchParams.delete("demo"),history.replaceState(history.state,"",n))}O="plan",k(`[data-action="${t?e?"journey-demo":"journey-start":e?"demo":"start-gps"}"]`),L(),e||ce("已結束本次定位。")}function yt(e){var t;l==null||l.clear(),l=null,f=void 0,Pe="direct",a=e.region==="jp"?{...ne(),routeId:e.routeId,from:e.from,to:e.to,direction:e.direction}:{...e,clock:e.mode==="clock"?"":e.clock},ie=e.region==="jp",E=(g==null?void 0:g.id)??null,O="plan",k(),L(),(t=document.querySelector(".plan-card"))==null||t.scrollIntoView({block:"nearest"})}function nn(e=!1){const t=[...re,...J.filter(o=>o.draft.region==="jp").map(o=>o.draft)],n=new Map;for(const o of t)n.has(ae(o))||n.set(ae(o),o);const s=[...[...n].map(([o,r])=>({id:o,draft:r})),...J.filter(o=>o.draft.region==="hk")].filter(o=>{const r=he(o.draft.routeId);return!!(r&&r.region===o.draft.region&&$e(r,o.draft).length>1)});return`<section class="card ${e?"recent-full":"rail-card"}"><div class="side-head"><span class="side-icon history">${w("history")}</span><div><h2>最近行程</h2>${e?"<p>重新使用之前揀過嘅路線同車站。</p>":""}</div>${!e&&s.length?u("全部","recent","chevron-right","text-button side-link"):""}</div>
    ${s.length?`<div class="recent-items">${s.slice(0,e?6:2).map(o=>{const{from:r,to:h,r:c}=ke(o.draft);return`<button type="button" class="recent-row" data-action="reuse" data-value="${p(o.id)}" data-region="${o.draft.region}"><span><b>${p(r)} → ${p(h)}</b><small>${p(c&&N(c))} · ${o.draft.region==="jp"?"日本定位":o.draft.lead?`提前 ${o.draft.lead} 分鐘`:"預計到站提醒"}</small></span>${w("chevron-right")}</button>`}).join("")}</div>`:`<div class="recent-empty"><div class="empty-icon">${w("train-front")}</div><strong>${Z==="loading"&&J.length?"載入最近行程…":"未有行程紀錄"}</strong><p>完成第一次設定後，就可以喺呢度直接重用。</p>${e?u("設定行程","plan","arrow-right","button secondary"):""}</div>`}
    ${e&&s.length?`<div class="recent-actions">${u("返回設定","plan","arrow-left","button secondary")}${u("清除最近行程","clear-recent","","button outline-danger")}</div>`:""}</section>`}function jo(){return`<aside class="side" aria-label="提醒狀態與最近行程"><section class="card rail-card status-card"><div class="side-head"><span class="side-icon">${w("bell-ring")}</span><div><h2>提醒狀態</h2><p>上車前試一試</p></div></div><div class="status-rows"><div><span>${w("bell")} 系統通知</span><button type="button" class="pill ${D==="granted"?"ok":""}" data-action="settings">${Ut[D]}</button></div><div><span>${w("volume-2")} 頁內提示聲</span><span class="status-value" id="sound-state"></span></div></div>${u("試聽提示","test","volume-2","button secondary full")}<div class="inline-note">${w("info")}<span>切換分頁、關閉頁面或鎖屏後，提醒可能延遲或無法送出。</span></div></section>
 ${nn()}<section class="legacy-box"><span class="legacy-icon">${w("map")}</span><div><h3>想用進階功能？</h3><p>地圖揀站、車票相片等進階工具仍可喺舊版使用。</p><div><a href="${Ge}" target="_blank" rel="noopener">日本舊版 ${w("arrow-up-right")}</a><a href="${Ge}hk/" target="_blank" rel="noopener">香港舊版 ${w("arrow-up-right")}</a></div></div></section></aside>`}function on(){oe.innerHTML=`<header class="topbar"><div class="wrap top-inner"><button type="button" class="brand" data-action="plan" aria-label="到站提醒首頁">${mo()}</button><nav aria-label="主導覽">${bt("行程設定","plan","compass")}${bt("最近行程","recent","history")}</nav><div class="header-actions">${u(Q==="xl"?"還原大字":"放大字體","type","","type-button",`aria-pressed="${Q==="xl"}"`)}${u("<span>提醒設定</span>","settings","settings-2","settings-button",'aria-label="提醒設定"')}</div></div></header>
  <main id="main" class="wrap"><div class="rail-meta"><span><span class="meta-dot"></span> ${O==="plan"&&fe()?"乘車模式":"鐵路出行工具"}</span>${!l&&a.region==="hk"?'<span class="region-clock" id="region-clock"></span>':""}</div>${O==="plan"?fe()?"":vo():'<div class="page-title"><span class="overline">JOURNEY HISTORY</span><h1>最近行程</h1><p>唔使由頭揀站，搵返上次嘅設定。</p></div>'}
  <div class="workspace"><div id="primary">${O==="recent"?nn(!0):l?_o():fe()?ko():yo()}</div>${jo()}</div></main>
  <footer class="wrap foot"><div><strong>到站提醒 <span>RAILMATE</span></strong><p>非鐵路營運商官方服務 · 不提供即時班次</p></div><div><button type="button" class="text-button" data-action="help">使用說明與資料來源 ${w("arrow-up-right")}</button><span class="foot-sep"></span><a href="${Ge}" target="_blank" rel="noopener">原有網站 ${w("arrow-up-right")}</a></div></footer>
  <div id="toast" class="toast" role="status" aria-live="polite" hidden></div><dialog id="modal" class="modal" aria-labelledby="modal-title"></dialog>`;const e=document.querySelector("#gps-route");e&&l&&Xe(e,Oe(l.tracker.snapshot())),de()}function de(){l&&l.check();const e=Date.now(),t=fe()&&g?g.draft.region:a.region,n=document.querySelector("#region-clock");n&&(n.textContent=`${ve[t]} ${qt(e,t)} · UTC+${t==="jp"?9:8}`);const i=document.querySelector("#sound-state");i&&(i.textContent=b.sound?Me()?"已就緒":"待啟用":"已關閉");const s=document.querySelector("#sound-warning");s&&(s.hidden=!g||!!g.result||!b.sound||Me());const o=document.querySelector("#time-preview");if(o){const r=(a.mode==="clock"?a.clock:a.minutes)!=="",h=et(a,e),c=r?"error"in h?`<p class="field-message">${p(h.error)}</p>`:`<div class="mini-time">${w("clock-3")} <span><b>${le(h.alertAt,e,a.region)}</b> 提醒 <i></i> <b>${le(h.arrival,e,a.region)}</b> 預計到站 <small>（${ve[a.region]}）</small></span></div>`:"";o.innerHTML!==c&&(o.innerHTML=c)}if(g){const r=document.querySelector("#countdown");r&&(r.textContent=Et(g.alertAt-e));const h=document.querySelector("#time-progress");h&&(h.style.width=`${Math.min(100,Math.max(0,100*(e-g.startedAt)/(g.alertAt-g.startedAt)))}%`)}}function k(e=null){var r;const t=document.activeElement,n=Qt===l?Ke(oe):null,i=n==null?void 0:n.scrollTop,s=e||(t!=null&&t.dataset.action?`[data-action="${CSS.escape(t.dataset.action)}"]${t.dataset.value?`[data-value="${CSS.escape(t.dataset.value)}"]`:""}`:t!=null&&t.id?`#${CSS.escape(t.id)}`:"");on();const o=Ke(oe);i!==void 0&&o&&o.scrollTo({top:i,behavior:"instant"}),s?(r=document.querySelector(s))==null||r.focus({preventScroll:!0}):n&&n===t&&(o==null||o.focus({preventScroll:!0}))}function ce(e){const t=document.querySelector("#toast");t.textContent=e,t.hidden=!1,clearTimeout($t),$t=window.setTimeout(()=>{t.hidden=!0},4700)}function W(e,t,n,i=""){const s=document.querySelector("#modal");if(!s.open){const o=document.activeElement;Ye=o!=null&&o.dataset.action?`[data-action="${CSS.escape(o.dataset.action)}"]`:""}return s.className=`modal ${i}`,s.innerHTML=`<div class="modal-head"><div><span class="overline">${t}</span><h2 id="modal-title">${e}</h2></div>${u("","close","x","icon-button",'aria-label="關閉視窗"')}</div>${n}`,s.open||s.showModal(),s}function B(){var t;const e=document.querySelector("#modal");e==null||e.close(),ee=null,Le=null,je=void 0,Ye&&((t=document.querySelector(Ye))==null||t.focus({preventScroll:!0}))}function ut(){const e=document.querySelector("#picker-results");if(!(!e||!ee))if(ee==="journey-from"||ee==="journey-to"){const t=ee==="journey-from"?"from":"to",n=t==="from"?"to":"from",i=U.stations.filter(s=>s.id!==I[n]&&(!se||ft(s.stop,se)));e.innerHTML=i.length?`<p class="results-count">${i.length} 個候選站</p>${i.slice(0,z).map(s=>`<button type="button" class="result-row" data-action="select-journey-${t}" data-value="${p(s.id)}"><span class="line-copy"><strong>${V(s.stop)}</strong><small>${p(s.lines.map(X).join(" · "))}</small></span>${w("chevron-right","end-icon")}</button>`).join("")}${i.length>z?u("查看更多車站","more","chevron-down","button secondary full"):""}`:'<p class="no-results">支援路線入面搵唔到呢個站。</p>'}else if(ee==="route"){const n=Ie.filter(o=>o.region===a.region).filter(o=>!se||fn({...o,aliases:[...o.aliases||[],N(o),ye(o)]},se)),i=Gt[a.region],s=o=>{const r=i.indexOf(o.id);return r===-1?99:r};n.sort((o,r)=>s(o)-s(r)||N(o).localeCompare(N(r),a.region==="jp"?"ja":"zh-HK")||o.id.localeCompare(r.id)),e.innerHTML=n.length?`<p class="results-count">${n.length} 個路段 · 同名路線可能有不同起訖</p>${n.slice(0,z).map(o=>`<button type="button" class="result-row" data-action="select-route" data-value="${p(o.id)}">${$o(o)}${w(o.id===a.routeId?"check":"chevron-right","end-icon")}</button>`).join("")}${n.length>z?u("查看更多路段","more","chevron-down","button secondary full"):""}`:'<p class="no-results">搵唔到符合嘅路線。試下用站名、營運商或較短嘅關鍵字。</p>'}else{const t=De();if(!t)return;const n=ee,s=(n==="from"?t.stops.map((o,r)=>r):vn(t,a.from,a.direction)).filter(o=>ft(t.stops[o],se));e.innerHTML=s.length?`<p class="results-count">${p(N(t))} · ${s.length} 個候選站</p>${s.slice(0,z).map(o=>`<button type="button" class="result-row" data-action="select-${n}" data-value="${o}"><span class="number-dot">${String(o+1).padStart(2,"0")}</span><span class="line-copy"><strong>${V(t.stops[o])}</strong><small>${n==="to"&&!t.loop?`往 ${p(te(t,o>a.from?t.stops.length-1:0))} 方向`:p(N(t))}</small></span>${w(a[n]===o?"check":"chevron-right","end-icon")}</button>`).join("")}${s.length>z?u("查看更多車站","more","chevron-down","button secondary full"):""}`:'<p class="no-results">搵唔到符合嘅車站。請試另一個字。</p>'}}function me(e){var n;ee=e,se="",z=35;const t={route:"搜尋路線或站名",from:"揀上車站",to:"揀落車站","journey-from":"揀起點","journey-to":"揀終點"};W(t[e],e==="route"?`${qe[a.region]}鐵路`:"沿線選站",`<label class="picker-search">${w("search")}<input id="picker-query" type="search" autocomplete="off" placeholder="${e==="route"?"例如 山手線、東京、JR":"輸入車站名稱"}" aria-label="${t[e]}"></label><div class="picker-results" id="picker-results" aria-label="搜尋結果"></div>`,"picker-modal"),ut(),(n=document.querySelector("#picker-query"))==null||n.focus()}function kt(){D=be();const e=D==="embedded"?"內嵌預覽可能禁止授權；可用下方按鈕在新分頁重試。":D==="denied"?"可喺瀏覽器網站設定解除封鎖，然後返回重試。":"只有網頁正在運作並收到可用資料，先會嘗試送出提示。",t=[["sound","頁內提示聲","短促三聲提示，請先試聽。","volume-2"],["vibration","震動","只喺有支援嘅裝置生效。","smartphone"],["voice","粵語讀出落車站","需要裝置提供粵語語音。","bell"],["gpsScreen","日本定位時嘗試保持螢幕常亮","視乎瀏覽器及電量，鎖屏後仍可能中斷定位。","zap"],["screen","香港倒數時嘗試保持螢幕常亮","視乎瀏覽器及電量，唔等於背景提醒。","zap"]].map(([i,s,o,r])=>`<label class="toggle-row">${w(r)}<span><b>${s}</b><small>${o}</small></span><input type="checkbox" id="setting-${i}" ${b[i]?"checked":""} role="switch"></label>`).join(""),n=it()?`<a class="button secondary" href="${p(new URL("./",location.href).href)}" target="_blank" rel="noopener">在新分頁開啟 ${w("arrow-up-right")}</a>`:"";W("提醒設定","裝置與權限",`<div class="settings-body"><div class="permission-box"><div><b>系統通知</b><span class="pill">${Ut[D]}</span></div><p>${e}</p><div class="modal-actions mini">${n}${D==="default"?u("要求通知權限","permission","bell","button primary"):D==="granted"?u("試送通知","test-notify","bell","button secondary"):""}</div><p id="permission-result" role="status">${p(Xt)}</p></div>${t}<p class="field-hint" id="wake-state">${(l?b.gpsScreen:b.screen)?Vt()?"螢幕常亮已啟動。":"未啟動螢幕常亮；需開始行程並獲瀏覽器允許。":""}</p>${co()?"":'<p class="field-message">未能使用本機儲存；設定可能唔會保留。</p>'}</div><div class="modal-actions">${u("試聽提示","test","volume-2","button secondary")}${u("完成","close","check","button primary")}</div>`)}function Co(){var o;const e=De();if(a.region!=="hk"||!e||$e(e,a).length<2)return;const t=Date.now(),n=et(a,t);if("error"in n){ce(n.error),(o=document.querySelector(a.mode==="clock"?"#clock":"#minutes"))==null||o.focus();return}Le=n;const{from:i,to:s}=ke(a);W("確認到站提醒","準備乘車",`<div class="review-journey"><small>${p(N(e))} · ${qe[a.region]}</small><b>${p(i)} ${w("arrow-right")} ${p(s)}</b></div><div class="review-times"><div><span>提醒時間</span><strong>${le(n.alertAt,t,a.region)}</strong></div><div><span>預計到站</span><strong>${le(n.arrival,t,a.region)}</strong></div></div><p class="field-hint">${ve[a.region]} · ${a.mode==="duration"?"時間以撳「開始倒數」嗰刻起計。":"以你輸入嘅時間為準。"}</p><div class="inline-note">${w("info")}<span>唔係即時列車位置。保持頁面開啟；鎖屏、換分頁、關閉後或會收唔到提醒。</span></div><div class="modal-actions">${u("返回修改","close","","button secondary")}${u("開始倒數","start","timer","button primary")}</div>`)}async function sn(){var e;Z="loading",k();try{const t=await fetch("./rail-data.json");if(!t.ok)throw new Error("data unavailable");const n=await t.json();if(!Array.isArray(n)||!n.length)throw new Error("invalid data");Ie=n,U=Ot(Ie),Z="ready"}catch{Z="failed"}if(!((e=document.querySelector("#modal"))!=null&&e.open)){const t=new URLSearchParams(location.search).get("demo");if(Z==="ready"&&!l&&!(g&&!g.result)){if(t==="yamanote"){P(!0);return}const n=t==="transfer"?Ft(U):void 0;if(n){Pe="journey",P(!0,n);return}}k()}}async function Mo(){const e=await Ee(),t=b.sound&&e&&at(),n=b.vibration&&ct(),i=b.voice&&lt("提示測試，請留意下一個落車站。"),s=[b.sound?t?"已播放提示聲":"未能播放聲音，請檢查瀏覽器及媒體音量":"提示聲已關閉",b.vibration?n?"已要求震動":"未能使用震動":"",b.voice?i?"已要求粵語提示":"裝置沒有可用粵語語音":""].filter(Boolean).join(" · ");de(),l&&Qe(l);const o=document.querySelector("#permission-result");o?o.textContent=s:ce(s)}function xt(e){O=e,k(),window.scrollTo({top:0,behavior:"instant"})}function L(){uo(!!(!document.hidden&&(l&&b.gpsScreen&&!l.demo&&!["denied","unsupported"].includes(l.tracker.snapshot().signal)||g&&!g.result&&b.screen)),()=>{const e=document.querySelector("#wake-state");e&&(l?b.gpsScreen:b.screen)&&(e.textContent=Vt()?"螢幕常亮已啟動。":"瀏覽器未有維持螢幕常亮。")})}function Io(e){J=[e,...J.filter(t=>t.draft.routeId!==e.draft.routeId||t.draft.from!==e.draft.from||t.draft.to!==e.draft.to||t.draft.direction!==e.draft.direction)].slice(0,6),G(Ne,J)}function Ao(){var i,s;if(a.region!=="hk")return;const e=Date.now(),t=a.mode==="clock"&&Le?Le:et(a,e);if("error"in t||t.alertAt<=e){B(),ce("提醒時間已過或設定不適用，請重新確認。");return}b.sound&&Ee();const n={id:((i=crypto.randomUUID)==null?void 0:i.call(crypto))||`${e}-${Math.random()}`,draft:{...a},startedAt:e,...t};g=n,E=null,O="plan",G(ue,n),Io(n),B(),k(),L(),(s=document.querySelector(".monitor-card"))==null||s.scrollIntoView({block:"nearest"})}function To(){var t;const e=((t=g==null?void 0:g.draft)==null?void 0:t.region)??a.region;g=null,E=null,a=ne(e),G(ue,null),B(),k(),L(),ce("已結束本次倒數。")}function He(){var s;if(de(),!g||ze||g.result)return;const e=$n(g,Date.now(),document.hidden,Ze);if(!e)return;const t=g;if(ze=!0,t.result=e,G(ue,t),e==="shown"){const o=ke(t.draft).to||"設定的落車站";b.sound&&at(),b.vibration&&ct(),b.voice&&lt(`預計接近${o}，請準備落車。`),rt(`準備落車：${o}`,"已到你設定嘅提示時間。請留意實際車站。",t.id)}const n=e==="shown"?"已到預設提醒時間，請留意車站。":"提醒時間已過，未能確認提示有送出。",i=document.querySelector("#modal[open]");if(i){const o=document.createElement("p");o.className="inline-note",o.setAttribute("role","alert"),o.textContent=n,(s=i.querySelector(".modal-head"))==null||s.after(o)}else k(),(!fe()||O==="recent")&&ce(n);L(),ze=!1}function Lo(){W("使用說明與資料來源","關於到站提醒",`<div class="help-copy"><h3>日本：用手機位置配對附近車站</h3><p>揀路線、上車站同落車站；環線要揀啱方向。瀏覽器可能使用 GPS、Wi-Fi 或流動網絡，網站唔可以選擇定位來源。位置唔夠準時，畫面會標明上次確認嘅車站。</p><p>提示只按所選路線及手機位置，無法識別列車、月台或者班次停站。快車未必站站停。請對照車內顯示、月台站牌或車票。鎖屏、切換分頁、地底或隧道可能收唔到定位；即使允許通知都唔保證有提示。</p><h3>香港：倒數提醒</h3><p>時間按香港當地計算。輸入時刻已過會顯示為翌日。呢個功能唔係手機定位。</p><h3>站點資料及私隱</h3><p>日本站序及座標承接原站整理的 <a href="https://nlftp.mlit.go.jp/ksj/gml/datalist/KsjTmplt-N02-2025.html" target="_blank" rel="noopener">日本國土交通省鐵路資料</a>（<a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>）；香港站序承接原版。手機位置只喺瀏覽器內比對，網站唔會上傳或儲存手機座標。所選路線、車站及設定存於呢部裝置。</p></div><div class="modal-actions">${u("關閉","close","check","button primary")}</div>`)}oe.addEventListener("input",e=>{const t=e.target;t.id==="picker-query"&&(se=t.value,z=35,ut()),t.id==="minutes"&&(a.minutes=t.value,de()),t.id==="clock"&&(a.clock=t.value,de())});oe.addEventListener("change",e=>{const t=e.target;if(t.id==="lead"&&(a.lead=Number(t.value),de()),t.id.startsWith("setting-")){const n=t.id.slice(8);n in At&&(b[n]=t.checked,G(nt,b),n==="sound"&&t.checked&&Ee(),L())}});oe.addEventListener("keydown",e=>{var n,i;const t=e;t.target instanceof HTMLInputElement&&t.target.id==="picker-query"&&(t.key==="ArrowDown"&&(t.preventDefault(),(n=document.querySelector(".result-row"))==null||n.focus()),t.key==="Enter"&&(t.preventDefault(),(i=document.querySelector(".result-row"))==null||i.click()))});oe.addEventListener("click",async e=>{var s,o,r,h;const t=e.target.closest("button[data-action]");if(!t||t.disabled||t.getAttribute("aria-disabled")==="true")return;const n=t.dataset.action,i=t.dataset.value??"";switch(n){case"plan":xt("plan");break;case"type":Q=Q==="large"?"xl":"large",document.documentElement.dataset.typeScale=Q,G(Ae,Q),k('[data-action="type"]');break;case"start-gps":g&&!g.result?W("改用日本定位？","今次香港倒數會結束",`<p class="dialog-copy">只能同時運行一個正式行程。開始日本定位後，香港倒數唔會再提示。</p><div class="modal-actions">${u("返回","close","","button secondary")}${u("開始日本定位","confirm-gps","map-pin","button primary")}</div>`):P(!1);break;case"confirm-gps":B(),P(!1);break;case"jp-direct":case"jp-journey":Pe=n==="jp-direct"?"direct":"journey",k(`[data-action="${n}"]`);break;case"pick-journey-from":me("journey-from");break;case"pick-journey-to":me("journey-to");break;case"select-journey-from":case"select-journey-to":{const c=n==="select-journey-from"?"from":"to",d=c==="from"?"to":"from";if(!U.station(i)||I[d]===i)break;I[c]=i,j=U.plan(I.from,I.to),B(),k(j?'[data-action="journey-start"]':`[data-action="pick-journey-${d}"]`);break}case"journey-swap":[I.from,I.to]=[I.to,I.from],j=U.plan(I.from,I.to),k();break;case"journey-start":if(!j)break;g&&!g.result?W("改用日本定位？","今次香港倒數會結束",`<p class="dialog-copy">只能同時運行一個正式行程。開始日本定位後，香港倒數唔會再提示。</p><div class="modal-actions">${u("返回","close","","button secondary")}${u("開始行程定位","confirm-journey","map-pin","button primary")}</div>`):P(!1,j);break;case"confirm-journey":j&&(B(),P(!1,j));break;case"journey-demo":{const c=Ft(U);c&&P(!0,c);break}case"journey-next":{if(!l||!f||!we())break;l.check();const c=l.tracker.snapshot();if(l.demo||c.signal==="confirmed"&&c.index===l.tracker.stops.length-1){P(l.demo,f.plan,f.leg+1);break}W("已經轉車上咗車？","開始下一段",`<p class="dialog-copy">未收到轉車站嘅可靠定位。如果你已經對照站牌、確認下一條線同方向，可以手動開始下一段。</p><div class="modal-actions">${u("繼續睇今段","close","","button secondary")}${u("已上車，開始下一段","confirm-journey-next","arrow-right","button primary")}</div>`);break}case"confirm-journey-next":l&&f&&we()&&(B(),P(l.demo,f.plan,f.leg+1));break;case"demo":P(!0);break;case"demo-next":l==null||l.simulate();break;case"demo-restart":l!=null&&l.demo&&P(!0,f==null?void 0:f.plan);break;case"rail-focus":Xe(oe,l?Oe(l.tracker.snapshot()):{index:-1},!0);break;case"restart-gps":l==null||l.open(!0),L();break;case"stop-gps":So();break;case"recent":xt("recent");break;case"settings":Xt="",kt();break;case"close":B(),k();break;case"help":Lo();break;case"region":Tt(i)&&a.region!==i&&(a=ne(i),ie=!1,k());break;case"reload-data":sn();break;case"pick-route":me("route");break;case"pick-from":me("from");break;case"pick-to":me("to");break;case"select-route":((s=he(i))==null?void 0:s.region)===a.region&&(a.routeId!==i&&(a={...a,routeId:i,from:-1,to:-1,direction:1},ie=!1),B(),k('[data-action="pick-from"]'));break;case"select-from":case"select-to":{const c=De(),d=Number(i);if(!c||!Number.isInteger(d)||d<0||d>=c.stops.length)break;n==="select-from"?(a.from=d,a.to===d&&(a.to=-1)):d!==a.from&&(a.to=d),B(),k(n==="select-from"?'[data-action="pick-to"]':a.region==="jp"?c.loop&&!ie?'[data-action="direction"]':'[data-action="start-gps"]':`[data-action="${a.mode}"]`);break}case"direction":a.direction=i==="-1"?-1:1,ie=!0,k();break;case"swap":[a.from,a.to]=[a.to,a.from],a.direction=a.direction===1?-1:1,k();break;case"more":z+=55,ut(),(o=document.querySelectorAll(".result-row")[Math.max(0,z-55)])==null||o.focus();break;case"duration":case"clock":a.mode=n,k(n==="duration"?"#minutes":"#clock");break;case"review":Co();break;case"start":Ao();break;case"confirm-cancel":W("取消今次提醒？","結束倒數",`<p class="dialog-copy">取消後，今次唔會再提示。你仍可喺最近行程重用路線。</p><div class="modal-actions">${u("保留倒數","close","","button secondary")}${u("取消提醒","finish","x","button outline-danger")}</div>`);break;case"finish":To();break;case"edit":g&&(a={...g.draft},E=g.id,k('[data-action="pick-route"]'));break;case"discard":g&&(a={...g.draft},E=null,k());break;case"reuse":{const c=t.dataset.region==="jp"?re.find(d=>ae(d)===i)??((r=J.find(d=>d.draft.region==="jp"&&ae(d.draft)===i))==null?void 0:r.draft):(h=J.find(d=>d.id===i&&d.draft.region==="hk"))==null?void 0:h.draft;c&&l&&!l.demo?(je=c,W("結束今次定位？","重用最近行程",`<p class="dialog-copy">重用其他行程會結束今次定位及提示。</p><div class="modal-actions">${u("繼續定位","close","","button secondary")}${u("結束並重用","confirm-reuse","","button outline-danger")}</div>`)):c&&yt(c);break}case"confirm-reuse":if(je){const c=je;B(),yt(c)}break;case"clear-recent":W("清除最近行程？","本機紀錄",`<p class="dialog-copy">只會清除呢部裝置嘅最近行程；已啟動嘅行程不受影響。</p><div class="modal-actions">${u("取消","close","","button secondary")}${u("清除紀錄","erase","","button outline-danger")}</div>`);break;case"erase":J=[],re=[],G(Ne,[]),G(Re,[]),B(),k(),ce("已清除最近行程。");break;case"test":Mo();break;case"permission":try{await Notification.requestPermission()}catch{}D=be(),document.querySelector("#modal[open] #permission-result")?kt():document.querySelector("#modal[open]")||k();break;case"test-notify":{const c=await rt("到站提醒測試","呢個係一則測試通知，並非列車到站。","railmate-test"),d=document.querySelector("#permission-result");d&&(d.textContent=c?"已要求顯示通知；請檢查系統通知中心。":"未能送出測試通知，請檢查裝置設定。");break}}});window.addEventListener("storage",e=>{var t;e.key===ue&&!l&&(g=Yt(),(!g||E!==(g==null?void 0:g.id))&&(E=null),g&&!E&&(a={...g.draft})),e.key===Ne&&(J=Wt()),e.key===Re&&(re=Zt()),e.key===Ae&&(Q=pe(Ae,"large")==="xl"?"xl":"large",document.documentElement.dataset.typeScale=Q),e.key===nt&&(b=Kt()),(t=document.querySelector("#modal"))!=null&&t.open||k(),L()});document.addEventListener("cancel",e=>{e.target.id==="modal"&&(e.preventDefault(),B(),k())},!0);document.addEventListener("visibilitychange",()=>{if(document.hidden){Ze=Date.now(),l==null||l.pause(),L();return}l==null||l.open(),He(),Ze=0,L()});window.addEventListener("pagehide",()=>{l==null||l.pause()});window.addEventListener("pageshow",e=>{e.persisted&&(l==null||l.open(),L())});window.addEventListener("focus",()=>{var t;const e=be();e!==D&&(D=e,(t=document.querySelector("#modal"))!=null&&t.open||k()),He()});on();sn();He();window.setInterval(He,400);L();
