// World-pixel geometry is cached per zoom. Never clip polygon rings: the canvas
// clips their paint, preserving islands, holes and interior-only viewports.
const intersects = (a, b) => a[0] <= b[2] && a[2] >= b[0] && a[1] <= b[3] && a[3] >= b[1];
export function projectPrefecture(rings, project) {
  const polygons = [];
  let polygon;
  for (const ring of rings) {
    if (ring.exterior) polygons.push(polygon = []);
    const points = ring.latlngs.map(project);
    const lengths = [0];
    const bbox = [Infinity, Infinity, -Infinity, -Infinity];
    for (const {x, y} of points) {
      bbox[0] = Math.min(bbox[0], x); bbox[1] = Math.min(bbox[1], y);
      bbox[2] = Math.max(bbox[2], x); bbox[3] = Math.max(bbox[3], y);
    }
    for (let i = 1; i < points.length; i++) {
      lengths.push(lengths[i - 1] + Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y));
    }
    polygon.push({points, lengths, bbox});
  }
  return polygons;
}

// Liang–Barsky clips only individual original segments for dot sampling, never
// reconnecting disjoint visible pieces or generating polygon-clipping chords.
function segmentInterval(a, b, bounds) {
  let lo = 0, hi = 1;
  const dx = b.x - a.x, dy = b.y - a.y;
  const p = [-dx, dx, -dy, dy];
  const q = [a.x - bounds[0], bounds[2] - a.x, a.y - bounds[1], bounds[3] - a.y];
  for (let i = 0; i < 4; i++) {
    if (!p[i]) { if (q[i] < 0) return null; continue; }
    const t = q[i] / p[i];
    if (p[i] < 0) lo = Math.max(lo, t); else hi = Math.min(hi, t);
    if (lo > hi) return null;
  }
  return [lo, hi];
}

export function boundaryDots(polygons, bounds, spacing = 7.5, minimumDistance = 6) {
  const dots = [], grid = new Map();
  const cell = minimumDistance, minimumSquared = cell * cell;
  function add(x, y) {
    const gx = Math.floor(x / cell), gy = Math.floor(y / cell);
    for (let ix = gx - 1; ix <= gx + 1; ix++) for (let iy = gy - 1; iy <= gy + 1; iy++) {
      for (const dot of grid.get(`${ix},${iy}`) || []) {
        if ((dot.x - x) ** 2 + (dot.y - y) ** 2 < minimumSquared) return;
      }
    }
    const dot = {x, y}, key = `${gx},${gy}`;
    if (!grid.has(key)) grid.set(key, []);
    grid.get(key).push(dot); dots.push(dot);
  }
  for (const polygon of polygons) for (const {points, lengths, bbox} of polygon) {
    if (!intersects(bbox, bounds)) continue;
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1], b = points[i], start = lengths[i - 1], length = lengths[i] - start;
      if (!length) continue;
      const interval = segmentInterval(a, b, bounds); if (!interval) continue;
      // A single phase across the complete closed ring, independent of chunks,
      // viewport clipping or pan. The half-open interval avoids duplicate joins.
      const first = Math.ceil((start + interval[0] * length) / spacing);
      const last = Math.floor((start + interval[1] * length) / spacing);
      for (let step = first; step <= last; step++) {
        const distance = step * spacing;
        if (distance >= lengths[i] || distance >= lengths.at(-1)) continue;
        const t = (distance - start) / length;
        add(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t);
      }
    }
  }
  return dots;
}

export function paintPrefecture(ctx, polygons, dots, fillColor, makePath, bounds) {
  ctx.globalAlpha = 1;
  ctx.fillStyle = fillColor;
  for (const polygon of polygons) {
    // A containing exterior still intersects even if every edge is offscreen.
    if (bounds && !intersects(polygon[0].bbox, bounds)) continue;
    // Each Polygon gets its own even-odd path: holes subtract only from their
    // exterior, and overlapping MultiPolygon components cannot erase each other.
    if (!polygon.path) {
      const path = makePath();
      for (const {points} of polygon) {
        path.moveTo(points[0].x, points[0].y);
        for (let i = 1; i < points.length; i++) path.lineTo(points[i].x, points[i].y);
        path.closePath();
      }
      polygon.path = path;
    }
    ctx.fill(polygon.path, 'evenodd');
  }
  ctx.fillStyle = '#6b3492';
  ctx.beginPath();
  for (const {x, y} of dots) {
    ctx.moveTo(x + 1.8, y);
    ctx.arc(x, y, 1.8, 0, Math.PI * 2);
  }
  ctx.fill();
}
