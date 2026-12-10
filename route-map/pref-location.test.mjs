import test from 'node:test';
import assert from 'node:assert/strict';
import {hasLocationPermission, startPrefLocation, matchPrefLocation} from './pref-location.mjs';

const NOW = 1700000000000;
const TOKYO = {lat: 35.681236, lng: 139.767125, prefCode: '13'};
const OSAKA = {lat: 34.702485, lng: 135.495951, prefCode: '27'};
const NAHA = {lat: 26.2067, lng: 127.6522, prefCode: '47'};
const fix = (point = TOKYO, accuracy = 20, timestamp = NOW) =>
  ({lat: point.lat, lng: point.lng, accuracy, timestamp});
const position = (point = TOKYO, accuracy = 20, timestamp = NOW) =>
  ({coords: {latitude: point.lat, longitude: point.lng, accuracy}, timestamp});
const match = (p, points, options = {}) => matchPrefLocation(p, points, {now: NOW, ...options});

function provider(sync) {
  const cleared = [];
  return {cleared, watchPosition(success, error, options) {
    this.success = success; this.error = error; this.options = options;
    sync?.(success, error);
    return 7;
  }, clearWatch(id) { cleared.push(id); }};
}
function start(t, overrides = {}) {
  const geo = provider(), fixes = [], statuses = [];
  const cancel = startPrefLocation({geo, doc: null, page: null, now: () => NOW,
    onFix: (p, meta) => fixes.push({p, meta}), onStatus: s => statuses.push(s.code), ...overrides});
  t.after(cancel);
  return {geo, fixes, statuses, cancel};
}

test('permission inspection never starts a watch or prompts, including unsupported and denied cases', async () => {
  let calls = 0;
  const nav = {geolocation: {watchPosition() { throw new Error('must not locate'); }},
    permissions: {async query(descriptor) { calls++; assert.deepEqual(descriptor, {name: 'geolocation'}); return {state: 'granted'}; }}};
  assert.equal(await hasLocationPermission(nav, null), true);
  nav.permissions.query = async () => ({state: 'prompt'});
  assert.equal(await hasLocationPermission(nav, null), false);
  nav.permissions.query = async () => ({state: 'denied'});
  assert.equal(await hasLocationPermission(nav, null), false);
  nav.permissions.query = async () => { throw new Error('unsupported'); };
  assert.equal(await hasLocationPermission(nav, null), false);
  assert.equal(await hasLocationPermission({geolocation: {}}, null), false);
  assert.equal(await hasLocationPermission(nav, {permissionsPolicy: {allowsFeature: () => false}}), false);
  assert.equal(calls, 1);
});

test('true station codes identify approximate local areas in Tokyo, Osaka and Okinawa', () => {
  for (const point of [TOKYO, OSAKA, NAHA]) {
    const result = match(position(point), [TOKYO, OSAKA, NAHA]);
    assert.equal(result.ok, true);
    assert.equal(result.prefCode, point.prefCode);
    assert.equal(result.approximate, true);
    assert.equal(result.code, 'nearby-area');
    assert.equal(result.distance, 0);
    assert.equal('station' in result, false);
  }
});

test('requires trusted supplied prefecture metadata; supports lookup and merged-point codes', () => {
  const point = {...TOKYO, prefCode: undefined, ids: ['tokyo']};
  assert.equal(match(fix(), [point]).code, 'unknown-prefecture');
  assert.equal(match(fix(), [point], {getPrefCode: p => p.ids[0] === 'tokyo' ? 13 : null}).prefCode, '13');
  assert.equal(match(fix(), [{...TOKYO, prefCode: ['13', '14']}]).code, 'border');
  for (const code of [0, 48, null, '', true, '東京都', '13.0']) {
    assert.equal(match(fix(), [{...TOKYO, prefCode: code}]).code, 'unknown-prefecture');
  }
  assert.equal(match(fix(), [TOKYO], {getPrefCode() { throw new Error('lookup failed'); }}).ok, false);
});

test('does not guess across prefecture borders even with an accurate OS fix', () => {
  // Two synthetic stations on opposite sides of the Tama River, Kawasaki/Tokyo.
  const points = [{lat: 35.6000, lng: 139.6690, prefCode: '13'},
    {lat: 35.5980, lng: 139.6710, prefCode: '14'}];
  const result = match(fix({lat: 35.5990, lng: 139.6700}, 10), points);
  assert.equal(result.code, 'border');
  assert.deepEqual(result.prefCodes, ['13', '14']);
  assert.equal(result.ok, false);
  assert.equal(match(fix(), [TOKYO, {...TOKYO, lng: TOKYO.lng + 0.001, prefCode: undefined}]).code, 'unknown-prefecture');
});

