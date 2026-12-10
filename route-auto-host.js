/* Embedded in the active React bundle's original routing closure.
 * This file documents the small adapter; it is NOT a standalone browser script.
 * N, C, eI, e3, jtrTicketDirectOptionsV2 and jtrPlanRoutesV1 are original symbols.
 */
function jtrRouteDurationV1(route) {
  const gaps = route.legs.flatMap(leg => leg.line.gapSeconds);
  return gaps.length && gaps.every(n => Number.isFinite(n) && n > 0)
    ? gaps.reduce((sum, n) => sum + n, 0) + (route.walkingM || 0) / 1.2 : Infinity;
}
const jtrRouteAutoCacheV1 = new Map();
function jtrRouteAutoCachedV1(key, compute) {
  if (jtrRouteAutoCacheV1.has(key)) return jtrRouteAutoCacheV1.get(key);
  const value = compute();
  if (jtrRouteAutoCacheV1.size >= 128) jtrRouteAutoCacheV1.delete(jtrRouteAutoCacheV1.keys().next().value);
  jtrRouteAutoCacheV1.set(key, value);
  return value;
}
window.JTRRoutePlannerV1 = Object.freeze({
  row(id) { return eI.get(id) || null; },
  endpoint(id) {
    return jtrRouteAutoCachedV1('endpoint:' + id, () => {
      const row = eI.get(id), point = row && C(row);
      return row && point ? Object.freeze({id: row.id, name: row.name, company: row.company,
        line: row.line, lat: point.lat, lng: point.lng}) : null;
    });
  },
  direct(originId, destinationId) {
    return jtrRouteAutoCachedV1('direct:' + originId + '>' + destinationId, () => {
      const origin = eI.get(originId), destination = eI.get(destinationId);
      if (!origin || !destination) return [];
      const result = jtrTicketDirectOptionsV2({departureStation: origin.name, arrivalStation: destination.name,
        trainName: null, ticketKind: 'unknown'}, destination.name,
        {originIds: [originId], destinationIds: [destinationId]});
      // The original direct chain builder matches terminal names. Retain a
      // through-service chain only when each exact boundary is also local.
      return result.options.filter(option => (option.journeySegments || []).every((segment, index, segments) => {
        if (!index) return true;
        const from = segments[index - 1].rows.at(-1), to = segment.rows[0];
        const a = C(from), b = C(to);
        return from.name === to.name && from.company === to.company && a && b && f(a, b) <= 800;
      })).map(option => ({key: option.key, origin, destination,
        legs: [{option, line: option.baseLine, rows: option.rows}], transfers: [], transferCount: 0,
        totalStops: option.rows.length - 1, walkingM: 0, alertable: option.rows.length >= 3}));
    });
  },
  plan(originId, destinationId) {
    return jtrRouteAutoCachedV1('plan:' + originId + '>' + destinationId,
      () => jtrPlanRoutesV1(eI.get(originId), eI.get(destinationId)));
  },
  eligibility(route, pinnedIds, nowMs) {
    const patterns = new Map([
      ['jre-chuo-rapid-weekday-tokyo-mitaka', 'weekday'],
      ['jre-chuo-rapid-holiday-tokyo-mitaka', 'holiday']
    ]);
    const paths = [...new Set(route.legs.flatMap(leg => leg.option.pathIds ||
      leg.rows?.map(row => row.pathId) || []))].filter(id => patterns.has(id));
    if (!paths.length) return {eligible: true, calendar: 'not-service-restricted'};
    for (const pathId of paths) {
      if (pinnedIds.some(id => eI.get(id)?.pathId === pathId)) continue;
      const rows = S(pathId), first = rows[0], last = rows.at(-1);
      const leg = {pathId, company: first.company, line: first.line, direction: 'forward', stops: [first, last]};
      // Existing helper rejects dates outside its verified December 2026 scope.
      // This lookup checks service calendar only; its sample duration is not used.
      const evidence = window.JTRLiveTimetable?.evidence({legs: [leg], stops: [first, last]},
        {leg: 0, from: 0, to: 1}, nowMs);
      if (!evidence) return {eligible: false, calendar: 'calendar-unverified-or-incompatible',
        serviceNote: '未能確認這個日期適用的平日／土休日班次；請明確揀班次並核對營運日。'};
    }
    return {eligible: true, calendar: 'verified-or-explicitly-pinned',
      serviceNote: '中央線快速平日／土休日按既有 2026 年 12 月日本日曆核對；明確指定班次會保留，請核對實際營運日。'};
  },
  validate(selection) { return e3(selection); }
});
