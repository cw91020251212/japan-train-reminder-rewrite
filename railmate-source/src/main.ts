import './style.css';
import './large-type.css';
import './route-strip.css';
import './journey.css';
import {routeStrip,routeWindow,drawRouteProgress,followRoute,type RouteReading} from './route-strip.ts';
import {journeyNetwork,journeyLineName,journeyMap,journeyDemo,sameTransferStop,type JourneyPlan,type JourneyLeg} from './journey.ts';
import {LocationSession, locationPoints} from './location-session.ts';
import {alertLine, locationBody, locationWarning, stopLabel, esc as h,type TransferNotice} from './location-view.ts';
import {hasCoordinates,stationText,type Reading} from './location.ts';
import {JourneyTracker,locationLimit} from './journey-tracker.ts';
import {customJourneySetup,newCustomLeg,planFromLegs} from './custom-journey.ts';
import {applyMapBoarding,mapLegChoices,mapNetworkChoices,mapRouteChoices,type MapChoice,type RouteMapChoice} from './map-context.ts';
import type {MapView} from './station-map.ts';
import {icon as i} from './icons.ts';
import {countdown, defaultPrefs, estimate, isDraft, newDraft, pendingOutcome, regionName, regionTime, routeSearch, routeSlice, stateAt, stationChoices, stopSearch, timedLabel, toClock, travelDirection, validRegion, type Draft, type RailRoute, type Region, type Trip} from './core.ts';
import {activeKey, embedded, notify, permission, permissionText, playSound, prefsKey, read, recentKey, savedPrefs, savedRecent, savedTrip, say, screenOn, screenWake, soundReady, storageAvailable, unlockSound, vibrate, write} from './device.ts';

