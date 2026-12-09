/* Turn ticket evidence into route inputs. GPS and the route graph remain in the original app. */
(function (root) {
  'use strict';
  const fare = root.JTRTicketFare || (typeof require === 'function' ? require('./ticket-fare.js') : null);
  const key = value => (value || '').normalize('NFKC').replace(/\s+/gu, '').toLowerCase();
  const stationKey = value => key(value).replace(/駅$/u, '');
  const lineKey = value => key(value).replace(/^\d+号線/u, '').replace(/[()]/gu, '');
  const operatorKey = value => fare.company(value) || key(value);
  const unusable = new Set(['sample-not-ticket', 'refund-cancelled-or-invalid', 'mixed-ticket-components', 'return-or-open-ticket', 'conflicting-endpoints']);
  const special = /特急|急行|ライナー|新幹線|指定席|臨時|団体|回送|快速|EXPRESS|SHINKANSEN|LINER/iu;
  const tokaido = /^(?:こだま|のぞみ|KODAMA|NOZOMI)\d{1,4}号?$/iu;
  const expressPath = row => special.test(row.line) || row.pathId.startsWith('jre-chuo-rapid-');

  function input(parsed, choice) {
    const no = reason => ({ kind: 'none', reason });
    if (!parsed?.rawText) return no('empty');
    if (parsed.warnings.some(w => unusable.has(w))) return no('unsafe');
    const operators = [...new Set(parsed.fareOperators.map(operatorKey))];
    const hints = [...new Set(parsed.routeHints.map(s => lineKey(s.replace(/^(?:経由|路線|経路|ROUTE|VIA)[:=]?/iu, ''))).filter(Boolean))];
    const plan = { operator: operators[0] || null, line: hints[0] || null, operatorConflict: operators.length > 1, routeConflict: hints.length > 1 };
    const known = role => parsed.endpointCandidates.find(item => item.role === role && item.type === 'station')?.stationName || null;
    const origin = known('departure'), destination = known('arrival');
    if (parsed.fareUse === 'amount') return { ...plan, kind: 'fare', origin };
    if (parsed.ticketKind === 'boarding-proof' && origin && !plan.operatorConflict) return { ...plan, kind: 'partial', origin, destination: null };
    if (!['base-fare', 'combined', 'supplement'].includes(parsed.ticketKind) || parsed.blocked) return no('unsupported');
    if (plan.operatorConflict || plan.routeConflict || parsed.warnings.includes('conflicting-reservation-fields') && parsed.reservation.candidates.trainName.length > 1) return no('conflict');
    const train = parsed.reservation.trainName;
    const provenFamily = !!train && tokaido.test(key(train));
    if (!provenFamily && (train || parsed.ticketKind !== 'base-fare' || special.test(parsed.normalizedText))) return no('service');
    if (parsed.directionChoices.length === 2) {
      const names = parsed.directionChoices.map(s => s.stationName);
      if (choice !== 0 && choice !== 1) return { ...plan, kind: 'direction', names };
      return { ...plan, kind: 'pair', origin: names[choice], destination: names[1-choice], train: provenFamily ? train : null };
    }
    if (origin && destination && origin !== destination && parsed.direction === 'printed') return { ...plan, kind: 'pair', origin, destination, train: provenFamily ? train : null };
    if (!provenFamily && (origin || destination)) return { ...plan, kind: 'partial', origin, destination };
    return no(provenFamily ? 'service' : 'unmatched');
  }

  function fits(row, plan) {
    return !!row?.pathId && Number.isInteger(row.lineIndex) &&
      (!plan.operator || operatorKey(row.company) === plan.operator) &&
      (!plan.line || lineKey(row.line) === plan.line);
  }

  function options(plan, candidates) {
    if (plan.kind !== 'pair' || plan.operatorConflict || plan.routeConflict) return [];
    return candidates.filter(option => {
      const { origin, destination, officialStops } = option;
      if (!fits(origin, plan) || !fits(destination, plan)) return false;
      if (stationKey(origin.name) !== stationKey(plan.origin) || stationKey(destination.name) !== stationKey(plan.destination)) return false;
      if (plan.train) return origin.line === '東海道新幹線' && option.serviceName === plan.train && Array.isArray(officialStops) && officialStops.length >= 2;
      return !expressPath(origin) && !expressPath(destination);
    });
  }

  function uniqueRow(name, plan, catalog, pathId) {
    if (!name || !plan || plan.operatorConflict || plan.routeConflict) return null;
    const rows = [...catalog.values()].filter(row => stationKey(row.name) === stationKey(name) && fits(row, plan) &&
      (pathId ? row.pathId === pathId : !expressPath(row)));
    return rows.length === 1 ? rows[0] : null;
  }

  const api = { input, options, uniqueRow };
  root.JTRTicketAction = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(globalThis);
