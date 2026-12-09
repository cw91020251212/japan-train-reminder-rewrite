'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const api = require('./ticket-parser.js');
const routes = [
  { id: 'jr', company: 'JR', line: '東海道新幹線', stations: [{ name: '東京' }, { name: '品川' }, { name: '京都' }] },
  { id: 'keisei', company: '京成電鉄', line: '成田空港線', stations: [{ name: '日暮里' }, { name: '空港第2ビル' }, { name: '成田空港' }] },
  { id: 'other', company: '地下鉄', line: '別線', stations: [{ name: '京都' }, { name: '東京' }, { name: '新東京' }] },
];
const parse = (t, options = {}) => api.parse(t, { routes, ...options });
const names = (r) => r.endpointCandidates.map((e) => [e.role, e.stationName]);
const legacy = (r) => api.toLegacyMatch(r);

test('NFKC, zero-width Japanese OCR whitespace and suffix; no substring matches', () => {
  assert.equal(api.normalizeStation(' 東\u200b 京　駅 '), '東京');
  assert.equal(api.matchStation('東 京駅', { routes }).length, 2);
  assert.equal(api.matchStation('東京都', { routes }).length, 0);
  assert.equal(api.matchStation('新東京駅', { routes })[0].name, '新東京');
});

test('spaced labels without delimiter and same-line full labels', () => {
  const r = parse('乗車券\n乗 車 駅東 京駅\n到 着 駅京 都駅');
  assert.deepEqual(names(r), [['departure', '東京'], ['arrival', '京都']]);
  assert.equal(r.ticketKind, 'base-fare');
  assert.equal(legacy(r).selected, null);
  assert.equal(r.requiresConfirmation, true);
  assert.equal(legacy(parse('乗車駅東京駅 到着駅京都駅')).arrivalStation, '京都');
});

test('headers before values without 駅 suffix, and labels on adjacent values', () => {
  assert.deepEqual(names(parse('乗車駅\n到着駅\n東京\n京都')), [['departure', '東京'], ['arrival', '京都']]);
  assert.deepEqual(names(parse('乗車駅\n東京\n到着駅\n京都')), [['departure', '東京'], ['arrival', '京都']]);
});

test('arrow rows, newline arrows and explicit from-to', () => {
  for (const row of ['東京駅 → 京都駅', '東京\n→\n京都', '東京から京都まで', '東京駅08:00発⇒京都駅10:15着']) {
    const r = parse('乗車券\n' + row);
    assert.equal(legacy(r).departureStation, '東京', row);
    assert.equal(legacy(r).arrivalStation, '京都', row);
  }
});

test('reverse arrows and unspecified range direction are not guessed', () => {
  const reverse = parse('東京←京都');
  assert.equal(legacy(reverse).departureStation, '京都');
  for (const mark of ['↔', '⇔', '〜', '<->']) {
    const r = parse(`東京${mark}京都`);
    assert.equal(r.direction, 'unspecified');
    assert.equal(r.printedSegments[0].usableForPlanning, false);
  }
});

test('city zones retained, not mapped to station centers', () => {
  const r = parse('乗車券\n東京都区内→大阪市内');
  assert.equal(r.endpointCandidates.length, 2);
  assert.ok(r.endpointCandidates.every((e) => e.type === 'city-zone' && !e.matches.length));
  assert.equal(legacy(r).query, '');
  assert.ok(r.warnings.includes('city-zone-not-station'));
});

test('via and issued-at station names never become travel endpoints', () => {
  const r = parse('乗車券\n経由\n東京→京都\n発行駅\n東京\n発売箇所:京都');
  assert.equal(r.printedSegments.length, 0);
  assert.equal(r.stationCandidates.length, 0);
  assert.equal(legacy(r).query, '');
});

test('two incidental station lines are not a ride', () => {
  const r = parse('乗車券\n東京\n京都\n運賃1000円');
  assert.equal(r.endpointCandidates.length, 0);
  assert.equal(r.printedSegments.length, 0);
  assert.deepEqual(api.rankRoutes(r, routes), []);
});

