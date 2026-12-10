import { buildMapData, searchMapPoints, findMapPoint, distanceMeters, routeStations } from './map-data.js';
import { selectableCatalog, resolveSelection, exactContext } from './selection-identity.mjs?v=journey-map-v1';
import { assignCompanyColors } from './map-presentation.mjs?v=route-map-assets-20261208-g1';
import { createNationalPicker, hubs, pickerVisible } from './national-map.mjs?v=pref-labels-v2';
import { PREFECTURES } from './prefectures.mjs?v=route-map-assets-20261208-g1';
import { stationListVisible } from './line-list.mjs?v=route-map-assets-20261208-g1';
import { createPrefectureOutline, stationPrefectureCodes, loadPrefBoundaries } from './prefecture-outline.mjs?v=pref-outline-v1';
import { matchPrefLocation } from './pref-location.mjs';

const params = new URLSearchParams(location.search);
const selectionPurpose = params.get('select') === 'origin' ? 'origin' : 'destination';
const embedded = window.parent !== window;
const journeyPicker = embedded && params.get('picker') === 'journey';
const mapFirst = embedded && params.get('layout') === 'map-first';
if (mapFirst) document.body.setAttribute('data-map-first', '');
document.body.classList.toggle('journey-picker', journeyPicker);
let pickedService = null, originService = null, editingOrigin = false, savedDestination = null;
const pickingOrigin = () => journeyPicker && (!origin || editingOrigin);
document.body.classList.toggle('embedded', embedded);
document.body.classList.toggle('wrapper-back', embedded && params.get('wrapperBack') === '1');
const $ = (id) => document.getElementById(id);
const status = (text) => { $('map-status').textContent = text; };
function setGeometryNote(text) {
  const note = $('geometry-note');
  if (!note) return;
  note.textContent = text || '';
  note.hidden = !text;
}
let map, data, picked = null, origin = null;
let reminderCatalog, confirmedDestination = null, fixedOriginIdentity = null;
function selectionError(text = '') {
  const error = $('selection-error');
  error.textContent = text;
  error.hidden = !text;
  if (text && mapFirst) setMapFirstPanel('selection', true);
  if (text) error.scrollIntoView({ block: 'nearest' });
}
const fixedOriginName = params.get('fixedOrigin') || null;
let needsOriginConfirmation = false, originConfirmed = false;
const markers = [];
let trackLayer, markerLayer;
let locating = false;
let localLocationRevision = 0;
function cancelLocalLocation() {
  if (!locating) return;
  localLocationRevision++; locating = false;
  $('locate').disabled = false;
}
let cityAnchors = [];
let stationsByPrefecture = new Map();
let prefCodes = {}, regionalFocus = null;
const nationalMode = mapFirst || !embedded || params.has('wrapperBack');
const sharedPrefecture = /^\d{2}$/.test(params.get('prefecture') || '') && Number(params.get('prefecture')) >= 1 && Number(params.get('prefecture')) <= 47 ? params.get('prefecture') : null;
const explicitView = ['origin','destination','fixedOrigin'].some(key=>params.get(key)) || validSharedView() || !!sharedPrefecture;
let selectedArea = null, prefectureOutline;
let nationalPicker;
const prefectureLabel = text => text.replaceAll('県','縣').replaceAll('縄','繩').replaceAll('広','廣').replaceAll('静','靜').replaceAll('児','兒').replaceAll('徳','德');
function areaForCode(code) {
  const prefecture = PREFECTURES[Number(code)-1];
  return prefecture ? {...prefecture, code: String(Number(code)).padStart(2, '0'), label: prefectureLabel(prefecture.name)} : null;
}
function pointPrefectureText(point) {
  return stationPrefectureCodes(point, prefCodes).map(code => areaForCode(code).label).join('／') || '都道府縣未確認';
}
function pointLocationLabel(point) { return `${point.name} · ${pointPrefectureText(point)}`; }
function syncStationPrefectureLabels() {
  let group = $('station-prefecture-details');
  if (!group) { group=document.createElement('div'); group.id='station-prefecture-details'; $('pick-actions').before(group); }
  group.hidden = !picked && !confirmedDestination && !origin;
  for (const [id, point, prefix] of [
    ['station-prefecture-label', picked || confirmedDestination, picked ? '此站' : '已保留落車站'],
    ['origin-prefecture-label', origin, '上車站'],
  ]) {
    let node = $(id);
    if (!node) {
      node = document.createElement('p'); node.id = id; node.className = 'station-prefecture-detail';
      // Compact multi-route mode hides selection-fields; metadata must remain visible.
      group.append(node);
    }
    node.hidden = !point;
    const codes = stationPrefectureCodes(point, prefCodes);
    node.dataset.prefCodes = codes.join(',');
    node.dataset.outsideSelectedArea = String(!!selectedArea && codes.length > 0 && !codes.includes(selectedArea.code));
    node.textContent = point ? `${prefix}：${pointLocationLabel(point)}${node.dataset.outsideSelectedArea === 'true' ? '（所選地區以外，仍可選站）' : ''}` : '';
  }
}
function setSelectedArea(area) {
  cancelLocalLocation();
  selectedArea = area ? areaForCode(area.code || PREFECTURES.findIndex(p => p.name === area.name) + 1) : null;
  void prefectureOutline?.select(selectedArea);
  $('prefecture-toggle').textContent = selectedArea ? `都道府縣 · ${selectedArea.name}` : '都道府縣';
  if (selectedArea && nationalMode) {
    // Also restore the region return control for explicit/shared local views.
    $('jp-region-return').hidden = false;
    $('jp-region-name').textContent = selectedArea.label;
    $('jp-region-return').setAttribute('aria-label', `${selectedArea.label}，返回全日本地圖更改地區`);
    nationalPicker?.syncRegion(selectedArea.name);
  }
  syncStationPrefectureLabels();
  if (markerLayer && data) renderStations();
}
function validSharedView() {
  const c=params.get('center')?.split(',').map(Number), z=Number(params.get('zoom'));
  return c?.length===2 && c.every(Number.isFinite) && Math.abs(c[0])<=85 && Math.abs(c[1])<=180 && z>=4 && z<=18;
}
function enterLocalArea(area, fix, match) {
  const stations=stationsByPrefecture.get(area.name) || [];
  if (!map || !stations.length) return null;
  setSelectedArea(area);
  const hubName=hubs[Number(area.code)-1];
  const hub=stations.find(p=>p.name===hubName) || stations[0];
  regionalFocus=hub.id;
  let center=hub, note=`${area.label} · ${hub.name}站一帶，可拖動地圖揀站。`;
  if (fix && match?.hasLocalStations) {
    const nearest=stations.reduce((best,p)=>distanceMeters(fix,p)<distanceMeters(fix,best)?p:best,stations[0]);
    // Keep a tappable rail station in view even if the OS fix is a few km from tracks.
    regionalFocus=nearest.id; const d=distanceMeters(fix,nearest); center=d<400?fix:nearest;
    note=`按定位估計，你喺${area.label}。最近係${nearest.name}站，約 ${d<1000?Math.round(d)+' 米':(d/1000).toFixed(1)+' 公里'}。`;
  } else if (fix) note=`按定位估計，你喺${area.label}。附近 3 公里未見收錄車站，先顯示${hub.name}站一帶。`;
  if (mapFirst) {setMapFirstPanel('tools',false);setMapFirstPanel('selection',false);}
  // Re-measure a retained dialog after it opens before storing its first local view.
  map.invalidateSize({pan:false});lastMapSize=map.getSize();
  map.setView([center.lat,center.lng],13,{animate:false}); rememberMapView(); renderTracks();renderStations();
  $('prefecture-toggle').textContent=`都道府縣 · ${area.name}`; status(note);
  return {note};
}
let originRoutes = [];
let activeRoute = null;
let originRoute = null;
let pickedRoute = null;
let lineListOpen = false;
let geometrySource = params.get('geometry') === 'site' ? 'site' : 'official';
let regionIndex = null;
let regionIndexPromise = null;
const regionCellCache = new Map();
const regionCellLoads = new Map();
const externalGeometryCache = new Map();
const externalGeometryLoads = new Map();
let regionRenderSerial = 0;
let baseTiles;
let lastMapSize = null;
let lastValidMapView = null;

const mapControlIcons = {
  expand: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 8V3h5M16 3h5v5M21 16v5h-5M8 21H3v-5"/></svg>',
  collapse: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 8h5V3M21 8h-5V3M3 16h5v5M21 16h-5v5"/></svg>',
  layers: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 3 9 5-9 5-9-5 9-5Z"/><path d="m3 12 9 5 9-5M3 16l9 5 9-5"/></svg>',
  locate: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3"/></svg>',
};

function setMapFirstPanel(panel, open, restoreFocus = false) {
  if (!mapFirst) return;
  const node = document.querySelector(panel === 'tools' ? '.tools' : '.selection');
  const toggle = $(`map-first-${panel}-toggle`);
  if (!node || !toggle) return;
  if (open) setMapFirstPanel(panel === 'tools' ? 'selection' : 'tools', false);
  node.hidden = !open;
  document.body.classList.toggle(`map-first-${panel}-open`, open);
  toggle.setAttribute('aria-expanded', String(open));
  if (!open && panel === 'tools') {
    document.querySelector('.map-more').open = false;
    closePrefectureList();
  }
  if (!open && panel === 'selection') $('line-panel').open = false;
  if (restoreFocus) toggle.focus({ preventScroll: true });
  preserveMapViewAfterLayoutChange();
}

