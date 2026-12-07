import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PREFECTURES, prefectureAt } from './prefectures.mjs';

const NORTH_TO_SOUTH = [
  '北海道',
  '青森県', '岩手県', '宮城県', '秋田県', '山形県', '福島県',
  '茨城県', '栃木県', '群馬県', '埼玉県', '千葉県', '東京都', '神奈川県',
  '新潟県', '富山県', '石川県', '福井県', '山梨県', '長野県', '岐阜県', '静岡県', '愛知県',
  '三重県', '滋賀県', '京都府', '大阪府', '兵庫県', '奈良県', '和歌山県',
  '鳥取県', '島根県', '岡山県', '広島県', '山口県',
  '徳島県', '香川県', '愛媛県', '高知県',
  '福岡県', '佐賀県', '長崎県', '熊本県', '大分県', '宮崎県', '鹿児島県',
  '沖縄県',
];

test('lists the 47 prefectures from north to south', () => {
  assert.deepEqual(PREFECTURES.map((item) => item.name), NORTH_TO_SOUTH);
  assert.equal(new Set(NORTH_TO_SOUTH).size, 47);
});

test('every prefecture contains stations, and capitals land in the right one', () => {
  const lines = JSON.parse(readFileSync(new URL('../data/lines.json', import.meta.url), 'utf8'));
  const seen = new Set();
  const counts = new Map(PREFECTURES.map((item) => [item.name, 0]));
  for (const line of lines) {
    for (const station of line.stations) {
      const key = `${station.lat.toFixed(5)},${station.lng.toFixed(5)}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const prefecture = prefectureAt(station.lat, station.lng);
      assert.ok(prefecture, `${station.name} ${station.lat},${station.lng}`);
      counts.set(prefecture.name, counts.get(prefecture.name) + 1);
    }
  }
  for (const [name, count] of counts) assert.ok(count > 0, name);

  const anchors = [
    ['札幌', 43.068, 141.35, '北海道'],
    ['稚内', 45.416, 141.677, '北海道'],
    ['青森', 40.83, 140.735, '青森県'],
    ['東京', 35.681, 139.768, '東京都'],
    ['博多', 33.59, 130.421, '福岡県'],
    ['神戸', 34.679, 135.178, '兵庫県'],
    ['大阪', 34.702, 135.496, '大阪府'],
    ['那覇空港', 26.207, 127.652, '沖縄県'],
  ];
  for (const [label, lat, lng, name] of anchors) {
    assert.equal(prefectureAt(lat, lng)?.name, name, label);
  }
});