test('foreign, distant and empty datasets never snap to a Japanese station', () => {
  for (const point of [{lat: 22.3193, lng: 114.1694}, {lat: 37.5665, lng: 126.9780},
    {lat: 35.0, lng: 139.0}]) {
    assert.equal(match(fix(point), [TOKYO, OSAKA, NAHA]).code, 'no-local-stations');
  }
  assert.equal(match(fix(), []).ok, false);
  assert.equal(match(fix(OSAKA), [TOKYO], {maxDistance: 1000000}).ok, false);
});

test('rejects wrong accuracy, malformed, stale and future fixes', () => {
  for (const accuracy of [501, -1, Infinity, NaN]) assert.equal(match(fix(TOKYO, accuracy), [TOKYO]).code, 'weak');
  for (const timestamp of [NOW - 15001, NOW + 1, undefined]) {
    assert.equal(match({...fix(), timestamp}, [TOKYO]).code, 'stale');
  }
  assert.equal(match({...fix(), lat: 91}, [TOKYO]).code, 'invalid');
  assert.equal(match(null, [TOKYO]).code, 'invalid');
});

test('first usable fix is fast; optional refinement only improves accuracy and finishes at 50m', t => {
  const {geo, fixes, statuses} = start(t);
  assert.deepEqual(geo.options, {enableHighAccuracy: true, maximumAge: 0, timeout: 12000});
  geo.success(position(TOKYO, 300));
  assert.equal(fixes.length, 1);
  assert.equal(fixes[0].meta.refined, false);
  geo.success(position(TOKYO, 350));
  assert.equal(fixes.length, 1);
  geo.success(position(TOKYO, 30));
  assert.equal(fixes.length, 2);
  assert.equal(fixes[1].meta.refined, true);
  assert.deepEqual(statuses, ['seeking', 'refining', 'complete']);
  assert.deepEqual(geo.cleared, [7]);
  geo.success(position());
  assert.equal(fixes.length, 2);
});

test('deadline rejects bad fixes, honors timeout, and cleans up watches', t => {
  t.mock.timers.enable({apis: ['setTimeout']});
  let clock = NOW;
  const {geo, fixes, statuses} = start(t, {now: () => clock});
  geo.success(position(TOKYO, 900));
  geo.success(position(TOKYO, 20, NOW - 20000));
  clock += 12000;
  t.mock.timers.tick(12000);
  assert.equal(fixes.length, 0);
  assert.equal(statuses.at(-1), 'stale');
  assert.deepEqual(geo.cleared, [7]);
});

test('no callback means timeout; transient provider errors can recover', t => {
  t.mock.timers.enable({apis: ['setTimeout']});
  const first = start(t);
  t.mock.timers.tick(12000);
  assert.equal(first.statuses.at(-1), 'timeout');
  const second = start(t);
  second.geo.error({code: 2});
  second.geo.success(position());
  assert.equal(second.fixes.length, 1);
});

test('cancel, deactivation, hidden document and pagehide suppress all late callbacks', t => {
  const first = start(t);
  first.cancel(); first.cancel();
  first.geo.success(position()); first.geo.error({code: 1});
  assert.equal(first.fixes.length, 0);
  assert.deepEqual(first.geo.cleared, [7]);
  let active = true;
  const second = start(t, {isActive: () => active});
  active = false; second.geo.success(position());
  assert.equal(second.fixes.length, 0);
  assert.deepEqual(second.geo.cleared, [7]);
  const doc = new EventTarget(), page = new EventTarget();
  doc.hidden = false;
  const third = start(t, {doc, page});
  doc.hidden = true; doc.dispatchEvent(new Event('visibilitychange'));
  doc.hidden = false; third.geo.success(position());
  assert.equal(third.fixes.length, 0);
  const fourth = start(t, {doc, page});
  page.dispatchEvent(new Event('pagehide'));
  fourth.geo.success(position());
  assert.equal(fourth.fixes.length, 0);
});