test('fare-only ticket retains explicitly printed origin, no destination', () => {
  for (const t of ['東京から180円区間', '東京→180円区間', '金額券\n乗車駅:東京\n180円区間']) {
    const r = parse(t);
    assert.equal(r.ticketKind, 'fare-only');
    assert.equal(legacy(r).departureStation, '東京', t);
    assert.equal(legacy(r).arrivalStation, null);
    assert.equal(legacy(r).query, '');
  }
});

test('ticket kind distinguishes base, supplement and combined', () => {
  assert.equal(parse('乗車券').ticketKind, 'base-fare');
  assert.equal(parse('指定席特急券').ticketKind, 'supplement');
  assert.equal(parse('乗車券・新幹線特急券').ticketKind, 'combined');
  const mixed = parse('乗車券\n特急券\n東京→京都');
  assert.ok(mixed.warnings.includes('mixed-ticket-components'));
  assert.equal(legacy(mixed).query, '');
});

test('refund, conflicting and mixed tickets retain candidates but block legacy ride', () => {
  for (const t of ['払戻済\n東京→京都', '乗車券\n東京→京都\n京都→東京', '乗車券\n特急券\n東京→京都']) {
    const r = parse(t);
    assert.equal(r.blocked, true);
    assert.ok(r.endpointCandidates.length);
    assert.ok(r.printedSegments.every((s) => !s.usableForPlanning));
    assert.equal(legacy(r).query, '');
    assert.equal(legacy(r).arrivalStation, null);
  }
});

test('pass, commuter pass, admission, receipt, IC receipt and seat guide are scopes only', () => {
  for (const [title, kind] of [['一日乗車券', 'pass'], ['定期券', 'commuter-pass'], ['入場券', 'admission'], ['座席のご案内', 'reservation-guide'], ['領収書', 'receipt'], ['Suica利用履歴', 'ic-receipt']]) {
    const r = parse(`${title}\n乗車駅東京\n到着駅京都`);
    assert.equal(r.ticketKind, kind);
    assert.equal(r.blocked, true);
    assert.equal(legacy(r).query, '');
  }
});

test('reservation printed values kept separately; issue date not travel date', () => {
  const r = parse('乗車券・特急券\n東京08:00発→京都10:15着\nのぞみ１２号\n乗車日２０２６年１２月９日\n発行日2026年12月8日\n3号車\n座席12A\n指定席');
  assert.equal(r.reservation.trainName, 'のぞみ12号');
  assert.equal(r.reservation.departureTime, '08:00');
  assert.equal(r.reservation.arrivalTime, '10:15');
  assert.equal(r.reservation.travelDate, '2026年12月9日');
  assert.equal(r.reservation.car, '3');
  assert.equal(r.reservation.seat, '12A');
  assert.equal(r.reservation.verified, false);
});

test('duplicate reservation fields do not select one silently', () => {
  const r = parse('東京→京都\n列車名のぞみ12号\n列車名ひかり3号');
  assert.equal(r.reservation.trainName, null);
  assert.ok(r.warnings.includes('conflicting-reservation-fields'));
});

test('Skyliner supplement regression: explicit Keisei endpoints, no JR inference', () => {
  const r = parse('スカイライナー券\n乗車駅 日暮里\n到着駅 成田空港\nSKYLINER 27\n2号車\n座席12A');
  assert.equal(r.ticketKind, 'supplement');
  assert.equal(r.reservation.trainName, 'SKYLINER27');
  assert.equal(legacy(r).arrivalStation, '成田空港');
  assert.ok(r.warnings.includes('supplement-not-base-fare'));
  const ranked = api.rankRoutes(r, routes);
  assert.equal(ranked.length, 1);
  assert.equal(ranked[0].route.id, 'keisei');
  assert.equal(ranked[0].usableForPlanning, false);
});