const OLD = 'https://cw91020251212.github.io/japan-train-reminder-rewrite/';
const app = document.querySelector<HTMLElement>('#app')!;
const leadOptions = [0,1,2,3,5,10,15];
const popular = {jp: ['x9042','p1188','x9022','x9008'], hk: ['hk-TWL','hk-ISL','hk-TML','hk-KTL','TWL','ISL','TML','KTL']};
const subNames: Record<string,string> = {x9042:'JR 東日本',p1188:'JR 東海',x9022:'東京地下鐵',x9008:'大阪 Metro'};
const titleNames: Record<string,string> = {x9022:'銀座線',x9008:'御堂筋線'};
const gradients: Record<string,string> = {x9042:'#78a730',p1188:'#4c76a0',x9022:'#c7802a',x9008:'#ae4147'};
let routes: RailRoute[] = [];
let dataState: 'loading' | 'ready' | 'failed' = 'loading';
const jpRecentKey = 'railmate:v2:jp-recents';
const typeKey = 'railmate:v2:type';
const formatKey = (d: Pick<Draft,'routeId'|'from'|'to'|'direction'>) => `${d.routeId}:${d.from}:${d.to}:${d.direction}`;
const timeTrip = () => {const saved=savedTrip();return saved?.draft.region==='hk'?saved:null;};
function readJP(): Draft[] {
  const data=read<unknown>(jpRecentKey,[]);
  if(!Array.isArray(data))return [];
  return data.filter(isDraft).filter(d=>d.region==='jp').slice(0,6);
}
let trip = timeTrip();
let recent = savedRecent();
let jpRecent = readJP();
let prefs = savedPrefs();
const oldDraft = savedTrip()?.draft;
let draft = trip ? {...trip.draft} : oldDraft?.region==='jp'?{...newDraft(),routeId:oldDraft.routeId,from:oldDraft.from,to:oldDraft.to,direction:oldDraft.direction}:newDraft();
let gps: LocationSession | null = null;
let gpsRendered = '';
let drawnSession: LocationSession | null = null;
let routeIndex = -1;
let routeSignal: Reading['signal'] = 'waiting';
let network = journeyNetwork([]);
let jpMode: 'direct'|'journey'|'custom' = 'direct';
let customLegs=[newCustomLeg()];
let customIndex=-1;
const endpoints={from:'',to:''};
let planned: JourneyPlan | undefined;
let tracking: {plan:JourneyPlan; tracker:JourneyTracker; map:ReturnType<typeof journeyMap>} | undefined;
let directionChosen = Boolean(oldDraft?.region==='jp');
let keptRecent: Draft | undefined;
let typeScale: 'large'|'xl' = read<string>(typeKey,'large')==='xl'?'xl':'large';
document.documentElement.dataset.typeScale=typeScale;
let replacement: string | null = null;
let page: 'plan' | 'recent' = 'plan';
let toastTimer = 0;
let permissionResult = '';
let focusBack = '';
let processing = false;
let confirmTime: {arrival: number; alertAt: number} | null = null;
const pickerTitles={route:'搜尋路線或站名',from:'揀上車站',to:'揀落車站','journey-from':'揀起點','journey-to':'揀終點','custom-route':'搜尋日本路線或站名','custom-from':'揀本段上車站','custom-to':'揀本段落車站'};
type PickMode=keyof typeof pickerTitles;
let pickerMode: PickMode | null = null;
let pickerQuery = '';
let selectedCount = 35;
let mapCleanup: (()=>void) | undefined;
let mapView: MapView | undefined;
let allRouteMapChoices: RouteMapChoice[] | undefined;
let checkedPermissions = permission();
let hiddenAt = document.hidden ? Date.now() : 0;
const S = (a: string, b: string) => a === b ? ' active' : '';
const stopName = (line: RailRoute | undefined, index: number) => stationText(line?.stops[index]);
const routeById = (id: string) => routes.find(r => r.id === id);
const lineName = (r: RailRoute) => titleNames[r.id] || r.name;
const company = (r: RailRoute) => subNames[r.id] || r.operator;
const currentRoute = () => routeById(draft.routeId);
const currentTrip = () => (gps !== null || trip !== null) && replacement === null;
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
  return `<section class="hero" aria-labelledby="hero-title"><div class="hero-art" aria-hidden="true"></div>${svgRoute()}<div class="hero-copy"><span class="hero-note"><span></span> 日本・香港鐵路</span><h1 id="hero-title">落車前，提你一聲。</h1><p>${draft.region==='jp'?'用手機定位查看附近車站，接近落車站時會收到提示。':'用你設定嘅時間，喺香港搭車時提醒你。'}</p></div><div class="hero-caption" aria-hidden="true"><span>01</span><span>RAILMATE JOURNEY GUIDE</span></div></section>`;
}
function switchRegion() {
  return `<div class="region-switch" role="group" aria-label="鐵路地區">${(['jp','hk'] as Region[]).map(r => `<button type="button" data-action="region" data-value="${r}" aria-pressed="${draft.region===r}" class="region${S(draft.region,r)}"><span aria-hidden="true" class="flag ${r}">${r==='hk'?'✿':''}</span><span>${regionName[r]}</span></button>`).join('')}</div>`;
}
function routePreview(r: RailRoute, compact = false) {
  const first = stationText(r.stops[0]);
  const last = stationText(r.stops.at(-1));
  return `<span class="line-bullet" style="--line-color:${/^#[\da-f]{6}$/i.test(r.color || '') ? r.color : (gradients[r.id] || '#638078')}">${i('train-front')}</span><span class="line-copy"><strong>${h(lineName(r))}</strong><small>${h(company(r))}${r.tag ? ` · ${h(r.tag)}` : ''}${compact ? '' : ` · ${r.loop ? `${r.stops.length} 站環線` : `${h(first)} — ${h(last)}`}`}</small></span>`;
}
function step(num: string, title: string, desc = '') {
  return `<div class="step-head"><span class="step-number">${num}</span><div><h3>${title}</h3>${desc ? `<p>${desc}</p>` : ''}</div></div>`;
}
function chooser(type: 'route'|'from'|'to', label: string, value: string, glyph: string, disabled = false, station?: RailRoute['stops'][number]) {
  return `<button type="button" class="chooser${value?' is-set':''}" data-action="pick-${type}" ${disabled?'disabled':''} aria-label="${h(label)}${value?`：${h(value)}`:''}">${i(glyph)}<span>${station ? stopLabel(station) : h(value || label)}</span>${i(type === 'route' ? 'search' : 'chevron-down','end-icon')}</button>`;
}
function mapEntry(mode:PickMode,title:string,disabled=false,index=-1) {
  return action(title,'pick-map','map',`button ${mode.endsWith('route')?'primary':'secondary'} map-entry`,`data-value="${mode}"${index>=0?` data-index="${index}"`:''}${disabled?' disabled':''}`);
}
function legDirection(leg:JourneyLeg) {
  if(leg.line.loop)return `${leg.draft.direction===1?'外環':'內環'} · 下一站 ${stationText(leg.stops[1])}`;
  return `往 ${stationText(leg.line.stops.at(leg.draft.to>leg.draft.from?-1:0))} 方向`;
}
function journeySetup() {
  const pick=(key:'from'|'to')=>{
    const label=key==='from'?'起點':'終點', stop=network.station(endpoints[key])?.stop;
    return `<div><span class="tiny-label">${label}</span>${action(stop?`<span>${stopLabel(stop)}</span>`:`揀${label}`,`pick-journey-${key}`,'map-pin',`chooser${stop?' is-set':''}`,`aria-label="${h(stop?`${label}：${stationText(stop)}`:`揀${label}`)}"${network.stations.length?'':' disabled'}`)}${mapEntry(`journey-${key}`,`地圖揀${label}`,!network.stations.length)}</div>`;
  };
  const custom=jpMode==='custom';
  const plan=custom?planFromLegs(customLegs,routeById):planned;
  const limits=plan?locationLimit(plan):[];
  const undetectable=limits.filter(l=>!l.clear.length);
  const summary=plan?`<section class="journey-plan" aria-label="全程站序"><h3>${custom?'已選行程':'建議行程'} · ${plan.legs.length-1} 次轉車</h3>${custom?'':'<p>按站數同轉車次數規劃，唔代表最快班次。</p>'}<ol>${plan.legs.map((leg,n)=>{
    const previous=plan.legs[n-1];
    const change=previous?`<span class="journey-transfer">${h(stationText(previous.stops.at(-1)))}轉乘${h(journeyLineName(leg.line))}${!sameTransferStop(previous.stops.at(-1),leg.stops[0],custom)?` · 喺${h(stationText(leg.stops[0]))}上車`:''}</span>`:'';
    return `<li>${change}<strong>${h(journeyLineName(leg.line))} · ${h(legDirection(leg))}</strong>${h(stationText(leg.stops[0]))} → ${h(stationText(leg.stops.at(-1)))} · ${leg.stops.length-1} 段站距</li>`;
  }).join('')}</ol></section>`:custom?(customLegs.some((leg,n)=>n>0&&leg.routeId&&leg.routeId===customLegs[n-1].routeId)?'<p class="field-message">相鄰兩段用咗同一路段。請合併成一段，或者改揀轉乘路線。</p>':''):endpoints.from&&endpoints.to?`<p class="field-message">呢兩站暫時未能自動連接。已知行程可以${action('自行設定各段','jp-custom','','text-button')}。</p>`:'';
  const map=plan?journeyMap(plan):undefined;
  const preview=map&&plan?routeStrip(map.stops,{index:-1,signal:'waiting'},stopLabel,i,{transfers:map.transfers,firstLine:journeyLineName(plan.legs[0].line),activeEnd:map.stops.length-1}):'';
  const form=custom?customJourneySetup(customLegs,routeById,(kind,index,disabled)=>mapEntry(`custom-${kind}`,kind==='route'?'地圖揀上車站及路線':kind==='from'?'地圖揀上車站':'地圖揀落車站',disabled||dataState!=='ready',index)):`<div class="form-step journey-picker"><h3>揀起點同終點</h3><div class="station-fields">${pick('from')}${action('','journey-swap','arrow-down-up','swap icon-button',`aria-label="對調起點與終點" ${endpoints.from&&endpoints.to?'':'disabled'}`)}${pick('to')}</div></div>`;
  const signalNote=undetectable.length?`<p class="field-message">第 ${undetectable.map(l=>l.leg+1).join('、')} 段站位太近，手機未必分到路線，可能冇提示。請對照站序同站牌，或揀另一個行程。</p>`:limits.length?'<p class="field-hint">部分站位太近，定位可能要等到下一個可分辨嘅車站先更新。</p>':'';
  return `${form}${summary}${signalNote}<div class="journey-options">${action('開始行程定位','journey-start','map-pin','button primary',plan?'':'disabled')}${!custom?action('試玩轉車示範','journey-demo','train-front','button secondary',network.stations.length&&!(trip&&!trip.result)?'':'disabled'):''}</div>${preview}`;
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
  const needsDirection=Boolean(draft.region==='jp' && line?.loop && !directionChosen);
  const jp=draft.region==='jp';
  const gpsReady=Boolean(locationPoints(line,draft)) && !needsDirection;
  const journey=jp&&jpMode!=='direct';
  const directField=(key:'from'|'to',label:string,value:string,disabled:boolean)=>`<div><label>${label}${chooser(key,`揀${label}`,value,'map-pin',disabled,line?.stops[draft[key]])}</label>${jp&&line?mapEntry(key,`地圖揀${label}`,disabled):''}</div>`;
  return `<section class="card plan-card" id="plan"><div class="section-header"><div class="section-id"><span class="section-icon">${i('route')}</span><div><h2>${replacement ? '修改提醒' : '設定行程'}</h2><p>${journey?(jpMode==='custom'?'出發前設定全程，沿途自動提示。':'揀起點同終點，睇轉車站同乘車方向。'):jp?'揀路線、上車站同落車站。':'先揀路線同車站，再設定提醒時間。'}</p></div></div>${switchRegion()}</div>
  ${replacement ? `<div class="inline-note edit-note">${i('info')}<span>確認新設定之前，香港倒數繼續運行。</span>${action('返回倒數','discard','','text-button')}</div>` : ''}
  ${jp?`<div class="journey-options" role="group" aria-label="日本行程設定方式">${([['journey','規劃轉車'],['direct','單線定位'],['custom','自訂全程']] as const).map(([mode,label])=>action(label,`jp-${mode}`,'','button '+(jpMode===mode?'primary':'secondary'),`aria-pressed="${jpMode===mode}"`)).join('')}</div>${jpMode==='journey'&&network.lineIds.length?`<p class="journey-cover">自動規劃：東京、大阪 ${network.lineIds.length} 條路線。其他路段可用「自訂全程」。</p>`:''}`:''}
  ${journey?journeySetup()+'</section>':`
  <div class="form-step">${step('01','揀路線')}${jp?`<div class="map-entry-row">${mapEntry('route','地圖揀上車站及路線',dataState!=='ready')}</div>`:''}${chooser('route','搜尋路線或站名',line?`${lineName(line)} · ${company(line)}`:'','search',dataState !== 'ready')}
    ${dataState === 'failed' ? `<div class="field-message">未能載入站序。${action('再試一次','reload-data','','text-button')}</div>` : dataState === 'loading' ? '<p class="field-message">載入鐵路資料中…</p>' : line ? `<p class="field-hint">${i('info')} ${h(line.loop ? `${line.stops.length} 站環線` : `${stopName(line,0)} ↔ ${stopName(line,line.stops.length-1)}`)} · 站序不代表實際班次停站</p>` : `<div class="route-popular"><span class="tiny-label">常用路線</span><div class="chips">${entries.map(r => `<button type="button" class="chip" data-action="select-route" data-value="${h(r.id)}"><span class="chip-dot" style="--dot:${/^#[\da-f]{6}$/i.test(r.color || '') ? r.color : gradients[r.id] || '#648379'}"></span>${h(lineName(r))}</button>`).join('')}</div></div>`}</div>
  <div class="form-step">${step('02','揀上車站同落車站')}
    <div class="station-fields">${jp?directField('from','上車站',from,!line):`<label>上車站${chooser('from','揀上車站',from,'map-pin',!line,line?.stops[draft.from])}</label>`}<button type="button" aria-label="對調上車站與落車站" title="對調車站" class="swap icon-button" data-action="swap" ${!ready?'disabled':''}>${i('arrow-down-up')}</button>${jp?directField('to','落車站',to,!line||!from):`<label>落車站${chooser('to','揀落車站',to,'map-pin',!line||!from,line?.stops[draft.to])}</label>`}</div>
    ${line?.loop && next !== -1 ? `<div class="loop"><span class="tiny-label">環線方向：跟車上顯示揀啱方向</span><div class="segmented">${action(`${outer}下一站：${h(stopName(line,next))}`,'direction','','seg'+(!needsDirection && draft.direction===1?' active':''),`aria-pressed="${!needsDirection && draft.direction===1}" data-value="1"`)}${action(`${inner}下一站：${h(stopName(line,reverseNext))}`,'direction','','seg'+(!needsDirection && draft.direction===-1?' active':''),`aria-pressed="${!needsDirection && draft.direction===-1}" data-value="-1"`)}</div></div>` : ''}
    ${ready && !needsDirection ? `<div class="trip-strip"><span class="dot-hollow"></span><b>${h(from)}</b><span class="trip-dash"></span><span>${path.length-1} 段站距</span><span class="trip-dash"></span><span class="dot-solid"></span><b>${h(to)}</b>${direction ? `<small>${h(direction)}</small>` : ''}</div>` : ''}
  </div>
  ${jp ? `<div class="form-step gps-setup-note">${step('03','開始手機定位','手機會用可用嘅 GPS、Wi-Fi 或流動網絡定位。乘車時請保持頁面開啟。')}
    ${ready && needsDirection?'<p class="field-message">請先揀環線方向。</p>':''}
    ${ready && !needsDirection && !gpsReady?'<p class="field-message">此路段欠缺可用站點座標，請選其他路段。</p>':''}
    <div class="gps-setup-actions">${action('開始定位','start-gps','map-pin','button primary',gpsReady?'':'disabled')}${action('試玩山手線示範','demo','train-front','button secondary',dataState==='ready' && !(trip && !trip.result)?'':'disabled')}</div></div>` : `<div class="form-step time-step">${step('03','設定提醒時間')}
    <div class="time-controls"><div><div class="segmented mode" role="group" aria-label="到站時間輸入方式">${action('乘車需時','duration','','seg'+S(draft.mode,'duration'),`aria-pressed="${draft.mode==='duration'}"`)}${action('預計到站','clock','','seg'+S(draft.mode,'clock'),`aria-pressed="${draft.mode==='clock'}"`)}</div>
    ${draft.mode === 'duration' ? `<label class="time-input"><input id="minutes" inputmode="numeric" type="number" min="1" max="720" placeholder="例如 25" value="${h(draft.minutes)}" aria-label="乘車時間，分鐘"><span>分鐘</span></label>` : `<label class="time-input"><input id="clock" type="time" value="${h(draft.clock)}" aria-label="預計到站時間"><span>${regionTime[draft.region]}</span></label>`}</div>
    <div><label class="tiny-label" for="lead">提前幾耐提醒</label><select id="lead" class="full-select">${leadOptions.map(m=>`<option value="${m}" ${m===draft.lead?'selected':''}>${m === 0 ? '預計到站時間提醒' : `提前 ${m} 分鐘`}</option>`).join('')}</select></div></div>
    <p class="field-hint">${i('info')} 自行按車票或官方班次輸入；本站不提供即時到站時間。</p>
    <p><a class="button secondary" href="${OLD}hk/" target="_blank" rel="noopener">香港定位及轉線（舊版） ${i('arrow-up-right')}</a></p>
    <div class="time-preview" id="time-preview"></div>
  </div><div class="form-actions"><p>${i('smartphone')} 操作期間建議保持頁面開啟。</p>${action('確認提醒','review','bell','button primary',!ready?'disabled':'')}</div>`}</section>`}`;
}
function monitoring() {
  const t = trip!; const {from,to,r} = summary(t.draft);
  const phase = stateAt(t,Date.now()); const done = phase==='shown' || phase==='missed';
  return `<section class="card monitor-card" id="plan"><div class="section-header"><div class="section-id"><span class="section-icon">${i('timer')}</span><div><h2>乘車倒數</h2><p>${h(r?`${lineName(r)} · ${company(r)}`:regionName[t.draft.region])}</p></div></div><span class="status-tag ${done?'finished':'running'}"><span></span>${phase==='missed'?'提醒時間已過':phase==='shown'?'頁內已提示':'倒數中'}</span></div>
    <div class="countdown-block ${phase==='shown'?'alerted':''}"><span class="overline">目的地 ／ DESTINATION</span><h3>${h(to || '已設定的落車站')}</h3><p>${phase==='missed'?'頁面可能在背景或已關閉，未能確認提示有送出。':phase==='shown'?'到咗預設提醒時間，請留意車上廣播及站牌。':'距離預設提醒仲有'}</p><strong class="digits" id="countdown" aria-live="off">${done?'00:00':countdown(t.alertAt-Date.now())}</strong><div class="progress" aria-hidden="true"><span id="time-progress"></span></div><div class="monitor-meta"><span>${i('bell')} <strong>${timedLabel(t.alertAt,t.startedAt,t.draft.region)}</strong> 提醒</span><span>${i('map-pin')} <strong>${timedLabel(t.arrival,t.startedAt,t.draft.region)}</strong> 預計到站</span></div><span class="count-note">${regionTime[t.draft.region]} · ${from?h(`${from} → ${to} · `):''}並非即時定位</span></div>
    <div class="inline-note" id="sound-warning" ${done || !prefs.sound || soundReady()?'hidden':''}>${i('volume-2')}<span>重開或重新整理網頁後，可能需要再啟用提示聲。</span>${action('試聽並啟用','test','','text-button')}</div>
    <div class="monitor-bar">${action('修改提醒','edit','settings-2','button secondary')}${action(done?'完成行程':'取消提醒',done?'finish':'confirm-cancel',done?'check':'x',done?'button primary':'button outline-danger')}</div></section>`;
}
function onward(): TransferNotice|undefined {
  const leg=tracking?.plan.legs[tracking.tracker.leg+1];
  if(leg)return {line:journeyLineName(leg.line),board:leg.stops[0],direction:legDirection(leg)};
}
function stripReading(r:Reading): RouteReading {
  if(!tracking)return r;
  const offset=tracking.map.offsets[tracking.tracker.leg];
  return {index:r.index<0?-1:offset+r.index,signal:r.signal,pendingFrom:offset,observed:tracking.tracker.observed};
}
function stripEnd() {
  if(tracking)return tracking.map.offsets[tracking.tracker.leg]+tracking.tracker.stops.length-1;
}
function changeCard(s:LocationSession) {
  if(!tracking)return '';
  const next=onward(), missed=tracking.tracker.missedTransfer;
  const missedMarkup=missed?`<p class="field-hint journey-missed">定位未確認曾經過 ${h(stationText(missed))} 轉車站。</p>`:'';
  if(!next)return missedMarkup;
  const stop=s.tracker.stops.at(-1), different=!sameTransferStop(stop,next.board,tracking.plan.custom);
  return `<section class="journey-change" aria-label="下一次轉車"><h3>轉車站</h3>${stopLabel(stop)}<p>轉乘 <b>${h(next.line)}</b> · ${h(next.direction)}${different?`<br>請跟指示去 <b>${h(stationText(next.board))}</b> 上車。`:''}</p>${tracking.tracker.awaitingTransfer?'<p class="journey-await">等緊下一段嘅可靠位置。請對照站牌轉車。</p>':''}</section>${missedMarkup}`;
}
function activeLine(s:LocationSession) {return tracking?.plan.legs[tracking.tracker.leg].line??s.line;}
function gpsSubtitle(s:LocationSession) {
  const line=activeLine(s);
  if(tracking){const {plan,tracker}=tracking;return `${h(journeyLineName(line))} · 第 ${tracker.leg+1} 段／共 ${plan.legs.length} 段${s.demo?'':` · ${h(legDirection(plan.legs[tracker.leg]))}`}`;}
  return `${h(lineName(line))} · ${h(company(line))}`;
}
function gpsMarkup(s: LocationSession) {
  return locationBody(s.tracker.stops,s.tracker.snapshot(),s.warning,s.demo,!s.demo && prefs.sound && !soundReady(),onward(),tracking?.plan.legs.at(-1)?.stops.at(-1));
}
function gpsMonitoring() {
  const s=gps!;
  gpsRendered=gpsMarkup(s);
  const reading=s.tracker.snapshot(), global=stripReading(reading), end=stripEnd();
  drawnSession=s;routeIndex=global.index;routeSignal=global.signal;
  const transferDemo=s.demo&&tracking;
  return `<section class="card monitor-card gps-monitor${s.demo?' gps-demo':''}${transferDemo?' gps-transfer-demo':''}" id="plan"><div class="section-header"><div class="section-id"><span class="section-icon">${i(s.demo?'train-front':'map-pin')}</span><div><h2>${s.demo?(tracking?'東京轉車示範':'山手線示範'):'日本乘車定位'}</h2><p id="gps-segment"${tracking?' class="journey-segment"':''}>${gpsSubtitle(s)}</p></div></div></div>
    <div id="gps-live" role="status" aria-live="polite" class="sr-only"></div>
    ${s.demo?`<div class="gps-status" data-level="warn"><strong>模擬位置・唔係真實定位</strong>${transferDemo?'':'<p>每撳一次，前進一站。</p>'}</div><div class="gps-demo-toolbar">${action('模擬下一站','demo-next','arrow-down','button primary',s.canSimulate?'':'disabled')}${action('由頭再試','demo-restart','','button secondary')}</div>`:`<div id="gps-warning">${locationWarning(reading,s.warning,false,onward())}</div>`}
    ${tracking&&!s.demo?`<div id="gps-change">${changeCard(s)}</div>`:''}
    <div id="gps-route">${routeStrip(tracking?.map.stops??s.tracker.stops,global,stopLabel,i,tracking&&end!==undefined?{transfers:tracking.map.transfers,firstLine:journeyLineName(tracking.plan.legs[0].line),activeEnd:end}:undefined)}</div>
    ${transferDemo?`<div id="gps-change">${changeCard(s)}</div>`:''}
    <div id="gps-body">${gpsRendered}</div>
    <div class="monitor-bar gps-actions">${s.demo?'':action('重新定位','restart-gps','map-pin','button secondary')}${s.demo?'':action('試聽提示','test','volume-2','button secondary')}${action(s.demo?'離開示範':'結束定位','stop-gps','x','button outline-danger')}</div>
    ${s.demo?'':'<p class="gps-setup-note">請保持頁面開啟。鎖屏、切換分頁或隧道內未必有定位或提醒。</p>'}</section>`;
}
function refreshGPS(s: LocationSession,r?: Reading) {
  if(gps!==s)return;
  const refresh=(selector:string,markup:string)=>{
    const el=document.querySelector<HTMLElement>(selector);
    if(el&&el.dataset.rendered!==markup){el.innerHTML=markup;el.dataset.rendered=markup;}
  };
  const body=document.querySelector<HTMLElement>('#gps-body');
  if(body) {
    const markup=gpsMarkup(s);
    if(markup!==gpsRendered){body.innerHTML=markup;gpsRendered=markup;}
  }
  const nextButton=document.querySelector<HTMLButtonElement>('[data-action="demo-next"]');
  if(nextButton)nextButton.disabled=!s.canSimulate;
  const reading=r ?? s.tracker.snapshot(), transfer=onward(), global=stripReading(reading);
  refresh('#gps-segment',gpsSubtitle(s));
  refresh('#gps-change',changeCard(s));
  refresh('#gps-warning',locationWarning(reading,s.warning,false,transfer));
  const panel=document.querySelector<HTMLElement>('#gps-route');
  if(panel && (routeIndex!==global.index || routeSignal!==global.signal)){
    drawRouteProgress(panel,global,stripEnd());
    if(routeIndex!==global.index)followRoute(panel,global);
    routeIndex=global.index;routeSignal=global.signal;
  }
  const live=document.querySelector<HTMLElement>('#gps-live');
  const station=stationText(s.tracker.stops[reading.index]);
  const visibleNotice=reading.signal==='confirmed' && s.warning ? alertLine(s.warning,transfer): '';
  const status=reading.signal==='confirmed'?`${visibleNotice ? visibleNotice+'。' : ''}附近車站：${station}`:document.querySelector('#gps-body .gps-status strong')?.textContent || '';
  if(live && live.textContent!==status)live.textContent=status;
  if(reading.signal==='denied' || reading.signal==='unsupported')updateWake();
  if(!r?.alert || s.demo || document.hidden)return;
  const destination=stationText(s.tracker.stops.at(-1));
  const title=`${alertLine(r.alert,transfer)}：${destination}`;
  const board=transfer&&!sameTransferStop(s.tracker.stops.at(-1),transfer.board,tracking?.plan.custom)?`，喺${stationText(transfer.board)}上車`:'';
  const detail=transfer?`請對照站牌，轉乘${transfer.line}${board}，${transfer.direction}。`:'請對照車內顯示或站牌。';
  if(prefs.sound)playSound();
  if(prefs.vibration)vibrate();
  if(prefs.voice)say(`${title}。${detail}`);
  void notify(title,`${transfer?detail:''}按手機位置配對站序，唔代表列車已停站。`,`railmate-location-${formatKey(s.draft)}-${tracking?.tracker.leg??0}`);
}
function startGPS(demo: boolean, plan?:JourneyPlan) {
  const d: Draft=plan?.legs[0]?.draft??(demo?{...newDraft(),routeId:'x9042',from:0,to:4}:draft);
  const line=routeById(d.routeId), points=locationPoints(line,d);
  if(!line || !points || (plan&&!plan.legs.every(leg=>locationPoints(leg.line,leg.draft))) || (!plan && !demo && line.loop && !directionChosen))return;
  const map=plan?journeyMap(plan):undefined;
  const tracker=plan&&map?new JourneyTracker(plan,map.offsets):undefined;
  tracking=plan&&map&&tracker?{plan,map,tracker}:undefined;
  let s: LocationSession;
  s=new LocationSession({...d},line,points,demo,r=>refreshGPS(s,r),tracker?{tracker,demoPoints:map?.stops.filter(hasCoordinates)??[]}:undefined);
  gps?.clear();gps=s;
  if(!demo) {
    replacement=null;
    if(trip || savedTrip()?.draft.region==='jp'){trip=null;write(activeKey,null);}
    if(prefs.sound)void unlockSound().then(()=>refreshGPS(s));
    if(!plan){jpRecent=[{...newDraft(),routeId:d.routeId,from:d.from,to:d.to,direction:d.direction},...jpRecent.filter(j=>formatKey(j)!==formatKey(d))].slice(0,6);write(jpRecentKey,jpRecent);}
  }
  page='plan';repaint(demo?'[data-action="demo-next"]':'[data-action="stop-gps"]');
  if(demo)s.simulate();else if(document.hidden)s.pause();else s.open(true);
  updateWake();document.querySelector('.monitor-card')?.scrollIntoView({block:'start',behavior:'instant'});
}
function stopGPS() {
  const demo=gps?.demo, journey=Boolean(tracking);gps?.clear();gps=null;tracking=undefined;
  if(demo){const url=new URL(location.href);if(['yamanote','transfer'].includes(url.searchParams.get('demo')??'')){url.searchParams.delete('demo');history.replaceState(history.state,'',url);}}
  page='plan';repaint(`[data-action="${journey?(demo?'journey-demo':'journey-start'):demo?'demo':'start-gps'}"]`);updateWake();
  if(!demo)toast('已結束本次定位。');
}
function useRecent(prev: Draft) {
  gps?.clear();gps=null;tracking=undefined;jpMode='direct';
  draft=prev.region==='jp'?{...newDraft(),routeId:prev.routeId,from:prev.from,to:prev.to,direction:prev.direction}:{...prev,clock:prev.mode==='clock'?'':prev.clock};
  directionChosen=prev.region==='jp';replacement=trip?.id ?? null;page='plan';
  repaint();updateWake();document.querySelector('.plan-card')?.scrollIntoView({block:'nearest'});
}
function recentPanel(full = false) {
  const jp=[...jpRecent,...recent.filter(t=>t.draft.region==='jp').map(t=>t.draft)];
  const unique=new Map<string,Draft>();for(const d of jp)if(!unique.has(formatKey(d)))unique.set(formatKey(d),d);
  const all=[...[...unique].map(([k,d])=>({id:k,draft:d})),...recent.filter(t=>t.draft.region==='hk')];
  const valid=all.filter(t=>{const r=routeById(t.draft.routeId);return Boolean(r && r.region===t.draft.region && routeSlice(r,t.draft).length>1);});
  return `<section class="card ${full?'recent-full':'rail-card'}"><div class="side-head"><span class="side-icon history">${i('history')}</span><div><h2>最近行程</h2>${full?'<p>重新使用之前揀過嘅路線同車站。</p>':''}</div>${!full && valid.length ? action('全部','recent','chevron-right','text-button side-link') : ''}</div>
    ${valid.length ? `<div class="recent-items">${valid.slice(0,full?6:2).map(t=>{const {from,to,r}=summary(t.draft);return `<button type="button" class="recent-row" data-action="reuse" data-value="${h(t.id)}" data-region="${t.draft.region}"><span><b>${h(from)} → ${h(to)}</b><small>${h(r && lineName(r))} · ${t.draft.region==='jp'?'日本定位':t.draft.lead ? `提前 ${t.draft.lead} 分鐘` : '預計到站提醒'}</small></span>${i('chevron-right')}</button>`;}).join('')}</div>` : `<div class="recent-empty"><div class="empty-icon">${i('train-front')}</div><strong>${dataState==='loading' && recent.length ? '載入最近行程…' : '未有行程紀錄'}</strong><p>完成第一次設定後，就可以喺呢度直接重用。</p>${full?action('設定行程','plan','arrow-right','button secondary'):''}</div>`}
    ${full && valid.length ? `<div class="recent-actions">${action('返回設定','plan','arrow-left','button secondary')}${action('清除最近行程','clear-recent','','button outline-danger')}</div>` : ''}</section>`;
}
function rightRail() {
 return `<aside class="side" aria-label="提醒狀態與最近行程"><section class="card rail-card status-card"><div class="side-head"><span class="side-icon">${i('bell-ring')}</span><div><h2>提醒狀態</h2><p>上車前試一試</p></div></div><div class="status-rows"><div><span>${i('bell')} 系統通知</span><button type="button" class="pill ${checkedPermissions==='granted'?'ok':''}" data-action="settings">${permissionText[checkedPermissions]}</button></div><div><span>${i('volume-2')} 頁內提示聲</span><span class="status-value" id="sound-state"></span></div></div>${action('試聽提示','test','volume-2','button secondary full')}<div class="inline-note">${i('info')}<span>切換分頁、關閉頁面或鎖屏後，提醒可能延遲或無法送出。</span></div></section>
 ${recentPanel()}<section class="legacy-box"><span class="legacy-icon">${i('map')}</span><div><h3>舊版工具</h3><p>喺舊版揀嘅站會套用到舊版行程。</p><div><a href="${OLD}route-map/index.html" target="_blank" rel="noopener">完整鐵路地圖 ${i('arrow-up-right')}</a><a href="${OLD}route-map/line-browser.html" target="_blank" rel="noopener">單線站序（進階） ${i('arrow-up-right')}</a><a href="${OLD}" target="_blank" rel="noopener">日本舊版及車票相片 ${i('arrow-up-right')}</a><a href="${OLD}hk/" target="_blank" rel="noopener">香港舊版 ${i('arrow-up-right')}</a></div></div></section></aside>`;
}
function frame() {
  disposeMap();
  app.innerHTML = `<header class="topbar"><div class="wrap top-inner"><button type="button" class="brand" data-action="plan" aria-label="到站提醒首頁">${brand()}</button><nav aria-label="主導覽">${nav('行程設定','plan','compass')}${nav('最近行程','recent','history')}</nav><div class="header-actions">${action(typeScale==='xl'?'還原大字':'放大字體','type','','type-button',`aria-pressed="${typeScale==='xl'}"`)}${action('<span>提醒設定</span>','settings','settings-2','settings-button','aria-label="提醒設定"')}</div></div></header>
  <main id="main" class="wrap"><div class="rail-meta"><span><span class="meta-dot"></span> ${page==='plan' && currentTrip() ? '乘車模式' : '鐵路出行工具'}</span>${!gps && draft.region==='hk' ? '<span class="region-clock" id="region-clock"></span>' : ''}</div>${page === 'plan' ? (currentTrip() ? '' : hero()) : `<div class="page-title"><span class="overline">JOURNEY HISTORY</span><h1>最近行程</h1><p>唔使由頭揀站，搵返上次嘅設定。</p></div>`}
  <div class="workspace"><div id="primary">${page==='recent'?recentPanel(true):gps?gpsMonitoring():currentTrip()?monitoring():setup()}</div>${rightRail()}</div></main>
  <footer class="wrap foot"><div><strong>到站提醒 <span>RAILMATE</span></strong><p>非鐵路營運商官方服務 · 不提供即時班次</p></div><div><button type="button" class="text-button" data-action="help">使用說明與資料來源 ${i('arrow-up-right')}</button><span class="foot-sep"></span><a href="${OLD}" target="_blank" rel="noopener">原有網站 ${i('arrow-up-right')}</a></div></footer>
  <div id="toast" class="toast" role="status" aria-live="polite" hidden></div><dialog id="modal" class="modal" aria-labelledby="modal-title"></dialog>`;
  const panel=document.querySelector<HTMLElement>('#gps-route');
  if(panel && gps)followRoute(panel,stripReading(gps.tracker.snapshot()));
  updateReadouts();
}
function updateReadouts() {
 if(gps)gps.check();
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
 const previous=drawnSession===gps?routeWindow(app):null;
 const top=previous?.scrollTop;
 const desc=focus || (active?.dataset.action?`[data-action="${CSS.escape(active.dataset.action)}"]${active.dataset.value?`[data-value="${CSS.escape(active.dataset.value)}"]`:''}`:active?.id?`#${CSS.escape(active.id)}`:'');
 frame();
 const viewport=routeWindow(app);
 if(top!==undefined && viewport)viewport.scrollTo({top,behavior:'instant'});
 if(desc) document.querySelector<HTMLElement>(desc)?.focus({preventScroll:true});
 else if(previous && previous===active)viewport?.focus({preventScroll:true});
}
function toast(text: string) { const el=document.querySelector<HTMLElement>('#toast')!; el.textContent=text; el.hidden=false; clearTimeout(toastTimer); toastTimer=window.setTimeout(()=>{el.hidden=true;},4700); }
function disposeMap() {mapCleanup?.();mapCleanup=undefined;}
function modal(title: string, kicker: string, body: string, extra = '') {
 disposeMap();
 const d=document.querySelector<HTMLDialogElement>('#modal')!;
 if(!d.open) {
  const node=document.activeElement as HTMLElement | null;
  focusBack=node?.dataset.action?`[data-action="${CSS.escape(node.dataset.action)}"]${node.dataset.value?`[data-value="${CSS.escape(node.dataset.value)}"]`:''}${node.dataset.index?`[data-index="${CSS.escape(node.dataset.index)}"]`:''}`:'';
 }
 d.className=`modal ${extra}`;
 d.innerHTML=`<div class="modal-head"><div><span class="overline">${kicker}</span><h2 id="modal-title">${title}</h2></div>${action('','close','x','icon-button','aria-label="關閉視窗"')}</div>${body}`;
 if(!d.open)d.showModal();
 return d;
}
function closeModal() {
 disposeMap();
 const d=document.querySelector<HTMLDialogElement>('#modal'); d?.close(); pickerMode=null; confirmTime=null; keptRecent=undefined;
 if(focusBack)document.querySelector<HTMLElement>(focusBack)?.focus({preventScroll:true});
}
function results() {
 const list=document.querySelector('#picker-results'); if(!list || !pickerMode)return;
 if(pickerMode==='journey-from'||pickerMode==='journey-to'){
  const key=pickerMode==='journey-from'?'from':'to', other=key==='from'?'to':'from';
  const hits=network.stations.filter(entry=>entry.id!==endpoints[other]&&(!pickerQuery||stopSearch(entry.stop,pickerQuery)));
  list.innerHTML=hits.length?`<p class="results-count">${hits.length} 個候選站</p>${hits.slice(0,selectedCount).map(entry=>`<button type="button" class="result-row" data-action="select-journey-${key}" data-value="${h(entry.id)}"><span class="line-copy"><strong>${stopLabel(entry.stop)}</strong><small>${h(entry.lines.map(journeyLineName).join(' · '))}</small></span>${i('chevron-right','end-icon')}</button>`).join('')}${hits.length>selectedCount?action('查看更多車站','more','chevron-down','button secondary full'):''}`:'<p class="no-results">支援路線入面搵唔到呢個站。</p>';
 }else if(pickerMode==='route'||pickerMode==='custom-route') {
  const custom=pickerMode==='custom-route';
  const regionRoutes=routes.filter(r=>custom?r.region==='jp'&&r.stops.length>1&&r.stops.every(hasCoordinates):r.region===draft.region);
  const hits=regionRoutes.filter(r=>!pickerQuery || routeSearch({...r,aliases:[...(r.aliases || []),lineName(r),company(r)]},pickerQuery));
  const ordering=popular[draft.region]; const rank=(r: RailRoute) => {const n=ordering.indexOf(r.id);return n===-1?99:n;};
  hits.sort((a,b)=>rank(a)-rank(b)||lineName(a).localeCompare(lineName(b),draft.region==='jp'?'ja':'zh-HK')||a.id.localeCompare(b.id));
  list.innerHTML=hits.length?`<p class="results-count">${hits.length} 個路段 · 同名路線可能有不同起訖</p>${hits.slice(0,selectedCount).map(r=>`<button type="button" class="result-row" data-action="${custom?'select-custom-route':'select-route'}" data-value="${h(r.id)}">${routePreview(r)}${i(r.id===draft.routeId?'check':'chevron-right','end-icon')}</button>`).join('')}${hits.length>selectedCount?action('查看更多路段','more','chevron-down','button secondary full'):''}`:'<p class="no-results">搵唔到符合嘅路線。試下用站名、營運商或較短嘅關鍵字。</p>';
 }else{
  const custom=pickerMode==='custom-from'||pickerMode==='custom-to';
  const selected=custom?customLegs[customIndex]:draft;
  const line=selected&&routeById(selected.routeId);if(!line)return;
  const k=pickerMode.endsWith('from')?'from':'to';
  const options=k==='from'?line.stops.map((_,index)=>index):stationChoices(line,selected.from,selected.direction);
  const hits=options.filter(n=>stopSearch(line.stops[n],pickerQuery));
  list.innerHTML=hits.length?`<p class="results-count">${h(lineName(line))} · ${hits.length} 個候選站</p>${hits.slice(0,selectedCount).map(n=>`<button type="button" class="result-row" data-action="select-${custom?'custom-':''}${k}" data-value="${n}"><span class="number-dot">${String(n+1).padStart(2,'0')}</span><span class="line-copy"><strong>${stopLabel(line.stops[n])}</strong><small>${k==='to'&&!line.loop ? `往 ${h(stopName(line,n>selected.from?line.stops.length-1:0))} 方向` : h(lineName(line))}</small></span>${i(selected[k]===n?'check':'chevron-right','end-icon')}</button>`).join('')}${hits.length>selectedCount?action('查看更多車站','more','chevron-down','button secondary full'):''}`:'<p class="no-results">搵唔到符合嘅車站。請試另一個字。</p>';
 }
}
function openPicker(k:PickMode) {
 pickerMode=k; pickerQuery=''; selectedCount=35;
 const map=draft.region==='jp'?mapEntry(k,'改用地圖揀站',dataState!=='ready',k.startsWith('custom-')?customIndex:-1):'';
 modal(pickerTitles[k],k==='route'?`${regionName[draft.region]}鐵路`:'沿線選站',`${map}<label class="picker-search">${i('search')}<input id="picker-query" type="search" autocomplete="off" placeholder="${k==='route'?'例如 山手線、東京、JR':'輸入車站名稱'}" aria-label="${pickerTitles[k]}"></label><div class="picker-results" id="picker-results" aria-label="搜尋結果"></div>`,'picker-modal');
 results(); document.querySelector<HTMLInputElement>('#picker-query')?.focus();
}
const mapLine=(line:RailRoute)=>`${journeyLineName(line)} · ${company(line)}`;
const mapField=(mode:PickMode)=>mode.endsWith('to')?'to':'from';
const isRouteMap=(mode:PickMode)=>mode.endsWith('route');
const isCustomMap=(mode:PickMode)=>mode.startsWith('custom-');
const isNetworkMap=(mode:PickMode)=>mode.startsWith('journey-');
async function openMap(mode:PickMode,index=-1) {
 if(draft.region!=='jp'||dataState!=='ready'||gps)return;
 const custom=isCustomMap(mode), automatic=isNetworkMap(mode), routePick=isRouteMap(mode);
 const field=mapField(mode),other=field==='from'?'to':'from';
 const selected=custom?customLegs[index]:draft;
 if(!selected)return;
 const line=routeById(selected.routeId);
 const mapped=routePick?(allRouteMapChoices??=mapRouteChoices(routes,mapLine)):!automatic&&line?mapLegChoices(line,selected,field,mapLine):[];
 const choices:MapChoice[]=automatic?mapNetworkChoices(network.stations,endpoints[other],mapLine):mapped;
 if(!choices.length){toast('暫時冇可以喺地圖揀嘅站。');return;}
 const exact=new Map(mapped.map(choice=>[choice.id,choice]));
 const trackRoutes=new Set(automatic?network.stations.flatMap(station=>station.lines.map(candidate=>candidate.id)):mapped.map(choice=>choice.routeId));
 const focus=automatic?(network.station(endpoints[field])??network.station(endpoints[other]))?.stop:
  line?.stops[selected[field]]??line?.stops[selected[other]];
 if(custom)customIndex=index;
 pickerMode=mode;
 const title=routePick?'地圖揀上車站及路線':`地圖${pickerTitles[mode]}`;
 const note=automatic?'自動規劃地圖只顯示東京、大阪已核對路線。':routePick?'點上車站，再確認你會搭嘅路線。':'只顯示你已揀路線嘅可選站。';
 const dialog=modal(title,'日本車站地圖',`<p class="map-picker-note">${note}</p><div id="station-map-root" aria-busy="true"><p role="status">載入地圖中…</p></div><div class="modal-actions">${action('改用列表或搜尋','map-list','search','button secondary')}${action('取消','close','','button secondary')}</div>`,'station-map-modal');
 const root=dialog.querySelector<HTMLElement>('#station-map-root')!;
 const active=()=>dialog.open&&root.isConnected&&dialog.contains(root);
 try{
  const {mountStationMap}=await import('./station-map.ts');
  if(!active())return;
  const cleanup=await mountStationMap(root,{choices,trackRoutes,initial:mapView,focus,focusZoom:automatic&&focus&&!endpoints[field]?13:undefined,fitLine:!routePick&&!automatic,moved:view=>{if(active())mapView=view;},choose:id=>{
   if(!active()||pickerMode!==mode)return;
   let next='';
   if(automatic){
    if(!choices.some(choice=>choice.id===id)||id===endpoints[other])return;
    endpoints[field]=id;planned=network.plan(endpoints.from,endpoints.to);
    next=planned?'[data-action="journey-start"]':`[data-action="pick-map"][data-value="journey-${other}"]`;
   }else{
    const choice=exact.get(id);if(!choice)return;
    if(custom){
     const leg=customLegs[index];if(!leg)return;
     if(routePick)customLegs[index]=applyMapBoarding(leg,choice);
     else if(leg.routeId===choice.routeId){leg[field]=choice.index;if(field==='from'&&leg.to===choice.index)leg.to=-1;}
     next=field==='from'?`[data-action="pick-map"][data-value="custom-to"][data-index="${index}"]`:`#custom-leg-${index}-to`;
    }else{
     if(routePick){if(draft.routeId!==choice.routeId)directionChosen=false;draft=applyMapBoarding(draft,choice);}
     else if(draft.routeId===choice.routeId){draft[field]=choice.index;if(field==='from'&&draft.to===choice.index)draft.to=-1;}
     next=field==='from'?'[data-action="pick-map"][data-value="to"]':line?.loop&&!directionChosen?'[data-action="direction"]':'[data-action="start-gps"]';
    }
   }
   closeModal();repaint(next);
  }});
  if(active())mapCleanup=cleanup;else cleanup();
 }catch{
  if(active())root.innerHTML='<p class="field-message" role="status">未能開啟地圖，可以改用列表揀站。</p>';
 }finally{root.removeAttribute('aria-busy');}
}
function openSettings() {
 checkedPermissions=permission();
 const explain=checkedPermissions==='embedded'?'內嵌預覽可能禁止授權；可用下方按鈕在新分頁重試。':checkedPermissions==='denied'?'可喺瀏覽器網站設定解除封鎖，然後返回重試。':'只有網頁正在運作並收到可用資料，先會嘗試送出提示。';
 const toggles = ([['sound','頁內提示聲','短促三聲提示，請先試聽。','volume-2'],['vibration','震動','只喺有支援嘅裝置生效。','smartphone'],['voice','粵語讀出落車站','需要裝置提供粵語語音。','bell'],['gpsScreen','日本定位時嘗試保持螢幕常亮','視乎瀏覽器及電量，鎖屏後仍可能中斷定位。','zap'],['screen','香港倒數時嘗試保持螢幕常亮','視乎瀏覽器及電量，唔等於背景提醒。','zap']] as const).map(([key, title, desc, glyph])=>`<label class="toggle-row">${i(glyph)}<span><b>${title}</b><small>${desc}</small></span><input type="checkbox" id="setting-${key}" ${prefs[key]?'checked':''} role="switch"></label>`).join('');
 const newTab=embedded()?`<a class="button secondary" href="${h(new URL(import.meta.env.BASE_URL,location.href).href)}" target="_blank" rel="noopener">在新分頁開啟 ${i('arrow-up-right')}</a>`:'';
 modal('提醒設定','裝置與權限',`<div class="settings-body"><div class="permission-box"><div><b>系統通知</b><span class="pill">${permissionText[checkedPermissions]}</span></div><p>${explain}</p><div class="modal-actions mini">${newTab}${checkedPermissions==='default'?action('要求通知權限','permission','bell','button primary'):checkedPermissions==='granted'?action('試送通知','test-notify','bell','button secondary'):''}</div><p id="permission-result" role="status">${h(permissionResult)}</p></div>${toggles}<p class="field-hint" id="wake-state">${(gps ? prefs.gpsScreen : prefs.screen) ? (screenOn() ? '螢幕常亮已啟動。' : '未啟動螢幕常亮；需開始行程並獲瀏覽器允許。') : ''}</p>${!storageAvailable()?'<p class="field-message">未能使用本機儲存；設定可能唔會保留。</p>':''}</div><div class="modal-actions">${action('試聽提示','test','volume-2','button secondary')}${action('完成','close','check','button primary')}</div>`);
}
function review() {
 const r=currentRoute(); if(draft.region!=='hk'||!r||routeSlice(r,draft).length<2)return;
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
  routes=payload as RailRoute[]; network=journeyNetwork(routes);allRouteMapChoices=undefined;dataState='ready';
 } catch{dataState='failed';}
 if(!document.querySelector<HTMLDialogElement>('#modal')?.open){
  const demo=new URLSearchParams(location.search).get('demo');
  if(dataState==='ready'&&!gps&&!(trip&&!trip.result)){
    if(demo==='yamanote'){startGPS(true);return;}
    const sample=demo==='transfer'?journeyDemo(network):undefined;
    if(sample){jpMode='journey';startGPS(true,sample);return;}
  }
  repaint();
 }
}
async function testSound() {
 const unlocked=await unlockSound();
 const played=prefs.sound && unlocked && playSound();
 const buzzing=prefs.vibration && vibrate();
 const spoken=prefs.voice && say('提示測試，請留意下一個落車站。');
 const msg=[prefs.sound?(played?'已播放提示聲':'未能播放聲音，請檢查瀏覽器及媒體音量'):'提示聲已關閉',prefs.vibration?(buzzing?'已要求震動':'未能使用震動'):'',prefs.voice?(spoken?'已要求粵語提示':'裝置沒有可用粵語語音'):''].filter(Boolean).join(' · ');
 updateReadouts();if(gps)refreshGPS(gps);
 const node=document.querySelector('#permission-result'); if(node)node.textContent=msg; else toast(msg);
}
function navTo(dest: 'plan'|'recent') {page=dest;repaint(); window.scrollTo({top:0,behavior:'instant'});}
function updateWake() {
 void screenWake(Boolean(!document.hidden && ((gps && prefs.gpsScreen && !gps.demo && !['denied','unsupported'].includes(gps.tracker.snapshot().signal)) || (trip && !trip.result && prefs.screen))),()=>{
  const el=document.querySelector('#wake-state'); if(el && (gps ? prefs.gpsScreen : prefs.screen)) el.textContent=screenOn()?'螢幕常亮已啟動。':'瀏覽器未有維持螢幕常亮。';
 });
}
function record(t: Trip) {
 recent=[t,...recent.filter(x=>x.draft.routeId!==t.draft.routeId||x.draft.from!==t.draft.from||x.draft.to!==t.draft.to||x.draft.direction!==t.draft.direction)].slice(0,6);
 write(recentKey,recent);
}
function startTrip() {
 if(draft.region!=='hk')return;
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
 modal('使用說明與資料來源','關於到站提醒',`<div class="help-copy"><h3>日本：用手機位置配對附近車站</h3><p>自動規劃可揀起點及終點；其他路段可喺出發前自訂全程。全程只需開始定位一次，轉車唔使重新撳掣。瀏覽器可能使用 GPS、Wi-Fi 或流動網絡，網站唔可以選擇定位來源。位置唔夠準時，畫面會標明上次確認嘅車站。</p><p>提示只按所選路線及手機位置，無法識別列車、月台或者班次停站。快車未必站站停。請對照車內顯示、月台站牌或車票。鎖屏、切換分頁、地底或隧道可能收唔到定位；即使允許通知都唔保證有提示。</p><h3>香港：倒數提醒</h3><p>時間按香港當地計算。輸入時刻已過會顯示為翌日。呢個功能唔係手機定位。</p><h3>站點資料及私隱</h3><p>日本站序及座標承接原站整理的 <a href="https://nlftp.mlit.go.jp/ksj/gml/datalist/KsjTmplt-N02-2025.html" target="_blank" rel="noopener">日本國土交通省鐵路資料</a>（<a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>）；香港站序承接原版。手機位置只喺瀏覽器內比對，網站唔會上傳或儲存手機座標。所選路線、車站及設定存於呢部裝置。</p></div><div class="modal-actions">${action('關閉','close','check','button primary')}</div>`);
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
 const b=(e.target as HTMLElement).closest<HTMLButtonElement>('button[data-action]'); if(!b || b.disabled || b.getAttribute('aria-disabled')==='true')return;
 const a=b.dataset.action, v=b.dataset.value ?? '', index=Number(b.dataset.index);
 switch(a){
  case 'plan': navTo('plan'); break;
  case 'type':typeScale=typeScale==='large'?'xl':'large';document.documentElement.dataset.typeScale=typeScale;write(typeKey,typeScale);repaint('[data-action="type"]');break;
  case 'start-gps':
   if(trip && !trip.result){modal('改用日本定位？','今次香港倒數會結束','<p class="dialog-copy">只能同時運行一個正式行程。開始日本定位後，香港倒數唔會再提示。</p>'+`<div class="modal-actions">${action('返回','close','','button secondary')}${action('開始日本定位','confirm-gps','map-pin','button primary')}</div>`);}
   else startGPS(false);
   break;
  case 'confirm-gps':closeModal();startGPS(false);break;
  case 'jp-direct': case 'jp-journey': case 'jp-custom':
   jpMode=a==='jp-direct'?'direct':a==='jp-journey'?'journey':'custom';repaint(`[data-action="${a}"]`);break;
  case 'pick-map':if(Object.hasOwn(pickerTitles,v))void openMap(v as PickMode,index);break;
  case 'map-list':if(pickerMode)openPicker(pickerMode);break;
  case 'custom-route': case 'custom-from': case 'custom-to':
   if(customLegs[index]){customIndex=index;openPicker(a);}break;
  case 'select-custom-route': {
   const line=routeById(v),selected=customLegs[customIndex];
   if(!selected||!line||line.region!=='jp'||!line.stops.every(hasCoordinates))break;
   if(selected.routeId!==v)customLegs[customIndex]={...newCustomLeg(),routeId:v};
   closeModal();repaint(`#custom-leg-${customIndex}-from`);break;
  }
  case 'select-custom-from': case 'select-custom-to': {
   const selected=customLegs[customIndex], line=selected&&routeById(selected.routeId),n=Number(v);
   if(!line||!Number.isInteger(n)||!line.stops[n])break;
   if(a==='select-custom-from'){selected.from=n;if(selected.to===n)selected.to=-1;}else if(selected.from!==n)selected.to=n;
   closeModal();repaint(a==='select-custom-from'?`#custom-leg-${customIndex}-to`:'[data-action="journey-start"]:not([disabled])');break;
  }
  case 'custom-dir':if(customLegs[index]){customLegs[index].direction=v==='-1'?-1:1;repaint(`.custom-leg[data-index="${index}"] [data-action="custom-dir"][data-value="${v}"]`);}break;
  case 'custom-add':customLegs.push(newCustomLeg());repaint(`#custom-leg-${customLegs.length-1}-route`);break;
  case 'custom-remove':if(customLegs.length>1&&customLegs[index]){customLegs.splice(index,1);repaint(`#custom-leg-${Math.min(index,customLegs.length-1)}-route`);}break;
  case 'pick-journey-from':openPicker('journey-from');break;
  case 'pick-journey-to':openPicker('journey-to');break;
  case 'select-journey-from':case 'select-journey-to':{
   const key=a==='select-journey-from'?'from':'to',other=key==='from'?'to':'from';
   if(!network.station(v)||endpoints[other]===v)break;
   endpoints[key]=v;planned=network.plan(endpoints.from,endpoints.to);
   closeModal();repaint(planned?'[data-action="journey-start"]':`[data-action="pick-journey-${other}"]`);break;
  }
  case 'journey-swap':[endpoints.from,endpoints.to]=[endpoints.to,endpoints.from];planned=network.plan(endpoints.from,endpoints.to);repaint();break;
  case 'journey-start': {
   const plan=jpMode==='custom'?planFromLegs(customLegs,routeById):planned;
   if(!plan)break;
   if(trip&&!trip.result)modal('改用日本定位？','今次香港倒數會結束','<p class="dialog-copy">只能同時運行一個正式行程。開始日本定位後，香港倒數唔會再提示。</p>'+`<div class="modal-actions">${action('返回','close','','button secondary')}${action('開始行程定位','confirm-journey','map-pin','button primary')}</div>`);
   else startGPS(false,plan);
   break;
  }
  case 'confirm-journey': {const plan=jpMode==='custom'?planFromLegs(customLegs,routeById):planned;if(plan){closeModal();startGPS(false,plan);}break;}
  case 'journey-demo':{const sample=journeyDemo(network);if(sample)startGPS(true,sample);break;}
  case 'demo':startGPS(true);break;
  case 'demo-next':gps?.simulate();break;
  case 'demo-restart':if(gps?.demo)startGPS(true,tracking?.plan);break;
  case 'rail-focus':followRoute(app,gps?stripReading(gps.tracker.snapshot()):{index:-1,signal:'waiting'},true);break;
  case 'restart-gps':gps?.open(true);updateWake();break;
  case 'stop-gps':stopGPS();break;
  case 'recent':navTo('recent');break;
  case 'settings':permissionResult='';openSettings();break;
  case 'close':closeModal();repaint();break;
  case 'help':help();break;
  case 'region':if(validRegion(v) && draft.region!==v){draft=newDraft(v);directionChosen=false;repaint();}break;
  case 'reload-data':void loadData();break;
  case 'pick-route':openPicker('route');break;
  case 'pick-from':openPicker('from');break;
  case 'pick-to':openPicker('to');break;
  case 'select-route':if(routeById(v)?.region===draft.region){if(draft.routeId!==v){draft={...draft,routeId:v,from:-1,to:-1,direction:1};directionChosen=false;}closeModal();repaint('[data-action="pick-from"]');}break;
  case 'select-from': case 'select-to': {
   const r=currentRoute(),n=Number(v);if(!r || !Number.isInteger(n) || n<0 || n>=r.stops.length)break;
   if(a==='select-from'){draft.from=n;if(draft.to===n)draft.to=-1;}
   else if(n!==draft.from)draft.to=n;
   closeModal();repaint(a==='select-from'?'[data-action="pick-to"]':draft.region==='jp'?(r.loop && !directionChosen?'[data-action="direction"]':'[data-action="start-gps"]'):`[data-action="${draft.mode}"]`);break;
  }
  case 'direction':draft.direction=v==='-1'?-1:1;directionChosen=true;repaint();break;
  case 'swap':[draft.from,draft.to]=[draft.to,draft.from];draft.direction=draft.direction===1?-1:1;repaint();break;
  case 'more':selectedCount+=55;results();document.querySelectorAll<HTMLButtonElement>('.result-row')[Math.max(0,selectedCount-55)]?.focus();break;
  case 'duration':case 'clock':draft.mode=a;repaint(a==='duration'?'#minutes':'#clock');break;
  case 'review':review();break;
  case 'start':startTrip();break;
  case 'confirm-cancel': modal('取消今次提醒？','結束倒數','<p class="dialog-copy">取消後，今次唔會再提示。你仍可喺最近行程重用路線。</p>'+`<div class="modal-actions">${action('保留倒數','close','','button secondary')}${action('取消提醒','finish','x','button outline-danger')}</div>`);break;
  case 'finish':endTrip();break;
  case 'edit':if(trip){draft={...trip.draft};replacement=trip.id;repaint('[data-action="pick-route"]');}break;
  case 'discard':if(trip){draft={...trip.draft};replacement=null;repaint();}break;
  case 'reuse':{
   const prev=b.dataset.region==='jp'?jpRecent.find(j=>formatKey(j)===v) ?? recent.find(t=>t.draft.region==='jp' && formatKey(t.draft)===v)?.draft:recent.find(t=>t.id===v && t.draft.region==='hk')?.draft;
   if(prev && gps && !gps.demo){keptRecent=prev;modal('結束今次定位？','重用最近行程','<p class="dialog-copy">重用其他行程會結束今次定位及提示。</p>'+`<div class="modal-actions">${action('繼續定位','close','','button secondary')}${action('結束並重用','confirm-reuse','','button outline-danger')}</div>`);}
   else if(prev)useRecent(prev);
   break;
  }
  case 'confirm-reuse':if(keptRecent){const use=keptRecent;closeModal();useRecent(use);}break;
  case 'clear-recent':modal('清除最近行程？','本機紀錄','<p class="dialog-copy">只會清除呢部裝置嘅最近行程；已啟動嘅行程不受影響。</p>'+`<div class="modal-actions">${action('取消','close','','button secondary')}${action('清除紀錄','erase','','button outline-danger')}</div>`);break;
  case 'erase':recent=[];jpRecent=[];write(recentKey,[]);write(jpRecentKey,[]);closeModal();repaint();toast('已清除最近行程。');break;
  case 'test':void testSound();break;
  case 'permission':try{await Notification.requestPermission();}catch{/* show latest status */}checkedPermissions=permission();if(document.querySelector('#modal[open] #permission-result'))openSettings();else if(!document.querySelector('#modal[open]'))repaint();break;
  case 'test-notify':{const sent=await notify('到站提醒測試','呢個係一則測試通知，並非列車到站。','railmate-test');const node=document.querySelector('#permission-result');if(node)node.textContent=sent?'已要求顯示通知；請檢查系統通知中心。':'未能送出測試通知，請檢查裝置設定。';break;}
 }
});
window.addEventListener('storage', e=>{
 if(e.key===activeKey && !gps){trip=timeTrip();if(!trip || replacement!==trip?.id)replacement=null;if(trip&&!replacement)draft={...trip.draft};}
 if(e.key===recentKey)recent=savedRecent();
 if(e.key===jpRecentKey)jpRecent=readJP();
 if(e.key===typeKey){typeScale=read<string>(typeKey,'large')==='xl'?'xl':'large';document.documentElement.dataset.typeScale=typeScale;}
 if(e.key===prefsKey)prefs=savedPrefs();
 if(!document.querySelector<HTMLDialogElement>('#modal')?.open)repaint();updateWake();
});
document.addEventListener('cancel',e=>{ if((e.target as HTMLElement).id==='modal'){e.preventDefault();closeModal();repaint();} },true);
document.addEventListener('visibilitychange',()=>{
 if(document.hidden){hiddenAt=Date.now();gps?.pause();updateWake();return;}
 gps?.open();tick();hiddenAt=0;updateWake();
});
window.addEventListener('pagehide',()=>{gps?.pause();});
window.addEventListener('pageshow',e=>{if(e.persisted){gps?.open();updateWake();}});
window.addEventListener('focus',()=>{const p=permission();if(p!==checkedPermissions){checkedPermissions=p;if(!document.querySelector<HTMLDialogElement>('#modal')?.open)repaint();}tick();});
frame();void loadData();tick();window.setInterval(tick,400);updateWake();
