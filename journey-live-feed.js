/* JTR live feed v1: memory-only observer of the original JP reminder watch.
 * No geolocation calls, permission queries, storage, network, or own timers.
 * Public: get(), subscribe(cb) -> unsubscribe (immediately emits current state).
 * ts = ORIGINAL GeolocationPosition.timestamp, epoch milliseconds; source=gps.
 * Only status=fix carries a current position. recent is <=8 reliable fixes,
 * <=12 minutes relative to the latest reliable measurement, for estimation.
 * Neither recent nor lastKnown expires during this active ride's GPS outage;
 * stop, denial, route change and original background/cover stop clear both.
 * rechecking clears recent: consumers MUST NOT extrapolate lastKnown in this
 * state. lastKnown is historical, never a current position or station claim.
 */
(function jtrInstallLiveFeedV1(root) {
  'use strict';
  if (root.__JTRLiveFeedV1) return;
  const subscribers = new Set();
  const MAX_AGE_MS = 15000, HISTORY_AGE_MS = 12 * 60000;
  // 360 km/h accommodates fast trains; uncertainty dilutes displacement tests.
  const MAX_SPEED_MPS = 100, CORROBORATE_MS = 2000;
  let session = null, lastTimestamp = null, lastKnown = null, pending = null;
  let recent = Object.freeze([]);
  let snapshot = Object.freeze({active:false, key:'', status:'idle', fix:null, recent, lastKnown});
  function emit(active, key, status, fix) {
    const next = Object.freeze({active, key, status, fix:fix ? Object.freeze({...fix}) : null, recent, lastKnown});
    if (snapshot.active === active && snapshot.key === key && snapshot.status === status &&
        snapshot.fix === null && next.fix === null && snapshot.recent === recent && snapshot.lastKnown === lastKnown) return;
    snapshot = next;
    for (const callback of Array.from(subscribers)) {
      try { callback(next); } catch (_) { /* Observers must not interrupt alerts. */ }
    }
  }
  function clear() {
    session = null; lastTimestamp = null; lastKnown = null; pending = null; recent = Object.freeze([]);
  }
  function prune() {
    const kept = recent.filter(fix => lastKnown && lastKnown.ts - fix.ts <= HISTORY_AGE_MS);
    if (kept.length !== recent.length) recent = Object.freeze(kept);
  }
  function plausible(a, b) {
    const latitude = (a.lat + b.lat) / 2 * Math.PI / 180;
    const distance = Math.hypot((a.lat - b.lat) * 111320, (a.lng - b.lng) * 111320 * Math.cos(latitude));
    return distance <= MAX_SPEED_MPS * Math.max(0, b.ts - a.ts) / 1000 + a.accuracy + b.accuracy + 40;
  }
  function tick(token, now = Date.now()) {
    if (token !== session || !session) return;
    prune(now);
    if (snapshot.fix && now - snapshot.fix.ts > MAX_AGE_MS)
      emit(true, snapshot.key, 'stale', null);
    else if (snapshot.recent !== recent)
      emit(snapshot.active, snapshot.key, snapshot.status, snapshot.fix);
  }
  const producer = Object.freeze({
    select(key) {
      key = typeof key === 'string' ? key : '';
      if (key === snapshot.key) return;
      clear(); emit(false, key, 'idle', null);
    },
    begin(key) {
      clear(); session = Object.freeze({});
      emit(!!key, typeof key === 'string' ? key : '', key ? 'waiting' : 'idle', null);
      return session;
    },
    stop(token) {
      if (!session || token !== session) return;
      clear(); emit(false, snapshot.key, 'idle', null);
    },
    // The original alert acceptance remains supported. The fifth argument is
    // independently measured foreground; display-only precision also requires
    // explicitly native GPS provenance, not tracker-derived coordinates.
    fix(token, position, accepted, now = Date.now(), foreground = accepted === true) {
      if (!session || token !== session || !snapshot.active) return;
      prune(now);
      const valid = position && Number.isFinite(position.lat) && Math.abs(position.lat) <= 90 &&
        Number.isFinite(position.lng) && Math.abs(position.lng) <= 180 &&
        Number.isFinite(position.accuracy) && position.accuracy >= 0 && position.accuracy <= 300 &&
        Number.isFinite(position.ts) && position.ts > 0 && position.ts <= now + 1000 &&
        (position.source === undefined || position.source === 'gps') &&
        !position.estimated && !position.predicted && !position.synthetic;
      // Cached duplicates/out-of-order callbacks must not replace a newer,
      // still-fresh real position with a weak/estimated one.
      if(valid&&foreground&&snapshot.fix&&now-snapshot.fix.ts<=MAX_AGE_MS&&position.ts<=snapshot.fix.ts)return;
      if (valid && now - position.ts > MAX_AGE_MS) {
        emit(true, snapshot.key, pending ? 'rechecking' : 'stale', null); return;
      }
      const precise = valid && position.accuracy <= 65 && position.source === 'gps';
      if (!valid || foreground !== true || !(accepted || precise) ||
          (lastTimestamp !== null && position.ts <= lastTimestamp)) {
        emit(true, snapshot.key, pending ? 'rechecking' : 'weak', null); return;
      }
      lastTimestamp = position.ts;
      const fix = Object.freeze({lat:position.lat, lng:position.lng, accuracy:position.accuracy, ts:position.ts, source:'gps'});
      if (lastKnown && !plausible(lastKnown, fix)) {
        const corroborated = precise && pending && fix.ts - pending.ts >= CORROBORATE_MS &&
          fix.ts - pending.ts <= MAX_AGE_MS && plausible(pending, fix);
        if (!corroborated) {
          // Keep the first consistent candidate so faster callback cadence does
          // not reset the two-second corroboration window indefinitely.
          if (!pending || fix.ts - pending.ts > MAX_AGE_MS || !plausible(pending, fix)) pending = precise ? fix : null;
          recent = Object.freeze([]);
          emit(true, snapshot.key, 'rechecking', null); return;
        }
      }
      pending = null; lastKnown = fix;
      recent = Object.freeze([...recent, fix].slice(-8));
      prune();
      emit(true, snapshot.key, 'fix', fix);
    },
    error(token, code) {
      if (!session || token !== session || !snapshot.active) return;
      prune(Date.now());
      const denied = code === 1;
      if (denied) clear();
      emit(!denied, snapshot.key, denied ? 'denied' : pending ? 'rechecking' : 'error', null);
    },
    tick
  });
  root.__JTRLiveFeedV1 = producer; // Internal original-watch producer only.
  root.JTRLiveFeed = Object.freeze({
    get() { tick(session); return snapshot; },
    subscribe(callback) {
      if (typeof callback !== 'function') throw new TypeError('Live feed callback must be a function');
      subscribers.add(callback);
      tick(session);
      try { callback(snapshot); } catch (_) {}
      return () => subscribers.delete(callback);
    }
  });
})(typeof window !== 'undefined' ? window : globalThis);