test('primary geometry corroboration requires independently printed directions', () => {
  const primaryMatch = { departureStation: '日暮里', arrivalStation: '成田空港', trainName: 'SKYLINER 27', departureTime: '08:00', arrivalTime: '08:40', requiresRouteVerification: false };
  const good = parse('スカイライナー券\n日暮里\n(08:00)発\n成田空港\n(08:40)着\nSKYLINER\n27', { primaryMatch });
  assert.equal(good.primaryEvidence.endpointsCorroborated, true);
  assert.equal(good.reservation.trainName, 'SKYLINER 27');
  assert.equal(legacy(good).requiresRouteVerification, true);
  const unsafe = parse('スカイライナー券\n日暮里\n成田空港\n08:00発\n08:40着', { primaryMatch });
  assert.equal(unsafe.primaryEvidence.endpointsCorroborated, false);
  assert.equal(legacy(unsafe).query, '');
});

test('primary geometry never overrides refund, roles, city zones or issued metadata', () => {
  const primaryMatch = { departureStation: '東京', arrivalStation: '京都' };
  for (const t of ['払戻済\n東京→京都', '京都→東京', '東京都区内→京都', '発行駅東京\n経由京都']) {
    assert.equal(parse(t, { primaryMatch }).primaryEvidence.endpointsCorroborated, false);
  }
});

test('unrecognized text and no-match negative', () => {
  const r = parse('領収書\nお弁当 1200円\n2026年12月9日\nありがとうございました');
  assert.equal(r.stationCandidates.length, 0);
  assert.equal(r.printedSegments.length, 0);
  assert.deepEqual(api.rankRoutes(r, routes), []);
  assert.equal(legacy(r).query, '');
  assert.equal(parse('').rawText, '');
});

test('standalone station only creates unassigned search candidates', () => {
  const r = parse(' 東 京 駅 ');
  assert.equal(r.query, '東京');
  assert.equal(r.printedSegments.length, 0);
  assert.ok(r.stationCandidates.every((s) => s.role === 'unassigned'));
});

test('flat catalog record identities returned unchanged', () => {
  const station = { id: 'existing-id', name: '東京', company: 'JR', line: '中央線', pathId: 'existing-path', lineIndex: 4 };
  assert.strictEqual(api.matchStation('東京駅', { stations: [station] })[0], station);
});

test('unordered range never returns legacy roles or destination', () => {
  for (const arrow of ['~', '↔', '⇔', '<->']) {
    const r = parse(`乗車券\n東京${arrow}京都`);
    assert.ok(r.endpointCandidates.every((e) => e.role === 'unassigned'));
    assert.equal(legacy(r).departureStation, null);
    assert.equal(legacy(r).arrivalStation, null);
    assert.equal(legacy(r).query, '');
  }
});

test('refunded, void or ambiguous fare-only never preserves origin', () => {
  for (const text of ['払戻済\n東京から180円区間', '無効\n東京から180円区間', '金額券\n乗車駅東京\n乗車駅京都\n180円区間']) {
    const r = parse(text);
    assert.equal(r.ticketKind, 'fare-only');
    assert.equal(legacy(r).departureStation, null);
    assert.equal(legacy(r).query, '');
  }
});

test('ordinary explicit base ticket permits original planner only after UI confirmation', () => {
  assert.equal(legacy(parse('乗車券\n東京→京都')).requiresRouteVerification, false);
  assert.equal(legacy(parse('特急券\n東京→京都')).requiresRouteVerification, true);
  assert.equal(legacy(parse('乗車券・特急券\n東京→京都')).requiresRouteVerification, true);
  assert.equal(legacy(parse('乗車券\n東京→京都', { primaryMatch: { departureStation: '東京', arrivalStation: '京都', requiresRouteVerification: true } })).requiresRouteVerification, true);
});

test('receipt OCR suffix typo and shared JR Skyliner station names remain safe', () => {
  assert.equal(legacy(parse('領収害\n東京→京都')).query, '');
  const shared = [...routes, { id: 'jr-airport', company: 'JR東日本', line: '成田線', stations: [{ name: '日暮里' }, { name: '成田空港' }] }];
  const r = parse('スカイライナー券\n日暮里→成田空港');
  assert.ok(api.rankRoutes(r, shared).every((c) => /京成/u.test(c.route.company)));
});

