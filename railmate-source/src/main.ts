import './style.css';
import {icon as i} from './icons.ts';
import {countdown, defaultPrefs, estimate, newDraft, pendingOutcome, regionName, regionTime, routeSearch, routeSlice, stateAt, stationChoices, stopSearch, timedLabel, toClock, travelDirection, validRegion, type Draft, type RailRoute, type Region, type Trip} from './core.ts';
import {activeKey, embedded, notify, permission, permissionText, playSound, prefsKey, recentKey, savedPrefs, savedRecent, savedTrip, say, screenOn, screenWake, soundReady, storageAvailable, unlockSound, vibrate, write} from './device.ts';

const OLD = 'https://cw91020251212.github.io/japan-train-reminder-rewrite/';
const app = document.querySelector<HTMLElement>('#app')!;
const leadOptions = [0,1,2,3,5,10,15];
const popular = {jp: ['x9042','p1188','x9022','x9008'], hk: ['hk-TWL','hk-ISL','hk-TML','hk-KTL','TWL','ISL','TML','KTL']};
const subNames: Record<string,string> = {x9042:'JR 東日本',p1188:'JR 東海',x9022:'東京地下鐵',x9008:'大阪 Metro'};
const titleNames: Record<string,string> = {x9022:'銀座線',x9008:'御堂筋線'};
const gradients: Record<string,string> = {x9042:'#78a730',p1188:'#4c76a0',x9022:'#c7802a',x9008:'#ae4147'};
let routes: RailRoute[] = [];
let dataState: 'loading' | 'ready' | 'failed' = 'loading';
let trip = savedTrip();
let recent = savedRecent();
let prefs = savedPrefs();
let draft = trip ? {...trip.draft} : newDraft();
let replacement: string | null = null;
let page: 'plan' | 'recent' = 'plan';
let toastTimer = 0;
let permissionResult = '';
let focusBack = '';
let processing = false;
let confirmTime: {arrival: number; alertAt: number} | null = null;
let pickerMode: 'route' | 'from' | 'to' | null = null;
let pickerQuery = '';
let selectedCount = 35;
let checkedPermissions = permission();
let hiddenAt = document.hidden ? Date.now() : 0;
const h = (value: unknown) => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
const S = (a: string, b: string) => a === b ? ' active' : '';
const stopName = (line: RailRoute | undefined, index: number) => line?.stops[index]?.name || '';
const routeById = (id: string) => routes.find(r => r.id === id);
const lineName = (r: RailRoute) => titleNames[r.id] || r.name;
const company = (r: RailRoute) => subNames[r.id] || r.operator;
const currentRoute = () => routeById(draft.routeId);
const currentTrip = () => trip !== null && replacement === null;
const summary = (d: Draft) => {const r = routeById(d.routeId); return {from: stopName(r,d.from), to: stopName(r,d.to), r};};

