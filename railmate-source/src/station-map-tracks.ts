// Source geometry only: MLIT-derived cells (CC BY 4.0) and the separately
// licensed Yamanote OSM asset (ODbL 1.0, © OpenStreetMap contributors).
// The caller must display the relevant attribution; this helper never edits UI.
export type VisibleBox = {south: number; west: number; north: number; east: number};
export type RailwayTrack = {id: string; parts: [number, number][][]};

type ObjectData = Record<string, unknown>;
const MAX_CELLS = 24;
const REQUEST_TIMEOUT_MS = 8000;
const cache = new Map<string, unknown>(); // Only successful JSON; no shared abortable promises.
const object = (value: unknown): ObjectData | undefined =>
  value !== null && typeof value === 'object' && !Array.isArray(value) ? value as ObjectData : undefined;
const finite = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);
function cancelled(signal?: AbortSignal) { signal?.throwIfAborted(); }
function validBounds(b: VisibleBox) {
  return [b.south, b.west, b.north, b.east].every(finite)
    && b.south >= -90 && b.north <= 90 && b.south <= b.north && b.west <= b.east;
}
function intersects(bounds: VisibleBox, value: unknown): boolean {
  if (!Array.isArray(value) || value.length !== 4 || !value.every(finite)) return false;
  const [west, south, east, north] = value;
  return west >= -180 && east <= 180 && south >= -90 && north <= 90
    && west <= east && south <= north && west <= bounds.east && east >= bounds.west
    && south <= bounds.north && north >= bounds.south;
}
function coordinates(value: unknown): value is [number, number][][] {
  return Array.isArray(value) && value.length > 0 && value.every(part =>
    Array.isArray(part) && part.length >= 2 && part.every(point =>
      Array.isArray(point) && point.length === 2 && finite(point[0]) && finite(point[1])
      && Math.abs(point[0]) <= 180 && Math.abs(point[1]) <= 90));
}
function partVisible(bounds: VisibleBox, part: [number, number][]) {
  let west = Infinity, south = Infinity, east = -Infinity, north = -Infinity;
  for (const [lng, lat] of part) {
    west = Math.min(west, lng); east = Math.max(east, lng);
    south = Math.min(south, lat); north = Math.max(north, lat);
  }
  return intersects(bounds, [west, south, east, north]);
}
async function json(url: URL, signal?: AbortSignal): Promise<unknown> {
  cancelled(signal);
  if (cache.has(url.href)) return cache.get(url.href);
  const controller = new AbortController();
  const abort = () => controller.abort(signal?.reason);
  signal?.addEventListener('abort', abort, {once: true});
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const response = await fetch(url.href, {signal: controller.signal, credentials: 'same-origin'});
    if (!response.ok) throw new Error(`Railway geometry HTTP ${response.status}`);
    const result: unknown = await response.json();
    cancelled(signal);
    cache.set(url.href, result);
    return result;
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', abort);
  }
}

/** Lat/lng pairs ready for Leaflet. No joining, smoothing, invented links or route aliases.
 * Failed assets are omitted; explicit caller cancellation rejects with its abort reason.
 * More than 24 intersecting cells means regional tracks are deferred until zoom-in.
 */