function setupMapFirst() {
  if (!mapFirst) return;
  $('selected-name').setAttribute('tabindex', '-1');
  const chrome = document.createElement('div');
  chrome.className = 'map-first-chrome';
  chrome.append($('journey-heading'));
  const controls = document.createElement('nav');
  controls.className = 'map-first-controls';
  controls.setAttribute('aria-label', '地圖工具與選站');
  for (const [panel, label, icon] of [
    ['tools', '搜尋車站與地圖選項', '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10" cy="10" r="6"/><path d="m15 15 6 6"/></svg>'],
    ['selection', '選站確認與行程', '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12 4 4 10-10"/><path d="M4 20h16"/></svg>'],
  ]) {
    const node = document.querySelector(panel === 'tools' ? '.tools' : '.selection');
    node.id = `map-first-${panel}`;
    node.setAttribute('role', 'region'); node.setAttribute('aria-label', label);
    const toggle = document.createElement('button');
    toggle.type = 'button'; toggle.id = `map-first-${panel}-toggle`;
    toggle.innerHTML = icon; toggle.title = label;
    toggle.setAttribute('aria-label', label);
    toggle.setAttribute('aria-controls', node.id); toggle.setAttribute('aria-expanded', 'false');
    toggle.addEventListener('click', () => {
      const open = node.hidden;
      setMapFirstPanel(panel, open);
      if (open) (panel === 'tools' ? $('station-search') : $(`map-first-${panel}-close`)).focus({ preventScroll: true });
    });
    controls.append(toggle);
    const head = document.createElement('div'); head.className = 'map-first-panel-head';
    const title = document.createElement('strong'); title.textContent = panel === 'tools' ? '搜尋與地圖選項' : '選站確認';
    const close = document.createElement('button'); close.type = 'button';
    close.id = `map-first-${panel}-close`; close.textContent = '×';
    close.setAttribute('aria-label', '關閉，返回地圖');
    close.addEventListener('click', () => setMapFirstPanel(panel, false, true));
    head.append(title, close); node.prepend(head); node.hidden = true;
  }
  chrome.append(controls);
  document.body.append(chrome);
  // Keep load/location failures visible without a hidden toolbar's live region.
  const feedback = document.createElement('p'); feedback.id = 'map-first-feedback'; feedback.hidden = true;
  document.body.append(feedback);
  new MutationObserver(() => {
    const text = $('map-status').textContent;
    feedback.textContent = text;
    feedback.hidden = !/載入|未能|無法|不能|沒有|複製|正在找/.test(text);
  }).observe($('map-status'), { childList: true, characterData: true, subtree: true });
  window.addEventListener('message', event => {
    if (event.origin !== location.origin || event.source !== window.parent) return;
    if (event.data?.type === 'jtr-map-first-reset') {
      setMapFirstPanel('tools', false); setMapFirstPanel('selection', false);
    } else if (event.data?.type === 'jtr-map-first-resume') {
      let attempts = 0;
      const resume = () => {
        if (!map || !map.getContainer().clientWidth || !map.getContainer().clientHeight) {
          if (++attempts < 20) requestAnimationFrame(resume);
          return;
        }
        preserveMapViewAfterLayoutChange(true);
      };
      requestAnimationFrame(resume);
    }
  });
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape') return;
    const panel = document.body.classList.contains('map-first-tools-open') ? 'tools'
      : document.body.classList.contains('map-first-selection-open') ? 'selection' : null;
    if (!panel) return;
    event.preventDefault(); event.stopImmediatePropagation();
    setMapFirstPanel(panel, false, true);
  }, true);
}

function syncMapFirstSelection() {
  if (!mapFirst) return;
  const first = journeyPicker ? pickingOrigin() : !!confirmedDestination || (needsOriginConfirmation && !originConfirmed) || (selectionPurpose === 'origin' && !origin);
  if (!journeyPicker) {
    $('journey-heading').hidden = false;
    $('journey-stage').textContent = first ? '1 · 上車站' : '2 · 落車站';
    $('journey-guide').textContent = picked ? '確認公司／路線，再按確認。' : first ? '點地圖揀上車站' : '點地圖揀落車站';
    const valid = !!journeySelection(picked, pickedService);
    $('pick-origin').disabled ||= !valid;
    $('pick-destination').disabled ||= !valid;
    if (picked && pickedService) $('selected-name').textContent = `${picked.name} · ${pickedService.company} · ${pickedService.line}`;
  }
  if (!journeyPicker && origin && fixedOriginName && !fixedOriginIdentity && originConfirmed) {
    $('origin-label').textContent = `上車：${origin.name} · 按落車站配線`;
  }
  const compact = renderCompactRouteChoice(first);
  const heading = document.querySelector('.selection .map-first-panel-head strong');
  heading.textContent = compact ? `${picked.name} · ${first ? '上車站' : '落車站'}` : picked ? '選站確認' : first ? '先點地圖揀上車站' : '點地圖揀落車站';
  heading.tabIndex = -1;
  if (compact) $('journey-guide').textContent = first ? '路線可稍後決定' : '確認落車站';
  $('map-first-selection-toggle').setAttribute('aria-label', picked ? `確認${picked.name}的${first ? '上車' : '落車'}路線` : '查看選站與行程');
  if (!picked) setMapFirstPanel('selection', false);
}

function updateMapViewControls() {
  const fullscreenButton = $('fullscreen-toggle');
  if (fullscreenButton) {
    const on = document.body.classList.contains('map-fullscreen');
    fullscreenButton.innerHTML = on ? mapControlIcons.collapse : mapControlIcons.expand;
    fullscreenButton.setAttribute('aria-label', on ? '顯示搜尋和地圖選項' : '收起地圖選項，放大地圖');
    fullscreenButton.setAttribute('title', on ? '顯示搜尋和地圖選項' : '收起地圖選項，放大地圖');
    fullscreenButton.setAttribute('aria-pressed', String(on));
  }

  const backgroundButton = $('background-toggle');
  if (backgroundButton) {
    const showBackground = geometrySource !== 'official';
    const label = showBackground ? '切換至純鐵路線圖' : '切換至街道詳圖';
    backgroundButton.setAttribute('aria-label', label);
    backgroundButton.setAttribute('title', label);
    backgroundButton.setAttribute('aria-pressed', String(showBackground));
  }

  const shareButton = $('share-map');
  if (shareButton) {
    shareButton.setAttribute('aria-label', '分享日本鐵路地圖');
    shareButton.setAttribute('title', '分享日本鐵路地圖');
  }
}

function buildMapShareUrl() {
  const url = new URL('./index.html', location.href);
  url.searchParams.set('geometry', geometrySource);
  url.searchParams.set('select', selectionPurpose);
  if (selectedArea) url.searchParams.set('prefecture', selectedArea.code);
  if (fixedOriginName) url.searchParams.set('fixedOrigin', fixedOriginName);
  if (origin) {
    url.searchParams.set('origin', origin.name);
    url.searchParams.set('originIds', JSON.stringify(origin.ids));
  }
  if (picked) {
    url.searchParams.set('destination', picked.name);
    url.searchParams.set('destinationIds', JSON.stringify(picked.ids));
  }
  const center = map.getCenter();
  url.searchParams.set('center', `${center.lat.toFixed(6)},${center.lng.toFixed(6)}`);
  url.searchParams.set('zoom', String(map.getZoom()));
  url.searchParams.set('sharePreview', 'rail-icon-20261206-v5');
  return url.href;
}

async function copyMapShareUrl(url) {
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(url);
    return;
  }
  const field = document.createElement('textarea');
  field.value = url;
  field.setAttribute('readonly', '');
  field.style.position = 'fixed';
  field.style.opacity = '0';
  document.body.append(field);
  field.select();
  const copied = document.execCommand('copy');
  field.remove();
  if (!copied) throw new Error('copy unavailable');
}

async function shareMap() {
  const url = buildMapShareUrl();
  const title = '日本鐵路地圖 | Japan Rail Map';
  if (navigator.share) {
    try {
      await navigator.share({ title, text: title, url });
      return;
    } catch (error) {
      if (error?.name === 'AbortError') return;
    }
  }
  try {
    await copyMapShareUrl(url);
    status('地圖連結已複製，可貼到 WhatsApp。');
  } catch {
    window.prompt('複製地圖分享連結', url);
  }
}

function rememberMapView() {
  if (!map) return;
  const container = map.getContainer();
  if (!container.clientWidth || !container.clientHeight) return;
  if (mapFirst && lastMapSize && (lastMapSize.x !== container.clientWidth || lastMapSize.y !== container.clientHeight)) return;
  const center = map.getCenter();
  const zoom = map.getZoom();
  if (Number.isFinite(center.lat) && Number.isFinite(center.lng) && Number.isFinite(zoom)) {
    lastValidMapView = { center: [center.lat, center.lng], zoom };
  }
}

function preserveMapViewAfterLayoutChange(force = false) {
  if (!map) return;
  // A hidden iframe has zero dimensions: never derive or save its cached center.
  const container = map.getContainer();
  if (!mapFirst && container.clientWidth && container.clientHeight) rememberMapView();
  requestAnimationFrame(() => {
    if (!map) return;
    const container = map.getContainer();
    const size = { x: container.clientWidth, y: container.clientHeight };
    if (!size.x || !size.y) return;
    const changed = !lastMapSize || size.x !== lastMapSize.x || size.y !== lastMapSize.y;
    lastMapSize = size;
    if (!changed && force !== true) return;
    const view = lastValidMapView;
    map.invalidateSize({ pan: false });
    if (view) map.setView(view.center, view.zoom, { animate: false });
    rememberMapView();
    if (mapFirst) { renderTracks(); renderStations(); }
  });
}

function applyMapFullscreen(on) {
  if (mapFirst) return;
  document.body.classList.toggle('map-fullscreen', on);
  updateMapViewControls();
  preserveMapViewAfterLayoutChange();
}

function syncGeometryBackground() {
  if (!map || !baseTiles) return;
  const showBackground = geometrySource !== 'official';
  document.body.classList.toggle('official-geometry-view', !showBackground);
  if (showBackground && !map.hasLayer(baseTiles)) baseTiles.addTo(map);
  else if (!showBackground && map.hasLayer(baseTiles)) map.removeLayer(baseTiles);
  updateMapViewControls();
}

function addMapViewControls() {
  const MapViewControl = L.Control.extend({
    options: { position: 'bottomright' },
    onAdd() {
      const container = L.DomUtil.create('div', 'leaflet-bar map-view-controls');
      const fullscreenButton = mapFirst ? null : L.DomUtil.create('button', 'map-view-button', container);
      if (fullscreenButton) { fullscreenButton.type = 'button'; fullscreenButton.id = 'fullscreen-toggle'; }
      if (mapFirst) {
        const layers = L.DomUtil.create('button', 'map-view-button', container);
        layers.type = 'button'; layers.id = 'background-toggle'; layers.innerHTML = mapControlIcons.layers;
        L.DomEvent.on(layers, 'click', event => {
          L.DomEvent.stop(event);
          geometrySource = geometrySource === 'official' ? 'site' : 'official';
          $('geometry-source').value = geometrySource;
          syncGeometryBackground(); renderTracks();
        });
      }
      const locateButton = $('locate');
      locateButton.hidden = false;
      locateButton.innerHTML = mapControlIcons.locate;
      locateButton.classList.add('map-view-button', 'map-locate-button');
      locateButton.setAttribute('aria-label', '移至目前位置'); locateButton.title = '移至目前位置';
      container.append(locateButton);
      L.DomEvent.disableClickPropagation(container); L.DomEvent.disableScrollPropagation(container);
      if (fullscreenButton) L.DomEvent.on(fullscreenButton, 'click', (event) => {
        L.DomEvent.stop(event);
        const on = !document.body.classList.contains('map-fullscreen');
        applyMapFullscreen(on);
        if (embedded) window.parent.postMessage({ type: 'jtr-map-fullscreen', on }, location.origin);
      });
      return container;
    },
  });
  new MapViewControl().addTo(map);
  updateMapViewControls();
}
window.addEventListener('message', (event) => {
  if (!embedded || event.origin !== location.origin || event.source !== window.parent) return;
  if (event.data?.type !== 'jtr-map-fullscreen') return;
  applyMapFullscreen(event.data.on === true);
});

function setPrefecturesOpen(open, notify = true) {
  const list = $('prefecture-list'), toggle = $('prefecture-toggle');
  if (!list || !toggle || list.hidden === !open) return;
  if (open) document.querySelector('.map-more').open = true;
  list.hidden = !open;
  toggle.setAttribute('aria-expanded', String(open));
  if (notify && inReminderPicker) window.top.postMessage({type:'jtr-prefectures', open},location.origin);
}
function closePrefectureList() { setPrefecturesOpen(false); }

