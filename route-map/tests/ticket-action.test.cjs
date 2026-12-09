const test = require('node:test');
const assert = require('node:assert/strict');
const parser = require('../ticket-parser.js');
const action = require('../../ticket-action.js');
const stations = require('../../data/stations.json');
const catalog = new Map(stations.map(s => [s.id, s]));
const parse = raw => parser.parse(raw, { stations });
const station = (name, pathId) => stations.find(s => s.name === name && s.pathId === pathId);
const route = (a, b, pathId, extra) => ({ origin: station(a, pathId), destination: station(b, pathId), ...extra });

test('on-ticket operator and exact line narrow the route; text passengers need not reselect stations', () => {
  const p = action.input(parse('東京メトロ\n乗車券\n東京→新宿\n路線：丸ノ内線'));
  assert.equal(p.kind, 'pair');
  const metro = route('東京', '新宿', 'x9023');
  const jr = route('東京', '新宿', 'x9042');
  assert.deepEqual(action.options(p, [jr, metro]), [metro]);
  const split = action.input(parse('東京メトロ\n乗車券\n東京→新宿\n路線\n丸ノ内線'));
  assert.deepEqual(action.options(split, [jr, metro]), [metro]);
  assert.equal(action.uniqueRow('東京', p, catalog).id, metro.origin.id);
  const wrong = action.input(parse('JR東日本\n乗車券\n東京→新宿\n路線：丸ノ内線'));
  assert.deepEqual(action.options(wrong, [jr, metro]), []);
  assert.equal(action.uniqueRow('東京', wrong, catalog), null);
});

test('A ticket with no direction requires a choice; dates and seats are not GPS inputs', () => {
  const parsed = parse('乗車券\n東京 新宿\n発売日 2026-12-10\n3号車\n14A席');
  assert.equal(action.input(parsed).kind, 'direction');
  const p = action.input(parsed, 1);
  assert.equal(p.origin, '新宿');
  assert.equal(p.destination, '東京');
  assert.equal(p.travelDate, undefined);
  assert.equal(p.seat, undefined);
});

test('money-only fare and single known endpoint are independent inputs', () => {
  assert.equal(action.input(parse('大阪メトロ\n東三国→100円区間')).kind, 'fare');
  const p = action.input(parse('東京メトロ\n乗車券\n到着駅：新宿\n路線：丸ノ内線'));
  assert.equal(p.kind, 'partial');
  assert.equal(p.origin, null);
  assert.equal(action.uniqueRow(p.destination, p, catalog).pathId, 'x9023');
  assert.equal(action.uniqueRow('新宿', {operator:null,line:null}, catalog), null);
});

test('reserved service must have existing stop evidence; never offer a local or guessed express route', () => {
  const p = action.input(parse('JR東海\n乗車券・新幹線特急券\n東京→新大阪\nのぞみ123号'));
  assert.equal(p.train, 'のぞみ123号');
  const plain = route('東京', '新大阪', 'p1188', {serviceName:p.train});
  const known = {...plain, officialStops:['東京','品川','新横浜','名古屋','京都','新大阪']};
  assert.deepEqual(action.options(p, [plain, known]), [known]);
  for (const text of ['ひかり503号', 'はやぶさ15号', '列車：未知特急'])
    assert.equal(action.input(parse('乗車券・新幹線特急券\n東京→新大阪\n'+text)).kind, 'none');
});

test('samples, receipts, duplicate railway companies, vague zones and unsupported trains are not applied', () => {
  for (const text of ['見本\n乗車券\n東京→新宿', '領収書\n東京→新宿', '乗車券\n東京→新宿\n取消', '入場券\n東京→新宿', 'JR東日本 JR東海\n乗車券\n東京→新宿', '乗車券\n東京都区内→大阪市内', '乗車券\n東京→新宿\n路線：中央線\n路線：山手線'])
    assert.equal(action.input(parse(text)).kind, 'none', text);
});
