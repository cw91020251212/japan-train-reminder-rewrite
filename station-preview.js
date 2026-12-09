/* Exact geographic station preview. Never changes trip selection, GPS or reminders. */
(() => {
  'use strict';
  if (window.JTRStationPreview) return;
  let dialog, map, returnFocus, currentStation, itinerary, activeRow, journeyLayer, payload;
  const assetRoot = new URL('./', document.currentScript.src);
  const fullscreenId = 'journey-fullscreen';
  let fullscreenHistory = null, viewportFrame = 0;
  let fullscreenContent = [];
  let nativeRequested = false;
  function requestNativeFullscreen() {
    const root=document.documentElement;
    if (!window.JTRHistory || !document.fullscreenEnabled || !root.requestFullscreen || document.fullscreenElement || nativeRequested) return;
    nativeRequested=true;
    root.dataset.jtrNativeFullscreen=fullscreenId;
    // An open dialog cannot requestFullscreen; its document root can. A denied
    // request leaves the history-owned viewport presentation fully functional.
    try {
      Promise.resolve(root.requestFullscreen({navigationUI:'hide'})).then(()=>{
        if(!fullscreenActive() && document.fullscreenElement===root) document.exitFullscreen?.().catch(()=>{});
      }).catch(()=>{
        nativeRequested=false;
        if(!document.fullscreenElement)delete root.dataset.jtrNativeFullscreen;
        resizeFullscreen();
      });
    } catch (_) {
      nativeRequested=false;
      delete root.dataset.jtrNativeFullscreen;
    }
  }
  document.addEventListener('fullscreenchange', () => {
    const root=document.documentElement;
    if(root.dataset.jtrNativeFullscreen!==fullscreenId)return;
    if(document.fullscreenElement===root){resizeFullscreen();return;}
    nativeRequested=false;
    delete root.dataset.jtrNativeFullscreen;
    // Exit requested by rendering Back has already cleared CSS mode. A direct
    // browser/OS native exit instead returns exactly one journey layer.
    if(fullscreenActive()) {
      if(fullscreenHistory)fullscreenHistory.back(fullscreenId);
      else applyFullscreen(false);
    }
  });
  function fullscreenActive() { return dialog?.dataset.journeyFullscreen === 'on'; }
  function resizeFullscreen() {
    if (!fullscreenActive()) return;
    const viewport = window.visualViewport;
    dialog.style.setProperty('--journey-viewport-height', `${viewport?.height || window.innerHeight}px`);
    dialog.style.setProperty('--journey-viewport-width', `${viewport?.width || window.innerWidth}px`);
    dialog.style.setProperty('--journey-viewport-top', `${viewport?.offsetTop || 0}px`);
    dialog.style.setProperty('--journey-viewport-left', `${viewport?.offsetLeft || 0}px`);
    cancelAnimationFrame(viewportFrame);
    viewportFrame = requestAnimationFrame(() => { if (fullscreenActive()) map?.invalidateSize({ pan: false }); });
  }
  function applyFullscreen(active) {
    if (active && (!dialog?.open || !payload)) return;
    const changed = fullscreenActive() !== active;
    if (active) dialog.dataset.journeyFullscreen = 'on';
    else if (dialog) {
      delete dialog.dataset.journeyFullscreen;
      delete dialog.dataset.journeyFullscreenDetails;
      for (const prop of ['height', 'width', 'top', 'left']) dialog.style.removeProperty('--journey-viewport-' + prop);
    }
    if (changed && active) {
      const extras=dialog.querySelector('.journey-map-extras');
      fullscreenContent=['.station-preview-journey','.station-preview-footer','.station-preview-status'].map(selector=>{
        const node=dialog.querySelector(selector), anchor=document.createComment('journey fullscreen return');
        node.before(anchor);extras.append(node);return {node,anchor};
      });
    } else if (!active) {
      fullscreenContent.forEach(({node,anchor})=>{if(anchor.parentNode)anchor.replaceWith(node);});
      fullscreenContent=[];
    }
    document.documentElement.toggleAttribute('data-jtr-journey-fullscreen', active);
    const button = dialog?.querySelector('button[data-journey-fullscreen]');
    if (button) {
      button.setAttribute('aria-pressed', String(active));
      button.title = active ? '退出全螢幕' : '全螢幕';
      button.setAttribute('aria-label', button.title);
      button.textContent = active ? '← 退出全螢幕' : '全螢幕';
    }
    const fitButton=dialog?.querySelector('[data-journey-map-fit]');
    if(fitButton)fitButton.textContent=active?'全程置中':'顯示全程';
    dialog?.querySelector('[data-journey-fullscreen-details]')?.setAttribute('aria-expanded', 'false');
    if(!active && document.documentElement.dataset.jtrNativeFullscreen===fullscreenId && document.fullscreenElement===document.documentElement) {
      document.exitFullscreen?.().catch(()=>{});
    }
    resizeFullscreen();
    if (changed) {
      // The existing map/layers/feed survive. Only the viewport and camera change.
      journeyLayer?.viewport?.(active);
      requestAnimationFrame(() => {
        if (!dialog?.open) return;
        map?.invalidateSize({ pan: false });
        if (active && fullscreenActive()) journeyLayer?.fit();
        button?.focus({ preventScroll: true });
      });
    }
  }
  function bindFullscreenHistory() {
    if (!window.JTRHistory || fullscreenHistory === window.JTRHistory) return;
    fullscreenHistory = window.JTRHistory;
    fullscreenHistory.bind(fullscreenId, applyFullscreen);
  }
  function toggleFullscreen() {
    if (!payload || !dialog?.open) return;
    bindFullscreenHistory();
    if (fullscreenHistory) {
      if (fullscreenActive()) fullscreenHistory.back(fullscreenId);
      else {
        fullscreenHistory.enter(fullscreenId);
        if(fullscreenActive())requestNativeFullscreen();
      }
    } else applyFullscreen(!fullscreenActive());
  }
  window.addEventListener('resize', resizeFullscreen);
  window.visualViewport?.addEventListener('resize', resizeFullscreen);
  window.visualViewport?.addEventListener('scroll', resizeFullscreen);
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

  // The selected route's rendered rows are the itinerary contract. Never use a
  // whole-line list, same-name lookup, or geometry order as journey context.
  function captureItinerary(trigger, station) {
    const direct = trigger?.closest?.('[data-auto-route-station][data-station-preview-trigger]');
    let row = direct;
    // The reader and canvas use the same ordered point keys. For a platform
    // transfer, station.id may be the outgoing platform, not the original row ID.
    const readerRow = trigger?.closest?.('[data-jp-reader-station]');
    if (!row && readerRow) {
      const diagram = readerRow.closest('[data-auto-route="diagram"]');
      const index = [...diagram.querySelectorAll('[data-jp-reader-station]')].indexOf(readerRow);
      const paired = diagram.querySelectorAll('.auto-route-canvas [data-auto-route-station]')[index];
      if (paired?.dataset.autoRouteStation === readerRow.dataset.jpReaderStation &&
          paired.dataset.stationPreviewTrigger === readerRow.dataset.jpReaderId) row = paired;
    }
    if (!row && station.id) {
      const matches = [...document.querySelectorAll('[data-auto-route="active"] [data-auto-route-station][data-station-preview-trigger]')]
        .filter(item => item.dataset.stationPreviewTrigger === String(station.id) && item.dataset.autoRouteStation === station.name);
      if (matches.length === 1) row = matches[0];
    }
    const canvas = row?.closest('.auto-route-canvas');
    if (!canvas?.closest('[data-auto-route="active"]') || row.dataset.autoRouteStation !== station.name) { itinerary = null; activeRow = null; return; }
    const rows = [...canvas.querySelectorAll('[data-auto-route-station][data-station-preview-trigger]')];
    if (!rows.length || !rows.includes(row)) { itinerary = null; activeRow = null; return; }
    itinerary = { canvas, rows, identities: rows.map(item => [item.dataset.stationPreviewTrigger, item.dataset.autoRouteStation]) };
    activeRow = row;
  }
  function validItinerary() {
    return itinerary?.canvas.isConnected && itinerary.canvas.closest('[data-auto-route="active"]')
      && itinerary.rows.every((row, index) => row.isConnected && itinerary.canvas.contains(row)
      && row.dataset.stationPreviewTrigger === itinerary.identities[index][0]
      && row.dataset.autoRouteStation === itinerary.identities[index][1])
      && itinerary.rows.includes(activeRow);
  }
  function rowLine(row) {
    const parts = row?.getAttribute('aria-label')?.split(' · ');
    return parts?.length === 3 ? parts.slice(1).join(' · ') : '';
  }
  function renderContext(view) {
    const context = view.querySelector('.station-preview-journey');
    if(payload){
      const j=payload,i=j.index,s=j.stops[i],n=j.stops.length,l=j.legs,role=i===0?'上車站':i===n-1?'落車站':s.role==='transfer'?'轉車站':'途經站';
      context.hidden=false; context.setAttribute('aria-label',j.proposed?'建議行程嘅車站位置':'行程嘅車站位置');
      view.querySelector('.station-preview-position').textContent=`行程第 ${i+1} / ${n} 站`;
      view.querySelector('.station-preview-role').textContent=role;
      view.querySelector('.station-preview-trip').textContent=`${j.stops[0].name} → ${j.stops[n-1].name}`;
      const prev=l[Math.max(0,(s.legIndex||0)-1)], next=l[s.legIndex||0], change=view.querySelector('.station-preview-line-change');
      const transfer=s.transfer;
      const walk=s.walkingText || activeRow?.querySelector('.auto-route-walk-note')?.textContent || (Number.isFinite(transfer?.distanceM)? `${transfer.sameName?'站內步行約':'轉車步行約'} ${Math.round(transfer.distanceM)} 米`: '');
      change.textContent=s.role==='transfer'?[prev!==next&&prev&&next?`轉線：${prev.line} → ${next.line}`:'轉車站',walk].filter(Boolean).join('；'):'';change.hidden=!change.textContent;
      [-1,1].forEach(step=>{const btn=view.querySelector(step<0?'[data-station-preview-previous]':'[data-station-preview-next]');const adj=j.stops[i+step];btn.disabled=!adj;btn.querySelector('strong').textContent=adj?.name||(step<0?'已是上車站':'已是落車站');btn.setAttribute('aria-label',adj?`查看行程${step<0?'上':'下'}一站：${adj.name}`:btn.textContent)});
      return;
    }
    context.hidden = !validItinerary();
    if (context.hidden) return;
    const rows = itinerary.rows, index = rows.indexOf(activeRow);
    view.querySelector('.station-preview-position').textContent = `行程第 ${index + 1} / ${rows.length} 站`;
    view.querySelector('.station-preview-trip').textContent = `${rows[0].dataset.autoRouteStation} → ${rows.at(-1).dataset.autoRouteStation}`;
    const transfer = activeRow.classList.contains('is-transfer');
    const role = transfer ? (activeRow.querySelector('.auto-route-transfer-badge')?.textContent || '轉車站')
      : activeRow.classList.contains('is-origin') ? '上車站'
      : activeRow.classList.contains('is-destination') ? '落車站' : '途經站';
    view.querySelector('.station-preview-role').textContent = role;
    const change = view.querySelector('.station-preview-line-change');
    const from = rowLine(rows[index - 1]), to = rowLine(rows[index + 1]);
    const walking = activeRow.querySelector('.auto-route-walk-note')?.textContent || '';
    change.textContent = [transfer && from && to && from !== to ? `轉線：${from} → ${to}` : '', walking].filter(Boolean).join('；');
    change.hidden = !change.textContent;
    [-1, 1].forEach(step => {
      const button = view.querySelector(step < 0 ? '[data-station-preview-previous]' : '[data-station-preview-next]');
      const adjacent = rows[index + step];
      button.disabled = !adjacent;
      button.querySelector('strong').textContent = adjacent?.dataset.autoRouteStation || (step < 0 ? '已是上車站' : '已是落車站');
      button.setAttribute('aria-label', adjacent ? `${step < 0 ? '查看行程上一站' : '查看行程下一站'}：${adjacent.dataset.autoRouteStation}` : button.textContent);
    });
  }
  function selectJourneyStop(index){
    if(!payload || !Number.isInteger(index) || index<0 || index>=payload.stops.length || index===payload.index)return;
    const row=validItinerary()&&itinerary.rows[index];
    if(row?.isConnected && row.dataset.autoRouteStation===payload.stops[index].name){row.click();return;}
    const p=payload.stops[index],leg=payload.legs[p.legIndex||0]||payload.legs[0];
    open({...p,company:p.company||leg.company,line:p.line||leg.line,pathId:p.pathId||leg.pathId,color:p.color||leg.color,journey:{...payload,index}},returnFocus);
  }
  function navigate(step) {
    if(payload){selectJourneyStop(payload.index+step);return;}
    if (!validItinerary()) { renderContext(dialog); return; }
    const next = itinerary.rows[itinerary.rows.indexOf(activeRow) + step];
    if (!next) return;
    // Invoke the real row handler, including its exact transfer-side identity.
    // open() reuses this dialog; no close/open or history push per station.
    next.click();
  }
  function ensureDialog() {
    if (dialog?.isConnected) return dialog;
    const root = document.querySelector('main.app') || document.querySelector('main') || document.body;
    dialog = document.createElement('dialog');
    dialog.className = 'station-preview-dialog';
    dialog.dataset.stationPreview = 'on';
    dialog.setAttribute('aria-labelledby', 'station-preview-title');
    dialog.setAttribute('aria-describedby', 'station-preview-note');
    dialog.innerHTML = `<header class="station-preview-heading"><button type="button" data-station-preview-back aria-label="返回路線圖">← 返回路線圖</button><h2 id="station-preview-title"></h2></header><div class="station-preview-content"><div class="journey-map-summary" hidden><strong class="journey-map-route"></strong><span class="journey-map-count"></span></div><p class="station-preview-identity"></p><section class="station-preview-journey" aria-label="已選行程的車站位置" hidden><div class="station-preview-position-row"><p class="station-preview-position" aria-live="polite" aria-atomic="true"></p><span class="station-preview-role"></span></div><p class="station-preview-trip"></p><p class="station-preview-line-change" hidden></p><nav class="station-preview-adjacent" aria-label="查看相鄰行程車站"><button type="button" data-station-preview-previous><span>← 行程上一站</span><strong></strong></button><button type="button" data-station-preview-next><span>行程下一站 →</span><strong></strong></button></nav></section><p id="station-preview-note">車站位置預覽 · 不代表你目前的位置，不會更改行程或到站提醒。</p><div class="station-preview-map" role="region" aria-label="車站位置地圖"></div><div class="journey-map-controls" hidden><button type="button" data-journey-map-fit>顯示全程</button></div><section class="journey-map-extras" hidden><div class="journey-map-legend" aria-label="本程乘搭路段"></div><p class="journey-map-symbols">白圈：沿途站　綠圈：上落車　金圈：轉車　紅圈：所選站</p><p class="journey-track-key" hidden></p><details class="journey-map-stops"><summary>查看全部車站</summary><ol class="journey-map-stop-list"></ol></details></section><div class="station-preview-footer"><button type="button" data-station-preview-center>返回車站位置</button><details class="station-preview-coordinate-details"><summary>精確座標</summary><span class="station-preview-coordinates"></span></details></div><p class="station-preview-status" role="status"></p></div>`;
    root.appendChild(dialog);
    const fullscreenButton = document.createElement('button');
    fullscreenButton.type = 'button';
    fullscreenButton.dataset.journeyFullscreen = '';
    fullscreenButton.setAttribute('aria-pressed', 'false');
    fullscreenButton.title = '全螢幕';
    fullscreenButton.textContent = '全螢幕';
    fullscreenButton.hidden = true;
    dialog.querySelector('.station-preview-heading').insertBefore(fullscreenButton, dialog.querySelector('h2'));
    fullscreenButton.addEventListener('click', toggleFullscreen);
    const detailsButton = document.createElement('button');
    detailsButton.type = 'button';
    detailsButton.dataset.journeyFullscreenDetails = '';
    detailsButton.textContent = '車站／路段';
    detailsButton.setAttribute('aria-expanded', 'false');
    detailsButton.setAttribute('aria-controls', 'journey-fullscreen-extras');
    dialog.querySelector('.journey-map-extras').id = 'journey-fullscreen-extras';
    dialog.querySelector('.journey-map-controls').append(detailsButton);
    detailsButton.addEventListener('click', () => {
      const expanded = dialog.dataset.journeyFullscreenDetails !== 'on';
      if (expanded) dialog.dataset.journeyFullscreenDetails = 'on';
      else delete dialog.dataset.journeyFullscreenDetails;
      detailsButton.setAttribute('aria-expanded', String(expanded));
    });
    bindFullscreenHistory();
    dialog.querySelector('[data-station-preview-back]').addEventListener('click', requestClose);
    dialog.querySelector('[data-station-preview-previous]').addEventListener('click', () => navigate(-1));
    dialog.querySelector('[data-station-preview-next]').addEventListener('click', () => navigate(1));
    dialog.querySelector('[data-journey-map-fit]').addEventListener('click',()=>journeyLayer?.fit());
    dialog.querySelector('[data-station-preview-center]').addEventListener('click', () => {
      if(journeyLayer){journeyLayer.detail();return;}
      if (map && coordinates(currentStation)) map.setView([currentStation.lat, currentStation.lng], 14);
    });
    dialog.addEventListener('keydown', event => {
      if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); requestClose(); }
    });
    dialog.addEventListener('cancel', event => { event.preventDefault(); requestClose(); });
    dialog.addEventListener('close', () => {
      applyFullscreen(false);
      journeyLayer?.destroy(); journeyLayer=null;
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
    if (fullscreenActive()) {
      if (!fullscreenHistory?.back(fullscreenId)) applyFullscreen(false);
      return;
    }
    window.dispatchEvent(new CustomEvent('jtr:preview-close', { cancelable: true, detail: { reason: 'back' } }));
  }
  window.addEventListener('jtr:preview-close', event => {
    queueMicrotask(() => { if (!event.defaultPrevented && dialog?.open) dialog.close(); });
  });
  window.addEventListener('jtr:preview-show', () => {
    if (currentStation && !dialog?.open) open(currentStation, validItinerary() ? activeRow : returnFocus);
  });
  function open(station, trigger) {
    if (!station || !station.name) return;
    const view = ensureDialog();
    const newlyOpened = !view.open;
    const focusedControl = !newlyOpened && view.contains(document.activeElement) ? document.activeElement : null;
    const incoming=window.JTRJourneyMap?.acceptable(station.journey)?station.journey:null;
    const reuse=!!(map && incoming && journeyLayer && journeyLayer.key===window.JTRJourneyMap.key(incoming));
    if(!reuse){journeyLayer?.destroy();journeyLayer=null;if(map){map.remove();map=null;}delete view.dataset.journeyDrawn;}
    payload=incoming;
    currentStation = station;
    captureItinerary(trigger, station);
    view.dataset.stationPreview = station.name;
    if (!view.open) returnFocus = trigger instanceof HTMLElement || trigger instanceof SVGElement ? trigger : document.activeElement;
    view.querySelector('h2').textContent = station.name;
    view.querySelector('.station-preview-identity').textContent = [station.company, station.line].filter(Boolean).join(' · ');
    view.querySelector('.station-preview-identity').style.borderColor = station.color || '#12645d';
    const j=payload;
    view.querySelector('button[data-journey-fullscreen]').hidden = !j;
    if (!j && fullscreenActive()) applyFullscreen(false);
    const center=view.querySelector('[data-station-preview-center]');
    const centerGroup=view.querySelector(j?'.journey-map-controls':'.station-preview-footer');
    if(center.parentElement!==centerGroup){if(j)centerGroup.append(center);else centerGroup.prepend(center);}
    for(const sel of ['.journey-map-summary','.journey-map-controls','.journey-map-extras'])view.querySelector(sel).hidden=!j;
    view.querySelector('[data-station-preview-center]').textContent=j?'放大所選站':'返回車站位置';
    const back=view.querySelector('[data-station-preview-back]');
    back.textContent=returnFocus?.closest?.('[data-jtr-map-quick], [data-open-journey-map], [data-direct-station-preview]')?'← 返回行程':'← 返回路線圖';back.setAttribute('aria-label',back.textContent.slice(2));
    if(j){view.dataset.hasJourney='yes';view.querySelector('.journey-map-route').textContent=(j.proposed?'建議行程：':'')+`${j.stops[0].name} → ${j.stops.at(-1).name}`;}
    else{delete view.dataset.hasJourney;delete view.dataset.journeyMap;}
    view.querySelector('#station-preview-note').textContent=j?'只顯示本程路段；點車站圓圈可睇站名。':'車站位置預覽 · 不代表你目前的位置，不會更改行程或到站提醒。';
    renderContext(view);
    view.querySelector('.station-preview-coordinates').textContent = coordinates(station)
      ? `${station.lat.toFixed(6)}, ${station.lng.toFixed(6)}` : '此圖沒有可核實座標';
    view.querySelector('[data-station-preview-center]').disabled = !coordinates(station);
    const status = view.querySelector('.station-preview-status');
    const canvas = view.querySelector('.station-preview-map');
    if(!reuse)canvas.replaceChildren();
    canvas.setAttribute('aria-label',j?'全程地圖：只顯示本程車站及乘搭路段':'車站位置地圖');
    if (!view.open) view.showModal();
    window.dispatchEvent(new CustomEvent(newlyOpened ? 'jtr:preview-open' : 'jtr:preview-change', { detail: { station, dialog: view } }));
    if (focusedControl && !focusedControl.disabled) focusedControl.focus({ preventScroll: true });
    else view.querySelector('[data-station-preview-back]').focus({ preventScroll: true });
    if(reuse){journeyLayer.select(j.index);return;}
    if (!coordinates(station) && !j) {
      status.textContent = '這個站未提供準確座標；不會用同名站代替。';
      return;
    }
    if (!window.L) {
      status.textContent = '地圖元件未能載入。精確座標仍可查看；請重新整理後重試。';
      return;
    }
    if(j){
      const first=j.stops.find(coordinates);if(!first){status.textContent='未有可核實嘅車站座標。';return;}
      map=L.map(canvas,{zoomControl:true,attributionControl:true,keyboard:true,doubleClickZoom:false,fadeAnimation:false,zoomSnap:.25,zoomDelta:.75,minZoom:3,maxZoom:19,scrollWheelZoom:false}).setView([first.lat,first.lng],12);
      window.JTRJourneyMapChrome?.attach(map, view);
      journeyLayer=window.JTRJourneyMap.mount(map,view,j,selectJourneyStop,loadJSON);return;
    }
    map = L.map(canvas, { zoomControl: true, attributionControl: true, keyboard: true }).setView([station.lat, station.lng], 14);
    const previewMap = map;
    let tileWarning = !navigator.onLine;
    let geography = '紅色標記是所查看的車站。可拖動及縮放。';
    const updateStatus = () => {
      if (map !== previewMap || !view.open) return;
      status.textContent = geography + (tileWarning ? ' 底圖暫時未能載入（可能離線）；仍可查看站名、行程站序及精確座標，空白處不是已載入的地圖。' : '');
    };
    const tiles = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>'
    }).addTo(map);
    tiles.on('tileerror', () => { tileWarning = true; updateStatus(); });
    // No schematic fallback on geographic tiles: only verified official tracks.
    const lineLayers = L.layerGroup().addTo(previewMap);
    const markerOutline = L.circleMarker([station.lat, station.lng], { radius: 13, color: '#fff', weight: 7, fillColor: '#cf3d21', fillOpacity: 1, interactive: false }).addTo(map);
    const label = document.createElement('span');
    label.textContent = station.name;
    const stationMarker = L.circleMarker([station.lat, station.lng], { radius: 10, color: '#112c47', weight: 3, fillColor: '#cf3d21', fillOpacity: 1, interactive: false })
      .addTo(map).bindTooltip(label, { permanent: true, direction: 'top', offset: [0, -12], className: 'station-preview-pin-label' });
    updateStatus();
    officialTracks(station).then(official => {
      if (map !== previewMap || !view.open || currentStation !== station || !official?.length) return;
      let drawn = false;
      official.forEach(track => {
        let segment = [];
        const draw = () => {
          if (segment.length >= 2) {
            L.polyline(segment, { color: '#fff', weight: 9, opacity: .95, interactive: false }).addTo(lineLayers);
            L.polyline(segment, { color: station.color || '#12645d', weight: 5, opacity: .9, interactive: false }).addTo(lineLayers);
            drawn = true;
          }
          segment = [];
        };
        track.forEach(point => { if (coordinates(point)) segment.push([point.lat, point.lng]); else draw(); });
        draw();
      });
      markerOutline.bringToFront();
      stationMarker.bringToFront();
      if (drawn) geography = '紅色標記是所查看的車站；彩色線為此路線的 N02 官方鐵路線形，不代表整段行程。可拖動及縮放。';
      updateStatus();
    }).catch(() => { geography += ' 可靠鐵路線形未能載入；不以示意線代替。'; updateStatus(); });
    requestAnimationFrame(() => { if (map === previewMap && view.open) map.invalidateSize(); });
  }
  window.JTRStationPreview = Object.freeze({ open, get station() { return currentStation; } });
})();