function showPrefecture(prefecture) {
  const points = stationsByPrefecture.get(prefecture.name) || [];
  $('search-results').hidden = true;
  closePrefectureList();
  if (!map || !data) {
    status('正在載入車站…');
    return;
  }
  if (!points.length) {
    status(`${prefecture.name}暫時沒有車站。`);
    return;
  }
  setSelectedArea(prefecture);
  map.fitBounds(L.latLngBounds(points.map((point) => [point.lat, point.lng])).pad(0.15), { maxZoom: 11 });
  status(`已移到${prefecture.name}。`);
  $('prefecture-toggle').textContent = `都道府縣 · ${prefecture.name}`;
}

function setupPrefectureList() {
  const list = $('prefecture-list');
  const toggle = $('prefecture-toggle');
  if (!list || !toggle || list.childElementCount) return;
  for (const prefecture of PREFECTURES) {
    const button = document.createElement('button');
    button.type = 'button';
    button.setAttribute('role', 'option');
    button.textContent = prefecture.name;
    button.addEventListener('click', () => showPrefecture(prefecture));
    list.append(button);
  }
  toggle.addEventListener('click', () => {
    setPrefecturesOpen(list.hidden);
  });
  document.addEventListener('click', (event) => {
    if (!event.target.closest('.prefecture-picker')) closePrefectureList();
  });
}

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && !$('prefecture-list')?.hidden) {
    event.preventDefault();
    event.stopPropagation();
    closePrefectureList();
    return;
  }
  if (event.key === 'Escape' && document.body.classList.contains('map-fullscreen')) {
    event.preventDefault();
    applyMapFullscreen(false);
    if (embedded) window.parent.postMessage({ type: 'jtr-map-fullscreen', on: false }, location.origin);
    return;
  }
  if (embedded && event.key === 'Escape') window.parent.postMessage({ type: 'jtr-map-close' }, location.origin);
});

function pointWithIds(name, rawIds) {
  if (!name) return null;
  let ids = [];
  try { ids = JSON.parse(rawIds || '[]'); } catch { /* Ignore invalid optional context. */ }
  if (rawIds) {
    if (!Array.isArray(ids) || !ids.length || ids.some((id) => typeof id !== 'string')) return null;
    return data.points.find((point) => point.name === name && ids.every((id) => point.ids.includes(id))) || null;
  }
  return data.points.find((point) => point.name === name && point.ids.some((id) => ids.includes(id)))
    || findMapPoint(data.points, name, map?.getCenter());
}

function routeLabel(route) {
  return [route?.company, route?.line].filter(Boolean).join(' · ') || '這條路線';
}

function routesAt(point) {
  if (!point || !data) return [];
  return (data.routesByPoint.get(point.id) || []).filter((route) => route.pointIds.length > 1);
}

function pointHasVerifiedGeometry(point) {
  if (!point || !regionIndex) return false;
  return routesAt(point).some((route) => regionIndex.routes?.[route.id]?.confidence === 'verified');
}

function renderPickedRouteChooser() {
  if (journeyPicker || mapFirst) { renderJourneyService(); return; }
  const label = $('destination-line-label');
  const chooser = $('destination-line-chooser');
  const routes = routesAt(picked);
  const show = !!picked && routes.length > 1 && (!!origin || selectionPurpose === 'destination');
  label.hidden = !show;
  chooser.replaceChildren();
  if (!show) {
    pickedRoute = null;
    return;
  }
  if (!pickedRoute || !routes.some((route) => route.id === pickedRoute.id)) {
    pickedRoute = (activeRoute && routes.find((route) => route.id === activeRoute.id)) || routes[0];
  }
  for (const route of routes) {
    const option = document.createElement('option');
    option.value = route.id;
    option.textContent = routeLabel(route);
    chooser.append(option);
  }
  chooser.value = pickedRoute.id;
}

function syncSearchSelection() {
  for (const button of $('search-results').querySelectorAll('button[data-point-id]')) {
    const selected = !!picked && picked.id === button.dataset.pointId;
    button.classList.toggle('active', selected);
    button.setAttribute('aria-selected', selected ? 'true' : 'false');
  }
}

function syncLineListButton() {
  const button = $('line-list-toggle');
  if (!button) return;
  button.setAttribute('aria-expanded', String(lineListOpen));
  button.textContent = lineListOpen ? '收起選單' : '選沿線站';
}

function renderLineStationChooser() {
  const chooser = $('line-station-chooser');
  if (!chooser) return;
  chooser.replaceChildren();
  const visible = lineListOpen && !!activeRoute && !$('station-search').value.trim();
  chooser.hidden = !visible;
  if (!visible) return;
  const placeholder = document.createElement('option');
  placeholder.value = '';
  placeholder.textContent = '選擇沿線車站';
  chooser.append(placeholder);
  for (const point of routeStations(data.points, activeRoute)) {
    const option = document.createElement('option');
    option.value = point.id;
    option.textContent = pointLocationLabel(point);
    chooser.append(option);
  }
}

function setLineListOpen(open) {
  lineListOpen = open && !!activeRoute;
  syncLineListButton();
  renderLineStationChooser();
  showSearch();
  preserveMapViewAfterLayoutChange();
}

function renderLinePanel() {
  const panel = $('line-panel');
  if (journeyPicker && pickingOrigin()) {
    panel.hidden = true; renderJourneyService(); renderTracks(); return;
  }
  const wasHidden = panel.hidden;
  const finish = () => {
    document.body.classList.toggle('route-panel-open', !panel.hidden && panel.open);
    if (wasHidden !== panel.hidden) preserveMapViewAfterLayoutChange();
  };
  const base = origin || picked;
  if (!base || !data) {
    panel.hidden = true;
    originRoutes = [];
    activeRoute = null;
    pickedRoute = null;
    setLineListOpen(false);
    renderPickedRouteChooser();
    renderTracks();
    $('station-search').placeholder = '站名，例如 新宿';
    finish();
    return;
  }
  originRoutes = routesAt(base).slice().sort((a, b) =>
    b.pointIds.length - a.pointIds.length || routeLabel(a).localeCompare(routeLabel(b), 'ja'));
  if (!originRoutes.length) {
    panel.hidden = true;
    activeRoute = null;
    pickedRoute = null;
    setLineListOpen(false);
    renderPickedRouteChooser();
    renderTracks();
    $('station-search').placeholder = '站名，例如 新宿';
    finish();
    return;
  }
  if (!activeRoute || !originRoutes.some((route) => route.id === activeRoute.id)) {
    activeRoute = (origin && originRoute && originRoutes.find((route) => route.id === originRoute.id))
      || (picked && originRoutes.find((route) => route.pointIds.includes(picked.id)))
      || originRoutes[0];
  }
  panel.hidden = false;
  $('line-panel-summary').textContent = panel.open ? '收起' : origin ? `${origin.name} · 沿線站` : '路線／沿線站';
  const chooser = $('line-chooser');
  chooser.replaceChildren();
  for (const route of originRoutes) {
    const option = document.createElement('option');
    option.value = route.id;
    option.textContent = routeLabel(route);
    chooser.append(option);
  }
  chooser.hidden = originRoutes.length < 2;
  chooser.value = activeRoute.id;
  if (journeyPicker) { chooser.hidden = true; $('line-list-toggle').hidden = true; }
  $('station-search').placeholder = '站名，例如 新宿';
  syncLineListButton();
  renderLineStationChooser();
  renderPickedRouteChooser();
  renderTracks();
  if (lineListOpen) showSearch();
  finish();
}

function updateSelection() {
  if (journeyPicker) { updateJourneySelection(); syncStationPrefectureLabels(); return; }
  $('selected-name').textContent = picked ? picked.name : '';
  $('origin-label').hidden = !origin && !fixedOriginName;
  $('origin-label').textContent = fixedOriginName ? `${needsOriginConfirmation && !originConfirmed ? '待確認上車站' : '已選上車站'}：${fixedOriginName}` : origin ? `起站：${origin.name}` : '';
  $('pick-origin').hidden = !!fixedOriginName && (!needsOriginConfirmation || originConfirmed);
  $('pick-origin').hidden ||= !picked;
  $('pick-origin').textContent = fixedOriginName
    ? '確認這個起站'
    : origin && selectionPurpose === 'origin' ? '改設為起站' : '設為起站';
  $('pick-origin').disabled = !picked || !!(fixedOriginName && picked.name !== fixedOriginName);
  if (confirmedDestination) {
    $('pick-origin').textContent = `確認上車站，保留「${confirmedDestination.name}」`;
    $('pick-origin').disabled ||= picked?.ids.includes(confirmedDestination.id);
  }
  $('pick-destination').hidden = !picked || (selectionPurpose === 'origin' && !origin)
    || !!confirmedDestination || (needsOriginConfirmation && !originConfirmed);
  $('pick-destination').textContent = selectionPurpose === 'origin' && origin
    ? `確認「${picked?.name ?? '落車站'}」`
    : '選為落車站';
  $('pick-destination').disabled = !picked || (selectionPurpose === 'origin' && !origin) || !!(origin && picked.id === origin.id) || (needsOriginConfirmation && !originConfirmed);
  $('pick-actions').hidden = !picked || ($('pick-origin').hidden && $('pick-destination').hidden);
  $('origin-view').hidden = !origin;
  document.body.classList.toggle('station-selected', !!picked);
  document.body.classList.toggle('has-origin', !!origin || !!fixedOriginName);
  syncSearchSelection();
  preserveMapViewAfterLayoutChange();
  if (mapFirst) { renderJourneyService(); syncMapFirstSelection(); }
  syncStationPrefectureLabels();
}

