/* Local-only location: no persistence, requests to servers, or IP-location fallback.
 * Entry: await hasLocationPermission(); start ONLY if true, otherwise keep the
 * national map and offer an explicit location button. A button may call start
 * directly (and may trigger the browser's permission prompt).
 * onFix receives {lat,lng,accuracy,timestamp}; ALWAYS run matchPrefLocation before
 * moving the map. This is an approximate nearby area, never a confirmed station
 * or administrative-boundary determination. Cancel on picker deactivation.
 * Thresholds mirror ../nearby-core.js: 12s deadline, 15s freshness, <=500m usable.
 */
const DEADLINE = 12000, MAX_AGE = 15000, USABLE = 500, GOOD = 50;
const validPoint = p => p && Number.isFinite(p.lat) && Number.isFinite(p.lng) &&
  Math.abs(p.lat) <= 90 && Math.abs(p.lng) <= 180;
const fresh = (p, now) => Number.isFinite(p.timestamp) && p.timestamp <= now && now - p.timestamp <= MAX_AGE;

function readFix(position) {
  if (!position?.coords) return position;
  return {lat: position.coords.latitude, lng: position.coords.longitude,
    accuracy: position.coords.accuracy, timestamp: position.timestamp};
}
function fixProblem(fix, now) {
  if (!validPoint(fix)) return 'invalid';
  if (!Number.isFinite(fix.accuracy) || fix.accuracy < 0 || fix.accuracy > USABLE) return 'weak';
  if (!Number.isFinite(now) || !fresh(fix, now)) return 'stale';
  return null;
}
function policyAllows(doc) {
  const policy = doc?.permissionsPolicy || doc?.featurePolicy;
  try { return !policy?.allowsFeature || policy.allowsFeature('geolocation'); }
  catch (_) { return false; }
}

// Permissions API inspection never calls geolocation and never prompts. Unknown
// permission (including unsupported Permissions API) is deliberately false.
export async function hasLocationPermission(nav = globalThis.navigator, doc = globalThis.document) {
  if (!nav?.geolocation || !nav?.permissions?.query || !policyAllows(doc)) return false;
  try { return (await nav.permissions.query({name: 'geolocation'})).state === 'granted'; }
  catch (_) { return false; }
}

export function startPrefLocation({onFix, onStatus, geo = globalThis.navigator?.geolocation,
  doc = globalThis.document, page = globalThis.window, now = Date.now,
  isActive = () => true, refine = true} = {}) {
  let stopped = false, watch, timer, best = null, lastProblem = 'timeout';
  const deadlineAt = now() + DEADLINE;
  function clearWatch() {
    if (watch === undefined) return;
    const id = watch;
    watch = undefined;
    try { geo.clearWatch(id); } catch (_) { /* Cleanup must still complete. */ }
  }
  function cancel() {
    stopped = true;
    clearTimeout(timer);
    clearWatch();
    doc?.removeEventListener?.('visibilitychange', visibility);
    page?.removeEventListener?.('pagehide', cancel);
    best = null;
  }
  function active() {
    if (stopped) return false;
    if (doc?.hidden || !isActive()) { cancel(); return false; }
    return true;
  }
  function status(code, extra = {}) {
    if (active()) onStatus?.({code, ...extra});
  }
  function finish(code) {
    status(code);
    cancel();
  }
  function visibility() { if (doc?.hidden) cancel(); }
  function expire() {
    if (!active()) return;
    finish(best && fresh(best, now()) ? 'complete' : best ? 'stale' : lastProblem);
  }
  if (!active()) return cancel;
  if (!policyAllows(doc)) { finish('denied'); return cancel; }
  if (!geo?.watchPosition || !geo?.clearWatch) { finish('unavailable'); return cancel; }
  doc?.addEventListener?.('visibilitychange', visibility);
  page?.addEventListener?.('pagehide', cancel);
  status('seeking');
  if (!active()) return cancel;
  timer = setTimeout(expire, DEADLINE);
  try {
    watch = geo.watchPosition(position => {
      if (!active()) return;
      if (now() >= deadlineAt) { expire(); return; }
      const fix = readFix(position), problem = fixProblem(fix, now());
      if (problem) { lastProblem = problem; return; }
      if (best && fresh(best, now()) && fix.accuracy >= best.accuracy) return;
      const refined = !!best;
      best = {...fix};
      // First suitable OS fix is immediate. Only improving fixes may refine it.
      onFix?.({...best}, {refined});
      if (!active()) return;
      if (!refine || fix.accuracy <= GOOD) finish('complete');
      else status('refining', {accuracy: fix.accuracy});
    }, error => {
      if (!active()) return;
      if (now() >= deadlineAt) { expire(); return; }
      if (error?.code === 1) finish('denied');
      else lastProblem = error?.code === 3 ? 'timeout' : 'unavailable';
    }, {enableHighAccuracy: true, maximumAge: 0, timeout: DEADLINE});
    // Defensive: synchronous providers may finish before returning their ID.
    if (stopped) clearWatch();
  } catch (_) { if (active()) finish('unavailable'); }
  return cancel;
}

function distance(a, b) {
  const rad = Math.PI / 180;
  const h = Math.sin((b.lat - a.lat) * rad / 2) ** 2 +
    Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin((b.lng - a.lng) * rad / 2) ** 2;
  return 6371000 * 2 * Math.asin(Math.sqrt(Math.min(1, Math.max(0, h))));
}
function prefCodes(value) {
  const values = Array.isArray(value) ? value : [value];
  if (!values.length) return [];
  const codes = values.map(v => {
    if (!(typeof v === 'number' || typeof v === 'string') || !/^\d{1,2}$/.test(String(v))) return null;
    const n = Number(v);
    return Number.isInteger(n) && n >= 1 && n <= 47 ? String(n).padStart(2, '0') : null;
  });
  return codes.includes(null) ? [] : [...new Set(codes)];
}

