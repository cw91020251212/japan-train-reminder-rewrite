import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { performance } from 'node:perf_hooks';
import test from 'node:test';

const code = fs.readFileSync(new URL('../journey-label-layout.js', import.meta.url), 'utf8');
const context = vm.createContext({ window: {} });
vm.runInContext(code, context);
const place = input => JSON.parse(JSON.stringify(context.window.JTRLabelLayout.place(input)));
const item = (i, x, y, w = 62, h = 28, extra = {}) => ({ i, x, y, w, h, r: 8,
  role: 'stop', active: false, ...extra });
const overlap = (a, b) => a.x < b.x + b.w - 1e-6 && a.x + a.w > b.x + 1e-6 &&
  a.y < b.y + b.h - 1e-6 && a.y + a.h > b.y + 1e-6;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
function validate(input, result, complete = true) {
  assert.equal(result.boxes.length + result.unplaced.length, input.items.length);
  assert.deepEqual([...result.boxes.map(b => b.i), ...result.unplaced].sort((a, b) => a - b),
    input.items.map(p => p.i).sort((a, b) => a - b));
  if (complete) assert.deepEqual(result.unplaced, [], 'Every label must be placed in a roomy fixture');
  for (const [k, b] of result.boxes.entries()) {
    const p = input.items.find(p => p.i === b.i);
    assert.equal(b.w, p.w); assert.equal(b.h, p.h);
    for (const key of ['x', 'y', 'w', 'h', 'ax', 'ay']) assert.ok(Number.isFinite(b[key]));
    assert.ok(b.x >= -1e-6 && b.y >= -1e-6 && b.x + b.w <= input.width + 1e-6 &&
      b.y + b.h <= input.height + 1e-6, `Box ${b.i} stays inside`);
    assert.equal(b.ax, clamp(p.x, b.x, b.x + b.w));
    assert.equal(b.ay, clamp(p.y, b.y, b.y + b.h));
    assert.ok(Math.abs(b.ax - b.x) < 1e-6 || Math.abs(b.ax - b.x - b.w) < 1e-6 ||
      Math.abs(b.ay - b.y) < 1e-6 || Math.abs(b.ay - b.y - b.h) < 1e-6, 'Anchor on edge');
    for (const c of input.obstacles || []) assert.ok(!overlap(b, c), 'No control overlap');
    for (const c of result.boxes.slice(0, k)) assert.ok(!overlap(b, c), 'No label overlap');
    for (const ring of input.items) {
      const dx = ring.x - clamp(ring.x, b.x, b.x + b.w);
      const dy = ring.y - clamp(ring.y, b.y, b.y + b.h);
      assert.ok(dx * dx + dy * dy >= ring.r * ring.r - 1e-5,
        `Label ${b.i} avoids station ring ${ring.i}`);
    }
  }
}
const controls = (width, height) => [{ x: 8, y: 8, w: 36, h: 76 },
  { x: width - 135, y: height - 20, w: 135, h: 20 }];

 test('unchanged browser contract, no DOM dependency, empty and invalid viewport', () => {
  assert.equal(typeof context.window.JTRLabelLayout.place, 'function');
  assert.deepEqual(place({ width: 320, height: 300, items: [], obstacles: [] }), { boxes: [], unplaced: [] });
  assert.deepEqual(place({ width: 0, height: 300, items: [item(7, 20, 20)] }), { boxes: [], unplaced: [7] });
  const nodeContext = vm.createContext({}); vm.runInContext(code, nodeContext);
  assert.equal(typeof nodeContext.JTRLabelLayout.place, 'function');
});

test('measured fractional dimensions, own ring, nearest edge and active independence', () => {
  const input = { width: 400.25, height: 310.5, items: [item(11, 180.2, 150.4, 107.375, 37.625)], obstacles: [] };
  const before = JSON.stringify(input), result = place(input);
  validate(input, result); assert.equal(JSON.stringify(input), before);
  assert.ok(Math.hypot(result.boxes[0].ax - 180.2, result.boxes[0].ay - 150.4) <= 10.02);
});

test('horizontal Tokyo to Mitaka: ALL 15 stop labels at desktop and 320px', () => {
  for (const width of [900, 320]) {
    const input = { width, height: 340, obstacles: controls(width, 340), items: Array.from({ length: 15 }, (_, i) =>
      item(i, 24 + i * (width - 48) / 14, 165, i === 0 ? 83 : i === 14 ? 78 : 47 + (i % 3) * 10,
        28 + (i % 2) * 2, { role: i === 0 ? 'origin' : i === 14 ? 'destination' : 'stop', active: i === 6 })) };
    validate(input, place(input));
  }
});

test('clustered 15 transfers fit desktop and narrow responsive maps', () => {
  for (const width of [720, 320]) {
    const input = { width, height: 360, obstacles: controls(width, 360), items: Array.from({ length: 15 }, (_, i) =>
      item(i, width / 2 + ((i % 5) - 2) * 11, 162 + (Math.floor(i / 5) - 1) * 13,
        50 + (i % 3) * 9, 27, { role: 'transfer', r: 10, active: i === 7 })) };
    validate(input, place(input));
  }
});

test('corners, offscreen rings and controls never clip or conceal labels', () => {
  const input = { width: 320, height: 300, obstacles: controls(320, 300), items: [
    item(0, 1, 1), item(1, 319, 1), item(2, 1, 299), item(3, 319, 299),
    item(4, -4, 140), item(5, 324, 160), item(6, 160, 4), item(7, 160, 295)] };
  validate(input, place(input));
});