function serviceRows(point) {
  return point ? point.ids.map(id => reminderCatalog?.get(id)).filter(row => row?.name === point.name) : [];
}
function journeySelection(point, service) {
  // A selected exact ID is never replaced by a default route's first platform.
  return service && point?.ids.includes(service.id)
    ? resolveSelection({ ...point, id: service.id }, null, reminderCatalog) : null;
}
function renderJourneyService() {
  const rows = serviceRows(picked), chooser = $('destination-line-chooser');
  const first = journeyPicker ? pickingOrigin() : !!confirmedDestination || (needsOriginConfirmation && !originConfirmed) || (selectionPurpose === 'origin' && !origin);
  if (rows.length === 1 && !pickedService) pickedService = rows[0];
  if (pickedService && !rows.some(row => row.id === pickedService.id)) pickedService = null;
  $('destination-line-label').hidden = !picked || rows.length < 2;
  $('service-label').textContent = first ? '上車路線' : '落車路線';
  chooser.setAttribute('aria-label', first ? '選擇上車路線' : '選擇落車路線');
  chooser.replaceChildren(new Option('請選擇公司／路線', ''));
  const choices = $('journey-services');
  choices.hidden = !picked || rows.length < 2; choices.replaceChildren();
  choices.setAttribute('aria-label', first ? '選擇上車路線' : '選擇落車路線');
  for (const row of rows) {
    const duplicate = rows.filter(other => other.company === row.company && other.line === row.line).length > 1;
    const label = [row.company, row.line].filter(Boolean).join(' · ') + (duplicate ? ` · ${row.id}` : '');
    chooser.append(new Option(label, row.id));
    const button = document.createElement('button');
    button.type = 'button'; button.dataset.serviceId = row.id;
    button.textContent = label;
    button.setAttribute('aria-pressed', String(pickedService?.id === row.id));
    button.addEventListener('click', () => {
      pickedService = row;
      if (pickingOrigin()) confirmJourneyOrigin();
      else {
        updateSelection(); renderTracks();
        [...$('journey-services').querySelectorAll('button')].find(choice => choice.dataset.serviceId === row.id)?.focus({ preventScroll: true });
      }
    });
    choices.append(button);
  }
  chooser.value = pickedService?.id || '';
  pickedRoute = pickedService && routesAt(picked).find(route => route.id === pickedService.pathId) || null;
}
// Only actual services at this map marker take part; distant stations with the same name never do.
function renderCompactRouteChoice(first) {
  const control = $('map-route-choice');
  const rows = serviceRows(picked);
  const compact = rows.length > 1 && (journeyPicker || (first ? !!confirmedDestination || !origin : !!origin));
  document.body.classList.toggle('map-route-compact', compact);
  control.hidden = !compact;
  if (!compact) return false;
  const manual = $('map-route-manual');
  manual.replaceChildren(new Option('自行揀路線', ''));
  for (const option of $('destination-line-chooser').options) {
    if (option.value) manual.add(new Option(option.textContent, option.value));
  }
  manual.hidden = false;
  manual.value = pickedService?.id || '';
  manual.setAttribute('aria-label', first ? '自行揀上車路線' : '自行揀落車路線');
  $('map-route-note').textContent = first
    ? '呢個站有多條線。唔知搭邊條？先揀落車站，程式會幫你揀。'
    : '呢個站有多條線。程式可以幫你揀，亦可以自己指定落車路線。';
  $('map-route-auto').hidden = !first && !!pickedService;
  $('map-route-auto').textContent = first && !confirmedDestination ? '先揀落車站' : '幫我揀路線';
  if (!first) {
    $('pick-destination').hidden = !pickedService;
    $('pick-destination').disabled = !pickedService || (!!origin && picked.ids.some(id => origin.ids.includes(id)));
    $('pick-actions').hidden = !pickedService;
  } else {
    $('pick-origin').hidden = true;
    $('pick-actions').hidden = true;
  }
  return true;
}
function submitMatchedRoute(start, end, startService, endService) {
  const starts = serviceRows(start), ends = serviceRows(end);
  if (!starts.length || !ends.length) {
    selectionError('未能確認兩個車站。請重新揀站。'); return;
  }
  if (start === end || starts.some(row => end.ids.includes(row.id))) {
    selectionError('上車站同落車站相同，請揀另一個站。'); return;
  }
  const result = window.JTRRouteAuto?.select({
    originIds: starts.map(row => row.id), destinationIds: ends.map(row => row.id),
    originId: startService?.id, destinationId: endService?.id,
  });
  if (!result || result.status !== 'ok') {
    selectionError(result?.serviceNote ? '呢個日期嘅停站安排未能確認。請核對平日或假日班次，再自行揀路線。' : result?.status === 'unreachable'
      ? '現有路線資料搵唔到可行行程。可以改站，或者更改指定路線。'
      : '暫時未能配線。請再試，或者自行揀路線。');
    return;
  }
  const a = journeySelection(start, reminderCatalog.get(result.origin.id));
  const b = journeySelection(end, reminderCatalog.get(result.destination.id));
  if (!a || !b || (startService && a.id !== startService.id) || (endService && b.id !== endService.id)) {
    selectionError('未能確認所選路線。請重新揀站。'); return;
  }
  // Do not let the host expand a resolved pair back to every platform at the station.
  applySelection({origin:{...a, ids:[a.id]}, destination:{...b, ids:[b.id]}, routeAuto:true});
}
function submitCurrentMatch(destinationService) {
  if (!origin || !picked) return;
  if (fixedOriginName && ((needsOriginConfirmation && !originConfirmed) || (params.has('originId') && !fixedOriginIdentity))) {
    selectionError('請先確認上車站及路線。'); return;
  }
  const pin = fixedOriginIdentity || originService;
  submitMatchedRoute(origin, picked, pin, destinationService);
}
$('map-route-auto').addEventListener('click', () => {
  if (!mapFirst || !picked) return;
  if (confirmedDestination) {
    const end = pointWithIds(confirmedDestination.name, JSON.stringify([confirmedDestination.id]));
    submitMatchedRoute(picked, end, null, confirmedDestination); return;
  }
  if (pickingOrigin()) { confirmJourneyOrigin(true); return; }
  if (!origin && selectionPurpose === 'origin') {
    origin = picked; originService = null; originRoute = null; activeRoute = null;
    picked = null; pickedService = null; $('station-search').value = '';
    selectionError(); updateSelection(); renderStations(); renderLinePanel();
    $('journey-stage').focus({preventScroll:true}); return;
  }
  submitCurrentMatch(null);
});
$('map-route-manual').addEventListener('change', event => {
  pickedService = serviceRows(picked).find(row => row.id === event.target.value) || null;
  pickedRoute = pickedService && routesAt(picked).find(route => route.id === pickedService.pathId) || null;
  selectionError();
  if (pickingOrigin() && pickedService) { confirmJourneyOrigin(); return; }
  if (confirmedDestination && pickedService) {
    const end = pointWithIds(confirmedDestination.name, JSON.stringify([confirmedDestination.id]));
    submitMatchedRoute(picked, end, pickedService, confirmedDestination); return;
  }
  if (!journeyPicker && !origin && selectionPurpose === 'origin' && pickedService) {
    $('pick-origin').click(); return;
  }
  updateSelection(); renderTracks();
  if (pickedService && !$('pick-destination').hidden) $('pick-destination').focus({preventScroll:true});
});
function updateJourneySelection() {
  renderJourneyService();
  const first = pickingOrigin(), candidate = journeySelection(picked, pickedService);
  document.body.dataset.pickStage = first ? 'origin' : 'destination';
  $('journey-heading').hidden = false;
  $('journey-stage').textContent = first ? '1 · 上車站' : '2 · 落車站';
  $('journey-guide').textContent = picked && !serviceRows(picked).length
    ? '這個站只供查看，請點另一站。'
    : picked && !candidate ? (first ? '點你乘搭的上車路線，即可揀落車站。' : '點你乘搭的落車路線，再按確認。')
    : mapFirst && picked && first ? '按確認上車站，下一步揀落車站。'
    : first ? '點地圖揀上車站；可拖動、縮放。' : '點落車站，再按確認。';
  if (mapFirst) $('journey-guide').textContent = !picked
    ? first ? '點地圖揀上車站' : '點地圖揀落車站'
    : !serviceRows(picked).length ? '只供查看，請點另一站'
    : !candidate ? first ? '揀乘搭路線，下一步' : '揀路線，再確認'
    : first ? '確認上車站，下一步' : '確認落車站';
  $('selected-name').textContent = picked ? picked.name + (pickedService && serviceRows(picked).length === 1 ? ` · ${pickedService.company} · ${pickedService.line}` : '') : '';
  $('origin-label').hidden = !origin || first;
  $('origin-label').textContent = origin ? `上車：${origin.name} · ${originService ? `${originService.company} · ${originService.line}` : '按落車站配線'}` : '';
  $('pick-actions').hidden = false;
  $('pick-origin').hidden = !first || (!!picked && serviceRows(picked).length > 1);
  $('pick-origin').classList.toggle('primary', first);
  $('pick-origin').textContent = '確認上車站，下一步';
  $('pick-origin').disabled = !candidate;
  $('pick-destination').hidden = first;
  $('pick-destination').textContent = '確認落車站';
  $('pick-destination').disabled = !candidate || !!(origin && candidate.ids.includes(originService?.id));
  $('journey-revise').hidden = !origin && !picked;
  $('change-origin').hidden = first || !origin;
  $('undo-pick').hidden = !picked && !editingOrigin || (mapFirst && serviceRows(picked).length > 1 && !editingOrigin);
  if ($('change-origin').hidden && $('undo-pick').hidden) $('journey-revise').hidden = true;
  $('undo-pick').textContent = editingOrigin ? '保留原有上車站' : '取消這次選擇';
  $('origin-view').hidden = !origin;
  document.body.classList.toggle('station-selected', !!picked);
  document.body.classList.toggle('has-origin', !!origin);
  syncSearchSelection(); preserveMapViewAfterLayoutChange();
  syncMapFirstSelection();
}
function confirmJourneyOrigin(defer = false) {
  if (!pickingOrigin() || !(defer ? serviceRows(picked).length : journeySelection(picked, pickedService))) return;
  origin = picked; originService = defer ? null : pickedService;
  originRoute = originService && routesAt(origin).find(route => route.id === originService.pathId) || null;
  activeRoute = originRoute;
  editingOrigin = false;
  picked = savedDestination?.point || null; pickedService = savedDestination?.service || null;
  savedDestination = null;
  $('station-search').value = ''; $('line-panel').open = false; lineListOpen = false;
  selectionError(); updateSelection(); renderStations(); renderLinePanel();
  status('上車站已選好。點選落車站，再按確認。');
  $('journey-stage').focus({ preventScroll: true });
}
$('change-origin').addEventListener('click', () => {
  if (!journeyPicker || !origin) return;
  savedDestination = picked ? { point: picked, service: pickedService } : null;
  editingOrigin = true; picked = origin; pickedService = originService;
  selectionError(); updateSelection(); renderStations(); renderLinePanel();
  $('journey-stage').focus({ preventScroll: true });
  if (mapFirst) setMapFirstPanel('selection', true);
});
$('undo-pick').addEventListener('click', () => {
  if (!journeyPicker) return;
  if (editingOrigin) {
    editingOrigin = false; picked = savedDestination?.point || null;
    pickedService = savedDestination?.service || null; savedDestination = null;
  } else { picked = null; pickedService = null; }
  selectionError(); updateSelection(); renderStations(); renderLinePanel();
});

