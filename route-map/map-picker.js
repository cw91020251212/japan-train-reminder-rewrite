import { buildMapData, searchMapPoints, findMapPoint, distanceMeters, routeStations } from './map-data.js';

const params = new URLSearchParams(location.search);
const selectionPurpose = params.get('select') === 'origin' ? 'origin' : 'destination';
const embedded = window.parent !== window;
document.body.classList.toggle('embedded', embedded);
const $ = (id) => document.getElementById(id);
const status = (text) => { $('map-status').textContent = text; };
let map, data, picked = null, origin = null;
const fixedOriginName = params.get('fixedOrigin') || null;
let needsOriginConfirmation = false, originConfirmed = false;
const markers = [], tracks = [];
let trackLayer, markerLayer;
let locating = false;
let cityAnchors = [];
let originRoutes = [];
let activeRoute = null;
let originRoute = null;
let pickedRoute = null;
let geometrySource = params.get('geometry') === 'official' ? 'official' : 'site';
let regionIndex = null;
let regionIndexPromise = null;
const regionCellCache = new Map();
const regionCellLoads = new Map();
let regionRenderSerial = 0;
let baseTiles;

const mapControlIcons = {
  expand: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 8V3h5M16 3h5v5M21 16v5h-5M8 21H3v-5"/></svg>',
  collapse: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 8h5V3M21 8h-5V3M3 16h5v5M21 16h-5v5"/></svg>',
  layers: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 3 9 5-9 5-9-5 9-5Z"/><path d="m3 12 9 5 9-5M3 16l9 5 9-5"/></svg>',
  share: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15V3M7 8l5-5 5 5"/><path d="M5 12v8h14v-8"/></svg>',
};

function updateMapViewControls() {
  const fullscreenButton = $('fullscreen-toggle');
  if (fullscreenButton) {
    const on = document.body.classList.contains('map-fullscreen');
    fullscreenButton.innerHTML = on ? mapControlIcons.collapse : mapControlIcons.expand;
    fullscreenButton.setAttribute('aria-label', on ? '退出全畫面' : '進入全畫面');
    fullscreenButton.setAttribute('title', on ? '退出全畫面' : '進入全畫面');
    fullscreenButton.setAttribute('aria-pressed', String(on));
  }

  const backgroundButton = $('background-toggle');
  if (backgroundButton) {
    const showBackground = geometrySource !== 'official';
    const label = showBackground ? '切換至無底圖多線地圖' : '切換至街道背景地圖';
    backgroundButton.setAttribute('aria-label', label);
    backgroundButton.setAttribute('title', label);
    backgroundButton.setAttribute('aria-pressed', String(showBackground));
  }

  const shareButton = $('share-map');
  if (shareButton) {
    shareButton.setAttribute('aria-label', '分享日本铁路地图');
    shareButton.setAttribute('title', '分享日本铁路地图');
  }
}

function buildMapShareUrl() {
  const url = new URL('./index.html', location.href);
  url.searchParams.set('geometry', geometrySource);
  url.searchParams.set('select', selectionPurpose);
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
  const title = '日本铁路地图 | Japan Rail Map';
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
    status('地图链接已复制，可粘贴到 WhatsApp。');
  } catch {
    window.prompt('复制地图分享链接', url);
  }
}