// Runtime file: code -> MultiPolygon coordinates, polygons -> exterior plus holes.
// Also accepts simple sets of outer rings used by lightweight/test clients.
function polygonMatch(fix, polygons) {
  const inside = new Set(), near = new Set();
  if (!polygons || !Object.keys(polygons).length) return {code:'invalid-boundaries'};
  const xs=111195*Math.cos(fix.lat*Math.PI/180), ys=111195, limit2=(fix.accuracy+500)**2;
  for (const [key, shapes] of Object.entries(polygons)) {
    if (prefCodes(key).length!==1 || !Array.isArray(shapes) || !shapes.length) return {code:'invalid-boundaries'};
    const code=prefCodes(key)[0];
    for(const shape of shapes) {
      const rings=typeof shape?.[0]?.[0]==='number' ? [shape] : shape;
      if (!Array.isArray(rings) || !rings.length) return {code:'invalid-boundaries'};
      let inPart=false;
      for(let k=0;k<rings.length;k++) {
        const ring=rings[k]; if(!Array.isArray(ring)||ring.length<3) return {code:'invalid-boundaries'};
        let inRing=false;
        for(let i=0,j=ring.length-1;i<ring.length;j=i++) {
          const a=ring[i],b=ring[j];
          if(!Array.isArray(a)||!Array.isArray(b)||!validPoint({lng:a[0],lat:a[1]}))return {code:'invalid-boundaries'};
          if ((a[1]>fix.lat)!==(b[1]>fix.lat) && fix.lng<(b[0]-a[0])*(fix.lat-a[1])/(b[1]-a[1])+a[0]) inRing=!inRing;
          if(near.has(code))continue;
          const ax=(a[0]-fix.lng)*xs, ay=(a[1]-fix.lat)*ys, dx=(b[0]-a[0])*xs, dy=(b[1]-a[1])*ys;
          const length=dx*dx+dy*dy, t=length?Math.max(0, Math.min(1,-(ax*dx+ay*dy)/length)):0;
          if((ax+t*dx)**2+(ay+t*dy)**2<=limit2)near.add(code);
        }
        if(k===0)inPart=inRing;else if(inRing)inPart=false;
      }
      if(inPart)inside.add(code);
    }
  }
  const candidates=[...new Set([...inside,...near])].sort();
  if(near.size || inside.size>1) return {code:'border',prefCodes:candidates};
  return inside.size?{prefCode:[...inside][0]}:{code:'outside-japan'};
}

/* points must contain authoritative Japanese station coordinates and prefCode,
 * or getPrefCode(point) must return the true code(s), e.g. from station IDs.
 * Supply the complete nearby dataset, not a single already-chosen prefecture.
 * Codes are JIS 01..47; merged points may return an array of codes.
 * No box-based fallback. Unknown metadata and competing nearby prefectures
 * refuse a single-prefecture jump. Even success is approximate, not proof that
 * the user lies inside that prefecture. The UI must label it as a nearby area.
 * Optional polygons: { '01': MultiPolygon coordinates } of [lon,lat] pairs from
 * authoritative Japanese boundaries. Supply ALL prefectures/islands, not boxes.
 * Polygon matches may have hasLocalStations:false; never invent a station.
 */
export function matchPrefLocation(position, points, {now = Date.now(),
  getPrefCode = point => point.prefCode, maxDistance = 3000, polygons} = {}) {
  const fix = readFix(position), problem = fixProblem(fix, now);
  const refuse = (code, extra = {}) => ({ok: false, code, approximate: true, ...extra});
  if (problem) return refuse(problem);
  const boundary = polygons === undefined ? null : polygonMatch(fix, polygons);
  if (boundary?.code) return refuse(boundary.code, boundary.prefCodes ? {prefCodes: boundary.prefCodes} : {});
  if (!Number.isFinite(maxDistance) || maxDistance <= 0) return refuse('no-local-stations');
  // Hard cap prevents a caller turning nearest-in-Japan into a remote jump.
  const radius = Math.min(maxDistance, 5000);
  const local = (Array.isArray(points) ? points : []).filter(validPoint)
    .map(point => ({point, distance: distance(fix, point)})).sort((a, b) => a.distance - b.distance);
  if (boundary) {
    const hasLocalStations = local.some(item => {
      if (item.distance + fix.accuracy > radius) return false;
      try { return prefCodes(getPrefCode(item.point)).includes(boundary.prefCode); } catch (_) { return false; }
    });
    return {ok: true, code: 'nearby-area', prefCode: boundary.prefCode,
      approximate: true, accuracy: fix.accuracy, hasLocalStations};
  }
  if (!local.length || local[0].distance + fix.accuracy > radius) return refuse('no-local-stations');
  const nearest = local[0];
  // Station distribution is not a boundary polygon: preserve a generous band.
  const contenders = local.filter(item => item.distance <= nearest.distance + Math.max(1000, fix.accuracy * 2));
  const codes = new Set();
  for (const item of contenders) {
    let known;
    try { known = prefCodes(getPrefCode(item.point)); }
    catch (_) { return refuse('unknown-prefecture'); }
    if (!known.length) return refuse('unknown-prefecture');
    for (const code of known) codes.add(code);
  }
  const prefCodesFound = [...codes].sort();
  if (codes.size !== 1) return refuse('border', {prefCodes: prefCodesFound});
  return {ok: true, code: 'nearby-area', prefCode: prefCodesFound[0], approximate: true,
    distance: nearest.distance, accuracy: fix.accuracy, hasLocalStations: true};
}