function selectPoint(point, move = false, keepResults = false) {
  cancelLocalLocation();
  nationalPicker?.dismissNote();
  selectionError();
  picked = point;
  pickedService = null;
  pickedRoute = null;
  lineListOpen = false;
  syncLineListButton();
  $('line-panel').open = false;
  document.body.classList.remove('route-panel-open');
  if (!keepResults) {
    $('search-results').hidden = true;
    $('station-search').blur();
  }
  if (move) map.setView([point.lat, point.lng], 15);
  updateSelection();
  renderStations();
  renderLinePanel();
  if (keepResults) showSearch();
  if (mapFirst) {
    setMapFirstPanel('selection', true);
    (document.body.classList.contains('map-route-compact') ? document.querySelector('.selection .map-first-panel-head strong') : $('selected-name')).focus({ preventScroll: true });
  }
}
function stationMarker(point, showLabel) {
  const node = document.createElement('div');
  const dot = document.createElement('span');
  dot.className = 'station-dot';
  node.append(dot);
  if (showLabel) {
    const label = document.createElement('span');
    label.className = 'station-name';
    label.textContent = point.id === picked?.id || point.id === origin?.id ? pointLocationLabel(point) : point.name;
    node.append(label);
  }
  const codes = stationPrefectureCodes(point, prefCodes);
  const outside = !!selectedArea && codes.length > 0 && !codes.includes(selectedArea.code);
  const marker = L.marker([point.lat, point.lng], {
    icon: L.divIcon({ html: node, className: `station-marker${outside ? ' outside-selected-area' : ''}${point.id === picked?.id ? ' picked' : ''}${point.id === origin?.id ? ' origin' : ''}`, iconSize: null, iconAnchor: [6, 6] }),
    title: pointLocationLabel(point), alt: pointLocationLabel(point), keyboard: true, riseOnHover: true,
    zIndexOffset: point.id === picked?.id ? 1600 : point.id === regionalFocus ? 1100 : 0,
  });
  const tooltip = document.createElement('span');
  tooltip.textContent = `${pointLocationLabel(point)}${outside ? '（所選地區以外）' : ''}`;
  marker.bindTooltip(tooltip, { direction: 'top' }).on('click', () => {
    selectPoint(point);
    // Leaflet suppresses marker clicks after a drag; only a real stop click can advance.
    if (!mapFirst && pickingOrigin() && serviceRows(point).length === 1) confirmJourneyOrigin();
  });
  marker.addTo(markerLayer);
  const icon = marker.getElement();
  icon.setAttribute('aria-label', `選車站 ${pointLocationLabel(point)}${outside ? '，所選地區以外' : ''}`);
  icon.dataset.mapStation = point.name;
  icon.dataset.pointId = point.id;
  icon.dataset.prefCodes = codes.join(',');
  icon.dataset.outsideSelectedArea = String(outside);
  markers.push(marker);
}
function labelBox(point, screen) {
  const width = Math.max(44, point.name.length * 13 + 12);
  return { left: screen.x + 14, top: screen.y - 8, right: screen.x + 14 + width, bottom: screen.y + 13 };
}
function boxesOverlap(a, b) {
  return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
}
function renderStations() {
  if (!data || !map || nationalPicker?.showing) return;
  if (mapFirst && (!map.getContainer().clientWidth || !map.getContainer().clientHeight)) return;
  markerLayer.clearLayers();
  markers.length = 0;
  const bounds = map.getBounds().pad(.05);
  const visible = data.points.filter((point) => bounds.contains([point.lat, point.lng])
    && pointHasVerifiedGeometry(point));
  const zoom = map.getZoom();
  const pinned = visible.filter((point) => point.id === picked?.id || point.id === origin?.id || point.id === regionalFocus);
  const rest = visible.filter((point) => !pinned.includes(point));
  const labelBoxes = [];
  const canLabel = (point, screen, force = false) => {
    if (!force && zoom < 13) return false;
    const box = labelBox(point, screen);
    if (!force && labelBoxes.some((other) => boxesOverlap(box, other))) return false;
    labelBoxes.push(box);
    return true;
  };
  for (const point of pinned) {
    const screen = map.latLngToContainerPoint([point.lat, point.lng]);
    stationMarker(point, canLabel(point, screen, true));
  }
  if (zoom < 12 || visible.length > 450) {
    const cells = new Map();
    for (const point of rest) {
      const screen = map.latLngToContainerPoint([point.lat, point.lng]);
      const key = `${Math.floor(screen.x / 44)}:${Math.floor(screen.y / 44)}`;
      if (!cells.has(key)) cells.set(key, []);
      cells.get(key).push(point);
    }
    for (const group of cells.values()) {
      if (group.length === 1) { stationMarker(group[0], false); continue; }
      const center = group.reduce((sum, point) => [sum[0] + point.lat / group.length, sum[1] + point.lng / group.length], [0, 0]);
      const label = document.createElement('div');
      label.className = 'cluster';
      label.textContent = `${group.length}站`;
      const marker = L.marker(center, { icon: L.divIcon({ html: label, className: 'cluster-marker', iconSize: [40, 34], iconAnchor: [20, 17] }), title: `放大查看 ${group.length} 個車站` });
      marker.on('click', () => map.setView(center, Math.min(18, zoom + 2))).addTo(markerLayer);
      markers.push(marker);
    }
  } else {
    // Dots stay clickable at every zoom; labels are added only when they do not collide.
    for (const point of rest) {
      const screen = map.latLngToContainerPoint([point.lat, point.lng]);
      stationMarker(point, canLabel(point, screen));
    }
  }
  // Final measured pass: keep the first (pinned-first) label when actual boxes touch.
  const placedLabels = [];
  for (const marker of markerLayer.getLayers()) {
    const label = marker.getElement()?.querySelector('.station-name');
    if (!label) continue;
    const r = label.getBoundingClientRect();
    const box = { left: r.left - 1, top: r.top - 1, right: r.right + 1, bottom: r.bottom + 1 };
    if (placedLabels.some((other) => boxesOverlap(box, other))) label.style.display = 'none';
    else placedLabels.push(box);
  }
}
function renderTracks() {
  if (!data || !map || !trackLayer || nationalPicker?.showing) return;
  if (mapFirst && (!map.getContainer().clientWidth || !map.getContainer().clientHeight)) return;
  trackLayer.clearLayers();
  if (!$('show-tracks').checked) {
    regionRenderSerial++;
    setGeometryNote('鐵路線已隱藏。可在「更多」再打開。');
    return;
  }
  setGeometryNote('');
  void renderOfficialRegion();
}

async function ensureRegionIndex() {
  if (regionIndex) return regionIndex;
  if (!regionIndexPromise) regionIndexPromise = fetch('../data/official-geometry-region/index.json?v=journey-map-v1')
    .then((response) => { if (!response.ok) throw new Error(`region index HTTP ${response.status}`); return response.json(); })
    .then((index) => {
      if (index.schemaVersion !== 1 || !index.grid || !index.cells || !index.routes) throw new Error('invalid region index');
      regionIndex = index;
      if (markerLayer) renderStations();
      return index;
    }).catch((error) => { regionIndexPromise = null; throw error; });
  return regionIndexPromise;
}

async function loadRegionCell(index, key) {
  if (regionCellCache.has(key)) return regionCellCache.get(key);
  if (!regionCellLoads.has(key)) regionCellLoads.set(key, (async () => {
    const cell = index.cells[key];
    if (!cell?.path) throw new Error(`missing regional cell ${key}`);
    const response = await fetch(`../data/official-geometry-region/${cell.path}?v=journey-map-v1`);
    if (!response.ok) throw new Error(`regional cell HTTP ${response.status}`);
    const collection = await response.json();
    if (collection.type !== 'FeatureCollection' || !Array.isArray(collection.features)) throw new Error(`invalid regional cell ${key}`);
    for (const feature of collection.features) {
      const confidence = feature.properties?.confidence;
      if (!feature.id || feature.properties?.routeId !== feature.id || confidence !== 'verified'
        || feature.geometry?.type !== 'MultiLineString' || !Array.isArray(feature.geometry.coordinates)
        || !feature.geometry.coordinates.every((part) => Array.isArray(part) && part.length >= 2 && part.every((point) =>
          Array.isArray(point) && Number.isFinite(point[0]) && Number.isFinite(point[1])
          && Math.abs(point[0]) <= 180 && Math.abs(point[1]) <= 90))) throw new Error(`invalid geometry in ${key}`);
    }
    regionCellCache.set(key, collection);
    return collection;
  })().catch((error) => { regionCellLoads.delete(key); throw error; }).finally(() => regionCellLoads.delete(key)));
  return regionCellLoads.get(key);
}

function bboxIntersectsBounds(bounds, bbox) {
  if (!Array.isArray(bbox) || bbox.length !== 4 || !bbox.every(Number.isFinite)) return false;
  const [west, south, east, north] = bbox;
  return west <= bounds.getEast() && east >= bounds.getWest()
    && south <= bounds.getNorth() && north >= bounds.getSouth();
}

async function loadExternalGeometry(index, routeId) {
  const metadata = index.routes[routeId];
  if (!metadata?.geometryAsset) throw new Error(`missing external geometry asset for ${routeId}`);
  const assetPath = metadata.geometryAsset;
  if (!assetPath.startsWith('osm-derived/') || assetPath.includes('..') || assetPath.startsWith('/')) {
    throw new Error(`invalid external geometry asset path for ${routeId}`);
  }
  const key = `${routeId}:${assetPath}`;
  if (externalGeometryCache.has(key)) return externalGeometryCache.get(key);
  if (!externalGeometryLoads.has(key)) externalGeometryLoads.set(key, (async () => {
    const response = await fetch(`../data/${assetPath}?v=journey-map-v1`);
    if (!response.ok) throw new Error(`external geometry HTTP ${response.status}`);
    const collection = await response.json();
    if (collection.type !== 'FeatureCollection' || !Array.isArray(collection.features)
      || collection.license !== metadata.license || collection.licenseUrl !== metadata.licenseUrl
      || collection.attribution !== metadata.attribution) throw new Error(`invalid external geometry metadata for ${routeId}`);
    const features = collection.features.filter((feature) => feature.id === routeId);
    if (features.length !== 1) throw new Error(`external geometry route identity mismatch for ${routeId}`);
    const feature = features[0];
    const coordinates = feature.geometry?.coordinates;
    if (feature.properties?.routeId !== routeId || feature.properties?.confidence !== 'verified'
      || feature.properties?.geometrySource !== metadata.geometrySource
      || feature.properties?.sourceUrl !== metadata.sourceUrl
      || feature.properties?.relationVersion !== metadata.sourceRelationVersion
      || feature.properties?.license !== metadata.license
      || feature.properties?.licenseUrl !== metadata.licenseUrl
      || feature.geometry?.type !== 'MultiLineString' || !Array.isArray(coordinates)
      || !coordinates.every((part) => Array.isArray(part) && part.length >= 2 && part.every((point) =>
        Array.isArray(point) && Number.isFinite(point[0]) && Number.isFinite(point[1])
        && Math.abs(point[0]) <= 180 && Math.abs(point[1]) <= 90))) {
      throw new Error(`invalid external geometry feature for ${routeId}`);
    }
    externalGeometryCache.set(key, collection);
    return collection;
  })().catch((error) => { externalGeometryLoads.delete(key); throw error; }).finally(() => externalGeometryLoads.delete(key)));
  return externalGeometryLoads.get(key);
}

const COMPANY_LINE_INDEX_CACHE = new Map();
// Round caps add roughly one stroke-width to each tiny dash, yielding a visible 3–5px accent.
// The gap minus the caps leaves roughly 76–110px of uninterrupted company color.
const COMPANY_ROUTE_STRIPES = [
  { color: '#F0CB12', dashArray: '0.5 96' },
  { color: '#D63284', dashArray: '0.5 88' },
  { color: '#00A0C6', dashArray: '0.5 104' },
  { color: '#F07816', dashArray: '0.5 92' },
  { color: '#7650B8', dashArray: '0.5 108' },
  { color: '#2E9E4B', dashArray: '0.5 84' },
  { color: '#2878D5', dashArray: '0.5 100' },
];

