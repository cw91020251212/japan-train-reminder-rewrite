// Administrative outlines use only the supplied MultiPolygon [longitude, latitude]
// rings. No fills, bounding-box borders, or connections between separate islands.
let boundaryRequest;
export function loadPrefBoundaries() {
  return boundaryRequest ||= fetch('./pref-bounds.json').then(response => {
    if (!response.ok) throw new Error(`prefecture bounds HTTP ${response.status}`);
    return response.json();
  }).catch(error => { boundaryRequest = null; throw error; });
}
const intersects = (a, b) => a[0] <= b[2] && a[2] >= b[0] && a[1] <= b[3] && a[3] >= b[1];

export function indexPrefectureRings(polygons, chunkSize = 96) {
  if (!Array.isArray(polygons) || !polygons.length || !Number.isInteger(chunkSize) || chunkSize < 2) throw new Error('invalid prefecture boundaries');
  const rings = [];
  for (const polygon of polygons) {
    if (!Array.isArray(polygon) || !polygon.length) throw new Error('invalid prefecture polygon');
    for (const [ringIndex, source] of polygon.entries()) {
      if (!Array.isArray(source) || source.length < 4 || !source.every(p => Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1]) && Math.abs(p[0]) <= 180 && Math.abs(p[1]) <= 85)) throw new Error('invalid prefecture ring');
      const first = source[0], last = source.at(-1);
      if (first[0] !== last[0] || first[1] !== last[1]) throw new Error('unclosed prefecture ring');
      const bbox = [Infinity, Infinity, -Infinity, -Infinity], chunks = [];
      for (let start = 0; start < source.length - 1; start += chunkSize) {
        // Adjacent chunks share their endpoint: every original segment is retained.
        const points = source.slice(start, start + chunkSize + 1);
        const bounds = [Infinity, Infinity, -Infinity, -Infinity];
        for (const [lng, lat] of points) {
          bounds[0] = Math.min(bounds[0], lng); bounds[1] = Math.min(bounds[1], lat);
          bounds[2] = Math.max(bounds[2], lng); bounds[3] = Math.max(bounds[3], lat);
        }
        for (let k = 0; k < 4; k++) bbox[k] = k < 2 ? Math.min(bbox[k], bounds[k]) : Math.max(bbox[k], bounds[k]);
        chunks.push({bbox: bounds, latlngs: points.map(([lng, lat]) => [lat, lng])});
      }
      rings.push({bbox, chunks, exterior: ringIndex === 0});
    }
  }
  return rings;
}
export function boundaryPathsInBounds(rings, bbox) {
  const paths = [];
  for (const ring of rings) if (intersects(ring.bbox, bbox)) {
    for (const chunk of ring.chunks) if (intersects(chunk.bbox, bbox)) paths.push(chunk.latlngs);
  }
  return paths;
}
export function stationPrefectureCodes(point, codes) {
  if (!point) return [];
  const ids = point.ids?.length ? point.ids : [point.id];
  const values = ids.flatMap(id => Array.isArray(codes[id]) ? codes[id] : [codes[id]]);
  return [...new Set(values.filter(value => /^\d{1,2}$/.test(String(value)) && Number(value) >= 1 && Number(value) <= 47)
    .map(value => String(Number(value)).padStart(2, '0')))].sort();
}

export function nearbyComponentBounds(rings, center) {
  const candidates = rings.filter(ring => ring.exterior);
  const distance = ({bbox: [w,s,e,n]}) => {
    const dx = Math.max(w - center.lng, 0, center.lng - e) * Math.cos(center.lat * Math.PI / 180);
    const dy = Math.max(s - center.lat, 0, center.lat - n);
    return dx * dx + dy * dy;
  };
  const area = ({bbox: [w,s,e,n]}) => (e-w)*(n-s);
  // Prefer the component around this view, not remote islands of the same prefecture.
  return candidates.sort((a,b) => distance(a)-distance(b) || area(a)-area(b))[0]?.bbox || null;
}

