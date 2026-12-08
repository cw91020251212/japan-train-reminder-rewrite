import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {customJourneySetup, newCustomLeg, planFromLegs, type CustomLegDraft} from '../src/custom-journey.ts';
import {newDraft, type RailRoute} from '../src/core.ts';
import {locationPoints} from '../src/location-session.ts';

const makeLine = (id: string, names = ['甲', '乙', '丙']): RailRoute => ({id, region: 'jp', name: id, operator: '鐵路公司', stops: names.map((name, n) => ({name, lat: 35 + n / 100, lng: 139}))});
const a = makeLine('a'), b = makeLine('b', ['步行上車站', '終點']);
const lookup = (id: string) => [a, b].find(line => line.id === id);
const leg = (routeId = 'a', from = 0, to = 2, direction: 1 | -1 = 1): CustomLegDraft => ({routeId, from, to, direction});

test('ordered legs allow differently named walking endpoints without merging stations', () => {
  const drafts = [leg(), leg('b', 0, 1)];
  const before = JSON.stringify(drafts);
  const plan = planFromLegs(drafts, lookup)!;
  assert.deepEqual(plan.legs.map(x => x.line.id), ['a', 'b']);
  assert.equal(plan.from.id, 'a:0');
  assert.equal(plan.to.id, 'b:1');
  assert.deepEqual(plan.from.members, ['a:0']);
  assert.deepEqual(plan.to.lines, [b]);
  assert.equal(plan.hops, 3);
  assert.equal(plan.legs[0].stops.at(-1)?.name, '丙');
  assert.equal(plan.legs[1].stops[0].name, '步行上車站');
  assert.equal(JSON.stringify(drafts), before);
  assert.notEqual(plan.legs[0].draft, drafts[0]);
  assert.ok(plan.legs.every(x => locationPoints(x.line, x.draft)));
});

test('invalid/incomplete endpoints and adjacent repeated lines fail; later reuse is allowed', () => {
  for (const drafts of [[], [newCustomLeg()], [leg('missing')], [leg('a', -1)], [leg('a', 0, 0)], [leg('a', 0, 3)], [leg('a', 0.5)], [leg(), leg('a', 2, 0)]]) {
    assert.equal(planFromLegs(drafts, lookup), undefined);
  }
  assert.equal(planFromLegs([leg('a', 0, 2, 0 as 1)], lookup), undefined);
  assert.equal(planFromLegs([leg(), leg('b', 0, 1), leg('a', 2, 0)], lookup)?.legs.length, 3);
  assert.equal(planFromLegs([leg('a', 2, 0)], lookup)?.legs[0].draft.direction, -1);
});

test('Japanese routes require complete finite in-range coordinates even outside the slice', () => {
  const hk = {...a, region: 'hk' as const};
  assert.equal(planFromLegs([leg()], () => hk), undefined);
  assert.equal(planFromLegs([leg()], () => ({...a, id: 'mismatch'})), undefined);
  assert.equal(planFromLegs([leg('a', 0, 1)], () => ({...a, stops: [a.stops[0]]})), undefined);
  for (const coordinates of [{lat: undefined}, {lat: NaN}, {lng: Infinity}, {lat: 91}, {lng: -181}]) {
    const line = {...a, stops: [a.stops[0], a.stops[1], {...a.stops[2], ...coordinates}]};
    assert.equal(planFromLegs([leg('a', 0, 1)], () => line), undefined);
  }
});

test('loop direction controls ordered path and preserves chosen direction', () => {
  const loop = {...a, loop: true};
  assert.deepEqual(planFromLegs([leg('a', 0, 2, -1)], () => loop)?.legs[0].stops.map(s => s.name), ['甲', '丙']);
  assert.deepEqual(planFromLegs([leg('a', 0, 2, 1)], () => loop)?.legs[0].stops.map(s => s.name), ['甲', '乙', '丙']);
  assert.equal(planFromLegs([leg('a', 0, 2, -1)], () => loop)?.legs[0].draft.direction, -1);
});

test('all existing Japanese records with complete coordinates work without the curated network', () => {
  const routes: RailRoute[] = JSON.parse(readFileSync(new URL('../public/rail-data.json', import.meta.url), 'utf8'));
  const byId = (id: string) => routes.find(r => r.id === id);
  const japanese = routes.filter(r => r.region === 'jp');
  assert.equal(japanese.length, 812);
  let ready = 0;
  for (const route of japanese) {
    const draft = {...newDraft(), routeId: route.id, from: 0, to: route.stops.length - 1};
    const plan = planFromLegs([draft], byId);
    assert.equal(Boolean(plan), Boolean(locationPoints(route, draft)), route.id);
    if (plan) ready++;
  }
  assert.ok(ready > 3);
});

test('blank renderer presents one semantic draft with indexed controls and no start/preview', () => {
  const drafts: CustomLegDraft[] = [];
  const html = customJourneySetup(drafts, lookup);
  assert.equal(drafts.length, 0);
  assert.equal((html.match(/<fieldset /g) || []).length, 1);
  assert.match(html, /<ol /);
  assert.match(html, /<legend>第 1 段乘車<\/legend>/);
  assert.match(html, /<label class="tiny-label" for="custom-leg-0-route">路線<\/label>/);
  for (const action of ['route', 'from', 'to', 'add', 'remove']) assert.match(html, new RegExp(`data-action="custom-${action}" data-index="\\d+"`));
  assert.match(html, /data-action="custom-from"[^>]* disabled/);
  assert.match(html, /data-action="custom-remove"[^>]* disabled/);
  assert.match(html, /data-action="custom-add" data-index="1"/);
  assert.doesNotMatch(html, /data-action="[^"]*(?:start|preview|demo)/);
  assert.match(html, /未核實連接/);
});

test('renderer uses escaped multilingual stop labels, labelled loop directions and walking caveat', () => {
  const unsafe = {...a, name: '<線>', operator: '"公司"', loop: true, stops: [{name: '<native>', zh: '中文站', english: 'English & name', lat: 35, lng: 139}, ...a.stops.slice(1)]};
  const byId = (id: string) => id === 'a' ? unsafe : lookup(id);
  const html = customJourneySetup([leg(), leg('b', 0, 1)], byId);
  assert.match(html, /&lt;線&gt;/);
  assert.match(html, /&quot;公司&quot;/);
  assert.match(html, /class="display-name">中文站/);
  assert.match(html, /class="station-native">&lt;native&gt; · English &amp; name/);
  assert.match(html, /role="group" aria-labelledby="custom-leg-0-direction"/);
  assert.match(html, /data-action="custom-dir" data-index="0" data-value="1" aria-pressed="true"/);
  assert.match(html, /data-action="custom-dir" data-index="0" data-value="-1" aria-pressed="false"/);
  assert.match(html, /請自行確認兩站之間點去/);
  assert.doesNotMatch(html, /<線>|<native>/);
  assert.doesNotMatch(html, /data-action="custom-remove"[^>]* disabled/);
});