test('search finds a distant pocket when all ordinal positions are blocked', () => {
  const input = { width: 320, height: 280, items: [item(0, 150, 140, 55, 25)], obstacles: [
    { x: 60, y: 100, w: 75, h: 100 }, { x: 164, y: 100, w: 95, h: 100 },
    { x: 100, y: 35, w: 100, h: 90 }, { x: 100, y: 155, w: 100, h: 90 }] };
  validate(input, place(input));
});

test('dense impossible layout reports all omitted IDs without overlap', () => {
  const input = { width: 100, height: 80, items: Array.from({ length: 8 }, (_, i) => item(i, 50, 40, 75, 33)), obstacles: [] };
  const result = place(input); validate(input, result, false);
  assert.ok(result.unplaced.length > 0);
  const blocked = { width: 320, height: 300, items: [item(0, 150, 150)],
    obstacles: [{ x: 0, y: 0, w: 320, h: 300 }] };
  assert.deepEqual(place(blocked), { boxes: [], unplaced: [0] });
});

test('oversize label does not prevent valid labels; its station ring still blocks', () => {
  const input = { width: 320, height: 280, items: [item(0, 160, 140, 400), item(1, 170, 140)], obstacles: [] };
  const result = place(input); validate(input, result, false);
  assert.deepEqual(result.unplaced, [0]); assert.equal(result.boxes.length, 1);
});

test('deterministic output, unchanged deeply frozen input, nonsequential IDs', () => {
  const items = [item(55, 100, 100), item(2, 110, 100), item(80, 110, 115), item(9, 130, 100)];
  const input = Object.freeze({ width: 320, height: 300, items: Object.freeze(items.map(Object.freeze)),
    obstacles: Object.freeze([Object.freeze({ x: 8, y: 8, w: 35, h: 70 })]) });
  const result = place(input); validate(input, result);
  for (let k = 0; k < 4; k++) assert.deepEqual(place(input), result);
  assert.deepEqual(result.boxes.map(b => b.i), [55, 2, 80, 9]);
});

test('seeded responsive geometry invariants over varied sizes', () => {
  let seed = 123456;
  const random = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
  for (let k = 0; k < 12; k++) {
    const width = 320 + Math.floor(random() * 300), height = 300 + Math.floor(random() * 140);
    const input = { width, height, obstacles: controls(width, height), items: Array.from({ length: 15 }, (_, i) =>
      item(i, 12 + random() * (width - 24), 12 + random() * (height - 40), 40 + random() * 45,
        22 + random() * 12, { r: 5 + random() * 5, role: i % 3 ? 'stop' : 'transfer', active: i === k })) };
    validate(input, place(input));
  }
});

test('50 and 100 visible labels: bounded runtime with full geometry validation', () => {
  for (const n of [50, 100]) {
    const width = 1100, height = 750;
    const input = { width, height, obstacles: controls(width, height), items: Array.from({ length: n }, (_, i) =>
      item(i, 65 + (i % 10) * 101, 90 + Math.floor(i / 10) * (n === 100 ? 61 : 120), 55 + i % 4 * 6,
        25, { r: 8, role: i % 7 ? 'stop' : 'transfer', active: i === 20 })) };
    const start = performance.now(), result = place(input), elapsed = performance.now() - start;
    validate(input, result);
    console.log(`BENCH ${n} visible labels: ${elapsed.toFixed(1)} ms; ${result.boxes.length}/${n} placed`);
    assert.ok(elapsed < 5000, 'Bounded search should finish within five seconds even on shared CI');
  }
});

test('real p1269 Iida line: 91 stations concentrated in a 320x1650 viewport', () => {
  const lines = JSON.parse(fs.readFileSync(new URL('../data/lines.json', import.meta.url), 'utf8'));
  const stations = lines.find(l => l.id === 'p1269').stations;
  assert.equal(stations.length, 91);
  const points = stations.map(s => ({ x: s.lng * Math.PI / 180,
    y: -Math.log(Math.tan(Math.PI / 4 + s.lat * Math.PI / 360)) }));
  const minX = Math.min(...points.map(p => p.x)), maxX = Math.max(...points.map(p => p.x));
  const minY = Math.min(...points.map(p => p.y)), maxY = Math.max(...points.map(p => p.y));
  const width = 320, height = 1650, scale = Math.min((width - 54) / (maxX - minX), (height - 94) / (maxY - minY));
  const input = { width, height, obstacles: controls(width, height), items: points.map((p, i) =>
    item(i, width / 2 + (p.x - (minX + maxX) / 2) * scale,
      height / 2 + (p.y - (minY + maxY) / 2) * scale,
      22 + stations[i].name.length * 17, 29, { r: i === 0 ? 10 : 8, active: i === 0,
        role: i === 0 ? 'origin' : i === 90 ? 'destination' : 'stop' })) };
  const start = performance.now(), result = place(input), elapsed = performance.now() - start;
  validate(input, result, false);
  console.log(`BENCH real p1269 91 labels, 320x1650: ${elapsed.toFixed(1)} ms; ${result.boxes.length}/91 placed; ${result.unplaced.length} caller shelf fallbacks`);
  assert.ok(elapsed < 5000, 'Large narrow layout must not run exhaustive local trials');
});

test('100 tightly clustered labels return valid placements and prompt shelf fallbacks', () => {
  const input = { width: 320, height: 360, obstacles: controls(320, 360),
    items: Array.from({ length: 100 }, (_, i) => item(i, 130 + i % 10 * 6,
      140 + Math.floor(i / 10) * 6, 55, 27, { r: 10 })) };
  const start = performance.now(), result = place(input), elapsed = performance.now() - start;
  validate(input, result, false); assert.ok(result.unplaced.length > 0);
  console.log(`BENCH dense 100 labels: ${elapsed.toFixed(1)} ms; ${result.boxes.length}/100 placed`);
  assert.ok(elapsed < 5000, 'Dense large layout must use bounded search');
});
