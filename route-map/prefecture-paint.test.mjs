import test from 'node:test';
import assert from 'node:assert/strict';
import {indexPrefectureRings} from './prefecture-outline.mjs';
import {projectPrefecture, boundaryDots, paintPrefecture} from './prefecture-paint.mjs';

const square = (x, y, size) => [[x,y],[x+size,y],[x+size,y+size],[x,y+size],[x,y]];
const project = ([y,x]) => ({x,y});

test('retains complete polygon topology even when the viewport contains no boundary', () => {
  const rings = indexPrefectureRings([[square(0,0,40),square(10,10,5)],[square(60,0,5)]], 2);
  const projected = projectPrefecture(rings, project);
  assert.equal(projected.length, 2);
  assert.equal(projected[0].length, 2);
  assert.deepEqual(projected[0][0].points.at(-1), projected[0][0].points[0]);
  const fills = [], arcs = [];
  const ctx = {fillStyle: '', beginPath() {}, moveTo() {}, arc(...args) {arcs.push(args);}, fill(...args) {fills.push(args);}};
  class Path {constructor() {this.moves=[];this.closes=0;} moveTo(x,y) {this.moves.push([x,y]);} lineTo() {} closePath() {this.closes++;}}
  paintPrefecture(ctx, projected, [{x:1,y:2}], '#e8e1f2', () => new Path());
  assert.equal(fills[0][0].closes, 2);
  assert.equal(fills[1][0].closes, 1);
  assert.equal(fills[0][1], 'evenodd');
  assert.equal(fills[1][1], 'evenodd');
  assert.equal(arcs[0][2], 1.8);
  assert.equal(ctx.fillStyle, '#6b3492');
  fills.length = 0;
  paintPrefecture(ctx, projected, [], '#e8e1f2', () => new Path(), [20,20,21,21]);
  assert.equal(fills.length, 2); // Containing mainland plus the empty dot path.
  assert.equal(fills[0][0].closes, 2);
});

test('dots are independent of chunk endpoints and keep phase across clipped viewports', () => {
  const polygons = [[square(0,0,80)]];
  const a = projectPrefecture(indexPrefectureRings(polygons, 2), project);
  const b = projectPrefecture(indexPrefectureRings(polygons, 96), project);
  assert.deepEqual(boundaryDots(a, [-10,-10,110,110]), boundaryDots(b, [-10,-10,110,110]));
  const whole = boundaryDots(a, [-10,-10,110,110]);
  const middle = boundaryDots(a, [30,-10,65,10]);
  assert.deepEqual(middle, whole.filter(p => p.x >= 30 && p.x <= 65 && p.y <= 10));
});

test('sharp turns, tiny loops and dense islands never merge circles', () => {
  const polygons = [[[ [0,0],[50,0],[0,.2],[50,.4],[0,.6],[0,0] ]],
    [square(3,1,1)],[square(4,1,1)],[square(5,1,1)],[square(7,0,2)]];
  const dots = boundaryDots(projectPrefecture(indexPrefectureRings(polygons), project), [-10,-10,100,100]);
  assert.ok(dots.length > 4);
  for (let i = 0; i < dots.length; i++) for (let j = i + 1; j < dots.length; j++) {
    assert.ok(Math.hypot(dots[i].x - dots[j].x, dots[i].y - dots[j].y) >= 6 - 1e-9);
  }
});

test('long offscreen edges sample only their viewport interval without chords', () => {
  const geometry = projectPrefecture(indexPrefectureRings([[square(0,0,80)]]), ([y,x]) => ({x:x*1e6,y:y*1e6}));
  const dots = boundaryDots(geometry, [1000,-10,1100,10]);
  assert.ok(dots.length >= 12 && dots.length <= 15);
  assert.ok(dots.every(p => p.y === 0 && p.x >= 1000 && p.x <= 1100));
});