function action(label: string, act: string, glyph = '', cls = '', extra = '') {
  return `<button type="button" class="${cls}" data-action="${act}" ${extra}>${glyph ? i(glyph) : ''}${label}</button>`;
}
function nav(label: string, name: string, glyph: string) {
  return action(label,name,glyph,'nav-item' + S(page,name), page === name ? 'aria-current="page"' : '');
}
function brand() {return `<span class="brand-icon"><img src="${import.meta.env.BASE_URL}railmate.svg" width="40" height="40" alt=""></span><span class="brand-copy"><strong>到站提醒</strong><small>RAILMATE</small></span>`;}
function svgRoute() {
  return `<svg class="rail-graphic" viewBox="0 0 390 224" fill="none" aria-hidden="true"><path d="M8 210H190c70 0 70-90 130-90h100M126 228h130c87 0 87-158 180-158M34 190h102c56 0 61-120 141-120h126M211 245c70-14 77-47 104-60 29-14 50-17 111-17" stroke="currentColor" stroke-width="1.15"/><g fill="#f2ead8" stroke="currentColor" stroke-width="1.3"><circle cx="138" cy="190" r="5"/><circle cx="190" cy="210" r="5"/><circle cx="320" cy="120" r="5"/><circle cx="277" cy="70" r="5"/><circle cx="365" cy="70" r="5"/><circle cx="370" cy="172" r="5"/></g></svg>`;
}
function hero() {
  return `<section class="hero" aria-labelledby="hero-title"><div class="hero-art" aria-hidden="true"></div>${svgRoute()}<div class="hero-copy"><span class="hero-note"><span></span> 日本・香港鐵路</span><h1 id="hero-title">落車前，提你一聲。</h1><p>揀路線、設定到站時間。<br class="phone-br"> 上車後，望一眼就知幾時準備落車。</p></div><div class="hero-caption" aria-hidden="true"><span>01</span><span>RAILMATE JOURNEY GUIDE</span></div></section>`;
}
function switchRegion() {
  return `<div class="region-switch" role="group" aria-label="鐵路地區">${(['jp','hk'] as Region[]).map(r => `<button type="button" data-action="region" data-value="${r}" aria-pressed="${draft.region===r}" class="region${S(draft.region,r)}"><span aria-hidden="true" class="flag ${r}">${r==='hk'?'✿':''}</span><span>${regionName[r]}</span></button>`).join('')}</div>`;
}
function routePreview(r: RailRoute, compact = false) {
  const first = r.stops[0]?.name || '';
  const last = r.stops.at(-1)?.name || '';
  return `<span class="line-bullet" style="--line-color:${/^#[\da-f]{6}$/i.test(r.color || '') ? r.color : (gradients[r.id] || '#638078')}">${i('train-front')}</span><span class="line-copy"><strong>${h(lineName(r))}</strong><small>${h(company(r))}${r.tag ? ` · ${h(r.tag)}` : ''}${compact ? '' : ` · ${r.loop ? `${r.stops.length} 站環線` : `${h(first)} — ${h(last)}`}`}</small></span>`;
}
function step(num: string, title: string, desc = '') {
  return `<div class="step-head"><span class="step-number">${num}</span><div><h3>${title}</h3>${desc ? `<p>${desc}</p>` : ''}</div></div>`;
}
function chooser(type: 'route'|'from'|'to', label: string, value: string, glyph: string, disabled = false) {
  return `<button type="button" class="chooser${value?' is-set':''}" data-action="pick-${type}" ${disabled?'disabled':''} aria-label="${h(label)}${value?`：${h(value)}`:''}">${i(glyph)}<span>${value ? h(value) : h(label)}</span>${i(type === 'route' ? 'search' : 'chevron-down','end-icon')}</button>`;
}
function setup() {
  const line = currentRoute(); const {from,to} = summary(draft);
  const entries = popular[draft.region].map(routeById).filter((r): r is RailRoute => Boolean(r)).slice(0,4);
  const direction = line && draft.from >= 0 ? (line.loop ? '' : draft.to >= 0 ? `往 ${stopName(line,travelDirection(line,draft) === 1 ? line.stops.length-1 : 0)} 方向` : '') : '';
  const next = line && line.loop && draft.from >= 0 ? (draft.from + line.stops.length + 1) % line.stops.length : -1;
  const reverseNext = line && line.loop && draft.from >= 0 ? (draft.from + line.stops.length - 1) % line.stops.length : -1;
  const outer = line?.id === 'x9042' ? '外環 ' : '';
  const inner = line?.id === 'x9042' ? '內環 ' : '';
  const path = line ? routeSlice(line,draft) : [];
  const ready = Boolean(line && path.length > 1);
  return `<section class="card plan-card" id="plan"><div class="section-header"><div class="section-id"><span class="section-icon">${i('route')}</span><div><h2>${replacement ? '修改提醒' : '設定行程'}</h2><p>先揀路線同車站，再設定提醒時間。</p></div></div>${switchRegion()}</div>
  ${replacement ? `<div class="inline-note edit-note">${i('info')}<span>確認新設定之前，原有提醒繼續運行。</span>${action('返回倒數','discard','','text-button')}</div>` : ''}
  <div class="form-step">${step('01','揀路線')}${chooser('route','搜尋路線或站名',line?`${lineName(line)} · ${company(line)}`:'','search',dataState !== 'ready')}
    ${dataState === 'failed' ? `<div class="field-message">未能載入站序。${action('再試一次','reload-data','','text-button')}</div>` : dataState === 'loading' ? '<p class="field-message">載入鐵路資料中…</p>' : line ? `<p class="field-hint">${i('info')} ${h(line.loop ? `${line.stops.length} 站環線` : `${line.stops[0].name} ↔ ${line.stops.at(-1)?.name}`)} · 站序不代表實際班次停站</p>` : `<div class="route-popular"><span class="tiny-label">常用路線</span><div class="chips">${entries.map(r => `<button type="button" class="chip" data-action="select-route" data-value="${h(r.id)}"><span class="chip-dot" style="--dot:${/^#[\da-f]{6}$/i.test(r.color || '') ? r.color : gradients[r.id] || '#648379'}"></span>${h(lineName(r))}</button>`).join('')}</div></div>`}</div>
  <div class="form-step">${step('02','揀上車站同落車站')}
    <div class="station-fields"><label>上車站${chooser('from','揀上車站',from,'map-pin',!line)}</label><button type="button" aria-label="對調上車站與落車站" title="對調車站" class="swap icon-button" data-action="swap" ${!ready?'disabled':''}>${i('arrow-down-up')}</button><label>落車站${chooser('to','揀落車站',to,'map-pin',!line || !from)}</label></div>
    ${line?.loop && next !== -1 ? `<div class="loop"><span class="tiny-label">環線方向</span><div class="segmented">${action(`${outer}下一站：${h(stopName(line,next))}`,'direction','','seg'+(draft.direction===1?' active':''),`aria-pressed="${draft.direction===1}" data-value="1"`)}${action(`${inner}下一站：${h(stopName(line,reverseNext))}`,'direction','','seg'+(draft.direction===-1?' active':''),`aria-pressed="${draft.direction===-1}" data-value="-1"`)}</div></div>` : ''}
    ${ready ? `<div class="trip-strip"><span class="dot-hollow"></span><b>${h(from)}</b><span class="trip-dash"></span><span>${path.length-1} 段站距</span><span class="trip-dash"></span><span class="dot-solid"></span><b>${h(to)}</b>${direction ? `<small>${h(direction)}</small>` : ''}</div>` : ''}
  </div>
  <div class="form-step time-step">${step('03','設定提醒時間')}
    <div class="time-controls"><div><div class="segmented mode" role="group" aria-label="到站時間輸入方式">${action('乘車需時','duration','','seg'+S(draft.mode,'duration'),`aria-pressed="${draft.mode==='duration'}"`)}${action('預計到站','clock','','seg'+S(draft.mode,'clock'),`aria-pressed="${draft.mode==='clock'}"`)}</div>
    ${draft.mode === 'duration' ? `<label class="time-input"><input id="minutes" inputmode="numeric" type="number" min="1" max="720" placeholder="例如 25" value="${h(draft.minutes)}" aria-label="乘車時間，分鐘"><span>分鐘</span></label>` : `<label class="time-input"><input id="clock" type="time" value="${h(draft.clock)}" aria-label="預計到站時間"><span>${regionTime[draft.region]}</span></label>`}</div>
    <div><label class="tiny-label" for="lead">提前幾耐提醒</label><select id="lead" class="full-select">${leadOptions.map(m=>`<option value="${m}" ${m===draft.lead?'selected':''}>${m === 0 ? '預計到站時間提醒' : `提前 ${m} 分鐘`}</option>`).join('')}</select></div></div>
    <p class="field-hint">${i('info')} 自行按車票或官方班次輸入；本站不提供即時到站時間。</p>
    <div class="time-preview" id="time-preview"></div>
  </div><div class="form-actions"><p>${i('smartphone')} 操作期間建議保持頁面開啟。</p>${action('確認提醒','review','bell','button primary',!ready?'disabled':'')}</div></section>`;
}
function monitoring() {
  const t = trip!; const {from,to,r} = summary(t.draft);
  const phase = stateAt(t,Date.now()); const done = phase==='shown' || phase==='missed';
  return `<section class="card monitor-card" id="plan"><div class="section-header"><div class="section-id"><span class="section-icon">${i('timer')}</span><div><h2>乘車倒數</h2><p>${h(r?`${lineName(r)} · ${company(r)}`:regionName[t.draft.region])}</p></div></div><span class="status-tag ${done?'finished':'running'}"><span></span>${phase==='missed'?'提醒時間已過':phase==='shown'?'頁內已提示':'倒數中'}</span></div>
    <div class="countdown-block ${phase==='shown'?'alerted':''}"><span class="overline">目的地 ／ DESTINATION</span><h3>${h(to || '已設定的落車站')}</h3><p>${phase==='missed'?'頁面可能在背景或已關閉，未能確認提示有送出。':phase==='shown'?'到咗預設提醒時間，請留意車上廣播及站牌。':'距離預設提醒仲有'}</p><strong class="digits" id="countdown" aria-live="off">${done?'00:00':countdown(t.alertAt-Date.now())}</strong><div class="progress" aria-hidden="true"><span id="time-progress"></span></div><div class="monitor-meta"><span>${i('bell')} <strong>${timedLabel(t.alertAt,t.startedAt,t.draft.region)}</strong> 提醒</span><span>${i('map-pin')} <strong>${timedLabel(t.arrival,t.startedAt,t.draft.region)}</strong> 預計到站</span></div><span class="count-note">${regionTime[t.draft.region]} · ${from?h(`${from} → ${to} · `):''}並非即時定位</span></div>
    <div class="inline-note" id="sound-warning" ${done || !prefs.sound || soundReady()?'hidden':''}>${i('volume-2')}<span>重開或重新整理網頁後，可能需要再啟用提示聲。</span>${action('試聽並啟用','test','','text-button')}</div>
    <div class="monitor-bar">${action('修改提醒','edit','settings-2','button secondary')}${action(done?'完成行程':'取消提醒',done?'finish':'confirm-cancel',done?'check':'x',done?'button primary':'button outline-danger')}</div></section>`;
}
function recentPanel(full = false) {
  const valid = recent.filter(t => {const r = routeById(t.draft.routeId); return Boolean(r && routeSlice(r,t.draft).length > 1);});
  return `<section class="card ${full?'recent-full':'rail-card'}"><div class="side-head"><span class="side-icon history">${i('history')}</span><div><h2>最近行程</h2>${full?'<p>重新使用之前嘅路線、起訖站同提醒設定。</p>':''}</div>${!full && valid.length ? action('全部','recent','chevron-right','text-button side-link') : ''}</div>
    ${valid.length ? `<div class="recent-items">${valid.slice(0,full?6:2).map(t=>{const {from,to,r}=summary(t.draft);return `<button type="button" class="recent-row" data-action="reuse" data-value="${h(t.id)}"><span><b>${h(from)} → ${h(to)}</b><small>${h(r && lineName(r))} · ${t.draft.lead ? `提前 ${t.draft.lead} 分鐘` : '預計到站提醒'}</small></span>${i('chevron-right')}</button>`;}).join('')}</div>` : `<div class="recent-empty"><div class="empty-icon">${i('train-front')}</div><strong>${dataState==='loading' && recent.length ? '載入最近行程…' : '未有行程紀錄'}</strong><p>完成第一次設定後，就可以喺呢度直接重用。</p>${full?action('設定行程','plan','arrow-right','button secondary'):''}</div>`}
    ${full && valid.length ? `<div class="recent-actions">${action('返回設定','plan','arrow-left','button secondary')}${action('清除最近行程','clear-recent','','button outline-danger')}</div>` : ''}</section>`;
}
function rightRail() {
 return `<aside class="side" aria-label="提醒狀態與最近行程"><section class="card rail-card status-card"><div class="side-head"><span class="side-icon">${i('bell-ring')}</span><div><h2>提醒狀態</h2><p>上車前試一試</p></div></div><div class="status-rows"><div><span>${i('bell')} 系統通知</span><button type="button" class="pill ${checkedPermissions==='granted'?'ok':''}" data-action="settings">${permissionText[checkedPermissions]}</button></div><div><span>${i('volume-2')} 頁內提示聲</span><span class="status-value" id="sound-state"></span></div></div>${action('試聽提示','test','volume-2','button secondary full')}<div class="inline-note">${i('info')}<span>切換分頁、關閉頁面或鎖屏後，提醒可能延遲或無法送出。</span></div></section>
 ${recentPanel()}<section class="legacy-box"><span class="legacy-icon">${i('map')}</span><div><h3>想用進階功能？</h3><p>地圖揀站、車票相片同 GPS 追蹤仍可喺舊版使用。</p><div><a href="${OLD}" target="_blank" rel="noopener">日本舊版 ${i('arrow-up-right')}</a><a href="${OLD}hk/" target="_blank" rel="noopener">香港舊版 ${i('arrow-up-right')}</a></div></div></section></aside>`;
}
function frame() {
 app.innerHTML = `<header class="topbar"><div class="wrap top-inner"><button type="button" class="brand" data-action="plan" aria-label="到站提醒首頁">${brand()}</button><nav aria-label="主導覽">${nav('行程設定','plan','compass')}${nav('最近行程','recent','history')}</nav>${action('<span>提醒設定</span>','settings','settings-2','settings-button','aria-label="提醒設定"')}</div></header>
  <main id="main" class="wrap"><div class="rail-meta"><span><span class="meta-dot"></span> ${page==='plan' && currentTrip() ? '乘車模式' : '鐵路出行工具'}</span><span class="region-clock" id="region-clock"></span></div>${page === 'plan' ? (currentTrip() ? '' : hero()) : `<div class="page-title"><span class="overline">JOURNEY HISTORY</span><h1>最近行程</h1><p>唔使由頭揀站，搵返上次嘅設定。</p></div>`}
  <div class="workspace"><div id="primary">${page==='recent'?recentPanel(true):currentTrip()?monitoring():setup()}</div>${rightRail()}</div></main>
  <footer class="wrap foot"><div><strong>到站提醒 <span>RAILMATE</span></strong><p>非鐵路營運商官方服務 · 無即時班次或定位</p></div><div><button type="button" class="text-button" data-action="help">使用說明與資料來源 ${i('arrow-up-right')}</button><span class="foot-sep"></span><a href="${OLD}" target="_blank" rel="noopener">原有網站 ${i('arrow-up-right')}</a></div></footer>
  <div id="toast" class="toast" role="status" aria-live="polite" hidden></div><dialog id="modal" class="modal" aria-labelledby="modal-title"></dialog>`;
  updateReadouts();
}
function updateReadouts() {
 const now=Date.now(); const region=currentTrip() && trip ? trip.draft.region:draft.region;
 const clock=document.querySelector('#region-clock'); if(clock) clock.textContent=`${regionTime[region]} ${toClock(now,region)} · UTC+${region==='jp'?9:8}`;
 const sound=document.querySelector('#sound-state'); if(sound) sound.textContent=prefs.sound?(soundReady()?'已就緒':'待啟用'):'已關閉';
 const soundWarning=document.querySelector<HTMLElement>('#sound-warning'); if(soundWarning) soundWarning.hidden=!trip || Boolean(trip.result) || !prefs.sound || soundReady();
 const time=document.querySelector('#time-preview'); if(time) {
  const show=(draft.mode==='clock' ? draft.clock : draft.minutes) !== '';
  const result=estimate(draft,now);
  const markup=!show?'': 'error' in result ? `<p class="field-message">${h(result.error)}</p>`:`<div class="mini-time">${i('clock-3')} <span><b>${timedLabel(result.alertAt,now,draft.region)}</b> 提醒 <i></i> <b>${timedLabel(result.arrival,now,draft.region)}</b> 預計到站 <small>（${regionTime[draft.region]}）</small></span></div>`;
  if(time.innerHTML!==markup)time.innerHTML=markup;
 }
 if (trip) {
  const display=document.querySelector('#countdown'); if(display)display.textContent=countdown(trip.alertAt-now);
  const progress=document.querySelector<HTMLElement>('#time-progress'); if(progress)progress.style.width=`${Math.min(100,Math.max(0,100*(now-trip.startedAt)/(trip.alertAt-trip.startedAt)))}%`;
 }
}
function repaint(focus: string | null = null) {
 const active=document.activeElement as HTMLElement | null;
 const desc=focus || (active?.dataset.action?`[data-action="${CSS.escape(active.dataset.action)}"]${active.dataset.value?`[data-value="${CSS.escape(active.dataset.value)}"]`:''}`:active?.id?`#${CSS.escape(active.id)}`:'');
 frame();
 if(desc) document.querySelector<HTMLElement>(desc)?.focus({preventScroll:true});
}
function toast(text: string) { const el=document.querySelector<HTMLElement>('#toast')!; el.textContent=text; el.hidden=false; clearTimeout(toastTimer); toastTimer=window.setTimeout(()=>{el.hidden=true;},4700); }
function modal(title: string, kicker: string, body: string, extra = '') {
 const d=document.querySelector<HTMLDialogElement>('#modal')!;
 if(!d.open) {const node=document.activeElement as HTMLElement | null;focusBack=node?.dataset.action?`[data-action="${CSS.escape(node.dataset.action)}"]`:'';}
 d.className=`modal ${extra}`;
 d.innerHTML=`<div class="modal-head"><div><span class="overline">${kicker}</span><h2 id="modal-title">${title}</h2></div>${action('','close','x','icon-button','aria-label="關閉視窗"')}</div>${body}`;
 if(!d.open)d.showModal();
 return d;
}
function closeModal() {
 const d=document.querySelector<HTMLDialogElement>('#modal'); d?.close(); pickerMode=null; confirmTime=null;
 if(focusBack)document.querySelector<HTMLElement>(focusBack)?.focus({preventScroll:true});
}
function results() {
 const list=document.querySelector('#picker-results'); if(!list || !pickerMode)return;
 if(pickerMode==='route') {
  const regionRoutes=routes.filter(r=>r.region===draft.region);
  const hits=regionRoutes.filter(r=>!pickerQuery || routeSearch(r,pickerQuery));
  const ordering=popular[draft.region]; const rank=(r: RailRoute) => {const n=ordering.indexOf(r.id);return n===-1?99:n;};
  hits.sort((a,b)=>rank(a)-rank(b)||lineName(a).localeCompare(lineName(b),draft.region==='jp'?'ja':'zh-HK')||a.id.localeCompare(b.id));
  list.innerHTML=hits.length?`<p class="results-count">${hits.length} 個路段 · 同名路線可能有不同起訖</p>${hits.slice(0,selectedCount).map(r=>`<button type="button" class="result-row" data-action="select-route" data-value="${h(r.id)}">${routePreview(r)}${i(r.id===draft.routeId?'check':'chevron-right','end-icon')}</button>`).join('')}${hits.length>selectedCount?action('查看更多路段','more','chevron-down','button secondary full'):''}`:'<p class="no-results">搵唔到符合嘅路線。試下用站名、營運商或較短嘅關鍵字。</p>';
 }else{
  const line=currentRoute(); if(!line)return;
  const k=pickerMode;
  const options=k==='from'?line.stops.map((_,index)=>index):stationChoices(line,draft.from,draft.direction);
  const hits=options.filter(n=>stopSearch(line.stops[n],pickerQuery));
  list.innerHTML=hits.length?`<p class="results-count">${h(lineName(line))} · ${hits.length} 個候選站</p>${hits.slice(0,selectedCount).map(n=>`<button type="button" class="result-row" data-action="select-${k}" data-value="${n}"><span class="number-dot">${String(n+1).padStart(2,'0')}</span><span class="line-copy"><strong>${h(stopName(line,n))}</strong><small>${k==='to'&&!line.loop ? `往 ${h(stopName(line,n>draft.from?line.stops.length-1:0))} 方向` : h(lineName(line))}</small></span>${i(draft[k]===n?'check':'chevron-right','end-icon')}</button>`).join('')}${hits.length>selectedCount?action('查看更多車站','more','chevron-down','button secondary full'):''}`:'<p class="no-results">搵唔到符合嘅車站。請試另一個字。</p>';
 }
}
function openPicker(k: 'route'|'from'|'to') {
 pickerMode=k; pickerQuery=''; selectedCount=35;
 const title={route:'搜尋路線或站名',from:'揀上車站',to:'揀落車站'};
 modal(title[k],k==='route'?`${regionName[draft.region]}鐵路`:'沿線選站',`<label class="picker-search">${i('search')}<input id="picker-query" type="search" autocomplete="off" placeholder="${k==='route'?'例如 山手線、東京、JR':'輸入車站名稱'}" aria-label="${title[k]}"></label><div class="picker-results" id="picker-results" aria-label="搜尋結果"></div>`,'picker-modal');
 results(); document.querySelector<HTMLInputElement>('#picker-query')?.focus();
}
function openSettings() {
 checkedPermissions=permission();
 const explain=checkedPermissions==='embedded'?'內嵌預覽可能禁止授權；可用下方按鈕在新分頁重試。':checkedPermissions==='denied'?'可喺瀏覽器網站設定解除封鎖，然後返回重試。':'系統通知只會在網頁有執行到計時時嘗試送出。';
 const toggles = ([['sound','頁內提示聲','短促三聲提示，請先試聽。','volume-2'],['vibration','震動','只喺有支援嘅裝置生效。','smartphone'],['voice','粵語讀出落車站','需要裝置提供粵語語音。','bell'],['screen','倒數時嘗試保持螢幕常亮','視乎瀏覽器權限與電量，唔等於背景提醒。','zap']] as const).map(([key, title, desc, glyph])=>`<label class="toggle-row">${i(glyph)}<span><b>${title}</b><small>${desc}</small></span><input type="checkbox" id="setting-${key}" ${prefs[key]?'checked':''} role="switch"></label>`).join('');
 const newTab=embedded()?`<a class="button secondary" href="${h(new URL(import.meta.env.BASE_URL,location.href).href)}" target="_blank" rel="noopener">在新分頁開啟 ${i('arrow-up-right')}</a>`:'';
 modal('提醒設定','裝置與權限',`<div class="settings-body"><div class="permission-box"><div><b>系統通知</b><span class="pill">${permissionText[checkedPermissions]}</span></div><p>${explain}</p><div class="modal-actions mini">${newTab}${checkedPermissions==='default'?action('要求通知權限','permission','bell','button primary'):checkedPermissions==='granted'?action('試送通知','test-notify','bell','button secondary'):''}</div><p id="permission-result" role="status">${h(permissionResult)}</p></div>${toggles}<p class="field-hint" id="wake-state">${prefs.screen ? (screenOn() ? '螢幕常亮已啟動。' : '未啟動螢幕常亮；需開始倒數並獲瀏覽器允許。') : ''}</p>${!storageAvailable()?'<p class="field-message">未能使用本機儲存；設定可能唔會保留。</p>':''}</div><div class="modal-actions">${action('試聽提示','test','volume-2','button secondary')}${action('完成','close','check','button primary')}</div>`);
}
function review() {
 const r=currentRoute(); if(!r||routeSlice(r,draft).length<2)return;
 const now=Date.now(); const times=estimate(draft,now);
 if('error' in times){toast(times.error);document.querySelector<HTMLElement>(draft.mode==='clock'?'#clock':'#minutes')?.focus();return;}
 confirmTime=times;
 const {from,to}=summary(draft);
 modal('確認到站提醒','準備乘車',`<div class="review-journey"><small>${h(lineName(r))} · ${regionName[draft.region]}</small><b>${h(from)} ${i('arrow-right')} ${h(to)}</b></div><div class="review-times"><div><span>提醒時間</span><strong>${timedLabel(times.alertAt,now,draft.region)}</strong></div><div><span>預計到站</span><strong>${timedLabel(times.arrival,now,draft.region)}</strong></div></div><p class="field-hint">${regionTime[draft.region]} · ${draft.mode==='duration'?'時間以撳「開始倒數」嗰刻起計。':'以你輸入嘅時間為準。'}</p><div class="inline-note">${i('info')}<span>唔係即時列車位置。保持頁面開啟；鎖屏、換分頁、關閉後或會收唔到提醒。</span></div><div class="modal-actions">${action('返回修改','close','','button secondary')}${action('開始倒數','start','timer','button primary')}</div>`);
}
async function loadData() {
 dataState='loading'; repaint();
 try {
  const resp=await fetch(`${import.meta.env.BASE_URL}rail-data.json`); if(!resp.ok)throw new Error('data unavailable');
  const payload: unknown = await resp.json(); if(!Array.isArray(payload)||!payload.length)throw new Error('invalid data');
  routes=payload as RailRoute[]; dataState='ready';
 } catch{dataState='failed';}
 if(!document.querySelector<HTMLDialogElement>('#modal')?.open)repaint();
}
async function testSound() {
 const unlocked=await unlockSound();
 const played=prefs.sound && unlocked && playSound();
 const buzzing=prefs.vibration && vibrate();
 const spoken=prefs.voice && say('提示測試，請留意下一個落車站。');
 const msg=[prefs.sound?(played?'已播放提示聲':'未能播放聲音，請檢查瀏覽器及媒體音量'):'提示聲已關閉',prefs.vibration?(buzzing?'已要求震動':'未能使用震動'):'',prefs.voice?(spoken?'已要求粵語提示':'裝置沒有可用粵語語音'):''].filter(Boolean).join(' · ');
 updateReadouts();
 const node=document.querySelector('#permission-result'); if(node)node.textContent=msg; else toast(msg);
}
function navTo(dest: 'plan'|'recent') {page=dest;repaint(); window.scrollTo({top:0,behavior:'instant'});}
function updateWake() {
 void screenWake(Boolean(trip && !trip.result && prefs.screen),()=>{
  const el=document.querySelector('#wake-state'); if(el && prefs.screen) el.textContent=screenOn()?'螢幕常亮已啟動。':'瀏覽器未有維持螢幕常亮。';
 });
}
function record(t: Trip) {
 recent=[t,...recent.filter(x=>x.draft.routeId!==t.draft.routeId||x.draft.from!==t.draft.from||x.draft.to!==t.draft.to||x.draft.direction!==t.draft.direction)].slice(0,6);
 write(recentKey,recent);
}
function startTrip() {
 const now=Date.now(); const result=draft.mode==='clock' && confirmTime ? confirmTime : estimate(draft,now);
 if('error' in result || result.alertAt <= now){closeModal();toast('提醒時間已過或設定不適用，請重新確認。');return;}
 if(prefs.sound)void unlockSound();
 const t:Trip={id:crypto.randomUUID?.() || `${now}-${Math.random()}`,draft:{...draft},startedAt:now,...result};
 trip=t;replacement=null;page='plan';write(activeKey,t);record(t);closeModal();repaint();updateWake();document.querySelector('.monitor-card')?.scrollIntoView({block:'nearest'});
}
function endTrip() {
 const kept=trip?.draft?.region ?? draft.region;
 trip=null;replacement=null;draft=newDraft(kept);write(activeKey,null);closeModal();repaint();updateWake();toast('已結束本次倒數。');
}
function tick() {
 updateReadouts();
 if(!trip || processing || trip.result)return;
 const status=pendingOutcome(trip,Date.now(),document.hidden,hiddenAt); if(!status)return;
 const t=trip; processing=true;
 t.result=status; write(activeKey,t);
 if(status==='shown'){
  const dest=summary(t.draft).to || '設定的落車站';
  if(prefs.sound)playSound(); if(prefs.vibration)vibrate(); if(prefs.voice)say(`預計接近${dest}，請準備落車。`);
  void notify(`準備落車：${dest}`,'已到你設定嘅提示時間。請留意實際車站。',t.id);
 }
 const message=status==='shown'?'已到預設提醒時間，請留意車站。':'提醒時間已過，未能確認提示有送出。';
 const open=document.querySelector<HTMLDialogElement>('#modal[open]');
 if(open){
  const banner=document.createElement('p');banner.className='inline-note';banner.setAttribute('role','alert');banner.textContent=message;
  open.querySelector('.modal-head')?.after(banner);
 }else{
  repaint();
  if(!currentTrip() || page==='recent')toast(message);
 }
 updateWake(); processing=false;
}
function help() {
 modal('使用說明與資料來源','關於到站提醒',`<div class="help-copy"><h3>呢個係倒數，唔係列車追蹤</h3><p>只按你輸入嘅時間提示。唔知道列車實際位置、服務班次、是否停站或轉車安排。請以列車廣播、車票及官方交通資訊為準。若不能保持頁面開啟，請另外設定手機鬧鐘。</p><h3>時間與通知</h3><p>輸入時間按乘車地區計算；已過的時刻會顯示為翌日。背景、鎖屏同關閉頁面可能阻止倒數，取得通知權限都唔會改變呢個限制。</p><h3>資料來源</h3><p>日本站序改編自舊站整理的 <a href="https://nlftp.mlit.go.jp/ksj/gml/datalist/KsjTmplt-N02-2025.html" target="_blank" rel="noopener">國土交通省 2025 鐵路資料</a>（2025-12-31 · <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>）。香港站序承接原版已收錄的港鐵路線，並分開支線，不代表最新服務。全程不要求位置或上傳行程；行程設定儲存在目前瀏覽器。</p></div><div class="modal-actions">${action('關閉','close','check','button primary')}</div>`);
}
app.addEventListener('input',e=>{
 const t=e.target as HTMLInputElement;
 if(t.id==='picker-query'){pickerQuery=t.value;selectedCount=35;results();}
 if(t.id==='minutes'){draft.minutes=t.value;updateReadouts();}
 if(t.id==='clock'){draft.clock=t.value;updateReadouts();}
});
app.addEventListener('change',e=>{
 const t=e.target as HTMLInputElement;
 if(t.id==='lead'){draft.lead=Number(t.value);updateReadouts();}
 if(t.id.startsWith('setting-')){
   const key=t.id.slice(8) as keyof typeof prefs;
   if(key in defaultPrefs){prefs[key]=t.checked;write(prefsKey,prefs);if(key==='sound'&&t.checked)void unlockSound();updateWake();}
 }
});
app.addEventListener('keydown', e=>{
 const keyboard=e as KeyboardEvent;
 if(keyboard.target instanceof HTMLInputElement && keyboard.target.id==='picker-query'){
  if(keyboard.key==='ArrowDown'){keyboard.preventDefault();document.querySelector<HTMLElement>('.result-row')?.focus();}
  if(keyboard.key==='Enter'){keyboard.preventDefault();document.querySelector<HTMLElement>('.result-row')?.click();}
 }
});
app.addEventListener('click',async e=>{
 const b=(e.target as HTMLElement).closest<HTMLButtonElement>('button[data-action]'); if(!b || b.disabled)return;
 const a=b.dataset.action, v=b.dataset.value ?? '';
 switch(a){
  case 'plan': navTo('plan'); break;
  case 'recent':navTo('recent');break;
  case 'settings':permissionResult='';openSettings();break;
  case 'close':closeModal();repaint();break;
  case 'help':help();break;
  case 'region':if(validRegion(v) && draft.region!==v){draft=newDraft(v);repaint();}break;
  case 'reload-data':void loadData();break;
  case 'pick-route':openPicker('route');break;
  case 'pick-from':openPicker('from');break;
  case 'pick-to':openPicker('to');break;
  case 'select-route':if(routeById(v)?.region===draft.region){if(draft.routeId!==v)draft={...draft,routeId:v,from:-1,to:-1,direction:1};closeModal();repaint('[data-action="pick-from"]');}break;
  case 'select-from': case 'select-to': {
   const r=currentRoute(),n=Number(v);if(!r || !Number.isInteger(n) || n<0 || n>=r.stops.length)break;
   if(a==='select-from'){draft.from=n;if(draft.to===n)draft.to=-1;}
   else if(n!==draft.from)draft.to=n;
   closeModal();repaint(a==='select-from'?'[data-action="pick-to"]':`[data-action="${draft.mode}"]`);break;
  }
  case 'direction':draft.direction=v==='-1'?-1:1;repaint();break;
  case 'swap':[draft.from,draft.to]=[draft.to,draft.from];draft.direction=draft.direction===1?-1:1;repaint();break;
  case 'more':selectedCount+=55;results();document.querySelectorAll<HTMLButtonElement>('.result-row')[Math.max(0,selectedCount-55)]?.focus();break;
  case 'duration':case 'clock':draft.mode=a;repaint(a==='duration'?'#minutes':'#clock');break;
  case 'review':review();break;
  case 'start':startTrip();break;
  case 'confirm-cancel': modal('取消今次提醒？','結束倒數','<p class="dialog-copy">取消後，今次唔會再提示。你仍可喺最近行程重用路線。</p>'+`<div class="modal-actions">${action('保留倒數','close','','button secondary')}${action('取消提醒','finish','x','button outline-danger')}</div>`);break;
  case 'finish':endTrip();break;
  case 'edit':if(trip){draft={...trip.draft};replacement=trip.id;repaint('[data-action="pick-route"]');}break;
  case 'discard':if(trip){draft={...trip.draft};replacement=null;repaint();}break;
  case 'reuse':{const old=recent.find(t=>t.id===v);if(old){draft={...old.draft,clock:old.draft.mode==='clock'?'':old.draft.clock};replacement=trip?.id ?? null;page='plan';repaint();document.querySelector('.plan-card')?.scrollIntoView({block:'nearest'});}break;}
  case 'clear-recent':modal('清除最近行程？','本機紀錄','<p class="dialog-copy">只會清除呢部裝置嘅最近行程；已啟動嘅倒數不受影響。</p>'+`<div class="modal-actions">${action('取消','close','','button secondary')}${action('清除紀錄','erase','','button outline-danger')}</div>`);break;
  case 'erase':recent=[];write(recentKey,[]);closeModal();repaint();toast('已清除最近行程。');break;
  case 'test':void testSound();break;
  case 'permission':try{await Notification.requestPermission();}catch{/* show latest status */}checkedPermissions=permission();if(document.querySelector('#modal[open] #permission-result'))openSettings();else if(!document.querySelector('#modal[open]'))repaint();break;
  case 'test-notify':{const sent=await notify('到站提醒測試','呢個係一則測試通知，並非列車到站。','railmate-test');const node=document.querySelector('#permission-result');if(node)node.textContent=sent?'已要求顯示通知；請檢查系統通知中心。':'未能送出測試通知，請檢查裝置設定。';break;}
 }
});
window.addEventListener('storage', e=>{
 if(e.key===activeKey){trip=savedTrip();if(!trip || replacement!==trip?.id)replacement=null;if(trip&&!replacement)draft={...trip.draft};}
 if(e.key===recentKey)recent=savedRecent();
 if(e.key===prefsKey)prefs=savedPrefs();
 if(!document.querySelector<HTMLDialogElement>('#modal')?.open)repaint();updateWake();
});
document.addEventListener('cancel',e=>{ if((e.target as HTMLElement).id==='modal'){e.preventDefault();closeModal();repaint();} },true);
document.addEventListener('visibilitychange',()=>{
 if(document.hidden){hiddenAt=Date.now();return;}
 tick();hiddenAt=0;updateWake();
});
window.addEventListener('focus',()=>{const p=permission();if(p!==checkedPermissions){checkedPermissions=p;if(!document.querySelector<HTMLDialogElement>('#modal')?.open)repaint();}tick();});
frame();void loadData();tick();window.setInterval(tick,400);updateWake();
