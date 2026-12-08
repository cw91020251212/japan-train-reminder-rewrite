(function(){const n=document.createElement("link").relList;if(n&&n.supports&&n.supports("modulepreload"))return;for(const o of document.querySelectorAll('link[rel="modulepreload"]'))i(o);new MutationObserver(o=>{for(const s of o)if(s.type==="childList")for(const u of s.addedNodes)u.tagName==="LINK"&&u.rel==="modulepreload"&&i(u)}).observe(document,{childList:!0,subtree:!0});function t(o){const s={};return o.integrity&&(s.integrity=o.integrity),o.referrerPolicy&&(s.referrerPolicy=o.referrerPolicy),o.crossOrigin==="use-credentials"?s.credentials="include":o.crossOrigin==="anonymous"?s.credentials="omit":s.credentials="same-origin",s}function i(o){if(o.ep)return;o.ep=!0;const s=t(o);fetch(o.href,s)}})();const Fe=`<!-- @license lucide-static v0.577.0 - ISC -->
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
`,Ge=`<!-- @license lucide-static v0.577.0 - ISC -->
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
`,Ye=`<!-- @license lucide-static v0.577.0 - ISC -->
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
`,Ze=`<!-- @license lucide-static v0.577.0 - ISC -->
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
`,Qe=`<!-- @license lucide-static v0.577.0 - ISC -->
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
`,Xe=`<!-- @license lucide-static v0.577.0 - ISC -->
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
`,en=`<!-- @license lucide-static v0.577.0 - ISC -->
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
`,nn=`<!-- @license lucide-static v0.577.0 - ISC -->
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
`,tn=`<!-- @license lucide-static v0.577.0 - ISC -->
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
`,on=`<!-- @license lucide-static v0.577.0 - ISC -->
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
`,sn=`<!-- @license lucide-static v0.577.0 - ISC -->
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
`,rn=`<!-- @license lucide-static v0.577.0 - ISC -->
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
`,an=`<!-- @license lucide-static v0.577.0 - ISC -->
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
`,cn=`<!-- @license lucide-static v0.577.0 - ISC -->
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
`,ln=`<!-- @license lucide-static v0.577.0 - ISC -->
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
`,dn=`<!-- @license lucide-static v0.577.0 - ISC -->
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
`,un=`<!-- @license lucide-static v0.577.0 - ISC -->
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
`,pn=`<!-- @license lucide-static v0.577.0 - ISC -->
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
`,vn=`<!-- @license lucide-static v0.577.0 - ISC -->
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
`,hn=`<!-- @license lucide-static v0.577.0 - ISC -->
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
`,gn=`<!-- @license lucide-static v0.577.0 - ISC -->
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
`,mn=`<!-- @license lucide-static v0.577.0 - ISC -->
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
`,fn=`<!-- @license lucide-static v0.577.0 - ISC -->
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
`,wn=`<!-- @license lucide-static v0.577.0 - ISC -->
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
`,kn=`<!-- @license lucide-static v0.577.0 - ISC -->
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
`,bn=`<!-- @license lucide-static v0.577.0 - ISC -->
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
`,$n=`<!-- @license lucide-static v0.577.0 - ISC -->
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
`,yn=`<!-- @license lucide-static v0.577.0 - ISC -->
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
`,_n=`<!-- @license lucide-static v0.577.0 - ISC -->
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
`,xn=`<!-- @license lucide-static v0.577.0 - ISC -->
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
`,Sn=`<!-- @license lucide-static v0.577.0 - ISC -->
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
`,Cn=Object.assign({"/node_modules/lucide-static/icons/alarm-clock.svg":Fe,"/node_modules/lucide-static/icons/arrow-down-up.svg":Ge,"/node_modules/lucide-static/icons/arrow-down.svg":Ye,"/node_modules/lucide-static/icons/arrow-left.svg":Ze,"/node_modules/lucide-static/icons/arrow-right.svg":Qe,"/node_modules/lucide-static/icons/arrow-up-right.svg":Xe,"/node_modules/lucide-static/icons/bell-ring.svg":en,"/node_modules/lucide-static/icons/bell.svg":nn,"/node_modules/lucide-static/icons/check-circle-2.svg":tn,"/node_modules/lucide-static/icons/check.svg":on,"/node_modules/lucide-static/icons/chevron-down.svg":sn,"/node_modules/lucide-static/icons/chevron-right.svg":rn,"/node_modules/lucide-static/icons/circle-help.svg":an,"/node_modules/lucide-static/icons/clock-3.svg":cn,"/node_modules/lucide-static/icons/clock-4.svg":ln,"/node_modules/lucide-static/icons/compass.svg":dn,"/node_modules/lucide-static/icons/history.svg":un,"/node_modules/lucide-static/icons/info.svg":pn,"/node_modules/lucide-static/icons/locate-fixed.svg":vn,"/node_modules/lucide-static/icons/map-pin.svg":hn,"/node_modules/lucide-static/icons/map.svg":gn,"/node_modules/lucide-static/icons/minus.svg":mn,"/node_modules/lucide-static/icons/plus.svg":fn,"/node_modules/lucide-static/icons/search.svg":wn,"/node_modules/lucide-static/icons/settings-2.svg":kn,"/node_modules/lucide-static/icons/smartphone.svg":bn,"/node_modules/lucide-static/icons/timer.svg":$n,"/node_modules/lucide-static/icons/train-front.svg":yn,"/node_modules/lucide-static/icons/volume-2.svg":_n,"/node_modules/lucide-static/icons/x.svg":xn,"/node_modules/lucide-static/icons/zap.svg":Sn});function l(e,n=""){return(Cn[`/node_modules/lucide-static/icons/${e}.svg`]||"").replace(/<!--[\s\S]*?-->/g,"").replace(/<svg\b/,`<svg aria-hidden="true" focusable="false" class="icon ${n}"`)}const W={jp:"日本",hk:"香港"},R={jp:"日本時間",hk:"香港時間"},Mn={jp:"Asia/Tokyo",hk:"Asia/Hong_Kong"},Se={jp:9,hk:8},te=6e4,In=45e3,Ce={sound:!0,vibration:!0,voice:!1,screen:!1},ae=(e="jp")=>({region:e,routeId:"",from:-1,to:-1,direction:1,mode:"duration",minutes:"",clock:"",lead:2}),Me=e=>e==="jp"||e==="hk";function K(e){return e.normalize("NFKC").toLowerCase().replace(/[\s・·/／（）()'-]/g,"").replaceAll("綫","線")}function jn(e,n){const t=n.trim().split(/\s+/).map(K).filter(Boolean),i=[e.name,e.operator,e.id,...e.aliases||[],...e.stops.flatMap(o=>[o.name,...o.aliases||[]])].map(K);return t.every(o=>i.some(s=>s.includes(o)))}function An(e,n){const t=K(n);return[e.name,...e.aliases||[]].some(i=>K(i).includes(t))}function Tn(e,n,t){const i=e.stops.length;return n<0||n>=i?[]:e.loop?Array.from({length:i-1},(o,s)=>(n+t*(s+1)+i)%i):e.stops.map((o,s)=>s).filter(o=>o!==n).sort((o,s)=>o-s)}function Ie(e,n){return e.loop?n.direction:n.to>=n.from?1:-1}function ce(e,n){const t=e.stops.length;if(!Number.isInteger(n.from)||!Number.isInteger(n.to)||n.from<0||n.to<0||n.from===n.to||n.from>=t||n.to>=t)return[];const i=Ie(e,n),o=[e.stops[n.from]];for(let s=n.from,u=1;u<t;u++)if(s=(s+t+i)%t,o.push(e.stops[s]),s===n.to)return o;return[]}function je(e,n){return new Intl.DateTimeFormat("en-GB",{timeZone:Mn[n],hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).format(e)}function j(e,n,t){const i=u=>Math.floor((u+Se[t]*36e5)/864e5),o=i(e)-i(n);return`${o===1?"翌日 ":o>1?`+${o}日 `:""}${je(e,t)}`}function Bn(e,n,t){if(!/^\d{2}:\d{2}$/.test(e))return null;const[i,o]=e.split(":").map(Number);if(i>23||o>59)return null;const s=Se[t]*36e5,p=Math.floor((n+s)/864e5)*864e5-s+(i*60+o)*te;return p<=n?p+864e5:p}function le(e,n){let t;if(e.mode==="duration"){const o=Number(e.minutes);if(!/^\d+$/.test(e.minutes)||!Number.isInteger(o)||o<1||o>720)return{error:"請輸入 1 至 720 分鐘。"};t=n+o*te}else if(t=Bn(e.clock,n,e.region),t===null)return{error:"請輸入預計到站時間。"};if(![0,1,2,3,5,10,15].includes(e.lead))return{error:"請選擇提前提醒時間。"};const i=t-e.lead*te;return i<=n?{error:"提前時間要少過乘車時間，請調整後再試。"}:{arrival:t,alertAt:i}}function Ae(e,n){return e.result?e.result:n<e.alertAt?"waiting":n-e.alertAt>In?"late":"due"}function Ln(e,n,t,i){const o=Ae(e,n);if(o==="late")return"missed";if(!(o!=="due"||t))return i>0&&e.alertAt>=i&&n-e.alertAt>15e3?"missed":"shown"}function Te(e){const n=Math.max(0,Math.ceil(e/1e3)),t=String(n%60).padStart(2,"0"),i=Math.floor(n/60)%60,o=Math.floor(n/3600);return o>0?`${o}:${String(i).padStart(2,"0")}:${t}`:`${String(i).padStart(2,"0")}:${t}`}function qn(e){if(!e||typeof e!="object")return!1;const n=e;return Me(n.region)&&typeof n.routeId=="string"&&Number.isInteger(n.from)&&Number.isInteger(n.to)&&(n.direction===1||n.direction===-1)&&(n.mode==="duration"||n.mode==="clock")&&typeof n.minutes=="string"&&typeof n.clock=="string"&&[0,1,2,3,5,10,15].includes(n.lead)}function Be(e){if(!e||typeof e!="object")return!1;const n=e;return typeof n.id=="string"&&qn(n.draft)&&Number.isFinite(n.startedAt)&&Number.isFinite(n.arrival)&&Number.isFinite(n.alertAt)&&n.arrival>=n.alertAt&&n.alertAt>n.startedAt&&(n.result===void 0||n.result==="shown"||n.result==="missed")}const D="railmate:v1:active",J="railmate:v1:recent",de="railmate:v1:prefs";let ue=!0;try{localStorage.setItem("railmate:probe","1"),localStorage.removeItem("railmate:probe")}catch{ue=!1}const Nn=()=>ue;function pe(e,n){try{const t=localStorage.getItem(e);return t?JSON.parse(t):n}catch{return n}}function B(e,n){try{n===null?localStorage.removeItem(e):localStorage.setItem(e,JSON.stringify(n))}catch{ue=!1}}function Le(){const e=pe(D,null);return Be(e)?e:null}function qe(){const e=pe(J,[]);return Array.isArray(e)?e.filter(Be).slice(0,6):[]}function Ne(){const e=pe(de,null);return Object.fromEntries(Object.entries(Ce).map(([n,t])=>[n,typeof(e==null?void 0:e[n])=="boolean"?e[n]:t]))}function ve(){return window.self!==window.top}function O(){return!window.isSecureContext||!("Notification"in window)?"no":ve()&&Notification.permission!=="granted"?"embedded":Notification.permission}const Ee={no:"此瀏覽器不支援",embedded:"請在新分頁開啟",default:"尚未授權",denied:"已封鎖",granted:"已允許"},En="serviceWorker"in navigator&&window.isSecureContext&&!ve()?navigator.serviceWorker.register("./rail-alert-sw.js",{scope:"./"}).then(e=>e.active?e:navigator.serviceWorker.ready).catch(()=>{}):Promise.resolve(void 0);async function Re(e,n,t){if(O()!=="granted")return!1;try{const i={body:n,tag:t,icon:"./railmate-192.png"},o=await Promise.race([En,new Promise(s=>setTimeout(s,1200))]);return o!=null&&o.active?await o.showNotification(e,i):new Notification(e,i),!0}catch{return!1}}let b;function oe(){return(b==null?void 0:b.state)==="running"}async function he(){try{const e=window.AudioContext||window.webkitAudioContext;return e?(b||(b=new e),b.state!=="running"&&await b.resume(),b.state==="running"):!1}catch{return!1}}function De(){if(!b||b.state!=="running")return!1;const e=b;return[659.25,783.99,987.77].forEach((n,t)=>{const i=e.currentTime+t*.14,o=e.createOscillator(),s=e.createGain();o.type="sine",o.frequency.value=n,s.gain.setValueAtTime(.001,i),s.gain.exponentialRampToValueAtTime(.22,i+.025),s.gain.exponentialRampToValueAtTime(.001,i+.35),o.connect(s).connect(e.destination),o.start(i),o.stop(i+.37)}),!0}function Oe(){return typeof navigator.vibrate=="function"?navigator.vibrate([170,90,220]):!1}function Pe(e){if(!("speechSynthesis"in window)||!("SpeechSynthesisUtterance"in window))return!1;const n=window.speechSynthesis.getVoices().find(i=>/^(zh[-_]HK|yue)/i.test(i.lang));if(!n)return!1;const t=new SpeechSynthesisUtterance(e);return t.voice=n,t.lang=n.lang,window.speechSynthesis.cancel(),window.speechSynthesis.speak(t),!0}let f,Z=!1,be=!1;async function Rn(e,n){if(be=e,!e){f&&!f.released&&await f.release().catch(()=>{});return}if(!(!("wakeLock"in navigator)||document.hidden||Z||f&&!f.released)){Z=!0;try{f=await navigator.wakeLock.request("screen"),!be&&!f.released&&await f.release().catch(()=>{}),f.addEventListener("release",n,{once:!0})}catch{}finally{Z=!1,n()}}}function He(){return!!(f&&!f.released)}const se="https://cw91020251212.github.io/japan-train-reminder-rewrite/",P=document.querySelector("#app"),Dn=[0,1,2,3,5,10,15],ze={jp:["x9042","p1188","x9022","x9008"],hk:["hk-TWL","hk-ISL","hk-TML","hk-KTL","TWL","ISL","TML","KTL"]},On={x9042:"JR 東日本",p1188:"JR 東海",x9022:"東京地下鐵",x9008:"大阪 Metro"},Pn={x9022:"銀座線",x9008:"御堂筋線"},Ke={x9042:"#78a730",p1188:"#4c76a0",x9022:"#c7802a",x9008:"#ae4147"};let ge=[],C="loading",a=Le(),S=qe(),h=Ne(),r=a?{...a.draft}:ae(),k=null,y="plan",$e=0,Ue="",ie="",Q=!1,U=null,q=null,N="",_=35,w=O(),re=document.hidden?Date.now():0;const c=e=>String(e??"").replace(/[&<>"']/g,n=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[n]),V=(e,n)=>e===n?" active":"",M=(e,n)=>{var t;return((t=e==null?void 0:e.stops[n])==null?void 0:t.name)||""},H=e=>ge.find(n=>n.id===e),$=e=>Pn[e.id]||e.name,me=e=>On[e.id]||e.operator,F=()=>H(r.routeId),E=()=>a!==null&&k===null,z=e=>{const n=H(e.routeId);return{from:M(n,e.from),to:M(n,e.to),r:n}};function d(e,n,t="",i="",o=""){return`<button type="button" class="${i}" data-action="${n}" ${o}>${t?l(t):""}${e}</button>`}function ye(e,n,t){return d(e,n,t,"nav-item"+V(y,n),y===n?'aria-current="page"':"")}function Hn(){return'<span class="brand-icon"><img src="./railmate.svg" width="40" height="40" alt=""></span><span class="brand-copy"><strong>到站提醒</strong><small>RAILMATE</small></span>'}function zn(){return'<svg class="rail-graphic" viewBox="0 0 390 224" fill="none" aria-hidden="true"><path d="M8 210H190c70 0 70-90 130-90h100M126 228h130c87 0 87-158 180-158M34 190h102c56 0 61-120 141-120h126M211 245c70-14 77-47 104-60 29-14 50-17 111-17" stroke="currentColor" stroke-width="1.15"/><g fill="#f2ead8" stroke="currentColor" stroke-width="1.3"><circle cx="138" cy="190" r="5"/><circle cx="190" cy="210" r="5"/><circle cx="320" cy="120" r="5"/><circle cx="277" cy="70" r="5"/><circle cx="365" cy="70" r="5"/><circle cx="370" cy="172" r="5"/></g></svg>'}function Kn(){return`<section class="hero" aria-labelledby="hero-title"><div class="hero-art" aria-hidden="true"></div>${zn()}<div class="hero-copy"><span class="hero-note"><span></span> 日本・香港鐵路</span><h1 id="hero-title">落車前，提你一聲。</h1><p>揀路線、設定到站時間。<br class="phone-br"> 上車後，望一眼就知幾時準備落車。</p></div><div class="hero-caption" aria-hidden="true"><span>01</span><span>RAILMATE JOURNEY GUIDE</span></div></section>`}function Un(){return`<div class="region-switch" role="group" aria-label="鐵路地區">${["jp","hk"].map(e=>`<button type="button" data-action="region" data-value="${e}" aria-pressed="${r.region===e}" class="region${V(r.region,e)}"><span aria-hidden="true" class="flag ${e}">${e==="hk"?"✿":""}</span><span>${W[e]}</span></button>`).join("")}</div>`}function Vn(e,n=!1){var o,s;const t=((o=e.stops[0])==null?void 0:o.name)||"",i=((s=e.stops.at(-1))==null?void 0:s.name)||"";return`<span class="line-bullet" style="--line-color:${/^#[\da-f]{6}$/i.test(e.color||"")?e.color:Ke[e.id]||"#638078"}">${l("train-front")}</span><span class="line-copy"><strong>${c($(e))}</strong><small>${c(me(e))}${e.tag?` · ${c(e.tag)}`:""}${n?"":` · ${e.loop?`${e.stops.length} 站環線`:`${c(t)} — ${c(i)}`}`}</small></span>`}function X(e,n,t=""){return`<div class="step-head"><span class="step-number">${e}</span><div><h3>${n}</h3>${t?`<p>${t}</p>`:""}</div></div>`}function ee(e,n,t,i,o=!1){return`<button type="button" class="chooser${t?" is-set":""}" data-action="pick-${e}" ${o?"disabled":""} aria-label="${c(n)}${t?`：${c(t)}`:""}">${l(i)}<span>${c(t||n)}</span>${l(e==="route"?"search":"chevron-down","end-icon")}</button>`}function Wn(){var ke;const e=F(),{from:n,to:t}=z(r),i=ze[r.region].map(H).filter(m=>!!m).slice(0,4),o=e&&r.from>=0?e.loop?"":r.to>=0?`往 ${M(e,Ie(e,r)===1?e.stops.length-1:0)} 方向`:"":"",s=e&&e.loop&&r.from>=0?(r.from+e.stops.length+1)%e.stops.length:-1,u=e&&e.loop&&r.from>=0?(r.from+e.stops.length-1)%e.stops.length:-1,p=(e==null?void 0:e.id)==="x9042"?"外環 ":"",g=(e==null?void 0:e.id)==="x9042"?"內環 ":"",we=e?ce(e,r):[],Y=!!(e&&we.length>1);return`<section class="card plan-card" id="plan"><div class="section-header"><div class="section-id"><span class="section-icon">${l("route")}</span><div><h2>${k?"修改提醒":"設定行程"}</h2><p>先揀路線同車站，再設定提醒時間。</p></div></div>${Un()}</div>
  ${k?`<div class="inline-note edit-note">${l("info")}<span>確認新設定之前，原有提醒繼續運行。</span>${d("返回倒數","discard","","text-button")}</div>`:""}
  <div class="form-step">${X("01","揀路線")}${ee("route","搜尋路線或站名",e?`${$(e)} · ${me(e)}`:"","search",C!=="ready")}
    ${C==="failed"?`<div class="field-message">未能載入站序。${d("再試一次","reload-data","","text-button")}</div>`:C==="loading"?'<p class="field-message">載入鐵路資料中…</p>':e?`<p class="field-hint">${l("info")} ${c(e.loop?`${e.stops.length} 站環線`:`${e.stops[0].name} ↔ ${(ke=e.stops.at(-1))==null?void 0:ke.name}`)} · 站序不代表實際班次停站</p>`:`<div class="route-popular"><span class="tiny-label">常用路線</span><div class="chips">${i.map(m=>`<button type="button" class="chip" data-action="select-route" data-value="${c(m.id)}"><span class="chip-dot" style="--dot:${/^#[\da-f]{6}$/i.test(m.color||"")?m.color:Ke[m.id]||"#648379"}"></span>${c($(m))}</button>`).join("")}</div></div>`}</div>
  <div class="form-step">${X("02","揀上車站同落車站")}
    <div class="station-fields"><label>上車站${ee("from","揀上車站",n,"map-pin",!e)}</label><button type="button" aria-label="對調上車站與落車站" title="對調車站" class="swap icon-button" data-action="swap" ${Y?"":"disabled"}>${l("arrow-down-up")}</button><label>落車站${ee("to","揀落車站",t,"map-pin",!e||!n)}</label></div>
    ${e!=null&&e.loop&&s!==-1?`<div class="loop"><span class="tiny-label">環線方向</span><div class="segmented">${d(`${p}下一站：${c(M(e,s))}`,"direction","","seg"+(r.direction===1?" active":""),`aria-pressed="${r.direction===1}" data-value="1"`)}${d(`${g}下一站：${c(M(e,u))}`,"direction","","seg"+(r.direction===-1?" active":""),`aria-pressed="${r.direction===-1}" data-value="-1"`)}</div></div>`:""}
    ${Y?`<div class="trip-strip"><span class="dot-hollow"></span><b>${c(n)}</b><span class="trip-dash"></span><span>${we.length-1} 段站距</span><span class="trip-dash"></span><span class="dot-solid"></span><b>${c(t)}</b>${o?`<small>${c(o)}</small>`:""}</div>`:""}
  </div>
  <div class="form-step time-step">${X("03","設定提醒時間")}
    <div class="time-controls"><div><div class="segmented mode" role="group" aria-label="到站時間輸入方式">${d("乘車需時","duration","","seg"+V(r.mode,"duration"),`aria-pressed="${r.mode==="duration"}"`)}${d("預計到站","clock","","seg"+V(r.mode,"clock"),`aria-pressed="${r.mode==="clock"}"`)}</div>
    ${r.mode==="duration"?`<label class="time-input"><input id="minutes" inputmode="numeric" type="number" min="1" max="720" placeholder="例如 25" value="${c(r.minutes)}" aria-label="乘車時間，分鐘"><span>分鐘</span></label>`:`<label class="time-input"><input id="clock" type="time" value="${c(r.clock)}" aria-label="預計到站時間"><span>${R[r.region]}</span></label>`}</div>
    <div><label class="tiny-label" for="lead">提前幾耐提醒</label><select id="lead" class="full-select">${Dn.map(m=>`<option value="${m}" ${m===r.lead?"selected":""}>${m===0?"預計到站時間提醒":`提前 ${m} 分鐘`}</option>`).join("")}</select></div></div>
    <p class="field-hint">${l("info")} 自行按車票或官方班次輸入；本站不提供即時到站時間。</p>
    <div class="time-preview" id="time-preview"></div>
  </div><div class="form-actions"><p>${l("smartphone")} 操作期間建議保持頁面開啟。</p>${d("確認提醒","review","bell","button primary",Y?"":"disabled")}</div></section>`}function Jn(){const e=a,{from:n,to:t,r:i}=z(e.draft),o=Ae(e,Date.now()),s=o==="shown"||o==="missed";return`<section class="card monitor-card" id="plan"><div class="section-header"><div class="section-id"><span class="section-icon">${l("timer")}</span><div><h2>乘車倒數</h2><p>${c(i?`${$(i)} · ${me(i)}`:W[e.draft.region])}</p></div></div><span class="status-tag ${s?"finished":"running"}"><span></span>${o==="missed"?"提醒時間已過":o==="shown"?"頁內已提示":"倒數中"}</span></div>
    <div class="countdown-block ${o==="shown"?"alerted":""}"><span class="overline">目的地 ／ DESTINATION</span><h3>${c(t||"已設定的落車站")}</h3><p>${o==="missed"?"頁面可能在背景或已關閉，未能確認提示有送出。":o==="shown"?"到咗預設提醒時間，請留意車上廣播及站牌。":"距離預設提醒仲有"}</p><strong class="digits" id="countdown" aria-live="off">${s?"00:00":Te(e.alertAt-Date.now())}</strong><div class="progress" aria-hidden="true"><span id="time-progress"></span></div><div class="monitor-meta"><span>${l("bell")} <strong>${j(e.alertAt,e.startedAt,e.draft.region)}</strong> 提醒</span><span>${l("map-pin")} <strong>${j(e.arrival,e.startedAt,e.draft.region)}</strong> 預計到站</span></div><span class="count-note">${R[e.draft.region]} · ${n?c(`${n} → ${t} · `):""}並非即時定位</span></div>
    <div class="inline-note" id="sound-warning" ${s||!h.sound||oe()?"hidden":""}>${l("volume-2")}<span>重開或重新整理網頁後，可能需要再啟用提示聲。</span>${d("試聽並啟用","test","","text-button")}</div>
    <div class="monitor-bar">${d("修改提醒","edit","settings-2","button secondary")}${d(s?"完成行程":"取消提醒",s?"finish":"confirm-cancel",s?"check":"x",s?"button primary":"button outline-danger")}</div></section>`}function Ve(e=!1){const n=S.filter(t=>{const i=H(t.draft.routeId);return!!(i&&ce(i,t.draft).length>1)});return`<section class="card ${e?"recent-full":"rail-card"}"><div class="side-head"><span class="side-icon history">${l("history")}</span><div><h2>最近行程</h2>${e?"<p>重新使用之前嘅路線、起訖站同提醒設定。</p>":""}</div>${!e&&n.length?d("全部","recent","chevron-right","text-button side-link"):""}</div>
    ${n.length?`<div class="recent-items">${n.slice(0,e?6:2).map(t=>{const{from:i,to:o,r:s}=z(t.draft);return`<button type="button" class="recent-row" data-action="reuse" data-value="${c(t.id)}"><span><b>${c(i)} → ${c(o)}</b><small>${c(s&&$(s))} · ${t.draft.lead?`提前 ${t.draft.lead} 分鐘`:"預計到站提醒"}</small></span>${l("chevron-right")}</button>`}).join("")}</div>`:`<div class="recent-empty"><div class="empty-icon">${l("train-front")}</div><strong>${C==="loading"&&S.length?"載入最近行程…":"未有行程紀錄"}</strong><p>完成第一次設定後，就可以喺呢度直接重用。</p>${e?d("設定行程","plan","arrow-right","button secondary"):""}</div>`}
    ${e&&n.length?`<div class="recent-actions">${d("返回設定","plan","arrow-left","button secondary")}${d("清除最近行程","clear-recent","","button outline-danger")}</div>`:""}</section>`}function Fn(){return`<aside class="side" aria-label="提醒狀態與最近行程"><section class="card rail-card status-card"><div class="side-head"><span class="side-icon">${l("bell-ring")}</span><div><h2>提醒狀態</h2><p>上車前試一試</p></div></div><div class="status-rows"><div><span>${l("bell")} 系統通知</span><button type="button" class="pill ${w==="granted"?"ok":""}" data-action="settings">${Ee[w]}</button></div><div><span>${l("volume-2")} 頁內提示聲</span><span class="status-value" id="sound-state"></span></div></div>${d("試聽提示","test","volume-2","button secondary full")}<div class="inline-note">${l("info")}<span>切換分頁、關閉頁面或鎖屏後，提醒可能延遲或無法送出。</span></div></section>
 ${Ve()}<section class="legacy-box"><span class="legacy-icon">${l("map")}</span><div><h3>想用進階功能？</h3><p>地圖揀站、車票相片同 GPS 追蹤仍可喺舊版使用。</p><div><a href="${se}" target="_blank" rel="noopener">日本舊版 ${l("arrow-up-right")}</a><a href="${se}hk/" target="_blank" rel="noopener">香港舊版 ${l("arrow-up-right")}</a></div></div></section></aside>`}function We(){P.innerHTML=`<header class="topbar"><div class="wrap top-inner"><button type="button" class="brand" data-action="plan" aria-label="到站提醒首頁">${Hn()}</button><nav aria-label="主導覽">${ye("行程設定","plan","compass")}${ye("最近行程","recent","history")}</nav>${d("<span>提醒設定</span>","settings","settings-2","settings-button",'aria-label="提醒設定"')}</div></header>
  <main id="main" class="wrap"><div class="rail-meta"><span><span class="meta-dot"></span> ${y==="plan"&&E()?"乘車模式":"鐵路出行工具"}</span><span class="region-clock" id="region-clock"></span></div>${y==="plan"?E()?"":Kn():'<div class="page-title"><span class="overline">JOURNEY HISTORY</span><h1>最近行程</h1><p>唔使由頭揀站，搵返上次嘅設定。</p></div>'}
  <div class="workspace"><div id="primary">${y==="recent"?Ve(!0):E()?Jn():Wn()}</div>${Fn()}</div></main>
  <footer class="wrap foot"><div><strong>到站提醒 <span>RAILMATE</span></strong><p>非鐵路營運商官方服務 · 無即時班次或定位</p></div><div><button type="button" class="text-button" data-action="help">使用說明與資料來源 ${l("arrow-up-right")}</button><span class="foot-sep"></span><a href="${se}" target="_blank" rel="noopener">原有網站 ${l("arrow-up-right")}</a></div></footer>
  <div id="toast" class="toast" role="status" aria-live="polite" hidden></div><dialog id="modal" class="modal" aria-labelledby="modal-title"></dialog>`,A()}function A(){const e=Date.now(),n=E()&&a?a.draft.region:r.region,t=document.querySelector("#region-clock");t&&(t.textContent=`${R[n]} ${je(e,n)} · UTC+${n==="jp"?9:8}`);const i=document.querySelector("#sound-state");i&&(i.textContent=h.sound?oe()?"已就緒":"待啟用":"已關閉");const o=document.querySelector("#sound-warning");o&&(o.hidden=!a||!!a.result||!h.sound||oe());const s=document.querySelector("#time-preview");if(s){const u=(r.mode==="clock"?r.clock:r.minutes)!=="",p=le(r,e),g=u?"error"in p?`<p class="field-message">${c(p.error)}</p>`:`<div class="mini-time">${l("clock-3")} <span><b>${j(p.alertAt,e,r.region)}</b> 提醒 <i></i> <b>${j(p.arrival,e,r.region)}</b> 預計到站 <small>（${R[r.region]}）</small></span></div>`:"";s.innerHTML!==g&&(s.innerHTML=g)}if(a){const u=document.querySelector("#countdown");u&&(u.textContent=Te(a.alertAt-e));const p=document.querySelector("#time-progress");p&&(p.style.width=`${Math.min(100,Math.max(0,100*(e-a.startedAt)/(a.alertAt-a.startedAt)))}%`)}}function v(e=null){var i;const n=document.activeElement,t=e||(n!=null&&n.dataset.action?`[data-action="${CSS.escape(n.dataset.action)}"]${n.dataset.value?`[data-value="${CSS.escape(n.dataset.value)}"]`:""}`:n!=null&&n.id?`#${CSS.escape(n.id)}`:"");We(),t&&((i=document.querySelector(t))==null||i.focus({preventScroll:!0}))}function L(e){const n=document.querySelector("#toast");n.textContent=e,n.hidden=!1,clearTimeout($e),$e=window.setTimeout(()=>{n.hidden=!0},4700)}function T(e,n,t,i=""){const o=document.querySelector("#modal");if(!o.open){const s=document.activeElement;ie=s!=null&&s.dataset.action?`[data-action="${CSS.escape(s.dataset.action)}"]`:""}return o.className=`modal ${i}`,o.innerHTML=`<div class="modal-head"><div><span class="overline">${n}</span><h2 id="modal-title">${e}</h2></div>${d("","close","x","icon-button",'aria-label="關閉視窗"')}</div>${t}`,o.open||o.showModal(),o}function x(){var n;const e=document.querySelector("#modal");e==null||e.close(),q=null,U=null,ie&&((n=document.querySelector(ie))==null||n.focus({preventScroll:!0}))}function fe(){const e=document.querySelector("#picker-results");if(!(!e||!q))if(q==="route"){const t=ge.filter(s=>s.region===r.region).filter(s=>!N||jn(s,N)),i=ze[r.region],o=s=>{const u=i.indexOf(s.id);return u===-1?99:u};t.sort((s,u)=>o(s)-o(u)||$(s).localeCompare($(u),r.region==="jp"?"ja":"zh-HK")||s.id.localeCompare(u.id)),e.innerHTML=t.length?`<p class="results-count">${t.length} 個路段 · 同名路線可能有不同起訖</p>${t.slice(0,_).map(s=>`<button type="button" class="result-row" data-action="select-route" data-value="${c(s.id)}">${Vn(s)}${l(s.id===r.routeId?"check":"chevron-right","end-icon")}</button>`).join("")}${t.length>_?d("查看更多路段","more","chevron-down","button secondary full"):""}`:'<p class="no-results">搵唔到符合嘅路線。試下用站名、營運商或較短嘅關鍵字。</p>'}else{const n=F();if(!n)return;const t=q,o=(t==="from"?n.stops.map((s,u)=>u):Tn(n,r.from,r.direction)).filter(s=>An(n.stops[s],N));e.innerHTML=o.length?`<p class="results-count">${c($(n))} · ${o.length} 個候選站</p>${o.slice(0,_).map(s=>`<button type="button" class="result-row" data-action="select-${t}" data-value="${s}"><span class="number-dot">${String(s+1).padStart(2,"0")}</span><span class="line-copy"><strong>${c(M(n,s))}</strong><small>${t==="to"&&!n.loop?`往 ${c(M(n,s>r.from?n.stops.length-1:0))} 方向`:c($(n))}</small></span>${l(r[t]===s?"check":"chevron-right","end-icon")}</button>`).join("")}${o.length>_?d("查看更多車站","more","chevron-down","button secondary full"):""}`:'<p class="no-results">搵唔到符合嘅車站。請試另一個字。</p>'}}function ne(e){var t;q=e,N="",_=35;const n={route:"搜尋路線或站名",from:"揀上車站",to:"揀落車站"};T(n[e],e==="route"?`${W[r.region]}鐵路`:"沿線選站",`<label class="picker-search">${l("search")}<input id="picker-query" type="search" autocomplete="off" placeholder="${e==="route"?"例如 山手線、東京、JR":"輸入車站名稱"}" aria-label="${n[e]}"></label><div class="picker-results" id="picker-results" aria-label="搜尋結果"></div>`,"picker-modal"),fe(),(t=document.querySelector("#picker-query"))==null||t.focus()}function _e(){w=O();const e=w==="embedded"?"內嵌預覽可能禁止授權；可用下方按鈕在新分頁重試。":w==="denied"?"可喺瀏覽器網站設定解除封鎖，然後返回重試。":"系統通知只會在網頁有執行到計時時嘗試送出。",n=[["sound","頁內提示聲","短促三聲提示，請先試聽。","volume-2"],["vibration","震動","只喺有支援嘅裝置生效。","smartphone"],["voice","粵語讀出落車站","需要裝置提供粵語語音。","bell"],["screen","倒數時嘗試保持螢幕常亮","視乎瀏覽器權限與電量，唔等於背景提醒。","zap"]].map(([i,o,s,u])=>`<label class="toggle-row">${l(u)}<span><b>${o}</b><small>${s}</small></span><input type="checkbox" id="setting-${i}" ${h[i]?"checked":""} role="switch"></label>`).join(""),t=ve()?`<a class="button secondary" href="${c(new URL("./",location.href).href)}" target="_blank" rel="noopener">在新分頁開啟 ${l("arrow-up-right")}</a>`:"";T("提醒設定","裝置與權限",`<div class="settings-body"><div class="permission-box"><div><b>系統通知</b><span class="pill">${Ee[w]}</span></div><p>${e}</p><div class="modal-actions mini">${t}${w==="default"?d("要求通知權限","permission","bell","button primary"):w==="granted"?d("試送通知","test-notify","bell","button secondary"):""}</div><p id="permission-result" role="status">${c(Ue)}</p></div>${n}<p class="field-hint" id="wake-state">${h.screen?He()?"螢幕常亮已啟動。":"未啟動螢幕常亮；需開始倒數並獲瀏覽器允許。":""}</p>${Nn()?"":'<p class="field-message">未能使用本機儲存；設定可能唔會保留。</p>'}</div><div class="modal-actions">${d("試聽提示","test","volume-2","button secondary")}${d("完成","close","check","button primary")}</div>`)}function Gn(){var s;const e=F();if(!e||ce(e,r).length<2)return;const n=Date.now(),t=le(r,n);if("error"in t){L(t.error),(s=document.querySelector(r.mode==="clock"?"#clock":"#minutes"))==null||s.focus();return}U=t;const{from:i,to:o}=z(r);T("確認到站提醒","準備乘車",`<div class="review-journey"><small>${c($(e))} · ${W[r.region]}</small><b>${c(i)} ${l("arrow-right")} ${c(o)}</b></div><div class="review-times"><div><span>提醒時間</span><strong>${j(t.alertAt,n,r.region)}</strong></div><div><span>預計到站</span><strong>${j(t.arrival,n,r.region)}</strong></div></div><p class="field-hint">${R[r.region]} · ${r.mode==="duration"?"時間以撳「開始倒數」嗰刻起計。":"以你輸入嘅時間為準。"}</p><div class="inline-note">${l("info")}<span>唔係即時列車位置。保持頁面開啟；鎖屏、換分頁、關閉後或會收唔到提醒。</span></div><div class="modal-actions">${d("返回修改","close","","button secondary")}${d("開始倒數","start","timer","button primary")}</div>`)}async function Je(){var e;C="loading",v();try{const n=await fetch("./rail-data.json");if(!n.ok)throw new Error("data unavailable");const t=await n.json();if(!Array.isArray(t)||!t.length)throw new Error("invalid data");ge=t,C="ready"}catch{C="failed"}(e=document.querySelector("#modal"))!=null&&e.open||v()}async function Yn(){const e=await he(),n=h.sound&&e&&De(),t=h.vibration&&Oe(),i=h.voice&&Pe("提示測試，請留意下一個落車站。"),o=[h.sound?n?"已播放提示聲":"未能播放聲音，請檢查瀏覽器及媒體音量":"提示聲已關閉",h.vibration?t?"已要求震動":"未能使用震動":"",h.voice?i?"已要求粵語提示":"裝置沒有可用粵語語音":""].filter(Boolean).join(" · ");A();const s=document.querySelector("#permission-result");s?s.textContent=o:L(o)}function xe(e){y=e,v(),window.scrollTo({top:0,behavior:"instant"})}function I(){Rn(!!(a&&!a.result&&h.screen),()=>{const e=document.querySelector("#wake-state");e&&h.screen&&(e.textContent=He()?"螢幕常亮已啟動。":"瀏覽器未有維持螢幕常亮。")})}function Zn(e){S=[e,...S.filter(n=>n.draft.routeId!==e.draft.routeId||n.draft.from!==e.draft.from||n.draft.to!==e.draft.to||n.draft.direction!==e.draft.direction)].slice(0,6),B(J,S)}function Qn(){var i,o;const e=Date.now(),n=r.mode==="clock"&&U?U:le(r,e);if("error"in n||n.alertAt<=e){x(),L("提醒時間已過或設定不適用，請重新確認。");return}h.sound&&he();const t={id:((i=crypto.randomUUID)==null?void 0:i.call(crypto))||`${e}-${Math.random()}`,draft:{...r},startedAt:e,...n};a=t,k=null,y="plan",B(D,t),Zn(t),x(),v(),I(),(o=document.querySelector(".monitor-card"))==null||o.scrollIntoView({block:"nearest"})}function Xn(){var n;const e=((n=a==null?void 0:a.draft)==null?void 0:n.region)??r.region;a=null,k=null,r=ae(e),B(D,null),x(),v(),I(),L("已結束本次倒數。")}function G(){var o;if(A(),!a||Q||a.result)return;const e=Ln(a,Date.now(),document.hidden,re);if(!e)return;const n=a;if(Q=!0,n.result=e,B(D,n),e==="shown"){const s=z(n.draft).to||"設定的落車站";h.sound&&De(),h.vibration&&Oe(),h.voice&&Pe(`預計接近${s}，請準備落車。`),Re(`準備落車：${s}`,"已到你設定嘅提示時間。請留意實際車站。",n.id)}const t=e==="shown"?"已到預設提醒時間，請留意車站。":"提醒時間已過，未能確認提示有送出。",i=document.querySelector("#modal[open]");if(i){const s=document.createElement("p");s.className="inline-note",s.setAttribute("role","alert"),s.textContent=t,(o=i.querySelector(".modal-head"))==null||o.after(s)}else v(),(!E()||y==="recent")&&L(t);I(),Q=!1}function et(){T("使用說明與資料來源","關於到站提醒",`<div class="help-copy"><h3>呢個係倒數，唔係列車追蹤</h3><p>只按你輸入嘅時間提示。唔知道列車實際位置、服務班次、是否停站或轉車安排。請以列車廣播、車票及官方交通資訊為準。若不能保持頁面開啟，請另外設定手機鬧鐘。</p><h3>時間與通知</h3><p>輸入時間按乘車地區計算；已過的時刻會顯示為翌日。背景、鎖屏同關閉頁面可能阻止倒數，取得通知權限都唔會改變呢個限制。</p><h3>資料來源</h3><p>日本站序改編自舊站整理的 <a href="https://nlftp.mlit.go.jp/ksj/gml/datalist/KsjTmplt-N02-2025.html" target="_blank" rel="noopener">國土交通省 2025 鐵路資料</a>（2025-12-31 · <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>）。香港站序承接原版已收錄的港鐵路線，並分開支線，不代表最新服務。全程不要求位置或上傳行程；行程設定儲存在目前瀏覽器。</p></div><div class="modal-actions">${d("關閉","close","check","button primary")}</div>`)}P.addEventListener("input",e=>{const n=e.target;n.id==="picker-query"&&(N=n.value,_=35,fe()),n.id==="minutes"&&(r.minutes=n.value,A()),n.id==="clock"&&(r.clock=n.value,A())});P.addEventListener("change",e=>{const n=e.target;if(n.id==="lead"&&(r.lead=Number(n.value),A()),n.id.startsWith("setting-")){const t=n.id.slice(8);t in Ce&&(h[t]=n.checked,B(de,h),t==="sound"&&n.checked&&he(),I())}});P.addEventListener("keydown",e=>{var t,i;const n=e;n.target instanceof HTMLInputElement&&n.target.id==="picker-query"&&(n.key==="ArrowDown"&&(n.preventDefault(),(t=document.querySelector(".result-row"))==null||t.focus()),n.key==="Enter"&&(n.preventDefault(),(i=document.querySelector(".result-row"))==null||i.click()))});P.addEventListener("click",async e=>{var o,s,u;const n=e.target.closest("button[data-action]");if(!n||n.disabled)return;const t=n.dataset.action,i=n.dataset.value??"";switch(t){case"plan":xe("plan");break;case"recent":xe("recent");break;case"settings":Ue="",_e();break;case"close":x(),v();break;case"help":et();break;case"region":Me(i)&&r.region!==i&&(r=ae(i),v());break;case"reload-data":Je();break;case"pick-route":ne("route");break;case"pick-from":ne("from");break;case"pick-to":ne("to");break;case"select-route":((o=H(i))==null?void 0:o.region)===r.region&&(r.routeId!==i&&(r={...r,routeId:i,from:-1,to:-1,direction:1}),x(),v('[data-action="pick-from"]'));break;case"select-from":case"select-to":{const p=F(),g=Number(i);if(!p||!Number.isInteger(g)||g<0||g>=p.stops.length)break;t==="select-from"?(r.from=g,r.to===g&&(r.to=-1)):g!==r.from&&(r.to=g),x(),v(t==="select-from"?'[data-action="pick-to"]':`[data-action="${r.mode}"]`);break}case"direction":r.direction=i==="-1"?-1:1,v();break;case"swap":[r.from,r.to]=[r.to,r.from],r.direction=r.direction===1?-1:1,v();break;case"more":_+=55,fe(),(s=document.querySelectorAll(".result-row")[Math.max(0,_-55)])==null||s.focus();break;case"duration":case"clock":r.mode=t,v(t==="duration"?"#minutes":"#clock");break;case"review":Gn();break;case"start":Qn();break;case"confirm-cancel":T("取消今次提醒？","結束倒數",`<p class="dialog-copy">取消後，今次唔會再提示。你仍可喺最近行程重用路線。</p><div class="modal-actions">${d("保留倒數","close","","button secondary")}${d("取消提醒","finish","x","button outline-danger")}</div>`);break;case"finish":Xn();break;case"edit":a&&(r={...a.draft},k=a.id,v('[data-action="pick-route"]'));break;case"discard":a&&(r={...a.draft},k=null,v());break;case"reuse":{const p=S.find(g=>g.id===i);p&&(r={...p.draft,clock:p.draft.mode==="clock"?"":p.draft.clock},k=(a==null?void 0:a.id)??null,y="plan",v(),(u=document.querySelector(".plan-card"))==null||u.scrollIntoView({block:"nearest"}));break}case"clear-recent":T("清除最近行程？","本機紀錄",`<p class="dialog-copy">只會清除呢部裝置嘅最近行程；已啟動嘅倒數不受影響。</p><div class="modal-actions">${d("取消","close","","button secondary")}${d("清除紀錄","erase","","button outline-danger")}</div>`);break;case"erase":S=[],B(J,[]),x(),v(),L("已清除最近行程。");break;case"test":Yn();break;case"permission":try{await Notification.requestPermission()}catch{}w=O(),document.querySelector("#modal[open] #permission-result")?_e():document.querySelector("#modal[open]")||v();break;case"test-notify":{const p=await Re("到站提醒測試","呢個係一則測試通知，並非列車到站。","railmate-test"),g=document.querySelector("#permission-result");g&&(g.textContent=p?"已要求顯示通知；請檢查系統通知中心。":"未能送出測試通知，請檢查裝置設定。");break}}});window.addEventListener("storage",e=>{var n;e.key===D&&(a=Le(),(!a||k!==(a==null?void 0:a.id))&&(k=null),a&&!k&&(r={...a.draft})),e.key===J&&(S=qe()),e.key===de&&(h=Ne()),(n=document.querySelector("#modal"))!=null&&n.open||v(),I()});document.addEventListener("cancel",e=>{e.target.id==="modal"&&(e.preventDefault(),x(),v())},!0);document.addEventListener("visibilitychange",()=>{if(document.hidden){re=Date.now();return}G(),re=0,I()});window.addEventListener("focus",()=>{var n;const e=O();e!==w&&(w=e,(n=document.querySelector("#modal"))!=null&&n.open||v()),G()});We();Je();G();window.setInterval(G,400);I();