test('browser global API installs without DOM or network', () => {
  const context = vm.createContext({});
  vm.runInContext(fs.readFileSync(path.join(__dirname, 'ticket-parser.js'), 'utf8'), context);
  assert.equal(typeof context.RailTicketParser.parse, 'function');
});

test('actual repo catalog is accepted and no synthetic alias collapses stations', () => {
  const realRoutes = JSON.parse(fs.readFileSync(path.join(__dirname, '../data/lines.json'), 'utf8'));
  const r = api.parse('スカイライナー券\n乗車駅:日暮里\n到着駅:成田空港', { routes: realRoutes });
  assert.ok(r.stationCandidates.length);
  assert.ok(api.rankRoutes(r, realRoutes).some((c) => /京成/u.test(c.route.company)));
  assert.equal(api.matchStation('東京都区内', { routes: realRoutes }).length, 0);
});

test('credible station-only row offers BOTH directions, never a legacy ride', () => {
  const realRoutes = JSON.parse(fs.readFileSync(path.join(__dirname, '../data/lines.json'), 'utf8'));
  const r = api.parse('乗車券 普通列車\n東京 横浜\n経由：東海道線\n12月9日 10:30 発\n普通 自由席\nTEST ONLY', { routes: realRoutes });
  assert.deepEqual(r.directionChoices.map((e) => e.stationName), ['東京', '横浜']);
  const [a, b] = r.directionChoices;
  assert.deepEqual([[a.stationName, b.stationName], [b.stationName, a.stationName]], [['東京', '横浜'], ['横浜', '東京']]);
  assert.equal(legacy(r).departureStation, null);
  assert.equal(legacy(r).arrivalStation, null);
  assert.equal(legacy(r).query, '');
  assert.equal(r.direction, 'unspecified');
});

test('credible adjacent station cells and unordered markers allow explicit direction choice', () => {
  for (const row of ['東京\n京都', '東京 ↔ 京都', '東京 ~ 京都']) {
    const r = parse('乗車券\n' + row);
    assert.deepEqual(r.directionChoices.map((e) => e.stationName), ['東京', '京都']);
    assert.ok(r.directionChoices.every((e) => e.role === 'unassigned'));
    assert.equal(legacy(r).departureStation, null);
    assert.equal(legacy(r).arrivalStation, null);
  }
});

test('no direction choices from arbitrary split, scope, same-name, mixed, refund or metadata', () => {
  for (const t of ['乗車券\n東京京都', '乗車券\n東京 東京', '金額券\n東京 京都', '定期券\n東京 京都', '入場券\n東京 京都', '払戻済\n乗車券\n東京 京都', '乗車券\n特急券\n東京 京都', '乗車券\n発行駅\n東京 京都', '乗車券\n経由:東京 京都', '乗車券\n東京 京都\n京都 東京', '乗車券\n東京 京都\n東京→京都']) {
    assert.deepEqual(parse(t).directionChoices, [], t);
  }
});

