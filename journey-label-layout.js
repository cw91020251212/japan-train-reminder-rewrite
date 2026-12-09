/* CSS-pixel journey label placement; no DOM, canvas, randomness or timers.
 * x/y in the result are label top-left coordinates, ax/ay are the nearest
 * point on that label's edge to its station centre. Input objects are untouched.
 * Supply every visible station as an item, with measured (not estimated) w/h.
 * r must include the station ring's outer stroke. Offscreen rings still block
 * labels where they intersect the viewport. Unplaced items need caller fallback.
 */
(function (root) {
  'use strict';
  const GAP = 3, RING_GAP = 2, EDGE = 1, EPS = 1e-7;
  const finite = Number.isFinite;
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const overlap = (a, b, gap = 0) =>
    a.x < b.x + b.w + gap - EPS && a.x + a.w > b.x - gap + EPS &&
    a.y < b.y + b.h + gap - EPS && a.y + a.h > b.y - gap + EPS;
  function anchor(b, p) {
    return { ax: clamp(p.x, b.x, b.x + b.w), ay: clamp(p.y, b.y, b.y + b.h) };
  }
  const orient = (p, q, r) => (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x);
  function cross(a, b, c, d) {
    if (Math.max(a.x, b.x) <= Math.min(c.x, d.x) || Math.min(a.x, b.x) >= Math.max(c.x, d.x) ||
      Math.max(a.y, b.y) < Math.min(c.y, d.y) || Math.min(a.y, b.y) > Math.max(c.y, d.y)) return false;
    const u = orient(a, b, c), v = orient(a, b, d), s = orient(c, d, a), t = orient(c, d, b);
    // Shared/coincident station endpoints are not avoidable leader crossings.
    return u * v < -EPS && s * t < -EPS;
  }
  function through(a, b, rect) {
    // Open rectangle / line intersection (boundary touching is harmless).
    if (Math.max(a.x, b.x) <= rect.x + EPS || Math.min(a.x, b.x) >= rect.x + rect.w - EPS ||
      Math.max(a.y, b.y) <= rect.y + EPS || Math.min(a.y, b.y) >= rect.y + rect.h - EPS) return false;
    let lo = 0, hi = 1;
    const dx = b.x - a.x, dy = b.y - a.y;
    if (Math.abs(dx) >= EPS) {
      const u = (rect.x + EPS - a.x) / dx, v = (rect.x + rect.w - EPS - a.x) / dx;
      lo = Math.max(lo, Math.min(u, v)); hi = Math.min(hi, Math.max(u, v));
    }
    if (Math.abs(dy) >= EPS) {
      const u = (rect.y + EPS - a.y) / dy, v = (rect.y + rect.h - EPS - a.y) / dy;
      lo = Math.max(lo, Math.min(u, v)); hi = Math.min(hi, Math.max(u, v));
    }
    return lo < hi && hi > EPS && lo < 1 - EPS;
  }
  const roleRank = p => p.active ? 0 : p.role === 'origin' || p.role === 'destination' ? 1 : p.role === 'transfer' ? 2 : 3;

  function place(input) {
    const width = input && input.width, height = input && input.height;
    const source = input && Array.isArray(input.items) ? input.items : [];
    if (!finite(width) || !finite(height) || width <= 0 || height <= 0)
      return { boxes: [], unplaced: source.map(p => p.i) };
    const items = source.map((p, index) => ({ ...p, index }));
    const rings = items.filter(p => finite(p.x) && finite(p.y)).map(p => ({
      x: p.x, y: p.y, r: (finite(p.r) && p.r >= 0 ? p.r : 0) + RING_GAP
    }));
    const controls = (Array.isArray(input.obstacles) ? input.obstacles : []).filter(b =>
      b && [b.x, b.y, b.w, b.h].every(finite) && b.w > 0 && b.h > 0);
    const usable = items.filter(p => [p.x, p.y, p.w, p.h].every(finite) &&
      p.w > 0 && p.h > 0 && p.w <= width - EDGE * 2 && p.h <= height - EDGE * 2);

    // Large routes use a fixed-column sweep, one order, no fine-grid retry or
    // compaction. The caller can use its measured callout shelf for omissions.
    const large = usable.length > 28;
    const ordered = items.filter(p => finite(p.x) && finite(p.y)).slice().sort((a, b) =>
      (typeof a.i === 'number' && typeof b.i === 'number' ? a.i - b.i : a.index - b.index));
    const route = ordered.slice(1).map((p, k) => [ordered[k], p]);

    function clear(b, placed) {
      if (b.x < EDGE - EPS || b.y < EDGE - EPS || b.x + b.w > width - EDGE + EPS ||
          b.y + b.h > height - EDGE + EPS) return false;
      if (controls.some(c => overlap(b, c, RING_GAP)) || placed.some(c => overlap(b, c, GAP))) return false;
      return !rings.some(r => {
        const dx = r.x - clamp(r.x, b.x, b.x + b.w), dy = r.y - clamp(r.y, b.y, b.y + b.h);
        return dx * dx + dy * dy < r.r * r.r - EPS;
      });
    }
    function find(p, placed, fine) {
      const xmax = width - EDGE - p.w, ymax = height - EDGE - p.h;
      let best = null, bestScore = Infinity;
      let scored = 0;
      function consider(x, y, trusted = false) {
        const b = { i: p.i, x, y, w: p.w, h: p.h, index: p.index, px: p.x, py: p.y };
        Object.assign(b, anchor(b, p));
        const end = { x: b.ax, y: b.ay };
        const distance = Math.hypot(p.x - b.ax, p.y - b.ay);
        if (distance > bestScore + EPS || (!trusted && !clear(b, placed))) return;
        let cost = distance;
        // Geometry remains exact after the scoring budget; only soft leader
        // preferences become conservative. Never reject an otherwise valid box.
        if (large && scored++ >= 32) cost += 200;
        else {
        for (const other of placed) {
          const start = { x: other.px, y: other.py }, finish = { x: other.ax, y: other.ay };
          if (cross(p, end, start, finish)) cost += 36;
          if (through(p, end, other)) cost += 48;
          if (through(start, finish, b)) cost += 48;
        }
        for (const c of controls) if (through(p, end, c)) cost += 48;
        for (const [a, c] of route) {
          if (through(a, c, b)) cost += 14;
          if (a.index !== p.index && c.index !== p.index && cross(p, end, a, c)) cost += 8;
        }
        }
        // Slight directional preference only resolves essentially equal lengths.
        cost += Math.abs(b.y + p.h / 2 - p.y) * 0.0001;
        if (cost < bestScore - EPS || (Math.abs(cost - bestScore) <= EPS &&
          (!best || y < best.y - EPS || (Math.abs(y - best.y) <= EPS && x < best.x)))) {
          best = b; bestScore = cost;
        }
      }
      const ownR = (finite(p.r) && p.r >= 0 ? p.r : 0) + RING_GAP;
      // Near-ring radial candidates include corners and diagonals, not merely
      // four tooltip ordinals. They provide a cheap bound for the sweep below.
      for (let k = 0; k < 16; k++) {
        const angle = k * Math.PI / 8, dx = Math.cos(angle), dy = Math.sin(angle);
        const ax = p.x + dx * (ownR + 0.01), ay = p.y + dy * (ownR + 0.01);
        const x = ax - (dx > EPS ? 0 : dx < -EPS ? p.w : p.w / 2);
        const y = ay - (dy > EPS ? 0 : dy < -EPS ? p.h : p.h / 2);
        consider(clamp(x, EDGE, xmax), clamp(y, EDGE, ymax));
      }
      // The own circle gives a hard minimum leader length. A clear radial
      // candidate at that bound needs no global sweep (important at 100 stops).
      if (bestScore <= ownR + 0.02) return best;
      const xs = new Set();
      function addX(x) { if (finite(x)) xs.add(clamp(x, EDGE, xmax)); }
      addX(EDGE); addX(xmax); addX(p.x); addX(p.x - p.w); addX(p.x - p.w / 2);
      if (large) {
        // Two boundary callout rails plus seven interior columns. Unlike a
        // dense 2-D grid, this scales linearly in viewport height.
        for (let k = 1; k < 8; k++) addX(EDGE + (xmax - EDGE) * k / 8);
      } else {
      for (const [list, gap] of [[controls, RING_GAP], [placed, GAP]]) for (const c of list) {
        addX(c.x - p.w - gap); addX(c.x + c.w + gap);
        addX(c.x); addX(c.x + c.w - p.w);
      }
      for (const r of rings) {
        addX(r.x - r.r - p.w); addX(r.x + r.r); addX(r.x - p.w); addX(r.x);
        // Circle tangencies at diagonal corners can fit where its bounding
        // square would incorrectly mark usable space as obstructed.
        addX(r.x - r.r / Math.SQRT2 - p.w); addX(r.x + r.r / Math.SQRT2);
      }
      const step = fine ? 1 : Math.max(8, Math.min(24, p.w / 3));
      for (let x = EDGE; x < xmax; x += step) addX(x);
      }
      const columns = [...xs].sort((a, b) => Math.abs(a + p.w / 2 - p.x) - Math.abs(b + p.w / 2 - p.x) || a - b);
      for (const x of columns) {
        // A distance lower bound avoids processing far columns when a short,
        // unobstructed leader is already available.
        const dx = Math.max(x - p.x, p.x - x - p.w, 0);
        if (dx > bestScore + EPS) continue;
        const blocked = [];
        for (const c of controls) if (x < c.x + c.w + RING_GAP - EPS && x + p.w > c.x - RING_GAP + EPS)
          blocked.push([c.y - p.h - RING_GAP, c.y + c.h + RING_GAP]);
        for (const c of placed) if (x < c.x + c.w + GAP - EPS && x + p.w > c.x - GAP + EPS)
          blocked.push([c.y - p.h - GAP, c.y + c.h + GAP]);
        for (const r of rings) {
          const d = Math.max(x - r.x, r.x - x - p.w, 0);
          if (d < r.r - EPS) {
            const reach = Math.sqrt(Math.max(0, r.r * r.r - d * d));
            blocked.push([r.y - reach - p.h, r.y + reach]);
          }
        }
        blocked.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
        let low = EDGE;
        function gap(hi) {
          hi = Math.min(hi, ymax);
          if (hi < low - EPS) return;
          consider(x, clamp(p.y - p.h / 2, low, hi), true);
          // Alternative interval ends can route a leader around an older label.
          if (bestScore > ownR + 8) { consider(x, low, true); consider(x, hi, true); }
        }
        for (const interval of blocked) {
          if (interval[1] < low - EPS) continue;
          if (interval[0] > ymax + EPS) break;
          gap(interval[0]);
          low = Math.max(low, interval[1]);
          if (low > ymax + EPS) break;
        }
        if (low <= ymax + EPS) gap(ymax);
      }
      return best;
    }
    function run(order) {
      const placed = [];
      for (const p of order) {
        const b = find(p, placed, false) || (!large && find(p, placed, true));
        if (b) placed.push(b);
      }
      // Retry misses after moving earlier labels. Compaction also reduces the
      // long leaders a dense cluster can create without dropping any label.
      const rounds = large ? 0 : placed.length < usable.length ? 2 : 1;
      for (let round = 0; round < rounds; round++) {
        for (const old of placed.slice().reverse()) {
          if (Math.hypot(old.px - old.ax, old.py - old.ay) <= 12.02) continue;
          const rest = placed.filter(b => b !== old), p = items[old.index];
          const next = find(p, rest, false);
          if (next) placed[placed.indexOf(old)] = next;
        }
        for (const p of order) if (!placed.some(b => b.index === p.index)) {
          const b = find(p, placed, false) || find(p, placed, true);
          if (b) placed.push(b);
        }
      }
      let cost = 0, longest = 0;
      for (let k = 0; k < placed.length; k++) {
        const b = placed[k], d = Math.hypot(b.px - b.ax, b.py - b.ay);
        longest = Math.max(longest, d); cost += d * (roleRank(items[b.index]) < 2 ? 1.3 : 1);
        for (let j = 0; j < k; j++) {
          const a = placed[j];
          if (cross({ x: b.px, y: b.py }, { x: b.ax, y: b.ay },
            { x: a.px, y: a.py }, { x: a.ax, y: a.ay })) cost += 72;
        }
      }
      return { placed, cost, longest };
    }
    const priority = (a, b) => roleRank(a) - roleRank(b);
    const orders = [
      usable.slice().sort((a, b) => priority(a, b) || b.w * b.h - a.w * a.h || a.index - b.index),
      usable.slice().sort((a, b) => a.x - b.x || a.y - b.y || a.index - b.index),
      usable.slice().sort((a, b) => b.x - a.x || a.y - b.y || a.index - b.index),
      usable.slice().sort((a, b) => priority(a, b) || a.y - b.y || a.x - b.x || a.index - b.index)
    ];
    let best = run(orders[0]);
    if (!large && (best.placed.length < usable.length || best.longest > 45)) {
      const trials = best.placed.length < usable.length ? orders.slice(1) : orders.slice(1, 2);
      for (const order of trials) {
        const trial = run(order);
        if (trial.placed.length > best.placed.length ||
            (trial.placed.length === best.placed.length && trial.cost < best.cost - EPS)) best = trial;
      }
    }
    best.placed.sort((a, b) => a.index - b.index);
    const placedIndices = new Set(best.placed.map(b => b.index));
    return {
      boxes: best.placed.map(({ i, x, y, w, h, ax, ay }) => ({ i, x, y, w, h, ax, ay })),
      unplaced: items.filter(p => !placedIndices.has(p.index)).map(p => p.i)
    };
  }
  root.JTRLabelLayout = Object.freeze({ place });
})(typeof window !== 'undefined' ? window : globalThis);