function needsDarkOutline(color) {
  const hex = /^#([\da-f]{6})$/i.exec(color)?.[1];
  if (!hex) return false;
  const channels = [0, 2, 4].map((offset) => {
    const channel = parseInt(hex.slice(offset, offset + 2), 16) / 255;
    return channel <= .04045 ? channel / 12.92 : ((channel + .055) / 1.055) ** 2.4;
  });
  const luminance = .2126 * channels[0] + .7152 * channels[1] + .0722 * channels[2];
  return (1.05 / (luminance + .05)) < 3;
}

function stripeForCompanyLine(index, routeId, properties, companyColor) {
  const company = String(properties?.company ?? '').trim();
  const line = String(properties?.line ?? index.routes[routeId]?.line ?? '').trim();
  if (!company || !line) return null;
  let linePositions = COMPANY_LINE_INDEX_CACHE.get(company);
  if (!linePositions) {
    const lines = [...new Set(Object.values(index.routes)
      .filter((route) => route.company === company)
      .map((route) => String(route.line ?? '').trim())
      .filter(Boolean))]
      .sort((a, b) => a.localeCompare(b, 'ja'));
    linePositions = new Map(lines.map((name, position) => [name, position]));
    COMPANY_LINE_INDEX_CACHE.set(company, linePositions);
  }
  if (linePositions.size < 2) return null;
  const position = linePositions.get(line);
  if (position === undefined || position === 0 || position % 4 !== 1) return null;
  let stripeIndex = Math.floor((position - 1) / 4) % COMPANY_ROUTE_STRIPES.length;
  if (COMPANY_ROUTE_STRIPES[stripeIndex].color.toLowerCase() === String(companyColor).toLowerCase()) {
    stripeIndex = (stripeIndex + 1) % COMPANY_ROUTE_STRIPES.length;
  }
  return COMPANY_ROUTE_STRIPES[stripeIndex];
}

function stripeOffsetForPath(routeId, path, dashArray) {
  const period = dashArray.split(/\s+/).map(Number).reduce((sum, value) => sum + value, 0);
  if (!Number.isFinite(period) || period <= 0 || !path.length) return '0';
  const first = path[0];
  const last = path[path.length - 1];
  const key = `${routeId}:${first[0].toFixed(5)},${first[1].toFixed(5)}:${last[0].toFixed(5)},${last[1].toFixed(5)}`;
  let hash = 2166136261;
  for (const char of key) hash = Math.imul(hash ^ char.codePointAt(0), 16777619);
  return String((hash >>> 0) % period);
}

function renderCompanyColorLegend(companyColors) {
  const container = $('company-color-legend');
  const summary = $('company-color-summary');
  const details = $('company-color-details');
  if (!container || !summary || !details) return;
  const companies = [...companyColors.keys()].sort((a, b) => a.localeCompare(b, 'ja'));
  container.replaceChildren();
  container.setAttribute('role', 'list');
  for (const company of companies) {
    const row = document.createElement('span');
    row.className = 'company-color-key';
    row.setAttribute('role', 'listitem');
    const swatch = document.createElement('span');
    swatch.className = 'company-color-swatch';
    const color = companyColors.get(company);
    swatch.style.backgroundColor = color;
    if (needsDarkOutline(color)) swatch.style.outline = '1px solid #172c26';
    const label = document.createElement('span');
    label.textContent = company;
    row.append(swatch, label);
    container.append(row);
  }
  details.hidden = companies.length === 0;
  summary.textContent = companies.length ? `本區 ${companies.length} 家公司的主色` : '本區公司主色';
}

function regionKeysForBounds(index, bounds) {
  const lngStep = Number(index.grid.longitudeDegrees);
  const latStep = Number(index.grid.latitudeDegrees);
  if (!(lngStep > 0 && latStep > 0)) throw new Error('invalid regional grid');
  const x0 = Math.floor(bounds.getWest() / lngStep);
  const x1 = Math.floor(bounds.getEast() / lngStep);
  const y0 = Math.floor(bounds.getSouth() / latStep);
  const y1 = Math.floor(bounds.getNorth() / latStep);
  const keys = [];
  for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) {
    const key = `lon${x}_lat${y}`;
    if (index.cells[key]) keys.push(key);
  }
  return keys;
}

function joinTouchingSegments(segments) {
  const paths = [];
  const same = (a, b) => a[0] === b[0] && a[1] === b[1];
  for (const segment of segments) {
    if (!Array.isArray(segment) || segment.length < 2) continue;
    let path = segment.slice();
    let joined = true;
    while (joined) {
      joined = false;
      for (let index = 0; index < paths.length; index++) {
        const existing = paths[index];
        const head = existing[0];
        const tail = existing.at(-1);
        const first = path[0];
        const last = path.at(-1);
        if (same(tail, first)) path = [...existing, ...path.slice(1)];
        else if (same(tail, last)) path = [...existing, ...path.slice(0, -1).reverse()];
        else if (same(head, last)) path = [...path, ...existing.slice(1)];
        else if (same(head, first)) path = [...path.slice().reverse(), ...existing.slice(1)];
        else continue;
        paths.splice(index, 1);
        joined = true;
        break;
      }
    }
    paths.push(path);
  }
  return paths;
}

async function renderOfficialRegion() {
  const serial = ++regionRenderSerial;
  setGeometryNote('');
  delete document.body.dataset.officialVisibleRoutes;
  delete document.body.dataset.officialVisibleParts;
  delete document.body.dataset.officialLoadedCells;
  try {
    const index = await ensureRegionIndex();
    if (serial !== regionRenderSerial) return;
    const bounds = map.getBounds().pad(.12);
    const keys = regionKeysForBounds(index, bounds);
    if (keys.length > 24) {
      setGeometryNote('請放大地圖，先顯示附近路線。');
      return;
    }
    const visibleBounds = map.getBounds().pad(.2);
    const externalRouteIds = Object.entries(index.routes)
      .filter(([, route]) => route.confidence === 'verified' && route.geometryAsset
        && bboxIntersectsBounds(visibleBounds, route.geometryBounds))
      .map(([routeId]) => routeId);
    const [regionalCollections, externalCollections] = await Promise.all([
      Promise.all(keys.map((key) => loadRegionCell(index, key))),
      Promise.all(externalRouteIds.map((routeId) => loadExternalGeometry(index, routeId))),
    ]);
    if (serial !== regionRenderSerial) return;
    const collections = [...regionalCollections, ...externalCollections];
    const byRoute = new Map();
    for (const collection of collections) for (const feature of collection.features) {
      if (feature.properties?.confidence !== 'verified') continue;
      let item = byRoute.get(feature.id);
      if (!item) {
        item = { properties: feature.properties, parts: [], signatures: new Set() };
        byRoute.set(feature.id, item);
      }
      for (const part of feature.geometry.coordinates) {
        const signature = part.map(([lng, lat]) => `${Number(lng).toFixed(6)},${Number(lat).toFixed(6)}`).join(';');
        if (item.signatures.has(signature)) continue;
        item.signatures.add(signature);
        item.parts.push(part);
      }
    }
    const visibleRoutes = new Set();
    const visibleByRoute = new Map();
    for (const [routeId, item] of byRoute) {
      const visibleComponents = [];
      for (const component of item.parts) {
        const points = component.map(([lng, lat]) => [lat, lng]);
        const layerBounds = L.latLngBounds(points);
        if (!visibleBounds.intersects(layerBounds)) continue;
        visibleComponents.push(points);
      }
      if (visibleComponents.length) {
        visibleRoutes.add(routeId);
        visibleByRoute.set(routeId, { item, visibleComponents });
      }
    }
    const visibleCompanies = [...visibleByRoute.values()].map(({ item }) =>
      String(item.properties.company ?? '').trim() || '未分類路線');
    const companyColors = assignCompanyColors(visibleCompanies);
    let visibleParts = 0;
    for (const [routeId, { item, visibleComponents }] of visibleByRoute) {
        const paths = joinTouchingSegments(visibleComponents);
        const highlighted = [originRoute?.id, activeRoute?.id, pickedRoute?.id].includes(routeId);
        const companyName = String(item.properties.company ?? '').trim() || '未分類路線';
        const companyColor = companyColors.get(companyName);
        const stripe = stripeForCompanyLine(index, routeId, item.properties, companyColor);
        const lineWeight = highlighted ? 4.8 : 4.2;
        const sharedStyle = {
          opacity: .98,
          lineCap: 'round', lineJoin: 'round',
          smoothFactor: item.properties.geometrySource === 'OpenStreetMap' ? 0 : 1,
          interactive: false,
        };
        if (geometrySource !== 'official') L.polyline(paths, {
          ...sharedStyle, color: '#fff', weight: lineWeight + 4.4,
          className: 'verified-track-halo',
        }).addTo(trackLayer);
        if (needsDarkOutline(companyColor)) L.polyline(paths, {
          ...sharedStyle, color: '#172c26', weight: lineWeight + 1,
          className: 'verified-track-outline',
        }).addTo(trackLayer);
        L.polyline(paths, {
          ...sharedStyle, color: companyColor, weight: lineWeight,
          className: 'verified-track-company',
        }).addTo(trackLayer);
        if (stripe) {
          for (const path of paths) {
            if (path.length < 2) continue;
            L.polyline(path, {
              ...sharedStyle, color: stripe.color, weight: Math.max(3.4, lineWeight - 0.7),
              dashArray: stripe.dashArray,
              dashOffset: stripeOffsetForPath(routeId, path, stripe.dashArray),
              lineCap: 'round', className: 'verified-track-stripe',
            }).addTo(trackLayer);
          }
        }
        visibleParts += visibleComponents.length;
    }
    renderCompanyColorLegend(companyColors);
    for (const key of regionCellCache.keys()) if (!keys.includes(key)) regionCellCache.delete(key);
    setGeometryNote('');
    document.body.dataset.officialVisibleRoutes = String(visibleRoutes.size);
    document.body.dataset.officialVisibleParts = String(visibleParts);
    document.body.dataset.officialLoadedCells = String(keys.length);
  } catch (error) {
    if (serial !== regionRenderSerial) return;
    setGeometryNote('路線暫時載入唔到，車站仍然可以點選。');
  }
}

function appendSearchResult(list, point, lineStation = false) {
  const button = document.createElement('button');
  button.type = 'button';
  button.dataset.pointId = point.id;
  button.className = `result${lineStation ? ' line-station' : ''}${picked?.id === point.id ? ' active' : ''}`;
  button.setAttribute('aria-selected', picked?.id === point.id ? 'true' : 'false');
  const name = document.createElement('span');
  name.textContent = point.name;
  const detail = document.createElement('small');
  if (lineStation) {
    detail.textContent = '沿線車站 · 按此選為落車站';
  } else {
    const km = distanceMeters(map.getCenter(), point) / 1000;
    const nearby = cityAnchors.reduce((best, anchor) => !best || distanceMeters(anchor, point) < distanceMeters(best, point) ? anchor : best, null);
    const lines = (data.routesByPoint.get(point.id) || []).map(routeLabel);
    const lineText = lines.length ? `${lines.join(' / ')} · ` : '';
    detail.textContent = `${lineText}${nearby ? `近${nearby.name} · ` : ''}距圖中心 ${km < 1 ? `${Math.round(km * 1000)}m` : `${Math.round(km)}km`}`;
  }
  detail.prepend(`${pointPrefectureText(point)} · `);
  button.append(name, detail);
  const resultRoute = lineStation ? activeRoute : null;
  button.addEventListener('click', () => {
    selectPoint(point, true);
    if (journeyPicker && resultRoute && (!mapFirst || lineListOpen)) {
      const matching = serviceRows(point).filter(row => row.pathId === resultRoute.id && row.company === resultRoute.company && row.line === resultRoute.line);
      if (matching.length === 1) { pickedService = matching[0]; updateSelection(); renderTracks(); }
    }
  });
  list.append(button);
}