function applyMapFullscreen(on) {
  document.body.classList.toggle('map-fullscreen', on);
  updateMapViewControls();
  requestAnimationFrame(() => map?.invalidateSize());
  setTimeout(() => map?.invalidateSize(), 80);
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
    options: { position: 'topleft' },
    onAdd() {
      const container = L.DomUtil.create('div', 'leaflet-bar map-view-controls');
      const fullscreenButton = L.DomUtil.create('button', 'map-view-button', container);
      fullscreenButton.type = 'button';
      fullscreenButton.id = 'fullscreen-toggle';
      const backgroundButton = L.DomUtil.create('button', 'map-view-button', container);
      backgroundButton.type = 'button';
      backgroundButton.id = 'background-toggle';
      backgroundButton.innerHTML = mapControlIcons.layers;
      const shareButton = L.DomUtil.create('button', 'map-view-button', container);
      shareButton.type = 'button';
      shareButton.id = 'share-map';
      shareButton.innerHTML = mapControlIcons.share;

      L.DomEvent.disableClickPropagation(container);
      L.DomEvent.disableScrollPropagation(container);
      L.DomEvent.on(fullscreenButton, 'click', (event) => {
        L.DomEvent.stop(event);
        const on = !document.body.classList.contains('map-fullscreen');
        applyMapFullscreen(on);
        if (embedded) window.parent.postMessage({ type: 'jtr-map-fullscreen', on }, location.origin);
      });
      L.DomEvent.on(backgroundButton, 'click', (event) => {
        L.DomEvent.stop(event);
        const source = $('geometry-source');
        if (!source || !map) return;
        const center = map.getCenter();
        const zoom = map.getZoom();
        source.value = geometrySource === 'official' ? 'site' : 'official';
        source.dispatchEvent(new Event('change', { bubbles: true }));
        map.setView(center, zoom, { animate: false });
      });
      L.DomEvent.on(shareButton, 'click', (event) => {
        L.DomEvent.stop(event);
        void shareMap();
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

document.addEventListener('keydown', (event) => {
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

function renderPickedRouteChooser() {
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

function renderLinePanel() {
  const panel = $('line-panel');
  const base = origin || picked;
  if (!base || !data) {
    panel.hidden = true;
    originRoutes = [];
    activeRoute = null;
    pickedRoute = null;
    renderPickedRouteChooser();
    renderTracks();
    $('station-search').placeholder = '站名，例如 新宿';
    return;
  }
  originRoutes = routesAt(base).slice().sort((a, b) =>
    b.pointIds.length - a.pointIds.length || routeLabel(a).localeCompare(routeLabel(b), 'ja'));
  if (!originRoutes.length) {
    panel.hidden = true;
    activeRoute = null;
    pickedRoute = null;
    renderPickedRouteChooser();
    renderTracks();
    $('station-search').placeholder = '站名，例如 新宿';
    return;
  }
  if (!activeRoute || !originRoutes.some((route) => route.id === activeRoute.id)) {
    activeRoute = (origin && originRoute && originRoutes.find((route) => route.id === originRoute.id))
      || (picked && originRoutes.find((route) => route.pointIds.includes(picked.id)))
      || originRoutes[0];
  }
  panel.hidden = false;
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
  const stations = routeStations(data.points, activeRoute);
  const pickOriginHint = !origin && selectionPurpose === 'origin'
    ? originRoutes.length > 1
      ? '同名站有多條線：先在上面揀正確路線，再按「設為起站」。'
      : '按「設為起站」鎖定這條線，再揀落車站。'
    : !origin ? '可先選這個站所屬路線，再沿線揀站；不影響自由揀站。' : '';
  const focusPoint = picked || origin;
  const sequenceIndex = focusPoint ? stations.findIndex((point) => point.id === focusPoint.id) : -1;
  const sequenceHint = sequenceIndex >= 0
    ? `目前選站：${focusPoint.name}，第 ${sequenceIndex + 1}/${stations.length} 站；前站：${sequenceIndex > 0 ? stations[sequenceIndex - 1].name : '起點'}；後站：${sequenceIndex + 1 < stations.length ? stations[sequenceIndex + 1].name : '終點'}。`
    : '點選此線車站後會顯示站序及前後站。';
  $('line-panel-hint').textContent = `${pickOriginHint}${routeLabel(activeRoute)} · ${stations.length} 個車站。${sequenceHint}${origin ? '下面揀落車站，或直接點地圖。' : ''}`;
  $('station-search').placeholder = '沿線車站：輸入或選擇';
  renderPickedRouteChooser();
  renderTracks();
}

function updateSelection() {
  $('selected-name').textContent = picked ? picked.name : '';
  $('origin-label').hidden = !origin && !fixedOriginName;
  $('origin-label').textContent = fixedOriginName ? `${needsOriginConfirmation && !originConfirmed ? '待確認車票起站地點' : '車票起站'}：${fixedOriginName}` : origin ? `起站：${origin.name}` : '';
  $('pick-origin').hidden = !!fixedOriginName && (!needsOriginConfirmation || originConfirmed);
  $('pick-origin').textContent = fixedOriginName ? '確認這個起站' : '設為起站';
  $('pick-origin').disabled = !picked || !!(fixedOriginName && picked.name !== fixedOriginName);
  $('pick-destination').textContent = selectionPurpose === 'origin' ? '確認起站及落車站' : '選為落車站';
  $('pick-destination').disabled = !picked || (selectionPurpose === 'origin' && !origin) || !!(origin && picked.id === origin.id) || (needsOriginConfirmation && !originConfirmed);
  $('origin-view').hidden = !origin;
  syncSearchSelection();
}

function selectPoint(point, move = false, keepResults = false) {
  picked = point;
  pickedRoute = null;
  if (!keepResults) {
    $('search-results').hidden = true;
    $('station-search').blur();
  }
  updateSelection();
  if (move) map.setView([point.lat, point.lng], 15);
  renderStations();
  renderLinePanel();
  if (keepResults) showSearch();
}
function stationMarker(point, showLabel) {
  const node = document.createElement('div');
  const dot = document.createElement('span');
  dot.className = 'station-dot';
  node.append(dot);
  if (showLabel) {
    const label = document.createElement('span');
    label.className = 'station-name';
    label.textContent = point.name;
    node.append(label);
  }
  const marker = L.marker([point.lat, point.lng], {
    icon: L.divIcon({ html: node, className: `station-marker${point.id === picked?.id ? ' picked' : ''}${point.id === origin?.id ? ' origin' : ''}`, iconSize: null, iconAnchor: [6, 6] }),
    title: point.name, alt: point.name, keyboard: true, riseOnHover: true,
    zIndexOffset: point.id === picked?.id ? 1000 : 0,
  });
  const tooltip = document.createElement('span');
  tooltip.textContent = point.name;
  marker.bindTooltip(tooltip, { direction: 'top' }).on('click', () => selectPoint(point));
  marker.addTo(markerLayer);
  const icon = marker.getElement();
  icon.setAttribute('aria-label', `選車站 ${point.name}`);
  icon.dataset.mapStation = point.name;
  icon.dataset.pointId = point.id;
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
  if (!data || !map) return;
  markerLayer.clearLayers();
  markers.length = 0;
  const bounds = map.getBounds().pad(.05);
  const visible = data.points.filter((point) => bounds.contains([point.lat, point.lng]));
  const zoom = map.getZoom();
  const pinned = visible.filter((point) => point.id === picked?.id || point.id === origin?.id);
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
  if (!data || !map || !trackLayer) return;
  trackLayer.clearLayers();
  if (!$('show-tracks').checked) {
    regionRenderSerial++;
    $('geometry-legend').hidden = true;
    $('geometry-note').textContent = '鐵路線已隱藏；站點選擇、站序及行程功能不受影響。';
    return;
  }
  if (geometrySource === 'official') {
    $('geometry-legend').hidden = false;
    void renderOfficialRegion();
    return;
  }
  regionRenderSerial++;
  $('geometry-legend').hidden = true;
  $('geometry-note').textContent = '原地圖模式：保留原有站點及行程功能；原有示意線不一定是經核實的實際軌道。';
  const bounds = map.getBounds().pad(.2);
  const highlighted = new Set([originRoute?.id, activeRoute?.id, pickedRoute?.id].filter(Boolean));
  let visibleTrackCount = 0;
  for (const track of tracks) {
    if (!bounds.intersects(track.bounds)) continue;
    visibleTrackCount++;
    const isHighlighted = highlighted.has(track.id);
    track.casing.setStyle({ weight: isHighlighted ? 9 : 7, opacity: isHighlighted ? .95 : .82 }).addTo(trackLayer);
    track.layer.setStyle({
      color: isHighlighted ? '#c2410c' : '#0f766e',
      weight: isHighlighted ? 5 : 4,
      opacity: isHighlighted ? 1 : .9,
    }).addTo(trackLayer);
  }
  document.body.dataset.siteVisibleTracks = String(visibleTrackCount);
}

async function ensureRegionIndex() {
  if (regionIndex) return regionIndex;
  if (!regionIndexPromise) regionIndexPromise = fetch('../data/official-geometry-region/index.json')
    .then((response) => { if (!response.ok) throw new Error(`region index HTTP ${response.status}`); return response.json(); })
    .then((index) => {
      if (index.schemaVersion !== 1 || !index.grid || !index.cells || !index.routes) throw new Error('invalid region index');
      regionIndex = index;
      return index;
    }).catch((error) => { regionIndexPromise = null; throw error; });
  return regionIndexPromise;
}

async function loadRegionCell(index, key) {
  if (regionCellCache.has(key)) return regionCellCache.get(key);
  if (!regionCellLoads.has(key)) regionCellLoads.set(key, (async () => {
    const cell = index.cells[key];
    if (!cell?.path) throw new Error(`missing regional cell ${key}`);
    const response = await fetch(`../data/official-geometry-region/${cell.path}`);
    if (!response.ok) throw new Error(`regional cell HTTP ${response.status}`);
    const collection = await response.json();
    if (collection.type !== 'FeatureCollection' || !Array.isArray(collection.features)) throw new Error(`invalid regional cell ${key}`);
    for (const feature of collection.features) {
      const confidence = feature.properties?.confidence;
      if (!feature.id || feature.properties?.routeId !== feature.id || !['candidate', 'verified'].includes(confidence)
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

async function renderOfficialRegion() {
  const serial = ++regionRenderSerial;
  $('geometry-legend').hidden = false;
  $('geometry-note').textContent = '正在載入目前地圖視窗內的 N02 官方線形…';
  delete document.body.dataset.officialVisibleRoutes;
  delete document.body.dataset.officialVisibleParts;
  delete document.body.dataset.officialLoadedCells;
  try {
    const index = await ensureRegionIndex();
    if (serial !== regionRenderSerial || geometrySource !== 'official') return;
    const bounds = map.getBounds().pad(.12);
    const keys = regionKeysForBounds(index, bounds);
    if (keys.length > 24) {
      $('geometry-note').textContent = '目前顯示範圍太大；請放大到城市或地區，便會載入該區域多條線形，不會一次下載全日本資料。';
      return;
    }
    const collections = await Promise.all(keys.map((key) => loadRegionCell(index, key)));
    if (serial !== regionRenderSerial || geometrySource !== 'official') return;
    const visibleBounds = map.getBounds().pad(.2);
    const byRoute = new Map();
    for (const collection of collections) for (const feature of collection.features) {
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
    const visibleRoutes = { verified: new Set(), candidate: new Set() };
    let visibleParts = 0;
    for (const [routeId, item] of byRoute) {
      const confidence = item.properties.confidence;
      let routeIsVisible = false;
      for (const component of item.parts) {
        const points = component.map(([lng, lat]) => [lat, lng]);
        const layerBounds = L.latLngBounds(points);
        if (!visibleBounds.intersects(layerBounds)) continue;
        const highlighted = [originRoute?.id, activeRoute?.id, pickedRoute?.id].includes(routeId);
        L.polyline(points, {
          color: confidence === 'verified' ? '#175c9a' : '#a75e2a',
          weight: highlighted ? 5 : confidence === 'verified' ? 4 : 3,
          opacity: confidence === 'verified' ? .95 : .82,
          dashArray: confidence === 'candidate' ? '8 6' : null,
          lineCap: 'round', lineJoin: 'round', smoothFactor: 1,
          interactive: false,
          className: confidence === 'verified' ? 'official-track verified' : 'official-track candidate',
        }).addTo(trackLayer);
        visibleParts++;
        routeIsVisible = true;
      }
      if (routeIsVisible && visibleRoutes[confidence]) visibleRoutes[confidence].add(routeId);
    }
    for (const key of regionCellCache.keys()) if (!keys.includes(key)) regionCellCache.delete(key);
    const verifiedCount = visibleRoutes.verified.size;
    const candidateCount = visibleRoutes.candidate.size;
    const missingRoute = activeRoute && index.routes[activeRoute.id]?.status !== 'matched';
    const yamanote = index.routes.x9042;
    let note = `目前視窗：${verifiedCount} 條可信站序配對、${candidateCount} 組官方路線候選線段集合；共 ${verifiedCount + candidateCount} 條有線形的路線。僅載入本區域。`;
    if (yamanote?.status !== 'matched') note += ' 山手線 N02 線形缺失；保留 30 站與站序，不畫假線。';
    if (missingRoute && activeRoute.id === 'x9042') note += ' 目前所選山手線站序仍可查。';
    if (!visibleParts) note = `目前視窗沒有 N02 線段；${note}`;
    $('geometry-note').textContent = note;
    document.body.dataset.officialVisibleRoutes = String(verifiedCount + candidateCount);
    document.body.dataset.officialVisibleParts = String(visibleParts);
    document.body.dataset.officialLoadedCells = String(keys.length);
  } catch (error) {
    if (serial !== regionRenderSerial) return;
    $('geometry-note').textContent = `N02 區域資料未能載入（${error.message || '資料錯誤'}）；站點、所屬路線與站序功能保留，不以站點直線代替。`;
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
  button.append(name, detail);
  button.addEventListener('click', () => selectPoint(point, true));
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
  const list = $('search-results');
  list.replaceChildren();
  const routePoints = activeRoute ? routeStations(data.points, activeRoute) : [];
  const lineMatches = routePoints.filter((point) => !query || point.name.includes(query));
  list.hidden = !query && !activeRoute;
  if (list.hidden) return;

  if (activeRoute) {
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
    const shownIds = new Set(lineMatches.map((point) => point.id));
    const others = searchMapPoints(data.points, query, map.getCenter(), 25)
      .filter((point) => !shownIds.has(point.id));
    if (others.length) {
      appendSearchGroup(list, activeRoute ? '其他路線車站（可能要轉乘）' : '搜尋結果');
      for (const point of others) appendSearchResult(list, point);
    }
    if (!activeRoute && !others.length) {
      const note = document.createElement('p');
      note.className = 'note';
      note.textContent = '沒有找到這個站；可拖動地圖或換城市。';
      list.append(note);
    }
  }
}
$('search-form').addEventListener('submit', (event) => { event.preventDefault(); showSearch(); });
$('station-search').addEventListener('input', showSearch);
$('station-search').addEventListener('focus', () => {
  if (!$('station-search').value.trim() && activeRoute) showSearch();
});
$('places').addEventListener('click', (event) => {
  const button = event.target.closest('[data-city]');
  if (!data || !button) return;
  const point = findMapPoint(data.points, button.dataset.city);
  if (point) {
    $('search-results').hidden = true;
    map.setView([point.lat, point.lng], 13);
    status('直接點站名或圓點揀站；可拖動、放大地圖。');
  }
});
$('origin-view').addEventListener('click', () => { if (origin) map.setView([origin.lat, origin.lng], 14); });
$('show-tracks').addEventListener('change', renderTracks);
$('line-chooser').addEventListener('change', () => {
  const route = originRoutes.find((candidate) => candidate.id === $('line-chooser').value);
  if (!route) return;
  activeRoute = route;
  pickedRoute = null;
  if (picked && !route.pointIds.includes(picked.id)) picked = null;
  $('station-search').value = '';
  updateSelection();
  renderStations();
  renderLinePanel();
  showSearch();
  status(`已切換到${routeLabel(route)}；下面列出沿線車站，揀一個做落車站。`);
});
$('destination-line-chooser').addEventListener('change', () => {
  const route = routesAt(picked).find((candidate) => candidate.id === $('destination-line-chooser').value);
  if (!route) return;
  pickedRoute = route;
  renderTracks();
  status(`已選落車線：${routeLabel(route)}。確認後會用這條線接駁。`);
});
$('pick-origin').addEventListener('click', () => {
  if (!picked || (fixedOriginName && (!needsOriginConfirmation || picked.name !== fixedOriginName))) return;
  origin = picked;
  originRoute = activeRoute;
  originConfirmed = !!fixedOriginName;
  picked = null;
  pickedRoute = null;
  activeRoute = null;
  $('station-search').value = '';
  updateSelection();
  renderStations();
  renderLinePanel();
  showSearch();
  status(activeRoute
    ? `起站已選好；已列出${routeLabel(activeRoute)}沿線 ${routeStations(data.points, activeRoute).length} 個車站，喺下面揀落車站。`
    : '起站已選好，但找不到這條路線的站序；請直接搜尋或點地圖揀落車站。');
});
$('pick-destination').addEventListener('click', () => {
  if (!picked || (origin && picked.id === origin.id) || (needsOriginConfirmation && !originConfirmed)) return;
  const destinationRoute = pickedRoute && pickedRoute.pointIds.includes(picked.id)
    ? pickedRoute
    : activeRoute && activeRoute.pointIds.includes(picked.id) ? activeRoute : null;
  const selection = {
    origin: fixedOriginName && !originConfirmed ? null : origin && {
      ...origin, company: originRoute?.company, line: originRoute?.line,
    },
    destination: { ...picked, company: destinationRoute?.company, line: destinationRoute?.line },
  };
  if (embedded) {
    window.parent.postMessage({ type: 'jtr-map-destination', selection }, location.origin);
  } else {
    try {
      sessionStorage.setItem('jtr.mapSelection', JSON.stringify(selection));
      location.assign('/?railmap_apply=1');
    } catch {
      status('無法接回提醒器，請在主頁按「在地圖揀站」再選。');
    }
  }
});
$('geometry-source').addEventListener('change', (event) => {
  geometrySource = event.target.value;
  syncGeometryBackground();
  $('geometry-legend').hidden = geometrySource !== 'official';
  renderTracks();
});

$('locate').addEventListener('click', () => {
  if (!map || locating) return;
  if (!navigator.geolocation) { status('這個瀏覽器不能定位；可按城市或拖動地圖。'); return; }
  locating = true;
  $('locate').disabled = true;
  status('正在找你的位置…');
  navigator.geolocation.getCurrentPosition((position) => {
    locating = false;
    $('locate').disabled = false;
    map.setView([position.coords.latitude, position.coords.longitude], 14);
    status('已移到你附近；點車站選擇。此處不會開始到站提醒。');
  }, () => {
    locating = false;
    $('locate').disabled = false;
    status('未能定位；可按城市、找站名或拖動地圖。');
  }, { enableHighAccuracy: false, timeout: 10000, maximumAge: 60000 });
});

async function init() {
  if (!window.L) throw new Error('地圖程式未載入，請重新開啟。');
  const responses = await Promise.all([fetch('../data/lines.json'), fetch('../data/stations.json')]);
  if (responses.some((response) => !response.ok)) throw new Error('車站資料未載入，請重新開啟。');
  const [lines, catalog] = await Promise.all(responses.map((response) => response.json()));
  data = buildMapData(lines, catalog);
  if (!data.points.length) throw new Error('沒有可顯示的車站座標。');
  cityAnchors = ['東京','横浜','大阪','京都','名古屋','札幌','博多','広島','福山','徳島','高松','仙台','金沢','長野','新潟','岡山','松山','鹿児島中央','那覇'].map((name) => findMapPoint(data.points, name)).filter(Boolean);
  const defaultPoint = findMapPoint(data.points, '東京') || data.points[0];
  map = L.map('map', { preferCanvas: true, minZoom: 4, maxZoom: 18 }).setView([defaultPoint.lat, defaultPoint.lng], 13);
  addMapViewControls();
  trackLayer = L.layerGroup().addTo(map);
  markerLayer = L.layerGroup().addTo(map);
  for (const track of data.tracks) {
    tracks.push({
      id: track.id,
      bounds: L.latLngBounds(track.latlngs),
      casing: L.polyline(track.latlngs, { color: '#fff', weight: 7, opacity: .82, interactive: false, smoothFactor: 1.2 }),
      layer: L.polyline(track.latlngs, { color: '#0f766e', weight: 4, opacity: .9, interactive: false, smoothFactor: 1.2 }),
    });
  }
  baseTiles = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors',
    maxZoom: 19, updateWhenIdle: true, keepBuffer: 1,
  });
  if (geometrySource !== 'official') baseTiles.addTo(map);
  let tileWarningShown = false;
  baseTiles.on('tileerror', () => {
    if (!tileWarningShown) { tileWarningShown = true; status('底圖暫時未載入，車站及鐵路線仍可點選。'); }
  });
  origin = pointWithIds(fixedOriginName || params.get('origin'), params.get('originIds'));
  picked = pointWithIds(params.get('destination'), params.get('destinationIds'));
  if (fixedOriginName) {
    const candidates = data.points.filter((point) => point.name === fixedOriginName);
    needsOriginConfirmation = candidates.length > 1 && candidates.some((point) => distanceMeters(point, candidates[0]) > 1500);
    originConfirmed = !!origin && !!params.get('originIds') && origin.ids.some((id) => {
      try { return JSON.parse(params.get('originIds')).includes(id); } catch { return false; }
    });
    if (needsOriginConfirmation && !originConfirmed) { origin = null; picked = null; }
  }
  if (origin) map.setView([origin.lat, origin.lng], 14);
  else if (picked) map.setView([picked.lat, picked.lng], 14);
  const requestedCenter = params.get('center')?.split(',').map(Number);
  const requestedZoom = Number(params.get('zoom'));
  if (requestedCenter?.length === 2
      && requestedCenter.every(Number.isFinite)
      && Math.abs(requestedCenter[0]) <= 85
      && Math.abs(requestedCenter[1]) <= 180
      && Number.isFinite(requestedZoom)
      && requestedZoom >= 4 && requestedZoom <= 18) {
    map.setView(requestedCenter, requestedZoom);
  }
  $('station-search').disabled = false;
  $('geometry-source').value = geometrySource;
  syncGeometryBackground();
  map.on('moveend', () => { renderTracks(); renderStations(); });
  map.on('click', () => { $('search-results').hidden = true; });
  updateSelection();
  renderTracks();
  renderStations();
  renderLinePanel();
  if (needsOriginConfirmation && !originConfirmed) {
    status(`車票起站「${fixedOriginName}」有同名地點，先點圖上正確的起站並確認，再選落車站。`);
    $('station-search').value = fixedOriginName;
    showSearch();
  } else if (activeRoute) {
    showSearch();
    status(`已保留起站「${origin.name}」；下面列出${routeLabel(activeRoute)}沿線車站，揀一個做落車站。`);
  } else status(fixedOriginName ? `已保留車票起站「${fixedOriginName}」，直接點圖上落車站。` : selectionPurpose === 'origin' ? '先揀上車站並按「設為起站」；之後會列出該線車站揀落車站。' : '直接點站名或圓點揀站；可拖動、放大地圖。');
}
init().catch((error) => { status(error.message || '地圖未能載入，請重新開啟。'); $('locate').disabled = true; });
