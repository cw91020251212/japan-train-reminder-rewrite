(() => {
  const params = new URLSearchParams(location.search);
  let purpose = params.get('select') === 'origin' ? 'origin' : 'destination';
  const fixedOriginName = params.get('fixedOrigin') || null;
  const embedded = window.parent !== window;
  const search = document.querySelector('#station-search');
  const form = document.querySelector('#search-form');
  const status = document.querySelector('#status');
  const results = document.querySelector('#results');
  const useStation = document.querySelector('#use-station');
  const fullView = document.querySelector('#full-view');
  const liteView = document.querySelector('#lite-view');
  const fullFrame = document.querySelector('#full-map-frame');
  const linePanel = document.querySelector('#line-panel');
  const lineLabel = document.querySelector('#line-label');
  const sequenceNote = document.querySelector('#sequence-note');
  const track = document.querySelector('#station-track');
  const sequence = document.querySelector('#station-sequence');
  const chooserWrap = document.querySelector('#line-chooser-wrap');
  const chooser = document.querySelector('#line-chooser');
  let indexPromise = null;
  let points = [];
  let routeLabels = [];
  let schematicRoutes = [];
  let pointsByRouteIdentity = new Map();
  let selected = null;
  let selectionConfirmed = false;
  let origin = null;
  let destination = null;
  let originConfirmed = false;
  let contextReady = false;
  let debounce = 0;
  let parentFullscreen = false;
  let diagramOptions = [];
  let activeDiagramKey = null;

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
    updateAction();
  }

  function loadIndex() {
    if (!indexPromise) indexPromise = Promise.all([
      fetch('../data/lite-stations.json').then((response) => {
        if (!response.ok) throw new Error(`車站索引載入失敗（${response.status}）`);
        return response.json();
      }),
      fetch('../data/lite-line-schematics.json').then((response) => {
        if (!response.ok) throw new Error(`線路站序載入失敗（${response.status}）`);
        return response.json();
      }),
    ]).then(([index, diagramData]) => {
      if (index.schema !== 2 || !Array.isArray(index.points) || !Array.isArray(index.routes)) throw new Error('車站索引格式不正確');
      if (diagramData.schema !== 1 || !Array.isArray(diagramData.routes) || diagramData.routes.length !== index.routes.length) {
        throw new Error('線路站序與車站索引版本不一致');
      }
      for (let routeIndex = 0; routeIndex < index.routes.length; routeIndex++) {
        if (diagramData.routes[routeIndex]?.label !== index.routes[routeIndex]) {
          throw new Error(`第 ${routeIndex + 1} 條路線身份不一致；已停止繪製連線`);
        }
      }
      points = index.points;
      routeLabels = index.routes;
      schematicRoutes = diagramData.routes;
      pointsByRouteIdentity = new Map();
      for (const point of points) {
        for (const routeIndex of point[6] || []) {
          for (const id of point[5] || []) {
            const key = `${routeIndex}\u001f${id}`;
            const matching = pointsByRouteIdentity.get(key) || [];
            matching.push(point);
            pointsByRouteIdentity.set(key, matching);
          }
        }
      }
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

  function matchingDiagrams(point) {
    if (!point) return [];
    const ids = new Set((point[5] || []).map(String));
    const options = [];
    for (const routeIndex of point[6] || []) {
      const group = schematicRoutes[routeIndex];
      if (!group) continue;
      for (const path of group.paths || []) {
        const matchingIndexes = [];
        path.stops.forEach((stop, stopIndex) => {
          if (stop.name === point[1] && stop.ids.some((id) => ids.has(String(id)))) matchingIndexes.push(stopIndex);
        });
        if (matchingIndexes.length !== 1) continue;
        options.push({
          key: `${routeIndex}\u001f${path.id}`,
          routeIndex,
          label: group.label,
          path,
          selectedIndex: matchingIndexes[0],
        });
      }
    }
    return options;
  }

  function pointForStop(stop, routeIndex) {
    const unique = new Map();
    for (const id of stop.ids) {
      for (const point of pointsByRouteIdentity.get(`${routeIndex}\u001f${id}`) || []) {
        if (point[1] === stop.name) unique.set(point[0], point);
      }
    }
    return unique.size === 1 ? [...unique.values()][0] : null;
  }

  function optionLabel(option, segmentNumber) {
    const first = option.path.stops[0]?.name || '未命名';
    const last = option.path.stops.at(-1)?.name || '未命名';
    const segment = `${first} → ${last}`;
    const suffix = segmentNumber ? ` · 路段 ${segmentNumber}` : '';
    return `${option.label} · ${segment}${suffix}`;
  }

  function renderSequence(option) {
    const stops = option.path.stops;
    const currentIndex = option.selectedIndex;
    lineLabel.textContent = `${option.label} · ${stops.length} 站 · 資料序列 ${stops[0]?.name || ''} → ${stops.at(-1)?.name || ''}`;
    const before = currentIndex > 0 ? stops[currentIndex - 1].name : '序列開首';
    const after = currentIndex + 1 < stops.length ? stops[currentIndex + 1].name : '序列末站';
    sequenceNote.textContent = `目前選站：${selected[1]}（第 ${currentIndex + 1}/${stops.length} 站）；資料序號後一站：${after}；前一站：${before}。`;
    sequence.replaceChildren();

    stops.forEach((stop, stopIndex) => {
      const item = document.createElement('li');
      item.className = 'station-stop';
      const isCurrent = stopIndex === currentIndex;
      const isNeighbor = Math.abs(stopIndex - currentIndex) === 1;
      if (isCurrent) item.classList.add('is-current');
      else if (isNeighbor) item.classList.add('is-neighbor');

      const dot = document.createElement('span');
      dot.className = 'stop-dot';
      dot.setAttribute('aria-hidden', 'true');
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = stop.name || '（未命名車站）';
      const nextPoint = pointForStop(stop, option.routeIndex);
      button.disabled = isCurrent || !nextPoint;
      const role = isCurrent ? '目前選站' : stopIndex === currentIndex + 1 ? '資料序號下一站' : stopIndex === currentIndex - 1 ? '資料序號上一站' : '';
      const availability = nextPoint ? '可點選此站' : '缺少可用站點身份，不能從此處選取';
      button.title = `${stop.name}：${availability}`;
      button.setAttribute('aria-label', `${stopIndex + 1} ${stop.name}${role ? `，${role}` : ''}${nextPoint ? '' : '，缺少一般選站身份'}`);
      if (nextPoint) button.addEventListener('click', () => { void runSearch(nextPoint[1], false, nextPoint); });

      const index = document.createElement('span');
      index.className = 'stop-index';
      index.textContent = `第 ${stopIndex + 1} 站`;
      const position = document.createElement('span');
      position.className = 'stop-position';
      position.textContent = isCurrent ? '目前選站' : role || (nextPoint ? '可點選' : '身份待核對');
      item.append(dot, button, index, position);
      sequence.append(item);
    });

    requestAnimationFrame(() => {
      const current = sequence.querySelector('.is-current');
      if (!current) return;
      const left = current.offsetLeft - Math.max(0, (track.clientWidth - current.clientWidth) / 2);
      track.scrollLeft = left;
    });
  }

  function renderLineDiagram(point) {
    diagramOptions = matchingDiagrams(point);
    linePanel.hidden = false;
    sequence.replaceChildren();
    chooser.replaceChildren();
    if (!diagramOptions.length) {
      chooserWrap.hidden = true;
      lineLabel.textContent = '沒有可精確對應的已驗證路線站序';
      sequenceNote.textContent = `「${point[1]}」目前沒有同時符合路線身份與站點身份的站序記錄；不繪製推測連線。`;
      activeDiagramKey = null;
      return false;
    }

    const labels = diagramOptions.map((item) => item.label);
    const duplicateCounts = new Map();
    for (const label of labels) duplicateCounts.set(label, (duplicateCounts.get(label) || 0) + 1);
    const segmentNumbers = new Map();
    for (const option of diagramOptions) {
      const segmentNumber = (segmentNumbers.get(option.label) || 0) + 1;
      segmentNumbers.set(option.label, segmentNumber);
      const choice = document.createElement('option');
      choice.value = option.key;
      choice.textContent = optionLabel(option, duplicateCounts.get(option.label) > 1 ? segmentNumber : 0);
      chooser.append(choice);
    }
    chooserWrap.hidden = diagramOptions.length < 2;
    const active = diagramOptions.find((item) => item.key === activeDiagramKey) || diagramOptions[0];
    activeDiagramKey = active.key;
    chooser.value = active.key;
    renderSequence(active);
    return true;
  }

  function selectPoint(point, confirmed = true) {
    selected = point;
    selectionConfirmed = confirmed;
    for (const button of results.querySelectorAll('button[data-point-id]')) {
      button.setAttribute('aria-pressed', String(button.dataset.pointId === point[0]));
    }
    updateAction();
    const hasDiagram = renderLineDiagram(point);
    if (hasDiagram) {
      const routeCount = diagramOptions.length;
      status.textContent = `${point[1]}：找到 ${routeCount} 條可精確對應的路線序列；目前只顯示資料站序，不代表地理軌道走向。`;
    } else {
      status.textContent = `${point[1]}：沒有可精確確認的線路站序；不以直線猜接，可改開地理詳圖查看已核實軌跡。`;
    }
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
      status.textContent = '無法接回提醒器；可開啟地理詳圖，或重新載入後再試。';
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
        activeDiagramKey = null;
        search.value = '';
        results.replaceChildren();
        linePanel.hidden = true;
        updatePurposeUi();
        status.textContent = `起站已選為「${origin[1]}」。請搜尋並選擇落車站；線路站序會隨選站顯示。`;
        search.focus();
        return;
      }
      sendSelection();
      return;
    }
    destination = selected;
    sendSelection();
  }

  async function runSearch(query, initial = false, preferredPoint = null) {
    const q = query.trim();
    if (!q) {
      status.textContent = '輸入站名即可查看線路站序。';
      results.replaceChildren();
      selected = null;
      selectionConfirmed = false;
      linePanel.hidden = true;
      updateAction();
      return;
    }
    status.textContent = '搜尋車站及站序…';
    results.replaceChildren();
    selected = null;
    selectionConfirmed = false;
    linePanel.hidden = true;
    updateAction();
    try {
      await loadIndex();
      const matches = searchPoints(q);
      if (!matches.length) {
        status.textContent = `找不到「${q}」；可改用日文站名搜尋。`;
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
        const routes = (point[6] || []).map((id) => routeLabels[id]).filter(Boolean);
        const lineDetail = routes.length ? routes.join(' / ') : '沒有可核實站序';
        const title = document.createElement('span');
        title.textContent = point[1];
        const detail = document.createElement('small');
        detail.textContent = `${exactNameCounts.get(point[1]) > 1 ? '同名站・' : ''}${lineDetail}`;
        button.append(title, detail);
        button.addEventListener('click', () => selectPoint(point, true));
        results.append(button);
      }
      const known = purpose === 'origin' ? origin : destination;
      const preferred = preferredPoint && matches.find((point) => point[0] === preferredPoint[0]);
      const chosen = preferred
        || (known && matches.find((point) => point[0] === known[0]))
        || exact[0]
        || matches[0];
      const identityIsClear = !!preferred
        || (!!known && chosen[0] === known[0])
        || exact.length === 1
        || (exact.length === 0 && matches.length === 1);
      if (initial || !selected) selectPoint(chosen, identityIsClear);
      if (!identityIsClear) {
        status.textContent = `${matches.length} 個相符站名；請在結果清單點選正確的車站身份。`;
        updateAction();
      }
      if (selected && !selectionConfirmed) updateAction();
      if (initial && matches.length === 1 && identityIsClear) useStation.focus({ preventScroll: true });
    } catch (error) {
      status.textContent = `${error.message || '暫時不能載入線路站序。'}；仍可開啟地理詳圖。`;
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

  chooser.addEventListener('change', () => {
    const option = diagramOptions.find((item) => item.key === chooser.value);
    if (!option) return;
    activeDiagramKey = option.key;
    renderSequence(option);
    status.textContent = `${selected[1]}：目前顯示 ${option.label} 的站序；連線只代表序列先後，不代表地理軌道走向。`;
  });
  form.addEventListener('submit', (event) => { event.preventDefault(); void runSearch(search.value); });
  search.addEventListener('input', () => {
    clearTimeout(debounce);
    selected = null;
    selectionConfirmed = false;
    linePanel.hidden = true;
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
