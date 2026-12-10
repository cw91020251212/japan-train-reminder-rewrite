/* Local-only nearby helpers. Distances/accuracy are metres; timestamps are ms.
 * locate callbacks receive a plain {lat,lng,accuracy,timestamp} fix, or {code}.
 * Fresh fixes are at most 15s old (future timestamps are rejected). A <=50m
 * fix finishes immediately; otherwise the best <=500m fix wins after 12s.
 * rank returns up to four groups within min(900m,450m+accuracy), merging names only when
 * their rows are within 400m of the group's nearest row. No selection is made.
 */
(function (root, factory) {
  'use strict';
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.JTRNearby = factory();
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';
  const DEADLINE = 12000, MAX_AGE = 15000, GOOD = 50, USABLE = 500;
  const GROUP_RADIUS = 400, LIMIT = 4;
  const valid = p => p && Number.isFinite(p.lat) && Number.isFinite(p.lng) &&
    Math.abs(p.lat) <= 90 && Math.abs(p.lng) <= 180;
  const fresh = (p, time) => Number.isFinite(time) && Number.isFinite(p.timestamp) &&
    p.timestamp <= time && time - p.timestamp <= MAX_AGE;

  function locate(options) {
    const {geo, onResult, onError, onProgress, now = Date.now} = options || {};
    let done = false, watch, timer, best = null, weak = false, unavailable = false;
    const deadlineAt = now() + DEADLINE;
    function clearWatch() {
      if (watch !== undefined) {
        const id = watch;
        watch = undefined;
        // Cleanup must not prevent completion if a provider fails to clear.
        try { geo.clearWatch(id); } catch (_) {}
      }
    }
    function stop() {
      if (done) return;
      done = true;
      clearTimeout(timer);
      clearWatch();
    }
    function finish(fix, code) {
      if (done) return;
      stop();
      if (fix) { if (typeof onResult === 'function') onResult(fix); }
      else if (typeof onError === 'function') onError({code});
    }
    function expire() {
      finish(best && fresh(best, now()) ? best : null,
        weak || best ? 'weak' : unavailable ? 'unavailable' : 'timeout');
    }
    if (!geo || typeof geo.watchPosition !== 'function' || typeof geo.clearWatch !== 'function') {
      finish(null, 'unavailable');
      return stop;
    }
    timer = setTimeout(expire, DEADLINE);
    try {
      watch = geo.watchPosition(position => {
        if (done) return;
        if (now() >= deadlineAt) { expire(); return; }
        const coords = position && position.coords;
        const fix = coords && {lat: coords.latitude, lng: coords.longitude,
          accuracy: coords.accuracy, timestamp: position.timestamp};
        if (!valid(fix) || !Number.isFinite(fix.accuracy) || fix.accuracy < 0 ||
            fix.accuracy > USABLE || !fresh(fix, now())) {
          weak = true;
          return;
        }
        if (fix.accuracy <= GOOD) { finish(fix); return; }
        if (!best || !fresh(best, now()) || fix.accuracy <= best.accuracy) best = fix;
        if (typeof onProgress === 'function') onProgress({...best});
      }, error => {
        if (done) return;
        if (now() >= deadlineAt) { expire(); return; }
        if (error && error.code === 1) finish(null, 'denied');
        else if (!error || error.code !== 3) unavailable = true;
        // A watch timeout/unavailable callback may be transient. The one global
        // timer is never extended; a later usable reading can still succeed.
      }, {enableHighAccuracy: true, maximumAge: 0, timeout: DEADLINE});
      // Some mocks/providers invoke callbacks before returning the watch ID.
      if (done) clearWatch();
    } catch (_) {
      if (!done) finish(null, 'unavailable');
    }
    return stop;
  }

  function distance(a, b) {
    const rad = Math.PI / 180;
    const lat = (b.lat - a.lat) * rad, lng = (b.lng - a.lng) * rad;
    const h = Math.sin(lat / 2) ** 2 + Math.cos(a.lat * rad) *
      Math.cos(b.lat * rad) * Math.sin(lng / 2) ** 2;
    return 6371000 * 2 * Math.asin(Math.sqrt(Math.min(1, Math.max(0, h))));
  }
  function rank(fix, rows) {
    if (!valid(fix) || !Number.isFinite(fix.accuracy) || fix.accuracy < 0 ||
        fix.accuracy > USABLE || !Array.isArray(rows)) return [];
    const radius = Math.min(900, 450 + fix.accuracy);
    const candidates = rows.filter(row => valid(row) && typeof row.name === 'string' && row.name.trim())
      .map(row => ({row, distance: distance(fix, row)}))
      .filter(candidate => candidate.distance <= radius)
      .sort((a, b) => a.distance - b.distance);
    const groups = [];
    for (const candidate of candidates) {
      const row = candidate.row;
      const group = groups.find(g => g.name === row.name && distance(g.rows[0], row) <= GROUP_RADIUS);
      if (group) group.rows.push(row);
      else groups.push({name: row.name, distance: candidate.distance, rows: [row]});
    }
    return groups.slice(0, LIMIT);
  }
  return Object.freeze({locate, rank});
});