export function createPrefectureOutline(map, L, {onViewChange = () => {}} = {}) {
  const pane = map.createPane('prefectureOutlinePane');
  pane.style.zIndex = '390'; // Above tiles, below the existing rail canvas and station markers.
  pane.style.pointerEvents = 'none';
  const renderer = L.canvas({pane: 'prefectureOutlinePane', padding: .2});
  const layer = L.layerGroup().addTo(map), cache = new Map();
  const key = document.createElement('div'); key.id = 'prefecture-outline-key'; key.hidden = true;
  key.setAttribute('role', 'status'); key.setAttribute('aria-live', 'polite');
  const control = new (L.Control.extend({options: {position: 'bottomleft'}, onAdd: () => key}))();
  control.addTo(map);
  let area = null, rings = null, serial = 0, state = 'none', paths = [], approximate = false, stationView = null;
  const viewButton = document.createElement('button'); viewButton.type = 'button'; viewButton.id = 'prefecture-outline-view';
  const name = document.createElement('span'); name.className = 'prefecture-outline-title';
  const small = document.createElement('small');
  key.append(name, viewButton, small);
  L.DomEvent.disableClickPropagation(viewButton); L.DomEvent.disableScrollPropagation(viewButton);
  viewButton.addEventListener('click', () => {
    if (!rings) return;
    onViewChange();
    if (stationView) {
      const previous = stationView; stationView = null;
      map.setView(previous.center, previous.zoom, {animate: false});
    } else {
      const bbox = nearbyComponentBounds(rings, map.getCenter()); if (!bbox) return;
      stationView = {center: map.getCenter(), zoom: map.getZoom()};
      map.fitBounds(L.latLngBounds([[bbox[1],bbox[0]],[bbox[3],bbox[2]]]).pad(.08), {maxZoom:13, animate:false});
    }
    note();
  });
  function note() {
    key.hidden = !area;
    key.dataset.prefCode = area?.code || '';
    key.dataset.outlineState = state;
    key.dataset.approximate = String(approximate);
    if (!area) return;
    const detail = state === 'loading' ? '界線載入中' : state === 'unavailable' ? '界線未能載入，沒有代用邊界' : `${approximate ? '概略界線 · ' : ''}${stationView ? '本區陸地 · ' : ''}${paths.length ? '可揀鄰縣站' : '界線在圖外'}`;
    name.textContent = `${area.label || area.name}界`;
    small.textContent = detail;
    viewButton.textContent = stationView ? '返車站' : '睇縣界';
    viewButton.disabled = !rings;
    viewButton.setAttribute('aria-label', stationView ? '返回之前的車站地圖位置' : `查看${area.label || area.name}附近陸地的縣界，不包括遠方離島`);
  }
  function draw() {
    layer.clearLayers(); paths = [];
    if (area && rings) {
      const bounds = map.getBounds().pad(.15);
      paths = boundaryPathsInBounds(rings, [bounds.getWest(), bounds.getSouth(), bounds.getEast(), bounds.getNorth()]);
      if (paths.length) {
        const style = {renderer, interactive: false, smoothFactor: 0, lineCap: 'butt', lineJoin: 'round', dashArray: '7 6', opacity: 1};
        L.polyline(paths, {...style, color: '#fff', weight: 5, className: 'prefecture-outline-halo'}).addTo(layer);
        L.polyline(paths, {...style, color: '#6b3492', weight: 2.5, className: 'prefecture-outline-stroke'}).addTo(layer);
      }
    }
    note();
  }
  map.on('moveend', draw);
  return {
    async select(next) {
      const ticket = ++serial;
      area = next; rings = null; approximate = false; stationView = null; state = next ? 'loading' : 'none'; draw();
      if (!next) return;
      try {
        if (!cache.has(next.code)) {
          let indexed, fallback = false;
          try {
            const response = await fetch(`./pref-outline/${next.code}.json`);
            if (!response.ok) throw new Error('display boundaries unavailable');
            indexed = indexPrefectureRings(await response.json());
          } catch (_) {
            fallback = true;
            const boundaries = await loadPrefBoundaries();
            indexed = indexPrefectureRings(boundaries[next.code]);
          }
          if (ticket !== serial) return;
          cache.set(next.code, {rings: indexed, approximate: fallback});
          // Keep at most three pref-indexes on memory-constrained mobile devices.
          if (cache.size > 3) cache.delete(cache.keys().next().value);
        }
        if (ticket !== serial) return;
        ({rings, approximate} = cache.get(next.code)); state = 'ready'; draw();
      } catch (_) { if (ticket === serial) {state = 'unavailable'; draw();} }
    },
    snapshot: () => ({code: area?.code || null, name: area?.name || null, state, approximate, boundaryView: !!stationView, rings: rings?.length || 0,
      visiblePaths: paths.length, visibleVertices: paths.reduce((sum, path) => sum + path.length, 0), pane: 'prefectureOutlinePane'}),
  };
}
