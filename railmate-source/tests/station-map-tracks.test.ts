import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {visibleRailTracks} from '../src/station-map-tracks.ts';

const bounds = {south: 35.6, west: 139.6, north: 35.8, east: 139.9};
let serial = 0;
function setup(handler: (url: string, init?: RequestInit) => Promise<Response>) {
  const originalFetch = globalThis.fetch;
  const originalDocument = Object.getOwnPropertyDescriptor(globalThis, 'document');
  Object.defineProperty(globalThis, 'document', {value: {baseURI: `https://rail.test/install${++serial}/railmate/`}, configurable: true});
  globalThis.fetch = handler as typeof fetch;
  return () => {
    globalThis.fetch = originalFetch;
    if (originalDocument) Object.defineProperty(globalThis, 'document', originalDocument);
    else Reflect.deleteProperty(globalThis, 'document');
  };
}
const response = (value: unknown) => new Response(JSON.stringify(value), {status: 200});
const feature = (id = 'p1', confidence = 'verified', coords: unknown = [[[139.7, 35.7], [139.8, 35.75]]]) => ({
  type: 'Feature', id, properties: {routeId: id, confidence}, geometry: {type: 'MultiLineString', coordinates: coords}
});
const index = (cells: unknown = {tokyo: {path: 'cells/lon69_lat35.geojson', bounds: [138, 35, 140, 36]}}) => ({
  schemaVersion: 1, routes: {p1: {confidence: 'verified', geometryId: 'p1'}, p2: {confidence: 'verified', geometryId: 'p2'}}, cells
});

test('exact IDs, valid coordinates, bbox skip, separate parts and Leaflet order', async () => {
  const urls: string[] = [];
  const restore = setup(async url => {
    urls.push(url);
    return response(url.endsWith('index.json') ? index({
      visible: {path: 'cells/lon69_lat35.geojson', bounds: [138, 35, 140, 36]},
      remote: {path: 'cells/lon63_lat26.geojson', bounds: [126, 26, 128, 27]},
      malicious: {path: 'https://evil.test/cells.geojson', bounds: [138, 35, 140, 36]}
    }) : {type: 'FeatureCollection', features: [feature(), feature(), feature('p2'), feature('p1', 'candidate'),
      feature('p1', 'verified', [[[139.7, 35.7], [200, 35.75]]]),
      feature('p1', 'verified', [[[139.71, 35.71], [139.72, 35.72]]]),
      feature('p1', 'verified', [[[127, 26], [127.1, 26.1]]])]});
  });
  try {
    const result = await visibleRailTracks(bounds, new Set(['p1']));
    assert.deepEqual(result, {tracks: [{id: 'p1', parts: [[[35.7, 139.7], [35.75, 139.8]], [[35.71, 139.71], [35.72, 139.72]]]}], osm: false});
    assert.equal(urls.length, 2);
    assert.match(urls[0], /\/install\d+\/data\/official-geometry-region\/index.json$/);
    assert.ok(urls.every(url => url.startsWith('https://rail.test/')));
  } finally { restore(); }
});

test('low zoom cap avoids fetching 25 intersecting cells', async () => {
  let calls = 0;
  const restore = setup(async () => { calls++; return response(index(Object.fromEntries(Array.from({length: 25}, (_, i) => [i, {path: `cells/lon${i}_lat35.geojson`, bounds: [138, 35, 140, 36]}])))); });
  try { assert.deepEqual(await visibleRailTracks(bounds, new Set(['p1'])), {tracks: [], osm: false}); assert.equal(calls, 1); }
  finally { restore(); }
});

test('failures return empty and abort rejects without fetching', async () => {
  const restore = setup(async () => { throw new Error('offline'); });
  try {
    assert.deepEqual(await visibleRailTracks(bounds, new Set(['p1'])), {tracks: [], osm: false});
    const controller = new AbortController(); controller.abort();
    await assert.rejects(visibleRailTracks(bounds, new Set(['p1']), controller.signal), {name: 'AbortError'});
  } finally { restore(); }
});

test('abort during index fetch is forwarded to fetch and rejects', async () => {
  const controller = new AbortController();
  const restore = setup((_url, init) => new Promise((_resolve, reject) => {
    init?.signal?.addEventListener('abort', () => reject(init.signal?.reason), {once: true});
    controller.abort();
  }));
  try { await assert.rejects(visibleRailTracks(bounds, new Set(['p1']), controller.signal), {name: 'AbortError'}); }
  finally { restore(); }
});

test('real repo MLIT/OSM assets load unchanged and no asset is copied', async () => {
  const requested: string[] = [];
  const restore = setup(async url => {
    const path = new URL(url).pathname.split('/data/')[1];
    requested.push(path);
    return new Response(await readFile(new URL(`../../data/${path}`, import.meta.url), 'utf8'));
  });
  try {
    const result = await visibleRailTracks(bounds, new Set(['x9042', 'p1529', 'p1531']));
    assert.equal(result.osm, true);
    assert.deepEqual(result.tracks.map(track => track.id), ['p1529', 'p1531', 'x9042']);
    const source = JSON.parse(await readFile(new URL('../../data/osm-derived/yamanote-loop.geojson', import.meta.url), 'utf8'));
    assert.deepEqual(result.tracks.find(track => track.id === 'x9042')?.parts,
      source.features[0].geometry.coordinates.map((part: number[][]) => part.map(([lng, lat]: number[]) => [lat, lng])));
    assert.ok(requested.includes('osm-derived/yamanote-loop.geojson'));
  } finally { restore(); }
});

test('OSM attribution mismatch is rejected instead of silently relabelled', async () => {
  const restore = setup(async url => {
    const path = new URL(url).pathname.split('/data/')[1];
    const value = JSON.parse(await readFile(new URL(`../../data/${path}`, import.meta.url), 'utf8'));
    if (path === 'osm-derived/yamanote-loop.geojson') value.attribution = 'incorrect attribution';
    return response(value);
  });
  try { assert.deepEqual(await visibleRailTracks(bounds, new Set(['x9042'])), {tracks: [], osm: false}); }
  finally { restore(); }
});
