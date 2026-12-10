import { attachPrefZoom } from './pref-zoom.mjs?v=pref-labels-v2';
import { PREFECTURES } from './prefectures.mjs';
import { hasLocationPermission, matchPrefLocation, startPrefLocation } from './pref-location.mjs';

const $ = id => document.getElementById(id);
export const codeAt = i => String(i + 1).padStart(2, '0');
const zh = text => text.replaceAll('県','縣').replaceAll('縄','繩').replaceAll('広','廣').replaceAll('静','靜').replaceAll('児','兒').replaceAll('徳','德');
const areas = PREFECTURES.map((p,i) => ({...p, code:codeAt(i), label:zh(p.name)}));
// Recognisable starting stations, not inferred passenger locations. Look up by both prefecture and station name.
export const hubs = '札幌 青森 盛岡 仙台 秋田 山形 福島 水戸 宇都宮 高崎 大宮 千葉 東京 横浜 新潟 富山 金沢 福井 甲府 長野 岐阜 静岡 名古屋 津 大津 京都 大阪 神戸 奈良 和歌山 鳥取 松江 岡山 広島 新山口 徳島 高松 松山 高知 博多 佐賀 長崎 熊本 大分 宮崎 鹿児島中央 県庁前'.split(' ');
const idle = '開啟手機定位（GPS），可以直接睇附近車站。';
const errors = {
  denied:'未獲定位權限。可喺手機設定開啟定位，再允許瀏覽器使用；亦可以直接揀地區。',
  weak:'定位誤差太大。可到開揚位置再試，或者直接揀地區。',
  stale:'未收到新位置，可再試定位或直接揀地區。', timeout:'暫時收唔到定位，可再試或直接揀地區。',
  border:'你可能近縣界或海岸，未能準確分區。請直接揀地區。',
  'outside-japan':'你嘅位置唔喺日本地圖範圍。可以直接揀出發地區。',
  unavailable:'暫時無法定位。請開啟手機定位，或者直接揀地區。',
};
export function pickerVisible() {
  if (document.hidden) return false;
  // The trip planner retains a hidden same-origin iframe after dismissing it.
  // Do not access ancestors outside the reminder (e.g. Manus Preview's outer origin).
  try {
    const host = window.parent.frameElement?.closest('dialog');
    if (host && !host.open) return false;
  } catch (_) { /* independent standalone embedding */ }
  return true;
}
export function createNationalPicker({selectArea, initial, onOverview}) {
  const panel=$('jp-overview'), select=$('jp-pref-select'), locate=$('jp-locate'), note=$('jp-locate-note');
  const back=$('jp-region-return'), localNote=$('jp-local-note');
  let catalog=null, stationCodes=null, boundaryRequest=null, cancel=()=>{}, ticket=0, attempted=false, busy=false, queued=null, svgLoaded=false;
  let zoomControl;
  let signalReady; const whenReady = new Promise(resolve=>{signalReady=resolve;});
  function stop() { ++ticket; cancel(); cancel=()=>{}; busy=false; locate.disabled=false; }
  function manual() { if (busy) message(idle); stop(); attempted=true; }
  function visible() { return !panel.hidden && pickerVisible(); }
  function message(text) { note.textContent=text; }
  function national() {
    stop(); queued=null; select.value=''; back.hidden=true; localNote.hidden=true; panel.hidden=false;
    document.body.classList.add('jp-national'); message(idle); onOverview?.();
    zoomControl?.reset();
    if (!svgLoaded) loadFigure();
  }
  function choose(code, fix=null, match=null) {
    const area = areas.find(p=>p.code===code); if (!area) return;
    stop(); attempted=true;
    if (!catalog) { queued=code; message(`正在載入${area.label}嘅車站…`); return; }
    document.body.classList.remove('jp-national'); panel.hidden=true;
    const result=selectArea(area, fix, match);
    if (!result) { panel.hidden=false;document.body.classList.add('jp-national');message(`${area.label}暫時未有可顯示嘅車站。請揀其他地區。`); return; }
    back.hidden=false;
    $('jp-region-name').textContent=area.label;
    localNote.textContent=result.note; localNote.hidden=!result.note;
    back.setAttribute('aria-label',`${area.label}，返回全日本地圖更改地區`);
    if (document.activeElement && panel.contains(document.activeElement)) back.focus({preventScroll:true});
  }
  function loadBounds() {
    return boundaryRequest ||= fetch('./pref-bounds.json').then(r=>{if(!r.ok)throw Error();return r.json();}).catch(()=>{boundaryRequest=null;return null;});
  }
  function start() {
    if (!visible()) return;
    stop(); attempted=true; const seq=ticket; busy=true; locate.disabled=true;
    // Only download administrative geometry when someone actually uses location.
    // Failure leaves the map usable; never substitute a Tokyo default.
    const geometry=loadBounds();
    cancel=startPrefLocation({refine:false, isActive:()=>seq===ticket && visible(),
      onStatus:({code})=>{
        if (seq!==ticket) return;
        if (code==='seeking') {message('正在用手機定位搵附近車站…你亦可以直接揀地區。'); return;}
        if (code==='complete') return;
        busy=false; locate.disabled=false; message(errors[code]||errors.unavailable);
      },
      onFix:async fix=>{
        const [polygons]=await Promise.all([geometry,whenReady]);
        if (seq!==ticket || !visible()) return;
        busy=false; locate.disabled=false;
        if (!polygons || !catalog) {message('地區資料未載入，請再試或直接揀地區。');return;}
        const match=matchPrefLocation(fix,catalog,{polygons,getPrefCode:p=>stationCodes[p.id]});
        if (match.ok) choose(match.prefCode,fix,match); else message(errors[match.code]||errors.unavailable);
      }});
  }
  async function auto() {
    if (!catalog || !visible() || attempted || busy || queued) return;
    const seq=ticket; attempted=true;
    if (await hasLocationPermission() && seq===ticket && visible()) start();
  }
  async function loadFigure() {
    svgLoaded=true;
    try {
      const r=await fetch('./japan-prefectures.svg?v=pref-labels-v2'); if(!r.ok)throw Error();
      const svg=new DOMParser().parseFromString(await r.text(),'image/svg+xml').documentElement;
      if (svg.localName!=='svg' || svg.querySelectorAll('[data-pref-code]').length!==47) throw Error();
      // Local vetted vector only; no third-party SVG, source URL or arbitrary markup.
      svg.setAttribute('role','group');svg.setAttribute('aria-label','日本 47 個都道府縣');
      for (const el of svg.querySelectorAll('[data-pref-code]')) {
        const area=areas.find(a=>a.code===el.getAttribute('data-pref-code')); if (!area) throw Error();
        el.setAttribute('aria-label',area.label); el.setAttribute('role','button');el.setAttribute('tabindex','0');
      }
      const view=document.importNode(svg,true);
      figure.replaceChildren(view);
      zoomControl=attachPrefZoom(figure,view,$('jp-zoom-controls'),manual);
    } catch (_) { svgLoaded=false; $('jp-map-guide').textContent='地圖圖形未載入，請用上方名單揀都道府縣。'; }
  }
  for (const a of areas) select.add(new Option(a.label,a.code));
  select.addEventListener('change',()=>choose(select.value));
  for (const event of ['pointerdown','keydown','focus']) select.addEventListener(event,manual);
  const figure=$('jp-pref-figure');
  figure.addEventListener('focusin',e=>{if(e.target.matches('[data-pref-code]:focus-visible'))manual();});
  figure.addEventListener('click',e=>{const el=e.target.closest('[data-pref-code]');if(el)choose(el.getAttribute('data-pref-code'));});
  figure.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){const el=e.target.closest('[data-pref-code]');if(el){e.preventDefault();choose(el.getAttribute('data-pref-code'));}}});
  locate.addEventListener('click',start);
  back.addEventListener('click',()=>{attempted=true;national();select.focus({preventScroll:true});});
  function pause() {zoomControl?.cancel();stop();if(!panel.hidden){attempted=false;message(idle);}}
  window.addEventListener('message',e=>{if(e.origin!==location.origin||e.source!==window.parent)return;if(e.data?.type==='jtr-map-first-reset')pause();else if(e.data?.type==='jtr-map-first-resume')void auto();});
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();else void auto();});
  if (initial) national();
  return {ready(points,codes){catalog=points;stationCodes=codes;signalReady();if(queued)choose(queued);else void auto();}, fail(){signalReady();stop();message('車站資料未載入，請檢查網絡後重新整理。');},
    async checkFix(position){ const polygons=await loadBounds();return polygons && catalog ? matchPrefLocation(position,catalog,{polygons,getPrefCode:p=>stationCodes[p.id]}) : {ok:false,code:'unavailable'}; },
    get revision(){return ticket;},
    syncRegion(name){if (!back.hidden) {const area=areas.find(a=>a.name===name);if(area){$('jp-region-name').textContent=area.label;back.setAttribute('aria-label',`${area.label}，返回全日本地圖更改地區`);} localNote.hidden=true;}},
    dismissNote(){localNote.hidden=true;}, get showing(){return !panel.hidden;} };
}
