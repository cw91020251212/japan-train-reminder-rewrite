/* Exact diagram station preview. No selection, GPS, storage or history side effects. */
(() => {
  'use strict';
  if (window.JTRStationPreview) return;
  let dialog, map, returnFocus, currentStation;
  const assetRoot = new URL('./', document.currentScript.src);
  const cache = new Map();
  const loadJSON = relative => {
    const url = new URL(relative, assetRoot).href;
    if (!cache.has(url)) cache.set(url, fetch(url).then(response => {
      if (!response.ok) throw new Error('Geometry unavailable');
      return response.json();
    }).catch(error => { cache.delete(url); throw error; }));
    return cache.get(url);
  };
  async function officialTracks(station) {
    if (!station.pathId) return null;
    const manifest = await loadJSON('data/official-geometry/manifest.json');
    const route = manifest.routes?.[station.pathId];
    if (!route || route.geometryStatus !== 'matched' || !/^routes-\d+\.geojson$/.test(route.shard)) return null;
    const collection = await loadJSON('data/official-geometry/' + route.shard);
    const feature = collection.features?.find(item => item.id === route.geometryId && item.properties?.routeId === station.pathId);
    if (!feature || feature.properties.company !== station.company || feature.properties.line !== station.line) return null;
    if (feature.properties.topologyVerified !== true) return null;
    const geometry = feature.geometry;
    const tracks = geometry.type === 'MultiLineString' ? geometry.coordinates : geometry.type === 'LineString' ? [geometry.coordinates] : [];
    return tracks.map(track => track.map(point => ({ lng: point[0], lat: point[1] })));
  }
  const coordinates = p => p && Number.isFinite(p.lat) && Number.isFinite(p.lng)
    && Math.abs(p.lat) <= 90 && Math.abs(p.lng) <= 180;

  function ensureDialog() {
    if (dialog?.isConnected) return dialog;
    const root = document.querySelector('main.app') || document.querySelector('main') || document.body;
    dialog = document.createElement('dialog');
    dialog.className = 'station-preview-dialog';
    dialog.dataset.stationPreview = 'on';
    dialog.setAttribute('aria-labelledby', 'station-preview-title');
    dialog.setAttribute('aria-describedby', 'station-preview-note');
    dialog.innerHTML = `<header class="station-preview-heading"><button type="button" data-station-preview-back aria-label="返回路線圖">← 返回路線圖</button><h2 id="station-preview-title"></h2></header><p class="station-preview-identity"></p><p id="station-preview-note">只供查看車站位置。</p><div class="station-preview-map" role="region" aria-label="車站位置地圖"></div><div class="station-preview-footer"><span class="station-preview-coordinates"></span><button type="button" data-station-preview-center>返回車站位置</button></div><p class="station-preview-status" role="status"></p>`;
    root.appendChild(dialog);
    dialog.querySelector('[data-station-preview-back]').addEventListener('click', requestClose);
    dialog.querySelector('[data-station-preview-center]').addEventListener('click', () => {
      if (map && coordinates(currentStation)) map.setView([currentStation.lat, currentStation.lng], 14);
    });
    // Do not let the underlying full-screen diagram consume Escape.
    dialog.addEventListener('keydown', event => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        requestClose();
      }
    });
    dialog.addEventListener('cancel', event => { event.preventDefault(); requestClose(); });
    dialog.addEventListener('close', () => {
      if (map) { map.remove(); map = null; }
      const closedDialog = dialog;
      closedDialog.remove();
      dialog = null;
      window.dispatchEvent(new CustomEvent('jtr:preview-closed', { detail: { station: currentStation, dialog: closedDialog } }));
      if (returnFocus?.isConnected) returnFocus.focus({ preventScroll: true });
    });
    return dialog;
  }

  function requestClose() {
    // History owner may prevent this request, go back, then emit preview-close.
    window.dispatchEvent(new CustomEvent('jtr:preview-close', { cancelable: true, detail: { reason: 'back' } }));
  }
  window.addEventListener('jtr:preview-close', event => {
    queueMicrotask(() => { if (!event.defaultPrevented && dialog?.open) dialog.close(); });
  });
  window.addEventListener('jtr:preview-show', () => {
    if (currentStation && !dialog?.open) open(currentStation, returnFocus);
  });

  function open(station, trigger) {
    if (!station || !station.name) return;
    const view = ensureDialog();
    const newlyOpened = !view.open;
    if (map) { map.remove(); map = null; }
    currentStation = station;
    view.dataset.stationPreview = station.name;
    if (!view.open) returnFocus = trigger instanceof HTMLElement || trigger instanceof SVGElement ? trigger : document.activeElement;
    view.querySelector('h2').textContent = station.name;
    view.querySelector('.station-preview-identity').textContent = [station.company, station.line].filter(Boolean).join(' · ');
    view.querySelector('.station-preview-identity').style.borderColor = station.color || '#12645d';
    view.querySelector('.station-preview-coordinates').textContent = coordinates(station)
      ? `${station.lat.toFixed(6)}, ${station.lng.toFixed(6)}` : '此圖沒有可核實座標';
    const status = view.querySelector('.station-preview-status');
    const canvas = view.querySelector('.station-preview-map');
    canvas.replaceChildren();
    if (!view.open) view.showModal();
    if (newlyOpened) window.dispatchEvent(new CustomEvent('jtr:preview-open', { detail: { station, dialog: view } }));
    view.querySelector('[data-station-preview-back]').focus({ preventScroll: true });
    if (!coordinates(station)) {
      status.textContent = '這個站未提供準確座標；不會用同名站代替。';
      return;
    }
    if (!window.L) {
      status.textContent = '地圖元件未能載入。上方仍顯示此站的精確座標；請重新整理後重試。';
      return;
    }
    map = L.map(canvas, { zoomControl: true, attributionControl: true, keyboard: true }).setView([station.lat, station.lng], 14);
    const tiles = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>'
    }).addTo(map);
    let tileWarning = false;
    tiles.on('tileerror', () => {
      if (!tileWarning) { tileWarning = true; status.textContent = '底圖暫時未能載入；車站標記及路線仍按圖中座標顯示。'; }
    });
    const tracks = Array.isArray(station.tracks) ? station.tracks : [];
    const previewMap = map;
    const lineLayers = L.layerGroup().addTo(previewMap);
    let drawn = false;
    function renderTracks(items, schematic) {
      lineLayers.clearLayers();
      drawn = false;
      items.forEach(track => {
      // Keep separate segments separate; never join across invalid points.
      let segment = [];
      const draw = () => {
        if (segment.length >= 2) {
          L.polyline(segment, { color: '#fff', weight: 9, opacity: .95, interactive: false }).addTo(lineLayers);
          L.polyline(segment, { color: station.color || '#12645d', weight: 5, opacity: .9, dashArray: schematic ? '7 7' : null, interactive: false }).addTo(lineLayers);
          drawn = true;
        }
        segment = [];
      };
      track.forEach(point => { if (coordinates(point)) segment.push([point.lat, point.lng]); else draw(); });
      draw();
      });
    }
    renderTracks(tracks, true);
    const markerOutline = L.circleMarker([station.lat, station.lng], { radius: 13, color: '#fff', weight: 7, fillColor: '#cf3d21', fillOpacity: 1, interactive: false }).addTo(map);
    const label = document.createElement('span');
    label.textContent = station.name;
    const stationMarker = L.circleMarker([station.lat, station.lng], { radius: 10, color: '#112c47', weight: 3, fillColor: '#cf3d21', fillOpacity: 1, interactive: false })
      .addTo(map).bindTooltip(label, { permanent: true, direction: 'top', offset: [0, -12], className: 'station-preview-pin-label' });
    const fallbackStatus = drawn ? '紅色標記是此站；虛線只作站序示意，並非實際線形。可拖動及縮放。' : '紅色標記是此站。可拖動及縮放。';
    status.textContent = fallbackStatus;
    officialTracks(station).then(official => {
      if (map !== previewMap || !view.open || currentStation !== station || !official?.length) return;
      renderTracks(official, false);
      markerOutline.bringToFront();
      stationMarker.bringToFront();
      status.textContent = drawn ? '紅色標記是此站；彩色線為此路線的 N02 官方鐵路線形。可拖動及縮放。' : fallbackStatus;
    }).catch(() => { /* The precise station marker and clearly labeled schematic remain usable. */ });
    requestAnimationFrame(() => { if (map && view.open) map.invalidateSize(); });
  }
  window.JTRStationPreview = Object.freeze({ open });
})();
