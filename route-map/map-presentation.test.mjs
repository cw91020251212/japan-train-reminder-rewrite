import test from 'node:test';
import assert from 'node:assert/strict';
import { assignCompanyColors, visibleMissingRoutes } from './map-presentation.mjs';

const cityCompanies = {
  東京: ['ゆりかもめ', '京成電鉄', '京浜急行電鉄', '京王電鉄', '北総鉄道', '埼玉高速鉄道', '小田急電鉄', '東京モノレール', '東京地下鉄', '東京臨海高速鉄道', '東京都', '東急電鉄', '東日本旅客鉄道', '東武鉄道', '東海旅客鉄道', '東葉高速鉄道', '流鉄', '西武鉄道', '首都圏新都市鉄道'],
  大阪: ['京阪電気鉄道', '北大阪急行電鉄', '南海電気鉄道', '大阪モノレール', '大阪市高速電気軌道', '能勢電鉄', '西日本旅客鉄道', '近畿日本鉄道', '阪堺電気軌道', '阪急電鉄', '阪神電気鉄道'],
  京都: ['京福電気鉄道', '京都市', '京阪電気鉄道', '叡山電鉄', '嵯峨野観光鉄道', '比叡山鉄道', '西日本旅客鉄道', '近畿日本鉄道', '阪急電鉄'],
  名古屋: ['JR東海交通事業', '名古屋ガイドウェイバス', '名古屋市', '名古屋臨海高速鉄道', '名古屋鉄道', '愛知環状鉄道', '愛知高速交通', '東海旅客鉄道', '近畿日本鉄道'],
  札幌: ['一般社団法人札幌市交通事業振興公社', '北海道旅客鉄道', '札幌市'],
  福岡: ['九州旅客鉄道', '福岡市', '西日本旅客鉄道', '西日本鉄道'],
};

test('city legend colors are unique and deterministic', () => {
  for (const companies of Object.values(cityCompanies)) {
    const first = assignCompanyColors(companies);
    const reversed = assignCompanyColors([...companies].reverse());
    assert.equal(new Set(first.values()).size, companies.length);
    assert.deepEqual([...first], [...reversed]);
  }
});

test('existing company colors are retained unless a viewport collision needs resolution', () => {
  assert.equal(assignCompanyColors(['東日本旅客鉄道']).get('東日本旅客鉄道'), '#7650B8');
  const tokyo = assignCompanyColors(['京成電鉄', '京王電鉄', '北総鉄道', '東急電鉄']);
  assert.notEqual(tokyo.get('京成電鉄'), tokyo.get('京王電鉄'));
  assert.notEqual(tokyo.get('北総鉄道'), tokyo.get('東急電鉄'));
});

test('missing-route notices include only unverified routes with a station in the viewport', () => {
  const routes = [
    { id: 'verified', pointIds: ['near'] },
    { id: 'missing-near', pointIds: ['near'] },
    { id: 'missing-far', pointIds: ['far'] },
  ];
  const points = [
    { id: 'near', lat: 35.68, lng: 139.76 },
    { id: 'far', lat: 43.06, lng: 141.35 },
  ];
  const index = { verified: { confidence: 'verified' }, 'missing-near': { confidence: 'missing' }, 'missing-far': { confidence: 'missing' } };
  assert.deepEqual(visibleMissingRoutes(routes, points, index, {
    west: 139.7, south: 35.6, east: 139.8, north: 35.8,
  }).map((route) => route.id), ['missing-near']);
  assert.deepEqual(visibleMissingRoutes(routes, points, index, { west: 2, south: 3, east: 1, north: 4 }), []);
});