export async function visibleRailTracks(bounds: VisibleBox, routeIds: ReadonlySet<string>, signal?: AbortSignal): Promise<{tracks: RailwayTrack[]; osm: boolean}> {
  cancelled(signal);
  const empty = {tracks: [] as RailwayTrack[], osm: false};
  if (!validBounds(bounds) || routeIds.size === 0) return empty;
  const wanted = new Set(routeIds); // Snapshot caller state before any awaits.
  const indexURL = new URL('../data/official-geometry-region/index.json', document.baseURI);
  let index: ObjectData | undefined;
  try { index = object(await json(indexURL, signal)); }
  catch { cancelled(signal); return empty; }
  const routes = object(index?.routes), cells = object(index?.cells);
  if (index?.schemaVersion !== 1 || !routes || !cells) return empty;
  const allowed = new Map<string, ObjectData>();
  for (const id of wanted) {
    const metadata = object(routes[id]);
    if (metadata?.confidence === 'verified' && metadata.geometryId === id) allowed.set(id, metadata);
  }
  if (!allowed.size) return empty;
  const byRoute = new Map<string, {parts: [number, number][][]; signatures: Set<string>}>();
  let osm = false;
  function add(featureValue: unknown, external = false) {
    const feature = object(featureValue), properties = object(feature?.properties), geometry = object(feature?.geometry);
    const id = feature?.id;
    if (feature?.type !== 'Feature' || typeof id !== 'string' || !allowed.has(id)
      || properties?.routeId !== id || properties.confidence !== 'verified'
      || geometry?.type !== 'MultiLineString' || !coordinates(geometry.coordinates)) return;
    if (!external && allowed.get(id)?.geometryAsset) return;
    for (const part of geometry.coordinates) {
      if (!partVisible(bounds, part)) continue;
      const signature = JSON.stringify(part); // Exact coordinates, not rounded/guessed equivalence.
      let item = byRoute.get(id);
      if (!item) { item = {parts: [], signatures: new Set()}; byRoute.set(id, item); }
      if (item.signatures.has(signature)) continue;
      item.signatures.add(signature);
      item.parts.push(part.map(([lng, lat]): [number, number] => [lat, lng]));
      if (external) osm = true;
    }
  }
  const jobs: (() => Promise<void>)[] = [];
  const visibleCells = Object.values(cells).map(object).filter((cell): cell is ObjectData =>
    !!cell && intersects(bounds, cell.bounds) && typeof cell.path === 'string'
    && /^cells\/lon-?\d+_lat-?\d+\.geojson$/.test(cell.path));
  if (visibleCells.length <= MAX_CELLS && [...allowed.values()].some(route => !route.geometryAsset)) {
    for (const cell of visibleCells) jobs.push(async () => {
      const collection = object(await json(new URL(cell.path as string, indexURL), signal));
      if (collection?.type !== 'FeatureCollection' || !Array.isArray(collection.features)) return;
      for (const feature of collection.features) add(feature);
    });
  }
  // The only reviewed external route/asset. Never accept an arbitrary URL from metadata.
  const metadata = allowed.get('x9042');
  if (metadata?.geometryAsset === 'osm-derived/yamanote-loop.geojson'
    && metadata.geometrySource === 'OpenStreetMap'
    && metadata.sourceUrl === 'https://www.openstreetmap.org/relation/5376382'
    && Number.isInteger(metadata.sourceRelationVersion)
    && metadata.license === 'ODbL-1.0'
    && metadata.licenseUrl === 'https://opendatacommons.org/licenses/odbl/1-0/'
    && metadata.attribution === '© OpenStreetMap contributors'
    && intersects(bounds, metadata.geometryBounds)) jobs.push(async () => {
      const assetURL = new URL('../osm-derived/yamanote-loop.geojson', indexURL);
      const collection = object(await json(assetURL, signal));
      if (collection?.type !== 'FeatureCollection' || !Array.isArray(collection.features)
        || collection.license !== metadata.license || collection.licenseUrl !== metadata.licenseUrl
        || collection.attribution !== metadata.attribution) return;
      const matches = collection.features.map(object).filter(feature => feature?.id === 'x9042');
      if (matches.length !== 1) return;
      const feature = matches[0], properties = object(feature?.properties);
      if (!properties || properties.geometrySource !== metadata.geometrySource || properties.sourceUrl !== metadata.sourceUrl
        || properties.relationVersion !== metadata.sourceRelationVersion
        || properties.license !== metadata.license || properties.licenseUrl !== metadata.licenseUrl
        || properties.attribution !== metadata.attribution) return;
      add(feature, true);
    });
  let next = 0;
  await Promise.all(Array.from({length: Math.min(4, jobs.length)}, async () => {
    while (next < jobs.length) {
      cancelled(signal);
      const job = jobs[next++];
      try { await job(); } catch { cancelled(signal); /* Keep stations/GSI usable on asset failure. */ }
    }
  }));
  cancelled(signal);
  return {tracks: [...byRoute].map(([id, item]) => ({id, parts: item.parts})).sort((a, b) => a.id.localeCompare(b.id)), osm};
}
