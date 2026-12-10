/* Exact deferred service selection. No catalog, geometry, GPS or network of its own.
 * Load from the map picker, then JTRRouteAuto.select({originIds,destinationIds,
 * originId?,destinationId?}). IDs must come from the picked LOCAL station group.
 * Send successful singleton endpoints with selection.routeAuto=true to the host.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.JTRRouteAuto = api;
})(typeof window === 'undefined' ? globalThis : window, function () {
  'use strict';
  const distance = (a, b) => Math.hypot((a.lat - b.lat) * 111320,
    (a.lng - b.lng) * 111320 * Math.cos((a.lat + b.lat) * Math.PI / 360));
  function findPlanner() {
    if (typeof window === 'undefined') return null;
    let frame = window;
    for (let depth = 0; depth < 8; depth++) {
      try {
        if (frame.JTRRoutePlannerV1) return frame.JTRRoutePlannerV1;
        if (frame.parent === frame) break;
        frame = frame.parent;
      } catch (_) { break; } // Never cross an origin boundary.
    }
    return null;
  }
  function endpointGroup(ids, pin, planner) {
    if (!Array.isArray(ids) || !ids.length || ids.length > 100 ||
        ids.some(id => typeof id !== 'string')) return null;
    const unique = [...new Set(ids)].sort();
    if (pin !== undefined && (typeof pin !== 'string' || !unique.includes(pin))) return null;
    const rows = unique.map(id => planner.endpoint(id));
    if (rows.some(row => !row || !Number.isFinite(row.lat) || !Number.isFinite(row.lng))) return null;
    // A caller must not turn a nationwide name search into an endpoint group.
    if (rows.some(row => row.name !== rows[0].name || distance(row, rows[0]) > 602)) return null;
    return pin === undefined ? rows : rows.filter(row => row.id === pin);
  }
  function score(route) {
    const gaps = route.legs.flatMap(leg => leg.line.gapSeconds);
    const duration = gaps.length && gaps.every(n => Number.isFinite(n) && n > 0)
      ? gaps.reduce((sum, n) => sum + n, 0) + (route.walkingM || 0) / 1.2 : Infinity;
    return [route.transferCount, duration, route.totalStops, route.walkingM || 0, route.key];
  }
  function compare(a, b) {
    const x = score(a), y = score(b);
    for (let i = 0; i < 4; i++) if (x[i] !== y[i]) return x[i] < y[i] ? -1 : 1;
    return String(x[4]).localeCompare(String(y[4]));
  }
  function select(request, planner = findPlanner()) {
    if (!planner) return {status: 'not-ready', reason: 'original-planner-unavailable'};
    if (!request || typeof request !== 'object') return {status: 'invalid', reason: 'missing-request'};
    const origins = endpointGroup(request.originIds, request.originId, planner);
    const destinations = endpointGroup(request.destinationIds, request.destinationId, planner);
    if (!origins || !destinations) return {status: 'invalid', reason: 'invalid-local-ids-or-pin'};
    let routes = [];
    let calendarRejected = false;
    const nowMs = request.nowMs === undefined ? Date.now() : request.nowMs;
    if (!Number.isFinite(nowMs)) return {status: 'invalid', reason: 'invalid-date'};
    const pinnedIds = [request.originId, request.destinationId].filter(id => id !== undefined);
    const eligible = route => {
      const result = planner.eligibility?.(route, pinnedIds, nowMs);
      if (result?.eligible === false) { calendarRejected = true; return false; }
      return true;
    };
    // Search every permitted pair for proven direct service before considering transfers.
    for (const origin of origins) for (const destination of destinations)
      routes.push(...planner.direct(origin.id, destination.id));
    routes = routes.filter(eligible);
    if (!routes.length) for (const origin of origins) for (const destination of destinations)
      routes.push(...planner.plan(origin.id, destination.id));
    const originIds = new Set(origins.map(row => row.id));
    const destinationIds = new Set(destinations.map(row => row.id));
    routes = routes.filter(route => route && route.totalStops > 0 && route.legs?.length &&
      route.transferCount >= 0 && route.transferCount <= 3 &&
      originIds.has(route.origin.id) && destinationIds.has(route.destination.id));
    routes = routes.filter(eligible);
    if (!routes.length) return {status: 'unreachable', reason: calendarRejected
      ? 'calendar-unverified-or-incompatible' : 'no-valid-original-route',
      ...(calendarRejected ? {serviceNote: '未能確認適用班次；請明確揀平日／土休日服務並核對營運日。'} : {})};
    routes.sort(compare);
    const route = routes[0], duration = score(route)[1];
    const origin = planner.endpoint(route.origin.id), destination = planner.endpoint(route.destination.id);
    const eligibility = planner.eligibility?.(route, pinnedIds, nowMs);
    return {status: 'ok', origin: {...origin, ids: [origin.id]}, destination: {...destination, ids: [destination.id]},
      routeAuto: true, transferCount: route.transferCount, totalStops: route.totalStops,
      durationSeconds: Number.isFinite(duration) ? Math.round(duration) : null,
      durationSource: 'original-gap-estimate-with-walking', routeKey: route.key,
      calendar: eligibility?.calendar || 'not-service-restricted', serviceNote: eligibility?.serviceNote || null};
  }
  return Object.freeze({select, compare});
});