function appendSearchGroup(list, text, count) {
  const label = document.createElement('p');
  label.className = 'search-group-label';
  label.textContent = text;
  if (Number.isFinite(count)) {
    const detail = document.createElement('small');
    detail.textContent = `（${count} 站）`;
    label.append(detail);
  }
  list.append(label);
}

function showSearch() {
  if (!data) return;
  const query = $('station-search').value.trim();
  renderLineStationChooser();
  const list = $('search-results');
  list.replaceChildren();
  // An automatically highlighted geometry line must never silently pin the user's search result.
  const routePoints = activeRoute ? routeStations(data.points, activeRoute) : [];
  const lineMatches = routePoints.filter((point) => !query || point.name.includes(query));
  const showLine = !!activeRoute && (lineListOpen || (!!query && (!mapFirst || !!originService || !!fixedOriginIdentity)));
  if (!query && lineListOpen && activeRoute) {
    list.hidden = true;
    return;
  }
  list.hidden = !stationListVisible(query, lineListOpen, !!activeRoute);
  if (list.hidden) return;

  if (showLine) {
    appendSearchGroup(list, `沿線：${routeLabel(activeRoute)}`, lineMatches.length);
    if (lineMatches.length) {
      for (const point of lineMatches) appendSearchResult(list, point, true);
    } else {
      const note = document.createElement('p');
      note.className = 'note';
      note.textContent = `這條線沒有符合「${query}」的車站；下面可搜尋其他路線。`;
      list.append(note);
    }
  }

  if (query) {
    const shownIds = new Set(showLine ? lineMatches.map((point) => point.id) : []);
    const others = searchMapPoints(data.points, query, map.getCenter(), 25)
      .filter((point) => !shownIds.has(point.id));
    if (others.length) {
      appendSearchGroup(list, showLine ? '其他路線車站（可能要轉乘）' : '搜尋結果');
      for (const point of others) appendSearchResult(list, point);
    }
    if (!showLine && !others.length) {
      const note = document.createElement('p');
      note.className = 'note';
      note.textContent = '沒有找到這個站；可拖動地圖或換都道府縣。';
      list.append(note);
    }
  }
}
// The advanced list is a child of this picker: Back restores the same map view.
const advancedLink = document.querySelector('a[href="./line-browser.html"]');
const inReminderPicker = embedded && window.top !== window.parent && document.referrer.startsWith(location.origin + "/");
if (inReminderPicker) window.addEventListener('message', event => {
  if (event.source === window.top && event.origin === location.origin && event.data?.type === 'jtr-prefecture-state') {
    setPrefecturesOpen(event.data.open === true, false);
  }
});
if (inReminderPicker && advancedLink) {
  advancedLink.addEventListener('click', event => {
    event.preventDefault(); window.top.postMessage({type:'jtr-open-advanced'}, location.origin);
  });
  window.addEventListener('message', event => {
    if (event.source !== window.top || event.origin !== location.origin || event.data?.type !== 'jtr-advanced-candidate') return;
    const c = event.data.candidate;
    const point = data?.points.find(p => p.name === c?.name && p.ids.includes(c.id));
    const route = point && routesAt(point).find(r => r.id === c.pathId && r.line === c.line && r.company === c.company);
    if (!route) { window.top.postMessage({type:'jtr-advanced-rejected'},location.origin); return; }
    document.querySelector('.map-more').open = false;
    $('station-search').value = '';
    selectPoint(point, true); if (!origin) activeRoute = route;
    pickedRoute = route;
    if (journeyPicker) { pickedService = serviceRows(point).find(row => row.id === c.id && row.pathId === route.id) || null; updateSelection(); }
    renderLinePanel();
    window.top.postMessage({type:'jtr-advanced-applied'},location.origin);
  });
}
$('search-form').addEventListener('submit', (event) => { event.preventDefault(); showSearch(); });
$('station-search').addEventListener('input', showSearch);
$('station-search').addEventListener('focus', () => {
  if ($('station-search').value.trim() || lineListOpen) showSearch();
});
$('line-list-toggle').addEventListener('click', () => setLineListOpen(!lineListOpen));
$('line-station-chooser').addEventListener('change', () => {
  const point = data?.points.find((candidate) => candidate.id === $('line-station-chooser').value);
  const chosenRoute = activeRoute;
  if (point) {
    selectPoint(point, true);
    if (journeyPicker && chosenRoute) {
      const matching = serviceRows(point).filter(row => row.pathId === chosenRoute.id && row.company === chosenRoute.company && row.line === chosenRoute.line);
      if (matching.length === 1) { pickedService = matching[0]; updateSelection(); renderTracks(); }
    }
  }
});
$('line-panel').addEventListener('toggle', () => {
  const panel = $('line-panel');
  if (journeyPicker) setLineListOpen(panel.open);
  document.body.classList.toggle('route-panel-open', !panel.hidden && panel.open);
  $('line-panel-summary').textContent = panel.open ? '收起' : origin ? `${origin.name} · 沿線站` : '路線／沿線站';
  preserveMapViewAfterLayoutChange();
});
document.querySelector('.map-more').addEventListener('toggle', preserveMapViewAfterLayoutChange);
setupPrefectureList();
$('origin-view').addEventListener('click', () => { if (origin) {cancelLocalLocation();map.setView([origin.lat, origin.lng], 14);} });
$('show-tracks').addEventListener('change', renderTracks);
$('line-chooser').addEventListener('change', () => {
  const route = originRoutes.find((candidate) => candidate.id === $('line-chooser').value);
  if (!route) return;
  activeRoute = route;
  pickedRoute = !origin && picked && route.pointIds.includes(picked.id) ? route : null;
  if (picked && !route.pointIds.includes(picked.id)) picked = null;
  $('station-search').value = '';
  updateSelection();
  renderStations();
  renderLinePanel();
  showSearch();
  status(`已轉到${routeLabel(route)}。點地圖或按「沿線站」。`);
});
$('destination-line-chooser').addEventListener('change', () => {
  if (journeyPicker || mapFirst) {
    pickedService = serviceRows(picked).find(row => row.id === $('destination-line-chooser').value) || null;
    pickedRoute = pickedService && routesAt(picked).find(route => route.id === pickedService.pathId) || null;
    if (pickingOrigin() && pickedService) confirmJourneyOrigin();
    else { updateSelection(); renderTracks(); }
    return;
  }
  const route = routesAt(picked).find((candidate) => candidate.id === $('destination-line-chooser').value);
  if (!route) return;
  pickedRoute = route;
  renderTracks();
  status(`已選落車線：${routeLabel(route)}。確認後會用這條線接駁。`);
});
$('pick-origin').addEventListener('click', () => {
  if (journeyPicker) { confirmJourneyOrigin(); return; }
  if (!picked || (fixedOriginName && (!needsOriginConfirmation || picked.name !== fixedOriginName))) return;
  if (mapFirst && !journeySelection(picked, pickedService)) return;
  if (confirmedDestination) {
    const selectedOrigin = mapFirst ? journeySelection(picked, pickedService) : resolveSelection(picked, activeRoute, reminderCatalog);
    if (!selectedOrigin) {
      selectionError('這條線的車站只供地圖查看，未能用於行程。請選另一條有站序的路線或車站。');
      return;
    }
    if (selectedOrigin.ids.includes(confirmedDestination.id)) {
      selectionError('上車站與落車站相同。請選另一個上車站；已保留落車站。');
      return;
    }
    applySelection({ origin: selectedOrigin, destination: confirmedDestination });
    return;
  }
  origin = picked;
  originRoute = mapFirst ? pickedRoute : activeRoute;
  if (mapFirst) originService = pickedService;
  originConfirmed = !!fixedOriginName;
  picked = null;
  if (mapFirst) pickedService = null;
  pickedRoute = null;
  $('line-panel').open = false;
  activeRoute = null;
  $('station-search').value = '';
  updateSelection();
  renderStations();
  renderLinePanel();
  showSearch();
  status(activeRoute
    ? `起站已選好。點地圖或按「沿線站」。`
    : '起站已選好，但找不到這條路線的站序；請直接搜尋或點地圖揀落車站。');
});
$('pick-destination').addEventListener('click', () => {
  if (journeyPicker) {
    if (mapFirst && origin) { submitCurrentMatch(pickedService); return; }
    const destination = journeySelection(picked, pickedService);
    const selectedOrigin = journeySelection(origin, originService);
    if (!destination || !selectedOrigin || destination.ids.includes(selectedOrigin.id)) {
      selectionError('請選擇不同的落車站，並確認路線。'); return;
    }
    applySelection({ origin: selectedOrigin, destination }); return;
  }
  if (!picked || (origin && picked.id === origin.id) || (needsOriginConfirmation && !originConfirmed)) return;
  if (mapFirst && origin) { submitCurrentMatch(pickedService); return; }
  const destinationRoute = pickedRoute && pickedRoute.pointIds.includes(picked.id)
    ? pickedRoute
    : activeRoute && activeRoute.pointIds.includes(picked.id) ? activeRoute : null;
  const destination = mapFirst ? journeySelection(picked, pickedService) : resolveSelection(picked, destinationRoute, reminderCatalog);
  const selectedOrigin = fixedOriginIdentity || (origin && (mapFirst && originService ? journeySelection(origin, originService) : resolveSelection(origin, originRoute, reminderCatalog)));
  if (!destination || (origin && !selectedOrigin)) {
    selectionError('這條線的車站只供地圖查看，未能用於行程。請在路線選單揀另一條有站序的路線，或選另一個車站。');
    return;
  }
  const selection = {
    origin: fixedOriginName && !originConfirmed ? null : selectedOrigin,
    destination,
  };
  applySelection(selection);
});
function applySelection(selection) {
  selectionError();
  if (embedded) {
    window.parent.postMessage({ type: 'jtr-map-destination', selection }, location.origin);
  } else {
    try {
      sessionStorage.setItem('jtr.mapSelection', JSON.stringify(selection));
      location.assign(new URL('../?railmap_apply=1', location.href).href);
    } catch {
      status('無法接回提醒器，請在主頁按「在地圖揀站」再選。');
    }
  }
}
window.addEventListener('message', (event) => {
  if (embedded && event.origin === location.origin && event.source === window.parent
    && event.data?.type === 'jtr-map-rejected') {
    selectionError('未能確認這個車站或路線。請重新選擇正確公司／路線，再按確認；原有落車站未有更改。');
  }
});
$('geometry-source').addEventListener('change', (event) => {
  geometrySource = event.target.value;
  syncGeometryBackground();
  renderTracks();
});