// Dependency-free validator for every JSON Schema keyword used by this committed schema.
const interpretationSchema = JSON.parse(fs.readFileSync(path.join(__dirname, '../data/ticket-interpretation.schema.json'), 'utf8'));
function schemaAccepts(value, schema = interpretationSchema) {
  if (schema.$ref) return schemaAccepts(value, interpretationSchema.$defs[schema.$ref.split('/').pop()]);
  if ('const' in schema && JSON.stringify(value) !== JSON.stringify(schema.const)) return false;
  if (schema.enum && !schema.enum.some((v) => JSON.stringify(v) === JSON.stringify(value))) return false;
  if (schema.anyOf && !schema.anyOf.some((s) => schemaAccepts(value, s))) return false;
  if (schema.allOf && !schema.allOf.every((s) => schemaAccepts(value, s))) return false;
  if (schema.if && schemaAccepts(value, schema.if) && schema.then && !schemaAccepts(value, schema.then)) return false;
  if (schema.if && !schemaAccepts(value, schema.if) && schema.else && !schemaAccepts(value, schema.else)) return false;
  if (schema.type) {
    const types = Array.isArray(schema.type) ? schema.type : [schema.type];
    const type = value === null ? 'null' : Array.isArray(value) ? 'array' : typeof value;
    if (!types.includes(type)) return false;
  }
  if (typeof value === 'string' && (schema.minLength && value.length < schema.minLength || schema.pattern && !new RegExp(schema.pattern).test(value))) return false;
  if (Array.isArray(value)) {
    if (schema.uniqueItems && new Set(value.map((v) => JSON.stringify(v))).size !== value.length) return false;
    if (schema.items && !value.every((v) => schemaAccepts(v, schema.items))) return false;
  } else if (value && typeof value === 'object') {
    if (schema.required && !schema.required.every((k) => Object.hasOwn(value, k))) return false;
    if (schema.additionalProperties === false && Object.keys(value).some((k) => !Object.hasOwn(schema.properties || {}, k))) return false;
    if (schema.properties && !Object.entries(schema.properties).every(([k, s]) => !Object.hasOwn(value, k) || schemaAccepts(value[k], s))) return false;
  }
  return true;
}

test('two exact catalog cells with 発/着 explicitly assign direction, including reversed print order', () => {
  const realRoutes = JSON.parse(fs.readFileSync(path.join(__dirname, '../data/lines.json'), 'utf8'));
  for (const [row, from, to] of [['東京発 横浜着', '東京', '横浜'], ['横浜着 東京発', '東京', '横浜'], ['東京着 横浜発', '横浜', '東京'], ['横浜発 東京着', '横浜', '東京']]) {
    const r = api.parse(`乗車券\n${row}`, { routes: realRoutes });
    assert.equal(legacy(r).departureStation, from);
    assert.equal(legacy(r).arrivalStation, to);
    assert.equal(r.printedSegments[0].evidence, 'labels');
    assert.deepEqual(r.directionChoices, []);
  }
  for (const row of ['東京発京都着', '東京発 京都発', '東京発 08:00着', '発売箇所:東京発 京都着', '発行駅\n東京発 京都着']) {
    assert.equal(legacy(parse(`乗車券\n${row}`)).arrivalStation, null, row);
  }
});

test('document priority blocks guides and reservation confirmations even when ride titles are inside', () => {
  for (const [title, kind, document] of [['EXご利用票', 'reservation-guide', 'seat_information'], ['座席票', 'reservation-guide', 'seat_information'], ['予約内容確認メール', 'reservation-confirmation', 'reservation_confirmation'], ['予約詳細', 'reservation-confirmation', 'reservation_confirmation']]) {
    const r = parse(`${title}\n乗車券・特急券\n東京→京都\n座席12A`);
    assert.equal(r.ticketKind, kind);
    assert.equal(r.interpretation.document.kind, document);
    assert.equal(r.blocked, true);
    assert.equal(legacy(r).query, '');
    assert.ok(r.interpretation.entitlements.every((e) => e.documentLink === 'describes'));
  }
  assert.ok(parse('EXご利用票\n東京→京都').interpretation.document.ruleIds.includes('smart-01'));
  assert.ok(parse('えきねっと\n新幹線eチケット\n座席票').interpretation.document.ruleIds.includes('smart-04'));
});

test('boarding proof, numbered slips and adjustment documents never create a ride', () => {
  for (const [title, kind] of [['乗車駅証明書', 'boarding-proof'], ['整理券', 'numbered-boarding-slip'], ['精算券', 'fare-adjustment']]) {
    const r = parse(`${title}\n乗車券\n東京→京都`);
    assert.equal(r.ticketKind, kind);
    assert.equal(legacy(r).departureStation, null);
    assert.equal(legacy(r).arrivalStation, null);
    assert.equal(r.interpretation.journey, null);
    assert.equal(r.interpretation.entitlements.length, 0);
  }
});

