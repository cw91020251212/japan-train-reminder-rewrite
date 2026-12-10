import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { buildMapData, distanceMeters } from '../map-data.js';
import { selectableCatalog, resolveSelection, exactContext } from '../selection-identity.mjs';

const root = new URL('../../', import.meta.url);
const read = (path) => fs.readFileSync(new URL(path, root), 'utf8');
const lines = JSON.parse(read('data/lines.json'));
const catalog = JSON.parse(read('data/stations.json'));
const lite = JSON.parse(read('data/lite-stations.json'));
const selectable = selectableCatalog(catalog, lite);
const data = buildMapData(lines, catalog);
const meguro = data.points.find((point) => point.id === 'p1299:004074');
assert(meguro.ids.includes('x9042:map-index:09'));
const expected = new Map([
  ['p1299', 'p1299:004074'], ['p1531', 'p1531:004071'],
  ['x9026', 'p1305:004073'], ['x9032', 'p1316:004072'],
]);
for (const [routeId, id] of expected) {
  const route = data.routes.find((route) => route.id === routeId);
  const result = resolveSelection(meguro, route, selectable);
  assert.equal(result.id, id);
  assert.equal(result.line, route.line);
  assert.equal(result.ids.length, 4);
  assert(!result.ids.includes('x9042:map-index:09'));
}
assert.equal(resolveSelection(meguro, data.routes.find((route) => route.id === 'x9042'), selectable), null);
assert.equal(resolveSelection({ ...meguro, id: 'unknown' }, null, selectable), null);
assert.equal(resolveSelection({ ...meguro, lat: Infinity }, null, selectable), null);
const exact = exactContext(data.points, '目黒', JSON.stringify(['p1316:004072']), selectable,
  'p1316:004072', '東京都', '6号線三田線');
assert.equal(exact.id, 'p1316:004072');
assert.deepEqual(exact.ids, ['p1316:004072']);
assert.equal(exactContext(data.points, '目黒', '["unknown"]', selectable, null, null, null), null);
assert.equal(exactContext(data.points, '目黒', '"p1299:004074"', selectable, null, null, null), null);
assert.equal(exactContext(data.points, '目黒', '["p1299:004074"]', selectable, 'p1531:004071', null, null), null);

// Execute the actual current compiled validators, not a test-only facsimile.
const host = read('_next/static/chunks/app/page-26001aa893165ba5-lite-map-v1.js');
const start = host.indexOf('function e2(e){');
const end = host.indexOf('/* JTR_ROUTE_AUTO_ORIGINAL_PLANNER_V1 */', start);
assert(start > 0 && end > start);
const lineMap = new Map(lines.map((line) => [line.id, line]));
const sandbox = { e1: selectable, A: (id) => lineMap.get(id), f: distanceMeters };
vm.createContext(sandbox);
vm.runInContext(host.slice(start, end), sandbox);
const selected = resolveSelection(meguro, data.routes.find((route) => route.id === 'p1299'), selectable);
assert(sandbox.e3({ origin: null, destination: selected }));
for (const bad of [
  { ...selected, ids: meguro.ids }, // synthetic companion cannot bypass host
  { ...selected, id: 'unknown' },
  { ...selected, ids: [...selected.ids, 'unknown'] },
  { ...selected, ids: [3] },
  { ...selected, name: '違う駅' },
  { ...selected, lat: 90 },
  { ...selected, id: 'p1531:004071' }, // wrong primary ID for chosen line
  { ...selected, line: '不存在路線' },
]) assert.equal(sandbox.e3({ origin: null, destination: bad }), null);
assert.equal(sandbox.e3({ origin: { ...selected, id: 'unknown' }, destination: selected }), null);
console.log('selection-identity: all real catalog and compiled boundary regressions passed');