$('share-map').addEventListener('click', () => { void shareMap(); });
$('locate').addEventListener('click', () => {
  if (!map || locating) return;
  if (!navigator.geolocation) { status('這個瀏覽器不能定位；可選都道府縣或拖動地圖。'); return; }
  locating = true;
  $('locate').disabled = true;
  status('正在找你的位置…');
  const revision=nationalPicker?.revision;
  const request=++localLocationRevision;
  const current=() => request===localLocationRevision && pickerVisible() && (!nationalPicker || (revision===nationalPicker.revision && !nationalPicker.showing));
  const finish=() => {if(request===localLocationRevision){locating=false; $('locate').disabled=false;}};
  navigator.geolocation.getCurrentPosition(async (position) => {
    if (!current()) {finish();return;}
    let match;
    try { match=nationalPicker ? await nationalPicker.checkFix(position) : matchPrefLocation(position, data.points, {polygons: await loadPrefBoundaries(), getPrefCode: p => stationPrefectureCodes(p, prefCodes)}); }
    catch (_) { match={ok:false, code:'unavailable'}; }
    finally { finish(); }
    if (!current()) return;
    if (match && !match.ok) {status('未能確認附近嘅都道府縣；可直接揀地區或拖動地圖，沒有改動所選地區。');return;}
    const area=match && areaForCode(match.prefCode);
    if(area)setSelectedArea(area);
    map.setView([position.coords.latitude, position.coords.longitude], 14);
    status(area ? `已移到你附近。按定位估計，你喺${area.label}。` : '已移到你附近。');
  }, () => {
    const active=current(); finish(); if(!active)return;
    status('未能定位；可選都道府縣、找站名或拖動地圖。');
  }, { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 });
});
document.addEventListener('visibilitychange', () => {if(document.hidden)cancelLocalLocation();});
window.addEventListener('message', event => {
  if(event.origin===location.origin && event.source===window.parent && event.data?.type==='jtr-map-first-reset')cancelLocalLocation();
});

async function init() {
  if (!window.L) throw new Error('地圖程式未載入，請重新開啟。');
  const responses = await Promise.all([fetch('../data/lines.json?v=journey-map-v1'), fetch('../data/stations.json?v=journey-map-v1'), fetch('../data/lite-stations.json?v=journey-map-v1'), fetch('./station-prefectures.json')]);
  if (responses.some((response) => !response.ok)) throw new Error('車站資料未載入，請重新開啟。');
  const [lines, catalog, lite, codeIndex] = await Promise.all(responses.map((response) => response.json()));
  reminderCatalog = selectableCatalog(catalog, lite);
  data = buildMapData(lines, catalog);
  if (!data.points.length) throw new Error('沒有可顯示的車站座標。');
  stationsByPrefecture = new Map(PREFECTURES.map((item) => [item.name, []]));
  prefCodes=codeIndex;
  for (const point of data.points) {
    for (const code of stationPrefectureCodes(point, prefCodes)) {
      const prefecture = PREFECTURES[Number(code)-1];
      if (prefecture) stationsByPrefecture.get(prefecture.name).push(point);
    }
  }
  cityAnchors = ['東京','横浜','大阪','京都','名古屋','札幌','博多','広島','福山','徳島','高松','仙台','金沢','長野','新潟','岡山','松山','鹿児島中央','那覇'].map((name) => findMapPoint(data.points, name)).filter(Boolean);
  const defaultPoint = nationalMode ? {lat:37,lng:138} : (findMapPoint(data.points, '東京') || data.points[0]);
  // Leaflet's Canvas renderer sets dash lengths but ignores dashOffset; apply it around each stroke.
  const OffsetCanvas = L.Canvas.extend({
    _fillStroke(ctx, layer) {
      const previousOffset = ctx.lineDashOffset;
      ctx.lineDashOffset = Number(layer.options.dashOffset) || 0;
      try { L.Canvas.prototype._fillStroke.call(this, ctx, layer); }
      finally { ctx.lineDashOffset = previousOffset; }
    },
  });
  map = L.map('map', { preferCanvas: true, renderer: new OffsetCanvas(), minZoom: 4, maxZoom: 18 }).setView([defaultPoint.lat, defaultPoint.lng], nationalMode ? 5 : 13);
  if (mapFirst) map.zoomControl.setPosition('bottomleft');
  lastMapSize = map.getSize();
  window.addEventListener('resize', preserveMapViewAfterLayoutChange);
  addMapViewControls();
  trackLayer = L.layerGroup().addTo(map);
  markerLayer = L.layerGroup().addTo(map);
  prefectureOutline = createPrefectureOutline(map, L, {onViewChange: cancelLocalLocation});
  // Read-only diagnostics preserve the existing rail canvas/layer test contract.
  window.JTRPrefectureOutline = Object.freeze({snapshot: () => prefectureOutline.snapshot(),
    stationPrefectures: id => stationPrefectureCodes(data.points.find(point => point.id === id || point.ids.includes(id)), prefCodes)});
  baseTiles = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '',
    maxZoom: 19, updateWhenIdle: true, keepBuffer: 1,
  });
  map.attributionControl.addAttribution('&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap contributors</a> · 山手線軌道 <a href="https://opendatacommons.org/licenses/odbl/1-0/" target="_blank" rel="noopener">ODbL 1.0</a>');
  if (geometrySource !== 'official') baseTiles.addTo(map);
  let tileWarningShown = false;
  baseTiles.on('tileerror', () => {
    if (!tileWarningShown) { tileWarningShown = true; status('底圖暫時未載入，車站及鐵路線仍可點選。'); }
  });
  origin = pointWithIds(fixedOriginName || params.get('origin'), params.get('originIds'));
  if (origin && fixedOriginName && params.has('originId')) {
    fixedOriginIdentity = exactContext(data.points, fixedOriginName, params.get('originIds'),
      reminderCatalog, params.get('originId'), params.get('originCompany'), params.get('originLine'));
    if (fixedOriginIdentity) {
      const row = reminderCatalog.get(fixedOriginIdentity.id);
      originRoute = routesAt(origin).find(route => route.id === row.pathId) || null;
      activeRoute = originRoute;
    }
  }
  picked = pointWithIds(params.get('destination'), params.get('destinationIds'));
  if (selectionPurpose === 'origin' && !fixedOriginName) {
    confirmedDestination = exactContext(data.points, params.get('destination'), params.get('destinationIds'),
      reminderCatalog, params.get('destinationId'), params.get('destinationCompany'), params.get('destinationLine'));
    if (confirmedDestination) { picked = null; origin = null; }
  }
  if (fixedOriginName) {
    const candidates = data.points.filter((point) => point.name === fixedOriginName);
    needsOriginConfirmation = candidates.length > 1 && candidates.some((point) => distanceMeters(point, candidates[0]) > 1500);
    originConfirmed = !!origin && !!params.get('originIds') && origin.ids.some((id) => {
      try { return JSON.parse(params.get('originIds')).includes(id); } catch { return false; }
    });
    if (needsOriginConfirmation && !originConfirmed) { origin = null; picked = null; }
  }
  if (mapFirst && journeyPicker && origin) {
    const identity = fixedOriginIdentity || (params.get('originId') && exactContext(data.points,
      origin.name, params.get('originIds'), reminderCatalog, params.get('originId'),
      params.get('originCompany'), params.get('originLine')));
    const rows = serviceRows(origin);
    originService = identity ? reminderCatalog.get(identity.id) : rows.length === 1 ? rows[0] : null;
    if (originService) {
      originRoute = routesAt(origin).find(route => route.id === originService.pathId) || null;
      activeRoute = originRoute;
    } else {
      // A retained multi-service origin needs an explicit service, never its first ID.
      savedDestination = picked ? { point: picked, service: null } : null;
      editingOrigin = true; picked = origin; pickedService = null;
    }
  }
  const sharedAreaStations = sharedPrefecture ? stationsByPrefecture.get(areaForCode(sharedPrefecture).name) || [] : [];
  const sharedHub = sharedAreaStations.find(point => point.name === hubs[Number(sharedPrefecture)-1]) || sharedAreaStations[0];
  const initialPoint = origin || picked || confirmedDestination || sharedHub || defaultPoint;
  let initialCenter = [initialPoint.lat, initialPoint.lng];
  let initialZoom = origin || picked || confirmedDestination ? 14 : sharedHub ? 13 : nationalMode ? 5 : 13;
  const requestedCenter = params.get('center')?.split(',').map(Number);
  const requestedZoom = Number(params.get('zoom'));
  if (requestedCenter?.length === 2
      && requestedCenter.every(Number.isFinite)
      && Math.abs(requestedCenter[0]) <= 85
      && Math.abs(requestedCenter[1]) <= 180
      && Number.isFinite(requestedZoom)
      && requestedZoom >= 4 && requestedZoom <= 18) {
    initialCenter = requestedCenter;
    initialZoom = requestedZoom;
  }
  // Save only the final view: an initial animation can let layout restoration retain the old center.
  map.setView(initialCenter, initialZoom, { animate: false });
  const initialCodes = stationPrefectureCodes(origin || picked || confirmedDestination, prefCodes);
  const initialAreaCode = sharedPrefecture || (initialCodes.length === 1 ? initialCodes[0] : null);
  if (initialAreaCode && !nationalPicker?.showing) setSelectedArea(areaForCode(initialAreaCode));
  $('station-search').disabled = false;
  $('geometry-source').value = geometrySource;
  syncGeometryBackground();
  rememberMapView();
  map.on('dragstart zoomstart', cancelLocalLocation);
  map.on('moveend', () => { rememberMapView(); renderTracks(); renderStations(); });
  map.on('click', () => { $('search-results').hidden = true; closePrefectureList(); });
  updateSelection();
  renderTracks();
  renderStations();
  renderLinePanel();
  if (confirmedDestination) {
    status(`已保留落車站「${confirmedDestination.name}」。點選上車站，再按確認，毋須重揀落車站。`);
  } else if (needsOriginConfirmation && !originConfirmed) {
    status(`上車站「${fixedOriginName}」有同名地點，先點圖上正確的起站並確認，再選落車站。`);
    $('station-search').value = fixedOriginName;
    showSearch();
  } else if (activeRoute) {
    showSearch();
    if (origin) status(`已保留起站「${origin.name}」。點地圖或按「沿線站」。`);
    else if (picked) status(`已預選落車站「${picked.name}」；請先選起站，再揀落車站。`);
    else status(`已選擇${routeLabel(activeRoute)}；請先選起站，再揀落車站。`);
  } else status(fixedOriginName ? `已保留起站「${fixedOriginName}」。點選落車站。` : selectionPurpose === 'origin' ? '點選上車站，再按「設為起站」。' : '點選落車站。');
}
setupMapFirst();
if (nationalMode) nationalPicker=createNationalPicker({initial:!explicitView,selectArea:enterLocalArea,
  onOverview:()=>{setSelectedArea(null);if(mapFirst){setMapFirstPanel('tools',false);setMapFirstPanel('selection',false);}}});
init().then(()=>nationalPicker?.ready(data.points, prefCodes)).catch((error) => { nationalPicker?.fail();status(error.message || '地圖未能載入，請重新開啟。'); $('locate').disabled = true; });