test('known branded passes take priority without inferring coverage from printed stations', () => {
  for (const title of ['都区内パス', 'のんびりホリデーSuicaパス', 'JAPAN RAIL PASS', '東京メトロ24時間券', 'KINTETSU RAIL PASS']) {
    const r = parse(`${title}\n乗車券\n東京→京都`);
    assert.equal(r.ticketKind, 'pass', title);
    assert.equal(legacy(r).query, '');
    assert.equal(r.interpretation.travelArea.kind, 'pass-scope');
    assert.deepEqual(r.interpretation.travelArea.names, []);
    assert.equal(r.interpretation.travelArea.readStatus, 'unknown');
  }
  assert.ok(parse('都区内パス').interpretation.document.ruleIds.includes('pass-01'));
});

test('history, balance and QR reference or activation text fail closed', () => {
  for (const title of ['利用履歴', '残額履歴', 'Suica残額', 'QRコード', '受取コード', '利用開始前', '利用中のチケット', 'このチケットの利用を開始する', 'Activate Tickets']) {
    const r = parse(`${title}\n乗車券\n東京→京都`);
    assert.equal(r.blocked, true, title);
    assert.equal(legacy(r).query, '');
    assert.equal(r.interpretation.rideStatus, 'unverified');
  }
  assert.deepEqual(parse('QRコード\n東京→京都').interpretation.document.ruleIds, []);
});

test('seat unspecified is not nonreserved and missing seat never supplies a class', () => {
  const r = parse('JR東日本\n座席未指定券\n東京→京都');
  assert.equal(r.ticketKind, 'supplement');
  assert.equal(r.reservation.seatClass, '座席未指定');
  assert.equal(r.reservation.seat, null);
  assert.ok(r.interpretation.document.ruleIds.includes('limited-04'));
  assert.equal(parse('自由席特急券').reservation.seatClass, '自由席');
  assert.equal(parse('特急券\n3号車').reservation.seatClass, null);
  const conflict = parse('座席未指定券\n自由席');
  assert.equal(conflict.reservation.seatClass, null);
  assert.equal(conflict.interpretation.reservation.readStatus.seatClass, 'unknown');
});

test('samples block rides but clear no-refund policy footnotes do not imply refunded status', () => {
  for (const title of ['見本', 'サンプル', 'SAMPLE']) {
    const r = parse(`乗車券\n東京→京都\n${title}`);
    assert.equal(r.blocked, true);
    assert.equal(legacy(r).query, '');
    assert.ok(r.warnings.includes('sample-not-ticket'));
    assert.deepEqual(parse(`金額券\n東京から180円区間\n${title}`).directionChoices, []);
    assert.equal(legacy(parse(`金額券\n東京から180円区間\n${title}`)).departureStation, null);
  }
  for (const footnote of ['払戻不可', '払い戻しはできません', 'NO REFUND', 'NON-REFUNDABLE']) assert.equal(parse(`乗車券\n東京→京都\n${footnote}`).blocked, false, footnote);
  for (const footnote of ['払戻済', '払戻', '払戻不可\n取消済']) assert.equal(parse(`乗車券\n東京→京都\n${footnote}`).blocked, true, footnote);
});

test('canonical serializer distinguishes contains, receipt-for and describes', () => {
  const base = parse('JR東海\n乗車券\n東京→京都').interpretation;
  assert.deepEqual(base.entitlements.map((e) => [e.kind, e.documentLink]), [['base-fare', 'contains']]);
  assert.ok(base.document.ruleIds.includes('base-03'));
  assert.deepEqual(base.segments[0].entitlementIds, ['e1']);
  const combined = parse('JR東海\n乗車券・新幹線特急券\n東京→京都').interpretation;
  assert.deepEqual(combined.entitlements.map((e) => e.kind), ['base-fare', 'limited-express']);
  assert.deepEqual(combined.segments[0].entitlementIds, []); // OCR has not proven which component's interval this is.
  const receipt = parse('えきねっと ご利用票兼領収書\n乗車券・特急券\n東京→京都').interpretation;
  assert.equal(receipt.document.kind, 'receipt');
  assert.ok(receipt.document.ruleIds.includes('smart-03'));
  assert.ok(receipt.entitlements.every((e) => e.documentLink === 'receipt-for'));
});

