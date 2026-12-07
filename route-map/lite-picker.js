(() => {
  const params = new URLSearchParams(location.search);
  let purpose = params.get('select') === 'origin' ? 'origin' : 'destination';
  const fixedOriginName = params.get('fixedOrigin') || null;
  const embedded = window.parent !== window;
  const search = document.querySelector('#station-search');
  const form = document.querySelector('#search-form');
  const status = document.querySelector('#status');
  const results = document.querySelector('#results');
  const map = document.querySelector('#mini-map');
  const useStation = document.querySelector('#use-station');
  const fullView = document.querySelector('#full-view');
  const liteView = document.querySelector('#lite-view');
  const fullFrame = document.querySelector('#full-map-frame');
  let indexPromise = null;
  let points = [];
  let routeLabels = [];
  let selected = null;
  let selectionConfirmed = false;
  let origin = null;
  let destination = null;
  let originConfirmed = false;
  let contextReady = false;
  let tileSerial = 0;
  let debounce = 0;
  let parentFullscreen = false;

  const initialName = (purpose === 'origin' ? params.get('origin') : params.get('destination')) || '東京';
  search.value = initialName;

  function parseIds(rawIds) {
    try {
      const value = JSON.parse(rawIds || '[]');
      return Array.isArray(value) ? value.filter((id) => typeof id === 'string') : [];
    } catch {
      return [];
    }
  }

  function resolveKnownPoint(name, rawIds) {
    if (!name) return null;
    const matches = points.filter((point) => point[1] === name);
    const ids = parseIds(rawIds);
    if (ids.length) return matches.find((point) => ids.some((id) => id === point[0] || point[5]?.includes(id))) || null;
    return matches.length === 1 ? matches[0] : null;
  }

  function resolveContext() {
    if (contextReady) return;
    origin = resolveKnownPoint(params.get('origin') || fixedOriginName, params.get('originIds'));
    destination = resolveKnownPoint(params.get('destination'), params.get('destinationIds'));
    contextReady = true;
  }

  function pointRecord(point) {
    return point ? { id: point[0], name: point[1], lat: point[2], lng: point[3], ids: point[5] || [point[0]] } : null;
  }

  function updateAction() {
    if (!selected) {
      useStation.disabled = true;
      useStation.textContent = purpose === 'origin' ? '先搜尋並選擇起站' : '先搜尋並選擇落車站';
      return;
    }
    if (!selectionConfirmed) {
      useStation.disabled = true;
      useStation.textContent = '請在結果清單點選確切車站';
      return;
    }
    if (purpose === 'origin' && fixedOriginName && selected[1] !== fixedOriginName) {
      useStation.disabled = true;
      useStation.textContent = `起站須與車票相同：「${fixedOriginName}」`;
      return;
    }
    useStation.disabled = false;
    const role = purpose === 'origin' ? '起站' : '落車站';
    useStation.textContent = `選用「${selected[1]}」作${role}`;
  }

  function updatePurposeUi() {
    const role = purpose === 'origin' ? '上車站' : '落車站';
    search.placeholder = `搜尋${role}，例如 東京`;
    search.setAttribute('aria-label', `搜尋日本${role}`);
    map.setAttribute('aria-label', `附近街圖與${role}車站點`);
    updateAction();
  }

  function loadIndex() {
    if (!indexPromise) indexPromise = fetch('../data/lite-stations.json')
      .then((response) => {
        if (!response.ok) throw new Error(`站點索引載入失敗（${response.status}）`);
        return response.json();
      })
      .then((index) => {
        if (index.schema !== 2 || !Array.isArray(index.points) || !Array.isArray(index.routes)) throw new Error('站點索引格式不正確');
        points = index.points;
        routeLabels = index.routes;
        resolveContext();
        return points;
      }).catch((error) => { indexPromise = null; throw error; });
    return indexPromise;
  }

  function rank(point, query) {
    return point[1] === query ? 0 : point[1].startsWith(query) ? 1 : 2;
  }

  function searchPoints(query) {
    const q = query.trim();
    if (!q) return [];
    return points.filter((point) => point[1].includes(q))
      .sort((a, b) => rank(a, q) - rank(b, q) || a[1].localeCompare(b[1], 'ja') || a[0].localeCompare(b[0]))
      .slice(0, 30);
  }

  function worldPixel(point, zoom) {
    const size = 256 * 2 ** zoom;
    const lat = Math.max(-85.0511, Math.min(85.0511, point[2])) * Math.PI / 180;
    return {
      x: (point[3] + 180) / 360 * size,
      y: (1 - Math.asinh(Math.tan(lat)) / Math.PI) / 2 * size,
      size,
    };
  }

  function showMap(point) {
    const width = map.clientWidth;
    const height = map.clientHeight;
    const zoom = 15;
    const center = worldPixel(point, zoom);
    const centerTileX = Math.floor(center.x / 256);
    const centerTileY = Math.floor(center.y / 256);
    const centerTilePx = center.x - centerTileX * 256;
    const centerTilePy = center.y - centerTileY * 256;
    const left = width / 2 - centerTilePx;
    const top = height / 2 - centerTilePy;
    const serial = ++tileSerial;
    map.replaceChildren();
    status.textContent = `${point[1]}；載入附近簡圖…`;

    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) {
      const x = centerTileX + dx;
      const y = centerTileY + dy;
      const img = document.createElement('img');
      img.className = 'tile';
      img.alt = '';
      img.draggable = false;
      img.referrerPolicy = 'strict-origin-when-cross-origin';
      img.src = `https://tile.openstreetmap.org/${zoom}/${x}/${y}.png`;
      img.style.left = `${left + dx * 256}px`;
      img.style.top = `${top + dy * 256}px`;
      img.addEventListener('error', () => {
        if (serial === tileSerial) status.textContent = `${point[1]}；街圖暫未載入，仍可搜尋車站或開啟完整地圖。`;
      }, { once: true });
      img.addEventListener('load', () => {
        if (serial === tileSerial && !status.textContent.includes('街圖暫未載入')) status.textContent = `${point[1]}；簡圖已就緒。附近站點只作位置參考。`;
      }, { once: true });
      map.append(img);
    }

    const marker = document.createElement('button');
    marker.type = 'button';
    marker.className = 'marker selected';
    marker.style.left = `${width / 2}px`;
    marker.style.top = `${height / 2}px`;
    marker.setAttribute('aria-label', `目前選擇 ${point[1]}；點擊確認此站`);
    marker.title = `確認選擇 ${point[1]}`;
    marker.textContent = '●';
    marker.addEventListener('click', () => confirmPoint(point));
    map.append(marker);

    const centerList = worldPixel(point, zoom);
    const nearby = points.filter((other) => other[0] !== point[0] && other[4] === 1).map((other) => {
      const pos = worldPixel(other, zoom);
      let dx = pos.x - centerList.x;
      if (dx > pos.size / 2) dx -= pos.size;
      if (dx < -pos.size / 2) dx += pos.size;
      return { point: other, x: width / 2 + dx, y: height / 2 + pos.y - centerList.y };
    }).filter((item) => item.x >= 10 && item.x <= width - 10 && item.y >= 10 && item.y <= height - 10)
      .sort((a, b) => Math.hypot(a.x - width / 2, a.y - height / 2) - Math.hypot(b.x - width / 2, b.y - height / 2))
      .slice(0, 60);
    for (const item of nearby) {
      const dot = document.createElement('button');
      dot.type = 'button';
      dot.className = 'marker';
      dot.style.left = `${item.x}px`;
      dot.style.top = `${item.y}px`;
      dot.setAttribute('aria-label', `選擇附近車站 ${item.point[1]}`);
      dot.title = item.point[1];
      dot.addEventListener('click', () => {
        search.value = item.point[1];
        selectPoint(item.point, true);
      });
      map.append(dot);
    }
  }

  function selectPoint(point, confirmed = true) {
    selected = point;
    selectionConfirmed = confirmed;
    for (const button of results.querySelectorAll('button')) {
      button.setAttribute('aria-pressed', String(button.dataset.pointId === point[0]));
    }
    updateAction();
    showMap(point);
  }

  function confirmPoint(point) {
    selectPoint(point, true);
  }

  function setStationParams(url, field, point) {
    if (!point) return;
    url.searchParams.set(field, point[1]);
    url.searchParams.set(`${field}Ids`, JSON.stringify(point[5] || [point[0]]));
  }

  function updateFullMapUrl() {
    const url = new URL('./index.html', location.href);
    for (const [key, value] of params) url.searchParams.set(key, value);
    url.searchParams.set('select', purpose);
    if (origin) setStationParams(url, 'origin', origin);
    if (destination) setStationParams(url, 'destination', destination);
    const field = purpose === 'origin' ? 'origin' : 'destination';
    const fieldIds = `${field}Ids`;
    const value = selected?.[1] || search.value.trim();
    if (value) {
      url.searchParams.set(field, value);
      if (selected && selectionConfirmed) setStationParams(url, field, selected);
      else if (value !== params.get(field)) url.searchParams.delete(fieldIds);
    }
    return url.href;
  }

  function goBackToLite() {
    fullView.hidden = true;
    fullFrame.removeAttribute('src');
    liteView.hidden = false;
    updateAction();
  }

  function sendSelection() {
    if (!destination) {
      status.textContent = '請先選擇落車站。';
      return;
    }
    const selection = {
      origin: fixedOriginName && !originConfirmed ? null : pointRecord(origin),
      destination: pointRecord(destination),
    };
    if (embedded) {
      window.parent.postMessage({ type: 'jtr-map-destination', selection }, location.origin);
      return;
    }
    try {
      sessionStorage.setItem('jtr.mapSelection', JSON.stringify(selection));
      location.assign(new URL('../?railmap_apply=1', location.href).href);
    } catch {
      status.textContent = '無法接回提醒器；可開啟完整互動地圖，或重新載入後再試。';
    }
  }

  function chooseSelectedStation() {
    if (!selected || !selectionConfirmed || useStation.disabled) return;
    if (purpose === 'origin') {
      origin = selected;
      originConfirmed = true;
      if (!destination) {
        purpose = 'destination';
        selected = null;
        selectionConfirmed = false;
        search.value = '';
        results.replaceChildren();
        updatePurposeUi();
        status.textContent = `起站已選為「${origin[1]}」。請再搜尋並選擇落車站。`;
        search.focus();
        return;
      }
      sendSelection();
      return;
    }
    destination = selected;
    sendSelection();
  }

  async function runSearch(query, initial = false) {
    const q = query.trim();
    if (!q) {
      status.textContent = '輸入站名即可搜尋。';
      results.replaceChildren();
      selected = null;
      selectionConfirmed = false;
      map.replaceChildren();
      updateAction();
      return;
    }
    const start = performance.now();
    status.textContent = '搜尋日本車站…';
    results.replaceChildren();
    selected = null;
    selectionConfirmed = false;
    updateAction();
    try {
      await loadIndex();
      const matches = searchPoints(q);
      if (!matches.length) {
        status.textContent = `找不到「${q}」；可改用日文站名搜尋。`;
        map.replaceChildren();
        return;
      }
      const exact = matches.filter((point) => point[1] === q);
      const exactNameCounts = new Map();
      for (const point of exact) exactNameCounts.set(point[1], (exactNameCounts.get(point[1]) || 0) + 1);
      for (const point of matches) {
        const button = document.createElement('button');
        button.type = 'button';
        button.dataset.pointId = point[0];
        button.setAttribute('role', 'option');
        button.setAttribute('aria-pressed', 'false');
        const routes = exactNameCounts.get(point[1]) > 1
          ? (point[6] || []).map((id) => routeLabels[id]).filter(Boolean)
          : [];
        const lineDetail = routes.length ? `　${routes.join(' / ')}` : '';
        button.textContent = `${point[1]}${lineDetail}　${point[4] ? '可見已核實路線站點' : '只顯示已選站點'}`;
        button.addEventListener('click', () => selectPoint(point, true));
        results.append(button);
      }
      const known = purpose === 'origin' ? origin : destination;
      const chosen = (known && matches.find((point) => point[0] === known[0])) || exact[0] || matches[0];
      const identityIsClear = !!(known && chosen[0] === known[0]) || exact.length === 1 || (exact.length === 0 && matches.length === 1);
      if (initial || !selected) selectPoint(chosen, identityIsClear);
      status.textContent = identityIsClear
        ? `${matches.length} 個相符站名；已載入附近簡圖。選站後會返回提醒器。`
        : `${matches.length} 個相符站名；同名站請先在清單點選正確車站，再確認。`;
      if (selected && !selectionConfirmed) updateAction();
      if (initial && matches.length === 1 && identityIsClear) useStation.focus({ preventScroll: true });
      void start;
    } catch (error) {
      status.textContent = error.message || '暫時不能搜尋車站。';
    }
  }

  function openFullMap() {
    const url = updateFullMapUrl();
    if (parentFullscreen) fullFrame.addEventListener('load', () => {
      fullFrame.contentWindow?.postMessage({ type: 'jtr-map-fullscreen', on: true }, location.origin);
    }, { once: true });
    fullFrame.src = url;
    liteView.hidden = true;
    fullView.hidden = false;
  }

  form.addEventListener('submit', (event) => { event.preventDefault(); void runSearch(search.value); });
  search.addEventListener('input', () => {
    clearTimeout(debounce);
    selected = null;
    selectionConfirmed = false;
    updateAction();
    debounce = setTimeout(() => { if (search.value.trim()) void runSearch(search.value); }, 120);
  });
  useStation.addEventListener('click', chooseSelectedStation);
  document.querySelector('#open-full').addEventListener('click', openFullMap);
  document.querySelector('#back-lite').addEventListener('click', goBackToLite);

  window.addEventListener('message', (event) => {
    if (event.origin !== location.origin) return;
    if (event.source === window.parent) {
      if (event.data?.type !== 'jtr-map-fullscreen') return;
      parentFullscreen = event.data.on === true;
      if (fullFrame.contentWindow) fullFrame.contentWindow.postMessage({ type: 'jtr-map-fullscreen', on: parentFullscreen }, location.origin);
      return;
    }
    if (event.source !== fullFrame.contentWindow) return;
    if (event.data?.type === 'jtr-map-close') {
      goBackToLite();
    } else if (event.data?.type === 'jtr-map-fullscreen') {
      window.parent.postMessage({ type: 'jtr-map-fullscreen', on: event.data.on === true }, location.origin);
    } else if (event.data?.type === 'jtr-map-destination') {
      window.parent.postMessage(event.data, location.origin);
    }
  });

  updatePurposeUi();
  void runSearch(initialName, true);
})();