test('denial, unavailable provider and policy restriction report errors without fixes', t => {
  const denied = start(t);
  denied.geo.error({code: 1}); denied.geo.success(position());
  assert.equal(denied.fixes.length, 0);
  assert.equal(denied.statuses.at(-1), 'denied');
  const unavailable = start(t, {geo: null});
  assert.deepEqual(unavailable.statuses, ['unavailable']);
  const policy = start(t, {doc: {permissionsPolicy: {allowsFeature: () => false}}});
  assert.deepEqual(policy.statuses, ['denied']);
  assert.equal(policy.geo.success, undefined);
});

test('synchronous provider completion clears the returned ID, with refinement disabled', t => {
  const geo = provider(success => success(position(TOKYO, 200)));
  const run = start(t, {geo, refine: false});
  assert.equal(run.fixes.length, 1);
  assert.deepEqual(geo.cleared, [7]);
  assert.equal(run.statuses.at(-1), 'complete');
});

// Synthetic rings deliberately test geometry, not actual administrative extents.
const POLYGONS = {
  '01': [[[140, 42], [142, 42], [142, 44], [140, 44], [140, 42]]],
  '13': [[[139.5, 35.5], [139.8, 35.5], [139.8, 35.9], [139.5, 35.9]]],
  '14': [[[139.2, 35.5], [139.5, 35.5], [139.5, 35.9], [139.2, 35.9]]],
  '47': [[[127.6, 26.1], [127.8, 26.1], [127.8, 26.3], [127.6, 26.3]],
    [[123.0, 24.0], [123.2, 24.0], [123.2, 24.2], [123.0, 24.2]]]
};

test('authoritative polygon matches countryside or remote island without inventing a local station', () => {
  for (const [point, code] of [[{lat: 43, lng: 141}, '01'], [{lat: 24.1, lng: 123.1}, '47']]) {
    const result = match(fix(point), [TOKYO], {polygons: POLYGONS});
    assert.equal(result.ok, true);
    assert.equal(result.prefCode, code);
    assert.equal(result.hasLocalStations, false);
    assert.equal(result.approximate, true);
    assert.equal('station' in result, false);
    assert.equal('distance' in result, false);
  }
  assert.equal(match(fix(), [TOKYO], {polygons: POLYGONS}).hasLocalStations, true);
});

test('polygon edges, coastlines and nearby competing boundaries remain uncertain', () => {
  for (const lng of [139.5, 139.501, 139.499]) {
    const result = match(fix({lat: 35.7, lng}, 10), [], {polygons: POLYGONS});
    assert.equal(result.code, 'border');
    assert.deepEqual(result.prefCodes, ['13', '14']);
  }
  assert.equal(match(fix({lat: 42, lng: 141}), [], {polygons: POLYGONS}).code, 'border');
});

test('polygon data refuses abroad regardless of supplied station and validates rings', () => {
  const abroad = {lat: 37.5665, lng: 126.9780, prefCode: '13'};
  assert.equal(match(fix(abroad), [abroad], {polygons: POLYGONS}).code, 'outside-japan');
  assert.equal(match(fix(), [TOKYO], {polygons: {}}).code, 'invalid-boundaries');
  assert.equal(match(fix(), [TOKYO], {polygons: {'13': [[[139, 35], [NaN, 36], [140, 36]]]}}).code, 'invalid-boundaries');
});

// Use the shipped MultiPolygon nesting, not only lightweight synthetic rings.
test('production boundaries: Sapporo, Okinawa islands, rural Hokkaido and outside Japan', async () => {
  const {readFileSync}=await import('node:fs');
  const polygons=JSON.parse(readFileSync(new URL('./pref-bounds.json',import.meta.url),'utf8'));
  const stamp=Date.now();
  for(const [lat,lng,pref] of [[43.0687,141.3508,'01'],[43.57,143.15,'01'],[24.401,124.16,'47'],[34.702,135.496,'27'],[22.32,114.17,null]]) {
    const result=matchPrefLocation({lat,lng,accuracy:20,timestamp:stamp},[],{now:stamp,polygons});
    assert.equal(result.prefCode??null,pref,JSON.stringify(result));
    if(pref)assert.equal(result.hasLocalStations,false);else assert.equal(result.code,'outside-japan');
  }
  const exterior=[[130,34],[132,34],[132,36],[130,36],[130,34]],hole=[[130.5,34.5],[131.5,34.5],[131.5,35.5],[130.5,35.5],[130.5,34.5]];
  assert.equal(matchPrefLocation({lat:35,lng:131,accuracy:20,timestamp:stamp},[],{now:stamp,polygons:{'01':[[exterior,hole]]}}).code,'outside-japan');
});