test('canonical rules never label a generic Japanese term as an evidenced named operator', () => {
  for (const title of ['乗車券', '特急券', '座席未指定券', '入場券', '精算券', '整理券', '乗車駅証明書', 'スカイライナー券']) {
    const i = parse(`${title}\n東京→京都`).interpretation;
    assert.equal(i.document.operator, null, title);
    assert.deepEqual(i.document.ruleIds, [], title);
  }
  for (const title of ['JR西日本\n乗車券', 'JR九州\n特急券', 'JR東海\n定期券']) assert.deepEqual(parse(title).interpretation.document.ruleIds, []);
  const rulebook = JSON.parse(fs.readFileSync(path.join(__dirname, '../data/japanese-ticket-rulebook.json'), 'utf8'));
  const ids = new Set(rulebook.families.flatMap((f) => f.rules.map((r) => r.rule_id)));
  for (const t of ['JR東海\n乗車券', 'JR東日本\n座席未指定券', 'EXご利用票', '都区内パス', '京急\n精算券', '西武\n利用中のチケット\nQRコード']) {
    assert.ok(parse(t).interpretation.document.ruleIds.every((id) => ids.has(id)));
  }
});

test('canonical zone endpoints, missing fields and detached serialization preserve uncertainty', () => {
  const r = parse('JR東海\n乗車券\n東京都区内→大阪市内');
  const i = r.interpretation;
  assert.deepEqual(i.travelArea.names, ['東京都区内', '大阪市内']);
  assert.equal(i.segments[0].from.stationName, null);
  assert.equal(i.reservation.travelDate, null);
  assert.equal(i.reservation.readStatus.travelDate, 'unknown');
  assert.equal(i.journey, null);
  assert.equal(i.rideStatus, 'unverified');
  assert.deepEqual(JSON.parse(JSON.stringify(i)), api.toInterpretation(r));
  i.reservation.candidates.trainName.push('changed');
  assert.deepEqual(r.reservation.candidates.trainName, []);
});

test('canonical schema accepts runtime variants including nulls and no-ride documents', () => {
  for (const t of ['', '東京', '未知文字', '東京→京都', '乗車券\n東京 京都', 'JR東海\n乗車券・新幹線特急券\n東京→京都', '東京都区内→京都', '金額券\n東京から180円区間', '都区内パス', '定期券\n東京↔京都', 'EXご利用票\n東京→京都', '領収書\n乗車券', '乗車駅証明書', 'QRコード', '座席未指定券\n自由席', '乗車券\n東京→京都\n見本']) {
    const i = JSON.parse(JSON.stringify(parse(t).interpretation));
    assert.equal(schemaAccepts(i), true, t);
  }
});

test('canonical schema rejects missing required fields, false verification, wrong links and structural corruption', () => {
  const valid = parse('JR東海\n乗車券\n東京→京都').interpretation;
  for (const mutate of [
    (i) => { delete i.document; }, (i) => { delete i.reservation.seat; },
    (i) => { i.journey = { from: '東京', to: '京都' }; }, (i) => { i.rideStatus = 'verified'; },
    (i) => { i.reservation.verified = true; }, (i) => { i.segments[0].usableForPlanning = true; },
    (i) => { i.document.ruleIds = ['made-up-rule']; }, (i) => { i.extra = true; },
    (i) => { i.document.kind = 'receipt'; }, (i) => { i.segments[0].from.type = 'city-zone'; },
    (i) => { i.segments[0].direction = 'unspecified'; }, (i) => { i.travelArea = {}; },
  ]) {
    const i = JSON.parse(JSON.stringify(valid)); mutate(i);
    assert.equal(schemaAccepts(i), false);
  }
});
